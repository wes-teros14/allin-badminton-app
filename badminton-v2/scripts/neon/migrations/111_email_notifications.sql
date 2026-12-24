-- =============================================================
-- Migration 111: email notifications (Neon only)
-- Owner, 2026-12-24 (docs/visual/decisions/decision-email-notifications.html): Resend, one on/off switch.
--
-- The `emails` Neon Function (functions/emails) sends the emails. This file holds what it needs:
--  1. email_preferences: one switch for each player. No row means on. A player reads and writes only their own row.
--  2. email_queue: one row for each email to send. The unique key (user_id, dedupe_key) stops a second copy.
--     No app role can read or write it: it is the Function's table.
--  3. session_open_emails: the sessions that players already got a "new session" email about. All sessions that
--     exist now are added here, so the first run does not announce old sessions.
--  4. Three events queue an email by themselves: the admin moves a waitlisted player in, dismisses a receipt, or
--     finishes a session that a player did not pay.
--     queue_email never raises an error, so an email problem cannot stop the admin's action.
--  5. Two staff functions queue emails on request: queue_session_changed_email and delete_session_and_email.
--
-- After it: neon data-api refresh-schema for the branch.
-- Test: npx vite-node scripts/neon/tests/email-notifications.ts (Neon dev, always rolls back).
-- =============================================================

-- ---------- 1. the switch ----------
CREATE TABLE public.email_preferences (
  user_id    UUID        PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  enabled    BOOLEAN     NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.email_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "email_preferences: read own" ON public.email_preferences
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "email_preferences: insert own" ON public.email_preferences
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "email_preferences: update own" ON public.email_preferences
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

REVOKE ALL ON public.email_preferences FROM PUBLIC, anonymous, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.email_preferences TO authenticated;

-- ---------- 2. the queue ----------
CREATE TABLE public.email_queue (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind        TEXT        NOT NULL CHECK (kind IN
                ('moved_in', 'cancelled', 'changed', 'receipt', 'finished', 'reminder', 'payment_due', 'new_sessions')),
  dedupe_key  TEXT        NOT NULL,
  payload     JSONB       NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  claimed_at  TIMESTAMPTZ,
  attempts    INTEGER     NOT NULL DEFAULT 0,
  -- done_at is set when the email is sent or when it is not needed any more (skip_reason says why).
  done_at     TIMESTAMPTZ,
  skip_reason TEXT,
  last_error  TEXT,
  UNIQUE (user_id, dedupe_key)
);

CREATE INDEX email_queue_waiting ON public.email_queue (created_at) WHERE done_at IS NULL;

ALTER TABLE public.email_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_queue FROM PUBLIC, anonymous, authenticated;

-- ---------- 3. announced sessions ----------
CREATE TABLE public.session_open_emails (
  session_id UUID        PRIMARY KEY REFERENCES public.sessions(id) ON DELETE CASCADE,
  queued_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.session_open_emails ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.session_open_emails FROM PUBLIC, anonymous, authenticated;

-- Setup sessions are left out on purpose: players did not see them yet.
INSERT INTO public.session_open_emails (session_id) SELECT s.id FROM public.sessions s WHERE s.status <> 'setup';

-- ---------- 4. events ----------
CREATE FUNCTION public.queue_email(p_user uuid, p_kind text, p_key text, p_payload jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.email_queue (user_id, kind, dedupe_key, payload)
  VALUES (p_user, p_kind, p_key, p_payload)
  ON CONFLICT (user_id, dedupe_key) DO NOTHING;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'email not queued (%): %', p_kind, SQLERRM;
END;
$$;

REVOKE ALL ON FUNCTION public.queue_email(uuid, text, text, jsonb) FROM PUBLIC, anonymous, authenticated;

-- Same as migration 108, plus the email. A waitlisted player gets it for "Move in" and for "Add player".
CREATE OR REPLACE FUNCTION public.remove_waitlist_row_on_register() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.session_waitlist WHERE session_id = NEW.session_id AND player_id = NEW.player_id;
  IF FOUND THEN
    PERFORM public.queue_email(NEW.player_id, 'moved_in', 'moved_in:' || NEW.id,
                               jsonb_build_object('session_ids', jsonb_build_array(NEW.session_id)));
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.remove_waitlist_row_on_register() FROM PUBLIC, anonymous, authenticated;

CREATE FUNCTION public.queue_receipt_dismissed_email() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.queue_email(NEW.player_id, 'receipt', 'receipt:' || NEW.id,
                             jsonb_build_object('session_ids', jsonb_build_array(NEW.session_id)));
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.queue_receipt_dismissed_email() FROM PUBLIC, anonymous, authenticated;

CREATE TRIGGER queue_receipt_dismissed_email
  AFTER UPDATE OF dismissed_at ON public.session_receipts
  FOR EACH ROW WHEN (OLD.dismissed_at IS NULL AND NEW.dismissed_at IS NOT NULL)
  EXECUTE FUNCTION public.queue_receipt_dismissed_email();

-- Finish Session: each player who still owes the fee gets one email. Not for a session from before yesterday, because
-- an admin can also set an old session to finished on the Data page. The 1-day margin covers a night past midnight.
CREATE FUNCTION public.queue_finished_unpaid_emails() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.date < (now() AT TIME ZONE 'Asia/Manila')::date - 1 THEN RETURN NULL; END IF;
  PERFORM public.queue_email(sr.player_id, 'finished', 'finished:' || NEW.id,
                             jsonb_build_object('session_ids', jsonb_build_array(NEW.id)))
     FROM public.session_registrations sr
    WHERE sr.session_id = NEW.id AND NOT sr.paid AND NOT sr.payment_exempt
      AND NOT EXISTS (SELECT 1 FROM public.session_receipts r WHERE r.registration_id = sr.id AND r.dismissed_at IS NULL);
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.queue_finished_unpaid_emails() FROM PUBLIC, anonymous, authenticated;

CREATE TRIGGER queue_finished_unpaid_emails
  AFTER UPDATE OF status ON public.sessions
  FOR EACH ROW WHEN (NEW.status = 'complete' AND OLD.status IS DISTINCT FROM NEW.status AND NEW.price > 0)
  EXECUTE FUNCTION public.queue_finished_unpaid_emails();

-- ---------- 5. staff functions ----------
-- Everyone on the roster and the waitlist of a session. Called only by the two functions below.
CREATE FUNCTION public.queue_email_to_session(p_session uuid, p_kind text, p_key text, p_payload jsonb) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH people AS (
    SELECT sr.player_id FROM public.session_registrations sr WHERE sr.session_id = p_session
    UNION
    SELECT w.player_id FROM public.session_waitlist w WHERE w.session_id = p_session
  ), queued AS (
    INSERT INTO public.email_queue (user_id, kind, dedupe_key, payload)
    SELECT people.player_id, p_kind, p_key, p_payload FROM people
    ON CONFLICT (user_id, dedupe_key) DO NOTHING
    RETURNING 1
  )
  SELECT count(*)::integer FROM queued;
$$;

REVOKE ALL ON FUNCTION public.queue_email_to_session(uuid, text, text, jsonb) FROM PUBLIC, anonymous, authenticated;

-- Call it after the session is saved. p_before holds the old date, time and venue. Returns the number of emails.
CREATE FUNCTION public.queue_session_changed_email(p_session_id uuid, p_before jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.is_app_caller() AND coalesce(public.caller_role(), '') NOT IN ('admin', 'moderator') THEN
    RAISE EXCEPTION 'staff only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  -- An older "changed" email that is still waiting has old facts. The new one replaces it.
  UPDATE public.email_queue q SET done_at = now(), skip_reason = 'replaced'
   WHERE q.kind = 'changed' AND q.done_at IS NULL AND q.claimed_at IS NULL
     AND q.payload -> 'session_ids' ->> 0 = p_session_id::text;
  RETURN public.queue_email_to_session(
    p_session_id, 'changed', 'changed:' || p_session_id || ':' || gen_random_uuid(),
    jsonb_build_object('session_ids', jsonb_build_array(p_session_id), 'before',
      jsonb_build_object('date', p_before -> 'date', 'time', p_before -> 'time', 'venue', p_before -> 'venue')));
END;
$$;

-- Deletes the session and queues the "cancelled" emails in one transaction: both happen or neither.
-- The email keeps its own copy of the session, because the row is gone when the email is sent.
CREATE FUNCTION public.delete_session_and_email(p_session_id uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_session jsonb;
  v_status  text;
  v_count   integer;
BEGIN
  IF public.is_app_caller() AND coalesce(public.caller_role(), '') NOT IN ('admin', 'moderator') THEN
    RAISE EXCEPTION 'staff only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT s.status::text, jsonb_build_object('name', s.name, 'date', s.date, 'time', s.time, 'venue', s.venue)
    INTO v_status, v_session
    FROM public.sessions s WHERE s.id = p_session_id FOR UPDATE;
  IF v_status IS NULL THEN
    RAISE EXCEPTION 'session_not_found: this session does not exist' USING ERRCODE = 'P0001';
  END IF;
  IF v_status = 'complete' THEN
    RAISE EXCEPTION 'session_finished: a finished session cannot be cancelled' USING ERRCODE = 'P0001';
  END IF;
  v_count := public.queue_email_to_session(p_session_id, 'cancelled', 'cancelled:' || p_session_id,
                                           jsonb_build_object('session', v_session));
  DELETE FROM public.sessions s WHERE s.id = p_session_id;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.queue_session_changed_email(uuid, jsonb), public.delete_session_and_email(uuid) FROM PUBLIC, anonymous;
GRANT EXECUTE ON FUNCTION public.queue_session_changed_email(uuid, jsonb), public.delete_session_and_email(uuid) TO authenticated;

-- =============================================================
-- Migration 112: the admin sends the "new sessions" email with a button (Neon only)
-- Owner, 2026-12-24: open all new sessions first, then tap once. Each player gets one email that lists all of them.
--
-- The rows come from the same tables as migration 111. session_open_emails still stops a second email about a session.
-- The daily run (12:00 Manila) uses the same function, so sessions that nobody announced are not forgotten.
--
-- Apply this before the emails Function that calls queue_new_sessions goes live.
-- After it: neon data-api refresh-schema for the branch.
-- Test: npx vite-node scripts/neon/tests/email-notifications.ts (Neon dev, always rolls back).
-- =============================================================

-- One email for each active player, for all open sessions that were not announced. One statement, so the sessions are
-- marked and the emails are queued together, and two calls at the same time cannot both send. Not for app roles.
CREATE FUNCTION public.queue_new_sessions(p_today date) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH fresh AS (
    INSERT INTO public.session_open_emails (session_id)
    SELECT s.id FROM public.sessions s WHERE s.status = 'registration_open' AND s.date >= p_today
    ON CONFLICT (session_id) DO NOTHING
    RETURNING session_id
  ), bundle AS (
    SELECT jsonb_agg(f.session_id) AS ids, min(f.session_id::text) AS first_id FROM fresh f HAVING count(*) > 0
  ), queued AS (
    INSERT INTO public.email_queue (user_id, kind, dedupe_key, payload)
    SELECT p.id, 'new_sessions', 'new_sessions:' || b.first_id, jsonb_build_object('session_ids', b.ids)
      FROM bundle b CROSS JOIN public.profiles p
     WHERE p.is_active AND NOT p.is_guest AND p.email IS NOT NULL
    ON CONFLICT (user_id, dedupe_key) DO NOTHING
    RETURNING 1
  )
  SELECT count(*)::integer FROM queued;
$$;

REVOKE ALL ON FUNCTION public.queue_new_sessions(date) FROM PUBLIC, anonymous, authenticated;

-- The open sessions that players did not get an email about.
CREATE FUNCTION public.unannounced_sessions() RETURNS TABLE (id uuid, name text, date date)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.is_app_caller() AND coalesce(public.caller_role(), '') NOT IN ('admin', 'moderator') THEN
    RAISE EXCEPTION 'staff only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT s.id, s.name, s.date FROM public.sessions s
     WHERE s.status = 'registration_open' AND s.date >= (now() AT TIME ZONE 'Asia/Manila')::date
       AND NOT EXISTS (SELECT 1 FROM public.session_open_emails e WHERE e.session_id = s.id)
     ORDER BY s.date, s.time;
END;
$$;

-- The button. Returns the number of emails.
CREATE FUNCTION public.email_new_sessions() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.is_app_caller() AND coalesce(public.caller_role(), '') NOT IN ('admin', 'moderator') THEN
    RAISE EXCEPTION 'staff only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN public.queue_new_sessions((now() AT TIME ZONE 'Asia/Manila')::date);
END;
$$;

REVOKE ALL ON FUNCTION public.unannounced_sessions(), public.email_new_sessions() FROM PUBLIC, anonymous;
GRANT EXECUTE ON FUNCTION public.unannounced_sessions(), public.email_new_sessions() TO authenticated;

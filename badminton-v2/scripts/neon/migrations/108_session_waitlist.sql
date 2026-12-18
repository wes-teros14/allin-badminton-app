-- =============================================================
-- Migration 108: session waitlist (Neon only)
--
-- Owner, 2026-12-18 (plan: tasks/waitlist-plan.md). When a session is full, a player joins a waitlist. The list
-- keeps the join order and shows it. The admin picks who moves in and may skip the order. No notification is
-- sent: the admin tells the player in the group chat. (106 is reserved for the counter removal.)
--
-- Rules, in the database:
--  1. A player may join only while the session is registration_open, and only if the session is full OR
--     someone is already on the waitlist. Otherwise join_waitlist raises not_full and the client registers
--     the player normally.
--  2. While anyone is on the waitlist, a self-registration (source = 'self') is refused with session_full,
--     even if a spot is open. A spot opened by a removal is filled only by the admin: "Move in" or "Add player".
--  3. Move in (admin only) works while registration_open or registration_closed. It adds the registration with
--     source = 'admin' (so the player is not in Early Bird) and removes the waitlist row. No spot means session_full.
--     Closing registration deactivates the invitation, and the limit trigger then lets any insert pass. So Move in
--     reads max_players from the LATEST invitation, active or not, and checks the roster size itself.
--  4. A player may delete their own waitlist row (leave). The admin may delete any row. Nobody else.
--  5. Closing registration keeps the waitlist, for a reopen.
--  6. Any registration for the player removes their waitlist row (covers "Add player" of a waitlisted person).
--
-- join_waitlist and the limit trigger lock the session row (FOR UPDATE) so "join" and "register" cannot race.
-- This also closes an older race: two sign-ups for the last spot at the same moment.
--
-- Live: every change to session_waitlist sends a message on session:<id> and user:<player>, like registrations.
-- Test: scripts/neon/tests/waitlist-rls.sql.
-- =============================================================

CREATE TABLE public.session_waitlist (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID        NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  player_id  UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- clock_timestamp(), not now(): two joins in one transaction still keep their order.
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (session_id, player_id)
);

CREATE INDEX session_waitlist_session_created ON public.session_waitlist (session_id, created_at);

ALTER TABLE public.session_waitlist ENABLE ROW LEVEL SECURITY;

-- Every signed-in player reads every row: names are as public as the roster, and the card needs "N waitlisted".
CREATE POLICY "session_waitlist: signed-in read"
  ON public.session_waitlist
  FOR SELECT
  TO authenticated
  USING (true);

-- A player deletes only their own row. The admin deletes any row (same people who remove a registration).
CREATE POLICY "session_waitlist: leave own"
  ON public.session_waitlist
  FOR DELETE
  TO authenticated
  USING (player_id = auth.uid());

CREATE POLICY "session_waitlist: admin delete"
  ON public.session_waitlist
  FOR DELETE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- No INSERT or UPDATE grant: rows are made only by join_waitlist.
GRANT SELECT, DELETE ON public.session_waitlist TO authenticated;

-- ---------- join ----------
-- Returns the player's place (1 = first). A second call returns the same place.
CREATE FUNCTION public.join_waitlist(p_session_id uuid) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  me         uuid := auth.uid();
  v_status   text;
  v_max      int;
  v_count    int;
  v_waiting  int;
  v_created  timestamptz;
  v_id       uuid;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'Sign in to join the waitlist.' USING ERRCODE = '42501';
  END IF;

  -- One at a time per session: join, register and move in cannot race.
  SELECT s.status::text INTO v_status FROM public.sessions s WHERE s.id = p_session_id FOR UPDATE;
  IF v_status IS NULL THEN
    RAISE EXCEPTION 'session_not_found: this session does not exist' USING ERRCODE = 'P0001';
  END IF;
  IF v_status <> 'registration_open' THEN
    RAISE EXCEPTION 'registration_not_open: registration is not open for this session' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (SELECT 1 FROM public.session_registrations sr WHERE sr.session_id = p_session_id AND sr.player_id = me) THEN
    RAISE EXCEPTION 'already_registered: you are already registered for this session' USING ERRCODE = 'P0001';
  END IF;

  SELECT w.id, w.created_at INTO v_id, v_created
    FROM public.session_waitlist w WHERE w.session_id = p_session_id AND w.player_id = me;
  IF v_id IS NULL THEN
    SELECT i.max_players INTO v_max
      FROM public.session_invitations i WHERE i.session_id = p_session_id AND i.is_active = true LIMIT 1;
    SELECT count(*) INTO v_count FROM public.session_registrations sr WHERE sr.session_id = p_session_id;
    SELECT count(*) INTO v_waiting FROM public.session_waitlist w WHERE w.session_id = p_session_id;

    IF NOT ((v_max IS NOT NULL AND v_count >= v_max) OR v_waiting > 0) THEN
      RAISE EXCEPTION 'not_full: the session still has a spot, register instead' USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO public.session_waitlist (session_id, player_id) VALUES (p_session_id, me)
      RETURNING id, created_at INTO v_id, v_created;
  END IF;

  RETURN (SELECT count(*)::int FROM public.session_waitlist w
           WHERE w.session_id = p_session_id AND (w.created_at, w.id) <= (v_created, v_id));
END;
$$;

REVOKE ALL ON FUNCTION public.join_waitlist(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_waitlist(uuid) TO authenticated;

-- ---------- move in (admin) ----------
-- "App caller" = a Data API request (see migration 100). Owner SQL is not an app caller and is not restricted.
CREATE FUNCTION public.move_in_from_waitlist(p_waitlist_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_session uuid;
  v_player  uuid;
  v_status  text;
  v_max     int;
  v_count   int;
BEGIN
  IF public.is_app_caller() AND public.caller_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Only an admin can move a player in.' USING ERRCODE = '42501';
  END IF;

  SELECT w.session_id, w.player_id INTO v_session, v_player FROM public.session_waitlist w WHERE w.id = p_waitlist_id;
  IF v_session IS NULL THEN
    RAISE EXCEPTION 'not_waitlisted: this player is no longer on the waitlist' USING ERRCODE = 'P0001';
  END IF;

  SELECT s.status::text INTO v_status FROM public.sessions s WHERE s.id = v_session FOR UPDATE;
  IF v_status NOT IN ('registration_open', 'registration_closed') THEN
    RAISE EXCEPTION 'registration_locked: the schedule is made, players cannot move in now' USING ERRCODE = 'P0001';
  END IF;

  -- The limit trigger does not see a closed session (its invitation is inactive), so check the limit here:
  -- the latest invitation holds it, active or not (Reopen Registration uses the same row).
  SELECT i.max_players INTO v_max
    FROM public.session_invitations i WHERE i.session_id = v_session ORDER BY i.created_at DESC LIMIT 1;
  SELECT count(*) INTO v_count FROM public.session_registrations sr WHERE sr.session_id = v_session;
  IF v_max IS NOT NULL AND v_count >= v_max THEN
    RAISE EXCEPTION 'session_full: maximum of % players already registered', v_max USING ERRCODE = 'P0001';
  END IF;

  -- The trigger below removes the waitlist row; the DELETE after the insert is the same, in case it is missing.
  INSERT INTO public.session_registrations (session_id, player_id, source) VALUES (v_session, v_player, 'admin');
  DELETE FROM public.session_waitlist WHERE id = p_waitlist_id;
END;
$$;

REVOKE ALL ON FUNCTION public.move_in_from_waitlist(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.move_in_from_waitlist(uuid) TO authenticated;

-- ---------- limit trigger: rule 2 ----------
-- Same as migration 020, plus the waitlist rule and the session lock.
CREATE OR REPLACE FUNCTION public.check_registration_limit()
RETURNS TRIGGER AS $$
DECLARE
  v_max_players INT;
  v_current_count INT;
BEGIN
  -- Same lock as join_waitlist, so a join and a sign-up cannot pass each other.
  PERFORM 1 FROM public.sessions WHERE id = NEW.session_id FOR UPDATE;

  SELECT max_players INTO v_max_players
  FROM public.session_invitations
  WHERE session_id = NEW.session_id
    AND is_active = true
  LIMIT 1;

  -- No active invitation or no limit set: allow the insert.
  IF v_max_players IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO v_current_count
  FROM public.session_registrations
  WHERE session_id = NEW.session_id;

  IF v_current_count >= v_max_players THEN
    RAISE EXCEPTION 'session_full: maximum of % players already registered', v_max_players;
  END IF;

  -- A player who signs up alone cannot take a spot while others wait. Admin inserts (Add player, Move in) can.
  IF NEW.source = 'self'
     AND EXISTS (SELECT 1 FROM public.session_waitlist WHERE session_id = NEW.session_id) THEN
    RAISE EXCEPTION 'session_full: the waitlist is not empty, the admin picks who moves in';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ---------- rule 6: a registration removes the player's waitlist row ----------
CREATE FUNCTION public.remove_waitlist_row_on_register() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.session_waitlist WHERE session_id = NEW.session_id AND player_id = NEW.player_id;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.remove_waitlist_row_on_register() FROM PUBLIC, anonymous, authenticated;

CREATE TRIGGER remove_waitlist_row
  AFTER INSERT ON public.session_registrations
  FOR EACH ROW EXECUTE FUNCTION public.remove_waitlist_row_on_register();

-- ---------- live messages ----------
CREATE FUNCTION public.rt_waitlist_changed() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
declare
  r record;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  perform public.rt_send_once(
    'session:' || r.session_id,
    jsonb_build_object('table', 'session_waitlist', 'op', tg_op),
    'session_waitlist|' || tg_op
  );
  perform public.rt_send_once(
    'user:' || r.player_id,
    jsonb_build_object('table', 'session_waitlist', 'op', tg_op, 'session_id', r.session_id),
    'session_waitlist|' || tg_op || '|' || r.session_id
  );
  return null;
end;
$$;

REVOKE ALL ON FUNCTION public.rt_waitlist_changed() FROM PUBLIC, anonymous, authenticated;

CREATE TRIGGER rt_broadcast
  AFTER INSERT OR UPDATE OR DELETE ON public.session_waitlist
  FOR EACH ROW EXECUTE FUNCTION public.rt_waitlist_changed();

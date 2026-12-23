-- Open play sessions (migration 110). Runs on Neon dev and ALWAYS rolls back.
--   node scripts/neon/run-dev.mjs scripts/neon/tests/open-play.sql
-- Expect the "rolled back:" line to list only PASS rows. Uses Dev Live Session and its players.
DO $$
DECLARE
  live    uuid := 'dddddddd-0000-4000-8000-000000000005';
  admin_  uuid := 'd5b89b34-afe0-4b5a-9cba-68aa2756898d';
  op      uuid := gen_random_uuid();
  p       uuid[];
  outsider uuid;
  report  text := '';
  refused boolean;
  changed int;
BEGIN
  SELECT array_agg(x.player_id) INTO p FROM (
    SELECT sr.player_id FROM public.session_registrations sr JOIN public.profiles pr ON pr.id = sr.player_id
    WHERE sr.session_id = live AND pr.role = 'player' AND NOT pr.is_guest LIMIT 4) x;
  IF coalesce(array_length(p, 1), 0) < 4 THEN RAISE EXCEPTION 'fixture: Dev Live Session needs 4 players'; END IF;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  INSERT INTO public.sessions (id, name, date, created_by, court_count) VALUES (op, 'open play test', current_date, admin_, 1);
  report := report || format(E'\n%s a new session is scheduled by default',
    CASE WHEN (SELECT NOT s.open_play FROM public.sessions s WHERE s.id = op) THEN 'PASS' ELSE 'FAIL' END);

  UPDATE public.sessions SET open_play = true, status = 'registration_closed' WHERE id = op;
  GET DIAGNOSTICS changed = ROW_COUNT;
  report := report || format(E'\n%s the admin can set open play', CASE WHEN changed = 1 THEN 'PASS' ELSE 'FAIL' END);

  refused := false;
  BEGIN
    INSERT INTO public.matches (session_id, queue_position, team1_player1_id, team1_player2_id, team2_player1_id, team2_player2_id)
    VALUES (op, 1, p[1], p[2], p[3], p[4]);
  EXCEPTION WHEN check_violation THEN refused := true; END;
  report := report || format(E'\n%s a game in an open play session is refused', CASE WHEN refused THEN 'PASS' ELSE 'FAIL' END);

  refused := false;
  BEGIN
    UPDATE public.sessions SET open_play = true WHERE id = live;
  EXCEPTION WHEN check_violation THEN refused := true; END;
  report := report || format(E'\n%s a session with games cannot become open play', CASE WHEN refused THEN 'PASS' ELSE 'FAIL' END);

  UPDATE public.sessions SET open_play = false WHERE id = op;
  INSERT INTO public.matches (session_id, queue_position, team1_player1_id, team1_player2_id, team2_player1_id, team2_player2_id)
  VALUES (op, 1, p[1], p[2], p[3], p[4]);
  report := report || format(E'\n%s a normal session still takes games',
    CASE WHEN (SELECT count(*) FROM public.matches m WHERE m.session_id = op) = 1 THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';
  DELETE FROM public.matches WHERE session_id = op;
  UPDATE public.sessions SET open_play = true WHERE id = op;
  INSERT INTO public.session_registrations (session_id, player_id, source) VALUES (op, p[1], 'admin');

  -- Start, then the album rule, then finish, as the app does.
  EXECUTE 'SET LOCAL ROLE authenticated';
  UPDATE public.sessions SET status = 'in_progress' WHERE id = op AND status = 'registration_closed' AND open_play;
  GET DIAGNOSTICS changed = ROW_COUNT;
  report := report || format(E'\n%s it starts with no games', CASE WHEN changed = 1 THEN 'PASS' ELSE 'FAIL' END);
  UPDATE public.sessions SET status = 'complete', completed_at = now() WHERE id = op;
  GET DIAGNOSTICS changed = ROW_COUNT;
  report := report || format(E'\n%s it finishes with no games', CASE WHEN changed = 1 THEN 'PASS' ELSE 'FAIL' END);
  report := report || format(E'\n%s Finance lists it',
    CASE WHEN EXISTS (SELECT 1 FROM public.get_session_finance() f WHERE f.session_id = op) THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';

  -- A player cannot change it. The two ids must differ, or this control proves nothing.
  outsider := p[1];
  IF outsider = admin_ THEN RAISE EXCEPTION 'fixture: the player is the admin'; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', outsider, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  UPDATE public.sessions SET open_play = false WHERE id = op;
  GET DIAGNOSTICS changed = ROW_COUNT;
  report := report || format(E'\n%s a player cannot change open play', CASE WHEN changed = 0 THEN 'PASS' ELSE 'FAIL' END);
  report := report || format(E'\n%s a player can read it',
    CASE WHEN (SELECT s.open_play FROM public.sessions s WHERE s.id = op) THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';

  RAISE EXCEPTION '%', report;
END
$$;

-- Migration 105 test: gallery rule without the counters + the my_results doorbell. Runs on Neon dev and ALWAYS
-- rolls back: it ends by raising the report as an error, so nothing it changes is kept.
--   node scripts/neon/run-dev.mjs scripts/neon/tests/counter-replacements.sql
-- Expect the "rolled back:" line to list only PASS rows.
DO $$
DECLARE
  live   uuid := 'dddddddd-0000-4000-8000-000000000005';  -- Dev Live Session (in_progress)
  done_  uuid := 'dddddddd-0000-4000-8000-000000000004';  -- Dev Session 4 (complete, has results)
  admin_ uuid := 'd5b89b34-afe0-4b5a-9cba-68aa2756898d';
  jane   uuid := 'de296a4b-6446-436d-8ad8-ab712cd190bb';
  kim    uuid := 'a9a094ad-3141-41cf-aab8-264671c7a5e9';
  raj    uuid := '916208b8-35e0-4fc2-81c6-8dc529fc49cc';
  report text := '';
  ok     boolean;
  g      uuid;      -- a queued game of the live session
  players uuid[];
  before_id bigint;
  n int;
  per_player int[];
  regs int;
  p uuid;
BEGIN
  -- ===== gallery_can_view =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub', jane, 'role', 'authenticated')::text, true);
  ok := public.gallery_can_view();
  report := report || format(E'\n%s G1 registered for a complete session -> can view (%s)', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END, ok);

  DELETE FROM public.session_registrations r USING public.sessions s
   WHERE r.session_id = s.id AND s.status = 'complete' AND r.player_id = kim;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', kim, 'role', 'authenticated')::text, true);
  ok := public.gallery_can_view();
  report := report || format(E'\n%s G2 no complete-session registration -> cannot view (%s)', CASE WHEN NOT ok THEN 'PASS' ELSE 'FAIL' END, ok);

  INSERT INTO public.session_registrations (session_id, player_id) VALUES (done_, kim);
  ok := public.gallery_can_view();
  report := report || format(E'\n%s G3 one complete-session registration -> can view (%s)', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END, ok);

  UPDATE public.profiles SET is_guest = true WHERE id = raj;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', raj, 'role', 'authenticated')::text, true);
  ok := public.gallery_can_view();
  report := report || format(E'\n%s G4 guest -> cannot view (%s)', CASE WHEN NOT ok THEN 'PASS' ELSE 'FAIL' END, ok);

  DELETE FROM public.session_registrations WHERE player_id = admin_;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_, 'role', 'authenticated')::text, true);
  ok := public.gallery_can_view();
  report := report || format(E'\n%s G5 admin with no registrations -> can view (%s)', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END, ok);

  -- ===== doorbell: result added =====
  SELECT m.id, ARRAY[m.team1_player1_id, m.team1_player2_id, m.team2_player1_id, m.team2_player2_id]
    INTO g, players
  FROM public.matches m
  WHERE m.session_id = live AND m.status = 'queued'
    AND NOT EXISTS (SELECT 1 FROM public.match_results r WHERE r.match_id = m.id)
  ORDER BY m.queue_position LIMIT 1;
  IF g IS NULL THEN RAISE EXCEPTION 'fixture: Dev Live Session needs a queued game without a result'; END IF;

  SELECT coalesce(max(id), 0) INTO before_id FROM public.live_messages;
  INSERT INTO public.match_results (match_id, winning_pair_index, game_number) VALUES (g, 1, 1);
  SELECT array_agg((SELECT count(*) FROM public.live_messages lm
                     WHERE lm.id > before_id AND lm.topic = 'user:' || x AND lm.msg->>'table' = 'my_results')::int)
    INTO per_player FROM unnest(players) x;
  report := report || format(E'\n%s D1 result added -> one my_results message to each of the 4 players (%s)',
    CASE WHEN per_player = ARRAY[1,1,1,1] THEN 'PASS' ELSE 'FAIL' END, per_player);

  -- ===== doorbell: admin changes the winner (delete + insert in one call) =====
  -- Clear this transaction's dedupe guards so the next call is counted on its own.
  FOREACH p IN ARRAY players LOOP
    PERFORM set_config('rt_sent.k' || md5('user:' || p || '|my_results'), '', true);
  END LOOP;
  SELECT coalesce(max(id), 0) INTO before_id FROM public.live_messages;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM public.admin_set_match_result(g, 'team2');
  EXECUTE 'RESET ROLE';
  SELECT array_agg((SELECT count(*) FROM public.live_messages lm
                     WHERE lm.id > before_id AND lm.topic = 'user:' || x AND lm.msg->>'table' = 'my_results')::int)
    INTO per_player FROM unnest(players) x;
  report := report || format(E'\n%s D2 Data-page winner change -> still one message per player (%s)',
    CASE WHEN per_player = ARRAY[1,1,1,1] THEN 'PASS' ELSE 'FAIL' END, per_player);

  -- ===== doorbell: session becomes complete =====
  SELECT coalesce(max(id), 0) INTO before_id FROM public.live_messages;
  PERFORM set_config('request.jwt.claims', '', true);
  SELECT count(DISTINCT player_id) INTO regs FROM public.session_registrations WHERE session_id = live;
  -- reset guards for every registrant
  FOR p IN SELECT player_id FROM public.session_registrations WHERE session_id = live LOOP
    PERFORM set_config('rt_sent.k' || md5('user:' || p || '|my_results'), '', true);
  END LOOP;
  UPDATE public.sessions SET status = 'complete' WHERE id = live;
  SELECT count(*) INTO n FROM public.live_messages lm
   WHERE lm.id > before_id AND lm.msg->>'table' = 'my_results'
     AND lm.topic IN (SELECT 'user:' || player_id FROM public.session_registrations WHERE session_id = live);
  report := report || format(E'\n%s D3 session complete -> one message per registrant (%s of %s)',
    CASE WHEN n = regs AND regs > 0 THEN 'PASS' ELSE 'FAIL' END, n, regs);

  -- ===== a session deleted with its results must still delete =====
  SELECT count(*) INTO n FROM public.match_results r JOIN public.matches m ON m.id = r.match_id WHERE m.session_id = done_;
  ok := true;
  BEGIN
    DELETE FROM public.sessions WHERE id = done_;
  EXCEPTION WHEN OTHERS THEN
    ok := false;
    report := report || format(E'\n   (delete error: %s)', SQLERRM);
  END;
  report := report || format(E'\n%s D4 deleting a session with %s results succeeds', CASE WHEN ok AND n > 0 THEN 'PASS' ELSE 'FAIL' END, n);
  SELECT count(*) INTO n FROM public.live_messages WHERE topic IS NULL OR topic = 'user:';
  report := report || format(E'\n%s D5 no message with an empty topic (%s)', CASE WHEN n = 0 THEN 'PASS' ELSE 'FAIL' END, n);

  RAISE EXCEPTION 'COUNTER REPLACEMENTS REPORT (rolled back)%', report;
END $$;

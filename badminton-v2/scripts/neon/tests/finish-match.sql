-- finish_match + server game times test (migration 103). Runs on Neon dev and ALWAYS rolls back: it ends by
-- raising the report as an error, so nothing it changes is kept.
--   NEON_DATABASE_URL="$(neon cs dev --project-id lucky-heart-02739020 --database-name neondb)" \
--     node scripts/neon/run-dev.mjs scripts/neon/tests/finish-match.sql
-- Expect the "rolled back:" line to list only PASS rows.
-- Uses Dev Live Session (in progress, games on courts 1 and 2, the rest queued).
DO $$
DECLARE
  live    uuid := 'dddddddd-0000-4000-8000-000000000005';
  admin_  uuid := 'd5b89b34-afe0-4b5a-9cba-68aa2756898d';
  mod_    uuid := '2754a4d9-d34a-4327-a30c-04a55cc6e97c';  -- John
  jane    uuid := 'de296a4b-6446-436d-8ad8-ab712cd190bb';
  report  text := '';
  c1      uuid;  -- playing on court 1
  c2      uuid;  -- playing on court 2
  head1   uuid;  -- queue head before the first finish
  head2   uuid;  -- the game after it
  res     jsonb;
  r       record;
  n       int;
  ok      boolean;
  kept    timestamptz;
BEGIN
  SELECT id INTO c1 FROM public.matches WHERE session_id = live AND status = 'playing' AND court_number = 1;
  SELECT id INTO c2 FROM public.matches WHERE session_id = live AND status = 'playing' AND court_number = 2;
  SELECT id INTO head1 FROM public.matches WHERE session_id = live AND status = 'queued' ORDER BY queue_position LIMIT 1;
  SELECT id INTO head2 FROM public.matches WHERE session_id = live AND status = 'queued' ORDER BY queue_position OFFSET 1 LIMIT 1;
  IF c1 IS NULL OR c2 IS NULL OR head1 IS NULL OR head2 IS NULL OR head1 = head2 THEN
    RAISE EXCEPTION 'fixture: Dev Live Session needs games on courts 1 and 2 and two queued games';
  END IF;
  DELETE FROM public.match_results WHERE match_id IN (c1, c2);  -- owner only; rolled back at the end

  -- ===== a player may not finish games =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub', jane, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := false;
  BEGIN
    PERFORM public.finish_match(c1, 'team1');
  EXCEPTION WHEN insufficient_privilege THEN ok := true;
  END;
  EXECUTE 'RESET ROLE';
  SELECT status INTO r FROM public.matches WHERE id = c1;
  report := report || format(E'\n%s player is refused and the game stays playing (%s)',
    CASE WHEN ok AND r.status = 'playing' THEN 'PASS' ELSE 'FAIL' END, r.status);

  -- ===== moderator finishes court 1, team 1 won =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub', mod_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  res := public.finish_match(c1, 'team1');
  EXECUTE 'RESET ROLE';
  SELECT status, duration_seconds, started_at INTO r FROM public.matches WHERE id = c1;
  report := report || format(E'\n%s moderator finish: complete, winner saved, reported finished (%s)',
    CASE WHEN (res->>'finished')::boolean AND r.status = 'complete'
              AND res->'results' = '[{"game_number": 1, "winning_pair_index": 1}]'::jsonb
              AND (SELECT count(*) FROM public.match_results WHERE match_id = c1) = 1
         THEN 'PASS' ELSE 'FAIL' END, res);
  report := report || format(E'\n%s game length measured with the server clock (%s s)',
    CASE WHEN r.duration_seconds = GREATEST(0, floor(extract(epoch FROM now() - r.started_at)))::int THEN 'PASS' ELSE 'FAIL' END,
    r.duration_seconds);
  SELECT status, court_number, started_at INTO r FROM public.matches WHERE id = head1;
  report := report || format(E'\n%s queue head starts on court 1 at server time (%s, court %s)',
    CASE WHEN (res->>'promoted_match_id')::uuid = head1 AND r.status = 'playing' AND r.court_number = 1
              AND r.started_at = now() THEN 'PASS' ELSE 'FAIL' END, r.status, r.court_number);

  -- ===== a second tap with a different winner changes nothing =====
  EXECUTE 'SET LOCAL ROLE authenticated';
  res := public.finish_match(c1, 'team2');
  EXECUTE 'RESET ROLE';
  SELECT count(*) INTO n FROM public.matches WHERE session_id = live AND status = 'playing';
  report := report || format(E'\n%s second tap: not finished again, first winner kept, no extra game started (%s)',
    CASE WHEN NOT (res->>'finished')::boolean AND res->>'status' = 'complete'
              AND res->'results' = '[{"game_number": 1, "winning_pair_index": 1}]'::jsonb
              AND res->'promoted_match_id' = 'null'::jsonb AND n = 2
         THEN 'PASS' ELSE 'FAIL' END, res);

  -- ===== admin finishes court 2 as a 1-1 draw =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  res := public.finish_match(c2, '1-1');
  EXECUTE 'RESET ROLE';
  SELECT status, court_number INTO r FROM public.matches WHERE id = head2;
  report := report || format(E'\n%s admin 1-1: two result rows, next queued game on court 2 (%s)',
    CASE WHEN res->'results' = '[{"game_number": 1, "winning_pair_index": 1}, {"game_number": 2, "winning_pair_index": 2}]'::jsonb
              AND (res->>'promoted_match_id')::uuid = head2 AND r.status = 'playing' AND r.court_number = 2
         THEN 'PASS' ELSE 'FAIL' END, res);

  -- ===== unknown outcome =====
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := false;
  BEGIN
    PERFORM public.finish_match(head1, 'team3');
  EXCEPTION WHEN invalid_parameter_value THEN ok := true;
  END;
  EXECUTE 'RESET ROLE';
  SELECT status INTO r FROM public.matches WHERE id = head1;
  report := report || format(E'\n%s unknown outcome is refused, game stays playing (%s)',
    CASE WHEN ok AND r.status = 'playing' THEN 'PASS' ELSE 'FAIL' END, r.status);

  -- ===== a result saved first by an old-app phone is kept =====
  INSERT INTO public.match_results (match_id, winning_pair_index, game_number) VALUES (head1, 2, 1);
  EXECUTE 'SET LOCAL ROLE authenticated';
  res := public.finish_match(head1, 'team1', false);
  EXECUTE 'RESET ROLE';
  SELECT status INTO r FROM public.matches WHERE id = head1;
  report := report || format(E'\n%s existing result kept, no duplicate, no promote when asked not to (%s)',
    CASE WHEN (res->>'finished')::boolean AND r.status = 'complete'
              AND res->'results' = '[{"game_number": 1, "winning_pair_index": 2}]'::jsonb
              AND res->'promoted_match_id' = 'null'::jsonb
         THEN 'PASS' ELSE 'FAIL' END, res);

  -- ===== finish with no winner, empty queue =====
  UPDATE public.matches SET status = 'complete' WHERE session_id = live AND status = 'queued';
  EXECUTE 'SET LOCAL ROLE authenticated';
  res := public.finish_match(head2, 'none');
  EXECUTE 'RESET ROLE';
  report := report || format(E'\n%s no winner + empty queue: finished, no results, nothing promoted (%s)',
    CASE WHEN (res->>'finished')::boolean AND res->'results' = '[]'::jsonb AND res->'promoted_match_id' = 'null'::jsonb
         THEN 'PASS' ELSE 'FAIL' END, res);

  -- ===== old-app direct writes get server times =====
  UPDATE public.matches SET status = 'playing', court_number = 1, started_at = '2000-01-01T00:00:00Z' WHERE id = c1;
  SELECT started_at INTO r FROM public.matches WHERE id = c1;
  report := report || format(E'\n%s a phone-supplied start time is replaced by the server time (%s)',
    CASE WHEN r.started_at = now() THEN 'PASS' ELSE 'FAIL' END, r.started_at);
  UPDATE public.matches SET status = 'complete', duration_seconds = 99999 WHERE id = c1;
  SELECT duration_seconds INTO r FROM public.matches WHERE id = c1;
  report := report || format(E'\n%s a phone-supplied game length is replaced by the server''s (%s s)',
    CASE WHEN r.duration_seconds = 0 THEN 'PASS' ELSE 'FAIL' END, r.duration_seconds);
  -- c2 still has its seeded (past) start time: an edit that does not touch it must keep it.
  SELECT started_at INTO kept FROM public.matches WHERE id = c2;
  UPDATE public.matches SET queue_position = queue_position WHERE id = c2;
  SELECT started_at INTO r FROM public.matches WHERE id = c2;
  report := report || format(E'\n%s an edit that does not touch the start time keeps it (%s)',
    CASE WHEN kept IS NOT NULL AND kept <> now() AND r.started_at = kept THEN 'PASS' ELSE 'FAIL' END, r.started_at);

  RAISE EXCEPTION '%', report;
END
$$;

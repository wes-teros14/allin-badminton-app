-- Finish Session takes games off court, back to the queue (migration 104). Runs on Neon dev and ALWAYS rolls back.
--   NEON_DATABASE_URL="$(neon cs dev --project-id lucky-heart-02739020 --database-name neondb)" \
--     node scripts/neon/run-dev.mjs scripts/neon/tests/finish-session-courts.sql
-- Expect the "rolled back:" line to list only PASS rows. Uses Dev Live Session (in progress).
DO $$
DECLARE
  live     uuid := 'dddddddd-0000-4000-8000-000000000005';
  admin_   uuid := 'd5b89b34-afe0-4b5a-9cba-68aa2756898d';
  report   text := '';
  playing  int;
  queued   int;
  r        record;
  on_court uuid[];
  before   int;
BEGIN
  SELECT array_agg(id) INTO on_court FROM public.matches WHERE session_id = live AND status = 'playing';
  SELECT count(*) INTO before FROM public.match_results WHERE match_id = ANY(on_court);
  SELECT count(*) FILTER (WHERE status = 'playing'), count(*) FILTER (WHERE status = 'queued')
    INTO playing, queued FROM public.matches WHERE session_id = live;
  IF playing = 0 THEN RAISE EXCEPTION 'fixture: Dev Live Session needs a game on court'; END IF;

  -- Finish Session as the admin, through the API role, like the app does.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  UPDATE public.sessions SET status = 'complete', completed_at = now() WHERE id = live;
  EXECUTE 'RESET ROLE';

  SELECT count(*) FILTER (WHERE status = 'playing') AS p, count(*) FILTER (WHERE status = 'queued') AS q
    INTO r FROM public.matches WHERE session_id = live;
  report := report || format(E'\n%s no game left on court (%s were playing, %s now)',
    CASE WHEN r.p = 0 THEN 'PASS' ELSE 'FAIL' END, playing, r.p);
  report := report || format(E'\n%s the games that were on court are back in the queue (%s queued before, %s after)',
    CASE WHEN r.q = queued + playing THEN 'PASS' ELSE 'FAIL' END, queued, r.q);
  report := report || format(E'\n%s they have no court and no start time, and no result was added (%s results before)',
    CASE WHEN (SELECT bool_and(status = 'queued' AND court_number IS NULL AND started_at IS NULL) FROM public.matches WHERE id = ANY(on_court))
              AND (SELECT count(*) FROM public.match_results WHERE match_id = ANY(on_court)) = before THEN 'PASS' ELSE 'FAIL' END,
    before);
  report := report || format(E'\n%s no cheers become owed: none of them is complete (%s)',
    CASE WHEN NOT EXISTS (SELECT 1 FROM public.matches WHERE id = ANY(on_court) AND status = 'complete') THEN 'PASS' ELSE 'FAIL' END,
    array_length(on_court, 1));

  -- Another game put on court after the finish (e.g. an admin correction) is not closed by re-saving the session.
  UPDATE public.matches SET status = 'playing', court_number = 1, started_at = now()
  WHERE id = (SELECT id FROM public.matches WHERE session_id = live AND status = 'queued' ORDER BY queue_position LIMIT 1);
  UPDATE public.sessions SET status = 'complete' WHERE id = live;
  report := report || format(E'\n%s re-saving a complete session does not fire again (%s on court)',
    CASE WHEN (SELECT count(*) FROM public.matches WHERE session_id = live AND status = 'playing') = 1 THEN 'PASS' ELSE 'FAIL' END,
    (SELECT count(*) FROM public.matches WHERE session_id = live AND status = 'playing'));

  RAISE EXCEPTION '%', report;
END
$$;

-- Warmups rules test (migration 107). Runs on Neon dev and ALWAYS rolls back: it ends by raising the report as
-- an error, so nothing it changes is kept.
--   node scripts/neon/run-dev.mjs scripts/neon/tests/warmups-rls.sql
-- Expect the "rolled back:" line to list only PASS rows.
DO $$
DECLARE
  admin_ uuid := 'd5b89b34-afe0-4b5a-9cba-68aa2756898d';
  mod_   uuid := '2754a4d9-d34a-4327-a30c-04a55cc6e97c';  -- John, a moderator
  jane   uuid := 'de296a4b-6446-436d-8ad8-ab712cd190bb';
  report text := '';
  n int;
  ok boolean;
  ids uuid[];
  first_id uuid;
  new_id uuid;
BEGIN
  -- 00. Seed: 15 rows, positions 1..15
  SELECT count(*), array_agg(we.id ORDER BY we.position) INTO n, ids FROM public.warmup_exercises we;
  report := report || format(E'\n%s 00 seeded with 15 exercises (%s)', CASE WHEN n = 15 THEN 'PASS' ELSE 'FAIL' END, n);
  first_id := ids[1];

  -- 01. A player reads the whole list
  PERFORM set_config('request.jwt.claims', json_build_object('sub', jane, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO n FROM public.warmup_exercises;
  report := report || format(E'\n%s 01 player reads all rows (%s)', CASE WHEN n = 15 THEN 'PASS' ELSE 'FAIL' END, n);

  -- 02. A player cannot add
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := true;
  BEGIN
    INSERT INTO public.warmup_exercises (position, name, sets, amount, unit) VALUES (99, 'Sneaky', 1, 1, 'reps');
    ok := false;
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL;
  END;
  report := report || format(E'\n%s 02 player cannot add', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);

  -- 03. A player's update and delete touch nothing
  EXECUTE 'SET LOCAL ROLE authenticated';
  UPDATE public.warmup_exercises SET name = 'Hacked' WHERE id = first_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  report := report || format(E'\n%s 03 player update changes 0 rows (%s)', CASE WHEN n = 0 THEN 'PASS' ELSE 'FAIL' END, n);
  DELETE FROM public.warmup_exercises WHERE id = first_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  report := report || format(E'\n%s 04 player delete removes 0 rows (%s)', CASE WHEN n = 0 THEN 'PASS' ELSE 'FAIL' END, n);

  -- 05. A player cannot reorder (raises, nothing moves)
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := false;
  BEGIN
    PERFORM public.reorder_warmup_exercises(array_cat(ids[2:15], ARRAY[ids[1]]));
  EXCEPTION WHEN insufficient_privilege THEN ok := true;
  END;
  report := report || format(E'\n%s 05 player reorder is refused', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';
  SELECT position INTO n FROM public.warmup_exercises WHERE id = first_id;
  report := report || format(E'\n%s 06 ...and the first row is still first (%s)', CASE WHEN n = 1 THEN 'PASS' ELSE 'FAIL' END, n);

  -- 07. A moderator cannot add (admin only)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', mod_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := true;
  BEGIN
    INSERT INTO public.warmup_exercises (position, name, sets, amount, unit) VALUES (99, 'Mod row', 1, 1, 'reps');
    ok := false;
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL;
  END;
  report := report || format(E'\n%s 07 moderator cannot add', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';

  -- 08. Admin adds, edits, reorders, deletes
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  INSERT INTO public.warmup_exercises (position, name, sets, amount, unit, updated_by)
    VALUES (16, 'Skipping', 2, 30, 's', admin_) RETURNING id INTO new_id;
  report := report || format(E'\n%s 08 admin adds', CASE WHEN new_id IS NOT NULL THEN 'PASS' ELSE 'FAIL' END);

  EXECUTE 'SET LOCAL ROLE authenticated';
  UPDATE public.warmup_exercises SET hold_seconds = 2, per_side = 'each leg' WHERE id = new_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  report := report || format(E'\n%s 09 admin edits (%s row)', CASE WHEN n = 1 THEN 'PASS' ELSE 'FAIL' END, n);

  -- 10. A stale list (missing the new row) is refused
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := false;
  BEGIN
    PERFORM public.reorder_warmup_exercises(ids);
  EXCEPTION WHEN raise_exception THEN ok := true;
  END;
  report := report || format(E'\n%s 10 reorder with a stale list is refused', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);

  -- 11. A full list puts the new row first
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM public.reorder_warmup_exercises(array_cat(ARRAY[new_id], ids));
  SELECT position INTO n FROM public.warmup_exercises WHERE id = new_id;
  report := report || format(E'\n%s 11 admin reorder moves the new row to 1 (%s)', CASE WHEN n = 1 THEN 'PASS' ELSE 'FAIL' END, n);
  SELECT position INTO n FROM public.warmup_exercises WHERE id = first_id;
  report := report || format(E'\n%s 12 ...and the old first row to 2 (%s)', CASE WHEN n = 2 THEN 'PASS' ELSE 'FAIL' END, n);

  -- 13. Checks: a link that isn't a web address and a bad unit are refused even for the admin; any site is fine
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := true;
  BEGIN
    UPDATE public.warmup_exercises SET video_url = 'javascript:alert(1)' WHERE id = new_id;
    ok := false;
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  report := report || format(E'\n%s 13 non-web link refused', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  UPDATE public.warmup_exercises SET video_url = 'https://vimeo.com/123' WHERE id = new_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  report := report || format(E'\n%s 13b non-YouTube video link accepted (%s row)', CASE WHEN n = 1 THEN 'PASS' ELSE 'FAIL' END, n);
  ok := true;
  BEGIN
    UPDATE public.warmup_exercises SET unit = 'secs' WHERE id = new_id;
    ok := false;
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  report := report || format(E'\n%s 14 unknown unit refused', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);

  EXECUTE 'SET LOCAL ROLE authenticated';
  DELETE FROM public.warmup_exercises WHERE id = new_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  report := report || format(E'\n%s 15 admin deletes (%s row)', CASE WHEN n = 1 THEN 'PASS' ELSE 'FAIL' END, n);
  EXECUTE 'RESET ROLE';

  -- 16. Signed out: no access at all
  ok := false;
  BEGIN
    EXECUTE 'SET LOCAL ROLE anonymous';
    PERFORM count(*) FROM public.warmup_exercises;
  EXCEPTION WHEN insufficient_privilege THEN ok := true;
  END;
  report := report || format(E'\n%s 16 signed-out visitor cannot read', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';

  RAISE EXCEPTION '%', report;
END $$;

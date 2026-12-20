-- Warmups and cool-down rules test (migrations 107, 109). Runs on Neon dev and ALWAYS rolls back: it ends by raising the report as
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
  -- 00. Seed: 15 warmup rows, positions 1..15 (109 added cool-down rows to the same table; sections 20+)
  SELECT count(*), array_agg(we.id ORDER BY we.position) INTO n, ids FROM public.warmup_exercises we WHERE we.routine = 'warmup';
  report := report || format(E'\n%s 00 seeded with 15 exercises (%s)', CASE WHEN n = 15 THEN 'PASS' ELSE 'FAIL' END, n);
  first_id := ids[1];

  -- 01. A player reads the whole list
  PERFORM set_config('request.jwt.claims', json_build_object('sub', jane, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO n FROM public.warmup_exercises WHERE routine = 'warmup';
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

  -- ---- Cool-down (migration 109) ----------------------------------------------------------------
  DECLARE
    cids uuid[];
    wpos int[];
  BEGIN
    -- 20. Seed: 14 cool-down rows, positions 1..14
    SELECT count(*), array_agg(we.id ORDER BY we.position) INTO n, cids FROM public.warmup_exercises we WHERE we.routine = 'cooldown';
    SELECT bool_and(we.position = t.ord) INTO ok
      FROM unnest(cids) WITH ORDINALITY AS t(id, ord) JOIN public.warmup_exercises we ON we.id = t.id;
    report := report || format(E'\n%s 20 seeded with 14 cool-downs in order (%s)', CASE WHEN n = 14 AND ok THEN 'PASS' ELSE 'FAIL' END, n);
    SELECT array_agg(we.position ORDER BY we.id) INTO wpos FROM public.warmup_exercises we WHERE we.routine = 'warmup';

    -- 21. A player reads the cool-downs
    PERFORM set_config('request.jwt.claims', json_build_object('sub', jane, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    SELECT count(*) INTO n FROM public.warmup_exercises WHERE routine = 'cooldown';
    report := report || format(E'\n%s 21 player reads the cool-downs (%s)', CASE WHEN n = 14 THEN 'PASS' ELSE 'FAIL' END, n);

    -- 22. A player cannot reorder them
    ok := false;
    BEGIN
      PERFORM public.reorder_exercises('cooldown', array_cat(cids[2:14], ARRAY[cids[1]]));
    EXCEPTION WHEN insufficient_privilege THEN ok := true;
    END;
    report := report || format(E'\n%s 22 player cool-down reorder is refused', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
    EXECUTE 'RESET ROLE';

    -- 23. Admin moves the first cool-down to last; warmups don't move
    PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    PERFORM public.reorder_exercises('cooldown', array_cat(cids[2:14], ARRAY[cids[1]]));
    SELECT position INTO n FROM public.warmup_exercises WHERE id = cids[1];
    report := report || format(E'\n%s 23 admin cool-down reorder moves row 1 to 14 (%s)', CASE WHEN n = 14 THEN 'PASS' ELSE 'FAIL' END, n);
    SELECT array_agg(we.position ORDER BY we.id) = wpos INTO ok FROM public.warmup_exercises we WHERE we.routine = 'warmup';
    report := report || format(E'\n%s 24 ...and no warmup moved', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);

    -- 25. A list with a warmup in place of a cool-down is refused as stale
    ok := false;
    BEGIN
      PERFORM public.reorder_exercises('cooldown', array_cat(cids[2:14], ARRAY[ids[1]]));
    EXCEPTION WHEN raise_exception THEN ok := true;
    END;
    report := report || format(E'\n%s 25 cool-down reorder with a warmup id is refused', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);

    -- 26. The old warmup-only function still works with the cool-downs in the table
    SELECT array_agg(we.id ORDER BY we.position DESC) INTO cids FROM public.warmup_exercises we WHERE we.routine = 'warmup';
    PERFORM public.reorder_warmup_exercises(cids);
    SELECT position INTO n FROM public.warmup_exercises WHERE id = cids[1];
    report := report || format(E'\n%s 26 old reorder_warmup_exercises still reorders warmups (%s)', CASE WHEN n = 1 THEN 'PASS' ELSE 'FAIL' END, n);

    -- 27. An unknown list is refused, by the function and by the column check
    ok := false;
    BEGIN
      PERFORM public.reorder_exercises('stretching', ARRAY[]::uuid[]);
    EXCEPTION WHEN invalid_parameter_value THEN ok := true;
    END;
    report := report || format(E'\n%s 27 reorder of an unknown list is refused', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
    ok := true;
    BEGIN
      INSERT INTO public.warmup_exercises (routine, position, name, sets, amount, unit) VALUES ('stretching', 1, 'X', 1, 1, 'reps');
      ok := false;
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    report := report || format(E'\n%s 28 unknown routine value refused', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
    EXECUTE 'RESET ROLE';

    -- 29. Signed out: cannot call the reorder function
    ok := false;
    BEGIN
      EXECUTE 'SET LOCAL ROLE anonymous';
      PERFORM public.reorder_exercises('cooldown', ARRAY[]::uuid[]);
    EXCEPTION WHEN insufficient_privilege THEN ok := true;
    END;
    report := report || format(E'\n%s 29 signed-out visitor cannot reorder', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
    EXECUTE 'RESET ROLE';
  END;

  RAISE EXCEPTION '%', report;
END $$;

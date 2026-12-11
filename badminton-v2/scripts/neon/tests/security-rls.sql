-- Access-rule security test (migration 100, tasks/security-fixes-plan.md H1, H4, H5, H6). Runs on Neon dev and
-- ALWAYS rolls back: it ends by raising the report as an error, so nothing it changes is kept.
--   node scripts/neon/run-dev.mjs scripts/neon/tests/security-rls.sql
-- Expect the "rolled back:" line to list only PASS rows. Before migration 100 the H-rows FAIL (the holes exist);
-- the "keeps" rows are regressions and must PASS before and after.
DO $$
DECLARE
  done_   uuid := 'dddddddd-0000-4000-8000-000000000004';  -- Dev Session 4 (complete)
  match_  uuid := '7abd54c5-9d06-4082-91cb-1c5c4431fcc2';  -- a complete match in Dev Session 4
  admin_  uuid := 'd5b89b34-afe0-4b5a-9cba-68aa2756898d';
  mod_    uuid := '2754a4d9-d34a-4327-a30c-04a55cc6e97c';  -- John
  jane    uuid := 'de296a4b-6446-436d-8ad8-ab712cd190bb';
  newbie  uuid := gen_random_uuid();                        -- a first sign-in with no profile yet
  report  text := '';
  r       record;
  res     text;
  n       int;
BEGIN
  -- ===== as Jane (player) =====
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', jane, 'role', 'authenticated', 'email', 'multiple-jane@test.local')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';

  -- H1a: a player makes herself admin
  BEGIN
    UPDATE public.profiles SET role = 'admin' WHERE id = jane;
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  -- H1b: a player changes her own level
  BEGIN
    UPDATE public.profiles SET level = 9 WHERE id = jane;
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  -- H1c: a player clears her guest/active flags
  BEGIN
    UPDATE public.profiles SET is_active = false, is_guest = true WHERE id = jane;
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  -- H1d: a player sets someone else's email on her profile
  BEGIN
    UPDATE public.profiles SET email = 'admin@test.local' WHERE id = jane;
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  EXECUTE 'RESET ROLE';
  SELECT role, level, is_active, is_guest, email INTO r FROM public.profiles WHERE id = jane;
  report := report || format(E'\n%s H1a player cannot make herself admin (role=%s)',
    CASE WHEN r.role = 'player' THEN 'PASS' ELSE 'FAIL' END, r.role);
  report := report || format(E'\n%s H1b player cannot change her own level (level=%s)',
    CASE WHEN r.level IS DISTINCT FROM 9 THEN 'PASS' ELSE 'FAIL' END, r.level);
  report := report || format(E'\n%s H1c player cannot change is_active/is_guest (%s/%s)',
    CASE WHEN r.is_active AND NOT r.is_guest THEN 'PASS' ELSE 'FAIL' END, r.is_active, r.is_guest);
  report := report || format(E'\n%s H1d player cannot set another person''s email (%s)',
    CASE WHEN r.email = 'multiple-jane@test.local' THEN 'PASS' ELSE 'FAIL' END, r.email);

  -- keeps: a player edits nickname, photo, and her own email
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN
    UPDATE public.profiles SET nickname = 'Jane T', avatar_url = 'https://example.test/a.webp',
      email = 'MULTIPLE-JANE@test.local' WHERE id = jane;
    report := report || E'\nPASS keeps: player edits own nickname, photo, own email';
  EXCEPTION WHEN OTHERS THEN
    report := report || format(E'\nFAIL keeps: player edits own nickname/photo/email (%s)', SQLERRM);
  END;

  -- H1e: a first sign-in creates its profile as admin, level 9, guest
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', newbie, 'role', 'authenticated', 'email', 'newbie@test.local')::text, true);
  BEGIN
    INSERT INTO public.profiles (id, name_slug, email, role, level, is_guest)
      VALUES (newbie, 'newbie-' || left(newbie::text, 6), 'newbie@test.local', 'admin', 9, true);
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  EXECUTE 'RESET ROLE';
  SELECT role, level, is_guest INTO r FROM public.profiles WHERE id = newbie;
  report := report || format(E'\n%s H1e new profile cannot pick role/level/guest (role=%s level=%s guest=%s)',
    CASE WHEN r.role IS NULL OR (r.role = 'player' AND r.level IS DISTINCT FROM 9 AND NOT r.is_guest) THEN 'PASS' ELSE 'FAIL' END,
    r.role, r.level, r.is_guest);

  -- keeps: a normal first sign-in still creates a player profile
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'email', 'second@test.local')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN
    INSERT INTO public.profiles (id, name_slug, email, role)
      VALUES (auth.uid(), 'second-' || left(auth.uid()::text, 6), 'second@test.local', 'player');
    report := report || E'\nPASS keeps: first sign-in creates a player profile';
  EXCEPTION WHEN OTHERS THEN
    report := report || format(E'\nFAIL keeps: first sign-in creates a player profile (%s)', SQLERRM);
  END;
  EXECUTE 'RESET ROLE';

  -- ===== as Admin =====
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', admin_, 'role', 'authenticated', 'email', 'admin@test.local')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN
    UPDATE public.profiles SET level = 7, gender = 'F', is_guest = false WHERE id = jane;
    GET DIAGNOSTICS n = ROW_COUNT;
    report := report || format(E'\n%s keeps: admin edits a player''s level/gender (%s row)', CASE WHEN n = 1 THEN 'PASS' ELSE 'FAIL' END, n);
  EXCEPTION WHEN OTHERS THEN
    report := report || format(E'\nFAIL keeps: admin edits a player''s level/gender (%s)', SQLERRM);
  END;
  EXECUTE 'RESET ROLE';

  -- ===== H4: un-finish a game =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub', jane, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN
    res := public.unfinish_match(match_);
  EXCEPTION WHEN insufficient_privilege THEN res := 'refused';
  END;
  EXECUTE 'RESET ROLE';
  SELECT status::text INTO res FROM public.matches WHERE id = match_;
  report := report || format(E'\n%s H4 player cannot un-finish a game (status=%s)', CASE WHEN res = 'complete' THEN 'PASS' ELSE 'FAIL' END, res);

  PERFORM set_config('request.jwt.claims', json_build_object('sub', mod_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN
    PERFORM public.unfinish_match(match_);
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  EXECUTE 'RESET ROLE';
  SELECT status::text INTO res FROM public.matches WHERE id = match_;
  report := report || format(E'\n%s keeps: moderator can un-finish a game (status=%s)', CASE WHEN res = 'queued' THEN 'PASS' ELSE 'FAIL' END, res);

  -- ===== H5: reverse a whole session's stats =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub', jane, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN
    PERFORM public.reverse_session_stats(done_);
    report := report || E'\nFAIL H5 player can run reverse_session_stats';
  EXCEPTION WHEN insufficient_privilege THEN
    report := report || E'\nPASS H5 player cannot run reverse_session_stats';
  END;
  EXECUTE 'RESET ROLE';

  -- ===== H6: signed-out match result =====
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'anonymous')::text, true);
  EXECUTE 'SET LOCAL ROLE anonymous';
  BEGIN
    INSERT INTO public.match_results (match_id, winning_pair_index, game_number) VALUES (match_, 1, 99);
    report := report || E'\nFAIL H6 signed-out visitor can insert a match result';
  EXCEPTION WHEN insufficient_privilege THEN
    report := report || E'\nPASS H6 signed-out visitor cannot insert a match result';
  END;
  EXECUTE 'RESET ROLE';

  -- keeps: a moderator can still record a result
  PERFORM set_config('request.jwt.claims', json_build_object('sub', mod_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN
    INSERT INTO public.match_results (match_id, winning_pair_index, game_number) VALUES (match_, 1, 98);
    report := report || E'\nPASS keeps: moderator records a match result';
  EXCEPTION WHEN OTHERS THEN
    report := report || format(E'\nFAIL keeps: moderator records a match result (%s)', SQLERRM);
  END;
  EXECUTE 'RESET ROLE';

  RAISE EXCEPTION 'rolled back:%', report;
END $$;

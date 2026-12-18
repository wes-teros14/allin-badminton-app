-- Waitlist rules test (migration 108). Runs on Neon dev and ALWAYS rolls back: it ends by raising the report as
-- an error, so nothing it changes is kept.
--   node scripts/neon/run-dev.mjs scripts/neon/tests/waitlist-rls.sql
-- Expect the "rolled back:" line to list only PASS rows.
-- It makes its own two sessions, so it does not depend on the dev seed sessions.
DO $$
DECLARE
  admin_ uuid := 'd5b89b34-afe0-4b5a-9cba-68aa2756898d';
  jane   uuid := 'de296a4b-6446-436d-8ad8-ab712cd190bb';
  kim    uuid := 'a9a094ad-3141-41cf-aab8-264671c7a5e9';
  raj    uuid := '916208b8-35e0-4fc2-81c6-8dc529fc49cc';
  joe    uuid := '5ea161e2-5575-4cbb-b5f9-d970912babc8';
  alex   uuid := 'cf792b9c-f7d1-4017-8bf3-e5c824b3f7f9';
  sam    uuid := '533e5264-cb3c-4202-b500-2f4297192a85';
  wei    uuid := '41ba4d26-6281-4a15-a021-9346592f4057';
  full_s uuid := gen_random_uuid();   -- max 2, Joe and Alex registered
  free_s uuid := gen_random_uuid();   -- max 3, nobody registered
  report text := '';
  pos int;
  cnt int;
  ok boolean;
  msg text;
  wl_jane uuid;
  wl_kim  uuid;
  wl_sam  uuid;
  src text;
  live_from bigint;
BEGIN
  live_from := (SELECT coalesce(max(id), 0) FROM public.live_messages);
  -- ===== fixtures (as the owner: no role, no claims) =====
  INSERT INTO public.sessions (id, name, date, status, created_by) VALUES
    (full_s, 'WL test full', current_date + 30, 'registration_open', admin_),
    (free_s, 'WL test free', current_date + 31, 'registration_open', admin_);
  INSERT INTO public.session_invitations (session_id, is_active, max_players) VALUES (full_s, true, 2), (free_s, true, 3);
  INSERT INTO public.session_registrations (session_id, player_id, source) VALUES
    (full_s, joe, 'self'), (full_s, alex, 'self');

  -- 01. Not full and nobody waiting: join is refused (the client registers instead)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', jane, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := false;
  BEGIN
    PERFORM public.join_waitlist(free_s);
  EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS msg = MESSAGE_TEXT; ok := msg LIKE 'not_full%';
  END;
  report := report || format(E'\n%s 01 join refused when the session has a spot and no waitlist', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);

  -- 02. Full: join works and returns place 1
  EXECUTE 'SET LOCAL ROLE authenticated';
  pos := public.join_waitlist(full_s);
  report := report || format(E'\n%s 02 join when full returns place 1 (%s)', CASE WHEN pos = 1 THEN 'PASS' ELSE 'FAIL' END, pos);

  -- 03. Second join returns the same place and does not add a row
  EXECUTE 'SET LOCAL ROLE authenticated';
  pos := public.join_waitlist(full_s);
  SELECT count(*) INTO cnt FROM public.session_waitlist WHERE session_id = full_s;
  report := report || format(E'\n%s 03 second join returns place 1 again, 1 row (%s, %s)', CASE WHEN pos = 1 AND cnt = 1 THEN 'PASS' ELSE 'FAIL' END, pos, cnt);
  EXECUTE 'RESET ROLE';
  SELECT id INTO wl_jane FROM public.session_waitlist WHERE session_id = full_s AND player_id = jane;

  -- 04. Kim joins: place 2
  PERFORM set_config('request.jwt.claims', json_build_object('sub', kim, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  pos := public.join_waitlist(full_s);
  report := report || format(E'\n%s 04 second player gets place 2 (%s)', CASE WHEN pos = 2 THEN 'PASS' ELSE 'FAIL' END, pos);
  EXECUTE 'RESET ROLE';
  SELECT id INTO wl_kim FROM public.session_waitlist WHERE session_id = full_s AND player_id = kim;

  -- 05. Admin removes Joe: a spot opens
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  DELETE FROM public.session_registrations WHERE session_id = full_s AND player_id = joe;
  GET DIAGNOSTICS cnt = ROW_COUNT;
  report := report || format(E'\n%s 05 admin removes a registration, a spot opens (%s row)', CASE WHEN cnt = 1 THEN 'PASS' ELSE 'FAIL' END, cnt);
  EXECUTE 'RESET ROLE';

  -- 06. A new player cannot take the open spot by registering alone
  PERFORM set_config('request.jwt.claims', json_build_object('sub', raj, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := false;
  BEGIN
    INSERT INTO public.session_registrations (session_id, player_id) VALUES (full_s, raj);
  EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS msg = MESSAGE_TEXT; ok := msg LIKE 'session_full%';
  END;
  report := report || format(E'\n%s 06 self-register refused while the waitlist is not empty, even with a spot open', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';

  -- 07. A waitlisted player cannot register alone either
  PERFORM set_config('request.jwt.claims', json_build_object('sub', jane, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := false;
  BEGIN
    INSERT INTO public.session_registrations (session_id, player_id) VALUES (full_s, jane);
  EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS msg = MESSAGE_TEXT; ok := msg LIKE 'session_full%';
  END;
  report := report || format(E'\n%s 07 waitlisted player cannot self-register into the open spot', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';

  -- 08. A player still joins when a spot is open but the waitlist is not empty
  PERFORM set_config('request.jwt.claims', json_build_object('sub', wei, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  pos := public.join_waitlist(full_s);
  report := report || format(E'\n%s 08 join works with a spot open while others wait: place 3 (%s)', CASE WHEN pos = 3 THEN 'PASS' ELSE 'FAIL' END, pos);
  EXECUTE 'RESET ROLE';

  -- 09. Negative control: Kim cannot delete Jane's row (two different players)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', kim, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  DELETE FROM public.session_waitlist WHERE id = wl_jane;
  GET DIAGNOSTICS cnt = ROW_COUNT;
  report := report || format(E'\n%s 09 player cannot delete another player''s row (%s rows, ids differ: %s)',
    CASE WHEN cnt = 0 AND jane <> kim THEN 'PASS' ELSE 'FAIL' END, cnt, jane <> kim);

  -- 10. Wei leaves own row
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', wei, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  DELETE FROM public.session_waitlist WHERE session_id = full_s AND player_id = wei;
  GET DIAGNOSTICS cnt = ROW_COUNT;
  report := report || format(E'\n%s 10 player leaves own waitlist row (%s row)', CASE WHEN cnt = 1 THEN 'PASS' ELSE 'FAIL' END, cnt);
  EXECUTE 'RESET ROLE';

  -- 11. A player cannot insert a waitlist row directly
  PERFORM set_config('request.jwt.claims', json_build_object('sub', wei, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := false;
  BEGIN
    INSERT INTO public.session_waitlist (session_id, player_id) VALUES (full_s, wei);
  EXCEPTION WHEN insufficient_privilege THEN ok := true;
  END;
  report := report || format(E'\n%s 11 direct insert into the waitlist is refused', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';

  -- 12. A non-admin cannot move a player in
  PERFORM set_config('request.jwt.claims', json_build_object('sub', kim, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := false;
  BEGIN
    PERFORM public.move_in_from_waitlist(wl_kim);
  EXCEPTION WHEN insufficient_privilege THEN ok := true;
  END;
  report := report || format(E'\n%s 12 non-admin move in is refused', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';

  -- 13. Admin Add player still works with a spot open (and skips the waitlist rule)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  INSERT INTO public.session_registrations (session_id, player_id, source) VALUES (full_s, raj, 'admin');
  SELECT count(*) INTO cnt FROM public.session_registrations WHERE session_id = full_s;
  report := report || format(E'\n%s 13 admin Add player works with a spot open and a waitlist (%s registered)', CASE WHEN cnt = 2 THEN 'PASS' ELSE 'FAIL' END, cnt);

  -- 14. Full again: admin move in raises session_full
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := false;
  BEGIN
    PERFORM public.move_in_from_waitlist(wl_jane);
  EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS msg = MESSAGE_TEXT; ok := msg LIKE 'session_full%';
  END;
  report := report || format(E'\n%s 14 move in when full raises session_full', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);

  -- 15. Admin removes Alex; move in Jane (second in the order is also allowed: Kim first, order skipped)
  EXECUTE 'SET LOCAL ROLE authenticated';
  DELETE FROM public.session_registrations WHERE session_id = full_s AND player_id = alex;
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM public.move_in_from_waitlist(wl_kim);   -- Kim is #2: the admin skips Jane
  EXECUTE 'RESET ROLE';
  SELECT source INTO src FROM public.session_registrations WHERE session_id = full_s AND player_id = kim;
  report := report || format(E'\n%s 15 moved-in player is registered with source admin, order skipped (%s)', CASE WHEN src = 'admin' THEN 'PASS' ELSE 'FAIL' END, src);
  SELECT count(*) INTO cnt FROM public.session_waitlist WHERE id = wl_kim;
  report := report || format(E'\n%s 16 the moved-in player''s waitlist row is gone (%s)', CASE WHEN cnt = 0 THEN 'PASS' ELSE 'FAIL' END, cnt);
  SELECT count(*) INTO cnt FROM public.session_waitlist WHERE id = wl_jane;
  report := report || format(E'\n%s 17 the skipped player is still waitlisted (%s)', CASE WHEN cnt = 1 THEN 'PASS' ELSE 'FAIL' END, cnt);

  -- 18. Adding a waitlisted player with Add player removes their waitlist row
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  DELETE FROM public.session_registrations WHERE session_id = full_s AND player_id = raj;
  EXECUTE 'SET LOCAL ROLE authenticated';
  INSERT INTO public.session_registrations (session_id, player_id, source) VALUES (full_s, jane, 'admin');
  EXECUTE 'RESET ROLE';
  SELECT count(*) INTO cnt FROM public.session_waitlist WHERE session_id = full_s AND player_id = jane;
  report := report || format(E'\n%s 18 Add player of a waitlisted player removes the waitlist row (%s)', CASE WHEN cnt = 0 THEN 'PASS' ELSE 'FAIL' END, cnt);

  -- 19. Registration closed: join is refused; the waitlist is kept
  PERFORM set_config('request.jwt.claims', json_build_object('sub', sam, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  wl_sam := NULL;
  pos := public.join_waitlist(full_s);   -- full (kim, jane) and open: Sam joins at place 1
  EXECUTE 'RESET ROLE';
  SELECT id INTO wl_sam FROM public.session_waitlist WHERE session_id = full_s AND player_id = sam;
  -- Closing registration deactivates the invitation (useSession.closeRegistration).
  UPDATE public.sessions SET status = 'registration_closed' WHERE id = full_s;
  UPDATE public.session_invitations SET is_active = false WHERE session_id = full_s;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', wei, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := false;
  BEGIN
    PERFORM public.join_waitlist(full_s);
  EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS msg = MESSAGE_TEXT; ok := msg LIKE 'registration_not_open%';
  END;
  report := report || format(E'\n%s 19 join refused when registration is closed', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';
  SELECT count(*) INTO cnt FROM public.session_waitlist WHERE session_id = full_s;
  report := report || format(E'\n%s 20 the waitlist is kept when registration closes (%s row)', CASE WHEN cnt = 1 THEN 'PASS' ELSE 'FAIL' END, cnt);

  -- 21. Locked: move in is refused
  UPDATE public.sessions SET status = 'schedule_locked' WHERE id = full_s;
  DELETE FROM public.session_registrations WHERE session_id = full_s AND player_id = jane;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := false;
  BEGIN
    PERFORM public.move_in_from_waitlist(wl_sam);
  EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS msg = MESSAGE_TEXT; ok := msg LIKE 'registration_locked%';
  END;
  report := report || format(E'\n%s 21 move in refused once the schedule is locked', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';

  -- 22. Closed (not locked): move in works
  UPDATE public.sessions SET status = 'registration_closed' WHERE id = full_s;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM public.move_in_from_waitlist(wl_sam);
  EXECUTE 'RESET ROLE';
  SELECT count(*) INTO cnt FROM public.session_registrations WHERE session_id = full_s AND player_id = sam AND source = 'admin';
  report := report || format(E'\n%s 22 move in works while registration is closed (%s)', CASE WHEN cnt = 1 THEN 'PASS' ELSE 'FAIL' END, cnt);

  -- 22b. Closed and full (invitation inactive): move in still raises session_full
  INSERT INTO public.session_waitlist (session_id, player_id) VALUES (full_s, wei) RETURNING id INTO wl_kim;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := false;
  BEGIN
    PERFORM public.move_in_from_waitlist(wl_kim);
  EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS msg = MESSAGE_TEXT; ok := msg LIKE 'session_full%';
  END;
  report := report || format(E'\n%s 22b move in when full raises session_full even with the invitation inactive', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';

  -- 23. Signed out: no access to the waitlist, no join
  ok := false;
  BEGIN
    EXECUTE 'SET LOCAL ROLE anonymous';
    PERFORM count(*) FROM public.session_waitlist;
  EXCEPTION WHEN insufficient_privilege THEN ok := true;
  END;
  report := report || format(E'\n%s 23 signed-out visitor cannot read the waitlist', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';
  ok := false;
  BEGIN
    EXECUTE 'SET LOCAL ROLE anonymous';
    PERFORM public.join_waitlist(full_s);
  EXCEPTION WHEN insufficient_privilege THEN ok := true;
  END;
  report := report || format(E'\n%s 24 signed-out visitor cannot join', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';

  -- 25. Live: waitlist changes sent a message on the session topic (one per kind per transaction, so look at all)
  report := report || format(E'\n%s 25 waitlist changes send a live message on session:<id> with table session_waitlist',
    CASE WHEN EXISTS (SELECT 1 FROM public.live_messages lm WHERE lm.id > live_from AND lm.topic = 'session:' || full_s AND lm.msg->>'table' = 'session_waitlist') THEN 'PASS' ELSE 'FAIL' END);

  RAISE EXCEPTION '%', report;
END $$;

-- Read-access security test (migration 101, tasks/security-fixes-plan.md H2/H3). Runs on Neon dev and ALWAYS rolls
-- back: it ends by raising the report as an error, so nothing it changes is kept.
--   node scripts/neon/run-dev.mjs scripts/neon/tests/security-read-rls.sql
-- Expect only PASS rows. Before migration 101 the H-rows FAIL; "keeps" rows must PASS before and after
-- (except those calling functions that 101 creates).
DO $$
DECLARE
  sess    uuid := 'dddddddd-0000-4000-8000-0000000000c1';  -- a session Jane is registered for (registration_closed)
  admin_  uuid := 'd5b89b34-afe0-4b5a-9cba-68aa2756898d';
  mod_    uuid := '2754a4d9-d34a-4327-a30c-04a55cc6e97c';  -- John
  jane    uuid := 'de296a4b-6446-436d-8ad8-ab712cd190bb';
  jreg    uuid := 'ff7673f8-8432-4e41-9e1d-e44477ac8591';  -- Jane's registration in sess
  report  text := '';
  n       int;
  t       text;

BEGIN
  -- ===== signed out =====
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'anonymous')::text, true);
  EXECUTE 'SET LOCAL ROLE anonymous';
  BEGIN PERFORM email FROM public.profiles LIMIT 1; t := 'read'; EXCEPTION WHEN insufficient_privilege THEN t := 'refused'; END;
  report := report || format(E'\n%s H2a signed out cannot read emails (%s)', CASE WHEN t = 'refused' THEN 'PASS' ELSE 'FAIL' END, t);
  BEGIN PERFORM level FROM public.profiles LIMIT 1; t := 'read'; EXCEPTION WHEN insufficient_privilege THEN t := 'refused'; END;
  report := report || format(E'\n%s H2b signed out cannot read profile levels (%s)', CASE WHEN t = 'refused' THEN 'PASS' ELSE 'FAIL' END, t);
  BEGIN PERFORM paid FROM public.session_registrations LIMIT 1; t := 'read'; EXCEPTION WHEN insufficient_privilege THEN t := 'refused'; END;
  report := report || format(E'\n%s H2c signed out cannot read paid status (%s)', CASE WHEN t = 'refused' THEN 'PASS' ELSE 'FAIL' END, t);
  BEGIN PERFORM level FROM public.session_registrations LIMIT 1; t := 'read'; EXCEPTION WHEN insufficient_privilege THEN t := 'refused'; END;
  report := report || format(E'\n%s H2d signed out cannot read session levels (%s)', CASE WHEN t = 'refused' THEN 'PASS' ELSE 'FAIL' END, t);
  BEGIN
    SELECT count(*) INTO n FROM (SELECT id, nickname, name_slug, avatar_url FROM public.profiles) x;
    report := report || format(E'\n%s keeps: signed out reads names/photos (%s rows)', CASE WHEN n > 0 THEN 'PASS' ELSE 'FAIL' END, n);
  EXCEPTION WHEN OTHERS THEN report := report || format(E'\nFAIL keeps: signed out reads names/photos (%s)', SQLERRM);
  END;
  BEGIN
    SELECT count(*) INTO n FROM (SELECT player_id, registered_at FROM public.session_registrations WHERE session_id = sess) x;
    report := report || format(E'\n%s keeps: signed out reads who is going (%s rows)', CASE WHEN n > 0 THEN 'PASS' ELSE 'FAIL' END, n);
  EXCEPTION WHEN OTHERS THEN report := report || format(E'\nFAIL keeps: signed out reads who is going (%s)', SQLERRM);
  END;
  EXECUTE 'RESET ROLE';

  -- ===== Jane (player) =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub', jane, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN PERFORM email FROM public.profiles WHERE id <> jane LIMIT 1; t := 'read'; EXCEPTION WHEN insufficient_privilege THEN t := 'refused'; END;
  report := report || format(E'\n%s H3a player cannot read others'' emails (%s)', CASE WHEN t = 'refused' THEN 'PASS' ELSE 'FAIL' END, t);
  BEGIN PERFORM level FROM public.profiles LIMIT 1; t := 'read'; EXCEPTION WHEN insufficient_privilege THEN t := 'refused'; END;
  report := report || format(E'\n%s H3b player cannot read levels (%s)', CASE WHEN t = 'refused' THEN 'PASS' ELSE 'FAIL' END, t);
  BEGIN PERFORM paid FROM public.session_registrations WHERE player_id <> jane LIMIT 1; t := 'read'; EXCEPTION WHEN insufficient_privilege THEN t := 'refused'; END;
  report := report || format(E'\n%s H3c player cannot read others'' paid status (%s)', CASE WHEN t = 'refused' THEN 'PASS' ELSE 'FAIL' END, t);
  BEGIN PERFORM * FROM public.admin_profiles(); t := 'read'; EXCEPTION WHEN insufficient_privilege OR undefined_function THEN t := 'refused'; END;
  report := report || format(E'\n%s H3d player cannot call admin_profiles (%s)', CASE WHEN t = 'refused' THEN 'PASS' ELSE 'FAIL' END, t);
  BEGIN PERFORM * FROM public.admin_session_levels(sess); t := 'read'; EXCEPTION WHEN insufficient_privilege OR undefined_function THEN t := 'refused'; END;
  report := report || format(E'\n%s H3e player cannot call admin_session_levels (%s)', CASE WHEN t = 'refused' THEN 'PASS' ELSE 'FAIL' END, t);
  BEGIN PERFORM * FROM public.staff_session_payments(sess); t := 'read'; EXCEPTION WHEN insufficient_privilege OR undefined_function THEN t := 'refused'; END;
  report := report || format(E'\n%s H3f player cannot call staff_session_payments (%s)', CASE WHEN t = 'refused' THEN 'PASS' ELSE 'FAIL' END, t);
  BEGIN
    t := public.my_email();
    report := report || format(E'\n%s keeps: player reads own email (%s)', CASE WHEN t = 'multiple-jane@test.local' THEN 'PASS' ELSE 'FAIL' END, t);
  EXCEPTION WHEN OTHERS THEN report := report || format(E'\nFAIL keeps: player reads own email (%s)', SQLERRM);
  END;
  BEGIN
    SELECT count(*) INTO n FROM public.my_registrations(sess) WHERE paid IS NOT NULL;
    report := report || format(E'\n%s keeps: player reads own paid status (%s row)', CASE WHEN n = 1 THEN 'PASS' ELSE 'FAIL' END, n);
  EXCEPTION WHEN OTHERS THEN report := report || format(E'\nFAIL keeps: player reads own paid status (%s)', SQLERRM);
  END;
  -- receipts: allowed while unpaid, refused once paid
  BEGIN
    INSERT INTO public.session_receipts (registration_id, session_id, player_id, storage_path) VALUES (jreg, sess, jane, 'test/a.webp');
    report := report || E'\nPASS keeps: player uploads a receipt while unpaid';
  EXCEPTION WHEN OTHERS THEN report := report || format(E'\nFAIL keeps: player uploads a receipt while unpaid (%s)', SQLERRM);
  END;
  EXECUTE 'RESET ROLE';
  UPDATE public.session_registrations SET paid = true WHERE id = jreg;
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN
    INSERT INTO public.session_receipts (registration_id, session_id, player_id, storage_path) VALUES (jreg, sess, jane, 'test/b.webp');
    report := report || E'\nFAIL keeps: receipt refused once paid (was allowed)';
  EXCEPTION WHEN insufficient_privilege THEN report := report || E'\nPASS keeps: receipt refused once paid';
  END;
  EXECUTE 'RESET ROLE';
  UPDATE public.session_registrations SET paid = false WHERE id = jreg;

  -- ===== John (moderator) =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub', mod_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN PERFORM * FROM public.admin_session_levels(sess); t := 'read'; EXCEPTION WHEN insufficient_privilege OR undefined_function THEN t := 'refused'; END;
  report := report || format(E'\n%s H3g moderator cannot read levels (%s)', CASE WHEN t = 'refused' THEN 'PASS' ELSE 'FAIL' END, t);
  BEGIN
    SELECT count(*) INTO n FROM public.staff_session_payments(sess);
    report := report || format(E'\n%s keeps: moderator reads paid status (%s rows)', CASE WHEN n > 0 THEN 'PASS' ELSE 'FAIL' END, n);
  EXCEPTION WHEN OTHERS THEN report := report || format(E'\nFAIL keeps: moderator reads paid status (%s)', SQLERRM);
  END;
  EXECUTE 'RESET ROLE';

  -- ===== Admin =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN
    SELECT count(*) INTO n FROM public.admin_profiles() WHERE email IS NOT NULL;
    report := report || format(E'\n%s keeps: admin reads emails (%s)', CASE WHEN n > 0 THEN 'PASS' ELSE 'FAIL' END, n);
  EXCEPTION WHEN OTHERS THEN report := report || format(E'\nFAIL keeps: admin reads emails (%s)', SQLERRM);
  END;
  BEGIN
    SELECT count(*) INTO n FROM public.admin_session_levels(sess) WHERE profile_level IS NOT NULL;
    report := report || format(E'\n%s keeps: admin reads levels (%s)', CASE WHEN n > 0 THEN 'PASS' ELSE 'FAIL' END, n);
  EXCEPTION WHEN OTHERS THEN report := report || format(E'\nFAIL keeps: admin reads levels (%s)', SQLERRM);
  END;
  BEGIN
    SELECT count(*) INTO n FROM public.get_session_finance(sess);
    report := report || format(E'\nPASS keeps: admin finance report runs (%s rows)', n);
  EXCEPTION WHEN OTHERS THEN report := report || format(E'\nFAIL keeps: admin finance report runs (%s)', SQLERRM);
  END;
  BEGIN
    UPDATE public.session_registrations SET level = 4, gender = 'F' WHERE id = jreg;
    GET DIAGNOSTICS n = ROW_COUNT;
    report := report || format(E'\n%s keeps: admin sets a session level override (%s row)', CASE WHEN n = 1 THEN 'PASS' ELSE 'FAIL' END, n);
  EXCEPTION WHEN OTHERS THEN report := report || format(E'\nFAIL keeps: admin sets a session level override (%s)', SQLERRM);
  END;
  BEGIN
    INSERT INTO public.payment_exempt_players (player_id, added_by) VALUES (jane, admin_);
    report := report || E'\nPASS keeps: admin marks a player payment-exempt';
  EXCEPTION WHEN OTHERS THEN report := report || format(E'\nFAIL keeps: admin marks a player payment-exempt (%s)', SQLERRM);
  END;
  EXECUTE 'RESET ROLE';

  RAISE EXCEPTION 'rolled back:%', report;
END $$;

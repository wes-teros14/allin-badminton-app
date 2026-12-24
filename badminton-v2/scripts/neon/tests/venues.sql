-- Venue list test (migration 113). Runs on Neon dev and ALWAYS rolls back: it ends by raising the report as an error.
--   node scripts/neon/run-dev.mjs scripts/neon/tests/venues.sql
-- Expect the "rolled back:" line to list only PASS rows.
DO $$
DECLARE
  admin_ uuid := 'd5b89b34-afe0-4b5a-9cba-68aa2756898d';
  mod_   uuid := '2754a4d9-d34a-4327-a30c-04a55cc6e97c';  -- a moderator
  jane   uuid := 'de296a4b-6446-436d-8ad8-ab712cd190bb';
  report text := '';
  cnt int;
  ok boolean;
  sid uuid;
  vid uuid;
  deck uuid;
  txt text;
BEGIN
  SELECT count(*) INTO cnt FROM public.venues vv WHERE vv.sign <> 'generic';
  report := report || format(E'\n%s 01 two venues have their own sign (%s)', CASE WHEN cnt = 2 THEN 'PASS' ELSE 'FAIL' END, cnt);
  SELECT vv.id INTO deck FROM public.venues vv WHERE vv.sign = 'upper-deck';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', jane, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO cnt FROM public.venues;
  report := report || format(E'\n%s 02 player reads the list (%s)', CASE WHEN cnt >= 2 THEN 'PASS' ELSE 'FAIL' END, cnt);
  ok := false;
  BEGIN INSERT INTO public.venues (name) VALUES ('Player hall'); EXCEPTION WHEN insufficient_privilege THEN ok := true; END;
  report := report || format(E'\n%s 03 player cannot add', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);

  PERFORM set_config('request.jwt.claims', json_build_object('sub', mod_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  ok := false;
  BEGIN INSERT INTO public.venues (name) VALUES ('Moderator hall'); EXCEPTION WHEN insufficient_privilege THEN ok := true; END;
  report := report || format(E'\n%s 04 moderator cannot add', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);

  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  -- What "New session" does: a name from the list, in other letters.
  INSERT INTO public.sessions (name, date, created_by, court_count, venue)
    VALUES ('Venue test', '2030-01-01', admin_, 2, 'upper  deck SPORTS complex') RETURNING id, venue_id INTO sid, vid;
  report := report || format(E'\n%s 05 a name from the list links the session', CASE WHEN vid = deck THEN 'PASS' ELSE 'FAIL' END);

  -- What an old build does: it writes only the text.
  UPDATE public.sessions SET venue = 'Barangay Test Court' WHERE id = sid RETURNING venue_id INTO vid;
  report := report || format(E'\n%s 06 a typed venue has no link', CASE WHEN vid IS NULL THEN 'PASS' ELSE 'FAIL' END);

  INSERT INTO public.venues (name) VALUES ('Barangay Test Court');
  SELECT vv.sign INTO txt FROM public.sessions ss JOIN public.venues vv ON vv.id = ss.venue_id WHERE ss.id = sid;
  report := report || format(E'\n%s 07 admin adds it, and the session links to it with the generic sign (%s)', CASE WHEN txt = 'generic' THEN 'PASS' ELSE 'FAIL' END, txt);

  ok := false;
  BEGIN INSERT INTO public.venues (name) VALUES ('barangay test COURT'); EXCEPTION WHEN unique_violation THEN ok := true; END;
  report := report || format(E'\n%s 08 the same name in other letters is refused', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  ok := false;
  BEGIN INSERT INTO public.venues (name) VALUES ('  Two  spaces '); EXCEPTION WHEN check_violation THEN ok := true; END;
  report := report || format(E'\n%s 09 a name with extra spaces is refused', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  ok := false;
  BEGIN INSERT INTO public.venues (name, sign) VALUES ('My sign', 'upper-deck'); EXCEPTION WHEN insufficient_privilege THEN ok := true; END;
  report := report || format(E'\n%s 10 the app cannot set a sign', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);
  ok := false;
  BEGIN DELETE FROM public.venues; EXCEPTION WHEN insufficient_privilege THEN ok := true; END;
  report := report || format(E'\n%s 11 the app cannot delete a venue', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);

  -- A wrong link sent by a client is corrected from the text.
  UPDATE public.sessions SET venue_id = deck WHERE id = sid;
  SELECT vv.name INTO txt FROM public.sessions ss JOIN public.venues vv ON vv.id = ss.venue_id WHERE ss.id = sid;
  report := report || format(E'\n%s 12 the link always follows the text (%s)', CASE WHEN txt = 'Barangay Test Court' THEN 'PASS' ELSE 'FAIL' END, txt);
  UPDATE public.sessions SET venue = NULL WHERE id = sid RETURNING venue_id INTO vid;
  report := report || format(E'\n%s 13 no venue, no link', CASE WHEN vid IS NULL THEN 'PASS' ELSE 'FAIL' END);
  EXECUTE 'RESET ROLE';

  ok := false;
  BEGIN
    EXECUTE 'SET LOCAL ROLE anonymous';
    PERFORM 1 FROM public.venues;
  EXCEPTION WHEN insufficient_privilege THEN ok := true;
  END;
  EXECUTE 'RESET ROLE';
  report := report || format(E'\n%s 14 a signed-out visitor cannot read the list', CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END);

  RAISE EXCEPTION '%', report;
END $$;

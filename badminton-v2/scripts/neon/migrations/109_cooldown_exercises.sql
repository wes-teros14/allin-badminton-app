-- =============================================================
-- Migration 109: cool-down exercises (Neon only)
--
-- Owner, 2026-12-20: a Cool-down list like Warmups — My Profile → "Cool-down" → /profile/cooldown, each exercise with
-- a video (ideally 2 min or less), sets, reps and hold. Same readers (every signed-in player) and editors (admins,
-- Settings → Cool-down) as Warmups.
--
-- Storage, option A (owner, 2026-12-20; docs/visual/decisions/decision-cooldown-storage.html): the cool-downs live
-- in warmup_exercises, told apart by a `routine` column. Every existing row becomes 'warmup' through the default,
-- so the live warmup list is untouched. The table name now covers both lists; renaming it would break phones still
-- running the old build, which read warmup_exercises by name.
--
-- Reordering: reorder_exercises(routine, ids) does what reorder_warmup_exercises did, for one list. The old
-- reorder_warmup_exercises(ids) is kept and now calls it with 'warmup' — without that, an old build's reorder would
-- count the cool-down rows too and be refused as a stale list.
--
-- Seed: the owner's 14 cool-down stretches (screenshots, 2026-12-20), 1 set × 3 reps, hold 30 s. Video links are
-- public YouTube clips, all under 1:00 (lengthSeconds on each watch page,
-- checked 2026-12-20); matched by title/description, not yet watched by the owner. Test: scripts/neon/tests/warmups-rls.sql (sections 20–29).
-- =============================================================

ALTER TABLE public.warmup_exercises
  ADD COLUMN routine TEXT NOT NULL DEFAULT 'warmup' CHECK (routine IN ('warmup', 'cooldown'));

DROP INDEX public.warmup_exercises_position;
CREATE INDEX warmup_exercises_routine_position ON public.warmup_exercises (routine, position);

-- Sets position = 1..n within one routine, in the order given. Every row of that routine must be listed exactly
-- once, and no row of another routine, so a stale list (a row added or deleted on another phone since it loaded)
-- is refused rather than leaving two rows on one position. SECURITY INVOKER: the admin-only UPDATE policy decides,
-- and a non-admin call changes 0 rows and raises instead of reporting success.
CREATE FUNCTION public.reorder_exercises(p_routine text, p_ids uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  label   text := CASE p_routine WHEN 'warmup' THEN 'warmup' WHEN 'cooldown' THEN 'cool-down' END;
  total   int;
  matched int;
  changed int;
BEGIN
  IF label IS NULL THEN
    RAISE EXCEPTION 'Unknown list: %', p_routine USING ERRCODE = '22023';
  END IF;

  SELECT count(*) INTO total FROM public.warmup_exercises WHERE routine = p_routine;
  SELECT count(*) INTO matched FROM public.warmup_exercises WHERE routine = p_routine AND id = ANY (p_ids);
  IF p_ids IS NULL OR cardinality(p_ids) <> total OR matched <> total
     OR (SELECT count(DISTINCT x) FROM unnest(p_ids) AS x) <> total THEN
    RAISE EXCEPTION 'The % list changed since it was loaded. Reload and try again.', label USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.warmup_exercises e
     SET position = t.ord, updated_at = now(), updated_by = auth.uid()
    FROM unnest(p_ids) WITH ORDINALITY AS t(id, ord)
   WHERE e.id = t.id AND e.routine = p_routine;
  GET DIAGNOSTICS changed = ROW_COUNT;

  IF changed <> total THEN
    RAISE EXCEPTION 'Only admins can reorder the % list.', label USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.reorder_exercises(text, uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reorder_exercises(text, uuid[]) TO authenticated;

-- Kept for builds from before this migration; same arguments, same errors for the warmup list.
CREATE OR REPLACE FUNCTION public.reorder_warmup_exercises(p_ids uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  PERFORM public.reorder_exercises('warmup', p_ids);
END;
$$;

INSERT INTO public.warmup_exercises (routine, position, name, how_to, video_url, sets, amount, unit, hold_seconds, per_side) VALUES
  ('cooldown',  1, 'Cross arm stretch',            'Arm across the chest, standing',  'https://www.youtube.com/shorts/aIq0fLi8iak', 1, 3, 'reps', 30, 'each arm'),
  ('cooldown',  2, 'Triceps stretch',              'Pull the elbow overhead',         'https://www.youtube.com/watch?v=_IOHtPSYGbk', 1, 3, 'reps', 30, 'each arm'),
  ('cooldown',  3, 'Wrist flexors stretch',        'Arm forward, palm up',            'https://www.youtube.com/watch?v=KatdwLsrbDs', 1, 3, 'reps', 30, 'each arm'),
  ('cooldown',  4, 'Wrist extensors stretch',      'Arm forward, palm down',          'https://www.youtube.com/watch?v=nkgUZrzd2KA', 1, 3, 'reps', 30, 'each arm'),
  ('cooldown',  5, 'Wrist and finger flexors',     'Palms together, pointing down',   'https://www.youtube.com/watch?v=XnJu70SLsJk', 1, 3, 'reps', 30, NULL),
  ('cooldown',  6, 'Chest stretch',                'Into a corner, standing',         'https://www.youtube.com/watch?v=SdjsqyTiHcc', 1, 3, 'reps', 30, NULL),
  ('cooldown',  7, 'Lat stretch',                  'Kneeling, hands on a bench',      'https://www.youtube.com/watch?v=XJ6_0Pi0ysM', 1, 3, 'reps', 30, NULL),
  ('cooldown',  8, 'Quad stretch',                 'Standing, hand on a chair',       'https://www.youtube.com/watch?v=j-KreYRNOCc', 1, 3, 'reps', 30, 'each leg'),
  ('cooldown',  9, 'Hamstring stretch',            'Standing, heel on a chair',       'https://www.youtube.com/watch?v=LVY692zJK0A', 1, 3, 'reps', 30, 'each leg'),
  ('cooldown', 10, 'Calf stretch',                 'Heels off a step',                'https://www.youtube.com/watch?v=xK4OOUbdHQw', 1, 3, 'reps', 30, NULL),
  ('cooldown', 11, 'Side bend stretch',            'Legs crossed, arm overhead',      'https://www.youtube.com/watch?v=mY0uoK8_8AQ', 1, 3, 'reps', 30, 'each side'),
  ('cooldown', 12, 'Frog squat',                   'Elbows push the knees out',       'https://www.youtube.com/watch?v=JFhzKuZj4kI', 1, 3, 'reps', 30, NULL),
  ('cooldown', 13, 'Glute stretch, lying',         'Pull the knee across the body',   'https://www.youtube.com/watch?v=ntUXh7qiyr0', 1, 3, 'reps', 30, 'each side'),
  ('cooldown', 14, 'Glute stretch with twist',     'Sitting, leg crossed over',       'https://www.youtube.com/watch?v=Pjq54qOuE_A', 1, 3, 'reps', 30, 'each side');

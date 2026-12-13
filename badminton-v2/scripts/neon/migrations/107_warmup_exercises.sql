-- =============================================================
-- Migration 107: warmup exercises (Neon only)
--
-- Owner, 2026-12-13: a Warmups page reached from My Profile lists the warmup routine, each exercise with a
-- video link, sets and reps. Any http(s) link is accepted, not only YouTube (owner, same day). Every signed-in player reads it; only admins edit it, on Settings → Warmups.
-- (106 is reserved for the counter removal, step C in tasks/todo.md.)
--
-- Shape: "1 set × 10 reps · hold 3 s". amount + unit are separate columns rather than free text ("30 s"), so
-- every row prints the same way and a typo like "30 secs" can't be saved. how_to is the short line under the
-- name ("Side bend, arms overhead"). A row with no video_url is listed but not tappable.
--
-- Reordering goes through reorder_warmup_exercises(ids): one statement, so two rows can never end up mid-swap.
-- It is SECURITY INVOKER, so the admin-only UPDATE policy still decides; a non-admin call changes 0 rows and
-- the function raises instead of reporting success.
--
-- Seeded with the owner's 15 exercises (2026-12-13). Test: scripts/neon/tests/warmups-rls.sql.
-- =============================================================

CREATE TABLE public.warmup_exercises (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  position     INT         NOT NULL,
  name         TEXT        NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  how_to       TEXT        CHECK (how_to IS NULL OR char_length(btrim(how_to)) BETWEEN 1 AND 80),
  video_url    TEXT        CHECK (video_url IS NULL OR video_url ~* '^https?://[^/\s]+\.[^/\s]+'),
  sets         INT         NOT NULL CHECK (sets BETWEEN 1 AND 20),
  amount       INT         NOT NULL CHECK (amount BETWEEN 1 AND 999),
  unit         TEXT        NOT NULL CHECK (unit IN ('reps', 's', 'min')),
  hold_seconds INT         CHECK (hold_seconds BETWEEN 1 AND 120),
  per_side     TEXT        CHECK (per_side IN ('each side', 'each leg', 'each arm', 'each way')),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by   UUID        REFERENCES public.profiles(id) ON DELETE SET NULL
);

CREATE INDEX warmup_exercises_position ON public.warmup_exercises (position);

ALTER TABLE public.warmup_exercises ENABLE ROW LEVEL SECURITY;

CREATE POLICY "warmup_exercises: signed-in read"
  ON public.warmup_exercises
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "warmup_exercises: admin insert"
  ON public.warmup_exercises
  FOR INSERT
  TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "warmup_exercises: admin update"
  ON public.warmup_exercises
  FOR UPDATE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "warmup_exercises: admin delete"
  ON public.warmup_exercises
  FOR DELETE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.warmup_exercises TO authenticated;

-- Sets position = 1..n in the order given. Every row must be listed exactly once, so a stale list (a row added
-- or deleted on another phone since it loaded) is refused rather than leaving two rows on one position.
CREATE FUNCTION public.reorder_warmup_exercises(p_ids uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  total   int;
  changed int;
BEGIN
  SELECT count(*) INTO total FROM public.warmup_exercises;
  IF p_ids IS NULL OR cardinality(p_ids) <> total
     OR (SELECT count(DISTINCT x) FROM unnest(p_ids) AS x) <> total THEN
    RAISE EXCEPTION 'The warmup list changed since it was loaded. Reload and try again.' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.warmup_exercises e
     SET position = t.ord, updated_at = now(), updated_by = auth.uid()
    FROM unnest(p_ids) WITH ORDINALITY AS t(id, ord)
   WHERE e.id = t.id;
  GET DIAGNOSTICS changed = ROW_COUNT;

  IF changed <> total THEN
    RAISE EXCEPTION 'Only admins can reorder warmups.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.reorder_warmup_exercises(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reorder_warmup_exercises(uuid[]) TO authenticated;

INSERT INTO public.warmup_exercises (position, name, how_to, video_url, sets, amount, unit, hold_seconds) VALUES
  ( 1, 'Shoulder/arm circles',                   'Quickly, standing',                 'https://www.youtube.com/watch?v=tYo5ghpLksg', 1, 15, 'reps', NULL),
  ( 2, 'Lat stretch',                            'Side bend, arms overhead',          'https://www.youtube.com/watch?v=MFCl9KQZQjs', 1, 10, 'reps', 3),
  ( 3, 'Cross arm hugs',                         NULL,                                'https://www.youtube.com/watch?v=-Y8eoClbUHk', 1, 10, 'reps', 3),
  ( 4, 'Hand behind back/head',                  NULL,                                'https://m.youtube.com/watch?v=kQS0bH93fEs',   1, 10, 'reps', 3),
  ( 5, 'Ankle circles',                          'Standing beside a chair',           'https://www.youtube.com/watch?v=-5fyZUhzpUk', 1, 10, 'reps', NULL),
  ( 6, 'Dynamic calf stretch',                   'Leaning against a wall',            'https://www.youtube.com/watch?v=g-BwfyOaEfE', 1, 10, 'reps', 3),
  ( 7, 'Hip flexor stretch with trunk rotation', 'Deep split stance',                 'https://www.youtube.com/watch?v=jcqAoXljrgc', 1, 10, 'reps', 3),
  ( 8, 'High kicks',                             'To opposite hand, swing leg back',  'https://www.youtube.com/watch?v=WoFNqpZ6ByQ', 1, 15, 'reps', NULL),
  ( 9, 'Side-to-side leg swings',                NULL,                                'https://www.youtube.com/watch?v=U3Px6O-4M1E', 1, 15, 'reps', NULL),
  (10, 'Knee hugs',                              'Standing',                          'https://www.youtube.com/watch?v=hBRWCheB9N4', 1, 10, 'reps', 3),
  (11, 'Hip CARs',                               NULL,                                'https://www.youtube.com/watch?v=aESY3wR0hBQ', 1, 10, 'reps', NULL),
  (12, 'Lateral lunge into hip rotation',        'Arms forward',                      'https://www.youtube.com/shorts/BqenL2phhYo',  1, 10, 'reps', NULL),
  (13, 'Wrist circles',                          'Sitting',                           'https://www.youtube.com/watch?v=wRSk1_C6yOM', 1, 10, 'reps', NULL),
  (14, 'Finger tendon gliding',                  NULL,                                'https://www.youtube.com/watch?v=Tsxd2u57Rrg', 1, 10, 'reps', 1),
  (15, 'Jumping jacks',                          'Quickly',                           'https://www.youtube.com/watch?v=7L-5wpilwv4', 1,  3, 'min',  NULL);

-- =============================================================
-- Migration 103: finish a game in one step + server-clock game times (Neon only)
-- Decision: docs/visual/decisions/decision-atomic-game-finish.html, option C (owner, 2026-12-12)
--
-- 1. finish_match: finishing a game used to be 2-3 separate requests from the moderator's phone
--    (mark finished + save winner, then start the next game). Each could succeed alone: a dropped
--    signal left the court empty, a racing tap could save a winner on a game another device had
--    finished, and the Live tab ignored a failed winner save. This function does all of it in one
--    transaction. Tapping again is safe: a game that is no longer playing is left alone and the
--    caller is told what was recorded.
--
-- 2. Game times from the server clock: started_at and duration_seconds were written from the
--    moderator's phone clock, so a phone whose clock was off shifted every court timer. A trigger now
--    stamps them with now() whatever the client sends — this also covers phones still running the old
--    app, which keep writing matches directly.
-- =============================================================

-- ---------- 2. server clock for game times ----------
CREATE FUNCTION public.matches_server_times() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  -- A start time is set (or changed): it is now. Clearing it (back to the queue) is kept as is.
  IF NEW.started_at IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.started_at IS DISTINCT FROM OLD.started_at) THEN
    NEW.started_at := now();
  END IF;
  -- A game becomes complete: its length is measured here, not on the phone that finished it.
  IF TG_OP = 'UPDATE' AND NEW.status = 'complete' AND OLD.status IS DISTINCT FROM 'complete'
     AND NEW.started_at IS NOT NULL THEN
    NEW.duration_seconds := GREATEST(0, floor(extract(epoch FROM now() - NEW.started_at)))::int;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER matches_server_times
  BEFORE INSERT OR UPDATE ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.matches_server_times();

-- ---------- 1. finish_match ----------
-- p_outcome: 'none' | 'team1' | 'team2'            (one-game scoring)
--            '2-0-t1' | '1-1' | '2-0-t2'           (two-game scoring, same values as the app)
-- p_promote: start the queue head on the freed court (the court screens always do).
-- Returns {finished, status, results: [{winning_pair_index, game_number}], promoted_match_id}.
--   finished = false: the game was not playing (another device finished it first); nothing changed.
CREATE FUNCTION public.finish_match(p_match_id UUID, p_outcome TEXT, p_promote BOOLEAN DEFAULT true)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  m        record;
  next_id  uuid;
  finished boolean := false;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'moderator')) THEN
    RAISE EXCEPTION 'admins and moderators only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_outcome IS NULL OR p_outcome NOT IN ('none', 'team1', 'team2', '2-0-t1', '1-1', '2-0-t2') THEN
    RAISE EXCEPTION 'unknown outcome %', p_outcome USING ERRCODE = 'invalid_parameter_value';
  END IF;

  -- Lock the game: a second tap (or a second moderator) waits here, then sees it is no longer playing.
  SELECT id, session_id, status, court_number INTO m FROM public.matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'no match %', p_match_id USING ERRCODE = 'no_data_found';
  END IF;

  IF m.status = 'playing' THEN
    finished := true;
    UPDATE public.matches SET status = 'complete' WHERE id = p_match_id;  -- duration: matches_server_times

    -- A result already saved by a phone on the old app (its winner write can land first) is kept.
    IF NOT EXISTS (SELECT 1 FROM public.match_results WHERE match_id = p_match_id) THEN
      INSERT INTO public.match_results (match_id, winning_pair_index, game_number)
      SELECT p_match_id, w, g
      FROM (VALUES
              ('team1', 1, 1), ('team2', 2, 1),
              ('2-0-t1', 1, 1), ('2-0-t1', 1, 2),
              ('2-0-t2', 2, 1), ('2-0-t2', 2, 2),
              ('1-1', 1, 1), ('1-1', 2, 2)
           ) AS v(outcome, w, g)
      WHERE v.outcome = p_outcome;
    END IF;

    -- Start the queue head on the freed court. SKIP LOCKED: when both courts finish at once, each takes
    -- a different game instead of waiting for, then failing on, the same one.
    IF p_promote AND m.court_number IS NOT NULL THEN
      SELECT id INTO next_id FROM public.matches
      WHERE session_id = m.session_id AND status = 'queued'
      ORDER BY queue_position
      LIMIT 1
      FOR UPDATE SKIP LOCKED;
      IF next_id IS NOT NULL THEN
        BEGIN
          UPDATE public.matches
          SET status = 'playing', court_number = m.court_number, started_at = now()
          WHERE id = next_id;
        EXCEPTION WHEN unique_violation THEN
          -- The court already has a game (migration 098): another device started one. The finish stands.
          next_id := NULL;
        END;
      END IF;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'finished', finished,
    'status', CASE WHEN finished THEN 'complete' ELSE m.status END,
    'results', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('winning_pair_index', r.winning_pair_index, 'game_number', r.game_number)
                       ORDER BY r.game_number)
      FROM public.match_results r WHERE r.match_id = p_match_id), '[]'::jsonb),
    'promoted_match_id', next_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.finish_match(UUID, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.finish_match(UUID, TEXT, BOOLEAN) TO authenticated;

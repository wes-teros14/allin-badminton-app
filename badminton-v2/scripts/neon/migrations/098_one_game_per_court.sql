-- =============================================================
-- Migration 098: one playing game per court + admin result editing (Neon only)
-- Plan: tasks/todo.md "Admin Data page + one game per court" (owner, 2026-12-05)
--
-- 1. The court screens show one playing game per court. A second game marked playing on the same
--    court was hidden from every screen ("floating"), which happened when two devices acted at once
--    (Start pressed twice, promote racing a promote). The database now refuses that state, so a
--    racing write fails with an error instead of hiding a game.
--
-- 2. admin_set_match_result: the admin Data page changes who won a finished game. Authenticated has
--    no DELETE on match_results, so replacing a result runs here, in one transaction, admin only.
--    Counters (player_stats / player_pair_stats) are not reversed: every board reads raw
--    match_results since the season reset (migration-free, 2026-11-23); the counters are legacy.
-- =============================================================

CREATE UNIQUE INDEX matches_one_playing_per_court
  ON public.matches (session_id, court_number)
  WHERE status = 'playing' AND court_number IS NOT NULL;

-- p_outcome: 'none' | 'team1' | 'team2'            (one-game scoring)
--            '2-0-t1' | '1-1' | '2-0-t2'           (two-game scoring, same values as the app)
CREATE FUNCTION public.admin_set_match_result(p_match_id UUID, p_outcome TEXT) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'admins only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.matches WHERE id = p_match_id) THEN
    RAISE EXCEPTION 'no match %', p_match_id USING ERRCODE = 'no_data_found';
  END IF;
  IF p_outcome NOT IN ('none', 'team1', 'team2', '2-0-t1', '1-1', '2-0-t2') THEN
    RAISE EXCEPTION 'unknown outcome %', p_outcome USING ERRCODE = 'invalid_parameter_value';
  END IF;

  DELETE FROM public.match_results WHERE match_id = p_match_id;

  INSERT INTO public.match_results (match_id, winning_pair_index, game_number)
  SELECT p_match_id, w, g
  FROM (VALUES
          ('team1', 1, 1), ('team2', 2, 1),
          ('2-0-t1', 1, 1), ('2-0-t1', 1, 2),
          ('2-0-t2', 2, 1), ('2-0-t2', 2, 2),
          ('1-1', 1, 1), ('1-1', 2, 2)
       ) AS v(outcome, w, g)
  WHERE v.outcome = p_outcome;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_match_result(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_match_result(UUID, TEXT) TO authenticated;

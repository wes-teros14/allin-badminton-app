-- =============================================================
-- Migration 105: stop depending on the legacy counter tables (Neon only) — step A of the counter removal
-- Plan: tasks/todo.md "Remove the legacy stat counters" (owner decisions 2026-12-13); review:
-- tasks/counter-removal-review.md.
--
-- The counters (player_stats, player_pair_stats, player_cheer_stats) are no longer shown anywhere: every board
-- recounts from raw rows. Two things still lean on them; this migration gives both their own source, so the
-- counters can be removed later (migration 106) without either noticing. Safe alone: the current app keeps
-- working, the counters keep being maintained until 106.
--
-- 1. gallery_can_view(): "has attended a session" came from player_stats.sessions_attended >= 1, a counter the
--    on_session_complete trigger bumps for every registrant when a session becomes complete. Now read from the
--    rows themselves: registered for at least one complete session. Measured 2026-12-13: 0 of 106 prod profiles
--    and 0 of 12 dev profiles get a different answer. Known differences, both 0 today: a registration deleted
--    after the session finished no longer counts; one added after it finished now does. A complete session with
--    no results still counts, as it did before (parity, not an oversight).
--
-- 2. My Profile used the player_stats live message as a "your stats changed, reload" doorbell. New sender
--    rt_my_results_changed sends user:<id> {table:'my_results'} to the four players of a game whose result is
--    added, changed or removed, and to every registrant when a session becomes complete (the two moments the
--    counter message fired). Constant dedupe key: one message per player per transaction, also for
--    admin_set_match_result's delete + insert. A result whose game is already gone (a session deleted with its
--    games, by cascade) sends nothing and must not fail the delete.
-- =============================================================

CREATE OR REPLACE FUNCTION public.gallery_can_view() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.gallery_is_admin() OR (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND NOT coalesce(is_guest, false))
    AND EXISTS (
      SELECT 1
      FROM public.session_registrations r
      JOIN public.sessions s ON s.id = r.session_id
      WHERE r.player_id = auth.uid() AND s.status = 'complete'
    )
  );
$$;

CREATE FUNCTION public.rt_my_results_changed() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  mid uuid;
  pid uuid;
BEGIN
  IF tg_table_name = 'sessions' THEN
    FOR pid IN SELECT r.player_id FROM public.session_registrations r WHERE r.session_id = NEW.id LOOP
      PERFORM public.rt_send_once('user:' || pid, jsonb_build_object('table', 'my_results', 'op', tg_op), 'my_results');
    END LOOP;
    RETURN NULL;
  END IF;

  -- match_results: the game of the old row and of the new row (the same one unless match_id was changed).
  FOR mid IN
    SELECT DISTINCT x FROM unnest(ARRAY[
      CASE WHEN tg_op <> 'INSERT' THEN OLD.match_id END,
      CASE WHEN tg_op <> 'DELETE' THEN NEW.match_id END
    ]) AS x WHERE x IS NOT NULL
  LOOP
    FOR pid IN
      SELECT DISTINCT p
      FROM public.matches m,
           unnest(ARRAY[m.team1_player1_id, m.team1_player2_id, m.team2_player1_id, m.team2_player2_id]) AS p
      WHERE m.id = mid AND p IS NOT NULL
    LOOP
      PERFORM public.rt_send_once('user:' || pid, jsonb_build_object('table', 'my_results', 'op', tg_op), 'my_results');
    END LOOP;
  END LOOP;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.rt_my_results_changed() FROM PUBLIC;

CREATE TRIGGER rt_my_results
  AFTER INSERT OR UPDATE OR DELETE ON public.match_results
  FOR EACH ROW EXECUTE FUNCTION public.rt_my_results_changed();

CREATE TRIGGER rt_my_results_on_complete
  AFTER UPDATE OF status ON public.sessions
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM 'complete' AND NEW.status = 'complete')
  EXECUTE FUNCTION public.rt_my_results_changed();

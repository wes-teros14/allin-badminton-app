-- =============================================================
-- Migration 104: Finish Session takes the games still on court off it (Neon only)
-- Owner, 2026-12-12 (decision-atomic-game-finish.html, the Finish Session question).
--
-- Finish Session only set the session complete; a game still on court stayed "playing" for good
-- (production: 4 such games, Jun 14 Long Weekend Palo and Nov 22 Xmas Party). Now, when a session becomes
-- complete, its playing games go back to the queue (not played): no result, no stats, and no cheers owed —
-- a finished game would make its four players owe cheers for a game that usually never happened (owner,
-- option B). A trigger, not the app, so every path that finishes a session does it.
-- =============================================================

CREATE FUNCTION public.sessions_clear_courts_on_complete() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.matches SET status = 'queued', court_number = NULL, started_at = NULL
  WHERE session_id = NEW.id AND status = 'playing';
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.sessions_clear_courts_on_complete() FROM PUBLIC;

CREATE TRIGGER sessions_clear_courts_on_complete
  AFTER UPDATE OF status ON public.sessions
  FOR EACH ROW
  WHEN (NEW.status = 'complete' AND OLD.status IS DISTINCT FROM 'complete')
  EXECUTE FUNCTION public.sessions_clear_courts_on_complete();

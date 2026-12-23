-- =============================================================
-- Migration 110: open play sessions (Neon only)
-- Owner, 2026-12-23 (docs/visual/decisions/decision-open-play-session-count.html, option A "Joined only").
--
-- An open play session has players, payments and photos, but no match schedule in the app. The admin sets it
-- with one checkbox in the session details. The default is false, so each session is scheduled.
--
-- The app counts it as a session joined. It does not touch the Attendance Streak, the "last N sessions" rule,
-- Early Bird or the badge hold (src/lib/seasonData.ts). A finished session with no results that is NOT open play
-- (the 2026-11-22 Xmas Party) stays ignored.
--
-- Rule, in the database: an open play session has no games. Two triggers hold it, one for each side:
--  1. A game cannot be added to an open play session.
--  2. A session that has games cannot become open play.
--
-- Apply this BEFORE the client that reads the column goes live: that client selects sessions.open_play.
-- After it: neon data-api refresh-schema for the branch.
-- Test: scripts/neon/tests/open-play.sql.
-- =============================================================

ALTER TABLE public.sessions ADD COLUMN open_play boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.sessions.open_play IS
  'No match schedule. Counts as a session joined, not as a played session (migration 110).';

CREATE FUNCTION public.matches_refuse_open_play() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.sessions s WHERE s.id = NEW.session_id AND s.open_play) THEN
    RAISE EXCEPTION 'This is an open play session. It has no match schedule.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.matches_refuse_open_play() FROM PUBLIC;

CREATE TRIGGER matches_refuse_open_play
  BEFORE INSERT OR UPDATE OF session_id ON public.matches
  FOR EACH ROW
  EXECUTE FUNCTION public.matches_refuse_open_play();

CREATE FUNCTION public.sessions_open_play_needs_no_games() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.matches m WHERE m.session_id = NEW.id) THEN
    RAISE EXCEPTION 'This session has games. Unlock the schedule before you change it to open play.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sessions_open_play_needs_no_games() FROM PUBLIC;

CREATE TRIGGER sessions_open_play_needs_no_games
  BEFORE UPDATE OF open_play ON public.sessions
  FOR EACH ROW
  WHEN (NEW.open_play AND NOT OLD.open_play)
  EXECUTE FUNCTION public.sessions_open_play_needs_no_games();

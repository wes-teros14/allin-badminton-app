-- =============================================================
-- Migration 100: close the write holes in the access rules (Neon only)
--
-- tasks/security-fixes-plan.md, holes H1, H4, H5, H6, H7 (audit 2026-12-11; same on dev and production):
--   H1  a player could change their own role (to admin), level, is_active, is_guest, gender, or set any email,
--       and pick role/level/guest when creating their profile: the policies only checked id = auth.uid().
--   H4  unfinish_match had no role check: any signed-in player could un-finish any game.
--   H5  reverse_session_stats had no role check and was executable by every signed-in player (no client caller).
--   H6  signed-out visitors could insert match results ("kiosk insert"); nothing in the app uses it.
--   H7  dead and duplicate policies.
-- Hiding levels/emails/paid from reads (H2, H3) is migration 101.
--
-- "App caller" = a request through the Data API, recognised by current_setting('role') being anonymous or
-- authenticated. It stays set inside SECURITY DEFINER functions (checked on dev 2026-12-11). Owner SQL (migrations,
-- scripts, Neon Functions on their own connection) is not an app caller and is not restricted.
-- Test: scripts/neon/tests/security-rls.sql (all rows PASS after this migration).
-- =============================================================

-- ---------- helpers ----------
CREATE OR REPLACE FUNCTION public.is_app_caller()
RETURNS boolean
LANGUAGE sql STABLE
AS $$
  SELECT coalesce(current_setting('role', true), '') IN ('anonymous', 'authenticated')
$$;

CREATE OR REPLACE FUNCTION public.caller_role()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid()
$$;
-- Used only inside SECURITY DEFINER functions/triggers (which run as the owner), so no app grant is needed.
REVOKE ALL ON FUNCTION public.is_app_caller() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.caller_role() FROM PUBLIC;

-- ---------- H1: profile write guard ----------
-- Non-admin app callers may change only nickname, avatar_url, and email (to their own sign-in email).
-- Every other column, including any column added later, is locked for them. New profiles are forced to the
-- column defaults for role/level/is_active/is_guest.
CREATE OR REPLACE FUNCTION public.profiles_write_guard()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  editable constant text[] := ARRAY['nickname', 'avatar_url', 'email'];
BEGIN
  IF NOT public.is_app_caller() OR public.caller_role() = 'admin' THEN
    RETURN NEW;
  END IF;

  IF NEW.email IS DISTINCT FROM (CASE WHEN TG_OP = 'UPDATE' THEN OLD.email END)
     AND (NEW.email IS NOT NULL AND lower(NEW.email) IS DISTINCT FROM lower(auth.email())) THEN
    RAISE EXCEPTION 'profile email must be your own sign-in email' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.role := 'player';
    NEW.level := 5;
    NEW.is_active := true;
    NEW.is_guest := false;
    NEW.gender := NULL;
    RETURN NEW;
  END IF;

  IF (to_jsonb(NEW) - editable) IS DISTINCT FROM (to_jsonb(OLD) - editable) THEN
    RAISE EXCEPTION 'only nickname, photo and email can be changed on your own profile'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_write_guard ON public.profiles;
CREATE TRIGGER profiles_write_guard
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_write_guard();

-- ---------- H4: unfinish_match needs admin or moderator ----------
-- Patches the live body (whatever it is on this branch) by inserting the check after its first BEGIN,
-- so dev and production keep their own body and only gain the check.
DO $patch$
DECLARE
  def text := pg_get_functiondef('public.unfinish_match(uuid)'::regprocedure);
  guard constant text := E'BEGIN\n  -- migration 100: staff only\n'
    || E'  IF public.is_app_caller() AND coalesce(public.caller_role(), '''') NOT IN (''admin'', ''moderator'') THEN\n'
    || E'    RAISE EXCEPTION ''only admins and moderators can un-finish a game'' USING ERRCODE = ''insufficient_privilege'';\n'
    || E'  END IF;\n';
BEGIN
  IF position('migration 100: staff only' IN def) > 0 THEN
    RETURN;  -- already patched
  END IF;
  -- Production's body has CRLF line endings (applied from a Windows checkout), dev's has LF: accept both.
  IF def !~ E'\nBEGIN\r?\n' THEN
    RAISE EXCEPTION 'unfinish_match: no "BEGIN" line found; patch by hand';
  END IF;
  EXECUTE regexp_replace(def, E'\nBEGIN\r?\n', E'\n' || guard);
END
$patch$;

-- ---------- H5: reverse_session_stats is owner-only ----------
REVOKE EXECUTE ON FUNCTION public.reverse_session_stats(uuid) FROM PUBLIC, anonymous, authenticated;

-- ---------- H6: no signed-out writes to match results / matches ----------
DROP POLICY IF EXISTS "match_results: kiosk insert" ON public.match_results;
REVOKE INSERT ON public.match_results FROM anonymous;
DROP POLICY IF EXISTS "matches: kiosk update" ON public.matches;

-- ---------- H7: duplicate profile policies (behaviour unchanged; one per command remains) ----------
DROP POLICY IF EXISTS "Authenticated users can read all profiles" ON public.profiles;  -- = profiles: authenticated read all
DROP POLICY IF EXISTS "profiles: authenticated own read" ON public.profiles;           -- USING true, same again
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;               -- = profiles: authenticated insert own
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;               -- = profiles: authenticated update own

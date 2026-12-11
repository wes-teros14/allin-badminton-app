-- =============================================================
-- Migration 102: remove levels, emails and paid status from what the app roles can read (Neon only)
--
-- Second half of tasks/security-fixes-plan.md F4 (holes H2/H3). Run ONLY after the client that reads these through
-- the migration 101 functions is live: an older client still selects the columns and gets "permission denied".
-- Hidden: profiles.email, profiles.level; session_registrations.level, .paid, .payment_exempt. Any column added to
-- these tables later is hidden too until it is granted here.
-- Test: scripts/neon/tests/security-read-rls.sql (all PASS). Afterwards: neon data-api refresh-schema for the branch.
-- =============================================================

REVOKE SELECT ON public.profiles FROM anonymous, authenticated;
GRANT SELECT (id, role, name_slug, created_at, gender, nickname, is_active, avatar_url, is_guest)
  ON public.profiles TO anonymous, authenticated;

REVOKE SELECT ON public.session_registrations FROM anonymous, authenticated;
GRANT SELECT (id, session_id, player_id, registered_at, gender, source)
  ON public.session_registrations TO anonymous, authenticated;

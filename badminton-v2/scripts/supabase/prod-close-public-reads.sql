-- Supabase PROD (ensdfitpeyreunihkqkh) — close reads on the frozen data copy (tasks/security-fixes-plan.md F5).
--
-- Since 2026-11-17 the app's data lives on Neon; Supabase prod keeps sign-in and file storage, and its public tables
-- are a frozen copy (writes revoked at cut-over). Audit 2026-12-11: `anon` and `authenticated` could still SELECT
-- every column of profiles and session_registrations (levels, emails, paid status) with the anon key in the bundle.
--
-- Kept on purpose:
--   * authenticated SELECT (id, role) on profiles — the storage admin policies for announcer-clips, payment-qr and
--     receipts run `EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')` as the caller.
--   * keepalive_ping() EXECUTE (anon) — touches no table.
--   * handle_new_user (on_auth_user_created) is SECURITY DEFINER, so new sign-ups still create their row.
-- Applied 2026-12-11 with the owner's OK.

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
GRANT SELECT (id, role) ON public.profiles TO authenticated;

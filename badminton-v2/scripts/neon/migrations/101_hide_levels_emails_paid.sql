-- =============================================================
-- Migration 101: hide levels, emails and paid status from reads (Neon only)
--
-- tasks/security-fixes-plan.md holes H2/H3 (audit 2026-12-11, same on dev and production): every signed-out visitor
-- (anonymous token in the public bundle) and every signed-in player could read every profile's email and level and
-- every registration's level, paid and payment_exempt.
--
-- Owner decisions 2026-12-11: levels admin only (moderators too are refused); emails admin + own; mechanism A =
-- column-level SELECT grants for the app roles + SECURITY DEFINER functions with a role check.
-- Paid/exempt: admin + moderators + own row. Moderators confirm payments on the finished-session roster
-- (SessionView `RosterPanel paymentOnly`) and keep staff payment notes (migration 096), so they keep seeing paid status.
--
-- Additive only: new read functions, receipt policies and two functions switched to SECURITY DEFINER. Nothing the
-- current client reads is removed, so this is safe before the new client ships. Migration 102 removes the columns.
-- Production order: 101 -> refresh-schema -> deploy the client that uses these functions -> 102 -> refresh-schema.
-- Test (after 102): scripts/neon/tests/security-read-rls.sql.
-- =============================================================

-- ---------- read functions ----------

-- Admin Players page: every profile column.
CREATE OR REPLACE FUNCTION public.admin_profiles()
RETURNS SETOF public.profiles
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF coalesce(public.caller_role(), '') <> 'admin' THEN
    RAISE EXCEPTION 'admin only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY SELECT * FROM public.profiles ORDER BY name_slug;
END;
$$;

-- Levels for one session: the per-session override and the profile level, per registration. Admin only.
CREATE OR REPLACE FUNCTION public.admin_session_levels(p_session_id uuid)
RETURNS TABLE (registration_id uuid, player_id uuid, registration_level integer, profile_level integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF coalesce(public.caller_role(), '') <> 'admin' THEN
    RAISE EXCEPTION 'admin only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT sr.id, sr.player_id, sr.level, p.level
    FROM public.session_registrations sr
    LEFT JOIN public.profiles p ON p.id = sr.player_id
    WHERE sr.session_id = p_session_id;
END;
$$;

-- Paid status for one session. Admin and moderators.
CREATE OR REPLACE FUNCTION public.staff_session_payments(p_session_id uuid)
RETURNS TABLE (registration_id uuid, player_id uuid, paid boolean, payment_exempt boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF coalesce(public.caller_role(), '') NOT IN ('admin', 'moderator') THEN
    RAISE EXCEPTION 'staff only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT sr.id, sr.player_id, sr.paid, sr.payment_exempt
    FROM public.session_registrations sr
    WHERE sr.session_id = p_session_id;
END;
$$;

-- The caller's own registrations (one session, or all when p_session_id is null).
CREATE OR REPLACE FUNCTION public.my_registrations(p_session_id uuid DEFAULT NULL)
RETURNS TABLE (registration_id uuid, session_id uuid, paid boolean, payment_exempt boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT sr.id, sr.session_id, sr.paid, sr.payment_exempt
  FROM public.session_registrations sr
  WHERE sr.player_id = auth.uid()
    AND (p_session_id IS NULL OR sr.session_id = p_session_id)
$$;

-- The caller's own profile email.
CREATE OR REPLACE FUNCTION public.my_email()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email FROM public.profiles WHERE id = auth.uid()
$$;

-- Used inside the receipt policies, which run with the caller's column privileges.
CREATE OR REPLACE FUNCTION public.own_registration_unpaid(p_registration_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.session_registrations sr
    WHERE sr.id = p_registration_id AND sr.player_id = auth.uid() AND sr.paid = false
  )
$$;

REVOKE ALL ON FUNCTION public.admin_profiles(), public.admin_session_levels(uuid), public.staff_session_payments(uuid),
  public.my_registrations(uuid), public.my_email(), public.own_registration_unpaid(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_profiles(), public.admin_session_levels(uuid), public.staff_session_payments(uuid),
  public.my_registrations(uuid), public.my_email(), public.own_registration_unpaid(uuid) TO authenticated;

-- ---------- things that read the hidden columns as the caller ----------

-- Finance report (admin check inside) read paid/exempt with the caller's privileges.
ALTER FUNCTION public.get_session_finance(uuid) SECURITY DEFINER SET search_path = public;
REVOKE EXECUTE ON FUNCTION public.get_session_finance(uuid) FROM PUBLIC, anonymous;

-- Receipt policies: same rule as before, the paid check moves into own_registration_unpaid.
DROP POLICY IF EXISTS "session_receipts: players insert own while unconfirmed" ON public.session_receipts;
CREATE POLICY "session_receipts: players insert own while unconfirmed" ON public.session_receipts
  FOR INSERT TO authenticated
  WITH CHECK (player_id = auth.uid() AND public.own_registration_unpaid(registration_id));
DROP POLICY IF EXISTS "session_receipts: players delete own while unconfirmed" ON public.session_receipts;
CREATE POLICY "session_receipts: players delete own while unconfirmed" ON public.session_receipts
  FOR DELETE TO authenticated
  USING (player_id = auth.uid() AND public.own_registration_unpaid(registration_id));

-- Payment-exempt sync (trigger on the admin-only payment_exempt_players) runs as the table owner.
ALTER FUNCTION public.sync_payment_exempt_registrations() SECURITY DEFINER SET search_path = public;

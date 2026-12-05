-- =============================================================
-- Migration 099: each award notification at most once per player per season per badge (Neon only)
--
-- Owner, 2026-12-05: award notifications ("New award: <badge>!") are created by the `awards` Neon Function
-- (functions/awards). It writes one row per newly held profile badge with
--   type = 'award', title = the badge's board key (e.g. 'award:joined', 'cheers:offense'),
--   body = the badge label, related_id = '<season id>:<board key>' (e.g. '2027:award:joined').
-- The Function runs from Finish Session and from a daily trigger, possibly both at once, and re-reads
-- every holder each time. This index makes a repeat insert a no-op (ON CONFLICT DO NOTHING), so a badge is
-- announced once per season however often the Function runs, and losing and regaining it is not news.
--
-- Partial: cheer and receipt rows reuse related_id for a session id and repeat by design.
-- No grant change: the Function writes over its own database connection, not as a player.
-- =============================================================

CREATE UNIQUE INDEX IF NOT EXISTS notifications_award_once
  ON public.notifications (user_id, related_id)
  WHERE type = 'award';

# Handoff — current snapshot

Updated: 2026-12-11 ~11:40 Manila. Overwrite this file on every update; it is never a running history.

## Done this session
- AWS: option C (serverless rewrite) chosen, plan v3 + independent review (`tasks/aws-migration-plan*.md`). **Parked** by owner.
- Security: audit found 7 access-rule holes (players self-promote to admin, un-finish games, reset stats; signed-out
  fake results; everyone reads levels/emails/paid). Owner decisions: levels admin only, mechanism A.
- Neon migrations 100/101/102 on dev **and production**; client live (`d7f8c3f` on main). Production rolled-back test 36/36.
- Supabase prod frozen copy: public tables closed to anon/authenticated (kept `profiles(id, role)` for storage admin rules).
- Attacker walkthrough `docs/visual/security-holes-attacker-view.html` (separate session; dev only, rolled back).
- Owner confirmed production staff: admins Wes, Yelli; moderators Aian, Sim, Ronwald, Angelo.

## Current state
- All holes closed on Neon production and Supabase prod (verified from the live site with the bundle's keys).
- NOT verified in a browser on production: admin/moderator screens (Players, session roster, finance), admin storage
  uploads (receipt viewer, payment QR, announcer clip), a player's payment card / receipt upload.
- Phones on an old cached bundle may error on own payment status until reload.
- Dev test accounts are blocked by the compulsory-cheer screen (16–18 games to cheer) — UI checks as player/moderator on dev
  need that cleared first.
- Carried over, untouched: untracked skill folders, xmas reports, `temporary_files` mocks, `new gc logo.png`, `temp/`,
  `agent/`, `.codex/`. Neon CLI current branch is `production` — pass `--branch dev`.

## Next steps
1. Owner: on the live site as admin — open Players, a session roster, Finance; view a receipt; upload any storage file.
2. Owner: one moderator and one player check (Players page hides email/level for mods; player sees own payment card).
3. Optional: change log (audit) for `profiles` role/level and `session_registrations.paid`.
4. Resume AWS (plan v3) only when the owner says so; its access matrix now exists (`tasks/security-fixes-plan.md`).

## Open questions
- Carried over: awards URL in live bundle; court-icon feedback; prod winner edit on `/data`; awards ping after Finish
  Session; Supabase 500/52x token-refresh retry; iPhone Safari WebP; offline-backup phone check; Nov 1 session not closed;
  prod `service_role` not rotated; old Neon branches; migration 092 comment still says 1280.

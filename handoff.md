# Handoff — current snapshot

Updated: 2026-12-18. Overwrite this file on every update; it is never a running history.

## Done this session
- Waitlist built from `tasks/waitlist-plan.md`: migration 108 (dev + production), RPCs, client (session page, invite page, Sessions card, admin roster, URL card).
- Production: backup branch `before-waitlist-108`, 108 applied, schema cache refreshed, read-only checks OK. Merged to `dev` and `main`, pushed (Vercel deploy started).
- Fix beyond the plan: Move in checks the limit from the latest invitation (closed sessions have an inactive one).

## Current state
- vitest 84 files / 835 pass; `tsc -b` and eslint clean; `waitlist-rls.sql` 26/26 on dev.
- Browser verified on dev (dark + light, 390 px). NOT verified: live production page, real phone, Safari.

## Next steps
1. Check the Vercel deploy is green; smoke test the waitlist on a real session (tell players in the group chat: no notifications).
2. Delete Neon branch `before-waitlist-108` when happy.
3. Counter removal step C (migration 106) per `tasks/todo.md`.

## Open questions
- Owner wording: card says "slots", POC said "spots" — change?
- Carried over: awards URL in live bundle; Supabase 500/52x token-refresh retry; iPhone Safari WebP; Nov 1 session not closed; prod `service_role` not rotated; old Neon branches; `parking` database on Neon production.

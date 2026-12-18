# Handoff — current snapshot

Updated: 2026-12-19. Overwrite this file on every update; it is never a running history.

## Done this session
- Waitlist (migration 108) built, applied on dev + production, merged and pushed (previous wrap-up).
- Removed the status dot beside session status (player Sessions card + Admin list); `sessionStatusStyle` now text colour only. "Playing" lost its pulsing dot, keeps red text.

## Current state
- vitest 835/835 pass; `npm run build` clean.
- Dot removal NOT browser-verified. Waitlist NOT verified on live production / real phone / Safari.

## Next steps
1. Check the Vercel deploy is green; smoke test waitlist + status labels on a real session.
2. Delete Neon branch `before-waitlist-108` when happy.
3. Counter removal step C (migration 106) per `tasks/todo.md`.

## Open questions
- Card wording "slots" vs "spots" — change?
- Carried over: awards URL in live bundle; Supabase 500/52x token-refresh retry; iPhone Safari WebP; Nov 1 session not closed; prod `service_role` not rotated; old Neon branches; `parking` database on Neon production.

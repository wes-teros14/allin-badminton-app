# Handoff — current snapshot

Updated: 2026-12-19. Overwrite this file on every update; it is never a running history.

## Done this session
- Removed the status dot beside session status (player Sessions card + Admin list); pushed earlier today.
- Reviewed the app against GoogleChrome/modern-web-guidance (`legacy-scan` via npx, nothing installed): report `docs/visual/modern-web-guidance-review.html`.
- Fixed IME-safe Enter in the preset-name box (`MatchGeneratorPanel`) and payment-note box (`RosterPanel`).

## Current state
- vitest 835/835 pass; build + eslint clean; rescan shows 0 IME findings.
- NOT verified: real IME keyboard; dot removal in browser; waitlist on live production / real phone / Safari.

## Next steps
1. Check the Vercel deploy is green; smoke test waitlist + status labels on a real session.
2. Delete Neon branch `before-waitlist-108` when happy.
3. Counter removal step C (migration 106) per `tasks/todo.md`.
4. Optional: move `text-[Npx]` sizes to rem, then add `<meta name="text-scale">`.

## Open questions
- Card wording "slots" vs "spots" — change?
- Browser support policy (e.g. iOS 16+)? Would unblock `toSorted` and other newer APIs.
- Carried over: awards URL in live bundle; Supabase 500/52x token-refresh retry; iPhone Safari WebP; Nov 1 session not closed; prod `service_role` not rotated; old Neon branches; `parking` database on Neon production.

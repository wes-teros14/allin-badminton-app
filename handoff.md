# Handoff — current snapshot

Updated: 2026-12-20. Overwrite this file on every update; it is never a running history.

## Done this session
- Cool-down exercise list built and live: My Profile → Cool-down (`/profile/cooldown`), Settings → Cool-down editor.
- Migration 109 (`routine` column on `warmup_exercises`, `reorder_exercises`) applied on Neon dev + production.
- 14 stretches seeded with YouTube clips < 1:00; owner OK'd the videos.
- Profile icons: Warmups → flame, Cool-down → snowflake (owner picks).
- Deployed: commit 41e09cb, main merge 4078789; live bundle contains `/profile/cooldown`.

## Current state
- vitest 838/838 pass; `npm run build` clean; `warmups-rls.sql` 28/28 PASS on dev.
- Prod checked by query: 14 cool-down + 15 warmup rows; reorder fns authenticated-only.
- NOT verified: Cool-down row/page signed in on the live site; real phone; light theme in the app.
- Seeded dose/per-side for cool-downs is my assumption (1×3 reps, hold 30 s); owner can edit on Settings.

## Next steps
1. Open the live site signed in; check Cool-down row, page and a video link.
2. Carried over: delete Neon branch `before-waitlist-108`; counter removal step C (migration 106) per `tasks/todo.md`.
3. Optional: move `text-[Npx]` sizes to rem, then add `<meta name="text-scale">`.

## Open questions
- Untracked `badminton-v2/5` (empty, Nov 16) and `badminton-v2/docs/lessons.md` (old copy of lessons) — delete?
- Card wording "slots" vs "spots" — change?
- Browser support policy (e.g. iOS 16+)?
- Carried over: awards URL in live bundle; Supabase 500/52x token-refresh retry; iPhone Safari WebP; Nov 1 session not closed; prod `service_role` not rotated; old Neon branches; `parking` database on Neon production.

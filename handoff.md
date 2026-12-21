# Handoff — current snapshot

Updated: 2026-12-21. Overwrite this file on every update; it is never a running history.

## Done this session
- Deleted untracked `badminton-v2/5` and `badminton-v2/docs/lessons.md`.
- Whole-app redesign: POCs (`temporary_files/modern-ui-directions.html` rejected, `modern-ui-whole-app.html` approved),
  plan + review (`tasks/redesign-plan.md`, `tasks/redesign-plan-review.md`), then BUILT all phases (0a tokens, 0b+1 player
  screens, 2 admin screens). Live board untouched except token pins.
- Owner installed the `emil` plugin (Emil Kowalski skills) at user scope.
- Pushed to dev and main at end of session (main = production deploy via Vercel).

## Current state
- `npm run build` clean; vitest 859/859 (21 new); eslint 0 errors on changed files.
- Browser-checked at 375 px: Home (real next session), Sessions, game night, Profile, Leaderboard (light), admin home,
  live courts; live board dark in both themes (light-theme tablet bug fixed). No horizontal overflow.
- e2e: 4 passed / 23 failed / 23 not run vs baseline 5 / 22 / 23. Only diff: `public-homepage.spec.ts:75` (flaky, cheer
  gate covers Home for S1 Alex; 2/4 failed). Pre-redesign flake rate NOT measured (stopped mid-check).
- NOT verified: cheer gate (unreachable on DEV), moderator admin home, Before-games payment row for an unpaid player,
  Manual allocation layout, real phone / iPhone safe area, live production site after deploy.
- Plan step "fix ~20 already-failing e2e assertions in a separate commit" NOT done: most fail because specs seed
  Supabase while the app reads Neon; copy fixes alone won't make them pass.

## Next steps
1. Open the live site on a phone, dark and light; walk Home, Sessions, a session page, Leaderboard, Profile, Admin.
2. Measure `public-homepage.spec.ts:75` on pre-redesign commit 92dd2b1 (worktree, `--repeat-each=4`) to confirm it is a
   pre-existing flake.
3. Small follow-ups from build agents: cheer-gate avatar needs `avatarUrl` in `lib/pendingCheers.ts`; Year-in-review
   "Where you finished" could show a RankDisc (needs `rank` in `lib/yearInReview.ts`); admin rows have no
   "N players · games" count (would be a new read — owner to decide); `tests/phase15-split-stats.spec.ts:353` clicks a
   Today session button that is now a select.
4. Carried over: delete Neon branch `before-waitlist-108`; counter removal step C (migration 106) per `tasks/todo.md`.

## Open questions
- Admin session rows: add a per-session player/game count (new read)?
- Should the e2e suite be moved to seed Neon dev (it is mostly dead since the Neon move)?
- Carried over: "slots" vs "spots"; browser support policy (iOS 16+); awards URL in live bundle; Supabase 500/52x
  token-refresh retry; iPhone Safari WebP; Nov 1 session not closed; prod `service_role` not rotated; old Neon branches;
  `parking` database on Neon production.

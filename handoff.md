# Handoff — current snapshot

Updated: 2026-12-13 ~21:45 Manila. Overwrite this file on every update; it is never a running history.

## Done this session
- Warmups feature, POC → build → production:
  - POC `badminton-v2/temporary_files/warmups-page.html` (owner picked: settings-style row, dose under the name, admin editor on Settings).
  - Migration 107 (`warmup_exercises`, admin-only writes, `reorder_warmup_exercises`, 15 owner exercises) on Neon dev **and production** (owner OK), schema cache refreshed on both.
  - App: `/profile/warmups`, My Profile compact Appearance + Warmups rows, Settings → Warmups card. Commit `5460f2d`, main `0b50e0f`, Vercel deploy success.
  - Owner change mid-build: video links accept any http(s) site, not only YouTube.
  - After deploy: Shoulder/arm circles video → `watch?v=5thMnVl_bYw` by SQL on production + dev (owner request). Admins can now do this on Settings → Warmups.

## Current state
- vitest 83 files / 820 pass; `tsc -b` clean; eslint clean on new files (ProfileView line 150 warning predates).
- `warmups-rls.sql` 18/18 on dev. Prod: catalog checks + rolled-back player simulation (reads 15, update touches 0).
- Browser verified on dev (dark): profile row, page links, reorder, add, delete, link errors.
- NOT verified: live production page (owner skipped), light theme, a real non-admin phone.
- Carried over, untouched: untracked skill folders, `.codex/`, `agent/`, `temp/`, `.impeccable/` (+ `badminton-v2/.impeccable/`),
  xmas reports, `temporary_files` mocks, `new gc logo.png`. Neon CLI current branch is `production` — pass `--branch`;
  production connection string needs `--database-name neondb` (a `parking` db also exists).

## Next steps
1. Next session: watch a player's My Profile refresh by itself when their game finishes (first real `my_results` on prod).
2. Counter removal step C on dev (migration 106 per `tasks/todo.md`) after B has been live a few days; then prod (owner OK), then D.

## Open questions
- Carried over: awards URL in live bundle; court-icon feedback; awards ping after Finish Session; Supabase 500/52x token-refresh retry;
  iPhone Safari WebP; offline-backup phone check; Nov 1 session not closed; prod `service_role` not rotated; old Neon branches;
  migration 092 comment still says 1280; `parking` database on Neon production — unclear.

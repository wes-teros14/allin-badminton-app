# Handoff — current snapshot

Updated: 2026-12-06 Manila. Overwrite this file on every update; it is never a running history.

## Done this session
- `/data` tested on dev (Dev Login admin): draft, "Not on any screen", court-twice warning disables Save, winner
  edit saved + reverted, Sessions tab, light + dark at 390 px. Winner edit first failed: Data API schema cache
  didn't know `admin_set_match_result` → `neon data-api refresh-schema` (dev, then prod).
- Prod: migrations 098 + 099 applied (095–097 were already there), schema refreshed.
- Prod: Function `awards` deployed on `production`, trigger `awards-daily` `0 19 * * *` created. Unsigned call → 401.
- 2027 recent-sessions rule back to last 4 (2026 keeps 5): per-season `recentWindow` in `lib/season.ts`
  (commit `4ec11d6`). Live on prod; dropped nobody (last 4 and last 5 = same 31 players).
- Owner says Vercel Production `VITE_NEON_AWARDS_URL` is set.

## Current state
- At wrap-up the live bundle did NOT yet contain the awards URL (74 scripts checked). The wrap-up push to main
  triggers a new prod build, which should pick it up.
- NOT verified: prod winner edit on `/data`; Finish Session awards ping (dev or prod); a real `awards-daily` run.
  First runs should return `held` (2027 has 1 played session; badge hold is 4).
- Stray empty `badminton-v2/5` and other untracked files (skills, xmas reports, temporary_files) left uncommitted.
- Neon CLI current branch is `production` — always pass `--branch dev` for dev work.

## Next steps
1. After Vercel finishes building: check the live bundle for `aoa3nyat-awards`. If missing, the env var isn't on
   Production or the build ran before it was saved → redeploy without build cache.
2. Owner: one winner edit on prod `/data`, then revert.
3. After the next session's Finish Session: check prod `notifications` where `type = 'award'` and the function's logs.

## Open questions
- Carried over: Supabase 500/52x token-refresh retry; iPhone Safari WebP; kiosk insert rule; offline-backup phone check;
  Nov 1 session not closed; prod `service_role` not rotated; old Neon branches; migration 092 comment still says 1280.

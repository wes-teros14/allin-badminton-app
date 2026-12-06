# Handoff — current snapshot

Updated: 2026-12-06 Manila. Overwrite this file on every update; it is never a running history.

## Done this session (all pushed to dev + main)
- `/data` tested on dev; winner edit needed `neon data-api refresh-schema` (dev + prod).
- Prod: migrations 098 + 099 applied, schema refreshed.
- Prod: Function `awards` deployed, trigger `awards-daily` `0 19 * * *`. Owner set Vercel `VITE_NEON_AWARDS_URL`.
- 2027 boards: "active in the last 4" (2026 keeps 5), per-season `recentWindow` (`4ec11d6`).
- Courts after the price on session cards + session page header, custom `CourtIcon` (`8090dfb`).

## Current state
- Earlier check found no awards URL in the live bundle (before the wrap-up rebuild). Not rechecked since.
- Court count: verified on dev session page header (dark, desktop width). NOT verified: Sessions-page cards
  (dev admin has no registrations), light theme, 390 px, prod. Owner is doing the visual test.
- NOT verified: prod winner edit on `/data`; Finish Session awards ping; a real `awards-daily` run (expect `held`
  until 2027 has 4 played sessions).
- Untracked, left alone: skill folders, xmas reports, `temporary_files` mocks (incl. `court-count-icon.html`),
  `new gc logo.png`, empty `badminton-v2/5`.
- Neon CLI current branch is `production` — always pass `--branch dev` for dev work.

## Next steps
1. Search the live bundle (every script) for `aoa3nyat-awards`; if missing, redeploy prod without build cache.
2. Owner feedback on the court icon (visual test).
3. Owner: one winner edit on prod `/data`, then revert.
4. After the next Finish Session: check prod `notifications` where `type = 'award'` and the function's logs.

## Open questions
- Carried over: Supabase 500/52x token-refresh retry; iPhone Safari WebP; kiosk insert rule; offline-backup phone check;
  Nov 1 session not closed; prod `service_role` not rotated; old Neon branches; migration 092 comment still says 1280.

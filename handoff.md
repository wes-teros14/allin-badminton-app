# Handoff — current snapshot

Updated: 2026-12-05 ~21:50 Manila. Overwrite this file on every update; it is never a running history.

## Done (two parallel sessions, both committed in this push)
- **Admin Data page + one game per court.** `/data` (`DataView.tsx`, `adminData.ts`), `courtGuard.ts`, guarded
  writes in `useSession`/`useAdminActions`/`CourtCard`, migration `098_one_game_per_court.sql` (Neon **dev only**).
  Dev DB test 10/10; `tsc -b`, vitest, build pass.
- **Award notifications producer.** Neon Function `awards` (`functions/awards/`), migration
  `099_award_notifications_once.sql`, Finish Session ping (`src/lib/awardsPing.ts`). Dev only: 099 applied, function
  deployed, trigger `awards-daily` `0 19 * * *`. Launch config `badminton-v2-dev-awards` (port 5176).

## Current state
- **Uncommitted:** 2027 recent-sessions rule back to last 4 (2026 keeps 5): `season.ts` `recentWindow`,
  `boardEligibility.ts`, `LeaderboardView.tsx` captions, new test in `season.test.ts`. tsc -b + vitest 775 pass;
  captions checked on dev for both seasons.
- Pushed to dev + main. **098 and 099 applied on prod** (2026-12-05 ~21:45; pre-checks: 0 duplicate playing
  courts, 0 duplicate award rows; 095–097 already there). Prod Data API schema refreshed. Prod winner edit not yet
  tried in the app. Awards on prod still need function deploy + trigger + `VITE_NEON_AWARDS_URL`.
- Supabase DEV is back up. `/data` verified on dev (5173, Dev Login admin): load, draft, "Not on any screen",
  court-twice warning disables Save, winner edit saved + reverted, Sessions tab, light + dark at 390 px.
- Winner edit first FAILED on dev: Data API schema cache didn't know `admin_set_match_result`. Fixed by
  `neon data-api refresh-schema --branch dev`. Prod needs the same after 098.
- NOT verified: Finish Session awards ping (would finish a dev session).
- Stray empty `badminton-v2/5` left uncommitted.
- Neon CLI current branch is `production` — always pass `--branch dev`.
- New PC: `npm install` in `badminton-v2` (esbuild devDependency added); Neon CLI login.

## Next steps
1. Done (see Current state).
2. Done (098 + refresh on prod). Owner: try one winner edit on prod `/data` and revert it.
3. Owner OK → awards prod rollout (099 already on prod): deploy `awards` on production with prod env; trigger
   `awards-daily`; Vercel `VITE_NEON_AWARDS_URL`; redeploy.

## Open questions
- Prod go-ahead for the awards function rollout (owner).
- Carried over: Supabase 500/52x token-refresh retry; iPhone Safari WebP; kiosk insert rule; offline-backup phone check;
  Nov 1 session not closed; prod `service_role` not rotated; old Neon branches; migration 092 comment still says 1280.

# Handoff — current snapshot

Updated: 2026-11-29 Manila. Overwrite this file on every update; it is never a running history.

## Done this session
- **Great Teammate cheer (#7)** built and shipped. Migration `scripts/neon/migrations/095_great_teammate_cheer.sql` applied to Neon dev, then **production** (owner OK). Prod check: 7 cheer types, column + trigger present, 0 great_teammate cheers yet.
- **One-line description under each cheer name** on the post-game picker (`CheersPanel`, text in `CHEER_CATEGORIES[].blurb`). POC: `temporary_files/cheer-descriptions-poc.html`.
- Code pushed: feat commit `afdbb3e` on dev, merged to main as `599c98c`. Main merged from a temp worktree (working tree had uncommitted files).

## Current state
- Verified: `tsc -b` clean, 717 tests pass, prod DB query after migration.
- NOT verified: picker in the running app (only the POC); Vercel deploy of 599c98c; live site shows 7 cheers.
- Uncommitted, not mine, left out of every commit: `CLAUDE.md`, `badminton-v2/docs/qa-log.html`.
- Leaderboard cheer picker is a 3-column grid, so 7 cheers = 3 rows; not looked at on a phone.

## Next steps
1. Owner: after deploy, give a cheer on a phone, check the descriptions wrap OK at 390 px (Great Teammate's line is the longest).
2. Owner: decide whether to commit the pending `CLAUDE.md` / `qa-log.html` edits.
3. Consider: signed gallery GET URLs restamp every 3 days (`WINDOW_MS`, `functions/gallery/handler.ts`), defeating the 1-year immutable cache.

## Carried over (not touched here)
- Owner: after deploy, confirm Past Sessions shows 36 incl. Nov 22; upload a gallery photo from a phone to check sharpness.
- Owner: confirm Settings → Cheers "No cheers" shows Angelo on live.
- Not seen on screen (dev data lacks them): Today with results, celebration card, toasts, turn banner, fee chips.
- Existing gallery photos stay at 1280. `092_session_photos.sql` header still says 1280. Untracked `badminton-v2/5`, `badminton-v2/docs/lessons.md`; stashes "pre-pull local handoff/cli-latest 2026-11-24" and a cli-latest one — drop once confirmed.

## Open questions
- Fix migration 092's stale "1280" comment, or keep shipped migrations untouched?
- Carried over: Supabase 500/52x token-refresh retry (undecided); iPhone Safari WebP untested; kiosk insert rule; offline-backup phone check; Broadcast/share on phones; Nov 1 session not closed; prod `service_role` not rotated; old Neon test branches cleanup.

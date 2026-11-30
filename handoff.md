# Handoff — current snapshot

Updated: 2026-11-30 Manila. Overwrite this file on every update; it is never a running history.

## Done this session
- **Payment notes on Finance (migration 096).** Cash chip + optional text under each Payment Status row, staff-only
  (`payment_notes`, admin + moderator RLS). Applied on Neon dev and production (owner OK 2026-11-30); Data API schema
  cache refreshed on both. Pushed dev + main. Decision recorded in `project_memory.md`.
- Answered: why no celebration card after the Nov 29 session (first 2027 session → every board starts unplaced, only
  places 1–3 can fire; works normally from the next session). Logged in qa-log.
- Verified on dev: chip save, extra text, chip on a longer note keeps the text, blank clears. 734 tests, `tsc -b` pass.

- **Gallery: 5 photos per player per session (migration 097).** Applied on Neon dev and production (owner OK
  2026-11-30). Trigger count under advisory lock replaces the one-per-player unique index; admins unlimited. App: `PHOTOS_PER_PLAYER`,
  "Add another · N of 5 added" tile. `gallery-rls.sql` 02a/02b pass; 03/16/17/18/21/22 fail — stale since 093, not touched.

## Current state
- NOT verified: Vercel deploy; the live site; a real phone. Prod `payment_notes` has 0 rows.
- NOT verified: Add tile as a regular player (only seen as admin); a 6th upload on a real phone.
- The "New award" toast path has no producer (0 rows ever); owner said the card with the bunny is what matters.
  Left alone.
- Local stashes (cli-latest, old handoff edits) likely stale.

## Next steps
0. Owner: add 2–5 photos as a player in the next session; the 6th should say the limit is reached.
1. Owner: after deploy, open a finished session's Finance → Payment Status, tap Cash on one row.
2. Optional: first session of a season could show the card for non-podium places (not built; owner not asked yet).

## Open questions
- Carried over: Supabase 500/52x token-refresh retry; iPhone Safari WebP; kiosk insert rule; offline-backup phone check;
  Nov 1 session not closed; prod `service_role` not rotated; old Neon branches; migration 092 comment still says 1280.

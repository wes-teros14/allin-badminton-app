# Handoff — current snapshot

Updated: 2026-12-23, 18:54 Manila (end of session, this PC). Overwrite this file on every update; it is never a running history.

## Done this session
- Open play sessions (no match schedule), live on production; details in `project_memory.md` "Session lifecycle".
- "Biglaang laro" (Dec 23, 5 players) set to open play on production.
- Gallery: "Add photo" is a small button beside the album name (was a full tile).
- Gallery: your own photos have a thin dashed gold edge in the grid (was a "You" label).

## Current state
- `dev` and `main` pushed. The live site serves open play and the "Add photo" button (seen 18:39); the dashed gold edge was pushed last, check it.
- Type check, lint, bundle clean; 868/868 unit tests; 10/10 SQL checks on Neon dev (`scripts/neon/tests/open-play.sql`).
- Full run on dev in the browser: create, start, back, finish, Finance, album button, counts before and after.
- "Biglaang laro" at 18:37: finished by the owner, 2 photos in the album, not closed yet (payments can still be confirmed).
- Gallery button and gold edge checked on dev with real test uploads (deleted after).
- NOT checked: the gold edge beside another player's photo, a real phone, a moderator's view of open play, a real `awards` run after the redeploy, the e2e suite.

## Next steps
1. Look at the live Gallery (gold edge on your own photos only), and check that the 5 "Biglaang laro" players got +1 session.
   Close the session on the Admin page when all have paid.
2. Check that the daily `awards` run (03:00 Manila) worked after the redeploy.
3. Look at the live site: background on Home, Leaderboard and the cheer screen, opens in light; `/sessions`, Awards tab, live board.
4. Delete `src/components/CourtIcon.tsx` if nothing else needs it.
5. e2e: fix `.env` loading in `playwright.config.ts`; `tests/phase15-split-stats.spec.ts:353` (needs owner OK);
   `public-homepage.spec.ts:75` disagreement (e2e backend differs per run/PC).
6. Carried over: delete Neon branch `before-waitlist-108`; counter removal step C (migration 106).

## Open questions
- Untracked files on this PC (skill folders, `.codex/`, `agent/`, `temp/`, `new gc logo.png`, POCs in `badminton-v2/temporary_files/`,
  Xmas memorabilia reports): commit, ignore or delete?
- Local branch `open-play-sessions` is merged: delete it?
- Moderator on `/finance` gets 403 and an error toast (dev). No menu link leads there: leave it?
- `tallyHeadToHead` has no caller but has tests: delete both or keep?
- Carried over: "slots" vs "spots"; browser support policy (iOS 16+); Nov 1 session not closed; prod `service_role` not rotated;
  old Neon branches; `parking` database on Neon production.

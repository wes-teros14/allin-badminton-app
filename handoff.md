# Handoff — current snapshot

Updated: 2026-12-23, 21:57 Manila (end of session). Overwrite this file on every update; it is never a running history.

## Done this session
- Tab bar shake in Firefox for Android fixed (`--safe-bottom`), live on production; details in `project_memory.md` "Mobile rules".

## Current state
- `dev` and `main` pushed. The live styles contain the fix (checked).
- Build OK, 868/868 unit tests. Desktop Firefox with a simulated 43 px inset: bar stays 65 px.
- NOT checked: Firefox on a real phone, the e2e suite.
- Carried over, not checked: gold edge beside another player's photo, a moderator's view of open play, a real `awards` run
  after the redeploy. "Biglaang laro" (Dec 23) was finished but not closed at 18:37.

## Next steps
1. Owner: reload the site in Firefox on the phone. The white strip under the tabs must be gone and the bar must keep its height.
2. Look at the live Gallery (gold edge on your own photos only), and check that the 5 "Biglaang laro" players got +1 session.
   Close the session on the Admin page when all have paid.
3. Check that the daily `awards` run (03:00 Manila) worked after the redeploy.
4. Look at the live site: background on Home, Leaderboard and the cheer screen, opens in light; `/sessions`, Awards tab, live board.
5. Delete `src/components/CourtIcon.tsx` if nothing else needs it.
6. e2e: fix `.env` loading in `playwright.config.ts`; `tests/phase15-split-stats.spec.ts:353` (needs owner OK);
   `public-homepage.spec.ts:75` disagreement (e2e backend differs per run/PC).
7. Carried over: delete Neon branch `before-waitlist-108`; counter removal step C (migration 106).

## Open questions
- At 320 px wide, at least one page is 350 px wide (page not identified; below the audited 360 px): fix it?
- Untracked files on this PC (skill folders, `.codex/`, `agent/`, `temp/`, `new gc logo.png`, POCs in `badminton-v2/temporary_files/`,
  Xmas memorabilia reports): commit, ignore or delete?
- Local branch `open-play-sessions` is merged: delete it?
- Moderator on `/finance` gets 403 and an error toast (dev). No menu link leads there: leave it?
- `tallyHeadToHead` has no caller but has tests: delete both or keep?
- Carried over: "slots" vs "spots"; browser support policy (iOS 16+); Nov 1 session not closed; prod `service_role` not rotated;
  old Neon branches; `parking` database on Neon production.

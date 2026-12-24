# Handoff — current snapshot

Updated: 2026-12-24 (end of session). Overwrite this file on every update; it is never a running history.

## Done this session
- Editing a match could start the session (page jump put Start Session under Save): fixed.
- Start Session now needs a second tap: "Confirm Start? (tap again)".

## Current state
- `dev` and `main` pushed. Build OK, 868/868 unit tests, double-tap tests at 360x640 (dev, writes blocked) pass.
- NOT checked: a real phone, Firefox, a full start that saves to the database, the e2e suite.
- Unlock Schedule deletes all games with ONE tap, no confirm step (not changed).
- Carried over, not checked: Firefox tab bar fix on a real phone, gold edge beside another player's photo, a moderator's view of
  open play, a real `awards` run after the redeploy. "Biglaang laro" (Dec 23) was finished but not closed at 18:37 that day.

## Next steps
1. Owner: on the phone, edit a match on a locked schedule, then check that Start Session asks for a second tap. In Firefox, also
   check that the white strip under the tabs is gone.
2. Look at the live Gallery (gold edge on your own photos only), and check that the 5 "Biglaang laro" players got +1 session.
   Close the session on the Admin page when all have paid.
3. Check that the daily `awards` run (03:00 Manila) worked after the redeploy.
4. Look at the live site: background on Home, Leaderboard and the cheer screen, opens in light; `/sessions`, Awards tab, live board.
5. Delete `src/components/CourtIcon.tsx` if nothing else needs it.
6. e2e: fix `.env` loading in `playwright.config.ts`; `tests/phase15-split-stats.spec.ts:353` (needs owner OK);
   `public-homepage.spec.ts:75` disagreement (e2e backend differs per run/PC).
7. Carried over: delete Neon branch `before-waitlist-108`; counter removal step C (migration 106).

## Open questions
- Unlock Schedule: add the same second tap? (asked 2026-12-24, no answer yet)
- At 320 px wide, at least one page is 350 px wide (page not identified; below the audited 360 px): fix it?
- Untracked files on this PC (skill folders, `.codex/`, `agent/`, `temp/`, `new gc logo.png`, POCs in `badminton-v2/temporary_files/`,
  Xmas memorabilia reports): commit, ignore or delete?
- Local branch `open-play-sessions` is merged: delete it?
- Moderator on `/finance` gets 403 and an error toast (dev). No menu link leads there: leave it?
- `tallyHeadToHead` has no caller but has tests: delete both or keep?
- Carried over: "slots" vs "spots"; browser support policy (iOS 16+); Nov 1 session not closed; prod `service_role` not rotated;
  old Neon branches; `parking` database on Neon production.

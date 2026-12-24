# Handoff — current snapshot

Updated: 2026-12-24 (end of session). Overwrite this file on every update; it is never a running history.

## Done this session
- Email notifications built and live on production: migration 111, Function `emails`, trigger `emails-daily`, app (details: `project_memory.md`).
- 39 players with no session in 6 months set to inactive on production; inactive players now see a "contact the admin" page.

## Current state
- `dev` and `main` pushed. 910/910 unit tests, database email test passes on Neon dev (`scripts/neon/tests/email-notifications.ts`).
- All 8 email types reached Resend from dev; the owner saw them in Gmail and approved ("all good"; the 8th, "finished", was sent later).
- The live stop page answers from the live Function.
- NOT checked: the first automatic run, a real Finish Session email from the app, a real phone, Outlook, Gmail's own Unsubscribe button, the e2e suite,
  the Profile switch on the live site (works on dev).

## Next steps
1. **Dec 25, after 10:00 Manila: check the first daily run** (Neon logs of `emails`: "daily pass"; `email_queue` rows). No session on Dec 26, so 0 emails is correct.
2. Dec 26, 10:00: "Session tomorrow" for "Last Palo of 2026!" (8 players). First real send. Then daily payment emails from Dec 27.
3. Carried over, on the phone: edit a match on a locked schedule, then check that Start Session asks for a second tap; Firefox white strip gone; Gallery gold edge.
4. "Biglaang laro" (Dec 23): check the 5 players got +1 session; close it when all have paid.
5. Check the daily `awards` run (03:00 Manila). Delete `src/components/CourtIcon.tsx` if nothing needs it.
6. e2e: `.env` loading in `playwright.config.ts`; `tests/phase15-split-stats.spec.ts:353` (needs owner OK); `public-homepage.spec.ts:75`.
7. Carried over: delete Neon branch `before-waitlist-108`; counter removal step C (migration 106).

## Open questions
- An old Resend key (starts `re_U4GY`) is in the owner's account: delete it if nothing uses it?
- Unlock Schedule deletes all games with one tap: add the same second tap? (no answer yet)
- At 320 px wide, at least one page is 350 px wide: fix it?
- Untracked files on this PC (skill folders, `.codex/`, `agent/`, `temp/`, `new gc logo.png`, POCs in `badminton-v2/temporary_files/`,
  Xmas memorabilia reports): commit, ignore or delete? Left uncommitted again.
- Local branches `open-play-sessions` and `email-notifications` are merged: delete them?
- Moderator on `/finance` gets 403 and an error toast (dev): leave it? `tallyHeadToHead` has no caller but has tests: delete or keep?
- Carried over: "slots" vs "spots"; browser support policy (iOS 16+); Nov 1 session not closed; prod `service_role` not rotated; old Neon branches;
  `parking` database on Neon production.

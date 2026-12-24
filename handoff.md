# Handoff — current snapshot

Updated: 2026-12-24, night (end of session, after the venue list). Overwrite this file on every update; it is never a running history.

## Done this session
- Email notifications live on production: migrations 111 + 112, Function `emails`, trigger `emails-daily` at 12:00 Manila (details: `project_memory.md`).
- "Email players" button on Admin: one email per player for all new sessions.
- 39 players with no session in 6 months set to inactive (owner keeps the 6-month rule); they see a "contact the admin" page.
- "Add to Google Calendar" button on the "You're registered!" page of the invite link.
- Design standard written down: `DESIGN.md`. All icons except Home redone in the new art palette, then four refined by the owner
  (bird, target, pig, place pin). Then new medals with a 1st / 2nd / 3rd ribbon, a new winged shoe and a racket on fire. All pushed.
- New pixel bunny logo: Home button, Home page, Profile tab, browser tab, iPhone icon, emails, and gold / silver / bronze places. Pushed to `main`.
- 24 icons replaced so that all look like one family (owner's picks); style rules in `DESIGN.md`. Pushed to `main`.
- Animated rabbit strip on Home, and the owner's new Home icon (smaller eyes) in the logo and the iPhone icon. Pushed to `main`.
- Venue list: select the venue in the session forms; it also selects the sign in the Home strip. Migration 113 on dev and production. Date sign now purple. Pushed to `main`.
- Automatic calendar invites (club Google account): parked by the owner (`tasks/calendar-plan.md`).

## Current state
- `dev` and `main` pushed; live site serves the button. 932/932 unit tests; all database email checks pass on Neon dev.
- First automatic run (Dec 24, 12:00) worked: 0 queued, 0 failed, as expected.
- NOT checked: the venue field on the live site (tested on dev); the Home strip on a real phone (speed, battery) and with a real live or finished session; the new logo in a real browser tab, on a phone home screen and in a real email; the new Time and Payment icons in the app; the new icons in dark mode and on a phone; the new medals on the celebration card, the new icons on the Awards and Cheers screens and on a real phone, a real send to players from production, "Email players" on the live site, a Finish Session email from the app, saving the event in Google
  Calendar, a real phone, Outlook, Gmail's own Unsubscribe button, the e2e suite.

## Next steps
0. Dec 27 (Last Palo of 2026!): look at the Home strip on a phone before, during and after the session.
1. Dec 26, 12:00: "Session tomorrow" for "Last Palo of 2026!" (8 players) is the first real send. Check the log and Resend. Daily payment emails from Dec 27.
2. The next time new sessions open: tap "Email players" on Admin and check the number sent (up to 61).
3. On the phone: edit a match on a locked schedule, then check that Start Session asks for a second tap; Firefox white strip gone; Gallery gold edge.
4. "Biglaang laro" (Dec 23): check the 5 players got +1 session; close it when all have paid.
5. Check the daily `awards` run (03:00 Manila). Delete `src/components/CourtIcon.tsx` if nothing needs it.
6. e2e: `.env` loading in `playwright.config.ts`; `tests/phase15-split-stats.spec.ts:353` (needs owner OK); `public-homepage.spec.ts:75`.
7. Carried over: delete Neon branch `before-waitlist-108`; counter removal step C (migration 106).

## Open questions
- `public/logo-512.png` is still the old bunny; nothing uses it: delete it or replace it?
- New sessions that nobody announced are emailed by the 12:00 run: keep this backup, or button only? (told the owner; no change asked)
- Players who register on the session page (not the invite link) do not see the calendar button: add it there? (owner chose the invite page only)
- An old Resend key (starts `re_U4GY`) is in the owner's account: delete it if nothing uses it?
- Unlock Schedule deletes all games with one tap: add the same second tap? (no answer yet)
- At 320 px wide, at least one page is 350 px wide: fix it?
- Pixel tool working files in `badminton-v2/src/assets/pixel-icons/` (`.pixel/`, `_gen_*.txt`): add to `.gitignore`? The app does not need them.
- Untracked files on this PC (skill folders, `.codex/`, `agent/`, `temp/`, `new gc logo.png`, POCs in `badminton-v2/temporary_files/`,
  Xmas memorabilia reports): commit, ignore or delete? Left uncommitted again.
- Local branches `open-play-sessions` and `email-notifications` are merged: delete them?
- Moderator on `/finance` gets 403 and an error toast (dev): leave it? `tallyHeadToHead` has no caller but has tests: delete or keep?
- Carried over: "slots" vs "spots"; browser support policy (iOS 16+); Nov 1 session not closed; prod `service_role` not rotated; old Neon branches;
  `parking` database on Neon production.

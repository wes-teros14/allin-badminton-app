# Handoff — current snapshot

Updated: 2026-12-26 (end of session, after the pixel reskin). Overwrite this file on every update; it is never a running history.

## Done this session
- Full pixel art reskin: planned, built, reviewed, and live for all players since 2026-12-26. Rules and decisions: `project_memory.md`, `DESIGN.md`.
- Live parts: pixel text, buttons, photo borders, player rabbits, tab bar, tickets, courts from above, podium, cork board, player card, 38 control icons,
  share images in the pixel hall.
- Crowd rabbits in the Home strip and share images look like our player rabbit (owner picked C), with new raised arms.
- "First on court" share image: real court lines and one color for each team (owner picked B). The courts inside the app are not changed.
- Spots squares removed from the session cards (owner: the "x of y going" text is enough).
- The owner pushed the new layouts and icons one day before the Dec 27 session (first plan: after it).

## Current state
- `dev` and `main` pushed. 955/955 unit tests and the build pass; 6 pixel Playwright tests passed on the same code.
- Live site checked signed out only: home, invite, live board (old look kept), `?skin=classic`. No errors.
- Go back for all: set `data-skin="classic"` in `badminton-v2/index.html`, then push. One phone only: open `/?skin=classic` (`/?skin=off` clears it).
- The owner opened the live Sessions page on their phone (landscape): photos, rabbits and tickets show correctly.
- NOT checked: the other signed-in live pages on a real phone, Firefox, gallery photos, share images in the real Messenger app, the e2e suite.
- Known: with 4 or more games, a court line on "First on court" touches the bottom of two-line names; `/today` has no photos; "Bartholomew-James" breaks at 320 px.
- NOT checked from before: venue field on the live site; Home strip on a real phone; logo in a tab, on a home screen and in an email; "Email players" on the
  live site; a Finish Session email; the Google Calendar event; Outlook; Gmail Unsubscribe.

## Next steps
0. Dec 27 (Last Palo of 2026!): look at the pixel screens and the Home strip on a phone before, during and after the session.
1. The 12:00 email run of Dec 26 ("Session tomorrow", 8 players) was the first real send: result not checked. Check the log and Resend. Daily payment emails from Dec 27.
2. After the session: e2e baseline, then Task 16 (full check) of `tasks/pixel-reskin-plan.md`.
3. After two sessions with no problem: Task 17, remove the classic look (keep `.dark`, `ThemeToggle`, live board values, Geist, lucide for board and photo viewer).
4. The next time new sessions open: tap "Email players" on Admin and check the number sent (up to 61).
5. "Biglaang laro" (Dec 23): check the 5 players got +1 session; close it when all have paid.
6. Check the daily `awards` run (03:00 Manila). Delete `src/components/CourtIcon.tsx` if nothing needs it.
7. e2e: `.env` loading in `playwright.config.ts`; `tests/phase15-split-stats.spec.ts:353` (needs owner OK); `public-homepage.spec.ts:75`.
8. Carried over: delete Neon branch `before-waitlist-108`; counter removal step C (migration 106).

## Open questions
- Unlock Schedule deletes all games with one tap: add the same second tap? (no answer yet)
- `public/logo-512.png` is still the old bunny; nothing uses it: delete it or replace it?
- New sessions that nobody announced are emailed by the 12:00 run: keep this backup, or button only? (told the owner; no change asked)
- Players who register on the session page do not see the calendar button: add it there? (owner chose the invite page only)
- An old Resend key (starts `re_U4GY`) is in the owner's account: delete it if nothing uses it?
- Pixel tool working files in `badminton-v2/src/assets/pixel-icons/` (`.pixel/`, `_gen_*.txt`): add to `.gitignore`?
- Untracked in `badminton-v2/temporary_files/`: `meta-icons/`, `meta-icons-poc.html`, `peso-icons-poc.html`, a pixel tool `lock` file: commit or delete? Left uncommitted.
- About 40 merged local branches, for example `pixel-screens`, `pixel-reskin`: delete them?
- Moderator on `/finance` gets 403 and an error toast (dev): leave it? `tallyHeadToHead` has no caller but has tests: delete or keep?
- Carried over: "slots" vs "spots"; browser support policy (iOS 16+); Nov 1 session not closed; prod `service_role` not rotated; old Neon branches;
  `parking` database on Neon production.

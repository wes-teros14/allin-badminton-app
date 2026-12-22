# Handoff — current snapshot

Updated: 2026-12-22, evening (end of session, this PC). Overwrite this file on every update; it is never a running history.

## Done this session
- Dark theme switched off for everybody (one switch in `index.html`, see `project_memory.md`); Theme row hidden on My Profile.
- Session rules (notes) now have the card format on the player's register panel and the admin session header (`SessionRules`).
- Page background "Pixel mix", medium, on every page except the live board (details in `project_memory.md`).
- Light is the default theme; every device goes to light once, then keeps its own choice (new storage key).
- Light theme: green text and "Live" red slightly darker, so they stay readable on the pattern.
- Earlier today: mobile audit fixes, purple Early Bird icon.

## Current state
- `npm run build` clean; 860/860 unit tests pass.
- Background checked in Chrome on 25 page views, phone and desktop, dark and light.
- Session rules checked in Chrome (phone size, light): cards, register panel, admin header; list and prose notes.
- Dark switch checked in Chrome: off = light even with dark stored; on = dark works again.
- NOT checked: real phones, Safari (parked), cheer screen with the pattern, e2e suite, the live site after the push.

## Next steps
1. Look at the live site after the deploy: background on Home, Leaderboard and the cheer screen, opens in light; `/sessions`, Awards tab, live board.
2. Delete `src/components/CourtIcon.tsx` if nothing else needs it.
3. e2e: fix `.env` loading in `playwright.config.ts`; `tests/phase15-split-stats.spec.ts:353` (needs owner OK);
   `public-homepage.spec.ts:75` disagreement (e2e backend differs per run/PC).
4. Carried over: delete Neon branch `before-waitlist-108`; counter removal step C (migration 106).

## Open questions
- Moderator on `/finance` gets 403 and an error toast (dev). No menu link leads there: leave it?
- Untracked POC files in `badminton-v2/temporary_files/` (`meta-icons/`, `meta-icons-poc.html`, `peso-icons-poc.html`): commit or delete?
- `tallyHeadToHead` has no caller but has tests: delete both or keep?
- Carried over: "slots" vs "spots"; browser support policy (iOS 16+); Nov 1 session not closed; prod `service_role` not rotated;
  old Neon branches; `parking` database on Neon production.

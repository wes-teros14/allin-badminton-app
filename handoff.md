# Handoff — current snapshot

Updated: 2026-12-22 (end of session, this PC). Overwrite this file on every update; it is never a running history.

## Done this session
- Mobile usability audit of every route at 3 phone sizes; problems fixed (dev 0031e92, main f6010da). Rules in `project_memory.md`.
- `/sessions` date tile box and tick fixed on all screens; venue wraps.
- Live board: scrolls when too tall, "Use in portrait" button, announcer error text visible on touch.
- Early Bird award icon is purple.

## Current state
- `npm run build` clean; 860/860 unit tests pass; lint 0 errors, 1 warning (`ProfileView` effect dependency).
- Checked in Chrome touch emulation as player, moderator and admin, dark (some pages light), and at 1280 px.
- Moderator on `/finance` gets 403 and an error toast (dev). Their menu goes only to `/admin`, so no link leads there.
- NOT checked: Safari and real phones (parked by the owner), real saves (writes were blocked), e2e suite, the live site after the push.

## Next steps
1. Look at the live site after the deploy: `/sessions`, Awards tab, live board.
2. Delete `src/components/CourtIcon.tsx` if nothing else needs it.
3. e2e: fix `.env` loading in `playwright.config.ts`; `tests/phase15-split-stats.spec.ts:353` (needs owner OK);
   `public-homepage.spec.ts:75` disagreement (e2e backend differs per run/PC).
4. Carried over: delete Neon branch `before-waitlist-108`; counter removal step C (migration 106).

## Open questions
- Untracked POC files in `badminton-v2/temporary_files/` (`meta-icons/`, `meta-icons-poc.html`, `peso-icons-poc.html`): commit or delete?
- `tallyHeadToHead` has no caller but has tests: delete both or keep?
- Carried over: "slots" vs "spots"; browser support policy (iOS 16+); Nov 1 session not closed; prod `service_role` not rotated;
  old Neon branches; `parking` database on Neon production.

# Handoff — current snapshot

Updated: 2026-12-21 (end of session, this PC). Overwrite this file on every update; it is never a running history.

## Done this session
- Session cards on `/sessions` cleaned up and pushed (dev ed19e4a + later, main ebf0325 + later): framed rows, tick on tile, venue line,
  even facts row, 2-line rules, payment line only when owed, one ⋯ admin menu, pixel credit card payment icon.
- Pulled 5 owner pixel-icon commits (1894f04) at start.
- Lessons added: venue differs per session; check origin before using "prod" as baseline.

## Current state
- `npx tsc -b` clean; 20 `mySessionsView` unit tests pass. Browser-checked on dev as a player (dark theme).
- NOT checked: light theme, ⋯ admin menu (dev user is a player), e2e suite, a session with a long or different venue on the real page,
  the Home and Admin rows that also use `PaymentStatusLine` with the new icon.
- Earlier open items still stand: `public-homepage.spec.ts:75` disagreement (e2e backend differs per run/PC).

## Next steps
1. Look at `/sessions` on a phone, dark and light, as admin (⋯ menu) and as player.
2. Check `PaymentStatusLine` on Home and the session page with the card icon.
3. Delete `src/components/CourtIcon.tsx` if nothing else needs it.
4. e2e: fix `.env` loading in `playwright.config.ts`; `tests/phase15-split-stats.spec.ts:353` (needs owner OK).
5. Carried over: delete Neon branch `before-waitlist-108`; counter removal step C (migration 106).

## Open questions
- Untracked folders in repo root (`.agents/`, `.codex/`, `agent/`, `temp/`, ...): commit, ignore or delete?
- `tallyHeadToHead` has no caller but has tests: delete both or keep?
- Carried over: "slots" vs "spots"; browser support policy (iOS 16+); Nov 1 session not closed; prod `service_role` not rotated;
  old Neon branches; `parking` database on Neon production.

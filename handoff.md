# Handoff — current snapshot

Updated: 2026-12-21 (late, this PC). Overwrite this file on every update; it is never a running history.

## Done this session
- `DateTile` shows start time (4th line). `SessionMeta` dropped the clock time (length only).
- `SessionMeta` icons are now pixel-art PNGs (clock, coin stack, court, pin; 16 px, colour). Owner picked colour + coin stack.
- Generators + POC templates added in `badminton-v2/scripts/pixel-icons/` (`gen_meta.py`, `gen_peso.py`).

## Current state
- `npx tsc -b` clean. Browser-checked on dev (`/sessions`, dark theme): tile time and new icons render. NOT checked: light
  theme, real phone, Admin and Home rows, session page header, e2e suite (not run).
- Earlier open items still stand: `public-homepage.spec.ts:75` disagreement (e2e backend differs per run/PC).

## Next steps
1. Look at the live site on a phone, dark and light: do the colour icons and tile time sit well?
2. Delete `src/components/CourtIcon.tsx` if nothing else needs it.
3. e2e: fix `.env` loading in `playwright.config.ts`; `tests/phase15-split-stats.spec.ts:353` (needs owner OK).
4. Carried over: delete Neon branch `before-waitlist-108`; counter removal step C (migration 106).

## Open questions
- Add a time to the live-session header tile? (that screen has no time today)
- Untracked folders in repo root (`.agents/`, `.codex/`, `agent/`, `temp/`, ...): commit, ignore or delete?
- `tallyHeadToHead` has no caller but has tests: delete both or keep?
- Carried over: "slots" vs "spots"; browser support policy (iOS 16+); Nov 1 session not closed; prod `service_role` not rotated;
  old Neon branches; `parking` database on Neon production.

# Handoff — current snapshot

Updated: 2026-12-21 (night). Overwrite this file on every update; it is never a running history.

## Done this session
- `git pull`: dev fast-forwarded to 268b837 (whole-app redesign + cool-down).
- Measured `public-homepage.spec.ts:75`: pre-redesign 8/8 fail, current 8/8 pass on same DEV data → not a regression.
- Cheer gate shows the player's photo (`useMatchCheers` reads `avatar_url`; `buildPendingRows` optional `avatars`).
- Year-in-review "Where you finished": RankDisc per row; test expectations updated (owner approved).
- Old colours + old accents restored (POC `temporary_files/old-palette-poc.html`, option C) on branch `feature/old-colours`,
  merged to dev and main (production deploy via Vercel).
- Owner pixel art: 1st/2nd/3rd bunnies in `RankDisc`; 6 tab-bar icons (`src/assets/nav/`). Merged to dev and main.
- Home tab art replaced (owner's second version, same file `assets/nav/home.png`).
- Removed "Best partners" and "Toughest opponents" (profile + season page) and the names query behind them (owner: redundant).
- Pushed `feature/old-colours` (1d1f809) to GitHub to keep the palette snapshot.

## Current state
- Pixel art checked in browser (DEV, 390 px, dark): leaderboard, season page, tab bar. NOT checked: light theme, 64 px celebration card.
- `tsc -b` clean; vitest 860/860; eslint 0 on changed files.
- Browser-checked at 390 px (DEV, S2 Dana): Sessions + Leaderboard, dark and light; contrast audit 0 failures both themes.
- NOT verified: Home, Profile, session page, admin pages, live board in the new colours; real phone / iPhone safe area
  with the raised 52 px Home button; cheer-gate photo (DEV players have no photos); live production after deploy.

## Next steps
1. Open the live site on a phone, dark and light: Home, Sessions, a session page, Leaderboard, Profile, Admin.
2. Check the live board (kiosk) still looks unchanged.
3. `tests/phase15-split-stats.spec.ts:353` clicks a Today session button that is now a select (test change → needs owner OK).
4. Carried over: delete Neon branch `before-waitlist-108`; counter removal step C (migration 106) per `tasks/todo.md`.

## Open questions
- `tallyHeadToHead` (`lib/seasonTally.ts`) has no caller now but has tests: delete both, or keep?
- Admin session rows: add a per-session player/game count (new read)?
- Move the e2e suite to seed Neon dev (mostly dead since the Neon move)?
- Untracked folders in the repo root (`.agents/`, `.claude/skills/*`, `.codex/`, `agent/`, `temp/`, `new gc logo.png`): commit, ignore, or delete?
- Carried over: "slots" vs "spots"; browser support policy (iOS 16+); awards URL in live bundle; Supabase 500/52x
  token-refresh retry; iPhone Safari WebP; Nov 1 session not closed; prod `service_role` not rotated; old Neon branches;
  `parking` database on Neon production.

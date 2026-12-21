# Handoff — current snapshot

Updated: 2026-12-21 (night, after merging both PCs). Overwrite this file on every update; it is never a running history.

## Done today (two PCs)
- Whole-app redesign built and deployed (dev 268b837, main f3a46d6).
- Other PC: old colours + old accents restored (`feature/old-colours`, 1d1f809); owner pixel art for places 1–3 (bunnies in
  `RankDisc`) and the 6 tab-bar icons (`src/assets/nav/`); cheer-gate photo; Year-in-review RankDisc; removed Best partners /
  Toughest opponents.
- This PC: pixel icons for cheers, awards and the admin menu (owner picked 17, `src/assets/pixel-icons/`); Admin home row in
  the admin sheet uses the owner's Admin tab art. Generators + README in `badminton-v2/scripts/pixel-icons/`.

## Current state
- After rebase onto the other PC's work: see the end-session report for build/test results.
- Browser-checked (this PC, before rebase, redesign colours): awards picker + admin sheet. NOT checked: icons with the old
  colours, cheers picker / cheers panel (no data on dev), profile 24 px and toast 20 px sizes, light theme, real phone.
- `public-homepage.spec.ts:75`: two measurements disagree. This PC: old code 7/7 pass, new 2/4 fail. Other PC: old 8/8 fail,
  new 8/8 pass on the same DEV data. Likely cause: `playwright.config.ts` copies every `.env` key into the dev server, so the
  e2e backend differs per run/PC. Unclear which is right.

## Next steps
1. Open the live site on a phone, dark and light: Leaderboard (cheers + awards pickers), cheers panel, Profile, Admin sheet.
2. Check the pixel icons sit well with the old colours; redraw any that clash (`py scripts/pixel-icons/build.py v2`).
3. e2e: fix the `.env` loading in `playwright.config.ts` so every run reads one backend, then re-measure the homepage test.
4. `tests/phase15-split-stats.spec.ts:353` clicks a Today session button that is now a select (test change → needs owner OK).
5. Carried over: delete Neon branch `before-waitlist-108`; counter removal step C (migration 106).

## Open questions
- `tallyHeadToHead` (`lib/seasonTally.ts`) has no caller now but has tests: delete both, or keep?
- Admin session rows: add a per-session player/game count (new read)?
- Untracked folders in the repo root (`.agents/`, `.claude/skills/*`, `.codex/`, `agent/`, `temp/`, `new gc logo.png`): commit, ignore, or delete?
- Carried over: "slots" vs "spots"; browser support policy (iOS 16+); awards URL in live bundle; Supabase 500/52x
  token-refresh retry; iPhone Safari WebP; Nov 1 session not closed; prod `service_role` not rotated; old Neon branches;
  `parking` database on Neon production.

# Handoff — current snapshot

Updated: 2026-11-29 Manila. Overwrite this file on every update; it is never a running history.

## Done this session
- **Great Teammate cheer (#7)** + one-line description under each cheer on the post-game picker. Migration `095_great_teammate_cheer.sql` applied to Neon dev and **production** (owner OK). Prod: 7 cheer types, column + trigger present, 0 great_teammate cheers yet.
- **Session rules on the card = split badges** with one chevron, bold leading number (`splitRuleLead`, `MySessionsView.tsx`). Pushed earlier: dev `de2ac02`, main `a56c333`.
- **CLAUDE.md template change (owner's)**: lessons now live in root `docs/lessons.md` (moved from `badminton-v2/docs/`), Q&A log moved to root `docs/qa-log.html`. Added a `SessionStart` hook (matcher `compact`) to `.claude/settings.json` that re-injects lessons.
- Project-specific rules from the old CLAUDE.md copied into `project_memory.md` ("Working conventions").
- Last commit (this wrap-up) covers all tracked changes plus `docs/lessons.md`; pushed to dev and main.

## Current state
- Verified: `tsc -b`, 721 tests, prod DB query after migration, rules UI on Neon dev (desktop + 375 px, dark theme), hook command run by hand, all CLAUDE.md paths exist.
- NOT verified: Vercel deploys; live site showing 7 cheers and the badges; light theme of the badges; descriptions wrap at 390 px; the compact hook firing after a real compaction (a running session may need a restart to load it).
- Dev data: sample notes set on dev "CLI Test Session" (seed reset clears them).
- NOT committed (unrelated, left alone): untracked `.agents/skills/*`, `.claude/skills/*`, `.claude/agents/`, `.codex/`, `.impeccable/`, `agent/`, `temp/`, `new gc logo.png`, two `badminton-v2/docs/visual/xmas-memorabilia-report*.html`.

## Next steps
1. Owner: after deploy, give a cheer on a phone; check description wrap at 390 px and the rules badges in light theme.
2. Owner: fix the "Bnew shuttle per game" typo in that session's notes (it shows no bold).
3. Owner: decide what to do with the untracked skill folders, `agent/`, `temp/` and the logo PNG (commit, ignore or delete).
4. Consider: signed gallery GET URLs restamp every 3 days (`WINDOW_MS`, `functions/gallery/handler.ts`), defeating the 1-year immutable cache.

## Carried over (not touched here)
- Owner: confirm Past Sessions shows 36 incl. Nov 22 after deploy; upload a gallery photo from a phone to check sharpness.
- Owner: confirm Settings → Cheers "No cheers" shows Angelo on live.
- Not seen on screen (dev data lacks them): Today with results, celebration card, toasts, turn banner, fee chips.
- Existing gallery photos stay at 1280. `092_session_photos.sql` header still says 1280. Untracked `badminton-v2/5`; stashes "pre-pull local handoff/cli-latest 2026-11-24" and a cli-latest one — drop once confirmed.

## Open questions
- Fix migration 092's stale "1280" comment, or keep shipped migrations untouched?
- Carried over: Supabase 500/52x token-refresh retry (undecided); iPhone Safari WebP untested; kiosk insert rule; offline-backup phone check; Broadcast/share on phones; Nov 1 session not closed; prod `service_role` not rotated; old Neon test branches cleanup.

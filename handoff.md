# Handoff — current snapshot

Updated: 2026-11-29 Manila. Overwrite this file on every update; it is never a running history.

## Done this session
- **Great Teammate cheer (#7)** + one-line description under each cheer on the post-game picker. Migration `095_great_teammate_cheer.sql` applied to Neon dev and **production** (owner OK). Prod: 7 cheer types, 0 great_teammate cheers yet.
- **Session rules on the card = split badges** with one chevron, bold leading number (`splitRuleLead`, `MySessionsView.tsx`).
- **Share a session's leaderboard as one picture**: Share button on the session Leaderboard tab (`/sessions/:id`, admins + moderators). `src/lib/leaderboardShareImage.ts`, `ShareLeaderboardDialog`, shared `ShareImageDialog` (also used by the first-on-court share). Ties combined into one place card (one disc, players stacked); header is one small line (POC option E); one column up to 9 players, two columns from 10, always ONE image. Gold side line removed from both share pictures.
- **Housekeeping**: lessons in root `docs/lessons.md`, Q&A log in root `docs/qa-log.html`, `SessionStart` compact hook in `.claude/settings.json`, project-specific rules from the old CLAUDE.md in `project_memory.md` ("Working conventions").
- Last push: dev + main include everything above (leaderboard picture header E is the final commit).

## Current state
- Verified: `tsc -b`, 734 tests; leaderboard picture rendered for 14, 7 and 26 players and a very long session name; Share dialog opened as admin on Neon dev; both share pictures have no gold line (pixel check).
- NOT verified: Vercel deploys; live site; Share… (phone share sheet) and Copy image on a real phone (the Claude browser pane blocks clipboard writes); light theme of the rules badges; cheer description wrap at 390 px; the compact hook firing after a real compaction (a running session may need a restart).
- Dev data: sample notes on dev "CLI Test Session" (seed reset clears them).
- NOT committed (unrelated, left alone): untracked `.agents/skills/*`, `.claude/skills/*`, `.claude/agents/`, `.codex/`, `.impeccable/`, `agent/`, `temp/`, `new gc logo.png`, two `badminton-v2/docs/visual/xmas-memorabilia-report*.html`.

## Next steps
1. Owner: after deploy, open a finished session's Leaderboard tab as admin, tap Share on a phone, post to the group chat; check the picture is readable in Messenger.
2. Owner: fix the "Bnew shuttle per game" typo in that session's notes (it shows no bold).
3. Owner: decide what to do with the untracked skill folders, `agent/`, `temp/` and the logo PNG (commit, ignore or delete).
4. Consider: the `/today` screen has no entry point in the app; decide whether it should get the same Share button or be removed.
5. Consider: signed gallery GET URLs restamp every 3 days (`WINDOW_MS`, `functions/gallery/handler.ts`), defeating the 1-year immutable cache.

## Carried over (not touched here)
- Owner: confirm Past Sessions shows 36 incl. Nov 22 after deploy; upload a gallery photo from a phone to check sharpness.
- Owner: confirm Settings → Cheers "No cheers" shows Angelo on live.
- Not seen on screen (dev data lacks them): Today with results, celebration card, toasts, turn banner, fee chips.
- Existing gallery photos stay at 1280. `092_session_photos.sql` header still says 1280. Untracked `badminton-v2/5`; stashes "pre-pull local handoff/cli-latest 2026-11-24" and a cli-latest one — drop once confirmed.

## Open questions
- Fix migration 092's stale "1280" comment, or keep shipped migrations untouched?
- Carried over: Supabase 500/52x token-refresh retry (undecided); iPhone Safari WebP untested; kiosk insert rule; offline-backup phone check; Broadcast/share on phones; Nov 1 session not closed; prod `service_role` not rotated; old Neon test branches cleanup.

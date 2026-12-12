# Handoff — current snapshot

Updated: 2026-12-12 ~19:05 Manila. Overwrite this file on every update; it is never a running history.

## Done this session
- Live-session audit (`docs/prompts/audit-realtime.md`): phases 1–5 done; findings and fixes logged in `tasks/lessons.md` (2026-12-12 entries).
- Client fixes: poll back-off + jitter, reconnect jitter, schedule tab 2 round trips, cheers live reload scoped + coalesced,
  roster coalesced, no skeleton flash, failed reload keeps data.
- Migration 103 `finish_match` + server-clock trigger; migration 104 Finish Session sends games on court back to the queue.
  Both on Neon dev **and production** (owner OK). Both court screens call `finish_match`.
- Production data: 4 stuck "playing" games (Long Weekend Palo 4–5, Xmas Party 1–2) set back to queued (owner).
- Load test rewritten to follow the real screens; 3 runs; throwaway branch `loadtest-20261212` deleted, test key wiped.
- Decisions: option C (one-step finish), Finish Session → queue (B), keep first-connect second load (A).

## Current state
- Committed and pushed with this end session; Vercel builds from `main`.
- Unit tests 81 files / 791 pass; tsc + eslint clean (1 old warning in `ProfileView.tsx`).
- NOT verified: a refetch failure on a real phone (fetch-patch test did not take); the new client on production;
  Neon compute-hours used by the load runs.
- Option C did not reduce phone requests in the load test (225 vs 226/game); correction logged in `docs/qa-log.html`.
- Carried over, untouched: untracked skill folders, `.codex/`, `agent/`, `temp/`, `.impeccable/`, xmas reports,
  `temporary_files` mocks, `new gc logo.png`. Neon CLI current branch is `production` — pass `--branch`.

## Next steps
1. After the Vercel build finishes: live board as admin on production — finish one game, check the next game starts
   and the timer starts at 00:00 (first real `finish_match` on production; tomorrow's session "Shuttle Mayhem").
2. Watch tomorrow's session: no "already finished" toasts expected unless two staff tap the same game.
3. Optional: re-measure option C with a slow (throttled) admin phone to see whether the old path caused extra reloads.

## Open questions
- Carried over: awards URL in live bundle; court-icon feedback; prod winner edit on `/data`; awards ping after Finish
  Session; Supabase 500/52x token-refresh retry; iPhone Safari WebP; offline-backup phone check; Nov 1 session not closed;
  prod `service_role` not rotated; old Neon branches; migration 092 comment still says 1280; a `parking` database exists on
  Neon production (another project?) — unclear.

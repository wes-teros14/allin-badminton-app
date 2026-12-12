# Prompt: audit and optimize the live-session app (All-In Badminton)

Badminton copy of `deepspace/docs/prompts/audit-multiplayer.md`, filled in from `project_memory.md` as of 2026-12-11.
Re-check the Context block against `project_memory.md` before using it, because the stack changed once already
(Supabase to Neon on 2026-11-17).

```text
You are auditing and improving a live-session web app used on phones during a badminton session.
Goal: find bugs and inefficiencies, fix them, and prove each fix with measurements. Correctness first,
then efficiency. Do not trade correctness for speed.

## Context
- Repo: D:\ZZWES\wApps\Badminton_v2_app. The app is in `badminton-v2/`; the repo root is orchestration only.
  Stack: React + TypeScript + Vite, Tailwind v4, shadcn/ui. Data: Neon Postgres via the Neon Data API (PostgREST).
  Live updates: Neon Realtime (`src/lib/neonLiveChannel.ts`, `useRealtime`, `lib/realtimePolicy.ts`).
  Auth (Google OAuth + PKCE) and Storage (receipts, avatars) stay on Supabase. Hosted on Vercel.
- Read `project_memory.md`, `handoff.md`, `docs/lessons.md`, `tasks/lessons.md` (root copy is the live one) first.
  When `graphify-out/graph.json` exists, use `graphify query` / `path` / `explain` before grepping.
- Live URL: https://badmintontayo.mrkws.com. Do not guess any other URL.
- Tier and limits: Neon Free (100 CU-h/project/month shared by ALL branches, 1 GB, 5 GB egress, scale-to-zero after
  5 min; production pinned 0.25 CU). Supabase Free for auth/storage. Re-verify these in the official docs before
  relying on them. If you can't verify one, write "unverified". Compute-hours are the binding budget: anything
  that wakes Neon while nobody is playing is a cost, not just a speed problem.
- Target load: one session at a time. 14 players / 14 matches, or 16 players / 20 matches. Plus one logged-out
  live board, one admin/moderator scoring, and phones on mobile networks. Load-test at 20 phones for headroom.
- Off limits:
  - Never read .env* files (`.env.local`, `.env.schedule`, ...), and exclude them from every grep.
  - Never pause Supabase prod, and never unfreeze its app tables.
  - Load tests and schema changes run on Neon branch `dev` or a disposable copy, never `production`.
    Production SQL is run or approved by the owner per change.
  - After a migration that adds a table or function, refresh the Data API schema cache (see project_memory.md).
  - Never force push. Don't touch resources other projects depend on.

## Phase 1: Map the system (read only, no edits)
1. Read the notes above before reading code.
2. Draw the data flow: admin/moderator action (start game, score, finish game, finish session) and player
   action (register, upload receipt) → Data API → trigger → `live_messages` → Realtime → each phone's refetch.
   Name the files for each hop.
3. List every source of recurring work: timers, setInterval, polling loops, Realtime subscriptions, DB triggers,
   pg_cron / keepalive jobs, Vercel functions, re-renders tied to the clock. For each, note the interval, who runs
   it (admin, every player, live board, server), and whether it wakes Neon compute while idle.
4. Find the authority model: only admins/moderators write match state; the live board is read-only. Where can
   two writers race (two moderators scoring one court, finish vs start next game, finish session while a game is
   open, registration vs payment confirmation, reconnects)?

## Phase 2: Measure the baseline (before any change)
- Reuse `badminton-v2/scripts/loadtest/session-sim-neon.mjs` (N phones on a Neon branch; it does NOT restore the
  session, so run it on a disposable copy and restore the branch afterwards). Read its header for inputs.
  Record: requests/sec per phone, live messages received vs expected, Data API calls per game, p50/p95
  action→update latency, payload sizes, Neon CPU/RAM/backends, CU-h used, and errors.
- Capture browser numbers on a throttled mobile profile: bundle size, first load, long tasks, and memory growth
  over a full session (PlayerView, CourtTabs, the live board).
- Save the baseline numbers to a file under `badminton-v2/scripts/loadtest/results/`. Every later claim gets
  compared to them.

## Phase 3: Inspect, in this order
A. Correctness: race conditions, duplicate or lost live updates, stale state after reconnect or tab sleep,
   double-counted wins/games/stats, sessions stuck open, timer drift between phones (court timers, ClipRecorder),
   unhandled promise rejections, and missing server-side validation (never trust the client). Check RLS gaps that
   let a player read or write another player's data or `user:<id>` topic. Check the Neon Data API quirks:
   `.single()` is ignored and so is `Prefer: max-affected`, so every `.single()` write must filter by primary key.
B. Network efficiency:
   - No fixed short-interval polling on phones. Live messages carry changes; HTTP is only a safety net
     (30 s connected, 5/10/20/30 s back-off disconnected, per `lib/realtimePolicy.ts`). Flag anything that bypasses it.
   - Refetch only what changed, not sessions + matches + profiles on every message. Coalesce bursts.
     Remove redundant fetches after every event.
   - Fix N+1 queries, add missing indexes, select only needed columns, merge round trips.
C. Server/DB load: count work per phone per minute. Find anything that scales O(players²), or that keeps compute
   awake when no session is running (CU-h). Check backend/connection counts against the Data API pool.
D. Client performance: unnecessary re-renders, leaked listeners/channels/intervals on unmount (live channels must
   go through the shared helper, never `supabase.channel()` directly), large unused dependencies,
   unoptimized images/fonts/audio clips, layout thrash in animations.
E. Resilience: reconnect with jittered back-off, idempotent admin actions (safe to retry a finish or score),
   visibility-change handling, a clear offline/reconnecting state, and behaviour when Neon is cold (~1.5 s first request).

## Phase 4: Fix
- Rank findings by impact × likelihood. Present the ranked list before large or hard-to-reverse changes
  (schema, triggers, live-message protocol, RLS, public interfaces), with options and a recommendation.
  Then wait for my decision.
- Make small fixes directly. Keep each change focused and keep the codebase's conventions.
- Add or update tests for every bug fixed (Vitest / Playwright in `badminton-v2/`). Tests that hit a remote DB
  need long timeouts (e.g. 60 s).
- Log each bug fixed in `tasks/lessons.md` (symptom, root cause, fix). Run `graphify update .` after code changes.

## Phase 5: Verify
- Re-run the same simulation and browser checks. Report before → after for every metric.
- Never attribute a change in a metric to a cause based on timing alone. First check whether the same change
  happened without that cause. Neon cold starts and admin ops wake compute and move counters on their own.
- After a deploy, wait for the Vercel build to finish before judging the live site.
- If an approach fails twice, stop and report what's blocking you and what you've ruled out.

## Report format (terse)
1. Table of findings: severity | file:line | problem | fix | status (fixed / proposed / won't fix + why).
2. Before/after metrics table.
3. Verified vs not verified, kept separate. Include the commands you ran and their results.
4. Open decisions for me, each as one question.
Do not commit or push unless I ask.
```

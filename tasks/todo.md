# Current: Remove the legacy stat counters (2026-12-13 — A live on PROD; B done on dev, ships with next end session; C waits)

## Status (2026-12-13 evening)
- Review done: `tasks/counter-removal-review.md` — "ready after fixes". Folded in below.
- **A on dev:** migration `scripts/neon/migrations/105_counter_replacements.sql` applied to Neon dev, Data API schema refreshed.
  New test `scripts/neon/tests/counter-replacements.sql` 10/10 PASS (rolled back). `gallery-rls.sql` fixture changed (approved D3,
  review S2): same 18 PASS / 6 FAIL as before the change — the 6 FAILs (03, 16, 17, 18, 21, 22) predate this work: migration 093 keeps
  albums open until `closed_at`, the test still expects "locked at complete". `finish-match` 12/12, `security-rls` 13/13,
  `finish-session-courts` 5/5.
- **B on dev:** `galleryApi.ts` asks `rpc('gallery_can_view')`; `ProfileView.tsx` reloads on `my_results` or `player_stats`;
  types + `liveChannel.ts` comment; new unit test `galleryAccess.test.ts`. vitest 82 files / 795 pass; `tsc -b` clean; eslint clean on
  changed files (repo-wide 44 errors are in untouched `functions/keepalive/jwks.test.ts`, `compare-boards.ts`, `dump-prod-boards.ts`).
- Browser on dev: Jane sees all albums; Raj made a guest → "Albums open after your first completed session", restored; Raj's
  profile went 4W 2L → 3W 3L → 4W 2L by itself when one result was flipped and flipped back (UPDATE fires only the new doorbell).
- **A on production 2026-12-13** (owner OK): applied via `run-prod.mjs`, Data API schema refreshed; function bodies md5-equal to dev;
  both triggers present; `gallery_can_view` EXECUTE to authenticated only; 0 of 106 profiles differ; Data API call signed out → 403
  `permission denied for function gallery_can_view` (control: unknown function → 404), so the schema cache has it.
- `gallery-rls.sql` brought up to migration 093 (owner OK): Dev Session 4 closed in setup (03), Finish Session then close for 16/17,
  new 16a "still editable after Finish Session, before close". 25/25 PASS on dev (rolled back).
- Next: B ships with the next "end session" → wait a few days after it is live (S1) → C on dev → C on prod (owner OK) → D.
- Owner approvals for C (2026-12-13): B1 re-base phase15's profile assertion on a raw-row count; B2 turn security-rls H5 into
  "reverse_session_stats no longer exists" (not deleted). Both land with C; run phase14/15 as they are first and record the result.

## Review fixes folded in (see review file for evidence)
- S1: wait a few days between B live on prod and C; old tabs' gallery would error after C (no new-version check).
- S2: gallery-rls fixture removes all of Kim's complete-session registrations and ships with A (done).
- S3/S4: doorbell skips a game that no longer exists; constant dedupe key `my_results` (done, tests D2/D4/D5).
- S5: rollbacks — A and B only before C; C = rename back + re-run the saved function/trigger file + re-grant SELECT; counters miss
  writes made in between.
- S6/B2: step D also covers `security-rls.sql` H5, `verify.sql:39`, `supabase/maintenance/abandon-match.sql`,
  `swap-player-matches.sql`, comments in `leaderboard-celebration.spec.ts:7` and `pair-leaderboard.spec.ts:8`.
- B1: phase15's profile assertion is built from the `player_stats` snapshot (lines 140–150, asserted 378–379) — re-basing it is an
  assertion change: needs owner OK (asked 2026-12-13).
- N2: results-free complete sessions still count for gallery access (parity with the old counter; not a bug to "fix" silently).

## Why
- `player_stats` (games/wins/sessions_attended), `player_pair_stats`, `player_cheer_stats` are counters kept by triggers. Since the
  season reset (2026-11-23) no board reads them: every number is recounted from raw rows (`lib/seasonData.ts` + `lib/seasonTally.ts`).
- They are already wrong and drift further: recount on prod 2026-12-13 found 17 players off by ±1–2 games/wins. The Data-page winner
  edit (`admin_set_match_result`, migration 098) adds to them without subtracting, on purpose (098 header). A wrong number nobody reads
  invites someone to trust it later (it misled me on 2026-12-13, see `docs/qa-log.html` correction).
- Cost today: 3 triggers + 1 broadcast trigger fire on every result/cheer/session finish.

## Verified facts (prod Neon `ep-small-river-aox8dd9u`, read-only queries, 2026-12-13)
- Rows: `player_stats` 82, `player_pair_stats` 1270, `player_cheer_stats` 79.
- DB objects that touch them:
  - Triggers: `match_results.on_match_result_insert` → `update_player_stats_on_result`; `cheers.on_cheer_insert` →
    `update_cheer_stats_on_insert`; `sessions.on_session_complete` → `increment_sessions_attended_on_complete`;
    `player_stats.rt_broadcast` → `rt_player_stats_changed` (sends `user:<id>` `{table:'player_stats'}`).
  - Functions: the four above, plus `unfinish_match` (step 1 subtracts counters, then deletes results), `reverse_session_stats`
    (no caller in `src/` or scripts), `gallery_can_view` (reads `player_stats.sessions_attended >= 1`).
  - Policies: 6 on the counter tables themselves; `session_photos: view` calls `gallery_can_view()`.
  - FKs: only counter → `profiles` (nothing points *at* the counters). No views. Not in any publication. No `cron` schema.
- `finish_match` and `admin_set_match_result` do not reference the counters (the insert trigger does it for them).
- Gallery gate equivalence: "registered for at least one `complete` session" vs `sessions_attended >= 1` → **0 of 82 players differ**.
- App reads (`src/`): only `galleryApi.ts:135` (`sessions_attended`) and `ProfileView.tsx:136` (uses the `player_stats` live message as
  a "something changed" doorbell; displays nothing from the table). No other `user:<id>` listener uses `player_stats`
  (`NotificationContext`, `usePlayerSessions`, `SessionPlayerDetailView` listen for other tables). Comments only: `cheerTypes.ts`,
  `pairStats.ts`, `seasonTally.ts`, `liveChannel.ts`. Types: `types/database.ts`.

## Owner decisions — DECIDED 2026-12-13 (owner: "go with your recommendations on all three"): D1 all three tables, D2 rename to `_retired_*` then drop after ~2 weeks, D3 test changes approved as listed
- **D1 Scope:** remove all three tables (recommended — `player_cheer_stats` is equally unread) or only `player_stats` + `player_pair_stats`.
- **D2 How:** rename to `_retired_*` and drop after ~2 weeks (recommended — instant undo by renaming back), or drop at once after a CSV export.
- **D3 Tests:** two existing tests touch the tables and must change (rule: needs owner OK):
  - `scripts/neon/tests/gallery-rls.sql` lines 26/161 flip `sessions_attended` to make Kim a non-attender → change the fixture to
    remove/add Kim's registration in a completed session instead. Same assertions.
  - `tests/phase14-split-result-entry.spec.ts` (~140–173) and `tests/phase15-split-stats.spec.ts` (~121–260) snapshot and restore the
    counters in setup/teardown (no assertions on them) → delete that snapshot/restore code. Assertions unchanged.

## Step A — replacements (migration 105, safe alone: old app keeps working)
1. `gallery_can_view()`: replace the `player_stats` check with
   `EXISTS (SELECT 1 FROM session_registrations r JOIN sessions s ON s.id = r.session_id WHERE r.player_id = auth.uid() AND s.status = 'complete')`.
   Keep admin + not-guest parts, SECURITY DEFINER, search_path, grants exactly as 092. Known difference: a player whose registration
   row is deleted after the session finished loses access (old counter kept it). 0 such players today (equivalence check above).
2. New doorbell `rt_my_results_changed`: AFTER INSERT/UPDATE/DELETE on `match_results`, `rt_send_once('user:'||pid, {table:'my_results', op})`
   for each of the match's 4 players; and on `sessions` becoming `complete`, the same message to every registered player (that is what the
   old `player_stats` message also covered via `sessions_attended`). Reuse `rt_send_once` so one transaction sends one message per player.
3. `neon data-api refresh-schema` for the branch (lesson: 098 failed through the app without it).

## Step B — app (one PR on `dev`)
1. `ProfileView.tsx`: reload on `message.table === 'my_results'` **or** `'player_stats'` (accept both during the switch-over).
2. `galleryApi.ts`: replace the `player_stats` read with `supabase.rpc('gallery_can_view')`, so the app and the database share one rule
   (today they are two copies). Check `gallery_can_view` is executable by `authenticated` (092 grants it) and the Data API exposes it.
3. Update comments (`liveChannel.ts` topic list, `cheerTypes.ts`, `pairStats.ts`, `seasonTally.ts`) and `types/database.ts`.
4. Unit tests for anything with logic (none expected beyond the RPC swap); `npm test`, `tsc -b`, `npm run lint`.

## Step C — removal (migration 106, only after B is live on production)
1. Export the three tables to CSV outside git (scratch or a git-ignored `badminton-v2/backups/`), plus the current bodies of every
   function/trigger dropped or changed (`pg_get_functiondef`) as a rollback file.
2. Drop triggers `on_match_result_insert`, `on_cheer_insert`, `on_session_complete`, `player_stats.rt_broadcast`; drop functions
   `update_player_stats_on_result`, `update_cheer_stats_on_insert`, `increment_sessions_attended_on_complete`, `rt_player_stats_changed`,
   `reverse_session_stats`.
3. `unfinish_match`: same body minus step 1 (the counter loop). Keep the staff check (migration 100), return texts, queue logic.
4. Tables per D1/D2 (rename to `_retired_*`, revoke all grants, or drop). Refresh the Data API schema.
5. Later (D2 rename path): migration 107 drops the `_retired_*` tables.

## Step D — repo cleanup
- Scripts that read/write the counters: `scripts/neon/grants.sql` (43–45), `seed-dev.sql` (30–31, 110–111), `fingerprint.sql` (16–18),
  `compare-boards.ts` (24, 121), `scripts/xmas2026/dump-prod-boards.ts` (26), `scripts/delete-match-results/`, `reapply_session_stats.sql`,
  `verify_stats.sql`, `delete_seed_players.sql` → remove the counter parts; delete scripts that only exist for counters.
- Docs: `project_memory.md` ("Counter tables are unread" → removed), `tasks/lessons.md` entry, `docs/qa-log.html`.
- Migration files are history: do not edit 013/018/068/092/098.

## Verification
- Dev, rolled-back SQL tests (style of `scripts/neon/tests/finish-match.sql`):
  - gallery gate: admin yes; guest no; non-guest with no completed-session registration no; with one yes (adapted `gallery-rls.sql`).
  - doorbell: insert/update/delete a result → one `user:<id>` message per player of that match; finishing a session → one per registrant.
  - `unfinish_match` after C: result rows gone, game back to end of queue, no error; `finish_match` still works (re-run `finish-match.sql`).
- Dev browser: My Profile updates by itself when an admin finishes a game; gallery visible for a registered player, hidden for a
  never-attended non-guest.
- After each prod step: one call of each changed function through the app; gallery and profile checked on prod; 0 errors in logs.

## Order and gates
A (dev) → B (dev, tests) → A on prod (owner OK) → B to prod (end session) → verify on prod → C on dev → C on prod (owner OK) → D.

## Rollback
- A: re-create 092's `gallery_can_view` body; drop the new trigger.
- B: revert the PR (accepting both message names makes A/B order-independent).
- C: rename back (D2 rename path), or re-create from the rollback file + CSV import.

## Risks
- Old open tabs keep listening for `player_stats` after C: they just stop auto-refreshing My Profile until reloaded (no error).
- Free-plan load: the new doorbell sends the same number of messages per result as the old one (4 players); counter triggers go away,
  so DB work per result drops.

# Current: Award notifications producer (2026-12-05, building on dev)

Decision: `docs/visual/decisions/decision-award-notification-producer.html` (B, server function).

- [x] Shared code: pure cheer-board builder split from `fetchCheerLeaderboard`; `Badge` gets a stable `key`
- [x] Migration 099: unique index on award notifications `(user_id, related_id) where type = 'award'` (dev only)
- [x] `functions/awards/`: handler (trigger delivery or staff sign-in), SQL cheers read, badge diff, insert
- [x] Cheers read parity: same policies (`true` for signed-in) and NOT NULL `cheer_type_id` on dev + prod; no live signed-in diff run
- [x] `neon.ts`: declare `awards` + daily 19:00 UTC trigger
- [x] Finish Session: fire-and-forget ping to the function
- [x] Verify: 774 tests, `tsc -b`, build, dev deploy, real pass (11 announced, rerun 0), real trigger delivery
- [ ] Prod: migration + deploy + Vercel env var, only with owner OK
- [ ] Staff ping end to end (needs a signed-in admin on a dev app)

Review (2026-12-05):
- Dev trigger delivery logged `[awards] pass by trigger {"status":"held","season":"2027","playedSessions":1}`.
- Locks on deployed fn: no auth 401, forged trigger 401, bad token 401, GET 405, other site 403, preflight 204.
- Dev test rows (11) deleted after the run; dev trigger back on `0 19 * * *`.

---

# Current: Season reset and year in review (2026-11-19, plan written, awaiting owner review)

- Design (approved): `specs/009-season-reset/design.md`
- Plan: `specs/009-season-reset/plan.md` — 12 tasks
- [ ] 1 Seasons module  - [ ] 2 Windowed reads  - [ ] 3 Tallies  - [ ] 4 Eligibility as of
- [ ] 5 Wins/Partners/Cheers per season  - [ ] 6 Awards per season  - [ ] 7 Badges + hold
- [ ] 8 Celebration rollover  - [ ] 9 Leaderboard switcher  - [ ] 10 Profile + Your 2026 page
- [ ] 11 Today view, last counter reads  - [ ] 12 Parity on prod copy + docs

---

# Supabase → Neon migration — plan v2 (2026-11-16, NOT STARTED, awaiting owner go for Phase 0)

v1 was reviewed by a separate session (`tasks/neon-migration-review.md`) and its findings are folded in.
The previous plan (Postgres Changes → Broadcast, shipped 2026-11-15) is in git history and `project_memory.md`.

## Goal and hard constraints

- **Why:** Supabase Free runs on NANO, with ≈400 MB RAM. Most of that memory goes to Supabase's own stack
  (28 processes), not our 24 MB of data. The box stalls under session load (Oct 4, Nov 15).
- **$0, always.** Neon Free plan, no card. On Free, running out of CU-hours or egress **suspends the
  database until next month, with no warning**. Staying under the caps is a correctness requirement, not a
  nice-to-have.
- **The app must behave exactly as it does now.** Every screen, flow, rule and live update must survive.
- **Keep every account:** the 108 Google users keep their UUID and all their data.

## Recommended shape: H1 hybrid (decision D2 — owner)

| Piece | H1 (recommended) | Full Neon (v1) |
|---|---|---|
| Postgres + REST | **Neon** (Data API) | Neon |
| Auth (Google) | **Stays on Supabase.** The Neon Data API verifies Supabase JWTs via JWKS | Neon Auth |
| Storage (117 files) | **Stays on Supabase** (keeps the CDN; 668 of 722 file requests/day are CDN hits) | Neon Object Storage + Function |
| Live updates | Neon Realtime (beta) | Neon Realtime (beta) |
| Hourly registration opening | open on app load (D1) | same |

Why H1:
- **Managed Neon Auth appears to stop the database ever sleeping.**
  - Evidence: GitHub discussion neondatabase/neon#12909, opened 2026-06-05, still unanswered by Neon.
    Users report the auth service queries `neon_auth` every ≤ 274 s, under the 5-minute sleep threshold.
    A Free-plan user fixed it only by tearing out Managed Auth.
  - Always awake at 0.25 CU ≈ 182 CU-h/month, against a 100 CU-h cap → the app goes down around
    day 17.
- **Users don't need migrating at all.** They keep their login, nobody has to sign in again, and there's no
  UUID problem (v1 gates G3/F2 and the `user_metadata` drift go away).
- **Storage egress stays off Neon's 5 GB/month,** and the CDN keeps working.
- **Supabase keeps only light work:** about 170 auth requests/day plus file metadata. 17.4k of ~18.7k
  daily requests (REST + Realtime) leave it, so the memory-starved box stops stalling under session
  load. This is inference; Phase 2 measures it.

Full-Neon fallback, if H1's JWKS gate fails: self-host Better Auth (not Managed Neon Auth) and
re-evaluate. It would need its own plan.

## Verified facts (sources read 2026-11-16)

| Fact | Source |
|---|---|
| Free: 100 CU-h per project per month (every branch's compute counts), autoscale up to 2 CU, scale-to-zero after 5 min, **cannot be disabled**. 1 GB storage per project, 10 branches. | neon.com/pricing (upd. 2026-11-04), /docs/introduction/plans |
| Free egress: 5 GB per project per month, shared by Postgres, Object Storage and Functions. Hitting the CU or egress cap suspends compute until next month. No charges, no card, **no spending notifications**. | same |
| Data API: "fully compatible with PostgREST". Accepts any provider via a JWKS URL ("Other Provider"). The JWT `role` claim picks the Postgres role. Logged-out role is `anonymous` (no grants by default). `auth.uid()` returns a uuid from `sub`. | /docs/data-api/overview, /custom-authentication-providers, /docs/extensions/pg_session_jwt |
| Supabase is **not** in Neon's list of JWKS providers. Untested → gate G0. | /docs/data-api/custom-authentication-providers |
| Realtime (beta): sealed live SQL queries (60 s, renewed by our endpoint). **No RLS tables. No publish from a trigger** (a trigger writes a row instead). Region ap-southeast-1 is supported. Enabling it permanently sets `wal_level=logical` and briefly suspends all computes. | /docs/realtime/* |
| Realtime FAQ says open subscriptions don't block sleep; the logical-replication page says a connected subscriber does. **Unresolved** → G1. | /docs/realtime/faq, /docs/guides/logical-replication-neon |
| Functions: schedule triggers fire while compute sleeps. `pg_cron` runs only while compute is awake. | /docs/compute/functions/*, /docs/extensions/pg_cron |
| Managed Neon Auth keeps compute awake (user reports, unanswered). | github.com/neondatabase/neon/discussions/12909 |

## Measured on prod (Supabase MCP, 2026-11-16)

- DB 24 MB. 22 public tables, 60 RLS policies (49 `authenticated`, 5 `anon`, 4 `anon,authenticated`,
  2 `public`), 22 functions, 15 public triggers + `on_auth_user_created` on `auth.users`.
- **24 FKs from public tables → `auth.users`, plus 2 → `profiles`** (v1 said 22, which was wrong).
- Event trigger `ensure_rls` (`ddl_command_end`) auto-enables RLS on every new table.
- `rt_send_once` is SECURITY DEFINER with ACL `{postgres=X}` (PUBLIC execute revoked).
- Auth: 124 users = **108 Google + 16 `@badminton.test` seed accounts** (never signed in, no data).
- Storage: 4 buckets, 117 objects, 14 MB. Realtime: 7 `rt_*` functions/triggers. Cron:
  `open-registration-hourly`.
- Traffic, Nov 15 session day: 17.6k REST/auth requests, peak 5.7k/h. Non-session days show signed-in
  activity in 6–15 distinct hours (review M1, from `auth.refresh_tokens`).

## Free-plan budget (H1)

| Limit | Ours | Verdict |
|---|---|---|
| Postgres 1 GB | 24 MB | fine |
| CU-hours 100/month | **Inference:** 46–128 CU-h if autoscale reaches 0.5 CU (review M1). With **max autoscale pinned to 0.25 CU (1 GB RAM, ~2.5× today's 406 MB)**, ~30–70 | **unproven.** Gates G0/G1 and the first month decide. |
| Egress 5 GB/month | REST + Realtime only (Storage stays on Supabase). **Size unknown** | owner input + G5 |
| Supabase Free | Auth + Storage only | **Check Supabase's inactivity-pause rule** (G6) |

## Target architecture (H1)

| Today | After | Change |
|---|---|---|
| Supabase Postgres | Neon Postgres, `aws-ap-southeast-1`, **autoscale 0.25–0.25 CU** | `pg_dump` public schema + data. **Grants are re-created explicitly** (`grants.sql`); never trust `--no-acl` defaults |
| PostgREST via `supabase.from()/rpc()` | Neon Data API | `src/lib/supabase.ts` keeps `supabase.auth` / `supabase.storage` on Supabase and routes `from()`/`rpc()` to a postgrest client pointed at Neon, carrying the Supabase access token (one file; the 56 importers don't change) |
| 24 FKs → `auth.users` | FKs → `public.profiles(id)` | Generated from `pg_constraint`, never typed by hand |
| `on_auth_user_created` → profile | Existing `src/lib/ensureProfile.ts` heals a missing profile on sign-in (6 users rely on it today) | Confirm it covers brand-new users (G4). Drop the auth trigger |
| 9 `anon` policies (incl. kiosk `matches` update / `match_results` insert) | `anonymous` | Rename. The kiosk is in the Phase 2 checklist |
| Supabase default `anon` grants (incl. TRUNCATE/TRIGGER) | Only the grants the app needs | `grants.sql`, plus a diff check in `verify.mjs` |
| SECURITY DEFINER functions | Same | `REVOKE EXECUTE … FROM PUBLIC` on every `rt_*` and trigger function, otherwise anyone could spoof `user:<id>` messages through RPC (review B3) |
| `ensure_rls` event trigger | Dropped | `verify.mjs` asserts every public table except `live_messages` has RLS on |
| Realtime Broadcast | Neon Realtime. **Append-only** `live_messages(id bigserial pk, topic text, msg jsonb, created_at)`, no RLS, **no grants to `anonymous`/`authenticated`**. Triggers **insert**, keeping `rt_send_once`'s per-transaction dedupe; rows older than 10 min are purged inside the insert trigger. A `seal` Function verifies the Supabase JWT: anyone may get `session:*`, only the owner `user:<id>`. Subscription: `WHERE topic=$1 AND id > $last_seen` | Only `src/lib/liveChannel.ts` changes. Every message still arrives (3 cheers = 3 toasts; `complete` then `in_progress` = 2 messages) |
| Background tabs holding `user:<id>` | Close subscriptions on `visibilitychange: hidden`; on visible, reopen + catch-up refetch (the pattern `useRealtime` already uses on reconnect) | Keeps hidden tabs from holding compute awake |
| `pg_cron` hourly | **D1** (b): `open_due_registrations()` RPC on app load. SECURITY DEFINER, idempotent, one `UPDATE`, executable by `anonymous`. (a) is a Function schedule, ~15–17 CU-h/month | Recommend (b). Same lag as today's top-of-hour cron |
| Supabase DEV project | Neon branch `dev` (DB) + the existing Supabase DEV project (auth/storage) | Suspend idle branches, since they share the 100 CU-h |

## Phase 0 — Spike (throwaway Neon project; no change to prod or app code)

Each gate is pass/fail. **G0 and G1 run first; if either fails, stop and report to the owner.**

- [ ] **G0 Supabase JWT on Neon:** set Data API "Other Provider" = Supabase DEV's JWKS URL
  (`https://tsvetqzkullivprbjtli.supabase.co/auth/v1/.well-known/jwks.json`). Needs asymmetric signing keys
  on Supabase. Check whether they're enabled; switching to them is a Supabase setting, so ask the owner
  before changing it. Check that `auth.uid()` = the Supabase user id, `role` maps to `authenticated`, and a
  logged-out request runs as `anonymous`. **Fail →** stop and re-plan (self-hosted Better Auth option).
  - **Result 2026-11-16: PASS, with two design changes.** Run on Neon project `lucky-heart-02739020`, branch
    `spike` (0.25 CU, expires 2026-11-23). Supabase DEV + prod already sign with ES256: no Supabase change.
    - Neon's own `auth` schema (pg_session_jwt, owned by `cloud_admin`) is unusable with an external IdP:
      `authenticated` gets `42501 permission denied for schema auth`, the grant is a no-op ("no privileges
      were granted"), and `auth.uid()` returns NULL even from a SECURITY DEFINER function.
      **Fix:** `neon data-api create … --skip-auth-schema`, then create our own `auth.uid()/role()/jwt()/email()`
      with Supabase's bodies (they read `request.jwt.claims`, which Neon's Data API sets). The 60 policies
      can migrate verbatim. Measured: `auth.uid()` = Supabase user id, `auth.email()` correct, an RLS
      `owner = auth.uid()` policy returned only that user's row, a tampered token → 401 PGRST301.
    - Neon rejects requests with **no** token (401 PGRST302), and the app's `sb_publishable_…` key is not a
      JWT (401 PGRST301). Logged-out visitors and the kiosk (`match_results: kiosk insert`,
      `matches: kiosk update`, 9 anon read policies) need a token.
      **Fix:** Neon's JWKS URL points at a merged key set (Supabase's public key(s) + our own ES256 key);
      the client sends a long-lived anon JWT `{role:"anonymous", aud:"authenticated"}` signed by our key,
      like Supabase's old anon key. Measured: runs as `anonymous`, sees only anon-policy rows, write without
      grant → 42501. Supabase users still verify through the merged set.
    - **New design items for Phase 1:** where the merged JWKS lives in prod (spike used a Neon
      `public_read` bucket; it must be refreshed if Supabase rotates keys), and the anon private key is kept
      out of the repo. Data API `update` cannot change the JWKS URL — it needs `delete` + `create`.
- [x] **G1 Idle and sleep:** a 24 h idle run with Data API + Realtime enabled and no clients. Then 15 min
  with one **hidden** tab renewing its seal, and 15 min with a visible one. Read compute active time and
  CU-h. **Fail →** stop.
  - **Started 2026-11-16 00:31 UTC** on branch `spike` (`ep-sparkling-scene-ao4aq7i4`, 0.25 CU fixed).
    Realtime enabled (`wal_level` = `logical` confirmed), Data API on, no clients. Counters at start:
    `active_time_s 0, compute_time_s 0` (Neon metrics lag up to ~1 h). Check on/after 2026-11-17 00:31 UTC:
    `neon branches get spike --project-id lucky-heart-02739020 -o json` → `active_time_seconds`.
    Pass = active time ≈ only the setup minutes (well under 1 h); fail = it climbs with no clients.
    Hidden/visible-tab runs come after the idle result.
  - **Early result 2026-11-16 (control-plane watch, `neon api /projects/…/endpoints`, doesn't wake
    compute): sleeps.** `spike` (Data API + Realtime on) and `production` both showed `last_active 00:38:00`,
    went `idle` by 00:46 and stayed idle through 00:58 with no clients. Unclear why `last_active` is 00:38
    on both when the last known connection was ~00:31 — possibly a Neon-side event; the 24 h
    `active_time_seconds` read confirms whether anything wakes it later.
  - **Read 2026-11-16 10:10 UTC (~9.6 h in):** `active_time_seconds 1236` (~21 min), `compute_time_seconds 312`,
    counters last updated 07:44 UTC. Endpoint `last_active` still 00:38:00, state `idle` — nothing has woken
    it since. The 1236 s is the G0/setup work before 00:38 (start counters were lag-zero). **Looks like a
    pass;** confirm with one more read on/after 2026-11-17 00:31 UTC — pass if still 1236 (or within a few s).
  - **Tab runs 2026-11-16 on `parity` — PASS, and R1 resolved.** App with `neonLiveChannel` (localhost, DEV
    sign-in s1-alex, 2 channels: `session:` + `user:`), control-plane watch every 30 s.
    - **Visible 11:36–11:51 UTC:** both channels `connected` throughout, 42 pass renewals, yet the endpoint went
      `idle` at ~11:39 (last real query 11:33) and stayed idle. **An open Realtime subscription does not keep
      compute awake** — the Realtime FAQ was right, the logical-replication page does not apply.
    - **Delivery after sleep:** a write at 11:52 woke the database (connect 1.2 s); the open subscription got
      both changes 0–3 ms after commit. Sleeping loses nothing.
    - **Hidden 11:52:47–12:07:50** (simulated: the browser pane keeps every tab `visible`, so
      `document.visibilityState` was overridden and `visibilitychange` fired — real phone throttling not
      covered): channels closed at +60 s (11:53:47.7); two renewals already in flight finished 0.2 s later and
      were discarded; then **no seal calls for 14 min**. Endpoint idle from 11:57:46 (5 min after the 11:52 write).
    - Visible again → `connected` in ~2.3 s (includes waking the database).
    - Consequence: the hidden-tab close is no longer needed for compute; keep it to save seal calls
      (Function quota 1M/month). Compute ≈ time with real queries only.
  - **FINAL 2026-11-17 00:35 UTC: PASS.** spike `active_time_seconds` 1236 → 1544 (+308 s, one ~5 min wake). Neon
    operations log: at 15:18:18 UTC an `apply_config` ran on **all four branches** (production, spike, parity,
    rehearsal) right after I created rehearsal's Data API; all suspended at 15:23:31. Otherwise spike slept 00:38 →
    15:18 (~14.7 h) and 15:23 → 00:35 (~9.2 h). So no wake came from idle Data API/Realtime; project-level admin
    ops (Data API create, Realtime enable) briefly start every compute (same cause as the 00:38 wake on day 1).
  - Side result (part of G2): `neon realtime subscribe` on `live_messages WHERE topic=… AND id > n`:
    3 separate inserts → 3 change events (111/209/258 ms after the first write); a 2-row transaction →
    1 event carrying both rows. `live_messages` has no grants for `anonymous`/`authenticated`.
- [x] **G2 Realtime delivery:** trigger inserts reach subscribers. 3 notifications to one user within
  500 ms → 3 messages; `complete` + `in_progress` in one transaction → 2 messages. Measure latency.
  `anonymous`/`authenticated` can't read `live_messages`.
  - **Result 2026-11-16: PASS** (branch `parity`, real `rt_*` triggers from G3 `transform.sql`, Realtime enabled on
    `parity` without waking `spike`; script `scratchpad/pgtest/g2run.mjs`, `neon realtime subscribe --changes`).
    - 3 notifications, separate transactions 150 ms apart → 3 rows, **3 events** (ids 115–117).
    - `complete` + `playing` in one transaction → **2 rows, delivered as 1 event** carrying both (ids 118–119).
      The app status is `playing`, not `in_progress` (enum `match_status`: queued, playing, complete).
      `liveChannel.ts` must handle every row in a change event, not just the first.
    - 3 rows set to `queued` in one transaction → **1 row** (dedupe kept).
    - Latency: event reached the subscriber 1–29 ms after the client saw the commit (both in Singapore
      from the Philippines, so excludes the one-way trip to the writer).
    - `anonymous` / `authenticated` `select` on `live_messages` → 42501.
    - Subscriber startup on a sleeping branch: ~15 s (CLI + compute wake) — the app's first subscribe after a
      sleep needs a test in Phase 1 (seal Function + SDK, not the CLI).
    - Not tested here: the browser SDK path and the seal. Test data deleted; match statuses restored.
- [ ] **G3 Query parity:** the app's real queries (embeds, `count`, `upsert`/`onConflict`, `single()`,
  `maybeSingle()`, `unfinish_match`, `get_session_finance`), logged in and logged out, with all 60
  policies and `grants.sql`. Error codes `23505` and `42501` still come back.
- [x] **G4 New user:** a brand-new Google sign-in gets a profile through `ensureProfile`, with the correct
  slug and display name.
  - **Result 2026-11-16: PASS** (branch `parity`, Data API `ep-blue-recipe-aodxyifb`). Real Supabase DEV sign-ins on
    localhost; the app's own `ensureProfile` ran with `supabase.from` pointed at Neon (page-only patch, no code change).
    - Fresh user (`s1-jamie`, no profile on parity) → row created: `s1-jamie-lee`, role `player`, email, level 5,
      active, not guest. Same slug the prod trigger `handle_new_user` would give.
    - Slug taken (seeded `s1-sam-wong`) → Neon returns 23505 `profiles_name_slug_key` → retry gives
      `s1-sam-wong-533e52`. Second call is a no-op.
    - Race path: duplicate id → 23505 `profiles_pkey` (message contains `pkey`, so the early return works).
      Inserting a profile for another id → 42501 (RLS).
    - Differences from the trigger (accepted, already true for healed prod users): collision suffix is
      `-<id6>` not `-2`; name falls back to `full_name` then email local part, where the trigger used `user`.
    - Without the trigger, a failed first `ensureProfile` (network) leaves no profile until the next app load
      or Retry — `AuthContext` runs it on every load with a user, inside the loading window.
    - Test rows deleted; parity back to 9 profiles.
- [ ] **G5 Cold start and egress:** first-request latency after a sleep, from the Philippines; response
  bytes for one simulated session.
  - **Latency result 2026-11-16 (8 cycles, Philippines → Singapore, empty schema):** first Data API request
    after sleep ~1.5 s median (1118–1615 ms, incl. ~150 ms TLS); next request 125–497 ms; then ~45 ms.
    Direct `pg` cold connect + query ~1.1 s. Sleep after ~5 min (300 s default). Test cost 0.093 CU-h.
    Egress still to measure on the real schema.
  - **Egress result 2026-11-16: fits, ~10x headroom.** Source: prod Supabase `edge_logs` (24 h window
    2026-11-15 10:36 → 2026-11-16 10:30 UTC, covering most of the Nov 15 session: 16 players, 20 games, plus the
    morning after). `content_length` is logged on only 817/5436 requests (REST is chunked), so bytes = rows
    returned (`content_range`) × avg JSON row size of each query shape, measured on prod with `row_to_json`.
    - REST GETs: 2,956 requests, ~207k rows (matches 77k, session_registrations 37k, cheers 36k, profiles 21k,
      player_stats 13k, sessions 5.6k). Row sizes: matches 348 B (7 cols) / 511 B (with `match_results`
      embed), cheers 104 B, registrations 52–191 B, profiles 136 B, sessions up to 1.1 KB.
    - ≈ **50 MB uncompressed** for the window (~45 MB rows + ~3 MB headers on ~4,900 requests incl. OPTIONS).
      Session evening (10–16 UTC) is 2/3 of it.
    - Month: assume 80 MB per session day (window misses the session start) × 5 + ~5 MB × 25 quiet days
      ≈ **0.5 GB/month** vs the 5 GB Free limit. Realtime messages are tiny (< 1 KB each). Storage stays on
      Supabase. Not counted: gzip (would lower it), mid-week registration rush (unknown, small per G6 logs).
    - Biggest consumers, if it ever needs trimming: the history queries that pull every past match / every cheer
      by giver (`matches?session_id=in.(…)` 42k rows, `cheers?giver_id=eq.…` 36k rows).
    - Cross-check still open: owner reads Supabase Usage → Egress for last cycle.
- **G3 result 2026-11-16: PASS with one serious break** (session `neon-g3-parity`, branch
  `claude/practical-chandrasekhar-7fc37a`, scripts in `badminton-v2/scripts/neon/` there, not merged).
  62/63 checks pass incl. 14 with real Supabase DEV tokens. **Break:** Neon's Data API `.single()` returns
  200 `null` on 0 rows (no PGRST116) and the first row on 2+; a PATCH `.single()` hitting 2 rows commits
  both. Phase 1: custom `fetch` in `src/lib/supabase.ts` that returns PGRST116 when the count ≠ 1.
  - **Fix built 2026-11-16 (not wired):** `src/lib/singleObjectFetch.ts` + `src/__tests__/singleObjectFetch.test.ts`
    (11 tests, real postgrest-js). Sends object requests as array requests and rebuilds the object or the
    PGRST116 error (details "The result contains N rows", so `maybeSingle()` still works). Live on `parity`: raw
    client 0 rows → 200 null, 6 rows → 200 object; wrapped → 406 PGRST116 both; 1 row / maybeSingle / lists
    unchanged. Full suite 506/506, build passes. **Phase 1:** pass it as `global.fetch` on the client that
    talks to Neon (prod stays on Supabase until then).
  - **Write rollback can't be restored:** Neon ignores `Prefer: handling=strict, max-affected=1` (a PATCH
    and a DELETE on 4 rows both committed all 4). The wrapper reports PGRST116 but the write stays. All 10
    `.single()` writes in `useSession.ts` filter by `id`, so none can match 2 rows. Keep it that way.
  Also found: repo migrations drift from prod (56 vs 60 policies, `cheers` differs); prod lets anyone,
  even logged-out, run `unfinish_match` / `reverse_session_stats`; the kiosk `matches` update policy
  can't work on prod (no UPDATE grant for `anon`).
- [ ] **G6 Supabase pause rule:** read Supabase's current docs on when Free projects pause. If an
  auth-and-storage-only project can pause, H1 needs a keep-alive plan or is off.
  - **Result 2026-11-16: RISK, not a blocker.** supabase.com/docs/guides/platform/free-project-pausing:
    Free projects pause after low activity over 7 days; inactive = "does not receive sufficient user
    database activity"; "a few user requests to the database each day" is enough. The docs do **not** say
    whether Auth or Storage/CDN requests count. A warning email comes ~1 week before; restore via
    Dashboard → Resume project (up to 1 year). **Phase 1 item:** a tiny daily PostgREST read on Supabase
    (e.g. from a Neon Function schedule trigger, which fires while Neon sleeps) so H1 never depends on the
    undefined rule. The app's weekly sessions likely suffice anyway, but don't rely on it.
  - **Keep-alive built 2026-11-16.** Owner: run it as a **Neon Function** (not GitHub Actions) calling a **ping
    function** (not an app table). Migration `091_keepalive_ping.sql`: `keepalive_ping()` returns now(), EXECUTE to
    `anon` only; owner ran it on prod, verified read-only. `functions/keepalive` (7 tests) answers only Neon trigger
    deliveries (`x-neon-trigger-invocation-id` = body `invocation_id`; the proxy strips forged `x-neon-*`, so a
    forged call got 401) and POSTs `/rest/v1/rpc/keepalive_ping` with the publishable key. `neon.ts`: function
    `keepalive` (env KEEPALIVE_SUPABASE_URL/KEY in the deploy file — always prod) + trigger `supabase-keepalive`
    `0 19 * * *` (03:00 Manila). `transform.sql` drops `keepalive_ping` on Neon.
  - **Verified:** deployed to `parity`; trigger set to every minute for 3 min → prod edge logs show
    `POST /rest/v1/rpc/keepalive_ping` 200 at 13:49, 13:50, 13:51 UTC (colo SIN); parity's database stayed idle.
    Trigger back to daily (next 19:00 UTC). It now pings prod daily from parity until that branch expires 2026-11-23.
  - **Cutover item:** deploy `keepalive` (and its trigger) on the Neon `production` branch. Not needed before then:
    prod Supabase still serves all data traffic.

## Phase 1 — Build (branch `094-neon-migration` off `dev`; Neon branch `dev`)

- [ ] `scripts/neon/`, reading secrets from `.env*` at runtime and never printing them:
  - [ ] `export-supabase.mjs` (read-only)
  - **Dress rehearsal, part 1 — 2026-11-16: PASS (owner OK'd copying prod data to Neon).**
  - Getting the data out: `supabase db dump --remote` fails for this account (login-role endpoint 403); Neon's Import
    Data Assistant does not support Supabase; logical replication needs Supabase's paid IPv4 add-on. Used pg_dump:
    PostgreSQL 17.12 binaries zip from get.enterprisedb.com unpacked into the scratchpad (winget installer was cancelled
    at UAC); the owner ran `pg_dump -Fc --schema=public --no-owner --no-acl` against the session pooler
    (aws-1-ap-southeast-1, IPv4) and typed the password — never seen by Claude. Dump 806 KB.
  - **Version gap:** Neon project is **Postgres 18.7**, prod is 17.6. The 17 dump restored into 18 with no errors.
  - Branch `rehearsal` (`br-lively-waterfall-aolnrtw4`, ep-late-river-aozehmpq, 0.25 CU, expires 2026-11-30), from
    the empty `production` branch. Order: bucket `jwks` (`--access-level public_read`; `--access` is silently ignored
    and gives a private bucket) with prod Supabase key + new `neon-anon-rehearsal-1` (non-extractable, never saved;
    10-year token kept) → Data API (external, Supabase, aud authenticated, --skip-auth-schema, anon role `anonymous`)
    → `apply.mjs pre` → pg_restore pre-data + data (`--single-transaction --exit-on-error`, list without the
    `SCHEMA public` entry) → shim `auth.users` filled from profiles (102) → pg_restore post-data → transform (24 FKs
    repointed) + grants + verify (all checks passed). Prod had 0 orphan user ids. Triggers are post-data, so loading
    data fired none.
  - **All 22 tables identical to prod**: row counts and md5 content hashes per table (UTC), e.g. cheers 6168,
    notifications 6349, player_pair_stats 1184, matches 563, registrations 537, profiles 102, sessions 41.
  - Realtime (prod + localhost origins), `seal` (prod sign-in) and `keepalive` (+ daily trigger, JWKS refresh from
    prod) deployed to rehearsal. Signed-out live board for the Nov 15 session loads from rehearsal (4 Neon calls, 0
    Supabase, 0 failed).
  - **Part 2 (next):** owner signs in with Google on localhost (app pointed at prod auth + rehearsal data; launcher
    `scratchpad/rehearsal/launch.mjs`) — check prod allows localhost as a redirect — then compare leaderboards,
    history and finance with the live site, and measure egress per page.
- **Load test on rehearsal (prod copy) — 2026-11-17 00:47–01:02 UTC: PASS — memory issue answered.**
  - `scripts/loadtest/session-sim-neon.mjs` (new): 20 phones (the Nov 15 session's 16 real players, tokens signed with
    a temporary test key added to rehearsal's JWKS only — removed after, private key deleted), each with its own
    Realtime connection and 2 live queries (`session:` + `user:`), app-style refetch (300–1000 ms coalesce, 30 s poll,
    60 s name cache); admin finishes/starts a game every 60 s through the Data API (triggers fire). Guarded to the
    named endpoint, never Supabase. Busier than a real session.
  - **2,250 requests (150/min), 0 failed for the phones.** Reads p50 ~48 ms, p95 ~300 ms, max 678 ms. Live updates
    **340/340 delivered**, p50 56 ms, p95 368 ms. Admin writes p50 ~45 ms, max 315 ms.
  - **Backends 12 → max 19** (Data API `authenticator` pool 9; Realtime shows none) of max_connections 112 — vs 28
    Postgres processes on Supabase NANO idle.
  - **Memory fit:** database 12 MB vs `shared_buffers` 128 MB (1 GB RAM, 0.25 CU). LFC: 1,393 misses (first loads,
    344 pages ≈ 2.7 MB), 0 hits — everything after warm-up came from shared buffers. (`CREATE EXTENSION neon` on
    rehearsal only.)
  - 16 failures were the test admin only: no DELETE on `match_results` for `authenticated` (same on prod), so old
    results stayed and new inserts hit the unique key. Not a Neon difference.
  - **RAM (Neon console, endpoint stats API, 1-min points): used 232 MB at start, peak 300 MB, settled 272–288 MB, of
    1,024 MB provisioned (≤ 29%).** OS page cache another ~270–290 MB (reclaimable). CPU 0.02–0.03 of 0.25 vCPU (~10%).
    Compare Supabase NANO: 406 MB total with ~520 MB held, 230–370 MB in swap all day.
  - Rehearsal restored to 2026-11-17T00:45:29Z (backup `rehearsal-loadtest-backup`); fingerprints identical to prod again;
    the `neon` extension is gone; anonymous read 200.
- **Prod key decisions (owner, 2026-11-16):**
  1. **JWKS location: a `public_read` Neon bucket on the `production` branch** (as on parity), not a file on the
     Vercel site — data must not depend on a healthy web deploy. The Data API JWKS URL is fixed at create time.
  2. **Kept current automatically:** the daily keepalive Function also fetches the Supabase project's public keys,
     merges the anonymous key, and rewrites the bucket file when it differs. Rotation note: create the Supabase
     standby key a day before switching to it, so the refresh has already published it.
  3. **Anonymous signing key: thrown away** after signing the token (nothing secret to keep; replacing = new pair).
  4. **Anonymous token lifetime: 10 years** (like Supabase's anon key; prod's runs to 2036).
  - **#2 built 2026-11-16:** `functions/keepalive/jwks.ts` (`mergeJwks`/`refreshJwks`, 10 tests: public fields only, anon
    key wins a kid clash, no write on unchanged/empty/failed answers, refuses without an anon key) + handler runs it
    after the ping (3 more tests; refresh failure → 502 logged). `index.ts` uses `@aws-sdk/client-s3` 3.1161.0
    (`forcePathStyle`) on the bucket from `JWKS_BUCKET`; `neon.ts` declares bucket `jwks` (public_read) — this also
    injects the AWS_* credentials — plus env JWKS_SUPABASE_URL (auth project for that branch), JWKS_BUCKET, ANON_JWKS.
  - **Verified on parity:** uploaded a stale list without the DEV key → 14:39 run restored it (DEV + both anon kids);
    14:40 and 14:41 runs left it untouched (same Last-Modified 14:39:02, same etag); pings to prod 200 at all three;
    anonymous Data API read 200 afterwards. Trigger back to daily. Backup of the pre-test file in the scratchpad.
  - Production setup at cutover: create the Data API with JWKS URL `<production storage endpoint>/jwks/jwks.json`;
    generate the anon key pair, sign the 10-year token, put the public JWK in ANON_JWKS, destroy the private key.
- **Prod security fix 2026-11-16 (migration 090, owner ran it on prod):** `sessions: admin delete` USING (true) let any
  signed-in player delete any session; replaced by `sessions: staff delete` (admin/moderator). Prod still 60 policies, so
  `verify.sql`'s count holds for the pg_dump path; the repo-migrations path now makes 57. Parity has the fix too. Open, by
  design: `match_results: kiosk insert` lets logged-out callers insert results for any match (decide before Phase 1).
- **G3 scripts now on `dev` (2026-11-16)** in `badminton-v2/scripts/neon/` (copied from the G3 worktree; that branch had
  no commits of its own). Known gap: the repo migrations make 56 policies, prod has 60, so `apply.mjs` on the
  migrations path stops at `verify.sql` (expects 60); parity got the 4 by hand. The Phase 2 path (pg_dump of prod)
  has all 60 and is the one that counts.
- [ ] `transform.sql` (FK repoint from `pg_constraint`, `anon` → `anonymous`, `rt_*` → `live_messages`,
    drop `auth.users` trigger / `ensure_rls` / `pg_cron` / `realtime.*` / `storage.*` references)
  - [ ] `grants.sql`
  - [ ] `import-neon.mjs`
  - [ ] `verify.mjs`: row counts, FK integrity, an RLS-on check, and a privilege diff for
    `anonymous`/`authenticated` vs Supabase `anon`/`authenticated`.
- [x] `seal` Neon Function (verifies Supabase JWT via JWKS with `jose`). **Built + deployed to `parity` 2026-11-16.**
  - Owner decisions (2026-11-16): host = **Neon Function** (own free quota: 1M invocations, 10 active
    capacity-hours/month, separate from 100 CU-h; a limit hit stops only live updates — a Vercel over-limit
    pauses the whole site 30 days). **Session channels open to anyone** (logged-out live board), user channels
    owner-only (same as migration 089). **Realtime origins: prod + localhost only** (Neon takes exact origins
    or `*`; previews fall back to the 30 s refresh).
  - Code: `functions/seal/handler.ts` (logic, 18 tests in `handler.test.ts`), `functions/seal/index.ts`
    (SDK + `jose` wiring), `neon.ts` `functions.seal` (env REALTIME_SECRET, SUPABASE_URL, ALLOWED_ORIGINS),
    `tsconfig.functions.json` (build type-checks it), vitest includes `functions/**`. `@neon/realtime` 0.2.1 and
    `jose` 6.2.1 pinned exact. Suite 524/524, build passes.
  - API: `POST {topic}` (+ `Authorization: Bearer <supabase jwt>` for `user:`). Seals
    `SELECT id, msg FROM public.live_messages WHERE topic = $1` — fixed params, so renewal = same call.
    400 bad topic, 401 no/invalid token on user:, 403 someone else's user: or another website, no-store.
  - Deploy: `neon config plan` first (showed only `+ function seal`), then
    `neon deploy --branch parity --no-env-pull --env <file>` (file = `neon env pull -s realtime` for that branch
    + `SEAL_SUPABASE_URL`). `--no-env-pull` matters: otherwise it rewrites `.env.local` for that branch.
    URL: `https://br-gentle-wildflower-ao7c6whw-seal.compute.c-2.ap-southeast-1.aws.neon.tech/`.
  - **Live result on parity:** seal 347 ms cold / 50–130 ms warm; database stayed asleep through seal calls.
    Browser (localhost, DEV sign-in `s1-alex`, `@neon/realtime/client` raw mode): own user pass 200, other
    user 403; subscribe → `live` in ~2.3 s (wakes the database); notification on `user:` 13 ms after commit,
    match change on `session:` ~1 ms; `renew()` 105–173 ms, stays live; a pass for another topic is refused
    as a renewal ("must be for the same query").
  - **For `liveChannel.ts`:** the initial `rows` snapshot holds up to 10 min of old messages — ignore it, act on
    `changes` only, and only `upsert` (the purge arrives as `remove` changes: 7 seen). One event can carry
    several rows (G2). Subscribing wakes the database, so close on hidden tabs as planned.
- [x] **Data client switch — built 2026-11-16, dormant until env set.** Owner chose option A (one-file router) over
  rewriting ~230 call sites. `src/lib/dataRouter.ts` (`routeDataCalls`: from/rpc/schema → Neon client, auth/storage/
  channel → Supabase; 7 tests) + `src/lib/supabase.ts`: when `VITE_NEON_DATA_API_URL` and `VITE_NEON_ANON_JWT` are set,
  data goes to the Neon Data API with the player's Supabase token, or the anonymous token when signed out, through
  `singleObjectFetch`. Otherwise the plain Supabase client, unchanged. Suite 551/551, build ok.
  - Parity anonymous key: G3's `neon-anon-parity-1` private key was lost (G3 session temp files). New ES256 key
    `neon-anon-parity-2` added to `parity-jwks/jwks.json` (DEV key + both anon kids); private key and 10-year token
    in the scratchpad only. The Data API picked up the new kid without a restart. Prod key location still open.
  - **Browser on parity** (data + realtime on Neon, sign-in on Supabase DEV; launcher in scratchpad, not committed):
    admin `/admin` 41 Neon REST calls, `/leaderboard` 16, `/sessions` 9 — 0 to Supabase REST, 0 failures; signed-out
    `/live-board/<parity S1>` 7 Neon calls with the anonymous token + 1 seal, renders both courts. No writes from
    the UI tested (G3 covered writes at the API level).
- [x] **Write tests through the app's own screens — PASS 2026-11-16** (parity: data + realtime on Neon, sign-in on
  Supabase DEV, localhost; clicks in the browser pane). 0 failed requests in every step.
  - Player: new DEV user s1-jamie → profile created on first load; registered for Parity S2 (201); nickname edit
    (204). Players have no cancel-registration button (by design).
  - Admin: Create Session (201) → edit name/price/opening time + Confirm (opens registration) → Set Limit 16 →
    add 4 players from the roster → Close Registration → generate (needed "Disable Gender Rules": test players have
    no gender) → Save & Lock (20 games inserted in one write, `schedule_locked`) → Start Session (`in_progress`,
    2 playing) → Finish Game 1 "Jamie Neon & Alex" (match `complete`, result pair 2, Game 3 promoted).
    14 live messages written on the session topic across these steps.
  - Cheer: s1-alex got the post-game cheer prompt by itself; Good Sport to P1 (201) → notification row for P1.
  - Logged-out live board: shows live courts; **has no write path** — only admins/moderators can finish games
    (`CourtCard.tsx:29`). So `match_results: kiosk insert` (anon) is unused by the app and can be dropped.
  - Seen, not Neon: "0 / 16 registered" counts only self-registrations; with 4 players on 2 courts the generator puts
    the same 4 in Games 2 and 3 at once. Admin confirm buttons need the second tap within 3 s.
  - Cleanup: `neon branches restore parity ^self@2026-11-16T13:54:22Z --preserve-under-name parity-writetests-backup`;
    S1/S2/9 profiles back, Data API, seal, keepalive and its trigger intact, anonymous read 200.
- [x] **D1 — scheduled registration opening, built 2026-11-16 (dormant until data is on Neon).**
  - Owner decisions: **keep the feature** (prod: used for 5 of 41 sessions, all Mon 20:00 Manila, last 27 Apr 2026;
    the hourly `open-registration-hourly` pg_cron job has had nothing to open since) and **open on app load**, not
    an hourly Function (~15–17 CU-h/month).
  - Players never fetch `setup` sessions, so the app cannot spot a due one; it asks the database instead.
    `open_due_registrations()` (SECURITY DEFINER, one idempotent UPDATE, returns the count) added to
    `scripts/neon/transform.sql`; EXECUTE to `anonymous`/`authenticated` in `grants.sql`; whitelisted in `verify.sql`.
    Not added to Supabase — pg_cron keeps doing it there until cutover.
  - `src/lib/openDueRegistrations.ts` (6 tests): only when `usesNeonData`, at most once a minute per tab, shared
    request, failures logged and never block loading. Called before loading in `usePlayerSessions` and
    `SessionPlayerDetailView`. Suite 557/557, build ok.
  - **Parity:** S2 set to setup with opening time 1 min ago → loading /sessions as s1-alex called the RPC once
    (200, 114 ms) → S2 `registration_open` + live message on its session topic. Future time → 0 opened, stays
    setup (run as `anonymous`). S2 restored.
- [x] **Live channel on Neon Realtime — built 2026-11-16, dormant until env set.**
  - `src/lib/neonLiveChannel.ts`: same `listen(topic, onMessage, onStatus)` as the Supabase registry. First
    result = baseline (ignored); only `upsert` changes delivered, once, in id order; several per event. Renew
    15 s before expiry; failures back off 5/10/20/30 s; `error` → resubscribe with a new pass; rows missed in a
    gap come from the next snapshot (within the 10-min purge window). Hidden > 60 s closes subscriptions and the
    client so the database can sleep; visible reopens (reconnecting → connected → screens' catch-up).
  - `src/hooks/useLiveChannel.ts` picks Neon when `VITE_NEON_REALTIME_URL` and `VITE_NEON_SEAL_URL` are both
    set, else Supabase Broadcast. SDK lazy-loaded; with the vars unset the build has no Neon code. No screen
    changed. `.env.example` documents both. `.claude/launch.json` has `badminton-v2-neon-live` (parity URLs).
  - Tests: `src/__tests__/neonLiveChannel.test.ts`, 20 cases (fake client + fake timers). Suite 544/544, build ok.
  - **Browser on parity (DEV sign-in s1-alex, the app's own hook path):** connected in ~2.6 s; the app opened
    `user:<alex>` by itself (NotificationContext); a parity notification insert showed the real cheer toast;
    `complete` + `playing` in one transaction → 2 messages, 15 ms after commit.
  - Not tested in a browser: the 60 s hidden-tab close (unit-tested only), and G1's 15-minute hidden/visible
    compute runs — next.
- [ ] Tests:
  - [x] Unit: `neonLiveChannel.test.ts` (20) — see above.
  - [ ] Build: `npm run build` (`tsc -b`).
  - [ ] e2e: the 8 specs using `supabase.auth.admin` keep working because auth stays on Supabase DEV.
    Point their data calls at Neon `dev`.
- [ ] Env: `.env.example` gains `VITE_NEON_DATA_API_URL`, `VITE_NEON_REALTIME_URL` and the seal Function
  URL. Vercel env vars are listed for the owner.

## Phase 2 — Rehearsal (prod copy → Neon branch `rehearsal`) — mostly done 2026-11-16/17

- [x] Export → pre → restore → transform → grants → verify on a fresh prod export: clean, all 22 tables identical
  (counts + md5). Owner's `pg_dump` took seconds (806 KB); restore + scripts a few minutes.
- [x] Load test (20 phones × 15 min, `scripts/loadtest/session-sim-neon.mjs`): 0 phone errors, RAM peak 300 MB / 1 GB.
- [x] **All leaderboards identical** — `scripts/neon/compare-boards.ts` runs the app's own fetchers (Individual,
  Partners, 5 Awards, 6 Cheers, eligibility) against the real Neon Data API and against a PostgREST-style
  reference over the same rows: byte-identical output (23,963 bytes), twice. One earlier run returned an empty
  Individual board, not reproducible; it came seconds after a JWKS change (inference: requests briefly refused while
  the Data API re-read the key list). The app shows a failed board load as "No stats recorded yet" — so never
  change the key list during a session.
- [x] **Finance identical:** `get_session_finance` through the Data API (admin) = the function run directly, for all
  41 sessions, 0 failures.
- [x] Writes through the real screens (on parity): register, profile, create/edit/close session, generate/lock,
  start, finish, cheer. D1 opening. Logged-out live board. Kiosk entry: N/A (no logged-out write path exists).
- [ ] Not covered without the owner's sign-in: Google sign-in/out on the Neon build, receipt upload/view (Storage
  stays on Supabase, unchanged), session share image, announcer clips. Low risk (none of these moved), checked in
  the cutover smoke test instead.
- Facts learned: Neon Data API caches JWKS keys **by kid** — never reuse a kid for a different key.

## Phase 3 — Cutover — **DONE 2026-11-17 ~10:00–10:35 Manila (moved up from 9 pm at the owner's request)**

**Result: the live site runs on Neon.** Freeze on Supabase verified (0 write grants left, writing RPCs blocked, reads +
keepalive_ping fine) → owner's final `pg_dump` (806 KB) → `load-dump.sh` into `production` in 23 s, verify passed →
`fingerprint.sql` identical to frozen prod on all 22 tables (incl. that morning's 9 new cheers/notifications) → owner set
the 4 Vercel vars (Production) and redeployed → logged-out live board served from Neon (200s, 0 Supabase REST) →
owner's signed-in smoke test (sessions, session page, leaderboards, profile, admin, a save) all good.
- **Incident during the switch:** the first redeploy had a wrong `VITE_NEON_ANON_JWT` value, so logged-out data calls
  failed and the app looked down (~10 min). Owner found and fixed it. My mid-incident diagnosis ("2 of 4 vars missing")
  was wrong: I searched only `index-*.js`; the data client lives in a shared chunk (`jsx-runtime-*.js`). Rule added to
  CLAUDE.md.
- Supabase stays frozen as the backup (C3). Rollback, if ever needed: remove the 4 Vercel vars → redeploy → run the
  unfreeze SQL below (writes made on Neon since the switch would need copying back).

### Original plan (kept for reference)

**When:** a weekday evening with no session; announce a short maintenance window. Rollback is minutes.

### Tonight's runbook (2026-11-17, 9 pm Manila)

**Ready (done 2026-11-17 morning):** Neon `production` (`br-polished-unit-aoa3nyat`, `ep-small-river-aox8dd9u`) pinned
0.25 CU; bucket `jwks` (public_read) with prod Supabase key + `neon-anon-prod-1`; Data API (external/Supabase,
aud authenticated, `--skip-auth-schema`, anon role `anonymous`); Realtime (prod site + localhost); `seal` +
`keepalive` + daily trigger deployed; seal answers the prod origin. **Dry run:** `scripts/neon/load-dump.sh` loaded
yesterday's dump in 27 s, verify passed, `scripts/neon/fingerprint.sql` identical to prod; then reset to empty
(backup `production-dryrun-backup`), setup intact.

**This afternoon:** push `dev`, merge `dev` → `main`, push (owner OK). Vercel builds with the Neon vars unset → app
unchanged. **Do not add the Vercel vars before tonight** — any deploy with them set switches to Neon.

**Values for Vercel (Production scope, the project serving badmintontayo.mrkws.com) — set only at step 5:**
- `VITE_NEON_DATA_API_URL` = `https://ep-small-river-aox8dd9u.apirest.c-2.ap-southeast-1.aws.neon.tech/neondb/rest/v1`
- `VITE_NEON_REALTIME_URL` = `wss://ep-small-river-aox8dd9u.rt.c-2.ap-southeast-1.aws.neon.tech/`
- `VITE_NEON_SEAL_URL` = `https://br-polished-unit-aoa3nyat-seal.compute.c-2.ap-southeast-1.aws.neon.tech/`
- `VITE_NEON_ANON_JWT` = the 10-year logged-out token (public, like the anon key; Claude gives it at step 5)

**Steps:**
1. ~20:45 Owner posts the notice in the players' chat.
2. 21:00 **Freeze** — owner runs in Supabase SQL editor (prod):
   ```sql
   revoke insert, update, delete on all tables in schema public from anon, authenticated;
   revoke execute on function public.unfinish_match(uuid), public.reverse_session_stats(uuid) from public, anon, authenticated;
   ```
   Claude verifies (read-only): no INSERT/UPDATE/DELETE left for anon/authenticated; `keepalive_ping` still callable.
3. Owner runs `pg_dump` (rehearsal command, file `rehearsal/prod-public-final.dump`).
4. Claude: `scripts/neon/load-dump.sh` into `production` → `fingerprint.sql` on prod (MCP) and production (psql)
   → must match line for line. Mismatch → stop, unfreeze, retry another day.
5. Owner adds the 4 Vercel vars → redeploys production. Claude checks the live bundle contains `apirest`.
6. Smoke test: owner signs in (Google) on the live site — Sessions, a session page, Leaderboard, Profile, Admin,
   a registration on a future session; Claude checks the logged-out live board and network (data from Neon, no
   Supabase REST). Then announce done.
7. Supabase stays frozen (C1/C3: old copy kept as backup).

**Rollback (any time before announcing done):** owner removes the 4 Vercel vars → redeploys → runs the **unfreeze**:
```sql
grant insert on public.match_results to anon;
grant insert on public.announcer_clips, public.cheer_later_players, public.cheers, public.generator_presets, public.match_results, public.matches, public.payment_exempt_players, public.profiles, public.session_finance_notes, public.session_invitations, public.session_receipts, public.session_registrations, public.sessions, public.shuttle_batches, public.shuttle_usage to authenticated;
grant update on public.announcements, public.announcer_clips, public.generator_presets, public.matches, public.notifications, public.payment_settings, public.profiles, public.session_finance_notes, public.session_invitations, public.session_receipts, public.session_registrations, public.sessions, public.shuttle_batches, public.shuttle_usage to authenticated;
grant delete on public.announcer_clips, public.cheer_later_players, public.generator_presets, public.matches, public.payment_exempt_players, public.session_finance_notes, public.session_receipts, public.session_registrations, public.sessions, public.shuttle_batches, public.shuttle_usage to authenticated;
grant execute on function public.unfinish_match(uuid), public.reverse_session_stats(uuid) to public, anon, authenticated;
```
(Exactly the prod grants read on 2026-11-17 before the freeze.) Writes made on Neon in between would be lost.

**Notice draft (owner posts):**
> Heads-up: the app is getting a speed upgrade tonight from 9:00 pm for about 45 minutes. You can still open it,
> but saving (registering, cheers, edits) is paused until we're done. If it says it can't save afterwards, just
> refresh the page. Thanks!

**Before the day (no impact on players):**
1. Neon `production` branch (`br-polished-unit-aoa3nyat`, empty): confirm fixed 0.25 CU and scale-to-zero 5 min.
2. Bucket `jwks` with `--access-level public_read`; generate the anon key (non-extractable), sign the 10-year
   token, upload JWKS = prod Supabase key + anon key; destroy the private key.
3. Data API on `production`: external, Supabase, aud `authenticated`, `--skip-auth-schema`, anon role
   `anonymous`, JWKS URL `<production storage>/jwks/jwks.json`.
4. `neon realtime enable --branch production --allowed-origin https://badmintontayo.mrkws.com
   --allowed-origin http://localhost:5173`. (Admin ops briefly wake every branch; harmless.)
5. Deploy `seal` + `keepalive` to `production` (`neon config plan` then `neon deploy --branch production
   --no-env-pull --env <file>`; SEAL/KEEPALIVE/JWKS Supabase = prod, JWKS_BUCKET=jwks, ANON_JWKS = the anon key).
6. Dry run on `production`: load yesterday's dump through the scripts, verify, fingerprints; then wipe it again
   (or keep and reload on the day).
7. Vercel: prepare the 4 env vars (`VITE_NEON_DATA_API_URL`, `VITE_NEON_ANON_JWT`, `VITE_NEON_REALTIME_URL`,
   `VITE_NEON_SEAL_URL`) on the project that serves badmintontayo.mrkws.com — Production scope only. (3 Vercel
   projects build this repo; only one serves the domain — check the name.) Merge Phase 1 to `main` first: with the
   vars unset it changes nothing.

**On the day (~30–45 min):**
1. Freeze writes on Supabase (decision C1) → no new data lands in the old database.
2. Owner runs `pg_dump` (same command as the rehearsal) → Claude loads it into `production` → verify +
   fingerprints vs prod.
3. Set the 4 Vercel env vars → redeploy production → check the bundle contains the Neon URLs.
4. Smoke test on the live site: sign in (Google), sessions list, a session page, leaderboards, live board logged
   out, admin pages, one registration on a test session, receipts view, avatars.
5. Unfreeze nothing on Supabase — it is now the old copy. Watch Neon RAM/CU and the app for the evening.

**Rollback (decide inside the window):** remove the 4 env vars → redeploy → the app is back on Supabase. Re-grant
Supabase writes. Writes made on Neon in between would be lost (or copied back by hand) — so decide go/no-go before
reopening to players.

**Owner decisions (2026-11-17):** C1 **freeze Supabase writes** at the start of the window. C2 **tonight, 9 pm
Manila** (Sun sessions; tonight still leaves 5 days before Nov 22; fallback Tue Nov 24 if the dry run fails). C3
**keep the old Supabase tables frozen as a backup for now** — no drop date. Kiosk rule: decide at project end.

**Original options (kept for reference):**
- C1: how to stop open tabs (old code in memory, no service worker) writing to Supabase after the switch —
  revoke INSERT/UPDATE/DELETE for `anon`/`authenticated` on Supabase `public` (old tabs then error → reload), or
  rely on the timing (evening, no session).
- C2: which evening, and who announces the window.
- C3: what happens to the old Supabase tables afterwards (keep read-only for N weeks as a fallback, then drop).
- Kiosk rule (`match_results: kiosk insert`, anon): drop or keep — noted, decide before the project ends.

## Phase 4 — After cutover

- [ ] Delete the parity `keepalive` deploy (it pings prod daily until parity expires 2026-11-23); production's takes over.
- [ ] A daily CU-h and egress check (Neon API) with a stop-loss threshold — Free sends no warnings. Real numbers
  into `project_memory.md` (Capacity).
- [ ] Remove the moved tables from Supabase only after the owner confirms (C3); keep Supabase Auth/Storage.
- [ ] Remove Supabase-only code paths (Broadcast registry, pg_cron job) once Neon has run a few sessions.
- [ ] Update `project_memory.md` and `docs/qa-log.html`.

## Phase 5 — Dev on Neon — **DONE 2026-11-19 except step 7 (owner: Preview vars)**

**Result 2026-11-19:**
- [x] 1. `parity` renamed `dev` (`br-gentle-wildflower-ao7c6whw`, `ep-blue-recipe-aodxyifb`), expiry removed, 0.25 CU fixed,
  default suspend. URLs unchanged (endpoint and branch ids, not names, are in them).
- [x] 2. Schema: catalog comparison (tables, columns, functions with comments/whitespace stripped, triggers, policies,
  RLS, indexes, constraints, grants, views) — **identical to production** except one NOT NULL constraint name on
  `shuttle_usage` (`…tubes_used…` vs `…shuttles_used…`, cosmetic, left as is). `neon branches schema-diff` alone is
  unusable here: hundreds of lines of formatting and column-order noise.
- [x] 3. `scripts/neon/seed-dev.sql` (+ guarded runner `scripts/neon/run-dev.mjs`): 12 Dev Login profiles (Admin = admin,
  John = **moderator**, rest players), 4 finished sessions × 10 games, 1 in-progress (4 done, 2 on court, 6 queued).
  Stats come from the real triggers. Refuses if any profile has a non-test email.
- [x] 4. New signed-out key `neon-anon-dev-1` (ES256, private key discarded) added to `parity-jwks/jwks.json`; the 10-year
  token is in `.claude/launch.json`. `seal` + `keepalive` redeployed on `dev` (`neon deploy --branch dev --no-env-pull`).
  **Changed from the plan:** keepalive still pings **prod** (its design: "always prod"; Supabase DEV may not have
  `keepalive_ping`, and a failed ping skips the JWKS refresh). So Supabase DEV is not kept awake: if Dev Login stops
  working after a quiet week, unpause DEV in the Supabase dashboard. ANON_JWKS now has parity-1, parity-2, dev-1, so
  the daily refresh keeps the new key. First run: 2026-11-19 19:00 UTC — not yet observed.
- [x] 5. `.claude/launch.json`: `badminton-v2-dev` = Neon dev (4 public `VITE_NEON_*`, no `.env` touched);
  `badminton-v2-supabase-dev` = old Supabase-only path; `badminton-v2-neon-live` removed (same as the new default).
- [x] 6. Verified on localhost: `/admin` 48 Neon calls, 0 Supabase data calls; finished Game 5 as admin → second tab's
  live board refetched 2.4 s after the commit (push, before its 30 s check); Leaderboard (min 4 sessions) shows 10
  players; finance page loads; offline backup data + HTML build (12 games, 7 subs panels); signed-out live board on
  the anonymous token + seal, all 200. Seed re-run afterwards to reset.
- [x] 7. Preview builds: **not wanted** (owner, 2026-11-19). They stay as they are (no database); local dev covers testing.
- [ ] 8. Docs — done in this session (project_memory, CLAUDE.md, handoff).

### Original plan (kept for reference)

**Goal:** local dev (and later Preview builds) read data, live updates and the seal pass from a Neon branch `dev`,
exactly like the live site; sign-in stays on Supabase DEV, so the Dev Login button keeps working. Dev is used only
for testing.

**Owner decisions (2026-11-19):** fresh seed (no copy of Supabase DEV data) · reuse branch `parity`, renamed `dev` ·
the owner pastes the Preview env vars · future schema changes go to **Neon only** (dev first, then production).

**Budget:** `dev` shares the project's 100 CU-h/month with production. Pinned 0.25 CU, it costs ≈ hours used × 0.25
(estimate). No load tests on `dev` near month end.

### Steps (autonomous unless marked OWNER)

1. **Keep the branch.** `neon branches rename parity dev`; remove the 2026-11-23 expiry (`set-expiration`); pin the
   endpoint to 0.25 CU, scale-to-zero on. Check: `neon branches get dev` shows no expiry, endpoint unchanged
   (`ep-blue-recipe-aodxyifb`), so no URL changes.
2. **Schema = production.** `neon branches schema-diff production dev`; apply what `dev` lacks (expected: migrations
   090, 091 and anything since; G3 left it 4 objects behind on the repo-migrations path). Done when the diff is empty
   apart from data-only differences. Script the fix as `scripts/neon/sync-dev-schema.sql` if it's more than a few lines.
3. **Fresh seed** — `scripts/neon/seed-dev.sql`, idempotent, committed:
   - Wipe app data on `dev` (never on production: the script refuses unless `current_database()` + endpoint id match
     `dev`; check with a harmless SELECT first).
   - The 12 Dev Login accounts: get each Supabase DEV user id by signing in once on localhost (the JWT `sub`; ids
     only, no secrets), insert into the shim `auth.users` + `profiles` with roles (`admin@test.local` = admin; others
     player unless Supabase DEV says otherwise — check each by signing in and reading `/profile`).
   - Two sessions: one `complete` (finished games + results, so boards and finance have data), one `in_progress`
     (2 courts playing, games queued) for live board, subs and backup testing.
4. **Functions on `dev`.** Redeploy `seal` with `SUPABASE_URL` = Supabase DEV and `ALLOWED_ORIGINS` =
   `http://localhost:5173` (+ the Preview origin from step 7). Redeploy `keepalive` with `KEEPALIVE_SUPABASE_URL` =
   **Supabase DEV** (it pings prod today — production's own keepalive covers prod; DEV's sign-in would otherwise
   pause after 7 idle days) and `JWKS_SUPABASE_URL` = Supabase DEV. Check: one manual run → 200, JWKS file has the DEV
   key + the anon kids.
5. **Local dev uses Neon by default.** `.claude/launch.json`: `badminton-v2-dev` gets the `dev` branch's 4 public
   `VITE_NEON_*` values in its `env` block (no `.env` file touched); the old Supabase-only launcher kept as
   `badminton-v2-supabase-dev` until step 9.
6. **Verify on localhost, signed in through Dev Login:** Admin → sessions list, open the in-progress session, finish a
   game, start the next; S1 player on a second tab sees the live board update without reload; Leaderboard, Awards,
   Finance load; export the offline backup; sign out → signed-out live board loads (anonymous token). Console: 0
   Supabase data calls, 0 failed requests. Then `neon branches get dev` → compute back asleep within ~5 min.
7. **OWNER — Preview builds.** Today's Preview builds have *no* Supabase URL compiled in (project_memory: "Preview
   builds are compiled without the Supabase URL"), so they can't reach any database now. Making them work needs
   6 Preview vars, not 4: `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (Supabase DEV) and the 4 `VITE_NEON_*` for `dev`.
   The seal Function and Realtime only accept exact origins, so the owner names the one Preview URL to allow (the
   stable `…-git-dev-….vercel.app` alias of the project that serves the site); I add it to `seal`
   `ALLOWED_ORIGINS` and Realtime's allowed origins. I hand over the values in one block; the owner pastes them and
   redeploys the preview.
8. **Docs.** `project_memory.md`: dev = Neon `dev` + Supabase DEV auth; schema changes Neon-only (dev → test →
   production, production SQL still run/approved by the owner per change); `CLAUDE.md` local-dev note.
   `handoff.md` updated.
9. **Later (not in this phase):** retire the Supabase-only launcher and the app's Supabase data path once dev and
   prod have both run on Neon for a while (Phase 4 item).

### Rollback
Local dev: pick `badminton-v2-supabase-dev` in the launcher. Branch: `neon branches restore dev
^self@<before step 2>` (backup name kept). Supabase DEV is never written to by this phase.

## Owner input needed

1. **Neon account** (free, no card), and allow the Neon MCP:
   `claude mcp add --transport http neon https://mcp.neon.tech/mcp`, then authorize.
2. **D2:** H1 hybrid (recommended) or full Neon.
3. **D1:** open registration on app load (recommended) or an hourly Function.
4. **Supabase Usage → Egress** for the last billing cycle.
5. Allow switching Supabase DEV (and later prod) to asymmetric JWT signing keys, if G0 needs it.
6. A cutover day with no session.

## Risks

- **R1 (high):** whether Realtime or the Data API keep compute awake → G1 first; stop if so.
- **R2 (high):** CU-h and egress caps take the app down with no warning → 0.25 CU pin, hidden-tab close,
  daily check script.
- **R3 (medium):** Supabase JWKS on Neon is undocumented → G0.
- **R4 (medium):** Realtime is beta (protocol "not yet stable") → pin SDK versions; the 30 s safety poll
  already covers missed messages.
- **R5 (low):** cold start after 5 min idle → G5.

## Review

- 2026-11-16, session "Review Supabase → Neon migration plan": **go-with-changes for Phase 0 only**.
- Spot-checked in this session against prod: 24+2 FKs, `rt_send_once` ACL, the `ensure_rls` event
  trigger, 16 seed users, and the GitHub #12909 thread. All confirmed.
- Folded in: G0 first (B1), append-only `live_messages` (B2), explicit grants and REVOKEs (B3), 0.25 CU pin
  and hidden-tab close (M1), Storage kept on Supabase (M2), FK count 24 (M3), the auth wrapper and test
  harness issues removed by H1 (M4, M5), `ensure_rls` decision (M6), minors m1–m8, H1 adopted as the
  recommendation.

---

# Photo Gallery — plan (2026-11-20, not started)

Per-session photo albums on a new **Gallery** tab, stored in **Neon Object Storage**. Status: plan agreed
(Q1–Q6 answered 2026-11-20); next is the POC.

## Owner decisions (2026-11-20)

- Storage: Neon Object Storage (5 GB/project free). Rejected: Supabase Storage (1 GB org-wide, already holds
  receipts and clips), Google Drive (direct image links unofficial, broke Jan 2024), Cloudflare R2 for now
  (custom domain needs `mrkws.com` DNS moved off Spaceship; `r2.dev` is rate-limited).
- Size: 1280 px long edge, about 150 KB, plus a ~30 KB thumbnail. Resized on the phone before upload;
  originals are not kept.
- One photo per player per session. Albums are per session.
- **Upload:** while the session is `in_progress` and after Finish Session until the admin closes it
  (`closed_at` set), only by a player registered for that session. (Changed 2026-11-22, migration 093;
  was `in_progress` only.)
- **View:** signed in + at least 1 completed session (`player_stats.sessions_attended ≥ 1`). Applies to
  viewing only — a first-timer can upload during their first session but sees the gallery once it completes.
  Guests (`profiles.is_guest`) can't view (confirmed).
- **Image files too:** only those viewers can open a photo, not just anyone holding its link → **private
  bucket**, photos served by signed links (Q4).
- **Uploader:** can replace the photo, edit the caption or delete it until the session is closed; then
  it is locked. (Changed 2026-11-22; was until `complete`.)
- **Admin:** can do everything at any time — view, edit captions, replace, delete — ignoring the upload
  window and the lock. **No photo limit for admins** (confirmed) — one per session applies to players only.
- Caption: uploader's name (always) + optional free text.
- New top-bar tab **Gallery**.

## Budget (estimates, not measured)

- Storage: 16 photos/week × ~180 KB ≈ 12 MB/month. 5 GB lasts for decades.
- Egress: shares Neon's **5 GB/month** with the app (~0.5 GB). About 25,000 full-photo opens a month fit.
  **Over the cap Neon suspends compute → the whole app goes down.** Mitigations: thumbnails in the grid,
  full photo only on tap, signed links reused for days so the phone's cache works (see Design), new object
  key per upload, egress added to the Phase 4 daily usage check.
- Function calls: ~1 per album opened; well inside Neon Functions' 1M invocations / 10 capacity-hours a month
  (estimate).

## Design

- **Table `session_photos`** (Neon): `id uuid pk`, `session_id → sessions`, `player_id → profiles`,
  `caption text null` (≤ 140 chars, CHECK), `version int` (0 = nothing uploaded), `width`, `height`,
  `ready boolean default false`, `by_admin boolean`, `created_at`, `updated_at`. **Changed while building
  (2026-11-21):** no stored keys — the Function derives them as `<session>/<id>/v<version>` and
  `…-thumb`, so a client can never point a row at someone else's files. SQL:
  `badminton-v2/scripts/neon/migrations/092_session_photos.sql`. One photo per player per session:
  partial unique index `(session_id, player_id) WHERE NOT by_admin`. A BEFORE INSERT trigger sets
  `by_admin` from the uploader's `profiles.role` (never from the client), so admins have no limit and a
  player can't claim the flag. An index, not an RLS `NOT EXISTS` check, so two quick taps can't make two rows.
- **RLS** (rules live in the database, not in the UI). Admin passes every policy:
  - SELECT: `ready = true` and the caller is not a guest and has `sessions_attended ≥ 1`. The uploader always
    sees their own row (so a first-timer sees their own upload).
  - INSERT: `player_id = auth.uid()`, registered for that session, session `in_progress`.
  - UPDATE (`caption`, `ready`, keys on replace): own row while the session is not `complete`.
  - DELETE: own row while the session is not `complete`.
- **Bucket** `gallery` in `neon.ts`, **`private`** (access level is fixed at creation).
- **Neon Function `gallery`** (same shape as `seal`: verifies the Supabase sign-in token with `jose` + JWKS).
  It never holds a DB password: every DB read/write goes through the Data API **with the caller's own
  token**, so RLS stays the only gate.
  - `list`: the rows the caller may see, with signed GET links (photo + thumb). **Changed while building:**
    links are signed with a signing time rounded down to a 3-day step and valid 7 days (Neon's max), so every
    call in that window returns the *same* URL and the browser cache answers — no localStorage needed.
  - `sign {photoId}`: proves the caller may change the row (a no-op UPDATE with their token — RLS decides),
    returns two signed PUT links (5 min) for version+1.
  - `cleanup {photoId}`: after the client sets the new version, deletes that row's older versions.
  - `delete {photoId}`: deletes the row with the caller's token; only if a row came back does it delete
    the files.
- **Upload flow (phone):** pick photo → resize to 1280 WebP + 320 thumb (`imageResize.ts`, add WebP; fall
  back to JPEG where the browser can't encode WebP — iOS Safari support unverified) → insert row
  (`ready=false`) → `sign` → two PUTs → update row (`version`, `ready=true`) → `cleanup`. Replace = the same
  from `sign`. A failed upload leaves an unready row only its uploader sees, with Retry / Delete. Automatic
  sweep of abandoned rows: deferred (needs a DB credential the Functions don't hold).
- **Gallery tab:** sessions newest-first, each a thumbnail grid ("Nov 22 · 14 photos"). Tap → full-screen
  viewer, swipe left/right, caption "Name — free text". "Add your photo" button on a session you can upload
  to (in progress + registered); your own photo shows Replace / Edit caption / Delete until the session
  completes, then a lock. Admin sees those on every photo, always. A player who can't view yet sees a plain
  explanation ("Photos open after your first completed session"), never an empty album.
- **Navigation (B1 + X1 + D3, owner 2026-11-21):** **no top bar.** Bottom tab bar Sessions · Leaderboard ·
  **[rabbit, raised, labelled Home → `/`]** · Gallery · Profile (+ Admin for staff = 6 slots; at 360 px
  nothing clips but "Sessions"/"Leaderboard" nearly touch). Home page (Welcome back + Notice Board) stays.
  Rejected: slim bar (A), Sessions-as-home (B), rabbit by headings (C), floating top-left (D1, covers
  headings) and bottom-right (D2, covers content, reads as "create"). Mock: `temporary_files/top-bar-options-poc.html`.
  Profile keeps the unread-notification dot. Admin's Admin tab opens a sheet (Admin home,
  Players, Inventory, Finance, Settings); a moderator's goes straight to `/admin`. Same bar on wide screens
  (content is phone-width already).

## Steps

- [x] 0. Owner answers Q1–Q6 (2026-11-20).
- [ ] 1. Final POC with every pick, clickable per role: `temporary_files/gallery-final-poc.html`
      (options explored in `gallery-tab-poc.html`). Moderator = player gallery rules (owner confirmed 2026-11-21). Owner picked (2026-11-21): list layout **A — grid
      preview per session** (6 photos, "+N" opens the album); album / viewer / upload screens approved as
      mocked. Navigation: owner picked **B1 — bottom tab bar** (Sessions, Leaderboard, Gallery, Profile;
      + Admin for admins/moderators; full words fit 5 slots at 360 px, measured). Admin's 4 extra pages:
      owner picked **X1 — tapping Admin opens a menu sheet** (Admin home, Players, Inventory, Finance,
      Settings). Moderators see only the Admin page, so their Admin tab opens it directly, no sheet.
      Build notes for B1: `CheersReminder` is a fixed bottom bar → must sit above the tab bar; page bottom
      padding + `env(safe-area-inset-bottom)`; `DevLoginPanel` (bottom-right, dev only) overlaps it; decide
      the desktop (md+) layout; `/live-board` and `/register` don't mount `PlayerLayout`, so unaffected.
- [x] 2. Migration on Neon **dev** (2026-11-21): applied; `scripts/neon/tests/gallery-rls.sql` 23/23 PASS.
- [x] 3. `neon.ts` declares bucket + Function; on dev: bucket created + CORS (`gallery-bucket-setup.mjs`),
      Function deployed alone via `neon functions deploy` (seal/keepalive untouched).
- [x] 4. Client: `galleryImage.ts`, `galleryApi.ts`, `useGallery`, `GalleryView`, `PhotoViewer`, `PhotoSheet`,
      routes `/gallery`, `/gallery/:sessionId`.
- [x] 4b. Navigation: `BottomTabBar` (raised rabbit Home, admin sheet), `TopNavBar` removed, `--tabbar-h`.
- [x] Verified on localhost as admin and player (upload, caption, replace + cleanup, delete, roles, 360 px,
      both themes); unit tests 600 pass; build passes. Not yet: real iPhone (WebP), commit.
- [ ] 5. Tests: RLS matrix on dev (player, newcomer, guest, non-registrant, admin; in progress vs complete;
      a signed-out request to a photo URL must fail),
      unit tests for resize sizing, e2e upload → view → delete. Verify egress per view with real files.
- [ ] 6. Production with owner OK: SQL on Neon `production`, deploy Function + bucket to `production`.
- [ ] 7. Lessons, `project_memory.md`, `graphify update .`.

## Answers (owner, 2026-11-20)

- Q1 upload window: only while `in_progress`. Q2 the "≥ 1 completed session" rule: viewing only.
  Q3 self-delete: until `complete`. Q4 who can open a photo: signed in + ≥ 1 completed session → private
  bucket. Q5 uploader must be registered: yes. Q6 replace / edit caption: yes, until `complete`, then
  locked. Admin can do everything, any time.
- Follow-ups (2026-11-20): guests can't view — yes. Admin photo limit — none.

# Admin Data page + one game per court — plan (2026-12-05)

Owner picks: build the Data page (admin only) with **Matches** and **Sessions**; add the court guard.
POC: `temporary_files/db-tables-poc.html` (approved), `temporary_files/game-repair-poc.html` (superseded).

## Root cause (measured where possible)
- Court screens keep one playing game per court (`currentByCourt.set`); a second playing game on the
  same court, or one with no court, shows on no screen.
- No write checks the court is free: `startSession` (no guard on a second Start), `markDone` promote and
  `promoteTocourt` (no `status = 'queued'` check), `swapCourts` (3 writes, bad rollback on step 3).
- Nov 29 prod: games 1–2 restarted 13:11:29 / 13:11:31 (a normal Start writes one shared time).
  Original bad state not recoverable (`live_messages` pruned) → cause inferred, not proven.

## Steps
- [ ] Migration 098 (Neon only): unique index `matches (session_id, court_number) WHERE status = 'playing'
      AND court_number IS NOT NULL`; `admin_set_match_result(match, outcome)` SECURITY DEFINER, admin only,
      replaces a match's result rows in one transaction. Dev first; prod with owner OK.
- [ ] Guarded writes: Start claims the session (`schedule_locked` → `in_progress`) before promoting;
      promotes require `status = 'queued'`; swap rollback fixed; court-taken error shown in plain words.
- [ ] `/admin/data` page (admin only, Admin menu): Matches (session picker, player search, status chips
      incl. Problems, sortable, inline Status/Court/Winner) and Sessions (Status, Closed). Pending
      changes → review list → save; frees courts before taking them.
- [ ] Unit tests for the pure parts (change building, normalising, problem detection).
- [ ] Localhost test on Neon dev as admin; `tsc -b`, vitest, build.

## Not doing
- Editing game numbers (unique per session; reorder stays on the session page).
- Reversing `player_stats` counters on a winner change: boards read raw `match_results` since the
  season reset; the counters are legacy (only `sessions_attended`, untouched here, is still read).

# 2026-12-22 — Mobile usability audit (all routes, 360x640 / 390x844 / 844x390)

- [x] List the routes; test each one signed out, as player, moderator and admin
- [x] Open menus, dialogs, sheets, forms; test long text, long lists and empty states
- [x] Fix the shared parts first (`touch:` variant, 16 px fields, Button, Input, Dialog, tab bar), then the pages
- [x] Re-test at all three sizes; compare 1280 px with pictures from before the edits
- Parked by the owner (2026-12-22): Safari (WebKit) and real iPhone tests. Chrome is enough for this audit.

Review: no page scrolls sideways. New rule for controls: put `touch:` sizes on them, so the desktop keeps its layout.

# 2026-12-22 — Page background (Pixel mix, medium)

- [x] POC with five designs; owner picked Pixel mix, medium
- [x] Pattern layer in `index.css`, used by `PlayerLayout` and `RegisterView`; page fills removed
- [x] Checked 25 page views (phone and desktop, both themes), build, unit tests, text contrast
- [ ] Owner looks at it on a real phone

# 2026-12-22 — Light theme for everybody

- [x] Light is the default; new storage key moves every device to light one time
- [x] Checked: old key dark/light/empty, a tap on Dark or Light stays after a reload, live board stays dark

# 2026-12-22 — Same session rules format on every screen

- [x] Shared `SessionRules` component; used on the cards, the register panel and the admin session header
- [x] Build, lint, unit tests, Chrome check of all three screens

# 2026-12-22 — Dark theme off for now

- [x] One switch in `index.html`; Theme row hidden; dark code and stored choices kept
- [x] Checked in Chrome with the switch off and on; build, unit tests
- [ ] Set the switch to "on" when the owner wants dark back

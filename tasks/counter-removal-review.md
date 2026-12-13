# Review: "Remove the legacy stat counters" plan (`tasks/todo.md`, 2026-12-13)

Reviewer: side session, 2026-12-13. Read-only. No code, plan, memory or database changed.
DB evidence: a temporary Node script (deleted) read `NEON_DEV_URL`/`NEON_PROD_URL` from `.env.schedule`, checked the host
(`ep-blue-recipe-aodxyifb` dev, `ep-small-river-aox8dd9u` prod), ran `set default_transaction_read_only = on` + `begin read only`,
SELECTs only, then rollback. `transaction_read_only` reported `on` on both branches.

**Verdict: ready after fixes.** The direction is sound and the core facts hold. Nothing found that makes it a bad idea. But the plan
has wrong claims about the tests (D3 is incomplete and one change it calls assertion-free changes an assertion), misses one
broken-gallery case for old open tabs, and its rollback and test-change timing are wrong in places. Fix those before asking D1–D3.

---

## Plan claims checked

| Plan claim | Result | Evidence |
|---|---|---|
| Rows 82 / 1270 / 79 (prod) | ✅ true | `count(*)` on prod: `ps 82, pps 1270, pcs 79`. Dev: 11 / 63 / 7 |
| 4 triggers listed | ✅ true, and no others | `pg_trigger` on match_results, cheers, sessions, player_stats (prod and dev the same) |
| Functions touching counters: the 4 trigger functions, `unfinish_match`, `reverse_session_stats`, `gallery_can_view` | ✅ true, complete | `prosrc ~* 'player_stats\|pair_stats\|cheer_stats\|sessions_attended'` gives exactly 7 in `public`, 0 in other schemas |
| `reverse_session_stats` has no caller in `src/` or scripts | ❌ **false for scripts** | `scripts/neon/tests/security-rls.sql:130` calls it (test H5); `scripts/neon/verify.sql:39` names it |
| 6 policies on counter tables; `session_photos: view` calls `gallery_can_view()` | ✅ true | `pg_policies` |
| FKs only counter → profiles; no views; no publication; no `cron` schema | ✅ true | 4 FKs, all `ON DELETE CASCADE`; `pg_views`/`pg_matviews` 0; `pg_publication_tables` 0; schemas present: `auth`, `pgrst` only |
| `finish_match`, `admin_set_match_result` don't touch counters | ✅ true | full bodies read on prod |
| Gallery rule equivalence: 0 of 82 differ | ✅ true, stronger | over **all profiles**, 0 of 106 differ on prod (0 of 12 on dev); also 0 differ with the admin/guest parts removed |
| App reads: only `galleryApi.ts:135` and `ProfileView.tsx:136` | ✅ true | grep of `src/`; other `user:<id>` listeners filter by table (`NotificationContext` → `['notifications']`, `usePlayerSessions.ts:288`, `SessionPlayerDetailView.tsx:783`) so a new `my_results` message is ignored by them |
| D3 phase14/15: snapshot/restore only, "no assertions on them" | ❌ **false for phase15** | see B1 |
| D3 is the full list of affected tests | ❌ **incomplete** | see B2 |

Dev and prod function bodies are the same once `\r` is stripped (md5 of `replace(prosrc, E'\r','')` equal for all 5 functions;
`rt_player_stats_changed` differs only in line breaks). One migration body works for both.

---

## Findings

### B1 — blocker: phase15's change is an assertion change, not setup cleanup
- **Evidence:** `tests/phase15-split-stats.spec.ts:140-150` builds `profileExpectation` from the `player_stats` snapshot
  (`baseGames + 5`, `baseWins + 4`), and `:378-379` asserts it on `/profile`. Deleting the snapshot code changes the expected value.
- **Inference:** My Profile no longer reads `player_stats` (season recount), so this assertion compares a recounted number with a
  counter-based one. It probably passes only by coincidence today, or already fails. Also, the e2e specs use a Supabase service
  client on `VITE_SUPABASE_URL` (`phase15:23-27`), while app data is on Neon, so the fixtures may not reach the database the app reads.
  Not run: I made no writes.
- **Plan change:** D3 must say that phase15's profile assertion has to be re-based (e.g. count the target's games/wins in the
  current season from raw rows, as the app does) and that this is an **assertion change needing owner OK**. Before that, run phase14/15
  once as they are today and record whether they pass, so a later failure isn't blamed on the removal.

### B2 — blocker: D3 misses `security-rls.sql` test H5
- **Evidence:** `scripts/neon/tests/security-rls.sql:125-134` does `PERFORM public.reverse_session_stats(done_)` and catches only
  `insufficient_privilege`. After step C drops the function, the call raises `undefined_function` (42883), which is not caught, so
  the whole script errors and none of its PASS/FAIL lines are reported.
- **Plan change:** add to D3: delete test H5 (a deleted test needs owner OK) or turn it into "the function no longer exists". Land it
  with step C. Also tidy `verify.sql:39` (exclusion list naming the function; harmless, stale).

### S1 — should-fix: old open tabs will see a gallery error after step C, not only a stale profile
- **Evidence:** `galleryApi.ts:133-142`: `fetchGalleryAccess` reads `player_stats` and throws `GalleryError` on any error. No
  service worker or "new version" check exists (grep for `registerSW`, `serviceWorker`, `version.json`, `checkForUpdate` in
  `src/` and `vite.config.*`: nothing), so a tab opened before B keeps the old bundle until reloaded.
- **Impact:** after C (drop or rename), the old bundle's request fails and the gallery page shows an error in that tab. The plan's
  Risks list only mentions the profile refresh.
- **Plan change:** add this to Risks, and add a waiting period between "B live on prod" and C (a few days, or until after the next
  session). Optional: keep the old table readable until then (the rename path does not help: `player_stats` no longer resolves).

### S2 — should-fix: test changes must land with step A, not C
- **Evidence:** `gallery-rls.sql:26` sets Kim's counter to 0 to make Kim a first-timer. On dev Kim is registered in 4 complete
  sessions (`…0001`–`…0004`). As soon as step A changes `gallery_can_view`, Kim can see everyone's photos while the test expects
  not, so `gallery-rls.sql` fails right after A, long before C.
- **Also:** "remove Kim's registration in a completed session" is not enough: all 4 must be removed in the fixture (it rolls back).
  Line 161 can then simply go: line 148 completes `live`, Kim is registered there (Kim uploads to `live` at line 112), so the new
  rule grants access at that point — the same moment the old trigger incremented the counter. Assertions unchanged.
- **Plan change:** D3: "delete all of Kim's complete-session registrations; drop line 161", and order: gallery-rls change ships with A.

### S3 — should-fix: the new trigger must tolerate a missing match (session deletion)
- **Evidence:** `match_results.match_id → matches ON DELETE CASCADE`, `matches.session_id → sessions ON DELETE CASCADE`, and policy
  `sessions: staff delete` lets admins and moderators delete sessions. When a session with results is deleted, the cascaded
  `match_results` delete fires the new AFTER DELETE trigger after its `matches` row is gone, so the 4-player lookup returns nothing.
  If the code then builds `'user:' || NULL`, `live_send` inserts a NULL topic into `live_messages.topic NOT NULL` and **the session
  delete fails**. The old counter trigger is INSERT-only, so this path is new.
- The existing `rt_match_results_changed` already guards with `if sid is not null` — copy that pattern.
- **Plan change:** in A2, say "skip when the match is not found" and add "delete a session that has results → succeeds, no message"
  to the doorbell test.

### S4 — should-fix: `rt_send_once` takes three arguments; pick the dedupe key on purpose
- **Evidence:** `rt_send_once(p_topic text, p_payload jsonb, p_dedupe_key text)`; the guard is
  `set_config('rt_sent.k' || md5(topic|key), '1', true)`, i.e. once per topic + key per **transaction**. The old sender used
  key `'player_stats|' || tg_op`. The plan's call shows two arguments.
- **Effect:** with a key that includes `tg_op`, `admin_set_match_result` (DELETE then INSERT in one call) sends 2 messages per player;
  with a constant key (`'my_results'`) it sends 1. Both work (the client coalesces); the constant key is cheaper and matches the
  plan's "one message per player" claim.
- **Plan change:** write the call with the third argument, e.g. `rt_send_once('user:'||pid, jsonb_build_object('table','my_results','op',tg_op), 'my_results')`.

### S5 — should-fix: rollback steps only work in some windows
- **Evidence (reasoning from the plan's own steps):**
  - Rolling back A (re-create 092's `gallery_can_view`) after C makes the `session_photos: view` policy read a table that is gone
    or renamed, so **every** photo read errors. Valid only before C.
  - Reverting B after C brings back `galleryApi`'s `player_stats` read, so the gallery errors (S1) for everyone. The plan says
    accepting both message names makes A/B "order-independent"; that's true for the doorbell, not for the gallery read.
  - Renaming the tables back after C does not restore the dropped triggers or `unfinish_match` step 1; counters stay frozen and
    then wrong. Revoked grants must be re-granted too (`authenticated` has SELECT today).
- **Plan change:** label each rollback with when it applies ("A: only before C"; "B: only before C"; "C: rename back + run the saved
  function/trigger file + re-grant SELECT to authenticated; counters will miss writes made in between").

### S6 — should-fix: step D's script list is incomplete
- Missing: `scripts/neon/tests/security-rls.sql` (B2), `scripts/neon/verify.sql:39`,
  `supabase/maintenance/abandon-match.sql:14,85-100` (tells the operator to rebuild `player_cheer_stats`),
  `supabase/maintenance/swap-player-matches.sql:24` (comment), comments in `tests/leaderboard-celebration.spec.ts:7` and
  `tests/pair-leaderboard.spec.ts:8`.
- Checked and clean: `functions/{gallery,awards,seal,keepalive}`, `neon.ts`, `scripts/loadtest/`, `scripts/neon/transform.sql`,
  everything outside `badminton-v2/` except old docs/POCs.

### N1 — nit: the gallery Neon Function also depends on `gallery_can_view`
- `functions/gallery/index.ts:57-69` reads `session_photos` with the caller's token, so RLS (and `gallery_can_view`) decides which
  photos it signs links for. Equivalence is proven, so nothing changes, but add "open a photo through the Function" to the prod check.

### N2 — nit (owner question, not a bug): results-free sessions still count for the gallery
- Prod has 3 `complete` sessions with no results. The owner rule (2026-11-23) says such a session "is ignored everywhere". Both the
  old counter and the proposed rule count it as attendance for the gallery. The plan keeps parity, which is right for this change;
  worth one line so nobody later "fixes" it silently.

### N3 — nit: known difference in the new gallery rule, stated in full
- The plan mentions "registration deleted after finish → loses access". The reverse also holds: a registration added after the
  session finished grants access (the counter never counted it). Both measured as 0 today (0 of 106 differ).

### N4 — nit: `sessions_attended` itself is off for 3 players
- 3 of 82 prod rows differ from their count of complete-session registrations (all still ≥ 1, so the gate is unaffected).
  Another sign the counter has drifted; supports the removal.

---

## Doorbell coverage (old `player_stats` message vs proposed `my_results`)

| Event | Old message? | Proposed trigger covers? |
|---|---|---|
| Result insert (`finish_match`, client write) | yes, via counter upsert | yes (INSERT) |
| `admin_set_match_result` (DELETE + INSERT) | yes (INSERT path) | yes |
| Result UPDATE | no (counter trigger INSERT-only) | yes (superset, fine) |
| `unfinish_match` | yes (step 1 UPDATEs counters) | yes (its DELETE), matches row still exists then |
| Session becomes `complete` | yes (`sessions_attended` upsert for every registrant) | yes, if the condition copies `OLD.status IS DISTINCT FROM 'complete' AND NEW.status = 'complete'` |
| Session reopened | no reopen function exists (`pg_proc` search for reopen/uncomplete: none) | n/a |
| Session deleted with results | no | must be a no-op without error (S3) |

---

## Verified vs inferred
- **Verified (queries/files above):** all ✅/❌ rows in the claims table; trigger/function/policy/grant/FK lists; function bodies;
  `rt_send_once` semantics from its body; Kim's dev registrations; FK cascade paths; no service worker/version check; test file lines.
- **Inferred, not run:** that phase15's profile assertion is already unreliable (B1); that the cascaded delete would fail with a naive
  trigger (S3 — from FK/NOT NULL definitions and the fact that a deleted parent row is not visible inside the cascade); old tabs'
  gallery error after C (S1 — from code, not reproduced).

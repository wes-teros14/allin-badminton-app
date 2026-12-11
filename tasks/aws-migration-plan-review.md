# Review — AWS migration plan (`tasks/aws-migration-plan.md`, plan v2)

Reviewed 2026-12-11 by a separate session, adversarially, as the owner asked. Nothing built, no AWS touched, no writes anywhere.

**Method.** Catalog and function bodies were read on Neon `dev` only, using read-only transactions. The script is a scratch copy of
`scripts/neon/run-dev.mjs` with the same dev-host guard, changed to open `begin read only` and always roll back. AWS facts come
from docs.aws.amazon.com and the official Price List CSVs (`ap-southeast-1`, published 2026-11-19). Client facts come from grepping
`badminton-v2/src`, excluding tests. **Prod was not queried.** Every catalog finding below holds for dev. The plan says dev and
production schemas were identical on 2026-11-19, and later migrations went to both, but that is not re-verified here.

Severity: **blocker** = must change before building; **should fix** = change the plan before the affected phase; **nit** = minor.

Counts: **4 blockers, 9 should fix, 6 nits.**

---

## Blockers

### B1. Today's access rules are looser than the plan believes. Porting `pg_policies` "as is" would copy real holes, and the stated level rule breaks moderators.

Evidence (Neon dev):

- **Anyone signed out can read every profile column, including `level`, `email` and `role`.**
  - The `anonymous` role has table-level `SELECT` on `profiles`, and the policy `profiles: anon read` is `USING true`.
  - There are **no column-level grants** on any public table. The query on `information_schema.column_privileges`, minus table grants, returned 0 rows.
  - `session_registrations` is the same: `anonymous` has `SELECT` and `session_registrations: anon read` is `USING true`. That exposes `level`, `paid` and `payment_exempt`.
  - The anonymous token is compiled into the public bundle (`VITE_NEON_ANON_JWT`, `src/lib/supabase.ts:14`).
- **A signed-in player can very likely make themselves admin.**
  - `authenticated` has table-level `UPDATE` on `profiles`. `Users can update own profile` / `profiles: authenticated update own` check only `id = auth.uid()`.
  - There is no trigger on `profiles` (the trigger list has none), so nothing stops `PATCH profiles?id=eq.<me> {"role":"admin"}`.
  - The same applies to `INSERT`: the check is only `id = auth.uid()`, and the client picks `role` (`src/lib/ensureProfile.ts:36`).
- **Any signed-in player can un-finish any game.**
  - `unfinish_match` is `SECURITY DEFINER` with EXECUTE granted to `authenticated`, and its body has **no role check** (unlike `admin_set_match_result`, which checks for `role = 'admin'`).
  - `reverse_session_stats` is the same (SECURITY DEFINER, EXECUTE to `authenticated`, no check). The client never calls it; it appears only in `src/types/database.ts:881`.
- **Anyone signed out can add match results.** `match_results: kiosk insert` is `USING/CHECK true` for `anonymous`, and `anonymous` holds the `INSERT` grant. The stats trigger fires on each insert.
- **Dead rule:** `matches: kiosk update` (anonymous, `true`) is inert, because `anonymous` has no UPDATE grant on `matches`.
- **Levels are fetched for moderators today.**
  - The admin session page `/session/:id` admits moderators (`AdminRoute`). Its `CourtTabs` (`src/components/CourtTabs.tsx:271`) calls `useSessionLevels`, which reads `session_registrations.level` and `profiles.level` (`src/hooks/useSessionLevels.ts:23,30`) for the sub ranking.
  - Phase 4's test "levels hidden from everyone but the owner" would therefore break moderators' sub order.
  - Other readers of `level` are admin pages: `usePlayers.ts:37`, `useRoster.ts:85,132`, `useRegisteredPlayers.ts:36,58`, and `offlineBackupData.ts:50,68` (admin copy only).

Inference:

- The plan generates its policy checklist from `pg_policies` (plan l.112). That captures neither grants nor column exposure, and it treats the current rules as the intended ones. They are not.
- These holes are **probably live on prod right now.** That is unverified, but the schemas were identical on 2026-11-19. Prod needs its own owner decision, separate from the migration.

Fix:

- Before phase 4, write an explicit **intended** access matrix: table × column × role × operation.
  - The owner decides levels (admin only, or admin + moderator for sub ranking, or rank subs server-side), `email` (staff only?), kiosk insert (drop), and `unfinish_match` / `reverse_session_stats` (admin/moderator only, or not exposed).
- Test against that matrix, not against `pg_policies`.
- Server-side, `role`, `id` and `player_id` must never come from the request body.

### B2. Cut-over has no way to actually stop writes on the old app, and rollback is not realistic as written.

Evidence:

- Phase 9 step 1 says "stop writes on the old app" (plan l.144) but gives no mechanism.
- Players keep the site open on phones. A DNS switch reaches them only when their resolver's cached record expires.
- Rollback (l.149) is "copy back by hand" for up to 30 days. But the AWS schema will differ from Neon's:
  - DSQL has no `CREATE TYPE`, so the 3 enum columns change.
  - Arrays are "supported only during query runtime", so `sessions.sub_picks uuid[]` changes.
  - Source: https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-postgresql-compatibility-supported-data-types.html

Inference:

- Between the final copy (step 2) and the CNAME switch (step 5), and for as long as old DNS answers live, any open old tab writes to Neon production.
- Those writes are lost silently. Registrations and receipts can arrive at any hour, not only during sessions.
- A hand copy-back of days of data across two different schemas is error-prone.

Fix:

- Freeze Neon production at the database: revoke INSERT/UPDATE/DELETE from `anonymous` and `authenticated`, and EXECUTE on the 3 writing RPCs. This is exactly what was done to Supabase prod and is recorded in `tasks/todo.md` Phase 3.
- Ship a Vercel build that shows "moved, reload" **before** the final copy.
- Lower the TTL days ahead.
- Write the **reverse copy as a script** and test it in phase 8, or limit rollback to "before the first session on AWS".

### B3. Phase 8 "truncate + reload" cannot work on DSQL, and the copy limits are not planned.

Evidence (https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-postgresql-compatibility-unsupported-features.html, https://docs.aws.amazon.com/aurora-dsql/latest/userguide/CHAP_quotas.html):

- "Use `DELETE FROM table_name` instead of `TRUNCATE`."
- Write limits: 3,000 rows per transaction, 10 MiB per write transaction, 5 minutes per transaction.
- "DDL and DML operations require separate transactions", with 1 DDL statement per transaction.
- "Cascading actions count towards transaction modification limits."
- Dev has 25 `ON DELETE CASCADE` FKs and 9 `SET NULL` FKs.

Inference:

- The refresh (plan l.136) and the cut-over copy must batch in chunks under 3,000 rows, in FK order.
- The refresh is not atomic. A tester mid-refresh sees half-loaded data.
- A single "delete everything" will hit the row limit through cascades.
- The same limit applies to the app: an admin deleting a large session cascades through matches, results, cheers, registrations, receipts and photos in one transaction. One session is far below 3,000 today, but nothing enforces that.

Fix:

- Design the copy tool in phase 1: batched upserts plus per-table fingerprints.
- Use a maintenance flag in the API during refresh.
- Measure the largest session's cascade size.

### B4. The AWS test build can reach production by accident, and nothing in the plan guards against it.

Evidence:

- The client reads 8 `VITE_*` variables: `VITE_NEON_{ANON_JWT,AWARDS_URL,DATA_API_URL,GALLERY_URL,REALTIME_URL,SEAL_URL}` and `VITE_SUPABASE_{URL,ANON_KEY}` (grep of `src`).
- Storage calls go straight to Supabase in 5 files: `useSessionReceipts.ts:57,67,169,209`, `useRoster.ts:219`, `AdminView.tsx:90`, `ProfileView.tsx:182`, `SettingsView.tsx:58`, `useAnnouncerClips.ts:47,69`.
  - `dataRouter.ts` routes only `from/rpc/schema` and passes everything else to the Supabase client.
- Plan design choice 5 builds both backends from one branch with `VITE_BACKEND`.
- Phase 8's refresh script holds Neon production credentials in the same process as DSQL write credentials.

Inference:

- Any `VITE_NEON_*` or `VITE_SUPABASE_*` value left in the AWS build environment, or any storage call the adapter misses, sends test uploads or deletes to **Supabase prod** and calls to the prod `awards`/`gallery` Functions.
- One swapped argument in the refresh script deletes Neon production rows.

Fix:

- Have the AWS build fail if any `VITE_NEON_*` or `VITE_SUPABASE_*` is set, and add a test that greps the AWS bundle for `supabase.co` and `neon.tech` (every chunk, per lessons).
- Route `storage`, `auth` and `channel` through the adapter so nothing falls through to Supabase.
- Give the refresh script a **read-only Neon role** (or `default_transaction_read_only=on` in its connection string).
- Add a host guard like `run-dev.mjs` that refuses to write unless the target host is DSQL.

---

## Should fix

### S1. Identity: the client also uses the user id as a profile id. Link by Google `sub`, not by email.

Evidence:

- The client takes `user.id` as the profile id: 61 occurrences of `user?.id`, `userData.user.id` and similar in 25 non-test files. Examples: inserts of `player_id`, `.eq('player_id', user.id)`, and `ensureProfile.ts:18`.
- Server rules use `auth.uid()` in 40+ policy predicates (dump above).
- Cognito ID token: `identities` carries `userId` ("the user's unique ID at the provider"), `providerName` and `providerType`.
  - Source: https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-the-id-token.html
- Federated email: "By default, mapped email addresses are unverified". On the Google page: "If you don't map `email_verified`, Amazon Cognito treats the email as unverified."
  - Sources: https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-specifying-attribute-mapping.html, https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-social-idp-google.html
- Supabase `auth.identities.provider_id` is "the user's OAuth account ID" (https://supabase.com/docs/guides/auth/identities).

Inference:

- The plan only says "server-side uses `profile_id`" (l.59–61). The auth adapter must expose the **profile id** as `user.id` (for example from `/api/me`), or every own-row query breaks.
- Better link key: export `auth.identities (provider='google') → (provider_id, user_id)` from Supabase prod once, and match it to Cognito `identities[0].userId`. That is exact, and it removes the email risks:
  - a changed Google email;
  - case differences;
  - profiles whose email was edited;
  - the plan's own risk at l.160.
- Use email only as a fallback, and only when `email_verified` is mapped and true.
- Never auto-link to a staff profile by email; staff link by exact `provider_id`.
- Profile creation must move server-side. Today `ensureProfile` inserts from the client with a client-chosen `role` (see B1).
- The shared guest Google login (`is_guest`) links like anyone else, by its `provider_id`.

### S2. Concurrency guards silently stop working on DSQL.

Evidence:

- From https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-concurrency-control.html:
  - Isolation is "fixed at PostgreSQL `Repeatable Read`".
  - Write-write conflicts are detected.
  - Reads take part only through `SELECT … FOR UPDATE`, which DSQL "adjudicates … as if the transaction writes to them".
  - Errors are SQLSTATE 40001, with `OC000` for data and `OC001` for schema.
- Advisory locks are not documented as supported.
- `check_registration_limit` counts and then inserts.
- `session_photos_guard` uses `pg_advisory_xact_lock` and then counts to 5.

Inference:

- Two people registering for the last slot both succeed, and no 40001 is raised. The retry wrapper (design choice 4) never fires.
- The race already exists under Postgres READ COMMITTED for registrations. Photos would newly lose their guard.

Fix: in each guarded write, first `SELECT … FOR UPDATE` one shared row (the `sessions` or `session_invitations` row). Retry on 40001 (both OC000 and OC001). Add a concurrent test to phase 8.

### S3. Design choice 1: keep supabase-js on the wire, and make writes explicit.

Evidence (grep of non-test `src`):

| Builder feature | Uses | Notes |
|---|---|---|
| `.select()` | 157 calls | 7 are `select('*')`; embeds include `sessions!inner(date, status)` (3), `match_results(...)` (3), and two levels deep: `matches!inner(session_id, sessions!inner(date, status))` |
| `.eq()` | 191 | |
| `.in()` | 41 | |
| `.order()` | 48 | |
| `.limit()` | 14 | |
| `.range()` | 5 | `seasonData.ts`, paging |
| `.single()` / `.maybeSingle()` | 16 / 39 | |
| `count: 'exact'` / `head: true` | 12 / 11 | |
| `.or()` | 2 | Interpolated `team1_player1_id.eq.${id},…` (`usePlayerSchedule.ts:160`, `usePlayerStats.ts:66`) |
| `.not('…', 'is', null)` | 2 | |
| `.is()` | 3 | |
| `.neq()` / `.gte()` / `.lt()` | 1 / 2 / 1 | |
| `.upsert()` | 3 | `announcer_clips`, `payment_notes`, `session_finance_notes` |
| `.update()` / `.insert()` / `.delete()` | 66 / 19 / 19 | |
| `.rpc()` | 6 call sites | 4 functions |

- Filters on embedded columns are used. Memory records that the Data API handles them "one and two levels deep", and `seasonData.ts` applies `gte`/`lt` to them.
- `singleObjectFetch.ts` exists because Neon broke `.single()`. The count comes from `Content-Range`.

Inference:

- "A small client that keeps the builder shape" (l.53) is extra work for no gain. `dataRouter.ts` does not implement a builder; it routes to postgrest-js.
- Keeping postgrest-js and having the Lambda parse the **PostgREST URL subset** listed above keeps more working unchanged: the types, `.single()`, `count`, the `singleObjectFetch` contract, and the Playwright stubs keyed on `**/rest/v1/**`.
- On access control, a generic compiler is safe for **reads** under these conditions:
  - deny by default;
  - per-role column allowlists, where `*` expands to the allowlist and is never the table;
  - each embedded table's row predicate applied inside the embed;
  - `count`/`head` computed on the filtered set;
  - `.or()` parsed with a strict grammar into parameters.
- It is weaker for **writes**: about 107 write sites, each with its own business rule (paid flags, receipts while unpaid, session status windows).
- Recommendation: a generic read compiler plus **hand-written write endpoints per action**. The trigger side effects (phase 5) live in those write endpoints anyway.
- One more thing to keep: `count: 'exact'` with `head: true` must return the count without rows.

### S4. Missing from the inventory: the `announcer-clips` bucket, the `gallery` Function, and the awards Function's data client.

Evidence:

- `ANNOUNCER_BUCKET = 'announcer-clips'` (`src/hooks/useAnnouncerClips.ts:6`). It is public, read by the signed-out live board, and cached on the tablet by URL (memory: "Court announcer").
- `badminton-v2/neon.ts` declares 4 Functions: `seal`, `gallery`, `keepalive`, `awards`. The plan's table (l.28–29) lists neither `gallery` nor `announcer-clips`.
- `awards` reuses app code through a swapped data client (`functions/awards/build.ts`) and reads `cheers` over `DATABASE_URL`.

Fix: add these to phase 7. Port the gallery signing window (`WINDOW_MS`, 3-day restamp, 7-day validity). Give `awards` a data path on AWS (in-process SQL with the same policy module, or the API with a service identity).

### S5. S3 presigned URLs from Lambda cannot keep the gallery's stable-URL design. Not every bucket should be private.

Evidence:

- S3 presigned URLs "Can't be valid for longer than the credentials themselves". A role-signed URL "expires when the role session expires, even if you specify a longer expiration time".
  - Source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html
- Lambda signs with role credentials.
- Plan l.28: "S3 private buckets + presigned URLs" for all files.

Inference:

- Gallery URLs would change every few hours, so phone caches miss. Memory notes the URL window is the main egress lever.
- Presigning every avatar on the leaderboard and the anonymous live board costs an API call per image and defeats caching.

Fix:

- Serve avatars, announcer clips and the payment QR as CloudFront paths to S3 through OAC (public, cacheable, as today).
- Serve receipts and gallery photos with **CloudFront signed URLs**, with a fixed window. Keep the key pair's private key in SSM Parameter Store SecureString, not Secrets Manager.
- Rewrite stored URLs (`profiles.avatar_url`, `payment_settings.qr_code_url`) on **every** refresh, not once.

### S6. CloudFront OAC in front of a Lambda function URL constrains the API shape.

Evidence (https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-lambda.html):

- For PUT/POST, "your users must compute the SHA256 of the body" and send it as `x-amz-content-sha256`.
- In the default mode, "CloudFront always signs all requests that it sends to the Lambda function URL".

Inference:

- `POST /api/query` and every write must send the body hash.
- The Cognito token must travel in a custom header, because the viewer `Authorization` header is not passed through when CloudFront signs.
- Decide this in phase 1, since it shapes the client adapter. The alternative is GET for reads, which also makes them cacheable.

### S7. Phase 5 ports counters nobody reads, and one of them already drifts.

Evidence:

- The client reads only `player_stats.sessions_attended` (`src/lib/galleryApi.ts:135`), plus `gallery_can_view` in SQL.
- `player_pair_stats`, `player_cheer_stats` and `player_stats.games_played/wins` are not read by any non-test `src` or `functions` file. `src/lib/seasonTally.ts:5` says it replaces them with counts from raw rows.
- `admin_set_match_result` runs `DELETE FROM match_results` without reversing stats, then inserts. `update_player_stats_on_result` fires on INSERT only. So each edit adds games and wins again.

Inference:

- The "must be identical" parity test (l.121) would force a port of that drift.
- Options:
  - port only `sessions_attended`, `notifications`, `payment_exempt` and the guards, and stop writing the unread counters;
  - or keep them, but compare what the screens show, not the counters.
- This removes most of `update_player_stats_on_result`, `update_cheer_stats_on_insert`, `reverse_session_stats`, and the stats half of `unfinish_match`.
- Owner decision: the counters may be kept for some future use.

### S8. DSQL now runs PL/pgSQL. Re-check the "rewrite all logic in Lambda" premise.

Evidence:

- "PL/pgSQL functions and procedures" and `LANGUAGE SQL` functions are supported (https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-plpgsql.html).
- Triggers are not: the migration guide says "Application-level logic instead of database triggers".
- `project_memory.md` says "DSQL has no triggers/PL/pgSQL".

Inference:

- The memory line is half wrong.
- The 4 RPC bodies (`unfinish_match`, `get_session_finance`, `admin_set_match_result`, `open_due_registrations`) might move nearly verbatim as functions the Lambda calls. That needs no `SECURITY DEFINER`/`auth.uid()`; the Lambda checks the role first.
- That is less port risk than rewriting them in TypeScript. Test it in the phase 1 spike.

### S9. Every player is signed out once at cut-over. Say so, and plan for it.

Evidence:

- Sessions live in Supabase's localStorage keys. Sign-in is `signInWithOAuth` in `App.tsx:18`, `HomeView.tsx:127` and `useRegistration.ts:102`.
- Cognito's hosted sign-in uses a different domain, which the plan notes (l.159).

Inference:

- After the switch, nobody has a Cognito session, so every player taps "Sign in with Google" once and may see a new consent screen.
- This is not re-registration, so it stays within the constraint, but it needs an announcement.
- The kiosk tablet signs out too. Check that the announcer clips re-cache under their new URLs.

---

## Nits

- **N1.** `set_session_completed_at` is a dead function: no trigger uses it. `completed_at` is set by the client (`src/hooks/useSession.ts:390`). The function count of 29 is right, but list it as "not ported".
- **N2.** `open_due_registrations` is executable by `anonymous` (dev catalog). Keep that: signed-out visitors trigger it today via `openDueRegistrations`. Make it idempotent and rate-limited in Lambda.
- **N3.** AppSync Events API keys last "up to 365 days" (https://docs.aws.amazon.com/appsync/latest/eventapi/configure-event-api-auth.html). An anonymous `session/*` namespace on an API key will expire. Prefer the Lambda authorizer, which is "called before connection, publish, and subscription attempts" and receives the channel, with anonymous allowed on `session/*`. Otherwise, put rotation on the calendar.
- **N4.** AppSync Events has a 12-month free tier (250,000 updates and 600,000 connection-minutes; aws.amazon.com/appsync/pricing). The plan says "no free tier". That is conservative, so harmless.
- **N5.** Cognito's default feature plan for new pools is **Essentials** (aws.amazon.com/cognito/pricing). The 10,000 MAU free tier covers Lite and Essentials alike, and Google counts as a direct user, not a federated one. Still, pin the tier in CDK so it never drifts to Plus, which has no free tier.
- **N6.** No phase covers backups or monitoring. Add DSQL backup/PITR (PITR is $0.12/GB-month on the CSV, so ~$0) with one restore drill, and Lambda error alarms. Also, the phase 1 gate should include the identity-link proof (S1) and the OAC body-hash constraint (S6), since both shape the client adapter.

---

## Facts verified true

- **Inventory** (dev, `count(*)` queries 2026-12-11): 26 tables, 43 FKs, 67 policies, 16 triggers, 29 functions (23 PL/pgSQL, 6 SQL).
  - The trigger list matches plan l.39–46 exactly.
  - Column types: jsonb ×3 (`generator_presets.settings`, `live_messages.msg`, `sessions.generator_settings`); enum ×3 (`matches.status`, `sessions.status`, `sessions.shuttle_allocation_mode`); array ×1 (`sessions.sub_picks uuid[]`).
- **Client RPCs:** exactly 4 names (`unfinish_match`, `open_due_registrations`, `get_session_finance`, `admin_set_match_result`) across 6 call sites. `reverse_session_stats` is not called by the client.
- **DSQL support** (AWS docs):
  - Foreign keys are supported, including `CASCADE` and `SET NULL`.
  - `jsonb`/`json` are stored types (1 MiB limit, not indexable).
  - Partial and unique indexes are supported, so `matches_one_playing_per_court` and `notifications_award_once` are OK. So are CHECK constraints, sequences/IDENTITY and views.
  - Conflict error is SQLSTATE `40001` (`OC000` data, `OC001` schema).
  - IAM auth tokens last 15 minutes by default, 7 days maximum.
  - **Not supported:** enum (`CREATE TYPE`), stored arrays, triggers, temporary tables, `TRUNCATE`, RLS (not documented).
- **Prices** (Price List CSV, `ap-southeast-1`, 2026-11-19):
  - DSQL: $0.000009/DPU with the first 100k free; first 1 GB storage free, then $0.40/GB; PITR $0.12/GB-month.
  - AppSync Events: $1/M operations, $0.08/M connection-minutes.
  - Cognito: global free tier 0–10,000 MAU; Essentials $0.015/MAU above it.
  - CloudFront: first 1 TB and first 10M requests free each month.
  - The plan's cost table holds. CloudWatch Logs ingestion and VAT are still unverified.
- **Cognito federation:** the ID token has `email_verified` (with the `email` scope) and an `identities` claim carrying the IdP user id. `email_verified` is trustworthy only if mapped from Google; unmapped, Cognito treats the email as unverified.
- **Callback URLs:** must be HTTPS except localhost. A `https://dxxxx.cloudfront.net` callback is inferred to qualify (exact match).

Not verified: anything on Neon production or Supabase prod; whether the B1 holes are exploitable in practice (needs a rolled-back test like `scripts/neon/tests/gallery-rls.sql`, with owner approval); CloudWatch Logs ingestion allowance; VAT.

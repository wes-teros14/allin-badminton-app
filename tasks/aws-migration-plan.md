# AWS migration plan — All-In Badminton

Status: **decided: option C, serverless rewrite** (owner, 2026-12-11). **Plan v3**: v2 reviewed by a separate session
(`tasks/aws-migration-plan-review.md`: 4 blockers, 9 should-fix, 6 nits); all findings folded in below.
**Nothing built.** Five owner decisions are open (bottom of this file).
Decision visual: `docs/visual/decisions/decision-aws-architecture.html`.

## Goal and hard constraints

- Whole app on AWS (Lambda + Aurora DSQL + Cognito + AppSync Events + S3/CloudFront), ~$0.05–0.20/month.
- **Test on AWS while the current app stays live.** The AWS copy runs at its CloudFront address (`dxxxx.cloudfront.net`)
  until cut-over; `badmintontayo.mrkws.com` keeps pointing at Vercel until then.
- Players never re-register (they **do** sign in with Google once more at cut-over); the app behaves as before.
- Access follows an **intended access matrix** the owner approves (decision 1), not today's rules copied as-is.
- DNS stays on Spaceship (owner, 2026-12-11).

## Today → AWS

| Part | Today | AWS |
|---|---|---|
| Site | Vercel (`all-in-badminton-app`) | S3 + CloudFront |
| Sign-in | Supabase Auth, Google + PKCE | Cognito user pool (Essentials tier pinned in CDK), Google federation, hosted sign-in on `<prefix>.auth.ap-southeast-1.amazoncognito.com` |
| Data reads | Neon Data API (PostgREST) via `dataRouter.ts` | Same `postgrest-js` client; Lambda parses the PostgREST URL subset the app uses |
| Data writes | PostgREST + RLS | Hand-written Lambda endpoint per action |
| Database | Neon Postgres 18 | Aurora DSQL, IAM token auth (no passwords, no Secrets Manager) |
| Access rules | 67 RLS policies + table grants | Policy module in the Lambda, deny by default, from the intended matrix |
| DB logic | 16 triggers, 29 functions (23 PL/pgSQL) | Triggers → write endpoints. The 4 client RPCs try **as PL/pgSQL on DSQL** (supported), called after a Lambda role check |
| Live updates | Neon Realtime + `seal` Function | AppSync Events, Lambda authorizer (anonymous allowed on `session/*`) |
| Public files | Supabase `avatars`, `payment-qr`, `announcer-clips` (public) | S3 via CloudFront OAC, stable cacheable paths |
| Private files | Supabase receipts; Neon bucket + `gallery` Function | S3 via **CloudFront signed URLs** (fixed window; key in SSM SecureString) |
| Jobs | Neon Functions `awards`, `keepalive` | EventBridge Scheduler → Lambda `awards`; `keepalive` deleted |
| DNS | Spaceship CNAME → Vercel | Spaceship CNAME → CloudFront (only at cut-over) |
| Infra as code | `neon.ts` | AWS CDK (TypeScript), `badminton-v2/infra/` |

## Inventory (Neon `dev`, `count(*)` queries 2026-12-11; confirmed by the review)

- 26 tables, 43 FKs (25 `ON DELETE CASCADE`, 9 `SET NULL`), 67 policies, 0 views, 1 sequence (`live_messages_id_seq`).
- Types DSQL can't store: enum ×3 (`matches.status`, `sessions.status`, `sessions.shuttle_allocation_mode`) → `text` + CHECK;
  array ×1 (`sessions.sub_picks uuid[]`) → `jsonb` or a child table. `jsonb` ×3 is supported.
- 16 triggers: 7 live-broadcast `rt_*`; stats `update_player_stats_on_result`, `update_cheer_stats_on_insert`,
  `increment_sessions_attended_on_complete`; notifications `notify_cheer_received`, `notify_receipt_uploaded`; guards
  `check_registration_limit`, `session_photos_guard`; payment exempt `set_registration_payment_exempt`,
  `sync_payment_exempt_registrations`.
- Client RPCs (6 call sites): `unfinish_match`, `open_due_registrations`, `get_session_finance`, `admin_set_match_result`.
  Not called: `reverse_session_stats`; dead: `set_session_completed_at` (client sets `completed_at`).
- Client builder use (non-test `src`): select 157 (embeds up to 2 levels, `!inner`, filters on embedded columns), eq 191,
  in 41, order 48, limit 14, range 5, single 16 / maybeSingle 39, count exact 12 / head 11, or 2 (interpolated), not 2, is 3,
  neq/gte/lt 1/2/1, upsert 3, update 66, insert 19, delete 19.
- Client identity: `user.id` used as profile id in 61 places / 25 files; `auth.uid()` in 40+ policy predicates.
- Client env: 8 `VITE_*` (`VITE_NEON_{ANON_JWT,AWARDS_URL,DATA_API_URL,GALLERY_URL,REALTIME_URL,SEAL_URL}`,
  `VITE_SUPABASE_{URL,ANON_KEY}`). Direct Supabase storage calls in `useSessionReceipts.ts`, `useRoster.ts`, `AdminView.tsx`,
  `ProfileView.tsx`, `SettingsView.tsx`, `useAnnouncerClips.ts`.

## Security holes found in today's app (Neon `dev`; production not checked — decision 5)

Confirmed by catalog query (rule definitions; not exploited):
- Signed-out role reads **every `profiles` column** (`level`, `email`, `role`): policy `profiles: anon read` = `true`, table SELECT
  grant, no column grants. Same for `session_registrations` (`level`, `paid`, `payment_exempt`). The anonymous token is in the
  public bundle.
- A signed-in player can update their own profile with **no column limit**, so `role` too (policies check only `id = auth.uid()`).
- `unfinish_match` and `reverse_session_stats`: SECURITY DEFINER, EXECUTE to `authenticated`, **no role check**.
- Signed-out role may insert `match_results` (`kiosk insert` = `true`).

## Design choices (inside C)

1. **Reads:** keep `postgrest-js` on the wire; the Lambda parses only the PostgREST subset in the inventory. Deny by default;
   per-role column allowlists (`*` expands to the allowlist); each embed gets its own row predicate; `count`/`head` on the
   filtered set; `.or()` parsed by a strict grammar into parameters. Keeps types, `.single()`, `singleObjectFetch`, and the
   Playwright `**/rest/v1/**` stubs working.
2. **Writes:** one hand-written endpoint per action (~107 write sites grouped by action). `role`, `id`, `player_id` never come
   from the request body. Trigger side effects live inside these endpoints, same transaction; live publishes after commit.
3. **Identity:** link by Google's account id, not email. Export Supabase prod `auth.identities (provider='google')`
   `provider_id → user_id` once; match to Cognito ID-token `identities[0].userId`. Email fallback only with `email_verified`
   mapped from Google and true; staff profiles link only by exact id. Table `user_identities(cognito_sub, profile_id)`.
   The auth adapter exposes the **profile id** as `user.id` (via `/api/me`). Profile creation moves server-side.
4. **Concurrency (DSQL = Repeatable Read, write-write conflicts only):** guarded writes (registration limit, 5-photo limit)
   first `SELECT … FOR UPDATE` the shared `sessions` row; retry SQLSTATE `40001` (`OC000`, `OC001`), bounded, jittered.
5. **Two builds from one branch:** `VITE_BACKEND=aws|neon`. The AWS build **fails** if any `VITE_NEON_*`/`VITE_SUPABASE_*` is
   set; a test greps every chunk of the AWS bundle for `supabase.co` and `neon.tech`. `storage`, `auth`, `channel` all go
   through the adapter — nothing falls through to Supabase.
6. **CloudFront → Lambda function URL with OAC:** POST/PUT must send `x-amz-content-sha256` (body hash); the Cognito token
   travels in a custom header. Reads as GET (cacheable). Confirm in phase 1.
7. **Deploys:** GitHub Actions with an OIDC role (no long-lived keys), `cdk deploy` on push to `aws-migration`.

## Phases

### Phase 0 — new personal AWS account (owner)

Claude does not create the account or type passwords/card/MFA codes.
1. New email; standalone account — never join an AWS Organization.
2. **Paid plan**; assume no sign-up credits (only for people who never had an AWS account).
3. Root MFA; daily work via IAM Identity Center user with MFA; `aws configure sso` on this PC.
4. Budgets alarm $1 and $5, Cost Anomaly Detection, Free Tier alerts.
5. Region `ap-southeast-1`; `us-east-1` only for the CloudFront certificate at cut-over.
6. Report the account ID; record it in `project_memory.md`.

### Phase 1 — spike, go/no-go

- DSQL cluster; load the schema (enum → text + CHECK, array → jsonb), one DDL per transaction; log every failure.
- **Copy tool:** Neon → DSQL with batched upserts (< 3,000 rows and < 10 MiB per transaction, FK order) and per-table
  fingerprints. Reads Neon through a **read-only** role / `default_transaction_read_only=on`; refuses to write unless the
  target host is DSQL.
- Load the 4 RPCs as PL/pgSQL on DSQL; run them.
- Throwaway Lambda behind CloudFront OAC: matches-list read (PostgREST subset) + "finish a game" write endpoint.
- Prove identity linking with one real Google account (Supabase `provider_id` = Cognito `identities[0].userId`).
- Measure: DPU per call, latency from Manila, cold start, largest session's cascade size.
- **Gate:** schema + RPCs load; projected DPU < 50k/month; p95 warm < 300 ms; identity match proven; OAC body hash works
  from the browser. Fail → stop and report; option D remains.

### Phase 2 — foundation (CDK)

- Stacks: `site`, `auth`, `data`, `live`, `files`, `jobs`, `ops` (budgets, log retention 14 days, Lambda error alarms,
  DSQL backup/PITR).

### Phase 3 — sign-in

- Owner adds `https://<prefix>.auth.ap-southeast-1.amazoncognito.com/oauth2/idpresponse` to the Google OAuth client and checks
  the consent screen is "In production". Map Google `email_verified` in Cognito.
- Callback URLs: CloudFront address, `localhost`; `badmintontayo.mrkws.com` added at cut-over.
- Frontend auth adapter behind `AuthContext`; `/api/me` returns the profile. Dev pool with password test users replaces Dev Login.

### Phase 4 — data API + access rules

- Owner approves the **intended access matrix** (table × column × role × operation) — decision 1.
- Read compiler + write endpoints; tests per matrix cell, allowed and denied, for anonymous / player / moderator / admin.

### Phase 5 — logic (former triggers)

- Port live broadcasts (publish after commit), notifications, guards (with `FOR UPDATE`), payment exempt, `sessions_attended`.
- Unread counters (`player_stats.games_played/wins`, `player_pair_stats`, `player_cheer_stats`): decision 3.
- **Parity:** replay one real session on Neon `dev` and AWS; compare what the screens show (leaderboards, stats pages,
  finance, notifications), not counters that already drift (`admin_set_match_result` re-adds games/wins on each edit).

### Phase 6 — live updates

- AppSync Events, Lambda authorizer: `session/<id>` anyone (incl. anonymous live board), `user/<profile_id>` owner only.
  No API keys (they expire within 365 days). Adapter behind `useLiveChannel`; polling fallback unchanged.

### Phase 7 — files and jobs

- Buckets: public (avatars, payment-qr, announcer-clips) via CloudFront OAC; private (receipts, gallery) via CloudFront signed
  URLs, porting the gallery window (`WINDOW_MS`, 3-day restamp, 7-day validity).
- Copy all files read-only from Supabase/Neon; rewrite stored URLs (`profiles.avatar_url`, `payment_settings.qr_code_url`, …)
  on **every** refresh.
- `awards` on EventBridge Scheduler (19:00 UTC) with an in-process data path using the same policy module.

### Phase 8 — test while the old app is live

- Refresh = copy tool (phase 1) with an API maintenance flag on while it runs. Test writes on AWS are thrown away.
- Owner tests at the CloudFront address; Playwright e2e against AWS; adapted `scripts/loadtest/session-sim-neon.mjs`
  (20 phones × 15 min) plus concurrent "last registration slot" and "6th photo" tests.
- Test the reverse copy script (AWS → Neon) if rollback past the first AWS session is wanted (decision 4).
- Bill check after a full simulated session.

### Phase 9 — cut-over (between sessions)

1. Days before: lower the Spaceship TTL; announce "sign in with Google once more on <date>".
2. Ship a Vercel build that shows "The app has moved — reload" **before** the final copy.
3. Freeze Neon production at the database: revoke INSERT/UPDATE/DELETE from `anonymous`/`authenticated` and EXECUTE on the
   writing RPCs (same method as the Supabase freeze, `tasks/todo.md` Phase 3).
4. Final copy Neon → DSQL; fingerprints per table must match. Copy changed files.
5. CloudFront alternate domain + ACM cert (validation CNAME at Spaceship); Cognito callback; switch the CNAME.
6. Rollback: CNAME back + unfreeze Neon. Without the reverse copy script, rollback is only clean **before the first session
   on AWS** (decision 4).
7. Keep Neon, Supabase, Vercel untouched 30 days; then the owner retires them.

## Risks

- Access matrix wrong → data leak or broken moderator screens. Mitigation: owner-approved matrix, test per cell.
- Old tabs writing after the final copy. Mitigation: phase 9 steps 2–3.
- Test build reaching production. Mitigation: design choice 5, read-only copy role, host guard.
- DSQL limits (3,000 rows/txn incl. cascades, no TRUNCATE). Mitigation: batched copy tool; measure cascade size.
- Concurrency guards silently failing. Mitigation: design choice 4 + concurrent tests.
- Everyone signs in once at cut-over; kiosk tablet too (re-cache announcer clips under new URLs).
- Effort is large; correctness risk sits in phases 4–5.

## Cost (official price list, Singapore; rechecked 2026-12-11, review confirmed)

| Item | Use/month | Price | Est. |
|---|---|---|---|
| DSQL compute | 3k–6k DPU (phase 1 measures it) | first 100k free, then $9/M | $0 |
| DSQL storage | 24 MB | first 1 GB free, then $0.40/GB; PITR $0.12/GB | $0 |
| AppSync Events | ~tens of k ops; ~15k conn-min | $1/M ops; $0.08/M conn-min (12-month free tier for new accounts) | ~$0.05 |
| Cognito | ~30 MAU | first 10,000 MAU free (Lite/Essentials; Google = direct user) | $0 |
| CloudFront | ≪ 1 TB, ≪ 10M requests | first 1 TB and 10M requests free | $0 |
| Lambda, EventBridge, S3 | far below allowances | free tiers | ~$0–0.02 |
| CloudWatch Logs | ~tens of MB | $0.03/GB-mo storage; ingestion allowance unverified | <$0.05 |
| **Total** | | | **~$0.05–0.20** (+ VAT, unverified) |

Avoid: Secrets Manager ($0.40/secret), Route 53 zone ($0.50), NAT gateway / Lambda in a VPC, customer-managed KMS keys,
public IPv4, Cognito Plus tier.

Rejected options: A RDS + PostgREST ~$36/month; B Aurora Serverless v2 ~$25–30/month; D front door only.

## Open owner decisions

1. **Access matrix:** who sees levels (admin only / admin + moderator for sub ranking / subs ranked server-side so nobody else
   sees levels), who sees `email`, keep or drop signed-out `match_results` insert (kiosk), who may run `unfinish_match`.
2. **Fix today's holes on the live app now** (separate from the migration)? Needs a production change.
3. **Unread counters:** stop writing them on AWS, or port them.
4. **Rollback reach:** only before the first AWS session, or build + test a reverse copy script.
5. **OK to run read-only catalog queries on Neon production** to confirm the holes exist there.

## Unverified

- CloudWatch Logs ingestion free allowance; VAT.
- Holes on Neon production (dev only so far).
- OAC body-hash flow from the browser; Supabase `provider_id` = Cognito `identities[0].userId` for the same Google account.

## Sources

- AWS Price List CSVs, `ap-southeast-1`: AuroraDSQL, AWSAppSync, AWSLambda, AmazonCloudWatch, AWSSecretsManager, AmazonCognito,
  AWSEvents, AmazonCloudFront, AmazonRDS, AmazonECS, AmazonVPC, AWSELB, AmazonApiGateway; AmazonRoute53 (global).
- AWS docs (via review): DSQL unsupported features, supported data types, quotas, concurrency control, PL/pgSQL; Cognito ID token,
  attribute mapping, Google IdP; S3 presigned URLs; CloudFront OAC for Lambda; AppSync Events auth.
- AWS Free Tier FAQ; "Choosing an AWS Free Tier plan".

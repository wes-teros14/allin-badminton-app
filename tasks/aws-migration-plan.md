# AWS migration plan — All-In Badminton

Status: **draft, not decided** (2026-12-07). Nothing built. Today's stack (Vercel + Supabase Auth/Storage + Neon) costs $0.

## Goal

Run the whole app on AWS at the lowest cost, accepting a backend rewrite. Constraints carried over from the Neon move:
players never re-register; the app behaves as before; levels stay private.

## Options compared (official AWS price list, Singapore `ap-southeast-1`, effective 2026-11-01)

| Option | What runs all month | Est. cost/month | Rewrite |
|---|---|---|---|
| A. Lift and shift: RDS + PostgREST | RDS `db.t4g.micro` $0.025/h (~$18.25) + 20 GB gp3 $0.138/GB (~$2.76) + PostgREST on Fargate 0.25 vCPU/0.5 GB (~$11.25) + public IPv4 $0.005/h (~$3.65) + API Gateway HTTP API ($1.25/M) | **~$36** | Medium (auth, realtime, storage) |
| B. Aurora Serverless v2 + PostgREST | Aurora PG $0.20/ACU-h, 0.5 ACU × 100–150 awake h (~$10–15) + PostgREST (~$15) | **~$25–30** | Medium. Resume from pause takes up to 15 s; PostgREST's open LISTEN connection blocks pausing |
| **C. Serverless rewrite (recommended if migrating)** | Nothing idle: Lambda + Aurora DSQL + AppSync Events | **~$0–1** | **Large** (backend rewritten) |

Why the epiuseph-internal tools cost ~$2–4/month: they were built as option C from the start (Lambda + DSQL, no server).

## Option C architecture

| Part | Today | AWS | Price (Singapore) |
|---|---|---|---|
| Site | Vercel | S3 + CloudFront | CloudFront requests $0.009/10k; free allowance unverified |
| Sign-in (Google) | Supabase Auth | Cognito (Google federation) | $0 up to 10,000 MAU |
| API | Neon Data API (PostgREST) | Lambda (ARM) behind CloudFront | $0 within 1M requests + 400k GB-s/month; then $0.20/M |
| Database | Neon Postgres | Aurora DSQL | $0 for first 100k DPU + 1 GB/month; then $9/M DPU, $0.40/GB |
| Live updates | Neon Realtime + `seal` | AppSync Events | $1/M operations + $0.08/M connection-minutes (cents) |
| Photos | Supabase Storage | S3 (+ CloudFront) | cents |
| `awards`, `keepalive` jobs | Neon Functions | EventBridge Scheduler + Lambda | $0 for first 14M runs/month |
| DNS | current provider | unchanged | $0 |

All allowances above are permanent monthly ones (price-list tiers or AWS Always Free), not the $200 sign-up credits.

### DSQL usage estimate (from measured traffic, not memory)

- Source: prod edge logs, 24 h around the Nov 15 session (`tasks/todo.md`): 2,956 reads, ~207k rows, rows 100–500 B.
- Month ≈ 5 session days × (~4,700 req, ~330k rows) + 25 quiet days × (~300 req, ~20k rows) ≈ 31k requests, 2.2M rows.
- DPU (AWS documented examples: ~0.0000018 DPU/byte read; compute ≈ 1 DPU/s; ~0.05 DPU per small write):
  reads 2,400–3,600 + compute 300–1,500 + writes 250–1,000 ≈ **3,000–6,000 DPU/month** vs 100,000 free.
- Storage: DB is 24 MB vs 1 GB free.
- To confirm: run the heaviest query (matches list) on a test DSQL cluster and read its DPU in `EXPLAIN ANALYZE`.

## What must be rebuilt (DSQL has no triggers, no PL/pgSQL; RLS appears unsupported)

- **Database logic → Lambda code.** Migrations contain 22 `CREATE TRIGGER` and 39 `LANGUAGE plpgsql` statements (counts over all
  migration files; live objects are fewer): stats, cheer stats, attendance, live-update triggers, `admin_set_match_result`,
  `open_due_registrations`, finance RPCs.
- **Access rules → Lambda code.** 82 `CREATE POLICY` statements. Highest-risk part: one missed check leaks data (levels are
  admin-only, payment notes staff-only, etc.). Needs a test per rule.
- **~230 client call sites** move from the Supabase-style client (`dataRouter.ts`) to API calls. UI and pure logic stay.
- **Concurrency:** DSQL uses optimistic concurrency; conflicting transactions fail and must be retried (two phones finishing
  games at once). Unique index `matches_one_playing_per_court` still works.
- **Users:** Cognito assigns new `sub`s that cannot be set. Map by email to existing `profiles.id`; players sign in with Google
  once more, no re-registration.
- **Live updates:** rebuild `neonLiveChannel` on AppSync Events channels (`session:<id>`, `user:<id>` with owner-only auth).
- **Foreign keys:** AWS pages conflict (one says unsupported, others say added Aug 2026). Verify before designing cascades.

## Phases (outline)

1. **Prototype (go/no-go):** DSQL cluster with the schema minus triggers/functions; load a copy of prod; port the matches list and
   one session's writes; measure DPU and latency. Personal AWS account, paid plan, budget alarm.
2. **API layer:** Lambda handlers per resource with access rules in code; test suite for every former RLS policy.
3. **Logic:** port triggers/RPCs to explicit Lambda code paths; parity tests against Neon results.
4. **Auth:** Cognito pool + Google; email → `profiles.id` mapping; frontend sign-in swap.
5. **Live + storage + jobs:** AppSync Events, S3 photos (copy 117+ files), Scheduler for `awards`.
6. **Hosting + cut-over:** S3/CloudFront, DNS switch; Neon + Supabase kept frozen as rollback.

## Risks and catches

- AWS Free plan accounts close after 6 months / when credits run out → use the **Paid plan** from the start.
- Free allowances are **per AWS Organization**: use a separate personal account, **not** the `epiuseph-internal` org.
- Rewrite effort is large; correctness risk sits in access rules and stats.
- Expected (not measured): no 1.5 s Neon cold start (DSQL does not pause; Lambda cold start a few hundred ms).

## Open questions

- Why migrate: reliability, one platform, learning? (Cost alone does not justify it: today is $0.)
- Keep DNS where it is?
- DSQL foreign keys and RLS: confirm current support.

## Sources

- AWS Price List CSVs, `ap-southeast-1`: AmazonRDS, AmazonECS, AmazonVPC, AWSELB, AmazonApiGateway, AmazonCognito, AuroraDSQL,
  AWSAppSync, AWSLambda, AWSEvents, AmazonCloudFront (`pricing.us-east-1.amazonaws.com/offers/v1.0/aws/<Service>/current/ap-southeast-1/index.csv`).
- Aurora DSQL: billing-metering and EXPLAIN ANALYZE DPU docs; unsupported-features page.
- Aurora Serverless v2 scale-to-zero blog (resume ≤ 15 s; blockers).

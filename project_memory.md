# Project Memory — All-In Badminton

Last updated: 2026-12-26

Durable knowledge only. Transient status lives in `handoff.md`.

---

## What this is

- Web app for running weekly badminton sessions: registration, payments, match scheduling, live scoring, leaderboards, finance.
- Single operator/admin (repo owner) plus players who use it on phones. Mobile-first is the default assumption, not an afterthought — the player list views render inside `max-w-sm` (384 px).
- Standard session shape: **14 players, 14 matches, 4 games each** most of the time; the larger shape is **16 players, 20 matches, 5 each**. Never 15. Both divide exactly, so participation gap is 0 by construction and `fairnessWeight` is not what competes with rest spacing.
- Replaces an earlier single-file Python app, kept for reference at `old_badminton_web_app.py` and `old_app_references/`.

## Stack

- React + TypeScript, Vite 8, `react-router` (v7 style imports: `from 'react-router'`, not `react-router-dom`).
- Tailwind v4 — tokens declared as CSS variables in `badminton-v2/src/index.css` and mapped under `@theme inline`. A new brand token needs **both** the `--x` variable and a `--color-x: var(--x)` line, or the utility class won't exist.
- **Dark is switched off for everybody for now (owner, 2026-12-22); it comes back later, so never delete dark tokens or `ThemeToggle`.**
  One switch: `data-dark-theme="off"` on `<html>` in `index.html` (`"on"` = dark back). The pre-paint script and `ThemeContext`
  read it; `isDarkAvailable` hides the Theme row on My Profile. Stored `dark` choices are kept. The live board keeps its dark look.
- **The app has both themes; light is the default (owner, 2026-12-22; was dark).** An inline pre-paint script in `index.html` reads `localStorage['badminton-theme-v2']`; only a stored `dark` gives dark. The old key `badminton-theme` is ignored on purpose: the app wrote `dark` into it on every load, so nobody's real choice was known, and the new key moved everyone to light once. Only a tap on the toggle is stored now. The theme is per device, not on the profile row. `ThemeProvider` (`src/contexts/ThemeContext.tsx`) owns the state and is mounted above `<Routes>` in `App.tsx`, deliberately *not* inside `PlayerLayout` — `/live-board`, `/live-board/:sessionId` and `/register` never mount that layout.
- **Both token blocks now matter.** A token defined in one block but not the other silently resolves to the wrong theme's value. `.live-board-dark` had exactly this bug latent: it uses `text-muted-foreground` but never defined `--muted-foreground`, which worked only while `<html>` was always dark. It now carries its own. `--muted-surface`, `--success`, `--primary-hover` and `--primary-pressed` have zero usages in `src/`, so their values cannot break anything.
- shadcn/ui in `src/components/ui`. Icons: `lucide-react`. Toasts: `sonner`; its theme is overridden in `index.css` (`[data-sonner-toast]`) — override every text slot, sonner hard-codes `[data-description]` to `#3f3f3f`.
- Supabase for auth (Google OAuth + PKCE), Postgres, Storage (receipts), and Realtime.
- Deployed on Vercel.

## Repo layout

- `badminton-v2/` — the actual app. Almost all work happens here.
- Repo root holds orchestration only: `CLAUDE.md`, `tasks/`, `specs/`, `_bmad/`, `_bmad-output/`, `graphify-out/`.
- **Two of several files are duplicated at both levels — the root copy is the live one:**
  - `tasks/lessons.md` (root) is the detailed, actively maintained log. `badminton-v2/tasks/lessons.md` is older and shorter.
  - `docs/` exists at both levels: `badminton-v2/docs/` (visual explainers etc.) and root `docs/` (`lessons.md` and `qa-log.html`, both named by `CLAUDE.md`).
- BMAD framework v6.2.0 in `_bmad/` (never edit directly); its output goes to `_bmad-output/`.
- Spec Kit features live in `specs/<nnn>-<slug>/`.
- `graphify-out/` holds a generated knowledge graph. Run `graphify update .` after code changes.

## Working conventions (carried over from the old CLAUDE.md, 2026-11-29)

- **Task files:** plans go in `tasks/todo.md`; lessons-learned and bug log in `tasks/lessons.md` (root copy is live). After every
  bug fixed or issue resolved (code or infrastructure: RLS, Realtime, migrations), add an entry there: symptom, root cause, fix.
  The short behavioural rules ("never X, I did Y") are a different file: `docs/lessons.md` (repo root; `CLAUDE.md` imports it).
- **Spec Kit pointer:** the old CLAUDE.md sent Claude to `specs/008-podium-celebration/plan.md` for the current plan. Unclear if
  that is still current (`specs/009-season-reset/` exists); check `specs/` rather than trusting it.
- **Scheduling by prompt:** use `npm run schedule -- ...` in `badminton-v2/` (usage in the header of `scripts/schedule/schedule.ts`):
  `sessions` → `show <session>` → `generate <session> [--set k=v] [--pin "A,B v C,D"] [--wish "a-b"]` → `save <session> --confirm`.
  Default target is Neon dev; `--prod` is the live site. **Always ask before any `save --prod`.** Connection strings are in
  `badminton-v2/.env.schedule` — never read it. Match the session by its exact name in `sessions` first.
- **graphify:** when `graphify-out/graph.json` exists, answer codebase questions with `graphify query "<q>"` (`path "<A>" "<B>"`
  for relationships, `explain "<concept>"` for one concept) before grepping. Use `graphify-out/wiki/index.md` for broad navigation;
  read `GRAPH_REPORT.md` only for architecture review. Run `graphify update .` after modifying code (AST-only, no API cost).
- **Q&A log:** explanations of how the code works go in `docs/qa-log.html` (topic-grouped, short, corrections in the amber
  callout). The rule itself still lives in `CLAUDE.md`.
- **POC and visual files:** POC HTML goes in `/temporary_files`; self-contained explainers go in `docs/visual/` (`badminton-v2/docs/visual/`).

## Environments

- Supabase dev project ref: `tsvetqzkullivprbjtli` (`npm run supabase:link:dev`).
- Supabase prod project ref: `ensdfitpeyreunihkqkh` (`npm run supabase:link:prod`).
- Production URL: **badmintontayo.mrkws.com**. The old `all-in-badminton-app.vercel.app` URL is superseded.
- **Vercel has THREE projects connected to this repo, and only one serves the domain (found 2026-10-08).**
  `all-in-badminton-app` serves `badmintontayo.mrkws.com` (its production bundle is byte-identical to the live
  site's). `allin-badminton-app` and `allin-badminton-app-ixv2` also build every push but serve nothing that
  matters (`all-in-badminton-app.vercel.app` itself now 404s). Each push to `main` triggers up to three production
  builds; check the **project name** in the Vercel header before promoting anything.
- **Never promote a Preview (dev) build to production.** Preview builds are compiled without the Supabase URL
  (no `supabase.co` string anywhere in the bundle), so the app cannot reach any database; only a build made
  from `main` with the Production env vars contains `ensdfitpeyreunihkqkh.supabase.co`. Promote only
  deployments labelled Production.
- **How to see what is actually live without Vercel access:** fetch the site's `index.html`, read the
  `assets/index-*.js` name and search the chunks for a string from the latest change; compare with the bundle
  name of a known deployment URL. GitHub's `/deployments` and `/commits/<sha>/status` APIs (repo is public) list
  every Vercel build with its project name and state. On 2026-10-08 `main` commit 2e9b347 had **zero**
  deployments in all three projects (no build was ever created), while its identical-tree `dev` commit 8bf0f63
  got previews. Cause of the missed build: unknown (Vercel never created it).
- Never read `.env`. If a value is needed, infer the variable name from config code or ask.
- **`.env` is the only home for secrets, and the repo is already set up for it.** `.env.example`
  documents `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`; Vite
  auto-loads `.env.development` for `npm run dev` and `.env.production` for `npm run build`;
  `.gitignore` has covered `badminton-v2/.env*` from the start.
- **`service_role` is for scripts only, never the app.** `scripts/seed-test-users.ts` reads
  `process.env.SUPABASE_SERVICE_ROLE_KEY`; the browser bundle only ever uses
  `import.meta.env.VITE_SUPABASE_ANON_KEY`. A `VITE_`-prefixed variable is compiled into client JS,
  so a service_role key must never carry that prefix.
- **Never pass a secret on a command line** — not as an inline `VAR=...` prefix, not as a flag. It is
  captured by shell history *and* by Claude Code's permission allowlist. Run the script that reads
  `.env` instead.
- **The local Supabase CLI link defaults to prod.**
  `badminton-v2/supabase/.temp/project-ref` reads `ensdfitpeyreunihkqkh` (prod) as of 2026-09-19, not
  the dev ref. Hand the user the exact
  `supabase login && supabase link --project-ref tsvetqzkullivprbjtli && supabase db push` sequence for
  migrations. Relink to dev before ever running `db push` by hand.
- **`badminton-v2/.env.prod` holds only `SUPABASE_ACCESS_TOKEN`** (a personal access token, account-wide;
  regenerated 2026-11-12 after the old one returned 401). There is **no prod service-role key** on this
  machine; `.env.development` has the dev one. A script can read prod with that token via the
  Management API (`POST api.supabase.com/v1/projects/<ref>/database/query`, runs as postgres) — keep it
  SELECT-only and read the token at runtime, never print it. The anon key returns 0 rows (RLS).
- **vite-node fills `import.meta.env` from the repo's `.env*` files (dev), not from `process.env`** set
  in the script. A "prod" script that imports `src/lib/supabase` silently talks to DEV — print the
  project ref first.
- **The Supabase MCP server does reach PROD, and that is a separate channel from the CLI.**
  `.mcp.json` points at `project_ref=ensdfitpeyreunihkqkh` (prod) and connects as the `postgres` role,
  so Claude *can* run arbitrary SQL — including writes — against production. Verified 2026-09-20 by
  abandoning two matches. Do not read the earlier CLI bullet as "Claude has no prod access": it has no
  *migration* path, but it has a full *SQL* path. Two consequences: confirm
  `get_project_url` before any statement, since nothing in the tool name says prod; and prefer the CLI
  migration route for anything schematic, because MCP writes leave no migration file behind.
  The header had to carry `Bearer ` before the `sbp_` token — a bare token returns HTTP 401.
- **Revised 2026-09-28: the MCP route *can* apply migrations to prod, and did** (082, via
  `apply_migration`, after a rollback-only trigger test in a `DO` block that ends in `RAISE`). It records
  a timestamp version (`20260928035840`), not `082`.
- **Revised 2026-10-04: the claude.ai Supabase connector reaches BOTH projects** (`list_projects`
  shows `badminton-v2-DEV` and `badminton-v2`), with `execute_sql`, `apply_migration`, `query_logs`
  (ClickHouse over edge/postgres/realtime/auth logs, 24 h window max) and `get_advisors`. It does not
  show the Reports charts (memory, swap, Disk IO budget) — those are dashboard-only. Apply to DEV first,
  then prod. 072 and 083 went to both this way.
- **Prod's migration history is out of sync with its schema.** `supabase_migrations.schema_migrations`
  on prod records only 001–050 (plus 082's timestamp), yet the schema has every object up to 081 —
  051–081 were applied outside `db push`. **Never run `db push` against prod**: it would try to re-run
  31 migrations. Dev's history state is unclear.
- **The CLI on this machine was found logged into a foreign account** (2026-09-28:
  `inkphantom123456@gmail.com`, seeing one unrelated inactive project), not the owner's. It cannot
  reach dev or prod; the user logs in themselves before any CLI migration.

## Capacity (Free plan) — read before adding polling or Realtime

- **Prod runs on the Supabase Free plan, NANO compute: 406.5 MB of RAM (the dashboard tooltip figure,
  not the 477 axis tick). The owner does not want to pay.**
  - The constraint is memory, not CPU or query time.
  - Programs hold ~520 MB: ~175 MB in RAM plus 230–370 MB in swap, which stays high all day, even
    before a session.
  - The 1.24–1.31 GB "memory commitment" is memory *promised* to programs, not memory used. The limit
    is 1.4 GB.
  - The DB is only 24 MB. The overhead is Supabase's own stack: 28 Postgres processes (PostgREST 11,
    Realtime 7, workers 7, other 3), and it doesn't grow with the number of phones.
  - The Free plan keeps only 1 day of metrics and 24 h of logs, so investigate the same day.
  - Visual: `docs/visual/prod-memory-explained.html`.
- **Disproved fixes (2026-11-15), don't re-propose:**
  - Restarting before a session: the dashboard restart is Postgres-only. Swap went 368 → 230 MB and
    refilled within ~1 h.
  - Restarting mid-session: the 16:09 restart caused 3 min down, then ~7 min of 30–137 s requests.
  - Lowering `shared_buffers`: only 15.6 MB of 224 MB is ever filled, and there are no huge pages.
- **2026-10-04 outage:** ~15:40–17:05 Manila the DB stalled (statement timeouts, Realtime "Too many
  database timeouts", gateway 522/524, no crash or restart) under ~2 req/s from ~12 phones. Half the
  requests were the court state's fixed 5 s poll. Full analysis: `docs/qa-log.html` and
  `tasks/lessons.md`.
- **Live updates use Realtime Broadcast (since 2026-11-15, migration 089).**
  - Triggers send a "changed" message to private topics:
    - `session:<id>` for matches, results, sessions, registrations and receipts;
    - `user:<id>` for notifications (with the row), player_stats and own registrations.
  - Access rules on `realtime.messages`:
    - anyone, including the logged-out board, may receive `session:*`;
    - only the owner may receive `user:<id>`;
    - no client can send.
  - The client shares one channel per topic per phone through `lib/liveChannel.ts`, using
    `useLiveChannel` / `listenLive`. Never call `supabase.channel()` directly for live updates.
  - Why: the Postgres Changes poll was 49% of DB time and the first query to stall. On DEV, a
    20-device simulation showed −48% DB time. On prod the poll stopped right after the deploy.
  - Realtime keeps polling ~10 min after the last Postgres Changes subscriber leaves.
  - The tables are still in the `supabase_realtime` publication. Removing them is an optional later
    step.
- **Polling policy (since 2026-10-04):** a poll beside a live channel is only a safety net.
  `useRealtime({ onPoll })` polls every 30 s while connected; while not, 5/10/20/30 s back-off (count survives
  the disconnected↔reconnecting flips), all ±20% jitter (`pollDelayFor`, since 2026-12-12; was a flat 5 s).
  Changes are coalesced (300 ms + ≤700 ms jitter). Failed reloads retry at 5/10/20/30 s; Neon reconnects back off
  5/10/20/30 s ±20%. Every live listener goes through `createCoalescedRunner` (cheers, roster too). A failed reload
  keeps the last good data; a failed first load shows an error, never the empty state. Don't add a fixed short
  interval anywhere.
- **Load test (Neon):** `scripts/loadtest/session-sim-neon.mjs` on a throwaway branch of `dev` (recipe 2026-12-12:
  `neon branches create --parent dev --expires-at …`; ES256 test key in a `public_read` bucket on that branch as its
  JWKS; `neon data-api create … --skip-auth-schema`; `neon realtime enable`; `neon env pull --service realtime
  --service postgres --file <scratch>` for the secret; delete the branch after). Phones follow the real screens;
  `--client current|fixed`, `--admin legacy|finish_match`. Results (git-ignored) in `scripts/loadtest/results/`.
  2026-12-12 baseline → after (20 phones, 15 min): 289 → 225 phone requests per finished game, 9.6 → 6.8 MB, 0 errors,
  340/340 updates. Don't run Neon admin ops (schema refresh, Data API changes) during a run: a 1-min stall at 10:27
  coincided with one. The older `session-sim.mjs` is the Supabase-era version.
- **Monitoring:** Supabase Observability → Custom reports → "Session health". It has the memory, CPU,
  Realtime-connection and request charts, plus the SQL snippet "Session health score". The snippet
  must use `extensions.pg_stat_statements`, schema-qualified, or it fails inside a report.
- **Remaining fixes if stalls continue:** a paid compute upgrade (owner has declined). The owner then
  chose (2026-11-16) to plan a move to Neon Free instead — see "Neon migration" below.

## Neon migration — LIVE since 2026-11-17

- **Goal:** more memory at $0. Owner's hard constraints: Free tiers only; the app works exactly as before;
  players never re-register. Plan and every gate result: `tasks/todo.md`; review:
  `tasks/neon-migration-review.md`; visual: `badminton-v2/docs/visual/supabase-to-neon-migration.html`.
- **Shape: H1 hybrid.** Postgres + Data API (PostgREST) + Realtime on Neon; Supabase keeps Auth (Google) and
  Storage (CDN). Rejected: full Neon Auth (polls every ≤274 s, so compute never sleeps: ~182 CU-h vs the 100 cap;
  GitHub neondatabase/neon#12909; no UUID-preserving import). Rejected: Cloudflare (not real Postgres/RLS/PostgREST).
- **Neon project** `lucky-heart-02739020` (org `org-jolly-pine-36146147`), aws-ap-southeast-1, **Postgres 18.7**
  (prod Supabase is 17.6; a 17 dump restores into 18 with no errors). `badminton-v2/.neon` links branch
  `production` (still empty); connection strings in `badminton-v2/.env.local` (gitignored).
  `wal_level=logical` (Realtime; permanent for the project).
- **Free limits (verified 2026-11-16):** 100 CU-h/project/month shared by all branches, 1 GB Postgres, 5 GB
  egress, scale-to-zero after 5 min. Functions have their own quota: 1M invocations and 10 active
  capacity-hours a month.
- **Measured — don't re-derive:**
  - **An open Realtime subscription does not keep compute awake** (parity slept with 2 channels connected and
    passes renewing); a write wakes it (~1.2 s) and open subscribers still get the change within ms. Compute is
    used only while real queries run.
  - **G1 passed (2026-11-17):** an idle branch with Data API + Realtime on slept ~24 h except for one 5-min wake
    caused by a project-level admin op. Neon admin ops (Data API create, Realtime enable) briefly start **every**
    branch's compute (~5 min each) — expect counters to move after setup work.
  - **Memory answered (load test 2026-11-17, 20 phones × 15 min on the prod copy):** RAM used peak 300 MB of 1,024 MB
    (≤ 29%), CPU ~10%, backends max 19 (Data API pool 9), 0 phone errors, 340/340 live updates. DB 12 MB fits in
    128 MB shared_buffers. Script: `scripts/loadtest/session-sim-neon.mjs` (needs a test key in the branch JWKS).
  - Cold first request ~1.5 s, then ~45 ms. Egress ≈ 0.5 GB/month (prod edge logs × measured row sizes).
  - Neon's Data API **ignores PostgREST's `.single()` contract** (200 null / first row) and **ignores
    `Prefer: max-affected`** (multi-row PATCH/DELETE commit). `src/lib/singleObjectFetch.ts` restores the read
    side; every `.single()` write must filter by primary key.
  - Neon's own `auth` schema (pg_session_jwt) is unusable with an external IdP → Data API is created with
    `--skip-auth-schema`; our `auth.uid()/role()/jwt()/email()` (Supabase bodies) are in `scripts/neon/pre.sql`.
  - A request with no token gets 401; logged-out clients send a long-lived anon JWT
    `{role: anonymous, aud: authenticated}` signed with a key in the merged JWKS.
  - Neon's Data API **caches JWKS keys by kid**: a new key under a kid it has seen fails with PGRST301
    "signature error". Never reuse a kid for a different key.
  - **A new table or function is invisible to the Data API until its schema cache is refreshed** ("Could not find the
    table … in the schema cache"; for an RPC: "Could not find the function public.x without parameters"). `NOTIFY pgrst, 'reload schema'` does nothing on Neon; run
    `neon data-api refresh-schema --project-id lucky-heart-02739020 --branch <dev|production> --database neondb`
    after every migration that adds a table or function (found 2026-11-24, migration 094; again 2026-12-05,
    migration 098 `admin_set_match_result`).
  - On Neon, FKs that point at users reference `public.profiles(id)` — there is no `auth.users` table.
  - `neon data-api update` can't change the JWKS URL (delete + create). `neon buckets create` needs
    `--access-level public_read`; `--access` is silently ignored and makes a private bucket.
  - The logged-out live board has no write path (only admins/moderators finish games, `CourtCard.tsx:29`).
- **Live since 2026-11-17 ~10:35 Manila:** the production site (Vercel Production env) uses Neon branch `production`
  (`br-polished-unit-aoa3nyat`, `ep-small-river-aox8dd9u`, pinned 0.25 CU) for data (Data API) and live updates
  (Realtime + `seal`); sign-in and file storage stay on Supabase prod. Vercel Production env holds `VITE_NEON_DATA_API_URL`,
  `VITE_NEON_ANON_JWT`, `VITE_NEON_REALTIME_URL`, `VITE_NEON_SEAL_URL`.
- **Dev on Neon since 2026-11-19:** local dev uses Neon branch `dev` (ex-`parity`: `br-gentle-wildflower-ao7c6whw`,
  `ep-blue-recipe-aodxyifb`, 0.25 CU, no expiry) for data + live updates; sign-in stays on **Supabase DEV**, so Dev Login
  works. It shares production's 100 CU-h/month (sleeps when idle). Its Data API trusts `parity-jwks/jwks.json`
  (DEV key + anon kids `neon-anon-parity-1/2`, `neon-anon-dev-1`); dev's 10-year anon token is in `.claude/launch.json`.
  Its `keepalive` pings **prod** (by design), so nothing keeps Supabase DEV awake — unpause it in the dashboard if
  Dev Login fails after a quiet week. Preview builds stay unswitched on purpose (owner, 2026-11-19: not needed); they have
  no Supabase URL compiled in, so they reach no database at all.
- **Schema changes are Neon-only (owner, 2026-11-19):** write the SQL once, run it on Neon `dev`, test, then on Neon
  `production` (production SQL still run or approved by the owner per change). Supabase DEV keeps only sign-in; Supabase
  prod is the frozen backup. `dev` and `production` schemas were identical on 2026-11-19 (catalog comparison).
- **Never pause Supabase prod** (owner paused it 2026-11-22, the site broke): sign-in, token refresh, avatars/receipts storage
  and `seal`'s sign-in check all need it; a paused project's domain doesn't resolve at all. Only the data is on Neon.
  Side effect seen on resume: auth-js signs a user out when a token refresh gets a non-retryable error (500/521);
  only 502/503/504/network errors are retried. On 2026-11-22 only the owner's open browser was signed out.
- **Session with no wins/cheers:** press Finish Session without finishing games — no `match_results` (no wins) and
  no completed matches (cheer prompts come only from `matches.status = 'complete'`). Completion still adds
  `sessions_attended` +1. A "1-1 Draw" is NOT no-win: it writes 2 results (+1 win, +2 games each).
- **Supabase prod app tables are FROZEN** (INSERT/UPDATE/DELETE revoked from anon/authenticated; `unfinish_match`,
  `reverse_session_stats` EXECUTE revoked) and kept as a backup (owner, no drop date). Never unfreeze unless rolling
  back (exact unfreeze SQL in `tasks/todo.md` Phase 3). Its pg_cron job still runs against the frozen copy — harmless.
- **Built (now active on the live site):**
  - `src/lib/supabase.ts` + `dataRouter.ts`: one `supabase` object; `from/rpc` go to Neon when
    `VITE_NEON_DATA_API_URL` + `VITE_NEON_ANON_JWT` are set, auth/storage stay on Supabase (owner chose this
    one-file router over rewriting ~230 call sites).
  - `src/lib/neonLiveChannel.ts` behind `useLiveChannel` (`VITE_NEON_REALTIME_URL` + `VITE_NEON_SEAL_URL`): a live
    query on `live_messages`; first result ignored, upserts only, renew 15 s early, backoff 5/10/20/30 s, a tab
    hidden > 60 s disconnects.
  - Neon Functions in `badminton-v2/neon.ts`: `seal` (60 s Realtime passes; `session:*` for anyone, `user:<id>`
    owner only — owner's choice) and `keepalive` (daily 19:00 UTC: pings Supabase `keepalive_ping()`,
    migration 091, so it never pauses; also rewrites the JWKS bucket file from Supabase's current keys), and
    `awards` (daily 19:00 UTC + Finish Session ping; see Decisions).
  - D1: scheduled registration opening via `open_due_registrations()`, called when a player loads sessions
    (`src/lib/openDueRegistrations.ts`), replacing hourly pg_cron. Owner kept the feature and rejected an
    hourly Function (~15–17 CU-h/month).
  - `badminton-v2/scripts/neon/` (`apply.mjs`, `pre/transform/grants/verify.sql`) builds the schema on a branch.
- **Owner key decisions:** JWKS in a `public_read` Neon bucket (not the Vercel site); refreshed daily by
  keepalive; the anonymous signing key is thrown away after signing; the anonymous token is valid 10 years.
- **Loading prod (rehearsal recipe):** the Supabase CLI dump is refused for this account (403) and Neon's import
  assistant doesn't support Supabase, so the **owner** runs `pg_dump -Fc --schema=public --no-owner --no-acl`
  through the IPv4 session pooler and types the password (Claude never sees it). Load order: `apply.mjs pre` →
  pg_restore pre-data, data → fill the shim `auth.users` from profiles → post-data (triggers are post-data, so
  the data load fires none) → transform, grants, verify. Check with per-table count + md5 fingerprints in UTC.
- **Supabase pause rule (G6):** Free projects pause after 7 days of low "user database activity"; whether
  Auth/Storage requests count is undocumented → the keepalive Function.
- **Tooling:** Neon CLI 9.5, signed in; project-level Neon skills + MCP (OAuth). Don't run `neon init -y` (it
  installs a duplicate user-level plugin). Deploy Functions with `neon config plan` first, then
  `neon deploy --branch <b> --no-env-pull --env <file>` (without `--no-env-pull` it rewrites `.env.local`).

## Access rules — security fixes (decided 2026-12-11, owner)

- Plan: `tasks/security-fixes-plan.md`; visual `docs/visual/decisions/decision-hide-levels-emails.html`.
- **Levels: admin only.** Moderators don't see levels either (owner, 2026-12-11), not even for sub ranking.
- **Emails: admin + own row. Paid/exempt: admin + moderators + own row** (moderators confirm payments on the finished-session
  roster and keep staff payment notes).
- Migrations 100 (write guard on `profiles`, staff check in `unfinish_match`, `reverse_session_stats` owner-only, kiosk
  rules dropped), 101 (read functions `admin_profiles`, `admin_session_levels`, `staff_session_payments`, `my_registrations`,
  `my_email`; additive), 102 (column REVOKE; only after the client using 101 is live). Tests:
  `scripts/neon/tests/security-rls.sql`, `security-read-rls.sql`.
- **"App caller" = `current_setting('role')` in (`anonymous`, `authenticated`)** — stays set inside SECURITY DEFINER code
  (checked on dev + through the Data API). Guards skip owner SQL (migrations, scripts, Neon Functions' own connections).
- **Live on production 2026-12-11** (100, 101, 102 + client `d7f8c3f`); rolled-back production test 36/36.
- **Supabase prod public tables: no access for `anon`/`authenticated`** except `authenticated` SELECT (id, role) on
  `profiles`, which the storage admin policies (announcer-clips, payment-qr, receipts) need. Script:
  `scripts/supabase/prod-close-public-reads.sql`. Supabase's copy of roles is frozen at 2026-11-17: a role change made
  on Neon doesn't reach the storage admin checks.
- Column privileges bind inside RLS policy subqueries and SECURITY INVOKER functions: anything that reads a hidden column
  as the caller must go through a SECURITY DEFINER helper (`own_registration_unpaid`, `get_session_finance`).
- Mechanism **A**: column-level SELECT grants for `anonymous`/`authenticated` on `profiles` and `session_registrations`, plus
  SECURITY DEFINER functions with a role check for admin reads and own-row reads. Rejected: B separate private tables
  (every write, trigger, receipt rule and finance report changes); C staff DB role via a Supabase sign-in hook (Supabase's role
  copy is frozen; 1 h lag; thrown away by an AWS move).

## AWS migration — decided: option C, serverless rewrite (owner, 2026-12-11)

- **Parked 2026-12-11 (owner)** in favour of fixing access-rule holes first (`tasks/security-fixes-plan.md`). Plan v3 +
  review stay in `tasks/`.
- Why C: owner wants the whole app on one platform (AWS) at ~$0; rejected A (RDS ~$36/mo), B (Aurora SLv2 ~$25–30/mo, 15 s
  wake), D (front door only, keeps Neon). Decision visual: `docs/visual/decisions/decision-aws-architecture.html`.
- Owner constraints: test on the CloudFront address while the current app stays live; Google sign-in must keep working
  (Cognito + Google federation); DNS stays on Spaceship (`launch1/2.spaceship.net`), CNAME switched only at cut-over.
- New personal AWS account on a new email (the old email holds `epiuseph-internal`). Paid plan; assume no sign-up credits.
- Plan and every figure: `tasks/aws-migration-plan.md`. Prices from the official Price List CSVs (Singapore), never memory.
- As-is (PostgREST needs a server): RDS + Fargate ~$36/month; Aurora Serverless v2 + Fargate ~$25–30 (Aurora $0.20/ACU-h,
  resume up to 15 s, PostgREST's LISTEN connection blocks pausing). Rejected on cost vs today's $0.
- Only cheap shape: Lambda + Aurora DSQL + Cognito + AppSync Events ≈ $0–1/month (DSQL est. 3,000–6,000 DPU/month vs 100k
  free, from measured Nov 15 traffic). Needs a backend rewrite: DSQL has no triggers, enums, stored arrays, TRUNCATE or RLS (AWS docs, 2026-12-11) but
  **does** run PL/pgSQL functions; access rules move to Lambda code. Max 3,000 changed rows per transaction (cascades count).
- Never inside the `epiuseph-internal` org (free allowances are per org; joining an org ends Free Tier credits).
- Shuttle inventory (`shuttle_batches`) starts 2026-05-08; nothing from 2025 was ever entered.

## Branching and commits

- Flow is `<nnn>-<feature-slug>` → `dev` → `main`. Feature branches are cut from `dev`.
- **Scan `.claude/settings*.json` before ever staging one.** The allowlist records whole shell
  commands verbatim, so any secret pasted into a command is captured there. `settings.local.json` is
  gitignored for this reason; `settings.json` (hooks only) is tracked.
- Merges into `main` are **non-fast-forward** with the message form:
  `Merge branch 'dev' into main — <short summary>`
- Commits use conventional prefixes with a scope: `feat(leaderboard):`, `fix(sessions):`, `refactor(leaderboard):`.
- Only the feature's own files get committed. Local `.claude/settings*.json` and in-progress `CLAUDE.md` edits are left out deliberately.

## Roles and access
- `Role = 'admin' | 'moderator' | 'player' | null`, read from `profiles.role` by `AuthContext`.
- `AdminRoute` (`badminton-v2/src/App.tsx:10`) admits **admin and moderator**; everything else redirects to `/`.
- Some features are admin-only and exclude moderators (receipt viewing in `RosterPanel`, the admin pages in `BottomTabBar`'s Admin sheet). Check which of the two rules a feature needs before copying either.
- Convention for an inline check is `const isAdmin = role === 'admin' || role === 'moderator'` — written out, no shared helper. Don't introduce one without a reason.
- **Session delete:** only admins and moderators (`sessions: staff delete`, migration 090, 2026-11-16). Prod had a
  hand-made `sessions: admin delete` USING (true) letting any signed-in player delete sessions. Still open by design:
  `match_results: kiosk insert` lets logged-out callers add results; the app never uses it (owner: decide later).

## Routing gotcha

- `/sessions` (**plural**) is the player-facing list; `/sessions/:id` is the player detail view.
- `/session/:id` (**singular**) is the admin session management page.
- The near-identical paths are easy to mix up; always check plurality before linking.
- **Never compare a path with a bare `startsWith`.** `'/sessions'.startsWith('/session')` is true, so
  the nav bar underlined Admin on the player's own session list for as long as that clause existed.
  `isUnder(pathname, base)` in `src/lib/navMatch.ts` is the only matcher to use — it accepts `base`
  itself or anything under `base + '/'`, so a match can only end on a segment boundary. All eight
  `BottomTabBar` tabs go through it, not just the one that broke.

## Session lifecycle

- `session_status` enum, `sessions.status NOT NULL DEFAULT 'setup'` (`supabase/migrations/002_create_sessions.sql:21`).
- Order: `setup` → `registration_open` → `registration_closed` → `schedule_locked` → `in_progress` → `complete`.
- `usePlayerSessions` builds `/sessions` from a **union of two queries**, not one: every session with status `registration_open` or `registration_closed` (regardless of registration), plus every session the player holds a registration for (any status). **Staff (admin + moderator) get every session except `setup`** via `{ allSessions: isAdmin }` in `MySessionsView` (2026-11-29) — the owner runs nights without playing, so a skipped night (Nov 22 Xmas Party) was on `/admin` but not their `/sessions`. `setup` drafts stay off because this page files any non-active status under Past Sessions; they appear only on `/admin`.
- Creating a session from `AdminView` does not register the creator, so brand-new sessions are invisible on `/sessions` until registration opens.
- **`complete` is labelled *Finished* and is reached by *Finish Session* on the Live page (2026-09-18).** It still
  means "the night counts": stats committed, leaderboards fed, celebrations fired, `sessions_attended` +1 (migration
  030). Terminal, no path back — that is what keeps attendance from counting twice. The Live page had no close button
  before; the only exit was a one-tap red *Close* on the `/admin` card that jumped straight to Past.
- **Filed-away is a column, not a status: `sessions.closed_at` (migration 080).** Set by the two-tap *Close* on the
  `/admin` card, it does nothing but move the session to Past — `AdminView` splits active/past on it, and
  `MySessionsView.isUpcomingForPlayer` keeps a finished-not-closed session in *Upcoming* (teal *Finished* pill) so an
  unpaid amount stays in front of the player. Rejected: a seventh enum value after `complete`, because every
  "counts" read filter (`boardEligibility`, `leaderboardData`, `useFinanceSessions`, the finance RPC) tests
  `status = 'complete'` and would all have needed `IN (...)`. Also rejected: a stage *between* Live and Done that
  commits stats early — a back-step from it to Live would double-count attendance unless a decrement trigger shipped
  with it. `useSession.reopenSession` clears `closed_at` but has no UI yet. The stepper's *Closed* dot is display only.
- **Session details are editable at every stage after Setup (2026-11-02)** via `EditSessionDialog` (admins only).
  Rules: court count locks once Live (games are on courts); price warns when anyone has paid (finance revenue is
  `paid count × price`, so it re-prices collected money); date warns on a finished session (reorders streaks).
  Scheduled registration open stays Setup-only.
- **Absent registered player, finished session:** attendance comes from `session_registrations` at finish
  (trigger `increment_sessions_attended_on_complete`), and streaks / board eligibility read registrations of
  finished sessions too. Only deleting the registration fully excludes them — which also drops their paid
  revenue and cascades their `session_receipts` rows (receipt image stays in storage). Done for Jey on Nov 1.
- **One playing game per court (2026-12-05, migration 098).** Court screens key the current game by court
  (`currentByCourt.set`), so a 2nd playing game on a court, a playing game with no court, or a court beyond
  `court_count` vanishes from every screen ("floating" games; owner hit it Nov 29 tapping phone + table at once).
  Fix: unique index `matches_one_playing_per_court` (refuses with `23505`, read by `src/lib/courtGuard.ts`);
  `startSession` claims `schedule_locked → in_progress` first and only the winner promotes; every promote checks
  `status = 'queued'`; `swapCourts` rollback fixed. Never rely on the UI alone to keep courts unique.
- **Confirm steps are two taps on the same button (owner, 2026-12-24: "go with app theme"),** e.g. "Confirm Start? (tap again)", red, 5 s.
  Rejected: an "Are you sure?" dialog. `StartSessionButton.tsx` also ignores a second tap in the first 600 ms (a double tap must not start).
- **A form that closes must not move the buttons below it.** On the locked schedule, Start Session jumped under the finger after Save, and a
  second tap started the session. The list keeps its height (`lockedListMinHeight`) with `overflow-anchor: none`; the blank space left is on purpose.
- **Open play sessions (owner, 2026-12-23; migration 110).** A session with no match schedule, kept in the app for finance,
  payments and photos. `sessions.open_play`, default false; two triggers keep games out of it. Set by a discreet checkbox, last field
  in Setup and Edit (owner: rare, so no big switch), until the schedule locks. Start goes registration closed → Live. Player cards show
  **no** label (owner: "no need"); admin screens show grey "Open play". `fetchAttendance` includes it (`openPlay: true`),
  `fetchCompletedSessions` does not. **Migration 110 must be on a database before the client that selects `open_play`.**
  Live on production 2026-12-23 (migration, client `b1fc514`, Function `awards` redeployed). The `awards` Function bundles
  `seasonData.ts`: redeploy it after any change to how sessions count.
  **Counts as "joined only" (option A):** +1 session for players
  who came (session count, Most Sessions Joined, board minimums); never touches Attendance Streak, the "last N sessions" rule,
  Early Bird or the badge hold. Why: a sudden 5-player game must not end the streak of players who were absent. Rejected: B, count like
  any session. The Nov 22 Xmas Party ruling stays (no results and not open play = ignored). First case: "Biglaang laro", 2026-12-23.
  Visual: `docs/visual/decisions/decision-open-play-session-count.html`.
- **Admin Data page `/data` (`DataView.tsx`, helpers `lib/adminData.ts`), 2026-12-05.** Matches + Sessions only
  (owner's pick), names instead of ids, filter by session/search/status, "Not on any screen" filter, inline edits →
  review → save. Writes free courts before taking them. Winner edits go through RPC `admin_set_match_result`
  (migration 098; admins only) because `authenticated` has no DELETE on `match_results`. Route is `/data`, not
  `/admin/data`, so the menu doesn't also light "Admin home". Not built: editing game numbers, reversing
  `sessions_attended` when a session leaves Finished (the page warns instead).
- Dev testing needs **Supabase DEV awake** even on Neon: sign-in (incl. Dev Login) is still Supabase Auth.

## Data conventions worth not relearning

- **Player levels are private to the admin (owner, 2026-10-06).** Never show `profiles.level` or a
  session override to players, and never build anything player-facing that reveals them indirectly,
  e.g. an award for beating a "higher-rated" pair. Public alternative: a player's win rate *before*
  the match (from matches already played), which predicts as well as levels on prod.

- **One derivation helper per concept.** Payment state goes through `src/lib/paymentState.ts` (`derivePaymentState`) on all three surfaces — sessions list, session card, admin panel — because divergent copies previously showed different colours for the same row (FR-020). Same pattern for `sessionStatusStyle.ts` and `sessionStamp.ts`.
- **Offline backup download (2026-10-09).** "Download offline backup" is the last button on the admin session
  page when the schedule is locked and when live; moderators get it too (when locked, under the read-only card).
  It saves one standalone, read-only `.html` (no scripts, no network) for running the night by hand if the
  internet or server goes down; nothing is imported back, the owner re-enters results by hand. Admin chooses
  **Moderator copy** (no levels) or **Admin copy** (levels, "keep private"); a moderator gets the moderator copy
  with no choice. Contents: on court now + up next, every game (done with winner/draw, playing, queued), "If
  someone can't play" under each queued game, and each player's games. Sub suggestions use no levels: not in
  that round, ★ picks first, then not due next round, then fewest games before. **Rounds are by queue order**
  (each run of `court_count` games), not by game number, because game numbers are `queue_position` and can have
  gaps. Logic `lib/offlineBackup.ts` (pure, tested, escapes every name), data `lib/offlineBackupData.ts` (fresh read
  at export; levels only fetched for the admin copy), UI `components/OfflineBackupButton.tsx`. Rejected: a
  "run it offline" interactive file (owner chose read-only; Android may not keep changes in a downloaded file),
  an import button, a ZIP/PDF, and a log of past swaps (the app overwrites the player and keeps no history).
- **"Your Share" has a free-text note (migration 086, 2026-10-09).** Finance → Your Share keeps the amount in
  `sessions.personal_share_override` (subtracted from profit by `get_session_finance`) and adds "What it was for",
  stored in its own admin-only table `session_finance_notes` (one row per session, 1–500 chars, a blank note deletes
  the row, Clear Share clears both). Shown under "Your Share" in the Net Cash Summary. **Why a separate table:** every
  column of `sessions` is readable by anyone with the public key (002: `anon, authenticated USING (true)`), and a
  column-level REVOKE cannot override that table grant. Known and not fixed: the share *amount* on `sessions` is
  publicly readable the same way, and the owner chose to leave it there (2026-10-11): not worth moving.
  086 is on prod (via MCP, timestamp version) and dev (owner pasted it, 2026-10-11).
- **Payment notes (migration 096, 2026-11-30, Neon only; dev + production).** Staff-only free text per
  registration on the Finance Payment Status rows, for cash payers: table `payment_notes`
  (`registration_id` PK → `session_registrations` ON DELETE CASCADE, `note` 1–200 chars; blank = row deleted).
  A **separate table, not a column**, because `session_registrations` is readable by every player and
  signed-out visitors. RLS: admin + moderator all. UI is option C of `temporary_files/payment-note-options.html`:
  a one-tap "Cash" chip (the note "Cash") plus "+ Note" for anything else; the chip never wipes a longer note.
  A note never touches `paid`, revenue or any total. Rejected: always-visible field on every row (taller list).
- **Payment-exempt players (migration 082, 2026-09-28).** Settings (was Payment Settings until 2026-10-04) → "Players who don't pay"
  (`PaymentExemptCard`, table `payment_exempt_players`, admin-only RLS). The flag is **snapshotted** on
  `session_registrations.payment_exempt`, never looked up live: a BEFORE INSERT trigger sets it from the
  list (overriding the client, so nobody self-exempts), and list changes update only non-`complete`
  sessions so closed finance never moves. `derivePaymentState` has a fourth state `'exempt'`, ranked
  below `paid` (a confirmed payment stays in revenue); its `exempt` argument is **required** so no caller
  can forget it. Revenue is untouched (`price × COUNT(paid)`); `get_session_finance` gained `due_count`
  and `exempt_count` and `total_count` kept its meaning. Rejected: a live lookup on `profiles` (would
  rewrite old sessions' paid counts), and a per-player switch on the Players page (user chose Payment
  Settings). The card sits *below* Save because it saves instantly and the fields above don't.
- **A match's result comes from `getMatchOutcome()`** (`src/lib/matchResults.ts`), returning `'team1' | 'team2' | 'draw' | null`. `match_results` holds **one row per game inside a match**, so a split-scored match has two; a pair has beaten the other only if it took *every* row, and one game each is a draw. The personal card and the All Games list each derived this themselves until 2026-09-06, and the list read only the earliest row — so a 1-1 was shown as a win for whoever took game 1. `getLegacyWinningPairIndex()` was deleted rather than left available. Both surfaces now call the one helper even though one of the two copies had been correct: two correct copies still drift.

- **An unplayed game is retired by completing it, never by deleting it.** A match set to `complete` with
  zero `match_results` rows costs nothing: `player_stats` and `player_pair_stats` are written *only* by
  `on_match_result_insert` (migration 013), and `getMatchOutcome()` returns `null`, so MatchBoard prints
  "A & B vs C & D" with neither pair gilded and the personal list shows a bare done-tick. DELETE is the
  trap: `cheers.match_id` is `ON DELETE CASCADE` (migration 036) while `player_cheer_stats` is fed by an
  INSERT-only trigger (migration 022) with no DELETE counterpart, so the cascade removes cheer rows that
  the seven Cheers boards keep counting — unreconcilable without a full recount — and the session silently
  drops from 24 matches to 22. The statement and its guards live in
  `badminton-v2/supabase/maintenance/abandon-match.sql`; `unfinish_match()` (migration 068) is the
  opposite tool, for a game that *was* scored. **Known side effect, measured not theorised:** the cheer
  INSERT policy requires `status = 'complete'`, so abandoning opens cheering on a game nobody played —
  three cheers landed within 30 seconds in prod on 2026-09-20. Accepted as the price of not leaving the
  match queued forever. There is still no UI for either action, which is a real gap.
- **Date formatting**: always `'en-US'` and always append `'T00:00:00'` to a bare `YYYY-MM-DD`. Parsed bare, it is UTC midnight and renders as the previous day anywhere west of Greenwich.
- **Unbounded reads need paging.** Any query whose result set can exceed one screen uses `.range()` with a stable `.order()`, plus a `{ count: 'exact', head: true }` cross-check that throws on mismatch. PostgREST silently truncates at `db_max_rows` (1000) with no error. The pair leaderboard was the first such query in the codebase.
- **Invariants belong in the database.** Anything an algorithm guarantees can still be violated by a hand-edit form, so the check goes in a Postgres `CHECK` plus a shared validator for a readable error (see `matches_distinct_players_check`, migration 079, and `src/lib/matchPlayers.ts`).
- **`npx tsc --noEmit` typechecks nothing in `badminton-v2`.** `tsconfig.json` is a solution file with
  `"files": []` and only project references, so it exits 0 having checked zero files. The real
  typecheck is `tsc -b`, which is what `npm run build` runs. A refactor once passed `--noEmit` while
  carrying three type errors, one of which crashed a tab to a blank page. Never report a clean
  typecheck on the strength of `--noEmit` here.
- **`src/lib/leaderboardData.ts` is the single definition of a leaderboard rank.** The board queries,
  the eligibility gates and the dense ranking were lifted out of `LeaderboardView` so that the view
  and the celebration feature cannot disagree about a player's place. Do not add a lighter
  "just my rank" query — the ranking involves eligibility gates and dense ranks, and a second copy
  will drift, which is the same failure the match-outcome helper was written to end.
- **Leaderboard celebrations remember per player, in `localStorage`.** `celebrationStorage.ts` keys
  by player id because the dev login panel switches accounts in one browser. The first evaluation for
  any player is deliberately silent — it records standings and says nothing — so nobody is
  congratulated on launch day for a place they have held for months. A board *absent* from a stored
  snapshot means "not watched then" and stays silent; a board present with `null` means "watched, not
  placed" and is news later. That distinction is what stops a newly added cheer category
  congratulating everyone already in its top 3.
- **A celebration is gated by a sentinel, not by a poll.** Standings can only move when a session
  completes, so each evaluation first reads the latest `sessions.completed_at` and stops there if it
  is unchanged. Only a change buys the board computation, which is expensive enough that paying it on
  every launch would be indefensible. Rejected alternatives: computing every launch, a dedicated
  version column needing a migration, and a realtime subscription (which would deliver news
  mid-interaction, which the design explicitly does not want).
- **Everyone's celebration is the same size.** Podium and non-podium cards are identical in
  dimensions, confetti count, animation and time on screen (see card timing below). Rank is carried only by the border — 3px
  in the place's medal colour versus the ordinary 1px — and the icon, a medal or the thumbs-up bunny.
  An earlier draft made the non-podium card smaller and purple so a podium would outrank it; that was
  overruled on the grounds that everybody who achieved something deserves the same moment. Do not
  re-propose shrinking it.
- **Cheers first, celebration after (2026-09-27).** On launch after a session, three things compete:
  the cheer gate, the unread-notification backlog toast, and the celebration. The celebration is held
  (`PlayerLayout` → `held = sessionsLoading || cheerLoading || hasPendingCheers`, plus
  `NotificationContext.backlogPlaying`) and **does not evaluate while held**, because evaluating
  records the news as seen. Hold on *loading* as well as on the visible gate: the gate reloads between
  cheers and briefly reports no gate. Anything new that takes over the screen on launch must join this
  hold, or the celebration plays behind it and is lost.
- **All five awards trigger the celebration card (2026-10-06),** exactly like Individual, Partners and the six
  Cheers boards, drops included (owner's choice). Board keys are `award:<key>`; names live once in
  `lib/awardBoards.ts`; the award data moved from `LeaderboardView` to `lib/awardsLeaderboard.ts` so the tab and
  `fetchPlayerStandings` read the same function. A place beyond the top 5 counts as unplaced, and falling off a
  board is never announced, so a Win Streak ending is silent. "See the board" opens the exact award
  (`/leaderboard?tab=awards&award=<key>`, `boardHref`). Adding the boards was silent for existing holders because
  a board missing from the last snapshot is never news.
- **The card waits for an answer (2026-10-06, option B in `temporary_files/celebration-card-close-options.html`).**
  It dims and blocks the page and offers **See the board** (navigates to the best placing's tab) and
  **Close**; Escape also closes, and the scrim is deliberately not a close target. It replaced a 4.5 s
  auto-dismiss followed by an 8 s "View" toast (the toast and `toastLine` are gone), because both were
  missed by looking away. This reverses the earlier rule "a celebration you have to close has become a
  dialog" at the owner's request. Rejected: tap-anywhere-to-close (a tap meant for the page closes it and
  the toast is still missable) and a corner ✕ without dimming (a small target floating over the page).
- **Confetti (re-tuned 2026-10-06):** 300 pieces, half burst and half trickled over 300 frames (~5 s),
  gravity 0.18 with a terminal fall speed of 5 px/frame, slower fade (decay 0.0035–0.007), so pieces
  keep falling for several seconds. Physics are per-frame, so on a 120 Hz phone it runs about twice as
  fast (unchanged, not yet addressed).
- **"Cheer later" replaces the gate for listed players (built 2026-10-04, migration 084).**
  Admin routes are nested inside `PlayerLayout`, which renders `<CheersPanel>` *instead of* `<Outlet>`,
  so finishing your own match unmounts the Live page mid-changeover. Direction the user chose: a
  **"Cheer later"** player list on the page renamed **Settings** (was Payment Settings, `/payment-settings`
  → `/settings`), built like "Players who don't pay". Listed players get a reminder bar plus a sheet
  holding `CheersPanel` on **every** page, never the full gate. Games stack into one bar, oldest first.
  Cheers stay compulsory, because share boards depend on it. Rejected: exempting admin routes silently
  (no reminder), holding until Finish Session (12–15 cheers in one go, late to players), a "Cheer later"
  button on the gate (still interrupts), and inline cheering on the court card (a second cheer UI that
  would drift). "Admin pages only" was rejected because a listed regular player could never benefit.
  The celebration plays over the bar and is held only while the sheet is open (user's choice), so a medal
  is never stuck behind deferred cheers. A failed lookup falls back to the full gate. Both Settings lists
  are thin wrappers over `PlayerListCard`; a third list is one wrapper plus a table with the same shape.
  084 is on prod (via MCP, timestamp version) and on dev (owner ran it in the dev SQL editor, so dev's
  migration history does not record it either).
- **The launch backlog of received cheers is one summary toast** ("🎉 12 new cheers · 🤝 ×10 · …",
  **See** → `/profile`), chosen 2026-09-28. One toast per cheer (~12 after a session, 20 s each) buried
  everything else. A single cheer, and live cheers while the app is open, keep the per-cheer wording.
  Wording lives in `lib/cheerBacklog.ts`.
- **Seven cheer types (Great Teammate added 2026-11-29, migration 095, applied to dev and prod).** The list lives once in
  `lib/cheerTypes.ts` (`CHEER_CATEGORIES`: slug, emoji, name, short, `blurb`, colour, `of`). A new type also needs the
  `cheer_types` row, a `player_cheer_stats.<slug>_received` column, the stats trigger (copy the *live* function body,
  not 036's), and entries in `GlyphIcon`, `cheerBacklog`, `seasonBadges`, `seasonTally`, `leaderboardData`, `database.ts`.
  Great Teammate = a good partner (encouraging, talks it through, covers for you); Good Sport stays opponent-facing.
  The new column is optional in TS and read with `?? 0`, so code can ship before the prod migration.
- **Post-game picker rows show a one-line `blurb` under each cheer name** (owner-approved from a POC, 2026-11-29).
  Rejected-for-now cheer ideas, for reference: Clutch, Brain Game, Smash Power, Net Wizard, Never Gives Up, Rally Saver.
- **Movement precedence is `podium` > `first-appearance` > `climb` > `drop`.** Drops are reported at
  the same threshold as climbs and drawn identically, confetti included — a deliberate reversal of the
  original "never report bad news" rule (research.md R12). Two consequences: close to every player
  hears something every session, and the medal border follows the player's *current standing* rather
  than the kind of news, so someone slipping 2nd → 3rd keeps their bronze. Leaving a board entirely is
  still silent, because "down N places" needs a place to have landed on. A `personal-best` kind sat
  between the last two and was **removed**: there is no rank history in the schema, so the app could
  only ever know the best *this browser* had seen since the feature first ran, seeded from wherever the
  player stood that day — "Your best yet!" was false for anyone who peaked earlier. Those moments now
  read as a climb. `bestEver` is still tracked because `first-appearance` needs it to tell an arrival
  from a return. Restore the trigger only alongside a stored rank history, which is the same missing
  data that defers the streak achievement. The climb threshold is
  **one place** by product decision — any improvement is worth saying. It fires less often than that
  suggests, because `personal-best` outranks it, so a climb is someone recovering ground toward a high
  they held before. A threshold of three was tried first and overruled; raise it again if the
  oscillating player (7th, 6th, 7th, 6th) turns out to make it feel cheap. "First appearance" is distinguished from a return to a board by `bestEver`, not by the
  previous snapshot.
- **`sessions.session_notes` is a pipe-separated list, not prose.** Admins write it as
  `6 games | 21 pts/game | 1 set/game | 1 new shuttle/game @ 1st 20 games`. Every screen shows it through
  `components/SessionRules.tsx` (one line, ` · ` between rules, leading figure semibold): `/sessions` cards (2-line clamp),
  the register panel on `/sessions/:id`, and the admin session header (both in full). Never print the raw note. Helpers in
  `lib/sessionNotes.ts`; `splitSessionNotes()` returns `null` for fewer than two rules, then the note shows as written.
  Nothing enforces the pipe format at the database or the admin form.
- **Nicknames are not unique.** `profiles.nickname` is free text; `disambiguateDisplayNames` qualifies collisions ("Alexis (Cruz)") so two people don't collapse into one on screen.
- **A roster level is a per-session override that sticks.** `session_registrations.level` (and `gender`)
  win over `profiles` wherever both `useRoster` and `useRegisteredPlayers` read `r.level ?? profile.level`.
  Once an admin touches a row's dropdown the override exists, and later edits on `/players` no longer reach
  that session — which is how a preview can show "L:8" for a player who reads 4 on `/players`. The Roster
  header's *Use profile levels* button (2026-09-12) **clears** stale overrides to `null` rather than copying
  the profile value in, so the row follows `/players` again from then on. It skips players with no profile
  level (nothing to reset to, and a blank level makes the generator refuse). `playersWithStaleLevel` in
  `src/lib/rosterLevels.ts` is the one definition of "differs". Placement options that were rejected — a
  footer row with Undo, and per-row "profile N" badges — are kept in
  `badminton-v2/docs/visual/roster-reset-levels-options.html`.

## Theming

- **Design standard: `DESIGN.md` in the project root (owner, 2026-12-24),** in the open DESIGN.md format (Google; read by Impeccable). Read it before any UI work. Use token
  names; no new color without owner OK. Values live in `src/index.css`: change both and the samples (`docs/visual/color-palette.html`) together.
  Rejected: design tokens JSON (one app, no design tool: one more file to sync).
- **Full pixel art reskin (owner, 2026-12-26): on for everybody since 2026-12-26** (`data-skin="pixel"` in `index.html`; `classic` = go back). All layouts (tickets, courts, podium, ...) and the 38 control icons are live too; import icons from `@/components/icons`, never from `lucide-react`
  (except `AnnouncerButton`, `PhotoViewer`). Plan: `tasks/pixel-reskin-plan.md`; open: Task 16 (full check), Task 17 (remove classic after two good sessions). POC: `badminton-v2/temporary_files/pixel-site-poc.html`
  (source and build script in `temporary_files/pixel-site/`; the pixel font "Tayo Pixel" is our own, made by `font.mjs`). Decided: pixel text everywhere (rejected: normal
  text with pixel titles); leaderboards keep the real profile photo in a **Round** purple pixel border (rejected: Thin, Medal, Rabbit ears, Headband); "First on court" image = real court lines, one team on green, one on purple (owner, 2026-12-26, option B; POC `temporary_files/court-lines-poc.html`; rejected: green only, no line between team mates, net across); crowd in the hall (Home strip and share images) = the no-photo player rabbit with a face in crowd colors, short arms with the hands at the cheeks when it cheers (owner, 2026-12-26, option C, hands 3; POCs `temporary_files/crowd-rabbits-poc.html`, `crowd-hands-poc.html`; rejected hands: long arms, arms beside the ears, one hand; sprites from `scripts/pixel-icons/home-strip/build_crowd.mjs`; rejected: flat shape, shape + headband, large playing rabbit); no spots blocks on the session cards (owner removed them: "4 of 12 going" already says it); no photo = the player's own
  rabbit, colors picked from the player so they never change, separate headbands for men and women from `profiles.gender` (rejected: letter); art colors
  permitted on buttons and frames (rule in `DESIGN.md`). **Share images** (leaderboard, first on court) = "Hall": podium / courts from above; max 1080 x 1350 because they go to
  Messenger (rejected: Scoreboard, Ticket). Not in the POC: live board, invite page, warmups.
- **Art palette = Fireball32 + 5 club colors (owner, 2026-12-24), for pixel art only;** the UI keeps its own colors. All icons use it, Home too since the new logo,
  also the owner's tab-bar art. Script: `scripts/pixel-icons/build_fireball.py`. **Do not run it into `src/assets` again:** the
  owner refined icons by hand after it (bird, target, pig, place pin), and it would overwrite them. The PNG files in `src/assets` are the source now.
  Redrawn later the same day (owner picks): **medals have a purple ribbon "1st / 2nd / 3rd"** (rejected: small or big outlined text), Fierce Offense = racket on fire
  (rejected: flaming shuttle). Rejected: Brilliance32 (purple turns blue-grey, no pink).
- **One icon family (owner, 2026-12-24): style rules in `DESIGN.md` "Icon style".** Owner felt the old icons had "no commonality". 24 icons replaced; the owner chose each one from
  4-5 versions (`temporary_files/icon-chooser.html`). Same object, restyled or redrawn: most. New object: Movement = purple shoe with speed lines (replaces the winged shoe), Teammate = bunny
  with a heart, Players = two bunnies, Inventory = shuttle tube, Data = floppy disk, Time = purple stopwatch. Kept: Courts, Fierce Offense, Home, Profile, places.
  Rejected: a bunny in every cheer and award (they look the same at 32 px), new objects everywhere ("don't go too far").
- **Pixel bunny logo (owner, 2026-12-24), no text in it.** Bunny with racket, headband and white tail = Home button, Home page logo (64 px signed in, 128 px signed out),
  iPhone icon. Its face = Profile tab, browser tab, emails (`public/logo-192.png`, also in mails already sent). Same face in gold/silver/bronze, **no headband**, above the
  1st/2nd/3rd ribbon = places. `nav/home.png` is 64 px (owner edited the collar by hand); `src/assets/logo/logo-{64,32}.png` are the square sources of the `public/` icons.
  Home art goes past its circle (owner pick A; rejected: smaller racket and ears inside it), so ring + fill sit on a wrapper in `BottomTabBar`, never `rounded-full` on the image.
  If an icon in `public/` changes again, raise its `?v=` in `index.html` (iPhone icon is at 3, the others at 2).
- **Animated strip on Home (owner, 2026-12-24), under the welcome text.** The rabbits act out the player's own sessions; rules in `lib/homeStrip/scene.ts`: live = rally with crowd;
  a session finished today (this device's date) = podium; next game in 0-7 days (owner's number) = the gray rabbit practices alone (3 drills) with signs for venue, date, time;
  else = asleep. A tap plays. Code: `components/HomeStrip.tsx` (canvas, clock, pause off screen, still picture for reduced motion), `lib/homeStrip/{scene,pen,signs,strip}.ts`.
  The sign comes from the venue list (next entry). The date sign has the hall's own purple, not a venue's colors (owner). Data = `loadNextSession` + one extra read (`finishedToday`); if that fails, no podium only.
  Frames `assets/home-strip/` come from the Home icon: **after an edit of `nav/home.png`, run `scripts/pixel-icons/home-strip/build_rabbits.py`** and copy the edit to `logo/logo-64.png` + iPhone icon.
  Rejected: Profile face as the player, ceiling lights, a board with the session name (already below the strip). Gray plays on the right, orange on the left.
  The Home icon has a little fur beside the lower corners of the shirt; the strip rabbits do not. Owner: leave the icon as it is for now.
- **Venue list (owner, 2026-12-24; migration 113, dev + production).** Table `venues` (name, `sign` = central-park | upper-deck | generic). Session forms: select a venue, or "Other venue…" + typed
  text (generic sign), with "Keep this venue in the list". New sessions start with the venue of the session made last. `sessions.venue` (text) stays the source: emails, finance, backup, calendar
  and old builds use it; a trigger sets `sessions.venue_id` from the text, so clients never write `venue_id`. Code: `lib/venues.ts`, `components/VenueField.tsx`.
  No screen to rename or delete a venue (owner did not ask); a venue with its own sign needs a drawing in `lib/homeStrip/signs.ts` + a new value in the CHECK. Older finished sessions keep
  other names ("Upper Deck", "Goodminton", ...) without a link.
- Two blocks in `src/index.css`: `:root` (light) and `.dark`. Tailwind's `dark` variant is
  `&:is(.dark *)`, so the class lives on `<html>`.
- **`--muted` is a *surface*, not a text colour.** 106 uses of `bg-muted`, zero bare `text-muted` —
  every muted text in the app is `text-muted-foreground`. The light block shipped with
  `--muted: #6B7280`, a mid-grey text colour, which would have slabbed all 106. It is now
  `#F1ECF6` light / `#1E1230` dark (purple-tinted; briefly neutral `#EFEDEA` during the 2026-12-21 redesign). If you ever see a grey block where a skeleton should be, this token is why.
- Light-mode values that deliberately differ from dark, all because they land on white:
  `--gold` `#B87A00`, `--destructive` `#B3252B` (6.55 : 1; `#DC595E` was 3.71 : 1),
  `--ring` `#6F3E87`. `--primary` `#6F3E87` is 7.69 : 1 on white and is the same in both.
- **The bottom tab bar is `bg-card`** (flat since 2026-12-21; active tab = ink + 2 px top mark). Its unread
  dot is `bg-gold`.
- **No hardcoded hex in `className`.** `#FEFE6A` (the live board's neon yellow) and `#FFB200` were
  written literally in 13 places and all of them vanished in light mode. They now use tokens. Allowed
  exceptions: medal fills (`RankDisc`, `CelebrationCard`), `PhotoViewer`, the kiosk, Dev login panel.
  When auditing colours, sweep arbitrary values:
  `grep -rEo "(text|bg|border|fill|stroke|ring)-\[#[0-9A-Fa-f]{3,8}\]" src --include=*.tsx`.
- Theme control on Profile is a square "Dark | Light" switch (`ThemeToggle.tsx`, 2026-12-21); the old `.theme-orb`
  crescent mark and its CSS are deleted. Older options: `badminton-v2/docs/visual/theme-toggle-options.html`.
- `ThemeContext` sets `color-scheme` on `<html>` and the `theme-color` meta (page background per theme; same
  values in the `index.html` pre-paint script — change both together).
- **`--primary-ink` (2026-09-19) is `--primary`'s text-safe pair, same split as `--gold`/`--gold-ink`.**
  `--primary` (`#6F3E87`) was only ever contrast-checked as a background/border/accent; used as body
  text on the dark card/background it measures 2.5:1, well under the 4.5:1 floor. Light mode repeats
  `#6F3E87` (already 7.69:1 on white); dark mode overrides to `#D8B4F0`, the same lighter tint
  `--swap-ink`'s dark value already uses. Use `text-primary-ink` for any purple body/heading text on a
  dark surface; `text-primary` is still correct for buttons paired with `text-primary-foreground`.
- **Native `<select>` popups do not follow the `.dark` class.** Chromium takes a popup's background
  from the element's used `color-scheme`, which is `light` unless declared (ThemeContext now sets it on `<html>`,
  but keep the per-select pins). `--swap-ink` (`#6F3E87` light, `#D8B4F0` dark)
  is the first token that had to care: `select.player-select` pins `color-scheme` per theme, scoped
  to those selects because putting it on `.dark` would also repaint every scrollbar. No single
  colour can serve both popups — 4.5:1 on white needs luminance ≤ 0.183, on near-black ≥ 0.283 —
  so any coloured `<option>` should also set its own background and stop depending on the popup.

## Visual rules: no AI-default patterns (owner-approved 2026-11-24)

- Owner banned 8 patterns: cards in cards, purple gradients, pills on everything, three icon-topped
  cards, emoji for icons, neon glow, arrow on every link, glass panels. Audit + approved POC:
  `temporary_files/ai-pattern-ban-review-poc.html`.
- **Emoji are data keys, not icons.** Cheer types and award boards keep their `emoji` field (stored,
  used in toast text); on screen they render through `components/GlyphIcon.tsx` as 32 px pixel-art PNGs
  (`src/assets/pixel-icons/`, since 2026-12-21; `.glyph-ink` removed, `--glyph` only tints the swatch). An unmapped
  emoji falls back to itself, so a new award needs a `BY_EMOJI` entry (and a sprite) to get an icon.
- **Pixel icons (owner, 2026-12-21).** Cheers, awards and the 5 admin-menu pages use pixelcreator sprites; Admin home
  row uses the owner's Admin tab art. Source: `badminton-v2/scripts/pixel-icons/` (generators `gen_v1-3.py`,
  `build.py v1|v2|v3`, README with the 17 picks); sprites + POCs in `temporary_files/pixel-icons*/`.
  **The style baseline is the owner's own 32 px pixel art: tab-bar icons `src/assets/nav/` and the place bunnies in
  `RankDisc` — never change those** (exception: recolored 2026-12-24 at the owner's request). The 17 were drawn against stale lucide/plain-disc references (this PC had not
  fetched), so they may not match the owner art yet. Show at a multiple of 32 px for hard edges (picker, cheers panel,
  admin menu); smaller sizes (profile 24, toast 20) scale smoothly. Rejected: v1 shaded "game item" look.
- **Session facts (owner, 2026-12-21).** The start time shows on the `DateTile` (4th line, "6 PM"), not in `SessionMeta`,
  which now shows only length, price, courts, place. `SessionMeta` icons are 16 x 16 colour pixel PNGs
  (`src/assets/pixel-icons/meta-*.png`; gens `gen_meta.py`, `gen_peso.py`), shown at 16 px only. Price = coin stack.
  Rejected: one-colour rose set (pin looked heavy), peso-sign coin (unreadable at 16 px), banknote, big gold peso sign.
  Colour sprites have an ink outline that vanishes on the dark theme; bright fills carry the shape. `CourtIcon.tsx` is now unused.
  The live-session header tile has no time (that screen has none).
- Medals are `components/RankDisc.tsx` (numbered gold/silver/bronze disc, sizes sm/md/lg) on every board,
  Today, profile and the celebration card — never 🥇🥈🥉. `RankedBoard` is a ruled list (`divide-y`), podium
  rows taller (no tint band since 2026-12-21), tied rows each show the same disc (1, 1, 2), no "N tied" header.
- Modern Web Guidance review (2026-12-19, `docs/visual/modern-web-guidance-review.html`): rejected `toSorted()`/`toReversed()` —
  needs iOS 16+, Vite adds no polyfill, no browser policy exists. `<meta name="text-scale">` deferred until the ~150
  `text-[Npx]` sizes move to rem (else only rem text scales). Text inputs with a custom Enter handler check
  `e.nativeEvent.isComposing` (IME safety).
- Status = coloured text only, no dot (owner removed dots 2026-12-19; `lib/sessionStatusStyle.ts` for admin, same colours as the player Sessions
  card), not a pill. Tabs = underline (`shadow-[inset_0_-2px_0_var(--primary-ink)]`). Two-option choices =
  square two-part switch (`SeasonSwitcher`, Players `TwoWaySwitch`). Results = W / L / D letter.
- Pickers (Leaderboard Cheers/Awards) keep the old 3-column grid with short labels; icon beside the word
  (`pickerClassName` / `pickerStyle` in GlyphIcon). Owner rejected a horizontal-scroll row: the old one never scrolled.
- Toast text carries no emoji: `components/toastIcons.tsx` fills sonner's `icon` slot; `cheerLine` /
  `summariseCheers` return plain words (+ `slug` for the single-cheer icon).
- Applied everywhere (a1f2705 + follow-up). **Deliberately kept:** gold sweep on own leaderboard row, gallery
  photo badges, removable player chips, dialog backdrop blur, share image / Xmas magnets / stamps emoji,
  Dev login panel, `→` inside help text that describes a path or a calculation.
- **Session detail row** (card in `MySessionsView`, header `SessionSummary` in `SessionView`): date · time · duration ·
  price · courts (2026-12-06). Courts = `components/CourtIcon.tsx` + number only, "N courts" as sr-only text. The
  icon is custom (lucide has no court): no net line, same height as the PhilippinePeso glyph, court proportions kept,
  so it has its own 28×24 viewBox and `width: auto` — slightly wider than its neighbours on purpose. Live
  (`in_progress`) sessions use a date-only header, so price and courts don't show there.

## Whole-app redesign (decided 2026-12-21, owner: "go with recommendation for all")

- Plan: `tasks/redesign-plan.md` (review: `tasks/redesign-plan-review.md`). Look: `badminton-v2/temporary_files/modern-ui-whole-app.html`.
  Rejected earlier: `temporary_files/modern-ui-directions.html` (A/B/C, "still AI slop"); only B's date tile (THU / 19 / NOV) survived.
- Direction: ~~neutral surfaces~~ (reverted same day, see next bullet), purple only as accent; Geist only, rem type scale, tabular figures,
  no `font-mono`; ruled lists, one container level; date tile wherever a session appears. New tokens: `--live`,
  `--destructive-fill` (white text on red), `--success-ink`; `@theme`: `text-cap/small/body/lead/title/display/score`
  (12/13/15/17/22/28/40 px), `rounded-box` (14 px), `ease-out-quint`, `ease-drawer`.
- **Old colours + old accents back (owner, 2026-12-21: "app looks generic, the soul gone"; picked option C of
  `temporary_files/old-palette-poc.html`).** Neutrals = pre-redesign purple-tinted values (dark bg `#0F0A18`, card `#1A1025`,
  muted `#1E1230`, border `#2D1A40`, muted text `#B39DBB`; light `#FAF7FB` / `#F1ECF6` / `#E7E0EC` / `#6B5F73`). Accents:
  `--rose` session-fact icons (`#A84767` light, `#C0577A` dark: old value is 3.4:1 on dark), date tiles on `bg-primary-subtle`
  with purple day/month, tab bar pill behind active icon + raised 52 px rabbit, purple active tab labels (Leaderboard,
  session detail, Data), gold band on the viewer's own leaderboard row always (`RankedBoard` `isOwnRow`; shimmer is now
  `sweepOwnRow`). Rejected: tokens only (option B), grey (A). Layout, type scale, components of the redesign stay.
- **Owner pixel art (2026-12-21), 32 px PNG (Home 64 px).** Assets: imported art in `badminton-v2/src/assets/` (hashed by Vite;
  put new sprites here, grouped by use), fixed-URL files in `public/` (favicon, PWA icons, `/bunny-thumbsup.png`).
  `assets/ranks/rank-{1-gold,2-silver,3-bronze}.png` replace the medal fills in `RankDisc` (every place badge: boards,
  session Leaderboard tab, Where you finished, celebration card). `assets/nav/*.png` = the 6 tab-bar
  icons (Home: see "Pixel bunny logo"). Rule: render pixel art only at
  whole multiples (32 / 64 px) with `[image-rendering:pixelated]`; 24/34/52 px smears it. 4th+ keep the numbered disc.
  `assets/logo-nav.png` is now unused.
- **Removed 2026-12-21 (owner: "looks redundant"): "Best partners" and "Toughest opponents"** on My Profile and the season page
  (`SeasonSections`), with their data: `SeasonStats` no longer has `bestPartners`/`toughestOpponents`, and `fetchSeasonStats`
  no longer reads `profiles` for names. `tallyHeadToHead` stays in `lib/seasonTally.ts` (own tests, no caller now).
- **Built 2026-12-21** (phase 0a commit 1151ac8, then all screens). Shared pieces: `DateTile`, `SessionMeta`/`MetaItem`,
  `PaymentStatusLine`, `BeforeGamesChecklist`, `AdminMoreMenu` (⋯ with two-tap confirm), `ListGroup`/`SectionHead`;
  `lib/nextSession.ts` (Home's one-shot read), `lib/sessionStamp.ts` `dateTileParts`/`formatSessionTime`.
- **`cn()` must know the type scale:** `lib/utils.ts` uses `extendTailwindMerge` with the 7 `text-*` size names; plain
  `twMerge` read them as colours and dropped one of `text-body text-primary-foreground` (test `cnTypeScale.test.ts`).
  A new size token needs adding there too.
- Settings = section select `?section=` (all sections stay mounted); `/payment-settings` → `?section=payments`.
  Players = list + `BottomSheet` editor (nickname saves on Enter, blur and close). Admin rows/courts use ⋯ menus.
- **Session card cleanup on `/sessions` (owner, 2026-12-21; POC `temporary_files/session-card-final.html`).** Each session is a framed
  row (`SESSION_LIST_CLASS`, rounded border, 10 px gap), not a divider list. Registered = green tick on the date tile (tile wrapper must be `flex`, or the tile loses its box; no "Registered"
  or "Registration Open" text; other statuses keep their text). Venue on its own line (`VenueLine`, wraps in full); time, price, courts in one row
  with an even 16 px gap (`SessionMeta columns`). Rules up to 2 lines. Payment line shows only for Unpaid or Awaiting confirmation
  (paid and no-fee are hidden: the tick says enough). Admin = one `AdminMoreMenu` ⋯ (Manage, Finance) bottom right. Payment icon =
  pixel credit card `meta-payment.png` (grid `scripts/pixel-icons/payment/card.txt`), owner pick D over receipt, banknote, wallet.
  Rejected: venue in the list header (venue differs per session), fixed columns (gaps looked uneven), dots for slots (E, not built),
  plain-text facts without icons (owner: keep icons).
- **Mobile rules (audit of all routes, 2026-12-22, 360x640 / 390x844 / 844x390):**
  - `touch:` variant in `index.css` = `(pointer: coarse)`. Grow a control to 44 px with `touch:` classes only, so desktop stays the same.
    `Button`, `Input` and `DialogContent` (90dvh, scrolls) already do it. Fields are 16 px on touch (iOS zoom) by one unlayered rule.
  - Names and venues wrap (`break-words`), not `truncate`. No `title`-only help: show the text on touch. `dvh`, not `vh`.
    Only the `/sessions` rules line is still clamped (2 lines, owner OK).
  - Safe-area side padding sits in `PlayerLayout`, `LiveBoardView`, `PhotoViewer`.
  - **Bottom safe area = `var(--safe-bottom)` (`index.css`), never raw `env(safe-area-inset-bottom)` (2026-12-23).** Firefox Android 150+ adds
    its address bar to that inset (Mozilla bug 2057232, no fix yet), so the tab bar shook; the token is 0 in a Firefox browser tab. Remove the
    `@supports (-moz-appearance: none)` rule when Mozilla fixes it. Bug 1797964 (small wobble, address bar at the top) is not covered.
  - The owner uses Firefox on Android: check fixed-bottom UI against Firefox, not only Chrome.
  - Tested in Chrome touch emulation only. Safari/WebKit and real phones parked by the owner ("just chrome is fine").
- **Live board on phones (2026-12-22):** courts scroll when they do not fit (Finish was out of reach with long names). Portrait still
  shows "Please rotate your device", plus a "Use in portrait" button (one column) for phones with rotation lock.
- **Early Bird award icon is purple** (owner, 2026-12-22): recoloured by hand with pixelcreator, codes in
  `scripts/pixel-icons/README.md`; the generator still draws it teal.
- **Page background = "Pixel mix", medium (owner, 2026-12-22; POC `temporary_files/background-designs-poc.html`).** Small pixel shuttles,
  rackets and bunnies on every page in `PlayerLayout` and on `/register`; never on the live board. `.app-pattern::before` in `index.css`
  (fixed, z -1, CSS mask, `--primary-ink` at `--pattern-opacity` .11 light / .10 dark). Tile: `scripts/pixel-icons/build_background.mjs`.
  A page wrapper must have no `bg-background`, or it hides the pattern. New text colours: check 4.5:1 on the pattern, not on the plain
  background (light `--success-ink` and `--live` were darkened for this). Not picked: court lines, big shuttle, rally, net.
- Live board (kiosk) is NOT redesigned: owner 2026-12-21 "keep as current". Token changes must not alter it: pin today's dark values in `.live-board-dark`. On a light-theme tablet the kiosk is broken today (white card, white text; seen on DEV 2026-12-21), so the pins show the dark board there.
- Review answers (owner 2026-12-21, "do what is recommended"): Finance keeps a real `<table>` (specs read cells); tested copy kept ("Payment: …", Home instruction line, leaderboard rule text on screen); type-scale/easing tokens must not reuse Tailwind names (`--text-sm`, `--ease-out`); new `--destructive-fill`, `--success-ink`. Owner OK "update tests if needed": structural test updates allowed, never weakening assertions; fix ~20 already-failing assertions in a separate commit first.
- Owner calls: keep 6 staff tabs; Finance session keeps 3 saves; Home shows next session; Pay button on Before-games checklist;
  live header still hides price/courts; celebration = bottom sheet with own placing only (no top 3: would need new data), ConfettiBurst stays; Warmups + Cool-down group = "Exercises".
- Owner corrections during review: ties show the same RankDisc on every tied row (rejected "="); session details keep icons
  (14 px, rose since the old-accents decision; only the calendar icon goes beside the date tile); court icon must be `CourtIcon.tsx`;
  season review row not grouped with exercises; Gallery icon = lucide Images / ImagePlus instead of camera.

## Testing

- `npm run test:unit` — vitest, `include: ['src/**/*.test.ts']`, `environment: 'node'`. **Node only: there is no DOM or React Testing Library setup**, so pure functions get unit tests and components do not. Extracting logic into a testable helper is the established response to this — and the helper must live in `src/lib/`, not be exported from the component. A test importing a view or component pulls in `AuthContext` → `src/lib/supabase.ts`, which calls `createClient` at module scope and throws `supabaseUrl is required` with no env: the file fails to *collect*, reporting "no tests" rather than a failure. This is why `navMatch.ts` is a lib module.
- `npm run test:e2e` — Playwright, `tests/*.spec.ts`, boots the dev server itself and needs a live Supabase plus `npm run seed` data.
  **Mostly broken since the Neon move:** 2026-12-21 baseline (before the redesign) = 5 passed, 22 failed, 23 did not run —
  specs seed Supabase DEV while the app reads Neon dev, plus stale copy ("All-time Leaderboard"). The 3 `finance-totals`
  specs and the `/register` no-token spec pass. `public-homepage.spec.ts:75` is flaky: S1 Alex has uncheered seed games,
  so the cheer gate can cover Home before "Welcome back!" is seen (2/4 failed after the redesign). Not a redesign regression: measured 2026-12-21 with `--repeat-each=8` on the same DEV data,
  pre-redesign 92dd2b1 = 8/8 failed (no "Notice Board"), current = 8/8 passed; outcome depends on whether Alex owes cheers that day.
- `npm run build` runs `tsc -b && vite build`. Vercel uses the same strict flags, so an unused import that is harmless in the editor fails the deploy.
- To verify a UI change without Supabase reachable: launch Chromium via Playwright, stub `**/auth/v1/**` and `**/rest/v1/**` with `page.route`, and patch `localStorage.getItem` to answer any `sb-*-auth-token` lookup with a fake session. This renders the real component against fixed data and is how the admin-shortcut work was verified.

## Local development

- Start the `badminton-v2-dev` launcher (`.claude/launch.json`): `localhost:5173` against Neon `dev`. The
  `badminton-v2-supabase-dev` launcher is the old all-Supabase-DEV path (fallback only). Plain `npm run dev` without the
  launcher's env also falls back to Supabase DEV.
- A dev-only login panel (`DevLoginPanel`) sits in the lower-right corner with one-click sign-in — admin is
  `admin@test.local`, password `Test1234!`; Multiple John is a **moderator**. Reset Neon dev's data with
  `NEON_DATABASE_URL="$(neon cs dev)" node scripts/neon/run-dev.mjs scripts/neon/seed-dev.sql` (needs `pg` on NODE_PATH;
  the runner refuses any endpoint but dev's). `npm run seed` is the old Supabase DEV seed.
- `curl` is blocked in this environment's bash; use PowerShell `Invoke-WebRequest` to probe a local port.
- A Claude worktree has no `badminton-v2/.env*` (gitignored), so its dev server dies with "supabaseUrl is
  required". Copy `.env`, `.env.development`, `.env.local` from the main checkout with `cp` (never read them).
- Every dev test player is registered in the in-progress "Dev Live Session", so their screens open on the
  compulsory cheer gate; give the cheers through the UI (dev only) or use Admin.

## Leaderboards

- Four tabs on `/leaderboard`: **Individual** (win rate; called *Mga Lodi* until 2026-09-05), **Partners** (partnership win rate), **Cheers**, **Awards**.
- **Seasons (built and LIVE 2026-11-23; main 416df4b).** Design:
  `specs/009-season-reset/design.md`; plan: `specs/009-season-reset/plan.md`. Decisions, so they aren't re-argued:
  - **A season is an explicit date span, not a calendar year.** `lib/season.ts` `SEASONS`: 2026 = sessions before
    2026-11-16 (floors: played 3, Individual 4, Cheers 4, Early Bird 8; lifetime window); 2027 = from 2026-11-16
    (floors 3/3/3/8; 365-day window up to `asOf`). `BoardScope {season, asOf, isCurrent}`; a past season's `asOf` is
    the day before the next season starts. **A new season is one line in `SEASONS` plus a deploy.**
  - **Read-time date windows on raw rows (approach A).** Every board and profile number is tallied from `matches`,
    `match_results`, `session_registrations` and `cheers`, filtered by session date through PostgREST embeds
    (`lib/seasonData.ts` reads, `lib/seasonTally.ts` tallies). Paged reads with an exact-count cross-check that throws.
    `lib/inflight.ts` (`shareInFlight`) dedupes concurrent identical reads, no caching.
    - Rejected: a `season` column stamped on rows (migration, plus silent wrong-stamp risk).
    - Rejected: snapshot-and-zero the counters (destructive, and it empties every board for a month).
  - **Counter tables are unread and being removed (decided 2026-12-13, plan + status: `tasks/todo.md`; review:
    `tasks/counter-removal-review.md`).** `player_stats`, `player_pair_stats`, `player_cheer_stats` are still maintained by
    triggers but no number comes from them; they drift (17 prod players ±1–2) and misled a diagnosis. The Data-page winner edit
    (`admin_set_match_result`) adds to them without subtracting — by design (098), harmless since nothing reads them.
    - Owner decisions: remove all three; rename to `_retired_*`, drop ~2 weeks later; test changes approved (gallery-rls fixture,
      phase15 profile assertion re-based on raw rows, security-rls H5 → "function no longer exists").
    - Replacements (migration 105, live on dev + production): `gallery_can_view()` = admin, or non-guest registered for a
      `complete` session (0/106 prod profiles differ from the old counter rule; results-free complete sessions still count —
      parity, not a bug). `rt_my_results_changed` sends `user:<id>` `{table:'my_results'}` on result insert/update/delete and on
      session complete (constant dedupe key; skips a game already gone, so cascaded session deletes still work).
    - App (step B, shipped 2026-12-13): `galleryApi` asks `rpc('gallery_can_view')` (one rule for buttons and RLS); ProfileView
      reloads on `my_results` or `player_stats`.
    - Step C (drop triggers/functions, `unfinish_match` without its counter loop, rename tables) waits a few days after B is live:
      tabs opened before B still read `player_stats` in the gallery and would error (no new-version check in the app).
  - **Floors belong to the season; minimums count sessions in the past 12 months** (rolling window, not lifetime and
    not this-season-only: that kept every board closed until the 4th session). 2027 lowers Individual and Cheers from
    4 to 3; the 2026 final standings keep 4. `MIN_CHEERS_RECEIVED` (15) is unchanged.
  - **Owner ruling 2026-11-23: a completed session with no game results is ignored everywhere.** The Nov 22 Xmas
    Party was deliberately game-less (Finish Session only). "Played session" = status `complete` AND at least one
    `match_results` row (`fetchCompletedSessions`). It does not count as attendance, floors, the recent-5 window,
    streaks, Early Bird, the badge hold, or "the season has started".
  - **Eligibility (`fetchEligibility(scope)`):** sessions in the floor window >= floor, registered in one of the last `recentWindow(season)`
    (2026: 5, 2027: 4) played sessions up to `asOf`, not a guest. A past season keeps players since deactivated; the current season is
    active players only.
  - **Cheers are weighted by `cheers.multiplier`** (plan decision; the owner did not object). Only March 2026 has
    multiplier > 1: 6,249 weighted vs 6,177 rows; `player_cheer_stats` said 6,243. Cheers are linked two ways (71 March
    rows have only `session_id`, later rows only `match_id`), so the date filter needs both paths.
  - **Against the Odds:** a player's win rate going in uses all earlier games across seasons; only the season's
    upsets count.
  - **Badge hold:** no award badge on a current-season profile until `BADGE_HOLD_SESSIONS` (4) played sessions (Nov 22
    doesn't count). Past seasons are never held.
  - **Celebration rollover:** `celebrationStorage` stores `season`. A season change replaces the snapshot with an
    all-unplaced baseline and keeps `bestEver`, so the rollover is silent, a first 2027 podium celebrates, and
    past-season views never celebrate.
  - **UI:** Leaderboard title "Leaderboard", switcher "2027 season | 2026", `?season=`. While the current season has 0
    played sessions (true on prod until the next session), a between-seasons card says "The 2027 season starts with
    the {date} session" with a link to the 2026 final standings. My Profile is season-only; "Your 2026 season" card
    ("N sessions · M games", no board place) links to `/profile/season/:seasonId`. TodayView shows the current-season
    rate against the season *before* the session's date (same on every phone), read once per session id.
  - **Read load:** concurrent identical reads share one request (`lib/inflight.ts` `shareInFlight`, nothing cached);
    `fetchSeasonMatches` shares itself. An ended season's profile-card totals are read once per page visit
    (`pastSeasonTotals`). My Profile coalesces `player_stats` messages (~4 s) and reloads badges only when the
    season's played-session count changes.
  - **Accepted (owner):** mid-session, a profile's Games count before that night counts as a session attended.
  - **Parity check was NOT run (owner ruling 2026-11-23).** Evidence is unit tests plus a live check on Neon dev. The
    known counter faults were therefore not re-measured by the new code: 8 players ±1 win (two winners corrected after
    recording, 2026-09-06 #12 and 2026-10-04 #13; the trigger is `INSERT`-only), and the March cheer total.
  - Neon's Data API handles range filters on embedded tables, one and two levels deep, verified on Neon dev.
- **Off-app board snapshots (Xmas 2026 ref magnets) reuse the app's own fetchers.** `badminton-v2/scripts/xmas2026/dump-prod-boards.ts` (run with `npx vite-node`) pulls raw tables from **Neon `production`** (since 2026-11-21; it read the now-stale Supabase copy before the cutover) in a `begin read only` transaction, connection string from the Neon CLI at runtime, then patches `supabase.from` with an in-memory PostgREST-style builder, then calls `fetchWinsLeaderboard`/`fetchPairLeaderboard`/`fetchAwardsLeaderboard`/`fetchCheerLeaderboard`/`fetchEligibility` + `rankCheerShares` (season-aware since 2026-11-23; check the script's scope argument before reusing it) — so ranks can't drift from the app. Don't reimplement board logic in SQL for exports. Pipeline: dump → `per-player.cjs` → `build-all.cjs` → `docs/xmas2026/ref-magnets-all.html` (frames A Candy Cane + D Snow Ticket, 600×900 = 2×3 in @300 dpi, photo window transparent in PNGs). The `*.json` outputs hold prod player data and are gitignored.
- **Every ranked board renders through one component.** `RankedBoard` / `RankPlace` in `components/RankedBoard.tsx` (moved out of `LeaderboardView.tsx` 2026-09-28) draw a medal podium for places 1–3 and a fixed 34 px numbered chip for every place below, with a divider naming the places actually on screen. Tied and untied places go through the *same* path deliberately — the previous code drew the rank inside the card for untied places and outside it for tied ones, so the rank column never lined up. Keeping the marker column a fixed width is the fix; don't reintroduce a second rendering path for ties. The **session Leaderboard tab** (`SessionPlayerDetailView`) uses it too since 2026-09-28, with the same order and dense-rank rule as all-time and no place cut; it previously numbered by row index, so two players on 83% got 🥇 and 🥈. `TodayView` (`/today`, linked from nowhere) still carries the old index-numbered copy.
- **Rank arithmetic lives in `src/lib/denseRank.ts`** (`assignDenseRanks`, `cutToPlaces`, `groupByRank`) and is shared. Equal rates take the same place; the next distinct rate takes the next number (1, 1, 2 — never 1, 1, 3); and the cut counts **places, not rows**, so a board may show twelve rows across ten places. Both boards must keep using it — index-based numbering next to dense ranks contradicts itself the moment anyone ties.
- **Eligibility lives in `src/lib/boardEligibility.ts`** — `fetchEligibility(scope)` (rewritten 2026-11-23; `fetchEligiblePlayerIds`, `MIN_SESSIONS_PLAYED` and `MIN_SESSIONS_INDIVIDUAL` are gone, floors now live per season in `lib/season.ts`). Every surface asks that one function: Individual, Partners, Cheers, Awards, and the award badges on My Profile. Rules: sessions in the scope's floor window >= the board's floor, and registered for at least one of the last N played sessions (per season: `recentWindow(season)` in `lib/season.ts`; 2026 = 5, raised from 4 on 2026-11-15 so a regular who misses a month isn't dropped; **2027 = 4**, owner 2026-12-05; dropped nobody on prod that day), not a guest. Counts come from raw rows, not `player_stats.sessions_attended`. Every board caption reads the constants, so changing one needs no copy edits. Individual has its own floor (4 in 2026, 3 in 2027); Partners additionally needs 3 games together and applies the player rules to *both* partners (FR-014a). It was previously inlined four times and the copies had drifted — do not reintroduce a local copy.
- **Guest accounts (2026-10-23, migration 087).** `profiles.is_guest` marks a shared login walk-ins play on (first one: `workislife99@gmail.com`). Admins toggle it on the Players page (Guest / Not guest, next to Active). `fetchEligibility` drops guests, so they never appear on an all-time board, award, badge or podium; session views still show them. Decided: real players' games with or against a guest still count in their own all-time stats (counted from raw rows, so unchanged); pairs with a guest drop off Partners via the both-partners rule. ~~A guest can still appear in another player's Best partners / Toughest opponents on My Profile~~ (those two lists were removed 2026-12-21, see Whole-app redesign).
- **`ATTENDANCE_AWARD_EXCLUDED` (was `BOARD_EXCLUDED`) gates three awards** — 📅 Most Sessions Joined, 🔥 Attendance Streak and (since 2026-10-04) 🐦 Registration Early Bird — because those are counts an organiser who attends everything would hold permanently. It deliberately does **not** touch any ranked board: every board scores a rate (win rate, or a cheer share of the player's own total), and a rate cannot be won by turning up more often. It was briefly moved inside `fetchEligiblePlayerIds`, which silently excluded those accounts from Individual and Partners — boards that had never excluded anyone. Do not put it back there.

- **🐦 Registration Early Bird = average points per session (revised 2026-10-11, owner chose option A).** In every
  finished session the first 5 *self*-registered players score 5-4-3-2-1 (6th+: 0); score = points ÷ sessions the
  player registered for themselves; needs **8** such sessions; ties go to more 1st places, then share a place; top 5;
  badge for 1st. Organisers (`ATTENDANCE_AWARD_EXCLUDED`) are removed **before** places are counted; inactive players
  are hidden **after** scoring. Admin-added registrations are left out of the denominator (those players had no
  chance to be early; 131 such rows on prod). **Why:** the old points total followed attendance (r = 0.60); the average
  far less (0.32). Prod top 5 at switch: Anthony 3.69 (48 in 13), Ronwald 3.45 (76 in 22), AJ 2.29, Jax 2.25, Len 1.73.
  Rejected: B "% of sessions in the first 5" (r = 0.42, treats 1st like 5th) and a 5-session minimum (Jerome led on 6
  sessions). History: a points total from 2026-10-04 (briefly last-8-sessions), before that "first to register for the
  latest-dated session". Logic `lib/earlyBird.ts` (pure, tested), data `lib/earlyBirdData.ts`.
- **My Profile computes its own award badges.** It has to agree with the Awards tab, so it calls the same `fetchEligibility` (season scope; held until 4 played sessions in the current season) and `rankCheerShares(..., { maxPlaces: 1 })`, resolving a tie to nobody the same way. The two files diverged once already, showing badges on profiles that the leaderboard did not award. Change one, check the other. **One deliberate exception since 2026-10-06:** the six cheer awards ("Top Fierce Offense" etc.) were removed from the Awards tab because the Cheers tab already ranks every category, but the owner chose to keep their badges on My Profile. Do not "fix" that mismatch.
- **Awards boards show a top 5 (`AWARD_PLACES` in `lib/denseRank.ts`, 2026-10-06),** matching Cheers (Individual and Partners show 10). Early Bird and Win Streak read the same constant, so the awards can't drift apart.
- **The Awards tab looks like the Cheers tab (2026-10-06).** One award at a time behind a four-way switcher (📅 Joined, 🔥 Streak, 🐦 Early, ⚡ Wins), then the award's name, its rule, and a top 3 drawn through `RankedBoard`, the same medal podium every tab uses (dense places, ties share a place). It replaced a stack of bespoke cards, the only tab that looked different. Award rows carry `playerId/name/value/rank` plus a unit ("sessions", "in a row", "points", "wins in a row"). Most Sessions Joined and Attendance Streak became top 3 the same day; Attendance Streak still means the longest run of consecutive finished sessions ever. The profile's 📅 badge follows 1st place and is shared on a tie.
- **⚡ Win Streak = best run ever (revised 2026-10-11, owner).** Longest run of consecutive *match* wins a player has
  ever had; a loss or a 1–1 draw ends a run but the best is kept; abandoned matches skipped; minimum 3; active players
  only; top 5; no organiser exclusion. Counted in matches, not games (May–July two-game matches turned an 18-match run
  into "30" per game). **Why best-ever:** the first version (current run, 2026-10-06) punished one bad game — the
  leader on 7 dropped to 0 on a single loss — and only 2 of 19 active players were ever on the board. Best-ever on prod
  (2026-10-11): 18, 9, 7, 7, 6, 6; follows matches played only slightly among active players (r = 0.26). Accepted cost:
  the 18 from May–July may hold 1st for a long time. Rejected: best run in the last 8 sessions (9, 7, 6, 5, 5, 5) and
  "draws don't end a run" (same numbers today; draws only happen on split-scoring nights). Logic `lib/winStreak.ts`
  (`winRuns` returns current and best; ranking uses best), data via `lib/matchAwardsData.ts`.
- **🎲 Against the Odds — "Giant Slayer" in code (built 2026-10-06, top 5 on the Awards tab, profile badge for 1st).** Owner renamed it the same day and picked the 🎲 emoji on 2026-10-07; the label lives in `lib/awardBoards.ts` (short "Odds") and the board key stays `giant-slayer` so saved celebration state and `?award=` links keep working. Replays every
  *game* (not match) in recorded order, counted like the profile: a 1–1 is one win and one loss. Going into
  each game, a player's win rate is their record over every earlier game, all sessions; a pair's strength is
  the two players' average. The pair **20+ points** weaker is the underdog; winning that game is an upset.
  Score = upsets ÷ underdog games; needs **4 earlier games** before a player's win rate is used (any of the
  four short of that skips the game) and **3 underdog games** to be ranked; ties share a place (exact
  fractions). Active players only, no organiser exclusion. Settings were tuned by the owner in
  `temporary_files/giant-slayer-tuning-report.html` (prod data): per game the weaker pair still wins 35–43%
  below a 20-point gap and ~21% from 20 to 25, which is why 20 and not 10 (10 was only the cut-off when counting
  matches). Prod at these settings: 107 underdog games, 21 upsets, 11 qualify. Uses **public win rates only**;
  levels are private. Logic `lib/giantSlayer.ts` (pure, tested); `lib/matchAwardsData.ts` reads the match
  history once for both Win Streak and Giant Slayer (replaced `winStreakData.ts`). Rejected along the way:
  levels (private), match-based counting (owner: 1–1 is a win and a loss), Streak Breaker (count tracks
  matches played, r = 0.81).
- **Award ideas measured and rejected (2026-10-06), so they aren't re-proposed:** Fan Favourite (opponent share of cheers is ~2/3 for everyone by construction); Player of the Session (the session Leaderboard tab already ranks a night); Most Improved by win rate (noise: the top +20 came from 6 games) and by level rise (impossible: `profiles.level` has no history, `session_registrations.level` is a mostly-NULL per-session override); All-Rounder by cheer spread (biased to heavy players: 79% vs 89% spread under/over 45 cheers; top five within 1.4 points); Most Versatile (partners are assigned by the generator). 🎲 Giant Slayer was built (see its own entry) and 🧹 Clean Sweep (19 perfect nights in 28 sessions; leaders 5, 2, 2). Needs new data: paid-at time (prompt payer), game scores (clutch).
- First place borrows the existing `--gold` token that the award toast uses, so the app has one gold. Silver and bronze use palette values; bronze is `amber-700` rather than an orange, because an orange wash on the dark card reads as the destructive red.
- **There are two gold tokens, and the split is deliberate.** `--gold` is the medal, border and wash colour (`#FFB200` dark, `#B87A00` light); `--gold-ink` is its text pair (`#FFB200` dark, `#8A5A00` light). One hex cannot do both jobs in light mode: as a border it needs 3 : 1, as text 4.5 : 1, and a gold dark enough for text (`#8A5A00`, 5.58 : 1) renders *darker* than the `amber-700` bronze medal below it on the podium. In dark, `#FFB200` clears both floors on `#1A1025` (10.8 : 1), so the two coincide. Use `text-gold-ink` for any gold lettering and `gold` for everything else.
- **Cheer boards are shares, never counts.** Cheering is compulsory — `PlayerLayout` replaces the whole page with the cheer gate until you have cheered all three other players in the match, and a skip only survives until the next reload. So `cheers_given` and `cheers_received` both come out at three per match played: they rank attendance while looking like they rank merit. Both boards and both awards (🌟/🙌) were removed for that reason; 📅 Most Sessions Joined already says the same thing honestly. The one real choice is *which of the six types*, so the six category boards score `category ÷ cheers_received` with a `MIN_CHEERS_RECEIVED` floor (15 ≈ one session). Do not reintroduce a raw cheer count as a ranking — a count still rewards whoever played most.
- `cheers_received` is exactly the sum of the six category columns (migration 036 increments the total and one category by 1 per row), which is what makes a player's six shares sum to 100%. Any new cheer type must update that trigger or the shares stop adding up.
- `RANK_ICON` (medal-then-digit) is gone. Every ranked surface uses the podium/chip treatment, and the numbered chip is one shared `RankChip` at a fixed 34 px.
- **The Cheers tab shows one category at a time**, behind a six-way switcher. Six stacked boards meant up to eighteen medals per screen — a gold that repeats six times is decoration, not a placing — and the tab measured 3,920 px with only three qualifying players. One at a time it is 1,600 px with exactly one gold. Do not restore the stacked layout.
- **The switcher itself is a `grid-cols-3` (two rows of three), not `grid-cols-6`, as of 2026-09-19.**
  Six simultaneous chips in one row blew past the review's ≤4-visible-options guideline. Chip labels
  also went `text-[8px]` → `text-[11px]` — 8px was below even the 11px functional-text floor other
  undersized text elsewhere in the app was fixed to. Rejected in
  `docs/visual/cheer-switcher-options.html`: a horizontal scroll strip (reintroduces a pattern the
  project otherwise avoids) and a single dropdown (loses the emoji/color identity per category).
- **The six cheer types live in `src/lib/cheerTypes.ts`** (`CHEER_CATEGORIES`, `signatureCheer`) with slug, emoji, name, short label and bar colour. Both the leaderboard switcher and the profile bar read it, so a seventh type is added once. Bar colours are fixed hex tuned against `--card`, not tokens — revisit if a light theme lands.
- **My Profile carries a "Cheered for" card** between Sign out and Awards: strongest cheer type, its share, and a bar splitting the player's cheers across all six. It replaced a Cheers section that repeated the same six percentages as stat cards.

## Match generator

- **The engine is three phases over one matrix** (`src/lib/matchGenerator.ts`): `buildAssignment` fills
  `string[][]` (one row per game, four ids), simulated annealing mutates it with exactly two moves
  (`mutateCrossSwap`, `mutateRowSwap`), and `formTeams` picks each row's 2 v 2 split by level. Fairness
  is by construction in phase 1; everything else is the scorer.
- **Pinned opening games (2026-09-12).** `GenerateOptions.pinnedMatches: PinnedMatch[]` fixes games
  1..k with the admin's exact team split. Three hooks, nothing else: rows seeded first (each pinned
  player's target decremented, `prevMatchPlayers` seeded from the last pin), both mutators draw from
  `[k, length)`, and `assignmentToMatches` passes rows `< k` through `formPinnedTeams` instead of
  `formTeams`. **The scorer deliberately still sees pinned rows** so rest, streaks and fairness are
  optimised around them. A pinned game leaves as an ordinary `GeneratedMatch`; lock, boards and the DB
  `CHECK` are untouched.
- **UI is Option A: a *Fixed Opening Games* section inside the generator Settings**, one row per
  `sessions.court_count` (those are the games that start together). **Closed by default** (2026-09-12)
  as a `<details>` like *Scoring Weights*, with a gold *N pinned* chip on the summary and an effect that
  opens it whenever `pinnedCount > 0` — a pin that is set but out of sight would silently fix game 1
  every week. Rejected: an "Advanced" switch hiding it with Scoring Weights, and a link under the
  Generate button (`badminton-v2/docs/visual/fixed-opening-games-hidden-options.html`). Pins are a prefix — game 2's
  checkbox is disabled until game 1 is pinned, and unpinning game 1 clears game 2. Stored as
  `settings.pinnedGames: Array<MatchSlots | null>`, which reaches `sessions.generator_settings` on lock
  like every other setting. Rejected: pinning from the preview (needs edit-before-lock, which does not
  exist) and an always-visible card (two cards of height every week for a rare action). Mocks in
  `badminton-v2/docs/visual/seed-match-options.html`.
- **Warn, don't block, on the admin's explicit choices**: the same player in two pinned games, or a
  pinned four over `maxSpreadLimit`, both `toast.warning` and proceed. Blocked with `toast.error`: a
  half-filled pin, a repeated player (via `validateMatchPlayers`), or a pinned player no longer
  registered. The engine throws on the same conditions as a last line of defence.
- **`FourSlotPicker`** is the one four-dropdown Team 1 / Team 2 component; the locked-stage edit form and
  the pin rows both use it. It was inlined twice before — do not add a third copy. `CourtTabs` has its
  own `PlayerSelect` + `EditFormInline` for the live court view (different field names, `t1p1Id`), used by
  both the court card and the queue — the queue used to carry a byte-identical copy with no guard.
- **Picking a player who already holds a slot swaps, it does not block (2026-09-12).** `assignSlot`
  (`src/lib/matchSlots.ts`) is the single rule for every four-slot form: same player elsewhere → the two
  slots trade; otherwise substitute. The option reads "Name ⇄ swap" instead of being disabled. A swap only
  permutes the same four ids, so `matches_distinct_players_check` and `validateMatchPlayers` are never at
  risk. Rejected: tap-two-slots (a new gesture, needs a cancel) and a three-row 2v2 pairing picker (most
  direct but ~110 px taller) — both in `badminton-v2/docs/visual/match-edit-swap-options.html`.
- `generateSchedule` (single-pass) is kept only for tests and API compatibility; the app calls
  `generateScheduleOptimized`.
- **Command-line scheduler (2026-11-20):** `scripts/schedule/schedule.ts` (`npm run schedule -- sessions|show|generate|save`)
  lets Claude make a schedule from a prompt. Why a script, not an MCP server: smallest thing to trust; owner chose it.
  Panel defaults + settings → engine options moved to `src/lib/generatorSettings.ts` and `buildRegisteredPlayers` to
  `src/lib/registeredPlayers.ts`, so panel and script cannot drift. Connects with `pg` straight to Neon (dev default,
  `--prod` live) using `badminton-v2/.env.schedule` (`NEON_DEV_URL`, `NEON_PROD_URL`), endpoint-checked. `save` locks
  the exact draft (engine is random), writes what Lock writes in one transaction, refuses on roster change / existing
  games / status ≠ `registration_closed` / `--quick` draft. Drafts: `temporary_files/schedule-drafts/`.
- **Late arrivals are script-only (2026-11-20, owner: one-time need, don't touch the engine or app).**
  `--late "Ging,Earl=5"` runs the unchanged engine 6 times, re-orders each result's whole games (same teams) so no
  late player plays before their game, scored with the exported `evaluateSessionScore`, keeps the best. Rejected:
  an `availableFrom` option inside the engine (built, then reverted at the owner's request). Limit: re-ordering
  cannot change who plays together, so a very late player keeps their full game count only if their games fit.
- **The engine silently drops games it cannot fill** (e.g. `maxSpreadLimit` 2 with an isolated L8 player: 11 asked,
  10 built). The panel shows it only as Game Count Violations; the script warns explicitly. Not fixed in the engine.

- **The First-on-court rule (2026-09-13).** The engine now takes `courtCount`
  (`GenerateOptions.courtCount`, **default 1** so every old caller is unchanged). Games
  `1..courtCount` open the night together — the same set `MatchBoard.tsx` captions *"First on court"*
  — and a player from one of them who reappears at or below `courtCount * 2` is charged
  `openingRepeatPenalty * (gameLimit - gap)`, default **400**. Graded, never flat: at 14–15 players
  the window holds 16 seats so at least one repeat is *forced*, and a flat penalty would let the
  optimiser pick Game 1 → 3 (same-court restart) over Game 1 → 4 (the widest option). Also enforced
  inside `buildAssignment`, not only priced, so it never has to outbid the gender weights (100–250);
  the filtered pool is tried first and the full pool second, because at 8 players the filter leaves
  exactly 4 candidates and slicing there returns a gender-invalid row.
- **Why `openingRepeatPenalty` is 400 and not smaller.** The general rest target stayed court-blind,
  so `earlyRestReward` still pays **+300** for a gap-3 pairing at 2 courts. Anything ≤ 300 leaves that
  pairing profitable and changes no decision.
- **`forcedOpeningRepeats(courtCount, playerCount)`** is the one definition of the audit floor:
  `openingGameLimit * 4 - playerCount`, floored at 0. 15 players on 2 courts → 1 forced, so a tile
  reading 1 is optimal. Without it a bare count reports success as failure.
- **Named scoring-weight presets (migration 081, 2026-09-19).** `generator_presets` (id, name, settings
  jsonb, created_by, timestamps) is admin-only RLS — not moderator — because `MatchGeneratorPanel` is
  only ever rendered from the admin branch of `SessionView.tsx`; moderators hit an `isModerator` early
  return before reaching it, so this mirrors an existing boundary rather than opening a new one. A
  preset's `settings` is `Omit<Settings, 'pinnedGames' | 'wishlistStr'>`
  (`toPresetSettings()`, `MatchGeneratorPanel.tsx`) — pins and the wishlist name *this week's* specific
  players, so switching presets never touches either field; a preset is a scoring philosophy, not a
  roster. UI is a `<select>` at the top of Settings (Defaults / saved presets / "+ Save current as new
  preset…") plus a two-tap Delete, matching the Lock/Close confirm pattern. Rejected in the options
  page (`docs/visual/match-generator-presets-options.html`): a dismissible "load last session" banner
  (opt-in but costs a tap every week) and a silent auto-load from the last locked config (fastest but
  risks the admin not noticing they're running last week's tuned values).
- **Scoring Weights render as four labeled groups**, not one flat 12-item grid: Fairness & Pacing,
  Gender Rules, Rest & Opening, Rewards (`WEIGHT_GROUPS`, `MatchGeneratorPanel.tsx`, 2026-09-19). The
  flat grid blew past the review's own ≤4-visible-options guideline. Rejected: collapsing each family
  behind its own `<details>` (adds a new disclosure pattern per group) and a "common 2 / advanced 10"
  split (picking the "common" weights needs real usage data the app doesn't have).
- **Every Match Rules/Optimizer slider now has a paired editable number box, and every Scoring Weight
  now has a paired slider (2026-09-19)** — previously sliders were drag-only and weights were
  type-only, so "tune a number" was two different controls depending which section you were in.
  Weight sliders use a guessed comfort range (`WEIGHT_GROUPS[].max/step`, roughly 2-3x the default);
  the number input stays unbounded so typing past the slider's max still works — the slider is an
  accelerator, not a ceiling. Options compared in
  `docs/visual/match-generator-input-consistency-options.html`.
- **`title=` hover tooltips are gone from the Match Generator; `HelpPopover` is tap-to-reveal instead
  (2026-09-19).** Hover-only help is unreachable on the touch device this panel is meant to run on
  courtside. `HelpPopover` (`MatchGeneratorPanel.tsx`) is a small `<button aria-expanded>` + absolutely
  positioned panel that closes on outside click; used by `SliderField`'s info icon, `CheckField`'s
  help text, and all 12 weight rows. **When nesting this (or any button/icon) inside a `<label>`,
  `preventDefault()` + `stopPropagation()` on the icon's own click handler are both required** — without
  them, tapping the icon also toggles the label's wrapped checkbox (caught live while building the
  option-comparison POC, not just in the real component).
- **All 35+ form controls in the Match Generator settings panel have real accessible names
  (2026-09-19).** Every `SliderField`/weight-row input previously had a `<Label>` rendered as an
  unassociated sibling — no `htmlFor`/`id`/`aria-label`. Fixed via `useId()` per field
  (`htmlFor`/`id` pair) or an explicit `aria-label` on number inputs sharing a label with their
  checkbox. Verify with a live DOM check, not just the accessibility tree — see the a11y sweep pattern
  used throughout this session (query every `input/select/button`, confirm each resolves a non-empty
  accessible name via wrapping label, `label[for]`, or `aria-label`).

## Subs on the live court screen

- **Ranked, not alphabetical (2026-10-08).** `SubsPanel` (`src/components/SubsPanel.tsx`) opens from Subs on a court card or a queued game. The admin taps "Who's out?" (one of the four), then each eligible player shows rank + reason ("Lv 3 (same) · 5 games · next G7") and one-tap **Sub in** → inline confirm → `editMatch` via `assignSlot`.
- **Order** (`rankSubstitutes`, `src/lib/substitutes.ts`): admin ★ picks (pick order) → closest level to the player out → fewest games tonight (finished + on court + queued) → most rest before their own next game (tie-break only) → name. Unknown level sorts last on rule 2. In a standard night everyone has 4 games, so rule 3 only bites after a sub or no-show.
- **★ picks: max 2, per session, in `sessions.sub_picks uuid[]`** (migration 085, CHECK `cardinality <= 2`, applied to dev + prod via MCP). Shared in the DB, not localStorage, so every phone sees the same stars. Only admins can write them (existing "sessions: admin all" policy); moderators see stars read-only.
- **Levels hidden from moderators** — they get the same order with "N games · next G7" only. Levels come from `useSessionLevels` (override ?? profile level).
- **Eligibility = queue order, not game number.** On court now, the target's four, and the game that starts right after it (first queued game for a game on court; queued games either side for a queued one) are blocked. The old `nextGameNumber(N)` (N+1, 3 for games 1–2) blocked a game already on court on 2 courts. At 14 players / 2 courts usually only ~2 are eligible; 16 players → ~4.
- **Rejected:** an LLM call (no edge functions exist; adds key, latency, non-determinism for a 4-key sort), a "swap" with the late player (owner: problematic), and tiebreaks for time since last game, gender, repeat partners, sub-load spread. POC: `temporary_files/subs-ranking-poc.html`.

## Match schedule board

- **`/match-schedule/session/:id?show=all` renders `AllMatchesView`, which draws
  `src/components/MatchBoard.tsx`.** The board sorts by *state*, not by game number: live games are
  full 2-versus-2 bands, the next three are medium rows, the rest are one-liners, and played games
  fold behind a disclosure with the winner. Chosen over a timeline and a person-first layout;
  options and trade-offs are preserved in `badminton-v2/docs/visual/match-schedule-*.html`.
- **Grouping by court was rejected and cannot work.** A court is assigned only when the admin sends
  a game on, so `useAdminSession` returns `queued` with no court. With two courts running, eighteen
  of twenty games would fall into an "unassigned" column. Any court label on a queued game has to
  read something honest like "first open court", never a number.
- **`--court2` exists because two tints of `--primary` are indistinguishable at 20 px.** Court 1
  uses the brand purple; court 2 is teal (`#1F6F6B` light, `#4FD1C5` dark).
- **Zone wording is status-dependent.** Before `in_progress` the headings read *Starts with* /
  *First on court*; after, *Up next* / *First open court*. Nothing is "next" and no court is open
  before the session starts.
- **`Starts with` holds exactly `sessions.court_count` games; `Up next` previews three.** These are
  two different claims, which is why one literal could not serve both: before the whistle the zone
  states what actually goes on court, and that number is the court count; during play it is just a
  queue preview, where three is arbitrary but harmless. With the zone capped at the court count,
  `Game N of the night` became unreachable and every row in it reads *First on court*.
- **The zones are suppressed when the board is filtered to one player** (`playerFiltered`), because
  they rank by position in the array `MatchBoard` is handed — and a filtered array is not the session
  queue. Game 7 was captioned *First on court* simply for being that player's earliest. A filtered
  list is one flat *Upcoming* run in queue order with no position captions. `On court now` and
  `Played` are unaffected: they read `status`, not position.
- **`Game N` is the largest text on a match card** (20 px, bold, full contrast) — it is what a player
  scans the card for. Both `MatchupBand` and `PersonalGameCard` render the shared `GameNumber`
  component; they previously held byte-identical copies of the line and one was left behind when the
  other was changed.
- **The tabs on `/sessions/:id` are `My Games` / `All Games` / `Leaderboard`** (`TAB_LABELS` in
  `SessionPlayerDetailView.tsx`). The player vocabulary is *games*, not *matches* or *schedule*. The
  `All Matches ↗` link that sat below the receipt block on that page is gone — it duplicated the tab
  directly above it. The one on `/match-schedule/:nameSlug` stays, because that page has no tab bar.
- **The payment banner links to `/sessions/:id`, it does not repeat the receipt upload.** Payment
  otherwise lives entirely on `SessionPlayerDetailView`, so a player could study their games all
  night without being told they still owe. One derivation, one upload flow.
- **Matches render on three surfaces, not two.** `/sessions/:id` → Schedule tab
  (`SessionPlayerDetailView`, and the only one with the GCash QR), `/match-schedule/session/:id/:slug`
  (`ScheduleView`), and `?show=all` (`AllMatchesView`). The first is the one players actually land
  on. All three now draw from `src/components/MatchBoard.tsx`: `PersonalGameCard` for the two
  personal lists, `MatchBoard` for all twenty. `GameCard` and `StatusChip` are gone.
- **The personal lists deliberately do not use the board's zones.** Sorting five games into
  "on court / up next / later" gains nothing and costs a predictable order. What carries over is the
  weight: your live game is a full band, everything else is a compact row.
- **A personal row must name the player — and show them (2026-10-09).** Rendering only the partner reads as though
  the partner is playing the pair alone — "Boyet vs Chito & Dan" instead of "Ana & Boyet vs Chito & Dan". The compact
  My Games row now reuses the All Games "Later" row (`MiniBand`: you + partner, "vs", opponents; both pairs by name),
  owner's call: "follow what All Games looks like". It used to drop your own face, which read as a lopsided
  "partner v opp opp". Only the personal Win/Loss/Draw/Next chip differs from All Games.
- **`/match-schedule/session/:id` without a slug is not a dead end.** `PlayerListViewInner`
  auto-redirects a signed-in, registered player to their own slug with `replace: true`
  (`src/views/PlayerView.tsx:216`). An admin who is not registered falls through to the picker.
- **`NoScheduleYet` is a 5-step tracker as of 2026-09-19, not 4.** Step 3 used to read "Registration
  closes · matches created" and stayed unchecked even once registration had already closed (which the
  session-card badge separately told the player) — split into two independent steps, "Registration
  closes" and "Matches created". Takes a new `registrationClosed: boolean` prop, derived at each call
  site from session status (`status !== 'setup' && status !== 'registration_open'`), not assumed.
  Options compared in `docs/visual/schedule-step-tracker-options.html`.
- **`NoResultsYet` (`MatchBoard.tsx`, sibling to `NoScheduleYet`, 2026-09-19)** replaces the bare "No
  games completed yet." text on `TodayView` and the session-scoped Leaderboard tab — same dashed-card
  icon+heading language as `NoScheduleYet`, deliberately *without* its step tracker (no
  registration/payment step is left to show once games are already being played).

## Court announcer (2026-10-26, migration 088)

- **What:** the live-board tablet (already on the Bluetooth speaker, Spotify alongside) calls each new game: "Court 2 … Game 5 … AJ … and … Jaz … versus … Sim … and … Kurt". The game number is the board's queue position and reuses the 1–9 number clips (above 9 → computer voice).
- **Prerecorded, not TTS** (owner's choice): names mispronounced by text-to-speech; clips recorded by the **admin** (names on Players page, fixed words on Settings: "Court", "Game", the numbers 1–9, "and", "versus" — the number is its own clip so any court reads "Court" + number; owner rejected one clip per court and a court-less "please proceed to the available court"). Two ways in: Record (mic, tap start/stop, 5 s cap) or Upload (any file the browser decodes). Both go through `processClip` (`lib/clipAudio.ts`) → trimmed, peak-normalised 22.05 kHz mono **WAV**, so iPhone/Android recording formats never reach the tablet.
- **Storage:** public bucket `announcer-clips` + table `announcer_clips (key, path, updated_at)`; key = player uuid or `phrase:*`. Public read because the live board has no login (a clip is just a spoken name); admin-only write.
- **Tablet:** 🔊 chip on `LiveBoardView`. Switching on (must be a tap — browser audio unlock) downloads *all* clips into the Cache API keyed by URL `?v=updated_at` (re-record → fresh download), decodes once, holds a screen wake lock. On/off remembered in localStorage; after a reload it shows "Tap to turn sound on".
- **When it calls:** `detectNewGames` compares each court's current match id with the last seen — not object identity (`useCourtState` rebuilds objects every load). First load and reloads are seeded silently; tracking runs even while off so switching on never replays old games. One promise queue serialises calls; `speak`/`playBuffer` have time caps so a missing `end` event can't stall the queue.
- **Pacing:** each call is said **three times** (0.7 s apart). Words are 40 ms apart (0 ms before the court number, game number, "and" and name 2, so "Court 2", "Game 5", "name1 and name2" run together), and every clip is re-trimmed on load to 20 ms padding (saved clips keep 80 ms) — at 120 ms gaps + 80 ms padding the owner found it too slow.
- **Fallbacks (revised 2026-10-27):** any word with no clip (name or fixed word) → computer voice for just that word; the rest still plays from clips. Consecutive unrecorded words are joined into ONE utterance (each `speak()` pays the engine's start-up lag), with commas before team 1's first name and before "versus". Whether the default system voice needs internet depends on the tablet's voice (network voices do) — unverified. Earlier rule (whole call by computer voice) dropped at owner's request. Admin can delete a recording (Delete button on Settings words and Players names); no migration needed, 088 already allows it.
- Rejected: "Next up" calls (owner: only the game starting now); per-player self-recording (admin records all); announcing from any admin phone (the tablet is the one device on the speaker).

## Warmups (2026-12-13, migration 107 on Neon dev + production, owner OK; deployed with main 0b50e0f)

- **What:** My Profile → "Warmups" row (one line, same height as the compacted Appearance row) → `/profile/warmups`,
  a numbered list; each row opens its video in a new tab. Every signed-in player reads it; **admins only** edit it on
  Settings → Warmups (owner picked the Settings card over an Edit button on the page; POC
  `temporary_files/warmups-page.html`). Moderators can't edit.
- **Table `warmup_exercises`:** name, how_to (grey line under the name), video_url, sets, amount + unit
  (`reps`/`s`/`min` — separate columns so every row prints "1 set × 10 reps · hold 3 s" the same way), hold_seconds,
  per_side, position. Seeded with the owner's 15 exercises. Reorder only via `reorder_warmup_exercises(ids)` (one
  statement; refuses a stale list). Formatting/validation in `src/lib/warmups.ts`; test `scripts/neon/tests/warmups-rls.sql`.
- **Video links accept any http(s) site** (owner, 2026-12-13) — first build was YouTube-only and was corrected.
- Live data has drifted from migration 107's seed by design (admins edit on Settings); the migration's list is the
  starting point only, never a source of truth for current links.
- **Not shown to players** (owner): the "exact / not exact" notes on whether a video matches the exercise.
- Number 106 stays reserved for the counter removal (step C), so warmups took 107.

## Cool-down (2026-12-20, migration 109 on Neon dev + production; deployed with main 4078789; plan `tasks/cooldown-plan.md`)

- **Storage: option A** (owner, 2026-12-20) — same `warmup_exercises` table with `routine` = `'warmup'|'cooldown'`
  (default `'warmup'`). Reason: same fields and rules; one lib/editor/page/test. Rejected: own `cooldown_exercises`
  table (duplicated policies/fn/test drift); new `routine_exercises` table (breaks old builds, most risk for a name).
  Decision page `docs/visual/decisions/decision-cooldown-storage.html`.
- Old `reorder_warmup_exercises(ids)` kept, scoped to warmups, so phones on the old build still reorder.
- Videos: public YouTube clips, each ≤ 2:00 (owner); the physio app's own clips can't be linked. Not enforced in the app.
  Seeded 14 clips all < 1:00; owner OK'd them 2026-12-20. Live data may drift from the seed (admins edit on Settings → Cool-down).
- UI: My Profile → "Cool-down" row (Snowflake icon; Warmups row uses Flame — owner picks 2026-12-20) → `/profile/cooldown`; Settings → Cool-down card. Same
  `WarmupsView`/`WarmupsCard` components with a `routine` prop.

## Gallery + bottom navigation (built 2026-11-21; live on production)

- **Plan, every owner decision and rejected option:** `tasks/todo.md` "Photo Gallery". Mocks:
  `temporary_files/gallery-final-poc.html`, `temporary_files/top-bar-options-poc.html`.
- **Navigation is a bottom tab bar** (`BottomTabBar.tsx`, replaced `TopNavBar`): Sessions · Leaderboard ·
  raised rabbit = Home (`/`) · Gallery · Profile (+ Admin for staff). No top bar. Admin's Admin tab opens a
  sheet (Admin home, Players, Inventory, Finance, Settings); a moderator's goes straight to `/admin`.
  `--tabbar-h` (index.css) pads pages; the Cheer later bar sits at `--tabbar-h + 2rem` to clear the rabbit.
- **Storage: Neon private bucket `gallery`** (not Supabase: its 1 GB is org-wide and full of receipts/clips;
  not R2: needs `mrkws.com` DNS moved off Spaceship; not Drive: direct links unofficial). Photo traffic
  shares Neon's **5 GB/month** with the app — over it Neon suspends compute (whole app down). Photos are
  **1600 px long edge, cap 400 KB** + 400 px thumb (cap 45 KB), shrunk on the phone (`galleryImage.ts`,
  WebP else JPEG). Was 1280/260 KB until 2026-11-29; raised because a portrait photo's long edge is its
  height, so 1280 gave only ~960 px across against a 3x phone's 1170 — every portrait was upscaled in the
  full-screen viewer. Cost ~+100 MB/month transfer (~2% of the cap). **The real egress multiplier is the
  signed-URL window**: GET URLs are restamped every 3 days (`WINDOW_MS`, `functions/gallery/handler.ts`), so
  despite `immutable, max-age=1y` each viewer re-downloads what they look at ~10x a month. Widening that
  window is a bigger lever than shrinking photos. Tool: `temporary_files/gallery-resize-1280-vs-1600.html`.
- **Rules live in the DB** (`scripts/neon/migrations/092_session_photos.sql`; test:
  `scripts/neon/tests/gallery-rls.sql`, 23 checks, always rolls back (03, 16, 17, 18, 21, 22 are stale since 093 — they assume complete = locked); window changed by `093_gallery_open_until_closed.sql`):
  upload while the session is **open** = `in_progress`, or `complete` with `closed_at` null (owner 2026-11-22:
  photos allowed after Finish Session until Close), and registered; **up to 5 per player per session since 2026-11-30 (migration 097: the insert trigger counts under an advisory lock; was a one-per-player unique index; client mirror `PHOTOS_PER_PLAYER` in `galleryApi.ts`, change both together)**, admins
  exempt via trigger-set `by_admin`; edit/delete own while open; client mirror `isGalleryOpen()`; view needs non-guest + `sessions_attended ≥ 1` (own photo always); admin anything.
  Moderators = player rules (owner confirmed 2026-11-21).
- **`gallery` Neon Function** (`functions/gallery/`) holds no DB password: every row read/write uses the
  caller's own token via the Data API, so RLS stays the only gate. File keys are derived
  (`<session>/<id>/v<version>[-thumb]`), never stored. GET links are signed at the start of a 3-day window,
  valid 7 days → same URL all window → phone cache works (verified: a 2-day-old signature opens; unsigned 403).
- **Bucket setup per branch:** `neon bucket create gallery --branch <b>` then
  `npx neon-env run --project-id lucky-heart-02739020 --branch <b> -- node scripts/neon/gallery-bucket-setup.mjs`
  (sets CORS for the site + localhost, self-tests). Deploy the Function alone with `neon functions deploy
  gallery --branch <b> --src functions/gallery/index.ts --env SUPABASE_URL=… --env DATA_API_URL=… --env
  GALLERY_BUCKET=gallery --env ALLOWED_ORIGINS=…` — a full `neon deploy` also redeploys seal/keepalive and
  needs their secrets. Client needs `VITE_NEON_GALLERY_URL`.
- **Add photo = small text button at the right of the album name (owner, 2026-12-23),** on the list and the album page. It replaced a
  dashed tile that took a full photo place in every album (all albums for an admin). Players see "4 of 5 left" beside the photo count.
  Rejected: icon only (no words), slim full-width row (longer page). POC: `temporary_files/gallery-add-photo-options.html`.
- **Your own photos have a 1.5 px dashed gold edge in the grid (owner, 2026-12-23; a solid 3 px edge was too loud),** not the "You" label (too big). The opened photo still says
  "You". Rejected: no mark, gold dot. The lock on own photos of a closed session stays. POC: `temporary_files/gallery-own-photo-options.html`.
- **Not built:** automatic sweep of abandoned (never-ready) uploads — the Functions hold no DB credential.

## Courts on player screens

- **`PlayerCourtTabs` (`src/components/`) draws every court in the session, one card each**, whether or not the viewer is playing on one. It renders through `MatchupBand` from `MatchBoard.tsx` — the same card the All matches board uses for "On court now" — so a court looks identical everywhere and there is one implementation.
- It is used by **both** `/sessions/:id` and `/match-schedule/session/:id`. It lived inside `PlayerView.tsx` while only the second route used it, so when session cards started linking to `/sessions/:id` players silently lost the overview; the single court they still saw was the `COURT n` chip on their own `PersonalGameCard`, which follows *their* game and vanishes when it ends. A per-player court chip and a session-wide court strip both say "COURT 1" — do not mistake one for the other.
- Both routes **skip the viewer's playing match** in the personal list, because the strip above already shows that court in full. An idle court still gets a card naming what is next on it, so a two-court session never visually shrinks to one.
- `useCourtState` carries `team1`/`team2` with avatars *alongside* the older `t1p1..t2p2` name fields. The names were kept so `LiveBoardView` (kiosk) and `CourtCard` are untouched — do not remove them without checking those two.
- **A change in `useCourtState` is never kiosk-only.** Three views mount it: `LiveBoardView` (the
  tablet), `PlayerView` and `SessionPlayerDetailView` (both player phones). Every player's phone runs
  the 5-second poll too. Verify on a phone as well as the tablet. `CourtCard` by contrast is rendered
  only by `LiveBoardView` and is admin-gated — and `CourtTabs.tsx:44` defines a *different* local
  function also called `CourtCard`, used on the admin screen. Do not confuse the two.
- **`next` on a court slot: idle courts claim the queue in court order (revised 2026-10-09).** `buildCourtSlots`
  gives the k-th *idle* court `queued[k]`, because Start Session (`buildStartingCourtAssignments`) fills idle courts
  in court order; a *busy* court previews the first game no idle court takes. With every court busy (most of a night)
  that is `queued[0]` on every court: promotion hands the head to whichever court finishes next. The old rule gave the
  head to every court, so before the first game both courts said "Game 1" (prod bug, 2026-10-09). `queued[index]` by
  court number stays wrong (it promised court 2 a game it never gets). Copy stays *Next in queue*.
- **Player names and avatars come from a 60-second TTL cache** (`src/lib/profileCache.ts`), not a
  fetch per refresh. Two rules hold it together, each with a failure mode attached: only ids the
  cache has never seen are fetched (which is what keeps a mid-session *substitution* working), and
  the TTL restarts **only** on a full re-read, never on a partial top-up (otherwise a trickle of
  substitutions pushes the window out forever and an *edited* nickname or avatar hides indefinitely).
  Caching forever is the version that quietly breaks. `fetchedAt` is deliberately `number | null`
  rather than `0`-means-never: as a plain timestamp comparison, cold start only reads as expired
  because `Date.now()` is large — invisible in production, wrong under any injected clock.
- **The kiosk finish path is 3 round trips and the local queue is never authoritative.** The two
  writes overlap, the promote uses the `data.next` prop instead of re-reading, and the reconcile
  reads `matches` and `sessions` in parallel. Because `data.next` is the tablet's own copy, two
  guards keep it honest: `isReloading` (a reload in flight means the queue may be mid-change, so
  re-read the head) and `.eq('status','queued')` on the promote (a match another device already took
  updates zero rows and is detected instead of landing on a second court). Keep both if you touch
  this — without them, reordering the queue from the admin phone can promote the stale head.

## UI copy

- **No personal names in UI text.** Write the role — `the admin`, `Admin confirms it` — and use
  they/them for it. The payment steps hardcoded "Wes confirms it" and "he checks your receipt"; the
  string is not read from a profile, so it breaks the moment anyone else administers a session.
- **GCash and bank transfer are the assumed payment methods.** Do not offer cash as the
  representative alternative — it is the rare path. Step 2's helper is one line: "A GCash or bank
  transfer screenshot is enough."
- **A helper line under a button stays one sentence.** An edge case does not earn space there; it
  makes the common case harder to read. (An admin *can* mark a player paid with no receipt, so the
  skip path is real — it just does not belong in that line.)
- **Past tense, and unambiguous.** The results list reads "A beat B" or "A tied with B". `drew` was
  correct past tense but can be read as *drawn against*; `draw` would have been wrong tense
  altogether next to `beat`.

## Decisions made, and alternatives rejected

- **Email notifications (owner, 2026-12-24; live on production the same day; migration 111).** Resend, sender "Badminton Tayo"
  `hello@badmintontayo.mrkws.com` (DNS at Spaceship; the site's CNAME stays, Resend's records sit on names below it).
  - One On/Off switch on My Profile (`email_preferences`), plus a no-sign-in stop link in each email (`/stop-emails`). Off = no emails at all.
  - **Emails follow an event, except where there is none (owner, 2026-12-24).** Daily 12:00 Manila (trigger `emails-daily`, 04:00 UTC; was 10:00): session
    tomorrow, payment due. **New sessions: the admin taps "Email players" on Admin** (`NewSessionsEmailBar`, migration 112) after opening all of them: one email
    per player for all. If nobody taps, the daily run sends it. Rejected: automatic at each opening (61 emails each, two in a day pass the 100 limit).
    At once after an admin action (app ping): moved in from the waitlist, receipt dismissed, session changed / deleted (staff choose), Finish Session for
    unpaid players.
  - **Payment is due 24 h before the session; emails go daily until paid** (a receipt awaiting confirmation pauses them). Sessions before
    `EMAIL_START_DATE` (2026-12-24) are never chased. Rejected: two reminders, then stop.
  - **No replies:** each email says to ask the admin in the group chat. Rejected: the owner's Gmail (address visible), a club Gmail.
  - Rejected: Brevo (logo on the free plan), Gmail account, three switches per email group, an hourly run.
  - Resend free: 100/day (resets 08:00 Manila), 3,000/month. Send order = urgent first; the rest waits for a later run.
  - Function `functions/emails` + `email_queue` (unique key = no doubles; facts re-checked at send time). `EMAIL_MODE=live` only on production; anything
    else sends only to `EMAIL_TEST_TO`. Settings in git-ignored `badminton-v2/.env.emails` (dev) and `.env.emails.production`, **on the owner's PC only**;
    keep `STOP_LINK_SECRET`, or old stop links die. Deploy alone: `neon functions deploy emails --src functions/emails/index.ts` with each line as
    `--env`. A full `neon deploy` needs these variables too.
  - Check a run: `neon logs query --project-id lucky-heart-02739020 --branch production --start-time <UTC> --body-contains "[emails]"` shows one line
    per pass (queued / sent / skipped / failed). An "SSL modes" line marked ERROR is only a `pg` warning.
  - The live address is a constant in `src/lib/emails.ts` (no Vercel setting needed; `VITE_NEON_EMAILS_URL` wins if set).
  - An April 2026 version was removed (migration 050, reason unknown); it sent from Resend's test address, which reaches only the account owner.
  - Plan: `tasks/email-notifications-plan.md`; visual: `docs/visual/decisions/decision-email-notifications.html`.
- **Calendar invites: a club Google account invites players (owner, 2026-12-24, option A; PARKED by the owner the same day, not built).** One event per session; **only registered
  players** are guests, never waitlisted ones. Rejected: invite file in our emails (updates doubtful, uses Resend quota), personal calendar link (hours to
  refresh, each player sets it up), "Add to calendar" button (no updates), access to each player's calendar. Plan: `tasks/calendar-plan.md`.
- **"Add to Google Calendar" button, only on the "You're registered!" page of the invite link (owner, 2026-12-24).** A plain link (`lib/calendarLink.ts`); the
  player saves the event, and it does not update later. The owner chose this page only; not on the session page.
- **Inactive accounts (owner, 2026-12-24).** To save email quota, all 39 players with no session in the past 6 months were set inactive on production
  (one time, by hand; nothing does it automatically). They see "Your account is inactive ... contact the admin" (`InactiveAccount.tsx`; before, a silent
  sign-out). The admin reactivates on the Players page. Active: 63 of 107.
- **Finishing a game is one database call (owner, 2026-12-12, option C).** `finish_match(match, outcome, promote)`
  (migration 103) marks the game complete, records the result and starts the queue head on the freed court in one
  transaction, admin/moderator only; a second tap returns `finished: false` with what is recorded. Trigger
  `matches_server_times` stamps `started_at` / `duration_seconds` with the server clock for every writer (old app too).
  Why: separate client writes could leave a court empty on a dropped signal, save a winner on a game another device
  finished, and the Live tab ignored a failed winner save; one transaction also means one live-message burst (one
  refetch per phone). Rejected: keep as is; guard rails only (still 3 requests). Visual:
  `docs/visual/decisions/decision-atomic-game-finish.html`. Migration 103 on dev + production 2026-12-12.
- **Finish Session sends games still on court back to the queue (owner, 2026-12-12, option B).** Trigger
  `sessions_clear_courts_on_complete` (migration 104, dev + production): no result, no stats, no cheers owed. Rejected:
  finishing them with no winner, because a finished game makes its 4 players owe cheers for a game that usually never
  happened.
- **The second load when a session page opens stays (owner, 2026-12-12, option A).** `useRealtime` reloads on the first
  connect because the Neon live query's first result is a baseline that swallows writes made while subscribing; it costs
  ~5 requests per page open (≤ ~5% of session traffic). Rejected: load only after connecting (slower first screen,
  0.7–5 s); time-stamped live messages (seal Function + client change for ~5%). Visual:
  `docs/visual/decisions/decision-first-connect-catch-up.html`.
- **Award notifications come from a server function (owner, 2026-12-05).** "New award: <badge>!" fires when a
  player newly holds a profile badge (`badgesFor`, all 11: 4 award + 7 cheer), once per season per badge.
  Neon Function `awards`, woken by Finish Session (best-effort ping) and a daily 03:00 Manila trigger (Neon
  triggers are schedule/upload only, never row changes). Reuses the app's badge code via the Data API with the
  anonymous key; reads `cheers` over its injected `DATABASE_URL` (anonymous is denied on cheers) and writes
  `notifications` there too. Rejected: the device that taps Finish (a device working for every player is not
  best practice); a DB trigger (SQL copies of 11 rules drift); deleting the dead toast (cheer badges never
  announced); a server sign-in key for cheers (a long-lived "signed in" secret to guard, vs one copied query
  that returns the same rows: cheers/cheer_types read policy is `true` for signed-in users and `cheer_type_id`
  is NOT NULL, checked on dev + prod — change `fetchSeasonCheers` and `functions/awards/cheersSql.ts` together).
  Decision page: `docs/visual/decisions/decision-award-notification-producer.html`.
  - How: `functions/awards/` (handler → run → `allHeldBadges` in `seasonBadges.ts`), bundled by its own esbuild
    `build.ts` (swaps `@/lib/supabase` for `dataClient.ts`); deploy `npx vite-node functions/awards/build-cli.ts`
    then `neon functions deploy awards --src dist/functions/awards --no-bundle --branch <b>`. Row: type `award`,
    title = board key, body = label, related_id `<season>:<board key>`; migration 099 unique index dedupes.
    Only admins/moderators may ping (JWT via Supabase JWKS + role check); triggers proven by invocation id.
    Respects the 4-played-session badge hold (returns `held`). App ping: `src/lib/awardsPing.ts`,
    env `VITE_NEON_AWARDS_URL` (unset = no ping; the daily trigger still runs; public config, not a secret).
  - **Live on prod since 2026-12-05:** migration 099, Function `awards` on `production`
    (`https://br-polished-unit-aoa3nyat-awards.compute.c-2.ap-southeast-1.aws.neon.tech/`, manual deploy with
    `--env SUPABASE_URL/DATA_API_URL/ANON_JWT/ALLOWED_ORIGINS` — the values are the prod site's public ones, readable
    from its bundle; `neon functions get` lists env names only), trigger `awards-daily` `0 19 * * *`. Vercel
    Production `VITE_NEON_AWARDS_URL` = that URL (owner set 2026-12-06).
- **Court-aware rest spacing: built, measured, reverted (2026-09-13). Do not re-propose without
  asking.** Scaling the general target by court count (`idealGap = (idealRestGames + 1) * courtCount`),
  defaulting `idealRestGames` to 1, raising `restSpacingPenalty`, and a double-booking hard block with
  a 20000 `overlapPenalty` were all implemented and then reverted at the user's direction. The general
  rest maths is court-blind exactly as before. Measurements that stand: raising `restSpacingPenalty`
  30 → 150 removes 1.75 short gaps out of 42 while *more than doubling* repeat partnerships, because
  near the physical ceiling the rest gradient is flat; and `overlapPenalty` changed nothing at 1–2
  courts, since "two games overlap" and "two consecutive games" are the same condition there and
  `Max Consecutive Games: 1` already prevents it. It would only matter at 3+ courts (never run here).
- **The repeat-partnership surcharge was dropped as already handled.** An opening repeat that is also
  a repeated partnership is charged by both weights independently — 800 for the opening rule plus 150
  for `repeatPartnerPenalty`, against 800 for an opponent repeat. Whether 150 is the right premium is
  a slider, not a missing feature. A third interaction-specific term would be over-engineering.
- **Admin shortcut on `/sessions` (2026-09-04)** — chose a 44 × 44 icon button pinned to each card's bottom-right corner. Rejected: an inline "Manage" pill in the badge row (the row already carries up to two `shrink-0` pills at 384 px, so a third squeezes the title), and a full-width admin strip under a hairline rule (correct and explicit, but ~45 px taller per card). The corner button was picked because it costs the list no height and never collides with the pills. Revisit the strip if other moderators start using it, or if a second admin action joins the card.
- **The card is one `<Link>`.** An anchor cannot contain an anchor, so any in-card control is either a `<button>` calling `navigate()` with `stopPropagation()`, or an absolutely positioned sibling outside the link. The sibling form is preferred — no event plumbing and correct tab order for free. Since 2026-09-30 the card's border, background, accent bar and hover live on the outer wrapper `div` (`MySessionsView.tsx` `SessionRow`), so siblings can also sit *below* the link and still read as part of the card.
- **Share the session leaderboard as one picture (2026-11-29).** A Share button on the session's Leaderboard tab
  (`/sessions/:id`, admins and moderators only) opens the same dialog as the first-on-court share (`ShareImageDialog`: Share…,
  Copy image, Download), drawn on a canvas by `src/lib/leaderboardShareImage.ts`. Replaces the owner's screenshot-and-crop for the
  group chat. It mirrors the tab: one card per place, a tied place is ONE card with one rank disc and its players stacked inside
  (owner picked this, option B of a POC, over repeating the rank per row), avatars, win %, W/L. Always ONE image:
  up to 9 players one column of 100 px lines; 10+ two columns, 84 px lines tightening to 48 px; taller only beyond that
  (14 players = 1080×896, 26 = 1080×1036). Header is ONE small line (session name left, date right, mono gold/muted, no label):
  owner picked option E of a header-size POC to give the leaderboard nearly all of the picture; rejected: big title (the original),
  small stacked header, one-line header with label, no-label with title. Not on `/today` (that screen has no entry point in the app yet). Copy image fails in the
  Claude browser pane (clipboard write denied for any image); untested on a real phone share sheet.
- **Session rules on the card are split badges with one chevron (2026-11-29).** The notes are admin-typed text split on `|`;
  each rule is a tinted chevron block joined to an outlined text block, in a real `<ul>`, with the leading number in bold
  (`splitRuleLead`: only a number *at the start* followed by a space; "Bnew shuttle…" typo = no bold). Owner dislikes pills
  and the common capsule shape. One icon for every rule, because free text gives nothing to match an icon to; a per-rule
  keyword guesser was built as a POC and rejected ("how does it know?"). Rejected: capsule pills with icons, stat strip,
  slanted/cut-corner/ticket/price-tag/tile shapes, dot rows (picked after comparing all in POCs). Evidence from design
  systems (checked 2026-11-29): chips are for interactive items, plain text rows with a dot or bar for static info.
- **"Who's going" on `/sessions` (2026-09-30)** — the card's last row shows the first 4 faces plus "9 of 14 going" (full: "All 14 spots taken"; no limit: "11 going") and expands into name chips ("You" in gold, sign-up order, one dashed "N spots left" chip). That row *replaced* the old "N / M registered" line — the headcount is stated once. No divider; the admin button moves level with the row (`adminShortcut('top-0')`) so it doesn't float or jump on open. Only on `registration_open` cards. First build was a separate "See who's going" toggle under the count; the user found it cluttered, and a second POC round picked this over count-only text and a 14-block "spots bar". Rejected in round one: avatar stack only, stack → bottom sheet, session-page-only list. POCs: `temporary_files/session-card-who-is-registered-options.html`, `temporary_files/whos-going-declutter-options.html`. No migration needed — `session_registrations` and `profiles` are readable by every authenticated user. A failed load shows an error in the row, never "0 going". Names are disambiguated per session. **Stays after registration closes (2026-10-08):** a `registration_closed` card keeps the same row, but with no slot limit ("14 going", no "N spots left" chip) and "No one registered" instead of "Be the first"; the loader treats open and closed sessions alike for rosters (`rosterItems` in `usePlayerSessions`) and only an open one carries `maxPlayers`. Later statuses (schedule locked, live, finished) do not show it; owner: not for now (2026-10-11). Registrations are readable by every signed-in player (migration 009), so no policy change was needed.
- **Finish-match latency: 7 round trips cut to 3 (2026-09-07); the further cuts were deliberately
  deferred, not rejected.** The board took 3–5 s to show the next game. It was never a caching
  problem — the schedule was already being fetched every 5 s and discarded; the cost was that the UI
  awaited the network before painting. A `localStorage` snapshot was requested and would have removed
  **none** of the seven trips. Shipped instead: overlap the complete+result writes, delete the
  "next queued match" query in favour of the `data.next` prop, cache profiles, read
  `matches`‖`sessions` on reconcile. Measured 526 ms end to end.
  **Deferred step 1 (~10 lines):** after the writes return the outcome is *known* — match A complete,
  match B playing on this court — so applying that locally instead of calling `refresh()` drops the
  reconcile trip and lands near 1 s. This is *not* optimistic painting: nothing is guessed, it merely
  declines to re-ask the server to repeat what it just said. Requires keeping the `queued` array in
  state so every court's `next` advances too, or `next` goes stale until the next poll tick.
  **Deferred step 2 (zero delay):** paint before the write returns. This additionally needs a
  `finish_match` Postgres function, because optimism turns the double-promotion race below into a
  board confidently showing a game nobody is playing. Do not do step 2 without the RPC.
  Judge either only after a real session shows whether 3 trips is enough. Diagram:
  `badminton-v2/docs/visual/finish-match-latency.html`.
- **Documentation standards** (from `_bmad/_memory/tech-writer-sidecar/`): CommonMark, Mermaid v10+ syntax, and **no time estimates** in generated docs.
- **Visual explanations** go in self-contained single-file HTML under `docs/visual/`, no CDN links, must render from disk offline.
- **The impeccable design-quality hook flags `docs/visual/*-options.html` mockups for `tiny-text` (and
  sometimes `low-contrast`) by default** — the dense phone-frame comparison pages intentionally run
  small (9-12px) to fit a 384px mockup, same as the app's own real UI density. Sanctioned per-file via
  `impeccable hooks ignore-value tiny-text "*" --file <path>`, not a rule-wide or project-wide
  suppression. A genuine `low-contrast` false positive was traced once to a `<code>` tag's light-mode
  background (`#F4F4F6`) rendering inside a dark `.phone` mockup panel — fixed with a `.phone code`
  override rather than suppressed, since it was a real bug in the mockup's own CSS, not a detector
  miss.

- **Waitlist (decided and built 2026-12-18; migration 108 on dev and production, live on main).** When a session is full, players join a waitlist from the session-page banner or the invite link page (the `/sessions` card has no register button). The waitlist keeps and shows join order, but **the admin picks** who moves in ("Move in" per waitlister on the roster; may skip order). ~~**No notification**~~ (since 2026-12-24 the player who moves in gets an email) — the admin tells the player in the group chat; the player sees "Registered" next time they open the app. Rejected: auto-move #1 in (player suddenly owes the fee), 2 h offer (no phone push, so the offer expires unseen). POC: `badminton-v2/temporary_files/waitlist.html`. Waitlisted players can leave the waitlist themselves; registered players still cannot self-cancel (only admins remove, `useRoster`). The waitlist is kept when registration closes, in case it reopens. Card copy: "All 14 spots taken · N waitlisted". While anyone is waitlisted, a new self-registration also goes to the waitlist (an opened spot is filled only by Move in). Moved-in rows get `source='admin'` (out of Early Bird). Move in works while open or closed, off from schedule lock. Build plan: `tasks/waitlist-plan.md`. Built as `join_waitlist` / `move_in_from_waitlist` RPCs + `session_waitlist` table; pure rules in `src/lib/waitlistRules.ts`. Closing registration deactivates the invitation, so the limit trigger sees no limit: Move in reads `max_players` from the LATEST invitation (active or not). Card text keeps the existing "All N slots taken" wording (a test pins it), plus " · N waitlisted". Test: `scripts/neon/tests/waitlist-rls.sql` (26 PASS). Production backup branch `before-waitlist-108` (Neon) can be deleted once happy.

## Known warts / unclear

- **Double promotion is still possible from the admin screen.** Two devices finishing two *different*
  courts within the same second can both read the same queue head and both promote it, leaving one
  court empty with no error anywhere. `CourtCard` now detects this via `.eq('status','queued')`, but
  `useAdminActions.markDone` (`:77-130`) still holds its own copy of the old four-step algorithm and
  has had none of the 2026-09-07 work applied. The real fix is one transaction with
  `FOR UPDATE SKIP LOCKED` — the deferred `finish_match` RPC — which should also collapse the two
  duplicate implementations into one.
- **`moveUp` / `moveDown` are not atomic** (`useAdminActions.ts:43-75`): three sequential updates
  using `queue_position: 9999` as a sentinel, so mid-reorder the server's own ordering is briefly
  half-written. A concurrent finish can then pick its next game from an inconsistent order.
- **Court state keeps the last good board on a failed reload** (since 2026-11-15). `useCourtState`
  throws `CourtLoadFailed` instead of treating an errored query as empty (that used to blank every
  court on one DB timeout), exposes `loadFailed`, and retries with backoff 5/10/20/30 s. The live board
  shows a bottom-centre "Reconnecting…" badge on `loadFailed` or Realtime `disconnected`. Player
  views (`PlayerView`, `SessionPlayerDetailView`) get the keep-last-good behaviour but no badge.

- **A Supabase `service_role` key for the *production* project is in git history.** It sits inside a
  permission-allowlist string in `.claude/settings.local.json`, committed in `1d72e9b` (2026-04-05)
  and present on `dev`, `main` and several pushed feature branches. `service_role` bypasses all RLS.
  **The only real remediation is rotating the key in the Supabase dashboard** — history rewriting
  does not help once it is pushed. As of 2026-09-07 the file is untracked and gitignored so it cannot
  leak again, but the historical commits still contain it.
  **History rewritten 2026-09-07** with `git filter-repo --replace-text`: the JWT is replaced by
  `***REMOVED-SERVICE-ROLE-KEY-ROTATE-IN-SUPABASE***` in the two commits that carried it, all 530
  commits kept (new SHAs throughout), `dev` and `main` force-pushed, and the two merged remote
  branches that still held the old objects deleted. **This does not make the key safe:** GitHub keeps
  unreachable objects fetchable by old SHA until it garbage-collects, and any existing clone still
  has them.
  **Rotation status: NOT done — verified live on 2026-09-07.** A read-only `GET /rest/v1/` against
  the prod project with that key returned **200 OK**, so it still authenticates as `service_role`.
  The key was issued 2026-03-18 and does not expire until 2036-03-18. Legacy keys can no longer be
  rotated in place; the fix is Settings → API Keys → create `sb_publishable`/`sb_secret`, migrate,
  then **deactivate the legacy keys** — and it is that last step that neutralises this one. Creating
  new keys alone leaves the old ones working, which is the easy way to believe this is handled when
  it is not. Re-probe before believing it is fixed.
- Root `node_modules/` held only a Vite cache; it and `graphify-out/` (100 MB) are now gitignored,
  so `git status` is finally quiet.
- Two `tasks/lessons.md` files exist (see Repo layout). Unclear whether the `badminton-v2/` copy should be merged into the root one or deleted.

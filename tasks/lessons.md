# Lessons Learned

## Story 1.1 — Project Scaffold

- **`@tailwindcss/vite` peer dep conflict with Vite 8**: `@tailwindcss/vite@4.x` requires `vite@^5-7` but Vite 8 is installed. Fix: add `legacy-peer-deps=true` to `.npmrc`. No flag needed on future installs.

- **shadcn init must be pre-configured**: Before running `npx shadcn@latest init`, you must: (1) add `@tailwindcss/vite` plugin to `vite.config.ts`, (2) add `@import "tailwindcss"` to `index.css`, (3) add `paths: { "@/*": ["./src/*"] }` to both `tsconfig.json` and `tsconfig.app.json`. shadcn validates Tailwind + path alias before running — it fails without these.

- **shadcn-generated files trigger ESLint errors**: Files in `src/components/ui/` violate `react-refresh/only-export-components`. Fix: add `'src/components/ui'` to `globalIgnores` in `eslint.config.js`. Never edit files under `src/components/ui/`.

- **React Router v7 package name changed**: Import from `"react-router"` NOT `"react-router-dom"`.

- **Git submodule trap**: If `badminton-v2/` has its own `.git` folder, the parent repo tracks it as a submodule (mode 160000). Fix: `git rm --cached badminton-v2` then `git add badminton-v2/` to re-add as regular folder.

- **Vercel + monorepo subfolder**: When the app is in a subfolder (`badminton-v2/`), Vercel's UI root directory picker may not work. Fix: create a root-level `vercel.json` with explicit `buildCommand` (`cd badminton-v2 && npm install && npm run build`) and `outputDirectory` (`badminton-v2/dist`).

---

## Story 1.2 — Design Token System

- **CSS variable scoping vs painting**: Applying `.kiosk-dark` to a div scopes the CSS variable override, but the div won't visually change color unless it also applies `bg-background`. The variable override alone doesn't paint the background — the Tailwind utility must also be applied to the element.

- **`@utility` in Tailwind v4 for custom classes**: Use `@utility game-hero { ... }` for the base style. Responsive overrides use a standard `@media` block targeting `.game-hero` — not another `@utility` block.

---

## Story 1.3 — Google OAuth & Profiles

- **Supabase CLI "Access is denied" on Windows**: The Supabase CLI binary is blocked by Windows permissions. Workaround: run migrations directly in Supabase Dashboard → SQL Editor instead of `supabase db push`.

- **Supabase JS v2 type inference with manual `Database` type**: When hand-writing `Database` types (before `supabase gen types` runs), each table entry must include `Relationships: []` or TypeScript infers `data` as `never` or `{}`. The `select('role')` partial select also returns `never` — use `select('*')` or cast with `(data as { role?: string } | null)`.

- **`onAuthStateChange` callback must be synchronous**: Never make the `onAuthStateChange` callback `async`. Async callbacks cause Supabase JS deadlocks. Fetch role data outside the callback using `.then()`.

- **Google Cloud Console project creation**: If using a Google Workspace/org account, you may get "You need additional permissions". Fix: switch to a personal Gmail account or ensure "No organization" is selected when creating the project.

- **Supabase project needed before `.env.local`**: A Supabase project must be created at supabase.com before you can populate `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local`. The anon key = the "anon public" / "publishable" key in Project Settings → API.

- **Run SQL migrations via dashboard as CLI alternative**: Supabase Dashboard → SQL Editor → New query → paste SQL → Run. Equivalent to `supabase db push` without needing the CLI.

- **RLS policies alone are not enough — table grants are required**: In PostgreSQL, RLS policies and table-level privileges are separate. Even with a permissive RLS policy (`USING (true)`), a 403 will occur if the role doesn't have `GRANT SELECT` on the table. After creating a table via SQL, always run: `GRANT SELECT ON public.<table> TO anon, authenticated;`. Supabase only auto-grants these for tables created through the dashboard UI, not via raw SQL migrations.

---

## Story 2.3 — Player Registration via OAuth Link

- **Authenticated users need their own RLS SELECT policy**: `session_invitations` had `TO anon USING (true)` for reads, but after OAuth sign-in the player becomes `authenticated` — not `anon`. The `anon` policy no longer applies. Authenticated non-admin users got empty results (no matching policy), causing "Registration Closed" to show even with a valid token. Fix: always add a `TO authenticated USING (true)` SELECT policy for any table that both anon AND signed-in non-admin users need to read.

- **OAuth redirect drops query params — use `sessionStorage` as fallback**: `signInWithOAuth` redirects through Supabase and Google, then back to `redirectTo`. By the time the browser lands back on the app, query params like `?token=xxx` may be lost. Fix: `sessionStorage.setItem('registration_token', token)` before calling `signInWithOAuth`, then in the component: `const token = searchParams.get('token') ?? sessionStorage.getItem('registration_token')`. Clear from `sessionStorage` once validated.

- **Supabase network tab truncates UUIDs**: The Claude CLI and browser DevTools may display truncated URLs. Always click into the request in the Network tab and check the full Response body — PostgreSQL error messages show the exact value received (e.g., `invalid input syntax for type uuid: "f0634918"`), which pinpoints truncation.

---

## Supabase SQL Editor

- **Multi-column `ALTER TABLE` with comma-separated `ADD COLUMN` fails in Supabase Dashboard**: Running `ALTER TABLE t ADD COLUMN a ..., ADD COLUMN b ...;` in the SQL Editor errors on the second column line. Fix: split into separate statements and run one at a time — `ALTER TABLE t ADD COLUMN a ...;` then `ALTER TABLE t ADD COLUMN b ...;`.

---

## React / TypeScript

- **Never use dynamic `await import(...)` for error handling utilities like `toast`**: Dynamic imports inside async functions can fail silently, making errors invisible to the user (the function just stops with no feedback). Always import `toast` (and similar utilities) statically at the top of the file. Silent early returns (`if (!x) return`) are equally dangerous — always pair them with a `toast.error(...)` so the user knows something went wrong.

---

## Supabase Realtime

- **Symptom**: `postgres_changes` subscriptions never fire — views don't auto-update when DB rows change.
  **Root cause**: Table not added to the `supabase_realtime` publication. Supabase only broadcasts changes for tables explicitly in this publication.
  **Fix**: `ALTER PUBLICATION supabase_realtime ADD TABLE public.matches;`
  **Note**: Confirmed working — updates arrive in under 4 seconds after applying this fix. Always run this migration for any new table that needs Realtime.

- **Symptom**: Filtered subscriptions (`filter: session_id=eq.xxx`) don't trigger on UPDATE/DELETE.
  **Root cause**: Table has default REPLICA IDENTITY (primary key only), so Postgres can't match filter columns on old row values.
  **Fix**: `ALTER TABLE public.matches REPLICA IDENTITY FULL;`

- **Symptom**: Two views (kiosk + admin) open simultaneously — realtime stops working on one.
  **Root cause**: Both subscribed to the same channel name (`kiosk-{sessionId}`). Duplicate channel names conflict in the Supabase client.
  **Fix**: Use distinct channel prefixes per view (`kiosk-`, `admin-`, `player-`). The `useRealtime` hook accepts a `channelPrefix` param.

---

## Supabase RLS — Player / Anon Access

- **Symptom**: `/player` page showed "Find your name" heading but no player list — empty results with no error.
  **Root cause**: `session_registrations` had no `anon` SELECT policy and no `GRANT SELECT TO anon`. The browser was also authenticated as a user whose `player_id` had no matching profile row, so only their own registration was visible via the `player read own` policy.
  **Fix**: Migration 008 added `CREATE POLICY "session_registrations: anon read" ... TO anon USING (true)` + `GRANT SELECT ON public.session_registrations TO anon`. Also deleted the orphaned registration row with no matching profile.

- **Symptom**: Logged-in players visiting `/player` still saw an empty list despite anon policy being applied.
  **Root cause**: Authenticated users bypass the `anon` policy — the `player read own` policy only allows them to see their own registration row.
  **Fix**: Migration 009 added `CREATE POLICY "session_registrations: authenticated read all" ... TO authenticated USING (true)`.

---

## Vercel Environment Variables

- **Supabase redirect URL allowlist blocks preview deployments**: After OAuth sign-in, Supabase redirects to the production URL even when signing in from a Vercel preview URL. Root cause: Supabase only allows redirect URLs explicitly listed in Authentication → URL Configuration → Redirect URLs. Fix: add `https://*.vercel.app/**` as a wildcard redirect URL in Supabase to cover all preview deployments.

- **`VITE_APP_URL` must be Production-only**: Setting `VITE_APP_URL` on Preview environments causes OAuth redirects to land on the production URL instead of the preview URL. Fix: in Vercel → Environment Variables → `VITE_APP_URL` → check **Production only**. Leave it unset for Preview/Development so `window.location.origin` is used, which correctly resolves to the preview deployment URL.

- **Vercel preview URLs require Vercel login by default**: Vercel enables Deployment Protection on preview/branch URLs out of the box. Incognito or non-Vercel-authenticated users get a Vercel login wall. Fix: Vercel Dashboard → project → Settings → Deployment Protection → disable "Vercel Authentication" for Preview deployments.

- **Deleted env vars cause blank black screen**: If Vercel environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) are accidentally deleted, the app renders a blank black screen with console error `supabaseUrl is required`. Re-add the variables with Production + Preview + Development checked, then redeploy.

---

## General

- **Always run `npm run build` + `npm run lint` before marking a story complete.** Both must pass clean.

- **Visual verification is the test for CSS/theming stories**: No unit tests needed for pure CSS work. Run `npm run dev` and check the browser.

- **`.kiosk-dark` is separate from shadcn's `.dark`**: Do not merge them. Kiosk dark mode is applied via explicit class on the KioskView root, not via `prefers-color-scheme`.

- **Never paste the literal `SUPABASE_SERVICE_ROLE_KEY` value into a scratch script for manual/browser verification**: Ad-hoc Node scripts used to seed test data before a headed-Playwright check should load the key from `.env`/`.env.development` at runtime (same pattern as `tests/registration-limit.spec.ts` and `tests/admin-court-count.spec.ts`), not hardcode the string. Hardcoding it means the raw secret sits in a file on disk and flows through tool output/transcripts unnecessarily, even if the file is deleted afterward and never committed. No leak occurred when this happened (verified via `git log --all -S "<key>"` across all branches, plus a memory/plan-file search), but it was an avoidable practice gap.

---

## Vercel Environment Variables — Dev vs Prod Supabase

- **Symptom**: Google OAuth login works on dev/preview deployment but returns 401 on production. Both deployments use the same code (same commit). Direct `fetch()` to the prod Supabase URL with the anon key also returns 401.
  **Root cause**: Two issues compounded:
  1. Dev and prod use **separate Supabase projects**, but Vercel had a **single shared** `VITE_SUPABASE_ANON_KEY` and `VITE_SUPABASE_URL` across all environments. The shared key only matched the dev Supabase project, so prod auth always failed.
  2. Two Vercel projects existed (`all-in-badminton-app` and `allin-badminton-app`) — the wrong one was being used for production.
  **Fix**: In Vercel → Settings → Environment Variables, set **separate values per environment**: Production gets the prod Supabase URL + anon key, Preview/Development gets the dev Supabase URL + anon key. Also ensured the correct Vercel project is used for each deployment.
  **Rule**: When dev and prod Supabase projects are separated, **always** set environment-specific variables in Vercel — never share a single value across all environments.

---

## Leaderboard — Win% Ranking + Session-Eligibility Gate

- **Symptom**: After changing the All-time Idols leaderboard to require `player_stats.sessions_attended >= 3` for eligibility, the board showed "No stats recorded yet" for everyone, even players with dozens of games played.
  **Root cause**: Migration `030_sessions_attended_on_completion.sql` switched the counter to increment only when a session transitions to `status = 'complete'`, but — unlike migration `013` which backfilled on creation — it never backfilled `sessions_attended` for sessions that were *already* complete when it ran. The column had been silently stuck near 0 for every player since that migration shipped; a new eligibility check finally made the gap visible.
  **Fix**: Added migration `071_backfill_sessions_attended.sql`, which recomputes `sessions_attended` for every player from `session_registrations` joined to `sessions WHERE status = 'complete'` (idempotent, safe to rerun). Applied directly to the dev Supabase project via a throwaway service-role script since no Supabase CLI project link exists locally; **still needs to be run against the prod Supabase project** (SQL editor or `supabase db push` once linked) — no prod credentials are available in this environment.
  **Rule**: Any migration that changes *when* or *how* a running counter/aggregate is maintained must also backfill from source-of-truth data for rows that predate the change — otherwise the column silently diverges from reality until something (like a new eligibility check) finally surfaces it.

---

## Today Tab — Multiple Sessions Bug

- **Symptom**: Live session's Today tab leaderboard broken when a second session (test seed) existed simultaneously.
  **Root cause**: `useActiveSession()` used `LIMIT 1` with `ORDER BY date DESC` — when multiple active sessions exist, it picks whichever has the most recent date, which may be the wrong session. The leaderboard then showed data for the unintended session.
  **Fix**: Renamed to `useActiveSessions()`, returns all active sessions as an array. TodayView shows a pill selector when multiple sessions exist so the user can switch between them. TopNavBar shows Today tab if any active session exists.

---

## Court Count — Editable During Registration Open

- **Symptom**: Admin could only set the number of courts (`sessions.court_count`) once, during the Setup phase (`SetupCard`), before registration opens. There was no way to adjust it later based on actual registrant turnout, even though the value already drove all court-card rendering dynamically (`lib/courts.ts`, `CourtTabs`, `useAdminSession`, `useCourtState`, LiveBoard).
  **Root cause**: `court_count` was only exposed as an editable input in `SetupCard`; `RegistrationURLCard` (the Registration Open screen) only exposed the registrant `max_players` limit ("Set Limit").
  **Fix**: Added a second Input + Button row ("# of courts" / "Set Courts") directly below the existing "Set Limit" row in `RegistrationURLCard.tsx`, updating `sessions.court_count` on save with the same validation rule as `SetupCard` (whole number ≥ 1). `SessionView.tsx` now passes `sessionId` and `courtCount` props through.
  **Note**: No changes were needed downstream — court-card rendering was already fully dynamic per `court_count`; this only added a second, later opportunity to set it. Verified live in a real browser (headed Playwright + seeded test data): setting the value to 4 on the Registration Open screen persisted through reload and correctly rendered 4 court cards (2 playing, 2 "No match playing") once the session went live.

---

## Court Count > 2 — Stale DB Check Constraint Silently Blocked Court 3+

- **Symptom**: With `court_count` set above 2, (a) clicking "Up" to promote a queued match onto court 3 threw `new row for relation "matches" violates check constraint "matches_court_number_check"`, and (b) starting a session with 3+ configured courts only filled courts 1–2 from the queue — courts 3+ silently stayed empty ("No match playing") with no visible error.
  **Root cause**: `matches.court_number` still had `CHECK (court_number IN (1, 2))` from migration `007_match_results_and_court.sql`, written before court count was configurable. Migration `066_add_court_count_to_sessions.sql` added `sessions.court_count` but never updated this constraint. Every write of `court_number > 2` was rejected at the DB level. `startSession()` in `useSession.ts` fired its per-court `matches` updates via `Promise.all(...)` without checking each result's `error` field, so the court-3+ rejections were silently swallowed — the match just stayed `queued` with no toast, making the failure look like a missing feature rather than an error.
  **Fix**: Migration `070_widen_matches_court_number_check.sql` drops and recreates the constraint as `CHECK (court_number IS NULL OR court_number >= 1)`, matching the simple-range style already used elsewhere (e.g. `sessions_court_count_positive`). App code already bounds real assignments to each session's configured `court_count`, so the DB doesn't need to know the per-session limit. Also hardened `startSession()` to inspect each `Promise.all` result's `error` and `toast.error(...)` on the first failure instead of swallowing it.
  **Rule**: When a DB check constraint encodes a value that later becomes admin-configurable (e.g. "always 2 courts" → `court_count`), grep migrations for every hardcoded reference to the old fixed value — a new settings column alone doesn't relax constraints written against the old assumption. Also: never fire multiple Supabase writes via bare `Promise.all` without inspecting each `{ error }` — partial failures go completely silent otherwise.
  **Environment note**: This project's Supabase CLI isn't logged in in this environment (`supabase login` / `SUPABASE_ACCESS_TOKEN` unset), so `supabase db push` can't apply migrations here — matches the existing Windows CLI workaround in this file. The migration SQL was applied manually via the Supabase Dashboard SQL Editor, then verified live in a real browser.

---

## Registration Limit Reset on Reopen Registration

- **Symptom**: Setting a registrant limit ("Set Limit"), closing registration, then clicking "Reopen Registration" silently reverted the limit back to "No limit".
  **Root cause**: `max_players` lives on the `session_invitations` row (`035_add_max_players_to_invitations.sql`, nullable, `DEFAULT NULL`), not on `sessions`. `reopenRegistration()` in `useSession.ts` always `insert()`-ed a brand-new `session_invitations` row with no `max_players` passed, defaulting to `NULL`. The old row (with the real limit) was left behind, inactive and forgotten — and by the time reopen ran, `closeRegistration()` had already cleared the in-memory `invitation` state to `null`, so there was nothing to carry the value forward from either.
  **Fix**: `reopenRegistration()` no longer inserts a new invitation row. It looks up the most recent `session_invitations` row for the session (`order('created_at', {ascending:false}).limit(1)`) and reactivates it (`update({ is_active: true })` by `id`), instead of creating a fresh one. Same row ⇒ `max_players` (and the registration link/token itself) survive close→reopen cycles automatically. No DB migration needed — pure application-logic fix.
  **Rule**: When "reopening"/"reactivating" something re-inserts a new row instead of flipping a status flag on the existing one, any other column on that row that isn't explicitly carried forward gets silently reset to its default. Prefer reactivating the existing row over recreating it unless there's a specific reason to mint a new identity (e.g. security-rotated tokens) — ask before assuming insert-new is intended.

---

## Roster Level-Override Doesn't Affect Match Generation Until Refresh

- **Symptom**: On the session admin page (`registration_closed` status), editing a player's level/gender override in the Roster panel, or adding a new player via "Add player", did not affect the Match Schedule generator's settings/output until the page was manually refreshed.
  **Root cause**: `RosterPanel` (via `useRoster`) and `MatchGeneratorPanel` (via `useRegisteredPlayers`) are sibling components in `SessionView`, each holding its **own independent `useState` copy** of the roster — there is no shared cache/store (no React Query/Zustand in this app). The only mechanism meant to keep them in sync was a Supabase Realtime `postgres_changes` subscription on `session_registrations` in each hook, but that table was **never added to the `supabase_realtime` publication** (same class of bug as `041_notifications_realtime.sql`), so those subscriptions silently never fired. Each hook's data only ever refreshed on mount, which is why a full page reload "fixed" it.
  **Fix**: Added a `rosterVersion` counter in `SessionView`, bumped via an `onRosterChange` callback passed into `RosterPanel`/`useRoster` (fired after `addPlayer`/`removePlayer`/`updateSessionOverride` succeed). `MatchGeneratorPanel` passes this version into `useRegisteredPlayers(sessionId, refreshKey)`, whose fetch `useEffect` now depends on it — forcing an immediate refetch on every roster mutation, independent of Realtime. Left the dead-Realtime-publication issue itself unfixed (see below) since the code fix removes the dependency on it entirely and is more robust.
  **Follow-up (not resolved)**: Wrote `supabase/migrations/070_session_registrations_realtime.sql` to add `session_registrations` to the realtime publication (harmless, matches existing pattern), but the DEV Supabase project's remote migration-history table (`supabase_migrations.schema_migrations`) has corrupted duplicate rows for versions 037–044 (full filename stems instead of bare version numbers, e.g. `037_profiles_authenticated_read_all` alongside a clean `037`) that block `supabase db push` and can't be removed via `supabase migration repair` (its version-arg parser rejects non-numeric strings). Also found the DEV project was 34 migrations behind local files before this task — repaired history bookkeeping for 037–069 (`migration repair --status applied`) to match the schema (verified via REST that those migrations' columns/tables already existed), but the actual DB push of 070 is still blocked pending manual cleanup via direct SQL access (Supabase Dashboard → SQL Editor, or psql) to delete the malformed rows.
  **Rule**: When two components independently fetch the same session-scoped data and need to stay in sync on the same page, don't rely on Supabase Realtime alone — it has already failed silently here twice (041, and this one) because the publication step is easy to forget and there's no compile-time or runtime signal when it's missing. Prefer a same-page state-sync mechanism (lifted state, or a version/refetch-key prop) as the primary fix; treat Realtime as a nice-to-have for cross-device/cross-tab sync only.

---

## Generate Schedule Button Does Nothing (Silent Empty Schedule)

- **Symptom**: Clicking "Generate Schedule" appeared to run (brief loading state) but produced no visible result — Optimizer Score showed `0`, all audit metrics `0`, and the match list was empty. No error, no toast. Reproduced with the untouched original roster (6 players, levels 2/5/5/2/8/6), so unrelated to the roster-sync fix above.
  **Root cause**: `src/lib/matchGenerator.ts` `buildAssignment()` (called from `generateScheduleOptimized` with `allowRelaxSpread = false` for its Phase-1 seed) skips a match slot entirely — pushes nothing to `schedule` — when `findValidGroup()` can't find any 4-player group within `maxSpreadLimit`, because the fallback (`candidates.slice(0, 4)`) was gated behind `allowRelaxSpread`. With the UI's default "Max Skill Gap per Match" = 2 and this roster's levels (2,2,5,5,6,8), the tightest possible 4-player spread is 3 — no group can ever satisfy the limit, so *every* slot gets skipped and `buildAssignment` returns `[]`. The SA phase (`optimizeAssignment`) then has nothing to optimize, `evaluateSessionScore([])` correctly scores an empty schedule as `0`, and `bestMatches` (initialized to `[]`) never gets replaced since `0 > -Infinity` only assigns on the very first start, freezing the result at "0 matches, 0 score" — which looks exactly like the button did nothing.
  **Fix**: In `buildAssignment`, removed the `allowRelaxSpread &&` guard from the fallback branch (`matchGenerator.ts` ~line 229) so a match slot always gets filled with the best-available 4 candidates when no fully-compliant group exists, regardless of the phase-1 `allowRelaxSpread` flag. This guarantees a full `numMatches`-length schedule is always built; the SA phase and scorer then surface the real constraint violations (e.g. "Skill Gap Violations: 20") instead of the engine silently producing nothing. Verified live: with Max Skill Gap left at the default 2, the schedule now generates all 20 matches with a real (negative) score and a visible Skill Gap Violations count, instead of 0/0/empty.
  **Rule**: Never let an optimizer's "no valid candidate" case silently drop output — always fall back to a best-effort candidate and let the scorer/audit report the constraint violation. Silent empty results are indistinguishable from "the button is broken."

---

## Eligible Substitutes List Included Players Already Playing Elsewhere

- **Symptom**: Opening the "Eligible Substitutes" panel for a match could list players who were, at that exact moment, playing an in-progress match on a different court — physically unavailable to sub in.
  **Root cause**: `getEligibleSubstitutes()` in `CourtTabs.tsx` only excluded (1) the target match's own players and (2) players scheduled in "the next game" (`nextGameNumber`, matched by game-number equality against `allActiveMatches`). It never excluded players currently on court in *other* in-progress matches unless that specific match happened to equal the next-game-number lookup — any other currently-playing match (different game number, not "next") was invisible to the exclusion logic entirely.
  **Fix**: Extracted the function to `src/lib/substitutes.ts` (for testability) and added a `currentlyPlayingMatches` parameter — built from `courts.map(c => c.current)` in `CourtTabs.tsx` — whose players are unconditionally added to the busy set, in addition to the existing next-game and own-match exclusions. Queued (not-yet-playing) players remain eligible as before.
  **Rule**: When "who's busy" is derived by matching a computed key (like `nextGameNumber`) against a merged list, an entity can be busy for a completely different, structural reason (e.g. "currently on court") that the key-matching approach doesn't cover. List every distinct reason an entity can be unavailable and exclude for each one explicitly, rather than relying on one lookup to catch all cases.

---

## Finance Page Could Not Compute Completed-Only Totals (Missing `status` on Finance RPC)

- **Symptom**: Adding "All Sessions" and "Completed" gain/loss totals to `/finance` was blocked — the page had no way to tell a completed session from an in-flight one, so the completed-only total could not be computed at all.
  **Root cause**: `FinanceView` is fed entirely by `useFinanceSessions` → `supabase.rpc('get_session_finance', {})`. That function's `RETURNS TABLE` (last defined in `065_add_shuttle_allocation_mode.sql`) exposes 16 columns — revenue, costs, profit, counts, allocation mode — but never `sessions.status`. The status column exists and is `NOT NULL DEFAULT 'setup'` on the table, it simply was never projected through the RPC, and the finance surface has no other read path to `sessions`.
  **Fix**: Added `074_add_status_to_get_session_finance.sql`, a signature-only change appending `status public.session_status` to the `RETURNS TABLE` and `s.status` to the final projection. The function's outer `SELECT` already did `JOIN public.sessions s ON s.id = fb.session_id`, so no CTE or query restructuring was needed and no existing computed column changed value (verified by diffing the new migration body against 065 — the only differences are the two appended lines). Postgres cannot alter a function's return type in place, so this DROPs and re-CREATEs, matching the pattern of 060 and 065. Mirrored the new field into the hand-maintained `src/types/database.ts`, then summed `profit_after_personal_share` in a new pure exported `summarizeFinanceTotals()` helper.
  **Rule**: When adding a `DROP FUNCTION` + `CREATE` migration for an RPC, always re-issue the `GRANT` afterwards — dropping a function discards its privileges, and forgetting it breaks the feature for every user with no schema-level error to point at. Two more traps worth naming for any money rollup: (1) `NUMERIC(10,2)` arrives in JS as a float, so summing many rows drifts (e.g. `4199.999999999999`) — round once at the end of the reduce, matching `calculateProfitAfterPersonalShare`'s `Number(x.toFixed(2))`; (2) when a fetch fails, `useFinanceSessions` leaves `sessions` as `[]` and clears `isLoading`, so a naive total renders a confident `₱0.00` that a user reads as "exactly break-even" rather than "the data didn't load" — render a placeholder on the error branch instead.

---

## Storage Objects Orphaned by a DB Cascade (Payment Receipts)

- **Symptom**: Caught during `/speckit-analyze` on feature `005-payment-receipt-upload`, before any code shipped. The receipt-upload design specified "delete the storage object before the row" at two call sites — a player deleting their own receipt, and an admin deleting a session. A third path existed and was missed: an admin removing a player from the roster.
  **Root cause**: `session_receipts.registration_id` is `ON DELETE CASCADE`, so `useRoster.removePlayer` (`useRoster.ts:122`) silently disposes of that player's receipt rows as a side effect of deleting the registration. A Postgres cascade deletes rows but has **no reach into Supabase Storage**, and the row is the only place `storage_path` is recorded. Deleting the registration first therefore strands the image in the bucket permanently — unreachable through the app, undeletable (nothing knows the filename any more), and still readable by anyone whose storage RLS matches the path. No error, no failing test, and the UI looks entirely correct.
  **Fix**: Added the cleanup to `removePlayer` — query the registration's `storage_path` values, `storage.remove()` them, abort on failure, and only then delete the registration. Same treatment already applied at `AdminView.tsx` (session delete) and in `useSessionReceipts.deleteReceipt`. Also kept the admin `DELETE` policy on the **bucket** while deliberately omitting it on the **table**: two of the three cleanup paths have an admin deleting another player's files, so removing the bucket policy as "unused" would have broken the fix on contact. Covered by an E2E assertion that checks the bucket, not just the rows.
  **Rule**: A `ON DELETE CASCADE` into a table that stores external object keys is a silent leak generator. Before shipping any feature where a DB row points at a Storage object, enumerate **every** path that can delete that row — including cascades fired as a side effect of deleting a *parent* — and clean the object up first at each one. Cascade paths are the dangerous ones precisely because nobody in that code flow is thinking about the child entity. Also: a test that asserts "the rows are gone" proves nothing here — the rows always vanish cleanly. Assert against the bucket.

---

## `getPublicUrl()` Fails Silently on a Private Supabase Bucket

- **Symptom**: Anticipated and designed around rather than hit, but worth recording because every existing upload example in this repo points the wrong way. `receipts` (migration 076) is the codebase's first **private** bucket; `avatars` (069) and `payment-qr` (073) are both `public = true`.
  **Root cause**: `supabase.storage.from(bucket).getPublicUrl(path)` is a pure string builder — it does not contact the server and never returns an error. On a private bucket it hands back a well-formed URL that resolves to nothing. Copying the avatar upload pattern into a private-bucket feature therefore produces broken images with no exception, no console error, and no failing request to notice.
  **Fix**: All receipt reads go through `createSignedUrl(path, 60)`, minted at view time from the caller's own JWT against the storage SELECT policy — so a player signs their own and an admin signs anyone's, with no service-role key involved. The 60-second TTL means a URL leaked into browser history or a screen-share is inert. Left explicit "never getPublicUrl()" comments at both call sites.
  **Rule**: Bucket privacy is a single boolean at creation time, and the client API gives you no feedback when you use the wrong accessor for it. When adding a private bucket to a codebase whose existing buckets are public, assume every copied upload snippet is wrong until its read path is switched to `createSignedUrl`.

---

## A Receipt That Looked Lost Was Just on a Different Session

- **Symptom**: In production, Ronwald uploaded a payment receipt. The image appeared in the `receipts` bucket and the admin toast fired, but the "awaiting confirmation" state never appeared and the payment was nowhere to be found in `/finance`. Every other player's receipt that day behaved correctly.
  **Root cause**: Not a defect. Traced end-to-end against prod — storage object present, `session_receipts` row present with `dismissed_at IS NULL`, parent registration `paid = false`, trigger 078 notifications written to both admins, and the admin's RLS-filtered `SELECT` (replayed with `set local request.jwt.claims`) returning the row. The receipt was simply for **"Ber months na 🎁" (Sep 6, `registration_open`)** while every other receipt — and the page the admin was looking at — was **"Last Palo of Aug." (Aug 30)**. Ronwald holds registrations for both and was already `paid = true` on Aug 30, so on that page he correctly rendered green "Paid · no receipt". Two sessions can be open at once, and a player can pay the further one first.
  **Fix**: No code defect to fix, but the toast was genuinely ambiguous — it named the player and (on the realtime path only) the session name, with no date. Added `src/lib/sessionStamp.ts` (`formatSessionDate` / `formatSessionStamp`) and wired both notification paths through one shared `showReceiptToast`, so the toast now reads `🧾 Ronwald uploaded a payment receipt` / `Ber months na 🎁 · Sep. 6, 2026`. The on-mount backlog path previously showed no session at all; it now matches the realtime path by construction.
  **Rule**: Before hunting for a bug in a feature that "works for everyone else", confirm *which row* the working and non-working cases actually differ on — here a single `session_id` explained everything. And when a notification names an entity that is not unique in the user's current context (a player who can appear in two open sessions), it must name the scope too: session name **and** date, since names repeat across weeks. Formatting session dates goes through the app-wide `'en-US'` + `'T00:00:00'` convention — a bare `YYYY-MM-DD` parses as UTC midnight and renders as the previous day anywhere west of Greenwich.

---

## A Team Listed as "Alexis & Alexis" — No Guardrail Anywhere on the Four Player Slots

- **Symptom**: During a live session a match showed one team as the same player twice ("Alexis with Alexis"). It was spotted by eye and edited out by hand before it affected play. Nothing errored, nothing logged, and the schedule looked otherwise normal.
  **Root cause**: Two separate holes, and the observed defect fits either one. (1) **No distinctness check on any write path.** The generator cannot produce a repeat — `buildAssignment` picks four distinct indices out of a `Map` keyed by player id, and `mutateCrossSwap` explicitly rejects a swap whose target match already contains the moving player (`matchGenerator.ts:406`) — but both *manual* edit forms are four independent `<select>`s over the whole roster with no cross-check: `CourtTabs.handleSave` only tested the four fields were non-empty, and `MatchGeneratorPanel.handleEditSave` tested nothing. `useAdminActions.editMatch` and `useSession.lockSchedule` wrote straight through to Supabase, and `matches` (migration 005) had `UNIQUE (session_id, queue_position)` and four FKs but no `CHECK` that the four player columns differ. Postgres would have stored the same uuid in all four. (2) **`profiles.nickname` is free text with no uniqueness constraint** (011), and `formatDisplayName` returns it verbatim, so two genuinely different players both nicknamed "Alexis" render identically on the court card, in the generator preview, and in the edit dropdown — a legal match that *reads* as a duplicate, and an edit form in which the admin cannot tell the two apart.
  **Fix**: Guarded all three layers. DB: migration `079_matches_distinct_players` adds `matches_distinct_players_check` over all six column pairs, preceded by a `DO` block that raises with the offending match ids rather than failing with a bare constraint violation; `supabase/maintenance/duplicate-match-players-scan.sql` finds them first. App: `src/lib/matchPlayers.ts` (`validateMatchPlayers` / `validateSchedulePlayers`) is called by both edit forms, by `editMatch`, and by `lockSchedule`. UI: already-chosen players are `disabled` in the other three dropdowns of the same match, and `disambiguateDisplayNames` qualifies shared nicknames — "Alexis (Cruz)" vs "Alexis (Santos)" — in the roster list, the admin board, and the generator preview. Dev DB scanned clean (91 matches, 53 active profiles, 0 of either problem).
  **Rule**: An invariant the *generator* guarantees is not an invariant the *table* has. Whenever a hand-edit path can write the same columns an algorithm writes, the algorithm's internal guarantees protect nothing — put the check in the DB, where every path meets it, and duplicate it in a shared validator so the user gets a name instead of a constraint violation. Second, separately: any human-supplied label rendered as an identity (a nickname, a display name) needs a uniqueness story. Without one, two different people collapse into one on screen, which is indistinguishable from a real duplicate — and it makes the correction UI unusable exactly when the admin most needs it.

---

## The First Query in the App That Can Outgrow the Row Cap

- **Symptom**: Anticipated during planning rather than hit in production, but recorded because the failure mode leaves no trace. The pair leaderboard (`006-pair-winrate-leaderboard`) is the first read in `badminton-v2/src/` whose natural result set is unbounded — every completed match ever played, roughly a thousand rows per year of weekly sessions. Fetched without paging, PostgREST would return only the first `db_max_rows` (1000 by default) with **no error, no warning, and no truncation flag**. The board would render a complete-looking top ten computed from partial history: wrong win rates, plausible layout, nothing in the console.
  **Root cause**: Every pre-existing query in the app is either session-scoped (`TodayView.fetchSessionLeaderboard` reads ~20 matches for one `session_id`) or over a small table (`player_stats` is one row per player, `profiles` one per member). None of them can reach the cap, which is why `grep -rn '\.range(' src/` returned **zero hits** across the whole codebase before this feature. The absence of any paging precedent is not evidence that paging is unnecessary — it is evidence that no query had ever needed it, so the first one to cross the line had no pattern to copy and no guard to inherit.
  **Fix**: `fetchCompletedMatchesForPairs` loops `.range(offset, offset + 999)` with a stable `.order('id')` until a short page returns, then cross-checks the accumulated row count against a `{ count: 'exact', head: true }` request using the identical filter and embed. A mismatch throws rather than rendering, and `PairsLeaderboard` catches it into the empty state with a `console.error` — an empty board is a visible problem, a partially counted board is not. Verified against the dev database by forcing the page size to 2: 33 of 33 matches still returned across 17 pages.
  **Rule**: Ask of every new Supabase read "what is the largest this result set can ever be?", and treat "larger than one screen of anything" as requiring `.range()` paging plus a count assertion. Stable ordering is part of the fix, not a nicety — `.range()` over an unordered query can repeat or skip rows between pages. And when a read is aggregated before display, prefer failing loudly over degrading quietly: a truncated aggregate is indistinguishable from a correct one, which makes it far more dangerous than a query that simply errors.

---

## A Right-Hand Gutter Reserved for a Corner Button Squeezed the Title Two Rows Up

- **Symptom**: Adding the admin shortcut to the session cards on `/sessions` (Option B — a 44×44 icon button pinned to the card's bottom-right corner) pushed session titles onto a second line for admins. "Wednesday Smash" wrapped to "Wednesday / Smash" while the player view of the same card kept it on one line. Nothing errored; the list just looked worse for exactly one role.
  **Root cause**: The button is absolutely positioned, so it needed a reserved gutter or long venue and note text would run underneath it. The gutter was added as `pr-16` on the card itself (up from `pr-4`), which removes 48px from **every** row of the card — including the top row, where the title competes with up to two status pills that are `shrink-0 flex-nowrap`. The pills keep their width by construction, so the whole 48px came out of the title's share and it wrapped. The button occupies only the bottom ~64px of the card; the top row never needed the gutter at all.
  **Fix**: Kept `pr-16` on the card and gave the header row `-mr-12` when `isAdmin`, exactly cancelling the difference between `pr-4` and `pr-16`. The name and pills get back the geometry they have with no shortcut, and everything below the header keeps the gutter. Verified by rendering the real `MySessionsView` in Chromium against stubbed Supabase responses — titles single-line, button measured 44×44 and fully inside even the shortest (ended) card, and 0 buttons present when the stubbed role is `player`.
  **Rule**: Padding on a container is charged to every row inside it, but an absolutely positioned control only occupies the rows it overlaps. When reserving space for one, reserve it on the rows that actually collide — or add it to the container and hand it back to the rows that don't — otherwise the cost lands on whichever flex child is allowed to shrink, which is rarely the one you intended. Verify the fix at the narrowest real width (`max-w-sm` here) and against the shortest card, not the tallest.

---

## A Rank Column That Was Drawn in Two Different Geometries

- **Symptom**: The Partners leaderboard "didn't feel like you could see each rank". Reported as a styling complaint about the number being too small.
  **Root cause**: Five things, and the first was a layout defect rather than a preference. An **untied** place rendered the rank *inside* the bordered card, after its `px-4` (`LeaderboardView.tsx:327`); a **tied** place rendered it *outside*, to the left of the cards (`:337-345`). Ranks therefore sat ~16px apart horizontally on the same board and the cards started at two different x-positions, so there was no column to run an eye down. On top of that: rank used `text-muted-foreground` while the win rate used `text-primary` and bold, making the ordering value the quietest thing on the row; `RANK_ICON` returned 🥇🥈🥉 then bare digits, and colour emoji beside a grey glyph share no weight, size or baseline, so places 4-10 read as *absent* rather than lower; the cell was `text-sm w-5` — 14px in 20px — with no `tabular-nums`, so "10" and "4" did not centre alike; and a tie group's single glyph was top-aligned beside a 2px rule with nothing stating how many were tied. None of it was a data problem: `rankPairs` and `groupByRank` were computing dense ranks and cutting on places correctly the whole time.
  **Fix**: Both tied and untied places now render through one `RankPlace` component, so the marker column is a fixed width by construction — 34px chip or 36px medal cell, verified in a real browser at 34px and identical x for every row including tie groups. Places 1-3 became a medal podium (medal + ordinal + tinted border, first place borrowing the existing `--gold` token the award toast already uses), everything below a numbered chip, with a divider naming the places actually on screen. A shared place states "3 tied" in words above its rows. The Mga Lodi board was moved onto the same component, which meant giving it dense ranks too — it had been numbering by array index, so two players on the same win rate would have taken 🥇 and 🥈. Rank arithmetic moved to `src/lib/denseRank.ts` (`assignDenseRanks`, `cutToPlaces`, `groupByRank`) so the two boards read from one implementation.
  **Rule**: When one visual element has two rendering paths — a normal case and a grouped/tied/empty case — put the shared chrome in one component that both paths call, rather than writing the chrome twice. Two copies of "draw the rank" is how the same column ends up at two x-positions, and no amount of restyling either copy fixes it. Second: a complaint phrased as "too small" or "hard to see" deserves a measurement before a redesign — here the size was a real but minor factor, and the actual cause was geometry that no font-size change would have fixed. Third: if two adjacent tabs show the same kind of ranking, they need the same rank *semantics*, not just the same paint — index-based numbering next to dense ranks contradicts itself the first time anyone ties.

## Theme toggle exploration (2026-09-05)

**Symptom** — In the toggle chooser page, selecting a location did nothing: the readout stayed at
"—" and the console threw `Cannot set properties of null` on every repaint.

**Root cause** — The option rows were `<button class="opt">`, and one of them contained the
Light/Auto/Dark segment, which is made of `<button>` elements. The HTML parser closes an open
`button` when it meets another `button` start tag, so the outer row was truncated and its
`.opt__flag` span ended up outside it. `o.querySelector('.opt__flag')` then returned null.

**Fix** — Option rows became `<div role="radio" tabindex="0">` with click + Enter/Space handlers,
and `disabled` became `aria-disabled`. Verified in Chromium: all five location/type combinations
produce the right readout with zero console errors.

**Also found (not a bug I introduced)** — `TopNavBar`'s hamburger and its dropdown are both behind
`hasAdminTabs`, so neither exists for a plain player. Any UI placed in that menu is admin-only.

## Light mode: `--muted` had swapped roles between the two token blocks (2026-09-05)

**Symptom** — Latent, never seen, because `index.html` hard-coded `<html class="dark">` and the
`:root` block had never rendered. The moment a light theme was switched on, every skeleton loader,
hover state and table header would have become a mid-grey slab.

**Root cause** — `:root` defined `--muted: #6B7280` (shadcn's stock mid-grey *text* colour) while
`.dark` defined `--muted: #1E1230` (a *surface*). The codebase treats it purely as a surface:
`bg-muted` appears **106 times**, bare `text-muted` **zero** times — every muted text is
`text-muted-foreground`. So the light value was simply wrong for how the token is used.

**Fix** — Light `--muted` is now `#F1ECF6`. Three other light values were corrected at the same
time for contrast on white: `--gold` `#B87A00` (was 1.81 : 1 as a medal border), `--destructive`
`#B3252B` (was 3.71 : 1 under `text-destructive`), `--ring` `#6F3E87`. `--success`,
`--primary-hover`, `--primary-pressed` and `--muted-surface` were left alone — zero usages in
`src/`, so they cannot break anything.

**Second bug found by the same change** — `.live-board-dark` uses `text-muted-foreground` three
times in `LiveBoardView.tsx` but never defined `--muted-foreground` in its own block. It worked
only because `<html>` was permanently `.dark`. Once `<html>` could be light, the projector board
would have taken the light grey `#6B5F73` on its near-black ground. The scoped block now carries
its own `--muted-foreground: #B39DBB`. Verified in Chromium with `<html>` light.

**Rule** — In a two-theme app, a token defined in one block but not the other silently resolves to
the other theme's value. Any scoped block that overrides *some* tokens must define *every* token
the markup inside it actually resolves.

## Award badges invisible in light mode — the colour audit had a hole (2026-09-05)

**Symptom** — Reported straight after light mode shipped: the award badges on `/profile` were
unreadable in light mode. Pale yellow text on a near-white page.

**Root cause** — `ProfileView` drew the badge with `text-[#FEFE6A]` / `bg-[#FEFE6A]/10` /
`border-[#FEFE6A]/30`, hardcoded. `#FEFE6A` is the *live board's* neon yellow — it belongs to
`.live-board-dark`, where it sits on `#0F0A18`. On the light page it measures **1.01 : 1**.

**Why it got shipped** — The pre-flight audit swept for hardcoded colours with
`grep -o "text-white|bg-white|text-black|bg-black"` and `white/N|black/N`. That pattern cannot
match a Tailwind arbitrary value such as `text-[#FEFE6A]`, so the whole class was invisible to the
check. The right sweep is
`grep -rEo "(text|bg|border|fill|stroke|ring)-\[#[0-9A-Fa-f]{3,8}\]"`, which found 13 of them —
including six `text-[#FFB200]` (1.79 : 1 on white) across `PlayerView`, `CourtCard`, `CourtTabs`
and `MySessionsView` that would have been the next four bug reports.

**Fix** — Split the award gold in two, because one hex genuinely cannot do both jobs in light mode:
`--gold` stays the medal/border/wash colour (`#B87A00` light, 3.61 : 1, and still lighter than the
`amber-700` bronze below it on the podium — a text-dark gold would have rendered *darker* than
bronze), and `--gold-ink` is its text pair (`#8A5A00` light = 5.58 : 1, `#FFB200` dark = 10.79 : 1,
where one value clears both floors). All 13 hardcoded spots now use `gold` / `gold-ink`, except the
two `#FEFE6A` notification dots in `TopNavBar`, which sit on the `bg-primary` bar that is purple in
both themes. Verified by measuring computed colour in Chromium in both themes.

**Two rules worth keeping**
1. When auditing colours, sweep Tailwind **arbitrary values** (`text-[#...]`), not just named
   utilities. Hardcoded hex is exactly where theme-awareness goes to die.
2. Never parse `getComputedStyle(...).color` with a digit regex — current Chromium returns
   `oklch()` / `oklab()`, and a naive regex silently reads `oklch(0.828 0.189 84.429)` as an RGB
   triple. It produced confidently wrong contrast numbers twice in this session before being
   caught. Paint the value into a 1x1 canvas and read `getImageData` instead, so the browser does
   the conversion.

## I called working code a bug — routes are not behaviour (2026-09-05)

**Symptom** — I asserted, in three design sheets and the Q&A log, that the `← My Matches` link in
`AllMatchesView` was broken. Mark pushed back: "not sure why is there a bug since default view is
filtered just on your matches?" He was right.

**Root cause of my error** — I read the route table in `App.tsx`, saw the link's target
(`/match-schedule/session/:sessionId`) had no `:nameSlug`, saw `PlayerView` only renders
`ScheduleView` when `nameSlug` is present, and concluded the link could not reach a player's
schedule. I never opened the component that route actually renders. `PlayerListViewInner`
(`src/views/PlayerView.tsx:216`) runs an effect on mount that looks up the player's `name_slug` and
their `session_registrations` row, then `navigate(..., { replace: true })` to their own slug. The
link round-trips through the picker and lands exactly where the label says.

**Fix** — Corrected in all three sheets and the qa-log, marked as a correction rather than quietly
edited.

**Rule** — A route tells you what component mounts. It does not tell you what that component does
on mount. Before calling navigation broken, follow the component: check for redirect effects,
guards, and `replace` navigations. "The URL lacks a param" is evidence, not a conclusion.

---

## Both Courts Vanished From the Player's Session Page — Because That Page Never Had Them

- **Symptom**: On `/sessions/<id>` only one court was visible, and after the viewer's own game finished, none at all. The admin view showed both courts correctly the whole time. Reported as "it was bugged — the old logic showed both courts".
  **Root cause**: The two-court strip is `PlayerCourtTabs`, fed by `useCourtState`, and it was defined *inside* `PlayerView.tsx` — the component serving `/match-schedule/session/<id>`. `SessionPlayerDetailView` (`/sessions/<id>`) never rendered it; `git log -S PlayerCourtTabs` shows exactly one commit ever touched it, so it was never removed, it simply never arrived. The single court a player did see was the `COURT n` chip on their own `PersonalGameCard`, which is why it tracked *their* game and disappeared when that game completed. Nothing was wrong with the data (`court_count` was 2 and both courts were occupied) or with `useCourtState`. The regression was one of *entry point*: `MySessionsView` cards link to `/sessions/<id>`, so the moment players started arriving through a session card they lost an overview that still existed one route away.
  **Fix**: Extracted `PlayerCourtTabs` (and `formatElapsed`, which two views needed) into `src/components/PlayerCourtTabs.tsx` and `src/utils/matchTiming.ts`, and rendered the strip on `/sessions/<id>` above the personal card, gated only on the session existing and not being `registration_open` — never on whether the viewer is playing. Realtime refresh now fans out to both the schedule read and the court read, or the strip goes stale while the personal card updates. Verified in a real browser against the dev database: Court 1 showed Game 3, a game the signed-in user was not in.
  **Rule**: When a feature moves to a new route or a new entry point, diff what the *old* screen rendered against the new one before assuming parity — "the same data is available" is not "the same things are shown". And when a user says a view is missing something, check whether the thing they are seeing is a different component that merely resembles it: a per-player court chip and a session-wide court strip both say "COURT 1", which is exactly why the first diagnosis ("working as designed, it's your personal schedule") was wrong and had to be corrected.

---

## "Starts with" always listed three games, whatever the court count (2026-09-06)

- **Symptom**: On the All Games board, a two-court session showed **three** games under `STARTS WITH`, the third captioned `Game 3 of the night`. Only two games actually go on at the opening whistle. Reported as "if # of courts is 2 there should only be 2".
  **Root cause**: `const UP_NEXT_COUNT = 3` in `src/components/MatchBoard.tsx` — one literal serving two different concepts. During play the zone is a *queue preview*, where an arbitrary three is fine; before the session starts it is a *statement of fact* about what opens the night, and that number is `sessions.court_count`. The board never received the court count at all: `AllMatchesView` selected `name, date, status, venue, price` and stopped there, even though `usePlayerSchedule` had been selecting `court_count` (and discarding it) since migration 066.
  **Fix**: `MatchBoard` takes a `courtCount` prop; zone size is `sessionStarted ? UP_NEXT_PREVIEW : max(1, courtCount)`. `AllMatchesView` adds `court_count` to its `sessions` select and passes it. The pre-start caption collapses to a flat `'First on court'` — with the zone capped at the court count, `Game N of the night` was unreachable.
  **Verified**: dev DB, session with `court_count = 2` → `STARTS WITH 2`, both rows `FIRST ON COURT`, `LATER 15`. To prove the value came from the column and not the `?? 2` fallback, the fallback was temporarily set to `9` and the board still rendered 2 after a hard reload.
  **Rule**: A magic number that reads correctly in one state and wrongly in another is two constants wearing one name. Before tuning it, ask whether the other state wants a different value — and check whether the real value is already being fetched and thrown away (`grep` the select lists, not just the props).

---

## Zone labels lied once the board was filtered to one player (2026-09-06)

- **Symptom**: On the All Games board with the player filter set to `Gellie`, games **4** and **7** appeared under `STARTS WITH`, both captioned `FIRST ON COURT`, with the rest under `LATER`. Game 7 is not first on anything.
  **Root cause**: `MatchBoard`'s zones rank a match by its **position in the array it is handed**, but `AllMatchesView` hands it `visible` — the *filtered* list. Unfiltered that array is the session queue, so index 0 really is the first game of the night; filtered, index 0 is only that player's earliest game. Every zone label and caption (`Starts with`, `First on court`, `N games away`, `Later`) is a claim about the session queue, so all of them silently changed meaning when the array changed.
  **Fix**: `MatchBoard` takes `playerFiltered`. When it is true the queue is one flat section headed `Upcoming`, in queue order, with the position caption suppressed; `Later` is empty. `On court now` and `Played` are untouched — those read off `status`, not position, so they stay true under any filter.
  **Rule**: If a component derives meaning from array *position*, it owes the caller a statement about what the array is. A prop named `matches` that is sometimes the whole queue and sometimes a subset is the bug; either pass the unfiltered list and let the component filter, or tell the component which one it got. Grep for `.slice(0, n)`, `index === 0` and `i + 1` in any component that also accepts a filtered collection.

---

## A 1-1 draw was shown as a win in the All Games results list (2026-09-06)

- **Symptom**: With split scoring on, a match that ended one game each rendered in the All Games results list as "X **beat** Y" — the winner picked by whoever happened to take game 1, the other pair greyed out as losers. The personal card on My Games called the same match a draw. Mark: *"beat is only if you won twice on a split score. if 1-1 then it should be draw."*
  **Root cause**: Two derivations of one concept. `match_results` holds one row per game, so a split match has two rows. `usePlayerSchedule` counted them (all → win, none → loss, some → draw) and got it right. `AllMatchesView` called `getLegacyWinningPairIndex()`, which sorts by `game_number`, takes `[0]` and returns that pair — the pre-split behaviour, with no third branch to return. The writer had learned to write two rows (`submitSplitResult`, phase 15); this reader was never taught to read them, and the function's own name said so.
  **Fix**: One helper, `getMatchOutcome()` in `src/lib/matchResults.ts`, returning `'team1' | 'team2' | 'draw' | null` by counting every row. **Both** views now call it — `usePlayerSchedule` was rewritten onto it even though its own logic was already correct, because two correct copies still drift. A drawn match reads "A *tied with* B" with neither pair gilded and neither greyed; the personal chip reads `Draw` rather than `1–1`, so both surfaces use one word. `getLegacyWinningPairIndex()` is **deleted**, not left in place — a helper that returns a plausible wrong answer is worse than no helper.
  **Verified**: `tsc -b`, eslint and vitest 245/245 (3 new cases: 2-0 both ways, and a draw asserted from *both* orderings of game 1, which is precisely what the old code got wrong).
  **Rule**: When a feature teaches the writer a new shape, grep every reader before calling it shipped — `submitSplitResult` gained a second row and one of its three consumers never noticed. And treat `legacy` in a symbol name as a live defect report: it names code that outlived the assumption it was built on, so either delete it or prove every caller still wants the old behaviour.

---

## Clicking Sessions also underlined Admin (2026-09-07)

- **Symptom**: On desktop, the nav bar underlined **two** tabs at once — Sessions and Admin — whenever an admin was on `/sessions`.
  **Root cause**: `TopNavBar.tsx:44` read `pathname.startsWith('/admin') || pathname.startsWith('/session')`. The second clause was meant to catch `/session/:sessionId`, the admin session manager. But `'/sessions'.startsWith('/session')` is **true** — `/session` is a literal prefix of `/sessions` — so every player-facing session route also lit the admin tab. This is the plural/singular routing trap already written down in `project_memory.md`; it had simply never been checked in the nav bar.
  **Fix**: `isUnder(pathname, base)` in the new `src/lib/navMatch.ts` — `pathname === base || pathname.startsWith(base + '/')` — so a match can only end on a segment boundary. All eight tabs use it, not just the broken one, and `src/__tests__/navMatch.test.ts` asserts **exactly one** tab is active on every route in the table.
  **A second lesson from the same fix**: the helper was first exported from `TopNavBar.tsx` and the test would not even collect — importing the component pulls in `AuthContext` → `supabase`, which throws `supabaseUrl is required` with no env in vitest. A pure helper that needs testing does not belong in a component file.
  **Rule**: `startsWith` on a path is a substring test, not a route test. Any prefix comparison against a URL must stop at `/`, or the shorter of two sibling routes silently swallows the longer. When a codebase has near-twin paths — this one has `/session` vs `/sessions` and `/finance` vs `/finance/:id` — grep every `startsWith('/` before trusting the set.

---

## UI copy named the admin personally and assumed cash (2026-09-07)

- **Symptom**: Not a defect, a copy correction. The payment steps read "Wes confirms it" and "Wes will mark you paid once he's checked", and my rewrite of the step-2 helper offered "Paid in cash or another way?"
  **What was wrong**: Two things. A personal name in product copy breaks the moment anyone else administers a session — the string is hardcoded, not read from a profile. And cash is not a common method here; **bank transfer and GCash are**, so leading with cash as the alternative pointed players at the rarest path.
  **Fix**: `Wes confirms it` → `Admin confirms it`; "he checks your receipt" → "the admin checks your receipt"; step 2 → "A GCash or bank transfer screenshot is enough." Two remaining `Wes` strings in the repo are a code comment in `pairStats.ts` and a test fixture nickname — neither is UI.
  **A third correction on the same line**: I had padded step 2 with "Paid another way? Skip this — the admin will mark you paid once they've checked." Mark cut it back to the one sentence. The skip path is real, but a helper line under a button is not where an edge case earns its space; it made the common case harder to read to serve the rare one.
  **Rule**: No personal names in UI copy — write the role (`the admin`), and use they/them for it. When naming payment methods, GCash and bank transfer are the defaults; do not offer cash as the representative alternative.

---

## I deleted the local Claude settings file while untracking it (2026-09-07)

- **Symptom**: `.claude/settings.local.json` vanished from disk. It held 53 approved-permission entries; the restored copy has 52 (one dropped deliberately) and **68 lines of uncommitted additions from this session are gone for good**.
  **Root cause**: `git rm --cached` only unstages — it does not delete the working file, which is why I believed it was safe. But the file was **tracked**, so committing that removal recorded a deletion, and the very next thing I did was `git checkout main` → `git merge dev` → `git checkout dev`. Checking out `main` (where the file was still tracked) materialised it; the merge applied the deletion; the checkout back to `dev` left the tree with no such file. The removal was safe in isolation and destructive in the sequence I actually ran.
  **Fix**: recovered the last committed version with `git show <sha>:<path>`, stripped the one allowlist entry carrying the credential, and wrote it back — now gitignored, so it is out of git's hands entirely.
  **Rule**: `git rm --cached` on a **tracked** file is only non-destructive until you change branches. Before untracking anything, copy the working file somewhere outside the repo first — the scratchpad exists for this. And never chain an untrack commit straight into a branch switch; verify the working tree in between.
  **Second rule**: I claimed "one command undoes that if you disagree: `git add -f`". That was wrong the moment the file was gone — `git add -f` cannot re-add a file that no longer exists. Do not offer an undo without checking it still works.

---

## A production service_role key was committed for five months (2026-09-07)

- **Symptom**: A Supabase `service_role` JWT for the **production** project (`ensdfitpeyreunihkqkh`) sat in `.claude/settings.local.json`, committed in `1d72e9b` (2026-04-05) and present on `dev`, `main` and several pushed branches. `service_role` bypasses all RLS.
  **Root cause**: not a misplaced config value. `settings.local.json` is Claude Code's **permission allowlist** — a record of *approved command text*, stored verbatim so the same command matches next time. The entry was `Bash(SERVICE_ROLE_KEY="eyJ...")`: someone ran a one-off command with the key as an inline env prefix and approved it permanently. The tell that it was ad-hoc rather than `npm run seed` is the variable name — the allowlist says `SERVICE_ROLE_KEY`, the seed script reads `SUPABASE_SERVICE_ROLE_KEY`.
  **The repo was already doing this right**: `.env.example` documents `SUPABASE_SERVICE_ROLE_KEY`, `scripts/seed-test-users.ts` reads it from `process.env` and its failure message says "Add to .env", and `.gitignore` has covered `badminton-v2/.env*` all along. The designed home existed; the key simply never went there.
  **Fix applied**: file untracked and gitignored, credential entry stripped from the restored copy. **Rotation in the Supabase dashboard is the only real remediation and is NOT yet done** — a pushed secret cannot be un-pushed.
  **Rule**: never put a secret on a command line — not as an inline `VAR=...` prefix, not as a flag. It is captured by the shell history *and* by the permission allowlist, and the allowlist was a tracked file. Load secrets from `.env` and invoke the script that reads it. Corollary: a `VITE_`-prefixed variable is bundled into client JS, so a service_role key must never carry that prefix.

---

## Rewriting history to remove a secret (2026-09-07)

- **What was done**: `git filter-repo --replace-text --force` over the whole repo, redacting the production `service_role` JWT to `***REMOVED-SERVICE-ROLE-KEY-ROTATE-IN-SUPABASE***`. All 530 commits preserved with new SHAs; `dev` and `main` force-pushed; the two merged remote branches (`003-registration-payment-qr`, `005-payment-receipt-upload`) deleted because they still held the old objects.
  **Order that made it safe**: take a verified `git bundle create --all` backup *first* (6.5 MB, restores every ref), prune stale worktrees, then rewrite locally and verify before touching the remote. Everything up to the force-push is reversible from the bundle.
  **Verification that actually proves it**: not "does the file look clean" but `git log --all -S "<signature fragment>"` returning nothing, plus a sweep of every commit for any JWT-shaped string. Both were empty afterwards.
  **Things easy to forget**: `filter-repo` deletes the `origin` remote on purpose — re-add it. It ignores nothing, so merged feature branches keep the old objects unless force-pushed or deleted. And every SHA quoted in docs dies: `project_memory.md`, `tasks/lessons.md`, `handoff.md` and `docs/qa-log.html` all cited commits, and `.git/filter-repo/commit-map` is what translates old → new.
  **Rule**: a history rewrite is damage limitation, never remediation. GitHub keeps unreachable objects fetchable by old SHA until it garbage-collects, and every existing clone still has them, so **the secret is only dead once it is rotated at the source.** Do the rewrite if you like, but never let it close the ticket.

---

## The live board took 3-5 s to show the next game, and no cache would have fixed it (2026-09-07)

- **Symptom**: tapping a winner on `/live-board` took 3-5 seconds to show the next match, on good internet. Mark's first instinct — and mine when I wrote the plan — was to keep the schedule on the device.
  **Root cause**: seven sequential network round trips in `handleFinish`, four of them asking for something already held. Four awaited writes, then `refresh()` ran three more reads. At ~500 ms each that is 3.5 s, which matched the reported number exactly.
  **Why a cache was the wrong diagnosis**: the schedule was *already* being fetched every five seconds and discarded. The cost was not a cache miss, it was that the UI **awaited the network before painting**. Adding persistence would have removed none of the seven trips. The sharpest example: trip 3 selected "the next queued match" while that match was already on screen as the `data.next` prop.
  **Fix**: parallelise the complete-match and record-result writes (independent, and the `match_results (match_id, game_number)` unique index makes a concurrent duplicate impossible); delete the "next queued" query in favour of `data.next`; serve profiles from a 60 s TTL cache; read `matches` and `sessions` in parallel on reconcile. Seven trips to three, measured at 526 ms end to end.
  **Rule**: before optimising a data layer, count the round trips and ask how many are *sequential* and how many are *redundant*. "It feels slow, add a cache" skips the measurement. A stated remedy is a hypothesis, not the requirement — the requirement was "no lag when finishing a game".
  **Second rule**: when a proposed fix turns out not to address the reported problem, say so explicitly and deliver the thing that does. Do not quietly build the requested mechanism because it was requested.

---

## `next` was a per-court promise about a shared queue (2026-09-07)

- **Symptom**: on an idle court, `PlayerCourtTabs` named the wrong upcoming game — court 2 read "Next up — Game 4" when Game 3 was actually next.
  **Root cause**: `buildCourtSlots` set `next: queued[index]`, giving court 1 the queue head and court 2 the one behind it. But promotion takes the head and gives it to whichever court *finishes* — never to a court that was already idle.
  **The half-fix I nearly shipped**: change it to `queued[0]`. That gets the right value for the wrong reason. Under one shared FIFO there is **no correct per-court `next`**, because the answer depends on which court finishes next, which is unknowable in advance. The bug was the framing, not the index.
  **Fix**: every court previews the head, and the copy reads "Next in queue" rather than "Next up" — a true statement about the queue instead of a false prediction about a court.
  **Rule**: when a derived field is wrong, check whether the *question* is well-posed before correcting the answer. A per-item projection of a shared-resource fact is usually a category error, and picking a better value leaves the lie in place.
  **Ordering note**: this had to land *before* deleting the "next queued" query, or a finish on court 2 would have promoted `queued[1]`.

---

## "Never fetched" encoded as a timestamp only worked because `Date.now()` is large (2026-09-07)

- **Symptom**: three unit tests failed the moment the profile cache had tests — a cold cache reported `isFullRefresh: false`, so `fetchedAt` was never set and the TTL never started.
  **Root cause**: I initialised `fetchedAt: 0` to mean "never read", then tested expiry as `nowMs - cache.fetchedAt >= ttlMs`. With real `Date.now()` (~1.7e12) that is trivially true, so production would have worked. With the small injected clocks the tests use (`1_000`), `1000 - 0 >= 60_000` is false and the cold-start path silently inverted.
  **Fix**: `fetchedAt: number | null`, with `null` meaning never, checked explicitly.
  **Rule**: do not encode a sentinel state as an in-band value of the same type, especially not a timestamp — the check then depends on the magnitude of the clock rather than on the state. This one was invisible in production and would have surfaced only when someone injected a clock.
  **Meta-rule**: this is the payoff for extracting the logic into `src/lib/` as a pure function. Left inline in the hook, it would have been untestable (node-only vitest, no DOM) and would have shipped.

---

## I read a PostgREST column error as "zero rows" and nearly reported a phantom bug (2026-09-07)

- **Symptom**: while verifying split scoring I queried `match_results` and got an empty array for four matches that were `status = 'complete'`. That is the "silent half-finish" signature, and since I had just parallelised the complete-match write with the result insert, I concluded my own change had introduced it and started hunting for an RLS race on the insert policy.
  **Root cause**: my query selected `created_at`. The column is `completed_at` (migration 007). PostgREST rejected the request, `data` came back `null`, and I had written `res || []` — so a **hard error was laundered into "no rows"**. The rows existed all along, one per match, exactly as they should have been.
  **What stopped it**: a later query that happened to also select `id` returned 4 rows, contradicting the first. Two disagreeing reads is what exposed it, not any reasoning about the code.
  **Rule**: never write `(data || [])` on a Supabase query while diagnosing. Destructure `{ data, error }` and surface `error` — an empty result and a failed request are opposite findings and the `||` makes them identical. Especially when the empty result is *evidence for the bug you already suspect*: that is the moment the shortcut costs the most.
  **Second rule**: before blaming a just-shipped change for a data anomaly, check whether the anomaly is consistent with the change's *mechanism*. The `match_results` insert policy is `WITH CHECK (true)` with no reference to match status, so no ordering of those two writes could ever have dropped a row. Reading the policy first would have cleared my change in one step instead of after a reproduction attempt.

---

## The dark-theme option colour was landing on a white popup (2026-09-13)

- **Symptom**: styling the "swap" rows of the match-edit player dropdowns, I set the swap options to a light lavender (`--swap-ink` `#D8B4F0`, chosen for 7.8:1 on a dark popup) and verified it in the browser. The app was in dark mode; the popup opened **white**, putting the lavender at 1.8:1. I had very nearly called it done off the computed `color` alone, which read back correctly.
  **Root cause**: Chromium takes a `<select>` popup's background from the element's *used* `color-scheme`, and that is `light` unless the page declares otherwise. The app sets a `.dark` class and dark background tokens but never declares `color-scheme`, so dark mode was opening light system popups all along. The original screenshot that prompted the work showed a *dark* popup — on a machine where it resolves differently — which is what made a single flat colour look safe.
  **Why no single colour works**: 4.5:1 on white needs relative luminance &le; 0.183; 4.5:1 on a near-black popup needs &ge; 0.283. The ranges do not overlap. Any option colour that depends on the popup background is a coin flip.
  **Fix**: two parts. `select.player-select { color-scheme: light }` / `.dark select.player-select { color-scheme: dark }` makes the popup deterministic (scoped to those selects — putting it on `.dark` would repaint every scrollbar in the app), and the swap rows carry their own `--primary-subtle` background so the contrast is fixed by the fg/bg pair, 6.1:1 light and 8.6:1 dark, regardless of what the popup paints.
  **Rule**: never colour an `<option>` without pinning `color-scheme` on the select first, and prefer setting the option's background alongside its colour — that is the only version whose contrast you can actually compute.
  **Verification rule**: reading back `getComputedStyle(option).color` proves the rule applied, not that it is legible. Native popups render outside the DOM, so the only check is opening one and looking at it in both themes.


---

## A new scorer parameter threaded everywhere except the final re-score (2026-09-13)

- **Symptom**: after making the match generator court-aware, a 14-player / 14-game / 2-court schedule
  reported `restSpacingDeviations: 0` while every one of the 14 players had gaps below the ideal of 4.
  The optimiser was clearly doing court-aware work — `courtOverlaps` was 0 and no player was in adjacent
  games — but the audit said the rest spacing was perfect. All 305 tests passed.
  **Root cause**: `generateScheduleOptimized` scores a schedule in two different places. The SA loop
  scores via `optimizeAssignment`, which I had threaded `courtCount` through. But the function ends with
  a separate *"Re-score final formed matches"* call that builds the `finalAudit` actually returned — and
  I had missed it, so it defaulted to `courtCount = 1`. The returned schedule was court-aware; the
  number describing it was not.
  **Fix**: pass `courtCount` to the final `evaluateSessionScore` call too.
  **Rule**: when adding a parameter to a scoring function, grep for *every* call site rather than
  following the main path — a "re-score at the end for display" is easy to miss precisely because it is
  outside the loop you were editing, and a defaulted parameter fails silently instead of loudly.
  **Verification rule that caught it**: re-score the returned artifact independently and assert it equals
  the returned audit. `expect(audit.score).toBe(evaluateSessionScore(matches, ...).score)` is now a test
  (C3.5). A tempting alternative — asserting `restSpacingDeviations > 0` — would have been a worse test,
  because it encodes an expectation rather than an invariant.
  **Second lesson**: the bug was only visible because I printed real per-player gaps instead of trusting
  the audit field. When a metric reports a suspiciously perfect number, print the underlying data before
  believing it.

---

## Raising `restSpacingPenalty` buys almost nothing and costs partnerships (2026-09-13)

- **Symptom**: not a bug — a recommendation I made that the measurements contradicted. I had advised
  raising `restSpacingPenalty` from 30 to ~150 on the grounds that at 30 it "loses every trade" against
  `imbalancePenalty` (300 per level) and `repeatPartnerPenalty` (150).
  **What the data showed** (14 players, 14 games, 2 courts, 8 runs per setting): going 30 → 150 reduced
  short gaps from 17.00 to 15.25 out of 42, while repeat partnerships went 1.00 → 2.38 and gender-split
  matches 2.13 → 3.00. At 300 it was worse still — 3.63 repeat partnerships for no further rest gain.
  **Root cause**: with 4 games each across 14 slots the average gap is ~4.3, so the schedule is already
  near the physical ceiling. The rest gradient is nearly flat there, and extra weight just buys noise at
  the cost of everything else.
  **Rule**: a weight that "loses every trade" is not automatically underweighted — check whether there is
  anything left to win first. Sweep the weight against the metrics it competes with before changing a
  default, and keep the sweep cheap (8 runs per value was enough for the ordering to be obvious).

## Payment card — the "you are registered" step and the paid dead-end (2026-09-16)

- **Symptom**: a "✅ You're registered!" banner flashed on `/sessions/:id` and vanished.
  **Root cause**: `usePaymentSettings` starts at `phoneNumber: null, qrCodeUrl: null`, so on the
  first frame `hasPaymentInfo` is false, `showPaymentInfo` is false, and the banner — whose
  condition is `isRegistered && !showPaymentInfo` — painted. The hook already returned `isLoading`;
  the call site destructured only the two values. **Fix**: read `isLoading` and gate the banner on
  `!paymentSettingsLoading`.
  **Rule**: a hook returning `isLoading` whose caller ignores it is a flash waiting to happen —
  "still loading" and "configured as empty" are indistinguishable from the value alone.

- **Symptom**: a player marked paid never learns it happened.
  **Root cause**: `shouldShowPaymentInfo` is `isRegistered && paid !== true && hasPaymentInfo`, so
  `paid = true` unmounts the whole card while the player is sitting on "Please wait while the admin
  confirms it". The confirmation email that used to cover this (migration 046) was deleted wholesale
  by migration 050. Net: zero signal, in-app or by email.
  **Status**: open — options mocked in `temporary_files/payment-paid-state-options.html`, awaiting a
  pick. Note there is no `paid_at` column (migration 042 added a bare boolean), so no UI may promise
  a confirmation timestamp without a migration.
  **Rule**: before designing "tell the user X happened", grep the migrations for a rollback — an
  existing trigger is not proof the feature still runs.

- **Correction to the entry above**: "a confirmed payment produces no in-app signal" was only true on
  `/sessions/:id`. `/match-schedule/session/:id` renders `PaymentBanner`
  (`src/components/MatchBoard.tsx:158`), which already branched on `paymentState === 'paid'` and showed a
  `✓ Paid ₱370` chip. **Rule**: before claiming "the app doesn't do X", grep for every consumer of the
  shared helper (`derivePaymentState` here) — two routes rendering one concept through different
  components is the norm in this codebase, not the exception.

## `npx tsc --noEmit` checks nothing in badminton-v2 (2026-09-18)

- **Symptom**: an extraction refactor reported a clean typecheck, then crashed the Partners
  leaderboard tab to a completely blank page at runtime.
- **Root cause**: `badminton-v2/tsconfig.json` is a solution file — `"files": []` plus two
  `references`. `tsc --noEmit` against it typechecks zero files and exits 0. Three real errors were
  sitting behind that green result, including a `MIN_GAMES_TOGETHER` that had been moved out of the
  view but was still referenced by its caption.
- **Fix**: use `tsc -b` (what `npm run build` runs). Exported the constant and the missing
  `LeaderboardEntry` type, imported them back into the view.
- **Rule**: never claim a clean typecheck in this repo on the strength of `--noEmit`.

## A Playwright test that skips itself is not a passing test (2026-09-18)

- **Symptom**: the new celebration suite reported "2 passed, 2 skipped" and looked fine.
- **Root cause**: the two sweep tests called `test.skip()` when no celebration state was in
  `localStorage` yet. The state is written asynchronously after sign-in, so they skipped every run
  and asserted nothing — while the summary read green.
- **Fix**: replaced the skip with `page.waitForFunction` on the storage key. A missing first-run
  record is now a failure, which is correct, because writing it is exactly what the silent first run
  is supposed to do.
- **Rule**: a conditional `test.skip` on a condition the test itself causes is a test that never
  runs. Wait for the precondition instead of skipping on it.

## Stopping at a self-chosen checkpoint (2026-09-18)

- **Symptom**: the user asked "why is there not built. build remaining then". I had built two of four
  user stories and reported the session complete.
- **Root cause**: I split the feature into four independently shippable stories — a reasonable plan —
  and then treated my own stage boundary as the finish line. Nothing was blocking the other two; they
  took one sitting once asked.
- **Fix**: built US3 and US4 immediately.
- **Rule**: the requested scope is the deliverable. Splitting work into stages is a sequencing
  decision, not permission to deliver fewer of them. If I genuinely intend to stop partway, say so
  before starting, not after.

## An emoji and an image do not size the same way (2026-09-18)

- **Symptom**: the multi-achievement celebration card put a large gold medal beside two visibly
  smaller bunny icons in the same row. Only spotted by screenshotting the real card.
- **Root cause**: the medal is an emoji, taking its size from the inherited `font-size` (30px); the
  bunny is an `<img>` taking its size from `height` (18px). Neither was wrong on its own.
- **Fix**: one `Icon` component taking an explicit `px`, applied as `font-size` for the emoji and
  `height` for the image.
- **Rule**: when a row mixes emoji and images, size both explicitly. Inheritance will not agree.

## Six failing e2e tests were a dead dev server (2026-09-18)

- **Symptom**: all six celebration browser tests failed at once, immediately after a change that had
  just passed. It read as a serious regression.
- **Root cause**: every failure was at `page.goto('/sessions')` — the Vite dev server had died
  earlier in the session. Restarting it gave 6 passed with no code change at all.
- **Rule**: a suite failing uniformly at navigation is an environment fault. Read *where* the tests
  failed before reading *how many*.

## Scoring Weight inputs couldn't be cleared, only typed-over (2026-09-19)

- **Symptom**: clearing a Scoring Weights field (e.g. Rest Spacing Penalty) left `0` sitting in the
  box instead of going blank, so you couldn't type a fresh number without it stacking onto that `0`
  (`150` came out `0150`).
- **First attempt (insufficient)**: stripped a leading zero in `onChange`
  (`e.target.value.replace(/^0+(?=\d)/, '')`). This fixed the stacking symptom when text was
  select-all-and-typed-over, but didn't fix the actual complaint — the field still snapped to `"0"`
  the instant it was emptied, because `onChange` did `set(key, +e.target.value)` and `+'' === 0`, and
  the controlled `<input>` re-rendered to that `0` on every keystroke.
- **Root cause**: the input's `value` prop was bound directly to the numeric setting. A numeric type
  has no way to represent "empty" — `''` and `0` are different DOM states but the same JS number, so
  the moment the field emptied, state and display both collapsed to `0`.
- **Real fix**: decouple what's displayed from what's stored. Added `weightDrafts` (`Partial<Record<keyof
  Settings, string>>`) next to `settings` state in `MatchGeneratorPanel.tsx`. `onChange` writes the raw
  typed string into the draft (so the field can be genuinely empty while editing) and only calls
  `set(key, +raw)` when `raw` parses to a number; `onBlur` commits `0` if the field was left empty/invalid,
  then clears the draft. Displayed value is `weightDrafts[key] ?? settings[key]`.
- **Rule**: never bind a text/number `<input>`'s `value` directly to a `number` field in state when the
  field must support an empty intermediate state — track the raw string in local draft state and parse
  to the typed value on commit (valid keystroke or blur), not on every keystroke.

## Two unfinished matches retired in PROD by abandoning, not deleting (2026-09-20)

- **Symptom**: session `Upper Deck 9.20` (`de6513c1-e9fe-4b81-a9ee-560323955860`) was already
  `complete`, but matches at `queue_position` 23 and 24 sat at `status = 'playing'` forever — both had
  been sent on (courts 1 and 2, `started_at` 08:51 and 08:58 UTC) and the night ran out before either
  finished.
- **Root cause**: no result was ever entered, so nothing moved them off `playing`. There is no
  "give up on this game" action in the app; the queue has no exit other than a score.
- **Fix**: plain guarded `UPDATE ... SET status = 'complete'` per
  `badminton-v2/supabase/maintenance/abandon-match.sql`, run against prod via the Supabase MCP server.
  Both rows had `results = 0` (verified before touching anything), so the `NOT EXISTS (match_results)`
  guard passed and exactly 2 rows came back. `court_number` and `started_at` left as-is — that is real
  history. Session now reads 24 matches, 24 complete.
- **Why not DELETE**: `cheers.match_id` is `ON DELETE CASCADE` (migration 036) but `player_cheer_stats`
  is fed by an INSERT-only trigger (migration 022) with no DELETE counterpart, so a cascade silently
  removes cheer rows while the six Cheers leaderboards keep counting them — unreconcilable without a
  full recount. Deleting would also drop the session to 22 matches and leave 8 players showing 3 games
  against everyone else's 4.
- **No stats impact, confirmed by mechanism not by eyeballing**: `player_stats` and `player_pair_stats`
  are written *only* by `on_match_result_insert` (migration 013). No result row was inserted, so no
  trigger fired and no leaderboard moved. No code change needed either — `getMatchOutcome()` returns
  `null` for a match with zero `match_results`, so MatchBoard renders "A & B vs C & D" with neither pair
  gilded and the personal list shows a plain done-tick with no Win/Loss/Draw chip.
- **Observed side effect, live**: within ~30 seconds of the update, cheers started landing on match 24
  (0 → 3 while I was still verifying). The cheer INSERT policy requires the match to be `'complete'`, so
  abandoning a game opens cheering on a game that was never played. `abandon-match.sql` predicts this and
  judges it the acceptable price of not leaving the match queued forever. It is real, it is immediate,
  and it does feed `player_cheer_stats` and the Cheers leaderboards.
- **Rule**: to retire an unplayed game, mark it `complete` with no `match_results` — never delete it.
  Deleting is only safe if STEP 1 shows `cheers = 0`, and even then it corrupts the match count.
  `unfinish_match()` (migration 068) is the opposite tool, for a game that *was* scored and needs its
  counted stats stripped.
- **Rule**: abandoning a match makes it immediately cheerable. If that matters for a given game, expect
  cheers to appear on it within seconds of the UPDATE, because the session page is live.

## 2026-09-27 — Podium celebration flashed by unseen after a session

- **Symptom**: after a session, the cheers screen and the bunny celebration card appeared together; the
  card was only a glance and its "View" toast vanished too.
- **Root cause**: three launch-time attention grabbers with no ordering. (1) The cheers gate in
  `PlayerLayout` replaces the page, while `LeaderboardCelebration` played its 2.1s card over it and
  offered a toast pointing at a board the gate still covered. (2) `NotificationContext` fires one 20s
  toast per unread cheer, 200ms apart, burying the celebration toast. (3) The celebration writes its
  snapshot on *evaluation*, so a card nobody could look at was still spent.
- **Fix**: cheers first. `PlayerLayout` passes `held = sessionsLoading || cheerLoading || hasPendingCheers`;
  `LeaderboardCelebration` adds `backlogPlaying` from `NotificationContext`; the hook skips evaluation
  while paused and re-evaluates on release; the latch waits too, for an evaluation already in flight.
  `useMatchCheers` now reports loading until the current `sessionKey` has actually been loaded.
- **Rule**: anything that takes over the screen on launch must say so, and anything that "counts as seen"
  must wait until it can actually be seen. Hold on loading too, not just on the visible state — a gate
  that is still loading or reloading between cheers is not a clear screen.

## 2026-09-28 — "Players who don't pay" dropdown could not be opened

- **Symptom**: on localhost the new Payment Settings card said "Nobody yet. Everyone pays." and the
  dropdown read "Everyone is on the list", disabled.
- **Root cause**: migration 082 was not yet applied to the dev database, so the
  `payment_exempt_players` query failed. The card returned early on the error, leaving the player list
  empty, which the UI then presented as a legitimate empty state.
- **Fix**: the card keeps a `loadError` and shows "Couldn't load the list" with the error text and a
  retry. The migration itself still has to be applied (`npx supabase db push` after linking dev).
- **Rule**: a failed load is never rendered as the empty state.

## 2026-09-28 — Adding a "no fee" player took ~8 seconds to show

- **Symptom**: on prod, picking a player in "Players who don't pay" took about 8 s before the chip and
  the "won't be asked to pay" toast appeared.
- **Root cause**: not the database — the insert plus its trigger measured 24 ms on prod. The card
  awaited `supabase.auth.getUser()` before writing, only to fill `added_by`. That is a network round
  trip to the auth server (839 ms measured locally), and it queues behind supabase-js's auth lock
  whenever another tab is refreshing the session; those waits commonly run 5-10 s. The UI only
  updated after both awaits.
- **Fix**: take the user from `useAuth()` (AuthContext, already in memory) instead, and update the
  list immediately with rollback on error. Chip now shows in 34 ms, save confirmed at 314 ms. Same
  change on the page's Save button.
- **Rule**: never call `supabase.auth.getUser()` just to learn who is signed in — read `useAuth()`.
  `getUser()` is for verifying a token server-side, and it costs a round trip plus a possible lock wait.

## 2026-09-30 — POC page rendered empty (`whos-going-declutter-options.html`)

- **Symptom:** controls showed, but no cards. The page was blank below the control bar.
- **Root cause:** top-level `const top = ...` in a classic script clashes with the non-configurable `window.top`, so the whole script is rejected with `SyntaxError: Identifier 'top' has already been declared`. My check ran the script through indirect `eval`, which scopes `const` separately, so it passed.
- **Fix:** renamed to `cardTop`. Verify POCs by injecting a real `<script>` element, not `eval`.

## 2026-10-04 — A signed-in player saw "No schedule found" and no Register button

- **Symptom:** on prod, `mwca8888@gmail.com` could sign in, but `/sessions/:id` showed "No schedule
  found for your account." with no Register button, and the account was missing from the Players tab.
- **Root cause:** the account had an `auth.users` row (created 2026-05-14) but no `profiles` row. Every
  player screen keys off the profile (`name_slug`), so the player was stuck. The `on_auth_user_created`
  trigger should have created it; why it did not is unconfirmed. The only client fallback,
  `ensureProfile`, ran on the invite-link page alone, and the session page dropped the lookup's
  `error`, so a failed read and a missing row looked identical.
- **Fix:** `ensureProfile` moved to `src/lib/ensureProfile.ts` and runs from `AuthContext` on every
  sign-in, inside the `isLoading` window; `SessionPlayerDetailView` now waits for auth and shows the
  lookup error instead of "No schedule found". Existing stuck accounts need the one-off SQL backfill.
- **Rule:** never make a player screen depend on a row only a database trigger creates without a
  client-side self-heal on every entry point.

## 2026-10-04 — Prod app stopped loading for ~80 minutes mid-session

- **Symptom:** from ~15:40 to ~17:05 Manila the app sat on a spinner for every player. Supabase
  showed a Disk IO budget warning; memory/swap charts showed the box over-committed.
- **Root cause:** Free plan NANO compute (~0.5 GB) ran out of memory under ordinary session load
  (~2 requests/s from ~12 phones). Logs (read via the Supabase connector): statement timeouts from
  07:35 UTC, Realtime "Too many database timeouts" and a lost replication slot, then 522/524 from the
  gateway; no crash or restart. Half the load was the court state's fixed 5 s poll; the first
  statements to time out were Realtime subscription inserts (157 websocket connects in 95 min).
- **Fix (branch 015-free-plan-load):** poll 30 s while Realtime is connected (5 s fallback),
  coalesce event bursts with jitter, unique channel topics per hook instance, cheers channel filtered
  to live sessions and no longer resubscribed on navigation, profile ensured once per user id,
  sign-in times out after 10 s with a "Can't reach the server" screen, leaderboard listeners
  coalesced. DB: `pg_net` dropped (083), `session_registrations` published (072 was never applied to
  prod; migrations 051–081 were applied by hand and are not in prod's migration history).
- **Rule:** a poll next to a Realtime subscription is a safety net, not a heartbeat — make its
  interval depend on the connection status. And check prod's publication/migration state directly;
  a migration file in the repo is not proof it ran.

## 2026-10-04 — Registration Early Bird crowned someone for a session weeks away

- **Symptom:** the 🐦 award holder came from the Oct 25 session (3 weeks out, 2 sign-ups) and changed
  whenever a new session was created.
- **Root cause:** "latest session" was `status <> 'setup'` ordered by `date desc`, which is the
  furthest-future open session, not the most recent one played.
- **Fix:** award rebuilt as a points race over the last 8 *completed* sessions (`lib/earlyBird.ts`).
- **Rule:** "latest session" must say which one — last finished, or next upcoming. Ordering by date
  alone picks the furthest future.

## 2026-10-04: POC samples hidden behind a button
- Symptom: the user opened the admin cheers-gate POC and saw no samples.
- Root cause: every option opened in the "before" state, so nothing differed between tabs until you pressed "Finish my game". The file was also only opened in my browser pane, never sent to the user.
- Fix: each tab now opens in the "after" state, with a Replay button; the file is delivered with SendUserFile.

## 2026-10-08: Subs list offered players due on court right after
- Symptom: on 2 courts, subbing into game 7 listed the players of game 9, who go on as soon as game 7 or 8 ends.
- Root cause: `nextGameNumber(N)` blocked game N+1 (3 for games 1–2). On 2 courts N+1 is usually already on court, so the rule blocked nobody new; the first queued game was never checked. The 1–2 → 3 jump also ignored court count, so on 1 court game 2 slipped through.
- Fix: `getEligibleSubstitutes` now blocks by start order — first queued game for a game on court, and the queued games right before and after a queued target (`src/lib/substitutes.ts`).
- Rule: "next game" means next in the queue, never game number + 1.

## 2026-10-08: Subs panel squeezed to ~60 px in the queue
- Symptom: opening Subs on a queued game showed one word per line and overlapping level buttons at 390 px.
- Root cause: the panel was rendered inside the row's `flex-1 min-w-0` middle column, between the game label and four buttons.
- Fix: render it as a sibling below the row, full width.

## 2026-10-09: both courts said "Next in queue — Game 1" before the session started (prod)
- Symptom: on `/sessions/<id>` with the schedule locked, Court 1 and Court 2 both previewed Game 1 with the same players.
- Root cause: `buildCourtSlots` (`lib/courts.ts`) gave every court the queue head as `next`. Right while courts are busy (one court frees at a time), wrong when several courts are idle at once: Start Session fills them in court order (`buildStartingCourtAssignments`), so Court 2 gets Game 2. The old unit test asserted the buggy case.
- Fix: idle courts claim queued games in court order; a busy court previews the first game no idle court takes. All-busy behaviour unchanged. Tests updated and added; verified on dev (Game 2 / Game 3 on a locked session).

## 2026-10-12: "✅ You're registered!" flashed for no-fee players on opening a session
- Symptom: tapping a registration-open session showed the green banner for a split second, then the "No fee" row (owner is payment-exempt).
- Root cause: the banner was gated on `paymentSettingsLoading` but not on the schedule load. `showWaived` needs `!isLoading`, so while the schedule loaded it was false and the banner's `!showWaived` passed.
- Fix: banner also requires `!isLoading` (`SessionPlayerDetailView.tsx`). Verified with a delayed-`matches` Playwright run: old code showed the banner, new code never did.
- Rule: a fallback shown "when no other state applies" must wait for every query those other states wait for.

## 2026-10-23: Wins board skipped the shared eligibility gate
- Symptom: found while planning guest accounts — a guest would have shown on the Wins board and its podium celebration even with the guest rule in `fetchEligiblePlayerIds`.
- Root cause: `fetchAllTimeLeaderboard` (`lib/leaderboardData.ts`) kept its own inline copy of the 3-sessions / last-4 rules, despite project memory saying every board used the gate.
- Fix: it now calls `fetchEligiblePlayerIds`. Rule: before adding a rule to a "single gate", grep for copies of its constants (`MIN_SESSIONS_PLAYED`, `RECENT_SESSIONS_WINDOW`) — a memory note saying it is single is not proof.

## 2026-10-24: toast second line barely visible (receipt + cheers summary toasts)
- Symptom: on dark theme, the description under "Kurt uploaded a payment receipt" ("Xmas Party · Nov. 22, 2026") was near-invisible; same for the cheers summary toast.
- Root cause: our CSS overrides sonner's toast background and text, but not `[data-description]`, which sonner hard-codes to `#3f3f3f` (its light theme): ~1.8:1 on `--card` `#1A1025`.
- Fix: `[data-sonner-toast] [data-description] { color: var(--muted-foreground) }` in `index.css`. Measured: 7.4:1 dark, 6.0:1 light.
- Rule: when overriding a library's theme colours, override every text slot it styles, not just the container.

## 2026-11-02: Finance table scrolled sideways on desktop
- Symptom: on a desktop browser the Finance list had a horizontal scrollbar and Net Cash was cut off.
- Root cause: `FinanceView` was capped at `max-w-lg` (512 px) at every width; five money columns need ~620 px.
- Fix: `max-w-lg lg:max-w-2xl` (672 px from 1024 px up), same as `SessionView`. Measured at 1300 px with prod-sized amounts: table 624 px in a 624 px container, no scroll.

## 2026-11-02: session details only editable during Setup
- Symptom: notes, price, venue etc. could not be changed once registration opened (needed for Nov 1, hosted by someone else).
- Root cause: the only form was `SetupCard`; every later stage rendered `SessionSummary` read-only.
- Fix: `EditSessionDialog` on every non-setup stage (admins only; RLS already allows admin updates at any status). Court count locks once Live; price warns when anyone has paid (revenue = paid × price); date warns on a finished session (streak order).

## 2026-11-12: reading prod leaderboards from a script
- Symptom: script meant for prod printed dev project ref and 0 rows; second try got `401 Invalid access token`.
- Root cause: vite-node fills `import.meta.env` from `.env`/`.env.development`, ignoring `process.env` set at runtime; anon key is RLS-blocked anyway. `.env.prod` holds only `SUPABASE_ACCESS_TOKEN` (no prod service key), and it had expired.
- Fix: user regenerated the personal access token. `badminton-v2/scripts/dump-prod-boards.ts` pulls raw prod tables with SELECT-only Management API queries, then runs the app's own board fetchers on an in-memory copy (patched `supabase.from`), so ranks match the app. Cross-checked Anthony 85–22 against direct SQL.

## 2026-11-14: magnet PNG cut shuttles the preview showed
- Symptom: border shuttles on the Snow Ticket frame were clipped in downloaded PNGs but whole in the HTML preview.
- Root cause: the export wraps the frame's background layer in `mask#hole` (to punch the photo window); its white rect covered only the 600 × 900 design area. After the 95 % print-fit shrink added bleed around the design, anything past the design edge was masked out in the PNG only.
- Fix: mask uses `maskUnits="userSpaceOnUse"` with a rect 100 px past every edge (`scripts/xmas2026/build-all.cjs`). Verified by diffing export vs preview pixels over the whole border: 0 differing pixels for both frames.

## 2026-11-14: tuner Width/Height sliders did nothing
- Symptom: owner moved the Print fit sliders and the magnet preview didn't change.
- Root cause: tuner Reset reassigned `BUN`/`CARD`/`RKT`/`TITLE`/`SHUT`/`FIT` to fresh parsed copies, while the slider table held references to the original objects — after any Reset, card, headline and fit sliders wrote to orphaned objects. Triggered by my own test clicking Reset in the owner's tab.
- Fix: Reset now clears and refills the existing objects in place (`scripts/xmas2026/tuner.js`). Verified: sliders move the design before and after two Resets. Tests now run in a separate tab.

## 2026-11-15: live board lost game numbers and players mid-session
- Symptom: owner saw the live board "disconnect" after a while — each court's game number and players vanished.
- Root cause: `useCourtState` treated a failed query as an empty one. `fetchMatches` returned `null` on error and the hook used `rows ?? []`, redrawing every court blank; the session query's `error` was never read, so a timeout looked like "No active session". Prod's NANO database still times out occasionally (9 Realtime "Too many database timeouts" on Nov 14). The 30 s safety poll (Oct 4 fix) kept the blank up for up to 30 s.
- Fix: failures throw `CourtLoadFailed`, so no court state is overwritten; `loadFailed` is exposed; retry with backoff 5/10/20/30 s (`retryDelayAfterFailures`, `lib/realtimePolicy.ts`); live board shows a bottom-centre "Reconnecting…" badge and "Can't reach the server — retrying…" when the first load fails. Verified in browser with a patched `supabase.from` (fake game, then simulated timeouts): game stayed, retries at 0/5/15 s, badge cleared on recovery.

## 2026-11-15: "A hook gave no usable answer" on every search/read
- Symptom: Claude Code notice on Bash/Grep/Read/Glob calls; the graphify guard never ran.
- Root cause: tracked `.claude/settings.json` hard-coded `C:/Users/MarkWesleyAncog/.local/bin/graphify.EXE` (another machine's user folder); on this machine graphify is `C:/Users/yonex/.local/bin/graphify`.
- Fix: hooks call bare `graphify hook-guard search|read` (resolved from PATH on any machine). Tested both: exit 0 with valid hook JSON.

## 2026-11-16: Parity test fixtures wiped while probing a Neon guard
- Symptom: all 4 `matches` on Neon branch `parity` updated (court 9) then deleted.
- Root cause: I tested whether Neon honours `Prefer: handling=strict, max-affected=1` with a multi-row PATCH and DELETE. Neon ignores the header, so both committed.
- Fix: `neon branches restore parity ^self@2026-11-16T10:32:00Z --preserve-under-name parity-before-restore`; verified 4 matches back, court numbers null, Data API still active. Rule added to CLAUDE.md: test a guard with a harmless write first.

## 2026-11-16: Any signed-in player could delete any session (prod)
- Symptom: none reported; found while reading prod's `sessions` policies for D1. Policy `sessions: admin delete` was FOR DELETE TO authenticated USING (true), and `authenticated` holds DELETE on `sessions`. A delete cascades to games, results and registrations.
- Root cause: the policy was created on prod outside the migrations (no repo migration contains it) — part of the 56-vs-60 policy drift G3 found. Its name said admin; its condition checked nothing.
- Fix: migration `090_sessions_delete_staff_only.sql` replaces it with `sessions: staff delete` (admin or moderator; moderators see the Delete button via AdminRoute, owner chose to keep them). Proven on Neon parity with rolled-back deletes (player 1 row before, 0 after; moderator and admin 1). Owner ran the SQL on prod (my `apply_migration` was declined twice by the connector); verified via read-only query: 60 policies, staff delete present, open one gone.
- Still open by design: `match_results: kiosk insert` (anon, WITH CHECK true) lets anyone insert a result for any match — the logged-out live board needs it.

## 2026-11-17: App looked down right after the Neon switch
- Symptom: after the redeploy with the Neon env vars, the live app did not work for ~10 min.
- Root cause: a wrong `VITE_NEON_ANON_JWT` value in Vercel (owner found it), so requests carrying it were refused by Neon. My first diagnosis ("2 of 4 vars missing") was wrong because I only searched `index-*.js`; the data client is in a shared chunk.
- Fix: owner set the correct token and redeployed; verified all 4 values across every loaded chunk and the live board loading from Neon. Rule added to CLAUDE.md: search every chunk the page loads.

## 2026-11-21: Raised Home rabbit covered the "Cheer later" bar
- Symptom: with bottom tabs, the rabbit (raised ~1.75rem above the bar) overlapped the bottom of the Cheer later bar; the DEV button also sat on it.
- Root cause: CheersReminder was moved to sit exactly on `--tabbar-h`, ignoring the part of the Home button that rises above the bar.
- Fix: reminder at `bottom: calc(var(--tabbar-h) + 2rem)`, page padding `--tabbar-h + 6.5rem` while it shows, DEV panel at `+6rem`. Checked at 360 px, light and dark.

## 2026-11-21: Gallery setup on a PC without the Neon CLI
- Symptom: `neon: command not found`; first migration run was stopped mid-way by the owner.
- Root cause: new PC; CLI never installed. `run-dev.mjs` needed `NEON_DATABASE_URL` from `neon cs`.
- Fix: `run-dev.mjs` falls back to `NEON_DEV_URL` in `.env.schedule` (owner approved; never printed, still dev-only). Checked dev first: the stopped run had rolled back (table absent), then applied. Owner installed + signed in to Neon CLI 9.9.0. Deployed the gallery Function alone with `neon functions deploy` so seal/keepalive (whose secrets this PC lacks) were not redeployed.

## 2026-11-23: Season reset, celebration rollover would have re-fired on every load
- Symptom: (caught in review, never shipped) every celebration evaluation looked like a new season, so the rollover baseline would have replaced the stored snapshot each load.
- Root cause: `celebrationStorage.readState` rebuilt the stored object without the new `season` field, so the stored season always read back as the legacy '2026'.
- Fix: `readState` reads `season` back; added a storage round-trip test.

## 2026-11-23: Season reset, switching the leaderboard season paired the new scope with the old season's status
- Symptom: after switching season, boards briefly mounted, fired reads and unmounted; the throwaway mount consumed the celebration sweep debt.
- Root cause: the season status (has the season started, played-session count) was not tagged with the season it was computed for, so the new scope was used with the previous season's status.
- Fix: tag the season status with its season id; a mismatch is treated as loading.

## 2026-11-23: Season reset, Awards board made ~35-40 requests per load
- Symptom: opening the Awards tab fired about 35-40 requests; eligibility, profiles and sessions were each read 3-8 times.
- Root cause: each award fetcher read its own copy of the shared data in parallel.
- Fix: `shareInFlight` (`lib/inflight.ts`) dedupes concurrent identical reads (no caching).

## 2026-11-23: Season reset, TodayView re-read the whole season on every realtime refetch
- Symptom: (caught in review) every realtime refetch on every phone would have re-read the full season for the "season rate" figure.
- Root cause: the season baseline was fetched inside the refetch path.
- Fix: read the baseline once per session id.

## 2026-11-29 — Staff couldn't see sessions they didn't register for
- **Symptom:** Nov 22 Xmas Party was under Past Sessions on the Admin page (36) but missing from the owner's Sessions page (33).
- **Root cause:** `usePlayerSessions` loads only sessions the viewer registered for, plus open/closed-for-registration ones. Staff who run a night without playing never see it there. I first misdiagnosed it as an unclosed session (`closed_at` null).
- **Fix:** `usePlayerSessions(playerId, { allSessions })`; `MySessionsView` passes `allSessions: isAdmin` (admin + moderator, same as AdminRoute). Loads every session except `setup` drafts, which this page would otherwise file under Past.

## 2026-12-12 — Live-session audit: All Games tab flashed grey on every update
- **Symptom:** the All Games list (`AllMatchesView`, also the session page's All games tab) turned into grey skeleton rows on every live message, i.e. after every recorded game.
- **Root cause:** the load effect called `setIsLoading(true)` on every `tick`, not only on the first load of a session.
- **Fix:** skeleton only until a session's first load succeeds (`loadedSessionRef`); later reloads run in the background. Verified on dev: a live update reloads with 0 skeleton frames.

## 2026-12-12 — Live-session audit: a failed refetch emptied the player's games
- **Symptom:** (from code) one timed-out request during a session made "Your games" / All Games show no games or "no schedule yet".
- **Root cause:** `usePlayerSchedule` and `AllMatchesView` read `data ?? []` without checking `error`, so a failed read replaced the list with an empty one — the bug class `useCourtState` already fixed.
- **Fix:** every read checks `error` and throws; a failed reload keeps the last good data and retries with `retryDelayAfterFailures` (5/10/20/30 s). A failed *first* load shows "Couldn't load your games. Retrying…" instead of the empty state.

## 2026-12-12 — Live-session audit: safety poll was a flat 5 s while Realtime was down
- **Symptom:** (from code) with the live channel down, every phone on the live board / schedule polled every 5 s with no jitter — the Oct 4 2026 outage pattern.
- **Root cause:** `pollIntervalFor` returned a fixed 5 s for any non-connected state, and `useRealtime` ran it on `setInterval`.
- **Fix:** `pollDelayFor` backs off 5/10/20/30 s while down (count kept in a ref, so the disconnected↔reconnecting flips on each retry don't reset it) with ±20% jitter; `useRealtime` uses a `setTimeout` chain.

## 2026-12-12 — Live-session audit: each finished game made every phone re-read its whole cheer history at once
- **Symptom:** (from code) on every "game complete" message, every signed-in phone immediately re-read the completed games of every session it ever attended plus every cheer the player ever gave, with no coalescing or jitter.
- **Root cause:** `useMatchCheers` called its full `load()` from the live listener.
- **Fix:** the live listener is coalesced + jittered and reloads only the live session (its finished games, cheers for the player's own), merged with `mergeSessionRows`; loads are serialized so an older full load cannot overwrite a newer live one. Row building moved to `lib/pendingCheers.ts` (tested).

## 2026-12-12 — Live-session audit: schedule tab sent 7 requests in 5 round trips per update
- **Symptom:** every live update on a player's Schedule tab cost 7 schedule requests (+2–3 for the courts) one after another; on mobile data that is the slowest screen to catch up.
- **Root cause:** `usePlayerSchedule` re-resolved the slug, read two head counts and the player's games separately, and re-read names every time.
- **Fix:** slug resolved once; session + all of the session's games in parallel (counts and own games from the same rows); names via the 60 s `profileCache`; own results in parallel with names. Measured on dev: 5 requests in 2 round trips per update (schedule + courts). Logic in `lib/playerSchedule.ts` (tested).

## 2026-12-12 — Live-session audit: roster reloads were not coalesced
- **Symptom:** (from code) the admin roster and the generator's player list reloaded once per registration/receipt message, so registration opening or a run of payment confirmations caused a reload per row.
- **Fix:** both listeners go through `createCoalescedRunner` + `coalesceDelay`.

## 2026-12-12 — Live-session audit: the load-test sim modelled 2 requests per phone update
- **Symptom:** `session-sim-neon.mjs` reported ~150 req/min for 20 phones; the real player screen sends ~4–5× that per update.
- **Root cause:** the sim modelled only the court board's refetch (sessions + matches), not the schedule, cheers or the first-connect catch-up; its reset/recycle used an API role that cannot delete `match_results`.
- **Fix:** phones now follow the real screens (`--client current|fixed`), admin finishes like `CourtCard`, reset/recycle run as the DB owner on the disposable branch.

## 2026-12-12 — Finishing a game was 2–4 separate writes (option C, migration 103)
- **Symptom:** (from code + prod data) a dropped signal mid-finish could leave a court empty; a winner could be saved on a game another device had finished "no winner"; the Live tab (`useAdminActions.markDone`) ignored a failed winner save, finishing the game with no winner and no error; court timers used the moderator's phone clock. Prod: 0 half-recorded finishes in ~560 games, 4 games left "playing" inside finished sessions.
- **Root cause:** finish = `matches` update + `match_results` insert (in parallel) + a separate promote, each its own request and transaction; `started_at`/`duration_seconds` came from the client.
- **Fix:** `finish_match` (one transaction, row lock, idempotent, SKIP LOCKED promote, keeps a result an old-app phone saved first) + `matches_server_times` trigger. CourtCard and the Live tab call it. Dev test `scripts/neon/tests/finish-match.sql` 12/12 PASS (rolled back); browser on dev: one RPC (80 ms), next game on court at 00:00, the three live messages in one transaction. Migration 103 applied to production 2026-12-12 (owner OK; same function bodies as dev by md5; signed-out call refused 403, so the Data API sees it). The trigger already applies to the live (old) app's writes.

## 2026-12-12 — Finish Session left games "playing" for good (migration 104)
- **Symptom:** production had 4 games still `playing` inside finished sessions (Long Weekend Palo Jun 14, Xmas Party Nov 22).
- **Root cause:** Finish Session only updates `sessions.status`; nothing touched games on court.
- **Fix:** trigger `sessions_clear_courts_on_complete` sends them back to the queue when a session becomes complete (owner chose queue over "finished, no winner", which would make players owe cheers). Dev test `scripts/neon/tests/finish-session-courts.sql` 5/5 PASS (rolled back); applied to production 2026-12-12 (same body md5 as dev). The 4 existing rows were sent back to the queue by hand the same day (owner chose that over deleting them); 0 games now `playing` in finished sessions.

## 2026-12-13 — Data-page winner edit inflates lifetime stats
- **Symptom:** (from code, found correcting Dec 6 game 1) `admin_set_match_result` would add a game for all four players on every winner edit.
- **Root cause:** it deletes then re-inserts `match_results`; stats change only on INSERT (`update_player_stats_on_result`), never on delete/update.
- **CORRECTION (same day):** not a user-facing bug. No screen reads those counters (boards recount from `match_results` via `lib/seasonTally.ts`); migration 098 left them unreversed deliberately. 17 players already drift ±1–2 from older events. No fix made.
- **What was done:** Dec 6 game 1 (Kennah & Sim vs Cla & Caitlin) corrected by hand on production: result → team 2, `player_stats` wins and `player_pair_stats` wins_together/losses_against adjusted in one transaction, games_played untouched.

## 2026-12-22 — Live board: Finish out of reach with long names on a phone in landscape
- **Symptom:** the courts were 530 px tall on a 390 px screen, and the board did not scroll.
- **Root cause:** `LiveBoardView` is `h-dvh overflow-hidden` with no scroll area inside it.
- **Fix:** the courts grid is in an `overflow-y-auto` area. It scrolls only when the courts do not fit. Tested with touch swipes at 844x390 and 844x300.

## 2026-12-22 — `/sessions` tick covers the weekday on the date tile
- **Root cause:** ed19e4a put `DateTile` in an inline `span`, so the tile lost its width and background.
- **Fix:** the wrapper is `flex` on all screens, and the tick is moved clear of the weekday (owner OK for desktop, 2026-12-22).

---

## 2026-12-23 — Tab bar shook in Firefox for Android

- **Symptom:** the bottom tab bar moved and shook, with a ~42 px empty strip under the labels. Firefox only; Chrome was fine.
- **Root cause:** Firefox 150+ on Android includes its dynamic address bar in `env(safe-area-inset-bottom)` (Mozilla bug 2057232, no
  fixed version yet). The value changes while the address bar moves, and the bar used it as padding.
- **Fix:** one token, `--safe-bottom` (`index.css`), 0 for Firefox in a browser tab. Use it everywhere, never `env(safe-area-inset-bottom)`.
- **Ruled out:** tab widths changing with the bold active label (≤ 1 px at 360 px).
- **Not covered:** Mozilla bug 1797964, small jitter of any fixed-bottom element while the address bar at the top moves.

## 2026-12-24 — Editing a match could start the session

- **Symptom:** the owner edited matches on the locked schedule, and the session started.
- **Root cause:** the edit form closed after Save, the page got shorter (or the browser scrolled it), and Start Session moved to the
  place where Save was. A second tap on Save started the session. Reproduced at 360x640 with 5, 7 and 9 games (dev, writes blocked).
- **Fix:** the list keeps its height when a form closes (`min-height` + `overflow-anchor: none`), Save is off while it saves, and Start
  Session needs a second tap, like Finish (`StartSessionButton.tsx`). It ignores a second tap in the first 600 ms.
- **Not covered:** Unlock Schedule deletes all games with one tap and has no confirmation.

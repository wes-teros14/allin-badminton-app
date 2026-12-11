# Security fixes plan — access rules on the live app

Status: **done** (2026-12-11) — all holes closed on Neon production and Supabase prod. Decisions: levels **admin only** (moderators don't see them); mechanism **A**; read-only prod checks **approved**. AWS migration parked (owner, 2026-12-11) — `tasks/aws-migration-plan.md` v3 stays as is.
Decision visual: `docs/visual/decisions/decision-hide-levels-emails.html`.
Source: review `tasks/aws-migration-plan-review.md` B1, re-audited here on Neon `dev` (read-only catalog queries, 2026-12-11).
**Neon production and Supabase prod not checked yet** (step 1 needs the owner's OK).

## Production check (read-only, owner-approved, 2026-12-11)

- **Neon production: identical holes.** 67 policies, 16 triggers; same profile/registration/match policies and grants;
  `unfinish_match` and `reverse_session_stats` without role check, EXECUTE to `authenticated`.
- Staff on production: admins **Wes, Yelli**; moderators **Aian, Sim, Ronwald, Angelo** (all created 2026-03-18…21). Owner to
  confirm these are all expected — there is no audit trail of role changes. **Owner confirmed 2026-12-11: all expected.**
- **Supabase prod (frozen copy, data as of 2026-11-17):** `anon` and `authenticated` still have SELECT on `profiles` and
  `session_registrations` with `true` policies → levels, emails, paid status readable with the Supabase anon key (in the bundle).
  Writes already revoked. `anon` also holds TRUNCATE/TRIGGER/REFERENCES (Supabase defaults; not reachable through the REST API).

 (Neon `dev`, confirmed from grants + policies + function bodies; nothing exploited)

| # | Hole | Evidence | Severity |
|---|---|---|---|
| H1 | A signed-in player can change their own `role` (to admin), `level`, `is_active`, `is_guest` | `profiles` UPDATE policies check only `id = auth.uid()`; table-level UPDATE grant; no trigger on `profiles`. INSERT same: client picks `role` (`ensureProfile.ts:37`) | **Critical** |
| H2 | Signed-out visitors read every `profiles` column (`email`, `level`, `role`) and every `session_registrations` column (`level`, `paid`, `payment_exempt`) | `profiles: anon read` / `session_registrations: anon read` = `true`, table-level SELECT to `anonymous`, no column grants. The anonymous token is in the public bundle (10-year expiry) | **High** |
| H3 | Every signed-in player reads the same columns for everyone | `authenticated read all` policies = `true` on both tables | **High** |
| H4 | Any signed-in player can un-finish any game | `unfinish_match` SECURITY DEFINER, EXECUTE to `authenticated`, no role check (`068_unfinish_match_fn.sql`) | **High** |
| H5 | Any signed-in player can reverse a whole session's stats | `reverse_session_stats` SECURITY DEFINER, EXECUTE to `authenticated`, no role check; no client caller | **High** |
| H6 | Signed-out visitors can insert match results | `match_results: kiosk insert` = `true` + INSERT grant to `anonymous`; logged-out live board has no write path (`CourtCard.tsx:29`) | Medium |
| H7 | Dead/duplicate rules hide intent | `matches: kiosk update` (no grant, inert); 4 profile SELECT, 2 INSERT, 2 own-UPDATE duplicates | Low |

Checked and fine: the other 21 tables' policies (admin/staff-only writes, own-row reads); `get_session_finance` (invoker + role
check); `admin_set_match_result` (admin check); `open_due_registrations` (anonymous on purpose, idempotent); `session_invitations`
(no secret columns); trigger functions (no client EXECUTE); `notifications` (own rows only).

## Who legitimately reads the sensitive columns today (client grep, non-test `src`)

- `level`: `usePlayers.ts:37` (admin Players page), `useRoster.ts:85,132`, `useRegisteredPlayers.ts:36,58` (admin session page),
  `useSessionLevels.ts:23,30` (sub ranking in `CourtTabs`, **moderators too**), `offlineBackupData.ts:50,68` (admin backup).
- `email`: `usePlayers.ts:37` (admin), `ensureProfile.ts:17` (own row).
- `role`, `is_active`: `AuthContext.tsx:38`, `galleryApi.ts:134` (own row), `usePlayers.ts` (admin).
- `paid`, `payment_exempt`: own row only (`PlayerView.tsx:246`, `SessionPlayerDetailView.tsx:755,779,801`,
  `usePlayerSessions.ts:167`); all rows in `useRoster.ts:85` (admin).
- Player self-writes on `profiles`: `nickname`, `avatar_url` (`ProfileView.tsx`), `email` (`ensureProfile.ts`).

## Fixes

### F1 — profile write guard (H1). No decision needed.

`BEFORE INSERT OR UPDATE` trigger on `profiles`, SECURITY DEFINER:
- Caller not admin → on UPDATE, `role`, `level`, `is_active`, `is_guest`, `gender`, `name_slug`, `id` must be unchanged; `email` may
  only be set to the caller's own JWT email. On INSERT, force `role = 'player'`, `level = null`, `is_guest = false`, `id = auth.uid()`.
- Admin → unchanged behaviour. Owner-run SQL (no JWT, `auth.uid()` null) → allowed (migrations, scripts).
- Checked: `gender` is written only by admin screens (`PlayersView.tsx`, `useRoster.ts:236`), so locking it is safe.

### F2 — staff check on the stats functions (H4, H5). No decision needed.

- `unfinish_match`: raise unless caller's role is `admin` or `moderator` (caller: `useAdminActions.ts:185`, admin session page, used by both).
- `reverse_session_stats`: `REVOKE EXECUTE … FROM authenticated` (no client caller); still callable by the owner.

### F3 — drop the kiosk rules (H6, H7). No decision needed.

- Drop `match_results: kiosk insert`, `REVOKE INSERT ON match_results FROM anonymous`; drop `matches: kiosk update`.
- Drop the duplicate profile policies (keep one per command). Behaviour unchanged.

### F4 — hide `level`, `email`, `paid`, `payment_exempt` (H2, H3). **Needs decisions 1 and 2.**

Recommended mechanism (decision 2, option A): column grants + staff functions.
- `anonymous` and `authenticated` get SELECT only on the safe columns of `profiles` (`id, name_slug, nickname, avatar_url,
  gender, is_active, is_guest, role, created_at` — role/is_active stay readable: needed for the own-row reads and harmless)
  and `session_registrations` (`id, session_id, player_id, registered_at, gender, source`).
- New SECURITY DEFINER functions with a role check:
  - `admin_player_levels(ids uuid[])` → `id, level` (profiles) — admin only.
  - `admin_registration_details(session_id)` → `player_id, level, paid, payment_exempt` — admin only.
  - Moderators: `CourtTabs` sub ranking gets no levels → must fall back to the non-level order (check `useSessionLevels` callers).
  - `admin_players()` → the full Players page row incl. `email` — admin only.
  - `my_profile()` → own `email`, `role`, `is_active`, … ; `my_registration(session_id)` / `my_registrations()` → own `paid`,
    `payment_exempt`.
- Client changes (~10 files): `usePlayers`, `useRoster`, `useRegisteredPlayers`, `useSessionLevels`, `offlineBackupData`,
  `ensureProfile`, `PlayerView`, `SessionPlayerDetailView` (3 reads + the insert's `.select('paid, payment_exempt')` returning),
  `usePlayerSessions`. Also any `select('*')` / count on these two tables (`useRegistration.ts:89`, `useSession.ts:112`) → `select('id')`.
- Also check: live-update payloads (`rt_registrations_changed`, `rt_*`) and Neon Functions (`awards`, `gallery`) for these columns;
  writes that `RETURNING` hidden columns.
- After each Data API schema change: `neon data-api refresh-schema` for that branch (lesson).

### F5 — the other copies of the data

- **Supabase prod** (frozen backup, still serving sign-in; its anon key is in the bundle): check whether its `profiles` /
  `session_registrations` are readable with the anon key. If yes, revoke SELECT on public tables from `anon`/`authenticated`
  there (nothing reads data from Supabase any more; `keepalive_ping()` keeps its EXECUTE).
- **Supabase DEV**: same check (seed players only; low impact).

## Progress (2026-12-11)

| Step | State |
|---|---|
| Read-only audit, Neon production + Supabase prod | **Done** — same holes (see "Production check") |
| Tests `scripts/neon/tests/security-rls.sql` (13) + `security-read-rls.sql` (23) | **Done** — all FAIL rows before, all PASS after, on dev |
| Migration 100 (H1, H4, H5, H6, H7) | **Done on dev and production** (2026-12-11). Dev: checked through the real Data API (player role change → 403, un-finish → 403, nickname → 200, admin level edit → 200). Production: catalog check (guard trigger, unfinish check, reverse_session_stats owner-only, kiosk rules gone). Production's `unfinish_match` body had CRLF line endings; the patch accepts both |
| Migration 101 (read functions, receipt policies, 2 functions to SECURITY DEFINER; additive) | **Done on dev and production** (2026-12-11), schema cache refreshed |
| Client changes (16 files) | **Live** — commit `43d2b8b` (dev), merge `d7f8c3f` (main); `my_registrations` found in 4 of 73 live chunks. `tsc -b` clean, vitest 775/775 |
| Migration 102 (column REVOKE) | **Done on dev and production** (2026-12-11 ~11:20 Manila, after the client was live). Live site signed out: email/level/paid/`select=*` → 403; names (105) and who's going (561) → 200 |
| Production test run (rolled back, real accounts) | **36/36 PASS** (13 write + 23 read); afterwards confirmed nothing kept (match still complete, no test rows, player unchanged) |
| Supabase prod: revoke access to public tables from `anon`/`authenticated` | **Done** (2026-12-11, `scripts/supabase/prod-close-public-reads.sql`). Kept `authenticated` SELECT (id, role) on profiles for the storage admin policies. Live check with the bundle's Supabase key: profiles/registrations → 401 42501; `keepalive_ping` → 200. Admin storage upload not tested in a browser |

Production order: 100 → 101 → refresh-schema → push client (Vercel) → wait until no session is running → 102 → refresh-schema
→ Supabase prod revoke.

Correction (2026-12-11): moderators **do** see paid status today (finished-session roster `RosterPanel paymentOnly`,
staff payment notes). Kept: paid/exempt readable by admin + moderators + own row (`staff_session_payments`). Levels and
emails stay admin only; the Players page hides both columns for moderators.

## Owner decisions (2026-12-11)

1. Levels: **admin only** (moderators too are refused).
2. Mechanism: **A**.
3. Read-only production checks: **approved, done**.

## Not changed by this plan

- No AWS work. No change to who can register, cheer, upload receipts/photos, or finish games.
- The 10-year anonymous token stays valid (can't be revoked without breaking the live board); the rules must hold regardless.

# Waitlist — build plan

Decided by the owner 2026-12-18. POC (the spec for every screen and string):
`badminton-v2/temporary_files/waitlist.html` — open it, use both "View as" modes, step through all 5 steps.
Decision record: `project_memory.md` → "Waitlist (decided 2026-12-18…)".

## Rules (owner decisions — do not change)

1. **Joining.** A player goes on the waitlist when, at the time they try to register, the session is full
   **or anyone is already on the waitlist**. So an opened spot can never be taken by a normal Register tap
   while people wait — it is filled only by the admin's "Move in".
2. **Order is kept and shown** (join order, `created_at`). The **admin picks** who moves in and may skip order.
3. **No notification** of any kind (no `notifications` row, no toast). The admin tells the player in the group chat.
4. **A waitlisted player can leave the waitlist** themselves. A registered player still cannot cancel (unchanged).
5. **Registration closes → the waitlist is kept** (for a reopen). **Move in works while `registration_open` or
   `registration_closed`**, off from `schedule_locked` on (same window as "Add player").
6. A moved-in registration has **`source = 'admin'`** (same as Add player; leaves them out of Early Bird).
7. Card copy: **"All 14 spots taken · N waitlisted"** (owner wording: "waitlisted", not "waiting").

## Where things are today (verified 2026-12-18)

- Players register in 2 places only:
  - session page banner, `badminton-v2/src/views/SessionPlayerDetailView.tsx` (~line 529 banner, `handleRegister` ~795);
  - invite link page `/register`, `src/views/RegisterView.tsx` + `src/hooks/useRegistration.ts` (auto-registers on load).
  - The `/sessions` card (`src/views/MySessionsView.tsx`) has **no** register button; it shows the "who's going" row.
- Limit: `session_invitations.max_players` (admin sets it in `src/components/RegistrationURLCard.tsx`). DB trigger
  `enforce_registration_limit` / `check_registration_limit()` (migration 020) raises `session_full`.
- Admin roster: `src/components/RosterPanel.tsx` + `src/hooks/useRoster.ts` (remove = ✕ then "Sure?"; `addPlayer`
  inserts with `source: 'admin'`). Rendered by `src/views/SessionView.tsx` for `registration_open` (~line 602) and
  `registration_closed` (editable, ~line 621).
- Live updates: `rt_broadcast` triggers (migration 089, `rt_registrations_changed()`) → `live_messages` on topics
  `session:<id>` and `user:<id>`. Clients listen with `listenLive` (`src/hooks/useLiveChannel`); `useRoster` reloads
  on `message.table === 'session_registrations'`.
- Card roster loader: `src/hooks/usePlayerSessions.ts` (`rosterItems`, `maxPlayers`).
- Data is on **Neon**. Migrations live in `badminton-v2/scripts/neon/migrations/` (latest 107; **106 is reserved**).
  Use **108**. Tests: `badminton-v2/scripts/neon/tests/*.sql`, run with `node scripts/neon/run-dev.mjs <file>`;
  pattern: `warmups-rls.sql` (DO block that always rolls back by raising the report).

## 1. Migration 108 — `scripts/neon/migrations/108_session_waitlist.sql`

- Table `public.session_waitlist`: `id uuid pk default gen_random_uuid()`, `session_id uuid not null references
  sessions(id) on delete cascade`, `player_id uuid not null references profiles(id) on delete cascade`,
  `created_at timestamptz not null default now()`, `unique (session_id, player_id)`, index `(session_id, created_at)`.
- RLS on. SELECT for `authenticated` (all rows — names are public like registrations; needed for "N waitlisted" and
  the position). No direct INSERT/UPDATE grants. DELETE: own row, or admin/moderator? → **admin only** besides own row
  (match who can remove registrations today — check the `session_registrations` DELETE policy and copy it).
- `join_waitlist(p_session_id uuid) returns int` (position), SECURITY DEFINER, `set search_path = public`:
  caller must be signed in; session status `registration_open`; caller not registered; caller not already waitlisted
  (return existing position instead of error); allowed only if roster count ≥ `max_players` **or** waitlist non-empty
  — otherwise raise `not_full` so the client registers normally. Lock the session row (`FOR UPDATE` on `sessions`)
  so join vs. register can't race.
- Change `check_registration_limit()` (rule 1): also raise `session_full` when the waitlist for that session is
  non-empty **and** the insert is a self-registration (`NEW.source = 'self'`). Admin inserts (Add player, Move in)
  are only limited by `max_players`.
- `move_in_from_waitlist(p_waitlist_id uuid)`, SECURITY DEFINER, admin only (same role check style as migration 100/101,
  "app caller" = `current_setting('role') in ('anonymous','authenticated')`): session status in
  (`registration_open`, `registration_closed`); insert registration `source='admin'` (limit trigger still applies →
  `session_full` if no spot); delete the waitlist row; one transaction.
- Trigger AFTER INSERT on `session_registrations`: delete that player's waitlist row for the session (covers Add player
  of a waitlisted person).
- Live: `rt_broadcast` trigger on `session_waitlist` → `session:<id>` with `table: 'session_waitlist'`, and
  `user:<player_id>` (copy `rt_registrations_changed`, use `rt_send_once`).
- Grants: REVOKE ALL on the functions FROM PUBLIC; GRANT EXECUTE to `authenticated`. Check `scripts/neon/grants.sql`
  conventions.
- Header comment in the style of 107 (STE English; what, why, owner decision date).

## 2. SQL test — `scripts/neon/tests/waitlist-rls.sql`

Rolled-back DO block (copy `warmups-rls.sql`). At least: join refused when not full and waitlist empty; join OK when
full; second join returns same position; self-register refused while waitlist non-empty even after a spot opens;
admin Add player still works when a spot is open; player cannot delete another player's row; player leaves own row;
non-admin `move_in` refused; admin `move_in` OK when spot open, `session_full` when full, refused at `schedule_locked`;
moved-in row has `source='admin'` and the waitlist row is gone; registering a waitlisted player removes their waitlist
row; join refused when `registration_closed`. Lessons: distinct aliases (not `r`/`n`/`ok`), each step starts with its
own `set local role`, negative controls assert the two ids differ.

## 3. Apply to Neon dev only

- Run 108 on branch **dev**, then `neon data-api refresh-schema --project-id lucky-heart-02739020 --branch dev
  --database neondb`. Pass `--branch dev` on every neon command (CLI default is `production`).
- Call each new RPC once through the app (lesson: SQL-green ≠ Data API reachable).
- **Do not touch production** (no migration, no SQL). The owner approves production separately.

## 4. Client

- `src/lib/waitlist.ts` (new): `joinWaitlist`, `leaveWaitlist`, `moveIn`, `fetchWaitlist(sessionId)` →
  ordered rows with names (use the same name formatting as the roster, `formatDisplayName`). Destructure
  `{ data, error }`; never `data || []`.
- **Session page** (`SessionPlayerDetailView.tsx` banner, `registration_open` only): if full or waitlist non-empty
  and not registered → line "All 14 spots are taken. N players are on the waitlist." + **Join waitlist**. If
  waitlisted → big gold `#N`, "You are on the waitlist.", hint "If a spot opens, the admin picks who moves in.",
  **Leave waitlist** link. `handleRegister`: on `session_full` switch to the waitlist state instead of only a toast.
  Keep the price/notes block. Listen for `session_waitlist` live messages.
- **Invite page** (`RegisterView.tsx` / `useRegistration.ts`): when full or waitlist non-empty, do **not**
  auto-register and do not auto-join. Show "Session full" / "All 14 spots are taken. Join the waitlist. If a spot
  opens, the admin picks who moves in." + **Join waitlist**; after joining "You're on the waitlist" / "You are #N.
  Open the app to see your place." + "Open Sessions".
- **Sessions card** (`MySessionsView.tsx` + `usePlayerSessions.ts`): append " · N waitlisted" to the going text when
  N > 0 (open and closed cards). Pill **"Waitlist #N"** (gold border, `--gold`/`--gold-ink`) for the viewer when
  waitlisted. Waitlisted sessions must appear in the viewer's list (check the union in `usePlayerSessions`).
- **Admin roster** (`RosterPanel.tsx` + `useRoster.ts`): a **Waitlist (N)** section under the roster rows, above
  "Add player": rows in join order with `#`, name, "joined Mon D", and **Move in**. Right label "Roster is full" /
  "N spot open". Move in disabled when full or status not open/closed. Show for `registration_open` and
  `registration_closed` (both RosterPanel uses in SessionView); hide when empty. `RegistrationURLCard` count line:
  "14 / 14 registered · N waitlisted". Reload on `session_waitlist` live messages.
- A failed waitlist load renders an error, never "0 waitlisted" / empty (lesson).
- Tokens only (`src/index.css`); no new colours. Check both themes. No emoji icons. STE wording.

## 5. Tests and checks

- vitest unit tests for pure helpers (position, going-text with waitlisted count) in `src/__tests__/`.
- Do not change existing tests to pass. `npm run build` (`tsc -b`, not `tsc --noEmit`), `npm test`, eslint on changed files.
- Browser check on dev (`preview_start`, `.claude/launch.json`), new tab, both themes, 390 px wide: player join →
  `#N` → leave; invite link full page; admin remove → Move in → roster 14/14; close registration → waitlist kept,
  Move in still works; schedule lock → Move in off. Use dev seed users (Dev Login).

## 6. Wrap-up

- Commit on branch `feature/waitlist` (from `dev`). Do **not** push, merge, or run anything on production.
- Append Q&A to `docs/qa-log.html` if explanations come up; lessons to `docs/lessons.md`.
- Report: change table, what was verified (commands + counts), what was not, and the exact production steps for
  the owner (108 SQL on `production`, refresh-schema `--branch production`, deploy).

## Not in scope

- Push/phone notifications; player self-cancel of a registration; auto-promote or timed offers (rejected, see memory).

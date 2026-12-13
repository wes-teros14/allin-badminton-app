# Handoff — current snapshot

Updated: 2026-12-13 ~20:45 Manila. Overwrite this file on every update; it is never a running history.

## Done this session
- Prod data: Dec 6 "Happy Holidays!" game 1 flipped to Cla & Caitlin (owner); counters adjusted by hand (unneeded — unread).
- Owner's Data-page edit today: Dec 13 Shuttle Mayhem game 18 → Len & Saul; correct on every screen.
- Counter removal: plan (`tasks/todo.md`), review session (`tasks/counter-removal-review.md`, "ready after fixes"), owner decisions.
- Step A: migration 105 (`gallery_can_view` from registrations, `my_results` doorbell) on Neon dev **and production** (owner OK).
- Step B (app): `galleryApi` → `rpc('gallery_can_view')`; ProfileView reloads on `my_results`/`player_stats`. Shipped with this end session.
- Tests: new `counter-replacements.sql` 10/10; `gallery-rls.sql` updated to 093 + 105, 25/25; new `galleryAccess.test.ts`.

## Current state
- vitest 82 files / 795 pass; `tsc -b` clean; eslint clean on changed files (44 old errors in `functions/keepalive/jwks.test.ts`,
  `scripts/neon/compare-boards.ts`, `scripts/xmas2026/dump-prod-boards.ts` — untouched, predate this session).
- Browser on dev verified: gallery access/own-only view, profile live refresh via `my_results`.
- Production build `01a6983` live (Vercel success); checked signed in as admin: Gallery shows all 3 albums, My Profile loads
  (7W 9L, 2027), no console errors. NOT verified on prod: a non-admin player's gallery view (DB equivalence 0/106 covers it);
  profile auto-refresh (first real test at the next session).
- Dev data side effects: Jane and Raj gave all pending cheers (Good Sport) during browser checks.
- Carried over, untouched: untracked skill folders, `.codex/`, `agent/`, `temp/`, `.impeccable/`, xmas reports, `temporary_files`
  mocks, `new gc logo.png`. Neon CLI current branch is `production` — pass `--branch`.

## Next steps
1. Next session: watch a player's My Profile refresh by itself when their game finishes (first real `my_results` on prod).
2. Wait a few days after B is live (old tabs), then step C on dev: migration 106 per plan, B1 (phase15 re-base — run phase14/15
   as-is first and record), B2 (security-rls H5 → "function gone"), rollback file + CSV export first. Then C on prod (owner OK), then D.

## Open questions
- Carried over: awards URL in live bundle; court-icon feedback; awards ping after Finish Session; Supabase 500/52x token-refresh retry;
  iPhone Safari WebP; offline-backup phone check; Nov 1 session not closed; prod `service_role` not rotated; old Neon branches;
  migration 092 comment still says 1280; `parking` database on Neon production — unclear.

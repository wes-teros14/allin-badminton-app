# Handoff — current snapshot

Updated: 2026-11-29 Manila. Overwrite this file on every update; it is never a running history.

## Done this session
- **Gallery photos 1280 → 1600 px**, cap 260 → 400 KB (`src/lib/galleryImage.ts`). Pushed dev + main (38faaf7 / cb7d5fb).
  - Why: portrait photos were ~960 px across vs a 3x phone's 1170 → upscaled full-screen. 1600 gives ~1200.
  - Est. cost ~+100 MB/month Neon transfer (~2% of 5 GB cap). Thumbs unchanged.
  - POC: `badminton-v2/temporary_files/gallery-resize-1280-vs-1600.html` (runs the real encoder; untracked).
- **Staff see every session on `/sessions`** (`usePlayerSessions(id, { allSessions: isAdmin })`, admin + moderator, `setup` drafts excluded). Pushed dev + main (bc88f38 / 19459c1).
  - Trigger: Nov 22 Xmas Party on `/admin` Past (36) but not owner's `/sessions` (33) — owner wasn't registered.
- Answered: 2027 boards list players after one night because the min-3 gate counts the rolling past 12 months, not the season. As designed.
- Correction logged: I first said Nov 22 was missing because it wasn't closed — wrong (qa-log, CLAUDE.md LESSONS, tasks/lessons.md).

## Current state
- Verified: 717 unit tests, `tsc -b`, build pass on merged dev. Staff change checked on Neon dev as test admin (0 registrations → Sessions matches Admin, 3 past).
- NOT verified: Vercel deploys of either change; live site. Owner's Past Sessions should read 36 after deploy.
- NOT verified: real gallery per-photo byte cost (estimate +47%, synthetic test +22%); a 1600 upload from a real phone.
- Existing gallery photos stay at 1280 (no originals kept; Replace is the only way to lift one).
- Left alone: `scripts/neon/migrations/092_session_photos.sql` header still says 1280 (shipped migration); untracked `badminton-v2/5`, `badminton-v2/docs/lessons.md`; stash of `supabase/.temp/cli-latest` from this session.

## Next steps
1. Owner: after deploy, confirm Past Sessions shows 36 incl. Nov 22.
2. Owner: upload a gallery photo from a phone, check it's sharper full-screen; optionally drop real photos into the POC.
3. Consider: signed gallery GET URLs restamp every 3 days (`WINDOW_MS`, `functions/gallery/handler.ts`), defeating the 1-year immutable cache ~10x/month — bigger egress lever than photo size.

## Carried over (not touched here)
- Owner: confirm Settings → Cheers "No cheers" shows Angelo on live.
- Not seen on screen (dev data lacks them): Today with results, celebration card, toasts, turn banner, fee chips.
- Optional: All Games board's monospace caps labels.
- Stashes: "pre-pull local handoff/cli-latest 2026-11-24" (likely stale) + this session's cli-latest stash — drop once confirmed.

## Open questions
- Fix migration 092's stale "1280" comment, or keep shipped migrations untouched?
- Carried over: Supabase 500/52x token-refresh retry (undecided); iPhone Safari WebP untested; kiosk insert rule; offline-backup phone check; Broadcast/share on phones; Nov 1 session not closed; prod `service_role` not rotated; old Neon test branches cleanup.

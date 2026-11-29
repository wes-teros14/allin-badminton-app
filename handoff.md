# Handoff — current snapshot

Updated: 2026-11-29 Manila. Overwrite this file on every update; it is never a running history.

## Done this session
- Answered why 2027 boards/awards already list players: the min-3 gate is **3 sessions in the rolling past 12 months**, while the W/L and session counts shown are 2027-season only. Working as designed (Nov 19 decision). No code change.
- Audited image resizing across all three upload paths (gallery, avatars, receipts).
- **Shipped: gallery photos 1280 px → 1600 px**, cap 260 KB → 400 KB (`src/lib/galleryImage.ts`).
  - Reason: a portrait photo's long edge is its height, so 1280 gave only ~960 px across against a 3x phone's 1170 — every portrait was upscaled in the full-screen viewer. 1600 gives ~1200 px.
  - Thumbnails unchanged at 400 px / 45 KB (already correct for the 3-column grid).
  - Also updated the two `fitWithin` test expectations and the stale `1280 px long edge` comment in `functions/gallery/handler.ts` (comment only).
- Built `badminton-v2/temporary_files/gallery-resize-1280-vs-1600.html` — runs the app's own encoder on dropped photos and feeds the measured average into a live egress model. Untracked (temporary_files has never been tracked).
- Docs: `badminton-v2/docs/qa-log.html` (4 new entries), `project_memory.md` gallery section.

## Current state
- Verified here: `vitest run src/__tests__/galleryImage.test.ts` 3 passed; `npx tsc -b` exit 0.
- NOT verified: real per-photo byte cost. Estimate from pixel area said +47% (150→220 KB); a synthetic test through the real encoder said +22%. **Real session photos have not been measured** — use the POC above.
- NOT verified: the change on a real phone (no preview run; gallery upload needs a signed-in device).
- No migration and no Neon Function redeploy needed. DB `width`/`height` CHECK is 1–4096, so 1600 fits; there is no server-side byte limit.
- Existing photos stay at 1280 — no re-encode, originals were never kept. Replace is the only way to lift one.
- Left alone deliberately: `scripts/neon/migrations/092_session_photos.sql` header still says 1280 (shipped migration, comment only); untracked `badminton-v2/5`, `badminton-v2/docs/lessons.md`, `supabase/.temp/cli-latest`.

## Landed on dev from parallel sessions (not verified here)
- `bb9a001` live board fits phones held sideways; `3d0b67a` Finance per season; `ab92ed7` "No cheers" list (migration `094_no_cheer_players.sql`); `64aee49`/`a1f2705` pattern ban across the UI (drawn icons, no pills or nested cards).

## Next steps
1. Owner: drop a few real session photos into the POC to confirm the per-photo delta, then watch Neon transfer over the next month.
2. Owner: upload a photo from a phone after deploy and check it looks sharper full-screen.
3. Consider the bigger egress lever: signed GET URLs are restamped every 3 days (`WINDOW_MS`, `functions/gallery/handler.ts`), so despite `immutable, max-age=1y` each viewer re-downloads what they look at ~10x a month. Widening that window saves more than shrinking photos ever did.

## Open questions
- Should migration 092's stale comment be corrected, or are shipped migrations untouchable?
- Carried over: iPhone Safari WebP untested on a real phone (unchanged by this work); kiosk insert rule; offline-backup phone check; Broadcast/share on phones; Nov 1 session not closed; prod `service_role` key not rotated; old Neon test branches cleanup (owner: maybe later).
- Carried over: treat Supabase 500/52x token-refresh errors as retryable — offered, not decided.

## Carried over from the Nov 24 session (not touched here)
- Owner: open Settings → Cheers on the live site and confirm "No cheers" shows Angelo.
- Not seen on screen (dev data lacks them): Today with results, celebration card, toasts, turn banner, fee chips.
- Optional: the All Games board's small monospace caps labels — not one of the owner's 8 banned patterns.
- Local stash "pre-pull local handoff/cli-latest 2026-11-24" still there (old handoff edits, likely stale); drop once confirmed.

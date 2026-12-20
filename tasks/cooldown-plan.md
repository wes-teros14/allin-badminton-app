# Cool-down exercises — build plan

**Status 2026-12-20:** option A chosen by owner. Built. Owner OK'd the videos. Migration 109 applied to **Neon dev and
production** (prod: 14 cool-down + 15 warmup rows, both reorder fns authenticated-only). App code committed (41e09cb)
and deployed with main 4078789 (2026-12-20); live bundle checked for `/profile/cooldown`. Icons: Warmups flame, Cool-down snowflake.

Requested 2026-12-20: a cool-down list like Warmups. Videos ideally ≤ 2 min.
Source list: owner's 14 screenshots of a physio app ("Cool Down Exercises", 14 exercises).
Decision visual: `docs/visual/decisions/decision-cooldown-storage.html`.

## Mirrors Warmups (verified 2026-12-20, migration 107)

- Table `warmup_exercises` (name, how_to, video_url, sets, amount+unit, hold_seconds, per_side, position),
  RLS: signed-in read, admin write. Reorder via `reorder_warmup_exercises(ids)`.
- `src/lib/warmups.ts` (format/validate/data), `src/views/WarmupsView.tsx` (`/profile/warmups`),
  `src/components/WarmupsCard.tsx` (Settings editor), `WarmupDose.tsx`, row on `ProfileView.tsx`.
- Every cool-down field fits the existing columns: "1 set × 3 reps each side · hold 30 s". **No new column needed**
  except which list a row belongs to.

## Proposed exercise list (from screenshots)

Dose visible on 7, 9, 10, 12, 13, 14 = **1 set × 3 reps, hold 30 s**. 1–6, 8, 11 were already marked completed so
their dose was hidden — assumed the same (unconfirmed).

| # | Name (short, ≤60 chars) | how_to | Equipment in screenshot |
|---|---|---|---|
| 1 | Cross arm stretch | Shoulder, standing | — |
| 2 | Triceps stretch | Pulling overhead, standing | — |
| 3 | Wrist flexors stretch | Arms forward, alternate, standing | — |
| 4 | Wrist extensors stretch | Palm down, standing | — |
| 5 | Wrist/finger flexors stretch | Palms together, pointing down | — |
| 6 | Chest stretch | Into a corner, standing | Wall |
| 7 | Lat stretch | Kneeling, hands on bench | Bar, bench |
| 8 | Quad stretch | Standing, hand on chair | Chair |
| 9 | Hamstring stretch | Standing, foot on chair | Chair |
| 10 | Calf stretch | Heels off a step | Step, chair |
| 11 | Side bend stretch | Arm overhead, legs crossed | — |
| 12 | Frog squat | Hip adductors | — |
| 13 | Glute stretch, lying | Knee across body | Mat |
| 14 | Glute stretch with twist | Sitting | Mat |

Per-side: 1–4, 7–11, 13, 14 likely `each side`/`each leg`/`each arm` (to confirm).

## Videos (≤ 2 min)

- The screenshot app's videos are its own licensed clips — not linkable. Source public YouTube videos/Shorts instead.
- For each of the 14: search, open, read the duration, keep only ≤ 2:00; prefer Shorts or clips ≤ 60 s.
- Deliver as a table (exercise | link | duration) for owner approval **before** seeding.
- Not enforced in the app: a link can't be measured without calling YouTube. Editor hint text only if owner wants it.

## Build steps (assuming option A)

1. Migration `109_cooldown_exercises.sql` (106 reserved; 107/108 used):
   - `ALTER TABLE warmup_exercises ADD routine text NOT NULL DEFAULT 'warmup' CHECK (routine IN ('warmup','cooldown'))`; index `(routine, position)`.
   - New `reorder_exercises(p_routine, p_ids)` (same stale-list + admin checks, scoped to routine).
   - Old `reorder_warmup_exercises` scoped to `routine = 'warmup'` so phones on the old build still work.
   - Seed 14 cool-down rows with approved links.
2. `src/types/database.ts`: add `routine` + new RPC.
3. `src/lib/warmups.ts`: `routine` parameter on fetch/count/add/reorder; `Routine` type + labels.
4. `WarmupsView` → takes `routine`; routes `/profile/warmups` and `/profile/cooldown`.
5. `ProfileView`: "Cool-down" row under "Warmups", same height.
6. `SettingsView`/`WarmupsCard`: second card "Cool-down" (same component, `routine` prop).
7. Tests: extend `scripts/neon/tests/warmups-rls.sql` (cool-down read/write/reorder, old fn untouched by cool-down rows);
   extend `src/__tests__/warmups.test.ts` where behaviour is new.
8. Apply to Neon dev → run RLS test → `npm run build` + `vitest` → browser check both pages + editor →
   owner OK → production.

## Videos chosen (all < 1:00, `lengthSeconds` on each watch page, 2026-12-20; matched by title/description, not watched)

1 aIq0fLi8iak (Shorts, 0:19) · 2 _IOHtPSYGbk 0:20 · 3 KatdwLsrbDs 0:23 (palm out, not up) · 4 nkgUZrzd2KA 0:25 ·
5 XnJu70SLsJk 0:26 (fingers may point up — no ≤2:00 fingers-down clip found) · 6 SdjsqyTiHcc 0:28 ·
7 XJ6_0Pi0ysM 0:38 (alt 7rarTMl5PbY 0:32) · 8 j-KreYRNOCc 0:32 · 9 LVY692zJK0A 0:51 · 10 xK4OOUbdHQw 0:22 ·
11 mY0uoK8_8AQ 0:36 · 12 JFhzKuZj4kI 0:43 · 13 ntUXh7qiyr0 0:37 · 14 Pjq54qOuE_A 0:54

## Open questions (owner)

1. Dose of 1–6, 8, 11 (hidden in screenshots) — seeded as 1 set × 3 reps, hold 30 s.
2. Per side — seeded: each arm 1–4; each leg 8, 9; each side 11, 13, 14; none 5, 6, 7, 10, 12.
3. Equipment exercises (7 bench, 8/9 chair, 10 step, 13/14 floor) — kept as-is.
4. No "under 2 min" hint on the page (default).
All editable on Settings → Cool-down without a migration.

## Remaining

- Nothing. Feature live.

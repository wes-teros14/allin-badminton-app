# Whole-app visual redesign — build plan

**Status 2026-12-21:** owner chose "go with recommendation for all" (twice: for the POC, then for the review questions).
Review `tasks/redesign-plan-review.md` ("ready after fixes") is **folded in below**. Ready to implement on the main session.

Source of truth for the look: `badminton-v2/temporary_files/modern-ui-whole-app.html` (28 screens, Now / Proposed,
dark / light, plus a "New tokens + findings" page). Where this plan and the POC differ, **this plan wins** (the POC
still shows a top-3 celebration, list-style Finance, "Not paid" wording and a Rules button — all overruled below).
Rejected earlier attempt: `temporary_files/modern-ui-directions.html`.

## Goal

Make the app look designed, not generated, on a 375 px phone, in dark (default) and light. Visual and layout only:
no schema change, no change to who sees what, no new data **except** Home's one-shot next-session read (decision 5).
The live board (kiosk) looks the same as today. Every banned pattern in `project_memory.md`
("Visual rules: no AI-default patterns") still holds.

## Owner decisions (2026-12-21)

| # | Question | Decision |
|---|---|---|
| 1 | Go ahead overall | Yes, phases 0a → 0b+1 → 2 (below) |
| 2 | Neutral surfaces | Yes (token table below). Purple stays the accent |
| 3 | Staff tab bar has 6 tabs | Keep 6 |
| 4 | Finance session page saves | Keep 3 separate saves |
| 5 | Home shows your next session | Yes, one-shot narrow read (review M4) |
| 6 | Pay button on the Before-games checklist | Yes, opens the existing receipt upload; keep its button names |
| 7 | Live session header | Keep today's rule: hides price and courts |
| 8 | Celebration | Bottom sheet with **your own placing only — no top 3** (review B2). ConfettiBurst stays |
| 9 | Warmups + Cool-down group on Profile | "Exercises" |
| 10 | Live board | **Not redesigned.** Pin today's dark values in `.live-board-dark` (H1). On a light-theme tablet this shows the dark board — today it is broken there (verified 2026-12-21 on DEV, 1024 × 768, light: card `oklch(1 0 0)` white with white text, names invisible) |
| 11 | Finance / Finance · session | Keep a real `<table>`, restyled for 375 px (review B3) |
| 12 | Copy the tests check | Keep it: "Payment: Paid / Awaiting confirmation / Unpaid", Home line "Check Sessions to register and see your schedule.", leaderboard rule text stays on screen (no "Rules" sheet) |
| 13 | Tests | Owner: "update tests if needed". See "Tests" below for what that allows |

Also accepted from the POC: ties show the same RankDisc on every tied row (no "=", no "N tied" sub-header; keep the
`Rank N, M players tied` aria-label); session details keep their icons, muted, 14 px, no calendar icon beside the
date tile; court icon = `CourtIcon.tsx`; Gallery icons = lucide `Images` (tab) and `ImagePlus` (add tile);
Settings = one section at a time via a select; Players = list + edit sheet; Today = session select;
"Past seasons" group holds the season review row.

## Tokens (`src/index.css`)

Exact per block (review M1). New tokens need both blocks and a `--color-*` line under `@theme inline`.

| Token | Dark | Light |
|---|---|---|
| `--background` | #0E0D11 | #F6F5F3 |
| `--card`, `--popover`, `--sidebar` | #17161B | #FFFFFF |
| `--muted`, `--secondary`, `--accent`, `--sidebar-accent` | #211F26 | #EFEDEA |
| `--border`, `--input`, `--sidebar-border` | #2A2830 | #E3E0DB |
| `--foreground`, `--card-foreground`, `--popover-foreground`, `--secondary-foreground`, `--accent-foreground`, `--sidebar-foreground`, `--sidebar-accent-foreground` | #F4F2F6 | #19171C |
| `--muted-foreground` | #A29DAA | #66616B |
| `--primary-foreground`, `--sidebar-primary-foreground` | **#FFFFFF (unchanged)** | **#FFFFFF (unchanged)** |
| `--destructive` (text) | #F07A7E | #B3252B (unchanged) |
| **new** `--destructive-fill` (white text on it) | #B3252B | #B3252B |
| **new** `--live` | #FF6B5E | #C2362B |
| **new** `--success-ink` (text) | #22C55E | #15803D (fixes 2.28:1, review M8) |

Measured (review contrast table): every text token above passes 4.5:1 on background, card and muted in both themes.
Use `--destructive-fill` at the 5 white-on-red places (review B4): `RosterPanel.tsx:253,379`,
`ManualAllocationEditor.tsx:133`, `DataView.tsx:412`, `GalleryView.tsx:263`. `text-success` uses → `text-success-ink`
(`MatchBoard.tsx:540,545`, `SessionPlayerDetailView.tsx:237`).

**Type scale and easing — do not reuse Tailwind names** (review B1: `--text-sm` and `--ease-out` are Tailwind's own
theme variables; overriding them shrinks all 310 `text-sm` uses). Put these in `@theme` so utilities exist:
`--text-cap` 0.75rem, `--text-small` 0.8125rem, `--text-body` 0.9375rem, `--text-lead` 1.0625rem, `--text-title` 1.375rem,
`--text-display` 1.75rem, `--text-score` 2.5rem; `--ease-out-quint` cubic-bezier(0.23, 1, 0.32, 1);
`--ease-drawer` cubic-bezier(0.32, 0.72, 0, 1). Tailwind's `text-sm` etc. stay as they are. Replace arbitrary
`text-[Npx]` sizes screen by screen as each screen is redone (Phases 1–2), not in Phase 0a.

Unchanged: `--primary`, `--primary-ink`, `--primary-subtle`, `--gold`, `--gold-ink`, `--court2`, `--swap-ink`, `--ring`,
sonner overrides (they read `--card`/`--foreground`/`--border` and pass), `select.player-select` pins.
Dead tokens to delete: `--muted-surface`, `--surface` (0 uses).

**Radius (review M7):** change the scale once in Phase 0a — `--radius: 0.625rem` stays (10 px), and screens move to
three classes only: `rounded-md` (8 px), `rounded-lg` (10 px), `rounded-[14px]` → add `--radius-box: 14px` in `@theme`
(`rounded-box`). Do not change `--radius` itself (shadcn parts and the kiosk read it).

Other rules: weights 450 body, 550–600 emphasis, 650 titles (drop 750/800); numbers `tabular-nums`; remove `font-mono`
from UI numbers/labels (24 uses — **not** `CourtCard.tsx:97`, the kiosk timer); section heads sentence case, 13 px,
600, muted (no monospace capitals).

## Live board — keep as today (decision 10)

- Files never edited in any phase: `LiveBoardView.tsx`, kiosk `CourtCard.tsx`, `AnnouncerButton.tsx`.
- Phase 0a adds to `.live-board-dark` (today's dark values; review H1 lists every token the kiosk reads):
  ```css
  --card: #1A1025; --card-foreground: #FFFFFF; --muted: #1E1230;
  --destructive: #DC595E; --gold-ink: #FFB200; --primary-ink: #D8B4F0;
  ```
- Toasts render outside the kiosk wrapper and will follow the new tokens — accepted.
- Check: before/after screenshots of `/live-board/:id` at 812 × 375 and 1024 × 768, dark and light theme, signed in as
  admin and signed out; compare pixels over the court cards. Dark must match; light must now show the dark board.

## Phase 0a — tokens only (ship alone; review H5)

- `index.css`: token table above, `.live-board-dark` pins, `-webkit-tap-highlight-color: transparent` on `html`,
  delete `card-fade-up` keyframe/utility and its one use (`MySessionsView.tsx:338`), delete dead tokens.
- `index.html` + `ThemeContext.tsx`: `viewport-fit=cover`; **one** `theme-color` meta set by the inline pre-paint
  script and by the ThemeContext effect (review M2 — two `media` metas would follow the OS, not the app).
- Safe-area side effects (review M3): check `BottomSheet.tsx:23`, `CheersReminder.tsx:39`, `OfflineBackupButton.tsx:68`,
  `PhotoViewer.tsx:68,115`, and the kiosk in a phone held sideways (left/right insets).
- `lib/offlineBackup.ts:123` keeps its own palette: update it to the new values (lessons: the backup reuses the app's look).
- Fix the light-theme invisible yellow (review M6): `BottomTabBar.tsx:64` unread dot and `DataView.tsx:312` tab
  underline `#FEFE6A` are 1.07:1 on the light card → `--primary-ink` (or `--gold` for the dot).
- Ship, screenshot every screen in both themes. Old layouts on new tokens; no broken screen expected (review H5).

## Phase 0b + 1 — shared pieces with the player screens that use them

Shared pieces ship with their first screen, never alone:
- `DateTile` (weekday / day / month; `live` = primary fill; md 50 px, sm 40 px).
- `SessionMeta` (time · length, peso + price, `CourtIcon` + number with sr-only "courts", place; 14 px muted icons, one
  line, wraps; `hideCost` for live headers). Replaces the `#A84767` icon rows (`MySessionsView.tsx:383-431`,
  `SessionView.tsx:119-133` `SessionSummary`).
- `MatchupBand` (`MatchBoard.tsx`) → scoreboard card (court · game · time · Live; one row per pair; own pair tinted).
  Used by `PlayerCourtTabs` and All games. Fix `MatchBoard.tsx:54` `dark:text-[#DCC2EE]` → token.
- `RankedBoard`: tied rows each show their disc; no sub-header/indent; podium rows larger, no bands; own-row gold sweep kept.
- `BottomTabBar`: flat, 2 px primary-ink mark on the active tab (a non-colour cue, so it still meets the owner's
  2026-11-21 "colour alone was too subtle" request), rabbit 30 px inline, Gallery `Images`. Re-tune offsets built for
  the raised rabbit: `CheersReminder.tsx:26`, `PlayerLayout.tsx:60`, `DevLoginPanel.tsx:66`. Measure "Leaderboard" at
  62.5 px per tab with 6 staff tabs.
- `sessionStatusStyle.ts`: `in_progress` → `text-live`.

| Screen | Files | Change |
|---|---|---|
| Home | `HomeView.tsx` + new one-shot read | Heading "Welcome back!" kept; instruction line kept; "Your next session" row (DateTile + SessionMeta + status). Read = next registered session (+ payment state) once, no live listener, no poll; a failed load shows an error line, never "no session" (review M4) |
| Sessions | `MySessionsView.tsx` | Groups Now / Upcoming / Finished (reuse `mySessionsView.upcoming/sort` logic); ruled rows + DateTile + SessionMeta; rules as one muted line (keep `splitSessionNotes`/`splitRuleLead`); payment line keeps "Payment: …" wording with a receipt icon; no subtitle |
| Session page header | `PlayerScheduleHeader.tsx` (used by `PlayerView.tsx:484`, `SessionPlayerDetailView.tsx:395`) | No purple slab: sm DateTile + name + SessionMeta; refresh = 44 px icon button |
| My games / All games | `PlayerCourtTabs.tsx`, `MatchBoard.tsx`, `TurnBanner.tsx` | Turn banner names the court big; scoreboard cards; queue/played ruled two-line rows; "A beat B" kept |
| Before games | same views | Step bar + "Step N of 5"; checklist rows; Pay button opens `ReceiptUploadDialog` (keep "Add receipt + note" / "Add another receipt", "Receipt submitted — awaiting confirmation") |
| Leaderboard page (4 tabs), session Leaderboard tab, Today | `LeaderboardView.tsx`, `RankedBoard.tsx`, `LeaderboardStates.tsx`, `SeasonSwitcher.tsx`, `SessionPlayerDetailView.tsx:754`, `TodayView.tsx` | Rule text stays on screen, one compact line (tests read "games together", "active in the last"); season switch 2027 / 2026; Cheers/Awards keep the 3-column picker, flat, underline on selected; Today = session select keyed by `sessionId`, not index |
| Profile, Season review | `ProfileView.tsx`, `profile/SeasonSections.tsx`, `YearInReviewView.tsx` | Nickname heading, email muted; big stats first (keep "NW NL" format); groups Past seasons / Exercises / App (Theme two-part switch); Sign out red text last |
| Warmups / Cool-down | `WarmupsView.tsx`, `WarmupDose.tsx` | Full-width ruled list, two lines, 40 px play button |
| Gallery | `GalleryView.tsx`, `gallery/PhotoSheet.tsx`, `gallery/PhotoViewer.tsx` | sm DateTile per album; neutral dashed add tile, `ImagePlus`, "N of 5 left" (`PHOTOS_PER_PLAYER`); no subtitle; "You" badge colour (`GalleryView.tsx:64`) → token |
| Cheer gate | `CheersPanel.tsx` | Avatar beside the question; 3-part progress; rows ≥ 52 px |
| Celebration | `CelebrationCard.tsx`, `ConfettiBurst.tsx`, `LeaderboardCelebration.tsx` | Bottom sheet, **own placing only**; `--ease-drawer` 320 ms, no overshoot; confetti kept; reduced motion = no animation, no confetti. If it uses `BottomSheet`: route Escape through `onOpenChange` and remove the window listener, `initialFocus` on "See the board", replace the `LEAVE_MS` timer with the sheet's exit (review M9). Keep `cardHeadline`/`cardLabel` |
| Register (invite link) | `RegisterView.tsx` | Same tokens and type; keep its tested copy ("You're registered!", "Registration Closed", "Register for upcoming games") |

## Phase 2 — admin screens

| Screen | Files | Change |
|---|---|---|
| Admin home | `AdminView.tsx` | Title in foreground (fixes ~2.5:1); rows with DateTile, status word, one action number; ⋯ menu holds Close / Edit / Delete (Delete still confirms) |
| Admin menu | `BottomTabBar.tsx` sheet | Flat rows, check on the current page |
| Session setup | `SessionView.tsx` (`SessionSummary` :94), `MatchGeneratorPanel.tsx`, `RosterPanel.tsx` | Compact header (SessionMeta); step bar + "Step N of 7"; grouped lists; Split scoring as a switch that keeps checkbox semantics and the label "Split match scoring" (`getByLabel(...).check()`); button "Generate schedule"; keep "Roster (", `✕`, "Sure?", "Payment Status —", Confirm / Paid |
| Live courts | `SessionView.tsx`, `CourtTabs.tsx`, `SubsPanel.tsx` | Scoreboard card + action row: **"Finish game" first in DOM order** (`getByRole('button',{name:'Finish'}).first()`), Subs, ⋯ (Edit, Un-finish); queue two-line names, 40 px ▲ ▼, ⋯; header ⋯ holds Match Schedule / Open LiveBoard / Edit / Back; Finished collapsed; keep "won 2-0", "1-1 Draw", "Draw / No Winner" |
| Players | `PlayersView.tsx` | List + filter select + search; tap opens the fields in a `BottomSheet`. Nickname saves on Enter **and** on close (`onOpenChange(false)` flushes the draft) — blur does not fire when the sheet unmounts (review H4). Test: type, Escape, reopen. Levels stay admin-only |
| Finance | `FinanceView.tsx` | Big season totals (keep "All Sessions", "Completed" labels and their sibling `p`); **real `<table>`** restyled for 375 px (two-line cells, hide low-value columns; Net always visible) |
| Finance · session | `FinanceDetailView.tsx`, `ManualAllocationEditor.tsx`, `ManualBatchPickerDialog.tsx` | Grouped sections; Auto / Manual stay `button` role (two-part look); keep the 3 saves, "Total Shuttles Used", "Save Usage", "Manual batch allocation", "Save Allocation", "Add batch", "Search batches by brand", "N shuttles logged"; tables stay tables |
| Settings | `SettingsView.tsx` + its cards | Section select (Payments default / Cheers / Announcer / Warmups / Cool-down) in `?section=`; unknown → Payments; `/payment-settings` → `/settings?section=payments`. **Keep every section mounted, hide the others** so unsaved Payments fields survive a switch (review H3) |
| Data | `DataView.tsx` | Two-line game rows; winner semibold; status word; filters in a select; `#FEFE6A` underline already fixed in 0a |
| Inventory | `InventoryView.tsx` | Title fix; stock figures; empty state as a list line |
| Shared UI | `ui/card.tsx`, `ui/table.tsx`, `ui/badge.tsx`, `EditSessionDialog`, `ReceiptUploadDialog`, `ReceiptViewerDialog`, `Share*Dialog`, `ConnectionProblem`, `App.tsx` Suspense fallback | Follow tokens/radius/type rules where they are touched; no card-in-card |

## Tests (decision 13)

- **First, before Phase 0a:** run the full Playwright suite + vitest on `dev` and record the baseline. About 20
  assertions already fail on today's code (review T2: "Badminton Gang", "All-time Leaderboard", `button` vs `role="tab"`,
  signed-out Finish, "Session Full", celebration `role="status"`, …).
- **What "update tests if needed" allows (owner, 2026-12-21):**
  - Update a test when the redesign changes the structure it checks (e.g. a role, a container, DOM order), keeping the
    same user-visible behaviour asserted. Update the ~20 already-failing assertions to today's UI in **one separate
    commit before Phase 0a**, so later failures are clearly the redesign's.
  - Still never allowed: weakening or deleting an assertion, loosening timeouts, `skip`/`only`, mocking out the
    behaviour, or changing an expected value just to go green. A test that catches a real regression means the code
    is wrong.
  - List every changed test in the change summary with the reason.
- Decisions 11 and 12 keep the tested copy and tables, so the redesign itself should need few test changes. Specs to
  watch per screen: review T1 table.
- Vitest to keep green unchanged: `mySessionsView.*`, `waitlist.test.ts`, `awardCelebration.test.ts`,
  `podiumCelebration.test.ts`, `seasonCopy.test.ts`, `denseRank`, `pairStats`, share images.

## Verification per phase

- `npm run build` (`tsc -b`), vitest, eslint on changed files, Playwright vs baseline.
- Browser pane at 375 × 812, dark and light, own new tab: every screen in the phase; no horizontal overflow;
  contrast by canvas pixels; tap targets ≥ 44 px. Kiosk check (decision 10) after 0a.
- Hardcoded colour sweep `grep -rnE "(text|bg|border|fill|stroke|ring)-\[#[0-9A-Fa-f]{3,8}\]" src --include=*.tsx`:
  fix the ones listed in review M6; medal fills (`RankDisc`, `CelebrationCard`) and `PhotoViewer`'s dark-only colours stay.
- Not verifiable here: real iPhone safe area and theme-color.
- Load bencium + `ui-typography` before UI work (lessons).

## After the build — memory to update

Theming: "nav bar is `bg-primary`" (stale: `bg-card`), "app declares color-scheme nowhere" (stale: `ThemeContext.tsx:39`);
Visual rules: "podium tint band" (gone); new tokens and the type scale names.

## Out of scope

Live board redesign; schema, RLS; data reads beyond Home's next session; navigation structure (6 staff tabs kept);
Finance save behaviour; celebration top 3; `text-scale` meta (the rem scale makes it possible later).

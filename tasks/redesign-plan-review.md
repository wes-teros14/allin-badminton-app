# Review: whole-app visual redesign plan (`tasks/redesign-plan.md`, 2026-12-21)

Reviewer: side session, 2026-12-21. Read-only. No app source, tests, plan, memory or database changed. Nothing was run in a
browser and no test was run; evidence is `file:line` reads, `grep`, `graphify query`, and a WCAG 2 contrast script (sRGB
relative luminance, `(L1+0.05)/(L2+0.05)`). A subagent read the 12 Playwright specs and 77 vitest files; I re-checked its
key claims (finance-totals:71-82, finance-allocation:255-258, phase14:432-436, leaderboard-celebration:78, CourtCard:92-93).

**Verdict: ready after fixes.** The direction and most of the plan hold. Phase 0 can ship alone, but only after 4 plan
fixes (B1, B4, H1, M1) and only if it is cut down to tokens (H5). Phases 1–2 need 4 owner answers first (B2, B3, the light-theme
kiosk in H1, and the test copy in T1). The kiosk is out of scope (owner, 2026-12-21); H1 lists the tokens to pin so Phase 0
leaves it as today. The plan calls the work "visual only", but the celebration "top 3", the Settings select, the Players sheet
and the Finance list each change behaviour or data. Fold the fixes in, then ask the owner the questions at the end.

---

## Plan claims checked

| Plan claim | Result | Evidence |
|---|---|---|
| Session header lives in `SessionPlayerDetailView`, `PlayerView`, `PlayerScheduleHeader` | ✅ player side true | `PlayerScheduleHeader` used at `PlayerView.tsx:484`, `SessionPlayerDetailView.tsx:395`. Admin header is `SessionSummary` (`SessionView.tsx:94`, used :542, :567); plan's Phase 2 names only `SessionView` |
| `font-mono` has 25 uses | ✅ true | `grep -rc font-mono src`: MatchBoard 14, DataView 2, and 1 each in CourtCard, CourtTabs, ManualAllocationEditor, ManualBatchPickerDialog, MatchGeneratorPanel, FinanceDetailView, InventoryView, ProfileView, SessionPlayerDetailView (11 files). ManualAllocationEditor and ManualBatchPickerDialog are not in the plan |
| `animate-card-fade-up` only in `MySessionsView` | ✅ true | only `MySessionsView.tsx:338`; keyframe + utility `index.css:263-264` can go |
| Tie groups are in `RankedBoard` | ✅ true | "N tied" at `RankedBoard.tsx:79`, aria-label `Rank N, M players tied` at :72. Callers: `LeaderboardView.tsx:238,275,351,534` and `SessionPlayerDetailView.tsx:754` (session Leaderboard tab, not in the plan's row) |
| `--muted` never used as text | ✅ true | 0 bare `text-muted` (grep excluding `-foreground`) |
| Kiosk: `.live-board-dark` tokens unchanged → kiosk unchanged | ❌ **false** | see H1 |
| Celebration change is visual | ❌ **false** | see B2 |
| Data page has a hardcoded `#FFB200` | ❌ wrong colour | DataView has no `#FFB200`; it has `border-[#FEFE6A]` (`DataView.tsx:312`) and `bg-destructive text-white` (:412) |
| `registration-limit.spec` asserts "Registration Closed" / "Close Registration" | ❌ false | it asserts `"You're registered!"`, from `RegisterView.tsx:155`. "Registration Closed" is asserted only at `public-homepage.spec.ts:88` |
| Theme toggles by class | ✅ true | `ThemeContext.tsx:37-39` toggles `.dark` and sets `colorScheme`; the inline script in `index.html` does the same before paint |

### Contrast (new values; text needs 4.5:1, large text / UI 3:1)

| Text token | Dark: on bg / card / muted | Light: on bg / card / muted |
|---|---|---|
| `--foreground` | 17.41 / 16.18 / 14.65 ✅ | 16.32 / 17.79 / 15.22 ✅ |
| `--muted-foreground` | 7.32 / 6.80 / 6.16 ✅ | 5.53 / 6.02 / 5.15 ✅ |
| `--destructive` as text | 7.18 / 6.68 / 6.05 ✅ | 5.99 / 6.53 / 5.59 ✅ |
| `--live` as text | 6.93 / 6.44 / 5.83 ✅ | 5.00 / 5.45 / 4.66 ✅ |
| `--primary-ink` | 10.80 / 10.03 / 9.08 ✅ | 7.10 / 7.74 / 6.62 ✅ |
| `--gold-ink` | 10.72 / 9.96 / 9.02 ✅ | 5.44 / 5.93 / 5.07 ✅ |
| `--court2` | 10.38 / 9.65 / 8.74 ✅ | 5.44 / 5.92 / 5.07 ✅ |
| `--success` (pre-existing) | 8.50 / 7.90 / 7.15 ✅ | **2.09 / 2.28 / 1.95** ❌ (M8) |
| white on `--destructive` fill | **2.70** ❌ (was 3.73) | 6.53 ✅ |
| white on `--live` fill | 2.79 (POC uses `--live` as text only) | 5.45 |
| `#FEFE6A` dot / underline on card | 16.79 | **1.07** ❌ (M6) |
| `--border` vs card / bg | 1.24 / 1.33 (was 1.16) | 1.32 / 1.21 (was 1.29) |

Pairs that still hold: `--gold`/`--gold-ink` unchanged and pass; `--primary-subtle` with `--primary-ink` 8.69 (dark) / 6.11
(light); sonner overrides (`index.css` ~266-284) read `--card`/`--foreground`/`--muted-foreground`/`--border`, so they follow
the new values and pass; `select.player-select` pins (`index.css:213-214`) and `--swap-ink` are unchanged (10.80 / 7.74).
Borders are below 3:1 in both themes, as today; not a regression, but input outlines rely on them.

---

## Findings

### B1 — blocker: `--text-sm` and `--ease-out` overwrite Tailwind's own theme variables
- **Evidence:** `node_modules/tailwindcss/theme.css:349-350` defines `--text-sm: 0.875rem` (+ `--text-sm--line-height`);
  `:435` defines `--ease-out`. Tailwind v4 utilities read these variables, so a `:root`/`@theme` value of `--text-sm: 0.8125rem`
  changes every `text-sm` in the app: **310 uses** (`grep -rEo '\btext-sm\b' src | wc -l`), with the old line-height ratio left in
  place. `ease-out` has 1 use (`MySessionsView.tsx`).
- **Plan change:** rename the scale so it does not use Tailwind's names (e.g. `--text-small`, or a `--fs-*` prefix), or state
  on purpose that `text-sm` becomes 13 px everywhere and check every screen. Same for `--ease-out` (e.g. `--ease-out-quint`).
  Also say whether the scale goes in `@theme` (creates `text-body` etc. utilities) or only in `:root` (variables only).

### B2 — blocker: the celebration "top 3" is new data and logic, not a restyle
- **Evidence:** `CelebrationCard` receives only `achievements: NewPlacing[]` (`CelebrationCard.tsx:98`). `NewPlacing` is
  `{ board, kind, rank, previousRank }` (`podiumCelebration.ts:69-75`): no names, avatars or win rates of other players. The
  POC sheet lists Jane / Jamie / Dana with percentages (`modern-ui-whole-app.html:671`). `fetchPlayerStandings`
  (`leaderboardData.ts:303-335`) already fetches all four boards but reduces them to the viewer's rank, so the rows exist
  in memory; passing them through means changing `fetchPlayerStandings`, `useLeaderboardCelebration`, the stored snapshot
  shape and `LeaderboardCelebration.tsx`, for four board types with different row shapes (pairs = partnerships; awards).
- **Plan change:** either drop "top 3" (sheet shows the viewer's placing only, still a sheet), or list it as a logic change
  with its own unit tests in `src/lib/`. The plan's Goal line ("no new data") must not stay as written. **Owner decides.**

### B3 — blocker for Phase 2: Finance and Finance · session tests depend on a real `<table>`
- **Evidence:** `finance-totals.spec.ts:71-82` uses `locator('table')`, `tbody tr`, `td.nth(4)`;
  `finance-allocation-regression.spec.ts:192` filters `locator('tr')`, :255-303 use `getByRole('cell', { name: brand })`,
  :270 uses `table input[type="number"]`. The plan lists these specs only for their labels. "One row per session instead of the
  table" breaks them, and the Testing rule forbids editing them to pass.
- **Plan change:** recommend keeping semantic `<table>` markup and restyling it for 375 px (rows as two-line cells, hide
  low-value columns), which keeps the tests and screen-reader table navigation. If the owner wants real list markup, the
  tests need an owner-approved rewrite. **Owner decides.**

### B4 — blocker: dark `--destructive` #F07A7E fails as a fill with white text
- **Evidence:** text use passes (6.68:1 on card). But 5 places paint white text on it: `RosterPanel.tsx:253,379`,
  `ManualAllocationEditor.tsx:133`, `DataView.tsx:412`, `GalleryView.tsx:263` (the gallery Delete confirm). White on
  #F07A7E = **2.70:1**; today's #DC595E is 3.73:1, already under 4.5:1. The new value makes it worse.
- **Plan change:** add a fill pair (e.g. `--destructive-fill` #B3252B-ish with white text, or keep the fill and use
  `text-background` on it: #0E0D11 on #F07A7E = 7.18:1). List the 5 call sites in the plan.

### H1 — high: Phase 0 changes the live board (kiosk), which the owner keeps exactly as today
Updated 2026-12-21 after the owner withdrew the kiosk redesign ("can you not change liveboard view please sorry keep as
current"; plan section "Live board — no change").

- **Evidence: what the kiosk reads.** `LiveBoardView.tsx` renders `CourtCard` and `AnnouncerButton` inside
  `<div className="live-board-dark …">` (`LiveBoardView.tsx:31`). `.live-board-dark` (`index.css:116-124`) pins only
  `--background`, `--surface`, `--border`, `--foreground`, `--muted-foreground`, `--primary`, `--primary-foreground`.
  Class sweep of the 3 files (`grep -oE` over token classes, `var(--…)`, radius, text sizes):

  | Kiosk class | Token | Uses | Pinned today? | Phase 0 effect |
  |---|---|---|---|---|
  | `bg-card` | `--card` | CourtCard 2 (`:69`, `:89`), AnnouncerButton 1 | ❌ | dark #1A1025 → #17161B; light #FFFFFF under pinned white text |
  | `bg-muted` | `--muted` | CourtCard 8 (skeleton, `:70-83`) | ❌ | dark #1E1230 → #211F26 |
  | `text-destructive`, `border-destructive/60` | `--destructive` | AnnouncerButton 2 | ❌ | dark #DC595E → #F07A7E |
  | `text-gold-ink` | `--gold-ink` | CourtCard 2 (timer `:97`) | ❌ | plan keeps it; theme-dependent (light #8A5A00 on the dark board) |
  | `text-primary-ink` | `--primary-ink` | AnnouncerButton 1 | ❌ | plan keeps it; theme-dependent |
  | `font-mono` | none | CourtCard 1 (`:97` timer) | — | plan's "remove `font-mono` (25 uses)" counts this one |
  | `text-xs/sm/lg/xl/2xl…5xl` | Tailwind `--text-*` | `text-sm` ×6 across the 3 files | — | `text-sm` shrinks 14 → 13 px if B1 is not fixed |
  | `rounded`, `rounded-lg/xl` | `--radius` | CourtCard 16, LiveBoard 1, Announcer 1 | ❌ | changes if Phase 0 changes `--radius` (M7) |
  | `bg-background`, `text-foreground`, `text-muted-foreground(/40)`, `border`, `border-border`, `bg-border`, `bg-primary(/20,/30,/90)`, `border-primary/40`, `text-primary`, `text-primary-foreground`, `game-hero` | pinned or not a token | many | ✅ | no change |
  | `outline-ring/50` (base `*` rule, `index.css:182`) | `--ring` | all | ❌ | plan keeps `--ring`; no change |
  | sonner toasts (`CourtCard.tsx:52,58`) | `--card`, `--foreground`, `--primary` | — | ❌, cannot be | the `Toaster` portal sits outside the wrapper (`App.tsx`), so toasts follow the app theme today and will follow the new tokens; accept |

  `useCourtState`, `game-hero` (`index.css:252-259`) and the Geist font are not changed by the plan. No inline `var(--…)`
  styles in the 3 files (the only `style=` is the grid column count, `LiveBoardView.tsx:71`).
- **Plan change (Phase 0):** add the old dark values to `.live-board-dark`, so the board looks as today on a dark-theme tablet:
  ```css
  --card: #1A1025;  --card-foreground: #FFFFFF;
  --muted: #1E1230;
  --destructive: #DC595E;
  --gold-ink: #FFB200;  --primary-ink: #D8B4F0;
  --radius: 0.625rem;   /* only if Phase 0 changes --radius (M7) */
  ```
  `--radius` pinning works because `@theme inline` writes `calc(var(--radius) * …)` into each utility, so the variable resolves
  at the element. Also: exclude `CourtCard.tsx:97` from the `font-mono` removal (the count becomes 24), fix B1 before Phase 0
  (or the kiosk's `text-sm` shrinks), and leave `LiveBoardView`/`CourtCard`/`AnnouncerButton` out of every phase's file list.
- **One owner-visible difference:** on a tablet set to the **light** theme, today the board shows the light `--card` (white)
  and light `--gold-ink`/`--primary-ink` under pinned white text (probably white-on-white; not checked in a browser). With the
  dark values pinned, a light-theme tablet shows the dark board. That fixes a likely bug but is not "exactly as today": tell
  the owner. To keep the light-theme board byte-identical instead, pin the same tokens in a `:root:not(.dark) .live-board-dark`
  block with today's light values (`--card` oklch(1 0 0), `--muted` #F1ECF6, `--destructive` #B3252B, `--gold-ink` #8A5A00,
  `--primary-ink` #6F3E87).
- **Check:** before/after screenshots of `/live-board/:id` at 812 × 375 and at a tablet size, dark and light theme, signed in
  as admin (Finish button, skeleton) and signed out; compare pixels over the court cards.

### H2 — closed: the live board redesign is out of scope
- The owner withdrew Phase 3 (plan section "Live board — no change"). The specs that depend on the kiosk
  (`admin-court-count.spec.ts:171-173` heading `COURT 1/2/3` from `CourtCard.tsx:92-93`; `phase14:520,534` `'Game 1'`/`'Game 2'`)
  stay valid as long as H1's pins hold.

### H3 — high: Settings select can drop unsaved payment fields
- **Evidence:** the Payments section has fields + one explicit Save (`SettingsView.tsx:~100-156`), while the other cards save
  on change. One section at a time means the select unmounts Payments: typed, unsaved values are lost with no warning. No
  `useSearchParams` exists yet; `/payment-settings` redirects to plain `/settings` (`App.tsx:97`).
- **Plan change:** keep all sections mounted and hide the others (`hidden`), or block/confirm the switch when Payments is
  dirty. Redirect `/payment-settings` → `/settings?section=payments`. An unknown `section` falls back to Payments.
  `payment-settings.spec.ts` reads the payment fields on `/settings`: Payments must stay the default section.

### H4 — high: Players edit sheet loses nickname edits
- **Evidence:** `NicknameCell` saves only on blur (`PlayersView.tsx:48-66`, hint "Save on blur"). In a `BottomSheet`, closing
  by Escape, backdrop or swipe unmounts the focused input; Chromium does not fire `blur` for a removed element, so the edit
  is lost. The sheet would also hold the "Name call" `ClipRecorder` column (`PlayersView.tsx:441`).
- **Plan change:** in the sheet, save the nickname on Enter and flush the draft in `onOpenChange(false)`, or give the sheet an
  explicit Save. Test: type, press Escape, reopen.

### H5 — high: Phase 0 is not only foundation; split it
- **Evidence:** Phase 0 also restyles `MatchupBand` (`MatchBoard.tsx`, shared by `PlayerCourtTabs` and the All games board),
  `RankedBoard` ties, and `BottomTabBar`. Those are layout changes on player screens and touch specs: `phase15:265`
  (`entryRow` div + "2W 0L"/"100%"), `leaderboard-celebration:68` (`[class*="animate-celebration-lift"]`),
  `leaderboard-celebration:31,98` (link "Leaderboard").
- **Answer to "can Phase 0 ship alone":** yes, if it is tokens only. Old layouts on the new neutral values have no broken
  screen I can find once B1, B4, H1 and M1 are fixed; the leftovers are cosmetic (raspberry `#A84767` icons, purple
  `--primary-subtle` tints, see M6).
- **Plan change:** Phase 0a = token values, `--live`, tap highlight, `viewport-fit`, `theme-color`, remove the fade-up. Ship
  and screenshot both themes. Phase 0b = `DateTile`, `SessionMeta`, `MatchupBand`, `RankedBoard`, `BottomTabBar`, shipped with
  the first Phase 1 screens that use them, so no shared piece ships unused or half-adopted.

### M1 — medium: the foreground row is ambiguous and could break buttons
- **Evidence:** the plan says "`*-foreground` that were #FFFFFF / #1B1220". Light `--primary-foreground` is `#ffffff`
  (`index.css:21`); turned into #19171C it is **2.30:1** on purple. `.live-board-dark --foreground: #FFFFFF` (:120) must stay.
  Light `--secondary-foreground`/`--accent-foreground` are `oklch(0.205 0 0)` and light `--sidebar-*` are shadcn oklch
  values: the rule does not say what happens to them.
- **Plan change:** list the exact tokens per block. Keep `--primary-foreground` white in both themes (6.95:1 for #F4F2F6, 7.74
  for white).

### M2 — medium: `theme-color` with two `media` metas follows the OS, not the app
- **Evidence:** the theme is a stored class (`index.html` inline script; `ThemeContext.tsx:36-45`). `<meta media="(prefers-color-scheme: …)">`
  picks by OS setting, so a light-theme player on a dark OS gets the dark bar. If only React updates it, light users see the
  dark colour until React mounts.
- **Plan change:** one `theme-color` meta, set by the inline script before paint and by the `ThemeContext` effect (the code
  already says "change one, change the other"). `/live-board` is always dark.

### M3 — medium: `viewport-fit=cover` side effects
- **Evidence:** bottom sheets already pad the bottom inset (`BottomSheet.tsx:23`, `CheersReminder.tsx:39`,
  `OfflineBackupButton.tsx:68`), and `PhotoViewer.tsx:68,115` pads top and bottom. Not handled: left/right insets on a phone
  held sideways, where the live board is `w-screen` (`LiveBoardView.tsx:31`, `short` variant `index.css:8`). Offsets tuned to
  the raised rabbit, which the plan removes: `CheersReminder.tsx:26` (`--tabbar-h + 2rem`), `PlayerLayout.tsx:60`
  (`+6.5rem`), `DevLoginPanel.tsx:66` (`+6rem`).
- **Plan change:** add these files to Phase 0/1; test landscape on the live board.

### M4 — medium: "one extra read" for Home holds only with a new, narrow read
- **Evidence:** the obvious reuse, `usePlayerSessions`, runs `my_registrations` + `sessions` + `session_receipts` +
  invitations/registrations/waitlist + `profiles` and opens a `user:` live listener (`usePlayerSessions.ts:196-325`). Home is
  the most opened page.
- **Plan change:** a one-shot read (next registered session, plus payment state if the row shows "Not paid"), no live listener,
  no poll (memory "Polling policy"). A failed load shows an error line, never "no session" (lessons).

### M5 — medium: files the plan misses
- `RegisterView.tsx` (`/register`, the invite-link page; 3 specs assert its copy) — not in any phase.
- `LeaderboardCelebration.tsx`, `useLeaderboardCelebration.ts`, `podiumCelebration.ts` (B2).
- `SessionPlayerDetailView.tsx:754` for the session Leaderboard tab row; `SessionSummary` in `SessionView.tsx:94` for the
  admin header (it repeats the `DetailItem` + `#A84767` row that `SessionMeta` replaces).
- `ManualAllocationEditor.tsx`, `ManualBatchPickerDialog.tsx` (Finance · session: `font-mono`, `<Table>`, destructive fill).
- Shared UI that the tokens/radius rules reach: `ui/card.tsx` (15 importers), `ui/table.tsx` (6), `ui/badge.tsx`
  (InventoryView), `BottomSheet`, `CheersReminder`, `ConnectionProblem`, `EditSessionDialog`, `ReceiptUploadDialog`,
  `ReceiptViewerDialog`, `Share*Dialog`, `gallery/PhotoViewer.tsx`, `layouts/PlayerLayout.tsx`, `App.tsx` Suspense fallback.
- `lib/offlineBackup.ts:123` keeps its own copy of the old palette. Decide: follow the new tokens (lessons: the backup reuses
  the app's look) or leave it.

### M6 — medium: hardcoded colours the plan should list
- **Evidence:** `grep -rnE "(text|bg|border|fill|stroke|ring)-\[#…\]" src --include=*.tsx`:
  `BottomTabBar.tsx:64` unread dot `bg-[#FEFE6A]` — memory justifies it because "the bar is `bg-primary`", but the bar is
  `bg-card` (`BottomTabBar.tsx:72`), so the dot is **1.07:1** on the light card (invisible, pre-existing);
  `DataView.tsx:312` tab underline `#FEFE6A` (same 1.07:1); `GalleryView.tsx:64` "You" badge; `MatchBoard.tsx:54`
  `dark:text-[#DCC2EE]`; `#A84767` icon colour ×13 (`MySessionsView.tsx:383-431`, `SessionView.tsx:119-133`), which decision
  "icons muted" replaces. Medal fills in `RankDisc`/`CelebrationCard` and `PhotoViewer`'s dark-only colours can stay.
- **Plan change:** the verification grep should list these as "fix", not only "no new ones".

### M7 — medium: radius rule has no mechanism
- **Evidence:** `--radius: 0.625rem` drives `--radius-sm…4xl` (`index.css:159-165`), which shadcn parts use; `rounded-2xl` is 18 px
  today. "Radius only 8 / 10 / 14 px" can mean changing the scale (global) or rewriting classes (per file).
- **Plan change:** pick one and say so; the scale change belongs in Phase 0a.

### M8 — medium (pre-existing): light `text-success` is 2.28:1
- **Evidence:** `--success` #22C55E in both themes; `text-success` W letter / tick at `MatchBoard.tsx:540,545`,
  `SessionPlayerDetailView.tsx:237`. The plan's "measure every pair" step will hit this.
- **Plan change:** add a `--success-ink` light value (same split as `--gold`/`--gold-ink`) or note it as out of scope.

### M9 — medium: celebration sheet mechanics
- **Evidence:** today the card is a custom `role="dialog" aria-modal` (`CelebrationCard.tsx:145-146`) with a window Escape
  listener and focus on the main button (:116-125), no focus trap, reduced motion = no animation and no confetti (:104, :141).
  `BottomSheet` (base-ui Dialog) already handles Escape, focus trap and `motion-reduce:animate-none`.
- **Plan change:** if the celebration uses `BottomSheet`, route Escape through `onOpenChange` and remove the window listener
  (else two close paths run); keep `initialFocus` on "See the board"; replace the `LEAVE_MS` timer with the sheet's exit.
  `leaderboard-celebration.spec.ts:78-221` already expects `role="status"` and auto-hide (stale, T2).

### T1 — tests the plan's list misses (owner decides copy; do not edit tests)
| Spec:line | Assertion | Screen | Recommend |
|---|---|---|---|
| payment-receipts:215,309 | `'Payment: Awaiting confirmation'` | Sessions | decide with `'Payment: Paid'` (:308) |
| payment-receipts:132,293,300,327 | buttons `/Add receipt \+ note/`, `/Add another receipt/` | Before games (Pay button) | keep names |
| payment-receipts:206 | `'Receipt submitted — awaiting confirmation'` | Before games | keep |
| payment-receipts:260,276-277 | `/Payment Status —/` (`RosterPanel.tsx:194`), buttons `Confirm`, `Paid` | Session setup / Finance | keep |
| payment-receipts:344-347 | `/^Roster \(/`, button `✕`, `Sure?` | Session setup | keep |
| finance-totals:49-57,68,87,99-105 | `'All Sessions'`, `'Completed'` + `.locator('~ p')` | Finance totals | owner (B3) |
| finance-allocation:250-303 | `Manual batch allocation`, `Save Allocation`, `Add batch`, `Search batches by brand`, `N shuttles logged`; `Manual`/`Auto` must stay `button` role | Finance · session | keep all; a radio-role switch breaks :249,:295 |
| phase14:432-440 | `getByLabel('Split match scoring')` + `.check()` | Session setup (Split = two-part switch) | keep checkbox/switch semantics |
| phase14:484,523,579 | `getByRole('button',{name:'Finish'}).first()` (substring) | Live courts ("Finish game" + collapsed "Finished") | keep DOM order: Finish game first |
| phase14:455-457,485-489 | `'<pair> won 2-0'`, `'1-1 Draw'`, `'Draw / No Winner'` | Live courts | keep |
| phase15:378-379 | profile `'NW NL'` (`SeasonSections.tsx:224`) | Profile big stats | keep the format |
| pair-leaderboard:82,89-93,117 | rule copy (`games together`, `active in the last`, `/^\d+W \d+L$/`) | Leaderboard "Rules" sheet | owner: rule text moving into a sheet hides it from these |
| public-homepage:82 | `'Notice Board'` (string `getByText` ignores case, so it matches `Notice board`, `HomeView.tsx:71`) | Home | keep the words |
| sessions-ordering:139-173 | bounding-box order | Sessions groups | low risk |

Vitest: `mySessionsView.registrants.test.ts:10-20`, `waitlist.test.ts:86-87` (`registrantsCountLabel`),
`mySessionsView.notes.test.ts:10-56` (`splitSessionNotes`/`splitRuleLead`, may go dead with "rules as one line"),
`mySessionsView.upcoming/sort.test.ts` (grouping must reuse them), `awardCelebration.test.ts:21-45` + `podiumCelebration.test.ts`
(`cardHeadline`/`cardLabel`), `seasonCopy.test.ts`. Keep those functions; no vitest asserts class names, "tied" or
`sessionStatusStyle`.

### T2 — about 20 assertions already fail on today's code (baseline first)
`public-homepage:43,46,65` ("Badminton Gang", "Register with Google"); `pair-leaderboard:49` and
`leaderboard-celebration:99,120,130` ("All-time Leaderboard"; h1 is "Leaderboard", `LeaderboardView.tsx:629`);
`pair-leaderboard:70-79,83,102,109,117-118`; `phase15:353,359,366,372` (`button` where the UI has `role="tab"`,
`TodayView.tsx:199`, `SessionPlayerDetailView.tsx:910`); `phase15:365` ("1-1"); `phase14:454-459,552-558` (signed-out Finish;
`CourtCard.tsx:183` shows Finish only to admins); `registration-limit:173-174` ("Session Full", now a waitlist);
`leaderboard-celebration:78-221` (`role="status"`, auto-hide). Evidence: `grep -rnF "<string>" badminton-v2/src` finds none.
The plan's baseline step is right; record these as expected failures so Phase 0 is not blamed.

### L1 — low: notes
- `BottomTabBar.tsx:36` comment: the icon pill was the owner's 2026-11-21 request ("colour alone was too subtle"). The
  2 px mark is a non-colour cue, so it still meets that; mention it when showing the owner.
- 6 staff tabs at 375 px = 62.5 px each with `text-[11px] whitespace-nowrap` (`BottomTabBar.tsx:32`); measure "Leaderboard".
- Today select: selection is by index (`TodayView.tsx:102-109`); key it by `sessionId` so a list reorder can't switch session.
- `sessionStatusStyle.ts`: `in_progress` is `text-destructive`; move to `text-live` (no test asserts it).
- Tie rows: keep the `Rank N, M players tied` aria-label (`RankedBoard.tsx:72`) when the visual sub-header goes.
- Dead tokens: `--muted-surface` (`:root` only) and `--surface` (`.live-board-dark` only) have 0 tsx uses.
- Memory to update after the build: Theming "nav bar is `bg-primary`" (stale: `bg-card`), "app declares color-scheme nowhere"
  (stale: `ThemeContext.tsx:39`), Visual rules "podium tint band".
- Lessons that apply to the implementer: load bencium + `ui-typography` before UI work; test in a new browser tab; screenshot
  both themes; first-load error ≠ empty state.

---

## Questions for the owner (after the plan is fixed)
1. Celebration: drop "top 3" (sheet with your placing only), or accept the data change (B2)?
2. Finance / Finance · session: keep a restyled `<table>` (tests stay), or real list rows with a test rewrite (B3)?
3. Live board on a light-theme tablet: show the dark board (pin dark values; likely fixes white-on-white), or keep it
   exactly as today with a second, light pin block (H1)?
4. Copy: "Payment: Paid" / "Payment: Awaiting confirmation" vs "Not paid"; Home instruction line; Leaderboard rule text moving
   into a "Rules" sheet (T1).

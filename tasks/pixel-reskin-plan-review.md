# Review: pixel art reskin plan

**Verdict: ready after fixes.** The switch and the token method work. One blocker: with Task 1 as written, the live board changes its look.

Reviewed 2026-12-26 at `a87751c`. Paths start at `badminton-v2/`. "Plan" is `../tasks/pixel-reskin-plan.md`.

**How it was tested.** In a scratch copy, Task 1 (steps 5 and 6), the `pixel:` variant and `px-frame` were built as the plan describes them, with the POC font.
A test page with the app's classes was then measured in Chromium. No screen of the real app was opened in the pixel skin.
The e2e suite was not run, because it writes to a database.

## Blocker

### B1. The live board gets the pixel font, smaller text and square corners
**Verified** (scratch build, `data-skin="pixel"`, elements inside `.live-board-dark`):

| Element | Classic | Pixel, as planned |
|---|---|---|
| Font | Geist | Tayo Pixel |
| `text-xl` (court title, Finish) | 20 px | 16 px |
| `text-4xl` (player names) | 36 px | 32 px |
| `rounded-lg` / `rounded-xl` | 10 / 14 px | 0 |

There are two causes:
- `font-family` is set on `html` (`src/index.css`, `@apply font-sans`). The board inherits the finished value, so a variable that is set again on `.live-board-dark` does nothing.
- Step 5 gives today's values only to the app's own tokens. Step 6 also changes `--radius` and Tailwind's `--text-xs` to `--text-5xl`. The board uses those (`CourtCard.tsx`, `LiveBoardView.tsx`).

**Change to the plan (Task 1, step 5):** on `.live-board-dark`, set `font-family` and `font-synthesis` as real properties. Also set `--radius` and each Tailwind text size and
line height that step 6 changes. A test of this fix put back the classic font, sizes and corners on the five sample elements.
Add an automatic check that compares the computed styles of the board in both skins.

## High

### H1. The plan does not say how one screen can have two layouts
**Verified:** Phase 2 says "Each task changes layout classes only". But the POC has different elements: ticket stubs, a court from above, folder tabs, a cork board, a podium scene, and photos on
Cheers and Awards rows (these have no photo today, `LeaderboardView.tsx`, `CheerShareRowBody`). Classes cannot add these, and `classic` must have a pixel difference of 0.
**Change:** add a rule before Phase 2. If only the look changes, use `pixel:` classes. If the structure changes, use one `usePixel()` branch around a small component, and keep the data code shared.
List the components that get a branch. Task 14 then has an exact list to delete.

### H2. On a framed button, the focus ring hides the frame and is almost not visible
**Verified:** the ring (2 px, `#6F3E87`) covers the 2 px ink line. A purple button with focus looks like a button with no border. Ring against ink is 2.26:1.
`--tw-shadow` keeps the ring, but it does not make the ring visible.
**Change (Task 2):** in the pixel skin, show focus with `outline: 2px solid` and `outline-offset: 4px`, as the POC does. This must win over the `outline-none` classes. Check that no `overflow-hidden` parent cuts it.

### H3. Partners rows do not fit at 320 px, and podium names have little space
**Verified** (two 52 px photos, 32 px disc; the real disc is 34 px, 16 px text, 16 px page padding): the name gets about 66 px at 320, 106 px at 360 and 136 px at 390. "Marianne" needs 86 px and "Christopher" 114 px.
At 320 px the name breaks as "Marian / ne". At 360 px "Christopher" would also break.
**Change (Task 4):** use a smaller photo for pairs, or put the names on their own line. Test with the longest real names before Owner check 1.

### H4. The photo size table does not match the code
**Verified:** the match board shows photos at 26 px (`MatchBoard.tsx:67`, used at `:124`), not 44 to 48. Only Cheers is 44 (`CheersPanel.tsx:84`). The change to 52 px doubles the photo.
Partners uses 32 and 28 (`LeaderboardView.tsx`, `PairRowBody`). In "Who is going", 20 px becomes 44 px for each of about 14 names (`MySessionsView.tsx:127`), so the open list gets much longer (inference).
**Change:** correct the table, add a Partners row, and show the match board and the open list to the owner at real size.

### H5. Data reads and callers are missing from Task 4
**Verified:**
- `src/lib/pendingCheers.ts:78` builds the Cheers players and is not in the file list. If `gender` is `null` there, an existing test fails (see "Tests").
- `/today` reads no photo (`TodayView.tsx`, profile read) and its rows have no `Avatar`. Task 8 lists the view, but Phase 2 "adds no new data".
- The Players page always passes `url={null}` (`PlayersView.tsx:251`), and `usePlayers.ts` does not read `avatar_url`. A player with a photo would show a rabbit there. This conflicts with A5.
- `boardEligibility.ts` and `leaderboardData.ts` are also built into the `awards` Function (`functions/awards/index.ts:16`, `run.ts:16`). The next deploy of that Function gets the new read.

**Change:** add `pendingCheers.ts`, `usePlayers.ts` and `TodayView.tsx` to Task 4. Add a type check of the Function to Task 4.

### H6. Task 11 is too large
**Verified:** it has 8 views and 13 components. `MatchGeneratorPanel.tsx` alone has 1,549 lines, `SessionView.tsx` 706, `FinanceDetailView.tsx` 653 and `DataView.tsx` 641. It also holds the double-tap risk.
**Change:** split it into four tasks with one commit each:
1. 11a: Admin home, the session forms and the email bar.
2. 11b: session page, roster, court tabs and subs.
3. 11c: match generator and `StartSessionButton`, with the double-tap check.
4. 11d: Players, Inventory, Finance, Data and Settings.

Task 7 (three views, ten components) also needs a split: the sessions list, then the session page.

## Medium

### M1. Toasts are outside the live board
**Verified:** `<Toaster>` is in `App.tsx:68`, not inside `.live-board-dark`. `CourtCard.tsx:52` and `:58` show toasts on the board. These would get the pixel look.
Also, sonner sets its own system font on its container, so toasts do not follow the skin's font.
**Change (Task 2):** set the toast font directly. Say in A2 if toasts on the board may change.

### M2. `PixelIcon` and the frames can change the board
**Verified:** `AnnouncerButton.tsx:1` is on the board and imports lucide icons. `PixelIcon` selects by skin in JavaScript, so the CSS exclusion does not help. Task 14 deletes the lucide fallbacks, but the board still needs them.
**Change:** leave `AnnouncerButton` out of Task 3 and keep lucide installed. State that the `px-*` utilities also do nothing inside `.live-board-dark`.

### M3. Some styles do not follow the tokens
**Verified in the build:**
- Plain `rounded` compiles to `.25rem`, so it stays round (`CheckboxField.tsx:21`, `MatchGeneratorPanel.tsx:1241`).
- `tracking-*` classes win over `letter-spacing: 0` on the root: `text-sm` text kept -0.3 px. `leading-*` classes also win over the new line heights.
- `.glyph-pick-on` sets `box-shadow` directly, so it removes a frame on the same element.
- `shadow-[inset_...]` also uses `--tw-shadow`, so it competes with a frame (inference). It marks the active tab in three views.

**Change (Task 1, step 6 and Task 2):** set the letter spacing on all elements in the skin, not only on the root. Handle `rounded`, `.glyph-pick-on` and the inset tab line by name.

### M4. Text at 12 px and 10 px is not on whole pixels
**Verified:** the font has 8 pixels for each em. At 12 px, one font pixel is 1.5 CSS px. That is 3 screen pixels at 2x, but 4.5 at 3x and 3.9 at 2.625x. At 10 px it is 1.25 CSS px. In the pictures at 2x, 2.625x and 3x the text can be read, but the edges are not equal.
Width is close to today: a 25-letter name is 204 px at 12 px, against 194 px in Geist at 15 px.
**Inference:** this is the largest risk for older players and in bright light. A desktop picture cannot prove it.
**Change:** in Owner check 1, two or three players also read a schedule at the court. Agree now on the way out, for example 16 px for names and times.
Write the sizes in `rem`, not `px`. Today's sizes are in `rem`, so a player who sets larger text in the browser would lose it.

### M5. Go-live and rollback do not reach stored choices
**Verified from the rule in Task 1:** a stored value wins over the page value. After a rollback, each phone that used `?skin=pixel` stays on pixel. After go-live, a phone with a stored `classic` stays on classic.
**Change:** use a new key name at go-live, or ignore the stored value when the page says so. Add `?skin=off` to delete the stored value.

### M6. Task 14 can delete the dark theme
**Verified:** the owner's rule is "never delete dark tokens or `ThemeToggle`" (`../project_memory.md:20`). Dark belongs to the classic look, and Task 14 deletes "classic".
**Change:** Task 14 must keep the `.dark` block, `ThemeToggle` and the `data-dark-theme` switch.

### M7. Order and timing
- Task 3 (45 icons, then a stop for the owner) blocks Phase 1 before the owner sees the text and buttons. Move it after Owner check 1. The screens can use lucide until then.
- Tasks 1 and 4 change files that the live board and the player schedule use (`index.css`, `useCourtState.ts`). **Change:** do not push to `main` before the Dec 27 session ends, also not with the switch off.

### M8. Missing screens and parts
**Verified:** no task names these: the admin sign-in page and "Loading…" in `App.tsx`, `ConnectionProblem`, `ShareImageDialog` and its two callers, `AnnouncerPhrasesCard`, `LiveIndicator`,
`OpenPlayCheckbox`, `toastIcons`. All routes in `App.tsx` have a task or an exclusion. **Change:** add each part to a task.

## Low

- **L1.** Step 6 says that the order in the file makes the board win. Order is not the reason: the board is a different element. Correct the text, because it hides B1.
- **L2.** "No sideways scroll at 320 px" fails today on at least one page (`../handoff.md`, open questions). Record which page before Task 1.
- **L3.** The test "200 ids use all 30 looks" must use fixed ids. With random ids it fails about 3% of the time (calculated).
- **L4.** A new account has no gender (`scripts/neon/migrations/100_access_rule_fixes.sql:64`), so its rabbit starts with a grey headband. The headband changes when the admin sets the gender. The fur stays the same.
- **L5.** `rabbitArt` finds exact colors after a canvas read. Browsers that add noise to canvas reads can break this (inference). Make the 66 pictures in a build script, or draw from a color map.
- **L6.** The "✕" on the remove button in the roster (`RosterPanel.tsx:394`) and "↓" in `CheersReminder.tsx` are not in the glyph list. They fall back to another font. Add them.
- **L7.** The pixel font has one weight, so bold no longer helps to show a done step, the winner or the next game (`MatchBoard.tsx:423`, `:567`, `:735`). Color or words also show these states today. Keep that when Task 7 changes them.

## Facts checked in the code: result

| Claim | Result |
|---|---|
| `@theme inline` writes values into the classes; `text-sm` stays a variable | True. After step 5, `text-body` and `rounded-box` also use variables |
| Class counts | Nearly the same: own sizes 524 in 68 files, Tailwind sizes 236 in 49, `<Button>` 83, `<button>` 121 in 35. `rounded-*` was 256, not 237. No effect on the plan |
| 45 lucide icons, 37 files; `Avatar` 8 times in 7 files, no id and no gender | True |
| Font weights 428 times | True in size: 381 named weights, plus values such as `font-[650]` |
| The focus ring is a `box-shadow` | True, but see H2 |
| `.live-board-dark` is only in `LiveBoardView.tsx` | True |
| Both roles may read `profiles.gender` | True in migration 102, line 12. Not checked on the production database |

**What works:** the `pixel:` variant leaves out the board. Dialogs, sheets and menus get the skin, because the attribute is on `<html>`. The font file is 11.9 KB. The share images load Geist themselves (`leaderboardShareImage.ts:253`).
The profile cache needs no new logic: a new page load starts with an empty cache.

**Can `classic` stay the same?** Yes for Task 1. It can leak in four places: `margin: 2px` in shared parts (Task 2 must limit it to the pixel skin), the split of `HomeStrip`, the new structure in Phase 2 (H1), and the "Ranks" label.

## Tests

**Unit tests.** Today: 96 files, 932 tests, all pass (`vitest run`). In the scratch copy (86 files in `src`):
- `pendingCheers.test.ts`, "drops a game once all three others are cheered…", **fails** if the players get `gender: null`. Leave `gender` out when it is not known, as `avatarUrl` does now.
- Six files **fail to load** if `Avatar` or `skin.ts` reads `document` when the module loads: the four `mySessionsView.*` files, `sessionPlayerDetailView.paymentVisibility` and `waitlist`. Read it inside a function.
- With `gender: null` added to the leaderboard and session list data, no other unit test failed.

**e2e tests** (read, not run). These would break in the pixel skin:
- `leaderboard-celebration.spec.ts:31` and `:98` look for a link named "Leaderboard". Line 31 is in the sign-in helper, so "Ranks" breaks the whole file. Fix in the app: show "Ranks" and add "Leaderboard" for screen readers in the same link.
- `leaderboard-celebration.spec.ts:198` expects exactly one `canvas`. A scene on `/sessions` would break it. The podium scene on `/leaderboard` does not.
- `leaderboard-celebration.spec.ts:151`, `:178`, `:202` and `:221` measure `border-top-width` on the celebration card. Keep a real border there; a shadow frame fails `:178` and `:221`.
- `payment-receipts.spec.ts:345` finds the button "✕". Do not change it to an icon without that name.
- `finance-*.spec.ts` need a real `table`. The plan keeps it.

Most e2e tests already failed on 2026-12-21: 5 passed, 22 failed, 23 did not run (`../project_memory.md`, "Testing"). **Change (Task 12):** record a new baseline before Task 1. If not, "the files that pass today" has no meaning.

## Assumptions A1 to A8 against recorded decisions

| # | Result |
|---|---|
| A1, A3, A4, A7, A8 | No conflict found |
| A2 | Agrees with the owner's rule, but the plan does not reach it (B1, M1, M2) |
| A5 | Goes further than the recorded decision, which names the leaderboards. The Players page conflicts with it (H5) |
| A6 | Conflicts with `../DESIGN.md`: "Use the same word for the same thing on each screen". The reason is true: "Leaderboard" needs 80 px at 10 px, and a tab has about 58 px at 360 px with six tabs (calculated) |

## Questions for the owner

1. Bottom bar: is "Ranks" correct when the page and the session tab still say "Leaderboard"?
2. May messages (toasts) on the live board get the pixel look, or must they also stay as they are?
3. Players page: show the real photo, or the rabbit for everybody?
4. A new player has a grey headband until you set the gender, and then the color changes. Is that correct?
5. If players cannot read the 12 px text at the court, may names and times be 16 px, with fewer items on the screen?
6. After go-live, does the dark theme stay in the code without a pixel version until you ask for it?

# Pixel art reskin: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this
> plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status 2026-12-26:** reviewed ("ready after fixes", `pixel-reskin-plan-review.md`). The fixes are folded in below, with the review number, for example (B1).
**Approved by the owner on 2026-12-26.** Tasks 1 to 4 are built on the branch `pixel-reskin` (not pushed, switch on `classic`) and reviewed by a fresh
reviewer; its 6 findings are fixed. They are on the live site since 2026-12-26 with the switch off (`main` `8d19d9a`).
Owner check 1: the owner is happy with the 12 px text ("Im good with text"). Photos, rabbits and the bar on a real phone: no answer yet.

**On for everybody since 2026-12-26 (owner: "Switch it on for all"),** before Phases 2 and 3 and before the Dec 27 session. So A7 no longer applies, and from now on each
change in the pixel skin is visible to players at once. To go back: write `classic` in `badminton-v2/index.html` and push. One device: `?skin=classic`.

**Phases 2 and 3 are built and reviewed, and 5 findings are fixed. They are live since 2026-12-26 (`main` `688a480`). The owner pushed them before the Dec 27 session.**
Task 5 (control icons): the owner approved all 38 ("All OK"). Built: `src/lib/pixelIcons.ts`, `src/components/icons.tsx`. The live board and the photo viewer keep lucide.
As in Phase 1, `src/pixel.css` does most of the work: `px-list`, `px-tabs`, `px-ticket`, `px-court`, `px-cork`, `px-hero`, `px-photo`. Only `Scoreboard`,
`ProgressBar`, the podium scene and the photos on Cheers and Awards rows use `usePixel()`. `/today` has no photos yet.

**Changes to the plan while building:**
- Task 0: unit tests and pictures are done. The e2e baseline waits for the end of the Dec 27 session.
- Task 2: no `px-*` utilities on each screen. `src/pixel.css` finds buttons, boxes and fields by the class names that all screens already use, so no screen changes
  and `classic` cannot leak. Frames are a `border-image`, not a shadow. A new control needs `rounded-lg` / `rounded-md` or `rounded-box border` to get a frame.
- Task 3: `gender` is not added to 11 reads. One shared read (`usePlayerFace`: id, gender, photo) feeds `Avatar`, in the pixel skin only. `pendingCheers`, `/today` and the
  `awards` Function stay as they are. Cost: one small extra read for each page load.
- Task 4: `StripCanvas` and `PixelBlocks` are made with their first user (Tasks 7 to 9), not before.
- Tests: `tests/live-board-skin.spec.ts` and `tests/pixel-skin.spec.ts` need no data and no sign-in.

**Goal:** Give every screen the look of the pixel art POC, with no change to data rules, page flows or the live board.

**Architecture:** One switch, `data-skin` on `<html>`, selects `classic` or `pixel`. Most of the look comes from tokens in `src/index.css` and
from shared parts; screens change only where the POC has a different layout. The switch stays on `classic` until the owner approves, so each task
can go to `main` with no visible change.

**Tech stack:** React 19, Tailwind v4 (`src/index.css`), Base UI, Vitest (node, `*.test.ts` only), Playwright.

**Spec:** `badminton-v2/temporary_files/pixel-site-poc.html` (source: `temporary_files/pixel-site/`), `DESIGN.md`, and the reskin entry in
`project_memory.md`. If this plan and the POC differ, this plan wins. All paths below start at `badminton-v2/` unless they start with `../`.

## Owner decisions (2026-12-26)

| Topic | Decision |
|---|---|
| Text | Pixel text everywhere (rejected: normal text with pixel titles) |
| Leaderboard photos | Real photo, not pixelated, with the **Round** purple pixel border (rejected: Thin, Medal, Rabbit ears, Headband) |
| No photo | The player's own rabbit. Separate headband colors for men and women. Colors never change for a player (rejected: letter) |
| Colors | Only colors in `DESIGN.md`. Art colors are permitted on buttons, frames, tabs and scenes. Normal text keeps the main colors |

## Assumptions (the owner can change them before the build)

| # | Assumption | Reason |
|---|---|---|
| A1 | Build behind a switch. The owner sees it first at `?skin=pixel` on the real site | Real data on a real phone, nobody else sees it, and going back is one word |
| A2 | The live board keeps its look: font, corners, icons and messages (toasts) too | Earlier owner rule: "live board look unchanged" |
| A3 | Pixel is light only. The dark theme is off now; it needs its own pixel colors before it comes back | Dark is off for everybody |
| A4 | Emails and the offline backup file keep their look. **Changed 2026-12-26:** the owner wants the share images in the pixel look too (Task 4b) | They have fixed looks (`DESIGN.md`) and go outside the app |
| A5 | The round border and the rabbit go on every screen that shows a player, not only the leaderboards. The Players page (letters only today) and `/today` (no photo today) get the photo too | One player looks the same everywhere |
| A6 | The bottom bar says "Ranks"; the page title and the session tab stay "Leaderboard" | It needs 80 px and a tab has about 58 px at 360 px. This is an exception to "one word for one thing" in `DESIGN.md`: record it there |
| A7 | The switch goes to `pixel` after the Dec 27 session, never on a session day | A new look on each screen needs a quiet day |
| A8 | The owner selects the control icons from one sheet (Task 5). Until then the screens keep the lucide icons | `DESIGN.md`: ask before you change an icon |

## Global constraints

- `classic` must look the same as today until Task 16. Each task proves it (see "Checks for each task").
- No schema change, no new permission, no change to who sees what. The only data change is `gender` added to reads that already get
  `avatar_url`, and `avatar_url` + `gender` on the Players page and `/today` (A5). Both roles may already read `profiles.gender` (migration 102).
- Player levels stay private to the admin.
- Font sizes in the pixel skin: 12, 16, 24, 32 or 40 px only. The tab bar label is the one exception (10 px). Write them in `rem`, so that a player
  who sets larger text in the browser keeps it (M5).
- If players cannot read 12 px at the court, names and times become 16 px, with fewer items on the screen (M5).
- Nothing goes to `main` before the Dec 27 session ends, also not with the switch off (M8).
- Never delete the `.dark` tokens, `ThemeToggle` or the `data-dark-theme` switch (owner, 2026-12-22).
- Pixel art shows only at whole multiples of its size, with `image-rendering: pixelated`. Photos do not use `pixelated`.
- A target for a finger is 44 px or more. No page scrolls sideways at 320, 360 and 390 px.
- Confirm steps stay two taps on the same button, for example "Confirm Start? (tap again)", with the 600 ms guard in `StartSessionButton`.
- Text contrast is 4.5:1 or more. UI text and comments use ASD-STE100. UI copy does not change, except A6.
- Do not change an existing test to make it pass. New tests are fine.
- No banned patterns (`../CLAUDE.md`, "Banned patterns"): no card in a card, no decorative pills, no emoji icons.

## Facts checked in the code (2026-12-26, `a87751c`)

- `@theme inline` writes values into the classes. `text-body` compiles to `font-size:.9375rem` and `rounded-box` to `14px`, so a skin cannot
  override them. `text-sm` compiles to `var(--text-sm)` and can be overridden. Task 1 repairs the first group. Plain `rounded` is fixed at `.25rem`.
- The own text sizes are used 521 times in 67 files; Tailwind's `text-xs` to `text-5xl` 236 times in 49 files; `text-[..]` 14 times in 8 files.
- `rounded-*` (not full) about 250 times in 65 files. `<Button>` 83 times, but a raw `<button>` 121 times in 35 files: `ui/button.tsx` alone is not enough.
- Tailwind's focus ring is a `box-shadow`. A frame that sets `box-shadow` directly removes the ring. Frames must set `--tw-shadow`. The ring covers the
  frame and has a contrast of only 2.26:1 against the ink, so the pixel skin shows focus with an outline (H2).
- 45 different lucide icons. `Avatar` is used 8 times in 7 files and gets no player id and no gender.
- Font weights are set 428 times. The pixel font has one weight.
- `<Toaster>` is in `App.tsx:68`, outside the live board, but the board shows toasts (`CourtCard.tsx:52`, `:58`).
- Unit tests today: 96 files, 932 tests, all pass (review session). Many e2e tests failed on 2026-12-21, so a new baseline is necessary (Task 0).
- The live board route uses `.live-board-dark` in `LiveBoardView.tsx` only.

## Review focus

1. **Long or accented names, and emoji in a notice** (ñ, é, 🏸): a character that the pixel font does not have must show in Geist, not as a box. (Task 1)
2. **Focus from the keyboard** on a framed button: the focus ring must stay visible. (Task 2)
3. **A player with no gender in the profile, or a guest:** a neutral grey rabbit, never a crash and never a guess. (Task 3)
4. **A photo that fails to load** (deleted file, bad network): the rabbit shows, not a broken image. (Task 3)
5. **An admin opens the live board after a pixel page** without a reload: the board looks the same as today. (Task 1)

## Files

| File | Action | Responsibility |
|---|---|---|
| `index.html` | change | `data-skin` value and the early script |
| `src/lib/skin.ts` | new | Read the skin; pure rule for query and storage |
| `src/index.css` | change | Token indirection, pixel tokens, `pixel:` variant, frame utilities |
| `scripts/pixel-font/build_font.mjs` | new (from the POC's `font.mjs`) | Makes the font file |
| `src/assets/fonts/tayo-pixel.ttf` | new, generated | The font |
| `src/lib/rabbitLook.ts` | new | Which fur, headband and background a player gets |
| `scripts/pixel-icons/build_rabbit_faces.mjs` | new | Makes one picture sheet with the 66 rabbits from `nav/profile.png` (L5: no canvas reads in the browser) |
| `src/assets/rabbit-faces.png` | new, generated | The sheet |
| `src/components/Avatar.tsx` | change | Photo or rabbit, with the round pixel border |
| `src/components/PixelIcon.tsx` | new | The approved control icons |
| `src/components/StripCanvas.tsx` | new (split from `HomeStrip.tsx`) | Runs one strip scene; no session logic |
| `src/components/PixelBlocks.tsx` | new | Progress as blocks: spots and games played |
| `src/components/ui/*`, `ListGroup`, `BottomSheet`, `DateTile`, `BottomTabBar` | change | Pixel look of shared parts |

---

## Phase 1: the base (no screen changes for players)

### Task 0: Baseline
- [ ] After the Dec 27 session: run build, unit tests and the e2e suite on the current `dev`, and record which e2e tests pass. Dev database only.
- [ ] Take pictures of every route and role at 320, 360 and 390 px. Record the page that is already too wide at 320 px (L2).

### Task 1: Switch, font and tokens

**Files:** create `src/lib/skin.ts`, `scripts/pixel-font/build_font.mjs`, `src/assets/fonts/tayo-pixel.ttf`; change `index.html`, `src/index.css`;
test `src/__tests__/skin.test.ts`, `src/__tests__/pixelFont.test.ts`.

**Interfaces (produces):**
- `type Skin = 'classic' | 'pixel'`
- `pickSkin(fallback: Skin, stored: string | null, query: string | null): Skin`. A valid query wins, then a valid stored value, then the fallback.
- `currentSkin(): Skin`, read from `document.documentElement.dataset.skin`. `usePixel(): boolean` for components (Phase 2 rule).
- Tailwind variant `pixel:`, which does not match inside `.live-board-dark`.
- `GLYPHS: ReadonlySet<number>` and `buildFont(): Buffer` from `build_font.mjs`.

- [x] **Step 1:** Write failing tests for `pickSkin`: query `pixel` wins over stored `classic`; stored `pixel` wins over fallback; `?skin=foo` and a
  stored `foo` are ignored.
- [x] **Step 2:** Implement `skin.ts`. In `index.html` add `data-skin="classic"` next to `data-dark-theme`, and put the same rule in the early script.
  `?skin=pixel` or `?skin=classic` is stored in `localStorage` as `badminton-skin`, because the Google sign-in drops the query. `?skin=off` deletes the stored value (M6). Storage errors are ignored.
  Read `document` inside a function only: six unit test files load these modules without a page.
- [x] **Step 3:** Write a failing test: `GLYPHS` has all printable ASCII plus `’ ‘ “ ” – — … · × ✕ ₱ − → ↓ ≥ ñ Ñ é É á Á í Í ó Ó ú Ú ü Ü`.
- [x] **Step 4:** Move the font builder from the POC, add the missing glyphs, and write the `.ttf`. Load it with `@font-face`, `font-display: swap`.
- [x] **Step 5:** In `src/index.css`, change each own size, its line height, `--font-sans` and `--radius-box` in `@theme inline` to a variable
  (for example `--text-body: var(--fs-body)`). Give the variables today's values on `:root`. **On `.live-board-dark` set all of them again (B1):** the own
  sizes, `--text-xs` to `--text-5xl` with their line heights, `--radius`, `--radius-box`, and `font-family`, `font-synthesis` and `letter-spacing` as real
  properties. A variable is not enough for the font, because the board inherits the finished font from `html`.
- [x] **Step 6:** Add the pixel values on `[data-skin="pixel"]` (in `rem`):

  | Token | Pixel value |
  |---|---|
  | `cap`, `small`, `body`, `text-xs`, `text-sm` | 12 px / 19 px |
  | `lead`, `title`, `text-base`, `text-lg`, `text-xl` | 16 px / 22 px |
  | `display`, `text-2xl` | 24 px / 30 px |
  | `text-3xl`, `text-4xl` | 32 px / 36 px |
  | `score`, `text-5xl` | 40 px / 44 px |
  | font | `"Tayo Pixel", "Geist Variable", sans-serif` |
  | `--radius`, `--radius-box` | 0 |

  Also, on all elements outside `.live-board-dark` and not only on the root (M3): `font-synthesis: none`, `letter-spacing: 0`, and no corner radius for
  plain `rounded`. The `tracking-*` and `leading-*` classes must not win.
- [x] **Step 7:** Replace the 14 `text-[..]` sizes with a token or add a `pixel:` size next to them.
- [x] **Step 8:** Add a Playwright check without a database that compares the computed font, size, line height, radius and shadow of the live board parts in
  both skins. They must be equal. Then check in the browser: `classic` pictures match "before"; `?skin=pixel` stays after a reload and a sign-in; the live board looks the
  same after navigation from a pixel page; a notice with `ñ` and 🏸 has no empty boxes.
- [x] **Step 9:** Commit `feat(skin): add the pixel skin switch, font and tokens`.

### Task 2: Frames and shared controls

**Files:** change `src/index.css`, `src/components/ui/{button,input,dialog,card,badge,table,sonner}.tsx`, `ListGroup.tsx`, `BottomSheet.tsx`,
`AdminMoreMenu.tsx`, `CheckboxField.tsx`, `TwoPartSwitch.tsx`, `VenueField.tsx`.

**Interfaces (produces):** CSS utilities. They do nothing in `classic` and inside `.live-board-dark` (M2). The 2 px margin is part of the pixel skin only:
- `px-frame`: 2 px ink line, corner pixel left out, shaded bottom edge. `px-frame-soft`: the same in grey, for an option that is not selected.
- `px-btn`, `px-btn-alt`, `px-btn-red`: the three button looks of the POC, with a pressed state.
- `px-rule`: the dotted line between rows.

- [x] **Step 1:** Add the utilities. They set `--tw-shadow`, not `box-shadow`, and they add `box-shadow` with Tailwind's own variable list. They do not
  need extra space at the right or bottom: use `margin: 2px` in the shared part, not on each screen.
- [x] **Step 2:** Use them in the shared parts above. `Button`: `default` gets `px-btn`; `outline`, `secondary` get `px-btn-alt`; `ghost` and `link` get no
  frame. The app draws confirm buttons with `bg-destructive-fill`: those get `px-btn-red`.
- [x] **Step 3:** `PRESS` in `ListGroup.tsx` and the 34 uses of `active:scale`: no scale in the pixel skin; the frame moves its shade instead.
- [x] **Step 4:** Focus in the pixel skin: `outline: 2px solid var(--ring); outline-offset: 4px`, stronger than the `outline-none` classes (H2). Look for
  `overflow-hidden` parents that cut it.
- [x] **Step 5:** Repair by name (M3): `.glyph-pick-on` and the inset line of the active tab (`shadow-[inset_...]`, three views) also use the shadow.
- [x] **Step 6:** Toasts: set the font directly, because sonner has its own. On `/live-board` the `Toaster` keeps the classic look (M1). `OpenPlayCheckbox`,
  `LiveIndicator`, `ConnectionProblem` and `toastIcons` belong to this task (M9).
- [x] **Step 7:** Check in the browser: Tab key on each control shows the focus line; disabled buttons look disabled; a sheet, a dialog, a menu and a toast
  open and close; contrast of each button is 4.5:1 or more.
- [x] **Step 8:** Commit `feat(skin): give the shared controls a pixel look`.

### Task 3: Player photo and rabbit

**Files:** create `src/lib/rabbitLook.ts`, `scripts/pixel-icons/build_rabbit_faces.mjs`, `src/assets/rabbit-faces.png`; change `src/components/Avatar.tsx` and its 7 callers, plus the reads that
get `avatar_url`: `src/hooks/{useCourtState,useMatchCheers,usePlayerSchedule,usePlayerSessions}.ts`,
`src/lib/{boardEligibility,leaderboardData,playerSchedule,profileCache}.ts`, `src/views/{PlayerView,ProfileView,SessionPlayerDetailView}.tsx`;
test `src/__tests__/rabbitLook.test.ts`. Also (H5): `src/lib/pendingCheers.ts`, `src/hooks/usePlayers.ts`, `src/views/{TodayView,PlayersView}.tsx`.

**Interfaces (produces):**
- `type Gender = 'M' | 'F' | null`
- `rabbitLook(playerId: string, gender: Gender): { fur: number; band: number; group: 'M' | 'F' | 'N' }`
- `rabbitCell(look): { x: number; y: number }`: the place of the look in the sheet of 66 (30 men, 30 women, 6 neutral).
- `Avatar({ url, name, size, playerId, gender, className })`

Values (from the POC, `BANDS`, `FUR`, `BEHIND`): 6 furs for all; 5 headbands for men; 5 for women; 1 grey for no gender. No headband is in both groups. The
number comes from the POC's `roll()` hash with the seed removed and the player id as input.

- [x] **Step 1:** Write failing tests: the same id and gender always give the same look; pin the look of 3 fixed UUIDs, so that a later change that would
  give players new rabbits fails; `null` gives group `N`; 200 **fixed** ids use all 30 looks of a group (random ids fail about 3% of the time); no headband is in both groups.
- [x] **Step 2:** Implement `rabbitLook`, `rabbitCell` and the sheet. Add a comment: to add a color changes the rabbits of all players.
- [x] **Step 3:** Add `gender` to the reads above. `sessionShareImage.ts` does not change (A4). In `pendingCheers.ts`, leave `gender` out when it is not known, as
  `avatarUrl` does: `null` fails an existing test. `boardEligibility.ts` is also part of the `awards` Function, so type-check `functions/awards` too.
- [x] **Step 4:** Change `Avatar`. In the pixel skin: a stepped circle mask on a 2 px grid, ink line, two purple cells, then the photo or the rabbit. The
  photo falls back to the rabbit on `onError`. In `classic` nothing changes. Sizes in the pixel skin:

  | Place | Now | Pixel |
  |---|---|---|
  | Leaderboards, one player | 36 / 28 | 52: ink + two purple cells, 40 px inside |
  | Partners | 32 / 28 | 48: ink + one purple cell, 40 px inside; the second photo covers 20 px of the first |
  | Cheers | 44 | 52 |
  | Match board | 26 | 32: photo with one purple line; no photo = the rabbit with no border, as on the POC courts |
  | Who is going, open list and stack | 20 / 24 | 32, same small form |
  | Players page | 36 | 32, same small form |
  | My Profile | 64 | 84: 64 px rabbit inside |

  Partners at 320 px (H3): each name on its own line, in `body` size for all places. Test "Marianne & Christopher" at 320 and 360 px: no name breaks
  inside a word.
- [x] **Step 5:** Check: a player with a photo, without a photo, with no gender (a new account: grey headband until the admin
  sets it), and with a broken photo URL. Check that a leaderboard of 60 players scrolls
  without a pause.
- [x] **Step 6:** Commit `feat(skin): add the round photo border and the player rabbits`.

### Task 4: Tab bar, page frame and scenes

**Files:** change `src/components/{BottomTabBar,DateTile,HomeStrip}.tsx`, `src/layouts/PlayerLayout.tsx`; create `src/components/{StripCanvas,PixelBlocks}.tsx`.

**Interfaces (produces):**
- `StripCanvas({ scene: StripScene, session: StripSession | null, label: string })`: all timing, pause and reduced-motion code of `HomeStrip` moves here.
- `PixelBlocks({ done: number, total: number, label: string })`, with `role="img"`.
- `DateTile` gets the ticket stub look in the pixel skin; its props do not change.

- [x] **Step 1:** Split `HomeStrip` with no change in behavior. The existing home strip unit tests must pass unchanged.
- [x] **Step 2:** Tab bar: gold shelf line on top, framed active tab, label "Ranks" in the pixel skin (A6), with "Leaderboard" for screen readers in the same link:
  `leaderboard-celebration.spec.ts:31` signs in by that name. Keep `--tabbar-h` as the only source of the
  height: if the bar becomes 70 px, change the token for the pixel skin. Keep `--safe-bottom` (Firefox shake, bug 2057232).
- [x] **Step 3:** `PixelBlocks` with more than 20 parts uses one solid bar with a number, so that blocks are never thinner than 8 px at 320 px.
- [x] **Step 4:** Check six tabs at 320, 360 and 390 px. Check the bar while the page scrolls.
- [x] **Step 5:** Commit `feat(skin): add the pixel tab bar, date stub and scenes`.

### Task 4b: Share images (added 2026-12-26, built)
- [x] Leaderboard and First on court in the "Hall" look (owner; POC `temporary_files/pixel-share-poc.html`; rejected: Scoreboard, Ticket). Pixel skin only.
- [x] The pictures go to Messenger: never taller than 4:5 (1080 x 1350) up to 20 players or 3 courts. `src/lib/hallPlan.ts` (sizes, tested), `src/lib/hallShareImage.ts` (drawing).
- [x] A place with more than two players, or fewer than three places, gives a plain list without a podium, so nobody is left out. A long name uses two lines.

**Owner check 1:** the owner opens `?skin=pixel` on a phone. Screens are half done, but text size, buttons, photos and the tab bar are final. Fix
these before Phase 2. Two or three players also read a schedule at the court (M5): this decides 12 px or 16 px for names and times. Show the match
board and the "Who is going" list at real size.

### Task 5: Control icons (needs the owner's selection, A8)

**Files:** create `src/components/PixelIcon.tsx`, `temporary_files/pixel-control-icons.html`; change the 37 files that import `lucide-react`.

**Interfaces (produces):** `PixelIcon({ name, size?: 16 | 32, className? })`, `aria-hidden`, colored with `currentColor`. In `classic` it shows the lucide
icon with the same name, so a screen has one import and no condition.

- [ ] **Step 1:** Draw the 45 icons on a 16 x 16 grid. Put today's icon and the new icon side by side on one page. Send it to the owner. **Stop until the
  owner selects.**
- [ ] **Step 2:** Write a failing test: each lucide name that the app imports has an entry in `PixelIcon`'s map. The names in `ui/` count too.
- [ ] **Step 3:** Implement, then replace the imports. Icons that a design record fixes (photo viewer) stay. `AnnouncerButton.tsx` is on the live board and keeps
  lucide (M2). Keep the names that tests use, for example the button "✕" in `payment-receipts.spec.ts:345`.
- [ ] **Step 4:** Commit `feat(skin): add pixel control icons`.


---

## Phase 2: the player screens

**One screen, two layouts (H1).** If only the look changes, use `pixel:` classes. If the structure changes, make one small component for each look and select it
with one `usePixel()` call; the data code stays shared. Branches are permitted only here: session ticket, court, notice board, folder tabs, leaderboard page head,
board row, player card, payment steps. Task 17 deletes the classic half of this list.

Each task uses the parts from Phase 1, adds no new data and ends with its own commit.

### Task 6: Home and sign-in
The sign-in and "Loading…" states in `src/App.tsx`, `src/components/AddToCalendar.tsx`, `src/views/HomeView.tsx`, `src/components/InactiveAccount.tsx`, `src/views/{RegisterView,StopEmailsView}.tsx`
- [ ] Next session as a ticket. Notice board as cork with one paper; admin edit works in the same frame. Sign-in page with the sleep scene.
- [ ] The invite page and the "You're registered!" page (not in the POC) use the ticket and the framed box. Keep the Google Calendar button.
- [ ] Check: no session, load error, signed out, inactive account, a notice of 1000 characters.

### Task 7: Sessions list
`src/views/MySessionsView.tsx`, `src/components/{SessionMeta,SessionRules}.tsx`
- [ ] Tickets with the date stub. Keep: waitlist place, "Opens at", closed, open play, who is going, not paid, staff ⋯ menu. No scene here:
  `leaderboard-celebration.spec.ts:198` expects one `canvas` on `/sessions`.

### Task 8: Session page
`src/views/{SessionPlayerDetailView,PlayerView}.tsx`, `src/components/{BeforeGamesChecklist,PlayerCourtTabs,MatchBoard,PlayerScheduleHeader,TurnBanner,ReceiptUploadDialog,ReceiptViewerDialog,PaymentStatusLine}.tsx`
- [ ] Courts from above, with photos. Steps with square check boxes. `PixelBlocks` for games played (not for spots: the owner removed them on 2026-12-26).
- [ ] Keep every state: waitlist place, "Opens at", closed, open play, payment awaiting confirmation.
- [ ] The font has one weight (M4). A done step (`MatchBoard.tsx:423`), the winner (`:567`) and the next game (`:735`) must also show by color, icon or word.
- [ ] Check with the longest real names, a game with a split result, and one, two and three courts.

### Task 9: Leaderboard and results
`src/views/{LeaderboardView,TodayView}.tsx`, `src/components/{RankedBoard,RankDisc,SeasonSwitcher,LeaderboardStates,CelebrationCard,LeaderboardCelebration,GlyphIcon,ShareImageDialog,ShareLeaderboardDialog}.tsx`
- [ ] Podium scene above the tabs, folder tabs, framed list, round photos on all four tabs. **The Cheers and Awards rows have no photo today**: their data
  comes from the same profile read, so pass `avatarUrl`, `id` and `gender` through.
- [ ] Keep ties, the player's own row, the sweep, "nobody yet" and error states, and the link from a celebration to an award. The celebration card keeps a real
  `border-top`: four e2e tests measure it.
- [ ] Update `DESIGN.md`: the podium scene is a second animation that runs without a tap. It pauses off screen and is still with reduced motion.

### Task 10: Cheers
`src/components/{CheersPanel,CheersReminder,CheerLaterCard,NoCheersCard,ConfettiBurst}.tsx`
- [ ] Framed picker with the 7 cheer icons at 32 px. The gate, "Cheer later" and "No cheers" work as before.
- [ ] Hearts after the last cheer: no motion with reduced motion.

### Task 11: Gallery, profile and exercises
`src/views/{GalleryView,ProfileView,YearInReviewView,WarmupsView}.tsx`, `src/components/gallery/*`, `src/components/profile/*`, `src/components/{WarmupsCard,WarmupDose,ClipRecorder}.tsx`
- [ ] Photos in a paper frame, never pixelated. The owner's own photo keeps its thin dashed gold edge. Player card on My Profile.
- [ ] The photo viewer keeps its fixed look.

**Owner check 2:** all player screens on a phone, with real data.

---

## Phase 3: the admin screens

Look only, in four tasks with one commit each (H6). For all: `select.player-select` keeps its color scheme rule and swap colors.

### Task 12: Admin home and session forms
`src/views/AdminView.tsx`, `src/components/{EditSessionDialog,NewSessionsEmailBar,ShareSessionDialog,OfflineBackupButton,RegistrationURLCard,AnnouncerPhrasesCard}.tsx`
- [ ] Framed list, forms and menus. Keep each two-tap confirm.

### Task 13: Session page of the admin
`src/views/SessionView.tsx`, `src/components/{RosterPanel,CourtTabs,SubsPanel,PlayerListCard,PaymentExemptCard}.tsx`
- [ ] Check with 14 and 20 players at 360 px, as admin and as moderator.

### Task 14: Match generator and Start Session
`src/components/{MatchGeneratorPanel,StartSessionButton,ManualAllocationEditor,ManualBatchPickerDialog}.tsx`
- [ ] Keep the height rule (`lockedListMinHeight`, `[overflow-anchor:none]`), which stops an edit from starting a session.
- [ ] Run the double-tap check again: for each game, two fast taps on Save, and the session must not start.

### Task 15: Players, Inventory, Finance, Data and Settings
`src/views/{PlayersView,InventoryView,FinanceView,FinanceDetailView,DataView,SettingsView}.tsx`
- [ ] The Finance pages keep a real `<table>`: e2e tests need it.

---

## Phase 4: go live

### Task 16: Full check and go live
- [ ] Every route and role (signed out, player, moderator, admin) at 320, 360, 390 and 1280 px in the pixel skin: no sideways scroll, no cut text, no target
  under 44 px, no console error. Look at one picture for each role.
- [ ] Contrast sweep of all text, on the page pattern too.
- [ ] `npm run build`, `npm run test:unit`, `npx eslint .`, and the e2e tests that passed in Task 0, in both skins.
- [ ] Real phones: Chrome on Android and Firefox on Android (the owner's browser). iPhone: only if somebody has one.
- [ ] Page weight: the font adds about 12 KB. Report the change in the size of the JS and CSS.
- [ ] **The owner says go.** Not on a session day (A7).
- [ ] Set `data-skin="pixel"` in `index.html`. Update `DESIGN.md`: the pixel look is the standard. Use a new storage key, so that old test choices
  do not win (M6).
- [ ] To go back: set the word to `classic`, use a new storage key again, and push.

### Task 17: Remove the old look (after two sessions with no problem)
- [ ] **The owner says go.** Delete the classic half of the components in the Phase 2 list, the skin switch and the stored key. **Keep** the `.dark`
  block, `ThemeToggle` and `data-dark-theme` (M7), the values of the live board, Geist and lucide (the live board uses them).

## Checks for each task

1. `npm run build` and `npm run test:unit` pass. Report the counts.
2. `classic` is unchanged: take pictures of the changed screens before and after at 390 px and compare the pixels. The difference must be 0, except for clocks
   and the strip.
3. The changed screens in the pixel skin at 320, 360 and 390 px.
4. `git fetch` and `git status -sb` before the commit. Commit to `dev`. Push only when the owner asks.

## Not in this plan

- The live board, emails, the offline backup file, and the dark theme in pixel.
- The "Unlock Schedule" second tap (open question in `../handoff.md`).

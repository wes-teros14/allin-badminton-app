# Standard color palette

This is the standard palette of the app. Color samples: [visual/color-palette.html](visual/color-palette.html).

## Rules

- Use the token name in code, for example `bg-primary` or `text-success-ink`. Do not type a hex value on a screen.
- The app reads the values from `badminton-v2/src/index.css`. If you change a color there, change this file and the sample page too.
- Do not add a color without approval from the owner.
- Use the `-ink` tokens for text. The tokens without `-ink` are for fills and borders.
- Text needs a contrast of 4.5:1 or more on the page pattern, not only on the plain page color.
- Use red only for money that is owed, for errors, and for actions that delete something.

## Main tokens

The dark theme is off now (`data-dark-theme="off"` in `index.html`). Players see the light values.

| Token | Use | Light | Dark |
|---|---|---|---|
| `background` | Page | `#FAF7FB` | `#0F0A18` |
| `card` | Boxes and lists | `#FFFFFF` | `#1A1025` |
| `muted` | Soft fill | `#F1ECF6` | `#1E1230` |
| `border` | Lines and field edges | `#E7E0EC` | `#2D1A40` |
| `foreground` | Main text | `#1B1220` | `#FFFFFF` |
| `muted-foreground` | Second text | `#6B5F73` | `#B39DBB` |
| `primary` | Main buttons (white text) | `#6F3E87` | `#6F3E87` |
| `primary-ink` | Purple text and icons | `#6F3E87` | `#D8B4F0` |
| `primary-subtle` | Date tiles, active tab | `#EDE0F5` | `#2D1B42` |
| `success` | Green fill | `#22C55E` | `#22C55E` |
| `success-ink` | Green text (Paid) | `#12723A` | `#22C55E` |
| `destructive` | Red text (Unpaid, Delete) | `#B3252B` | `#F07A7E` |
| `destructive-fill` | Red buttons (white text) | `#B3252B` | `#B3252B` |
| `live` | Session or game in play | `#B83126` | `#FF6B5E` |
| `gold` | Medal and border | `#B87A00` | `#FFB200` |
| `gold-ink` | Gold text | `#8A5A00` | `#FFB200` |
| `rose` | Accent for session facts | `#A84767` | `#C0577A` |
| `court2` | Court 2 (Court 1 uses `primary`) | `#1F6F6B` | `#4FD1C5` |

`primary-hover` (`#8E24AA`) and `primary-pressed` (`#5A2E6E`) exist, but no screen uses them (checked 2026-12-24).

## Live board

The live board is always dark (`.live-board-dark`). It has its own values, so a change to the main tokens does not change it.

| Token | Value |
|---|---|
| `primary` | `#FEFE6A` |
| `background` | `#0F0A18` |
| `card` | `#1A1025` |
| `muted` | `#1E1230` |
| `border` | `#2D1A40` |
| `foreground` | `#FFFFFF` |
| `muted-foreground` | `#B39DBB` |
| `primary-ink` | `#D8B4F0` |
| `destructive` | `#DC595E` |
| `gold-ink` | `#FFB200` |

## Cheers (`src/lib/cheerTypes.ts`)

| Cheer | Value |
|---|---|
| Fierce Offense | `#E0574B` |
| Iron Defense | `#4C8DD6` |
| Smooth Technique | `#C77DD8` |
| Swift Movement | `#48B39B` |
| Good Sport | `#E8B33C` |
| Solid Effort | `#8A8FE0` |
| Great Teammate | `#E26B9A` |

## Medals on the leaderboard share image (`src/lib/leaderboardShareImage.ts`)

Gold `#FFB200`, silver `#B8B2C0`, bronze `#C98A55`.

## Permitted places with hex values

These places cannot read the tokens, or have a fixed look: emails (`functions/emails/content.ts`), share images, the offline backup file,
confetti, the photo viewer, pixel art and award icon tints. Use values from this file there when you can.

---
version: alpha
name: Badminton Tayo
description: Phone-first app for a badminton club. Purple brand, pixel art, ruled lists.
colors:
  background: "#FAF7FB"
  card: "#FFFFFF"
  muted: "#F1ECF6"
  border: "#E7E0EC"
  foreground: "#1B1220"
  muted-foreground: "#6B5F73"
  primary: "#6F3E87"
  primary-foreground: "#FFFFFF"
  primary-ink: "#6F3E87"
  primary-subtle: "#EDE0F5"
  success: "#22C55E"
  success-ink: "#12723A"
  destructive: "#B3252B"
  destructive-fill: "#B3252B"
  live: "#B83126"
  gold: "#B87A00"
  gold-ink: "#8A5A00"
  rose: "#A84767"
  court2: "#1F6F6B"
  dark:
    background: "#0F0A18"
    card: "#1A1025"
    muted: "#1E1230"
    border: "#2D1A40"
    foreground: "#FFFFFF"
    muted-foreground: "#B39DBB"
    primary: "#6F3E87"
    primary-foreground: "#FFFFFF"
    primary-ink: "#D8B4F0"
    primary-subtle: "#2D1B42"
    success: "#22C55E"
    success-ink: "#22C55E"
    destructive: "#F07A7E"
    destructive-fill: "#B3252B"
    live: "#FF6B5E"
    gold: "#FFB200"
    gold-ink: "#FFB200"
    rose: "#C0577A"
    court2: "#4FD1C5"
  live-board:
    background: "#0F0A18"
    card: "#1A1025"
    muted: "#1E1230"
    border: "#2D1A40"
    foreground: "#FFFFFF"
    muted-foreground: "#B39DBB"
    primary: "#FEFE6A"
    primary-foreground: "#0F0A18"
    primary-ink: "#D8B4F0"
    destructive: "#DC595E"
    gold-ink: "#FFB200"
  cheer:
    offense: "#E0574B"
    defense: "#4C8DD6"
    technique: "#C77DD8"
    movement: "#48B39B"
    good-sport: "#E8B33C"
    solid-effort: "#8A8FE0"
    great-teammate: "#E26B9A"
  share-medal:
    gold: "#FFB200"
    silver: "#B8B2C0"
    bronze: "#C98A55"
  art:
    fireball-01: "#29131A"
    fireball-02: "#DAAEA6"
    fireball-03: "#FFFFFF"
    fireball-04: "#FFEB6F"
    fireball-05: "#FFC355"
    fireball-06: "#FF8846"
    fireball-07: "#F4103C"
    fireball-08: "#C41E2D"
    fireball-09: "#572B39"
    fireball-10: "#68393D"
    fireball-11: "#A24A37"
    fireball-12: "#DF7B4D"
    fireball-13: "#4F30D9"
    fireball-14: "#0672F8"
    fireball-15: "#3AB3FF"
    fireball-16: "#85EAFF"
    fireball-17: "#77FF92"
    fireball-18: "#60D173"
    fireball-19: "#2E674D"
    fireball-20: "#054030"
    fireball-21: "#4E2A61"
    fireball-22: "#62168B"
    fireball-23: "#AD51C9"
    fireball-24: "#F296FF"
    fireball-25: "#7C4AF9"
    fireball-26: "#AB6AFF"
    fireball-27: "#FF5D9B"
    fireball-28: "#FF356B"
    fireball-29: "#D8DDE5"
    fireball-30: "#878EA1"
    fireball-31: "#4B5168"
    fireball-32: "#3F3B5F"
    club-purple-dark: "#6F3E87"
    club-purple: "#A672C6"
    club-purple-light: "#D8B4F0"
    club-gold: "#E0A020"
    club-gold-dark: "#A86E10"
typography:
  score: { fontFamily: Geist Variable, fontSize: 2.5rem, lineHeight: 1 }
  display: { fontFamily: Geist Variable, fontSize: 1.75rem, fontWeight: 650, lineHeight: 2.05rem, letterSpacing: -0.025em }
  title: { fontFamily: Geist Variable, fontSize: 1.375rem, fontWeight: 650, lineHeight: 1.75rem, letterSpacing: -0.02em }
  lead: { fontFamily: Geist Variable, fontSize: 1.0625rem, fontWeight: 650, lineHeight: 1.4rem }
  body: { fontFamily: Geist Variable, fontSize: 0.9375rem, lineHeight: 1.35rem }
  small: { fontFamily: Geist Variable, fontSize: 0.8125rem, lineHeight: 1.15rem }
  cap: { fontFamily: Geist Variable, fontSize: 0.75rem, lineHeight: 1rem }
rounded:
  sm: 6px
  md: 8px
  lg: 10px
  box: 14px
spacing:
  page: 20px
  row-gap: 14px
  touch-target: 44px
motion:
  press: { duration: 150ms, timingFunction: "cubic-bezier(0.23, 1, 0.32, 1)" }
  sheet-in: { duration: 320ms, timingFunction: "cubic-bezier(0.32, 0.72, 0, 1)" }
  sheet-out: { duration: 240ms, timingFunction: "cubic-bezier(0.32, 0.72, 0, 1)" }
components:
  button-primary: { backgroundColor: "{colors.primary}", textColor: "{colors.primary-foreground}", rounded: "{rounded.lg}", height: 44px }
  button-outline: { backgroundColor: "{colors.background}", textColor: "{colors.foreground}", rounded: "{rounded.lg}", height: 44px }
  button-confirm: { backgroundColor: "{colors.destructive-fill}", textColor: "{colors.primary-foreground}", rounded: "{rounded.lg}", height: 44px }
  list-box: { backgroundColor: "{colors.card}", textColor: "{colors.foreground}", rounded: "{rounded.box}" }
  date-tile: { backgroundColor: "{colors.primary-subtle}", textColor: "{colors.primary-ink}", rounded: "{rounded.lg}" }
---

# Badminton Tayo design standard

This file is the design standard of the app. Color samples: [docs/visual/color-palette.html](docs/visual/color-palette.html).

The app reads its values from `badminton-v2/src/index.css`. If you change a value, change `index.css`, this file and the sample page together.
In code, use the token name (`bg-primary`, `text-body`, `rounded-box`). Do not type a hex value or a pixel size on a screen.

## Overview

Players use the app on a phone, often at the court. A screen must be easy to read and to tap. The brand is purple, with the club's pixel art as
its character. Lists and lines hold the content, not many separate cards.

The light theme is on for everybody. The dark theme is off (`data-dark-theme="off"` in `index.html`), but its values stay correct. The live board
is always dark. It has its own values, so a change to the main colors does not change it.

## Colors

- `primary` is for main buttons. It carries white text. `primary-ink` is purple text and icons. `primary-subtle` is the date tile and active tab fill.
- Use the `-ink` tokens for text. `gold` and `success` are for fills and borders only.
- `destructive` is red text and `destructive-fill` is a red button. Red is only for money that is owed, errors, and actions that delete.
- `live` marks a session or a game in play. `rose` is the accent for session facts. Court 1 uses `primary` and Court 2 uses `court2`.
- `cheer` colors belong to one cheer each. Do not use them for other things.
- Text needs a contrast of 4.5:1 or more on the page pattern, not only on the plain page color.
- Do not add a color without approval from the owner.

### Art palette

Pixel art has its own palette: `art`, which is Fireball32 plus five club colors (owner, 2026-12-24). Use only these 37 colors in icons and other pixel
art. Do not use them for buttons, text or backgrounds: the interface keeps the main colors above.

**Pixel skin (on for everybody since 2026-12-26; `data-skin` in `index.html`):** the art colors are also permitted on buttons, frames, tabs and scenes, for outlines,
light edges and shading. Normal text and the main fill of a button keep the main colors. A text highlight on a dark fill can be yellow (`#FFEB6F`).
Do not use a color that is not in this file. The example is `badminton-v2/temporary_files/pixel-site-poc.html`.

- Ink is `#29131A`. Greys are `#4B5168`, `#878EA1`, `#D8DDE5` and white.
- Purple is `#4E2A61`, `#6F3E87`, `#A672C6`, `#D8B4F0`. Gold is `#A86E10`, `#E0A020`, `#FFC355`, `#FFEB6F`.
- Green is `#054030`, `#2E674D`, `#60D173`, `#77FF92`. Pink is `#FF356B`, `#FF5D9B`, `#F296FF`.
- The logo is the bunny with the racket (`src/assets/logo/`, `nav/home.png`). The browser tab and the emails show its face. Show the logo at 64 px or 128 px.

### Icon style

All pixel icons look like one family (owner, 2026-12-24). The Home bunny, the place bunnies and the racket on fire are the examples.

- Draw one full ink outline (`#29131A`), 1 px wide, on all sides. Do not use a grey or colored edge on the lit side.
- Use few, large shapes. Fill the canvas. Do not add small details that you cannot see at 32 px.
- The light comes from the top left. Use three or four shades for each material: light at the top left, dark at the bottom right.
- Eyes are ink with a white glint at the top left.
- Use ideas from badminton or the club bunny when they are clear: a shuttle tube for Inventory, two bunnies for Players.
- The place bunnies have no headband. The other bunnies in color have the purple and yellow headband, but not the two small ones in Players.
- Canvas: 32 x 32 px. Home is 64 x 64 px. The session facts are 16 x 16 px. The background is transparent.
- Before you save an icon, run `pixel check` and look at it at its real size in the light and dark themes.

The strip on Home uses the same art at the same pixel size as the Home icon. The podium on the Leaderboard is the second
scene. They are the only animations that run without a tap. It stops when it is off the screen,
and it is a still picture if the user asks for less motion.

Hex values are permitted only where tokens cannot be read or the look is fixed: emails, share images, the offline backup file, confetti, the photo
viewer, pixel art and award icon tints.

## Typography

One font: Geist. Seven sizes, from `cap` (12 px) to `score` (40 px). `display` is the page title, `lead` is a dialog title, `body` is normal text, and
`small` is second text. A section head is `small`, weight 600, in `muted-foreground`, in sentence case.

Use tabular figures for numbers that line up. Do not use a monospace font. Fields are 16 px on touch screens, so that iPhones do not zoom.

## Layout

- Design for 360 px and 390 px wide first. No page may scroll sideways.
- Each target for a finger is 44 px or more. Use the `touch:` variant to make a control larger, so the desktop size stays the same.
- Names and venues use more lines. Do not cut them off.
- Show one item at a time and let the user select it. Do not stack many sections on one page.
- Use `var(--safe-bottom)` for the bottom safe area. Do not use the raw `env()` value, because Firefox on Android moves it.

## Elevation & Depth

Surfaces are flat: a border and a fill, no shadow. Only items above the page have a shadow (menus, dialogs, sheets). Use one container level. Do not
put a card in a card.

## Shapes

`box` (14 px) is for lists and dialogs, `lg` (10 px) is for buttons, and `md` (8 px) is for fields and small controls. A full circle is for avatars,
medals and step numbers.

## Motion

A button gets a little smaller when pressed (`press`). Sheets use `sheet-in` and `sheet-out`. If the user asks for less motion, remove the movement.

## Voice & Content Strategy

- Write in ASD-STE100 Simplified Technical English: short sentences, common words, active voice.
- Use the same word for the same thing on each screen.
- Write "the admin", not a person's name.
- Do not add taglines or text that only decorates.
- An error says what is wrong and what to do. A failed load is an error, never an empty list.

## Components

- **Two-option choice:** a square two-part switch (`TwoPartSwitch`), such as "On | Off".
- **Confirm step:** a second tap on the same button, in red, such as "Confirm Start? (tap again)". It ends after 5 seconds.
- **List:** one bordered box with lines between the rows (`ListGroup`).
- **Row actions:** a ⋯ menu (`AdminMoreMenu`), not many buttons on each row.
- **Tabs:** an underline in `primary-ink`.
- **Session date:** a `DateTile`. **Medals:** a `RankDisc`. **Status:** colored text, with no dot and no pill.
- **Icons:** the 10 x 10 pixel icons for controls (`@/components/icons`; lucide in the classic skin). The club's 32 px pixel art is for navigation, cheers, awards and session facts. The owner
  selected each icon: ask before you change one. For sharp edges, show pixel art at 32 px or 64 px.
- **Page background:** the pixel pattern (`app-pattern`). A page wrapper must not have `bg-background`, because it hides the pattern.

## Do's and Don'ts

- Do read this file before any design work.
- Do show the owner a mockup in `temporary_files/` before you build a new screen.
- Do not use purple-to-pink gradients, glass effects or glows.
- Do not use pills as decoration.
- Do not use three equal cards with an icon on top.
- Do not use emoji as icons.
- Do not put an arrow on each link.

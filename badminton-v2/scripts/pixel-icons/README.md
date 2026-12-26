# Pixel icons

The scripts draw the pixel-art icons with [pixelcreator](https://pypi.org/project/pixelcreator/) (`py -m pixelcreator`), then build a POC page to compare the options.

## Sets

| Set | Generator | Sprites | Contents |
|---|---|---|---|
| v1 | `gen_v1.py` | `temporary_files/pixel-icons/` | First try: tab bar, admin menu, cheers, awards. Shaded style. Not used. |
| v2 | `gen_v2.py` | `temporary_files/pixel-icons-v2/` | Admin menu, cheers, awards. Flat, bright style that matches the kept tab-bar icons and rank discs. |
| v3 | `gen_v3.py` | `temporary_files/pixel-icons-v3/` | New ideas for Attendance Streak (court) and Win Streak (board with "WIN"). |
| **Live** | `build_fireball.py` | `badminton-v2/src/assets/` | All app icons except Home, in the art palette of `DESIGN.md` (Fireball32 + club, 2026-12-24). It takes the older icons from git and writes the new ones. **Caution: it overwrites the icons that replaced them on 2026-12-24 (almost all of them).** The PNG files in `src/assets` are the source now. Give it a different output folder. |

The style rules are in `DESIGN.md`, "Icon style". The owner selected each icon: ask before you change one.

## Picks (owner, 2026-12-21)

| Icon | Pick (v2) |
|---|---|
| Players | Two players |
| Inventory | Racket bag |
| Finance | Piggy bank |
| Data | Ledger book |
| Settings | Sliders |
| Fierce Offense | Racket smash |
| Iron Defense | Brick wall |
| Smooth Technique | Target |
| Swift Movement | Winged shoe |
| Good Sport | Smiley |
| Solid Effort | Dumbbell |
| Great Teammate | Heart |
| Most Sessions Joined | Punch card |
| Registration Early Bird | Bird, recoloured purple by hand on 2026-12-22: `variant` with 2=#6f3e87, 3=#a672c6, 4=#d8b4f0. The generator still draws it teal. |
| Against the Odds | Dice |
| Attendance Streak | Court with net (v3) |
| Win Streak | Whiteboard (v3) |

## Build a set

Run from `badminton-v2/`:

```
py scripts/pixel-icons/build.py v2
```

The script draws the sprites again and writes the POC page to `temporary_files/`.

## Rabbits in the strip on Home

`home-strip/build_rabbits.py` makes the frames in `src/assets/home-strip/` from the parts of the Home icon, and copies the hand edits from
`src/assets/nav/home.png`. If you edit the Home icon, run the script again. `home-strip/build_crowd.mjs` makes the crowd from `rabbit-faces.png`.

## Change an icon

1. Open the generator and find the icon in `ICONS`. Each idea is a list of shapes (`R` rect, `E` ellipse, `C` circle, `P` polygon, `S` stroke, `RING`) with a colour name from `COL`.
2. Edit the shapes. Coordinates are x (column) and y (row) on a 32 × 32 grid; (0, 0) is the top-left pixel.
3. Run the build again.
4. To edit one sprite by hand, use `py -m pixelcreator serve <file>.png` or any pixel editor. A hand edit is lost when you run the build again.

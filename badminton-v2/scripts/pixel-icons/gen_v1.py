"""Draw nav + leaderboard pixel icons (32x32, 3 concepts each) with pixelcreator."""
import json, math, subprocess, sys, base64, os
from pixelcreator import edit
from pixelcreator.regions import draw_regions, shape_cells
from pixelcreator.palettes import ramp, to_hex, parse_hex

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
ONLY = sys.argv[2].split(",") if len(sys.argv) > 2 else None

COL = {
    "purple": "#8E5BB5", "gold": "#E8B33C", "red": "#E0574B", "blue": "#4C8DD6", "teal": "#48B39B",
    "pink": "#E26B9A", "lilac": "#8A8FE0", "white": "#E6E1EC", "grey": "#9A95A3", "brown": "#A86B3C",
    "green": "#5DAA4F", "orange": "#F08A3C", "skin": "#E2A97E", "char": "#4A4352", "sky": "#7FB8EA",
    "brick": "#B5553C",
}
OUTLINE = "#1E1726"

# shape helpers
def R(x0, y0, x1, y1): return {"type": "rect", "box": [x0, y0, x1, y1]}
def E(x0, y0, x1, y1): return {"type": "ellipse", "box": [x0, y0, x1, y1]}
def C(cx, cy, r): return {"type": "circle", "center": [cx, cy], "r": r}
def P(*pts): return {"type": "poly", "points": [list(p) for p in pts]}
def S(*pts, w=1): return {"type": "stroke", "points": [list(p) for p in pts], "width": w}
def RING(x0, y0, x1, y1, w=2, part="all"): return {"type": "ring", "box": [x0, y0, x1, y1], "width": w, "part": part}
def star(cx, cy, ro, ri, rot=-90):
    pts = []
    for k in range(10):
        r = ro if k % 2 == 0 else ri
        a = math.radians(rot + k * 36)
        pts.append([round(cx + r * math.cos(a)), round(cy + r * math.sin(a))])
    return {"type": "poly", "points": pts}
def heart(cx, cy, s):
    r = round(6 * s)
    return [C(round(cx - 6 * s), round(cy - 3 * s), r), C(round(cx + 6 * s), round(cy - 3 * s), r),
            P((round(cx - 12.5 * s), round(cy - 1 * s)), (round(cx + 12.5 * s), round(cy - 1 * s)), (cx, round(cy + 14 * s)))]
def jersey(dx, dy, s=1.0):
    pts = [(9, 3), (13, 3), (16, 6), (19, 3), (23, 3), (29, 9), (25, 14), (23, 12), (23, 28), (9, 28), (9, 12), (7, 14), (3, 9)]
    return P(*[(round(dx + x * s), round(dy + y * s)) for x, y in pts])


def _rp(pt, ang, cx, cy, sc, tx, ty):
    a = math.radians(ang); x, y = pt[0] - cx, pt[1] - cy
    return [round(tx + sc * (x * math.cos(a) - y * math.sin(a))), round(ty + sc * (x * math.sin(a) + y * math.cos(a)))]
def rot(shape, ang, cx=16, cy=16, sc=1.0, tx=16, ty=16):
    t = shape["type"]
    if t == "ellipse":
        x0, y0, x1, y1 = shape["box"]
        shape = {"type": "circle", "center": [(x0 + x1) / 2, (y0 + y1) / 2], "r": (x1 - x0 + y1 - y0) / 4}
        t = "circle"
    if t == "circle":
        return {"type": "circle", "center": _rp(shape["center"], ang, cx, cy, sc, tx, ty), "r": max(1, round(shape["r"] * sc))}
    if t == "rect":
        x0, y0, x1, y1 = shape["box"]
        return {"type": "poly", "points": [_rp(q, ang, cx, cy, sc, tx, ty) for q in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]}
    out = dict(shape); out["points"] = [_rp(q, ang, cx, cy, sc, tx, ty) for q in shape["points"]]
    return out
def shuttle(band, ang=0, sc=1.0, tx=16, ty=16):
    """Upright shuttlecock: scalloped feather skirt flaring up from a band and a round cork."""
    tips = [(4, 3), (10, 2), (16, 2), (22, 2), (28, 3)]
    skirt = P((12, 21), (3, 5), (4, 3), (7, 6), (10, 2), (13, 5), (16, 2), (19, 5), (22, 2), (25, 6), (28, 3), (29, 5), (20, 21))
    ribs = [S((x, y + 2), (16 + (x - 16) // 3, 20)) for x, y in tips[1:-1]]
    regs = [G("white", skirt), INK(*ribs), G(band, R(11, 20, 20, 22)), G("white", E(11, 21, 20, 30), shine=True)]
    for r in regs:
        r["shapes"] = [rot(sh, ang, 16, 16, sc, tx, ty) for sh in r["shapes"]]
    return regs

# region helpers: (colour, shapes, opts)
def G(col, *shapes, **o): return {"col": col, "shapes": list(shapes), **o}
def INK(*shapes): return {"col": "ink", "shapes": list(shapes)}
def CLR(*shapes): return {"col": "clear", "shapes": list(shapes)}

FLAME = P((16, 2), (21, 8), (25, 14), (26, 20), (23, 26), (16, 30), (9, 26), (6, 20), (8, 13), (11, 16), (12, 9))
FLAME_IN = P((16, 14), (20, 20), (19, 25), (16, 27), (13, 25), (12, 20))
CAL = [G("white", R(4, 6, 27, 28)), G("red", R(4, 6, 27, 11)), G("grey", R(9, 3, 10, 8)), G("grey", R(21, 3, 22, 8))]
SHIELD = P((16, 2), (28, 6), (27, 17), (22, 25), (16, 29), (10, 25), (5, 17), (4, 6))
TICKET = lambda x0, y0, x1, y1, col: [G(col, R(x0, y0, x1, y1)), CLR(C(x0, (y0 + y1) // 2, 3), C(x1, (y0 + y1) // 2, 3))]
GEAR = [G("grey", C(16, 16, 10), R(14, 2, 17, 6), R(14, 26, 17, 30), R(2, 14, 6, 17), R(26, 14, 30, 17),
          P((5, 8), (8, 5), (12, 9), (9, 12)), P((24, 5), (27, 8), (23, 12), (20, 9)),
          P((5, 24), (8, 27), (12, 23), (9, 20)), P((27, 24), (24, 27), (20, 23), (23, 20)), shine=True),
        CLR(C(16, 16, 4))]

ICONS = [
  # ---------- bottom tab bar ----------
  ("nav", "Sessions", "CalendarDays", [
    ("Shuttlecock", shuttle("purple")),
    ("Calendar page", CAL + [G("purple", P((12, 14), (20, 14), (18, 21), (14, 21))), G("gold", C(16, 23, 2))]),
    ("Ticket", TICKET(3, 9, 28, 23, "gold") + [INK(*[R(10, y, 10, y) for y in range(11, 23, 2)]), G("red", star(19, 16, 5, 2))]),
  ]),
  ("nav", "Leaderboard", "Trophy", [
    ("Podium", [G("gold", R(11, 12, 20, 28)), G("grey", R(3, 18, 11, 28)), G("brown", R(20, 21, 28, 28)), G("gold", star(16, 6, 5, 2), shine=True),
                INK(R(15, 15, 16, 21)), ]),
    ("Crown", [G("gold", P((4, 10), (10, 17), (16, 6), (22, 17), (28, 10), (26, 25), (6, 25)), shine=True),
               G("gold", C(4, 9, 2), C(16, 5, 2), C(28, 9, 2)), G("orange", R(6, 21, 26, 25)),
               G("red", C(16, 23, 2)), G("blue", R(9, 22, 11, 24), R(21, 22, 23, 24))]),
    ("Medal", [G("blue", P((7, 2), (14, 2), (19, 14), (12, 14))), G("red", P((25, 2), (18, 2), (13, 14), (20, 14))),
               G("gold", C(16, 21, 8), shine=True), G("orange", star(16, 21, 5, 2))]),
  ]),
  ("nav", "Gallery", "Images", [
    ("Instant photo", [G("white", R(4, 3, 27, 28)), G("sky", R(7, 6, 24, 20)), G("green", P((7, 20), (12, 13), (17, 18), (20, 15), (24, 20))), G("gold", C(19, 10, 2))]),
    ("Film strip", [G("char", R(3, 4, 28, 27)), CLR(*[R(5 + 5 * k, 6, 7 + 5 * k, 7) for k in range(5)], *[R(5 + 5 * k, 24, 7 + 5 * k, 25) for k in range(5)]),
                    G("sky", R(6, 10, 15, 21)), G("purple", R(17, 10, 26, 21))]),
    ("Retro camera", [G("char", R(3, 10, 28, 26)), G("grey", R(5, 7, 11, 10)), G("grey", C(16, 18, 7)), G("blue", C(16, 18, 4), shine=True), G("white", R(22, 12, 25, 14))]),
  ]),
  ("nav", "Profile", "UserRound", [
    ("Player face", [G("purple", P((5, 31), (7, 26), (12, 24), (20, 24), (25, 26), (27, 31))), G("brown", E(6, 3, 26, 16)), G("skin", E(8, 7, 24, 24)),
                     G("red", R(7, 9, 25, 11)), INK(R(12, 15, 12, 17), R(19, 15, 19, 17))]),
    ("Jersey", [G("purple", jersey(0, 0), shine=True), G("white", S((13, 13), (19, 13), (15, 23), w=2))]),
    ("Player card", [G("white", R(2, 7, 29, 25)), G("gold", R(2, 7, 29, 9)), G("purple", R(5, 12, 13, 22)), G("skin", C(9, 15, 2)),
                     G("grey", R(16, 13, 26, 14), R(16, 17, 24, 18), R(16, 21, 22, 22))]),
  ]),
  ("nav", "Admin", "Shield", [
    ("Whistle", [G("red", S((6, 13), (8, 5), (14, 3), w=2)), G("grey", R(14, 12, 29, 18)), G("grey", C(12, 20, 8), shine=True), INK(R(24, 12, 26, 14))]),
    ("Clipboard", [G("brown", R(5, 4, 26, 29)), G("white", R(8, 8, 23, 27)), G("grey", R(11, 2, 20, 7)),
                   INK(S((10, 13), (12, 15), (15, 11)), S((10, 20), (12, 22), (15, 18))), G("grey", R(17, 13, 21, 13), R(17, 20, 21, 20))]),
    ("Key", [G("gold", C(9, 10, 7), shine=True), CLR(C(9, 10, 2)), G("gold", S((13, 14), (27, 28), w=3), S((22, 23), (19, 26), w=2), S((26, 27), (23, 30), w=2))]),
  ]),
  # ---------- admin menu ----------
  ("admin", "Players", "Users", [
    ("Two players", [G("teal", P((13, 27), (14, 20), (17, 17), (26, 17), (29, 20), (29, 27))), G("skin", C(21, 10, 5)),
                     G("purple", P((2, 30), (3, 23), (7, 19), (16, 19), (20, 23), (21, 30))), G("skin", C(11, 12, 6))]),
    ("Two jerseys", [G("teal", jersey(10, 1, 0.68)), G("purple", jersey(-1, 7, 0.75), shine=True)]),
    ("Name tags", [G("teal", R(9, 3, 29, 15)), G("gold", R(6, 9, 26, 21)), G("purple", R(3, 15, 23, 27)), G("white", R(6, 19, 17, 20), R(6, 23, 13, 23))]),
  ]),
  ("admin", "Inventory", "Package", [
    ("Shuttle tube", [G("blue", R(10, 6, 21, 29), shine=True), G("white", R(9, 3, 22, 7)), G("white", R(10, 14, 21, 21)), G("purple", P((13, 15), (18, 15), (17, 19), (14, 19)))]),
    ("Crate", [G("brown", R(3, 7, 28, 28), shine=True), G("brown", R(2, 5, 29, 8)), INK(S((3, 14), (28, 14)), S((3, 21), (28, 21)), S((4, 9), (27, 27)))]),
    ("Racket bag", [G("grey", RING(10, 3, 21, 16, 2, "back")), G("red", P((3, 14), (6, 11), (25, 11), (28, 14), (28, 24), (25, 27), (6, 27), (3, 24)), shine=True),
                    INK(S((6, 16), (25, 16))), G("gold", R(14, 15, 17, 17))]),
  ]),
  ("admin", "Finance", "Wallet", [
    ("Coin stack", [G("gold", E(6, 22, 25, 28)), G("gold", E(6, 18, 25, 24)), G("gold", E(6, 14, 25, 20)), G("gold", E(6, 10, 25, 16), shine=True)]),
    ("Peso bill", [G("green", R(2, 8, 29, 24)), G("white", C(16, 16, 5)), INK(S((15, 13), (15, 19)), S((15, 13), (18, 13), (18, 16), (15, 16)), S((13, 14), (19, 14))),
                   G("white", R(4, 10, 5, 11), R(26, 21, 27, 22))]),
    ("Piggy bank", [G("gold", C(16, 5, 3)), G("pink", P((9, 9), (12, 4), (15, 9))), G("pink", R(8, 22, 11, 28), R(20, 22, 23, 28)), G("pink", E(4, 9, 27, 26), shine=True),
                    G("pink", E(24, 13, 30, 19)), INK(R(13, 10, 18, 11), R(21, 13, 21, 14), R(27, 15, 27, 16))]),
  ]),
  ("admin", "Data", "Database", [
    ("Bar chart", [G("blue", R(5, 18, 10, 28)), G("teal", R(13, 11, 18, 28)), G("purple", R(21, 5, 26, 28)), INK(S((3, 29), (28, 29)))]),
    ("Floppy disk", [G("blue", R(3, 3, 28, 28)), G("grey", R(9, 3, 22, 11)), INK(R(17, 5, 19, 9)), G("white", R(7, 16, 24, 28)), G("grey", R(10, 19, 21, 19), R(10, 23, 21, 23))]),
    ("Ledger book", [G("red", R(5, 3, 26, 28), shine=True), G("brown", R(5, 3, 8, 28)), G("gold", R(5, 8, 26, 9), R(5, 22, 26, 23)), G("white", R(13, 12, 22, 18))]),
  ]),
  ("admin", "Settings", "Settings", [
    ("Gear", GEAR),
    ("Wrench", [G("grey", S((8, 24), (21, 11), w=4), C(23, 9, 6), C(7, 25, 3), shine=True), CLR(P((22, 0), (31, 0), (31, 9), (26, 9), (23, 6)), C(7, 25, 1))]),
    ("Sliders", [G("grey", R(7, 3, 8, 28), R(15, 3, 16, 28), R(23, 3, 24, 28), flat=True),
                 G("purple", R(3, 7, 12, 12)), G("gold", R(11, 18, 20, 23)), G("teal", R(19, 11, 28, 16))]),
  ]),
  # ---------- leaderboard: cheers ----------
  ("cheer", "Fierce Offense", "Swords", [
    ("Racket smash", [G("char", S((13, 18), (6, 27), w=3)), G("white", E(12, 4, 25, 17)), INK(S((15, 5), (15, 16)), S((19, 4), (19, 17)), S((22, 6), (22, 15)), S((13, 9), (24, 9)), S((13, 13), (24, 13))),
                      G("red", RING(10, 2, 27, 19, 2)), G("red", S((2, 7), (7, 7)), S((2, 11), (6, 11)), S((3, 15), (6, 15)))]),
    ("Crossed swords", [G("grey", S((5, 5), (23, 23), w=3), S((26, 5), (8, 23), w=3), shine=True), G("gold", S((19, 26), (26, 19), w=2), S((5, 19), (12, 26), w=2)),
                        G("red", S((24, 24), (28, 28), w=2), S((7, 24), (3, 28), w=2))]),
    ("Fast shuttle", [G("red", S((2, 9), (7, 14)), S((6, 4), (11, 9)), S((1, 15), (4, 18)), S((12, 1), (15, 4)), flat=True, nool=True)]
                     + shuttle("red", ang=-45, sc=0.82, tx=19, ty=18)),
  ]),
  ("cheer", "Iron Defense", "Shield", [
    ("Shield", [G("blue", SHIELD, shine=True), G("white", R(15, 7, 17, 24), R(9, 12, 23, 14))]),
    ("Brick wall", [G("grey", R(3, 4, 28, 27)), G("brick", R(4, 5, 14, 9), R(16, 5, 27, 9), R(4, 11, 8, 15), R(10, 11, 20, 15), R(22, 11, 27, 15),
                                                   R(4, 17, 14, 21), R(16, 17, 27, 21), R(4, 23, 8, 26), R(10, 23, 20, 26), R(22, 23, 27, 26))]),
    ("Helmet", [G("blue", E(4, 4, 27, 30), shine=True), CLR(R(0, 27, 31, 31)), G("char", R(7, 14, 24, 18)), G("red", S((16, 1), (16, 11), w=3))]),
  ]),
  ("cheer", "Smooth Technique", "Target", [
    ("Target", [G("white", C(15, 17, 13)), G("purple", C(15, 17, 10)), G("white", C(15, 17, 7)), G("purple", C(15, 17, 4)), G("white", C(15, 17, 1)),
                INK(S((16, 16), (28, 4))), G("gold", P((26, 2), (30, 1), (29, 5)))]),
    ("Gem", [G("purple", P((8, 5), (24, 5), (29, 12), (16, 28), (3, 12)), shine=True), INK(S((3, 12), (29, 12)), S((11, 5), (9, 12), (16, 28)), S((21, 5), (23, 12), (16, 28)))]),
    ("Feather", [G("purple", P((27, 2), (29, 5), (21, 17), (11, 25), (6, 26), (7, 21), (16, 10)), shine=True), INK(S((27, 4), (4, 29)))]),
  ]),
  ("cheer", "Swift Movement", "Wind", [
    ("Sneaker", [G("teal", P((3, 24), (3, 16), (9, 14), (12, 9), (17, 9), (19, 16), (28, 19), (29, 24)), shine=True), G("white", R(2, 24, 29, 27)),
                 INK(S((12, 12), (15, 12)), S((13, 15), (16, 15))), G("white", S((8, 20), (22, 21)))]),
    ("Wind", [G("teal", S((3, 10), (20, 10), (24, 8), (24, 5), (21, 4), (19, 6), w=3), S((3, 17), (24, 17), (28, 19), (28, 22), (25, 24), (23, 22), w=3), S((3, 24), (13, 24), w=3), flat=True)]),
    ("Winged shoe", [G("white", P((15, 12), (16, 20), (12, 21), (5, 20), (8, 18), (2, 16), (6, 14), (1, 10), (5, 9), (2, 5), (8, 7), (13, 10)), shine=True),
                     INK(S((14, 17), (8, 17)), S((14, 14), (6, 12))),
                     G("teal", P((8, 29), (8, 19), (13, 17), (16, 13), (21, 13), (23, 19), (30, 22), (30, 29)), shine=True), G("white", R(7, 28, 30, 30)),
                     INK(S((17, 16), (20, 16)), S((17, 19), (20, 19)))]),
  ]),
  ("cheer", "Good Sport", "Handshake", [
    ("Thumbs up", [G("gold", R(3, 15, 8, 28)), G("skin", P((10, 15), (12, 4), (16, 3), (17, 15))), G("skin", R(8, 14, 23, 28), shine=True),
                   INK(S((14, 19), (23, 19)), S((14, 23), (23, 23)))]),
    ("Handshake", [G("blue", R(1, 8, 8, 18)), G("gold", R(24, 14, 31, 24)), G("skin", E(7, 9, 25, 23), shine=True),
                   INK(S((11, 14), (14, 17)), S((14, 12), (18, 16)), S((18, 11), (21, 14)))]),
    ("Smiley", [G("gold", C(16, 16, 13), shine=True), INK(R(11, 10, 12, 14), R(19, 10, 20, 14), S((9, 19), (12, 22), (19, 22), (22, 19)))]),
  ]),
  ("cheer", "Solid Effort", "BicepsFlexed", [
    ("Flexed arm", [G("skin", P((6, 29), (4, 25), (8, 21), (27, 21), (27, 29))), G("lilac", R(25, 19, 31, 30)),
                    G("skin", P((4, 25), (4, 12), (11, 11), (12, 20), (10, 25))),
                    G("skin", E(11, 13, 24, 25), shine=True),
                    G("skin", E(3, 2, 13, 12), shine=True), INK(S((5, 8), (11, 8)), S((10, 23), (12, 26)))]),
    ("Sweat drop", [G("lilac", P((16, 2), (23, 16), (9, 16)), C(16, 21, 8)), G("white", S((13, 10), (12, 13), (11, 16), (11, 19)), flat=True, nool=True)]),
    ("Dumbbell", [G("grey", S((8, 16), (24, 16), w=2)), G("lilac", R(4, 8, 9, 24), R(23, 8, 28, 24), shine=True), G("lilac", R(1, 11, 4, 21), R(28, 11, 31, 21))]),
  ]),
  ("cheer", "Great Teammate", "HeartHandshake", [
    ("Heart", [G("pink", *heart(16, 14, 1.0), shine=True)]),
    ("Two hearts", [G("lilac", *heart(21, 11, 0.6)), G("pink", *heart(13, 17, 0.8), shine=True)]),
    ("Linked rings", [G("lilac", RING(12, 8, 29, 25, 3)), G("pink", RING(2, 8, 19, 25, 3)), G("lilac", RING(12, 8, 29, 25, 3, "front"))]),
  ]),
  # ---------- leaderboard: awards ----------
  ("award", "Most Sessions Joined", "CalendarCheck", [
    ("Calendar tick", CAL + [G("green", S((9, 19), (13, 23), (22, 14), w=3), flat=True)]),
    ("Ticket stack", TICKET(6, 3, 29, 15, "purple") + TICKET(2, 13, 25, 27, "gold") + [G("red", star(14, 20, 4, 2))]),
    ("Punch card", [G("white", R(3, 5, 28, 27)), G("purple", R(3, 5, 28, 9)),
                    CLR(*[C(8 + 5 * c, 14 + 6 * r, 1) for r in range(2) for c in range(4)][:6]),
                    G("grey", *[C(8 + 5 * c, 14 + 6 * r, 1) for r in range(2) for c in range(4)][6:])]),
  ]),
  ("award", "Attendance Streak", "Flame", [
    ("Flame", [G("red", FLAME, shine=True), G("gold", FLAME_IN)]),
    ("Chain", [G("grey", RING(2, 10, 13, 21, 3)), G("grey", RING(18, 10, 29, 21, 3)), G("gold", RING(10, 10, 21, 21, 3))]),
    ("Campfire", [G("red", P((16, 2), (21, 9), (23, 15), (21, 20), (11, 20), (9, 15), (11, 9)), shine=True), G("gold", P((16, 10), (19, 15), (17, 20), (15, 20), (13, 15))),
                  G("brown", S((5, 28), (26, 21), w=4), S((5, 21), (26, 28), w=4))]),
  ]),
  ("award", "Registration Early Bird", "Bird", [
    ("Bird", [G("teal", P((7, 16), (2, 12), (3, 19))), G("teal", E(6, 10, 24, 24), C(21, 9, 5), shine=True), G("gold", P((25, 7), (30, 10), (25, 11))),
              G("white", P((9, 15), (18, 15), (14, 21))), INK(R(22, 7, 22, 8)), G("gold", S((13, 24), (12, 28)), S((17, 24), (17, 28)))]),
    ("Sunrise", [G("gold", C(16, 22, 9), shine=True), CLR(R(0, 23, 31, 31)), G("purple", R(2, 23, 29, 25)), G("purple", R(7, 28, 24, 28)),
                 G("gold", S((16, 4), (16, 9), w=2), S((5, 9), (8, 12), w=2), S((27, 9), (24, 12), w=2), S((2, 18), (4, 18), w=2), S((27, 18), (29, 18), w=2))]),
    ("Alarm clock", [G("gold", C(7, 6, 4), C(25, 6, 4)), G("char", S((9, 26), (6, 30), w=2), S((23, 26), (26, 30), w=2)), G("red", C(16, 17, 11), shine=True),
                     G("white", C(16, 17, 8)), INK(S((16, 17), (16, 11)), S((16, 17), (20, 19)))]),
  ]),
  ("award", "Win Streak", "Zap", [
    ("Lightning", [G("gold", P((19, 2), (6, 18), (15, 18), (12, 30), (26, 12), (17, 12), (21, 2)), shine=True)]),
    ("Rocket", [G("gold", P((12, 23), (20, 23), (16, 31))), G("red", P((11, 16), (6, 24), (11, 22)), P((21, 16), (26, 24), (21, 22))),
                G("white", P((16, 2), (21, 9), (21, 22), (11, 22), (11, 9)), shine=True), G("red", P((16, 2), (21, 9), (11, 9))), G("blue", C(16, 14, 3))]),
    ("Three stars", [G("gold", star(6, 18, 5, 2), star(26, 18, 5, 2)), G("gold", star(16, 14, 8, 4), shine=True)]),
  ]),
  ("award", "Against the Odds", "Dices", [
    ("Dice", [G("white", R(13, 3, 28, 18)), INK(R(16, 6, 17, 7), R(24, 14, 25, 15)), G("white", R(3, 13, 18, 28), shine=True),
              INK(R(6, 16, 7, 17), R(10, 20, 11, 21), R(14, 24, 15, 25))]),
    ("Slingshot", [G("brown", S((16, 29), (16, 17), w=3), S((16, 18), (8, 6), w=3), S((16, 18), (24, 6), w=3)), G("red", S((8, 6), (16, 11), (24, 6))), G("grey", C(16, 11, 2))]),
    ("Clover", [G("green", S((16, 16), (24, 29), w=2)), G("green", C(11, 11, 5), C(21, 11, 5), C(11, 21, 5), C(21, 21, 5), shine=True)]),
  ]),
]

def build(path, regions):
    cols = []
    for r in regions:
        if r["col"] not in ("ink", "clear") and r["col"] not in cols:
            cols.append(r["col"])
    pal = [OUTLINE]
    idx = {}
    for c in cols:
        idx[c] = list(range(len(pal) + 1, len(pal) + 5))
        pal += [to_hex(x) for x in ramp(parse_hex(COL[c]), 4, 20, 0.22)]
    subprocess.run([sys.executable, "-m", "pixelcreator", "new", path, "32", "32", "--palette", ",".join(pal), "--force"], check=True, capture_output=True)
    spec = {"light": "top-left", "outline": "selective", "outline_index": 1, "regions": []}
    clears = []
    for r in regions:
        if r["col"] == "clear":
            clears.append(r)
            continue
        reg = {"shapes": r["shapes"]}
        if r["col"] == "ink":
            reg.update(ramp=[1], flat=True, outline=False)
        else:
            reg["ramp"] = idx[r["col"]]
            if r.get("shine"): reg["shine"] = True
            if r.get("flat"): reg["flat"] = True
            if r.get("nool"): reg["outline"] = False
        spec["regions"].append(reg)
    with edit(path, "icon", quiet=True) as s:
        draw_regions(s, spec)
        for r in clears:
            for sh in r["shapes"]:
                for (x, y) in shape_cells(sh):
                    if s.inside(x, y): s.set(x, y, 0)

data = []
for group, label, lucide, concepts in ICONS:
    slug = label.lower().replace(" ", "-")
    if ONLY and slug not in ONLY: continue
    item = {"group": group, "label": label, "lucide": lucide, "variants": []}
    for k, (name, regs) in enumerate(concepts):
        p = os.path.join(OUT, f"{slug}-{k + 1}.png")
        build(p, regs)
        item["variants"].append({"name": name, "file": os.path.basename(p), "png": base64.b64encode(open(p, "rb").read()).decode()})
    data.append(item)
json.dump(data, open(os.path.join(OUT, "icons.json"), "w"))
print("ok", sum(len(d["variants"]) for d in data), "sprites")

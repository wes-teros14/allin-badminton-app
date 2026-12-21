"""Admin-menu, cheer and award pixel icons (32x32, 3 concepts each), flat style matched to the
app's RankDisc medals: base + shadow tone, medal ink outline, no gloss. Drawn with pixelcreator."""
import json, math, subprocess, sys, base64, os
from pixelcreator import edit
from pixelcreator.regions import draw_regions, shape_cells
from pixelcreator.palettes import ramp, to_hex, parse_hex

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

INK_HEX = "#1B1220"  # RankDisc number ink
COL = {
    "gold": "#FFC233", "silver": "#CFC9D8", "bronze": "#E39A5C", "purple": "#A66BD6", "white": "#F7F4FA",
    "red": "#FF5A4E", "blue": "#4FA3FF", "teal": "#3FD0A8", "pink": "#FF6FA8", "lilac": "#8F96FF",
    "skin": "#F2B68A", "brown": "#C07A3E", "green": "#5CCB4F", "char": "#5E5670", "orange": "#FF8A3C",
    "sky": "#8CCBFF", "brick": "#D0603F",
}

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
        c = _rp(shape["center"], ang, cx, cy, sc, tx, ty)
        return {"type": "circle", "center": c, "r": max(1, round(shape["r"] * sc))}
    if t == "rect":
        x0, y0, x1, y1 = shape["box"]
        return {"type": "poly", "points": [_rp(q, ang, cx, cy, sc, tx, ty) for q in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]}
    out = dict(shape); out["points"] = [_rp(q, ang, cx, cy, sc, tx, ty) for q in shape["points"]]
    return out

def G(col, *shapes, **o): return {"col": col, "shapes": list(shapes), **o}
def INK(*shapes): return {"col": "ink", "shapes": list(shapes)}
def CLR(*shapes): return {"col": "clear", "shapes": list(shapes)}

def shuttle(band, ang=0, sc=1.0, tx=16, ty=16):
    skirt = P((12, 21), (4, 5), (4, 3), (7, 6), (10, 2), (13, 5), (16, 2), (19, 5), (22, 2), (25, 6), (28, 3), (28, 5), (20, 21))
    ribs = [S((x, 5), (16 + (x - 16) // 3, 20)) for x in (10, 16, 22)]
    regs = [G("white", skirt), INK(*ribs), G(band, R(11, 20, 20, 22)), G("white", E(11, 21, 20, 30))]
    for r in regs:
        r["shapes"] = [rot(sh, ang, 16, 16, sc, tx, ty) for sh in r["shapes"]]
    return regs
def jersey(dx, dy, s=1.0):
    pts = [(9, 3), (13, 3), (16, 6), (19, 3), (23, 3), (29, 9), (25, 13), (23, 11), (23, 28), (9, 28), (9, 11), (7, 13), (3, 9)]
    return P(*[(round(dx + x * s), round(dy + y * s)) for x, y in pts])
def heart(cx, cy, s):
    r = round(6 * s)
    return [C(round(cx - 6 * s), round(cy - 3 * s), r), C(round(cx + 6 * s), round(cy - 3 * s), r),
            P((round(cx - 12 * s), round(cy - 1 * s)), (round(cx + 12 * s), round(cy - 1 * s)), (cx, round(cy + 11 * s)))]

CAL = [G("white", R(4, 6, 27, 28)), G("gold", R(4, 6, 27, 11)), G("silver", R(9, 3, 10, 8), R(21, 3, 22, 8))]
FLAME = P((16, 2), (20, 8), (24, 14), (25, 20), (22, 26), (16, 29), (10, 26), (7, 20), (8, 14), (11, 17), (12, 9))
FLAME_IN = P((16, 14), (19, 19), (19, 24), (16, 27), (13, 24), (13, 19))
SYM = {"sym": True}

ICONS = [
  # ---------- admin menu ----------
  ("admin", "Players", "Users", [
    ("Two players", [G("silver", P((13, 27), (14, 20), (17, 17), (26, 17), (29, 20), (29, 27))), G("skin", C(21, 10, 5)),
                     G("purple", P((2, 30), (3, 23), (7, 19), (16, 19), (20, 23), (21, 30))), G("skin", C(11, 12, 6))]),
    ("Two jerseys", [G("silver", jersey(10, 1, 0.68)), G("purple", jersey(-1, 7, 0.75))]),
    ("Team list", [G("bronze", R(5, 3, 26, 29)), G("white", R(8, 7, 23, 27)), G("silver", R(12, 1, 19, 6)),
                   G("purple", C(12, 12, 2)), G("teal", C(12, 19, 2)), INK(R(16, 12, 21, 12), R(16, 19, 21, 19), R(11, 24, 21, 24))]),
  ]),
  ("admin", "Inventory", "Package", [
    ("Shuttle tube", [G("white", P((11, 12), (8, 3), (23, 3), (20, 12))), INK(S((12, 4), (13, 11)), S((16, 4), (16, 11)), S((20, 4), (19, 11))),
                      G("purple", R(10, 13, 21, 29)), G("silver", R(9, 12, 22, 14)), G("white", R(12, 18, 19, 23))]),
    ("Crate", [G("bronze", R(3, 7, 28, 28)), G("bronze", R(2, 5, 29, 8)), INK(S((3, 14), (28, 14)), S((3, 21), (28, 21)), S((5, 9), (24, 28)))]),
    ("Racket bag", [G("silver", RING(10, 4, 21, 18, 3, "back")), G("purple", P((3, 14), (6, 11), (25, 11), (28, 14), (28, 24), (25, 27), (6, 27), (3, 24))),
                    INK(S((6, 16), (25, 16))), G("gold", R(14, 15, 17, 17))]),
  ]),
  ("admin", "Finance", "Wallet", [
    ("Coin stack", [G("gold", E(6, 22, 25, 28)), G("gold", E(6, 18, 25, 24)), G("gold", E(6, 14, 25, 20)), G("gold", E(6, 10, 25, 16)), INK(R(14, 12, 17, 13))]),
    ("Peso bill", [G("green", R(2, 8, 29, 24)), G("white", C(16, 16, 5)), INK(S((15, 13), (15, 19)), S((15, 13), (18, 13), (18, 16), (15, 16)), S((13, 14), (19, 14))),
                   G("white", R(4, 10, 5, 11), R(26, 21, 27, 22))]),
    ("Piggy bank", [G("gold", C(16, 5, 3)), G("pink", P((9, 10), (12, 4), (15, 10))), G("pink", R(8, 22, 11, 28), R(20, 22, 23, 28)), G("pink", E(4, 9, 27, 26)),
                    G("pink", E(24, 13, 30, 19)), INK(R(13, 10, 18, 11), R(21, 13, 21, 14), R(27, 15, 27, 16))]),
  ]),
  ("admin", "Data", "Database", [
    ("Bar chart", [G("bronze", R(4, 19, 10, 28)), G("silver", R(13, 12, 19, 28)), G("gold", R(22, 5, 28, 28)), INK(S((2, 29), (29, 29)))]),
    ("Floppy disk", [G("purple", R(3, 3, 28, 28)), G("silver", R(9, 3, 22, 11)), INK(R(17, 5, 19, 9)), G("white", R(7, 16, 24, 28)), INK(R(10, 19, 21, 19), R(10, 23, 21, 23))]),
    ("Ledger book", [G("purple", R(5, 3, 26, 28)), G("bronze", R(5, 3, 8, 28)), G("gold", R(5, 8, 26, 9), R(5, 22, 26, 23)), G("white", R(13, 12, 22, 18))]),
  ]),
  ("admin", "Settings", "Settings", [
    ("Gear", [G("silver", C(16, 16, 10), R(14, 2, 17, 6), R(14, 26, 17, 30), R(2, 14, 6, 17), R(26, 14, 30, 17),
                P((5, 8), (8, 5), (12, 9), (9, 12)), P((24, 5), (27, 8), (23, 12), (20, 9)),
                P((5, 24), (8, 27), (12, 23), (9, 20)), P((27, 24), (24, 27), (20, 23), (23, 20))), CLR(C(16, 16, 4))]),
    ("Wrench", [G("silver", S((8, 24), (21, 11), w=4), C(23, 9, 6), C(7, 25, 3)), CLR(P((22, 0), (31, 0), (31, 9), (26, 9), (23, 6)), C(7, 25, 1))]),
    ("Sliders", [G("silver", R(7, 3, 8, 28), R(15, 3, 16, 28), R(23, 3, 24, 28), flat=True),
                 G("purple", R(3, 7, 12, 12)), G("gold", R(11, 18, 20, 23)), G("teal", R(19, 11, 28, 16))]),
  ]),
  # ---------- leaderboard: cheers ----------
  ("cheer", "Fierce Offense", "Swords", [
    ("Racket smash", [G("char", S((13, 18), (6, 25), w=3)), G("white", E(12, 4, 25, 17)), INK(S((15, 5), (15, 16)), S((19, 4), (19, 17)), S((22, 6), (22, 15)), S((13, 9), (24, 9)), S((13, 13), (24, 13))),
                      G("red", RING(10, 2, 27, 19, 2), flat=True, nool=True), G("red", S((2, 7), (7, 7)), S((2, 11), (6, 11)), S((3, 15), (6, 15)), flat=True, nool=True)]),
    ("Crossed swords", [G("silver", S((5, 5), (23, 23), w=3), S((26, 5), (8, 23), w=3)), G("gold", S((19, 27), (27, 19), w=2), S((4, 19), (12, 27), w=2)),
                        G("red", S((24, 24), (28, 28), w=2), S((7, 24), (3, 28), w=2))]),
    ("Fast shuttle", [G("red", S((2, 9), (7, 14)), S((6, 4), (11, 9)), S((1, 15), (4, 18)), S((12, 1), (15, 4)), flat=True, nool=True)]
                     + shuttle("red", ang=-45, sc=0.82, tx=19, ty=18)),
  ]),
  ("cheer", "Iron Defense", "Shield", [
    ("Shield", [G("blue", P((15, 2), (16, 2), (26, 7), (26, 16), (16, 26), (15, 26), (5, 16), (5, 7))), G("white", R(14, 7, 17, 21), R(9, 11, 22, 14))], SYM),
    ("Brick wall", [G("silver", R(3, 4, 28, 27), flat=True), G("brick", R(4, 5, 14, 9), R(16, 5, 27, 9), R(4, 11, 8, 15), R(10, 11, 20, 15), R(22, 11, 27, 15),
                                                   R(4, 17, 14, 21), R(16, 17, 27, 21), R(4, 23, 8, 26), R(10, 23, 20, 26), R(22, 23, 27, 26))]),
    ("Helmet", [G("blue", E(4, 4, 27, 30)), CLR(R(0, 27, 31, 31)), G("char", R(7, 14, 24, 18)), G("red", R(15, 1, 16, 11))], SYM),
  ]),
  ("cheer", "Smooth Technique", "Target", [
    ("Target", [G("white", C(15, 17, 13)), G("purple", C(15, 17, 10)), G("white", C(15, 17, 7)), G("purple", C(15, 17, 4)), G("white", C(15, 17, 1)),
                INK(S((16, 16), (28, 4))), G("gold", P((26, 2), (30, 2), (30, 6)))]),
    ("Gem", [G("purple", P((9, 5), (22, 5), (28, 11), (16, 23), (15, 23), (3, 11))), INK(S((3, 11), (28, 11)), S((12, 5), (10, 11)), S((11, 11), (15, 23)))], SYM),
    ("Feather", [G("purple", P((27, 2), (29, 5), (21, 17), (11, 25), (6, 26), (7, 21), (16, 10))), INK(S((27, 4), (4, 27)))]),
  ]),
  ("cheer", "Swift Movement", "Wind", [
    ("Sneaker", [G("teal", P((3, 24), (3, 16), (9, 14), (12, 9), (17, 9), (19, 16), (28, 19), (29, 24))), G("white", R(2, 24, 29, 27)),
                 INK(S((12, 12), (15, 12)), S((13, 15), (16, 15)))]),
    ("Wind", [G("teal", S((3, 10), (20, 10), (24, 8), (24, 5), (21, 4), (19, 6), w=3), S((3, 17), (24, 17), (28, 19), (28, 22), (25, 24), (23, 22), w=3), S((3, 24), (13, 24), w=3), flat=True)]),
    ("Winged shoe", [G("white", P((15, 12), (16, 20), (12, 21), (5, 20), (8, 18), (2, 16), (6, 14), (1, 10), (5, 9), (2, 5), (8, 7), (13, 10))),
                     INK(S((14, 17), (8, 17)), S((14, 14), (6, 12))),
                     G("teal", P((8, 29), (8, 19), (13, 17), (16, 13), (21, 13), (23, 19), (30, 22), (30, 29))), G("white", R(7, 28, 30, 30)),
                     INK(S((17, 16), (20, 16)), S((17, 19), (20, 19)))]),
  ]),
  ("cheer", "Good Sport", "Handshake", [
    ("Thumbs up", [G("gold", R(3, 15, 8, 28)), G("skin", P((10, 15), (12, 4), (16, 3), (17, 15))), G("skin", R(8, 14, 23, 28)),
                   INK(S((14, 19), (23, 19)), S((14, 23), (23, 23)))]),
    ("Handshake", [G("gold", R(1, 8, 8, 18)), G("blue", R(24, 14, 31, 24)), G("skin", E(7, 9, 25, 23)),
                   INK(S((11, 14), (14, 17)), S((14, 12), (18, 16)), S((18, 11), (21, 14)))]),
    ("Smiley", [G("gold", C(15, 16, 13)), INK(R(10, 10, 12, 14), S((8, 19), (11, 22), (15, 22)))], SYM),
  ]),
  ("cheer", "Solid Effort", "BicepsFlexed", [
    ("Flexed arm", [G("skin", P((6, 29), (4, 25), (8, 21), (27, 21), (27, 29))), G("lilac", R(25, 19, 31, 30)),
                    G("skin", P((4, 25), (4, 12), (11, 11), (12, 20), (10, 25))), G("skin", E(11, 13, 24, 25)),
                    G("skin", E(3, 2, 13, 12)), INK(S((10, 23), (12, 26)))]),
    ("Sweat drop", [G("lilac", P((16, 2), (23, 16), (9, 16)), C(16, 21, 8)), G("white", S((13, 10), (12, 13), (11, 16), (11, 19)), flat=True, nool=True)]),
    ("Dumbbell", [G("silver", R(8, 15, 23, 17)), G("lilac", R(4, 8, 8, 24), R(23, 8, 27, 24)), G("lilac", R(1, 11, 3, 21), R(28, 11, 30, 21))], SYM),
  ]),
  ("cheer", "Great Teammate", "HeartHandshake", [
    ("Heart", [G("pink", C(10, 11, 6), C(21, 11, 6), P((4, 12), (27, 12), (16, 23), (15, 23)))], SYM),
    ("Two hearts", [G("lilac", *heart(21, 11, 0.6)), G("pink", *heart(13, 17, 0.8))]),
    ("Linked rings", [G("lilac", RING(12, 8, 29, 25, 3)), G("pink", RING(2, 8, 19, 25, 3)), G("lilac", RING(12, 8, 29, 25, 3, "front"))]),
  ]),
  # ---------- leaderboard: awards (medal colours) ----------
  ("award", "Most Sessions Joined", "CalendarCheck", [
    ("Calendar tick", CAL + [G("green", S((9, 18), (13, 22), (22, 13), w=3), flat=True, nool=True)]),
    ("Ticket stack", [G("silver", R(8, 4, 29, 17)), G("gold", R(2, 12, 25, 27)), CLR(C(2, 19, 3), C(25, 19, 3)), G("bronze", star(14, 19, 4, 2))]),
    ("Punch card", [G("white", R(3, 5, 28, 27)), G("gold", R(3, 5, 28, 9)),
                    CLR(*[C(8 + 5 * c, 14 + 6 * r, 1) for r in range(2) for c in range(4)][:6]),
                    G("silver", *[C(8 + 5 * c, 14 + 6 * r, 1) for r in range(2) for c in range(4)][6:])]),
  ]),
  ("award", "Attendance Streak", "Flame", [
    ("Flame", [G("orange", FLAME), G("gold", FLAME_IN)]),
    ("Chain", [G("silver", RING(2, 10, 13, 21, 3)), G("silver", RING(18, 10, 29, 21, 3)), G("gold", RING(10, 10, 21, 21, 3))]),
    ("Campfire", [G("orange", P((16, 2), (20, 8), (23, 14), (21, 20), (11, 20), (9, 14), (12, 8))), G("gold", P((16, 10), (19, 15), (17, 20), (15, 20), (13, 15))),
                  G("bronze", S((5, 28), (26, 21), w=4), S((5, 21), (26, 28), w=4))]),
  ]),
  ("award", "Registration Early Bird", "Bird", [
    ("Bird", [G("teal", P((7, 16), (2, 12), (3, 19))), G("teal", E(6, 10, 24, 24), C(21, 9, 5)), G("gold", P((25, 7), (30, 9), (25, 11))),
              G("white", P((9, 15), (18, 15), (14, 21))), INK(R(22, 7, 22, 8)), G("bronze", S((13, 24), (12, 28)), S((17, 24), (17, 28)))]),
    ("Sunrise", [G("gold", C(15, 22, 9)), CLR(R(0, 23, 31, 31)), G("bronze", R(2, 23, 29, 25)), G("bronze", R(7, 28, 24, 28)),
                 G("gold", R(15, 4, 16, 9), S((5, 9), (8, 12), w=2), R(2, 17, 4, 18))], SYM),
    ("Alarm clock", [G("gold", C(7, 6, 4)), G("char", S((9, 26), (6, 29), w=2)), G("bronze", C(15, 17, 11)),
                     G("white", C(15, 17, 8)), INK(R(15, 11, 15, 17), S((15, 17), (19, 21)))], SYM),
  ]),
  ("award", "Win Streak", "Zap", [
    ("Lightning", [G("gold", P((21, 2), (19, 2), (8, 13), (15, 13), (11, 25), (25, 11), (18, 11)))]),
    ("Rocket", [G("orange", P((12, 23), (19, 23), (16, 30), (15, 30))), G("gold", P((11, 16), (6, 22), (11, 22))),
                G("white", P((15, 2), (16, 2), (20, 8), (20, 22), (11, 22), (11, 8))), G("gold", P((15, 2), (16, 2), (20, 8), (11, 8))), G("purple", C(15, 14, 3))], SYM),
    ("Three stars", [G("silver", star(6, 19, 5, 2)), G("bronze", star(25, 19, 5, 2)), G("gold", star(15, 14, 8, 4))]),
  ]),
  ("award", "Against the Odds", "Dices", [
    ("Dice", [G("white", R(13, 3, 28, 18)), INK(R(16, 6, 17, 7), R(24, 14, 25, 15)), G("white", R(3, 13, 18, 28)),
              INK(R(6, 16, 7, 17), R(10, 20, 11, 21), R(14, 24, 15, 25))]),
    ("Slingshot", [G("bronze", R(14, 18, 17, 29), S((15, 18), (8, 11), w=3), R(7, 4, 9, 11)), G("red", S((8, 6), (15, 10)), flat=True, nool=True), G("silver", C(15, 10, 2))], SYM),
    ("Clover", [G("green", S((16, 16), (24, 24), (25, 29), w=2)), G("green", C(11, 11, 5), C(21, 11, 5), C(11, 21, 5), C(21, 21, 5))]),
  ]),
]

def build(path, regions, sym=False):
    cols = []
    for r in regions:
        if r["col"] not in ("ink", "clear") and r["col"] not in cols:
            cols.append(r["col"])
    pal = [INK_HEX]
    idx = {}
    for c in cols:
        idx[c] = list(range(len(pal) + 1, len(pal) + 4))
        pal += [to_hex(x) for x in ramp(parse_hex(COL[c]), 3, 15, 0.13)]
    subprocess.run([sys.executable, "-m", "pixelcreator", "new", path, "32", "32", "--palette", ",".join(pal), "--force"], check=True, capture_output=True)
    spec = {"light": "top-left", "outline": "selective", "outline_index": 1, "regions": []}
    if sym:
        spec["mirror"] = 15.5
    clears = []
    for r in regions:
        if r["col"] == "clear":
            clears.append(r); continue
        reg = {"shapes": r["shapes"]}
        if r["col"] == "ink":
            reg.update(ramp=[1], flat=True, outline=False)
        else:
            reg["ramp"] = idx[r["col"]]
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
    item = {"group": group, "label": label, "lucide": lucide, "variants": []}
    for k, c in enumerate(concepts):
        name, regs = c[0], c[1]
        sym = len(c) > 2 and c[2].get("sym")
        p = os.path.join(OUT, f"{slug}-{k + 1}.png")
        build(p, regs, sym)
        if sym:
            chk = subprocess.run([sys.executable, "-m", "pixelcreator", "check", p, "--mirror", "15.5"], capture_output=True, text=True).stdout
            item.setdefault("checks", []).append(chk.strip().splitlines()[0] if chk.strip() else "")
        item["variants"].append({"name": name, "file": os.path.basename(p), "png": base64.b64encode(open(p, "rb").read()).decode()})
    data.append(item)
json.dump(data, open(os.path.join(OUT, "icons.json"), "w"))
print("ok", sum(len(d["variants"]) for d in data), "sprites")

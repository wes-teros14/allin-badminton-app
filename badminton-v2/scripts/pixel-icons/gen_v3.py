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


FONT = {
 "W": ["XX...XX", "XX...XX", "XX.X.XX", "XXXXXXX", ".XX.XX."],
 "I": ["XX", "XX", "XX", "XX", "XX"],
 "N": ["XX..XX", "XXX.XX", "XXXXXX", "XX.XXX", "XX..XX"],
}
def text(word, x0, y0):
    cells, x = [], x0
    for ch in word:
        rows = FONT[ch]
        for dy, row in enumerate(rows):
            for dx, c in enumerate(row):
                if c == "X":
                    cells.append(R(x + dx, y0 + dy, x + dx, y0 + dy))
        x += len(rows[0]) + 1
    return cells
WIN = lambda col, x0=8, y0=11: G(col, *text("WIN", x0, y0), flat=True, nool=True)
def court_lines(x0, y0, x1, y1):
    s1 = x0 + round((x1 - x0) * 0.30); s2 = x0 + round((x1 - x0) * 0.70); cy = (y0 + y1) // 2
    return [R(x0, y0, x1, y0), R(x0, y1, x1, y1), R(x0, y0, x0, y1), R(x1, y0, x1, y1),
            R(s1, y0, s1, y1), R(s2, y0, s2, y1), R(x0, cy, s1, cy), R(s2, cy, x1, cy)]

ICONS = [
  ("award", "Attendance Streak", "Flame", [
    ("Court (app shape)", [G("green", R(1, 6, 30, 26)), G("white", *court_lines(2, 7, 29, 25), flat=True, nool=True)]),
    ("Court with net", [G("green", R(1, 6, 30, 26)), G("white", *court_lines(2, 7, 29, 25), flat=True, nool=True),
                        G("char", R(15, 4, 16, 28), flat=True), G("white", R(15, 3, 16, 4), R(15, 28, 16, 29), flat=True)]),
    ("Court + shuttle", [G("green", R(1, 6, 30, 26)), G("white", *court_lines(2, 7, 29, 25), flat=True, nool=True)]
                        + shuttle("red", ang=-25, sc=0.62, tx=21, ty=15)),
  ]),
  ("award", "Win Streak", "Zap", [
    ("Scoreboard", [G("silver", R(2, 5, 29, 25)), G("char", R(4, 7, 27, 23), flat=True), WIN("gold", 7, 13),
                    G("red", R(6, 9, 7, 10), flat=True, nool=True), G("green", R(24, 9, 25, 10), flat=True, nool=True),
                    G("silver", R(7, 26, 9, 29), R(22, 26, 24, 29))]),
    ("Wooden sign", [G("brown", R(14, 18, 17, 30)), G("bronze", R(2, 5, 29, 19)), INK(*text("WIN", 7, 10))]),
    ("Whiteboard", [G("silver", S((9, 21), (6, 30), w=2), S((22, 21), (25, 30), w=2)), G("silver", R(2, 4, 29, 22)), G("white", R(4, 6, 27, 20), flat=True),
                    WIN("purple", 7, 9), G("red", S((8, 16), (23, 16)), flat=True, nool=True)]),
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

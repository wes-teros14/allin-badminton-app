"""Price icon alternatives (16 x 16, colour style) for the session meta line, with the clock, court and pin
from gen_meta.py beside them. Usage (from badminton-v2/):  py scripts/pixel-icons/gen_peso.py
Writes temporary_files/meta-icons/peso-*.png and temporary_files/peso-icons-poc.html."""
import base64, json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
TMP = os.path.join(ROOT, "temporary_files")
OUT = os.path.join(TMP, "meta-icons")
os.makedirs(OUT, exist_ok=True)

# index: 1 ink, 2 white, 3 gold, 4 dark gold, 5 red, 6 teal, 7 rose, 8 dark red, 9 dark teal
PALETTE = "#1B1220,#F7F4FA,#FFC233,#D99A1A,#FF5A4E,#3FD0A8,#C0577A,#C93C32,#2A9E7E"
SIZE = 16

def blank():
    return [["."] * SIZE for _ in range(SIZE)]

def grid_str(g):
    return ["".join(r) for r in g]

# --- A: banknote ---
def bill():
    g = blank()
    for y in range(3, 13):
        for x in range(0, 16):
            edge = y in (3, 12) or x in (0, 15)
            g[y][x] = "1" if edge else "6"
    for x in range(1, 15):          # shade on the bottom row inside
        g[11][x] = "9"
    for y, x in [(5, 2), (5, 13), (10, 2), (10, 13)]:
        g[y][x] = "2"
    disc = {6: (7, 8), 7: (6, 9), 8: (6, 9), 9: (7, 8)}
    for y, (a, b) in disc.items():
        for x in range(a, b + 1):
            g[y][x] = "3"
    for x in (6, 7, 8, 9):
        if g[9][x] == "3" and x in (7, 8): g[9][x] = "4"
    for x in (8, 9):
        g[8][x] = "4"
    g[7][7] = "2"
    return grid_str(g)

# --- B: big gold peso sign with an ink outline ---
PESO = [".111110.", ".11..11.", "1111111.", ".111110.", "1111111.", ".11.....", ".11.....", ".11.....", ".11....."]
def sign():
    g = blank()
    ox, oy = 4, 3
    cells = set()
    for gy, row in enumerate(PESO):
        for gx, c in enumerate(row):
            if c == "1": cells.add((ox + gx, oy + gy))
    for (x, y) in cells:
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                nx, ny = x + dx, y + dy
                if (nx, ny) not in cells and 0 <= nx < SIZE and 0 <= ny < SIZE:
                    g[ny][nx] = "1"
    for (x, y) in cells:
        g[y][x] = "3"
    return grid_str(g)

# --- C: stack of three coins ---
def stack():
    g = blank()
    def inside(x, y, cx, cy, rx, ry):
        return ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1
    for cy in (11.0, 8.0, 5.0):
        shape, face = set(), set()
        for y in range(SIZE):
            for x in range(SIZE):
                f = inside(x, y, 8, cy, 6, 2.6)
                b = inside(x, y, 8, cy + 2, 6, 2.6) or (2 <= x <= 13 and cy <= y + 0.5 <= cy + 2)
                if f or b: shape.add((x, y))
                if f: face.add((x, y))
        for (x, y) in shape:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (x + dx, y + dy)
                if n not in shape and 0 <= n[0] < SIZE and 0 <= n[1] < SIZE:
                    g[n[1]][n[0]] = "1"
        for (x, y) in shape:
            g[y][x] = "3" if (x, y) in face else "4"
    return grid_str(g)

def px(*args):
    subprocess.run([sys.executable, "-m", "pixelcreator", *args], check=True, stdout=subprocess.DEVNULL)

def draw(name, rows):
    assert len(rows) == 16 and all(len(r) == 16 for r in rows), name
    f = os.path.join(OUT, name + ".png")
    px("new", f, "16", "16", "--palette", PALETTE, "--force")
    g = os.path.join(OUT, name + ".txt")
    open(g, "w").write("\n".join(rows) + "\n")
    px("grid", f, "--file", g, "--at", "0,0")
    os.remove(g)
    return base64.b64encode(open(f, "rb").read()).decode()

data = {"peso-bill": draw("peso-bill", bill()), "peso-sign": draw("peso-sign", sign()), "peso-stack": draw("peso-stack", stack())}
for k in ("clock", "peso", "courts", "pin"):
    data[k + "-color"] = base64.b64encode(open(os.path.join(OUT, k + "-color.png"), "rb").read()).decode()
tpl = open(os.path.join(HERE, "poc_template_peso.html"), encoding="utf-8").read()
open(os.path.join(TMP, "peso-icons-poc.html"), "w", encoding="utf-8").write(tpl.replace("__DATA__", json.dumps(data)))
print("POC:", os.path.join(TMP, "peso-icons-poc.html"))

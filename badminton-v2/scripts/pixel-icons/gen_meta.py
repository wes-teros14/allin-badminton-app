"""Pixel icons for the session meta line (clock, peso, courts, pin): 16 x 16, two styles each.

Usage (from badminton-v2/):  py scripts/pixel-icons/gen_meta.py
Writes sprites to temporary_files/meta-icons/ and the POC page to temporary_files/meta-icons-poc.html.
Style "color": flat colours with the medal ink outline, like the cheer and award icons.
Style "mono": one colour (rose), no fill, so CSS can tint it for light and dark theme.
"""
import base64, json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
TMP = os.path.join(ROOT, "temporary_files")
OUT = os.path.join(TMP, "meta-icons")
os.makedirs(OUT, exist_ok=True)

# index: 1 ink, 2 white, 3 gold, 4 dark gold, 5 red, 6 court green, 7 rose (mono), 8 dark red
PALETTE = "#1B1220,#F7F4FA,#FFC233,#D99A1A,#FF5A4E,#3FD0A8,#C0577A,#C93C32"

E = "................"
CLOCK = [E,
 "....11111111....",
 "...1122222211...",
 "..122222222221..",
 ".12222222222221.",
 ".12222212222221.",
 ".12222212222221.",
 ".12222212222221.",
 ".12222211111221.",
 ".12222222222221.",
 ".12222222222221.",
 ".12222222222221.",
 "..122222222221..",
 "...1122222211...",
 "....11111111....", E]

# coin: clock outline with gold fill and a shaded lower-right edge, then the peso sign on top
COIN = [E,
 "....11111111....",
 "...1133333311...",
 "..133333333341..",
 ".13333333333341.",
 ".13333333333341.",
 ".13333333333341.",
 ".13333333333341.",
 ".13333333333341.",
 ".13333333333341.",
 ".13333333333341.",
 ".13333333333341.",
 "..134444444441..",
 "...1144444411...",
 "....11111111....", E]
PESO = ["011110", "010001", "111111", "011110", "111111", "010000", "010000"]  # 6 x 7, 1 = ink

PIN = [E,
 "....11111111....",
 "...1155555511...",
 "..155555555551..",
 ".15555555555551.",
 ".15555222255551.",
 ".15555222255551.",
 ".15555222255551.",
 ".15555222255581.",
 "..155555555581..",
 "...1555555581...",
 "....15555581....",
 ".....155581.....",
 "......1581......",
 ".......11.......", E]

def court_rows():
    rows = [E, E, "1" * 16]
    for r in range(3, 12):
        if r == 7:
            rows.append("1" + "22222" + "6666" + "22222" + "1")
        else:
            rows.append("1" + "6666" + "2" + "6666" + "2" + "6666" + "1")
    rows += ["1" * 16, E, E, E]
    return rows
COURT = court_rows()

def with_glyph(base, glyph, ox, oy, ch):
    rows = [list(r) for r in base]
    for gy, g in enumerate(glyph):
        for gx, c in enumerate(g):
            if c == "1":
                rows[oy + gy][ox + gx] = ch
    return ["".join(r) for r in rows]

COLOR = {
    "clock": CLOCK,
    "peso": with_glyph(COIN, PESO, 5, 4, "1"),
    "courts": COURT,
    "pin": PIN,
}

def mono(rows, keep_fill=False):
    out = []
    for r in rows:
        out.append("".join({"1": "7", "2": "0", "3": "0", "4": "0", "5": "0", "6": "0", "8": "0", ".": "0"}.get(c, "0") for c in r))
    return out

def mono_pin(rows):
    out = []
    for r in rows:
        out.append("".join("7" if c in "1583" else "0" for c in r))
    return out

def mono_court(rows):
    out = []
    for r in rows:
        out.append("".join("7" if c in "12" else "0" for c in r))
    return out

MONO = {
    "clock": mono(CLOCK),
    "peso": mono(COLOR["peso"]),
    "courts": mono_court(COURT),
    "pin": mono_pin(PIN),
}

def px(*args):
    subprocess.run([sys.executable, "-m", "pixelcreator", *args], check=True, stdout=subprocess.DEVNULL)

def draw(name, rows):
    f = os.path.join(OUT, name + ".png")
    assert len(rows) == 16 and all(len(r) == 16 for r in rows), (name, [len(r) for r in rows])
    px("new", f, "16", "16", "--palette", PALETTE, "--force")
    g = os.path.join(OUT, name + ".txt")
    open(g, "w").write("\n".join(rows) + "\n")
    px("grid", f, "--file", g, "--at", "0,0")
    os.remove(g)
    return f

data = {}
for k, rows in COLOR.items():
    data[k + "-color"] = base64.b64encode(open(draw(k + "-color", rows), "rb").read()).decode()
for k, rows in MONO.items():
    data[k + "-mono"] = base64.b64encode(open(draw(k + "-mono", rows), "rb").read()).decode()

tpl = open(os.path.join(HERE, "poc_template_meta.html"), encoding="utf-8").read()
open(os.path.join(TMP, "meta-icons-poc.html"), "w", encoding="utf-8").write(tpl.replace("__DATA__", json.dumps(data)))
print("POC:", os.path.join(TMP, "meta-icons-poc.html"))

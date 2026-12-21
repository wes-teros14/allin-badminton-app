"""Draw one pixel-icon set with pixelcreator and build its POC page.

Usage (from badminton-v2/):
    py scripts/pixel-icons/build.py v1|v2|v3

Each set writes its sprites (palette PNGs + pixelcreator history) to temporary_files/pixel-icons[-vN]/
and its POC page to temporary_files/.
"""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))  # badminton-v2
TMP = os.path.join(ROOT, "temporary_files")

SETS = {
    # set: (generator, sprite folder, POC template, POC file)
    "v1": ("gen_v1.py", "pixel-icons", "poc_template_v1.html", "pixel-icons-poc.html"),
    "v2": ("gen_v2.py", "pixel-icons-v2", "poc_template_v2.html", "pixel-icons-v2-poc.html"),
    "v3": ("gen_v3.py", "pixel-icons-v3", "poc_template_v2.html", "pixel-icons-v3-poc.html"),
}

def main(name: str) -> None:
    gen, folder, template, poc = SETS[name]
    out = os.path.join(TMP, folder)
    subprocess.run([sys.executable, os.path.join(HERE, gen), out], check=True)
    data = open(os.path.join(out, "icons.json"), encoding="utf-8").read()
    page = open(os.path.join(HERE, template), encoding="utf-8").read().replace("__DATA__", data)
    open(os.path.join(TMP, poc), "w", encoding="utf-8").write(page)
    print("POC:", os.path.join(TMP, poc))

if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in SETS:
        sys.exit("usage: py scripts/pixel-icons/build.py " + "|".join(SETS))
    main(sys.argv[1])

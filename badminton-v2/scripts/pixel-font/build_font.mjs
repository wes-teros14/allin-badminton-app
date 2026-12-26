/**
 * Makes "Tayo Pixel", the club's own 5 x 7 pixel font, as a TrueType file. One pixel is 125 units and 8 pixels are 1 em, so the
 * sizes that show whole pixels are 16, 24, 32 and 40 px (12 px gives 1.5 px for each pixel).
 *
 * Run from badminton-v2: node scripts/pixel-font/build_font.mjs
 * To add a character, add a row to G: the character, then its rows from the top. Rows 8 and 9 go below the line.
 */
import { mkdirSync, writeFileSync } from 'node:fs'

const G = `
A .###.|#...#|#...#|#####|#...#|#...#|#...#
B ####.|#...#|#...#|####.|#...#|#...#|####.
C .###.|#...#|#....|#....|#....|#...#|.###.
D ####.|#...#|#...#|#...#|#...#|#...#|####.
E #####|#....|#....|####.|#....|#....|#####
F #####|#....|#....|####.|#....|#....|#....
G .###.|#...#|#....|#.###|#...#|#...#|.###.
H #...#|#...#|#...#|#####|#...#|#...#|#...#
I ###|.#.|.#.|.#.|.#.|.#.|###
J ..###|...#.|...#.|...#.|...#.|#..#.|.##..
K #...#|#..#.|#.#..|##...|#.#..|#..#.|#...#
L #....|#....|#....|#....|#....|#....|#####
M #...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#
N #...#|##..#|#.#.#|#..##|#...#|#...#|#...#
O .###.|#...#|#...#|#...#|#...#|#...#|.###.
P ####.|#...#|#...#|####.|#....|#....|#....
Q .###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#
R ####.|#...#|#...#|####.|#.#..|#..#.|#...#
S .####|#....|#....|.###.|....#|....#|####.
T #####|..#..|..#..|..#..|..#..|..#..|..#..
U #...#|#...#|#...#|#...#|#...#|#...#|.###.
V #...#|#...#|#...#|#...#|#...#|.#.#.|..#..
W #...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#
X #...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#
Y #...#|#...#|.#.#.|..#..|..#..|..#..|..#..
Z #####|....#|...#.|..#..|.#...|#....|#####
a .....|.....|.###.|....#|.####|#...#|.####
b #....|#....|####.|#...#|#...#|#...#|####.
c ....|....|.###|#...|#...|#...|.###
d ....#|....#|.####|#...#|#...#|#...#|.####
e .....|.....|.###.|#...#|#####|#....|.###.
f .##|#..|###|#..|#..|#..|#..
g .....|.....|.####|#...#|#...#|#...#|.####|....#|.###.
h #....|#....|####.|#...#|#...#|#...#|#...#
i #|.|#|#|#|#|#
j ..#|...|..#|..#|..#|..#|..#|..#|##.
k #...|#...|#..#|#.#.|##..|#.#.|#..#
l #.|#.|#.|#.|#.|#.|.#
m .....|.....|##.#.|#.#.#|#.#.#|#.#.#|#.#.#
n .....|.....|####.|#...#|#...#|#...#|#...#
o .....|.....|.###.|#...#|#...#|#...#|.###.
p .....|.....|####.|#...#|#...#|#...#|####.|#....|#....
q .....|.....|.####|#...#|#...#|#...#|.####|....#|....#
r ....|....|#.##|##..|#...|#...|#...
s ....|....|.###|#...|.##.|...#|###.
t #..|#..|###|#..|#..|#..|.##
u .....|.....|#...#|#...#|#...#|#...#|.####
v .....|.....|#...#|#...#|#...#|.#.#.|..#..
w .....|.....|#...#|#.#.#|#.#.#|#.#.#|.#.#.
x .....|.....|#...#|.#.#.|..#..|.#.#.|#...#
y .....|.....|#...#|#...#|#...#|#...#|.####|....#|.###.
z ....|....|####|..#.|.#..|#...|####
0 .###.|#...#|#..##|#.#.#|##..#|#...#|.###.
1 ..#..|.##..|..#..|..#..|..#..|..#..|.###.
2 .###.|#...#|....#|..##.|.#...|#....|#####
3 .###.|#...#|....#|..##.|....#|#...#|.###.
4 ...#.|..##.|.#.#.|#..#.|#####|...#.|...#.
5 #####|#....|####.|....#|....#|#...#|.###.
6 .###.|#....|#....|####.|#...#|#...#|.###.
7 #####|....#|...#.|..#..|..#..|..#..|..#..
8 .###.|#...#|#...#|.###.|#...#|#...#|.###.
9 .###.|#...#|#...#|.####|....#|....#|.###.
. .|.|.|.|.|.|#
, ..|..|..|..|..|..|.#|#.
: .|.|#|.|.|.|#
; ..|..|.#|..|..|..|.#|#.
! #|#|#|#|#|.|#
? .###.|#...#|....#|..##.|..#..|.....|..#..
' #|#|.|.|.|.|.
’ .#|#.|..|..|..|..|..
‘ #.|.#|..|..|..|..|..
“ #.#.|.#.#|....|....|....|....|....
” .#.#|#.#.|....|....|....|....|....
" #.#|#.#|...|...|...|...|...
- ...|...|...|###|...|...|...
– ....|....|....|####|....|....|....
— ......|......|......|######|......|......|......
− ...|...|...|###|...|...|...
+ .....|.....|..#..|.....|..#..|.....|.....
/ ....#|....#|...#.|..#..|.#...|#....|#....
( .#|#.|#.|#.|#.|#.|.#
) #.|.#|.#|.#|.#|.#|#.
& .##..|#..#.|#..#.|.##..|#.#.#|#..#.|.##.#
% ##..#|##..#|...#.|..#..|.#...|#..##|#..##
# .#.#.|.#.#.|#####|.#.#.|#####|.#.#.|.#.#.
@ .###.|#...#|#.###|#.#.#|#.###|#....|.###.
· .|.|.|#|.|.|.
… .....|.....|.....|.....|.....|.....|#.#.#
× .....|.....|#...#|.#.#.|..#..|.#.#.|#...#
₱ .####..|.#...#.|#######|.#...#.|#######|.####..|.#.....
ñ .##.#|#.##.|.....|####.|#...#|#...#|#...#
é ...#.|..#..|.###.|#...#|#####|#....|.###.
= ....|....|####|....|####|....|....
[ ##|#.|#.|#.|#.|#.|##
] ##|.#|.#|.#|.#|.#|##
{ ..#|.#.|.#.|#..|.#.|.#.|..#
} #..|.#.|.#.|..#|.#.|.#.|#..
< ...|..#|.#.|#..|.#.|..#|...
> ...|#..|.#.|..#|.#.|#..|...
 #|#|#|#|#|#|#|#
\\ #....|#....|.#...|..#..|...#.|....#|....#
^ ..#..|.#.#.|#...#|.....|.....|.....|.....
_ .....|.....|.....|.....|.....|.....|.....|#####
\` #.|.#|..|..|..|..|..
~ .....|.....|.#...|#.#.#|...#.|.....|.....
$ ..#..|.####|#.#..|.###.|..#.#|####.|..#..
* .....|..#..|#.#.#|.###.|#.#.#|..#..|.....
✕ #...#|##.##|.###.|..#..|.###.|##.##|#...#
→ .....|...#.|....#|#####|....#|...#.|.....
↓ ..#..|..#..|..#..|..#..|#.#.#|.###.|..#..
≥ #...|.#..|..#.|.#..|#...|....|####
★ ..#..|..#..|#####|.###.|.###.|#...#|.....
í ..#|...|.#.|.#.|.#.|.#.|.#.
`
const PX = 125
const glyphs = [{ code: 0, rows: ['###', '#.#', '#.#', '#.#', '#.#', '#.#', '###'] }, { code: 32, rows: [''], w: 3 }, { code: 160, rows: [''], w: 3 }]
for (const l of G.trim().split('\n')) glyphs.push({ code: l[0] === '\u0001' ? 124 : l.codePointAt(0), rows: l.slice(2).split('|') })
glyphs.find(g => g.code === 43).rows = '.....|..#..|..#..|#####|..#..|..#..|.....'.split('|')
/** Letters with an accent. A small letter has two empty rows at the top; a capital gets the accent above it (`up` rows). */
const MARKS = { acute: ['...#.', '..#..'], tilde: ['.##.#', '#.##.'], dots: ['.#.#.', '.....'] }
for (const [letters, bases, mark] of [['áéóú', 'aeou', 'acute'], ['ñ', 'n', 'tilde'], ['ü', 'u', 'dots'], ['ÁÉÍÓÚ', 'AEIOU', 'acute'], ['Ñ', 'N', 'tilde'], ['Ü', 'U', 'dots']])
  [...letters].forEach((letter, i) => {
    const base = glyphs.find(g => g.code === bases.codePointAt(i)).rows, small = base[0].trim() === '.....' && base[1] === '.....'
    const code = letter.codePointAt(0), old = glyphs.findIndex(g => g.code === code)
    if (old >= 0) glyphs.splice(old, 1)
    const m = bases[i] === 'I' ? MARKS[mark].map(r => r.slice(1, 4)) : MARKS[mark]
    glyphs.push(small ? { code, rows: [...m, ...base.slice(2)] } : { code, rows: [...m, ...base], up: 2 })
  })

/** One closed line around each filled area, so there are no seams between pixels. */
function outline(rows, up = 0) {
  const on = (x, y) => rows[y]?.[x] === '#', next = new Map()
  const add = (a, b, c, d) => { const k = a + ',' + b; (next.get(k) ?? next.set(k, []).get(k)).push([c, d]) }
  rows.forEach((r, y) => [...r].forEach((_, x) => { if (!on(x, y)) return
    if (!on(x, y - 1)) add(x, y, x + 1, y)
    if (!on(x + 1, y)) add(x + 1, y, x + 1, y + 1)
    if (!on(x, y + 1)) add(x + 1, y + 1, x, y + 1)
    if (!on(x - 1, y)) add(x, y + 1, x, y) }))
  const loops = []
  for (;;) {
    const e = [...next].find(([, v]) => v.length); if (!e) break
    let p = e[0].split(',').map(Number), dir = null; const start = e[0], pts = []
    do {
      const opts = next.get(p + ''); let i = 0
      // Where two pixels touch at a corner, turn right: each pixel keeps its own line.
      if (opts.length > 1 && dir) i = Math.max(0, opts.findIndex(q => (q[0] - p[0]) === -dir[1] && (q[1] - p[1]) === dir[0]))
      const q = opts.splice(i, 1)[0], d = [q[0] - p[0], q[1] - p[1]]
      if (!dir || d[0] !== dir[0] || d[1] !== dir[1]) pts.push(p)
      dir = d; p = q
    } while (p + '' !== start)
    loops.push(pts.map(([x, y]) => [x * PX, (7 - y + up) * PX]))
  }
  return loops
}
const u16 = v => [(v >> 8) & 255, v & 255], u32 = v => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]

function buildFont() {
  glyphs.sort((a, b) => a.code - b.code)
  const loca = [0], glyf = [], hmtx = []; let maxP = 0, maxC = 0
  for (const g of glyphs) {
    const loops = outline(g.rows, g.up), w = g.w ?? Math.max(...g.rows.map(r => r.length)) + 1
    let xmin = 0
    if (loops.length) {
      const all = loops.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]); xmin = Math.min(...xs)
      const b = [...u16(loops.length), ...u16(xmin), ...u16(Math.min(...ys)), ...u16(Math.max(...xs)), ...u16(Math.max(...ys))]
      let n = -1; for (const l of loops) { n += l.length; b.push(...u16(n)) }
      b.push(0, 0, ...all.map(() => 1))
      let px = 0; for (const [x] of all) { b.push(...u16(x - px)); px = x }
      let py = 0; for (const [, y] of all) { b.push(...u16(y - py)); py = y }
      while (b.length % 4) b.push(0)
      glyf.push(...b); maxP = Math.max(maxP, all.length); maxC = Math.max(maxC, loops.length)
    }
    loca.push(glyf.length); hmtx.push(...u16(w * PX), ...u16(xmin))
  }
  const N = glyphs.length, map = glyphs.map((g, i) => [g.code, i]).filter(m => m[0]), seg = map.length + 1
  const p2 = 2 ** Math.floor(Math.log2(seg)), ends = [...map.map(m => m[0]), 0xffff], ds = [...map.map(m => m[1] - m[0]), 1]
  const sub = [...u16(seg * 2), ...u16(p2 * 2), ...u16(Math.log2(p2)), ...u16(seg * 2 - p2 * 2), ...ends.flatMap(u16), 0, 0, ...ends.flatMap(u16), ...ds.flatMap(u16), ...ends.flatMap(() => [0, 0])]
  const cmap = [...u16(0), ...u16(1), ...u16(3), ...u16(1), ...u32(12), ...u16(4), ...u16(sub.length + 6), 0, 0, ...sub]
  const names = [[1, 'Tayo Pixel'], [2, 'Regular'], [3, 'Tayo Pixel 1'], [4, 'Tayo Pixel'], [5, 'Version 1.0'], [6, 'TayoPixel']]
  let off = 0; const recs = [], str = []
  for (const [id, s] of names) { const b = [...s].flatMap(c => u16(c.charCodeAt(0))); recs.push(...[3, 1, 0x409, id, b.length, off].flatMap(u16)); str.push(...b); off += b.length }
  const T = {
    'OS/2': [...[4, 700, 400, 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0].flatMap(u16), ...Array(10).fill(0), ...u32(3), ...u32(0), ...u32(0), ...u32(0), 84, 65, 89, 79, ...[0x40, 32, 0x2212 > 0xffff ? 0xffff : Math.max(...map.map(m => m[0])), 1000, -125, 0, 1000, 250].flatMap(u16), ...u32(1), ...u32(0), ...[625, 875, 0, 32, 1].flatMap(u16)],
    cmap, glyf,
    head: [...u32(0x10000), ...u32(0x10000), ...u32(0), ...u32(0x5f0f3cf5), ...u16(3), ...u16(1000), ...Array(16).fill(0), ...[0, -250, 1000, 1125, 0, 8, 2, 1, 0].flatMap(u16)],
    hhea: [...u32(0x10000), ...[1000, -125, 0, 1000, 0, 0, 1000, 1, 0, 0, 0, 0, 0, 0, 0, N].flatMap(u16)],
    hmtx, loca: loca.flatMap(u32),
    maxp: [...u32(0x10000), ...[N, maxP, maxC, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0].flatMap(u16)],
    name: [...u16(0), ...u16(names.length), ...u16(6 + recs.length), ...recs, ...str],
    post: [...u32(0x30000), ...Array(28).fill(0)],
  }
  const tags = Object.keys(T).sort(), nT = tags.length, e = Math.floor(Math.log2(nT))
  const sum = b => { let s = 0; for (let i = 0; i < b.length; i += 4) s = (s + (((b[i] ?? 0) << 24) | ((b[i + 1] ?? 0) << 16) | ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0))) >>> 0; return s }
  let at = 12 + nT * 16, headAt = 0; const dir = [], body = []
  for (const t of tags) { const b = T[t]; if (t === 'head') headAt = at
    dir.push(...[...t].map(c => c.charCodeAt(0)), ...u32(sum(b)), ...u32(at), ...u32(b.length)); body.push(b); at += Math.ceil(b.length / 4) * 4 }
  const out = [...u32(0x10000), ...[nT, 2 ** e * 16, e, nT * 16 - 2 ** e * 16].flatMap(u16), ...dir]
  for (const b of body) { for (const v of b) out.push(v); while (out.length % 4) out.push(0) }
  const buf = Buffer.from(out); buf.writeUInt32BE((0xb1b0afba - sum(buf)) >>> 0, headAt + 8)
  return buf
}

mkdirSync('src/assets/fonts', { recursive: true })
writeFileSync('src/assets/fonts/tayo-pixel.ttf', buildFont())

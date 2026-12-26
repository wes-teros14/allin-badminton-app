// Draws the crowd options in the browser. All colors are art colors from DESIGN.md.
const TONE = { front: { f: '#6F3E87', b: '#A672C6', i: '#A672C6', k: '#4E2A61' }, back: { f: '#3F3B5F', b: '#4B5168', i: '#4B5168', k: '#4E2A61' } }
// f = fur, b = headband, i = inside of the ear. 24 wide, the head shape of the club rabbit: short thick ears, wide round cheeks.
const SMALL = [
  '......fff...............',
  '.....fffff..............',
  '.....ffifff.......fff...',
  '....ffiiff.......fffff..',
  '....ffiiff......ffiiff..',
  '....ffiiff.....ffiiff...',
  '....ffiiff....ffiiff....',
  '.....fiiff...ffiiff.....',
  '.....ffifff.ffiiff......',
  '.....ffffffffffff.......',
  '....ffffffffffffffff....',
  '...ffffffffffffffffff...',
  '...ffffffffffffffffff...',
  '..ffffffffffffffffffff..',
  '..ffffffffffffffffffff..',
  '.ffffffffffffffffffffff.',
  '.ffffffffffffffffffffff.',
  '.ffffffffffffffffffffff.',
  '.ffffffffffffffffffffff.',
  '..ffffffffffffffffffff..',
  '..ffffffffffffffffffff..',
  '...ffffffffffffffffff...',
  '.....ffffffffffffff.....',
  '......ffffffffffff......',
  '....ffffffffffffffff....',
  '...ffffffffffffffffff...',
  '..ffffffffffffffffffff..',
  '..ffffffffffffffffffff..',
  '..ffffffffffffffffffff..',
  '..ffffffffffffffffffff..',
  '..ffffffffffffffffffff..',
  '..ffffffffffffffffffff..',
  '..ffffffffffffffffffff..',
  '..ffffffffffffffffffff..',
  '..ffffffffffffffffffff..',
  '..ffffffffffffffffffff..',
]
const pad = (g, w, h, left) => Array.from({ length: h }, (_, y) => ((('.'.repeat(left)) + (g[y] ?? '')).padEnd(w, '.')).slice(0, w).split(''))
const mirror = (g) => g.map((r) => [...r].reverse())
const copy = (g) => g.map((r) => [...r])
function ellipse(g, cx, cy, rx, ry, a, key, line) {
  const c = Math.cos(a), s = Math.sin(a)
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) { const dx = x - cx, dy = y - cy, q = (k) => ((dx * c + dy * s) / (rx + k)) ** 2 + ((-dx * s + dy * c) / (ry + k)) ** 2 <= 1; if (q(0)) g[y][x] = key; else if (line && q(1)) g[y][x] = line }
}
function paint(g, tone, flat) {
  const k = document.createElement('canvas'); k.width = g[0].length; k.height = g.length; const c = k.getContext('2d')
  g.forEach((r, y) => r.forEach((q, x) => { if (q !== '.') { c.fillStyle = flat && q !== '.' ? TONE[tone].f : TONE[tone][q]; c.fillRect(x, y, 1, 1) } }))
  k.naturalWidth = k.width; k.naturalHeight = k.height
  return k
}
const set = (poses, flat) => { const o = {}; for (const row of ['front', 'back']) for (const [n, g] of Object.entries(poses)) o[`crowd-${row}-${n}`] = paint(g, row, flat); return o }
const pixels = (img, x, y, w, h) => { const k = document.createElement('canvas'); k.width = w; k.height = h; const c = k.getContext('2d', { willReadFrequently: true }); c.drawImage(img, x, y, w, h, 0, 0, w, h); const d = c.getImageData(0, 0, w, h).data; return (px, py) => { const o = (py * w + px) * 4; return d[o + 3] ? [0, 1, 2].map((j) => d[o + j].toString(16).padStart(2, '0')).join('') : '' } }

function smallPoses() {
  const up = pad(SMALL, 30, 36, 3)
  // The headband is an arc, 2 px high, and lower at the sides of the head.
  for (let x = 4; x < 26; x++) { const low = 12 + Math.round(((x - 14.5) / 11) ** 2 * 3); for (const y of [low, low + 1]) if (up[y][x] === 'f') up[y][x] = 'b' }
  const flop = copy(up), cheer = copy(up)
  // The right ear folds in the middle.
  for (let y = 0; y < 9; y++) for (let x = 15; x < 30; x++) flop[y][x] = '.'
  ellipse(flop, 18.5, 6.5, 2.6, 4, 0.5, 'f'); ellipse(flop, 22.5, 6, 4.4, 2.6, 0.6, 'f'); ellipse(flop, 23, 6.4, 2.6, 1, 0.6, 'i')
  ellipse(cheer, 2, 19, 2.1, 4.6, -0.3, 'f'); ellipse(cheer, 27, 19, 2.1, 4.6, 0.3, 'f')
  return { up, flop, tilt: mirror(up), cheer }
}
/** The rabbit that a player without a photo has, in the colors of the crowd, with shoulders. */
function facePoses(faces) {
  const at = pixels(faces, 0, 0, 32, 32), g = Array.from({ length: 36 }, () => Array(40).fill('.'))
  for (let y = 26; y < 36; y++) for (let x = 10; x < 30; x++) { const edge = x === 10 || x === 29; if (y > 28 || (x > 12 && x < 27)) g[y][x] = edge ? 'k' : 'f' }
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const c = at(x, y); if (!c) continue
    g[y][x + 4] = c === '29131a' || c === 'f4103c' ? 'k' : c === 'ff5d9b' && y < 10 ? 'i' : c === '3ab3ff' || c === '0672f8' ? 'b' : c === 'ff5d9b' ? 'k' : 'f' }
  const cheer = copy(g); ellipse(cheer, 3.5, 25, 2.6, 5, -0.3, 'f', 'k'); ellipse(cheer, 35.5, 25, 2.6, 5, 0.3, 'f', 'k')
  return { up: g, tilt: mirror(g), flop: mirror(g), cheer }
}
/** The playing rabbit without the racket. Its raised arm stays. */
function clubPoses(ready, back) {
  const make = (img, cut) => { const at = pixels(img, 0, 0, 92, 92), g = Array.from({ length: 63 }, () => Array(52).fill('.'))
    for (let y = 0; y < 63; y++) for (let x = 0; x < 52; x++) { const X = x + 25, Y = y + 14, c = at(X, Y); if (!c || cut(X, Y, c)) continue
      g[y][x] = c === '29131a' ? 'k' : c === 'ff5d9b' && Y < 38 ? 'i' : ['ab6aff', '7c4af9', 'ffeb6f'].includes(c) && Y < 44 ? 'b' : c === 'ff5d9b' || c === 'f4103c' ? 'k' : 'f' } return g }
  const a = make(ready, (x, y, c) => (x < 36 && y < 45) || c === '3f3b5f' || (x < 34 && y > 51)), b = make(back, (x, y, c) => (x < 50 && y < 22) || (x < 38 && y < 43) || c === '3f3b5f' || (x < 33 && y > 49))
  return { up: a, tilt: mirror(a), flop: a, cheer: b }
}
/** Sizes: half a unit for each pixel in the strip, 3 px for each pixel in the image. `top` = top of the sprite. */
const SAME = { w: 30, h: 36, gapB: 12.5, gapF: 14.5, topB: 20.5, topF: 21.5, stepB: 81, stepF: 87, imgB: 150, imgF: 108 }
async function crowds(art) {
  const img = Object.fromEntries(await Promise.all(Object.entries(art).map(async ([n, u]) => { const i = new Image(); i.src = u; await i.decode(); return [n, i] })))
  const small = smallPoses()
  return { img, options: {
    now: { ...SAME, sprites: {} },
    A: { ...SAME, sprites: set(small, true) },
    B: { ...SAME, sprites: set(small) },
    C: { ...SAME, w: 40, gapB: 15, gapF: 16.5, topB: 17.5, topF: 20.5, stepB: 90, stepF: 99, imgB: 153, sprites: set(facePoses(img.faces)) },
    D: { ...SAME, w: 52, h: 63, gapB: 18, gapF: 22, topB: 8, topF: 14.5, stepB: 108, stepF: 132, imgB: 186, imgF: 141, sprites: set(clubPoses(img['gray-ready'], img['gray-back'])) },
  } }
}

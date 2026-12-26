/**
 * Makes the crowd of the hall, 46 x 36: src/assets/home-strip/crowd-{front,back}-{up,tilt,cheer}.png (owner, 2026-12-26, option C).
 * It is the rabbit of a player without a photo, in the colors of the crowd, with shoulders. `cheer` has both hands up, at the cheeks (option 3).
 * Run it again after build_rabbit_faces.mjs.
 *
 * Run from badminton-v2: node scripts/pixel-icons/home-strip/build_crowd.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync, inflateSync } from 'node:zlib'

const W = 46, H = 36, FACE = 32, LEFT = 7
/** f = fur, b = headband and the inside of the ears, k = lines, eyes and mouth (the color of the wall). */
const TONES = { front: { f: '6F3E87', b: 'A672C6', k: '4E2A61' }, back: { f: '3F3B5F', b: '4B5168', k: '4E2A61' } }

// Our own sheet: RGBA, no line filters. The first cell is the gray rabbit with the blue headband.
const png = readFileSync('src/assets/rabbit-faces.png'), width = png.readUInt32BE(16), data = []
for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) if (png.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)))
const raw = inflateSync(Buffer.concat(data)), line = width * 4 + 1
if (png[24] !== 8 || png[25] !== 6 || raw[0] !== 0) throw new Error('rabbit-faces.png must be RGBA without line filters')

const FUR = ['878ea1', '4b5168', 'ffffff'], INK = ['29131a', 'f4103c'], BAND = ['3ab3ff', '0672f8'], PINK = 'ff5d9b'
function part(color, y) {
  if (INK.includes(color)) return 'k'
  if (BAND.includes(color)) return 'b'
  if (color === PINK) return y < 10 ? 'b' : 'k'                 // inside of the ear, or nose and mouth
  if (FUR.includes(color)) return 'f'
  throw new Error('unknown color ' + color)
}

/** A thick line with round ends and an outline, for an arm. */
function stroke(grid, points, radius) {
  const near = (x, y) => Math.min(...points.slice(1).map(([bx, by], i) => {
    const [ax, ay] = points[i], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
    return Math.hypot(x - ax - t * dx, y - ay - t * dy)
  }))
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = near(x, y)
    if (d <= radius) grid[y][x] = 'f'
    else if (d <= radius + 1 && !grid[y][x]) grid[y][x] = 'k'
  }
}

function rabbit(isCheering) {
  const grid = Array.from({ length: H }, () => Array(W).fill(''))
  if (isCheering) for (const x of [(n) => n, (n) => W - 1 - n]) {
    stroke(grid, [[x(13), 30], [x(7), 26]], 2.5)
    stroke(grid, [[x(5), 23], [x(4), 21]], 3.3)
  }
  for (let y = 26; y < H; y++) for (let x = 13; x < 33; x++) if (y > 28 || (x > 15 && x < 30)) grid[y][x] = x === 13 || x === 32 ? 'k' : 'f'
  for (let y = 0; y < FACE; y++) for (let x = 0; x < FACE; x++) {
    const at = y * line + 1 + x * 4
    if (raw[at + 3]) grid[y][x + LEFT] = part(raw.toString('hex', at, at + 3), y)
  }
  return grid
}

const chunk = (type, body) => {
  const named = Buffer.concat([Buffer.from(type, 'latin1'), body]), size = Buffer.alloc(4), check = Buffer.alloc(4)
  size.writeUInt32BE(body.length)
  check.writeUInt32BE(crc32(named))
  return Buffer.concat([size, named, check])
}
function save(name, grid, tone) {
  const out = Buffer.alloc((W * 4 + 1) * H), head = Buffer.alloc(13)
  grid.forEach((row, y) => row.forEach((key, x) => { if (key) out.write(tone[key] + 'ff', y * (W * 4 + 1) + 1 + x * 4, 'hex') }))
  head.writeUInt32BE(W, 0)
  head.writeUInt32BE(H, 4)
  head.set([8, 6, 0, 0, 0], 8)
  writeFileSync(`src/assets/home-strip/${name}.png`, Buffer.concat([png.subarray(0, 8), chunk('IHDR', head), chunk('IDAT', deflateSync(out, { level: 9 })), chunk('IEND', Buffer.alloc(0))]))
}

const up = rabbit(false), poses = { up, tilt: up.map((row) => [...row].reverse()), cheer: rabbit(true) }
for (const [row, tone] of Object.entries(TONES)) for (const [pose, grid] of Object.entries(poses)) save(`crowd-${row}-${pose}`, grid, tone)

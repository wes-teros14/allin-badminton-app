/**
 * Makes src/assets/rabbit-faces.png: the Profile rabbit in all 66 looks of src/lib/rabbitLook.ts (6 furs x 11 headbands, 32 px each).
 * Run it again after an edit of src/assets/nav/profile.png.
 *
 * Run from badminton-v2: npx vite-node scripts/pixel-icons/build_rabbit_faces.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync, inflateSync } from 'node:zlib'
import { BANDS, FURS, rabbitCell } from '../../src/lib/rabbitLook.ts'

const SIZE = 32, ROWS = 11
const png = readFileSync('src/assets/nav/profile.png')
if (png.readUInt32BE(16) !== SIZE || png[24] !== 8 || png[25] !== 3 || png[28] !== 0) throw new Error('profile.png must be 32 x 32 with an 8 bit palette')

const parts = {}, data = []
for (let at = 8; at < png.length; ) {
  const length = png.readUInt32BE(at), type = png.toString('latin1', at + 4, at + 8), body = png.subarray(at + 8, at + 8 + length)
  if (type === 'IDAT') data.push(body)
  else parts[type] = body
  at += 12 + length
}

/** The palette number of each pixel, with the PNG line filters removed. */
const raw = inflateSync(Buffer.concat(data)), pixels = Buffer.alloc(SIZE * SIZE)
for (let y = 0; y < SIZE; y++) {
  const filter = raw[y * (SIZE + 1)]
  for (let x = 0; x < SIZE; x++) {
    const a = x ? pixels[y * SIZE + x - 1] : 0, b = y ? pixels[(y - 1) * SIZE + x] : 0, c = x && y ? pixels[(y - 1) * SIZE + x - 1] : 0
    const p = a + b - c, near = [a, b, c].sort((i, j) => Math.abs(p - i) - Math.abs(p - j))[0]
    pixels[y * SIZE + x] = raw[y * (SIZE + 1) + 1 + x] + [0, a, b, (a + b) >> 1, near][filter]
  }
}
const colorOf = (i) => '#' + parts.PLTE.toString('hex', i * 3, i * 3 + 3)
const isClear = (i) => parts.tRNS !== undefined && i < parts.tRNS.length && parts.tRNS[i] === 0

const width = SIZE * FURS.length, height = SIZE * ROWS, out = Buffer.alloc((width * 4 + 1) * height)
for (const group of ['M', 'F', 'N'])
  BANDS[group].forEach((band, b) => FURS.forEach((fur, f) => {
    const swap = { '#878ea1': fur[0], '#4b5168': fur[1], '#ab6aff': band[0], '#7c4af9': band[1], '#ffeb6f': band[2] }
    const cell = rabbitCell({ group, fur: f, band: b })
    pixels.forEach((index, i) => {
      if (isClear(index)) return
      const color = swap[colorOf(index)] ?? colorOf(index)
      const x = cell.x * SIZE + (i % SIZE), y = cell.y * SIZE + Math.floor(i / SIZE)
      out.write(color.slice(1) + 'ff', y * (width * 4 + 1) + 1 + x * 4, 'hex')
    })
  }))

const chunk = (type, body) => {
  const named = Buffer.concat([Buffer.from(type, 'latin1'), body]), size = Buffer.alloc(4), check = Buffer.alloc(4)
  size.writeUInt32BE(body.length)
  check.writeUInt32BE(crc32(named))
  return Buffer.concat([size, named, check])
}
const head = Buffer.alloc(13)
head.writeUInt32BE(width, 0)
head.writeUInt32BE(height, 4)
head.set([8, 6, 0, 0, 0], 8)
writeFileSync('src/assets/rabbit-faces.png', Buffer.concat([png.subarray(0, 8), chunk('IHDR', head), chunk('IDAT', deflateSync(out, { level: 9 })), chunk('IEND', Buffer.alloc(0))]))
console.log(`rabbit-faces.png: ${width} x ${height}`)

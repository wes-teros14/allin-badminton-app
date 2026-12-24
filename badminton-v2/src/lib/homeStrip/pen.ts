/**
 * Drawing tools for the Home strip. One unit is 2 CSS px; the canvas has 2 px for each unit, so the rabbits
 * (drawn at half a unit for each pixel) have the same pixel size as the Home icon.
 * Colors are the art palette of DESIGN.md.
 */

export const INK = '#29131A', WHITE = '#FFFFFF', WALL = '#4E2A61', PURPLE = '#6F3E87', LILAC = '#D8B4F0', VIOLET = '#AB6AFF'
export const NIGHT = '#3F3B5F', FLOOR = '#2E674D', FLOOR_DARK = '#054030', GREEN = '#60D173'
export const SILVER = '#D8DDE5', GRAY = '#878EA1', SLATE = '#4B5168'
export const YELLOW = '#FFEB6F', GOLD = '#FFC355', ORANGE = '#FF8846', RED = '#F4103C'
export const PINK = '#FF5D9B', PINK_LIGHT = '#F296FF', SKY = '#85EAFF', BLUE_LIGHT = '#3AB3FF', BLUE = '#0672F8'

/** Height of the strip, the row the feet stand on, and the top of the net. All in units. */
export const H = 48, FEET = 43, NET_TOP = 20

export const half = (v: number) => Math.round(v * 2) / 2

const DIGITS = [
  'aaa,a.a,a.a,a.a,aaa', '.a.,aa.,.a.,.a.,aaa', 'aaa,..a,aaa,a..,aaa', 'aaa,..a,.aa,..a,aaa', 'a.a,a.a,aaa,..a,..a',
  'aaa,a..,aaa,..a,aaa', 'aaa,a..,aaa,a.a,aaa', 'aaa,..a,..a,.a.,.a.', 'aaa,a.a,aaa,a.a,aaa', 'aaa,a.a,aaa,..a,aaa',
]
/** 5 rows for each letter; `a` is a filled pixel. */
const LETTERS: Record<string, string> = {
  A: 'aaa,a.a,aaa,a.a,a.a', B: 'aa.,a.a,aa.,a.a,aa.', C: 'aaa,a..,a..,a..,aaa', D: 'aa.,a.a,a.a,a.a,aa.', E: 'aaa,a..,aa.,a..,aaa',
  F: 'aaa,a..,aa.,a..,a..', G: 'aaa,a..,a.a,a.a,aaa', H: 'a.a,a.a,aaa,a.a,a.a', I: 'a,a,a,a,a', J: '..a,..a,..a,a.a,aaa',
  K: 'a.a,a.a,aa.,a.a,a.a', L: 'a..,a..,a..,a..,aaa', M: 'a...a,aa.aa,a.a.a,a...a,a...a', N: 'a..a,aa.a,a.aa,a..a,a..a',
  O: 'aaa,a.a,a.a,a.a,aaa', P: 'aaa,a.a,aaa,a..,a..', Q: 'aaa,a.a,a.a,aaa,..a', R: 'aaa,a.a,aa.,a.a,a.a', S: 'aaa,a..,aaa,..a,aaa',
  T: 'aaa,.a.,.a.,.a.,.a.', U: 'a.a,a.a,a.a,a.a,aaa', V: 'a.a,a.a,a.a,a.a,.a.', W: 'a...a,a...a,a.a.a,aa.aa,a...a', X: 'a.a,a.a,.a.,a.a,a.a',
  Y: 'a.a,a.a,.a.,.a.,.a.', Z: 'aaa,..a,.a.,a..,aaa', ' ': '.,.,.,.,.', '&': '.a.,a.a,.a.,a.a,.aa', '-': '..,..,aa,..,..', '!': 'a,a,a,.,a',
  ':': '.,a,.,a,.',
}
DIGITS.forEach((d, i) => { LETTERS[String(i)] = d })
const glyph = (c: string) => (LETTERS[c] ?? '...,...,...,...,...').split(',')

/** Only the characters that the pixel letters have. */
export const plain = (s: string | null | undefined) =>
  (s ?? '').normalize('NFD').replace(/[^\w &!:-]/g, '').replace(/_/g, ' ').toUpperCase().trim()

export const textWidth = (s: string, z: number) => [...s].reduce((w, c) => w + glyph(c)[0].length + 1, -1) * z

/** Words on as few lines as fit in `max` units. A word that is too long gets its own line. */
export function wrapWords(s: string, z: number, max: number): string[] {
  const lines: string[] = []
  for (const word of s.split(/\s+/).filter(Boolean)) {
    const last = lines.length - 1
    const joined = last >= 0 ? `${lines[last]} ${word}` : word
    if (last >= 0 && textWidth(joined, z) <= max) lines[last] = joined
    else lines.push(word)
  }
  return lines
}

export type Sprites = Record<string, HTMLImageElement>

export function makePen(g: CanvasRenderingContext2D) {
  const fill = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h) }
  /** A block on the 1-unit grid. */
  const px = (x: number, y: number, w: number, h: number, c: string) => fill(Math.round(x), Math.round(y), w, h, c)
  const grid = (x: number, y: number, rows: string[], colors: Record<string, string>) =>
    rows.forEach((row, j) => [...row].forEach((q, i) => { if (colors[q]) px(Math.round(x) + i, Math.round(y) + j, 1, 1, colors[q]) }))

  /** `low` colors the last two rows; `edge` draws an outline. */
  function text(s: string, x: number, y: number, z: number, top: string, low?: string, edge?: string) {
    const each = (paint: (px: number, py: number, row: number) => void) => {
      let left = x
      for (const c of s) {
        const rows = glyph(c)
        rows.forEach((row, j) => [...row].forEach((q, i) => { if (q === 'a') paint(left + i * z, y + j * z, j) }))
        left += (rows[0].length + 1) * z
      }
    }
    if (edge) each((a, b) => fill(a - 0.5, b - 0.5, z + 1, z + 1, edge))
    each((a, b, j) => fill(a, b, z, z, low && j > 2 ? low : top))
  }
  const centered = (s: string, mid: number, y: number, z: number, top: string, low?: string, edge?: string) =>
    text(s, half(mid - textWidth(s, z) / 2), y, z, top, low, edge)

  /** A sign on two strings from the ceiling. */
  function sign(x: number, y: number, w: number, h: number, bg: string, line: string) {
    fill(x + 3, 0, 1, y, SLATE)
    fill(x + w - 4, 0, 1, y, SLATE)
    fill(x - 0.5, y - 0.5, w + 1, h + 1, INK)
    fill(x, y, w, h, bg)
    fill(x, y + h - 1, w, 1, line)
  }

  function image(img: HTMLImageElement, x: number, y: number, w: number, h: number, flip = false) {
    if (!flip) { g.drawImage(img, x, y, w, h); return }
    g.save()
    g.translate(x + w, y)
    g.scale(-1, 1)
    g.drawImage(img, 0, 0, w, h)
    g.restore()
  }

  /** x, y is the cork; the feathers point away from the direction of flight. */
  function shuttle(x: number, y: number, vx: number, vy: number) {
    const a = Math.atan2(vy, vx), c = Math.cos(a), s = Math.sin(a)
    for (let k = 6; k >= 2; k--) {
      const w = (k - 1) / 2
      for (let j = -w; j <= w; j += 0.5) px(x - c * k - s * j, y - s * k + c * j, 1, 1, k === 4 ? SILVER : WHITE)
    }
    px(x - 1, y - 1, 2, 2, GOLD)
  }

  function disc(x: number, y: number, r: number, c: string) {
    for (let j = -r; j <= r; j++) {
      const w = Math.round(Math.sqrt((r + 0.4) ** 2 - j * j) - 0.5)
      px(x - w, y + j, w * 2 + 1, 1, c)
    }
  }

  return { fill, px, grid, text, centered, sign, image, shuttle, disc, digit: (n: number) => DIGITS[n].split(',') }
}

export type Pen = ReturnType<typeof makePen>

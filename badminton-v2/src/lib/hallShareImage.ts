/**
 * The two share images of the pixel skin ("Hall", owner, 2026-12-26; POC: temporary_files/pixel-share-poc.html):
 * the session leaderboard with a podium, and "First on court" with courts from above.
 *
 * Only the pixel skin loads this file (`renderLeaderboardShareImage`, `renderShareImage`). Text sizes are multiples of 8, so each
 * font pixel is a whole number of pixels, and pixel art shows at whole multiples. Photos are not pixelated.
 */
import { loadPlayerFaces, type PlayerFace } from '@/hooks/usePlayerFace'
import { groupByRank } from '@/lib/denseRank'
import { COURT_GAP, PLAIN_FLOOR, PODIUM_FLOOR, courtHeight, courtLines, planHall } from '@/lib/hallPlan'
import type { LeaderboardShareContent, LeaderboardShareEntry } from '@/lib/leaderboardShareImage'
import { pixelCircle, type Ring, type Shade } from '@/lib/pixelCircle'
import { BEHIND, rabbitCell, rabbitLook } from '@/lib/rabbitLook'
import { WIDTH, loadPhoto, type ShareContent, type SharePlayer } from '@/lib/sessionShareImage'
import rabbitFaces from '@/assets/rabbit-faces.png'
import place1 from '@/assets/ranks/rank-1-gold.png'
import place2 from '@/assets/ranks/rank-2-silver.png'
import place3 from '@/assets/ranks/rank-3-bronze.png'
import orangeRabbit from '@/assets/home-strip/orange-ready.png'
import grayRabbit from '@/assets/home-strip/gray-ready.png'
import backUp from '@/assets/home-strip/crowd-back-up.png'
import backTilt from '@/assets/home-strip/crowd-back-tilt.png'
import backCheer from '@/assets/home-strip/crowd-back-cheer.png'
import backFlop from '@/assets/home-strip/crowd-back-flop.png'
import frontUp from '@/assets/home-strip/crowd-front-up.png'
import frontTilt from '@/assets/home-strip/crowd-front-tilt.png'
import frontCheer from '@/assets/home-strip/crowd-front-cheer.png'
import frontFlop from '@/assets/home-strip/crowd-front-flop.png'

const ART = { rabbitFaces, place1, place2, place3, orangeRabbit, grayRabbit, backUp, backTilt, backCheer, backFlop, frontUp, frontTilt, frontCheer, frontFlop }
type Art = Record<keyof typeof ART, HTMLImageElement>

/** Art colors from DESIGN.md. */
const INK = '#29131A', WALL = '#4E2A61', PURPLE = '#6F3E87', MIDDLE = '#A672C6', LILAC = '#D8B4F0', FLOOR = '#2E674D', FLOOR_DARK = '#054030'
const WHITE = '#FFFFFF', YELLOW = '#FFEB6F', GOLD = '#FFC355', SILVER = '#D8DDE5', SLATE = '#4B5168', TEXT = '#1B1220', SOFT = '#6B5F73'
type Tone = Record<Shade, string>
/** Court lines inside the white edge. Softer than the names. */
const COURT_LINE = 'rgb(255 255 255 / 0.55)'
const PURPLE_TONE: Tone = { ink: INK, light: LILAC, middle: MIDDLE, dark: PURPLE }
const PLACE_TONES: Tone[] = [
  { ink: INK, light: YELLOW, middle: GOLD, dark: '#A86E10' },
  { ink: INK, light: WHITE, middle: SILVER, dark: '#878EA1' },
  { ink: INK, light: '#DAAEA6', middle: '#DF7B4D', dark: '#A24A37' },
]

const EDGE = 48
/** The pixel font. A character that it does not have (an emoji in the notes) shows in Geist. */
const FONT = '"Tayo Pixel", "Geist Variable", sans-serif'

type Align = 'left' | 'center' | 'right'
interface Person extends SharePlayer { photo: HTMLImageElement | null; face: PlayerFace | undefined }

function makePen(g: CanvasRenderingContext2D, art: Art) {
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  const wide = (s: string, size: number) => {
    g.font = `${size}px ${FONT}`
    return g.measureText(s).width - size / 8
  }
  /** `y` is the top of the capitals. */
  const text = (s: string, x: number, y: number, size: number, color: string, align: Align = 'left') => {
    const w = wide(s, size)
    g.fillStyle = color
    g.textAlign = 'left'
    g.textBaseline = 'alphabetic'
    g.fillText(s, Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x), Math.round(y + (size * 7) / 8))
  }
  /** The first of `sizes` (largest first) that fits. If none fits, the smallest with an ellipsis. */
  const fit = (s: string, max: number, sizes: readonly number[]): [string, number] => {
    const size = sizes.find((z) => wide(s, z) <= max)
    if (size) return [s, size]
    const smallest = sizes[sizes.length - 1]
    let cut = [...s]
    while (cut.length > 1 && wide(cut.join('') + '…', smallest) > max) cut = cut.slice(0, -1)
    return [cut.join('') + '…', smallest]
  }
  /** Words or parts on as few lines as fit. A part that is wider than a line breaks at its words. */
  const wrap = (parts: readonly string[], joint: string, size: number, max: number): string[] => {
    const lines: string[] = []
    for (const part of parts) {
      const last = lines[lines.length - 1]
      if (last !== undefined && wide(last + joint + part, size) <= max) lines[lines.length - 1] = last + joint + part
      else if (wide(part, size) <= max) lines.push(part)
      else if (part.includes(' ')) lines.push(...wrap(part.split(' '), ' ', size, max))
      else lines.push(fit(part, max, [size])[0])
    }
    return lines
  }
  /** A name on one line in the largest size that fits, else on two lines at a space or a hyphen. */
  const nameLines = (s: string, max: number, sizes: readonly number[]): { lines: string[]; size: number; width: number } => {
    const smallest = sizes[sizes.length - 1], at = [...s.matchAll(/[ -]/g)].map((m) => m.index + 1)
    if (wide(s, smallest) <= max || at.length === 0) {
      const [line, size] = fit(s, max, sizes)
      return { lines: [line], size, width: wide(line, size) }
    }
    // The break that makes the longer line shortest.
    const pairs = at.map((i) => [s.slice(0, i).trim(), s.slice(i)]).sort((a, b) => Math.max(...a.map((l) => wide(l, smallest))) - Math.max(...b.map((l) => wide(l, smallest))))
    const lines = pairs[0].map((line) => fit(line, max, [smallest])[0])
    return { lines, size: smallest, width: Math.max(...lines.map((l) => wide(l, smallest))) }
  }
  /** Draws `nameLines`. `y` is the middle. */
  const name = (s: string, x: number, y: number, max: number, sizes: readonly number[], color: string, align: Align = 'left') => {
    const { lines, size } = nameLines(s, max, sizes)
    lines.forEach((line, i) => text(line, x, y + (lines.length === 1 ? -(size * 7) / 16 : i === 0 ? -size - 1 : 5), size, color, align))
  }
  const picture = (name: keyof Art, x: number, y: number, scale: number, flip = false) => {
    const img = art[name], w = img.naturalWidth * scale
    g.imageSmoothingEnabled = false
    g.save()
    g.translate(Math.round(x) + (flip ? w : 0), Math.round(y))
    if (flip) g.scale(-1, 1)
    g.drawImage(img, 0, 0, w, img.naturalHeight * scale)
    g.restore()
  }
  /** A box with an ink line, the corner pixels left out, and an optional shaded bottom edge. */
  const frame = (x: number, y: number, w: number, h: number, fill: string, low?: string) => {
    box(x + 6, y, w - 12, h, INK)
    box(x, y + 6, w, h - 12, INK)
    box(x + 6, y + 6, w - 12, h - 12, fill)
    if (low) box(x + 6, y + h - 15, w - 12, 9, low)
  }
  /** Round photo border of 26 cells. Without a photo: the player's rabbit. */
  const face = (person: Person, x: number, y: number, cell: number, rings: readonly Ring[], tone: Tone = PURPLE_TONE) => {
    const size = 26 * cell, circle = pixelCircle(26, rings), line = rings.length * cell
    g.save()
    g.translate(Math.round(x), Math.round(y))
    g.save()
    g.clip(new Path2D(circle.inside(cell)))
    if (person.photo) {
      const { naturalWidth: w, naturalHeight: h } = person.photo, side = Math.min(w, h), inner = size - 2 * line
      g.imageSmoothingEnabled = true
      g.imageSmoothingQuality = 'high'
      g.drawImage(person.photo, (w - side) / 2, (h - side) / 2, side, side, line, line, inner, inner)
    } else {
      const look = rabbitLook(person.playerId ?? person.name, person.face?.gender ?? null), from = rabbitCell(look)
      const scale = Math.max(1, Math.floor((size - 2 * line + cell) / 32)), at = Math.round((size - 32 * scale) / 2)
      g.fillStyle = BEHIND[look.group]
      g.fillRect(0, 0, size, size)
      g.imageSmoothingEnabled = false
      g.drawImage(art.rabbitFaces, from.x * 32, from.y * 32, 32, 32, at, at, 32 * scale, 32 * scale)
    }
    g.restore()
    g.scale(cell, cell)
    for (const { shade, d } of circle.parts) {
      g.fillStyle = tone[shade]
      g.fill(new Path2D(d))
    }
    g.restore()
  }
  const medal = (rank: number, x: number, y: number, scale: number) => picture(`place${rank}` as 'place1' | 'place2' | 'place3', x, y, scale)

  /** The wall with the crowd, the floor, and a sign on two strings with the session name and the date. */
  const hall = (height: number, floor: number, floorColor: string, title: string, date: string, signWidth: number) => {
    box(0, 0, WIDTH, height, WALL)
    const back = ['backUp', 'backCheer', 'backUp', 'backCheer'] as const, front = ['frontCheer', 'frontFlop', 'frontUp', 'frontTilt'] as const
    for (let i = 0, x = -20; x < WIDTH; i++, x += 81) picture(i % 3 === 1 ? 'backTilt' : i % 5 === 3 ? 'backFlop' : back[i % 4], x, floor - 150, 3)
    for (let i = 0, x = -60; x < WIDTH; i++, x += 87) picture(front[(i * 3) % 4], x, floor - 108, 3)
    box(0, floor, WIDTH, height - floor, floorColor)
    box(0, floor, WIDTH, 6, INK)

    const [name, size] = fit(title, signWidth - 80, [56, 48, 40, 32])
    const w = Math.max(wide(name, size), wide(date, 32)) + 80, x = Math.round((WIDTH - w) / 2)
    box(x + 48, 0, 6, 14, SLATE)
    box(x + w - 54, 0, 6, 14, SLATE)
    frame(x, 14, w, size + 92, PURPLE, GOLD)
    text(name, WIDTH / 2, 36, size, WHITE, 'center')
    text(date, WIDTH / 2, size + 50, 32, YELLOW, 'center')
  }

  return { box, wide, text, fit, wrap, nameLines, name, picture, frame, face, medal, hall }
}
type Pen = ReturnType<typeof makePen>

type Row = LeaderboardShareEntry & { person: Person }

function drawLeaderboard(pen: Pen, content: LeaderboardShareContent, rows: readonly Row[]): number {
  const places = groupByRank(rows), plan = planHall(places.map((p) => p.items.length))
  const floor = plan.hasPodium ? PODIUM_FLOOR : PLAIN_FLOOR
  pen.hall(plan.height, floor, FLOOR, content.title, content.dateLine, 960)
  pen.box(0, floor + 18, WIDTH, 6, WHITE)

  if (plan.hasPodium) {
    // Second on the left, first in the middle, third on the right.
    for (const [index, middle, blockHeight] of [[1, 214, 162], [0, 540, 186], [2, 866, 142]]) {
      const players = places[index].items, top = floor - blockHeight, blockWidth = 314
      pen.frame(middle - blockWidth / 2, top, blockWidth, blockHeight + 6, PURPLE, WALL)
      pen.box(middle - blockWidth / 2 + 6, top + 6, blockWidth - 12, 9, MIDDLE)

      const cell = index === 0 ? 6 : 5, size = 26 * cell, rings: Ring[] = ['ink', 'purple', 'purple']
      const left = players.length === 1 ? middle - size / 2 : middle - size - 6
      players.forEach((r, i) => pen.face(r.person, left + i * (size - 16), top - size + cell, cell, rings, PLACE_TONES[index]))
      pen.medal(index + 1, players.length === 1 ? middle + size / 2 - 34 : middle + size - 52, top - 64, 2)

      // Two names share a line only if both are complete. Else each has its own line.
      const room = blockWidth - 36, both = players.map((r) => r.displayName).join(' & '), isOneLine = players.length === 1 || pen.wide(both, 32) <= room
      const lines = isOneLine ? [both] : players.map((r) => r.displayName)
      const nameSize = Math.min(...lines.map((l) => pen.fit(l, room, isOneLine ? [48, 40, 32, 24] : [32, 24])[1])), namesHeight = lines.length * (nameSize + 6) - 6
      const y = top + 15 + (blockHeight - 15 - namesHeight - 12 - 48) / 2
      lines.forEach((l, i) => pen.text(pen.fit(l, room, [nameSize])[0], middle, y + i * (nameSize + 6), nameSize, WHITE, 'center'))
      const percent = `${players[0].winRate}%`, games = [...new Set(players.map((r) => `${r.wins}W ${r.losses}L`))]
      const a = pen.wide(percent, 48), start = middle - (a + 16 + Math.max(...games.map((g) => pen.wide(g, 24)))) / 2, base = y + namesHeight + 12
      pen.text(percent, start, base, 48, YELLOW)
      games.forEach((g, i) => pen.text(g, start + a + 16, games.length === 1 ? base + 21 : base - 4 + i * 27, 24, SILVER))
    }
  }

  const listed = plan.hasPodium ? places.slice(3).flatMap((p) => p.items) : rows
  const gap = 24, w = (WIDTH - 2 * EDGE - gap * (plan.cols - 1)) / plan.cols, h = plan.rowHeight, isBig = plan.cols === 1
  for (let c = 0; c < plan.cols; c++) {
    const part = listed.slice(c * plan.perColumn, (c + 1) * plan.perColumn), x = EDGE + c * (w + gap)
    if (part.length === 0) continue
    pen.frame(x, plan.listTop, w, part.length * h + 21, WHITE, LILAC)
    part.forEach((r, i) => {
      const top = plan.listTop + 6 + i * h, middle = top + h / 2, scale = isBig ? 3 : 2
      if (i > 0) for (let dot = x + 18; dot < x + w - 18; dot += 12) pen.box(dot, top - 3, 6, 6, LILAC)
      let at = x + (isBig ? 18 : 12)
      if (r.rank <= 3) pen.medal(r.rank, at, middle - 16 * scale, scale)
      else pen.text(String(r.rank), at + 16 * scale, middle - (isBig ? 21 : 17), isBig ? 48 : 40, TEXT, 'center')
      at += 32 * scale + (isBig ? 18 : 8)
      pen.face(r.person, at, middle - 39, 3, ['ink', 'purple'])
      at += 78 + (isBig ? 24 : 6)

      const right = x + w - (isBig ? 24 : 18), percent = `${r.winRate}%`, games = `${r.wins}W ${r.losses}L`, big = isBig ? 56 : 40
      pen.text(percent, right, middle - (isBig ? 38 : 32), big, TEXT, 'right')
      pen.text(games, right, middle + (isBig ? 22 : 14), 24, SOFT, 'right')
      const room = right - Math.max(pen.wide(percent, big), pen.wide(games, 24)) - (isBig ? 18 : 8) - at
      pen.name(r.displayName, at, middle, room, isBig ? [56, 48, 40, 32] : [40, 32, 24], TEXT)
    })
  }
  return plan.height
}

function drawFirstOnCourt(pen: Pen, content: ShareContent, games: Array<{ gameNumber: number; team1: Person[]; team2: Person[] }>, height: number): number {
  const floor = 270, middle = WIDTH / 2, room = WIDTH - 2 * EDGE
  pen.hall(height, floor, FLOOR_DARK, content.title, content.dateLine, 960)
  pen.picture('orangeRabbit', 12, floor - 152, 2, true)
  pen.picture('grayRabbit', WIDTH - 196, floor - 152, 2)

  let y = floor + 34
  const facts = [...(content.detailLine?.split(/\s+·\s+/) ?? []), ...(content.venue ? [content.venue] : [])]
  // One large line, or more lines in the small size, so that three courts still fit.
  const factSize = pen.wide(facts.join(' · '), 40) <= room ? 40 : 32
  for (const line of pen.wrap(facts, ' · ', factSize, room)) {
    pen.text(line, middle, y, factSize, WHITE, 'center')
    y += factSize === 40 ? 58 : 48
  }
  const notes = content.chips.length > 0 ? pen.wrap(content.chips, ' · ', 32, room) : pen.wrap((content.noteText ?? '').split(/\s+/).filter(Boolean), ' ', 32, room)
  for (const line of notes) {
    pen.text(line, middle, y, 32, LILAC, 'center')
    y += 48
  }
  if (games.length === 0) return y + 24

  y += 20
  pen.text('First on court', middle, y, 48, YELLOW, 'center')
  y += 66
  const h = courtHeight(y, games.length), lines = courtLines(room, h), nameRoom = room / 2 - 228, nameSizes = [48, 40, 32]
  for (const game of games) {
    pen.box(EDGE, y, room, h, WHITE)
    // Each team has its own color, so it is clear who plays together.
    pen.box(EDGE + 6, y + 6, room / 2 - 6, h - 12, FLOOR)
    pen.box(middle, y + 6, room / 2 - 6, h - 12, WALL)
    pen.box(EDGE + 6, y + lines.side, room - 12, 6, COURT_LINE)
    pen.box(EDGE + 6, y + h - lines.side - 6, room - 12, 6, COURT_LINE)
    for (const side of [0, 1]) {
      const short = side === 0 ? middle - lines.short - 3 : middle + lines.short - 3
      pen.box(short, y + 6, 6, h - 12, COURT_LINE)
      pen.box(side === 0 ? EDGE + lines.back : EDGE + room - lines.back - 6, y + 6, 6, h - 12, COURT_LINE)
      pen.box(side === 0 ? EDGE + 6 : short + 6, y + h / 2 - 3, room / 2 - lines.short - 9, 6, COURT_LINE)
    }
    for (let net = y - 9; net < y + h + 9; net += 12) {
      pen.box(middle - 9, net, 18, 6, INK)
      pen.box(middle - 9, net + 6, 18, 6, SILVER)
    }
    ;[game.team1, game.team2].forEach((team, side) => team.forEach((person, i) => {
      const line = y + h / 2 + (i === 0 ? -lines.player : lines.player), x = side === 0 ? EDGE + 22 : EDGE + room - 126
      pen.face(person, x, line - 52, 4, ['ink', 'purple', 'purple'])
      // The short service line has a gap where a long name crosses it.
      const name = pen.nameLines(person.name, nameRoom, nameSizes)
      if (144 + name.width > room / 2 - lines.short - 12) {
        const gap = name.lines.length === 1 ? 54 : 80
        pen.box(side === 0 ? middle - lines.short - 3 : middle + lines.short - 3, line - gap / 2, 6, gap, side === 0 ? FLOOR : WALL)
      }
      pen.name(person.name, side === 0 ? x + 122 : x - 18, line, nameRoom, nameSizes, WHITE, side === 0 ? 'left' : 'right')
    }))
    // The number of the game hangs on the net.
    pen.frame(middle - 69, y + h / 2 - 54, 138, 108, PURPLE)
    pen.text('Game', middle, y + h / 2 - 38, 32, WHITE, 'center')
    pen.text(String(game.gameNumber), middle, y + h / 2 - 1, 48, YELLOW, 'center')
    y += h + COURT_GAP
  }
  return y + 12
}

let loadedArt: Promise<Art> | null = null
/** The pictures come from the app itself. After a failed load the next share tries again. */
function loadArt(): Promise<Art> {
  loadedArt ??= Promise.all(
    Object.entries(ART).map(async ([name, url]) => {
      const img = new Image()
      img.src = url
      await img.decode()
      return [name, img] as const
    }),
  ).then((pairs) => Object.fromEntries(pairs) as Art).catch((e: unknown) => { loadedArt = null; throw e })
  return loadedArt
}

async function loadPeople(players: readonly SharePlayer[]): Promise<(player: SharePlayer) => Person> {
  const urls = [...new Set(players.map((p) => p.avatarUrl).filter((u): u is string => !!u))]
  const [photos, faces] = await Promise.all([Promise.all(urls.map(loadPhoto)), loadPlayerFaces()])
  const byUrl = new Map(urls.map((u, i) => [u, photos[i]]))
  return (p) => ({ ...p, photo: byUrl.get(p.avatarUrl ?? '') ?? null, face: p.playerId ? faces.get(p.playerId) : undefined })
}

/** Measures with one draw, then draws the picture at its real height. */
async function render(paint: (pen: Pen, height: number) => number): Promise<Blob> {
  const [art] = await Promise.all([
    loadArt(),
    // Canvas text does not wait for a web font. Geist is a good second choice, so a failed load is not an error.
    Promise.all([document.fonts.load('32px "Tayo Pixel"'), document.fonts.load('32px "Geist Variable"')]).catch(() => []),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = 10
  const g = canvas.getContext('2d')
  if (!g) throw new Error('Canvas is not available')
  canvas.height = Math.ceil(paint(makePen(g, art), 10))
  paint(makePen(g, art), canvas.height)
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create the image'))), 'image/png'))
}

export async function renderHallLeaderboard(content: LeaderboardShareContent): Promise<Blob> {
  const players = content.rows.map((r) => ({ name: r.displayName, avatarUrl: r.avatarUrl, playerId: r.playerId }))
  const person = await loadPeople(players)
  const rows = content.rows.map((r, i) => ({ ...r, person: person(players[i]) }))
  return render((pen) => drawLeaderboard(pen, content, rows))
}

export async function renderHallSession(content: ShareContent): Promise<Blob> {
  const person = await loadPeople(content.games.flatMap((g) => [...g.team1, ...g.team2]))
  const games = content.games.map((g) => ({ gameNumber: g.gameNumber, team1: g.team1.map(person), team2: g.team2.map(person) }))
  return render((pen, height) => drawFirstOnCourt(pen, content, games, height))
}

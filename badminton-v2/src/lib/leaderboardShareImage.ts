import { groupByRank } from '@/lib/denseRank'
import { isPixelSkin } from '@/lib/skin'
import {
  C, MONO, PAD, SANS, WIDTH, drawAvatar, fitText, formatShareDate, loadPhoto, roundRect,
} from '@/lib/sessionShareImage'

// ---------------------------------------------------------------------------
// Session leaderboard share image
//
// The Leaderboard tab of a session (/sessions/:id) as one picture for the group chat, so nobody has to
// screenshot and crop it. Same canvas approach, colours and fonts as the first-on-court picture
// (sessionShareImage.ts), and the same shape as the tab: one card per place, a tied place is one card
// with one rank disc and its players stacked inside. Whatever the head-count, the whole board is in
// ONE image: a small session reads as a single column of big rows, a big one flows into two columns
// and the rows tighten, and the picture only grows taller when even that is not enough.
// ---------------------------------------------------------------------------

/** What the Leaderboard tab holds per player. `rank` is dense: an equal win rate shares the place. */
export interface LeaderboardShareEntry {
  /** Gives the player's rabbit in the pixel skin. */
  playerId?: string
  rank: number
  displayName: string
  avatarUrl: string | null
  winRate: number
  wins: number
  losses: number
}

export interface LeaderboardShareContent {
  title: string
  dateLine: string
  rows: LeaderboardShareEntry[]
}

/** Entries arrive ranked and ordered, exactly as the tab shows them. */
export function buildLeaderboardShareContent(
  session: { name: string; date: string },
  entries: readonly LeaderboardShareEntry[],
): LeaderboardShareContent {
  return {
    title: session.name,
    dateLine: formatShareDate(session.date),
    rows: [...entries],
  }
}

export interface RankingPlan {
  cols: 1 | 2
  /** Height of one player's line; a place with N players is a card N lines tall. */
  lineH: number
  /** Index of the first place (tie group) in each column. */
  colStarts: number[]
  /** Height of the tallest column. */
  height: number
}

/** Up to this many players the board is one column of big rows. */
const SINGLE_COLUMN_MAX = 9
/** Height the ranking aims to stay inside; beyond it the lines tighten, then the picture grows. */
const RANKING_TARGET_H = 880
const BIG_LINE_H = 100
const MAX_TWO_COL_LINE_H = 84
const MIN_LINE_H = 48
/** Space between two place cards. */
const CARD_GAP = 12

/** Height of the places `from`..`to` (exclusive) stacked in one column. */
function columnHeight(sizes: readonly number[], from: number, to: number, lineH: number): number {
  if (to <= from) return 0
  let lines = 0
  for (let i = from; i < to; i++) lines += sizes[i]
  return lines * lineH + (to - from - 1) * CARD_GAP
}

/** The split of places into two columns (a place never splits) that makes the taller column shortest. */
function bestSplit(sizes: readonly number[], lineH: number): { split: number; height: number } {
  let best = { split: 1, height: Infinity }
  for (let k = 1; k < sizes.length; k++) {
    const height = Math.max(columnHeight(sizes, 0, k, lineH), columnHeight(sizes, k, sizes.length, lineH))
    if (height < best.height) best = { split: k, height }
  }
  return best
}

/**
 * How the ranking is laid out. `sizes` is the number of players in each place, best place first (1 for
 * an untied place). Pure, so the thresholds are testable.
 */
export function planRanking(sizes: readonly number[]): RankingPlan {
  const lines = sizes.reduce((a, b) => a + b, 0)

  if (lines <= SINGLE_COLUMN_MAX) {
    return { cols: 1, lineH: BIG_LINE_H, colStarts: [0], height: columnHeight(sizes, 0, sizes.length, BIG_LINE_H) }
  }
  // A single place holding everyone cannot be split across columns.
  if (sizes.length < 2) {
    const lineH = Math.max(MIN_LINE_H, Math.min(MAX_TWO_COL_LINE_H, Math.floor(RANKING_TARGET_H / lines)))
    return { cols: 1, lineH, colStarts: [0], height: columnHeight(sizes, 0, 1, lineH) }
  }

  for (let lineH = MAX_TWO_COL_LINE_H; lineH >= MIN_LINE_H; lineH -= 2) {
    const { split, height } = bestSplit(sizes, lineH)
    if (height <= RANKING_TARGET_H) return { cols: 2, lineH, colStarts: [0, split], height }
  }
  const { split, height } = bestSplit(sizes, MIN_LINE_H)
  return { cols: 2, lineH: MIN_LINE_H, colStarts: [0, split], height }
}

/** Top and bottom margin of the picture; the sides use PAD. */
const EDGE_PAD = 56

const MEDAL = ['#FFB200', '#B8B2C0', '#C98A55'] as const
const MEDAL_INK = '#1B1220'

type Photos = Map<string, HTMLImageElement | null>

/** `text` cut with an ellipsis so it is no wider than `max` at the current font. */
function ellipsize(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text
  let cut = text
  while (cut.length > 1 && ctx.measureText(cut + '…').width > max) cut = cut.slice(0, -1)
  return cut + '…'
}

function drawRankDisc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rank: number) {
  const medal = rank >= 1 && rank <= 3
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = medal ? MEDAL[rank - 1] : C.numberBg
  ctx.fill()
  ctx.fillStyle = medal ? MEDAL_INK : C.fg
  ctx.font = `800 ${Math.round(r * 0.95)}px ${SANS}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(rank), cx, cy + 1)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}

/** Paints the picture and returns its height. With `paint` false it only measures. */
function layout(ctx: CanvasRenderingContext2D, content: LeaderboardShareContent, photos: Photos, paint: boolean): number {
  const inner = WIDTH - PAD * 2
  let y = EDGE_PAD

  if (paint) {
    ctx.fillStyle = C.bg
    ctx.fillRect(0, 0, WIDTH, ctx.canvas.height)
  }

  // One small line on top, so the leaderboard gets nearly all of the picture: the session name at the
  // left, its date at the right.
  const headSize = 24
  y += headSize
  ctx.font = `700 ${headSize}px ${MONO}`
  const dateText = content.dateLine.toUpperCase()
  const dateW = ctx.measureText(dateText).width
  const titleText = ellipsize(ctx, content.title.toUpperCase(), inner - dateW - 28)
  if (paint) {
    ctx.fillStyle = C.gold
    ctx.font = `700 ${headSize}px ${MONO}`
    ctx.fillText(titleText, PAD, y)
    ctx.fillStyle = C.muted
    ctx.textAlign = 'right'
    ctx.fillText(dateText, WIDTH - PAD, y)
    ctx.textAlign = 'left'
  }
  y += 28

  const places = groupByRank(content.rows)
  const plan = planRanking(places.map((p) => p.items.length))
  const gutter = 28
  const colW = (inner - gutter * (plan.cols - 1)) / plan.cols
  const { lineH } = plan
  // Every size scales with the line height, so a roomy board and a packed one look alike.
  const discR = Math.round(lineH * 0.34)
  const avatarR = Math.min(discR, Math.round(lineH / 2 - 6))
  const pctSize = Math.round(lineH * 0.52)
  const lossSize = Math.max(19, Math.round(lineH * 0.33))
  const nameMax = Math.round(lineH * 0.5)
  const nameMin = Math.round(nameMax * 0.7)
  const rightW = Math.max(Math.round(pctSize * 3.2), Math.round(lossSize * 4.6))
  const edge = Math.round(lineH * 0.3)
  const gap = Math.round(lineH * 0.2)
  const radius = Math.round(lineH * 0.32)

  if (paint) {
    plan.colStarts.forEach((start, col) => {
      const end = plan.colStarts[col + 1] ?? places.length
      const x = PAD + col * (colW + gutter)
      let top = y
      for (let p = start; p < end; p++) {
        const place = places[p]
        const cardH = place.items.length * lineH

        ctx.fillStyle = C.card
        roundRect(ctx, x, top, colW, cardH, radius)
        ctx.fill()
        ctx.strokeStyle = C.border
        ctx.lineWidth = 2
        ctx.stroke()

        // One disc for the place, level with its first player.
        const discX = x + edge + discR
        drawRankDisc(ctx, discX, top + lineH / 2, discR, place.rank)
        const lineX = discX + discR + gap

        place.items.forEach((row, i) => {
          const lineTop = top + i * lineH
          const mid = lineTop + lineH / 2

          if (i > 0) {
            ctx.strokeStyle = C.border
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.moveTo(lineX - gap / 2, lineTop)
            ctx.lineTo(x + colW - edge, lineTop)
            ctx.stroke()
          }

          const cx = lineX + avatarR
          drawAvatar(ctx, cx, mid, avatarR, { name: row.displayName, avatarUrl: row.avatarUrl }, photos.get(row.avatarUrl ?? '') ?? null)

          const nameX = cx + avatarR + gap
          const name = fitText(ctx, row.displayName, 700, nameMax, nameMin, x + colW - rightW - nameX)
          ctx.fillStyle = C.fg
          ctx.font = `700 ${name.size}px ${SANS}`
          ctx.textBaseline = 'middle'
          ctx.fillText(name.text, nameX, mid + 1)

          ctx.textAlign = 'right'
          ctx.fillStyle = C.title
          ctx.font = `700 ${pctSize}px ${SANS}`
          ctx.fillText(`${row.winRate}%`, x + colW - edge, mid - lossSize * 0.55)
          ctx.fillStyle = C.muted
          ctx.font = `500 ${lossSize}px ${SANS}`
          ctx.fillText(`${row.wins}W ${row.losses}L`, x + colW - edge, mid + pctSize * 0.5)
          ctx.textAlign = 'left'
          ctx.textBaseline = 'alphabetic'
        })

        top += cardH + CARD_GAP
      }
    })
  }
  y += plan.height

  return y + EDGE_PAD
}

/** Draws the leaderboard picture. A photo that cannot be loaded falls back to initials. */
export async function renderLeaderboardShareImage(content: LeaderboardShareContent): Promise<Blob> {
  if (isPixelSkin()) return (await import('@/lib/hallShareImage')).renderHallLeaderboard(content)
  // Canvas text does not wait for web fonts; without this the first draw can silently use the system font.
  try {
    await Promise.all([
      document.fonts.load(`700 40px "Geist Variable"`),
      document.fonts.load(`400 40px "Geist Variable"`),
    ])
  } catch { /* system font is an acceptable fallback */ }

  const urls = [...new Set(content.rows.map((r) => r.avatarUrl).filter((u): u is string => !!u))]
  const loaded = await Promise.all(urls.map(loadPhoto))
  const photos: Photos = new Map(urls.map((u, i) => [u, loaded[i]]))

  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = 10
  const measureCtx = canvas.getContext('2d')
  if (!measureCtx) throw new Error('Canvas is not available')
  canvas.height = Math.ceil(layout(measureCtx, content, photos, false))
  const ctx = canvas.getContext('2d')!
  layout(ctx, content, photos, true)

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create the image'))), 'image/png'))
}

import {
  C, MONO, PAD, SANS, WIDTH, drawAvatar, fitText, formatShareDate, loadPhoto, roundRect,
} from '@/lib/sessionShareImage'

// ---------------------------------------------------------------------------
// Session leaderboard share image
//
// The Leaderboard tab of a session (/sessions/:id) as one picture for the group chat, so nobody has to
// screenshot and crop it. Same canvas approach, colours and fonts as the first-on-court picture
// (sessionShareImage.ts). Whatever the head-count, the whole board is in ONE image: a small session
// reads as a single column of big rows, a big one flows into two columns and the rows tighten, and
// the picture only grows taller when even that is not enough.
// ---------------------------------------------------------------------------

/** What the Leaderboard tab holds per player. `rank` is dense: an equal win rate shares the place. */
export interface LeaderboardShareEntry {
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

/** Entries arrive ranked and ordered, exactly as the tab shows them; a tied place repeats its number. */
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
  rowH: number
  rowsPerCol: number
}

/** Up to this many players the board is one column of big rows. */
const SINGLE_COLUMN_MAX = 9
/** Height the ranking aims to stay inside; beyond it the rows tighten, then the picture grows. */
const RANKING_TARGET_H = 792
const BIG_ROW_H = 88
const MAX_TWO_COL_ROW_H = 76
const MIN_ROW_H = 60

/** How the ranking is laid out for `count` players. Pure, so the thresholds are testable. */
export function planRanking(count: number): RankingPlan {
  if (count <= SINGLE_COLUMN_MAX) return { cols: 1, rowH: BIG_ROW_H, rowsPerCol: Math.max(count, 1) }
  const rowsPerCol = Math.ceil(count / 2)
  const fit = Math.floor(RANKING_TARGET_H / rowsPerCol)
  return { cols: 2, rowH: Math.max(MIN_ROW_H, Math.min(MAX_TWO_COL_ROW_H, fit)), rowsPerCol }
}

const MEDAL = ['#FFB200', '#B8B2C0', '#C98A55'] as const
const MEDAL_INK = '#1B1220'
const ROW_GAP = 12

type Photos = Map<string, HTMLImageElement | null>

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
  let y = PAD

  if (paint) {
    ctx.fillStyle = C.bg
    ctx.fillRect(0, 0, WIDTH, ctx.canvas.height)
    ctx.fillStyle = C.gold
    ctx.fillRect(0, 0, 14, ctx.canvas.height)
  }

  // Title and date
  const title = fitText(ctx, content.title, 700, 72, 44, inner)
  y += title.size
  if (paint) {
    ctx.fillStyle = C.title
    ctx.font = `700 ${title.size}px ${SANS}`
    ctx.fillText(title.text, PAD, y)
  }
  const dateLine = fitText(ctx, content.dateLine, 400, 38, 28, inner)
  y += 62
  if (paint) {
    ctx.fillStyle = C.fg
    ctx.font = `400 ${dateLine.size}px ${SANS}`
    ctx.fillText(dateLine.text, PAD, y)
  }

  // Ranking
  y += 84
  if (paint) {
    ctx.fillStyle = C.gold
    ctx.font = `700 30px ${MONO}`
    ctx.fillText('SESSION LEADERBOARD', PAD, y)
  }
  y += 34

  const plan = planRanking(content.rows.length)
  const gutter = 28
  const colW = (inner - gutter * (plan.cols - 1)) / plan.cols
  const big = plan.cols === 1
  const cardH = plan.rowH - ROW_GAP
  const discR = big ? 26 : 20
  const avatarR = big ? 26 : 20
  const pctSize = big ? 40 : 30
  const lossSize = big ? 26 : 21
  const nameMax = big ? 40 : 30
  const nameMin = big ? 28 : 21
  const rightW = big ? 190 : 128
  const edge = big ? 24 : 16
  const gap = big ? 18 : 12

  if (paint) {
    content.rows.forEach((row, i) => {
      // Column-major, so the top places read down the left column.
      const col = Math.floor(i / plan.rowsPerCol)
      const line = i % plan.rowsPerCol
      const x = PAD + col * (colW + gutter)
      const top = y + line * plan.rowH

      ctx.fillStyle = C.card
      roundRect(ctx, x, top, colW, cardH, big ? 26 : 20)
      ctx.fill()
      ctx.strokeStyle = C.border
      ctx.lineWidth = 2
      ctx.stroke()

      const mid = top + cardH / 2
      let cx = x + edge + discR
      drawRankDisc(ctx, cx, mid, discR, row.rank)
      cx += discR + gap + avatarR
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
  }
  y += plan.rowsPerCol * plan.rowH - ROW_GAP

  return y + PAD
}

/** Draws the leaderboard picture. A photo that cannot be loaded falls back to initials. */
export async function renderLeaderboardShareImage(content: LeaderboardShareContent): Promise<Blob> {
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

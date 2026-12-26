import { useState } from 'react'
import rabbitFaces from '@/assets/rabbit-faces.png'
import { usePlayerFace } from '@/hooks/usePlayerFace'
import { BEHIND, FURS, rabbitCell, rabbitLook } from '@/lib/rabbitLook'

/**
 * The player photo in the pixel skin: a real photo, not pixelated, in a round border of 2 px steps (owner, 2026-12-26: "Round").
 * A player without a photo, or with a photo that does not load, gets their own rabbit (lib/rabbitLook.ts).
 *
 * `row` is small, for lists of many names: the photo has one purple line, and the rabbit has no border, as on the courts.
 * The rabbit is 32 px pixel art, so it shows at 32 px or 64 px only.
 */
export type PixelAvatarSize = 'row' | 'pair' | 'board' | 'profile'

const INK = '#29131A', LIGHT = '#D8B4F0', MIDDLE = '#A672C6', DARK = '#6F3E87'
const FORMS = {
  row: { cells: 16, rings: ['dark'], art: 1 },
  pair: { cells: 24, rings: ['ink', 'purple'], art: 1 },
  board: { cells: 26, rings: ['ink', 'purple', 'purple'], art: 1 },
  profile: { cells: 42, rings: ['ink', 'purple', 'purple'], art: 2 },
} as const

interface Drawing { size: number; clip: string; colors: Array<{ color: string; d: string }> }

/** The stepped circle of one form: a path for each ring color, and the shape of the photo inside. Made once for each form. */
function draw({ cells, rings }: { cells: number; rings: readonly string[] }): Drawing {
  const middle = (cells - 1) / 2
  /** Cells that touch in a row become one part, so 60 photos on a page stay light. */
  const outline = (set: ReadonlySet<number>, scale: number) => {
    let d = ''
    for (let y = 0; y < cells; y++)
      for (let x = 0; x < cells; x++) {
        if (!set.has(y * cells + x)) continue
        const from = x
        while (x + 1 < cells && set.has(y * cells + x + 1)) x++
        d += `M${from * scale} ${y * scale}h${(x + 1 - from) * scale}v${scale}H${from * scale}z`
      }
    return d
  }
  let inside = new Set<number>()
  for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) if ((x - middle) ** 2 + (y - middle) ** 2 <= (middle + 0.4) ** 2) inside.add(y * cells + x)
  const byColor = new Map<string, Set<number>>()
  for (const ring of rings) {
    const next = new Set<number>()
    for (const k of inside) {
      const x = k % cells, y = (k - x) / cells
      const isInner = x > 0 && x < cells - 1 && y > 0 && y < cells - 1 && [k - 1, k + 1, k - cells, k + cells].every((n) => inside.has(n))
      if (isInner) { next.add(k); continue }
      // The light comes from the top left.
      const color = ring === 'ink' ? INK : ring === 'dark' ? DARK : x + y < cells * 0.72 ? LIGHT : x + y < cells * 1.3 ? MIDDLE : DARK
      if (!byColor.has(color)) byColor.set(color, new Set())
      byColor.get(color)!.add(k)
    }
    inside = next
  }
  return { size: cells * 2, clip: `path("${outline(inside, 2)}")`, colors: [...byColor].map(([color, set]) => ({ color, d: outline(set, 1) })) }
}
const drawings = new Map<PixelAvatarSize, Drawing>()
function drawingOf(size: PixelAvatarSize): Drawing {
  let drawing = drawings.get(size)
  if (!drawing) drawings.set(size, (drawing = draw(FORMS[size])))
  return drawing
}

export function PixelAvatar({ url, name, playerId, size, className = '' }: {
  /** `undefined`: the screen did not read the photo, so the shared read gives it. */
  url: string | null | undefined
  name: string
  playerId?: string
  size: PixelAvatarSize
  className?: string
}) {
  const { face, isLoading } = usePlayerFace(playerId)
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  const photo = url === undefined ? face?.avatarUrl ?? null : url
  const hasPhoto = !!photo && photo !== brokenUrl
  const drawing = drawingOf(size)
  const look = rabbitLook(playerId ?? name, face?.gender ?? null)
  const cell = rabbitCell(look)
  const art = 32 * FORMS[size].art
  const hasBorder = hasPhoto || size !== 'row'

  return (
    <span className={`relative block shrink-0 ${className}`} style={{ width: drawing.size, height: drawing.size }}>
      {hasPhoto ? (
        <img src={photo} alt={name} draggable={false} onError={() => setBrokenUrl(photo)} className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: drawing.clip }} />
      ) : (
        <span aria-hidden="true" className="absolute inset-0 grid place-items-center" style={hasBorder ? { clipPath: drawing.clip, background: BEHIND[look.group] } : undefined}>
          {(!isLoading || !playerId) && (
            <span
              className="[image-rendering:pixelated]"
              style={{
                width: art,
                height: art,
                backgroundImage: `url(${rabbitFaces})`,
                backgroundSize: `${art * FURS.length}px auto`,
                backgroundPosition: `${-cell.x * art}px ${-cell.y * art}px`,
              }}
            />
          )}
        </span>
      )}
      {hasBorder && (
        <svg aria-hidden="true" viewBox={`0 0 ${drawing.size / 2} ${drawing.size / 2}`} shapeRendering="crispEdges" className="pointer-events-none absolute inset-0 h-full w-full">
          {drawing.colors.map(({ color, d }) => <path key={color} fill={color} d={d} />)}
        </svg>
      )}
    </span>
  )
}

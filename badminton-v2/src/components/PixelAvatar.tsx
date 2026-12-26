import { useState } from 'react'
import rabbitFaces from '@/assets/rabbit-faces.png'
import { usePlayerFace } from '@/hooks/usePlayerFace'
import { pixelCircle, type Ring, type Shade } from '@/lib/pixelCircle'
import { BEHIND, FURS, rabbitCell, rabbitLook } from '@/lib/rabbitLook'

/**
 * The player photo in the pixel skin: a real photo, not pixelated, in a round border of 2 px steps (owner, 2026-12-26: "Round").
 * A player without a photo, or with a photo that does not load, gets their own rabbit (lib/rabbitLook.ts).
 *
 * `row` is small, for lists of many names: the photo has one purple line, and the rabbit has no border, as on the courts.
 * The rabbit is 32 px pixel art, so it shows at 32 px or 64 px only.
 */
export type PixelAvatarSize = 'row' | 'pair' | 'board' | 'profile'

const SHADES: Record<Shade, string> = { ink: '#29131A', light: '#D8B4F0', middle: '#A672C6', dark: '#6F3E87' }
const FORMS = {
  row: { cells: 16, rings: ['dark'], art: 1 },
  pair: { cells: 24, rings: ['ink', 'purple'], art: 1 },
  board: { cells: 26, rings: ['ink', 'purple', 'purple'], art: 1 },
  profile: { cells: 42, rings: ['ink', 'purple', 'purple'], art: 2 },
} as const

interface Drawing { size: number; clip: string; colors: Array<{ color: string; d: string }> }

/** Made once for each size. */
function draw({ cells, rings }: { cells: number; rings: readonly Ring[] }): Drawing {
  const circle = pixelCircle(cells, rings)
  return { size: cells * 2, clip: `path("${circle.inside(2)}")`, colors: circle.parts.map(({ shade, d }) => ({ color: SHADES[shade], d })) }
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

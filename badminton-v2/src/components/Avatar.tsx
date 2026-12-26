import { PixelAvatar, type PixelAvatarSize } from '@/components/PixelAvatar'
import { usePixel } from '@/lib/skin'

interface Props {
  /** `undefined` when the screen does not read the photo: classic shows the letter, the pixel skin finds the photo by `playerId`. */
  url: string | null | undefined
  name: string
  size?: number
  className?: string
  /** The profile id. The pixel skin takes the player's rabbit from it. */
  playerId?: string
  /** The size in the pixel skin, where only a few sizes give whole pixels. */
  pixelSize?: PixelAvatarSize
}

/**
 * The fallback used to be `bg-muted` with a `text-muted-foreground` initial, so
 * every player without a photo rendered as the same grey disc — and every Ana,
 * Ate and Alex collapsed onto the same letter. On the match board, which leads
 * with four 48px faces, that turned half a card into identical blanks.
 *
 * A hue derived from the name gives each of them a stable identity instead. 32%
 * lightness is deliberate: it is the darkest the scale needs to be so that white
 * text clears 4.5:1 at the *lightest* hues (yellow-green, around 60deg, is the
 * worst case at 4.78:1). Anything lighter fails there.
 */
function hueFromName(name: string): number {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % 360
  }
  return hash
}

export function Avatar({ playerId, pixelSize = 'row', ...props }: Props) {
  return usePixel() ? <PixelAvatar {...props} playerId={playerId} size={pixelSize} /> : <ClassicAvatar {...props} />
}

function ClassicAvatar({ url, name, size = 32, className = '' }: Omit<Props, 'playerId' | 'pixelSize'>) {
  const trimmed = name.trim()
  const initial = trimmed.charAt(0).toUpperCase() || '?'
  const dim = `${size}px`

  if (url) {
    return (
      <img
        src={url}
        alt={name}
        className={`rounded-full object-cover shrink-0 ${className}`}
        style={{ width: dim, height: dim }}
      />
    )
  }

  return (
    <div
      aria-hidden="true"
      className={`rounded-full flex items-center justify-center text-white font-semibold shrink-0 ${className}`}
      style={{
        width: dim,
        height: dim,
        fontSize: size * 0.45,
        backgroundColor: `hsl(${hueFromName(trimmed || '?')} 45% 32%)`,
      }}
    >
      {initial}
    </div>
  )
}

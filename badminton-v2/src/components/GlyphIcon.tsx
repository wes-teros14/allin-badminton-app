/**
 * Pixel-art icons for the app's cheer types and awards, in place of their emoji.
 *
 * The emoji stays the data key (it is stored on cheer types and award boards, and toasts still use it as
 * text); this component puts a picture on screen. The pictures are 32 × 32 palette PNGs drawn with
 * pixelcreator (source: scripts/pixel-icons/, picks in its README). An emoji with no mapping falls back
 * to itself, so a new cheer type or award never renders blank.
 */

import type { CSSProperties } from 'react'
import { CHEER_CATEGORIES } from '@/lib/cheerTypes'
import { usePixel } from '@/lib/skin'
import cheerOffense from '@/assets/pixel-icons/cheer-offense.png'
import cheerDefense from '@/assets/pixel-icons/cheer-defense.png'
import cheerTechnique from '@/assets/pixel-icons/cheer-technique.png'
import cheerMovement from '@/assets/pixel-icons/cheer-movement.png'
import cheerGoodSport from '@/assets/pixel-icons/cheer-good-sport.png'
import cheerSolidEffort from '@/assets/pixel-icons/cheer-solid-effort.png'
import cheerGreatTeammate from '@/assets/pixel-icons/cheer-great-teammate.png'
import awardJoined from '@/assets/pixel-icons/award-joined.png'
import awardAttendanceStreak from '@/assets/pixel-icons/award-attendance-streak.png'
import awardEarlyBird from '@/assets/pixel-icons/award-early-bird.png'
import awardWinStreak from '@/assets/pixel-icons/award-win-streak.png'
import awardAgainstTheOdds from '@/assets/pixel-icons/award-against-the-odds.png'

/** `src` is the picture; `color` tints the swatch behind it. */
type Glyph = { src: string; color: string }

const CHEER_ICONS: Partial<Record<string, string>> = {
  offense: cheerOffense,
  defense: cheerDefense,
  technique: cheerTechnique,
  movement: cheerMovement,
  good_sport: cheerGoodSport,
  solid_effort: cheerSolidEffort,
  great_teammate: cheerGreatTeammate,
}

/** Strip the emoji variation selector so '⚔️' and '⚔' are the same key. */
const norm = (emoji: string) => emoji.replace(/️/g, '')

const BY_EMOJI = new Map<string, Glyph>()
for (const c of CHEER_CATEGORIES) {
  const src = CHEER_ICONS[c.slug]
  if (src) BY_EMOJI.set(norm(c.emoji), { src, color: c.color })
}
// Award boards (lib/awardBoards.ts). Colours sit in the same family as the cheer colours.
BY_EMOJI.set('📅', { src: awardJoined, color: '#8A8FE0' })
BY_EMOJI.set('🔥', { src: awardAttendanceStreak, color: '#E0574B' })
BY_EMOJI.set('🐦', { src: awardEarlyBird, color: '#A672C6' })
BY_EMOJI.set('⚡', { src: awardWinStreak, color: '#E8B33C' })
BY_EMOJI.set('🎲', { src: awardAgainstTheOdds, color: '#C77DD8' })

export function glyphFor(emoji: string): Glyph | null {
  return BY_EMOJI.get(norm(emoji)) ?? null
}

/**
 * A cheer / award picker cell (Leaderboard Cheers and Awards tabs): icon beside a short word, in a joined
 * 3-column grid, so nothing scrolls. The grid draws the outer frame; each cell draws its right and bottom
 * hairline. The selected cell gets a muted fill and the 2 px tab underline (`.glyph-pick-on` in index.css),
 * the same signal as the tabs above it, not a coloured box.
 */
export function pickerClassName(isOn: boolean): string {
  return `flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap border-b border-r border-border px-2 text-body font-medium transition-colors nth-[3n]:border-r-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
    isOn ? 'glyph-pick-on text-foreground' : 'text-muted-foreground hover:text-foreground'
  }`
}

/**
 * Inline style for a picker cell. The selected look no longer takes the icon colour, so this is empty;
 * kept so callers need no change if a per-glyph style returns.
 */
export function pickerStyle(emoji: string): CSSProperties {
  void emoji
  return {}
}

/**
 * The pixel icon for a cheer or award emoji. `swatch` sets it on a square tinted with the icon's colour, used
 * where the icon leads a tappable row. A size that is a multiple of 32 keeps hard pixel edges; a smaller size
 * scales smoothly, because a pixel grid shrunk to, say, 20 px gets uneven pixels.
 */
export function GlyphIcon({
  emoji,
  size: askedSize = 18,
  swatch = false,
  className = '',
}: {
  emoji: string
  size?: number
  swatch?: boolean
  className?: string
}) {
  // The pixel skin shows the art at its own 32 px, except where only a small icon fits (a toast).
  const size = usePixel() && askedSize >= 24 && askedSize < 32 ? 32 : askedSize
  const glyph = glyphFor(emoji)
  if (!glyph) {
    return (
      <span className={`leading-none ${className}`} style={{ fontSize: size }} aria-hidden="true">
        {emoji}
      </span>
    )
  }
  const { src, color } = glyph
  const icon = (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      draggable={false}
      className={`shrink-0 select-none ${size % 32 === 0 ? '[image-rendering:pixelated]' : ''} ${swatch ? '' : className}`}
    />
  )
  if (!swatch) return icon
  return (
    <span
      aria-hidden="true"
      className={`glyph-swatch grid shrink-0 place-items-center rounded-lg ${className}`}
      style={{ ['--glyph' as string]: color, width: size + 8, height: size + 8 }}
    >
      {icon}
    </span>
  )
}

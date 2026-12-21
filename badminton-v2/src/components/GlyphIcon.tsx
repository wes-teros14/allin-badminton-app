/**
 * Drawn icons for the app's cheer types and awards, in place of their emoji.
 *
 * The emoji stays the data key (it is stored on cheer types and award boards, and toasts still use it as
 * text); this component is what puts a picture on screen. One icon set and one stroke weight, so a cheer
 * looks the same in the picker, on the profile and on the leaderboard. An emoji with no mapping falls back
 * to itself, so a new cheer type or award never renders blank.
 */

import type { CSSProperties } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  BicepsFlexed,
  CalendarCheck,
  Dices,
  Flame,
  Handshake,
  HeartHandshake,
  Shield,
  Swords,
  Target,
  Wind,
  Bird,
  Zap,
} from 'lucide-react'
import { CHEER_CATEGORIES } from '@/lib/cheerTypes'

type Glyph = { Icon: LucideIcon; color: string }

const CHEER_ICONS: Partial<Record<string, LucideIcon>> = {
  offense: Swords,
  defense: Shield,
  technique: Target,
  movement: Wind,
  good_sport: Handshake,
  solid_effort: BicepsFlexed,
  great_teammate: HeartHandshake,
}

/** Strip the emoji variation selector so '⚔️' and '⚔' are the same key. */
const norm = (emoji: string) => emoji.replace(/️/g, '')

const BY_EMOJI = new Map<string, Glyph>()
for (const c of CHEER_CATEGORIES) {
  const Icon = CHEER_ICONS[c.slug]
  if (Icon) BY_EMOJI.set(norm(c.emoji), { Icon, color: c.color })
}
// Award boards (lib/awardBoards.ts). Colours sit in the same family as the cheer colours.
BY_EMOJI.set('📅', { Icon: CalendarCheck, color: '#8A8FE0' })
BY_EMOJI.set('🔥', { Icon: Flame, color: '#E0574B' })
BY_EMOJI.set('🐦', { Icon: Bird, color: '#48B39B' })
BY_EMOJI.set('⚡', { Icon: Zap, color: '#E8B33C' })
BY_EMOJI.set('🎲', { Icon: Dices, color: '#C77DD8' })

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
 * The icon for a cheer or award emoji, in its own colour. `swatch` sets it on a tinted square, used where the
 * icon leads a tappable row. The colour is darkened in the light theme (`.glyph-ink` in index.css) — the
 * palette was tuned on the dark card, and the yellow and teal drop below 3:1 on white.
 */
export function GlyphIcon({
  emoji,
  size = 18,
  swatch = false,
  className = '',
}: {
  emoji: string
  size?: number
  swatch?: boolean
  className?: string
}) {
  const glyph = glyphFor(emoji)
  if (!glyph) {
    return (
      <span className={`leading-none ${className}`} style={{ fontSize: size }} aria-hidden="true">
        {emoji}
      </span>
    )
  }
  const { Icon, color } = glyph
  const icon = (
    <Icon
      aria-hidden="true"
      width={size}
      height={size}
      strokeWidth={2}
      className={`glyph-ink shrink-0 ${swatch ? '' : className}`}
      style={{ ['--glyph' as string]: color }}
    />
  )
  if (!swatch) return icon
  return (
    <span
      aria-hidden="true"
      className={`glyph-swatch grid shrink-0 place-items-center rounded-lg ${className}`}
      style={{ ['--glyph' as string]: color, width: size + 14, height: size + 14 }}
    >
      {icon}
    </span>
  )
}

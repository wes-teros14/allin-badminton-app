/**
 * A place on a board. 1st–3rd show the gold, silver and bronze pixel bunnies (owner art, 2026-12-21);
 * 4th and below show a numbered muted disc. Used everywhere a place appears (leaderboards, session
 * Leaderboard tab, profile, celebration card), so a place looks the same on every surface.
 *
 * The art is 32 px pixel art, so it renders only at whole multiples (32 / 64 px) with
 * `image-rendering: pixelated`. A scaled 24 or 34 px copy smears the pixels. A numbered disc
 * sits in a box as wide as the bunny, so the rank column stays aligned.
 */
import rank1 from '@/assets/ranks/rank-1-gold.png'
import rank2 from '@/assets/ranks/rank-2-silver.png'
import rank3 from '@/assets/ranks/rank-3-bronze.png'

const ART = [rank1, rank2, rank3] as const

const SIZE = {
  sm: { box: 'w-8', art: 'h-8 w-8', disc: 'h-6 w-6 text-cap' },
  md: { box: 'w-[34px]', art: 'h-8 w-8', disc: 'h-[34px] w-[34px] text-body' },
  lg: { box: 'w-16', art: 'h-16 w-16', disc: 'h-[52px] w-[52px] text-2xl' },
} as const

export function RankDisc({ rank, size = 'sm', plain = false, className = '' }: {
  rank: number
  size?: keyof typeof SIZE
  /** Always the numbered disc, also for 1st–3rd: for lists where a place is no honour (Toughest opponents). */
  plain?: boolean
  className?: string
}) {
  const s = SIZE[size]
  const medal = !plain && rank >= 1 && rank <= 3
  return (
    <span className={`grid shrink-0 place-items-center ${s.box} ${className}`} role="img" aria-label={`Rank ${rank}`}>
      {medal ? (
        <img src={ART[rank - 1]} alt="" className={`${s.art} [image-rendering:pixelated]`} draggable={false} />
      ) : (
        <span className={`grid place-items-center rounded-full bg-secondary font-[650] text-foreground tabular-nums ${s.disc}`}>
          {rank}
        </span>
      )}
    </span>
  )
}

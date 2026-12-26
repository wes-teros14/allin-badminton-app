/**
 * The ranked-board presentation every win-rate and share board uses: one ruled list, a rank disc on every
 * row. Gold, silver and bronze discs for places 1-3, numbered discs below. A shared place repeats its disc
 * on each tied row (1, 1, 2, 2 …), so the rank column lines up down the whole board. Places 1-3 get a
 * slightly larger row; no tint bands, no boxes (2026-12-21 redesign, POC `p-lb`).
 *
 * Lives here rather than in LeaderboardView so the session board on SessionPlayerDetailView draws through
 * the same code. It used to carry its own index-numbered list, which gave two players on the same rate
 * different medals.
 */

import type { ReactNode } from 'react'
import { Avatar } from '@/components/Avatar'
import { RankDisc } from '@/components/RankDisc'
import { groupByRank } from '@/lib/denseRank'
import { PODIUM_PLACES } from '@/lib/leaderboardData'

/** Lift-and-shimmer, skipped entirely when the player asked for reduced motion. */
function sweepClassName(active: boolean): string {
  if (!active) return ''
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return ''
  } catch { /* treat an unavailable matchMedia as "motion is fine" */ }
  return 'animate-celebration-lift relative overflow-hidden after:pointer-events-none after:absolute after:inset-0 after:bg-[linear-gradient(105deg,transparent_30%,var(--gold)_50%,transparent_70%)] after:opacity-40 after:[animation:celebration-sweep_1.15s_ease-out_2]'
}

/**
 * A whole board. Every ranked board renders through this, so their rank columns cannot drift apart again.
 *
 * `entries` must already carry dense ranks (`assignDenseRanks`) and be ordered.
 */
export function RankedBoard<T extends { rank: number }>({
  entries,
  renderRow,
  keyOf,
  tiedNoun,
  isOwnRow,
  sweepOwnRow = false,
}: {
  entries: readonly T[]
  renderRow: (item: T, variant: 'podium' | 'list') => ReactNode
  keyOf: (item: T) => string
  tiedNoun: string
  /** Marks the viewing player's own place: a gold band, so they find themselves without reading the list. */
  isOwnRow?: (item: T) => boolean
  /** Also run the celebration shimmer across the own row. */
  sweepOwnRow?: boolean
}) {
  const groups = groupByRank(entries)
  // Gold band for the viewer's own row (owner, 2026-12-21: old accents back), plus the shimmer when owed.
  const ownRowClassName = `rounded-lg bg-gold/10 ring-1 ring-inset ring-gold/45 ${sweepClassName(sweepOwnRow)}`

  return (
    <div className="px-list divide-y divide-border border-y border-border">
      {groups.map((group) => {
        const podium = group.rank <= PODIUM_PLACES
        const variant = podium ? 'podium' : 'list'
        const rows = group.items.map((item) => (
          <div
            key={keyOf(item)}
            className={`flex items-center gap-3 px-1 ${podium ? 'min-h-16 py-3' : 'min-h-14 py-2.5'} ${
              isOwnRow?.(item) ? ownRowClassName : ''
            }`}
          >
            <RankDisc rank={group.rank} size="md" />
            {renderRow(item, variant)}
          </div>
        ))
        if (rows.length === 1) return rows[0]
        // A shared place: no visible caption (each row shows its disc), but screen readers still hear the tie.
        return (
          <div
            key={`rank-${group.rank}`}
            role="group"
            aria-label={`Rank ${group.rank}, ${group.items.length} ${tiedNoun} tied`}
            className="divide-y divide-border"
          >
            {rows}
          </div>
        )
      })}
    </div>
  )
}

export function RowStat({
  winRate,
  wins,
  losses,
  podium,
}: {
  winRate: number
  wins: number
  losses: number
  podium: boolean
}) {
  return (
    <div className="text-right shrink-0">
      <p className={`text-foreground tabular-nums ${podium ? 'text-lead font-[650]' : 'text-body font-semibold'}`}>{winRate}%</p>
      <p className="text-cap text-muted-foreground tabular-nums">{wins}W {losses}L</p>
    </div>
  )
}

/** Everything on an individual row except the disc, which the board owns. */
export function PlayerRowBody({
  entry,
  variant,
}: {
  entry: { playerId: string; avatarUrl: string | null; displayName: string; winRate: number; wins: number; losses: number }
  variant: 'podium' | 'list'
}) {
  const podium = variant === 'podium'
  return (
    <>
      <Avatar url={entry.avatarUrl} name={entry.displayName} playerId={entry.playerId} size={podium ? 36 : 28} pixelSize="board" />
      <span className={`flex-1 min-w-0 break-words ${podium ? 'text-lead font-semibold' : 'text-body font-medium'}`}>
        {entry.displayName}
      </span>
      <RowStat winRate={entry.winRate} wins={entry.wins} losses={entry.losses} podium={podium} />
    </>
  )
}

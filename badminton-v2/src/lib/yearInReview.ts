/**
 * The "Your 2026 season" page's pure parts: which season ids it opens for, and the "Where you finished" box.
 * The places come from the season's own boards, so the box can never disagree with the Leaderboard.
 */

import { pastSeasons, type Season } from '@/lib/season'
import {
  bestPairEntry,
  cheerPlaces,
  type CheerLeaderboardEntry,
  type LeaderboardEntry,
  type PairLeaderboardEntry,
} from '@/lib/leaderboardData'

/** The season `id` names, only when it has ended by `today`. The current season, or no season, is null. */
export function resolvePastSeason(id: string | undefined, today: string): Season | null {
  if (id === undefined) return null
  return pastSeasons(today).find((s) => s.id === id) ?? null
}

export interface FinishRow {
  board: string
  rank: number // the place, shown as a RankDisc
  detail: string
}

/**
 * The player's final place on Individual (with win rate), their best Partners place (with that partner), and
 * their best Cheers category (with their share). A board the player did not place on is left out.
 */
export function whereYouFinished(
  playerId: string,
  boards: {
    wins: readonly LeaderboardEntry[]
    pairs: readonly PairLeaderboardEntry[]
    cheers: readonly CheerLeaderboardEntry[]
  },
): FinishRow[] {
  const rows: FinishRow[] = []

  const individual = boards.wins.find((e) => e.playerId === playerId)
  if (individual) rows.push({ board: 'Individual', rank: individual.rank, detail: `${individual.winRate}%` })

  const bestPair = bestPairEntry(boards.pairs, playerId)
  if (bestPair) {
    const partner = bestPair.players.find((pl) => pl.id !== playerId)
    if (partner) rows.push({ board: 'Partners', rank: bestPair.rank, detail: `with ${partner.displayName}` })
  }

  // Best category: the lowest place, then the higher share; category order settles the rest.
  let bestCheer: { name: string; rank: number; sharePct: number } | null = null
  for (const { category, place } of cheerPlaces(boards.cheers, playerId)) {
    if (!place) continue
    if (!bestCheer || place.rank < bestCheer.rank || (place.rank === bestCheer.rank && place.sharePct > bestCheer.sharePct)) {
      bestCheer = { name: category.name, rank: place.rank, sharePct: place.sharePct }
    }
  }
  if (bestCheer) rows.push({ board: `Cheers · ${bestCheer.name}`, rank: bestCheer.rank, detail: `${bestCheer.sharePct}%` })

  return rows
}

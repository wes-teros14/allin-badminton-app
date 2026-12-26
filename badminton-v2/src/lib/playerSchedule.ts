import { getMatchOutcome } from '@/lib/matchResults'
import { formatDisplayName } from '@/lib/formatDisplayName'

export interface PlayerMatch {
  id: string
  gameNumber: number
  status: 'queued' | 'playing' | 'complete'
  /** Only set once the game is sent on; queued games have no court yet. */
  courtNumber: number | null
  partnerNameSlug: string
  opp1NameSlug: string
  opp2NameSlug: string
  partnerAvatarUrl: string | null
  opp1AvatarUrl: string | null
  opp2AvatarUrl: string | null
  /** You, your partner, then the two opponents. */
  playerIds?: [string, string, string, string]
  outcome: 'won' | 'lost' | 'draw' | null
  won: boolean | null
}

export interface ScheduleMatchRow {
  id: string
  queue_position: number
  status: 'queued' | 'playing' | 'complete'
  court_number: number | null
  team1_player1_id: string
  team1_player2_id: string
  team2_player1_id: string
  team2_player2_id: string
}

export interface ScheduleProfile {
  name_slug: string
  nickname: string | null
  avatar_url: string | null
}

export type ScheduleResult = { winning_pair_index: number; game_number: number | null }

export const playersOf = (m: ScheduleMatchRow) =>
  [m.team1_player1_id, m.team1_player2_id, m.team2_player1_id, m.team2_player2_id]

/** The player's own games, in queue order. */
export function ownGames(sessionRows: readonly ScheduleMatchRow[], playerId: string): ScheduleMatchRow[] {
  return sessionRows
    .filter((m) => playersOf(m).includes(playerId))
    .sort((a, b) => a.queue_position - b.queue_position)
}

/**
 * One player's schedule from every game of the session: the session-wide progress counts and the player's
 * own games with partner, opponents and outcome. A name not in `profiles` shows as its id, as before.
 */
export function buildPlayerSchedule(
  sessionRows: readonly ScheduleMatchRow[],
  playerId: string,
  profiles: ReadonlyMap<string, ScheduleProfile>,
  resultsByMatch: ReadonlyMap<string, readonly ScheduleResult[]>,
): { matches: PlayerMatch[]; total: number; played: number } {
  const name = (id: string) => {
    const p = profiles.get(id)
    return p ? formatDisplayName(p.nickname, p.name_slug) : id
  }
  const avatar = (id: string) => profiles.get(id)?.avatar_url ?? null

  const matches = ownGames(sessionRows, playerId).map((match): PlayerMatch => {
    const onTeam1 = match.team1_player1_id === playerId || match.team1_player2_id === playerId
    const partnerId = onTeam1
      ? (match.team1_player1_id === playerId ? match.team1_player2_id : match.team1_player1_id)
      : (match.team2_player1_id === playerId ? match.team2_player2_id : match.team2_player1_id)
    const [opp1Id, opp2Id] = onTeam1
      ? [match.team2_player1_id, match.team2_player2_id]
      : [match.team1_player1_id, match.team1_player2_id]

    let outcome: PlayerMatch['outcome'] = null
    let won: boolean | null = null
    if (match.status === 'complete') {
      const matchOutcome = getMatchOutcome(resultsByMatch.get(match.id) as ScheduleResult[] | undefined)
      if (matchOutcome === 'draw') {
        outcome = 'draw'
      } else if (matchOutcome != null) {
        won = matchOutcome === (onTeam1 ? 'team1' : 'team2')
        outcome = won ? 'won' : 'lost'
      }
    }

    return {
      id: match.id,
      gameNumber: match.queue_position,
      status: match.status,
      courtNumber: match.court_number ?? null,
      partnerNameSlug: name(partnerId),
      opp1NameSlug: name(opp1Id),
      opp2NameSlug: name(opp2Id),
      partnerAvatarUrl: avatar(partnerId),
      opp1AvatarUrl: avatar(opp1Id),
      opp2AvatarUrl: avatar(opp2Id),
      playerIds: [playerId, partnerId, opp1Id, opp2Id],
      outcome,
      won,
    }
  })

  return {
    matches,
    total: sessionRows.length,
    played: sessionRows.filter((m) => m.status === 'complete').length,
  }
}

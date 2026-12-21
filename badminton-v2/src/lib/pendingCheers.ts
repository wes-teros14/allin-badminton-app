/**
 * Which finished games still owe cheers from one player (useMatchCheers). Pure, so the full load and the
 * live single-session reload build rows the same way.
 */

export interface MatchCheerPlayer {
  playerId: string
  displayName: string
  avatarUrl?: string | null // profile photo; absent or null means the initial disc
}

export interface PendingMatchCheer {
  matchId: string
  gameNumber: number
  players: MatchCheerPlayer[] // the 3 other players in the match
  cheersGivenTo: string[]     // receiver IDs already cheered for this match
}

export type PendingRow = PendingMatchCheer & { sessionId: string; queuePosition: number }

export type CheerMatchRow = {
  id: string
  session_id: string
  queue_position: number
  team1_player1_id: string
  team1_player2_id: string
  team2_player1_id: string
  team2_player2_id: string
}

const playersOf = (m: CheerMatchRow) => [m.team1_player1_id, m.team1_player2_id, m.team2_player1_id, m.team2_player2_id]

/** The player's finished games among `matches`. */
export function myFinishedGames(matches: readonly CheerMatchRow[], userId: string): CheerMatchRow[] {
  return matches.filter((m) => playersOf(m).includes(userId))
}

/** Everyone the player shared a court with in `matches` (for the name lookup). */
export function otherPlayerIds(matches: readonly CheerMatchRow[], userId: string): string[] {
  const ids = new Set<string>()
  for (const m of myFinishedGames(matches, userId)) {
    for (const id of playersOf(m)) if (id !== userId) ids.add(id)
  }
  return [...ids]
}

/**
 * Rows for every finished game of the player's that is still missing a cheer for one of the other three.
 * Game number = position among the player's finished games in that session, in queue order.
 */
export function buildPendingRows(
  matches: readonly CheerMatchRow[],
  cheers: readonly { match_id: string; receiver_id: string }[],
  names: ReadonlyMap<string, string>,
  userId: string,
  avatars?: ReadonlyMap<string, string | null>,
): PendingRow[] {
  const cheersMap = new Map<string, Set<string>>()
  for (const c of cheers) {
    if (!cheersMap.has(c.match_id)) cheersMap.set(c.match_id, new Set())
    cheersMap.get(c.match_id)!.add(c.receiver_id)
  }

  const pending: PendingRow[] = []
  const sorted = [...myFinishedGames(matches, userId)].sort((a, b) =>
    a.session_id.localeCompare(b.session_id) || a.queue_position - b.queue_position,
  )
  const completedBySession = new Map<string, number>()
  for (const m of sorted) {
    const gameNumber = (completedBySession.get(m.session_id) ?? 0) + 1
    completedBySession.set(m.session_id, gameNumber)
    const others = playersOf(m).filter((id) => id !== userId)
    const givenTo = cheersMap.get(m.id) ?? new Set<string>()
    if (others.every((id) => givenTo.has(id))) continue
    pending.push({
      matchId: m.id,
      gameNumber,
      players: others.map((id) => ({ playerId: id, displayName: names.get(id) ?? id, avatarUrl: avatars?.get(id) })),
      cheersGivenTo: Array.from(givenTo),
      sessionId: m.session_id,
      queuePosition: m.queue_position,
    })
  }
  return pending
}

/** Replaces one session's rows, keeping every other session's. */
export function mergeSessionRows(previous: readonly PendingRow[], sessionId: string, rows: readonly PendingRow[]): PendingRow[] {
  return [...previous.filter((r) => r.sessionId !== sessionId), ...rows.filter((r) => r.sessionId === sessionId)]
}

import { describe, expect, it, vi } from 'vitest'

// matchResults.ts (getMatchOutcome) also holds the result writes, so it imports the database client.
vi.mock('@/lib/supabase', () => ({ supabase: {} }))

import { buildPlayerSchedule, ownGames, type ScheduleMatchRow, type ScheduleProfile } from '@/lib/playerSchedule'

const game = (id: string, pos: number, status: ScheduleMatchRow['status'], t1: [string, string], t2: [string, string], court: number | null = null): ScheduleMatchRow => ({
  id, queue_position: pos, status, court_number: court,
  team1_player1_id: t1[0], team1_player2_id: t1[1], team2_player1_id: t2[0], team2_player2_id: t2[1],
})

const profiles = new Map<string, ScheduleProfile>([
  ['me', { name_slug: 'me', nickname: 'Me', avatar_url: 'me.png' }],
  ['ana', { name_slug: 'ana', nickname: null, avatar_url: null }],
  ['ben', { name_slug: 'ben', nickname: 'Benny', avatar_url: 'ben.png' }],
  ['cy', { name_slug: 'cy', nickname: null, avatar_url: null }],
])

// The whole session: four of the player's games among others, out of queue order.
const session = [
  game('g3', 3, 'queued', ['ben', 'me'], ['ana', 'cy']),
  game('g1', 1, 'complete', ['me', 'ana'], ['ben', 'cy']),
  game('g2', 2, 'complete', ['x1', 'x2'], ['x3', 'x4']),
  game('g4', 4, 'complete', ['cy', 'ben'], ['me', 'ana']),
  game('g5', 5, 'playing', ['ana', 'cy'], ['me', 'zed'], 2),
  game('g6', 6, 'complete', ['ana', 'ben'], ['cy', 'me']),
]

describe('buildPlayerSchedule', () => {
  it('counts the whole session but lists only the player’s games, in queue order', () => {
    const s = buildPlayerSchedule(session, 'me', profiles, new Map())
    expect(s.total).toBe(6)
    expect(s.played).toBe(4)
    expect(s.matches.map((m) => m.id)).toEqual(['g1', 'g3', 'g4', 'g5', 'g6'])
    expect(ownGames(session, 'me').map((m) => m.queue_position)).toEqual([1, 3, 4, 5, 6])
  })

  it('names partner and opponents from either side of the net, falling back to the id', () => {
    const [g1, g3, , g5] = buildPlayerSchedule(session, 'me', profiles, new Map()).matches
    expect([g1.partnerNameSlug, g1.opp1NameSlug, g1.opp2NameSlug]).toEqual(['Ana', 'Benny', 'Cy'])
    expect(g1.opp1AvatarUrl).toBe('ben.png')
    expect([g3.partnerNameSlug, g3.opp1NameSlug, g3.opp2NameSlug]).toEqual(['Benny', 'Ana', 'Cy'])
    expect(g5.partnerNameSlug).toBe('zed') // never loaded: shown as its id, as before
    expect(g5.courtNumber).toBe(2)
  })

  it('reads won, lost and draw from the player’s side; no result means no outcome', () => {
    const results = new Map([
      ['g1', [{ winning_pair_index: 1, game_number: 1 }]], // me on team 1: won
      ['g4', [{ winning_pair_index: 1, game_number: 1 }]], // me on team 2: lost
      ['g6', [{ winning_pair_index: 1, game_number: 1 }, { winning_pair_index: 2, game_number: 2 }]], // 1-1
    ])
    const byId = Object.fromEntries(buildPlayerSchedule(session, 'me', profiles, results).matches.map((m) => [m.id, m]))
    expect([byId.g1.outcome, byId.g1.won]).toEqual(['won', true])
    expect([byId.g4.outcome, byId.g4.won]).toEqual(['lost', false])
    expect([byId.g6.outcome, byId.g6.won]).toEqual(['draw', null])
    expect([byId.g3.outcome, byId.g3.won]).toEqual([null, null])
  })

  it('a player with no games gets an empty list and the session counts', () => {
    const s = buildPlayerSchedule(session, 'nobody', profiles, new Map())
    expect(s.matches).toEqual([])
    expect([s.total, s.played]).toEqual([6, 4])
  })
})

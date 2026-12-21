import { describe, expect, it } from 'vitest'
import { buildPendingRows, mergeSessionRows, otherPlayerIds, type CheerMatchRow } from '@/lib/pendingCheers'

const game = (id: string, session: string, pos: number, t1: [string, string], t2: [string, string]): CheerMatchRow => ({
  id, session_id: session, queue_position: pos,
  team1_player1_id: t1[0], team1_player2_id: t1[1], team2_player1_id: t2[0], team2_player2_id: t2[1],
})

const names = new Map([['a', 'Ana'], ['b', 'Ben'], ['c', 'Cy']])

describe('buildPendingRows', () => {
  const matches = [
    game('m3', 'S1', 7, ['me', 'a'], ['b', 'c']),
    game('m1', 'S1', 2, ['b', 'me'], ['a', 'c']),
    game('mx', 'S1', 3, ['x', 'y'], ['z', 'w']), // not the player's
    game('m9', 'S2', 1, ['a', 'b'], ['c', 'me']),
  ]

  it('numbers games by position among the player’s finished games in each session', () => {
    const rows = buildPendingRows(matches, [], names, 'me')
    expect(rows.map((r) => [r.matchId, r.sessionId, r.gameNumber])).toEqual([
      ['m1', 'S1', 1], ['m3', 'S1', 2], ['m9', 'S2', 1],
    ])
  })

  it('drops a game once all three others are cheered and keeps who was cheered so far', () => {
    const cheers = [
      { match_id: 'm1', receiver_id: 'a' }, { match_id: 'm1', receiver_id: 'b' }, { match_id: 'm1', receiver_id: 'c' },
      { match_id: 'm3', receiver_id: 'b' },
    ]
    const rows = buildPendingRows(matches, cheers, names, 'me')
    expect(rows.map((r) => r.matchId)).toEqual(['m3', 'm9'])
    expect(rows[0].cheersGivenTo).toEqual(['b'])
    expect(rows[0].players).toEqual([
      { playerId: 'a', displayName: 'Ana' }, { playerId: 'b', displayName: 'Ben' }, { playerId: 'c', displayName: 'Cy' },
    ])
  })

  it('gives each player the photo from the avatar map, null when there is none', () => {
    const avatars = new Map<string, string | null>([['a', 'https://img/a.webp'], ['b', null]])
    const rows = buildPendingRows(matches, [], names, 'me', avatars)
    const m3 = rows.find((r) => r.matchId === 'm3')!
    expect(m3.players.map((p) => [p.playerId, p.avatarUrl ?? null])).toEqual([
      ['a', 'https://img/a.webp'], ['b', null], ['c', null],
    ])
  })

  it('lists the other players to look up, once each', () => {
    expect(otherPlayerIds(matches, 'me').sort()).toEqual(['a', 'b', 'c'])
  })
})

describe('mergeSessionRows', () => {
  it('replaces only the live session’s rows', () => {
    const before = buildPendingRows([
      game('old1', 'LIVE', 1, ['me', 'a'], ['b', 'c']),
      game('keep', 'PAST', 1, ['me', 'a'], ['b', 'c']),
    ], [], names, 'me')
    const fresh = buildPendingRows([
      game('old1', 'LIVE', 1, ['me', 'a'], ['b', 'c']),
      game('new2', 'LIVE', 4, ['me', 'b'], ['a', 'c']),
    ], [{ match_id: 'old1', receiver_id: 'a' }], names, 'me')
    const merged = mergeSessionRows(before, 'LIVE', fresh)
    expect(merged.map((r) => r.matchId).sort()).toEqual(['keep', 'new2', 'old1'])
    expect(merged.find((r) => r.matchId === 'old1')?.cheersGivenTo).toEqual(['a'])
  })

  it('ignores rows of other sessions in the fresh set', () => {
    const stray = buildPendingRows([game('s', 'OTHER', 1, ['me', 'a'], ['b', 'c'])], [], names, 'me')
    expect(mergeSessionRows([], 'LIVE', stray)).toEqual([])
  })
})

import { describe, it, expect, vi } from 'vitest'
vi.mock('@/lib/supabase', () => ({ supabase: {} }))
import { allHeldBadges, badgesHeldBack, heldBadges } from '@/lib/seasonBadges'
import { cheersInPlayedSessions, type SeasonCheer } from '@/lib/seasonData'
import { awardBoard } from '@/lib/awardBoards'
import type { CheerLeaderboardEntry } from '@/lib/leaderboardData'
import type { AwardEntry, AwardRow } from '@/lib/awardsLeaderboard'

function cheer(id: string, offense: number, total = 20): CheerLeaderboardEntry {
  return {
    player_id: id,
    displayName: id,
    cheers_received: total,
    cheers_given: 0,
    offense_received: offense,
    defense_received: 0,
    technique_received: 0,
    movement_received: 0,
    good_sport_received: 0,
    solid_effort_received: 0,
  }
}

function award(key: Parameters<typeof awardBoard>[0], rows: Array<[string, number]>): AwardEntry {
  return {
    ...awardBoard(key),
    rule: '',
    unit: () => '',
    emptyText: '',
    rows: rows.map(([playerId, rank]): AwardRow => ({ playerId, name: playerId, value: 1, rank })),
  }
}

describe('heldBadges', () => {
  it('keys each badge by the board it comes from', () => {
    const awards = [award('joined', [['a', 1]])]
    expect(heldBadges('a', { cheerRows: [cheer('a', 10), cheer('b', 1)], awards, unlocked: true })).toEqual([
      { key: 'cheers:offense', emoji: '⚔️', label: 'Top Offense' },
      { key: 'award:joined', emoji: '📅', label: 'Most Sessions Joined' },
    ])
  })

  it('returns nothing while held', () => {
    expect(heldBadges('a', { cheerRows: [cheer('a', 10)], awards: [award('joined', [['a', 1]])], unlocked: false })).toEqual([])
  })
})

describe('badgesHeldBack', () => {
  it('holds badges until the season has 4 played sessions', () => {
    expect(badgesHeldBack(0)).toBe(true)
    expect(badgesHeldBack(3)).toBe(true)
    expect(badgesHeldBack(4)).toBe(false)
  })
})

describe('allHeldBadges', () => {
  it('lists every holder, including players tied for an award, and only holders', () => {
    const awards = [award('joined', [['a', 1], ['b', 1], ['c', 2]]), award('attendance-streak', [['c', 1]])]
    const held = allHeldBadges({ cheerRows: [cheer('c', 10), cheer('d', 2)], awards })
    expect(held.map((h) => `${h.playerId}:${h.badge.key}`)).toEqual([
      'a:award:joined',
      'b:award:joined',
      'c:cheers:offense',
    ])
  })

  it('agrees with heldBadges for every player', () => {
    const input = { cheerRows: [cheer('a', 10), cheer('b', 3)], awards: [award('win-streak', [['b', 1]])] }
    for (const id of ['a', 'b']) {
      const fromAll = allHeldBadges(input).filter((h) => h.playerId === id).map((h) => h.badge)
      expect(fromAll).toEqual(heldBadges(id, { ...input, unlocked: true }))
    }
  })
})

describe('cheersInPlayedSessions', () => {
  const row = (id: string, sessionId: string): SeasonCheer => ({
    id, sessionId, giverId: 'g', receiverId: 'r', slug: 'offense', weight: 1,
  })

  it('keeps only cheers from played sessions', () => {
    const out = cheersInPlayedSessions([row('1', 's1'), row('2', 's2')], new Set(['s1']))
    expect(out.map((c) => c.id)).toEqual(['1'])
  })

  it('counts a cheer reached through both its match and its session once', () => {
    const out = cheersInPlayedSessions([row('1', 's1'), row('1', 's1'), row('2', 's1')], new Set(['s1']))
    expect(out.map((c) => c.id)).toEqual(['1', '2'])
  })

  it('drops the session id from the result', () => {
    expect(cheersInPlayedSessions([row('1', 's1')], new Set(['s1']))[0]).not.toHaveProperty('sessionId')
  })
})

describe('awardNotificationHref', () => {
  it('opens the board the badge comes from', async () => {
    const { awardNotificationHref } = await import('@/lib/celebrationLabels')
    expect(awardNotificationHref('award:joined')).toBe('/leaderboard?tab=awards&award=joined')
    expect(awardNotificationHref('cheers:offense')).toBe('/leaderboard?tab=cheers')
  })

  it('falls back to the Awards tab for anything it does not recognise', async () => {
    const { awardNotificationHref } = await import('@/lib/celebrationLabels')
    expect(awardNotificationHref('something-else')).toBe('/leaderboard?tab=awards')
    expect(awardNotificationHref(null)).toBe('/leaderboard?tab=awards')
  })
})

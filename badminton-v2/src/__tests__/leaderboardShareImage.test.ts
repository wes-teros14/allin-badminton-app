import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

import { buildLeaderboardShareContent, planRanking, type LeaderboardShareEntry } from '@/lib/leaderboardShareImage'

function entry(name: string, rank: number, wins: number, losses: number, avatarUrl: string | null = null): LeaderboardShareEntry {
  return { rank, displayName: name, avatarUrl, winRate: Math.round((wins / (wins + losses)) * 100), wins, losses }
}

describe('planRanking', () => {
  it('keeps a small session in one column of big rows', () => {
    expect(planRanking(1)).toEqual({ cols: 1, rowH: 88, rowsPerCol: 1 })
    expect(planRanking(9)).toEqual({ cols: 1, rowH: 88, rowsPerCol: 9 })
  })

  it('switches to two columns from 10 players, with roomy rows while they fit', () => {
    expect(planRanking(10)).toEqual({ cols: 2, rowH: 76, rowsPerCol: 5 })
    expect(planRanking(20)).toEqual({ cols: 2, rowH: 76, rowsPerCol: 10 })
  })

  it('tightens the rows as the head-count grows, down to a floor', () => {
    expect(planRanking(24).rowH).toBe(66)
    expect(planRanking(30).rowH).toBe(60)
    expect(planRanking(60).rowH).toBe(60)
  })

  it('never lays out fewer rows than players', () => {
    for (const n of [1, 5, 9, 10, 17, 24, 31, 60]) {
      const p = planRanking(n)
      expect(p.rowsPerCol * p.cols).toBeGreaterThanOrEqual(n)
    }
  })

  it('does not break on an empty board', () => {
    expect(planRanking(0).rowsPerCol).toBe(1)
  })
})

describe('buildLeaderboardShareContent', () => {
  const session = { name: 'Xmas Party', date: '2026-11-29' }

  it('keeps the order and the places it is given, so a tied place repeats its number', () => {
    const content = buildLeaderboardShareContent(session, [
      entry('Ron', 1, 4, 0),
      entry('Cat', 1, 5, 0),
      entry('Cris', 2, 3, 1),
    ])
    expect(content.rows.map((r) => [r.rank, r.displayName])).toEqual([[1, 'Ron'], [1, 'Cat'], [2, 'Cris']])
  })

  it('carries wins, losses and win rate as the tab shows them', () => {
    const [row] = buildLeaderboardShareContent(session, [entry('Ron', 1, 3, 2)]).rows
    expect(row).toMatchObject({ winRate: 60, wins: 3, losses: 2 })
  })

  it('carries the title and the date in the session-card format', () => {
    const content = buildLeaderboardShareContent(session, [])
    expect(content.title).toBe('Xmas Party')
    expect(content.dateLine).toBe('Sun, Nov 29, 2026')
  })

  it('keeps each player\'s photo address for drawing', () => {
    const [row] = buildLeaderboardShareContent(session, [entry('Ron', 1, 1, 0, 'https://x/ron.png')]).rows
    expect(row.avatarUrl).toBe('https://x/ron.png')
  })

  it('does not hold on to the caller\'s array', () => {
    const input = [entry('Ron', 1, 1, 0)]
    const content = buildLeaderboardShareContent(session, input)
    input.push(entry('Cat', 2, 0, 1))
    expect(content.rows).toHaveLength(1)
  })
})

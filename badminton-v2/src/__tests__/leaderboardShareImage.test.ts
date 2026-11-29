import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

import { buildLeaderboardShareContent, planRanking, type LeaderboardShareEntry } from '@/lib/leaderboardShareImage'

function entry(name: string, rank: number, wins: number, losses: number, avatarUrl: string | null = null): LeaderboardShareEntry {
  return { rank, displayName: name, avatarUrl, winRate: Math.round((wins / (wins + losses)) * 100), wins, losses }
}

const singles = (n: number) => Array.from({ length: n }, () => 1)

describe('planRanking', () => {
  it('keeps up to 9 players in one column of big lines', () => {
    expect(planRanking(singles(1))).toMatchObject({ cols: 1, lineH: 100, colStarts: [0] })
    expect(planRanking(singles(9))).toMatchObject({ cols: 1, lineH: 100, colStarts: [0] })
    expect(planRanking([4, 1, 3]).cols).toBe(1) // 8 players, however they tie
  })

  it('switches to two columns from 10 players, splitting evenly while the lines are roomy', () => {
    expect(planRanking(singles(10))).toMatchObject({ cols: 2, lineH: 84, colStarts: [0, 5] })
    expect(planRanking(singles(20))).toMatchObject({ cols: 2, lineH: 76, colStarts: [0, 10] })
  })

  it('tightens the lines as the head-count grows, down to a floor', () => {
    expect(planRanking(singles(24)).lineH).toBe(62)
    expect(planRanking(singles(30)).lineH).toBe(48)
    expect(planRanking(singles(60)).lineH).toBe(48)
  })

  it('never splits a tied place across the two columns', () => {
    // 14 players: 4-way, 1, 3-way, 1, 1, 2, 1, 2, 1 — the split falls between places.
    const sizes = [4, 1, 3, 1, 1, 2, 1, 2, 1]
    const plan = planRanking(sizes)
    expect(plan.cols).toBe(2)
    expect(plan.colStarts).toHaveLength(2)
    expect(Number.isInteger(plan.colStarts[1])).toBe(true)
    expect(plan.colStarts[1]).toBeGreaterThan(0)
    expect(plan.colStarts[1]).toBeLessThan(sizes.length)
  })

  it('balances the two columns by height, so a big tie does not leave the other column empty', () => {
    // A 6-way tie first, then singles: the tie sits alone in column one.
    const plan = planRanking([6, 1, 1, 1, 1, 1, 1])
    expect(plan.colStarts).toEqual([0, 1])
  })

  it('reports the height of the taller column', () => {
    // 10 singles split 5/5 at 84 px lines with 12 px gaps.
    expect(planRanking(singles(10)).height).toBe(5 * 84 + 4 * 12)
  })

  it('lets one place that holds everyone stand alone instead of splitting it', () => {
    const plan = planRanking([20])
    expect(plan.cols).toBe(1)
    expect(plan.colStarts).toEqual([0])
  })

  it('does not break on an empty board', () => {
    expect(planRanking([])).toMatchObject({ cols: 1, colStarts: [0], height: 0 })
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

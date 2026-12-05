import { describe, expect, it, vi } from 'vitest'
vi.mock('@/lib/supabase', () => ({ supabase: {} }))
import { runAwards, type AwardNotification, type RunDeps } from './run'
import { awardBoard } from '@/lib/awardBoards'
import type { AwardEntry, AwardRow } from '@/lib/awardsLeaderboard'
import type { BoardProfile } from '@/lib/boardEligibility'
import type { SeasonCheer } from '@/lib/seasonData'

function award(key: Parameters<typeof awardBoard>[0], rows: Array<[string, number]>): AwardEntry {
  return {
    ...awardBoard(key),
    rule: '',
    unit: () => '',
    emptyText: '',
    rows: rows.map(([playerId, rank]): AwardRow => ({ playerId, name: playerId, value: 1, rank })),
  }
}

const profile = (id: string): BoardProfile => ({ id, nickname: id, name_slug: id, is_active: true }) as BoardProfile

let seq = 0
/** `n` cheers of one category for one player in one session. */
const cheers = (n: number, receiverId: string, slug: SeasonCheer['slug'], sessionId: string): SeasonCheer[] =>
  Array.from({ length: n }, () => ({ id: `c${++seq}`, giverId: 'g', receiverId, slug, weight: 1, sessionId }))

// A cheer badge needs 15+ cheers received and the sole best share. Ana: 12 of 16 offense (75%).
// Ben: 8 of 16 (50%) in played sessions — but 38 of 46 (83%) if his 30 in an unplayed session counted.
const SEASON_CHEERS: SeasonCheer[] = [
  ...cheers(12, 'ana', 'offense', 's1'), ...cheers(4, 'ana', 'defense', 's2'),
  ...cheers(8, 'ben', 'offense', 's3'), ...cheers(8, 'ben', 'defense', 's4'),
  ...cheers(30, 'ben', 'offense', 'not-played'),
]

function setup(over: Partial<RunDeps> = {}) {
  const inserted: AwardNotification[][] = []
  const deps: RunDeps = {
    today: () => '2026-12-20',
    fetchPlayedSessions: async () => [{ id: 's1' }, { id: 's2' }, { id: 's3' }, { id: 's4' }],
    readCheers: async () => SEASON_CHEERS,
    fetchProfiles: async () => [profile('ana'), profile('ben')],
    fetchEligibility: async () => ({ qualifies: () => true }) as unknown as Awaited<ReturnType<RunDeps['fetchEligibility']>>,
    fetchAwards: async () => [award('joined', [['ana', 1], ['ben', 1]])],
    insert: vi.fn(async (rows: AwardNotification[]) => { inserted.push(rows); return rows.length }),
    ...over,
  }
  return { deps, inserted }
}

describe('runAwards', () => {
  it('announces nothing, and reads nothing else, while the season is held', async () => {
    const readCheers = vi.fn(async () => [])
    const { deps } = setup({ fetchPlayedSessions: async () => [{ id: 's1' }, { id: 's2' }, { id: 's3' }], readCheers })
    expect(await runAwards(deps)).toEqual({ status: 'held', season: '2027', playedSessions: 3 })
    expect(readCheers).not.toHaveBeenCalled()
    expect(deps.insert).not.toHaveBeenCalled()
  })

  it('announces every badge holder with the badge key, label and season', async () => {
    const { deps, inserted } = setup()
    expect(await runAwards(deps)).toEqual({ status: 'done', season: '2027', playedSessions: 4, holders: 4, announced: 4 })
    expect(inserted[0]).toEqual([
      { userId: 'ana', title: 'cheers:offense', body: 'Top Offense', relatedId: '2027:cheers:offense' },
      { userId: 'ana', title: 'award:joined', body: 'Most Sessions Joined', relatedId: '2027:award:joined' },
      // Ben's 8 of 16 defense (50%) beats Ana's 4 of 16.
      { userId: 'ben', title: 'cheers:defense', body: 'Top Defense', relatedId: '2027:cheers:defense' },
      { userId: 'ben', title: 'award:joined', body: 'Most Sessions Joined', relatedId: '2027:award:joined' },
    ])
  })

  it('counts only cheers from played sessions', async () => {
    // Ben's 30 offense cheers in an unplayed session would otherwise lift him above Ana.
    const { deps, inserted } = setup({ fetchAwards: async () => [] })
    await runAwards(deps)
    expect(inserted[0].map((r) => `${r.userId}:${r.title}`)).toEqual(['ana:cheers:offense', 'ben:cheers:defense'])
  })

  it('reports what the database actually added, not what it was offered', async () => {
    const { deps } = setup({ insert: vi.fn(async () => 0) })
    expect(await runAwards(deps)).toMatchObject({ status: 'done', holders: 4, announced: 0 })
  })

  it('skips the insert when nobody holds a badge', async () => {
    const { deps } = setup({ readCheers: async () => [], fetchAwards: async () => [] })
    expect(await runAwards(deps)).toMatchObject({ holders: 0, announced: 0 })
    expect(deps.insert).not.toHaveBeenCalled()
  })

  it('uses the Manila day it is given to pick the season', async () => {
    const { deps } = setup({ today: () => '2026-11-10', fetchPlayedSessions: async () => [] })
    expect(await runAwards(deps)).toMatchObject({ season: '2026' })
  })
})

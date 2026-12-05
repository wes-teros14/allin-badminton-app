import { describe, expect, it } from 'vitest'
import {
  editProblem,
  findHiddenGames,
  matchPatch,
  orderMatchWrites,
  outcomeFromResults,
  type DataMatch,
} from '@/lib/adminData'

const NOW = '2026-12-05T10:00:00.000Z'
function m(over: Partial<DataMatch> = {}): DataMatch {
  return {
    id: 'm1', session_id: 's1', queue_position: 1, status: 'queued', court_number: null, started_at: null,
    team1: ['A', 'B'], team2: ['C', 'D'], outcome: 'none', ...over,
  }
}

describe('outcomeFromResults', () => {
  it('no rows is no result', () => expect(outcomeFromResults([], false)).toBe('none'))
  it('single game', () => {
    expect(outcomeFromResults([{ winning_pair_index: 1, game_number: 1 }], false)).toBe('team1')
    expect(outcomeFromResults([{ winning_pair_index: 2, game_number: 1 }], false)).toBe('team2')
  })
  it('split scoring', () => {
    expect(outcomeFromResults([{ winning_pair_index: 1, game_number: 1 }, { winning_pair_index: 2, game_number: 2 }], true)).toBe('1-1')
    expect(outcomeFromResults([{ winning_pair_index: 2, game_number: 1 }, { winning_pair_index: 2, game_number: 2 }], true)).toBe('2-0-t2')
  })
})

describe('matchPatch', () => {
  it('nothing changed gives null', () => expect(matchPatch(m(), {}, NOW)).toBeNull())
  it('queued to playing sets court and start time', () => {
    expect(matchPatch(m(), { status: 'playing', court_number: 2 }, NOW)).toEqual({ status: 'playing', court_number: 2, started_at: NOW })
  })
  it('playing to queued clears court and start time', () => {
    expect(matchPatch(m({ status: 'playing', court_number: 1, started_at: NOW }), { status: 'queued' }, NOW))
      .toEqual({ status: 'queued', court_number: null, started_at: null })
  })
  it('keeps an existing start time when moving court', () => {
    expect(matchPatch(m({ status: 'playing', court_number: 1, started_at: 'x' }), { court_number: 2 }, NOW)).toEqual({ court_number: 2 })
  })
})

describe('editProblem', () => {
  it('playing with no court is refused', () => expect(editProblem(m(), { status: 'playing' })).toMatch(/needs a court/))
  it('playing with a court is fine', () => expect(editProblem(m(), { status: 'playing', court_number: 1 })).toBeNull())
})

describe('orderMatchWrites', () => {
  it('frees courts before taking them', () => {
    const take = { match: m({ id: 'a' }), edit: { status: 'playing' as const, court_number: 1 } }
    const free = { match: m({ id: 'b', status: 'playing', court_number: 1 }), edit: { status: 'complete' as const } }
    expect(orderMatchWrites([take, free]).map((x) => x.match.id)).toEqual(['b', 'a'])
  })
})

describe('findHiddenGames', () => {
  const courts = new Map([['s1', 2]])
  it('flags no court, missing court and a shared court', () => {
    const out = findHiddenGames([
      m({ id: 'a', status: 'playing', court_number: null }),
      m({ id: 'b', status: 'playing', court_number: 3 }),
      m({ id: 'c', status: 'playing', court_number: 1 }),
      m({ id: 'd', status: 'playing', court_number: 1 }),
      m({ id: 'e', status: 'playing', court_number: 2 }),
      m({ id: 'f', status: 'complete', court_number: 1 }),
    ], courts)
    expect(Object.fromEntries(out)).toEqual({
      a: 'No court', b: "Court 3 doesn't exist", c: 'Court 1 twice', d: 'Court 1 twice',
    })
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'

// Owner's ruling, 2026-12-23: an open play session is a session joined, and touches nothing else.
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => {
        const profiles = ['regular', 'joiner'].map((id) => ({ id, nickname: id, name_slug: id, avatar_url: null, is_active: true }))
        return Object.assign(Promise.resolve({ data: profiles, error: null }), {
          eq: () => Promise.resolve({ data: [], error: null }),
        })
      },
    }),
  },
}))
vi.mock('@/lib/seasonData', async (original) => ({
  ...(await original<typeof import('@/lib/seasonData')>()),
  fetchCompletedSessions: vi.fn(),
  fetchAttendance: vi.fn(),
}))

import { countedAttendance, fetchAttendance, fetchCompletedSessions } from '@/lib/seasonData'
import { fetchEligibility } from '@/lib/boardEligibility'
import { fetchEarlyBirds } from '@/lib/earlyBirdData'
import { boardScope } from '@/lib/season'

const raw = (session: string, date: string, player: string, open_play = false) => ({
  session_id: session, player_id: player, source: 'self', registered_at: `${date}T00:00:00Z`, sessions: { date, open_play },
})
// Nine weekly games, then open play. `joiner` came to the open play night only.
const played = Array.from({ length: 9 }, (_, i) => ({ id: `s${i}`, date: `2026-12-${String(i + 1).padStart(2, '0')}` }))
const rows = [
  ...played.map((s) => raw(s.id, s.date, 'regular')),
  raw('op', '2026-12-23', 'joiner', true),
  raw('op', '2026-12-23', 'regular', true),
  raw('party', '2026-11-22', 'regular'),
]
const counted = countedAttendance(rows, new Set(played.map((s) => s.id)))
const scope = boardScope(null, '2026-12-24')

beforeEach(() => {
  vi.mocked(fetchCompletedSessions).mockResolvedValue(played)
  vi.mocked(fetchAttendance).mockResolvedValue(counted)
})

describe('open play counting', () => {
  it('counts as attendance, while a finished session with no results still does not', () => {
    expect(counted.filter((r) => r.sessionId === 'op').map((r) => r.openPlay)).toEqual([true, true])
    expect(counted.some((r) => r.sessionId === 'party')).toBe(false)
  })

  it('adds one session, and does not use a place in the recent sessions', async () => {
    const pool = await fetchEligibility(scope)
    expect(pool.sessionsInWindow('regular')).toBe(10)
    expect(pool.sessionsInWindow('joiner')).toBe(1)
    // Still turning up, by the last played sessions. Open play alone does not make a player recent.
    expect(pool.qualifies('regular', 1)).toBe(true)
    expect(pool.qualifies('joiner', 1)).toBe(false)
  })

  it('gives no Early Bird points and does not lower the average', async () => {
    const birds = await fetchEarlyBirds(scope)
    expect(birds.map((b) => [b.playerId, b.sessions, b.points])).toEqual([['regular', 9, 45]])
  })
})

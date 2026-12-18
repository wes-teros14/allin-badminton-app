import { describe, expect, it, vi } from 'vitest'
import {
  isSessionFull,
  joinedLabel,
  mustJoinWaitlist,
  rosterSpotLabel,
  sortWaitlistRows,
  spotsOpen,
  waitlistErrorKind,
  waitlistPlace,
  waitlistSentence,
  waitlistedText,
} from '@/lib/waitlistRules'
import { registrantsCountLabel } from '@/views/MySessionsView'
import { buildWaitlistBySession } from '@/hooks/usePlayerSessions'

vi.mock('@/lib/supabase', () => ({
  supabase: {},
}))

describe('waitlist order and place', () => {
  const rows = [
    { id: 'b', created_at: '2026-12-16T10:00:00Z' },
    { id: 'a', created_at: '2026-12-15T10:00:00Z' },
    { id: 'd', created_at: '2026-12-16T10:00:00Z' },
  ]
  it('sorts by join time, then id', () => {
    expect(sortWaitlistRows(rows).map((r) => r.id)).toEqual(['a', 'b', 'd'])
  })
  it('gives the place, 1 = first', () => {
    const entries = [{ playerId: 'x' }, { playerId: 'y' }]
    expect(waitlistPlace(entries, 'x')).toBe(1)
    expect(waitlistPlace(entries, 'y')).toBe(2)
  })
  it('gives null for a player who is not on the list or not signed in', () => {
    expect(waitlistPlace([{ playerId: 'x' }], 'z')).toBeNull()
    expect(waitlistPlace([{ playerId: 'x' }], null)).toBeNull()
  })
})

describe('when a player must join the waitlist', () => {
  it('is not full with no limit', () => {
    expect(isSessionFull(50, null)).toBe(false)
  })
  it('is full at the limit', () => {
    expect(isSessionFull(14, 14)).toBe(true)
    expect(isSessionFull(13, 14)).toBe(false)
  })
  it('joins when full, or when others wait even with a spot open', () => {
    expect(mustJoinWaitlist(14, 14, 0)).toBe(true)
    expect(mustJoinWaitlist(13, 14, 2)).toBe(true)
    expect(mustJoinWaitlist(13, 14, 0)).toBe(false)
    expect(mustJoinWaitlist(5, null, 0)).toBe(false)
  })
})

describe('waitlist text', () => {
  it('counts spots open', () => {
    expect(spotsOpen(13, 14)).toBe(1)
    expect(spotsOpen(15, 14)).toBe(0)
    expect(spotsOpen(5, null)).toBeNull()
  })
  it('labels the roster for the admin', () => {
    expect(rosterSpotLabel(14, 14)).toBe('Roster is full')
    expect(rosterSpotLabel(13, 14)).toBe('1 spot open')
    expect(rosterSpotLabel(11, 14)).toBe('3 spots open')
  })
  it('says how many are waitlisted', () => {
    expect(waitlistedText(0)).toBe('')
    expect(waitlistedText(3)).toBe('3 waitlisted')
    expect(waitlistSentence(1)).toBe('1 player is on the waitlist.')
    expect(waitlistSentence(3)).toBe('3 players are on the waitlist.')
  })
  it('prints the join date', () => {
    expect(joinedLabel('2026-12-15T12:00:00Z')).toBe('joined Dec 15')
  })
  it('reads the error word the database sends', () => {
    expect(waitlistErrorKind('not_full: the session still has a spot')).toBe('not_full')
    expect(waitlistErrorKind('session_full: maximum of 14 players')).toBe('session_full')
    expect(waitlistErrorKind('boom')).toBe('other')
  })
})

describe('going text on the Sessions card', () => {
  it('adds the waitlisted count', () => {
    expect(registrantsCountLabel(14, 14, 2)).toBe('All 14 slots taken · 2 waitlisted')
    expect(registrantsCountLabel(13, 14, 1)).toBe('13 of 14 going · 1 waitlisted')
  })
  it('adds nothing when nobody waits', () => {
    expect(registrantsCountLabel(14, 14, 0)).toBe('All 14 slots taken')
    expect(registrantsCountLabel(9, 14)).toBe('9 of 14 going')
  })
  it('says the waitlist did not load instead of showing zero', () => {
    expect(registrantsCountLabel(14, 14, null)).toBe('All 14 slots taken · waitlist did not load')
  })
})

describe('buildWaitlistBySession', () => {
  it('gives the size and the viewer place per session', () => {
    const map = buildWaitlistBySession(
      [
        { id: '1', session_id: 's1', player_id: 'lia', created_at: '2026-12-15T00:00:00Z' },
        { id: '2', session_id: 's1', player_id: 'me', created_at: '2026-12-16T00:00:00Z' },
        { id: '3', session_id: 's2', player_id: 'kiko', created_at: '2026-12-17T00:00:00Z' },
      ],
      'me',
    )
    expect(map.get('s1')).toEqual({ count: 2, place: 2 })
    expect(map.get('s2')).toEqual({ count: 1, place: null })
    expect(map.get('s3')).toBeUndefined()
  })
})

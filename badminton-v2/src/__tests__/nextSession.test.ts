import { describe, expect, it, vi } from 'vitest'
import { compareSessionsByScheduledDate, pickNextSession } from '@/lib/nextSession'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

const s = (id: string, date: string, status = 'registration_open', time: string | null = null) => ({ id, date, status, time })

describe('pickNextSession', () => {
  it('returns null when there is no session', () => {
    expect(pickNextSession([])).toBeNull()
  })

  it('picks the soonest scheduled session', () => {
    const picked = pickNextSession([s('far', '2026-12-30'), s('near', '2026-12-23'), s('mid', '2026-12-27')])
    expect(picked?.id).toBe('near')
  })

  it('uses the time when two sessions share a date, and puts a missing time last', () => {
    const picked = pickNextSession([s('none', '2026-12-23', 'registration_open', null), s('late', '2026-12-23', 'registration_open', '19:00:00'), s('early', '2026-12-23', 'registration_open', '18:00:00')])
    expect(picked?.id).toBe('early')
  })

  it('prefers a session in play over a sooner one that has not started', () => {
    const picked = pickNextSession([s('soon', '2026-12-01', 'registration_closed'), s('live', '2026-12-21', 'in_progress')])
    expect(picked?.id).toBe('live')
  })

  it('leaves out finished and draft sessions', () => {
    expect(pickNextSession([s('done', '2026-12-01', 'complete'), s('draft', '2026-12-02', 'setup')])).toBeNull()
    expect(pickNextSession([s('done', '2026-12-01', 'complete'), s('locked', '2026-12-28', 'schedule_locked')])?.id).toBe('locked')
  })

  it('does not reorder the array it is given', () => {
    const list = [s('b', '2026-12-30'), s('a', '2026-12-23')]
    pickNextSession(list)
    expect(list.map((x) => x.id)).toEqual(['b', 'a'])
  })
})

describe('compareSessionsByScheduledDate', () => {
  it('orders by date first', () => {
    expect(compareSessionsByScheduledDate({ date: '2026-12-01', time: '20:00' }, { date: '2026-12-02', time: '08:00' })).toBeLessThan(0)
  })
})

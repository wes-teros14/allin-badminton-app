import { describe, expect, it } from 'vitest'
import { canChangeOpenPlay, sessionSteps } from '@/lib/sessionSteps'

describe('sessionSteps', () => {
  it('has seven steps for a scheduled session', () => {
    const { labels, current } = sessionSteps({ status: 'in_progress', closedAt: null, openPlay: false })
    expect(labels).toHaveLength(7)
    expect(labels[current]).toBe('Live')
    expect(current).toBe(4)
  })

  it('has no "Schedule locked" step for open play', () => {
    const { labels, current } = sessionSteps({ status: 'in_progress', closedAt: null, openPlay: true })
    expect(labels).not.toContain('Schedule locked')
    expect(labels).toHaveLength(6)
    expect(labels[current]).toBe('Live')
    expect(current).toBe(3)
  })

  it('shows Closed only for a finished session with closed_at', () => {
    const at = (closedAt: string | null) => {
      const { labels, current } = sessionSteps({ status: 'complete', closedAt, openPlay: false })
      return labels[current]
    }
    expect(at(null)).toBe('Finished')
    expect(at('2026-12-23T12:00:00Z')).toBe('Closed')
  })
})

describe('canChangeOpenPlay', () => {
  it('stops when the schedule is locked', () => {
    expect(['setup', 'registration_open', 'registration_closed'].every(canChangeOpenPlay)).toBe(true)
    expect(['schedule_locked', 'in_progress', 'complete'].some(canChangeOpenPlay)).toBe(false)
  })
})

import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

import { finishOutcomeFor } from '@/lib/matchResults'

describe('finishOutcomeFor (finish_match, migration 103)', () => {
  it('maps a one-game winner, a split score and no winner to the database values', () => {
    expect(finishOutcomeFor(1)).toBe('team1')
    expect(finishOutcomeFor(2)).toBe('team2')
    expect(finishOutcomeFor(null, '1-1')).toBe('1-1')
    expect(finishOutcomeFor(undefined, '2-0-t2')).toBe('2-0-t2')
    expect(finishOutcomeFor()).toBe('none')
    expect(finishOutcomeFor(null)).toBe('none')
  })

  it('a split score wins over a stray single winner', () => {
    expect(finishOutcomeFor(1, '2-0-t2')).toBe('2-0-t2')
  })
})

import { describe, expect, it } from 'vitest'
import { manilaToday } from './today'

describe('manilaToday', () => {
  it('is already the next day at the 03:00 Manila trigger (19:00 UTC)', () => {
    expect(manilaToday(new Date('2026-12-19T19:00:00Z'))).toBe('2026-12-20')
  })

  it('is the same day in the Manila afternoon', () => {
    expect(manilaToday(new Date('2026-11-29T08:19:44Z'))).toBe('2026-11-29')
  })
})

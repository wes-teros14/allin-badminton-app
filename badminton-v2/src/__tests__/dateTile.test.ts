import { describe, expect, it } from 'vitest'
import { dateTileParts, formatSessionTime } from '../lib/sessionStamp'

describe('dateTileParts', () => {
  it('splits a date into weekday, day and month', () => {
    expect(dateTileParts('2026-11-19')).toEqual({ weekday: 'THU', day: '19', month: 'NOV' })
  })
  it('uses the local day, not UTC', () => {
    expect(dateTileParts('2026-01-01')?.day).toBe('1')
  })
  it('returns null for an empty or bad date', () => {
    expect(dateTileParts(null)).toBeNull()
    expect(dateTileParts('not-a-date')).toBeNull()
  })
})

describe('formatSessionTime', () => {
  it('formats a database time as 12-hour', () => {
    expect(formatSessionTime('18:00:00')).toBe('6:00 PM')
  })
  it('returns null for no time', () => {
    expect(formatSessionTime(null)).toBeNull()
  })
})

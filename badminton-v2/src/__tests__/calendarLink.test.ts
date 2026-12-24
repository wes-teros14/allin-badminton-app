import { describe, expect, it } from 'vitest'
import { googleCalendarUrl, type CalendarSession } from '@/lib/calendarLink'

const session: CalendarSession = { id: 's1', name: 'Smash & Hour 🎇', date: '2027-01-10', time: '18:00', duration: '3', venue: 'Hall A, Pasig' }
const params = (o: Partial<CalendarSession> = {}) => new URL(googleCalendarUrl({ ...session, ...o }, 'https://app.test')).searchParams

describe('googleCalendarUrl', () => {
  it('fills in the name, Manila time, venue and session page', () => {
    const p = params()
    expect(p.get('text')).toBe('Badminton: Smash & Hour 🎇')
    expect(p.get('dates')).toBe('20270110T180000/20270110T210000')
    expect(p.get('ctz')).toBe('Asia/Manila')
    expect(p.get('location')).toBe('Hall A, Pasig')
    expect(p.get('details')).toBe('Session page: https://app.test/sessions/s1')
  })
  it('reads a time with seconds, a half hour, and an end after midnight', () => {
    expect(params({ time: '18:00:00', duration: '2.5' }).get('dates')).toBe('20270110T180000/20270110T203000')
    expect(params({ date: '2026-12-31', time: '22:00' }).get('dates')).toBe('20261231T220000/20270101T010000')
  })
  it('uses 2 hours without a duration, and a whole day without a time', () => {
    for (const duration of [null, '', 'abc', '0']) expect(params({ duration }).get('dates')).toBe('20270110T180000/20270110T200000')
    expect(params({ time: null, date: '2027-01-31' }).get('dates')).toBe('20270131/20270201')
  })
  it('leaves the location out without a venue', () => {
    expect(params({ venue: null }).has('location')).toBe(false)
  })
})

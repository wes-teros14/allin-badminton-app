import { describe, expect, it, vi } from 'vitest'
import { findVenue, isOtherVenue, lastVenue, venueDraft, venueName, type Venue } from '@/lib/venues'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

const LIST: Venue[] = [
  { id: '1', name: 'Gameville Central Park', sign: 'central-park' },
  { id: '2', name: 'Upper Deck Sports Complex', sign: 'upper-deck' },
]

describe('venue field', () => {
  it('finds a venue in any letter case and with extra spaces', () => {
    expect(findVenue(LIST, '  upper deck   SPORTS complex ')?.id).toBe('2')
    expect(findVenue(LIST, 'Uper Deck')).toBeUndefined()
  })

  it('saves the spelling from the list when the typed name is in it', () => {
    expect(venueName({ name: 'gameville central park', other: true, keep: true }, LIST)).toBe('Gameville Central Park')
  })

  it('cleans the spaces of a typed name, and gives null for an empty one', () => {
    expect(venueName({ name: '  Barangay   Court ', other: true, keep: false }, LIST)).toBe('Barangay Court')
    expect(venueName({ name: '   ', other: true, keep: false }, LIST)).toBeNull()
    expect(venueName(venueDraft(null), LIST)).toBeNull()
  })

  it('shows the text box for an older session with a venue that is not in the list', () => {
    expect(isOtherVenue(venueDraft('Dev Hall'), LIST)).toBe(true)
    expect(isOtherVenue(venueDraft('Upper Deck Sports Complex'), LIST)).toBe(false)
    expect(isOtherVenue(venueDraft(null), LIST)).toBe(false)
  })
})

describe('lastVenue', () => {
  const s = (venue: string | null, created_at: string) => ({ venue, created_at })

  it('takes the session that was made last, not the one with the last date in the list', () => {
    expect(lastVenue([s('A', '2026-12-01'), s('B', '2026-12-20'), s('C', '2026-11-01')])).toBe('B')
  })

  it('skips sessions without a venue', () => {
    expect(lastVenue([s('A', '2026-12-01'), s(null, '2026-12-20')])).toBe('A')
    expect(lastVenue([s(null, '2026-12-20')])).toBeNull()
    expect(lastVenue([])).toBeNull()
  })
})

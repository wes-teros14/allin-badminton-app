/**
 * The venue list (migration 113). A session stores the name as text; the database links it to the list by that name,
 * and the venue selects the sign in the strip on Home. All other names show on the generic sign.
 */
import { supabase } from '@/lib/supabase'
import type { VenueSign } from '@/lib/homeStrip/signs'

export interface Venue { id: string; name: string; sign: VenueSign }

/** Same limit as the CHECK on `venues.name`. */
export const VENUE_NAME_MAX = 60

/** What the venue field holds. `name` is a name from the list, or the typed text when `other` is on. */
export interface VenueDraft { name: string; other: boolean; keep: boolean }

export const venueDraft = (name: string | null | undefined): VenueDraft => ({ name: name ?? '', other: false, keep: false })

export const cleanVenueName = (s: string) => s.trim().replace(/\s+/g, ' ')

/** "upper deck" finds "Upper Deck", like the unique index. */
export function findVenue(venues: Venue[], name: string): Venue | undefined {
  const key = cleanVenueName(name).toLowerCase()
  return venues.find((v) => v.name.toLowerCase() === key)
}

/** The typed name shows its text box, and so does the name of an older session that is not in the list. */
export const isOtherVenue = (d: VenueDraft, venues: Venue[]) => d.other || (d.name !== '' && !findVenue(venues, d.name))

/** The name to save: the spelling from the list if the list has it. Null for no venue. */
export const venueName = (d: VenueDraft, venues: Venue[]): string | null =>
  findVenue(venues, d.name)?.name ?? (cleanVenueName(d.name) || null)

/** The venue of the session that was made last, for a new session. */
export function lastVenue(sessions: Array<{ venue: string | null; created_at: string }>): string | null {
  const used = sessions.filter((s) => s.venue)
  return used.length === 0 ? null : used.reduce((a, b) => (b.created_at > a.created_at ? b : a)).venue
}

export async function loadVenues(): Promise<Venue[]> {
  const { data, error } = await supabase.from('venues').select('id, name, sign').order('name')
  if (error) throw new Error(error.message)
  return (data ?? []) as Venue[]
}

/** Adds a name to the list. A name that another admin added a moment ago is not an error. */
export async function addVenue(name: string): Promise<void> {
  const { error } = await supabase.from('venues').insert({ name })
  if (error && error.code !== '23505') throw new Error(error.message)
}

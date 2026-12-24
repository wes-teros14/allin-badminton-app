import { supabase } from '@/lib/supabase'
import type { VenueSign } from '@/lib/homeStrip/signs'
import { derivePaymentState, type PaymentState } from '@/lib/paymentState'

/**
 * "Your next session" on Home (redesign plan decision 5, review M4).
 *
 * One narrow read, made once when Home mounts: no live listener and no poll (memory "Polling policy").
 * `usePlayerSessions` was not reused because it also reads rosters, waitlists and profiles and opens a
 * `user:` live channel, and Home is the page opened most.
 */

/** Statuses of a session that has not finished. A finished session is never "next". */
export const NEXT_SESSION_STATUSES = ['in_progress', 'schedule_locked', 'registration_open', 'registration_closed'] as const

export interface NextSessionRow {
  id: string
  name: string
  date: string
  time: string | null
  duration: string | null
  venue: string | null
  status: string
  price: number | null
  court_count: number | null
  /** The venue from the list (`sessions.venue_id`). Null for a typed venue. */
  venues: { sign: VenueSign } | null
}

export interface NextSession extends NextSessionRow {
  paymentState: PaymentState
}

/** A failed read is its own result: Home must show an error line, never "no session". */
export type NextSessionResult =
  /** `finishedToday`: a session of this player finished today, on this device's date. For the strip on Home. */
  | { kind: 'ok'; session: NextSession | null; finishedToday: boolean }
  | { kind: 'error'; message: string }

/** Soonest first: date, then time; a session without a time goes after one with a time on the same date. */
export function compareSessionsByScheduledDate(a: { date: string; time: string | null }, b: { date: string; time: string | null }): number {
  const dateCompare = a.date.localeCompare(b.date)
  if (dateCompare !== 0) return dateCompare
  if (a.time === b.time) return 0
  if (a.time === null) return 1
  if (b.time === null) return -1
  return a.time.localeCompare(b.time)
}

/**
 * The session to show: a session in play wins, because the player is at the court now. Otherwise the soonest
 * scheduled one. Sessions that are finished or not started by the admin (`setup`) are left out.
 */
export function pickNextSession<T extends { status: string; date: string; time: string | null }>(sessions: T[]): T | null {
  const open = sessions.filter((s) => (NEXT_SESSION_STATUSES as readonly string[]).includes(s.status))
  if (open.length === 0) return null
  const live = open.filter((s) => s.status === 'in_progress').sort(compareSessionsByScheduledDate)
  if (live.length > 0) return live[0]
  return [...open].sort(compareSessionsByScheduledDate)[0]
}

/** Reads the player's next registered session and its payment state, once. */
export async function loadNextSession(playerId: string): Promise<NextSessionResult> {
  // Own paid/exempt status: not readable as columns since migration 101, so it comes from my_registrations.
  const { data: regs, error: regError } = await supabase.rpc('my_registrations', {})
  if (regError) return { kind: 'error', message: regError.message }
  const registrations = (regs ?? []) as Array<{ session_id: string; paid: boolean | null; payment_exempt?: boolean | null }>
  if (registrations.length === 0) return { kind: 'ok', session: null, finishedToday: false }

  const ids = registrations.map((r) => r.session_id)
  const midnight = new Date()
  midnight.setHours(0, 0, 0, 0)
  const [{ data: rows, error: sessionError }, finished] = await Promise.all([
    supabase
      .from('sessions')
      .select('id, name, date, time, duration, venue, status, price, court_count, venues(sign)')
      .in('id', ids)
      .in('status', [...NEXT_SESSION_STATUSES]),
    supabase.from('sessions').select('id').in('id', ids).eq('status', 'complete').gte('completed_at', midnight.toISOString()).limit(1),
  ])
  if (sessionError) return { kind: 'error', message: sessionError.message }

  // This read only selects the picture in the strip. If it fails, the next session still shows.
  const finishedToday = !finished.error && (finished.data ?? []).length > 0

  const next = pickNextSession((rows ?? []) as unknown as NextSessionRow[])
  if (!next) return { kind: 'ok', session: null, finishedToday }

  const reg = registrations.find((r) => r.session_id === next.id)
  const paid = reg?.paid ?? null
  const exempt = reg?.payment_exempt ?? null
  // Receipts only change the state of an unpaid, non-exempt player, so the read is skipped otherwise.
  let activeReceiptCount = 0
  if (paid !== true && exempt !== true) {
    const { data: receipts, error: receiptError } = await supabase
      .from('session_receipts')
      .select('dismissed_at')
      .eq('player_id', playerId)
      .eq('session_id', next.id)
    if (receiptError) return { kind: 'error', message: receiptError.message }
    activeReceiptCount = ((receipts ?? []) as Array<{ dismissed_at: string | null }>).filter((r) => r.dismissed_at === null).length
  }

  return { kind: 'ok', session: { ...next, paymentState: derivePaymentState({ paid, activeReceiptCount, exempt }) }, finishedToday }
}

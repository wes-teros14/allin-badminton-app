import { useState, useEffect } from 'react'
import { openDueRegistrations, supabase } from '@/lib/supabase'
import { userTopic } from '@/lib/liveChannel'
import { listenLive } from '@/hooks/useLiveChannel'
import { disambiguateDisplayNames, formatDisplayName } from '@/lib/formatDisplayName'
import { sortWaitlistRows } from '@/lib/waitlistRules'

export interface SessionRegistrant {
  id: string
  name: string
  avatarUrl: string | null
}

export interface SessionPickerItem {
  id: string
  name: string
  date: string
  time: string | null
  duration: string | null
  venue: string | null
  status: string
  completed_at: string | null
  /** Set by the admin's Close; a finished session stays in Upcoming until then. */
  closed_at: string | null
  price: number | null
  court_count: number | null
  session_notes: string | null
  registration_opens_at: string | null
  isRegistered: boolean
  paid: boolean | null
  /** On the "don't pay" list for this session; null when not registered. */
  paymentExempt: boolean | null
  /**
   * Non-dismissed receipts this player submitted for the session. Feeds
   * derivePaymentState so the sessions list shows the same three states as the
   * session card and the admin panel (FR-020).
   */
  activeReceiptCount: number
  playerCount?: number
  maxPlayers?: number | null
  /**
   * Who has registered, in sign-up order. Loaded alongside playerCount, for
   * sessions that are open or closed to registration (the list stays visible
   * after registration closes). null means the load failed — the card must say
   * so rather than show an empty list.
   */
  registrants?: SessionRegistrant[] | null
  /**
   * Players waiting for a spot (migration 108). null means the load failed: the card must say so, never "0".
   * Set for open and closed sessions only.
   */
  waitlistCount?: number | null
  /** This player's place on the waitlist (1 = first), or null when they are not on it. */
  waitlistPlace?: number | null
}

interface RegistrationSummary {
  session_id: string
  paid: boolean | null
  payment_exempt?: boolean | null
}

type SessionRecord = Omit<SessionPickerItem, 'isRegistered' | 'paid' | 'paymentExempt' | 'activeReceiptCount' | 'playerCount' | 'maxPlayers' | 'registrants' | 'waitlistCount' | 'waitlistPlace'>

/**
 * Groups registrations into per-session lists in sign-up order. Names are
 * disambiguated within each session, so two "Alexis" on one card read as two
 * people rather than one entered twice — and an Alexis alone on a card keeps
 * her plain name.
 */
export function buildRegistrantsBySession(
  registrations: Array<{ session_id: string; player_id: string; registered_at: string }>,
  profiles: Array<{ id: string; name_slug: string; nickname: string | null; avatar_url: string | null }>,
): Map<string, SessionRegistrant[]> {
  const profileById = new Map(profiles.map((p) => [p.id, p]))
  const ordered = [...registrations].sort((a, b) => a.registered_at.localeCompare(b.registered_at))

  const idsBySession = new Map<string, string[]>()
  for (const r of ordered) {
    const ids = idsBySession.get(r.session_id) ?? []
    ids.push(r.player_id)
    idsBySession.set(r.session_id, ids)
  }

  const bySession = new Map<string, SessionRegistrant[]>()
  for (const [sessionId, ids] of idsBySession) {
    const labels = disambiguateDisplayNames(ids.flatMap((id) => {
      const p = profileById.get(id)
      return p ? [{ id, nameSlug: p.name_slug, displayName: formatDisplayName(p.nickname, p.name_slug) }] : []
    }))
    bySession.set(sessionId, ids.map((id) => ({
      id,
      name: labels.get(id) ?? 'Player',
      avatarUrl: profileById.get(id)?.avatar_url ?? null,
    })))
  }
  return bySession
}

/** Waitlist size and the viewer's place, per session. Order is join order, like the admin's list. */
export function buildWaitlistBySession(
  rows: Array<{ id: string; session_id: string; player_id: string; created_at: string }>,
  playerId: string,
): Map<string, { count: number; place: number | null }> {
  const bySession = new Map<string, typeof rows>()
  for (const row of rows) {
    const list = bySession.get(row.session_id) ?? []
    list.push(row)
    bySession.set(row.session_id, list)
  }
  const result = new Map<string, { count: number; place: number | null }>()
  for (const [sessionId, list] of bySession) {
    const sorted = sortWaitlistRows(list)
    const index = sorted.findIndex((r) => r.player_id === playerId)
    result.set(sessionId, { count: sorted.length, place: index === -1 ? null : index + 1 })
  }
  return result
}

/**
 * Active receipts per session for one player. Dismissed receipts are excluded
 * here exactly as they are in useRoster and useSessionReceipts — if any of the
 * three diverged, a dismissed receipt would show orange on one surface and red
 * on another.
 */
export function buildActiveReceiptCountMap(
  receipts: Array<{ session_id: string; dismissed_at: string | null }>
): Map<string, number> {
  const counts = new Map<string, number>()
  for (const r of receipts) {
    if (r.dismissed_at !== null) continue
    counts.set(r.session_id, (counts.get(r.session_id) ?? 0) + 1)
  }
  return counts
}

export function buildRegistrationExemptMap(
  registrations: RegistrationSummary[]
): Map<string, boolean> {
  return new Map(registrations.map((registration) => [
    registration.session_id,
    registration.payment_exempt ?? false,
  ]))
}

export function buildRegistrationPaymentMap(
  registrations: RegistrationSummary[]
): Map<string, boolean> {
  return new Map(registrations.map((registration) => [
    registration.session_id,
    registration.paid ?? false,
  ]))
}

interface UsePlayerSessionsResult {
  sessions: SessionPickerItem[]
  isLoading: boolean
}

interface UsePlayerSessionsOptions {
  /**
   * Load every session, not just the ones this player registered for. For staff on the Sessions page,
   * who run nights they don't play in — otherwise a closed night they skipped (e.g. the Nov 22 Xmas
   * Party) shows on the Admin page but never under their Past Sessions. Drafts (`setup`) stay off:
   * they are not "active", so this page would file them under Past Sessions.
   */
  allSessions?: boolean
}

export function usePlayerSessions(playerId: string | null, options: UsePlayerSessionsOptions = {}): UsePlayerSessionsResult {
  const allSessions = options.allSessions ?? false
  const [sessions, setSessions] = useState<SessionPickerItem[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!playerId) {
      setSessions([])
      setIsLoading(false)
      return
    }

    let cancelled = false

    async function load(options?: { background?: boolean }) {
      if (!options?.background) {
        setIsLoading(true)
      }

      // 0. Open any session whose scheduled time has passed, so it appears as open (D1).
      await openDueRegistrations()
      if (cancelled) return

      // 1. Fetch registered session IDs + all registration_open/registration_closed sessions in parallel
      const [registrationsRes, openSessionsRes, receiptsRes] = await Promise.all([
        // Own paid/exempt status: not readable as columns since migration 101. playerId is always the signed-in user.
        supabase.rpc('my_registrations', {}),
        supabase.from('sessions').select('id, name, date, time, duration, venue, status, completed_at, closed_at, price, court_count, session_notes, registration_opens_at')
          .in('status', ['registration_open', 'registration_closed']).order('date', { ascending: false }),
        supabase.from('session_receipts').select('session_id, dismissed_at').eq('player_id', playerId!),
      ])

      if (cancelled) return

      const activeReceiptsBySessionId = buildActiveReceiptCountMap(
        (receiptsRes.data ?? []) as Array<{ session_id: string; dismissed_at: string | null }>
      )

      const registeredIds = new Set(
        ((registrationsRes.data ?? []) as Array<{ session_id: string }>).map(r => r.session_id)
      )
      const paidBySessionId = buildRegistrationPaymentMap(
        (registrationsRes.data ?? []) as RegistrationSummary[]
      )
      const exemptBySessionId = buildRegistrationExemptMap(
        (registrationsRes.data ?? []) as RegistrationSummary[]
      )

      // 2. Fetch registered sessions (all statuses) — or, for staff, every session past setup
      let registeredSessionData: SessionRecord[] = []
      if (allSessions || registeredIds.size > 0) {
        const query = supabase
          .from('sessions')
          .select('id, name, date, time, duration, venue, status, completed_at, closed_at, price, court_count, session_notes, registration_opens_at')
        const { data } = await (allSessions ? query.neq('status', 'setup') : query.in('id', [...registeredIds]))
          .order('date', { ascending: false })
        if (!cancelled) {
          registeredSessionData = (data ?? []) as unknown as typeof registeredSessionData
        }
      }

      if (cancelled) return

      // 3. Merge: registered sessions + open sessions the player hasn't registered for
      const openSessions = (openSessionsRes.data ?? []) as unknown as SessionRecord[]
      const seen = new Set(registeredSessionData.map(s => s.id))
      const unregisteredOpen = openSessions.filter(s => !seen.has(s.id))
      const rawItems = [...registeredSessionData, ...unregisteredOpen]

      const items: SessionPickerItem[] = rawItems.map(s => ({
        ...s,
        isRegistered: registeredIds.has(s.id),
        paid: paidBySessionId.get(s.id) ?? null,
        paymentExempt: exemptBySessionId.get(s.id) ?? null,
        activeReceiptCount: activeReceiptsBySessionId.get(s.id) ?? 0,
      }))

      // Who joined stays visible once registration closes, so closed sessions
      // load their roster too. Only an open one can still take sign-ups, so only
      // an open one carries a slot limit.
      const rosterItems = items.filter(s => s.status === 'registration_open' || s.status === 'registration_closed')

      if (rosterItems.length > 0) {
        const openIds = rosterItems.map(s => s.id)

        const [{ data: invitations }, { data: regRows, error: regError }, waitRes] = await Promise.all([
          supabase
            .from('session_invitations')
            .select('session_id, max_players')
            .in('session_id', openIds)
            .eq('is_active', true),
          supabase
            .from('session_registrations')
            .select('session_id, player_id, registered_at')
            .in('session_id', openIds),
          supabase
            .from('session_waitlist')
            .select('id, session_id, player_id, created_at')
            .in('session_id', openIds),
        ])
        // A failed read is "unknown" (null), not "nobody waits".
        const waitlistBySession = waitRes.error
          ? null
          : buildWaitlistBySession((waitRes.data ?? []) as Array<{ id: string; session_id: string; player_id: string; created_at: string }>, playerId!)

        const registrationRows = (regRows ?? []) as Array<{ session_id: string; player_id: string; registered_at: string }>
        let registrantsBySession: Map<string, SessionRegistrant[]> | null = null
        if (!regError) {
          const playerIds = [...new Set(registrationRows.map((r) => r.player_id))]
          const { data: profiles, error: profilesError } = playerIds.length > 0
            ? await supabase.from('profiles').select('id, name_slug, nickname, avatar_url').in('id', playerIds)
            : { data: [], error: null }
          if (!profilesError) {
            registrantsBySession = buildRegistrantsBySession(
              registrationRows,
              (profiles ?? []) as Array<{ id: string; name_slug: string; nickname: string | null; avatar_url: string | null }>,
            )
          }
        }

        if (!cancelled) {
          const invMap: Record<string, number | null> = {}
          for (const inv of invitations ?? []) {
            invMap[(inv as { session_id: string; max_players: number | null }).session_id] =
              (inv as { session_id: string; max_players: number | null }).max_players
          }

          const countMap: Record<string, number> = {}
          for (const reg of registrationRows) {
            countMap[reg.session_id] = (countMap[reg.session_id] ?? 0) + 1
          }

          const enriched = items.map(s => {
            if (s.status !== 'registration_open' && s.status !== 'registration_closed') return s
            return {
              ...s,
              playerCount: countMap[s.id] ?? 0,
              maxPlayers: s.status === 'registration_open' && s.id in invMap ? invMap[s.id] : null,
              registrants: registrantsBySession ? (registrantsBySession.get(s.id) ?? []) : null,
              waitlistCount: waitlistBySession ? (waitlistBySession.get(s.id)?.count ?? 0) : null,
              waitlistPlace: waitlistBySession ? (waitlistBySession.get(s.id)?.place ?? null) : null,
            }
          })

          setSessions(enriched)
          setIsLoading(false)
          return
        }
      }

      setSessions(items)
      setIsLoading(false)
    }

    load()
    const stopListening = listenLive(userTopic(playerId), (message) => {
      if (message.table === 'session_registrations' || message.table === 'session_waitlist') void load({ background: true })
    })

    return () => {
      cancelled = true
      stopListening()
    }
  }, [playerId, allSessions])

  return { sessions, isLoading }
}

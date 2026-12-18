import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { sessionTopic } from '@/lib/liveChannel'
import { listenLive } from '@/hooks/useLiveChannel'
import { coalesceDelay, createCoalescedRunner } from '@/lib/realtimePolicy'
import { fetchWaitlist } from '@/lib/waitlist'
import { isSessionFull, type WaitlistEntry } from '@/lib/waitlistRules'

export interface SessionWaitlistState {
  /** Join order. Empty while loading or after a failed load: check `error` before reading it as "nobody". */
  entries: WaitlistEntry[]
  registeredCount: number
  /** Limit on the latest invitation (closing registration deactivates it, the limit still holds); null = no limit. */
  maxPlayers: number | null
  isFull: boolean
  isLoading: boolean
  /** Set when any of the three reads failed. A screen shows this, never "0 waitlisted". */
  error: string | null
  reload: () => Promise<void>
}

/**
 * The waitlist of one session with the numbers that decide it: roster size and player limit. Reloads on
 * `session_waitlist` and `session_registrations` live messages (a removal opens a spot; a move in closes one).
 * `enabled` false skips every read, for screens that only need it in some session states.
 */
export function useSessionWaitlist(sessionId: string | undefined, enabled = true): SessionWaitlistState {
  const [entries, setEntries] = useState<WaitlistEntry[]>([])
  const [registeredCount, setRegisteredCount] = useState(0)
  const [maxPlayers, setMaxPlayers] = useState<number | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!sessionId || !enabled) return
    const [list, invRes, countRes] = await Promise.all([
      fetchWaitlist(sessionId),
      supabase.from('session_invitations').select('max_players').eq('session_id', sessionId).order('created_at', { ascending: false }).limit(1),
      supabase.from('session_registrations').select('id', { count: 'exact', head: true }).eq('session_id', sessionId),
    ])
    const failure = list.error ?? invRes.error?.message ?? countRes.error?.message ?? null
    setError(failure)
    // Keep the last good numbers on a failed reload; the error tells the screen not to trust them.
    if (list.entries) setEntries(list.entries)
    if (!invRes.error) setMaxPlayers(((invRes.data ?? []) as { max_players: number | null }[])[0]?.max_players ?? null)
    if (!countRes.error) setRegisteredCount(countRes.count ?? 0)
    setIsLoading(false)
  }, [sessionId, enabled])

  const loadRef = useRef(load)
  loadRef.current = load

  useEffect(() => {
    setIsLoading(true)
    void load()
  }, [load])

  useEffect(() => {
    if (!sessionId || !enabled) return
    const reload = createCoalescedRunner(() => { void loadRef.current() }, () => coalesceDelay())
    const stop = listenLive(sessionTopic(sessionId), (message) => {
      if (message.table === 'session_waitlist' || message.table === 'session_registrations') reload.schedule()
    })
    return () => { reload.cancel(); stop() }
  }, [sessionId, enabled])

  return { entries, registeredCount, maxPlayers, isFull: isSessionFull(registeredCount, maxPlayers), isLoading, error, reload: load }
}

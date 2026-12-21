import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { sessionTopic } from '@/lib/liveChannel'
import { listenLive } from '@/hooks/useLiveChannel'
import { useAuth } from '@/hooks/useAuth'
import { formatDisplayName } from '@/lib/formatDisplayName'
import { coalesceDelay, createCoalescedRunner } from '@/lib/realtimePolicy'
import {
  buildPendingRows,
  mergeSessionRows,
  myFinishedGames,
  otherPlayerIds,
  type CheerMatchRow,
  type PendingMatchCheer,
  type PendingRow,
} from '@/lib/pendingCheers'
import type { CheerType } from '@/types/app'

export type { MatchCheerPlayer, PendingMatchCheer } from '@/lib/pendingCheers'

export interface UseMatchCheersResult {
  cheerTypes: CheerType[]
  pendingMatches: PendingMatchCheer[]
  hasPendingCheers: boolean
  isLoading: boolean
  submitCheer: (matchId: string, receiverId: string, cheerTypeId: string) => Promise<void>
  refresh: () => void
}

/** Display names and photos for player ids; a failed lookup leaves them out (names then show as ids, as before). */
async function fetchProfiles(ids: string[]): Promise<{ names: Map<string, string>; avatars: Map<string, string | null> }> {
  const names = new Map<string, string>()
  const avatars = new Map<string, string | null>()
  if (ids.length === 0) return { names, avatars }
  const { data } = await supabase.from('profiles').select('id, nickname, name_slug, avatar_url').in('id', ids)
  for (const p of (data ?? []) as Array<{ id: string; nickname: string | null; name_slug: string; avatar_url: string | null }>) {
    names.set(p.id, formatDisplayName(p.nickname, p.name_slug))
    avatars.set(p.id, p.avatar_url)
  }
  return { names, avatars }
}

/**
 * @param sessionIds  Sessions whose finished matches may still owe cheers, in
 *                    display priority (the session on screen first).
 * @param liveSessionIds  The subset that is in progress. Only these can produce
 *                    new finished matches, so only these are listened to.
 */
export function useMatchCheers(sessionIds: string[], liveSessionIds: string[] = []): UseMatchCheersResult {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [cheerTypes, setCheerTypes] = useState<CheerType[]>([])
  const [pendingRows, setPendingRows] = useState<PendingRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  /** The fetchKey the current pendingRows belong to. */
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  // What to fetch depends on the SET of sessions, not their order: the order only
  // changes which pending match is shown first, and it changes on every navigation
  // into or out of a session page. Keying the fetch and the channel on the order
  // reloaded everything and resubscribed on each of those navigations.
  const fetchKey = [...new Set(sessionIds)].sort().join('|')
  const liveKey = [...new Set(liveSessionIds)].sort().join('|')
  const priorityKey = sessionIds.join('|')
  const cheerTypesLoaded = useRef(false)

  const load = useCallback(async () => {
    const ids = fetchKey ? fetchKey.split('|') : []
    if (ids.length === 0 || !userId) {
      setPendingRows([])
      setIsLoading(false)
      setLoadedKey(fetchKey)
      return
    }

    setIsLoading(true)
    try {
      // Cheer types are a fixed list; read them once, not on every reload.
      const typesQuery = cheerTypesLoaded.current
        ? Promise.resolve(null)
        : supabase.from('cheer_types').select('id, slug, name, emoji').eq('is_active', true)

      const [typesRes, matchesRes, cheersRes] = await Promise.all([
        typesQuery,
        supabase
          .from('matches')
          .select('id, session_id, queue_position, team1_player1_id, team1_player2_id, team2_player1_id, team2_player2_id')
          .in('session_id', ids)
          .eq('status', 'complete'),
        supabase
          .from('cheers')
          .select('match_id, receiver_id')
          .eq('giver_id', userId)
          .not('match_id', 'is', null),
      ])

      if (typesRes && !typesRes.error) {
        setCheerTypes((typesRes.data ?? []) as CheerType[])
        cheerTypesLoaded.current = true
      }

      // A failed read keeps the rows already shown: an error is not "nothing owed".
      if (matchesRes.error) throw matchesRes.error
      if (cheersRes.error) throw cheersRes.error
      const allMatches = (matchesRes.data ?? []) as CheerMatchRow[]
      const allCheers = (cheersRes.data ?? []) as Array<{ match_id: string; receiver_id: string }>
      const { names, avatars } = await fetchProfiles(otherPlayerIds(allMatches, userId))
      setPendingRows(buildPendingRows(allMatches, allCheers, names, userId, avatars))
    } catch (error) {
      console.error('Failed to load pending cheers', error)
    } finally {
      setIsLoading(false)
      setLoadedKey(fetchKey)
    }
  }, [fetchKey, userId])

  // Loads run one at a time, in the order asked for, so a slower full load can never land after (and undo) a
  // live reload that started later.
  const queueRef = useRef<Promise<void>>(Promise.resolve())
  const enqueue = useCallback((task: () => Promise<void>) => {
    const next = queueRef.current.then(task, task)
    queueRef.current = next.catch(() => {})
    return next
  }, [])

  useEffect(() => { void enqueue(load) }, [load, enqueue])

  /**
   * A game finished in a live session: re-read that session only (its finished games, and the cheers for
   * the player's own) and merge, in the background. The full load re-reads every eligible session and every
   * cheer the player ever gave, which every phone in the hall used to do at the same moment after each game.
   */
  const loadLive = useCallback(async (sessionId: string) => {
    if (!userId || !fetchKey.split('|').includes(sessionId)) return
    try {
      const matchesRes = await supabase
        .from('matches')
        .select('id, session_id, queue_position, team1_player1_id, team1_player2_id, team2_player1_id, team2_player2_id')
        .eq('session_id', sessionId)
        .eq('status', 'complete')
      if (matchesRes.error) throw matchesRes.error
      const matches = (matchesRes.data ?? []) as CheerMatchRow[]
      const mine = myFinishedGames(matches, userId)
      const [cheersRes, profiles] = await Promise.all([
        mine.length > 0
          ? supabase.from('cheers').select('match_id, receiver_id').eq('giver_id', userId).in('match_id', mine.map((m) => m.id))
          : Promise.resolve({ data: [], error: null }),
        fetchProfiles(otherPlayerIds(matches, userId)),
      ])
      if (cheersRes.error) throw cheersRes.error
      const rows = buildPendingRows(matches, (cheersRes.data ?? []) as Array<{ match_id: string; receiver_id: string }>, profiles.names, userId, profiles.avatars)
      setPendingRows((previous) => mergeSessionRows(previous, sessionId, rows))
    } catch (error) {
      console.error('Failed to reload pending cheers', error)
    }
  }, [fetchKey, userId])
  const loadLiveRef = useRef(loadLive)
  loadLiveRef.current = loadLive

  // Real-time: a match finishing in a live session may open the cheers gate. Filtered server-side to those
  // sessions, coalesced per burst, with jitter so the phones in the hall do not all read at once.
  useEffect(() => {
    if (!liveKey) return
    const stops = liveKey.split('|').map((sid) => {
      const reload = createCoalescedRunner(() => { void enqueue(() => loadLiveRef.current(sid)) }, () => coalesceDelay())
      const stop = listenLive(sessionTopic(sid), (message) => {
        if (message.table === 'matches' && message.op === 'UPDATE' && message.status === 'complete') reload.schedule()
      })
      return () => { reload.cancel(); stop() }
    })
    return () => { for (const stop of stops) stop() }
  }, [liveKey, enqueue])

  const pendingMatches = useMemo<PendingMatchCheer[]>(() => {
    const priority = new Map(priorityKey.split('|').map((id, index) => [id, index]))
    return [...pendingRows]
      .sort((a, b) =>
        (priority.get(a.sessionId) ?? Number.MAX_SAFE_INTEGER) -
          (priority.get(b.sessionId) ?? Number.MAX_SAFE_INTEGER) ||
        a.queuePosition - b.queuePosition
      )
      .map((row) => ({
        matchId: row.matchId,
        gameNumber: row.gameNumber,
        players: row.players,
        cheersGivenTo: row.cheersGivenTo,
      }))
  }, [pendingRows, priorityKey])

  const submitCheer = useCallback(async (matchId: string, receiverId: string, cheerTypeId: string) => {
    if (!userId) return
    const { error } = await supabase.from('cheers').insert({
      match_id: matchId,
      giver_id: userId,
      receiver_id: receiverId,
      cheer_type_id: cheerTypeId,
    } as never)
    if (error) throw error
    await enqueue(load)
  }, [userId, load, enqueue])

  return {
    cheerTypes,
    pendingMatches,
    hasPendingCheers: pendingMatches.length > 0,
    // Until the effect has loaded the new key, the old answer does not apply. Without
    // this, the render after the session list arrives reports "loaded, nothing
    // pending" for sessions nobody has looked at yet.
    isLoading: isLoading || loadedKey !== fetchKey,
    submitCheer,
    refresh: load,
  }
}

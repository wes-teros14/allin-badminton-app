import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { formatDisplayName } from '@/lib/formatDisplayName'
import { commitProfileFetch, createProfileCache, planProfileFetch, type CachedProfile } from '@/lib/profileCache'
import { retryDelayAfterFailures } from '@/lib/realtimePolicy'
import {
  buildPlayerSchedule,
  ownGames,
  playersOf,
  type PlayerMatch,
  type ScheduleMatchRow,
  type ScheduleResult,
} from '@/lib/playerSchedule'

export type { PlayerMatch } from '@/lib/playerSchedule'

interface UsePlayerScheduleResult {
  matches: PlayerMatch[]
  playerDisplayName: string
  playerAvatarUrl: string | null
  /** Whole-session totals, so a personal list can show how far the night is. */
  sessionMatchTotal: number
  sessionMatchPlayed: number
  sessionName: string
  sessionDate: string
  sessionVenue: string | null
  sessionTime: string | null
  sessionDuration: string | null
  sessionId: string | null
  sessionStatus: string | null
  isLoading: boolean
  notFound: boolean
  /**
   * The latest reload failed. What is on screen is the last good schedule (or nothing, if no load has
   * succeeded yet), not "no games"; a retry is already scheduled.
   */
  loadFailed: boolean
  refresh: () => void
}

const SESSION_COLUMNS = 'id, name, date, venue, time, duration, status, court_count'
const MATCH_COLUMNS = 'id, queue_position, status, court_number, team1_player1_id, team1_player2_id, team2_player1_id, team2_player2_id'

type SessionRow = {
  id: string; name: string; date: string; venue: string | null; time: string | null
  duration: string | null; status: string; court_count?: number | null
}

export function usePlayerSchedule(nameSlug: string, sessionIdOverride?: string | null): UsePlayerScheduleResult {
  const [matches, setMatches] = useState<PlayerMatch[]>([])
  const [playerDisplayName, setPlayerDisplayName] = useState('')
  const [playerAvatarUrl, setPlayerAvatarUrl] = useState<string | null>(null)
  const [sessionMatchTotal, setSessionMatchTotal] = useState(0)
  const [sessionMatchPlayed, setSessionMatchPlayed] = useState(0)
  const [sessionName, setSessionName] = useState('')
  const [sessionDate, setSessionDate] = useState('')
  const [sessionVenue, setSessionVenue] = useState<string | null>(null)
  const [sessionTime, setSessionTime] = useState<string | null>(null)
  const [sessionDuration, setSessionDuration] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [sessionStatus, setSessionStatus] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const isFirstLoad = useRef(true)
  const failureCount = useRef(0)
  /** nameSlug → player id. A player's slug does not change mid-session, so it is looked up once. */
  const playerIdBySlug = useRef(new Map<string, string>())
  /** Names and avatars, re-read at most once a minute (see lib/profileCache.ts). */
  const profileCache = useRef(createProfileCache())

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), [])

  useEffect(() => {
    let cancelled = false
    let retryTimer: ReturnType<typeof setTimeout> | undefined

    function applySession(s: SessionRow) {
      setSessionId(s.id)
      setSessionName(s.name)
      setSessionDate(s.date)
      setSessionVenue(s.venue)
      setSessionTime(s.time)
      setSessionDuration(s.duration)
      setSessionStatus(s.status)
    }

    function showPlayer(profile: CachedProfile) {
      setPlayerDisplayName(formatDisplayName(profile.nickname, profile.name_slug))
      setPlayerAvatarUrl(profile.avatar_url)
    }

    /** One reload. Throws on any failed read, so the caller keeps the last good schedule. */
    async function load(): Promise<void> {
      if (isFirstLoad.current) setIsLoading(true)

      // 1. Resolve nameSlug to a player id (once). The active session is found in parallel when no id is given.
      let playerId = playerIdBySlug.current.get(nameSlug) ?? null
      const sessionQuery = sessionIdOverride
        ? supabase.from('sessions').select(SESSION_COLUMNS).eq('id', sessionIdOverride).maybeSingle()
        : supabase
            .from('sessions')
            .select(SESSION_COLUMNS)
            .in('status', ['schedule_locked', 'in_progress'])
            .eq('open_play', false)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle()
      const profileQuery = playerId
        ? Promise.resolve({ data: null, error: null })
        : supabase.from('profiles').select('id, name_slug, nickname, avatar_url').eq('name_slug', nameSlug).maybeSingle()
      // With a known session id its games can be read at the same time too.
      const matchesQuery = sessionIdOverride
        ? supabase.from('matches').select(MATCH_COLUMNS).eq('session_id', sessionIdOverride).order('queue_position')
        : null

      const [profileRes, sessionRes, earlyMatchesRes] = await Promise.all([profileQuery, sessionQuery, matchesQuery])
      if (profileRes.error) throw profileRes.error
      if (sessionRes.error) throw sessionRes.error
      if (earlyMatchesRes?.error) throw earlyMatchesRes.error
      if (cancelled) return

      if (!playerId) {
        const profile = profileRes.data as CachedProfile | null
        if (!profile) {
          setNotFound(true)
          return
        }
        playerId = profile.id
        playerIdBySlug.current.set(nameSlug, playerId)
        profileCache.current.entries.set(profile.id, profile)
        showPlayer(profile)
      }
      setNotFound(false)

      // 2. The session (the given one, or the active one).
      const session = sessionRes.data as SessionRow | null
      if (!session) {
        if (!sessionIdOverride) {
          setMatches([])
          setSessionId(null)
        }
        return
      }
      applySession(session)

      // 3. Every game of the session: the progress counts and the player's own games come from the same rows.
      let rows = earlyMatchesRes?.data as ScheduleMatchRow[] | null | undefined
      if (!rows) {
        const res = await supabase.from('matches').select(MATCH_COLUMNS).eq('session_id', session.id).order('queue_position')
        if (res.error) throw res.error
        if (cancelled) return
        rows = (res.data ?? []) as ScheduleMatchRow[]
      }
      const sessionRows = rows
      const own = ownGames(sessionRows, playerId)

      // 4. Names (cached) and the results of the player's finished games, in parallel.
      const plan = planProfileFetch(profileCache.current, own.flatMap(playersOf), Date.now())
      const doneIds = own.filter((m) => m.status === 'complete').map((m) => m.id)
      const [profilesRes, resultsRes] = await Promise.all([
        plan.ids.length > 0
          ? supabase.from('profiles').select('id, name_slug, nickname, avatar_url').in('id', plan.ids)
          : Promise.resolve({ data: [], error: null }),
        doneIds.length > 0
          ? supabase.from('match_results').select('match_id, winning_pair_index, game_number').in('match_id', doneIds)
          : Promise.resolve({ data: [], error: null }),
      ])
      if (resultsRes.error) throw resultsRes.error
      if (cancelled) return
      if (!profilesRes.error) {
        commitProfileFetch(profileCache.current, (profilesRes.data ?? []) as CachedProfile[], plan, Date.now())
      } else if (plan.ids.some((id) => !profileCache.current.entries.has(id))) {
        // An expired-but-cached name is fine; a player never loaded would show as a raw id.
        throw profilesRes.error
      }

      const resultsByMatch = new Map<string, ScheduleResult[]>()
      for (const r of (resultsRes.data ?? []) as Array<ScheduleResult & { match_id: string }>) {
        const list = resultsByMatch.get(r.match_id) ?? []
        list.push({ winning_pair_index: r.winning_pair_index, game_number: r.game_number })
        resultsByMatch.set(r.match_id, list)
      }

      const me = profileCache.current.entries.get(playerId)
      if (me) showPlayer(me)
      const schedule = buildPlayerSchedule(sessionRows, playerId, profileCache.current.entries, resultsByMatch)
      setSessionMatchTotal(schedule.total)
      setSessionMatchPlayed(schedule.played)
      setMatches(schedule.matches)
    }

    // A failed reload keeps the last good schedule and retries with back-off: an error is not "no games".
    load()
      .then(() => {
        if (cancelled) return
        failureCount.current = 0
        setLoadFailed(false)
      })
      .catch((error) => {
        console.error('Failed to load the player schedule', error)
        if (cancelled) return
        failureCount.current += 1
        setLoadFailed(true)
        retryTimer = setTimeout(refresh, retryDelayAfterFailures(failureCount.current))
      })
      .finally(() => {
        if (cancelled) return
        isFirstLoad.current = false
        setIsLoading(false)
      })

    return () => {
      cancelled = true
      clearTimeout(retryTimer)
    }
  }, [nameSlug, sessionIdOverride, refreshKey, refresh])

  return {
    matches,
    playerDisplayName,
    playerAvatarUrl,
    sessionMatchTotal,
    sessionMatchPlayed,
    sessionName,
    sessionDate,
    sessionVenue,
    sessionTime,
    sessionDuration,
    sessionId,
    sessionStatus,
    isLoading,
    notFound,
    loadFailed,
    refresh,
  }
}

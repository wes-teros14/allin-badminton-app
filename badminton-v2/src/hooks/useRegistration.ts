import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { User } from '@supabase/supabase-js'
import { joinWaitlist as joinSessionWaitlist } from '@/lib/waitlist'
import { waitlistErrorText } from '@/lib/waitlistRules'

interface RegistrationState {
  user: User | null
  isLoading: boolean
  isValidToken: boolean
  /** The session of the invite link, or null before the link is checked. */
  sessionId: string | null
  isAlreadyRegistered: boolean
  isFull: boolean
  /** The player's invite limit, or null for no limit. */
  maxPlayers: number | null
  /** Join the waitlist instead of registering: the session is full, or other players already wait. */
  mustWait: boolean
  /** The player's place (1 = first) when on the waitlist, else null. */
  waitlistPlace: number | null
  /** Set when the waitlist could not be read. The page must not guess "no waitlist". */
  waitlistError: string | null
  isJoining: boolean
  joinWaitlist: () => Promise<void>
  signIn: () => Promise<void>
  register: () => Promise<void>
}

export function useRegistration(token: string | null): RegistrationState {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isValidToken, setIsValidToken] = useState(false)
  const [isAlreadyRegistered, setIsAlreadyRegistered] = useState(false)
  const [isFull, setIsFull] = useState(false)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [maxPlayers, setMaxPlayers] = useState<number | null>(null)
  const [waitlistCount, setWaitlistCount] = useState(0)
  const [waitlistPlace, setWaitlistPlace] = useState<number | null>(null)
  const [waitlistError, setWaitlistError] = useState<string | null>(null)
  const [isJoining, setIsJoining] = useState(false)
  // Bumped to read the session again, for example after the server says the session is full.
  const [reloadKey, setReloadKey] = useState(0)

  // Auth listener
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  // Validate token — only runs when user is signed in (authenticated read policy works reliably)
  useEffect(() => {
    async function validateToken() {
      setIsLoading(true)
      // No token at all — show "closed"
      if (!token) {
        setIsValidToken(false)
        setIsLoading(false)
        return
      }

      // Not signed in yet — show sign-in prompt, skip query
      if (!user) {
        setIsLoading(false)
        return
      }

      const { data, error } = await supabase
        .from('session_invitations')
        .select('session_id, is_active, max_players')
        .eq('id', token)
        .maybeSingle()

      if (error) console.error('[useRegistration] token validation error:', error)

      const inv = data as { session_id: string; is_active: boolean; max_players: number | null } | null

      if (!inv || !inv.is_active) {
        setIsValidToken(false)
        setIsLoading(false)
        return
      }

      setIsValidToken(true)
      setSessionId(inv.session_id)

      // Check duplicate registration
      const { data: existing } = await supabase
        .from('session_registrations')
        .select('id')
        .eq('session_id', inv.session_id)
        .eq('player_id', user.id)
        .maybeSingle()

      setIsAlreadyRegistered(!!existing)

      setMaxPlayers(inv.max_players)

      // Full or waiting only matters if the player is not registered yet.
      if (!existing) {
        const [countRes, waitRes] = await Promise.all([
          inv.max_players != null
            ? supabase.from('session_registrations').select('id', { count: 'exact', head: true }).eq('session_id', inv.session_id)
            : Promise.resolve({ count: 0, error: null }),
          supabase.from('session_waitlist').select('id, player_id, created_at').eq('session_id', inv.session_id),
        ])
        setIsFull(inv.max_players != null && (countRes.count ?? 0) >= inv.max_players)
        if (waitRes.error) {
          // Not "no waitlist": the page shows the error and does not register on a guess.
          setWaitlistError(waitRes.error.message)
        } else {
          setWaitlistError(null)
          const rows = (waitRes.data ?? []) as { id: string; player_id: string; created_at: string }[]
          rows.sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
          setWaitlistCount(rows.length)
          const index = rows.findIndex((r) => r.player_id === user.id)
          setWaitlistPlace(index === -1 ? null : index + 1)
        }
      }

      setIsLoading(false)
    }

    validateToken()
  }, [token, user, reloadKey])

  async function signIn() {
    if (token) localStorage.setItem('registration_token', token)
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/register` },
    })
  }

  async function register() {
    if (!user || !sessionId) return

    const { error } = await supabase
      .from('session_registrations')
      .insert({ session_id: sessionId, player_id: user.id })

    if (error) {
      if (error.message.includes('session_full')) {
        // Full, or others wait: the page switches to "Join waitlist".
        toast.error('This session is full. You can join the waitlist.')
        setReloadKey((k) => k + 1)
      } else {
        toast.error(error.message)
      }
      return
    }

    setIsAlreadyRegistered(true)
  }

  async function joinWaitlist() {
    if (!sessionId || isJoining) return
    setIsJoining(true)
    const result = await joinSessionWaitlist(sessionId)
    if (result.error !== null) {
      toast.error(waitlistErrorText(result.error))
      // "not_full": a spot opened while the page was open. Read the session again and register normally.
      setReloadKey((k) => k + 1)
    } else {
      setWaitlistPlace(result.place)
    }
    setIsJoining(false)
  }

  const mustWait = !isAlreadyRegistered && (isFull || waitlistCount > 0)

  return { user, isLoading, isValidToken, sessionId, isAlreadyRegistered, isFull, maxPlayers, mustWait, waitlistPlace, waitlistError, isJoining, joinWaitlist, signIn, register }
}

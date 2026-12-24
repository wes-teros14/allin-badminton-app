import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { pingAwards } from '@/lib/awardsPing'
import { pingEmails } from '@/lib/emails'
import { buildStartingCourtAssignments, normalizeCourtCount } from '@/lib/courts'
import { playingMatchUpdate, queuedMatchUpdate } from '@/utils/matchTiming'
import { validateSchedulePlayers } from '@/lib/matchPlayers'
import { courtWriteMessage } from '@/lib/courtGuard'

type SessionStatus =
  | 'setup'
  | 'registration_open'
  | 'registration_closed'
  | 'schedule_locked'
  | 'in_progress'
  | 'complete'

export interface Session {
  id: string
  name: string
  date: string
  venue: string | null
  time: string | null
  duration: string | null
  status: SessionStatus
  created_by: string
  created_at: string
  price: number | null
  session_notes: string | null
  registration_opens_at: string | null
  split_match_scoring: boolean | null
  court_count: number
  completed_at: string | null
  /** Set by Close on /admin; moves the session to Past. Orthogonal to status. */
  closed_at: string | null
  /** No match schedule (migration 110): Start goes from registration closed straight to Live. */
  open_play: boolean
}

export interface Invitation {
  id: string
  session_id: string
  is_active: boolean
  max_players: number | null
  created_at: string
}

export interface MatchInput {
  team1Player1: string
  team1Player2: string
  team2Player1: string
  team2Player2: string
}

interface SessionState {
  session: Session | null
  invitation: Invitation | null
  playerCount: number
  isLoading: boolean
  refresh: () => void
  createSession: (name: string, date: string) => Promise<Session | null>
  openRegistration: () => Promise<void>
  closeRegistration: () => Promise<void>
  reopenRegistration: () => Promise<void>
  lockSchedule: (matches: MatchInput[]) => Promise<boolean>
  unlockSchedule: () => Promise<void>
  startSession: () => Promise<void>
  unstartSession: () => Promise<void>
  /** Live → complete. Commits the night: stats, leaderboards, celebrations, attendance. */
  finishSession: () => Promise<void>
  /** complete → Past Sessions. Only stamps closed_at; nothing recomputes. */
  closeSession: () => Promise<void>
  reopenSession: () => Promise<void>
}

export function useSession(sessionId?: string): SessionState {
  const [session, setSession] = useState<Session | null>(null)
  const [invitation, setInvitation] = useState<Invitation | null>(null)
  const [playerCount, setPlayerCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  const refresh = () => setRefreshKey(k => k + 1)

  useEffect(() => {
    async function fetchSession() {
      setIsLoading(true)
      let query = supabase.from('sessions').select('*')

      if (sessionId) {
        query = query.eq('id', sessionId)
      } else {
        query = query.order('created_at', { ascending: false }).limit(1)
      }

      const { data, error } = await query.maybeSingle()

      if (error) {
        toast.error(error.message)
      } else {
        setSession(data as Session | null)

        if (data && (data as Session).status === 'registration_open') {
          const { data: inv } = await supabase
            .from('session_invitations')
            .select('*')
            .eq('session_id', (data as Session).id)
            .eq('is_active', true)
            .maybeSingle()
          setInvitation(inv as Invitation | null)

          const { count } = await supabase
            .from('session_registrations')
            .select('id', { count: 'exact', head: true })
            .eq('session_id', (data as Session).id)
          setPlayerCount(count ?? 0)
        }
      }
      setIsLoading(false)
    }

    fetchSession()
  }, [sessionId, refreshKey])

  async function createSession(name: string, date: string): Promise<Session | null> {
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      toast.error('Not authenticated')
      return null
    }

    const { data, error } = await supabase
      .from('sessions')
      .insert({ name, date, created_by: user.id, court_count: 2 })
      .select()
      .single()

    if (error) {
      toast.error(error.message)
      return null
    }

    const newSession = data as Session
    setSession(newSession)
    return newSession
  }

  async function openRegistration(): Promise<void> {
    if (!session) return

    // 1. Insert invitation row (id = the shareable UUID token)
    const { data: inv, error: invError } = await supabase
      .from('session_invitations')
      .insert({ session_id: session.id })
      .select()
      .single()

    if (invError) {
      toast.error(invError.message)
      return
    }

    // 2. Update session status to registration_open
    const { data: updated, error: sessionError } = await supabase
      .from('sessions')
      .update({ status: 'registration_open' })
      .eq('id', session.id)
      .select()
      .single()

    if (sessionError) {
      toast.error(sessionError.message)
      return
    }

    setInvitation(inv as Invitation)
    setSession(updated as Session)
  }

  async function reopenRegistration(): Promise<void> {
    if (!session) return

    const { data: latestInvitation, error: lookupError } = await supabase
      .from('session_invitations')
      .select('id')
      .eq('session_id', session.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (lookupError) { toast.error(lookupError.message); return }
    if (!latestInvitation) { toast.error('No invitation found to reopen'); return }

    const { data: inv, error: invError } = await supabase
      .from('session_invitations')
      .update({ is_active: true })
      .eq('id', (latestInvitation as { id: string }).id)
      .select()
      .single()

    if (invError) { toast.error(invError.message); return }

    const { data: updated, error: sessionError } = await supabase
      .from('sessions')
      .update({ status: 'registration_open' })
      .eq('id', session.id)
      .select()
      .single()

    if (sessionError) { toast.error(sessionError.message); return }

    setInvitation(inv as Invitation)
    setSession(updated as Session)
  }

  async function closeRegistration(): Promise<void> {
    if (!session || !invitation) return

    // 1. Deactivate the invitation token
    const { error: invError } = await supabase
      .from('session_invitations')
      .update({ is_active: false })
      .eq('id', invitation.id)

    if (invError) {
      toast.error(invError.message)
      return
    }

    // 2. Update session status to registration_closed
    const { data: updated, error: sessionError } = await supabase
      .from('sessions')
      .update({ status: 'registration_closed' })
      .eq('id', session.id)
      .select()
      .single()

    if (sessionError) {
      toast.error(sessionError.message)
      return
    }

    setSession(updated as Session)
    setInvitation(null)
  }

  async function lockSchedule(matches: MatchInput[]): Promise<boolean> {
    if (!session) return false

    // Never write a match with a repeated player — the DB rejects it anyway
    // (matches_distinct_players_check), this just names the offending game.
    const validation = validateSchedulePlayers(matches)
    if (!validation.ok) {
      toast.error(validation.message)
      return false
    }

    // 1. Bulk insert all matches with sequential queue_position
    const insertData = matches.map((m, i) => ({
      session_id: session.id,
      queue_position: i + 1,
      team1_player1_id: m.team1Player1,
      team1_player2_id: m.team1Player2,
      team2_player1_id: m.team2Player1,
      team2_player2_id: m.team2Player2,
    }))

    const { error: matchError } = await supabase.from('matches').insert(insertData)
    if (matchError) {
      toast.error(matchError.message)
      return false
    }

    // 2. Update session status to schedule_locked
    const { data: updated, error: sessionError } = await supabase
      .from('sessions')
      .update({ status: 'schedule_locked' })
      .eq('id', session.id)
      .select()
      .single()

    if (sessionError) {
      toast.error(sessionError.message)
      return false
    }

    setSession(updated as Session)
    return true
  }

  async function unlockSchedule(): Promise<void> {
    if (!session) return

    const { error: deleteError } = await supabase
      .from('matches')
      .delete()
      .eq('session_id', session.id)

    if (deleteError) { toast.error(deleteError.message); return }

    const { data: updated, error } = await supabase
      .from('sessions')
      .update({ status: 'registration_closed' })
      .eq('id', session.id)
      .select()
      .single()

    if (error) { toast.error(error.message); return }
    setSession(updated as Session)
  }

  /** Open play has no games to put on court, so Start only moves the status. A second Start changes nothing. */
  async function startOpenPlay(sessionId: string): Promise<void> {
    const { data: started, error } = await supabase
      .from('sessions')
      .update({ status: 'in_progress' })
      .eq('id', sessionId)
      .eq('status', 'registration_closed')
      .eq('open_play', true)
      .select()
    if (error) { toast.error(error.message); return }
    if (started && started.length > 0) { setSession(started[0] as Session); return }
    toast.info('This session was already started or changed on another device')
    refresh()
  }

  async function startSession(): Promise<void> {
    if (!session) return
    if (session.open_play) return startOpenPlay(session.id)

    const courtCount = normalizeCourtCount(session.court_count)

    const { count: queuedCount, error: countError } = await supabase
      .from('matches')
      .select('id', { count: 'exact', head: true })
      .eq('session_id', session.id)
      .eq('status', 'queued')
    if (countError) { toast.error(countError.message); return }
    if (!queuedCount) { toast.error('No queued matches found'); return }

    // Claim the start first. Only the device whose update moves the session from schedule_locked to
    // in_progress puts games on court; a second Start (another phone, a stale screen) changes nothing.
    // Before this, a second Start read the queue after the first and put games 3–4 on the courts
    // already holding 1–2, which hid games 1–2 from every screen.
    const { data: claimed, error } = await supabase
      .from('sessions')
      .update({ status: 'in_progress' })
      .eq('id', session.id)
      .eq('status', 'schedule_locked')
      .select()
    if (error) { toast.error(error.message); return }
    if (!claimed || claimed.length === 0) {
      toast.info('This session was already started on another device')
      const { data: fresh } = await supabase.from('sessions').select().eq('id', session.id).maybeSingle()
      if (fresh) setSession(fresh as Session)
      return
    }

    const { data: queued, error: queueError } = await supabase
      .from('matches')
      .select('id')
      .eq('session_id', session.id)
      .eq('status', 'queued')
      .order('queue_position')
      .limit(courtCount)
    if (queueError) { toast.error(queueError.message) }

    const startedAt = new Date().toISOString()
    const results = await Promise.all(
      buildStartingCourtAssignments((queued ?? []) as Array<{ id: string }>, courtCount).map((assignment) =>
        supabase
          .from('matches')
          .update(playingMatchUpdate(assignment.courtNumber, startedAt))
          .eq('id', assignment.id)
          .eq('status', 'queued')
      )
    )
    const failed = results.find((r) => r.error)
    if (failed) toast.error(courtWriteMessage(failed.error))

    setSession(claimed[0] as Session)
  }

  async function unstartSession(): Promise<void> {
    if (!session) return
    // Revert all playing/queued matches back to queued, clear court numbers
    await supabase.from('matches')
      .update(queuedMatchUpdate())
      .eq('session_id', session.id)
      .in('status', ['playing', 'queued'])
    const { data: updated, error } = await supabase
      .from('sessions')
      // Open play has no schedule to go back to.
      .update({ status: session.open_play ? 'registration_closed' : 'schedule_locked' })
      .eq('id', session.id)
      .select()
      .single()
    if (error) { toast.error(error.message); return }
    setSession(updated as Session)
  }

  async function finishSession(): Promise<void> {
    if (!session) return
    const { data: updated, error } = await supabase
      .from('sessions')
      .update({ status: 'complete', completed_at: new Date().toISOString() })
      .eq('id', session.id)
      .select()
      .single()
    if (error) { toast.error(error.message); return }
    setSession(updated as Session)
    // New profile badges are announced now rather than at the 03:00 daily run. Not awaited: best effort.
    void pingAwards()
    void pingEmails()
  }

  async function setClosedAt(value: string | null): Promise<void> {
    if (!session) return
    const { data: updated, error } = await supabase
      .from('sessions')
      .update({ closed_at: value })
      .eq('id', session.id)
      .select()
      .single()
    if (error) { toast.error(error.message); return }
    setSession(updated as Session)
  }

  const closeSession = () => setClosedAt(new Date().toISOString())
  const reopenSession = () => setClosedAt(null)

  return { session, invitation, playerCount, isLoading, refresh, createSession, openRegistration, closeRegistration, reopenRegistration, lockSchedule, unlockSchedule, startSession, unstartSession, finishSession, closeSession, reopenSession }
}

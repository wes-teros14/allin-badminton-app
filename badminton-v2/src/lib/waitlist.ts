/**
 * Session waitlist (migration 108, owner decision 2026-12-18).
 *
 * A player joins when the session is full OR someone already waits. The list keeps the join order and shows it,
 * but the admin picks who moves in. The player who moves in gets an email (migration 111). The database enforces every rule here
 * (join_waitlist, the limit trigger, move_in_from_waitlist); the pure helpers only repeat them so a screen
 * can choose what to show before the server answers.
 */
import { supabase } from '@/lib/supabase'
import { formatDisplayName } from '@/lib/formatDisplayName'
import { pingEmails } from '@/lib/emails'
import { sortWaitlistRows, waitlistErrorKind, type WaitlistEntry, type WaitlistErrorKind, type WaitlistRow } from '@/lib/waitlistRules'

export type JoinResult = { place: number; error: null } | { place: null; error: string; kind: WaitlistErrorKind }

/** Joins the waitlist. `kind: 'not_full'` means the session has a spot: register the normal way. */
export async function joinWaitlist(sessionId: string): Promise<JoinResult> {
  const { data, error } = await supabase.rpc('join_waitlist', { p_session_id: sessionId })
  if (error) return { place: null, error: error.message, kind: waitlistErrorKind(error.message) }
  return { place: data, error: null }
}

/** A player leaves their own row. Resolves to an error message, or null on success. */
export async function leaveWaitlist(sessionId: string, playerId: string): Promise<string | null> {
  const { error } = await supabase.from('session_waitlist').delete().eq('session_id', sessionId).eq('player_id', playerId)
  return error ? error.message : null
}

/** Admin: add the waitlisted player to the roster (source 'admin'). Resolves to an error message, or null. */
export async function moveIn(waitlistId: string): Promise<string | null> {
  const { error } = await supabase.rpc('move_in_from_waitlist', { p_waitlist_id: waitlistId })
  if (error) return error.message
  void pingEmails()
  return null
}

export type WaitlistLoad = { entries: WaitlistEntry[]; error: null } | { entries: null; error: string }

/** The session's waitlist in join order, with names. A failed read is an error, never an empty list. */
export async function fetchWaitlist(sessionId: string): Promise<WaitlistLoad> {
  const { data: rows, error } = await supabase
    .from('session_waitlist')
    .select('id, player_id, created_at')
    .eq('session_id', sessionId)
  if (error) return { entries: null, error: error.message }

  const sorted = sortWaitlistRows((rows ?? []) as WaitlistRow[])
  if (sorted.length === 0) return { entries: [], error: null }

  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id, name_slug, nickname')
    .in('id', sorted.map((r) => r.player_id))
  if (profilesError) return { entries: null, error: profilesError.message }

  const byId = new Map(((profiles ?? []) as { id: string; name_slug: string; nickname: string | null }[]).map((p) => [p.id, p]))
  return {
    entries: sorted.map((r) => {
      const p = byId.get(r.player_id)
      return { id: r.id, playerId: r.player_id, joinedAt: r.created_at, name: p ? formatDisplayName(p.nickname, p.name_slug) : 'Player' }
    }),
    error: null,
  }
}

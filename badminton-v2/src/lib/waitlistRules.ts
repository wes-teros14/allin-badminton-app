/**
 * Pure waitlist rules (migration 108, owner decision 2026-12-18). No database calls, so tests and screens can
 * import them without a client. The database enforces every rule (join_waitlist, the limit trigger,
 * move_in_from_waitlist); these helpers only repeat them so a screen can choose what to show first.
 */

export interface WaitlistEntry {
  id: string
  playerId: string
  /** ISO time the player joined. */
  joinedAt: string
  name: string
}

export interface WaitlistRow {
  id: string
  player_id: string
  created_at: string
}

/** Join order. The id breaks a tie, like join_waitlist does. */
export function sortWaitlistRows<T extends { id: string; created_at: string }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
}

/** The player's place (1 = first), or null when they are not on the list. */
export function waitlistPlace(entries: ReadonlyArray<{ playerId: string }>, playerId: string | null | undefined): number | null {
  if (!playerId) return null
  const index = entries.findIndex((e) => e.playerId === playerId)
  return index === -1 ? null : index + 1
}

/** A session with no limit is never full. */
export function isSessionFull(registered: number, maxPlayers: number | null | undefined): boolean {
  return maxPlayers != null && registered >= maxPlayers
}

/** The same test the database uses: a new player waits when the session is full or others already wait. */
export function mustJoinWaitlist(registered: number, maxPlayers: number | null | undefined, waitlisted: number): boolean {
  return isSessionFull(registered, maxPlayers) || waitlisted > 0
}

/** Free spots on the roster. null when the session has no limit. */
export function spotsOpen(registered: number, maxPlayers: number | null | undefined): number | null {
  return maxPlayers == null ? null : Math.max(maxPlayers - registered, 0)
}

/** "3 waitlisted"; the empty string when nobody waits. */
export function waitlistedText(count: number): string {
  return count > 0 ? `${count} waitlisted` : ''
}

/** "1 player is on the waitlist." / "3 players are on the waitlist." */
export function waitlistSentence(count: number): string {
  return count === 1 ? '1 player is on the waitlist.' : `${count} players are on the waitlist.`
}

/** "Roster is full" / "1 spot open" / "3 spots open" for the admin's Waitlist header. */
export function rosterSpotLabel(registered: number, maxPlayers: number | null | undefined): string {
  const open = spotsOpen(registered, maxPlayers)
  if (open === null) return 'No player limit'
  if (open === 0) return 'Roster is full'
  return `${open} ${open === 1 ? 'spot' : 'spots'} open`
}

/** "joined Dec 15" */
export function joinedLabel(iso: string): string {
  return `joined ${new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
}

export type WaitlistErrorKind = 'not_full' | 'registration_not_open' | 'already_registered' | 'session_full' | 'registration_locked' | 'not_waitlisted' | 'other'

/** The database messages start with a fixed word (see migration 108). */
export function waitlistErrorKind(message: string): WaitlistErrorKind {
  for (const kind of ['not_full', 'registration_not_open', 'already_registered', 'session_full', 'registration_locked', 'not_waitlisted'] as const) {
    if (message.includes(kind)) return kind
  }
  return 'other'
}

/** Plain words for an error the player or admin can act on. */
export function waitlistErrorText(message: string): string {
  switch (waitlistErrorKind(message)) {
    case 'registration_not_open': return 'Registration is not open for this session.'
    case 'already_registered': return 'You are already registered for this session.'
    case 'session_full': return 'No spot is open. Raise the limit or remove a player first.'
    case 'registration_locked': return 'The schedule is made. Players cannot move in now.'
    case 'not_waitlisted': return 'This player is no longer on the waitlist.'
    default: return message
  }
}

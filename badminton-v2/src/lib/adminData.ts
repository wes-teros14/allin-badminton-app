/**
 * The admin Data page (`/data`, plan: tasks/todo.md "Admin Data page"): the Matches and
 * Sessions tables with names instead of ids, edited in place and saved together after a review.
 *
 * Everything here is pure so it can be tested; DataView does the reading and writing.
 */

export type MatchStatus = 'queued' | 'playing' | 'complete'

/** Who won, in the same words the app's finish buttons use. 'none' = no result recorded. */
export type Outcome = 'none' | 'team1' | 'team2' | '2-0-t1' | '1-1' | '2-0-t2'

export type DataSession = {
  id: string
  name: string | null
  date: string
  status: string
  court_count: number | null
  closed_at: string | null
  split_match_scoring: boolean | null
}

export type DataMatch = {
  id: string
  session_id: string
  queue_position: number
  status: MatchStatus
  court_number: number | null
  started_at: string | null
  team1: [string, string]
  team2: [string, string]
  outcome: Outcome
}

/** Matches columns the page edits. */
export type MatchEdit = { status?: MatchStatus; court_number?: number | null; outcome?: Outcome }
/** Sessions columns the page edits; `closed` maps to closed_at. */
export type SessionEdit = { status?: string; closed?: boolean }

export const SESSION_STATUSES: Array<[string, string]> = [
  ['registration_open', 'Registration open'],
  ['registration_closed', 'Registration closed'],
  ['schedule_locked', 'Schedule locked'],
  ['in_progress', 'In progress'],
  ['complete', 'Finished'],
]

export const MATCH_STATUSES: Array<[MatchStatus, string]> = [
  ['queued', 'Queued'],
  ['playing', 'Playing'],
  ['complete', 'Finished'],
]

/** A match's outcome from its match_results rows (one per game; two under split scoring). */
export function outcomeFromResults(rows: Array<{ winning_pair_index: number; game_number: number | null }>, split: boolean): Outcome {
  if (rows.length === 0) return 'none'
  const t1 = rows.filter((r) => r.winning_pair_index !== 2).length
  const t2 = rows.length - t1
  if (!split || rows.length === 1) return t1 >= t2 ? 'team1' : 'team2'
  if (t1 && t2) return '1-1'
  return t1 ? '2-0-t1' : '2-0-t2'
}

export function outcomeOptions(split: boolean, t1: string, t2: string): Array<[Outcome, string]> {
  return split
    ? [['none', 'No result'], ['2-0-t1', `${t1} 2–0`], ['1-1', '1–1 draw'], ['2-0-t2', `${t2} 2–0`]]
    : [['none', 'No result'], ['team1', t1], ['team2', t2]]
}

/**
 * The matches row patch for an edit. Status changes carry the fields that go with them, so a row is
 * never left in a state no screen shows: queued has no court or start time; playing needs a court
 * and gets a start time if it had none.
 */
export function matchPatch(m: DataMatch, e: MatchEdit, nowIso: string): Record<string, unknown> | null {
  const status = e.status ?? m.status
  const court = e.court_number !== undefined ? e.court_number : m.court_number
  const patch: Record<string, unknown> = {}
  if (status !== m.status) patch.status = status
  if (status === 'queued') {
    if (m.court_number !== null) patch.court_number = null
    if (m.started_at !== null) patch.started_at = null
  } else {
    if (court !== m.court_number) patch.court_number = court
    if (status === 'playing' && !m.started_at) patch.started_at = nowIso
  }
  return Object.keys(patch).length ? patch : null
}

/** Why an edit can't be saved, in words; null when it can. */
export function editProblem(m: DataMatch, e: MatchEdit): string | null {
  const status = e.status ?? m.status
  const court = e.court_number !== undefined ? e.court_number : m.court_number
  if (status === 'playing' && court == null) return 'A playing game needs a court'
  return null
}

/**
 * Save order: writes that free a court (leaving playing, or moving off a court) before writes that
 * take one, so swapping two games through the page never trips the one-game-per-court rule.
 */
export function orderMatchWrites<T extends { match: DataMatch; edit: MatchEdit }>(items: T[]): T[] {
  const takesCourt = (x: T) => (x.edit.status ?? x.match.status) === 'playing'
  return [...items].sort((a, b) => Number(takesCourt(a)) - Number(takesCourt(b)))
}

/** Games no court screen shows: playing with no court, a court the session doesn't have, or a shared court. */
export function findHiddenGames(matches: DataMatch[], courtCountBySession: Map<string, number>): Map<string, string> {
  const out = new Map<string, string>()
  const seen = new Map<string, string>()
  for (const m of matches) {
    if (m.status !== 'playing') continue
    const courts = courtCountBySession.get(m.session_id) ?? 2
    if (m.court_number == null) { out.set(m.id, 'No court'); continue }
    if (m.court_number > courts) { out.set(m.id, `Court ${m.court_number} doesn't exist`); continue }
    const key = `${m.session_id}|${m.court_number}`
    const other = seen.get(key)
    if (other) {
      out.set(m.id, `Court ${m.court_number} twice`)
      out.set(other, `Court ${m.court_number} twice`)
    } else seen.set(key, m.id)
  }
  return out
}

/** Lower-cased text a search box matches against: session name, ISO date, short date, players. */
export function searchText(parts: Array<string | null | undefined>): string {
  return parts.filter(Boolean).join(' ').toLowerCase()
}

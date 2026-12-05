/**
 * One pass of the `awards` Function: work out who holds each profile badge this season and announce the
 * badges nobody has been told about yet.
 *
 * "Holds" is the profile's own rule (`heldBadges`, src/lib/seasonBadges.ts), applied to every player on a
 * board, over the same boards the app ranks. "Not told yet" is the database's job: one notification per
 * player, season and badge (migration 099), so a pass can run any number of times — after Finish Session,
 * from the daily trigger, or both at once — and each badge is announced once. Losing a badge and
 * regaining it later in the season is not announced again.
 *
 * While the season is younger than BADGE_HOLD_SESSIONS played sessions the profile shows no badges, so
 * nothing is announced either.
 */
import { boardScope, seasonWindow, type BoardScope, type DateWindow } from '@/lib/season'
import { cheersInPlayedSessions, type SeasonCheer } from '@/lib/seasonData'
import { buildCheerLeaderboard } from '@/lib/leaderboardData'
import { allHeldBadges, badgesHeldBack } from '@/lib/seasonBadges'
import type { AwardEntry } from '@/lib/awardsLeaderboard'
import type { BoardProfile, EligibilityPool } from '@/lib/boardEligibility'

export interface AwardNotification {
  userId: string
  /** The badge's board key, e.g. `award:joined` or `cheers:offense`. The toast routes on it. */
  title: string
  /** The badge label, e.g. "Most Sessions Joined". The toast prints it. */
  body: string
  /** `<season>:<board key>` — with user id, the uniqueness key of migration 099. */
  relatedId: string
}

export interface RunDeps {
  /** Today as `YYYY-MM-DD` in Manila, the app's local day. */
  today: () => string
  fetchPlayedSessions: (w: DateWindow) => Promise<Array<{ id: string }>>
  readCheers: (w: DateWindow) => Promise<SeasonCheer[]>
  fetchProfiles: () => Promise<BoardProfile[]>
  fetchEligibility: (scope: BoardScope) => Promise<EligibilityPool>
  fetchAwards: (scope: BoardScope) => Promise<AwardEntry[]>
  /** Inserts, skipping any already sent. Returns how many were new. */
  insert: (rows: AwardNotification[]) => Promise<number>
}

export type RunResult =
  | { status: 'held'; season: string; playedSessions: number }
  | { status: 'done'; season: string; playedSessions: number; holders: number; announced: number }

export async function runAwards(deps: RunDeps): Promise<RunResult> {
  const scope = boardScope(null, deps.today())
  const window = seasonWindow(scope.season)
  const season = scope.season.id

  const played = await deps.fetchPlayedSessions(window)
  if (badgesHeldBack(played.length)) return { status: 'held', season, playedSessions: played.length }

  const [seasonCheers, profiles, eligibility, awards] = await Promise.all([
    deps.readCheers(window),
    deps.fetchProfiles(),
    deps.fetchEligibility(scope),
    deps.fetchAwards(scope),
  ])
  const cheers = cheersInPlayedSessions(seasonCheers, new Set(played.map((s) => s.id)))
  const cheerRows = buildCheerLeaderboard(cheers, profiles, eligibility, scope)

  const held = allHeldBadges({ cheerRows, awards })
  const rows = held.map(({ playerId, badge }): AwardNotification => ({
    userId: playerId,
    title: badge.key,
    body: badge.label,
    relatedId: `${season}:${badge.key}`,
  }))
  const announced = rows.length > 0 ? await deps.insert(rows) : 0

  return { status: 'done', season, playedSessions: played.length, holders: held.length, announced }
}

import { BADGE_HOLD_SESSIONS, seasonWindow, type BoardScope } from '@/lib/season'
import { fetchCompletedSessions } from '@/lib/seasonData'
import { fetchCheerLeaderboard, type CheerLeaderboardEntry } from '@/lib/leaderboardData'
import { fetchAwardsLeaderboard, type AwardEntry } from '@/lib/awardsLeaderboard'
import { rankCheerShares } from '@/lib/cheerShare'
import { CHEER_CATEGORIES } from '@/lib/cheerTypes'
import type { AwardKey } from '@/lib/awardBoards'
import type { CheerTypeSlug } from '@/types/app'
import { awardBoardKey, cheersBoard, type BoardKey } from '@/lib/podiumCelebration'

export interface Badge {
  emoji: string
  label: string
}

/** Profile badge wording for each cheer category's sole 1st place. */
const CHEER_BADGE_LABELS: Record<CheerTypeSlug, string> = {
  offense: 'Top Offense',
  defense: 'Top Defense',
  technique: 'Top Technique',
  movement: 'Top Movement',
  good_sport: 'Top Good Sport',
  solid_effort: 'Top Solid Effort',
  great_teammate: 'Top Great Teammate',
}

/** Awards that badge their 1st place (shared on a tie). The attendance streak has never had a badge. */
const AWARD_BADGE_KEYS: readonly AwardKey[] = ['joined', 'early-bird', 'win-streak', 'giant-slayer']

/** A badge with the board it comes from. `key` is a `BoardKey`, stable across label wording changes. */
export interface HeldBadge extends Badge {
  key: BoardKey
}

/**
 * The badges a player holds, read straight from the season's boards so a badge always matches a
 * holder there. Cheer badges need a sole 1st place (a tie gives none); award badges go to every
 * player on 1st place. `unlocked: false` is the early-season hold: no badges yet.
 */
export function heldBadges(
  playerId: string,
  input: { cheerRows: readonly CheerLeaderboardEntry[]; awards: readonly AwardEntry[]; unlocked: boolean },
): HeldBadge[] {
  if (!input.unlocked) return []
  const badges: HeldBadge[] = []

  for (const category of CHEER_CATEGORIES) {
    const ranked = rankCheerShares(
      input.cheerRows.map((c) => ({
        playerId: c.player_id,
        categoryCount: category.of(c),
        totalReceived: c.cheers_received,
      })),
      { maxPlaces: 1 },
    )
    if (ranked.length === 1 && ranked[0].playerId === playerId) {
      badges.push({ key: cheersBoard(category.slug), emoji: category.emoji, label: CHEER_BADGE_LABELS[category.slug] })
    }
  }

  for (const key of AWARD_BADGE_KEYS) {
    const award = input.awards.find((a) => a.key === key)
    if (award?.rows.some((r) => r.rank === 1 && r.playerId === playerId)) {
      badges.push({ key: awardBoardKey(key), emoji: award.emoji, label: award.label })
    }
  }

  return badges
}

/** `heldBadges` as the profile shows them. */
export function badgesFor(
  playerId: string,
  input: { cheerRows: readonly CheerLeaderboardEntry[]; awards: readonly AwardEntry[]; unlocked: boolean },
): Badge[] {
  return heldBadges(playerId, input).map(({ emoji, label }) => ({ emoji, label }))
}

/** True while the current season is too young for badges (fewer than BADGE_HOLD_SESSIONS played sessions). */
export function badgesHeldBack(playedSessions: number): boolean {
  return playedSessions < BADGE_HOLD_SESSIONS
}

/**
 * Every badge held this season, by every player: the profile's rules applied to each player who appears
 * on a board. What the awards Function announces.
 */
export function allHeldBadges(input: {
  cheerRows: readonly CheerLeaderboardEntry[]
  awards: readonly AwardEntry[]
}): Array<{ playerId: string; badge: HeldBadge }> {
  const players = new Set<string>([
    ...input.cheerRows.map((c) => c.player_id),
    ...input.awards.flatMap((a) => a.rows.map((r) => r.playerId)),
  ])
  const out: Array<{ playerId: string; badge: HeldBadge }> = []
  for (const playerId of [...players].sort()) {
    for (const badge of heldBadges(playerId, { ...input, unlocked: true })) out.push({ playerId, badge })
  }
  return out
}

/**
 * A player's badges for a season. In the current season they are held (none shown, `held: true`) until it
 * has BADGE_HOLD_SESSIONS played sessions; the boards are not read while held. A past season is never held.
 */
export async function fetchSeasonBadges(
  playerId: string,
  scope: BoardScope,
): Promise<{ badges: Badge[]; held: boolean }> {
  if (scope.isCurrent) {
    const played = await fetchCompletedSessions(seasonWindow(scope.season))
    if (badgesHeldBack(played.length)) return { badges: [], held: true }
  }
  const [cheerRows, awards] = await Promise.all([fetchCheerLeaderboard(scope), fetchAwardsLeaderboard(scope)])
  return { badges: badgesFor(playerId, { cheerRows, awards, unlocked: true }), held: false }
}

/**
 * Which scene the strip on Home shows (owner, 2026-12-24). The rabbits act out the player's own sessions:
 * a game in play, a game that finished today, a game in the next 7 days, or nothing soon.
 */

export type StripScene = 'rally' | 'podium' | 'practice' | 'sleep'

/** The rabbit practices only when the next game is this near. */
export const PRACTICE_DAYS = 7

/** Whole days from one `YYYY-MM-DD` date to another. UTC on both sides, so a clock change cannot move the result. */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

export function pickStripScene(
  next: { status: string; date: string } | null,
  finishedToday: boolean,
  today: string,
): StripScene {
  if (next?.status === 'in_progress') return 'rally'
  if (finishedToday) return 'podium'
  if (!next) return 'sleep'
  const days = daysBetween(today, next.date)
  return days >= 0 && days <= PRACTICE_DAYS ? 'practice' : 'sleep'
}

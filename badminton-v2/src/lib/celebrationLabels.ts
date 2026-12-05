/**
 * Turning a board key into words a player recognises.
 *
 * Kept out of the card so the wording is testable and stated once. The card, the
 * toast and the multi-achievement list all read from here, which is what stops
 * "Good Sport" becoming "good_sport" on one surface and not another.
 */

import { CHEER_CATEGORIES } from '@/lib/cheerTypes'
import { awardBoard, isAwardKey } from '@/lib/awardBoards'
import { WATCHED_BOARDS, type BoardKey, type NewPlacing } from '@/lib/podiumCelebration'

const ORDINALS = ['1st', '2nd', '3rd'] as const

export function ordinal(rank: number): string {
  return rank <= 3 ? ORDINALS[rank - 1] : `${rank}th`
}

/** The board's own name, as it appears on the leaderboard's tabs. */
export function boardTitle(board: BoardKey): string {
  if (board === 'wins') return 'Individual'
  if (board === 'pairs') return 'Partners'
  const award = awardKeyOf(board)
  if (award) return awardBoard(award).label
  const slug = board.slice('cheers:'.length)
  return CHEER_CATEGORIES.find((c) => c.slug === slug)?.name ?? 'Cheers'
}

/** The award a board key names, or null for every other board. */
function awardKeyOf(board: BoardKey) {
  const key = board.startsWith('award:') ? board.slice('award:'.length) : null
  return isAwardKey(key) ? key : null
}

/** Which leaderboard tab to open for this board. */
export function boardTab(board: BoardKey): 'wins' | 'pairs' | 'cheers' | 'awards' {
  if (board === 'wins') return 'wins'
  if (board === 'pairs') return 'pairs'
  if (awardKeyOf(board)) return 'awards'
  return 'cheers'
}

/** Where "See the board" goes: the tab, and for an award the award itself. */
export function boardHref(board: BoardKey): string {
  const award = awardKeyOf(board)
  return award ? `/leaderboard?tab=awards&award=${award}` : `/leaderboard?tab=${boardTab(board)}`
}

/**
 * Where an award notification's "View" goes: the board its badge comes from. The `awards` Function
 * stores that board key as the notification's title (e.g. `award:joined`, `cheers:offense`); anything
 * else opens the Awards tab.
 */
export function awardNotificationHref(title: string | null | undefined): string {
  const board = WATCHED_BOARDS.find((b) => b === title)
  return board ? boardHref(board) : '/leaderboard?tab=awards'
}

/**
 * A board takes "on", a cheer category takes "in".
 *
 * "2nd on Individual" and "3rd in Good Sport" — the preposition is not
 * decoration; "3rd on Good Sport" reads as a place rather than a quality.
 */
export function boardPreposition(board: BoardKey): 'on' | 'in' {
  return board.startsWith('cheers:') ? 'in' : 'on'
}

/** What the board measures, for the line under the headline. */
function boardMeasure(board: BoardKey): string {
  if (board === 'wins') return 'most wins'
  if (board === 'pairs') return 'pair win rate'
  const award = awardKeyOf(board)
  if (award) return awardBoard(award).measure
  return 'share of your cheers'
}

/**
 * The card's headline, which is what the achievement actually was — not its rank.
 *
 * A podium says the place because the place is the news. The other three say what
 * the player did, because "6th" on its own is not an achievement and reading it as
 * one is how a celebration starts to feel hollow.
 */
export function cardHeadline(placing: NewPlacing): string {
  switch (placing.kind) {
    case 'podium': return `${ordinal(placing.rank)} place!`
    case 'first-appearance': return "You're on the board!"
    case 'climb': {
      const gained = placing.previousRank === null ? 0 : placing.previousRank - placing.rank
      // Singular matters now that a one-place move qualifies: "Up 1 places!" is
      // the kind of thing that makes a celebration feel machine-made.
      return `Up ${gained} place${gained === 1 ? '' : 's'}!`
    }
    case 'drop': {
      const lost = placing.previousRank === null ? 0 : placing.rank - placing.previousRank
      // No exclamation mark. The card, the animation and the confetti are shared
      // with a celebration by decision, but punctuating a loss like good news is
      // the point where consistency tips into sounding sarcastic.
      return `Down ${lost} place${lost === 1 ? '' : 's'}`
    }
  }
}

export function cardLabel(placing: NewPlacing): { title: string; detail: string } {
  const title = boardTitle(placing.board)
  const measure = boardMeasure(placing.board)

  // A move is only meaningful against what came before, so it names where they
  // landed. The other two stand on their own.
  if ((placing.kind === 'climb' || placing.kind === 'drop') && placing.previousRank !== null) {
    return { title, detail: `Now ${ordinal(placing.rank)} ${boardPreposition(placing.board)} ${title}` }
  }
  if (placing.kind === 'first-appearance') {
    return { title, detail: `${ordinal(placing.rank)} ${boardPreposition(placing.board)} ${title}` }
  }
  return { title, detail: `${title} · ${measure}` }
}

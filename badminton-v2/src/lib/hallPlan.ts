/**
 * Sizes of the two pixel share images ("Hall", owner, 2026-12-26). Pure, so the rules have tests; `hallShareImage.ts` draws them.
 *
 * The pictures go to a Messenger group chat, so they are never taller than 4:5: a phone then shows them in one piece.
 * All numbers are pixels of a picture that is 1080 px wide.
 */
export const MAX_SHARE_HEIGHT = 1350

/** The line between the wall and the floor of the hall. */
export const PODIUM_FLOOR = 506
export const PLAIN_FLOOR = 250
export const LIST_GAP = 36
const BOTTOM = 36
/** The frame of the list, top and bottom. */
export const LIST_FRAME = 21
/** A photo is 78 px, so a row is never lower than this. Only a board of more than 20 players makes the picture taller. */
const MIN_ROW = 82

export interface HallPlan {
  hasPodium: boolean
  /** Players in the list below the podium, or all players without a podium. */
  listed: number
  cols: 1 | 2
  perColumn: number
  rowHeight: number
  /** Top of the list. */
  listTop: number
  height: number
}

/** `sizes` is the number of players in each place, best place first. */
export function planHall(sizes: readonly number[]): HallPlan {
  const all = sizes.reduce((a, b) => a + b, 0)
  // Two players fit on one block. With a bigger tie, or fewer than three places, everybody goes in the list.
  const hasPodium = sizes.length >= 3 && sizes.slice(0, 3).every((n) => n <= 2)
  const listed = hasPodium ? all - sizes[0] - sizes[1] - sizes[2] : all
  const cols = listed > 5 ? 2 : 1
  const perColumn = Math.ceil(listed / cols)
  const listTop = (hasPodium ? PODIUM_FLOOR : PLAIN_FLOOR) + LIST_GAP
  const room = Math.floor((MAX_SHARE_HEIGHT - listTop - LIST_FRAME - BOTTOM) / Math.max(perColumn, 1))
  const rowHeight = Math.max(MIN_ROW, Math.min(cols === 1 ? 108 : 96, room))
  const height = listTop + (listed > 0 ? perColumn * rowHeight + LIST_FRAME : 0) + BOTTOM
  return { hasPodium, listed, cols, perColumn, rowHeight, listTop, height }
}

export const COURT_GAP = 24

/** Height of one court when `games` courts start at `top`. */
export function courtHeight(top: number, games: number): number {
  const room = Math.floor((MAX_SHARE_HEIGHT - top - COURT_GAP) / Math.max(games, 1)) - COURT_GAP
  return Math.max(220, Math.min(300, room))
}

/**
 * Lines of a doubles court from above, net in the middle, in the proportions of a real court (13.40 x 6.10 m).
 * `short`: net to the short service line. `back`: end of the court to the long service line. `side`: edge to the singles side line.
 * `player`: middle of the court to the middle of a player's photo (104 px), so that two photos never touch.
 */
export function courtLines(width: number, height: number) {
  return {
    short: Math.round((1.98 / 13.4) * width),
    back: Math.round((0.76 / 13.4) * width),
    side: Math.round((0.46 / 6.1) * height),
    player: Math.max(55, Math.round(height * 0.23)),
  }
}

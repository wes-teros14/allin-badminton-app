/**
 * The rabbit of a player without a photo (pixel skin). The look comes from the player id, so it is the same on each phone.
 *
 * Do not add, remove or move a color in FURS or BANDS: that gives most players a new rabbit (rabbitLook.test.ts checks this).
 * The pictures are in `assets/rabbit-faces.png`, made by `scripts/pixel-icons/build_rabbit_faces.mjs` from these same colors.
 */
export type Gender = 'M' | 'F' | null

export interface RabbitLook {
  /** Men, women, or not known. */
  group: 'M' | 'F' | 'N'
  fur: number
  band: number
}

/** Light and dark fur. All colors are art colors from DESIGN.md. */
export const FURS = [
  ['#878ea1', '#4b5168'], ['#df7b4d', '#a24a37'], ['#d8dde5', '#878ea1'], ['#ffc355', '#e0a020'], ['#68393d', '#572b39'], ['#daaea6', '#a24a37'],
] as const

/** Headband: light, dark, stripe. No headband is in two groups. */
export const BANDS = {
  M: [['#3ab3ff', '#0672f8', '#ffffff'], ['#60d173', '#2e674d', '#ffeb6f'], ['#85eaff', '#3ab3ff', '#3f3b5f'], ['#ff8846', '#c41e2d', '#ffeb6f'], ['#4b5168', '#3f3b5f', '#ffc355']],
  F: [['#ff5d9b', '#ff356b', '#ffffff'], ['#f296ff', '#ad51c9', '#ffffff'], ['#d8b4f0', '#a672c6', '#ffeb6f'], ['#ff5d9b', '#ff356b', '#ffeb6f'], ['#f296ff', '#ff5d9b', '#62168b']],
  N: [['#878ea1', '#4b5168', '#ffffff']],
} as const

/** The color behind the rabbit. */
export const BEHIND = { M: '#85EAFF', F: '#F296FF', N: '#D8DDE5' } as const

/** FNV-1a, then mixed, so ids that differ in one character give different rabbits. */
function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  h ^= h >>> 15
  h = Math.imul(h, 2246822519)
  h ^= h >>> 13
  return h >>> 0
}

/** The fur does not depend on the gender, so a new player keeps the fur when the admin sets the gender. */
export function rabbitLook(playerId: string, gender: Gender): RabbitLook {
  const group = gender ?? 'N'
  const h = hash(playerId)
  return { group, fur: h % FURS.length, band: Math.floor(h / FURS.length) % BANDS[group].length }
}

/** Column and row in the picture sheet: one column for each fur, then the headbands of M, F and N below each other. */
export function rabbitCell({ group, fur, band }: RabbitLook): { x: number; y: number } {
  return { x: fur, y: band + { M: 0, F: BANDS.M.length, N: BANDS.M.length + BANDS.F.length }[group] }
}

/**
 * The look of the app: `classic` or `pixel` (reskin, tasks/pixel-reskin-plan.md). The default is `data-skin` on `<html>` in
 * `index.html`. `?skin=pixel` or `?skin=classic` in the address changes it on one device and keeps it; `?skin=off` forgets that choice.
 *
 * The early script in `index.html` applies the same rule before the first paint. Change one, change the other (skin.test.ts compares them).
 */
export type Skin = 'classic' | 'pixel'

const isSkin = (value: string | null): value is Skin => value === 'classic' || value === 'pixel'

export function pickSkin(fallback: Skin, stored: string | null, query: string | null): Skin {
  if (isSkin(query)) return query
  if (query !== 'off' && isSkin(stored)) return stored
  return fallback
}

/** The skin does not change while the page is open. Call this when something draws, not when a module loads: unit tests have no page. */
export function isPixelSkin(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.skin === 'pixel'
}

/** The same, for components. */
export const usePixel = isPixelSkin

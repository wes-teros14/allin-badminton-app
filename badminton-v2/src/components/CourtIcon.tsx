import type { SVGProps } from 'react'

/**
 * A badminton court seen from above: outline, the short service lines and the centre line in each half. The net
 * (middle line) is left out (owner, 2026-12-06): it read as clutter at 14 px.
 *
 * Same height as the PhilippinePeso glyph beside it (y 3–21 of a 24-unit box) and the court's 10:7 proportions
 * kept (owner, 2026-12-06). That makes it wider than lucide's square box, so it has its own 28×24 viewBox and
 * `width: auto`: the caller's `h-3.5` sets the height and the width follows the viewBox. The inline style wins over
 * a `w-*` class from the caller. Strokes match lucide (2 units, round caps), so the line weight is the same.
 */
export function CourtIcon({ style, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 28 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
      style={{ ...style, width: 'auto' }}
    >
      <rect x="1.15" y="3" width="25.7" height="18" rx="1" />
      <path d="M8.86 3v18" />
      <path d="M19.14 3v18" />
      <path d="M1.15 12h7.71" />
      <path d="M19.14 12h7.71" />
    </svg>
  )
}

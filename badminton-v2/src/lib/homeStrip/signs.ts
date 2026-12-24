/**
 * Signs in the hall. The venue of the session selects the sign (`venues.sign`, migration 113; owner, 2026-12-24).
 * A venue without its own drawing, and a typed venue, get the generic purple sign with the name.
 */
import { GOLD, INK, LILAC, NIGHT, ORANGE, PURPLE, SKY, BLUE, VIOLET, WHITE, YELLOW, half, plain, textWidth, wrapWords, type Pen } from './pen'

export type VenueSign = 'central-park' | 'upper-deck' | 'generic'

export interface StripSession {
  venue: string | null
  sign: VenueSign
  /** "SUNDAY", "DEC 27", "6 PM". Null when the session has no such value. */
  weekday: string | null
  day: string | null
  time: string | null
}

const TOP = 5.5, HEIGHT = 18.5

/** The venue in the middle of the wall, above the net. */
export function venueBanner(pen: Pen, width: number, s: StripSession | null) {
  const v = plain(s?.venue), mid = width / 2
  if (!s || !v) return
  const cloth = (w: number, h: number, bg: string, line: string) => { const x = half(mid - w / 2); pen.sign(x, 3, w, h, bg, line); return x }
  if (s.sign === 'central-park') {
    cloth(36, 17.5, INK, ORANGE)
    pen.centered('GAMEVILLE', mid, 4, 0.5, WHITE)
    pen.centered('CENTRAL', mid, 7.5, 1, WHITE, SKY, BLUE)
    pen.centered('PARK', mid, 13.5, 1, YELLOW, ORANGE)
  } else if (s.sign === 'upper-deck') {
    const x = cloth(46, 14.5, WHITE, GOLD)
    pen.text('THE', x + 3, 4.5, 1, NIGHT)
    pen.text('SPORTS CENTER', x + 17, 6, 0.5, ORANGE)
    pen.text('UPPER DECK', x + 3, 10.5, 1, NIGHT)
  } else {
    const lines = wrapWords(v, 1, 62).slice(0, 2)
    cloth(Math.min(width - 20, Math.max(...lines.map((l) => textWidth(l, 1))) + 8), lines.length * 6 + 3.5, PURPLE, GOLD)
    lines.forEach((l, i) => pen.centered(l, mid, 4.5 + i * 6, 1, WHITE))
  }
}

/** Practice: the venue with the date and time next to it, between the target and the rabbit. */
export function sessionSigns(pen: Pen, left: number, s: StripSession) {
  const v = plain(s.venue)
  let w = 0
  if (s.sign === 'central-park') {
    w = 35
    pen.sign(left, TOP, w, HEIGHT, INK, ORANGE)
    pen.centered('GAMEVILLE', left + w / 2, TOP + 2, 0.5, WHITE)
    pen.centered('CENTRAL', left + w / 2, TOP + 5.5, 1, WHITE, SKY, BLUE)
    pen.centered('PARK', left + w / 2, TOP + 11.5, 1, YELLOW, ORANGE)
  } else if (s.sign === 'upper-deck') {
    w = 33
    pen.sign(left, TOP, w, HEIGHT, WHITE, GOLD)
    pen.text('THE', left + 3, TOP + 2, 0.5, NIGHT)
    pen.text('UPPER', left + 3, TOP + 5.5, 1, NIGHT)
    pen.text('DECK', left + 3, TOP + 11.5, 1, NIGHT)
    pen.text('SPORTS', left + 20, TOP + 11, 0.5, ORANGE)
    pen.text('CENTER', left + 20, TOP + 14, 0.5, ORANGE)
  } else if (v) {
    let z = 1, lines = wrapWords(v, 1, 32)
    if (lines.length > 2 || lines.some((l) => textWidth(l, 1) > 34)) { z = 0.5; lines = wrapWords(v, 0.5, 30) }
    lines = lines.slice(0, 4)
    const step = z === 1 ? 6.5 : 4
    w = Math.min(38, Math.max(...lines.map((l) => textWidth(l, z))) + 6)
    pen.sign(left, TOP, w, HEIGHT, PURPLE, GOLD)
    lines.forEach((l, i) => pen.centered(l, left + w / 2, half(TOP + (HEIGHT - lines.length * step) / 2 + i * step + 0.5), z, WHITE))
  }
  if (!s.day) return
  const x = left + w + (w ? 2 : 0), dw = 29
  pen.sign(x, TOP, dw, HEIGHT, PURPLE, VIOLET)
  pen.centered(plain(s.weekday), x + dw / 2, TOP + 2, 0.5, LILAC)
  pen.centered(plain(s.day), x + dw / 2, TOP + 5.5, 1, YELLOW)
  pen.centered(plain(s.time), x + dw / 2, TOP + 11.5, 1, WHITE)
}

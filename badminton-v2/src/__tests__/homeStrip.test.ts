import { afterEach, describe, expect, it, vi } from 'vitest'
import { pickStripScene } from '@/lib/homeStrip/scene'
import { NET_TOP, plain, textWidth, wrapWords, type Sprites } from '@/lib/homeStrip/pen'
import { createStrip, flightHeight } from '@/lib/homeStrip/strip'

const next = (date: string, status = 'registration_open') => ({ date, status })
const TODAY = '2026-12-24'

describe('pickStripScene', () => {
  it('sleeps when the player has no session', () => {
    expect(pickStripScene(null, false, TODAY)).toBe('sleep')
  })

  it('practices from today up to 7 days before the game, and not on day 8', () => {
    expect(pickStripScene(next('2026-12-24'), false, TODAY)).toBe('practice')
    expect(pickStripScene(next('2026-12-31'), false, TODAY)).toBe('practice')
    expect(pickStripScene(next('2027-01-01'), false, TODAY)).toBe('sleep')
  })

  it('does not practice for a past date that nobody finished', () => {
    expect(pickStripScene(next('2026-12-20', 'registration_closed'), false, TODAY)).toBe('sleep')
  })

  it('shows the rally when the session is live, also when another one finished today', () => {
    expect(pickStripScene(next(TODAY, 'in_progress'), false, TODAY)).toBe('rally')
    expect(pickStripScene(next(TODAY, 'in_progress'), true, TODAY)).toBe('rally')
  })

  it('shows the podium on the day a session finished, before the next practice', () => {
    expect(pickStripScene(null, true, TODAY)).toBe('podium')
    expect(pickStripScene(next('2026-12-27'), true, TODAY)).toBe('podium')
  })
})

describe('sign text', () => {
  it('keeps only characters that have a pixel letter', () => {
    expect(plain('  Café Niño 🎁 Hall!  ')).toBe('CAFE NINO  HALL!')
    expect(plain(null)).toBe('')
  })

  it('puts words on lines that fit', () => {
    const lines = wrapWords('SMASH SPORTS HALL QUEZON CITY', 0.5, 30)
    expect(lines.join(' ')).toBe('SMASH SPORTS HALL QUEZON CITY')
    for (const l of lines) expect(textWidth(l, 0.5)).toBeLessThanOrEqual(30)
  })
})

describe('createStrip', () => {
  afterEach(() => vi.restoreAllMocks())

  const brush = new Proxy({}, { get: () => () => {}, set: () => true }) as unknown as CanvasRenderingContext2D
  const sprites = new Proxy({}, { get: (_, name) => ({ name }) }) as unknown as Sprites
  const session = { venue: 'The Upper Deck', sign: 'upper-deck' as const, weekday: 'Sunday', day: 'DEC 27', time: '7:30 PM' }
  /** The same numbers in each run, so a failure can be repeated. */
  const seed = (n: number) => { vi.spyOn(Math, 'random').mockImplementation(() => (n = (n * 16807) % 2147483647) / 2147483647) }

  it.each(['rally', 'practice', 'sleep', 'podium'] as const)('%s runs for 1 minute with taps, at each phone width', (scene) => {
    seed(11)
    for (const width of [140, 160, 175, 236]) {
      const strip = createStrip(brush, sprites, width, scene, scene === 'sleep' ? null : session)
      for (let i = 0; i < 1800; i++) {
        if (i % 97 === 0) strip.tap()
        strip.step(1 / 30)
      }
    }
  })

  it('never sends the shuttle through the net', () => {
    seed(7)
    let crossings = 0
    for (const width of [160, 175, 236]) {
      const strip = createStrip(brush, sprites, width, 'rally', session)
      let last: object | null = null
      for (let i = 0; i < 7000; i++) {
        if (i % 300 === 0) strip.tap()
        strip.step(1 / 30)
        const f = strip.flight()
        if (!f || f === last) continue
        last = f
        const u = (width / 2 - f.from.x) / (f.to.x - f.from.x)
        crossings++
        expect(flightHeight(f, u)).toBeLessThan(NET_TOP)
      }
    }
    expect(crossings).toBeGreaterThan(400)
  })
})

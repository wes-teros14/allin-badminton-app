/**
 * The animation in the strip on Home: four scenes on one canvas. `HomeStrip.tsx` owns the canvas, the clock and
 * the tap; this file only moves and draws. Each scene is random, so it does not repeat like a GIF.
 *
 * The practice drills are generators: each `yield` gives the next time step in seconds.
 */
import {
  BLUE_LIGHT, FEET, FLOOR, FLOOR_DARK, GOLD, GRAY, GREEN, H, INK, LILAC, NET_TOP, NIGHT, ORANGE, PINK, PINK_LIGHT, PURPLE, RED, SILVER,
  VIOLET, WALL, WHITE, YELLOW, half, makePen, type Sprites,
} from './pen'
import type { StripScene } from './scene'
import { sessionSigns, venueBanner, type StripSession } from './signs'

type Point = { x: number; y: number }
type Script = Generator<undefined, void, number>

/** `side` 1 looks right, -1 looks left. */
interface Rabbit { fur: 'gray' | 'orange'; side: 1 | -1; x: number; home: number; to: number; timer: number; pose: string; jump: number }
interface Bit extends Point { vx: number; vy: number; life: number; fall?: number; size?: number; color: string; shape?: string[] }
interface Shuttle extends Point { vx: number; vy: number }
interface Flight { from: Point; to: Point; u: number; time: number; arc: number; smash: boolean; by: 0 | 1; miss: boolean; low: boolean }
interface Prop { kind: 'target' | 'tube'; x: number; shake: number; shown: number }

const HEART = ['.a.a.', 'aabaa', 'aaaaa', '.aaa.', '..a..']
const ZED = ['aaaa', '..a.', '.a..', 'aaaa']
const BANG = ['aa', 'aa', 'aa', '..', 'aa']

/** Rabbit frames are 92 x 92, look left, and show at half a unit for each pixel. The middle is column 49, the feet row 76. */
const FRAME = { size: 92, middle: 49, feet: 76 }
/** Where the racket meets the shuttle: distance from the middle of the rabbit, and height. */
const HIGH = { dx: 17.5, y: 16 }, LOW = { dx: 17, y: 39 }

const rand = (a: number, b: number) => a + Math.random() * (b - a)

/** Height of the shuttle at `u` (0 to 1) of a flight. A smash stays high to clear the net, then drops. */
export const flightHeight = (f: Pick<Flight, 'from' | 'to' | 'arc' | 'smash'>, u: number) =>
  f.from.y + (f.to.y - f.from.y) * (f.smash ? u ** 2.6 : u) - 4 * f.arc * u * (1 - u)

export interface Strip {
  /** Moves by `dt` seconds and draws one frame. */
  step(dt: number): void
  tap(): void
  /** The rally flight in the air, for the test that checks the net. */
  flight(): Flight | null
}

export function createStrip(g: CanvasRenderingContext2D, sprites: Sprites, width: number, scene: StripScene, session: StripSession | null): Strip {
  const pen = makePen(g)
  const W = width
  let clock = 0
  let bits: Bit[] = []
  let cheer = 0
  let timer = 0

  // ---- shared pieces
  const rabbit = (fur: Rabbit['fur'], side: Rabbit['side'], at: number): Rabbit =>
    ({ fur, side, x: W * at, home: W * at, to: W * at, timer: 0, pose: 'ready', jump: 0 })

  function drawRabbit(fur: Rabbit['fur'], pose: string, x: number, y: number, side: 1 | -1) {
    const flip = side === 1, size = FRAME.size / 2
    const left = half(x) - (flip ? FRAME.size - FRAME.middle : FRAME.middle) / 2
    pen.image(sprites[`${fur}-${pose}`], left, half(y) - FRAME.feet / 2, size, size, flip)
  }
  function standing(r: Rabbit, pose: string) {
    pen.px(r.x - 9, FEET, 19, 1, FLOOR_DARK)
    drawRabbit(r.fur, pose, r.x, FEET + 0.5 - r.jump, r.side)
  }

  function hall(night = false) {
    pen.px(0, 0, W, H, night ? NIGHT : WALL)
    pen.px(0, 35, W, 13, night ? FLOOR_DARK : FLOOR)
    pen.px(0, 35, W, 1, INK)
    pen.px(0, FEET + 2, W, 1, night ? FLOOR : WHITE)
  }

  /** Two rows of rabbits in the colors of the wall. After a point they jump, and half of them lift their arms. */
  function crowd() {
    const poses = ['up', 'tilt', 'tilt', 'up', 'up', 'tilt']
    const row = (name: string, gap: number, start: number, base: number, height: number, shift: number) => {
      for (let i = 0, x = start; x < W + 8; x += gap, i++) {
        const hot = cheer > 0
        const up = hot ? Math.abs(Math.sin(clock * 8 + i * 1.3)) * height : Math.sin(clock * 2 + i * 1.9) > 0.75 ? 0.5 : 0
        const pose = hot && i % 2 ? 'cheer' : poses[(i * 5 + shift) % 6]
        pen.image(sprites[`crowd-${name}-${pose}`], half(x - 11.5), half(base - up), 23, 18)
      }
    }
    row('back', 15, 1, 17.5, 1.5, 2)
    row('front', 16.5, 7, 20.5, 3, 0)
    pen.px(0, 35, W, 1, INK)
    pen.px(0, 36, W, 9, FLOOR)
    pen.px(0, FEET + 2, W, 1, WHITE)
  }

  function moveBits(dt: number) {
    bits = bits.filter((b) => (b.life -= dt) > 0)
    for (const b of bits) {
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.vy += (b.fall ?? 0) * dt
      if (b.shape) pen.grid(b.x, b.y, b.shape, { a: b.color, b: PINK_LIGHT })
      else pen.px(b.x, b.y, b.size ?? 1, b.size ?? 1, b.color)
    }
  }
  function hearts(x: number) {
    if (bits.length > 60) return
    for (let i = 0; i < 4; i++) bits.push({ x: x + rand(-14, 10), y: rand(8, 20), vx: rand(-4, 4), vy: rand(-12, -6), life: rand(0.7, 1.4), shape: HEART, color: PINK })
  }
  const PARTY = [YELLOW, PINK, VIOLET, GREEN, BLUE_LIGHT]
  /** From one point when `x` is given, else from the ceiling. */
  function confetti(n: number, x?: number) {
    for (let i = 0; i < n; i++) {
      const color = PARTY[Math.floor(rand(0, 5))], life = rand(1.6, 3.2)
      if (x === undefined) bits.push({ x: rand(0, W), y: -2, vx: rand(-6, 6), vy: rand(10, 22), life, size: 2, color })
      else bits.push({ x, y: rand(6, 14), vx: rand(-45, 45), vy: rand(-40, -10), fall: 70, life, size: 2, color })
    }
  }
  const bird = (x: number, y: number, left = false) => pen.image(sprites.bird, half(x), half(y), 16, 16, left)

  // ---- rally: the session is live
  const players: [Rabbit, Rabbit] = [rabbit('orange', 1, 0.2), rabbit('gray', -1, 0.8)]
  let flight: Flight | null = null
  let ball: Point | null = null
  let speed: Point = { x: 1, y: 0 }
  let winner: Rabbit | null = null
  let pause = 0.5, server: 0 | 1 = 0, shots = 0
  let smashNext = false

  function send(by: 0 | 1, smash: boolean, serve: boolean) {
    const from = players[by], to = players[by === 0 ? 1 : 0]
    // A tap asks for a smash by the gray rabbit, so the next shot to it is high.
    const low = smash || (!(smashNext && by === 0) && Math.random() < 0.4)
    const land = to.home + rand(-7, 7), spot = low ? LOW : HIGH, own = serve ? LOW : HIGH
    const start = ball ? { ...ball } : { x: from.x + from.side * own.dx, y: own.y }
    const miss = smash && Math.random() < 0.6
    const end = miss ? { x: to.home - to.side * rand(2, 8), y: FEET } : { x: land + to.side * spot.dx, y: spot.y }
    to.to = miss ? to.home + to.side * 6 : land
    from.to = from.home
    from.pose = start.y > 30 ? 'low' : 'hit'
    from.timer = 0.28
    let arc = 9
    if (smash) { arc = 0; from.jump = 6; start.y -= 4 }
    else if (low && start.y > 30) arc = 27
    else if (low || start.y > 30) arc = 19
    flight = { from: start, to: end, u: 0, time: smash ? 0.42 : rand(0.95, 1.25), arc, smash, by, miss, low }
  }

  function land(f: Flight) {
    if (!ball) return
    if (!f.miss) {
      shots++
      const next: 0 | 1 = f.by === 0 ? 1 : 0, high = ball.y < 20
      const asked = smashNext && next === 1 && high
      send(next, asked || (high && shots > 2 && Math.random() < 0.34), false)
      if (asked) smashNext = false
      return
    }
    flight = null
    winner = players[f.by]
    winner.pose = 'joy'
    winner.timer = 9
    server = f.by
    pause = 1.9
    cheer = 1.8
    hearts(winner.x)
    for (let i = 0; i < 8; i++) bits.push({ x: ball.x, y: FEET - 1, vx: rand(-22, 22), vy: rand(-25, -8), fall: 80, life: 0.5, color: SILVER })
  }

  function rally(dt: number) {
    hall()
    venueBanner(pen, W, session)
    crowd()
    const net = Math.round(W / 2) - 1
    pen.px(net - 1, NET_TOP - 1, 4, FEET - NET_TOP + 4, INK)
    pen.px(net, NET_TOP, 2, FEET - NET_TOP + 2, GRAY)
    pen.px(net, NET_TOP, 2, 2, WHITE)
    cheer = Math.max(0, cheer - dt)

    if (pause > 0 && (pause -= dt) <= 0) {
      for (const p of players) { p.timer = 0; p.to = p.home }
      ball = null
      winner = null
      send(server, false, true)
    }
    if (flight) {
      const f: Flight = flight
      f.u = Math.min(1, f.u + dt / f.time)
      const x = f.from.x + (f.to.x - f.from.x) * f.u, y = flightHeight(f, f.u), was = ball ?? f.from
      speed = { x: x - was.x || f.to.x - f.from.x, y: y - was.y }
      ball = { x, y: Math.max(3, y) }
      if (f.smash) [YELLOW, ORANGE, RED].forEach((color, i) =>
        bits.push({ x: x + rand(-1, 1), y: y + rand(-2, 2), vx: 0, vy: rand(-8, 0), life: rand(0.15, 0.45), size: i ? 1 : 2, color }))
      if (f.u === 1) land(f)
    }
    players.forEach((p, i) => {
      const gap = p.to - p.x, runs = Math.abs(gap) > 0.8
      if (runs) p.x += Math.sign(gap) * Math.min(Math.abs(gap), 42 * dt)
      p.timer -= dt
      p.jump = p === winner ? Math.abs(Math.sin(clock * 8)) * 4 : Math.max(0, p.jump - dt * 14)
      const waits = flight && flight.by !== i && !flight.miss && !flight.low && flight.u > 0.5
      standing(p, p.timer > 0 ? p.pose : waits ? 'back' : runs ? (clock * 9 % 2 < 1 ? 'run1' : 'run2') : 'ready')
    })
    if (ball) { if (flight) pen.shuttle(ball.x, ball.y, speed.x, speed.y); else pen.shuttle(ball.x, FEET, 0.6, 1) }
    moveBits(dt)
  }

  // ---- practice: a game in the next 7 days. Three drills, one after the other.
  const solo = rabbit('gray', -1, 0.82)
  let shuttles: Shuttle[] = []
  let prop: Prop | null = null
  let count: { n: number; life: number } | null = null
  let thief: (Point & { has: boolean }) | null = null
  let surprise = 0
  let drill = 0
  let script: Script | null = null

  const addShuttle = (x: number, y: number) => { const s = { x, y, vx: 0, vy: 1 }; shuttles.push(s); return s }
  const lieDown = (s: Shuttle) => { s.vx = -0.6; s.vy = 1 }

  function* wait(seconds: number): Script { while (seconds > 0) seconds -= yield }
  function* fly(s: Shuttle, to: Point, time: number, arc = 0, power = 1, trail = false): Script {
    const from = { x: s.x, y: s.y }
    let u = 0
    while (u < 1) {
      u = Math.min(1, u + (yield) / time)
      const x = from.x + (to.x - from.x) * u, y = from.y + (to.y - from.y) * u ** power - 4 * arc * u * (1 - u)
      s.vx = x - s.x || 0.01
      s.vy = y - s.y
      s.x = x
      s.y = y
      if (trail) [WHITE, LILAC].forEach((color, i) =>
        bits.push({ x: x + rand(-1, 1), y: y + rand(-2, 2), vx: 0, vy: rand(-8, 0), life: rand(0.15, 0.4), size: 2 - i, color }))
    }
  }
  /** Runs a script and tells `each` how many seconds it has run. */
  function* during(inner: Script, each: (seconds: number, dt: number) => void): Script {
    let seconds = 0, r = inner.next()
    while (!r.done) {
      const dt = yield
      seconds += dt
      each(seconds, dt)
      r = inner.next(dt)
    }
  }
  function* bring(kind: Prop['kind'], x: number): Script {
    const p: Prop = { kind, x, shake: 0, shown: 0 }
    prop = p
    while (p.shown < 1) p.shown = Math.min(1, p.shown + (yield) * 2.5)
  }
  function* takeAway(): Script { while (prop && prop.shown > 0) prop.shown = Math.max(0, prop.shown - (yield) * 2.5) }

  /** 1: eight hits, each higher. The last shuttle lands on the head. */
  function* keepUp(): Script {
    solo.pose = 'dip'
    yield* wait(0.5)
    const spot = { x: solo.x - LOW.dx, y: 37 }, s = addShuttle(spot.x, spot.y)
    for (let n = 1; n <= 7; n++) {
      solo.pose = 'tap'
      count = { n, life: 0.55 }
      yield* during(fly(s, spot, 0.55 + n * 0.045, 8 + n * 2.4), (t) => { if (t > 0.13) solo.pose = 'dip' })
    }
    solo.pose = 'tap'
    count = { n: 8, life: 0.8 }
    yield* fly(s, { x: solo.x - 2.5, y: 17 }, 1.15, 34)
    s.vx = 0
    s.vy = 1
    solo.pose = 'proud'
    hearts(solo.x)
    yield* wait(1.9)
    solo.jump = 6
    yield* fly(s, { x: solo.x - 15, y: FEET }, 0.5, 7)
    solo.pose = 'ready'
    yield* wait(0.6)
  }

  /** The shuttle bounces off the board, falls, and hops once on the floor. */
  function* fallOff(s: Shuttle, x: number): Script {
    yield* fly(s, { x: x - 2, y: FEET }, 0.5, 2, 2.2)
    yield* fly(s, { x, y: FEET }, 0.2, 3)
    lieDown(s)
  }
  /** 2: three shots at a target: too short, the edge, the center. */
  function* target(): Script {
    const X = Math.round(W * 0.16)
    yield* bring('target', X)
    for (const shot of ['short', 'edge', 'center'] as const) {
      solo.pose = 'dip'
      const s = addShuttle(solo.x - LOW.dx, 35)
      yield* wait(0.45)
      solo.pose = 'tap'
      yield* during(fly(s, { x: solo.x - HIGH.dx, y: 13 }, 0.62, 9), (t) => { if (t > 0.12) solo.pose = 'back' })
      solo.pose = 'hit'
      solo.jump = 5
      if (shot === 'short') {
        yield* fly(s, { x: X + 22, y: FEET }, 0.36, 0, 1.5, true)
        solo.pose = 'ready'
        lieDown(s)
        yield* wait(0.5)
        continue
      }
      const center = shot === 'center'
      yield* fly(s, center ? { x: X + 1, y: 20 } : { x: X + 5, y: 14 }, 0.36, 0, 1, true)
      solo.pose = 'ready'
      if (prop) prop.shake = center ? 1 : 0.8
      if (center) { confetti(40, X); hearts(solo.x) }
      yield* during(fallOff(s, X + (center ? 9 : 15)), (t) => {
        if (center) { solo.pose = 'joy'; solo.jump = Math.abs(Math.sin(t * 8)) * 5 }
      })
      if (center) yield* during(wait(1.3), (t) => { solo.jump = Math.abs(Math.sin((t + 0.7) * 8)) * 5 })
      else yield* wait(0.25)
      solo.pose = 'ready'
    }
    yield* wait(0.3)
    yield* takeAway()
  }

  /** 3: the shuttle tube shoots five shuttles. The Early bird takes the last one. */
  function* machine(): Script {
    const X = Math.round(W * 0.05)
    yield* bring('tube', X)
    for (let i = 0; i < 5; i++) {
      yield* wait(i ? 0.12 : 0.5)
      if (prop) prop.shake = 1
      const s = addShuttle(X + 6, FEET - 15)
      for (let j = 0; j < 5; j++) bits.push({ x: X + 6, y: FEET - 15, vx: rand(-9, 14), vy: rand(-14, -3), life: 0.35, size: 2, color: SILVER })
      if (i === 4) { yield* steal(s); break }
      const low = i === 2, spot = low ? { x: solo.x - LOW.dx, y: 37 } : { x: solo.x - HIGH.dx, y: HIGH.y }
      yield* during(fly(s, spot, 0.85 - i * 0.08, low ? 20 : 9), (t) => { solo.pose = low ? 'dip' : t > 0.4 ? 'back' : 'ready' })
      solo.pose = low ? 'tap' : 'hit'
      if (!low) solo.jump = 4
      yield* during(fly(s, { x: X + 22 + i * 7, y: FEET }, 0.5, low ? 16 : 0, low ? 1 : 1.6, !low), (t) => { if (t > 0.22) solo.pose = 'ready' })
      lieDown(s)
    }
    yield* wait(0.7)
    yield* takeAway()
  }
  function* steal(s: Shuttle): Script {
    solo.pose = 'back'
    const b = { x: W * 0.42, y: -18, has: false }, meet = { x: W * 0.5, y: 12 }
    thief = b
    yield* during(fly(s, meet, 0.62, 8), (t) => { b.y = -18 + (meet.y + 14) * Math.min(1, t / 0.62) })
    shuttles = shuttles.filter((q) => q !== s)
    b.has = true
    surprise = 0.9
    let t = 0
    while (b.x < W + 20) {
      const dt = yield
      t += dt
      b.x += 52 * dt
      b.y += (t < 0.5 ? -6 : -3) * dt + Math.sin(t * 14) * 0.35
      const near = Math.abs(b.x - solo.x) < 26
      solo.pose = near ? 'back' : 'ready'
      if (near && solo.jump <= 0) solo.jump = 7
    }
  }

  const DRILLS = [keepUp, target, machine]
  function startDrill(jump: number) {
    shuttles = []
    prop = null
    count = null
    thief = null
    solo.pose = 'ready'
    solo.jump = jump
    script = DRILLS[drill % DRILLS.length]()
    script.next()
  }

  function drawProp(p: Prop, dt: number) {
    p.shake = Math.max(0, p.shake - dt * 1.6)
    const x = p.x - Math.round((1 - p.shown) ** 2 * 50)
    if (p.kind === 'tube') { pen.image(sprites.tube, x - 2, FEET - 15.5 + (p.shake > 0.7 ? 1 : 0), 16, 16); return }
    const board = x + Math.round(Math.sin(clock * 26) * p.shake * 2)
    pen.px(x - 1, 26, 3, FEET - 26, INK)
    pen.px(x, 26, 1, FEET - 26, GRAY)
    pen.px(x - 6, FEET - 1, 13, 2, INK)
    ;([[11, INK], [10, WHITE], [8, PURPLE], [5, WHITE], [2, RED]] as const).forEach(([r, c]) => pen.disc(board, 20, r, c))
  }

  function practice(dt: number) {
    hall()
    if (session) sessionSigns(pen, Math.round(W * 0.16) + 14, session)
    if (!script || script.next(dt).done) { if (script) drill++; startDrill(0) }
    solo.jump = Math.max(0, solo.jump - dt * 16)
    if (prop) drawProp(prop, dt)
    standing(solo, solo.pose)
    for (const s of shuttles) pen.shuttle(s.x, s.y, s.vx, s.vy)
    if (count && (count.life -= dt) > 0) pen.grid(solo.x - 26, 22.3 + count.life * 14, pen.digit(count.n), { a: count.n === 8 ? YELLOW : WHITE })
    if ((surprise -= dt) > 0) pen.grid(solo.x + 7, 8 - solo.jump, BANG, { a: YELLOW })
    if (thief) {
      if (thief.has) pen.shuttle(thief.x + 4, thief.y + 17, 0.3, 1)
      bird(thief.x - 8, thief.y)
    }
    moveBits(dt)
  }

  // ---- sleep: no game soon. The Early bird comes to sit on the head.
  let awake = 0, flyAway = 0
  let perch: Point = { x: W + 12, y: 10 }

  function sleep(dt: number) {
    hall(true)
    const x = Math.round(W * 0.42), breath = Math.sin(clock * 2) > 0 ? 0 : 0.5
    pen.px(W - 34, 6, 9, 9, YELLOW)
    pen.px(W - 35, 8, 11, 5, YELLOW)
    pen.px(W - 32, 8, 2, 2, GOLD)
    pen.px(W - 28, 11, 2, 2, GOLD)
    for (const [sx, sy] of [[14, 7], [38, 14], [60, 5], [W - 60, 12], [W - 14, 20]]) pen.px(sx, sy, 1, 1, Math.sin(clock * 2 + sx) > -0.5 ? WHITE : GRAY)

    awake -= dt
    const up = awake > 0
    if (up) {
      pen.px(x - 9, FEET, 19, 1, INK)
      const jump = Math.abs(Math.sin(clock * 9)) * 4
      drawRabbit('gray', 'joy', x, FEET + 0.5 - jump, 1)
      pen.grid(x - 7, 6 - jump, BANG, { a: YELLOW })
    } else {
      pen.px(x - 15, FEET, 31, 1, INK)
      drawRabbit('gray', 'sleep', x + 7, FEET + 0.5 + breath, 1)
      if ((timer -= dt) < 0) { timer = 1.1; bits.push({ x: x + 18, y: 24, vx: 5, vy: -6, life: 2.2, shape: ZED, color: LILAC }) }
    }

    const t = clock % 13, far = W + 12, near = x + 30, head = x + 1.5, ground = FEET - 15
    if (up || t > 10.5) {
      flyAway = Math.min(1.6, flyAway + dt)
      perch = { x: perch.x + flyAway * 70 * dt * 6, y: perch.y - flyAway * 18 * dt * 6 }
    } else {
      flyAway = 0
      if (t < 4) perch = { x: far - (far - near) * (t / 4), y: ground - Math.abs(Math.sin(t * 6)) * 5 }
      else if (t < 4.7) { const n = (t - 4) / 0.7; perch = { x: near + (head - near) * n, y: ground + (14 - ground) * n - Math.sin(n * Math.PI) * 5 } }
      else perch = { x: head, y: 14 + breath }
    }
    if (perch.x < far + 20) bird(perch.x, perch.y, t < 5 && !up)
    moveBits(dt)
  }

  // ---- podium: a session finished today
  function podium(dt: number) {
    hall()
    cheer = 1
    crowd()
    if ((timer -= dt) < 0) { timer = 0.16; confetti(1) }
    awake -= dt
    ;([[2, -37, 0], [1, 0, 5], [3, 37, 0]] as const).forEach(([place, dx, step], i) => {
      const x = Math.round(W / 2 + dx - 16)
      const jump = Math.max(0, Math.sin(clock * 5 - i * 1.1)) * (place === 1 ? 5 : 4) * (awake > 0 ? 1.6 : 1)
      if (step) {
        pen.px(x + 2, FEET - 4, 28, 7, INK)
        pen.px(x + 3, FEET - 3, 26, 5, PURPLE)
      }
      pen.px(x + 4, FEET - step + 1, 24, 1, INK)
      pen.image(sprites[`place-${place}`], x, Math.round(FEET - 31 - step - jump), 32, 32)
    })
    moveBits(dt)
  }

  const draw = { rally, practice, sleep, podium }[scene]
  return {
    step(dt) {
      clock += dt
      draw(dt)
    },
    tap() {
      if (scene === 'rally') { smashNext = true; players[1].jump = 5; hearts(players[1].x) }
      else if (scene === 'practice') { hearts(solo.x); drill++; startDrill(5) }
      else if (scene === 'sleep') awake = 1.8
      else { awake = 1.5; confetti(36, W / 2) }
    },
    flight: () => flight,
  }
}

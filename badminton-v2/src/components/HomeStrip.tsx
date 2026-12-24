import { useEffect, useRef, useState } from 'react'
import type { NextSession } from '@/lib/nextSession'
import { localToday } from '@/lib/season'
import { dateTileParts, formatSessionTimeShort } from '@/lib/sessionStamp'
import { pickStripScene } from '@/lib/homeStrip/scene'
import { createStrip, type Strip } from '@/lib/homeStrip/strip'
import { H, WALL, type Sprites } from '@/lib/homeStrip/pen'
import type { StripSession } from '@/lib/homeStrip/signs'
import birdArt from '@/assets/pixel-icons/award-early-bird.png'
import tubeArt from '@/assets/pixel-icons/inventory.png'
import place1 from '@/assets/ranks/rank-1-gold.png'
import place2 from '@/assets/ranks/rank-2-silver.png'
import place3 from '@/assets/ranks/rank-3-bronze.png'

/** Rabbit and crowd frames: made from the Home icon by scripts/pixel-icons/home-strip. */
const FRAMES = import.meta.glob<string>('@/assets/home-strip/*.png', { eager: true, import: 'default' })
const ART: Record<string, string> = { bird: birdArt, tube: tubeArt, 'place-1': place1, 'place-2': place2, 'place-3': place3 }
for (const [path, url] of Object.entries(FRAMES)) ART[path.split('/').pop()!.replace('.png', '')] = url

let loaded: Promise<Sprites> | null = null
function loadSprites(): Promise<Sprites> {
  loaded ??= Promise.all(Object.entries(ART).map(async ([name, url]) => {
    const img = new Image()
    img.src = url
    await img.decode()
    return [name, img] as const
  })).then((pairs) => Object.fromEntries(pairs)).catch((e: unknown) => { loaded = null; throw e })
  return loaded
}

const FRAME_TIME = 1 / 30
/** With "reduce motion" the strip shows one picture: this many seconds into the scene. */
const STILL_AT = { practice: 1.1, rally: 1.1, podium: 1.3, sleep: 5.3 }
const ALT = {
  practice: 'The rabbit practices for your next session',
  rally: 'Two rabbits play badminton',
  podium: 'Three rabbits on the podium',
  sleep: 'The rabbit sleeps',
}

function signText(s: NextSession): StripSession {
  const parts = dateTileParts(s.date)
  return {
    venue: s.venue,
    sign: s.venues?.sign ?? 'generic',
    weekday: parts && new Date(`${s.date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long' }),
    day: parts && `${parts.month} ${parts.day}`,
    time: formatSessionTimeShort(s.time),
  }
}

/**
 * The animated strip on Home (owner, 2026-12-24): the rabbits act out the player's own sessions
 * (`lib/homeStrip/scene.ts` has the rules). A tap makes them do something.
 *
 * It stops while it is off the screen or the tab is hidden. With "reduce motion" it is one still picture.
 */
export function HomeStrip({ next, finishedToday }: { next: NextSession | null; finishedToday: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stripRef = useRef<Strip | null>(null)
  const [calm, setCalm] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const scene = pickStripScene(next, finishedToday, localToday())

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setCalm(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current, box = canvas?.parentElement, g = canvas?.getContext('2d')
    if (!canvas || !box || !g) return
    let sprites: Sprites | null = null
    let request = 0, last = 0, waiting = 0, seen = true, stopped = false
    const session = next && signText(next)

    const tick = (now: number) => {
      request = requestAnimationFrame(tick)
      waiting += Math.min(0.1, (now - last) / 1000)
      last = now
      if (waiting < FRAME_TIME) return
      stripRef.current?.step(Math.min(waiting, 2 * FRAME_TIME))
      waiting = 0
    }
    const run = () => {
      cancelAnimationFrame(request)
      if (!stripRef.current || calm || !seen || document.hidden) return
      last = performance.now()
      request = requestAnimationFrame(tick)
    }
    /** One unit is 2 px. A new width starts the scene again. */
    const build = () => {
      const units = Math.floor(box.clientWidth / 2)
      if (!sprites || units === 0 || (stripRef.current && canvas.width === units * 2)) return
      canvas.width = units * 2
      canvas.height = H * 2
      g.setTransform(2, 0, 0, 2, 0, 0)
      g.imageSmoothingEnabled = false
      const strip = createStrip(g, sprites, units, scene, session)
      stripRef.current = strip
      for (let t = 0; t < (calm ? STILL_AT[scene] : FRAME_TIME); t += FRAME_TIME) strip.step(FRAME_TIME)
      run()
    }

    const size = new ResizeObserver(build)
    size.observe(box)
    const view = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; run() })
    view.observe(box)
    document.addEventListener('visibilitychange', run)
    // If the pictures do not load, the strip stays a plain wall. It has no information that is not below it.
    loadSprites().then((s) => { if (!stopped) { sprites = s; build() } }).catch(() => {})
    return () => {
      stopped = true
      cancelAnimationFrame(request)
      size.disconnect()
      view.disconnect()
      document.removeEventListener('visibilitychange', run)
      stripRef.current = null
    }
  }, [scene, next, calm])

  const canvas = <canvas ref={canvasRef} aria-hidden="true" className="mx-auto block h-24 [image-rendering:pixelated]" />
  const look = 'block h-24 w-full overflow-hidden rounded-box'
  if (calm) return <div role="img" aria-label={ALT[scene]} className={look} style={{ background: WALL }}>{canvas}</div>
  return (
    <button
      type="button"
      onClick={() => stripRef.current?.tap()}
      aria-label={`${ALT[scene]}. Tap to play.`}
      className={`${look} cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`}
      style={{ background: WALL }}
    >
      {canvas}
    </button>
  )
}

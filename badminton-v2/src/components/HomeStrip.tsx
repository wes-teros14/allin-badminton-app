import { useMemo } from 'react'
import { StripCanvas } from '@/components/StripCanvas'
import type { NextSession } from '@/lib/nextSession'
import { localToday } from '@/lib/season'
import { dateTileParts, formatSessionTimeShort } from '@/lib/sessionStamp'
import { pickStripScene } from '@/lib/homeStrip/scene'
import type { StripSession } from '@/lib/homeStrip/signs'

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
 * (`lib/homeStrip/scene.ts` has the rules). `StripCanvas` draws it.
 */
export function HomeStrip({ next, finishedToday }: { next: NextSession | null; finishedToday: boolean }) {
  const session = useMemo(() => next && signText(next), [next])
  return <StripCanvas scene={pickStripScene(next, finishedToday, localToday())} session={session} />
}

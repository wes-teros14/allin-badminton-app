import { useState, useEffect } from 'react'
import { MatchupBand } from '@/components/MatchBoard'
import { useAuth } from '@/hooks/useAuth'
import { elapsedSecondsFromStartedAt, formatElapsed } from '@/utils/matchTiming'
import type { CourtSlot } from '@/lib/courts'
import type { CourtMatchDisplay } from '@/hooks/useCourtState'

/**
 * Every court in the session, one card each, whether or not the viewer is
 * playing on it.
 *
 * Shared by the match-schedule route and the session detail page. It lived
 * inside PlayerView while only one route used it; the session page linked from
 * a session card had no court overview at all, so a player who was mid-game saw
 * only the court chip on their own card, and once their game finished they saw
 * no court at all.
 *
 * A live court renders through `MatchupBand` — the same scoreboard card the All
 * matches board uses for "On court now" — so a court looks identical wherever it
 * appears, and the viewer's own game needs no separate card of its own. The
 * signed-in player's pair is tinted, so they find their own game at a glance.
 */
export function PlayerCourtTabs({
  courts,
  isLoading,
}: {
  courts: CourtSlot<CourtMatchDisplay>[]
  isLoading: boolean
}) {
  const { user } = useAuth()
  const viewerId = user?.id ?? null
  const [elapsedByCourt, setElapsedByCourt] = useState<Record<number, number>>({})

  useEffect(() => {
    function updateElapsed() {
      setElapsedByCourt(Object.fromEntries(
        courts.map((court) => [court.courtNumber, elapsedSecondsFromStartedAt(court.current?.startedAt ?? null) ?? 0]),
      ))
    }

    updateElapsed()
    const intervalId = setInterval(updateElapsed, 1000)
    return () => clearInterval(intervalId)
  }, [courts])

  if (isLoading) {
    return (
      <div className="space-y-2.5">
        {courts.map((court) => (
          <div key={court.courtNumber} className="h-[124px] rounded-box bg-muted animate-pulse motion-reduce:animate-none" />
        ))}
      </div>
    )
  }

  return (
    <section>
      <h2 className="mb-2 text-small font-semibold text-muted-foreground">On court</h2>
      {courts.map((court) => {
        if (court.current) {
          return (
            <MatchupBand
              key={court.courtNumber}
              match={{
                id: court.current.id,
                gameNumber: court.current.gameNumber,
                status: 'playing',
                courtNumber: court.courtNumber,
                startedAt: court.current.startedAt,
                outcome: null,
                team1: court.current.team1,
                team2: court.current.team2,
              }}
              elapsed={formatElapsed(elapsedByCourt[court.courtNumber] ?? 0)}
              viewerId={viewerId}
            />
          )
        }

        // An idle court still gets a card, so the session always reads as
        // "two courts" rather than silently shrinking to whatever is running.
        return (
          <div
            key={court.courtNumber}
            className="px-court mb-2.5 overflow-hidden rounded-box border border-border bg-card"
          >
            <div className="flex items-stretch gap-2.5 px-3.5 pb-[9px] pt-[11px] text-small">
              <span
                aria-hidden="true"
                className={`w-[3px] shrink-0 rounded-full pixel:hidden ${court.courtNumber === 2 ? 'bg-court2' : 'bg-primary-ink'} opacity-40`}
              />
              <span className="font-[650] text-foreground">{court.label}</span>
            </div>
            <p className="border-t border-border px-3.5 py-[11px] text-sm text-muted-foreground">
              {court.next ? (
                <>
                  Next in queue — <span className="font-semibold text-foreground tabular-nums">Game {court.next.gameNumber}</span>
                  {' · '}{court.next.t1p1} &amp; {court.next.t1p2} vs {court.next.t2p1} &amp; {court.next.t2p2}
                </>
              ) : (
                'No match on this court.'
              )}
            </p>
          </div>
        )
      })}
    </section>
  )
}

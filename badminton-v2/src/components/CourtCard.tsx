import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import type { CourtData } from '@/hooks/useCourtState'
import { elapsedSecondsFromStartedAt, formatElapsed } from '@/utils/matchTiming'
import { finishMatch, finishOutcomeFor, type SplitOutcome } from '@/lib/matchResults'
import { useAuth } from '@/hooks/useAuth'

interface Props {
  label: string
  data: CourtData
  sessionId: string | null
  isLoading: boolean
  refresh: () => void
  splitScoring: boolean
}

export function CourtCard({ label, data, sessionId, isLoading, refresh, splitScoring }: Props) {
  const { current } = data
  const { role } = useAuth()
  const isAdmin = role === 'admin' || role === 'moderator'
  const [confirmingFinish, setConfirmingFinish] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    setElapsed(elapsedSecondsFromStartedAt(current?.startedAt ?? null) ?? 0)
  }, [current?.startedAt])

  useEffect(() => {
    if (!current || confirmingFinish) return

    const intervalId = setInterval(() => {
      setElapsed(elapsedSecondsFromStartedAt(current.startedAt) ?? 0)
    }, 1000)

    return () => clearInterval(intervalId)
  }, [current, confirmingFinish])

  /**
   * Finish the game, record the result and start the queue head on this court — one database call
   * (finish_match, migration 103), so a dropped signal cannot leave half of it done. Tapping twice, or
   * two devices tapping at once, is safe: the second is told the game was already finished.
   */
  async function handleFinish(winningPairIndex: 1 | 2 | null, splitOutcome?: SplitOutcome) {
    if (!current || !sessionId || isSaving) return
    setIsSaving(true)

    try {
      const { data: result, error } = await finishMatch(current.id, finishOutcomeFor(winningPairIndex, splitOutcome))

      if (error || !result) {
        toast.error(`Could not finish the game — ${error?.message ?? 'no answer from the server'}`)
        return
      }

      // Another device finished it first. Benign, but say so: returning silently left the admin tapping a
      // winner and watching nothing happen.
      if (!result.finished) toast.info('That game was already finished')

      refresh()
    } finally {
      setIsSaving(false)
      setConfirmingFinish(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-full flex-col rounded-xl bg-card p-8 gap-6 animate-pulse short:p-4 short:gap-2">
        <div className="h-6 w-24 bg-muted rounded" />
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          <div className="h-28 w-28 bg-muted rounded-lg" />
          <div className="space-y-3 w-full max-w-xs">
            <div className="h-6 bg-muted rounded mx-auto w-3/4" />
            <div className="h-4 bg-muted rounded mx-auto w-1/4" />
            <div className="h-6 bg-muted rounded mx-auto w-3/4" />
          </div>
        </div>
        <div className="border-t border-border pt-4 space-y-2">
          <div className="h-3 w-16 bg-muted rounded" />
          <div className="h-4 w-56 bg-muted rounded" />
        </div>
        <div className="h-14 bg-muted rounded-lg" />
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col rounded-xl bg-card p-8 gap-5 short:p-4 short:gap-2">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-widest text-muted-foreground">
          {label.toUpperCase()}
        </h2>
        {current && (
          <div className="flex items-center gap-3">
            <span className="text-sm font-mono font-semibold text-gold-ink">
              {formatElapsed(elapsed)}
            </span>
            <span className="flex items-center gap-1.5 text-xs font-bold text-red-500 tracking-widest">
              <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
              LIVE
            </span>
          </div>
        )}
      </div>

      {/* Main content area */}
      {isAdmin && confirmingFinish && current ? (
        /* Who Won — takes over the full middle area */
        <div className="flex-1 flex flex-col items-center justify-center gap-4 short:gap-2 animate-[court-fade-in_0.3s_ease-out]">
          <p className="text-2xl short:text-lg font-bold uppercase tracking-widest text-gold-ink">Who won?</p>
          {splitScoring ? (
            <>
              <button
                onClick={() => handleFinish(null, '2-0-t1')}
                disabled={isSaving}
                className="w-full py-8 short:py-2 rounded-xl bg-primary/20 border border-primary/40 text-foreground text-2xl short:text-lg font-semibold hover:bg-primary/30 disabled:opacity-50 transition-colors"
              >
                {current.t1p1} &amp; {current.t1p2} won 2-0
              </button>
              <button
                onClick={() => handleFinish(null, '1-1')}
                disabled={isSaving}
                className="w-full py-8 short:py-2 rounded-xl bg-primary/20 border border-primary/40 text-foreground text-2xl short:text-lg font-semibold hover:bg-primary/30 disabled:opacity-50 transition-colors"
              >
                1-1 Draw
              </button>
              <button
                onClick={() => handleFinish(null, '2-0-t2')}
                disabled={isSaving}
                className="w-full py-8 short:py-2 rounded-xl bg-primary/20 border border-primary/40 text-foreground text-2xl short:text-lg font-semibold hover:bg-primary/30 disabled:opacity-50 transition-colors"
              >
                {current.t2p1} &amp; {current.t2p2} won 2-0
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => handleFinish(1)}
                disabled={isSaving}
                className="w-full py-8 short:py-2 rounded-xl bg-primary/20 border border-primary/40 text-foreground text-2xl short:text-lg font-semibold hover:bg-primary/30 disabled:opacity-50 transition-colors"
              >
                {current.t1p1} &amp; {current.t1p2}
              </button>
              <button
                onClick={() => handleFinish(2)}
                disabled={isSaving}
                className="w-full py-8 short:py-2 rounded-xl bg-primary/20 border border-primary/40 text-foreground text-2xl short:text-lg font-semibold hover:bg-primary/30 disabled:opacity-50 transition-colors"
              >
                {current.t2p1} &amp; {current.t2p2}
              </button>
            </>
          )}
          <button
            onClick={() => setConfirmingFinish(false)}
            disabled={isSaving}
            className="text-sm text-muted-foreground hover:text-foreground disabled:opacity-50 transition-colors touch:min-h-11 touch:px-6"
          >
            Cancel
          </button>
        </div>
      ) : (
        <>
          {/* Current game — key triggers fade-in on change */}
          <div
            key={current?.gameNumber ?? 'idle'}
            className="flex-1 flex flex-col items-center animate-[court-fade-in_0.4s_ease-out]"
          >
            {current ? (
              <>
                {/* Game number — large, anchored to top of content area */}
                <p className="game-hero whitespace-nowrap text-primary">Game {current.gameNumber}</p>

                {/* Names + finish button — tight group just below the number */}
                <div className="flex flex-col items-center gap-3 w-full mt-1">
                  <div className="text-center space-y-2 short:space-y-1">
                    <p className="text-4xl leading-tight font-medium short:text-3xl">{current.t1p1} &amp; {current.t1p2}</p>
                    <p className="text-sm uppercase tracking-widest text-muted-foreground">vs</p>
                    <p className="text-4xl leading-tight font-medium short:text-3xl">{current.t2p1} &amp; {current.t2p2}</p>
                  </div>

                  {isAdmin && (
                    <button
                      onClick={() => setConfirmingFinish(true)}
                      disabled={isSaving}
                      className="w-full py-4 short:py-2 rounded-lg bg-primary text-primary-foreground text-xl short:text-lg font-bold tracking-wide hover:bg-primary/90 disabled:opacity-50 transition-colors"
                    >
                      Finish
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center gap-2">
                <p className="game-hero text-muted-foreground/40" aria-hidden="true">&mdash;</p>
                <p className="text-muted-foreground text-lg">Waiting for next game</p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

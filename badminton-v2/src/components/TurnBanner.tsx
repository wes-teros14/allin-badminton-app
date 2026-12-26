/**
 * The "it's your turn" / "you play early" line above a player's schedule. Shared by the session page
 * (SessionPlayerDetailView) and the old schedule page (PlayerView), which used to carry two copies.
 * Drawn icons instead of 🏸 / 🏃 (2026-11-24 pattern ban).
 *
 * When the caller gives `courtNumber`, the banner names the court in large type on the right: that
 * number is what a player looks for while walking to the courts.
 */

import { Clock } from '@/components/icons'

export function TurnBanner({
  playing,
  courtNumber = null,
}: {
  playing: boolean
  /** The court of the viewer's live game. Null or left out: the banner does not name a court. */
  courtNumber?: number | null
}) {
  if (playing) {
    return (
      <div
        role="status"
        className="mx-4 mt-3 mb-1 flex items-center gap-3 rounded-box bg-primary px-3.5 py-3 text-primary-foreground"
      >
        <div className="min-w-0 flex-1">
          <b className="block text-lead font-[650]">It&apos;s your turn.</b>
          <span className="block text-small opacity-85">
            {courtNumber != null ? `Go to court ${courtNumber} now.` : 'Please head to the court now.'}
          </span>
        </div>
        {courtNumber != null && (
          <span aria-hidden="true" className="shrink-0 text-right leading-none">
            <span className="block text-cap font-medium opacity-85">Court</span>
            <span className="mt-0.5 block text-display font-[650] tabular-nums">{courtNumber}</span>
          </span>
        )}
      </div>
    )
  }

  return (
    <div
      role="status"
      className="mx-4 mt-3 mb-1 flex items-start gap-2.5 rounded-box bg-muted px-3.5 py-3 text-sm text-foreground"
    >
      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink" aria-hidden="true" />
      <span>You play one of the first games — arriving late may mean fewer games.</span>
    </div>
  )
}

/**
 * Everything on a Leaderboard tab that is not the ranked board itself: the season caption, the cards that
 * stand in for a board (between seasons, nobody qualifies yet, a failed load) and the waiting footer.
 * Look from the approved POC (temporary_files/season-reset-poc.html), drawn with the app's tokens.
 */

import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import type { BoardScope, Season } from '@/lib/season'
import { pendingLine, viewerProgress } from '@/lib/seasonCopy'

/**
 * The rule line over a board, one compact muted line: "**2027 season** · ranked by win rate · …", or for a
 * past season "**2026 season** · final · Mar 22 – Nov 15 · ranked by …". The rule stays on screen (no
 * Rules sheet): players read it to know why they are not on the board yet.
 */
export function SeasonCaption({ scope, range, rule }: { scope: BoardScope; range: string | null; rule: string }) {
  const name = <b className="font-semibold text-foreground">{scope.season.id} season</b>
  return (
    <p className="text-small text-muted-foreground text-pretty">
      {name}
      {!scope.isCurrent && <> · final{range !== null && <> · {range}</>}</>}
      {' · '}{rule}
    </p>
  )
}

/** "See the 2026 final standings". Rendered only when there is a past season to go to. */
function PastSeasonLink({ season, onShow }: { season: Season; onShow: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onShow(season.id)}
      className="mt-2 inline-flex min-h-11 items-center rounded-md text-body font-semibold text-primary-ink underline decoration-primary-ink/40 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      See the {season.id} final standings
    </button>
  )
}

/** A board's stand-in: a heading and a line on the page. No card, no icon on top (2026-11-24 pattern ban). */
function StateBlock({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="pt-2">
      <h2 className="text-lead font-semibold text-foreground text-balance">{title}</h2>
      {children}
    </div>
  )
}

/** In place of every board while the current season has no played session. */
export function BetweenSeasonsCard({
  line,
  pastSeason,
  onShowSeason,
}: {
  line: string
  pastSeason: Season | null
  onShowSeason: (id: string) => void
}) {
  return (
    <StateBlock title={line}>
      {pastSeason && <PastSeasonLink season={pastSeason} onShow={onShowSeason} />}
    </StateBlock>
  )
}

/** An empty board. Never a blank board. */
export function NobodyYetCard({
  title,
  note,
  progress,
  pastSeason,
  onShowSeason,
}: {
  title: string
  /** One line under the title, e.g. "Players appear after 3 sessions in the past 12 months." */
  note?: string
  /** The viewer's floor-window sessions against the floor, when the viewer is one of those waiting. */
  progress: { sessions: number; floor: number; unit: string } | null
  pastSeason: Season | null
  onShowSeason: (id: string) => void
}) {
  return (
    <StateBlock title={title}>
      {note && <p className="mt-1 text-body text-muted-foreground text-pretty">{note}</p>}
      {progress && (
        <>
          <div className="mt-3 mb-1 flex gap-1.5" aria-hidden="true">
            {Array.from({ length: progress.floor }).map((_, i) => (
              <i
                key={i}
                className={`block size-3 rounded-full border-[1.5px] border-primary-ink ${i < progress.sessions ? 'bg-primary-ink' : ''}`}
              />
            ))}
          </div>
          <p className="text-small text-muted-foreground">
            <b className="font-semibold text-foreground">{viewerProgress(progress.sessions, progress.floor)}</b> {progress.unit}
          </p>
        </>
      )}
      {pastSeason && <PastSeasonLink season={pastSeason} onShow={onShowSeason} />}
    </StateBlock>
  )
}

/** A failed read. Never rendered as an empty board. */
export function BoardError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="pt-2">
      <p className="text-lead font-semibold text-foreground">Couldn’t load this board</p>
      <Button variant="outline" onClick={onRetry} className="mt-3 min-h-11 px-5">
        Retry
      </Button>
    </div>
  )
}

/** "3 more players appear once they reach 3 sessions. You: 2 of 3" */
export function PendingFooter({
  pending,
  floor,
}: {
  pending: { waiting: number; viewerSessions: number | null } | null
  floor: number
}) {
  if (!pending || pending.waiting === 0) return null
  return (
    <p className="mt-3 text-small text-muted-foreground">
      {pendingLine(pending.waiting, floor)}
      {pending.viewerSessions !== null && (
        <> <b className="font-semibold text-foreground">{viewerProgress(pending.viewerSessions, floor)}</b></>
      )}
    </p>
  )
}

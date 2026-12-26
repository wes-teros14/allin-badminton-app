import type { ReactNode } from 'react'
import { Check } from '@/components/icons'
import { Avatar } from '@/components/Avatar'
import { PixelBlocks } from '@/components/PixelBlocks'
import { usePixel } from '@/lib/skin'
import type { MatchOutcome } from '@/lib/matchResults'
import type { PaymentState } from '@/lib/paymentState'

/**
 * The All Games board.
 *
 * Sorted by state, not by number: whatever is on court renders as a scoreboard
 * card, the next few as two-line rows with a hint, the rest as plain rows, and
 * everything played folds behind a disclosure with the winner recorded.
 * Twenty identical cards told you nothing about which one mattered.
 *
 * The zone headings change before the session starts. Nothing is "up next"
 * when nothing is running, and "first open court" would be false — no court
 * is open yet.
 */

export interface BoardPlayer {
  /** Profile id. Marks the viewer's own pair, and gives the rabbit in the pixel skin. */
  id?: string
  name: string
  avatarUrl: string | null
}

export interface BoardMatch {
  id: string
  gameNumber: number
  status: 'queued' | 'playing' | 'complete'
  courtNumber: number | null
  startedAt: string | null
  /** Null until the match is played. `draw` means one game each. */
  outcome: MatchOutcome | null
  team1: BoardPlayer[]
  team2: BoardPlayer[]
}

/**
 * How many games the in-play "Up next" zone previews. Before the session starts
 * the zone is sized by the session's court count instead — exactly the games
 * that go on at the opening whistle, no more.
 */
const UP_NEXT_PREVIEW = 3

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------

function pairNames(pair: BoardPlayer[]) {
  return pair.map((p) => p.name).join(' & ')
}

/** Section head: sentence case, 13 px, muted. The count sits on the right. */
function ZoneHeading({ label, count }: { label: string; count?: number }) {
  return (
    <div className="mb-2 flex items-baseline gap-2">
      <h2 className="text-small font-semibold text-muted-foreground">{label}</h2>
      {count != null && (
        <span className="ml-auto text-small font-semibold tabular-nums text-muted-foreground">{count}</span>
      )}
    </div>
  )
}

/** Two faces that overlap, as one pair. The ring cuts the second face from the first. */
function PairFaces({ pair, size = 26 }: { pair: BoardPlayer[]; size?: number }) {
  return (
    <span className="inline-flex shrink-0">
      {pair.map((p, i) => (
        <Avatar
          key={i}
          url={p.avatarUrl}
          name={p.name}
          size={size}
          playerId={p.id}
          className={`ring-2 ring-card pixel:ring-0 ${i > 0 ? '-ml-2 pixel:-ml-2.5' : ''}`}
        />
      ))}
    </span>
  )
}

/**
 * "Game N" in the scoreboard's top line. Shared by the live court card and the
 * personal card, so both name the game the same way.
 */
function GameNumber({ gameNumber }: { gameNumber: number }) {
  return <span className="tabular-nums text-muted-foreground">Game {gameNumber}</span>
}

/**
 * The scoreboard card: one container, a top line (court · game · time · status),
 * then one row per pair. Pairs are stacked, not side by side, so names get the
 * full width at 375 px. The 3 px mark tells the courts apart: court 1 purple,
 * court 2 teal.
 */
function Scoreboard({
  mark,
  top,
  pairs,
}: {
  mark: 'court1' | 'court2' | 'none'
  top: ReactNode
  pairs: Array<{ players: BoardPlayer[]; mine: boolean }>
}) {
  if (usePixel()) return <CourtFromAbove top={top} pairs={pairs} />
  return (
    <div className="mb-2.5 overflow-hidden rounded-box border border-border bg-card">
      <div className="flex items-stretch gap-2.5 px-3.5 pb-[9px] pt-[11px] text-small">
        {mark !== 'none' && (
          <span
            aria-hidden="true"
            className={`w-[3px] shrink-0 rounded-full ${mark === 'court2' ? 'bg-court2' : 'bg-primary-ink'}`}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">{top}</div>
      </div>
      {pairs.map(({ players, mine }, i) => (
        <div
          key={i}
          className={`flex items-center gap-2.5 border-t border-border px-3.5 py-[9px] text-body font-[550] ${
            mine ? 'text-primary-ink' : 'text-foreground'
          }`}
        >
          <PairFaces pair={players} />
          {/* Names wrap rather than truncate — nicknames run long. */}
          <span className="min-w-0 break-words">{pairNames(players)}</span>
          {mine && <span className="ml-auto shrink-0 text-cap font-medium text-muted-foreground">You</span>}
        </div>
      ))}
    </div>
  )
}

/**
 * The pixel skin's game card: the court from above, one pair on each side of the net. `px-court` turns the text colors around, so the
 * same top line stays readable on green. Your own pair has yellow names and the words "Your side".
 */
function CourtFromAbove({ top, pairs }: { top: ReactNode; pairs: Array<{ players: BoardPlayer[]; mine: boolean }> }) {
  return (
    <div className="px-court mb-3 p-3 text-small">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">{top}</div>
      <div className="px-lines relative grid grid-cols-2">
        {/* A pair stays together for a screen reader. The row is set by hand, so the middle line is straight when a name wraps. */}
        {pairs.map(({ players, mine }, side) => players.map((p, i) => (
          <div
            key={`${side}-${i}`}
            className={`flex min-w-0 flex-col items-center gap-1 px-2 py-2.5 text-center ${i > 0 ? 'px-half' : ''}`}
            style={{ gridColumn: side + 1, gridRow: i + 1 }}
          >
            <Avatar url={p.avatarUrl} name={p.name} playerId={p.id} pixelSize="pair" />
            <span className={`w-full break-words ${mine ? 'text-primary-ink' : ''}`}>
              <span className="sr-only">{i === 1 ? 'and ' : `${side === 1 ? 'versus ' : ''}${mine ? 'your side: ' : ''}`}</span>
              {p.name}
            </span>
          </div>
        )))}
        <span aria-hidden="true" className="px-net" />
      </div>
      {pairs.some((p) => p.mine) && (
        <div aria-hidden="true" className="mt-2 grid grid-cols-2 text-center text-primary-ink">
          {pairs.map(({ mine }, side) => <span key={side}>{mine ? 'Your side' : ''}</span>)}
        </div>
      )}
    </div>
  )
}

/** Court label, game, timer and "Live" for a game that is on court. */
function LiveTop({ courtNumber, gameNumber, elapsed }: { courtNumber: number | null; gameNumber: number; elapsed: string | null }) {
  return (
    <>
      {courtNumber != null && <span className="font-[650] text-foreground">Court {courtNumber}</span>}
      <GameNumber gameNumber={gameNumber} />
      <span className="ml-auto flex items-baseline gap-2.5">
        {elapsed && <span className="font-[550] tabular-nums text-muted-foreground">{elapsed}</span>}
        <span className="font-[650] text-live">Live</span>
      </span>
    </>
  )
}

function courtMark(courtNumber: number | null): 'court1' | 'court2' {
  return (courtNumber ?? 1) === 2 ? 'court2' : 'court1'
}

/** True when the signed-in player is one of this pair. */
function hasViewer(pair: BoardPlayer[], viewerId: string | null | undefined) {
  return viewerId != null && pair.some((p) => p.id === viewerId)
}

/** The live game as a scoreboard card. `viewerId` tints the viewer's own pair. */
export function MatchupBand({
  match,
  elapsed,
  viewerId,
}: {
  match: BoardMatch
  elapsed: string | null
  viewerId?: string | null
}) {
  return (
    <Scoreboard
      mark={courtMark(match.courtNumber)}
      top={<LiveTop courtNumber={match.courtNumber} gameNumber={match.gameNumber} elapsed={elapsed} />}
      pairs={[
        { players: match.team1, mine: hasViewer(match.team1, viewerId) },
        { players: match.team2, mine: hasViewer(match.team2, viewerId) },
      ]}
    />
  )
}

/** A ruled game row: number on the left, two lines of text, optional item on the right. */
function GameRow({
  gameNumber,
  children,
  trailing,
  className = '',
}: {
  gameNumber: number
  children: ReactNode
  trailing?: ReactNode
  className?: string
}) {
  return (
    <div className={`px-row flex items-center gap-3 border-b border-border py-[11px] text-sm ${className}`}>
      <span className="w-[26px] shrink-0 font-[550] tabular-nums text-muted-foreground">{gameNumber}</span>
      <div className="min-w-0 flex-1 leading-[1.35]">{children}</div>
      {trailing}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Payment
// ---------------------------------------------------------------------------

/**
 * Deliberately hands off to `/sessions/:id` rather than repeating the receipt
 * upload. One upload flow, one derivation — the same reasoning as
 * `src/lib/paymentState.ts`.
 */
export function PaymentBanner({
  paymentState,
  price,
  sessionId,
  yourGameCount,
  scheduleDrawn,
}: {
  paymentState: PaymentState
  price: number | null
  sessionId: string
  yourGameCount: number | null
  scheduleDrawn: boolean
}) {
  const amount = price != null ? `₱${price}` : null
  const buttonMotion = 'transition-[transform,background-color] duration-150 ease-out-quint active:scale-[0.97] motion-reduce:transform-none'

  if (paymentState === 'paid') {
    return (
      <p className="mt-3 flex items-center gap-1.5 text-small font-semibold text-success-ink">
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        Paid{amount ? <span className="tabular-nums">{` ${amount}`}</span> : ''}
      </p>
    )
  }

  if (paymentState === 'exempt') {
    // On the Settings "don't pay" list: one quiet line, nothing to act on.
    return <p className="mt-3 text-small text-muted-foreground">No fee for you</p>
  }

  if (paymentState === 'submitted') {
    return (
      <div className="mt-3 rounded-box border border-border bg-card p-3.5">
        <div className="flex items-baseline gap-2">
          <span className="text-small font-semibold text-gold-ink">Awaiting confirmation</span>
          {amount && <span className="ml-auto text-lead font-semibold tabular-nums">{amount}</span>}
        </div>
        <p className="mt-1.5 text-small leading-snug text-muted-foreground">
          Receipt received — nothing more to do until it&apos;s confirmed.
        </p>
        <a
          href={`/sessions/${sessionId}`}
          className={`mt-3 flex min-h-11 w-full items-center justify-center rounded-lg border border-border text-sm font-semibold text-foreground hover:bg-muted ${buttonMotion}`}
        >
          View my receipt
        </a>
      </div>
    )
  }

  return (
    <div className="mt-3 rounded-box border border-destructive/40 bg-card p-3.5">
      <div className="flex items-baseline gap-2">
        <span className="text-small font-semibold text-destructive">Unpaid</span>
        {amount && <span className="ml-auto text-lead font-semibold tabular-nums text-destructive">{amount}</span>}
      </div>
      <p className="mt-1.5 text-small leading-snug text-muted-foreground">
        {scheduleDrawn && yourGameCount != null && yourGameCount > 0
          ? `Your games are created and you're in ${yourGameCount} of them. `
          : ''}
        Send{amount ? ` ${amount}` : ''} via GCash, then upload the receipt so it can be confirmed.
      </p>
      <a
        href={`/sessions/${sessionId}`}
        className={`mt-3 flex min-h-11 w-full items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90 ${buttonMotion}`}
      >
        Pay &amp; upload receipt
      </a>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Header + empty state
// ---------------------------------------------------------------------------

const STATUS_LABEL: Record<string, string> = {
  setup: 'Setup',
  registration_open: 'Registration open',
  registration_closed: 'Registration closed',
  schedule_locked: 'Schedule locked',
  in_progress: 'In progress',
  complete: 'Complete',
}

/** Session progress bar plus its caption. Shared by the board header and the personal list. */
function ProgressBar({ played, total, right }: { played: number; total: number; right: ReactNode }) {
  const isPixel = usePixel()
  return (
    <>
      {isPixel ? (
        <PixelBlocks done={played} total={total} label={`${played} of ${total} games played`} />
      ) : (
        <div className="h-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out-quint motion-reduce:transition-none"
            style={{ width: `${Math.round((played / total) * 100)}%` }}
          />
        </div>
      )}
      <div className="mt-2 flex justify-between gap-3 text-small tabular-nums text-muted-foreground">
        <span>
          <span className="font-semibold text-foreground">{played}</span> of {total} played
        </span>
        {right}
      </div>
    </>
  )
}

export function BoardHeader({
  sessionName,
  sessionDate,
  sessionStatus,
  venue,
  played,
  total,
  liveCount,
}: {
  sessionName: string
  sessionDate: string | null
  sessionStatus: string | null
  venue: string | null
  played: number
  total: number
  liveCount: number
}) {
  const formattedDate = sessionDate
    ? new Date(`${sessionDate}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : null
  const statusLabel = sessionStatus ? STATUS_LABEL[sessionStatus] ?? sessionStatus : null
  const showMeter = total > 0
  const parts: ReactNode[] = []
  if (formattedDate) parts.push(<span key="d">{formattedDate}</span>)
  if (statusLabel) {
    parts.push(
      <span key="s" className={sessionStatus === 'in_progress' ? 'font-semibold text-live' : undefined}>
        {statusLabel}
      </span>,
    )
  }
  if (venue) parts.push(<span key="v">{venue}</span>)

  return (
    <>
      {/* The title row stays clear of the top-right corner: LiveIndicator is
          absolutely positioned there and its offline state is a full button. */}
      <h1 className="pr-24 text-display font-[650] leading-tight tracking-[-0.025em]">{sessionName || 'All Games'}</h1>
      {parts.length > 0 && (
        <p className="mt-1 text-small text-muted-foreground">
          {parts.map((part, i) => (
            <span key={i}>
              {i > 0 && ' · '}
              {part}
            </span>
          ))}
        </p>
      )}
      {showMeter && (
        <div className="mt-3.5">
          <ProgressBar
            played={played}
            total={total}
            right={
              <span>
                {liveCount > 0 ? (
                  <>
                    <span className="font-semibold text-foreground">{liveCount}</span> on court
                  </>
                ) : played === total ? 'finished' : 'not started'}
              </span>
            }
          />
        </div>
      )}
    </>
  )
}

/**
 * Before the matches are generated the list had nothing to render, so the page
 * was a header over blank space for two whole session statuses. The steps
 * double as an answer to "what happens next", which otherwise lives only in
 * the organiser's head.
 */
export function NoScheduleYet({
  paymentState, registered, registrationClosed,
}: {
  paymentState: PaymentState
  registered: boolean
  /**
   * Split from a single "Registration closes · matches created" step
   * (docs/visual/schedule-step-tracker-options.html, Option A) — that step
   * stayed unchecked even once registration had already closed, which the
   * session-card badge separately told the player. Now it gets its own
   * checkmark instead of silently absorbing two milestones.
   */
  registrationClosed: boolean
}) {
  const steps: Array<{ label: string; done: boolean }> = [
    { label: registered ? "You're registered" : 'Register for this session', done: registered },
    paymentState === 'exempt'
      ? { label: 'No payment needed', done: true }
      : { label: 'Payment confirmed', done: paymentState === 'paid' },
    { label: 'Registration closes', done: registrationClosed },
    { label: 'Matches created', done: false },
    { label: 'Session starts', done: false },
  ]

  return (
    <div className="mt-6">
      <h2 className="text-lead font-[650] tracking-[-0.01em]">Matches aren&apos;t created yet</h2>
      <p className="mt-1 max-w-[40ch] text-sm leading-relaxed text-muted-foreground">
        The schedule is generated once registration closes. Every game will show up here.
      </p>
      <ol className="px-list mt-3 border-t border-border">
        {steps.map((s, i) => (
          <li
            key={s.label}
            className={`flex items-center gap-3 border-b border-border py-2.5 text-sm ${s.done ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}
          >
            <span
              className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-cap font-semibold tabular-nums ${s.done ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
            >
              {s.done ? <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" /> : i + 1}
            </span>
            <span>{s.label}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/**
 * A schedule exists but no game has finished yet — Today's leaderboard and
 * the session-scoped Leaderboard tab both used to render one line of grey
 * text here, which on Today (plausibly opened mid-session) read as
 * abandoned rather than in progress. No step tracker: unlike
 * `NoScheduleYet`, there's no registration/payment step left to show once
 * games are already being played.
 */
export function NoResultsYet() {
  return (
    <div className="mt-6">
      <h2 className="text-lead font-[650] tracking-[-0.01em]">No results yet</h2>
      <p className="mt-1 max-w-[40ch] text-sm leading-relaxed text-muted-foreground">
        Scores show up here as soon as the first game finishes.
      </p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// The board
// ---------------------------------------------------------------------------

export function MatchBoard({
  matches,
  sessionStarted,
  courtCount,
  playerFiltered = false,
  elapsedByMatchId,
}: {
  matches: BoardMatch[]
  /** Before the session starts nothing is "next" and no court is open. */
  sessionStarted: boolean
  /** `sessions.court_count`. Decides how many games open the night. */
  courtCount: number
  /**
   * True when the list has been narrowed to one player. The zones then describe
   * that player's games rather than the session, so they are collapsed into a
   * single "Upcoming" list — see the comment on `grouped` below.
   */
  playerFiltered?: boolean
  elapsedByMatchId: Record<string, string>
}) {
  const live = matches.filter((m) => m.status === 'playing')
  const queued = matches.filter((m) => m.status === 'queued')
  const played = matches.filter((m) => m.status === 'complete')

  // Two courts means two games start together, so "Starts with" holds two — a
  // fixed three claimed a third game was on court when it was still waiting.
  const openingCount = Math.max(1, courtCount)
  const zoneSize = sessionStarted ? UP_NEXT_PREVIEW : openingCount

  // The zones rank games against the whole session's queue. Filtered to one
  // player they lie: that player's first two games are not "first on court"
  // unless they happen to be games 1 and 2 of the night. So a filtered list is
  // one flat "Upcoming" run, in queue order, with no position captions.
  const grouped = !playerFiltered
  const upNext = grouped ? queued.slice(0, zoneSize) : queued
  const later = grouped ? queued.slice(zoneSize) : []
  const allDone = played.length > 0 && queued.length === 0 && live.length === 0

  return (
    <>
      {live.length > 0 && (
        <section className="mt-6">
          <ZoneHeading label="On court now" />
          {live.map((m) => (
            <MatchupBand key={m.id} match={m} elapsed={elapsedByMatchId[m.id] ?? null} />
          ))}
        </section>
      )}

      {upNext.length > 0 && (
        <section className="mt-6">
          <ZoneHeading
            label={grouped ? (sessionStarted ? 'Up next' : 'Starts with') : 'Upcoming'}
            count={upNext.length}
          />
          <div className="px-list border-t border-border">
            {upNext.map((m, i) => (
              <GameRow key={m.id} gameNumber={m.gameNumber}>
                <div className="break-words">
                  {pairNames(m.team1)} <span className="text-muted-foreground">vs</span> {pairNames(m.team2)}
                </div>
                {grouped && (
                  <div className="break-words text-small text-muted-foreground">
                    {sessionStarted
                      ? i === 0 ? 'First open court' : `${i + 1} games away`
                      : 'First on court'}
                  </div>
                )}
              </GameRow>
            ))}
          </div>
        </section>
      )}

      {later.length > 0 && (
        <section className="mt-6">
          <ZoneHeading label="Later" count={later.length} />
          <div className="px-list border-t border-border">
            {later.map((m) => (
              <GameRow key={m.id} gameNumber={m.gameNumber}>
                <div className="break-words">{pairNames(m.team1)}</div>
                <div className="break-words text-muted-foreground">vs {pairNames(m.team2)}</div>
              </GameRow>
            ))}
          </div>
        </section>
      )}

      {played.length > 0 && (
        <details className="group mt-6" open={allDone}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-small font-semibold text-muted-foreground [&::-webkit-details-marker]:hidden">
            {allDone ? 'All results' : 'Played'}
            <span className="ml-auto tabular-nums">{played.length}</span>
          </summary>
          <div className="px-list border-t border-border">
            {[...played].reverse().map((m) => {
              // A draw has no winner to promote, so neither pair is set in bold
              // and neither is greyed out — they are drawn as equals, in queue order.
              const isDraw = m.outcome === 'draw'
              const leading = m.outcome === 'team2' ? m.team2 : m.team1
              const trailing = m.outcome === 'team2' ? m.team1 : m.team2
              const verb = m.outcome == null ? 'vs' : isDraw ? 'tied with' : 'beat'
              const hasWinner = m.outcome != null && !isDraw
              return (
                <GameRow key={m.id} gameNumber={m.gameNumber}>
                  <div className="break-words">
                    <span className={hasWinner ? 'font-semibold text-foreground' : 'text-foreground'}>
                      {pairNames(leading)}
                    </span>{' '}
                    <span className="text-muted-foreground">{verb}</span>{' '}
                    <span className={hasWinner ? 'text-muted-foreground' : 'text-foreground'}>
                      {pairNames(trailing)}
                    </span>
                  </div>
                </GameRow>
              )
            })}
          </div>
        </details>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Personal list (My Profile → session, and your own schedule page)
// ---------------------------------------------------------------------------

/**
 * The same treatment applied to a player's own five-or-so games rather than
 * all twenty.
 *
 * The board's zones are deliberately NOT reused here. Sorting five games into
 * "on court / up next / later" gains nothing and costs the one thing a personal
 * list has going for it — a predictable order you can read down. What carries
 * over is the weight: your live game is a scoreboard card, everything else
 * is a ruled row.
 */
export interface PersonalMatch {
  id: string
  gameNumber: number
  status: 'queued' | 'playing' | 'complete'
  courtNumber: number | null
  partnerNameSlug: string
  opp1NameSlug: string
  opp2NameSlug: string
  partnerAvatarUrl: string | null
  opp1AvatarUrl: string | null
  opp2AvatarUrl: string | null
  /** You, your partner, then the two opponents. */
  playerIds?: [string, string, string, string]
  outcome: 'won' | 'lost' | 'draw' | null
  won: boolean | null
}

function OutcomeChip({ outcome, won }: { outcome: PersonalMatch['outcome']; won: boolean | null }) {
  const base = 'w-[22px] shrink-0 text-right text-body font-semibold'
  if (outcome === 'draw') {
    return <span className={`${base} text-muted-foreground`} aria-label="Draw">D</span>
  }
  if (won === true) {
    return <span className={`${base} text-success-ink`} aria-label="Win">W</span>
  }
  if (won === false) {
    return <span className={`${base} text-destructive`} aria-label="Loss">L</span>
  }
  return (
    <span className={`${base} flex justify-end text-success-ink`} aria-label="Played">
      <Check className="h-4 w-4" aria-hidden="true" />
    </span>
  )
}

/**
 * Progress on a personal list.
 *
 * The bar tracks the *session*, not your own games, because that is the number
 * that moves without you — it is what tells you how near your next game is.
 * Your own count sits beside it as text.
 */
export function SessionProgress({
  sessionPlayed,
  sessionTotal,
  yourPlayed,
  yourTotal,
}: {
  sessionPlayed: number
  sessionTotal: number
  yourPlayed: number
  yourTotal: number
}) {
  if (sessionTotal === 0) return null
  return (
    <div className="mb-4">
      <ProgressBar
        played={sessionPlayed}
        total={sessionTotal}
        right={
          <span>
            You: <span className="font-semibold text-foreground">{yourPlayed}</span> of {yourTotal}
          </span>
        }
      />
    </div>
  )
}

export function PersonalGameCard({
  match,
  you,
  yourAvatarUrl,
  isNextUp,
  promote,
}: {
  match: PersonalMatch
  you: string
  yourAvatarUrl: string | null
  isNextUp: boolean
  /**
   * Render this one as the full card even though it is not live. The caller
   * sets it on the next game only when nothing is running, so the list always
   * has exactly one thing to look at first — and never two.
   */
  promote: boolean
}) {
  const isLive = match.status === 'playing'
  const isDone = match.status === 'complete'

  const mine: BoardPlayer[] = [
    { id: match.playerIds?.[0], name: you, avatarUrl: yourAvatarUrl },
    { id: match.playerIds?.[1], name: match.partnerNameSlug, avatarUrl: match.partnerAvatarUrl },
  ]
  const theirs: BoardPlayer[] = [
    { id: match.playerIds?.[2], name: match.opp1NameSlug, avatarUrl: match.opp1AvatarUrl },
    { id: match.playerIds?.[3], name: match.opp2NameSlug, avatarUrl: match.opp2AvatarUrl },
  ]

  // The card, for whatever the list should be looking at: a live game, or —
  // when nothing is running — the next one.
  if (isLive || promote) {
    return (
      <Scoreboard
        mark={isLive ? courtMark(match.courtNumber) : 'court1'}
        top={
          isLive ? (
            // No court number on a queued game — none is assigned until the
            // admin sends it on, so the top line says what is actually true.
            <LiveTop courtNumber={match.courtNumber} gameNumber={match.gameNumber} elapsed={null} />
          ) : (
            <>
              <span className="font-[650] text-primary-ink">Your next game</span>
              <GameNumber gameNumber={match.gameNumber} />
            </>
          )
        }
        pairs={[
          { players: mine, mine: true },
          { players: theirs, mine: false },
        ]}
      />
    )
  }

  // Everything else: a ruled row. Your pair on line 1, the opponents on line 2.
  return (
    <GameRow
      className="last:border-b-0"
      gameNumber={match.gameNumber}
      trailing={
        isDone ? (
          <OutcomeChip outcome={match.outcome} won={match.won} />
        ) : isNextUp ? (
          <span className="shrink-0 text-small font-semibold text-primary-ink">Next</span>
        ) : null
      }
    >
      <div className={`break-words ${isNextUp ? 'font-semibold' : ''} text-foreground`}>{pairNames(mine)}</div>
      <div className="break-words text-muted-foreground">vs {pairNames(theirs)}</div>
    </GameRow>
  )
}

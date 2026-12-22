/**
 * The sheet that tells a player their standing changed.
 *
 * It appears over whatever screen they are on, dims it, and waits: "See the
 * board" or "Close" (option B, temporary_files/celebration-card-close-options.html,
 * 2026-10-06). It used to leave by itself after 4.5s and hand over to an 8s
 * "View" toast — both easy to miss by looking away, so the owner asked for a card
 * that stays until it is answered. The card now carries the trip to the board
 * itself, and the toast is gone.
 *
 * A podium and a non-podium card are the same card. Same size, same animation,
 * same confetti, same time on screen — the only difference is the icon. That is
 * a product decision, made deliberately: the celebration is for
 * the achievement the player actually had, not a ranking of whose achievement
 * counted for more.
 *
 * By the same decision a *drop* is drawn identically, confetti included. The app
 * reports movement and does not editorialise about its direction. The single
 * concession is punctuation — "Down 2 places" carries no exclamation mark.
 */

import { useEffect, useRef, useState } from 'react'
import { ConfettiBurst } from '@/components/ConfettiBurst'
import { RankDisc } from '@/components/RankDisc'
import { PODIUM_PLACES, type NewPlacing } from '@/lib/podiumCelebration'
import { cardHeadline, ordinal } from '@/lib/celebrationLabels'

/** Matches the length of the animate-celebration-out keyframes (index.css). */
const LEAVE_MS = 240

/** What the player answered the card with. */
export type CelebrationChoice = 'board' | 'close'

/**
 * Whether this card wears a medal — decided by where the player now stands, not by
 * what kind of news it is.
 *
 * The distinction only bites for a drop. A climb or a first appearance can never
 * land inside the top 3, because the podium branch of the rule claims those
 * first. But a player who slips from 2nd to 3rd still holds bronze, and showing
 * them a bunny would be telling them they had lost a medal they still have.
 */
const showsMedal = (p: NewPlacing) => p.rank <= PODIUM_PLACES

/**
 * The medal disc (RankDisc, the same disc as every board) or, below the podium, the bunny.
 * Both get the same box, so a disc and the bunny never end up at different sizes in one row.
 */
function Icon({ placing, big }: { placing: NewPlacing; big: boolean }) {
  if (showsMedal(placing)) return <RankDisc rank={placing.rank} size={big ? 'lg' : 'sm'} />
  return <img src="/bunny-thumbsup.png" alt="" className="w-auto shrink-0 object-contain" style={{ height: big ? 52 : 24 }} />
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/**
 * A bottom sheet with the player's OWN placing only (owner decision 8, 2026-12-21: no top 3). It rises on the
 * drawer curve in 320 ms with no overshoot. It is not the shared BottomSheet: this one must not close on a tap
 * on the dimmed page, and it focuses "See the board" when it opens.
 */
export function CelebrationCard({
  achievements,
  boardLabel,
  onDone,
}: {
  achievements: NewPlacing[]
  /** Human name for a board key, e.g. "Individual" or "Good Sport". */
  boardLabel: (placing: NewPlacing) => { title: string; detail: string }
  onDone: (choice: CelebrationChoice) => void
}) {
  const [leaving, setLeaving] = useState(false)
  const reduced = prefersReducedMotion()
  const primaryRef = useRef<HTMLButtonElement>(null)
  const leaveTimer = useRef<number | undefined>(undefined)

  const best = achievements[0]
  const several = achievements.length > 1

  function answer(choice: CelebrationChoice) {
    if (leaving) return
    setLeaving(true)
    leaveTimer.current = window.setTimeout(() => onDone(choice), reduced ? 0 : LEAVE_MS)
  }
  // Held in a ref so the Escape listener below never calls a stale answer().
  const answerRef = useRef(answer)
  answerRef.current = answer

  useEffect(() => {
    // Focus the main action so a keyboard or screen-reader user lands on it.
    primaryRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') answerRef.current('close') }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); window.clearTimeout(leaveTimer.current) }
  }, [])

  if (!best) return null

  const button = 'min-h-11 rounded-lg px-3 text-sm font-semibold transition-transform duration-150 ease-out-quint active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transform-none'

  return (
    <>
      {/* Dims and blocks the page: the sheet waits for an answer, and a tap meant
          for the screen behind must not land there instead. Not a close target —
          the buttons (and Escape) are the only way out, so nobody dismisses it by accident. */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-[59] bg-black/45 ${reduced ? '' : 'transition-opacity duration-200'} ${leaving ? 'opacity-0' : 'opacity-100'}`}
      />
      {!reduced && <ConfettiBurst />}

      <div
        role="dialog"
        aria-modal="true"
        aria-label={several ? `${achievements.length} to celebrate` : cardHeadline(best)}
        className={`fixed inset-x-0 bottom-0 z-[61] mx-auto max-h-[88dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-box border-t border-border bg-card px-5 pt-2.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] ${
          reduced ? '' : leaving ? 'animate-celebration-out' : 'animate-celebration-in'
        } motion-reduce:animate-none`}
      >
        <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-border" aria-hidden="true" />

        {several ? (
          <>
            <p className="text-title font-[650] tracking-[-0.02em]">{achievements.length} to celebrate!</p>
            <ul className="mt-3 divide-y divide-border border-y border-border">
              {achievements.map((a, i) => (
                <li key={i} className="flex min-h-11 items-center gap-3 py-2">
                  <span className="flex w-7 shrink-0 justify-center"><Icon placing={a} big={false} /></span>
                  <span className="min-w-0 flex-1 break-words text-body font-medium">{boardLabel(a).title}</span>
                  <span className="shrink-0 text-small font-semibold text-muted-foreground tabular-nums">{ordinal(a.rank)}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="flex items-center gap-4">
            <span className="grid h-[52px] w-[52px] shrink-0 place-items-center"><Icon placing={best} big /></span>
            <div className="min-w-0">
              <p className="text-title font-[650] tracking-[-0.02em]">{cardHeadline(best)}</p>
              <p className="mt-0.5 text-small text-muted-foreground">{boardLabel(best).detail}</p>
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => answer('close')} className={`${button} bg-secondary text-foreground hover:bg-muted`}>
            Close
          </button>
          <button
            ref={primaryRef}
            type="button"
            onClick={() => answer('board')}
            className={`${button} bg-primary text-primary-foreground hover:bg-primary/90`}
          >
            See the board
          </button>
        </div>
      </div>
    </>
  )
}

export default CelebrationCard

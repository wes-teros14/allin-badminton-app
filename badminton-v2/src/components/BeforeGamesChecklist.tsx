import type { ReactNode } from 'react'
import { Check } from '@/components/icons'
import type { PaymentState } from '@/lib/paymentState'

export type StepTone = 'done' | 'muted' | 'owed' | 'waiting'

export interface BeforeGamesStep {
  key: 'register' | 'payment' | 'close' | 'games' | 'start'
  title: string
  /** The status line under the title. */
  detail: string
  done: boolean
  tone: StepTone
}

/**
 * The five steps before a player's games exist, in order. Replaces the session page's old "Matches aren't
 * created yet" paragraph + list (redesign 2026-12-21): each step now says where it stands, and the payment
 * step says what is owed. "Games created" and "Session starts" are never done here: once games exist, the
 * schedule replaces this list.
 */
export function beforeGamesSteps({
  registered,
  paymentState,
  registrationClosed,
  startsLabel,
  openPlay = false,
}: {
  registered: boolean
  paymentState: PaymentState
  registrationClosed: boolean
  /** "Sun, Nov 29 · 6:00 PM", or null when the session has no date. */
  startsLabel: string | null
  /** Open play has no match schedule, so there is no "Games created" step. */
  openPlay?: boolean
}): BeforeGamesStep[] {
  const payment: BeforeGamesStep = !registered
    ? { key: 'payment', title: 'Payment', detail: 'After you register', done: false, tone: 'muted' }
    : paymentState === 'exempt'
    ? { key: 'payment', title: 'No payment needed', detail: 'Done', done: true, tone: 'done' }
    : paymentState === 'paid'
    ? { key: 'payment', title: 'Payment', detail: 'Paid', done: true, tone: 'done' }
    : paymentState === 'submitted'
    ? { key: 'payment', title: 'Payment', detail: 'Receipt submitted — awaiting confirmation', done: false, tone: 'waiting' }
    : { key: 'payment', title: 'Payment', detail: 'Unpaid', done: false, tone: 'owed' }

  return [
    registered
      ? { key: 'register', title: "You're registered", detail: 'Done', done: true, tone: 'done' }
      : { key: 'register', title: 'Register for this session', detail: 'Not yet', done: false, tone: 'muted' },
    payment,
    { key: 'close', title: 'Registration closes', detail: registrationClosed ? 'Done' : 'Not yet', done: registrationClosed, tone: registrationClosed ? 'done' : 'muted' },
    ...(openPlay ? [] : [{ key: 'games', title: 'Games created', detail: 'After the admin makes the schedule', done: false, tone: 'muted' } as const]),
    { key: 'start', title: 'Session starts', detail: startsLabel ?? 'Date not set', done: false, tone: 'muted' },
  ]
}

/** The step the player is on: the first one not done. Steps 4 and 5 are never done, so this is always found. */
export function currentStepIndex(steps: BeforeGamesStep[]): number {
  const i = steps.findIndex((s) => !s.done)
  return i === -1 ? steps.length - 1 : i
}

const DETAIL_TONE: Record<StepTone, string> = {
  done: 'text-muted-foreground',
  muted: 'text-muted-foreground',
  owed: 'font-medium text-destructive',
  waiting: 'font-medium text-gold-ink',
}

/**
 * Step bar ("Step 2 of 5 · Payment") and one ruled row per step. `paymentAction` renders under the payment
 * row: the GCash details and the receipt button, which opens the existing ReceiptUploadDialog.
 */
export function BeforeGamesChecklist({
  steps,
  paymentAction,
}: {
  steps: BeforeGamesStep[]
  paymentAction?: ReactNode
}) {
  const current = currentStepIndex(steps)
  return (
    <section aria-labelledby="before-games-heading" className="mt-2">
      <h2 id="before-games-heading" className="px-5 pb-2 pt-3 text-small font-semibold text-muted-foreground">Before games</h2>
      <div className="px-5">
        <div className="grid auto-cols-fr grid-flow-col gap-[3px]" aria-hidden="true">
          {steps.map((s, i) => (
            <i key={s.key} className={`h-1 rounded-sm ${s.done ? 'bg-primary-ink' : i === current ? 'bg-primary-ink/40' : 'bg-muted'}`} />
          ))}
        </div>
        <p className="mt-2 text-small text-muted-foreground tabular-nums">
          <b className="font-semibold text-foreground">Step {current + 1} of {steps.length}</b> · {steps[current].title}
        </p>
      </div>

      <ol className="px-list px-bleed mt-3 divide-y divide-border border-y border-border">
        {steps.map((s, i) => (
          <li key={s.key} className="flex items-start gap-3.5 px-5 py-3">
            <span
              className={`mt-0.5 grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full text-cap font-semibold tabular-nums ${
                s.done
                  ? 'bg-primary text-primary-foreground'
                  : i === current
                  ? 'border-[1.5px] border-primary-ink text-primary-ink'
                  : 'border-[1.5px] border-border text-muted-foreground'
              }`}
            >
              {s.done ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" /> : i + 1}
              <span className="sr-only">{s.done ? ' done' : i === current ? ' current step' : ''}</span>
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-body font-semibold ${s.done || i === current ? 'text-foreground' : 'text-muted-foreground'}`}>{s.title}</p>
              <p className={`mt-0.5 text-small ${DETAIL_TONE[s.tone]}`}>{s.detail}</p>
              {s.key === 'payment' && paymentAction}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

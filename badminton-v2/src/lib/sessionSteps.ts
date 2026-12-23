/** The stages on the admin session page. "Closed" is a display step, not a status: it lights when closed_at is set. */
const STEPS = [
  { status: 'setup', label: 'Setup' },
  { status: 'registration_open', label: 'Registration open' },
  { status: 'registration_closed', label: 'Registration closed' },
  { status: 'schedule_locked', label: 'Schedule locked' },
  { status: 'in_progress', label: 'Live' },
  { status: 'complete', label: 'Finished' },
  { status: 'closed', label: 'Closed' },
] as const

/** The step labels and the current step. An open play session has no "Schedule locked" step. */
export function sessionSteps(
  { status, closedAt, openPlay }: { status: string; closedAt: string | null; openPlay: boolean },
): { labels: string[]; current: number } {
  const steps = openPlay ? STEPS.filter((s) => s.status !== 'schedule_locked') : STEPS
  const at = status === 'complete' && closedAt ? 'closed' : status
  return { labels: steps.map((s) => s.label), current: Math.max(0, steps.findIndex((s) => s.status === at)) }
}

/** Open play can change only while no game can exist: before the schedule is locked or the session starts. */
export function canChangeOpenPlay(status: string): boolean {
  return status === 'setup' || status === 'registration_open' || status === 'registration_closed'
}

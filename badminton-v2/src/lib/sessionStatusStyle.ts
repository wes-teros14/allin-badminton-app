/**
 * Session status as coloured text, matching the player Sessions card (MySessionsView), so admin
 * and player views agree on what each status looks like. Was a filled pill until the 2026-11-24 pattern
 * ban; the white-on-red "Playing" pill measured 3.7:1 and the schedule-locked yellow was a hard-coded
 * #FFB200 that vanished in the light theme.
 */
const STATUS_STYLE: Record<string, { text: string }> = {
  setup: { text: 'text-muted-foreground' },
  registration_open: { text: 'text-primary-ink' },
  registration_closed: { text: 'text-muted-foreground' },
  schedule_locked: { text: 'text-gold-ink' },
  in_progress: { text: 'text-destructive' },
  complete: { text: 'text-muted-foreground' },
}

const DEFAULT_STYLE = { text: 'text-muted-foreground' }

export function sessionStatusStyle(status: string): { text: string } {
  return STATUS_STYLE[status] ?? DEFAULT_STYLE
}

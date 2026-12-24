/**
 * The "Add to Google Calendar" link of a session (owner, 2026-12-24). It opens Google Calendar with the event filled
 * in and the player saves it. Google does not change that event later: a changed session needs a new tap.
 */
export interface CalendarSession {
  id: string
  name: string
  /** YYYY-MM-DD */
  date: string
  /** "18:00" or "18:00:00", Manila time. */
  time: string | null
  /** Hours, as typed by the admin. */
  duration: string | null
  venue: string | null
}

/** Google needs an end time. This is used when the admin did not set a duration. */
const DEFAULT_HOURS = 2

const compact = (iso: string) => iso.replace(/[-:]/g, '')

export function googleCalendarUrl(session: CalendarSession, origin: string): string {
  // Manila wall-clock time, computed as if it were UTC, so the time zone of the device cannot change it.
  const start = new Date(`${session.date}T${session.time?.slice(0, 5) ?? '00:00'}:00Z`)
  const hours = Number(session.duration)
  const minutes = (Number.isFinite(hours) && hours > 0 ? hours : DEFAULT_HOURS) * 60
  const dates = session.time
    ? [start, new Date(start.getTime() + minutes * 60_000)].map((d) => compact(d.toISOString().slice(0, 19)))
    // No start time: an all-day event. Google wants the next day as its end.
    : [start, new Date(start.getTime() + 86_400_000)].map((d) => compact(d.toISOString().slice(0, 10)))
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE',
    text: `Badminton: ${session.name}`,
    dates: dates.join('/'),
    ctz: 'Asia/Manila',
    ...(session.venue ? { location: session.venue } : {}),
    details: `Session page: ${origin}/sessions/${session.id}`,
  })}`
}

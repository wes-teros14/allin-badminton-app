import { useEffect, useState } from 'react'
import { CalendarPlus } from '@/components/icons'
import { supabase } from '@/lib/supabase'
import { googleCalendarUrl, type CalendarSession } from '@/lib/calendarLink'

/**
 * "Add to Google Calendar" on the "You're registered!" page (owner, 2026-12-24: this page only). It is an extra, so a
 * failed read shows nothing: the registration itself is done.
 */
export function AddToCalendar({ sessionId }: { sessionId: string }) {
  const [session, setSession] = useState<CalendarSession | null>(null)

  useEffect(() => {
    let live = true
    supabase.from('sessions').select('id, name, date, time, duration, venue').eq('id', sessionId).maybeSingle()
      .then(({ data, error }) => {
        if (error) console.error('[AddToCalendar] session not loaded:', error.message)
        if (live) setSession(data)
      })
    return () => { live = false }
  }, [sessionId])

  if (!session) return null
  return (
    <div>
      <a
        href={googleCalendarUrl(session, window.location.origin)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-body font-semibold text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CalendarPlus className="h-[18px] w-[18px] text-primary-ink" aria-hidden="true" />
        Add to Google Calendar
      </a>
      <p className="mt-1.5 text-small text-muted-foreground">If the session changes, your calendar does not update.</p>
    </div>
  )
}

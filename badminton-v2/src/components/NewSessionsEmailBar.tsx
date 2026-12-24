import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'
import { emailsAvailable, pingEmails } from '@/lib/emails'

/** A second tap this soon after the first is a double tap, not an answer. */
const DOUBLE_TAP_MS = 600
const CONFIRM_MS = 5000

/**
 * "2 new sessions" and one button on Admin (owner, 2026-12-24): open all new sessions first, then tap once, and each
 * player gets one email that lists them. It shows only while there is an open session that players got no email
 * about. Two taps, like Start Session, because the email goes to every active player.
 */
export function NewSessionsEmailBar({ refreshKey }: {
  /** Changes when the session list is read again. */
  refreshKey: unknown
}) {
  const [names, setNames] = useState<string[]>([])
  const [confirming, setConfirming] = useState(false)
  const [sending, setSending] = useState(false)
  const firstTapRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('unannounced_sessions')
    // The daily run also announces these sessions, so a failed read hides the bar and does not stop the page.
    if (error) console.error('[NewSessionsEmailBar] not loaded:', error.message)
    else setNames((data ?? []).map((s) => s.name))
  }, [])

  useEffect(() => { if (emailsAvailable) void load() }, [load, refreshKey])
  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current) }, [])

  async function handleTap() {
    if (!confirming) {
      firstTapRef.current = performance.now()
      setConfirming(true)
      timerRef.current = setTimeout(() => setConfirming(false), CONFIRM_MS)
      return
    }
    if (performance.now() - firstTapRef.current < DOUBLE_TAP_MS) return
    if (timerRef.current) clearTimeout(timerRef.current)
    setConfirming(false)
    setSending(true)
    const { data: count, error } = await supabase.rpc('email_new_sessions')
    if (error) toast.error(`Emails not sent: ${error.message}`)
    else {
      void pingEmails()
      toast.success(count ? `${count} players get one email.` : 'These sessions were already sent.')
    }
    await load()
    setSending(false)
  }

  if (names.length === 0) return null
  return (
    <section aria-labelledby="new-sessions-heading" className="border-t border-border px-5 py-3.5">
      <h2 id="new-sessions-heading" className="text-body font-semibold">
        {names.length === 1 ? '1 new session' : `${names.length} new sessions`}
      </h2>
      <p className="mt-0.5 break-words text-small text-muted-foreground">{names.join(', ')}</p>
      <Button
        variant={confirming ? 'destructive' : 'outline'}
        onClick={() => void handleTap()}
        disabled={sending}
        className="mt-2.5 h-11 px-4 text-body font-semibold"
      >
        {sending ? 'Sending…' : confirming ? 'Confirm email? (tap again)' : 'Email players'}
      </Button>
    </section>
  )
}

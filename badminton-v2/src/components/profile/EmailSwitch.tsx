import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { TwoPartSwitch } from '@/components/TwoPartSwitch'
import { fetchEmailsEnabled, saveEmailsEnabled } from '@/lib/emails'

const OPTIONS = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
] as const

/** Emails on or off, on My Profile. It saves on tap. If a save fails, the switch goes back and says so. */
export function EmailSwitch({ userId }: { userId: string }) {
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => {
    let live = true
    fetchEmailsEnabled(userId).then(
      (value) => { if (live) { setEnabled(value); setFailed(false) } },
      () => { if (live) setFailed(true) },
    )
    return () => { live = false }
  }, [userId])
  useEffect(() => load(), [load])

  async function change(next: boolean) {
    if (next === enabled) return
    const before = enabled
    setEnabled(next)
    setSaving(true)
    const error = await saveEmailsEnabled(userId, next)
    setSaving(false)
    if (error) {
      setEnabled(before)
      toast.error(`Not saved: ${error}`)
    }
  }

  if (failed) {
    return (
      <button type="button" onClick={load} className="min-h-11 shrink-0 text-small font-semibold text-destructive">
        Could not load. Try again
      </button>
    )
  }
  return (
    <TwoPartSwitch
      label="Emails"
      options={OPTIONS}
      value={enabled === null ? null : enabled ? 'on' : 'off'}
      onChange={(v) => void change(v === 'on')}
      disabled={enabled === null || saving}
    />
  )
}

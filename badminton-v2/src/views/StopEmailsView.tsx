import { useEffect, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { callStopLink, type StopLinkResult } from '@/lib/emails'

function Panel({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="app-pattern mx-auto max-w-sm px-5 pt-10">
      <h1 className="text-title font-[650] tracking-[-0.02em]">{title}</h1>
      {children && <div className="mt-3 space-y-4 text-body">{children}</div>}
    </main>
  )
}

/**
 * The page behind "Stop these emails" in every email. It needs no sign-in: the token in the link is the permission.
 * The page load only reads the switch, because mail scanners open links; the button changes it.
 */
export function StopEmailsView() {
  const token = useSearchParams()[0].get('token') ?? ''
  const [result, setResult] = useState<StopLinkResult | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)

  useEffect(() => {
    let live = true
    callStopLink(token).then((r) => { if (live) setResult(r) })
    return () => { live = false }
  }, [token])

  async function change(enabled: boolean) {
    setSaving(true)
    const r = await callStopLink(token, enabled)
    setSaving(false)
    setSaveFailed(r.kind !== 'ok')
    if (r.kind === 'ok') setResult(r)
  }

  if (result === null) return <Panel title="Emails"><p className="text-muted-foreground">Loading…</p></Panel>
  if (result.kind === 'invalid') {
    return (
      <Panel title="This link does not work">
        <p>Open the link from the email again, or turn emails off on your Profile page.</p>
      </Panel>
    )
  }
  if (result.kind === 'error') {
    return (
      <Panel title="Could not load this page">
        <p>Your emails did not change. Check your connection and try again.</p>
        <Button className="h-11 px-5 text-body" onClick={() => { setResult(null); void callStopLink(token).then(setResult) }}>Try again</Button>
      </Panel>
    )
  }

  const { enabled, email } = result.state
  return (
    <Panel title={enabled ? 'Stop all emails?' : 'Emails are off'}>
      {enabled ? (
        <>
          <p>You will not get emails about sessions or payments. You still see them in the app.</p>
          <Button className="h-11 px-5 text-body" disabled={saving} onClick={() => void change(false)}>
            {saving ? 'Saving…' : 'Stop all emails'}
          </Button>
        </>
      ) : (
        <>
          <p className="break-words">{email ?? 'You'} will not get more emails. You can also change this on your Profile page.</p>
          <Button variant="outline" className="h-11 px-5 text-body" disabled={saving} onClick={() => void change(true)}>
            {saving ? 'Saving…' : 'Turn emails on again'}
          </Button>
        </>
      )}
      {saveFailed && <p role="alert" className="text-destructive">Not saved. Try again.</p>}
    </Panel>
  )
}

export default StopEmailsView

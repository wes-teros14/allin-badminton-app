/**
 * Sends one email through the Resend HTTP API (https://resend.com/docs/api-reference/emails/send-email).
 *
 * The queue row id is the idempotency key, so a retry within 24 hours after a lost answer cannot send a second copy.
 */
export type OutgoingEmail = { id: string; to: string; subject: string; html: string; text: string; stopApiUrl: string }
/** `quota`: the free plan's limit is reached, so stop this run. `failed`: try this email again later. */
export type SendResult = { status: 'sent' } | { status: 'quota'; error: string } | { status: 'failed'; error: string }

export function createResendSender(cfg: { apiKey: string; from: string; fetch?: typeof fetch }) {
  const doFetch = cfg.fetch ?? fetch
  return async (mail: OutgoingEmail): Promise<SendResult> => {
    let res: Response
    try {
      res = await doFetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `email-queue/${mail.id}`,
        },
        body: JSON.stringify({
          from: cfg.from,
          to: [mail.to],
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          // Gmail and others show their own "Unsubscribe" button from these two (RFC 8058).
          headers: { 'List-Unsubscribe': `<${mail.stopApiUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        }),
        signal: AbortSignal.timeout(20_000),
      })
    } catch (error) {
      return { status: 'failed', error: String(error) }
    }
    if (res.ok) return { status: 'sent' }
    const body = (await res.json().catch(() => null)) as { name?: string; message?: string } | null
    const error = `${res.status} ${body?.name ?? ''} ${body?.message ?? ''}`.trim().slice(0, 300)
    if (body?.name === 'daily_quota_exceeded' || body?.name === 'monthly_quota_exceeded') return { status: 'quota', error }
    // Resend already accepted this queue row; only its text changed since then (for example, a new fee).
    if (body?.name === 'invalid_idempotent_request') return { status: 'sent' }
    return { status: 'failed', error }
  }
}

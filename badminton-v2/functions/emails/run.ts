/** One pass of the `emails` Function: fill the queue (daily run only), then send what waits in it. */
import { decide, type EmailKind, type Links } from './content'
import { ALL_KINDS, EVENT_KINDS, type EmailDb, type QueueRow } from './db'
import type { OutgoingEmail, SendResult } from './resend'

export type RunDeps = {
  db: EmailDb
  send: (mail: OutgoingEmail) => Promise<SendResult>
  /** Today in Manila, YYYY-MM-DD. */
  today: () => string
  /** Sessions before this date never appear in a payment email. */
  startDate: string
  linksFor: (userId: string) => Links & { stopApiUrl: string }
  /** Test mode: only these addresses get email. `null` = live, everybody. */
  onlyTo: ReadonlySet<string> | null
  /** Waits between two sends. Resend permits 10 requests each second. */
  pause: () => Promise<void>
}
export type RunResult = { queued: number; sent: number; skipped: number; failed: number; limitReached: boolean }

export async function runEmails(deps: RunDeps, mode: 'daily' | 'events'): Promise<RunResult> {
  const { db } = deps
  const result: RunResult = { queued: 0, sent: 0, skipped: 0, failed: 0, limitReached: false }
  if (mode === 'daily') {
    const today = deps.today()
    await db.clean()
    await db.openDueRegistrations()
    result.queued += await db.queueReminders(today)
    result.queued += await db.queuePaymentDue(today, deps.startDate)
    result.queued += await db.queueNewSessions(today)
  }

  const kinds: EmailKind[] = mode === 'daily' ? ALL_KINDS : EVENT_KINDS
  for (let row = await db.claim(kinds); row; row = await db.claim(kinds)) {
    const outcome = await handle(deps, row)
    if (outcome === 'limit') {
      result.limitReached = true
      break
    }
    result[outcome] += 1
  }
  return result
}

async function handle(deps: RunDeps, row: QueueRow): Promise<'sent' | 'skipped' | 'failed' | 'limit'> {
  const { db } = deps
  try {
    const skip = async (reason: string) => { await db.done(row.id, reason); return 'skipped' as const }

    const who = await db.recipient(row.userId)
    if (!who?.email || who.isGuest || !who.isActive) return await skip('no_address')
    if (!who.enabled) return await skip('opted_out')
    if (deps.onlyTo && !deps.onlyTo.has(who.email.toLowerCase())) return await skip('test_mode')

    const links = deps.linksFor(row.userId)
    const sessions = row.kind === 'payment_due'
      ? await db.registeredSessions(row.userId, deps.startDate)
      : await db.sessions(row.userId, row.payload.session_ids ?? [])
    const decision = decide(row.kind, row.payload, who, sessions, deps.today(), links)
    if ('skip' in decision) return await skip(decision.skip)

    const res = await deps.send({ id: row.id, to: who.email, ...decision.send, stopApiUrl: links.stopApiUrl })
    if (res.status === 'quota') {
      await db.release(row.id, res.error)
      return 'limit'
    }
    if (res.status === 'failed') await db.failed(row.id, res.error)
    else await db.done(row.id, null)
    await deps.pause()
    return res.status
  } catch (error) {
    // One bad row must not stop the others. The row is tried again after 10 minutes, up to MAX_ATTEMPTS.
    await db.failed(row.id, String(error).slice(0, 300))
    return 'failed'
  }
}

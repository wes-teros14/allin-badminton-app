import { describe, expect, it, vi } from 'vitest'
import type { Recipient, SessionFacts } from './content'
import type { EmailDb, QueueRow } from './db'
import { createResendSender, type SendResult } from './resend'
import { runEmails, type RunDeps } from './run'

const tomorrow: SessionFacts = {
  id: 's1', name: 'S', date: '2026-12-27', time: null, duration: null, venue: null, price: null, status: 'registration_open',
  registered: true, waitlisted: false, paid: false, exempt: false, activeReceipts: 0, isFull: false,
}
const player: Recipient = { email: 'P@x.test', nickname: null, nameSlug: 'p', isActive: true, isGuest: false, enabled: true }
const row = (id: string): QueueRow => ({ id, userId: `u-${id}`, kind: 'reminder', payload: { session_ids: ['s1'] } })

function setup(rows: QueueRow[], o: { who?: Partial<Recipient>; send?: () => Promise<SendResult>; onlyTo?: Set<string> } = {}) {
  const waiting = [...rows]
  const db = {
    clean: vi.fn(async () => {}), openDueRegistrations: vi.fn(async () => {}),
    queueReminders: vi.fn(async () => 1), queuePaymentDue: vi.fn(async () => 2), queueNewSessions: vi.fn(async () => 3),
    claim: vi.fn(async () => waiting.shift() ?? null),
    done: vi.fn(async () => {}), failed: vi.fn(async () => {}), release: vi.fn(async () => {}),
    recipient: vi.fn(async () => ({ ...player, ...o.who })),
    sessions: vi.fn(async () => [tomorrow]), registeredSessions: vi.fn(async () => []),
    setEnabled: vi.fn(async () => 1), isStaff: vi.fn(async () => true),
  }
  const send = vi.fn(o.send ?? (async () => ({ status: 'sent' }) as SendResult))
  const deps: RunDeps = {
    db: db as unknown as EmailDb, send, today: () => '2026-12-26', startDate: '2026-12-01', onlyTo: o.onlyTo ?? null, pause: async () => {},
    linksFor: (u) => ({ appUrl: 'https://app.test', stopUrl: `https://app.test/stop?${u}`, stopApiUrl: `https://fn.test/?${u}` }),
  }
  return { db, send, deps }
}

describe('runEmails', () => {
  it('daily: fills the queue, then sends all of it', async () => {
    const { db, send, deps } = setup([row('1'), row('2')])
    expect(await runEmails(deps, 'daily')).toEqual({ queued: 6, sent: 2, skipped: 0, failed: 0, limitReached: false })
    expect(send).toHaveBeenCalledTimes(2)
    expect(db.done).toHaveBeenCalledWith('1', null)
  })
  it('events: adds no reminders and claims only event emails', async () => {
    const { db, deps } = setup([])
    await runEmails(deps, 'events')
    expect(db.queueReminders).not.toHaveBeenCalled()
    expect(db.claim).toHaveBeenCalledWith(['moved_in', 'cancelled', 'changed', 'receipt', 'finished', 'new_sessions'])
  })
  it.each([
    ['opted_out', { enabled: false }], ['no_address', { email: null }], ['no_address', { isGuest: true }], ['no_address', { isActive: false }],
  ])('sends nothing: %s', async (reason, who) => {
    const { db, send, deps } = setup([row('1')], { who })
    await runEmails(deps, 'events')
    expect(send).not.toHaveBeenCalled()
    expect(db.done).toHaveBeenCalledWith('1', reason)
  })
  it('test mode: only listed addresses get email', async () => {
    const blocked = setup([row('1')], { onlyTo: new Set() })
    await runEmails(blocked.deps, 'events')
    expect(blocked.send).not.toHaveBeenCalled()
    const listed = setup([row('1')], { onlyTo: new Set(['p@x.test']) })
    await runEmails(listed.deps, 'events')
    expect(listed.send).toHaveBeenCalledTimes(1)
  })
  it('stops at the daily limit and keeps the email', async () => {
    const { db, send, deps } = setup([row('1'), row('2')], { send: async () => ({ status: 'quota', error: 'q' }) })
    expect((await runEmails(deps, 'daily')).limitReached).toBe(true)
    expect(send).toHaveBeenCalledTimes(1)
    expect(db.release).toHaveBeenCalledWith('1', 'q')
    expect(db.done).not.toHaveBeenCalled()
  })
  it('goes on after a failed email', async () => {
    let n = 0
    const { db, deps } = setup([row('1'), row('2'), row('3')], {
      send: async () => { n += 1; if (n === 1) throw new Error('boom'); return n === 2 ? { status: 'failed', error: '500' } : { status: 'sent' } },
    })
    expect(await runEmails(deps, 'events')).toMatchObject({ sent: 1, failed: 2 })
    expect(db.failed).toHaveBeenCalledWith('2', '500')
    expect(db.done).toHaveBeenCalledTimes(1)
  })
})

describe('createResendSender', () => {
  const mail = { id: 'q1', to: 'a@x.test', subject: 'S', html: 'H', text: 'T', stopApiUrl: 'https://fn.test/?token=t' }
  const answer = (status: number, body: unknown) =>
    vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }))
  it('sends the idempotency key and the unsubscribe headers', async () => {
    const f = answer(200, { id: 'x' })
    expect(await createResendSender({ apiKey: 'k', from: 'F <f@x.test>', fetch: f })(mail)).toEqual({ status: 'sent' })
    const init = f.mock.calls[0][1]!
    expect((init.headers as Record<string, string>)['Idempotency-Key']).toBe('email-queue/q1')
    expect(JSON.parse(init.body as string)).toMatchObject({
      to: ['a@x.test'],
      headers: { 'List-Unsubscribe': '<https://fn.test/?token=t>', 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    })
  })
  it.each([
    [429, 'daily_quota_exceeded', 'quota'], [429, 'monthly_quota_exceeded', 'quota'], [429, 'rate_limit_exceeded', 'failed'],
    [409, 'invalid_idempotent_request', 'sent'], [500, 'application_error', 'failed'],
  ])('%s %s means %s', async (status, name, expected) => {
    expect((await createResendSender({ apiKey: 'k', from: 'f', fetch: answer(status, { name }) })(mail)).status).toBe(expected)
  })
})

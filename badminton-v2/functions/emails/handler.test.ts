import { describe, expect, it, vi } from 'vitest'
import { createEmailsHandler } from './handler'
import { makeStopToken, readStopToken } from './stopToken'

const USER = '0d9f4b52-6c1e-4f0a-9a52-1f2f6f0d1a11'
const SITE = 'https://app.test'

function setup() {
  let enabled = true
  const run = vi.fn(async () => ({ queued: 0, sent: 0, skipped: 0, failed: 0, limitReached: false }))
  const handler = createEmailsHandler({
    run,
    verify: async (t) => (t === 'staff' || t === 'player' ? t : null),
    isStaff: async (id) => id === 'staff',
    readStopToken: (t) => readStopToken(t, 'secret'),
    recipient: async () => ({ email: 'a@x.test', enabled }),
    setEnabled: async (_id, next) => { enabled = next },
    allowedOrigins: [SITE], log: () => {}, info: () => {},
  })
  return { handler, run, isOn: () => enabled }
}
const link = (query: string) => `https://fn.test/?token=${makeStopToken(USER, 'secret')}${query}`

describe('stop link', () => {
  it('GET reads and never changes the switch', async () => {
    const { handler, isOn } = setup()
    const res = await handler(new Request(link('&enabled=false'), { headers: { Origin: SITE } }))
    expect(await res.json()).toEqual({ email: 'a@x.test', enabled: true })
    expect(isOn()).toBe(true)
  })
  it('POST stops emails, also from a mail app with no Origin, and can turn them on again', async () => {
    const { handler, run, isOn } = setup()
    expect((await handler(new Request(link(''), { method: 'POST', body: 'List-Unsubscribe=One-Click' }))).status).toBe(200)
    expect(isOn()).toBe(false)
    await handler(new Request(link('&enabled=true'), { method: 'POST' }))
    expect(isOn()).toBe(true)
    expect(run).not.toHaveBeenCalled()
  })
  it.each([
    `${USER}.x`, USER, '', `${makeStopToken(USER, 'other')}`, `${makeStopToken(USER, 'secret')}.x`,
    makeStopToken(USER, 'secret').replace('0d9f', '1d9f'),
  ])('refuses a bad token: %s', async (bad) => {
    const { handler, isOn } = setup()
    expect((await handler(new Request(`https://fn.test/?token=${bad}`, { method: 'POST' }))).status).toBe(404)
    expect(isOn()).toBe(true)
  })
})

describe('who may start a pass', () => {
  const post = (headers: Record<string, string>, body?: string) => new Request('https://fn.test/', { method: 'POST', headers, body })
  it('trigger: daily pass; ids must match', async () => {
    const { handler, run } = setup()
    expect((await handler(post({ 'x-neon-trigger-invocation-id': 'i' }, '{"invocation_id":"other"}'))).status).toBe(401)
    expect(run).not.toHaveBeenCalled()
    await handler(post({ 'x-neon-trigger-invocation-id': 'i' }, '{"invocation_id":"i"}'))
    expect(run).toHaveBeenCalledWith('daily')
  })
  it('staff: events pass only; players, signed-out callers and other sites are refused', async () => {
    const { handler, run } = setup()
    expect((await handler(post({}))).status).toBe(401)
    expect((await handler(post({ Authorization: 'Bearer player' }))).status).toBe(403)
    expect((await handler(post({ Authorization: 'Bearer staff', Origin: 'https://evil.test' }))).status).toBe(403)
    expect(run).not.toHaveBeenCalled()
    expect((await handler(post({ Authorization: 'Bearer staff', Origin: SITE }))).status).toBe(200)
    expect(run).toHaveBeenCalledWith('events')
  })
})

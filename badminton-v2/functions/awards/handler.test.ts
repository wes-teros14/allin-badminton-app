import { describe, expect, it, vi } from 'vitest'
import { createAwardsHandler, type AwardsDeps } from './handler'
import type { RunResult } from './run'

const DONE: RunResult = { status: 'done', season: '2027', playedSessions: 4, holders: 2, announced: 1 }

function setup(over: Partial<AwardsDeps> = {}) {
  const run = vi.fn(async () => DONE)
  const verify = vi.fn(async (token: string) => (token === 'good' || token === 'player' ? `user-${token}` : null))
  const isStaff = vi.fn(async (userId: string) => userId === 'user-good')
  const log = vi.fn()
  const handler = createAwardsHandler({
    run, verify, isStaff, log, allowedOrigins: ['https://app.test'], ...over,
  })
  return { handler, run, verify, isStaff, log }
}

const trigger = (headerId = 'inv-1', bodyId: unknown = headerId) =>
  new Request('https://fn.test/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-neon-trigger-invocation-id': headerId },
    body: JSON.stringify({ version: 1, invocation_id: bodyId, trigger: { type: 'schedule' } }),
  })

const app = (token?: string, origin = 'https://app.test') =>
  new Request('https://fn.test/', {
    method: 'POST',
    headers: { Origin: origin, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  })

describe('awards handler', () => {
  it('runs a pass for a genuine trigger delivery', async () => {
    const { handler, run } = setup()
    const res = await handler(trigger())
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual(DONE)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('refuses a trigger header that does not match the body', async () => {
    const { handler, run } = setup()
    expect((await handler(trigger('inv-1', 'inv-2'))).status).toBe(401)
    expect(run).not.toHaveBeenCalled()
  })

  it('runs a pass for a signed-in admin or moderator from the app', async () => {
    const { handler, run } = setup()
    const res = await handler(app('good'))
    expect(res.status).toBe(200)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://app.test')
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('refuses a request with no or a bad token', async () => {
    const { handler, run } = setup()
    expect((await handler(app())).status).toBe(401)
    expect((await handler(app('forged'))).status).toBe(401)
    expect(run).not.toHaveBeenCalled()
  })

  it('refuses a signed-in player who is not staff', async () => {
    const { handler, run } = setup()
    expect((await handler(app('player'))).status).toBe(403)
    expect(run).not.toHaveBeenCalled()
  })

  it('refuses a browser on another site before checking anything', async () => {
    const { handler, verify, run } = setup()
    expect((await handler(app('good', 'https://evil.test'))).status).toBe(403)
    expect(verify).not.toHaveBeenCalled()
    expect(run).not.toHaveBeenCalled()
  })

  it('answers the CORS preflight and refuses other methods', async () => {
    const { handler } = setup()
    const pre = await handler(new Request('https://fn.test/', { method: 'OPTIONS', headers: { Origin: 'https://app.test' } }))
    expect(pre.status).toBe(204)
    expect(pre.headers.get('Access-Control-Allow-Headers')).toContain('Authorization')
    expect((await handler(new Request('https://fn.test/', { method: 'GET' }))).status).toBe(405)
  })

  it('shares one pass between requests that arrive while it runs', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => { release = resolve })
    // The first pass waits for the gate; once open, every pass finishes at once.
    const run = vi.fn(async () => { await gate; return DONE })
    const { handler } = setup({ run })
    const a = handler(trigger('a'))
    const b = handler(app('good'))
    await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(1))
    release()
    expect((await a).status).toBe(200)
    expect((await b).status).toBe(200)
    expect(run).toHaveBeenCalledTimes(1)
    await handler(trigger('c'))
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('logs who started each finished pass and what it did', async () => {
    const info = vi.fn()
    const { handler } = setup({ info })
    await handler(trigger())
    await handler(app('good'))
    expect(info.mock.calls).toEqual([
      ['[awards] pass by trigger', JSON.stringify(DONE)],
      ['[awards] pass by staff', JSON.stringify(DONE)],
    ])
  })

  it('logs a rejected trigger delivery', async () => {
    const { handler, log } = setup()
    await handler(trigger('inv-1', 'inv-2'))
    expect(log).toHaveBeenCalledWith('[awards] trigger delivery rejected: invocation ids differ')
  })

  it('reports a failed pass as 502 and logs it', async () => {
    const { handler, log } = setup({ run: vi.fn(async () => { throw new Error('db down') }) })
    const res = await handler(trigger())
    expect(res.status).toBe(502)
    expect(log).toHaveBeenCalledWith('[awards] pass failed', 'Error: db down')
  })
})

/**
 * The `emails` Function's front door.
 *
 *   ?token=…  The "Stop these emails" link. No sign-in; the token is the permission (stopToken.ts).
 *             GET only reads the switch. It must not change it: mail scanners open every link in an email.
 *             POST turns emails off, or on with `&enabled=true`. Gmail's own Unsubscribe button also sends this POST.
 *   Neon's daily trigger: fills the queue and sends all emails. Same check as the awards Function.
 *   A staff member's sign-in token: sends the emails that an admin action just queued.
 * Anyone else gets 401/403.
 */
import type { RunResult } from './run'

export type EmailsDeps = {
  run: (mode: 'daily' | 'events') => Promise<RunResult>
  /** The verified Supabase user id for a bearer token, or null if it is missing, forged or expired. */
  verify: (token: string) => Promise<string | null>
  isStaff: (userId: string) => Promise<boolean>
  /** The user id in a stop link, or null if it is not valid. */
  readStopToken: (token: string) => string | null
  recipient: (userId: string) => Promise<{ email: string | null; enabled: boolean } | null>
  setEnabled: (userId: string, enabled: boolean) => Promise<unknown>
  allowedOrigins: readonly string[]
  log?: (message: string, detail?: unknown) => void
  info?: (message: string, detail?: unknown) => void
}

export function createEmailsHandler(deps: EmailsDeps): (req: Request) => Promise<Response> {
  const allowed = new Set(deps.allowedOrigins)
  const log = deps.log ?? ((message, detail) => console.error(message, detail))
  const info = deps.info ?? ((message, detail) => console.log(message, detail))

  return async (req) => {
    const origin = req.headers.get('Origin')
    if (origin !== null && !allowed.has(origin)) return json({ error: 'origin not allowed' }, 403, {})
    const cors = origin === null ? {} : corsHeaders(origin)
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })

    const params = new URL(req.url).searchParams
    const stopToken = params.get('token')
    if (stopToken !== null) {
      if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'method not allowed' }, 405, cors)
      const userId = deps.readStopToken(stopToken)
      if (userId === null) return json({ error: 'link not valid' }, 404, cors)
      try {
        if (req.method === 'POST') await deps.setEnabled(userId, params.get('enabled') === 'true')
        const who = await deps.recipient(userId)
        if (!who) return json({ error: 'link not valid' }, 404, cors)
        return json({ email: who.email, enabled: who.enabled }, 200, cors)
      } catch (error) {
        log('[emails] stop link failed', String(error))
        return json({ error: 'try again' }, 502, cors)
      }
    }

    if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405, cors)

    const triggerId = req.headers.get('x-neon-trigger-invocation-id')
    if (triggerId !== null) {
      let bodyId: unknown
      try {
        bodyId = ((await req.json()) as { invocation_id?: unknown } | null)?.invocation_id
      } catch {
        bodyId = undefined
      }
      if (triggerId !== bodyId) {
        log('[emails] trigger delivery rejected: invocation ids differ')
        return json({ error: 'not a trigger delivery' }, 401, cors)
      }
    } else {
      const token = req.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1]
      const userId = token ? await deps.verify(token) : null
      if (userId === null) return json({ error: 'sign in required' }, 401, cors)
      if (!(await deps.isStaff(userId))) return json({ error: 'staff only' }, 403, cors)
    }

    const mode = triggerId !== null ? 'daily' : 'events'
    try {
      const result = await deps.run(mode)
      info(`[emails] ${mode} pass`, JSON.stringify(result))
      return json(result, 200, cors)
    } catch (error) {
      log(`[emails] ${mode} pass failed`, String(error))
      return json({ error: 'pass failed' }, 502, cors)
    }
  }
}

function corsHeaders(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

function json(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

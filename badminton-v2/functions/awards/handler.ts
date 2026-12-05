/**
 * The `awards` Function's front door: who may start a pass, and how.
 *
 * Two callers:
 *   - Neon's daily trigger. The Functions proxy drops client-supplied `x-neon-*` headers, so a present
 *     `x-neon-trigger-invocation-id` that matches the body's `invocation_id` came from Neon
 *     (same check as the keepalive Function).
 *   - The app, right after Finish Session, with the staff member's sign-in token. Only admins and
 *     moderators: a pass reads several tables, and players have no reason to start one.
 * Anyone else gets 401/403 and no pass runs.
 *
 * Passes never overlap within an isolate: a request that arrives while one is running waits for that one
 * and gets its result. Overlap across isolates is harmless (migration 099 drops repeat rows).
 */
import type { RunResult } from './run'

export type AwardsDeps = {
  run: () => Promise<RunResult>
  /** The verified Supabase user id for a bearer token, or null if it is missing, forged or expired. */
  verify: (token: string) => Promise<string | null>
  /** Whether that user is an admin or moderator. */
  isStaff: (userId: string) => Promise<boolean>
  /** Exact browser origins that may call this endpoint. */
  allowedOrigins: readonly string[]
  /** Problems: failed passes, rejected trigger deliveries. Defaults to console.error. */
  log?: (message: string, detail?: unknown) => void
  /** One line per finished pass, so the logs show what each trigger or ping did. Defaults to console.log. */
  info?: (message: string, detail?: unknown) => void
}

export function createAwardsHandler(deps: AwardsDeps): (req: Request) => Promise<Response> {
  const allowed = new Set(deps.allowedOrigins)
  const log = deps.log ?? ((message, detail) => console.error(message, detail))
  const info = deps.info ?? ((message, detail) => console.log(message, detail))
  let inFlight: Promise<RunResult> | null = null

  const runOnce = () => {
    inFlight ??= deps.run().finally(() => {
      inFlight = null
    })
    return inFlight
  }

  return async (req) => {
    const origin = req.headers.get('Origin')
    // No Origin = not a browser (Neon's trigger, curl, tests). A browser on another site is refused outright.
    if (origin !== null && !allowed.has(origin)) return json({ error: 'origin not allowed' }, 403, {})
    const cors = origin === null ? {} : corsHeaders(origin)

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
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
        log('[awards] trigger delivery rejected: invocation ids differ')
        return json({ error: 'not a trigger delivery' }, 401, cors)
      }
    } else {
      const token = req.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1]
      const userId = token ? await deps.verify(token) : null
      if (userId === null) return json({ error: 'sign in required' }, 401, cors)
      if (!(await deps.isStaff(userId))) return json({ error: 'staff only' }, 403, cors)
    }

    try {
      const result = await runOnce()
      info(`[awards] pass by ${triggerId !== null ? 'trigger' : 'staff'}`, JSON.stringify(result))
      return json(result, 200, cors)
    } catch (error) {
      log('[awards] pass failed', String(error))
      return json({ error: 'pass failed' }, 502, cors)
    }
  }
}

function corsHeaders(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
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

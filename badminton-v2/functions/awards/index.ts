/**
 * Neon Function `awards` — announces newly held profile badges. See run.ts (what a pass does) and
 * handler.ts (who may start one). Built by build.ts, which swaps the app's `@/lib/supabase` for
 * dataClient.ts.
 *
 * Env (declared in neon.ts, per branch; all public values):
 *   SUPABASE_URL     the Supabase project whose sign-ins we trust (DEV for test branches, prod for production).
 *   DATA_API_URL     this branch's Data API base, e.g. https://ep-….apirest…/neondb/rest/v1
 *   ANON_JWT         the anonymous Data API token the app ships (dataClient.ts).
 *   ALLOWED_ORIGINS  comma-separated exact browser origins.
 *   DATABASE_URL     injected by Neon. Reads cheers (cheersSql.ts), checks staff, writes notifications.
 */
import { createRemoteJWKSet, jwtVerify } from 'jose'
import pg from 'pg'
import { fetchCompletedSessions } from '@/lib/seasonData'
import { fetchBoardProfiles, fetchEligibility } from '@/lib/boardEligibility'
import { fetchAwardsLeaderboard } from '@/lib/awardsLeaderboard'
import { createAwardsHandler } from './handler'
import { readSeasonCheers } from './cheersSql'
import { runAwards } from './run'
import { insertAwardNotifications } from './notify'
import { manilaToday } from './today'

function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

const issuer = `${required('SUPABASE_URL').replace(/\/+$/, '')}/auth/v1`
// jose caches the key set and refetches it when a token names an unknown key, so a Supabase key rotation needs no redeploy.
const jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`))

const pool = new pg.Pool({ connectionString: required('DATABASE_URL'), max: 2 })
// An idle connection dropped by the pooler must not become an uncaught exception that kills the isolate.
pool.on('error', (error) => console.error('[awards] idle connection error', String(error)))
const query = (sql: string, params: unknown[]) => pool.query(sql, params)

const handler = createAwardsHandler({
  run: () =>
    runAwards({
      today: manilaToday,
      fetchPlayedSessions: fetchCompletedSessions,
      readCheers: (w) => readSeasonCheers(query, w),
      fetchProfiles: fetchBoardProfiles,
      fetchEligibility,
      fetchAwards: fetchAwardsLeaderboard,
      insert: (rows) => insertAwardNotifications(query, rows),
    }),
  verify: async (token) => {
    try {
      const { payload } = await jwtVerify(token, jwks, { issuer, audience: 'authenticated' })
      return typeof payload.sub === 'string' ? payload.sub : null
    } catch {
      return null
    }
  },
  isStaff: async (userId) => {
    const { rows } = await query(`SELECT 1 FROM public.profiles WHERE id = $1 AND role IN ('admin', 'moderator')`, [userId])
    return rows.length > 0
  },
  allowedOrigins: required('ALLOWED_ORIGINS')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
})

export default { fetch: handler }

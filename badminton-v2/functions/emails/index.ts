/**
 * Neon Function `emails` — session and payment emails through Resend. See run.ts (a pass), content.ts (the words)
 * and handler.ts (who may call it). Tables: migration 111.
 *
 * Env (declared in neon.ts, per branch):
 *   RESEND_API_KEY    secret.
 *   STOP_LINK_SECRET  secret; signs the "Stop these emails" links. If it changes, links in old emails stop working.
 *   EMAIL_MODE        `live` sends to everybody. Any other value is test mode: only EMAIL_TEST_TO gets email.
 *   EMAIL_TEST_TO     comma-separated test addresses. The dev branch can hold real player addresses.
 *   EMAIL_FROM        e.g. `Badminton Tayo <hello@badmintontayo.mrkws.com>`; the domain must be verified in Resend.
 *   EMAIL_START_DATE  YYYY-MM-DD; sessions before it never appear in a payment email.
 *   APP_URL           the site, for links and the logo.
 *   FUNCTION_URL      this Function's public address, for the mail app's own Unsubscribe button.
 *   SUPABASE_URL, ALLOWED_ORIGINS, DATABASE_URL: same as the awards Function.
 */
import { createRemoteJWKSet, jwtVerify } from 'jose'
import pg from 'pg'
import { manilaToday } from '../awards/today'
import { createEmailDb } from './db'
import { createEmailsHandler } from './handler'
import { createResendSender } from './resend'
import { runEmails } from './run'
import { makeStopToken, readStopToken } from './stopToken'

function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}
const list = (value: string) => value.split(',').map((v) => v.trim()).filter(Boolean)
const noSlash = (url: string) => url.replace(/\/+$/, '')

const issuer = `${noSlash(required('SUPABASE_URL'))}/auth/v1`
const jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`))

const pool = new pg.Pool({ connectionString: required('DATABASE_URL'), max: 2 })
// An idle connection dropped by the pooler must not become an uncaught exception that kills the isolate.
pool.on('error', (error) => console.error('[emails] idle connection error', String(error)))
const db = createEmailDb((sql, params) => pool.query(sql, params))

const secret = required('STOP_LINK_SECRET')
const appUrl = noSlash(required('APP_URL'))
const functionUrl = noSlash(required('FUNCTION_URL'))
const startDate = required('EMAIL_START_DATE')
if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) throw new Error('EMAIL_START_DATE must be YYYY-MM-DD')
const onlyTo = process.env.EMAIL_MODE === 'live'
  ? null
  : new Set(list(process.env.EMAIL_TEST_TO ?? '').map((address) => address.toLowerCase()))

const send = createResendSender({
  apiKey: required('RESEND_API_KEY'),
  from: required('EMAIL_FROM'),
})

const handler = createEmailsHandler({
  run: (mode) => runEmails({
    db,
    send,
    today: manilaToday,
    startDate,
    linksFor: (userId) => {
      const token = encodeURIComponent(makeStopToken(userId, secret))
      return { appUrl, stopUrl: `${appUrl}/stop-emails?token=${token}`, stopApiUrl: `${functionUrl}/?token=${token}` }
    },
    onlyTo,
    pause: () => new Promise((resolve) => setTimeout(resolve, 150)),
  }, mode),
  verify: async (token) => {
    try {
      const { payload } = await jwtVerify(token, jwks, { issuer, audience: 'authenticated' })
      return typeof payload.sub === 'string' ? payload.sub : null
    } catch {
      return null
    }
  },
  isStaff: db.isStaff,
  readStopToken: (token) => readStopToken(token, secret),
  recipient: db.recipient,
  setEnabled: db.setEnabled,
  allowedOrigins: list(required('ALLOWED_ORIGINS')),
})

export default { fetch: handler }

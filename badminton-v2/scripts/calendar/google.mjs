// Shared parts of the calendar scripts: the settings file and the Google Calendar API.
// Settings are in badminton-v2/.env.calendar (git ignores it). No script prints a secret.
import fs from 'node:fs'

export const ENV_FILE = new URL('../../.env.calendar', import.meta.url)
export const SCOPE = 'https://www.googleapis.com/auth/calendar.events.owned'

export function readEnv() {
  if (!fs.existsSync(ENV_FILE)) throw new Error('.env.calendar does not exist')
  const lines = fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l))
  return Object.fromEntries(lines.map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]))
}

export function need(env, ...names) {
  const missing = names.filter((n) => !env[n])
  if (missing.length) throw new Error(`Fill in .env.calendar first: ${missing.join(', ')}`)
}

export function saveEnv(name, value) {
  const text = fs.readFileSync(ENV_FILE, 'utf8')
  const line = new RegExp(`^${name}=.*$`, 'm')
  fs.writeFileSync(ENV_FILE, line.test(text) ? text.replace(line, () => `${name}=${value}`) : `${text.trimEnd()}\n${name}=${value}\n`)
}

export async function tokenRequest(params) {
  const res = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams(params) })
  const body = await res.json()
  if (!res.ok) throw new Error(`Google sign-in: ${body.error} ${body.error_description ?? ''}`)
  return body
}

export async function calendarApi() {
  const env = readEnv()
  need(env, 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN')
  const { access_token } = await tokenRequest({
    grant_type: 'refresh_token', refresh_token: env.GOOGLE_REFRESH_TOKEN,
    client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
  })
  return async (method, path, query = {}, body) => {
    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events${path}?${new URLSearchParams(query)}`, {
      method,
      headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
    const data = res.status === 204 ? null : await res.json()
    if (!res.ok) throw new Error(`Google Calendar: ${res.status} ${data?.error?.message ?? ''}`)
    return data
  }
}

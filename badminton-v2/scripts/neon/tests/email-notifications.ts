/**
 * Database test for email notifications (migration 111 and the SQL in functions/emails/db.ts), on Neon dev.
 *   npx vite-node scripts/neon/tests/email-notifications.ts
 * Everything runs in one transaction that ALWAYS rolls back. No email is sent: a fake sender records them.
 * It makes its own sessions 40 days from now and uses the dev seed players of waitlist-rls.sql.
 */
import fs from 'node:fs'
import pg from 'pg'
import { createEmailDb } from '../../../functions/emails/db'
import { addDays } from '../../../functions/emails/content'
import { runEmails } from '../../../functions/emails/run'
import type { OutgoingEmail } from '../../../functions/emails/resend'

const line = fs.readFileSync('.env.schedule', 'utf8').split(/\r?\n/).find((l) => l.startsWith('NEON_DEV_URL='))
const url = process.env.NEON_DATABASE_URL || (line ?? '').slice('NEON_DEV_URL='.length).trim().replace(/^["']|["']$/g, '')
if (!new URL(url).hostname.startsWith('ep-blue-recipe-aodxyifb')) throw new Error('refusing: not the dev endpoint')

const ADMIN = 'd5b89b34-afe0-4b5a-9cba-68aa2756898d'
const JANE = 'de296a4b-6446-436d-8ad8-ab712cd190bb'
const KIM = 'a9a094ad-3141-41cf-aab8-264671c7a5e9'
const JOE = '5ea161e2-5575-4cbb-b5f9-d970912babc8'
const ALEX = 'cf792b9c-f7d1-4017-8bf3-e5c824b3f7f9'

const client = new pg.Client({ connectionString: url })
await client.connect()
const q = async (sql: string, params: unknown[] = []) => client.query(sql, params)
let bad = 0
const check = (name: string, ok: boolean, detail: unknown = '') => {
  if (!ok) bad += 1
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` ${JSON.stringify(detail)}`}`)
}
/** Runs as an app user, then returns to the owner. A refused statement resolves to its error text. */
async function as(user: string | null, sql: string, params: unknown[] = []) {
  await q('SAVEPOINT app')
  await q(`SELECT set_config('request.jwt.claims', $1, true)`, [user ? JSON.stringify({ sub: user, role: 'authenticated' }) : ''])
  await q(`SET LOCAL ROLE ${user ? 'authenticated' : 'anonymous'}`)
  try {
    const res = await q(sql, params)
    await q('RESET ROLE')
    return { rows: res.rows as Record<string, unknown>[], count: res.rowCount ?? 0, error: null as string | null }
  } catch (e) {
    await q('ROLLBACK TO SAVEPOINT app')
    return { rows: [], count: 0, error: (e as Error).message }
  } finally {
    await q(`SELECT set_config('request.jwt.claims', '', true)`)
  }
}

try {
  await q('BEGIN')
  const day = addDays(((await q('SELECT current_date::text AS d')).rows[0] as { d: string }).d, 40) // "today" of this test
  // Make the fixtures the only facts: no other dev session may queue an email.
  await q('DELETE FROM email_queue')
  await q('DELETE FROM email_preferences')
  await q(`INSERT INTO session_open_emails (session_id) SELECT id FROM sessions ON CONFLICT DO NOTHING`)
  await q(`UPDATE sessions SET registration_opens_at = NULL WHERE status = 'setup'`)
  const add = async (name: string, date: string, status: string, players: string[], price: number | null = 250) => {
    const id = (await q(`INSERT INTO sessions (name, date, status, created_by, price, time) VALUES ($1, $2, $3, $4, $5, '18:00') RETURNING id::text`,
      [name, date, status, ADMIN, price])).rows[0].id as string
    for (const p of players) await q(`INSERT INTO session_registrations (session_id, player_id, source) VALUES ($1, $2, 'admin')`, [id, p])
    await q(`UPDATE session_registrations SET payment_exempt = false WHERE session_id = $1`, [id])
    return id
  }
  const db = createEmailDb((sql, params) => client.query(sql, params))
  const mails: OutgoingEmail[] = []
  const run = async (mode: 'daily' | 'events', today = day) => {
    mails.length = 0
    const result = await runEmails({
      db, today: () => today, startDate: addDays(day, -10), onlyTo: null, pause: async () => {},
      send: async (m) => { mails.push(m); return { status: 'sent' } },
      linksFor: () => ({ appUrl: 'https://app.test', stopUrl: 'https://app.test/stop', stopApiUrl: 'https://fn.test' }),
    }, mode)
    return { result, subjects: mails.map((m) => m.subject).sort() }
  }
  const people = Number((await q(`SELECT count(*) FROM profiles WHERE is_active AND NOT is_guest AND email IS NOT NULL`)).rows[0].count)

  // ----- access rules -----
  check('01 a player saves their own switch', (await as(JANE, `INSERT INTO email_preferences (user_id, enabled) VALUES ($1, false)`, [JANE])).count === 1)
  check('02 a player cannot make a row for another player', (await as(JANE, `INSERT INTO email_preferences (user_id) VALUES ($1)`, [KIM])).error !== null)
  const seen = await as(KIM, `SELECT * FROM email_preferences`)
  check('03 a player cannot read or change another switch', KIM !== JANE && seen.error === null && seen.count === 0
    && (await as(KIM, `UPDATE email_preferences SET enabled = true WHERE user_id = $1`, [JANE])).count === 0)
  check('04 signed-out visitors cannot read switches', (await as(null, `SELECT * FROM email_preferences`)).error !== null)
  for (const [who, name] of [[JANE, 'player'], [ADMIN, 'admin'], [null, 'signed-out']] as const) {
    check(`05 ${name} cannot read the queue`, (await as(who, `SELECT * FROM email_queue`)).error !== null)
  }
  check('06 a player cannot queue an email directly', (await as(JANE, `SELECT queue_email($1, 'receipt', 'x', '{}')`, [KIM])).error !== null)
  await q('DELETE FROM email_preferences')

  // ----- daily run -----
  const tomorrow = await add('T tomorrow', addDays(day, 1), 'schedule_locked', [JANE, KIM])
  await add('T later', addDays(day, 2), 'registration_closed', [JANE])
  let r = await run('daily')
  check('07 one reminder for each player of the session tomorrow', r.subjects.join() === 'Tomorrow: T tomorrow,Tomorrow: T tomorrow', r)
  r = await run('daily')
  check('08 a second run sends nothing', r.subjects.length === 0, r)

  const recent = await add('T yesterday', addDays(day, -1), 'complete', [JANE, KIM, JOE, ALEX])
  const older = await add('T last week', addDays(day, -8), 'complete', [JANE])
  await add('T before start', addDays(day, -30), 'complete', [JANE])
  await q(`UPDATE session_registrations SET paid = true WHERE session_id = $1 AND player_id = $2`, [recent, KIM])
  await q(`UPDATE session_registrations SET payment_exempt = true WHERE session_id = $1 AND player_id = $2`, [recent, JOE])
  await q(`INSERT INTO session_receipts (registration_id, session_id, player_id, storage_path)
           SELECT id, session_id, player_id, 'test/path' FROM session_registrations WHERE session_id = $1 AND player_id = $2`, [recent, ALEX])
  r = await run('daily')
  check('09 payment email: not for paid, exempt or receipt sent; lists the older unpaid session, not one before the start date',
    r.subjects.join() === 'Payment due: ₱500 for 2 sessions', r)
  r = await run('daily')
  check('10 one payment email a day', r.subjects.length === 0, r)
  r = await run('daily', addDays(day, 1))
  // "T later" is tomorrow now: Jane gets its reminder too.
  check('11 again the next day; the fee of the session today is added',
    r.subjects.join() === 'Payment due: ₱250 for T tomorrow,Payment due: ₱750 for 3 sessions,Tomorrow: T later', r)
  await q(`UPDATE session_registrations SET paid = true WHERE player_id = $1`, [KIM])
  r = await run('daily', addDays(day, 30))
  check('12 still each day a month later, and it stops for the player who paid',
    r.subjects.join() === 'Payment due: ₱1,000 for 4 sessions', r)
  await q(`UPDATE session_registrations SET paid = true WHERE player_id = $1`, [JANE])
  await q(`INSERT INTO email_queue (user_id, kind, dedupe_key) VALUES ($1, 'payment_due', 'payment_due:2000-01-01')`, [JANE])
  await db.queuePaymentDue(day, addDays(day, -10))
  check('12b an unsent payment email from an earlier day is replaced',
    (await q(`SELECT skip_reason FROM email_queue WHERE dedupe_key = 'payment_due:2000-01-01'`)).rows[0].skip_reason === 'replaced')
  void older

  await add('T new 1', addDays(day, 20), 'registration_open', [])
  await add('T new 2', addDays(day, 27), 'registration_open', [])
  r = await run('daily')
  check('13 one email for two new sessions, to every active player', r.subjects.length === people && r.subjects.every((s) => s === '2 new sessions are open'), r)
  r = await run('daily')
  check('14 a session is announced once', r.subjects.length === 0, r)
  const due = await add('T scheduled', addDays(day, 34), 'setup', [])
  await q(`UPDATE sessions SET registration_opens_at = now() - interval '1 minute' WHERE id = $1`, [due])
  await as(JANE, `INSERT INTO email_preferences (user_id, enabled) VALUES ($1, false)`, [JANE])
  r = await run('daily')
  check('15 a scheduled opening is opened and announced; an opted-out player gets nothing', r.result.sent === people - 1 && r.result.skipped === 1, r)
  await q('DELETE FROM email_preferences')

  // ----- admin actions -----
  const wait = await add('T waitlist', addDays(day, 5), 'registration_closed', [KIM])
  const wl = (await q(`INSERT INTO session_waitlist (session_id, player_id) VALUES ($1, $2) RETURNING id::text`, [wait, JANE])).rows[0].id
  const moved = await as(ADMIN, `SELECT move_in_from_waitlist($1)`, [wl])
  r = await run('events')
  check('16 Move in emails the player', moved.error === null && r.subjects.join() === 'You are in: T waitlist', { moved, r })

  const dismissed = await as(ADMIN, `UPDATE session_receipts SET dismissed_at = now() WHERE session_id = $1`, [recent])
  r = await run('events')
  check('17 a dismissed receipt emails the player', dismissed.count === 1 && r.subjects.join() === 'Upload your receipt again: T yesterday', { dismissed, r })

  const before = { date: addDays(day, 5), time: '18:00', venue: null }
  await q(`UPDATE sessions SET time = '19:00' WHERE id = $1`, [wait])
  check('18 a player cannot queue "changed" emails', (await as(JANE, `SELECT queue_session_changed_email($1, $2)`, [wait, before])).error === 'staff only')
  await as(ADMIN, `SELECT queue_session_changed_email($1, $2)`, [wait, before])
  const again = await as(ADMIN, `SELECT queue_session_changed_email($1, $2) AS n`, [wait, before])
  r = await run('events')
  check('19 two quick changes send one email to each player', again.rows[0]?.n === 2 && r.subjects.join() === 'Changed: T waitlist,Changed: T waitlist', { again, r })

  check('20 a player cannot delete and email', (await as(JANE, `SELECT delete_session_and_email($1)`, [wait])).error === 'staff only')
  check('21 a finished session cannot be cancelled', (await as(ADMIN, `SELECT delete_session_and_email($1)`, [recent])).error?.startsWith('session_finished') === true)
  await q(`INSERT INTO session_waitlist (session_id, player_id) VALUES ($1, $2)`, [wait, JOE])
  const gone = await as(ADMIN, `SELECT delete_session_and_email($1) AS n`, [wait])
  const left = (await q(`SELECT 1 FROM sessions WHERE id = $1`, [wait])).rowCount
  r = await run('events')
  check('22 delete and email: session gone, roster and waitlist get the email', gone.rows[0]?.n === 3 && left === 0
    && r.subjects.join() === Array(3).fill('Cancelled: T waitlist').join(), { gone, left, r })

  // Finish Session. The database checks the real date, so this session is today in Manila.
  await q('DELETE FROM email_queue')
  const real = (await q(`SELECT (now() AT TIME ZONE 'Asia/Manila')::date::text AS d`)).rows[0].d as string
  const night = await add('T night', real, 'in_progress', [JANE, KIM, JOE, ALEX])
  await q(`UPDATE session_registrations SET paid = true WHERE session_id = $1 AND player_id = $2`, [night, KIM])
  await q(`UPDATE session_registrations SET payment_exempt = true WHERE session_id = $1 AND player_id = $2`, [night, JOE])
  await q(`INSERT INTO session_receipts (registration_id, session_id, player_id, storage_path)
           SELECT id, session_id, player_id, 'test/path2' FROM session_registrations WHERE session_id = $1 AND player_id = $2`, [night, ALEX])
  const finish = `UPDATE sessions SET status = 'complete', completed_at = now() WHERE id = $1`
  const finished = await as(ADMIN, finish, [night])
  r = await run('events', real)
  check('24 Finish Session emails only the unpaid player', finished.count === 1 && r.subjects.join() === 'Please pay ₱250: T night', { finished, r })
  const oldNight = await add('T old night', addDays(real, -5), 'in_progress', [JANE])
  await as(ADMIN, finish, [oldNight])
  r = await run('events', real)
  check('25 an old session set to finished sends nothing', r.subjects.length === 0, r)
  const late = await add('T late', real, 'in_progress', [JANE])
  await as(ADMIN, finish, [late])
  await db.queuePaymentDue(addDays(real, 1), addDays(real, -10))
  check('26 if the daily run comes first, the payment email replaces it',
    (await q(`SELECT skip_reason FROM email_queue WHERE dedupe_key = $1`, [`finished:${late}`])).rows[0]?.skip_reason === 'replaced')

  // ----- the Admin button (migration 112) -----
  await q('DELETE FROM email_queue')
  await add('T button 1', addDays(real, 9), 'registration_open', [])
  await add('T button 2', addDays(real, 16), 'registration_open', [])
  await add('T button draft', addDays(real, 23), 'setup', [])
  check('28 a player cannot list or send new sessions', (await as(JANE, 'SELECT * FROM unannounced_sessions()')).error === 'staff only'
    && (await as(JANE, 'SELECT email_new_sessions()')).error === 'staff only' && (await as(ADMIN, 'SELECT queue_new_sessions(current_date)')).error !== null)
  const waiting = await as(ADMIN, 'SELECT name FROM unannounced_sessions()')
  check('29 the bar lists open sessions only, not the draft', waiting.rows.map((x) => x.name).join() === 'T button 1,T button 2', waiting)
  const tapped = await as(ADMIN, 'SELECT email_new_sessions() AS n')
  r = await run('events', real)
  check('30 one tap: one email about both sessions for each active player', tapped.rows[0]?.n === people && r.subjects.length === people
    && r.subjects.every((s) => s === '2 new sessions are open'), { tapped, r })
  check('31 a second tap sends nothing', (await as(ADMIN, 'SELECT email_new_sessions() AS n')).rows[0]?.n === 0
    && (await as(ADMIN, 'SELECT * FROM unannounced_sessions()')).count === 0)
  r = await run('daily', real)
  check('32 the daily run does not announce them again', !r.subjects.some((s) => s.includes('new session') || s.startsWith('New session')), r)

  // ----- a broken queue cannot stop the admin -----
  const w2 = await add('T safe', addDays(day, 6), 'registration_closed', [])
  const wl2 = (await q(`INSERT INTO session_waitlist (session_id, player_id) VALUES ($1, $2) RETURNING id::text`, [w2, JANE])).rows[0].id
  await q('SAVEPOINT broken')
  await q('ALTER TABLE email_queue RENAME TO email_queue_gone')
  const safe = await as(ADMIN, `SELECT move_in_from_waitlist($1)`, [wl2])
  await q('ROLLBACK TO SAVEPOINT broken')
  check('23 Move in works even if the email queue is broken', safe.error === null, safe)
  const w3 = await add('T safe 2', real, 'in_progress', [JANE])
  await q('SAVEPOINT broken2')
  await q('ALTER TABLE email_queue RENAME TO email_queue_gone')
  const safeFinish = await as(ADMIN, finish, [w3])
  await q('ROLLBACK TO SAVEPOINT broken2')
  check('27 Finish Session works even if the email queue is broken', safeFinish.count === 1, safeFinish)
  void tomorrow
} catch (e) {
  bad += 1
  console.error('stopped:', (e as Error).message)
} finally {
  await q('ROLLBACK')
  await client.end()
}
console.log(bad === 0 ? 'all passed (rolled back)' : `${bad} FAILED (rolled back)`)
process.exitCode = bad === 0 ? 0 : 1

// Simulates a live session against a Neon branch: N phones watching while the admin finishes and starts
// games. Each phone sends the requests the app's real screens send (2026-12-12 audit), not a simplified
// court-only refetch — the earlier version modelled 2 requests per update where the player screen sends ~10.
//
// Phones (--client picks which version of the app's request pattern they follow):
//   * device 0 is the live board (/live-board/:id): useCourtState + useRealtime with a 30 s safety poll
//   * the rest are players on their session page, Schedule tab, inside PlayerLayout:
//       usePlayerSchedule + useCourtState (refreshAll on every coalesced live message, 30 s poll = courts only)
//       useMatchCheers (reloads when a game completes in a live session)
//   * every phone has its own Realtime connection with two live queries on live_messages:
//     session:<id> and user:<id> (NotificationProvider), as src/lib/neonLiveChannel.ts does
//
//   --client current   the app as of 2026-12-12 (commit 54a34df):
//       mount loads twice (initial load + the catch-up useRealtime fires on the first connect; kept in `fixed`);
//       schedule reload = 7 requests in 5 round trips (slug lookup, session, 2 counts, own matches, names, results);
//       cheers reload is immediate (no coalescing, no jitter) and re-reads every eligible session's
//       completed games plus every cheer the player has ever given.
//   --client fixed     the app after the audit's client fixes:
//       schedule reload = session + all session matches in parallel, then names (60 s cache)
//       and own results in parallel; cheers reload is coalesced + jittered and reads only the live session.
//
// The admin finishes one game per court every --game-seconds. --admin legacy: the way CourtCard did before
// migration 103 (complete + result in parallel, then promote the queue head it has on screen).
// --admin finish_match: one finish_match call (migration 103), which also starts the next game. Reset and recycling (out of games) run as
// the database owner on the direct connection, because no API role may delete match_results.
// A sampler counts the database's backends every 15 s.
//
// Tokens: phones and admin get JWTs signed with a test key that must be in the branch's JWKS
// (disposable branches only — never add it to production's). Realtime passes are sealed in-process with the
// branch's REALTIME secret (what the seal Function does).
//
// It does NOT restore the session: run it only on a disposable copy and delete or restore the branch after.
//
// Usage (all inputs from a folder that holds secrets and ids, never from the repo):
//   LOADTEST_DIR=<dir> TEST_KID=<kid> node scripts/loadtest/session-sim-neon.mjs --endpoint ep-xxxx --data-api <url> \
//     --session <id> [--client current|fixed --admin legacy|finish_match --devices 20 --minutes 15 --game-seconds 120]
//   <dir> holds: .env (NEON_REALTIME_URL, NEON_REALTIME_SECRET), .cs (direct connection string),
//   loadtest-private.pem, loadtest-cast.json ({players:[ids], admin:id}).
import { createClient } from '@supabase/supabase-js'
import { createRealtime, rawSql } from '@neon/realtime/server'
import { SignJWT, importPKCS8 } from 'jose'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const pg = require('pg')

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
)
const DIR = process.env.LOADTEST_DIR
const ENDPOINT = args.endpoint
const DATA_API = args['data-api']
const SESSION_ID = args.session
const CLIENT = args.client ?? 'current'
const ADMIN = args.admin ?? 'legacy'
const DEVICES = Number(args.devices ?? 20)
const MINUTES = Number(args.minutes ?? 15)
const GAME_SECONDS = Number(args['game-seconds'] ?? 120)

// ---------------------------------------------------------------- guards
if (!DIR || !ENDPOINT || !DATA_API || !SESSION_ID) throw new Error('need LOADTEST_DIR, --endpoint, --data-api, --session')
if (!['current', 'fixed'].includes(CLIENT)) throw new Error('--client must be current or fixed')
if (!['legacy', 'finish_match'].includes(ADMIN)) throw new Error('--admin must be legacy or finish_match')
const env = Object.fromEntries(readFileSync(join(DIR, '.env'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]))
const CS = readFileSync(join(DIR, '.cs'), 'utf8').trim()
for (const [name, value] of [['data API', DATA_API], ['realtime', env.NEON_REALTIME_URL], ['database', CS]]) {
  if (/supabase\.co/.test(value)) throw new Error(`${name} points at Supabase — refusing`)
  if (!value.includes(ENDPOINT)) throw new Error(`${name} is not on endpoint ${ENDPOINT} — refusing`)
}
const cast = JSON.parse(readFileSync(join(DIR, 'loadtest-cast.json'), 'utf8'))
const signingKey = await importPKCS8(readFileSync(join(DIR, 'loadtest-private.pem'), 'utf8'), 'ES256')
const LIVE_SQL = 'SELECT id, msg FROM public.live_messages WHERE topic = $1'
const dataBase = DATA_API.replace(/\/+$/, '').replace(/\/rest\/v1$/, '')

const POLL_MS = 30_000
const PROFILE_TTL_MS = 60_000
const COURT_TABLES = ['matches', 'match_results', 'sessions']
const MATCH_COLUMNS = 'id, queue_position, status, court_number, started_at, team1_player1_id, team1_player2_id, team2_player1_id, team2_player2_id'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const now = () => Date.now()
const coalesceDelay = () => 300 + Math.random() * 700
const playersOf = (m) => [m.team1_player1_id, m.team1_player2_id, m.team2_player1_id, m.team2_player2_id]

async function tokenFor(sub) {
  return new SignJWT({ role: 'authenticated' })
    .setProtectedHeader({ alg: 'ES256', kid: process.env.TEST_KID ?? 'loadtest-rehearsal-1', typ: 'JWT' })
    .setSubject(sub).setAudience('authenticated').setIssuedAt().setExpirationTime('3h').sign(signingKey)
}
function dataClient(token) {
  return createClient(dataBase, token, { accessToken: async () => token, auth: { persistSession: false } })
}

// ---------------------------------------------------------------- metrics
const metrics = { requests: [], deliveries: [], screens: [], messages: 0, writes: [], backends: [], errors: [] }
let lastWriteAt = null
function record(what, ms, ok, detail, bytes, device) {
  metrics.requests.push({ t: now(), what, ms, ok, bytes, device })
  if (!ok && metrics.errors.length < 50) metrics.errors.push({ what, detail: String(detail).slice(0, 200) })
}
async function timed(what, promise, device = -1) {
  const t0 = now()
  try {
    const res = await promise
    const bytes = res.data == null ? 0 : JSON.stringify(res.data).length
    record(what, now() - t0, !res.error, res.error?.message, bytes, device)
    return res
  } catch (e) {
    record(what, now() - t0, false, e, 0, device)
    return { error: e }
  }
}

// ---------------------------------------------------------------- devices
async function startDevice(index) {
  const isBoard = index === 0
  const userId = cast.players[index % cast.players.length]
  const client = dataClient(await tokenFor(userId))
  const realtime = createRealtime({ secret: env.NEON_REALTIME_SECRET, db: 'neondb', url: env.NEON_REALTIME_URL })
  const courtNames = { at: 0 }
  const scheduleNames = { at: 0 }
  const q = (what, promise) => timed(what, promise, index)
  let slug = null
  let cheerSessions = []
  let cheerTypesLoaded = false
  let coalesceTimer = null
  let cheersTimer = null
  let waitingForWrite = null
  let screenWrite = null

  // useCourtState
  async function courtLoad() {
    const [, matches] = await Promise.all([
      q('court: session', client.from('sessions').select('id, status, court_count, court_1_label, court_2_label, split_match_scoring').eq('id', SESSION_ID).maybeSingle()),
      q('court: matches', client.from('matches').select(MATCH_COLUMNS).eq('session_id', SESSION_ID).order('queue_position')),
    ])
    if (now() - courtNames.at > PROFILE_TTL_MS && matches.data) {
      const ids = [...new Set(matches.data.flatMap(playersOf))]
      const res = await q('court: names', client.from('profiles').select('id, name_slug, nickname, avatar_url').in('id', ids))
      if (!res.error) courtNames.at = now()
    }
  }

  // usePlayerSchedule as of 54a34df: seven requests, five round trips, no caching.
  async function scheduleLoadCurrent() {
    await q('schedule: slug', client.from('profiles').select('id, name_slug, nickname, avatar_url').eq('name_slug', slug).maybeSingle())
    await q('schedule: session', client.from('sessions').select('id, name, date, venue, time, duration, status, court_count').eq('id', SESSION_ID).maybeSingle())
    await Promise.all([
      q('schedule: count', client.from('matches').select('id', { count: 'exact', head: true }).eq('session_id', SESSION_ID)),
      q('schedule: count', client.from('matches').select('id', { count: 'exact', head: true }).eq('session_id', SESSION_ID).eq('status', 'complete')),
    ])
    const { data: rows } = await q('schedule: own matches', client.from('matches')
      .select('id, queue_position, status, court_number, team1_player1_id, team1_player2_id, team2_player1_id, team2_player2_id')
      .eq('session_id', SESSION_ID)
      .or(`team1_player1_id.eq.${userId},team1_player2_id.eq.${userId},team2_player1_id.eq.${userId},team2_player2_id.eq.${userId}`)
      .order('queue_position'))
    if (!rows?.length) return
    await q('schedule: names', client.from('profiles').select('id, name_slug, nickname, avatar_url').in('id', [...new Set(rows.flatMap(playersOf))]))
    const done = rows.filter((m) => m.status === 'complete').map((m) => m.id)
    if (done.length) await q('schedule: results', client.from('match_results').select('match_id, winning_pair_index, game_number').in('match_id', done))
  }

  // usePlayerSchedule after the fix: slug resolved once; session + all of the session's games in parallel
  // (counts and own games come from the same rows); then names (cached 60 s) and own results in parallel.
  let slugResolved = false
  async function scheduleLoadFixed() {
    if (!slugResolved) {
      const res = await q('schedule: slug', client.from('profiles').select('id, name_slug, nickname, avatar_url').eq('name_slug', slug).maybeSingle())
      if (!res.error) slugResolved = true
    }
    const [, { data: rows }] = await Promise.all([
      q('schedule: session', client.from('sessions').select('id, name, date, venue, time, duration, status, court_count').eq('id', SESSION_ID).maybeSingle()),
      q('schedule: matches', client.from('matches').select(MATCH_COLUMNS).eq('session_id', SESSION_ID).order('queue_position')),
    ])
    const own = (rows ?? []).filter((m) => playersOf(m).includes(userId))
    if (!own.length) return
    const done = own.filter((m) => m.status === 'complete').map((m) => m.id)
    await Promise.all([
      now() - scheduleNames.at > PROFILE_TTL_MS
        ? q('schedule: names', client.from('profiles').select('id, name_slug, nickname, avatar_url').in('id', [...new Set(own.flatMap(playersOf))]))
            .then((res) => { if (!res.error) scheduleNames.at = now() })
        : null,
      done.length ? q('schedule: results', client.from('match_results').select('match_id, winning_pair_index, game_number').in('match_id', done)) : null,
    ])
  }

  // useMatchCheers. current: every eligible session's completed games + every cheer ever given, then names.
  // fixed (live update only): the live session's completed games, then the cheers for those games + names.
  async function cheersLoad(scope) {
    const sessions = scope === 'live' ? [SESSION_ID] : cheerSessions
    const [, matchesRes, cheersRes] = await Promise.all([
      cheerTypesLoaded ? null : q('cheers: types', client.from('cheer_types').select('id, slug, name, emoji').eq('is_active', true)),
      q('cheers: matches', client.from('matches').select('id, session_id, queue_position, team1_player1_id, team1_player2_id, team2_player1_id, team2_player2_id').in('session_id', sessions).eq('status', 'complete')),
      scope === 'live' ? null : q('cheers: given', client.from('cheers').select('match_id, receiver_id').eq('giver_id', userId).not('match_id', 'is', null)),
    ])
    cheerTypesLoaded = true
    const mine = (matchesRes.data ?? []).filter((m) => playersOf(m).includes(userId))
    if (scope === 'live' && mine.length) {
      await q('cheers: given', client.from('cheers').select('match_id, receiver_id').eq('giver_id', userId).in('match_id', mine.map((m) => m.id)))
    }
    void cheersRes
    const others = [...new Set(mine.flatMap(playersOf).filter((id) => id !== userId))]
    if (others.length) await q('cheers: names', client.from('profiles').select('id, nickname, name_slug').in('id', others))
  }

  async function refreshAll() {
    const t0 = now()
    const write = screenWrite
    screenWrite = null
    if (isBoard) await courtLoad()
    else await Promise.all([CLIENT === 'fixed' ? scheduleLoadFixed() : scheduleLoadCurrent(), courtLoad()])
    if (write) metrics.screens.push({ write, device: index, ms: now() - write, reloadMs: now() - t0 })
  }

  function onSessionMessage(msg) {
    metrics.messages++
    if (lastWriteAt && waitingForWrite !== lastWriteAt) {
      waitingForWrite = lastWriteAt
      screenWrite = lastWriteAt
      metrics.deliveries.push({ write: lastWriteAt, device: index, ms: now() - lastWriteAt })
    }
    if (COURT_TABLES.includes(msg?.table) && !coalesceTimer) {
      coalesceTimer = setTimeout(() => { coalesceTimer = null; void refreshAll() }, coalesceDelay())
    }
    if (!isBoard && msg?.table === 'matches' && msg.op === 'UPDATE' && msg.status === 'complete') {
      if (CLIENT === 'current') void cheersLoad('all')
      else if (!cheersTimer) cheersTimer = setTimeout(() => { cheersTimer = null; void cheersLoad('live') }, coalesceDelay())
    }
  }

  // What the device needs before its first screen load (not counted against the session).
  if (!isBoard) {
    const { data: me } = await client.from('profiles').select('name_slug').eq('id', userId).maybeSingle()
    slug = me?.name_slug
    const { data: regs } = await client.from('session_registrations').select('session_id').eq('player_id', userId)
    const { data: eligible } = await client.from('sessions').select('id').in('status', ['in_progress', 'complete']).in('id', (regs ?? []).map((r) => r.session_id))
    cheerSessions = (eligible ?? []).map((s) => s.id)
  }

  const subs = []
  const topics = isBoard ? [`session:${SESSION_ID}`] : [`session:${SESSION_ID}`, `user:${userId}`]
  for (const topic of topics) {
    const t0 = now()
    const sub = await realtime.subscribe(rawSql(LIVE_SQL, [topic]), { materialize: false })
    let baseline = true
    sub.onUpdate((u) => {
      if (u.type === 'rows') { baseline = false; return }
      if (baseline) return
      for (const c of u.changes) {
        if (c.type === 'upsert' && topic.startsWith('session:')) onSessionMessage(c.row?.msg)
      }
    })
    subs.push(sub)
    record(`subscribe ${topic.split(':')[0]}`, now() - t0, true, undefined, 0, index)
  }

  // Mount: the initial load, then the catch-up useRealtime runs on the first connect (both versions:
  // the catch-up covers changes the live query's first result swallows as its baseline).
  await refreshAll()
  if (!isBoard) await cheersLoad('all')
  await refreshAll()
  const pollTimer = setInterval(() => { void courtLoad() }, POLL_MS + Math.random() * 1000)
  return {
    async stop() {
      clearInterval(pollTimer)
      clearTimeout(coalesceTimer)
      clearTimeout(cheersTimer)
      for (const s of subs) s.unsubscribe()
      realtime.close()
    },
  }
}

// ---------------------------------------------------------------- database owner (reset, recycle, sampler)
const owner = new pg.Client({ connectionString: CS.replace(/sslmode=require/, 'sslmode=verify-full') })
await owner.connect()
async function resetSession() {
  await owner.query('delete from public.match_results where match_id in (select id from public.matches where session_id = $1)', [SESSION_ID])
  await owner.query("update public.matches set status = 'queued', court_number = null, started_at = null where session_id = $1", [SESSION_ID])
}
async function sampleBackends(label) {
  const { rows } = await owner.query(`
    select coalesce(nullif(usename, ''), backend_type) who, coalesce(nullif(application_name, ''), '-') app, count(*)::int n
    from pg_stat_activity where pid <> pg_backend_pid() group by 1, 2 order by 3 desc`)
  metrics.backends.push({ t: now(), label, total: rows.reduce((a, r) => a + r.n, 0), rows })
}

// ---------------------------------------------------------------- admin (CourtCard.handleFinish)
const admin = dataClient(await tokenFor(cast.admin))
async function finishAndStart(court) {
  // What the admin's screen already holds: the game on this court and the queue head.
  const [{ data: playing }, { data: queued }] = await Promise.all([
    admin.from('matches').select('id, started_at').eq('session_id', SESSION_ID).eq('status', 'playing').eq('court_number', court).limit(1).maybeSingle(),
    admin.from('matches').select('id').eq('session_id', SESSION_ID).eq('status', 'queued').order('queue_position').limit(1).maybeSingle(),
  ])
  let next = queued
  if (!next && !playing) {
    await resetSession() // out of games: recycle them so the session keeps going
    ;({ data: next } = await admin.from('matches').select('id').eq('session_id', SESSION_ID).eq('status', 'queued').order('queue_position').limit(1).maybeSingle())
  }
  lastWriteAt = now()
  metrics.writes.push({ t: lastWriteAt, kind: `court ${court}` })
  if (ADMIN === 'finish_match' && playing) {
    const outcome = Math.random() < 0.5 ? 'team1' : 'team2'
    await timed('admin finish_match', admin.rpc('finish_match', { p_match_id: playing.id, p_outcome: outcome }))
    return
  }
  if (playing) {
    await Promise.all([
      timed('admin finish', admin.from('matches').update({ status: 'complete', duration_seconds: GAME_SECONDS }).eq('id', playing.id).eq('status', 'playing').select('id')),
      timed('admin result', admin.from('match_results').insert({ match_id: playing.id, winning_pair_index: Math.random() < 0.5 ? 1 : 2, game_number: 1 })),
    ])
  }
  if (next) {
    await timed('admin start', admin.from('matches').update({ status: 'playing', court_number: court, started_at: new Date().toISOString() }).eq('id', next.id).eq('status', 'queued').select('id'))
  }
}

// ---------------------------------------------------------------- run
const devices = []
let interrupted = false
process.on('SIGINT', () => { interrupted = true })
const startedAt = new Date().toISOString()
console.log(`[sim-neon] start ${startedAt} endpoint=${ENDPOINT} client=${CLIENT} admin=${ADMIN} devices=${DEVICES} minutes=${MINUTES} game=${GAME_SECONDS}s`)
await sampleBackends('before')
const samplerTimer = setInterval(() => { void sampleBackends('during').catch(() => {}) }, 15_000)
let mountRequests = 0
let measureFrom = 0
try {
  await resetSession()
  for (let i = 0; i < DEVICES; i++) {
    devices.push(await startDevice(i))
    await sleep(300)
  }
  mountRequests = metrics.requests.filter((r) => r.device >= 0).length
  console.log(`[sim-neon] ${devices.length} devices connected, ${mountRequests} mount requests`)
  await sleep(5000)
  await sampleBackends('connected')
  measureFrom = now()
  const courts = 2
  const endAt = now() + MINUTES * 60_000
  const stagger = (GAME_SECONDS * 1000) / courts
  for (let c = 1; c <= courts; c++) await finishAndStart(c)
  let tick = 0
  while (now() < endAt && !interrupted) {
    await sleep(stagger)
    await finishAndStart((tick % courts) + 1)
    tick++
    process.stdout.write(`\r[sim-neon] ${Math.round((endAt - now()) / 1000)} s left, ${metrics.writes.length} game changes, ${metrics.requests.length} requests   `)
  }
  await sleep(3000) // let the last burst's reloads finish
} finally {
  clearInterval(samplerTimer)
  await sampleBackends('end').catch(() => {})
  console.log('\n[sim-neon] stopping devices')
  for (const d of devices) await d.stop().catch(() => {})
  await sleep(3000)
  await sampleBackends('after').catch(() => {})
  await owner.end()
}

// ---------------------------------------------------------------- report
const pct = (arr, p) => (arr.length ? arr.slice().sort((a, b) => a - b)[Math.min(arr.length - 1, Math.floor(p * arr.length))] : null)
const stats = (ms) => ({ n: ms.length, p50: pct(ms, 0.5), p95: pct(ms, 0.95), max: ms.length ? Math.max(...ms) : null })
const session = metrics.requests.filter((r) => r.t >= measureFrom)
const phones = session.filter((r) => r.device >= 0)
const byWhat = {}
for (const r of session) (byWhat[r.what] ??= []).push(r)
const totals = metrics.backends.map((b) => b.total)
const minutes = (metrics.requests.at(-1)?.t - measureFrom) / 60_000 || MINUTES
const summary = {
  startedAt, endedAt: new Date().toISOString(), client: CLIENT, admin: ADMIN, devices: DEVICES, minutes: +minutes.toFixed(2), gameSeconds: GAME_SECONDS,
  gameChanges: metrics.writes.length,
  mount: { requests: mountRequests, perPhone: +(mountRequests / DEVICES).toFixed(1) },
  requests: session.length,
  phoneRequests: phones.length,
  phoneRequestsPerMinute: +(phones.length / minutes).toFixed(1),
  phoneRequestsPerPhonePerMinute: +(phones.length / minutes / DEVICES).toFixed(2),
  phoneRequestsPerGameChange: +(phones.length / Math.max(1, metrics.writes.length)).toFixed(1),
  phoneBytes: phones.reduce((a, r) => a + (r.bytes ?? 0), 0),
  failedRequests: session.filter((r) => !r.ok).length,
  firstErrors: metrics.errors.slice(0, 5),
  latencyMs: Object.fromEntries(Object.entries(byWhat).sort().map(([k, v]) => [k, { ...stats(v.map((r) => r.ms)), avgBytes: Math.round(v.reduce((a, r) => a + (r.bytes ?? 0), 0) / v.length) }])),
  messagesReceived: metrics.messages,
  deliveryMs: { ...stats(metrics.deliveries.map((d) => d.ms)), expected: metrics.writes.length * DEVICES },
  writeToScreenMs: stats(metrics.screens.map((s) => s.ms)),
  reloadMs: stats(metrics.screens.map((s) => s.reloadMs)),
  backends: {
    before: metrics.backends.find((b) => b.label === 'before')?.total,
    connected: metrics.backends.find((b) => b.label === 'connected')?.total,
    maxDuring: totals.length ? Math.max(...totals) : null,
    after: metrics.backends.find((b) => b.label === 'after')?.total,
    atPeak: metrics.backends.slice().sort((a, b) => b.total - a.total)[0]?.rows,
  },
}
console.log(JSON.stringify(summary, null, 2))
const outDir = resolve(dirname(fileURLToPath(import.meta.url)), 'results')
mkdirSync(outDir, { recursive: true })
const file = resolve(outDir, `sim-neon-${CLIENT}${ADMIN === 'finish_match' ? '-finish_match' : ''}-${startedAt.replace(/[:.]/g, '-')}.json`)
writeFileSync(file, JSON.stringify({ summary, metrics }, null, 0))
console.log(`[sim-neon] wrote ${file}`)
process.exit(0)

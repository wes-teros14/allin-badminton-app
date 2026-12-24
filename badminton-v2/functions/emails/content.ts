/**
 * What each email says (approved mockup: temporary_files/email-notifications-poc.html).
 *
 * `decide` is pure: it gets one queue row and the facts as they are NOW, and returns the email or the reason to
 * skip it. The check happens at send time, not at queue time, because the facts can change in between: the player
 * pays, turns emails off, or the session moves.
 *
 * Layout uses tables and inline styles, because mail apps ignore most other CSS. Every value that a person typed
 * (session name, venue, nickname) goes through `esc`.
 */
import { formatDisplayName } from '../../src/lib/formatDisplayName'
import { derivePaymentState, PAYMENT_STATE_LABEL } from '../../src/lib/paymentState'
import { dateTileParts, formatSessionTime } from '../../src/lib/sessionStamp'

export type EmailKind = 'moved_in' | 'cancelled' | 'changed' | 'receipt' | 'finished' | 'reminder' | 'payment_due' | 'new_sessions'

export type Recipient = {
  email: string | null
  nickname: string | null
  nameSlug: string
  isActive: boolean
  isGuest: boolean
  enabled: boolean
}

/** A session as this player sees it. */
export type SessionFacts = {
  id: string
  name: string
  date: string
  time: string | null
  duration: string | null
  venue: string | null
  price: number | null
  status: string
  registered: boolean
  waitlisted: boolean
  paid: boolean
  exempt: boolean
  activeReceipts: number
  isFull: boolean
}

type SessionCopy = Pick<SessionFacts, 'name' | 'date' | 'time' | 'venue'>
export type Payload = {
  session_ids?: string[]
  /** `changed`: the old values. */
  before?: Partial<Pick<SessionFacts, 'date' | 'time' | 'venue'>>
  /** `cancelled`: a copy, because the session row is gone. */
  session?: SessionCopy
}

export type Email = { subject: string; html: string; text: string }
export type Decision = { send: Email } | { skip: string }
export type Links = { appUrl: string; stopUrl: string }

const NOT_FINISHED = ['registration_open', 'registration_closed', 'schedule_locked', 'in_progress']

export function decide(
  kind: EmailKind,
  payload: Payload,
  who: Recipient,
  sessions: SessionFacts[],
  today: string,
  links: Links,
): Decision {
  const name = formatDisplayName(who.nickname, who.nameSlug)
  const sorted = [...sessions].sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99'))
  const s = sorted[0]
  const make = (m: Message) => ({ send: render(m, name, links) })
  const open = (x: SessionFacts) => `${links.appUrl}/sessions/${x.id}`
  const upcoming = (x: SessionFacts) => x.date >= today && NOT_FINISHED.includes(x.status)

  switch (kind) {
    case 'reminder': {
      // The date is checked again: a moved session gets its reminder from the run before its new date.
      if (!s || !upcoming(s) || s.date !== addDays(today, 1) || !s.registered) return { skip: 'not_relevant' }
      return make({
        subject: `Tomorrow: ${s.name}`,
        title: 'You play tomorrow',
        intro: `your session is on ${longDate(s.date)}.`,
        rows: [{ ...s, facts: [...when(s), s.venue], ...feeLine(s) }],
        after: owes(s) ? `${DUE_RULE} Please pay now and upload your receipt in the app.` : undefined,
        button: [owes(s) ? 'Pay in the app' : 'Open the session', open(s)],
      })
    }
    case 'moved_in':
      if (!s || !upcoming(s) || !s.registered) return { skip: 'not_relevant' }
      return make({
        subject: `You are in: ${s.name}`,
        title: 'You are in',
        intro: 'the admin moved you from the waitlist. You are now registered.',
        rows: [{ ...s, facts: [...when(s), s.venue], ...feeLine(s) }],
        after: `${owes(s) ? `${DUE_RULE} ` : ''}If you cannot play, tell the admin.`,
        button: ['Open the session', open(s)],
      })
    case 'changed': {
      if (!s || !upcoming(s) || !(s.registered || s.waitlisted)) return { skip: 'not_relevant' }
      const before = payload.before ?? {}
      const changes: { word: string; from: string; to: string }[] = []
      const add = (word: string, from: string, to: string) => { if (from !== to) changes.push({ word, from, to }) }
      add('date', before.date ? longDate(before.date) : 'Not set', longDate(s.date))
      add('time', formatSessionTime(before.time) ?? 'Not set', formatSessionTime(s.time) ?? 'Not set')
      add('venue', before.venue || 'Not set', s.venue || 'Not set')
      if (changes.length === 0) return { skip: 'not_relevant' }
      const changed = new Set(changes.map((c) => c.word))
      return make({
        subject: `Changed: ${s.name}`,
        title: 'The session changed',
        intro: `the admin changed the ${listWords(changes.map((c) => c.word))}.`,
        rows: [{ ...s, changes, facts: [changed.has('time') ? null : formatSessionTime(s.time), changed.has('venue') ? null : s.venue] }],
        after: 'If you cannot play, tell the admin.',
        button: ['Open the session', open(s)],
      })
    }
    case 'cancelled': {
      const gone = payload.session
      if (!gone || gone.date < today) return { skip: 'not_relevant' }
      return make({
        subject: `Cancelled: ${gone.name}`,
        title: 'The session is cancelled',
        intro: `do not go to the venue on ${longDate(gone.date)}.`,
        rows: [{ ...gone, facts: [formatSessionTime(gone.time), gone.venue] }],
        after: 'If you already paid, ask the admin about your payment.',
        button: ['See other sessions', `${links.appUrl}/sessions`],
      })
    }
    case 'receipt':
      if (!s || !s.registered || state(s) !== 'unpaid') return { skip: 'not_relevant' }
      return make({
        subject: `Upload your receipt again: ${s.name}`,
        title: 'The admin did not accept your receipt',
        intro: 'please check the receipt and upload it again.',
        rows: [{ ...s, facts: [], ...feeLine(s) }],
        button: ['Upload a receipt', open(s)],
      })
    case 'finished':
      if (!s || s.status !== 'complete' || !s.registered || !owes(s)) return { skip: 'not_relevant' }
      return make({
        subject: `Please pay ${peso(s.price ?? 0)}: ${s.name}`,
        title: 'You did not pay for this session yet',
        intro: 'the session is finished. Please pay and upload your receipt in the app.',
        rows: [{ ...s, facts: [], amount: peso(s.price ?? 0) }],
        after: DAILY_RULE,
        button: ['Pay in the app', open(s)],
      })
    case 'payment_due': {
      const unpaid = sorted.filter((x) => x.status !== 'setup' && x.date <= today && x.registered && owes(x))
      if (unpaid.length === 0) return { skip: 'not_relevant' }
      const total = peso(unpaid.reduce((sum, x) => sum + (x.price ?? 0), 0))
      const one = unpaid.length === 1
      return make({
        subject: one ? `Payment due: ${total} for ${unpaid[0].name}` : `Payment due: ${total} for ${unpaid.length} sessions`,
        title: one ? 'You have 1 unpaid session' : `You have ${unpaid.length} unpaid sessions`,
        intro: 'please pay and upload your receipt in the app.',
        rows: unpaid.map((x) => ({ ...x, facts: [], amount: peso(x.price ?? 0) })),
        after: DAILY_RULE,
        button: ['Pay in the app', one ? open(unpaid[0]) : `${links.appUrl}/sessions`],
      })
    }
    case 'new_sessions': {
      const fresh = sorted.filter((x) => x.date >= today && x.status === 'registration_open' && !x.registered && !x.waitlisted)
      if (fresh.length === 0) return { skip: 'not_relevant' }
      const one = fresh.length === 1
      return make({
        subject: one ? `New session: ${fresh[0].name}` : `${fresh.length} new sessions are open`,
        title: one ? 'A new session is open' : `${fresh.length} new sessions are open`,
        intro: 'you can register now.',
        rows: fresh.map((x) => ({
          ...x,
          facts: [...when(x), x.venue, x.price ? `Fee: ${peso(x.price)}` : null, x.isFull ? 'Full. You can join the waitlist.' : null],
        })),
        button: one ? ['Open the session', open(fresh[0])] : ['See the sessions', `${links.appUrl}/sessions`],
      })
    }
  }
}

// ---------- words ----------

const state = (s: SessionFacts) => derivePaymentState({ paid: s.paid, activeReceiptCount: s.activeReceipts, exempt: s.exempt })
/** There is a fee, and the player did not pay it or send a receipt. */
const owes = (s: SessionFacts) => (s.price ?? 0) > 0 && state(s) === 'unpaid'
/** Nobody reads the sender address (owner, 2026-12-24). */
const NO_REPLY = 'Do not reply to this email. If you have a question, ask the admin in the group chat.'
const DAILY_RULE = 'You get an email each day until you pay. If you already paid, upload the receipt.'
const DUE_RULE = 'The payment is due 24 hours before the session.'
const peso = (n: number) => `₱${n.toLocaleString('en-US')}`

function feeLine(s: SessionFacts): Pick<Row, 'fee' | 'feeDue'> {
  if (!s.price) return {}
  const now = state(s)
  if (now === 'exempt') return { fee: PAYMENT_STATE_LABEL.exempt }
  return { fee: `Payment: ${PAYMENT_STATE_LABEL[now]}, ${peso(s.price)}`, feeDue: now === 'unpaid' }
}

function when(s: Pick<SessionFacts, 'time' | 'duration'>): (string | null)[] {
  const hours = s.duration ? `${s.duration} ${s.duration === '1' ? 'hour' : 'hours'}` : null
  return [[formatSessionTime(s.time), hours].filter(Boolean).join(', ') || null]
}

function listWords(words: string[]): string {
  return words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`
}

/** "Sunday, 27 December". Built from UTC parts, so the machine's time zone cannot move the day. */
export function longDate(date: string): string {
  const d = new Date(`${date}T00:00:00Z`)
  const part = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-US', { ...o, timeZone: 'UTC' })
  return `${part({ weekday: 'long' })}, ${d.getUTCDate()} ${part({ month: 'long' })}`
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

// ---------- layout ----------

type Row = {
  name: string
  date: string
  facts: (string | null | undefined)[]
  changes?: { word: string; from: string; to: string }[]
  fee?: string
  feeDue?: boolean
  amount?: string
}
type Message = { subject: string; title: string; intro: string; rows: Row[]; after?: string; button: [string, string] }

const INK = '#1B1220', MUTED = '#6B5F73', PRIMARY = '#6F3E87', LINE = '#E7E0EC', RED = '#B3252B'
const FONT = "font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"

export function esc(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}
const upper = (word: string) => word[0].toUpperCase() + word.slice(1)

function rowHtml(r: Row): string {
  const t = dateTileParts(r.date)
  const tile = t
    ? `<div style="width:52px;padding:5px 0;border-radius:8px;background:#EDE0F5;color:${PRIMARY};text-align:center;font-size:12px;line-height:15px;font-weight:600">${t.weekday}<div style="font-size:20px;line-height:23px;font-weight:700;color:${INK}">${t.day}</div>${t.month}</div>`
    : ''
  const small = (html: string, color = MUTED) => `<div style="font-size:13px;line-height:20px;color:${color}">${html}</div>`
  const lines = [
    ...(r.changes ?? []).map((c) => small(`${upper(c.word)}: <s>${esc(c.from)}</s> <b style="color:${INK}">${esc(c.to)}</b>`)),
    ...r.facts.filter((f): f is string => !!f).map((f) => small(esc(f))),
    r.fee ? small(`<b>${esc(r.fee)}</b>`, r.feeDue ? RED : MUTED) : '',
  ].join('')
  const cell = `padding:12px 0;border-bottom:1px solid ${LINE};vertical-align:middle`
  return `<tr><td width="66" style="${cell}">${tile}</td><td style="${cell}"><div style="font-size:15px;line-height:22px;font-weight:600;color:${INK}">${esc(r.name)}</div>${lines}</td><td align="right" style="${cell};padding-left:10px;font-size:15px;font-weight:600;white-space:nowrap;color:${INK}">${esc(r.amount ?? '')}</td></tr>`
}

function render(m: Message, name: string, { appUrl, stopUrl }: Links): Email {
  const intro = `Hi ${name}, ${m.intro}`
  const p = (html: string) => `<p style="margin:0 0 12px;font-size:15px;line-height:23px;color:${INK}">${html}</p>`
  // One subject line only: a line break in a session name must not reach the header.
  const subject = m.subject.replace(/\s+/g, ' ').trim()
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#FAF7FB;${FONT}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF7FB"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;text-align:left"><tr><td style="background:#FFFFFF;border:1px solid ${LINE};border-radius:14px;padding:24px 22px">
<img src="${esc(appUrl)}/logo-192.png" width="48" height="48" alt="Badminton Tayo" style="display:block;margin-bottom:16px">
<h1 style="margin:0 0 10px;font-size:22px;line-height:28px;font-weight:700;color:${INK}">${esc(m.title)}</h1>
${p(esc(intro))}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;border-top:1px solid ${LINE}">${m.rows.map(rowHtml).join('')}</table>
${m.after ? p(esc(m.after)) : ''}
<a href="${esc(m.button[1])}" style="display:inline-block;padding:11px 20px;border-radius:8px;background:${PRIMARY};color:#FFFFFF;font-size:15px;line-height:22px;font-weight:600;text-decoration:none">${esc(m.button[0])}</a>
</td></tr><tr><td style="padding:16px 2px 0;font-size:13px;line-height:20px;color:${MUTED}">${NO_REPLY}<br>You get this email because you have an Badminton Tayo account. <a href="${esc(stopUrl)}" style="color:${PRIMARY}">Stop these emails</a></td></tr></table>
</td></tr></table></body></html>`
  const text = [
    m.title, '', intro, '',
    ...m.rows.map((r) => [
      `${r.name}, ${longDate(r.date)}${r.amount ? `, ${r.amount}` : ''}`,
      ...(r.changes ?? []).map((c) => `${upper(c.word)}: ${c.to} (was ${c.from})`),
      ...r.facts.filter((f): f is string => !!f),
      ...(r.fee ? [r.fee] : []),
    ].join('\n') + '\n'),
    ...(m.after ? [m.after, ''] : []),
    `${m.button[0]}: ${m.button[1]}`, '',
    NO_REPLY,
    `Stop these emails: ${stopUrl}`,
  ].join('\n')
  return { subject, html, text }
}

import { describe, expect, it } from 'vitest'
import { addDays, decide, longDate, type Recipient, type SessionFacts } from './content'

const TODAY = '2026-12-26'
const links = { appUrl: 'https://app.test', stopUrl: 'https://app.test/stop-emails?token=t' }
const who: Recipient = { email: 'a@x.test', nickname: 'Alex', nameSlug: 'alex', isActive: true, isGuest: false, enabled: true }
const session = (o: Partial<SessionFacts> = {}): SessionFacts => ({
  id: 's1', name: 'Last Palo', date: '2026-12-27', time: '18:00', duration: '3', venue: 'Hall A', price: 250,
  status: 'schedule_locked', registered: true, waitlisted: false, paid: false, exempt: false, activeReceipts: 0, isFull: false, ...o,
})
const run = (kind: Parameters<typeof decide>[0], s: SessionFacts[], payload = {}) => decide(kind, payload, who, s, TODAY, links)
const sent = (d: ReturnType<typeof decide>) => {
  if ('skip' in d) throw new Error(`skipped: ${d.skip}`)
  return d.send
}
const skipped = { skip: 'not_relevant' }

describe('reminder', () => {
  it('says when, where and that the fee is unpaid', () => {
    const m = sent(run('reminder', [session()]))
    expect(m.subject).toBe('Tomorrow: Last Palo')
    expect(m.text).toContain('Hi Alex, your session is on Sunday, 27 December.')
    expect(m.text).toContain('6:00 PM, 3 hours')
    expect(m.text).toContain('Hall A')
    expect(m.text).toContain('Payment: Unpaid, ₱250')
    expect(m.text).toContain('The payment is due 24 hours before the session. Please pay now')
    expect(m.text).toContain('https://app.test/sessions/s1')
    expect(m.html).toContain('https://app.test/stop-emails?token=t')
    expect(m.html).toContain('because you have a Badminton Tayo account.')
    for (const body of [m.html, m.text]) expect(body).toContain('Do not reply to this email. If you have a question, ask the admin in the group chat.')
  })
  it('is skipped if the session moved, was removed, or the player left', () => {
    expect(run('reminder', [session({ date: '2026-12-28' })])).toEqual(skipped)
    expect(run('reminder', [])).toEqual(skipped)
    expect(run('reminder', [session({ registered: false })])).toEqual(skipped)
    expect(run('reminder', [session({ status: 'complete' })])).toEqual(skipped)
  })
  it('shows no fee for an exempt player and "Paid" for a paid one', () => {
    const exempt = sent(run('reminder', [session({ exempt: true })])).text
    expect(exempt).toContain('No fee')
    expect(exempt).not.toContain('Unpaid')
    const paid = sent(run('reminder', [session({ paid: true })])).text
    expect(paid).toContain('Payment: Paid, ₱250')
    expect(exempt + paid).not.toContain('Please pay')
  })
})

describe('payment due', () => {
  const done = (o: Partial<SessionFacts>) => session({ status: 'complete', date: '2026-12-20', ...o })
  it('lists only unpaid sessions and adds them up', () => {
    const m = sent(run('payment_due', [
      done({ id: 'a', name: 'Smash', price: 1000 }), done({ id: 'b', name: 'Shuttle', date: '2026-12-13' }),
      done({ id: 'c', name: 'PaidOne', paid: true }), done({ id: 'd', name: 'SentOne', activeReceipts: 1 }),
      done({ id: 'e', name: 'ExemptOne', exempt: true }), done({ id: 'f', name: 'FreeOne', price: null }),
    ]))
    expect(m.subject).toBe('Payment due: ₱1,250 for 2 sessions')
    expect(m.text).not.toMatch(/PaidOne|SentOne|ExemptOne|FreeOne/)
    expect(m.text.indexOf('Shuttle')).toBeLessThan(m.text.indexOf('Smash'))
  })
  it('counts a session of today that is not finished, but not one that is still to come', () => {
    expect(sent(run('payment_due', [session({ date: TODAY })])).subject).toBe('Payment due: ₱250 for Last Palo')
    expect(run('payment_due', [session()])).toEqual(skipped)
  })
  it('is skipped when the player paid after it was queued', () => {
    expect(run('payment_due', [done({ paid: true })])).toEqual(skipped)
  })
})

describe('new sessions', () => {
  const open = (o: Partial<SessionFacts>) => session({ status: 'registration_open', registered: false, ...o })
  it('leaves out sessions the player already joined and marks a full one', () => {
    const m = sent(run('new_sessions', [open({ id: 'a', name: 'One' }), open({ id: 'b', name: 'Two', isFull: true }), open({ id: 'c', name: 'Mine', registered: true })]))
    expect(m.subject).toBe('2 new sessions are open')
    expect(m.text).toContain('Full. You can join the waitlist.')
    expect(m.text).not.toContain('Mine')
  })
  it('is skipped if registration closed', () => {
    expect(run('new_sessions', [open({ status: 'registration_closed' })])).toEqual(skipped)
  })
})

describe('events', () => {
  it('changed: names only what changed', () => {
    const m = sent(run('changed', [session({ time: '19:00' })], { before: { date: '2026-12-27', time: '18:00:00', venue: 'Hall A' } }))
    expect(m.text).toContain('the admin changed the time.')
    expect(m.text).toContain('Time: 7:00 PM (was 6:00 PM)')
    expect(m.text).not.toContain('Venue:')
  })
  it('changed: is skipped if it was changed back', () => {
    expect(run('changed', [session()], { before: { date: '2026-12-27', time: '18:00', venue: 'Hall A' } })).toEqual(skipped)
  })
  it('cancelled: uses the copy, because the session is gone', () => {
    const payload = { session: { name: 'Gone', date: '2027-01-10', time: '18:00', venue: 'Hall A' } }
    expect(sent(run('cancelled', [], payload)).subject).toBe('Cancelled: Gone')
    expect(run('cancelled', [], { session: { ...payload.session, date: '2026-12-01' } })).toEqual(skipped)
  })
  it('receipt: is skipped if a new receipt is waiting', () => {
    expect(sent(run('receipt', [session()])).subject).toBe('Upload your receipt again: Last Palo')
    expect(run('receipt', [session({ activeReceipts: 1 })])).toEqual(skipped)
  })
  it('finished: asks for the fee, but not from a player who paid, sent a receipt or has no fee', () => {
    const done = (o: Partial<SessionFacts> = {}) => run('finished', [session({ status: 'complete', date: TODAY, ...o })])
    expect(sent(done()).subject).toBe('Please pay ₱250: Last Palo')
    for (const o of [{ paid: true }, { activeReceipts: 1 }, { exempt: true }, { price: null }, { status: 'in_progress' }]) expect(done(o)).toEqual(skipped)
  })
  it('moved in: is skipped if the admin removed the player again', () => {
    expect(sent(run('moved_in', [session()])).subject).toBe('You are in: Last Palo')
    expect(run('moved_in', [session({ registered: false })])).toEqual(skipped)
  })
})

it('greets the player by nickname, and by the profile name only if there is no nickname', () => {
  const hi = (o: Partial<Recipient>) => sent(decide('reminder', {}, { ...who, nameSlug: 'maria-cruz', ...o }, [session()], TODAY, links)).text
  expect(hi({ nickname: 'Ging' })).toContain('Hi Ging,')
  expect(hi({ nickname: null })).toContain('Hi Maria Cruz,')
  expect(hi({ nickname: ' ' })).toContain('Hi Maria Cruz,')
})

it('escapes text that people typed, and keeps the subject on one line', () => {
  const m = sent(run('reminder', [session({ name: '<img src=x>\nBcc: a', venue: '"<b>' })]))
  expect(m.html).not.toContain('<img src=x>')
  expect(m.html).toContain('&lt;img src=x&gt;')
  expect(m.html).toContain('&quot;&lt;b&gt;')
  expect(m.subject).toBe('Tomorrow: <img src=x> Bcc: a')
})

it('handles dates across a year end', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(longDate('2027-01-10')).toBe('Sunday, 10 January')
})

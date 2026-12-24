#!/usr/bin/env node
// Tests real invites. The only guest is CALENDAR_TEST_TO in .env.calendar.
//   node scripts/calendar/try.mjs add|change|remove-guest|delete [all]
// Without "all", Google sends notices only to guests who do not use Google Calendar. With "all", it emails each guest.
import { calendarApi, need, readEnv } from './google.mjs'

const [action, notify] = process.argv.slice(2)
if (!['add', 'change', 'remove-guest', 'delete'].includes(action)) {
  console.error('Use: add, change, remove-guest or delete')
  process.exit(2)
}
const env = readEnv()
need(env, 'CALENDAR_TEST_TO')
const api = await calendarApi()
const send = { sendUpdates: notify === 'all' ? 'all' : 'externalOnly' }
const TAG = 'badmintontayo=test'
const day = new Date(Date.now() + 7 * 86_400_000 + 8 * 3_600_000).toISOString().slice(0, 10) // a week from now, Manila
const at = (time) => ({ dateTime: `${day}T${time}:00+08:00`, timeZone: 'Asia/Manila' })

if (action === 'add') {
  await api('POST', '', send, {
    summary: 'Badminton: TEST session', location: 'Example Sports Center', start: at('18:00'), end: at('21:00'),
    attendees: [{ email: env.CALENDAR_TEST_TO }],
    guestsCanSeeOtherGuests: false, guestsCanInviteOthers: false, guestsCanModify: false,
    extendedProperties: { private: { badmintontayo: 'test' } },
  })
  console.log(`Added for ${day}, 6:00 PM.`)
} else {
  const { items = [] } = await api('GET', '', { privateExtendedProperty: TAG })
  if (items.length === 0) throw new Error('No test event. Run "add" first.')
  for (const event of items) {
    if (action === 'delete') await api('DELETE', `/${event.id}`, send)
    if (action === 'change') await api('PATCH', `/${event.id}`, send, { start: at('19:00'), end: at('22:00') })
    if (action === 'remove-guest') await api('PATCH', `/${event.id}`, send, { attendees: [] })
  }
  console.log(`${action}: done for ${items.length} event(s).`)
}

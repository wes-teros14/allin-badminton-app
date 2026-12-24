# Calendar invites — plan (owner chose option A, 2026-12-24)

One club Google account owns one event for each session. The app adds the registered players as guests.
**Parked by the owner on 2026-12-24.** Instead: an "Add to Google Calendar" link on the "You're registered!" page. Next step when it starts again: the owner makes the club Google account and runs `connect.mjs`.

Drawing: `docs/visual/calendar-invites-player-view.html`. Not built. Only the connect and test scripts exist (`badminton-v2/scripts/calendar/`).

## Rules
- **Only registered players are guests (owner, 2026-12-24).** Not waitlisted players; they are added when the admin moves them in.
- Removed player: off the guest list. Session date, time, venue or name changes: same event changes. Session deleted: event deleted, also with plain "Delete".
- Guests cannot see each other. An answer of "No" in Google does not cancel the registration.
- Assumed: a separate "Calendar" switch on Profile, on by default; "Stop all emails" also turns it off.

## Verified in Google's docs (2026-12-24)
- Organizer changes go to all guests. Auto-add depends on the player's setting: from everyone / known sender / after an answer.
- Notices: `all`, `externalOnly` (default, only guests without Google Calendar), `none` (Google warns of lost events).
- A patch of `attendees` replaces the whole list, so read the event first and keep each guest's answer.
- Own event ids are permitted (a-v, 0-9, 5+ characters): use one made from the session id, so two runs cannot make two events.
- A refresh token in "Testing" status dies after 7 days; else after 6 months without use.

## To find out with the test scripts
1. Does the event show in the owner's Gmail calendar without a tap? With `externalOnly` and with `all`?
2. Do a change, a guest removal and a delete reach that calendar, and how many emails does Google send?

## Then build
- Table with the last synced state of each event; Neon Function `calendar` that compares it with the coming sessions and fixes each difference
  (safe to run at any time); ping after register, move in, remove, edit and delete; the daily run is the safety net.
- Tests on dev with the owner's address only, then production with owner OK.

# Email notifications — plan (2026-12-24, LIVE on production the same day)

Decided: Resend; one on/off switch. Approved: seven emails and the mockup. Mockup: `temporary_files/email-notifications-poc.html`.

Decision page: `docs/visual/decisions/decision-email-notifications.html`. Nothing is built.

## Verified facts
- An email system existed: added 2026-04-12 (`466b0e6`, Supabase + Resend), removed by migration 050. Reason not recorded.
- Its code sent from `onboarding@resend.dev`. Resend delivers from that address only to the account owner's own email, so
  as committed it could not reach players.
- Data is on Neon now. `functions/awards` has the pattern to reuse: daily trigger + staff ping, `DATABASE_URL` injected.
- `mrkws.com` DNS is at Spaceship; no MX, TXT or DMARC records. Sending needs added records, not a DNS move.
- Production sessions: 8–20 players when full; 5 future sessions open at the same time.
- Emails are hidden from players (migrations 101, 102). The function reads them on the server only.
- Waitlist "Move in" tells the player nothing today.
- Owner rejected an hourly Function (~15–17 CU-h/month), so: one daily run + pings.

## Not verified
- Number of active players with an email (sets the size of "New sessions are open"). Count it on production with owner OK.
- Domains included in Resend's free plan: sources differ (1 or 3). One is enough.

## Built (2026-12-24, branch `email-notifications`)
- `scripts/neon/migrations/111_email_notifications.sql`: applied to Neon dev and production.
- `functions/emails/`: `content.ts` words, `db.ts` SQL, `run.ts` a pass, `handler.ts` front door, `stopToken.ts`, `resend.ts`.
- `neon.ts`: Function `emails`, trigger `emails-daily` (04:00 UTC = 12:00 Manila; 10:00 before 2026-12-24).
- App: Profile switch, `/stop-emails`, checkbox in Edit session, "Delete and email players" on Admin. All hidden without
  `VITE_NEON_EMAILS_URL` (except `/stop-emails`).
- Tests: `functions/emails/*.test.ts`; `npx vite-node scripts/neon/tests/email-notifications.ts` (dev, rolls back).

## Dev status (2026-12-24)
- Domain verified in Resend. Function `emails` runs on Neon dev in test mode; settings in `badminton-v2/.env.emails` (git-ignored).
- All 7 emails sent to the owner: 4 through the app and the deployed Function, 3 daily ones from a script. No trigger on dev, so the
  daily run through the trigger is not tested.
- Resend account, DNS and API key in steps 1-2 are done.

## To go live (done 2026-12-24; `VITE_NEON_EMAILS_URL` on Vercel is not needed)
- The site's CNAME record `badmintontayo` (Vercel) must stay as it is. Resend's records go on names below it, such as `send.badmintontayo`.
  Leave "receiving" off: it needs an MX record on the name that has the CNAME.
1. Owner: Resend account; add domain `badmintontayo.mrkws.com`; copy its DNS records to Spaceship; wait for "Verified"; make an API key.
2. Owner: put in the deploy env file (never in chat or the repo): `RESEND_API_KEY`, `STOP_LINK_SECRET` (long random text),
   `EMAIL_FROM`, `EMAIL_MODE=test`, `EMAIL_TEST_TO` (own address), `EMAIL_START_DATE`, `EMAILS_APP_URL`, `EMAILS_FUNCTION_URL`.
3. Deploy `emails` on dev; real sends to the owner; check Gmail phone + desktop, spam, the Unsubscribe button.
4. Production, with owner OK: migration 111 -> `refresh-schema` -> Function with `EMAIL_MODE=live` -> `VITE_NEON_EMAILS_URL` on
   Vercel -> client -> trigger last. Set `EMAIL_START_DATE` to launch day, so old unpaid fees are not emailed.
- A full `neon deploy` now needs the email variables too, for every Function.

- Added 2026-12-24 (owner): on Finish Session, each unpaid player gets a "finished" email at once.

- Added 2026-12-24 (owner): migration 112 + "Email players" button on Admin for new sessions; live. First automatic run 12:00 the same day: OK, 0 emails.

## Later, not in this plan
- Admin summary (who has not paid), calendar file on the reminder, season recap, phone push.

## Assumptions the owner can still change
- ~~Payment timing~~ decided (owner, 2026-12-24): due 24 h before the session, emails until paid. "Session tomorrow" asks first; then
  one payment email each day from the session day. Assumed: daily. A sent receipt pauses it; a dismissed receipt starts it again.
- ~~Replies~~ decided (owner, 2026-12-24): no reply address; each email says to ask the admin in the group chat.
- The reason for the April removal is unknown.

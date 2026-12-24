#!/usr/bin/env node
// Connects the club's Google account one time. Run it, open the address it prints, and sign in as the CLUB account.
//   node scripts/calendar/connect.mjs
// It saves the refresh token in .env.calendar and does not print it. It can change events only on calendars that the
// club account owns.
import http from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { SCOPE, need, readEnv, saveEnv, tokenRequest } from './google.mjs'

const env = readEnv()
need(env, 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET')
const state = randomBytes(24).toString('base64url')
const verifier = randomBytes(48).toString('base64url')

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  const say = (code, text) => { res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(text) }
  if (url.pathname !== '/') return say(404, 'Not found')
  if (url.searchParams.get('state') !== state) return say(400, 'This sign-in did not start here. Run the script again.')
  try {
    const code = url.searchParams.get('code')
    if (!code) throw new Error(`Google sign-in: ${url.searchParams.get('error') ?? 'no code'}`)
    const token = await tokenRequest({
      grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirect,
      client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
    })
    if (!token.refresh_token) throw new Error('Google sent no refresh token. Run the script again.')
    if (!(token.scope ?? '').split(' ').includes(SCOPE)) throw new Error('Calendar access was not selected. Run the script again and select it.')
    saveEnv('GOOGLE_REFRESH_TOKEN', token.refresh_token)
    say(200, 'Connected. You can close this page.')
    console.log('Connected. The token is saved in .env.calendar.')
  } catch (error) {
    say(500, `Not connected. ${error.message}`)
    console.error('Not connected.', error.message)
    process.exitCode = 1
  }
  server.close()
  server.closeAllConnections()
})
let redirect
server.listen(0, '127.0.0.1', () => {
  redirect = `http://127.0.0.1:${server.address().port}`
  const url = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirect, response_type: 'code', scope: SCOPE, state,
    access_type: 'offline', prompt: 'consent select_account',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
  })}`
  console.log(`Open this address and sign in as the CLUB account:\n\n${url}\n`)
})

/**
 * The token in "Stop these emails" links: `<user id>.<HMAC of it>`. It works without sign-in and does not expire,
 * because an old email must still be able to stop new ones. It can only read and change that player's email switch.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const sign = (userId: string, secret: string) => createHmac('sha256', secret).update(`stop-emails:${userId}`).digest('base64url')

export function makeStopToken(userId: string, secret: string): string {
  return `${userId}.${sign(userId, secret)}`
}

/** The user id, or null if the token is malformed or forged. */
export function readStopToken(token: string, secret: string): string | null {
  const [userId, mac, ...rest] = token.split('.')
  if (rest.length > 0 || !mac || !UUID.test(userId)) return null
  const given = Buffer.from(mac)
  const expected = Buffer.from(sign(userId, secret))
  return given.length === expected.length && timingSafeEqual(given, expected) ? userId : null
}

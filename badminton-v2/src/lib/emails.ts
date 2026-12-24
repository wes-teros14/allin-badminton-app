/**
 * The app's side of email notifications (functions/emails, migration 111).
 *
 * On any site but the live one, the feature is off without VITE_NEON_EMAILS_URL: no switch on My Profile and no email
 * choices for staff.
 */
import { supabase } from '@/lib/supabase'

// The address is public, so the live site has it here and needs no Vercel setting. The variable wins if it is set.
const LIVE_HOST = 'badmintontayo.mrkws.com'
const LIVE_URL = 'https://br-polished-unit-aoa3nyat-emails.compute.c-2.ap-southeast-1.aws.neon.tech/'
const isLiveSite = typeof window !== 'undefined' && window.location?.hostname === LIVE_HOST

const FN_URL: string | undefined = import.meta.env.VITE_NEON_EMAILS_URL || (isLiveSite ? LIVE_URL : undefined)

export const emailsAvailable = !!FN_URL

/**
 * Asks the Function to send the emails that an admin action just queued. Best effort, never awaited: the queue
 * keeps them, and the daily 10:00 Manila run sends whatever a ping missed.
 */
export async function pingEmails(): Promise<void> {
  if (!FN_URL) return
  try {
    const token = (await supabase.auth.getSession()).data.session?.access_token
    if (!token) return
    await fetch(FN_URL, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, keepalive: true })
  } catch {
    // The daily run is the safety net.
  }
}

/** The signed-in player's switch. Throws on a failed read: a failure must not look like "On". */
export async function fetchEmailsEnabled(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('email_preferences').select('enabled').eq('user_id', userId).maybeSingle()
  if (error) throw new Error(error.message)
  return data?.enabled ?? true
}

/** Resolves to an error message, or null on success. */
export async function saveEmailsEnabled(userId: string, enabled: boolean): Promise<string | null> {
  const { error } = await supabase
    .from('email_preferences')
    .upsert({ user_id: userId, enabled, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
  return error ? error.message : null
}

export type StopLinkState = { email: string | null; enabled: boolean }
export type StopLinkResult = { kind: 'ok'; state: StopLinkState } | { kind: 'invalid' } | { kind: 'error' }

/** Reads the switch behind a "Stop these emails" link, or sets it when `enabled` is given. No sign-in needed. */
export async function callStopLink(token: string, enabled?: boolean): Promise<StopLinkResult> {
  if (!FN_URL) return { kind: 'error' }
  try {
    const url = new URL(FN_URL)
    url.searchParams.set('token', token)
    if (enabled !== undefined) url.searchParams.set('enabled', String(enabled))
    const res = await fetch(url, { method: enabled === undefined ? 'GET' : 'POST' })
    if (res.status === 404) return { kind: 'invalid' }
    if (!res.ok) return { kind: 'error' }
    return { kind: 'ok', state: (await res.json()) as StopLinkState }
  } catch {
    return { kind: 'error' }
  }
}

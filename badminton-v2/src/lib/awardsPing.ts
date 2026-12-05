/**
 * Asks the `awards` Neon Function (functions/awards) to announce newly held badges now.
 *
 * Called right after Finish Session so "New award: …" reaches players that evening. Best effort and
 * never awaited by the caller: a missing URL, a signed-out staff member or a failed request changes
 * nothing for the session, because the Function's daily 03:00 Manila trigger announces anything a ping
 * missed. The Function itself decides who may ask (admins and moderators).
 */
import { supabase } from '@/lib/supabase'

const FN_URL: string | undefined = import.meta.env.VITE_NEON_AWARDS_URL

export async function pingAwards(): Promise<void> {
  if (!FN_URL) return
  try {
    const token = (await supabase.auth.getSession()).data.session?.access_token
    if (!token) return
    // keepalive: the request survives the admin closing the tab straight after Finish Session.
    await fetch(FN_URL, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, keepalive: true })
  } catch {
    // The daily trigger is the safety net.
  }
}

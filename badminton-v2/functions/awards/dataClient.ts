/**
 * The server's stand-in for `src/lib/supabase.ts` inside the `awards` Function.
 *
 * The app's badge code (src/lib) reads through one shared client, built from the Vite build's settings and
 * signed with the player's token. A Function has neither, so the build (build.ts) swaps that module for this
 * one: same export, a client on this branch's Data API signed with the anonymous token. Reads only. The
 * anonymous role sees every row of sessions, matches, match_results, session_registrations and profiles
 * (checked on dev, 2026-12-05) and none of cheers, which the Function reads over SQL instead (cheersSql.ts).
 *
 * Env: DATA_API_URL (this branch's Data API), ANON_JWT (the same public token the app ships).
 */
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { neonDataBaseUrl } from '@/lib/dataRouter'
import { singleObjectFetch } from '@/lib/singleObjectFetch'

function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

export const supabase = createClient<Database>(neonDataBaseUrl(required('DATA_API_URL')), required('ANON_JWT'), {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: singleObjectFetch() },
})

/** The real module exports this; the badge code does not read it, but keep the module's shape. */
export const usesNeonData = true

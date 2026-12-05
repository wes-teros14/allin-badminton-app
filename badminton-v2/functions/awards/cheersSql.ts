/**
 * The season's cheers, read over SQL — the one read the `awards` Function cannot make through the Data API.
 *
 * The anonymous role has no access to `cheers` (any signed-in player does; a Function is neither). Owner,
 * 2026-12-05: read them over the Function's own database connection rather than give the Function a
 * long-lived "signed in" key. This is a copy of the selection in `fetchSeasonCheers`
 * (src/lib/seasonData.ts): both paths that tie a cheer to a session (its match, or for older cheers the
 * session directly), complete sessions only, inside the season's dates. Everything after the read — keeping
 * played sessions only, the merge, the tally, the ranking — is the app's own code.
 *
 * Same rows as the app, checked 2026-12-05 on dev and production: `cheers` and `cheer_types` are readable
 * in full by any signed-in user (policy `true`), so the owner connection sees no more than a player does;
 * and `cheers.cheer_type_id` is NOT NULL with a foreign key, so this inner join drops nothing the app's
 * `cheer_types(slug)` embed keeps. Change one read, change the other.
 */
import type { SeasonCheer } from '@/lib/seasonData'
import type { DateWindow } from '@/lib/season'
import type { CheerTypeSlug } from '@/types/app'

export const SEASON_CHEERS_SQL = `
  SELECT c.id::text AS id, c.giver_id::text AS giver_id, c.receiver_id::text AS receiver_id,
         c.multiplier, ct.slug, m.session_id::text AS session_id, 0 AS path
    FROM public.cheers c
    JOIN public.cheer_types ct ON ct.id = c.cheer_type_id
    JOIN public.matches m ON m.id = c.match_id
    JOIN public.sessions s ON s.id = m.session_id
   WHERE s.status = 'complete'
     AND ($1::date IS NULL OR s.date >= $1::date)
     AND ($2::date IS NULL OR s.date < $2::date)
  UNION ALL
  SELECT c.id::text, c.giver_id::text, c.receiver_id::text,
         c.multiplier, ct.slug, c.session_id::text, 1
    FROM public.cheers c
    JOIN public.cheer_types ct ON ct.id = c.cheer_type_id
    JOIN public.sessions s ON s.id = c.session_id
   WHERE s.status = 'complete'
     AND ($1::date IS NULL OR s.date >= $1::date)
     AND ($2::date IS NULL OR s.date < $2::date)
  ORDER BY path, id
`

interface Row {
  id: string
  giver_id: string
  receiver_id: string
  multiplier: number | string
  slug: CheerTypeSlug
  session_id: string
}

export type Query = (sql: string, params: unknown[]) => Promise<{ rows: unknown[] }>

/** Match-linked rows come first, as in `fetchSeasonCheers`, so the merge keeps the same copy of a cheer. */
export async function readSeasonCheers(query: Query, w: DateWindow): Promise<SeasonCheer[]> {
  const { rows } = await query(SEASON_CHEERS_SQL, [w.start, w.end])
  return (rows as Row[]).map((r) => ({
    id: r.id,
    giverId: r.giver_id,
    receiverId: r.receiver_id,
    slug: r.slug,
    weight: Number(r.multiplier),
    sessionId: r.session_id,
  }))
}

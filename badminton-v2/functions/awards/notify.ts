/**
 * Writes award notifications, skipping any already sent (migration 099's unique index). Inserting into
 * `notifications` fires the existing Realtime broadcast trigger, so a player with the app open gets the
 * toast at once; everyone else gets it from the unread backlog on their next launch.
 */
import type { Query } from './cheersSql'
import type { AwardNotification } from './run'

export const INSERT_SQL = `
  INSERT INTO public.notifications (user_id, type, title, body, related_id)
  SELECT u, 'award', t, b, r FROM unnest($1::uuid[], $2::text[], $3::text[], $4::text[]) AS x(u, t, b, r)
  ON CONFLICT (user_id, related_id) WHERE type = 'award' DO NOTHING
`

/** Returns how many rows were new. */
export async function insertAwardNotifications(query: Query, rows: AwardNotification[]): Promise<number> {
  const res = (await query(INSERT_SQL, [
    rows.map((r) => r.userId),
    rows.map((r) => r.title),
    rows.map((r) => r.body),
    rows.map((r) => r.relatedId),
  ])) as { rowCount?: number | null }
  return res.rowCount ?? 0
}

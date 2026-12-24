/** All SQL of the `emails` Function. It runs over the Function's own connection, so no app role sees addresses. */
import type { EmailKind, Payload, Recipient, SessionFacts } from './content'

export type Query = (sql: string, params: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount?: number | null }>
export type QueueRow = { id: string; userId: string; kind: EmailKind; payload: Payload }

/** The kinds that an admin's action makes. A staff ping sends only these; the daily run sends all. */
export const EVENT_KINDS: EmailKind[] = ['moved_in', 'cancelled', 'changed', 'receipt', 'finished']
/** Send order. If the daily limit is reached, the least urgent emails wait for the next day. */
export const ALL_KINDS: EmailKind[] = [...EVENT_KINDS, 'reminder', 'payment_due', 'new_sessions']

export const MAX_ATTEMPTS = 5

const SESSION_FACTS = `
  SELECT s.id::text, s.name, s.date::text AS date, s.time, s.duration, s.venue, s.price, s.status::text AS status,
         sr.id IS NOT NULL AS registered,
         coalesce(sr.paid, false) AS paid,
         coalesce(sr.payment_exempt, false) AS exempt,
         EXISTS (SELECT 1 FROM public.session_waitlist w WHERE w.session_id = s.id AND w.player_id = $1) AS waitlisted,
         (SELECT count(*)::int FROM public.session_receipts r
           WHERE r.registration_id = sr.id AND r.dismissed_at IS NULL) AS "activeReceipts",
         coalesce((SELECT count(*) FROM public.session_registrations x WHERE x.session_id = s.id)
           >= (SELECT i.max_players FROM public.session_invitations i
                WHERE i.session_id = s.id AND i.is_active ORDER BY i.created_at DESC LIMIT 1), false) AS "isFull"
    FROM public.sessions s
    LEFT JOIN public.session_registrations sr ON sr.session_id = s.id AND sr.player_id = $1`

export function createEmailDb(query: Query) {
  const count = async (sql: string, params: unknown[]) => (await query(sql, params)).rowCount ?? 0
  return {
    /** Opens sessions whose scheduled time passed. The app does it when a player looks; here nobody has looked yet. */
    openDueRegistrations: async () => { await query('SELECT public.open_due_registrations()', []) },

    /** One reminder for each registered player of each session tomorrow. */
    queueReminders: (today: string) => count(
      `INSERT INTO public.email_queue (user_id, kind, dedupe_key, payload)
       SELECT sr.player_id, 'reminder', 'reminder:' || s.id || ':' || s.date,
              jsonb_build_object('session_ids', jsonb_build_array(s.id))
         FROM public.sessions s JOIN public.session_registrations sr ON sr.session_id = s.id
        WHERE s.date = $1::date + 1
          AND s.status IN ('registration_open', 'registration_closed', 'schedule_locked', 'in_progress')
       ON CONFLICT (user_id, dedupe_key) DO NOTHING`, [today]),

    /**
     * One payment email each day until the player pays (owner, 2026-12-24). The fee is due 24 hours before the
     * session, so the "Session tomorrow" email asks for it first; this one starts on the day of the session. A sent
     * receipt stops it, and a dismissed receipt starts it again. An unsent payment or "finished" email is replaced,
     * so one run never sends a player two emails about the same fee.
     */
    queuePaymentDue: async (today: string, startDate: string) => {
      await query(
        `UPDATE public.email_queue SET done_at = now(), skip_reason = 'replaced'
          WHERE kind IN ('payment_due', 'finished') AND done_at IS NULL AND dedupe_key <> 'payment_due:' || $1::text`, [today])
      return count(
        `INSERT INTO public.email_queue (user_id, kind, dedupe_key)
         SELECT DISTINCT sr.player_id, 'payment_due', 'payment_due:' || $1::text
           FROM public.sessions s JOIN public.session_registrations sr ON sr.session_id = s.id
          WHERE s.status <> 'setup' AND s.price > 0 AND s.date BETWEEN $2::date AND ($1::text)::date
            AND NOT sr.paid AND NOT sr.payment_exempt
            AND NOT EXISTS (SELECT 1 FROM public.session_receipts r WHERE r.registration_id = sr.id AND r.dismissed_at IS NULL)
         ON CONFLICT (user_id, dedupe_key) DO NOTHING`, [today, startDate])
    },

    /** One email for each active player, for all sessions that opened since the last run. One statement: both or neither. */
    queueNewSessions: (today: string) => count(
      `WITH fresh AS (
         INSERT INTO public.session_open_emails (session_id)
         SELECT s.id FROM public.sessions s WHERE s.status = 'registration_open' AND s.date >= $1::date
         ON CONFLICT (session_id) DO NOTHING
         RETURNING session_id
       ), bundle AS (
         SELECT jsonb_agg(f.session_id) AS ids, min(f.session_id::text) AS first_id FROM fresh f HAVING count(*) > 0
       )
       INSERT INTO public.email_queue (user_id, kind, dedupe_key, payload)
       SELECT p.id, 'new_sessions', 'new_sessions:' || b.first_id, jsonb_build_object('session_ids', b.ids)
         FROM bundle b CROSS JOIN public.profiles p
        WHERE p.is_active AND NOT p.is_guest AND p.email IS NOT NULL
       ON CONFLICT (user_id, dedupe_key) DO NOTHING`, [today]),

    /**
     * Takes the next email. SKIP LOCKED and claimed_at keep two runs from taking the same row. A row whose run died
     * is free again after 10 minutes, and so is a failed row.
     */
    claim: async (kinds: EmailKind[]): Promise<QueueRow | null> => {
      const { rows } = await query(
        `UPDATE public.email_queue SET claimed_at = clock_timestamp(), attempts = attempts + 1
          WHERE id = (
            SELECT q.id FROM public.email_queue q
             WHERE q.done_at IS NULL AND q.kind = ANY($1::text[]) AND q.attempts < $2
               AND (q.claimed_at IS NULL OR q.claimed_at < now() - interval '10 minutes')
             ORDER BY array_position($1::text[], q.kind), q.created_at
             LIMIT 1 FOR UPDATE SKIP LOCKED)
          RETURNING id::text, user_id::text AS "userId", kind, payload`, [kinds, MAX_ATTEMPTS])
      return (rows[0] as QueueRow | undefined) ?? null
    },
    done: async (id: string, skipReason: string | null) => {
      await query('UPDATE public.email_queue SET done_at = now(), skip_reason = $2, last_error = NULL WHERE id = $1', [id, skipReason])
    },
    failed: async (id: string, error: string) => {
      await query('UPDATE public.email_queue SET last_error = $2 WHERE id = $1', [id, error])
    },
    /** Puts a row back without counting the try: the daily limit is not the email's fault. */
    release: async (id: string, error: string) => {
      await query('UPDATE public.email_queue SET claimed_at = NULL, attempts = attempts - 1, last_error = $2 WHERE id = $1', [id, error])
    },
    /** Old rows are not needed: every dedupe key above belongs to one day or one coming session. */
    clean: async () => { await query(`DELETE FROM public.email_queue WHERE created_at < now() - interval '90 days'`, []) },

    recipient: async (userId: string): Promise<Recipient | null> => {
      const { rows } = await query(
        `SELECT p.email, p.nickname, p.name_slug AS "nameSlug", p.is_active AS "isActive", p.is_guest AS "isGuest",
                coalesce(e.enabled, true) AS enabled
           FROM public.profiles p LEFT JOIN public.email_preferences e ON e.user_id = p.id WHERE p.id = $1`, [userId])
      return (rows[0] as Recipient | undefined) ?? null
    },
    sessions: async (userId: string, ids: string[]) =>
      (await query(`${SESSION_FACTS} WHERE s.id = ANY($2::uuid[])`, [userId, ids])).rows as unknown as SessionFacts[],
    /** Every session the player registered for since the start date; content.ts keeps the ones with a fee due. */
    registeredSessions: async (userId: string, startDate: string) =>
      (await query(`${SESSION_FACTS} WHERE sr.id IS NOT NULL AND s.date >= $2::date`, [userId, startDate]))
        .rows as unknown as SessionFacts[],

    setEnabled: async (userId: string, enabled: boolean) => count(
      `INSERT INTO public.email_preferences (user_id, enabled) SELECT p.id, $2 FROM public.profiles p WHERE p.id = $1
       ON CONFLICT (user_id) DO UPDATE SET enabled = excluded.enabled, updated_at = now()`, [userId, enabled]),
    isStaff: async (userId: string) =>
      (await query(`SELECT 1 FROM public.profiles WHERE id = $1 AND role IN ('admin', 'moderator')`, [userId])).rows.length > 0,
  }
}
export type EmailDb = ReturnType<typeof createEmailDb>

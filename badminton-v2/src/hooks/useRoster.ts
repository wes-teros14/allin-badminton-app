import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { pingEmails } from '@/lib/emails'
import { sessionTopic } from '@/lib/liveChannel'
import { listenLive } from '@/hooks/useLiveChannel'
import { coalesceDelay, createCoalescedRunner } from '@/lib/realtimePolicy'
import { RECEIPTS_BUCKET } from '@/lib/receipts'
import { playersWithStaleLevel } from '@/lib/rosterLevels'
import type { SessionReceipt } from '@/hooks/useSessionReceipts'
import { useAuth } from '@/contexts/AuthContext'

export interface RosterPlayer {
  registrationId: string
  playerId: string
  nameSlug: string
  nickname: string | null
  gender: 'M' | 'F' | null
  /** Effective level: the session override when set, else the profile level. */
  level: number | null
  /** The level on /players, untouched by session overrides. */
  profileLevel: number | null
  /** Payment CONFIRMED by an admin. Sole input to revenue — do not repurpose. */
  paid: boolean
  /** On the Settings "don't pay" list for this session (migration 082). */
  paymentExempt: boolean
  /** Non-dismissed receipts. Feeds the derived "awaiting confirmation" state. */
  activeReceiptCount: number
  /** Includes dismissed ones, so the admin can still audit them. */
  totalReceiptCount: number
  /** Staff-only free text on the Finance row, e.g. "cash" (migration 096). Empty string when none. */
  paymentNote: string
}

export interface UnregisteredPlayer {
  id: string
  nameSlug: string
  nickname: string | null
}

interface RegistrationRow {
  id: string
  player_id: string
  gender: 'M' | 'F' | null
  /** Session override (admin only; null for moderators). */
  level: number | null
  /** Level on /players (admin only; null for moderators). */
  profile_level: number | null
  paid: boolean | null
  payment_exempt: boolean | null
}

interface ReceiptRow {
  id: string
  player_id: string
  session_id: string
  storage_path: string
  note: string | null
  uploaded_at: string
  dismissed_at: string | null
}

interface RosterState {
  players: RosterPlayer[]
  unregisteredPlayers: UnregisteredPlayer[]
  isLoading: boolean
  /** Reads the roster again, e.g. after a waitlisted player moved in. */
  refresh: () => Promise<void>
  addPlayer: (playerId: string) => Promise<void>
  removePlayer: (registrationId: string) => Promise<void>
  updateSessionOverride: (registrationId: string, gender: 'M' | 'F' | null, level: number | null) => Promise<void>
  /** Clears every stale level override so those rows follow /players again. Resolves to the ids reset. */
  resetLevelsToProfile: () => Promise<string[]>
  updatePaid: (registrationId: string, paid: boolean) => Promise<void>
  /** Saves the staff-only payment note; blank clears it. Never touches `paid`. */
  updatePaymentNote: (registrationId: string, note: string) => Promise<void>
  receiptsFor: (playerId: string) => SessionReceipt[]
  dismissReceipt: (receiptId: string) => Promise<void>
}

export function useRoster(sessionId: string | undefined, onChange?: () => void): RosterState {
  const [players, setPlayers] = useState<RosterPlayer[]>([])
  const [unregisteredPlayers, setUnregisteredPlayers] = useState<UnregisteredPlayer[]>([])
  const [receiptsByPlayer, setReceiptsByPlayer] = useState<Map<string, SessionReceipt[]>>(new Map())
  const [isLoading, setIsLoading] = useState(true)
  const { role } = useAuth()
  const isAdmin = role === 'admin'

  async function fetchRoster() {
    if (!sessionId) return

    // Registrations with the session gender override. Paid status (staff) and levels (admin only) are not
    // readable as columns since migration 101; they come from staff_session_payments / admin_session_levels.
    const [regsRes, paymentsRes, levelsRes] = await Promise.all([
      supabase.from('session_registrations').select('id, player_id, gender').eq('session_id', sessionId),
      supabase.rpc('staff_session_payments', { p_session_id: sessionId }),
      isAdmin ? supabase.rpc('admin_session_levels', { p_session_id: sessionId }) : Promise.resolve({ data: [], error: null }),
    ])
    const regsError = regsRes.error ?? paymentsRes.error ?? levelsRes.error
    if (regsError) { toast.error(regsError.message); return }

    const paymentById = new Map((paymentsRes.data ?? []).map((x) => [x.registration_id, x]))
    const levelById = new Map((levelsRes.data ?? []).map((x) => [x.registration_id, x]))
    const regsFull: RegistrationRow[] = ((regsRes.data ?? []) as { id: string; player_id: string; gender: 'M' | 'F' | null }[])
      .map((r) => ({
        ...r,
        level: levelById.get(r.id)?.registration_level ?? null,
        profile_level: levelById.get(r.id)?.profile_level ?? null,
        paid: paymentById.get(r.id)?.paid ?? null,
        payment_exempt: paymentById.get(r.id)?.payment_exempt ?? null,
      }))
    const registrations = regsFull.map((r) => ({ id: r.id, player_id: r.player_id }))
    const registeredIds = registrations.map((r) => r.player_id)

    // Receipts for this session. RLS returns all rows to an admin and none to
    // anyone else, so this is safe to call unconditionally.
    const { data: receiptData } = await supabase
      .from('session_receipts')
      .select('id, player_id, session_id, storage_path, note, uploaded_at, dismissed_at')
      .eq('session_id', sessionId)
      .order('uploaded_at', { ascending: false })

    // Staff-only payment notes (migration 096). RLS returns nothing to a non-staff reader. A failed read
    // is not "no notes": it is reported, and the rows simply show without them.
    const noteByRegistration = new Map<string, string>()
    if (regsFull.length > 0) {
      const { data: noteRows, error: notesError } = await supabase
        .from('payment_notes')
        .select('registration_id, note')
        .in('registration_id', regsFull.map((r) => r.id))
      if (notesError) toast.error(`Payment notes didn't load: ${notesError.message}`)
      for (const n of (noteRows ?? []) as { registration_id: string; note: string }[]) noteByRegistration.set(n.registration_id, n.note)
    }

    const receiptMap = new Map<string, SessionReceipt[]>()
    for (const row of (receiptData ?? []) as ReceiptRow[]) {
      const list = receiptMap.get(row.player_id) ?? []
      list.push({
        id: row.id,
        playerId: row.player_id,
        sessionId: row.session_id,
        storagePath: row.storage_path,
        note: row.note,
        uploadedAt: row.uploaded_at,
        dismissedAt: row.dismissed_at,
      })
      receiptMap.set(row.player_id, list)
    }

    // Profile defaults (name, gender, level)
    const registeredProfiles =
      registeredIds.length > 0
        ? ((await supabase.from('profiles').select('id, name_slug, nickname, gender').in('id', registeredIds)).data ?? []) as
            { id: string; name_slug: string; nickname: string | null; gender: 'M' | 'F' | null }[]
        : []

    // All known players for "Add player" list (includes admins who can also play)
    const { data: allProfiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, name_slug, nickname')
      .eq('is_active', true)

    if (profilesError) { toast.error(profilesError.message); return }

    const playerProfiles = (allProfiles ?? []) as { id: string; name_slug: string; nickname: string | null }[]
    const profileMap = new Map(registeredProfiles.map((p) => [p.id, p]))

    const rosterPlayers: RosterPlayer[] = regsFull.map((r) => {
      const p = profileMap.get(r.player_id)
      const playerReceipts = receiptMap.get(r.player_id) ?? []
      return {
        registrationId: r.id,
        playerId: r.player_id,
        nameSlug: p?.name_slug ?? r.player_id,
        nickname: p?.nickname ?? null,
        gender: (r.gender ?? p?.gender ?? null) as 'M' | 'F' | null,
        level: r.level ?? r.profile_level ?? null,
        profileLevel: r.profile_level ?? null,
        paid: r.paid ?? false,
        paymentExempt: r.payment_exempt ?? false,
        activeReceiptCount: playerReceipts.filter((x) => x.dismissedAt === null).length,
        totalReceiptCount: playerReceipts.length,
        paymentNote: noteByRegistration.get(r.id) ?? '',
      }
    })

    const unregistered: UnregisteredPlayer[] = playerProfiles
      .filter((p) => !registeredIds.includes(p.id))
      .map((p) => ({ id: p.id, nameSlug: p.name_slug, nickname: p.nickname ?? null }))

    setPlayers(rosterPlayers)
    setUnregisteredPlayers(unregistered)
    setReceiptsByPlayer(receiptMap)
    setIsLoading(false)
  }

  useEffect(() => {
    fetchRoster()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, isAdmin])

  useEffect(() => {
    if (!sessionId) return
    // Receipts too, so the payment panel reflects a player's upload without a
    // manual refresh.
    // Once per burst (registration opening, a batch of payment confirmations), with jitter across devices.
    const reload = createCoalescedRunner(() => { void fetchRoster() }, () => coalesceDelay())
    const stop = listenLive(sessionTopic(sessionId), (message) => {
      if (message.table === 'session_registrations' || message.table === 'session_receipts') reload.schedule()
    })
    return () => { reload.cancel(); stop() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  async function addPlayer(playerId: string) {
    if (!sessionId) return
    const { error } = await supabase.from('session_registrations').insert({ session_id: sessionId, player_id: playerId, source: 'admin' })
    if (error) { toast.error(error.message); return }
    // A waitlisted player who is added gets the "You are in" email.
    void pingEmails()
    await fetchRoster()
    onChange?.()
  }

  /**
   * Removing a registration cascades its session_receipts rows away — and those
   * rows hold storage_path, the ONLY record of where each image lives. A DB
   * cascade cannot touch Storage, so deleting the registration first would
   * strand the images in the bucket permanently: unreachable, undeletable, and
   * still readable by anyone whose storage RLS matches the path.
   *
   * Storage objects first, row second. Same rule as deleteReceipt and the
   * session-delete path in AdminView.
   */
  async function removePlayer(registrationId: string) {
    const { data: receiptRows, error: receiptError } = await supabase
      .from('session_receipts')
      .select('storage_path')
      .eq('registration_id', registrationId)

    if (receiptError) { toast.error(receiptError.message); return }

    const paths = ((receiptRows ?? []) as { storage_path: string }[]).map((r) => r.storage_path)
    if (paths.length > 0) {
      const { error: storageError } = await supabase.storage.from(RECEIPTS_BUCKET).remove(paths)
      if (storageError) {
        toast.error(`Could not remove this player's receipt images: ${storageError.message}`)
        return
      }
    }

    const { error } = await supabase.from('session_registrations').delete().eq('id', registrationId)
    if (error) { toast.error(error.message); return }
    await fetchRoster()
    onChange?.()
  }

  // Writes session-specific gender/level override (does NOT touch profiles)
  async function updateSessionOverride(registrationId: string, gender: 'M' | 'F' | null, level: number | null) {
    const { error } = await supabase
      .from('session_registrations')
      .update({ gender, level } as never)
      .eq('id', registrationId)
    if (error) { toast.error(error.message); return }
    setPlayers((prev) => prev.map((p) => p.registrationId === registrationId ? { ...p, gender, level } : p))
    onChange?.()
  }

  // Clearing the override (rather than copying the profile value into it) means
  // the row keeps following /players if the profile is edited again later.
  async function resetLevelsToProfile(): Promise<string[]> {
    const stale = playersWithStaleLevel(players)
    if (stale.length === 0) return []
    const ids = stale.map((p) => p.registrationId)
    const { error } = await supabase
      .from('session_registrations')
      .update({ level: null } as never)
      .in('id', ids)
    if (error) { toast.error(error.message); return [] }
    const idSet = new Set(ids)
    setPlayers((prev) => prev.map((p) => idSet.has(p.registrationId) ? { ...p, level: p.profileLevel } : p))
    onChange?.()
    return ids
  }

  /**
   * The ONLY writer of `paid`. Setting true is an admin's explicit
   * confirmation; nothing a player does can reach this.
   */
  async function updatePaid(registrationId: string, paid: boolean) {
    const { error } = await supabase
      .from('session_registrations')
      .update({ paid } as never)
      .eq('id', registrationId)
    if (error) { toast.error(error.message); return }
    setPlayers((prev) => prev.map((p) => p.registrationId === registrationId ? { ...p, paid } : p))
    onChange?.()
  }

  async function updatePaymentNote(registrationId: string, rawNote: string) {
    const note = rawNote.trim().slice(0, 200)
    const { data: userData } = await supabase.auth.getUser()
    const { error } = note === ''
      ? await supabase.from('payment_notes').delete().eq('registration_id', registrationId)
      : await supabase
          .from('payment_notes')
          .upsert({ registration_id: registrationId, note, updated_at: new Date().toISOString(), updated_by: userData.user?.id ?? null } as never)
    if (error) { toast.error(`Note not saved: ${error.message}`); return }
    setPlayers((prev) => prev.map((p) => p.registrationId === registrationId ? { ...p, paymentNote: note } : p))
  }

  function receiptsFor(playerId: string): SessionReceipt[] {
    return receiptsByPlayer.get(playerId) ?? []
  }

  /**
   * Dismissal never deletes. The image and row are retained so the admin can
   * still audit what was submitted; the receipt simply stops counting toward
   * the derived "awaiting confirmation" state.
   */
  async function dismissReceipt(receiptId: string) {
    const { data: userData } = await supabase.auth.getUser()
    const { error } = await supabase
      .from('session_receipts')
      .update({ dismissed_at: new Date().toISOString(), dismissed_by: userData.user?.id ?? null } as never)
      .eq('id', receiptId)
    if (error) { toast.error(error.message); return }
    void pingEmails()
    await fetchRoster()
    toast.success('Receipt dismissed')
  }

  return {
    players,
    unregisteredPlayers,
    isLoading,
    refresh: fetchRoster,
    addPlayer,
    removePlayer,
    updateSessionOverride,
    resetLevelsToProfile,
    updatePaid,
    updatePaymentNote,
    receiptsFor,
    dismissReceipt,
  }
}

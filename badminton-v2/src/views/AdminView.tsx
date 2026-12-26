import { useRef, useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router'
import { ChevronDown, Plus } from '@/components/icons'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'
import { RECEIPTS_BUCKET } from '@/lib/receipts'
import { useSessionList } from '@/hooks/useSessionList'
import type { Session } from '@/hooks/useSession'
import { lastVenue } from '@/lib/venues'
import { compareSessionsByScheduledDate } from '@/views/MySessionsView'
import { sessionStatusStyle } from '@/lib/sessionStatusStyle'
import { ShareSessionDialog } from '@/components/ShareSessionDialog'
import { DateTile } from '@/components/DateTile'
import { SessionMeta } from '@/components/SessionMeta'
import { AdminMoreMenu, type AdminMenuItem } from '@/components/AdminMoreMenu'
import { EditSessionDialog } from '@/components/EditSessionDialog'
import { NewSessionsEmailBar } from '@/components/NewSessionsEmailBar'
import { useAuth } from '@/hooks/useAuth'
import { emailsAvailable, pingEmails } from '@/lib/emails'
import { localToday } from '@/lib/season'

// Sentence case, as on the player Sessions list. "Live" matches the live date tile and the player screens.
const STATUS_LABELS: Record<string, string> = {
  setup: 'Setup',
  registration_open: 'Registration open',
  registration_closed: 'Registration closed',
  schedule_locked: 'Schedule locked',
  in_progress: 'Live',
  complete: 'Finished',
}

function statusLabel(session: Session) {
  const label = STATUS_LABELS[session.status] ?? session.status
  return session.status === 'complete' && session.closed_at == null ? `${label} · not closed` : label
}

function SessionRow({
  session, canEdit, onClose, onDelete, onSaved,
}: {
  session: Session
  canEdit: boolean
  onClose: () => void
  onDelete: () => void
  onSaved: () => void
}) {
  const [closing, setClosing] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  // Which delete item waits for its second tap.
  const [confirmDelete, setConfirmDelete] = useState<'plain' | 'email' | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const deleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current)
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
  }, [])

  // Close only files the session under Past Sessions. The night already counts:
  // Finish Session on the Live page set status = 'complete' and completed_at.
  async function handleClose() {
    setClosing(true)
    const { error } = await supabase
      .from('sessions')
      .update({ closed_at: new Date().toISOString() })
      .eq('id', session.id)
    if (error) toast.error(error.message)
    else onClose()
    setClosing(false)
  }

  // Two taps, in the menu: the first changes the item to "Confirm close?" and keeps the menu open.
  function handleCloseClick() {
    if (!confirmClose) {
      setConfirmClose(true)
      closeTimerRef.current = setTimeout(() => setConfirmClose(false), 5000)
    } else {
      clearTimeout(closeTimerRef.current!)
      setConfirmClose(false)
      void handleClose()
    }
  }

  function handleDeleteClick(kind: 'plain' | 'email') {
    if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current)
    if (confirmDelete !== kind) {
      setConfirmDelete(kind)
      deleteTimerRef.current = setTimeout(() => setConfirmDelete(null), 3000)
    } else {
      setConfirmDelete(null)
      void handleDelete(kind === 'email')
    }
  }

  // A closed menu forgets a half-done confirm, so the next open starts from the plain labels.
  function handleMenuOpenChange(open: boolean) {
    if (open) return
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current)
    setConfirmClose(false)
    setConfirmDelete(null)
  }

  async function handleDelete(emailPlayers: boolean) {
    setDeleting(true)

    // Deleting the session cascades its session_receipts rows away, and those
    // rows hold storage_path — the only record of where each receipt image
    // lives. A DB cascade cannot reach into Storage, so the objects must go
    // first or they are stranded in the bucket permanently (FR-031).
    const { data: receiptRows, error: receiptError } = await supabase
      .from('session_receipts')
      .select('storage_path')
      .eq('session_id', session.id)

    if (receiptError) { toast.error(receiptError.message); setDeleting(false); return }

    const paths = ((receiptRows ?? []) as { storage_path: string }[]).map((r) => r.storage_path)
    if (paths.length > 0) {
      const { error: storageError } = await supabase.storage.from(RECEIPTS_BUCKET).remove(paths)
      if (storageError) {
        toast.error(`Could not remove this session's receipt images: ${storageError.message}`)
        setDeleting(false)
        return
      }
    }

    if (emailPlayers) {
      // One database call: the session is deleted and the emails are queued, or neither.
      const { data: count, error } = await supabase.rpc('delete_session_and_email', { p_session_id: session.id })
      if (error) toast.error(error.message)
      else {
        void pingEmails()
        toast.success(count === 0 ? 'Session deleted. No players to email.' : 'Session deleted. The players get an email.')
        onDelete()
      }
    } else {
      const { error } = await supabase.from('sessions').delete().eq('id', session.id)
      if (error) toast.error(error.message)
      else onDelete()
    }
    setDeleting(false)
  }

  const live = session.status === 'in_progress'
  const items: AdminMenuItem[] = []
  if (session.status === 'complete' && session.closed_at == null) {
    items.push({
      label: confirmClose ? 'Confirm close?' : 'Close',
      onSelect: handleCloseClick,
      keepOpen: !confirmClose,
      disabled: closing,
    })
  }
  if (canEdit) items.push({ label: 'Edit', onSelect: () => setEditOpen(true) })
  items.push({
    label: confirmDelete === 'plain' ? 'Confirm delete?' : 'Delete',
    onSelect: () => handleDeleteClick('plain'),
    keepOpen: confirmDelete !== 'plain',
    destructive: true,
    disabled: deleting,
  })
  // A player only needs the email if the session was open to them and is still to come.
  if (emailsAvailable && session.status !== 'setup' && session.status !== 'complete' && session.date >= localToday()) {
    items.push({
      label: confirmDelete === 'email' ? 'Confirm delete and email?' : 'Delete and email players',
      onSelect: () => handleDeleteClick('email'),
      keepOpen: confirmDelete !== 'email',
      destructive: true,
      disabled: deleting,
    })
  }

  return (
    <li className="flex items-center gap-2 border-b border-border pr-3">
      <Link
        to={`/session/${session.id}`}
        className="flex min-w-0 flex-1 items-center gap-3.5 py-3.5 pl-5 pixel:pl-1 outline-none transition-colors hover:bg-muted/40 focus-visible:bg-muted/40"
      >
        <DateTile date={session.date} time={session.time} live={live} />
        <span className="min-w-0 flex-1">
          <span className="block break-words text-body font-semibold leading-snug">{session.name}</span>
          <span className={`mt-0.5 block text-small font-semibold ${sessionStatusStyle(session.status).text}`}>
            {statusLabel(session)}
            {session.open_play && <span className="font-normal text-muted-foreground"> · Open play</span>}
          </span>
          <SessionMeta
            duration={session.duration}
            price={session.price}
            venue={session.venue}
            hideCost={live}
            className="mt-0.5"
          />
        </span>
      </Link>
      {/* Only once the games exist and before play starts: earlier there is
          no "first on court", later those games are already over. */}
      {session.status === 'schedule_locked' && <ShareSessionDialog session={session} />}
      <AdminMoreMenu label={`More actions for ${session.name}`} items={items} onOpenChange={handleMenuOpenChange} />
      {canEdit && <EditSessionDialog session={session} onSaved={onSaved} open={editOpen} onOpenChange={setEditOpen} />}
    </li>
  )
}

export function AdminView() {
  const navigate = useNavigate()
  const { sessions, isLoading, refresh } = useSessionList()
  const { role } = useAuth()
  // Moderators cannot edit session details on the session page either.
  const canEdit = role === 'admin'
  const [showPast, setShowPast] = useState(false)
  const [creating, setCreating] = useState(false)

  async function handleCreateSession() {
    setCreating(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { toast.error('Not authenticated'); setCreating(false); return }

    const today = new Date().toISOString().slice(0, 10)
    const { data, error } = await supabase
      .from('sessions')
      .insert({ name: 'New Session', date: today, created_by: user.id, court_count: 2, venue: lastVenue(sessions) })
      .select('id')
      .single()

    if (error) { toast.error(error.message); setCreating(false); return }
    navigate(`/session/${(data as { id: string }).id}`)
  }

  // Past is "closed", not "complete": a finished session stays in the active
  // list until the admin closes it, so unpaid players and unlogged shuttles
  // stay in view.
  const activeSessions = sessions
    .filter((s) => s.closed_at == null)
    .sort(compareSessionsByScheduledDate)
  const pastSessions = sessions
    .filter((s) => s.closed_at != null)
    .sort((a, b) => b.date.localeCompare(a.date))

  const row = (s: Session) => (
    <SessionRow key={s.id} session={s} canEdit={canEdit} onClose={refresh} onDelete={refresh} onSaved={refresh} />
  )

  return (
    <div className="mx-auto max-w-lg pb-8">
      <div className="flex items-center gap-3 px-5 pb-3 pt-6">
        <h1 className="text-display font-[650] leading-tight tracking-[-0.025em] text-foreground">Admin</h1>
        <Button
          onClick={handleCreateSession}
          disabled={creating}
          className="ml-auto h-11 gap-1.5 px-3.5 text-body font-semibold transition-transform duration-150 ease-out-quint active:scale-[0.97] motion-reduce:transform-none"
        >
          <Plus className="size-4" aria-hidden="true" />
          {creating ? 'Creating…' : 'New session'}
        </Button>
      </div>

      <NewSessionsEmailBar refreshKey={sessions} />

      <h2 className="px-5 pb-2 pt-[18px] text-small font-semibold text-muted-foreground">Active</h2>
      {isLoading ? (
        <div className="border-t border-border" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3.5 border-b border-border px-5 py-3.5">
              <div className="h-[66px] w-[50px] animate-pulse rounded-lg bg-muted" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-2/3 animate-pulse rounded-md bg-muted" />
                <div className="h-3 w-1/3 animate-pulse rounded-md bg-muted" />
              </div>
            </div>
          ))}
        </div>
      ) : activeSessions.length === 0 ? (
        <p className="px-list px-bleed border-y border-border px-5 py-4 text-body text-muted-foreground">No active sessions.</p>
      ) : (
        <ul className="px-list px-bleed border-t border-border">{activeSessions.map(row)}</ul>
      )}

      {/* Past sessions (collapsed by default) */}
      {!isLoading && pastSessions.length > 0 && (
        <>
          <div className="px-5 pt-4">
            <Button
              variant="secondary"
              aria-expanded={showPast}
              onClick={() => setShowPast((p) => !p)}
              className="h-11 gap-1.5 px-3.5 text-body transition-transform duration-150 ease-out-quint active:scale-[0.97] motion-reduce:transform-none"
            >
              Past sessions ({pastSessions.length})
              <ChevronDown
                className={`size-4 text-muted-foreground transition-transform duration-200 ease-out-quint ${showPast ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </Button>
          </div>
          {showPast && <ul className="px-list px-bleed mt-3 border-t border-border">{pastSessions.map(row)}</ul>}
        </>
      )}
    </div>
  )
}

export default AdminView

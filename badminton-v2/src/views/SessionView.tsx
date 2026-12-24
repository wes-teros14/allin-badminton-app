import { useRef, useState, useEffect, type ReactNode } from 'react'
import { useParams, Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { OfflineBackupButton } from '@/components/OfflineBackupButton'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { supabase } from '@/lib/supabase'
import { useSession, type Session } from '@/hooks/useSession'
import { useAdminSession } from '@/hooks/useAdminSession'
import { useRealtime } from '@/hooks/useRealtime'
import { useAuth } from '@/hooks/useAuth'
import { RegistrationURLCard } from '@/components/RegistrationURLCard'
import { RosterPanel } from '@/components/RosterPanel'
import { MatchGeneratorPanel } from '@/components/MatchGeneratorPanel'
import { CourtTabs } from '@/components/CourtTabs'
import { LiveIndicator } from '@/components/LiveIndicator'
import { EditSessionDialog } from '@/components/EditSessionDialog'
import { AdminMoreMenu, type AdminMenuItem } from '@/components/AdminMoreMenu'
import { DateTile } from '@/components/DateTile'
import { SessionMeta } from '@/components/SessionMeta'
import { SessionRules } from '@/components/SessionRules'
import { OpenPlayCheckbox } from '@/components/OpenPlayCheckbox'
import { VenueField, useVenueField } from '@/components/VenueField'
import { StartSessionButton } from '@/components/StartSessionButton'
import { sessionSteps } from '@/lib/sessionSteps'

// A segmented bar plus "Step N of 7 · Label" (6 steps for open play). It replaces the dot stepper that needed ~470 px and scrolled
// sideways at 375 px. "Closed" is a display step, not a status: it lights when closed_at is set.
function SessionSteps({ session }: { session: Session }) {
  const { labels, current } = sessionSteps({ status: session.status, closedAt: session.closed_at, openPlay: session.open_play })
  return (
    <div className="px-5 pt-3.5">
      <div className="grid auto-cols-fr grid-flow-col gap-[3px]" aria-hidden="true">
        {labels.map((label, i) => (
          <span key={label} className={`h-1 rounded-full ${i <= current ? 'bg-primary-ink' : 'bg-muted'}`} />
        ))}
      </div>
      <p className="mt-2 text-small text-muted-foreground tabular-nums">
        <span className="font-semibold text-foreground">Step {current + 1} of {labels.length}</span>
        {' · '}
        {labels[current]}
      </p>
    </div>
  )
}

function BackToAdmin() {
  return (
    <Link
      to="/admin"
      className="inline-flex min-h-11 items-center text-body text-primary-ink underline-offset-4 hover:underline"
    >
      Back to Admin
    </Link>
  )
}

/**
 * The compact session header: date tile, name, one muted line of facts and the ⋯ menu. Replaces the old
 * SessionSummary and its #A84767 icon rows. `children` is an optional status line under the name.
 */
function SessionHeader({
  name, date, time, live = false, children, menu,
}: {
  name: string
  date: string | null | undefined
  time?: string | null
  live?: boolean
  children?: ReactNode
  menu: ReactNode
}) {
  return (
    <header className="flex items-center gap-3.5 border-b border-border py-3.5 pl-5 pr-3">
      <DateTile date={date} time={time} live={live} />
      <div className="min-w-0 flex-1">
        <h1 className="text-lead font-[650] leading-tight tracking-[-0.01em] text-foreground">{name}</h1>
        {children}
      </div>
      {menu}
    </header>
  )
}

function SessionFacts({ session }: { session: Session }) {
  return (
    <>
      <SessionMeta
        duration={session.duration}
        price={session.price}
        courtCount={session.court_count ?? null}
        venue={session.venue}
        className="mt-1"
      />
      {session.session_notes && <SessionRules notes={session.session_notes} className="mt-1" />}
      {session.open_play && <p className="mt-1 text-small text-muted-foreground">Open play</p>}
    </>
  )
}

/**
 * "Split match scoring" as a square two-part switch (On / Off). Under the look it is still a real checkbox
 * with that label, laid over the switch, so `getByLabel('Split match scoring').check()` and screen readers
 * work as before.
 */
function SplitScoringSwitch({
  checked, disabled, onChange,
}: {
  checked: boolean
  disabled: boolean
  onChange: () => void
}) {
  const part = 'px-3 py-1.5 transition-colors duration-150'
  return (
    <label
      htmlFor="split-scoring"
      className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-box border border-border bg-card px-4 text-body font-medium"
    >
      <span className="flex-1">Split match scoring</span>
      <span className="relative inline-grid shrink-0 grid-flow-col overflow-hidden rounded-md border border-border text-small font-semibold has-[input:disabled]:opacity-50 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring">
        <input
          type="checkbox"
          id="split-scoring"
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          className="absolute inset-0 z-10 m-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />
        <span aria-hidden="true" className={`${part} ${checked ? 'bg-foreground text-background' : 'text-muted-foreground'}`}>On</span>
        <span aria-hidden="true" className={`${part} ${checked ? 'text-muted-foreground' : 'bg-foreground text-background'}`}>Off</span>
      </span>
    </label>
  )
}

function SectionHead({ children }: { children: ReactNode }) {
  return <h2 className="pb-2 pt-[18px] text-small font-semibold text-muted-foreground">{children}</h2>
}

const pressable = 'transition-transform duration-150 ease-out-quint active:scale-[0.97] motion-reduce:transform-none'
const bigButton = `h-11 w-full text-body font-semibold ${pressable}`

function LiveSessionView({
  sessionId, splitScoring, menuItems, detailsVersion,
}: {
  sessionId: string
  splitScoring: boolean
  menuItems: AdminMenuItem[]
  detailsVersion: number
}) {
  const { courts, queued, finished, sessionId: sid, sessionName, sessionDate, subPicks, isLoading, refresh } =
    useAdminSession(sessionId)
  const { status } = useRealtime(sid, refresh)

  // Skip the mount run: useAdminSession already loads once on its own.
  const lastDetailsVersion = useRef(detailsVersion)
  useEffect(() => {
    if (lastDetailsVersion.current === detailsVersion) return
    lastDetailsVersion.current = detailsVersion
    refresh()
  }, [detailsVersion, refresh])

  const onCourt = courts.filter((c) => c.current).length
  const total = finished.length + onCourt + queued.length

  return (
    <div>
      {/* Live header keeps today's rule (plan decision 7): no price and no courts. */}
      <SessionHeader
        name={sessionName || 'Session'}
        date={sessionDate}
        live
        menu={<AdminMoreMenu label="More session actions" items={menuItems} />}
      >
        <p className="mt-0.5 text-small text-muted-foreground tabular-nums">
          <span className="font-semibold text-live">Live</span>
          {!isLoading && total > 0 && <> · {finished.length} of {total} games played</>}
        </p>
      </SessionHeader>
      <div className="relative px-5">
        <LiveIndicator status={status} onRefresh={refresh} />
        <CourtTabs
          courts={courts}
          queued={queued}
          finished={finished}
          isLoading={isLoading}
          sessionId={sid}
          onDone={refresh}
          splitScoring={splitScoring}
          subPicks={subPicks}
        />
      </div>
    </div>
  )
}

function SetupCard({
  sessionId, initialName, initialDate, initialVenue, initialTime, initialDuration,
  initialPrice, initialSessionNotes, initialRegistrationOpensAt, initialCourtCount, initialOpenPlay, onConfirm,
}: {
  sessionId: string
  initialName: string
  initialDate: string
  initialVenue: string | null
  initialTime: string | null
  initialDuration: string | null
  initialPrice: number | null
  initialSessionNotes: string | null
  initialRegistrationOpensAt: string | null
  initialCourtCount: number
  initialOpenPlay: boolean
  onConfirm: () => void
}) {
  const [name, setName] = useState(initialName)
  const [date, setDate] = useState(initialDate)
  const venueField = useVenueField(initialVenue)
  const { reset: resetVenue } = venueField
  const [time, setTime] = useState(initialTime ?? '')
  const [duration, setDuration] = useState(initialDuration ?? '')
  const [price, setPrice] = useState(initialPrice != null ? String(initialPrice) : '')
  const [courtCount, setCourtCount] = useState(String(initialCourtCount))
  const [sessionNotes, setSessionNotes] = useState(initialSessionNotes ?? '')
  const [openPlay, setOpenPlay] = useState(initialOpenPlay)
  const [scheduleOpen, setScheduleOpen] = useState(initialRegistrationOpensAt != null)
  const [scheduledDate, setScheduledDate] = useState<string>(
    initialRegistrationOpensAt ? new Date(initialRegistrationOpensAt).toLocaleDateString('en-CA') : ''
  )
  const [scheduledHour, setScheduledHour] = useState<string>(
    initialRegistrationOpensAt ? String(new Date(initialRegistrationOpensAt).getHours()) : ''
  )
  const [saving, setSaving] = useState(false)

  useEffect(() => { setName(initialName) }, [initialName])
  useEffect(() => { setDate(initialDate) }, [initialDate])
  useEffect(() => { resetVenue(initialVenue) }, [initialVenue, resetVenue])
  useEffect(() => { setTime(initialTime ?? '') }, [initialTime])
  useEffect(() => { setDuration(initialDuration ?? '') }, [initialDuration])
  useEffect(() => { setPrice(initialPrice != null ? String(initialPrice) : '') }, [initialPrice])
  useEffect(() => { setCourtCount(String(initialCourtCount)) }, [initialCourtCount])
  useEffect(() => { setSessionNotes(initialSessionNotes ?? '') }, [initialSessionNotes])
  useEffect(() => { setOpenPlay(initialOpenPlay) }, [initialOpenPlay])
  useEffect(() => {
    setScheduleOpen(initialRegistrationOpensAt != null)
    setScheduledDate(initialRegistrationOpensAt ? new Date(initialRegistrationOpensAt).toLocaleDateString('en-CA') : '')
    setScheduledHour(initialRegistrationOpensAt ? String(new Date(initialRegistrationOpensAt).getHours()) : '')
  }, [initialRegistrationOpensAt])

  async function handleConfirm() {
    if (!name.trim() || !date) { toast.error('Session name and date are required'); return }
    if (scheduleOpen && (!scheduledDate || scheduledHour === '')) { toast.error('Select a date and time for scheduled registration open'); return }

    const parsedCourtCount = Number(courtCount)
    if (!Number.isInteger(parsedCourtCount) || parsedCourtCount < 1) {
      toast.error('Court count must be a whole number of at least 1')
      return
    }

    setSaving(true)
    let venue: string | null | undefined
    try {
      venue = await venueField.save()
    } catch (e) {
      toast.error(`Could not keep the venue: ${e instanceof Error ? e.message : String(e)}`)
    }
    if (venue === undefined) { setSaving(false); return }

    const registrationOpensAt = scheduleOpen && scheduledDate && scheduledHour !== ''
      ? new Date(`${scheduledDate}T${scheduledHour.padStart(2, '0')}:00:00`).toISOString()
      : null

    const { error } = await supabase
      .from('sessions')
      .update({
        name: name.trim(),
        date,
        venue,
        time: time || null,
        duration: duration || null,
        price: price !== '' ? Number(price) : null,
        court_count: parsedCourtCount,
        session_notes: sessionNotes || null,
        open_play: openPlay,
        registration_opens_at: registrationOpensAt,
      })
      .eq('id', sessionId)
    if (error) { toast.error(error.message); setSaving(false); return }
    onConfirm()
  }

  const HOURS = Array.from({ length: 24 }, (_, i) => ({
    value: String(i),
    label: new Date(2000, 0, 1, i).toLocaleTimeString('en-US', { hour: 'numeric', hour12: true }),
  }))

  return (
    <Card>
      <CardContent className="pt-4 space-y-3">
        <div className="space-y-1">
          <Label htmlFor="setup-name">Session name</Label>
          <Input id="setup-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="setup-date">Date</Label>
          <Input id="setup-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <VenueField id="setup-venue" field={venueField} />
        <div className="flex gap-2">
          <div className="flex-1 space-y-1">
            <Label htmlFor="setup-time">Time</Label>
            <Input id="setup-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
          <div className="flex-1 space-y-1">
            <Label htmlFor="setup-duration">Duration (hrs)</Label>
            <Input id="setup-duration" type="number" min="1" placeholder="e.g. 2" value={duration} onChange={(e) => setDuration(e.target.value)} />
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="setup-price">Price (PHP)</Label>
          <Input id="setup-price" type="number" min="0" placeholder="e.g. 150" value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="setup-court-count">Court count</Label>
          <Input id="setup-court-count" type="number" min="1" step="1" placeholder="e.g. 3" value={courtCount} onChange={(e) => setCourtCount(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="setup-notes">Notes</Label>
          <textarea
            id="setup-notes"
            placeholder="e.g. Bring your own shuttle"
            value={sessionNotes}
            onChange={(e) => setSessionNotes(e.target.value)}
            rows={2}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="schedule-open"
              checked={scheduleOpen}
              onChange={(e) => { setScheduleOpen(e.target.checked); if (!e.target.checked) { setScheduledDate(''); setScheduledHour('') } }}
              className="h-4 w-4 touch:size-6 rounded border-input accent-primary"
            />
            <Label htmlFor="schedule-open" className="cursor-pointer touch:-ml-8 touch:min-h-11 touch:flex-1 touch:pl-8">Schedule registration open</Label>
          </div>
          {scheduleOpen && (
            <div className="flex gap-2">
              <Input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="flex-1"
              />
              <select
                value={scheduledHour}
                onChange={(e) => setScheduledHour(e.target.value)}
                className="flex-1 touch:min-h-11 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Hour</option>
                {HOURS.map(h => (
                  <option key={h.value} value={h.value}>{h.label}</option>
                ))}
              </select>
            </div>
          )}
          {scheduleOpen && scheduledDate && scheduledHour !== '' && (
            <p className="text-xs text-muted-foreground">
              Registration will auto-open at {HOURS[Number(scheduledHour)]?.label} on {new Date(scheduledDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </p>
          )}
        </div>
        <OpenPlayCheckbox id="setup-open-play" checked={openPlay} onChange={setOpenPlay} />
        <Button onClick={handleConfirm} disabled={saving} className={bigButton}>
          {saving ? 'Saving…' : 'Confirm'}
        </Button>
      </CardContent>
    </Card>
  )
}

export function SessionView() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const { role } = useAuth()
  const isModerator = role === 'moderator'
  const {
    session, invitation, playerCount, isLoading, refresh,
    openRegistration, closeRegistration, reopenRegistration, lockSchedule, unlockSchedule, startSession, unstartSession,
    finishSession,
  } = useSession(sessionId)

  const [confirmingClose, setConfirmingClose] = useState(false)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [confirmingFinish, setConfirmingFinish] = useState(false)
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Bumped whenever RosterPanel mutates the roster, so MatchGeneratorPanel
  // (a sibling with its own independent player-fetching hook) refetches
  // immediately instead of only picking up changes on next page load.
  const [rosterVersion, setRosterVersion] = useState(0)

  // The live view loads the session name/date through its own hook; bumping
  // this makes it refetch after an edit.
  const [detailsVersion, setDetailsVersion] = useState(0)

  const [splitScoring, setSplitScoring] = useState(session?.split_match_scoring ?? false)
  const [splitSaving, setSplitSaving] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    setSplitScoring(session?.split_match_scoring ?? false)
  }, [session?.split_match_scoring])

  useEffect(() => () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    if (finishTimerRef.current) clearTimeout(finishTimerRef.current)
  }, [])

  function handleCloseRegistration() {
    if (!confirmingClose) {
      setConfirmingClose(true)
      closeTimerRef.current = setTimeout(() => setConfirmingClose(false), 5000)
    } else {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
      setConfirmingClose(false)
      closeRegistration()
    }
  }

  // Same two-tap pattern as Close Registration. Finishing is irreversible: it
  // commits stats, fires celebrations and increments attendance (migration 030).
  function handleFinishSession() {
    if (!confirmingFinish) {
      setConfirmingFinish(true)
      finishTimerRef.current = setTimeout(() => setConfirmingFinish(false), 5000)
    } else {
      if (finishTimerRef.current) clearTimeout(finishTimerRef.current)
      setConfirmingFinish(false)
      void finishSession()
    }
  }

  async function handleSplitScoringChange() {
    if (!session) return
    const newValue = !splitScoring
    setSplitScoring(newValue)
    setSplitSaving(true)
    const { error } = await supabase
      .from('sessions')
      .update({ split_match_scoring: newValue })
      .eq('id', session.id)
    setSplitSaving(false)
    if (error) {
      toast.error(error.message)
      setSplitScoring(!newValue)
    } else {
      toast.success(newValue ? 'Split scoring enabled' : 'Split scoring disabled')
    }
  }

  if (isLoading) return <div className="px-5 py-6 text-body text-muted-foreground">Loading…</div>

  if (!session) {
    return (
      <div className="h-dvh flex flex-col items-center justify-center gap-3">
        <p className="text-muted-foreground text-lg">Session not found</p>
        <BackToAdmin />
      </div>
    )
  }

  const canEdit = !isModerator
  const editItem: AdminMenuItem[] = canEdit ? [{ label: 'Edit', onSelect: () => setEditOpen(true) }] : []
  const backItem: AdminMenuItem = { label: 'Back to Admin', onSelect: () => navigate('/admin') }
  const editDialog = canEdit ? (
    <EditSessionDialog
      session={session}
      open={editOpen}
      onOpenChange={setEditOpen}
      onSaved={() => { refresh(); setDetailsVersion((v) => v + 1) }}
    />
  ) : null
  const page = 'mx-auto max-w-lg pb-8 md:max-w-2xl'

  if (session.status === 'complete') {
    const isClosed = session.closed_at != null
    return (
      <div className={page}>
        <SessionHeader
          name={session.name}
          date={session.date}
          time={session.time}
          menu={<AdminMoreMenu label="More session actions" items={[...editItem, backItem]} />}
        >
          <SessionFacts session={session} />
        </SessionHeader>
        <SessionSteps session={session} />
        <div className="space-y-4 px-5 pt-5">
          {isClosed ? (
            <p className="text-body text-muted-foreground">This session has been closed.</p>
          ) : (
            <div className="space-y-1">
              <p className="text-body text-muted-foreground">
                <span className="font-semibold text-success-ink">Finished</span> — stats committed · still in your active list.
              </p>
              <p className="text-small text-muted-foreground">
                {session.open_play ? 'Attendance already counts' : 'Leaderboards, celebrations and attendance already count'} this night. Confirm payments below, then use
                <span className="font-medium text-foreground"> Close</span> on the Admin page to move it to Past Sessions.
              </p>
            </div>
          )}
          {!isClosed && <RosterPanel sessionId={session.id} paymentOnly />}
        </div>
        {editDialog}
      </div>
    )
  }

  if (session.status === 'in_progress') {
    const liveItems: AdminMenuItem[] = session.open_play ? [...editItem, backItem] : [
      { label: 'Match Schedule', onSelect: () => window.open(`/match-schedule/session/${session.id}`, '_blank') },
      { label: 'Open LiveBoard', onSelect: () => window.open(`/live-board/${session.id}`, '_blank') },
      ...editItem,
      backItem,
    ]
    return (
      <div className={page}>
        {session.open_play ? (
          <>
            <SessionHeader
              name={session.name}
              date={session.date}
              live
              menu={<AdminMoreMenu label="More session actions" items={liveItems} />}
            >
              <p className="mt-0.5 text-small text-muted-foreground">
                <span className="font-semibold text-live">Live</span> · Open play
              </p>
            </SessionHeader>
            <SessionSteps session={session} />
            <div className="px-5 pt-5"><RosterPanel sessionId={session.id} paymentOnly /></div>
          </>
        ) : (
          <LiveSessionView
            sessionId={session.id}
            splitScoring={session.split_match_scoring ?? false}
            menuItems={liveItems}
            detailsVersion={detailsVersion}
          />
        )}
        <div className="space-y-2 px-5 pt-8">
          {!isModerator && (
            <>
              <Button
                variant={confirmingFinish ? 'destructive' : 'default'}
                onClick={handleFinishSession}
                className={bigButton}
              >
                {confirmingFinish ? 'Confirm Finish? (tap again)' : 'Finish Session'}
              </Button>
              <p className="pb-2 text-center text-cap text-muted-foreground">
                {session.open_play ? 'Counts attendance.' : 'Commits the night — leaderboards, celebrations, attendance.'} Cannot be undone. The session stays in your
                active list until you close it from the Admin page.
              </p>
              <Button variant="secondary" onClick={unstartSession} className={bigButton}>
                {session.open_play ? 'Back to Registration Closed' : 'Back to Schedule'}
              </Button>
            </>
          )}
          {/* Last on the page by design: a safety net, not a step. */}
          {!session.open_play && (
            <div className="pt-4">
              <OfflineBackupButton sessionId={session.id} canIncludeLevels={!isModerator} />
            </div>
          )}
        </div>
        {editDialog}
      </div>
    )
  }

  if (isModerator) {
    return (
      <div className={page}>
        <SessionHeader
          name={session.name}
          date={session.date}
          time={session.time}
          menu={<AdminMoreMenu label="More session actions" items={[backItem]} />}
        >
          <SessionFacts session={session} />
        </SessionHeader>
        <SessionSteps session={session} />
        <div className="space-y-4 px-5 pt-5">
          <p className="text-body text-muted-foreground">Actions are available once the session is Live.</p>
          {/* The backup is most useful just before play, so moderators get it from the moment the schedule is locked. */}
          {session.status === 'schedule_locked' && <OfflineBackupButton sessionId={session.id} canIncludeLevels={false} />}
        </div>
      </div>
    )
  }

  // Setup shows the full form below, so its menu has no Edit.
  const setupItems = session.status === 'setup' ? [backItem] : [...editItem, backItem]

  return (
    <div className={page}>
      <SessionHeader
        name={session.name}
        date={session.date}
        menu={<AdminMoreMenu label="More session actions" items={setupItems} />}
      >
        {session.status !== 'setup' && <SessionFacts session={session} />}
      </SessionHeader>

      <SessionSteps session={session} />

      <div className="px-5">
        {session.status === 'setup' && (
          <div className="pt-5">
            <SetupCard
              sessionId={session.id}
              initialName={session.name}
              initialDate={session.date}
              initialVenue={session.venue ?? null}
              initialTime={session.time ?? null}
              initialDuration={session.duration ?? null}
              initialPrice={session.price ?? null}
              initialSessionNotes={session.session_notes ?? null}
              initialRegistrationOpensAt={session.registration_opens_at ?? null}
              initialCourtCount={session.court_count ?? 2}
              initialOpenPlay={session.open_play}
              onConfirm={openRegistration}
            />
          </div>
        )}

        {session.status === 'registration_open' && invitation && (
          <>
            <SectionHead>Registration</SectionHead>
            <RegistrationURLCard
              invitation={invitation}
              playerCount={playerCount}
              sessionId={session.id}
              courtCount={session.court_count ?? 2}
            />
            <SectionHead>Players</SectionHead>
            <RosterPanel sessionId={session.id} />
            <div className="pt-6">
              <Button
                variant={confirmingClose ? 'destructive' : 'default'}
                onClick={handleCloseRegistration}
                className={bigButton}
              >
                {confirmingClose ? 'Confirm Close?' : 'Close Registration'}
              </Button>
            </div>
          </>
        )}

        {session.status === 'registration_closed' && (
          <>
            <SectionHead>Players</SectionHead>
            <RosterPanel sessionId={session.id} editable onRosterChange={() => setRosterVersion((v) => v + 1)} />
            {!session.open_play && (
              <>
                <SectionHead>Schedule</SectionHead>
                <div className="space-y-3">
                  <SplitScoringSwitch checked={splitScoring} disabled={splitSaving} onChange={handleSplitScoringChange} />
                  <MatchGeneratorPanel sessionId={session.id} sessionStatus={session.status} onLock={lockSchedule} rosterVersion={rosterVersion} courtCount={session.court_count ?? 2} />
                </div>
              </>
            )}
            <div className="space-y-2 pt-6">
              {session.open_play && <StartSessionButton onStart={startSession} className={bigButton} />}
              <Button variant="secondary" onClick={reopenRegistration} className={bigButton}>Reopen Registration</Button>
            </div>
          </>
        )}

        {session.status === 'schedule_locked' && (
          <>
            <SectionHead>Schedule</SectionHead>
            <div className="space-y-3">
              <SplitScoringSwitch checked={splitScoring} disabled={splitSaving} onChange={handleSplitScoringChange} />
              <MatchGeneratorPanel sessionId={session.id} sessionStatus={session.status} courtCount={session.court_count ?? 2} />
            </div>
            <div className="space-y-2 pt-6">
              <StartSessionButton onStart={startSession} className={bigButton} />
              <Button variant="secondary" onClick={() => window.open(`/live-board/${session.id}`, '_blank')} className={bigButton}>Open LiveBoard</Button>
              <Button variant="secondary" onClick={unlockSchedule} className={bigButton}>Unlock Schedule</Button>
            </div>
            <div className="pt-6">
              <OfflineBackupButton sessionId={session.id} canIncludeLevels />
            </div>
          </>
        )}
      </div>
      {editDialog}
    </div>
  )
}

export default SessionView

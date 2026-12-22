import { useId, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Check, ChevronDown } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { usePlayerSessions } from '@/hooks/usePlayerSessions'
import type { SessionPickerItem, SessionRegistrant } from '@/hooks/usePlayerSessions'
import { Avatar } from '@/components/Avatar'
import { DateTile } from '@/components/DateTile'
import { SessionMeta, VenueLine } from '@/components/SessionMeta'
import { AdminMoreMenu } from '@/components/AdminMoreMenu'
import { PaymentStatusLine } from '@/components/PaymentStatusLine'
import { derivePaymentState } from '@/lib/paymentState'
import { compareSessionsByScheduledDate } from '@/lib/nextSession'
import { waitlistedText } from '@/lib/waitlistRules'

// Moved to lib/nextSession (Home picks its next session with it too); re-exported for existing imports.
export { compareSessionsByScheduledDate }

const ACTIVE_STATUSES = new Set(['in_progress', 'schedule_locked', 'registration_open', 'registration_closed'])
const REGISTERED_BADGE_CLASS = 'text-success-ink'
/** Each session is its own framed row (owner, 2026-12-21), with a 10 px gap between them. */
const SESSION_LIST_CLASS = 'flex flex-col gap-2.5 px-3'

/**
 * "9 of 14 going", "All 14 slots taken", or "11 going" when there is no limit. With waitlisted players it adds
 * " · 2 waitlisted". `waitlisted` null means the waitlist did not load, and the label says so.
 */
export function registrantsCountLabel(count: number, maxPlayers: number | null | undefined, waitlisted: number | null = 0): string {
  const base = maxPlayers == null ? `${count} going` : count >= maxPlayers ? `All ${maxPlayers} slots taken` : `${count} of ${maxPlayers} going`
  if (waitlisted === null) return `${base} · waitlist did not load`
  return waitlisted > 0 ? `${base} · ${waitlistedText(waitlisted)}` : base
}

/**
 * Who's going on an open or closed session: the first few faces and the count,
 * which expand into name chips. It replaces the old "N / M registered" line, so
 * the card states the headcount once. Once registration has closed nothing is
 * left to take, so it drops the slot count and the "be the first" prompt.
 *
 * It sits inside the card but outside the card's <Link> — a button inside an
 * anchor would navigate on every tap. `aside` is the admin shortcut, placed
 * level with this row so it does not move when the list opens; `asideGutter`
 * is the right padding that keeps the row clear of it.
 */
function RegistrantsRow({
  registrants,
  maxPlayers,
  waitlisted,
  closed,
  currentUserId,
  aside,
  asideGutter,
}: {
  registrants: SessionRegistrant[] | null
  maxPlayers: number | null | undefined
  /** Players on the waitlist; null when it did not load. */
  waitlisted: number | null | undefined
  /** Registration has closed: no slots to count, no one left to invite. */
  closed: boolean
  currentUserId: string | null
  aside: ReactNode
  asideGutter: string
}) {
  const [open, setOpen] = useState(false)
  const listId = useId()

  let row: ReactNode
  if (registrants === null) {
    row = (
      <p className="flex min-h-11 items-center text-small text-destructive">
        Couldn’t load who’s going. Reload to try again.
      </p>
    )
  } else if (registrants.length === 0) {
    // Nothing to expand, so this is plain text rather than a button.
    row = (
      <p className="flex min-h-11 items-center text-small font-semibold text-primary-ink">
        {closed
          ? 'No one registered'
          : `${maxPlayers == null ? 'No one yet' : `0 of ${maxPlayers} going`}. Be the first.`}
      </p>
    )
  } else {
    const slotsLeft = maxPlayers != null ? Math.max(maxPlayers - registrants.length, 0) : 0
    row = (
      <>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={listId}
          className="flex min-h-11 w-full items-center gap-2.5 rounded-lg text-small font-semibold text-primary-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex" aria-hidden="true">
            {registrants.slice(0, 4).map((r, i) => (
              <Avatar key={r.id} url={r.avatarUrl} name={r.name} size={24} className={`ring-2 ring-background ${i > 0 ? '-ml-1.5' : ''}`} />
            ))}
          </span>
          <span className="text-left">{registrantsCountLabel(registrants.length, maxPlayers, waitlisted === undefined ? 0 : waitlisted)}</span>
          <ChevronDown
            className={`ml-auto h-4 w-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {/* grid-rows 0fr -> 1fr animates the height without measuring it. */}
        <div
          id={listId}
          aria-hidden={!open}
          className={`grid transition-[grid-template-rows] duration-200 ease-out-quint motion-reduce:transition-none ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
        >
          <div className="overflow-hidden">
            <div className="flex flex-wrap gap-1.5 pb-2 pt-0.5">
              {registrants.map((r) => {
                const isMe = r.id === currentUserId
                return (
                  <span
                    key={r.id}
                    className={`inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2.5 text-cap ${
                      isMe ? 'border-gold/45 bg-gold/10 font-semibold text-gold-ink' : 'border-border text-foreground'
                    }`}
                  >
                    <Avatar url={r.avatarUrl} name={r.name} size={20} />
                    {isMe ? 'You' : r.name}
                  </span>
                )
              })}
              {slotsLeft > 0 && (
                <span className="inline-flex items-center rounded-full border border-dashed border-border px-2.5 py-0.5 text-cap text-muted-foreground">
                  {slotsLeft} {slotsLeft === 1 ? 'slot' : 'slots'} left
                </span>
              )}
            </div>
          </div>
        </div>
      </>
    )
  }

  return (
    // pl-[84px] lines the row up with the text column: 20 px page inset + 50 px date tile + 14 px gap.
    <div className={`relative -mt-1.5 pb-2 pl-[84px] ${aside ? asideGutter : 'pr-5'}`}>
      {aside}
      {row}
    </div>
  )
}

/**
 * Session notes are written as a pipe-separated list of rules
 * ("6 games | 21 pts/game | 1 new shuttle/game @ 1st 20 games"), so the card
 * can lay them out as separate chips instead of clamping one long sentence and
 * cutting it mid-word. Returns null when the note is not a list — a note
 * written as prose has nothing to split on and falls back to plain text.
 */
export function splitSessionNotes(notes: string): string[] | null {
  const parts = notes.split('|').map((p) => p.trim()).filter(Boolean)
  return parts.length > 1 ? parts : null
}

/**
 * A rule's leading number, pulled out so the card can set it in bold ("**21** pts/game"). A rule that
 * does not start with a number ("Bring your own racket") has no figure and is shown whole.
 */
export function splitRuleLead(rule: string): { figure: string | null; rest: string } {
  const m = /^(\d+(?:\.\d+)?)\s+(.+)$/.exec(rule)
  return m ? { figure: m[1], rest: m[2] } : { figure: null, rest: rule }
}

/** Label null = nothing to say: "Registration Open" is the default, and "Registered" is the tick on the date tile. */
function statusBadge(s: SessionPickerItem): { label: string | null; className: string; isActive: boolean } {
  if (s.status === 'in_progress') {
    return {
      label: 'Live',
      className: 'text-live',
      isActive: true,
    }
  }

  if (s.status === 'registration_open' && !s.isRegistered) {
    const opensLater = s.registration_opens_at && new Date(s.registration_opens_at) > new Date()
    let label: string | null = null

    if (opensLater) {
      const d = new Date(s.registration_opens_at!)
      const timeStr = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
      const isToday = d.toDateString() === new Date().toDateString()
      label = isToday
        ? `Opens at ${timeStr}`
        : `Opens at ${timeStr} on ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
    }

    return {
      label,
      className: 'text-primary-ink',
      isActive: true,
    }
  }

  if (s.status === 'registration_open' && s.isRegistered) {
    return {
      label: null,
      className: REGISTERED_BADGE_CLASS,
      isActive: true,
    }
  }

  if (s.status === 'registration_closed') {
    return {
      label: 'Closed',
      className: 'text-muted-foreground',
      isActive: true,
    }
  }

  if (s.status === 'schedule_locked') {
    return {
      label: 'Schedule Ready',
      className: 'text-gold-ink',
      isActive: true,
    }
  }

  // Finished but not yet closed by the admin: results are in, and the card
  // stays in Upcoming so an unpaid amount is still in front of the player.
  if (s.status === 'complete' && s.closed_at == null) {
    return {
      label: 'Finished',
      className: 'text-court2',
      isActive: true,
    }
  }

  return {
    label: 'Ended',
    className: 'text-muted-foreground',
    isActive: false,
  }
}

/** Upcoming vs Past is decided by the admin's Close, not by play ending. */
export function isUpcomingForPlayer(s: Pick<SessionPickerItem, 'status' | 'closed_at'>): boolean {
  if (ACTIVE_STATUSES.has(s.status)) return true
  return s.status === 'complete' && s.closed_at == null
}


/** One quiet line for the session rules. A pipe list keeps each rule's figure in semibold; prose stays as written. */
function SessionRules({ notes }: { notes: string }) {
  const rules = splitSessionNotes(notes)
  if (!rules) return <p className="mt-1 line-clamp-2 text-small leading-snug text-muted-foreground">{notes}</p>
  return (
    <p className="mt-1 line-clamp-2 text-small leading-snug text-muted-foreground tabular-nums">
      {rules.map((rule, i) => {
        const { figure, rest } = splitRuleLead(rule)
        return (
          <span key={i}>
            {i > 0 && <span aria-hidden="true"> · </span>}
            {figure && <b className="font-semibold">{figure} </b>}
            {rest}
          </span>
        )
      })}
    </p>
  )
}

function SessionRow({
  s,
  isAdmin,
  canSeeFinance,
  currentUserId,
}: {
  s: SessionPickerItem
  isAdmin: boolean
  /** Admins only — the same rule as Finance in the admin menu (BottomTabBar). */
  canSeeFinance: boolean
  currentUserId: string | null
}) {
  const badge = statusBadge(s)
  const navigate = useNavigate()
  const live = s.status === 'in_progress'
  // Same derivation as the session card and the admin payment panel — all three
  // surfaces read from one helper so they cannot drift (FR-020).
  const paymentState = derivePaymentState({ paid: s.paid, activeReceiptCount: s.activeReceiptCount, exempt: s.paymentExempt })
  const showRegistrants = (s.status === 'registration_open' || s.status === 'registration_closed') && s.registrants !== undefined
  const showFinance = isAdmin && canSeeFinance
  // Right padding that keeps row text clear of the one ⋯ button: 44 px plus the 10 px inset. `reclaim` lets
  // the name row take that space back, since the button only sits in the bottom corner.
  const gutter = 'pr-16'
  const reclaim = '-mr-12'
  const shortcutInBody = isAdmin && !showRegistrants
  const adminShortcut = (position: string) => isAdmin && (
    <div className={`absolute ${position} right-2.5`}>
      <AdminMoreMenu
        label={`Admin actions for ${s.name}`}
        items={[
          { label: 'Manage session', onSelect: () => navigate(`/session/${s.id}`) },
          ...(showFinance ? [{ label: 'Finance', onSelect: () => navigate(`/finance/${s.id}`) }] : []),
        ]}
      />
    </div>
  )

  return (
    // The row body is a single <Link>, and an anchor cannot contain another
    // anchor or a button. So the admin shortcut and the "who's going" toggle
    // live outside it, as siblings in the same list item.
    <li className="relative overflow-hidden rounded-2xl border border-border bg-card">
      <div className="relative">
        <Link
          to={`/sessions/${s.id}`}
          className={`flex w-full items-start gap-3.5 py-3.5 pl-5 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
            // Reserve a gutter for the admin buttons so long venue or note text
            // cannot run underneath them. Only when the buttons sit in this body:
            // with the "who's going" row they live there instead.
            shortcutInBody ? `${gutter} pb-4` : 'pr-5'
          }`}
        >
          <span className="relative flex flex-none self-start">
            <DateTile date={s.date} time={s.time} live={live} />
            {s.isRegistered && (
              <span className="absolute -right-2.5 -top-2.5 grid size-5 place-items-center rounded-full bg-success text-background ring-2 ring-background">
                <Check className="size-3" strokeWidth={3.2} aria-hidden="true" />
                <span className="sr-only">Registered</span>
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className={`flex items-start justify-between gap-3 ${shortcutInBody ? reclaim : ''}`}>
              <p className="text-lead font-semibold leading-tight tracking-[-0.01em] text-foreground">{s.name}</p>
              <div className="flex shrink-0 flex-nowrap justify-end gap-2 pt-0.5">
                {badge.label && <span className={`whitespace-nowrap text-small font-semibold ${badge.className}`}>{badge.label}</span>}
                {s.waitlistPlace != null && !s.isRegistered && (
                  <span className="whitespace-nowrap text-small font-semibold text-gold-ink">Waitlist #{s.waitlistPlace}</span>
                )}
              </div>
            </div>

            {s.venue && <VenueLine venue={s.venue} className="mt-1" />}
            <SessionMeta
              className="mt-0.5"
              columns
              duration={s.duration}
              price={s.price}
              courtCount={s.court_count}
              hideCost={false}
            />

            {s.session_notes && <SessionRules notes={s.session_notes} />}

            {/* Money still owed stays on the card. Paid and no-fee say nothing the tick does not. */}
            {s.isRegistered && s.paid !== null && (paymentState === 'unpaid' || paymentState === 'submitted') && (
              <p className="mt-1 text-small">
                <PaymentStatusLine state={paymentState} />
              </p>
            )}

            {!showRegistrants && s.status === 'registration_open' && s.playerCount !== undefined && (
              <p className="mt-1 text-small font-semibold text-primary-ink tabular-nums">
                {s.maxPlayers != null
                  ? `${s.playerCount} / ${s.maxPlayers} registered`
                  : `${s.playerCount} registered`}
              </p>
            )}
          </div>
        </Link>

        {!showRegistrants && adminShortcut('bottom-2')}
      </div>

      {showRegistrants && (
        <RegistrantsRow
          registrants={s.registrants ?? null}
          maxPlayers={s.maxPlayers}
          waitlisted={s.waitlistCount}
          closed={s.status === 'registration_closed'}
          currentUserId={currentUserId}
          aside={adminShortcut('top-0')}
          asideGutter={gutter}
        />
      )}
    </li>
  )
}

function SessionGroup({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="px-5 pb-2 pt-5 text-small font-semibold text-muted-foreground">{title}</h2>
      <ul className={SESSION_LIST_CLASS}>{children}</ul>
    </section>
  )
}

export function MySessionsView() {
  const { user, role, isLoading: authLoading } = useAuth()
  // Same two roles AdminRoute admits, so the shortcut is never a dead end.
  const isAdmin = role === 'admin' || role === 'moderator'
  // Staff see every session here, registered or not, so this list matches the Admin page.
  const { sessions, isLoading } = usePlayerSessions(user?.id ?? null, { allSessions: isAdmin })
  const [showPast, setShowPast] = useState(false)
  const pastListId = useId()

  const canSeeFinance = role === 'admin'

  const loading = authLoading || isLoading

  // Upcoming vs Past stays the admin's Close (isUpcomingForPlayer). Inside the upcoming set, the session in play
  // is "Now" and a finished one that is not closed yet is "Finished", so an unpaid amount stays in view.
  const activeSessions = sessions
    .filter(isUpcomingForPlayer)
    .sort(compareSessionsByScheduledDate)
  const nowSessions = activeSessions.filter((s) => s.status === 'in_progress')
  const finishedSessions = activeSessions.filter((s) => s.status === 'complete')
  const upcomingSessions = activeSessions.filter((s) => s.status !== 'in_progress' && s.status !== 'complete')

  const pastSessions = sessions
    .filter((s) => !isUpcomingForPlayer(s))
    .sort((a, b) => b.date.localeCompare(a.date))

  const row = (s: SessionPickerItem) => (
    <SessionRow key={s.id} s={s} isAdmin={isAdmin} canSeeFinance={canSeeFinance} currentUserId={user?.id ?? null} />
  )

  return (
    <div className="mx-auto max-w-sm pb-8 sm:max-w-md md:max-w-lg">
      <h1 className="px-5 pb-1 pt-6 text-display font-[650] tracking-[-0.025em]">Sessions</h1>

      {loading ? (
        <div className="mt-5 divide-y divide-border border-y border-border" aria-hidden="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex gap-3.5 px-5 py-3.5">
              <div className="h-[62px] w-[50px] rounded-lg bg-muted animate-pulse" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-2/3 rounded bg-muted animate-pulse" />
                <div className="h-3 w-1/2 rounded bg-muted animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <p className="px-5 pt-4 text-body text-muted-foreground">You're not registered in any sessions yet.</p>
      ) : (
        <>
          {nowSessions.length > 0 && <SessionGroup title="Now">{nowSessions.map(row)}</SessionGroup>}
          {upcomingSessions.length > 0 && <SessionGroup title="Upcoming">{upcomingSessions.map(row)}</SessionGroup>}
          {finishedSessions.length > 0 && <SessionGroup title="Finished">{finishedSessions.map(row)}</SessionGroup>}

          {pastSessions.length > 0 && (
            <div className="pt-4">
              <div className="px-5">
                <button
                  type="button"
                  onClick={() => setShowPast((p) => !p)}
                  aria-expanded={showPast}
                  aria-controls={pastListId}
                  className="min-h-11 rounded-lg bg-muted px-4 text-body font-semibold text-foreground transition-transform duration-150 ease-out-quint active:scale-[0.97] motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showPast ? 'Hide' : 'Show'} past sessions ({pastSessions.length})
                </button>
              </div>
              <div id={pastListId}>
                {showPast && <ul className={`mt-3 ${SESSION_LIST_CLASS}`}>{pastSessions.map(row)}</ul>}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default MySessionsView

import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams } from 'react-router'
import { toast } from 'sonner'
import { Check, Paperclip, Trash2 } from '@/components/icons'
import { TurnBanner } from '@/components/TurnBanner'
import { computeStatsFromResults, winRatePct } from '@/lib/matchResults'
import { coalesceDelay, createCoalescedRunner } from '@/lib/realtimePolicy'
import { openDueRegistrations, supabase } from '@/lib/supabase'
import { sessionTopic, userTopic } from '@/lib/liveChannel'
import { listenLive } from '@/hooks/useLiveChannel'
import { formatDisplayName } from '@/lib/formatDisplayName'
import { derivePaymentState } from '@/lib/paymentState'
import { MAX_RECEIPTS_PER_SESSION } from '@/lib/receipts'
import { useAuth } from '@/hooks/useAuth'
import { useCourtState } from '@/hooks/useCourtState'
import { usePlayerSchedule } from '@/hooks/usePlayerSchedule'
import { usePaymentSettings } from '@/hooks/usePaymentSettings'
import { useRealtime } from '@/hooks/useRealtime'
import { useSessionReceipts, signReceiptUrls, type SessionReceipt } from '@/hooks/useSessionReceipts'
import { PersonalGameCard, SessionProgress, NoResultsYet } from '@/components/MatchBoard'
import { SessionRules } from '@/components/SessionRules'
import { PlayerCourtTabs } from '@/components/PlayerCourtTabs'
import { AllMatchesView } from '@/views/PlayerView'
import { PlayerScheduleHeader, PlayerScheduleHeaderSkeleton } from '@/components/PlayerScheduleHeader'
import { BeforeGamesChecklist, beforeGamesSteps } from '@/components/BeforeGamesChecklist'
import { formatSessionTime } from '@/lib/sessionStamp'
import { ReceiptUploadDialog } from '@/components/ReceiptUploadDialog'
import { PlayerRowBody, RankedBoard } from '@/components/RankedBoard'
import { ShareLeaderboardDialog } from '@/components/ShareLeaderboardDialog'
import { assignDenseRanks } from '@/lib/denseRank'
import { useSessionWaitlist, type SessionWaitlistState } from '@/hooks/useSessionWaitlist'
import { joinWaitlist, leaveWaitlist } from '@/lib/waitlist'
import { mustJoinWaitlist, waitlistPlace, waitlistSentence } from '@/lib/waitlistRules'

export function shouldShowPaymentInfo({
  isRegistered,
  paid,
  exempt,
  hasPaymentInfo,
}: {
  isRegistered: boolean
  paid: boolean | null
  /** On the Settings "don't pay" list (migration 082). */
  exempt: boolean | null
  hasPaymentInfo: boolean
}): boolean {
  return isRegistered && paid !== true && exempt !== true && hasPaymentInfo
}

/** Statuses where a locked schedule can exist. Earlier stages have no matches to show. */
const SCHEDULED_STATUSES = new Set(['schedule_locked', 'in_progress', 'complete'])

// ---------------------------------------------------------------------------
// Submitted receipts strip (player's own, inside the payment banner)
//
// The `receipts` bucket is private, so thumbnails render through
// short-lived signed URLs minted on demand -- never getPublicUrl().
// ---------------------------------------------------------------------------
function SubmittedReceipts({
  receipts,
  canRemove,
  onRemove,
}: {
  receipts: SessionReceipt[]
  canRemove: boolean
  onRemove: (receipt: SessionReceipt) => void
}) {
  const [urls, setUrls] = useState<Record<string, string | null>>({})
  // An image can legitimately be missing: maintenance deletes the storage
  // object before the row (see supabase/maintenance/receipts-cleanup.sql), so
  // there is a window where the row still exists and the file does not.
  const [failed, setFailed] = useState<Record<string, boolean>>({})

  useEffect(() => {
    let cancelled = false
    const paths = receipts.map((r) => r.storagePath)
    if (paths.length === 0) { setUrls({}); return }
    signReceiptUrls(paths).then((signed) => {
      if (cancelled) return
      const next: Record<string, string | null> = {}
      receipts.forEach((r, i) => { next[r.id] = signed[i] })
      setUrls(next)
    })
    return () => { cancelled = true }
  }, [receipts])

  if (receipts.length === 0) return null

  return (
    <ul className="divide-y divide-border border-y border-border">
      {receipts.map((r) => (
        <li key={r.id} className="flex items-start gap-3 py-2.5">
          {failed[r.id] ? (
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-md bg-muted">
              <span className="px-0.5 text-center text-[10px] pixel:text-cap leading-tight text-muted-foreground">image<br />removed</span>
            </div>
          ) : urls[r.id] ? (
            <a href={urls[r.id] ?? undefined} target="_blank" rel="noopener noreferrer" className="shrink-0">
              <img
                src={urls[r.id] ?? undefined}
                alt="Submitted receipt"
                className="h-12 w-12 rounded-md border border-border object-cover"
                onError={() => setFailed((f) => ({ ...f, [r.id]: true }))}
              />
            </a>
          ) : (
            <div className="h-12 w-12 shrink-0 rounded-md bg-muted animate-pulse" />
          )}
          <div className="min-w-0 flex-1">
            {r.note
              ? <p className="break-words text-small text-foreground">{r.note}</p>
              : <p className="text-small text-muted-foreground">No note</p>}
            <p className="mt-0.5 text-cap text-muted-foreground tabular-nums">
              {new Date(r.uploadedAt).toLocaleString('en-US', {
                month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
              })}
            </p>
          </div>
          {canRemove && (
            <button
              onClick={() => onRemove(r)}
              aria-label="Remove receipt"
              className="-mr-2.5 -mt-2.5 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-destructive transition-colors hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}

/**
 * The GCash number with a Copy button, and the QR behind a disclosure. Shared by the Before-games payment row
 * and the payment card, so both show the same details.
 */
function GcashDetails({
  phoneNumber,
  qrCodeUrl,
  onCopy,
}: {
  phoneNumber: string | null
  qrCodeUrl: string | null
  onCopy: () => void
}) {
  return (
    <>
      {phoneNumber && (
        <div className="flex items-center justify-between gap-2.5 rounded-lg border border-border bg-background py-1 pl-3 pr-1">
          <span className="text-body font-semibold tabular-nums">{phoneNumber}</span>
          <button
            onClick={onCopy}
            className="min-h-11 shrink-0 rounded-md px-3 text-small font-semibold text-primary-ink transition-[background-color,transform] duration-150 ease-out-quint hover:bg-muted active:scale-[0.97] motion-reduce:transform-none"
          >
            Copy
          </button>
        </div>
      )}
      {qrCodeUrl && (
        <details className="mt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center text-small font-semibold text-muted-foreground [&::-webkit-details-marker]:hidden">
            Show QR instead
          </summary>
          <img
            src={qrCodeUrl}
            alt="GCash payment QR code"
            className="mx-auto h-36 w-36 rounded-lg border border-border object-contain"
            onError={(e) => { e.currentTarget.style.display = 'none' }}
          />
          <p className="mt-1.5 text-center text-cap text-muted-foreground">
            Press and hold to save it
          </p>
        </details>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Leaderboard helpers (mirrors TodayView logic, scoped to a single session)
// ---------------------------------------------------------------------------
interface LeaderboardEntry {
  playerId: string
  displayName: string
  avatarUrl: string | null
  wins: number
  losses: number
  games: number
  winRate: number
  /** Dense: an equal win rate shares the place, as on the all-time board. */
  rank: number
}

type MatchRow = {
  team1_player1_id: string
  team1_player2_id: string
  team2_player1_id: string
  team2_player2_id: string
  match_results: Array<{ winning_pair_index: 1 | 2; game_number: number | null }>
}

async function fetchLeaderboard(sessionId: string): Promise<LeaderboardEntry[]> {
  const [regsRes, matchesRes] = await Promise.all([
    supabase.from('session_registrations').select('player_id').eq('session_id', sessionId),
    supabase
      .from('matches')
      .select('team1_player1_id, team1_player2_id, team2_player1_id, team2_player2_id, match_results(winning_pair_index, game_number)')
      .eq('session_id', sessionId)
      .eq('status', 'complete'),
  ])

  const playerIds = ((regsRes.data ?? []) as Array<{ player_id: string }>).map((r) => r.player_id)
  if (playerIds.length === 0) return []

  const profilesRes = await supabase.from('profiles').select('id, nickname, name_slug, avatar_url').in('id', playerIds)

  type ProfileRow = { id: string; nickname: string | null; name_slug: string; avatar_url: string | null }
  const profileRows = (profilesRes.data ?? []) as ProfileRow[]
  const nameMap = new Map(profileRows.map((p) => [p.id, formatDisplayName(p.nickname, p.name_slug)]))
  const avatarMap = new Map(profileRows.map((p) => [p.id, p.avatar_url]))

  const statsMap = new Map<string, { wins: number; games: number }>(
    playerIds.map((id) => [id, { wins: 0, games: 0 }])
  )

  for (const match of (matchesRes.data ?? []) as MatchRow[]) {
    for (const [id, matchStats] of computeStatsFromResults(match)) {
      const s = statsMap.get(id)
      if (!s) continue
      s.games += matchStats.games
      s.wins += matchStats.wins
    }
  }

  const entries: Omit<LeaderboardEntry, 'rank'>[] = []
  for (const [playerId, s] of statsMap) {
    if (s.games === 0) continue
    const winRate = winRatePct(s.wins, s.games)
    entries.push({
      playerId,
      displayName: nameMap.get(playerId) ?? playerId,
      avatarUrl: avatarMap.get(playerId) ?? null,
      wins: s.wins,
      losses: s.games - s.wins,
      games: s.games,
      winRate,
    })
  }

  // Same order and tie rule as the all-time board (fetchAllTimeLeaderboard):
  // wins then id only settle the order *inside* a shared place.
  const ordered = entries.sort(
    (a, b) => b.winRate - a.winRate || b.wins - a.wins || a.playerId.localeCompare(b.playerId),
  )
  return assignDenseRanks(ordered, (entry) => entry.winRate)
}

/**
 * One step of the payment flow. `on` is the step you can act on now, `done` is
 * behind you, `off` is ahead — step 4 is always `off` until a receipt exists,
 * because it is the one you cannot complete yourself.
 *
 * A `done` step renders a ✓ in place of its number, so `n` only ever shows on a
 * step that is still ahead of the player.
 */
function PayStep({
  n,
  state,
  title,
  last,
  children,
}: {
  n: number
  state: 'on' | 'done' | 'off'
  title: string
  last?: boolean
  children?: React.ReactNode
}) {
  return (
    <div className="grid grid-cols-[26px_1fr] gap-3">
      <span
        className={`relative z-10 grid h-[26px] w-[26px] place-items-center rounded-full text-cap font-semibold tabular-nums ${
          state === 'done'
            ? 'bg-primary text-primary-foreground'
            : state === 'on'
            ? 'border-[1.5px] border-primary-ink bg-card text-primary-ink'
            : 'border-[1.5px] border-border bg-card text-muted-foreground'
        }`}
      >
        {state === 'done' ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-label="done" /> : n}
      </span>
      <div className={last ? 'pb-1' : 'pb-4'}>
        <p className={`mt-1 text-body ${state === 'off' ? 'font-medium text-muted-foreground' : 'font-semibold'}`}>
          {title}
        </p>
        {children ? <div className="mt-2.5">{children}</div> : null}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Schedule tab
// ---------------------------------------------------------------------------
function ScheduleTab({
  nameSlug,
  sessionId,
  playerId,
  sessionStatus,
  isRegistered,
  isRegistering,
  paid,
  exempt,
  sessionPrice,
  sessionCourtCount,
  sessionNotes,
  openPlay,
  registrationOpensAt,
  onRegister,
  waitlist,
  isJoiningWaitlist,
  onJoinWaitlist,
  onLeaveWaitlist,
}: {
  nameSlug: string
  sessionId: string
  playerId: string | undefined
  sessionStatus: string | null
  isRegistered: boolean
  isRegistering: boolean
  paid: boolean | null
  exempt: boolean | null
  sessionPrice: number | null
  sessionCourtCount: number | null
  sessionNotes: string | null
  /** No match schedule: no courts, progress or games to show (migration 110). */
  openPlay: boolean
  registrationOpensAt: string | null
  onRegister: () => void
  /** Roster size, limit and waitlist of the session (migration 108). */
  waitlist: SessionWaitlistState
  isJoiningWaitlist: boolean
  onJoinWaitlist: () => void
  onLeaveWaitlist: () => void
}) {
  const { matches, playerDisplayName, playerAvatarUrl, sessionMatchTotal, sessionMatchPlayed, sessionName, sessionDate, sessionVenue, sessionTime, sessionDuration, sessionId: resolvedId, isLoading, loadFailed, refresh } = usePlayerSchedule(nameSlug, sessionId)
  const { courts, isLoading: courtsLoading, isClosed: courtsClosed, refresh: refreshCourts } = useCourtState(resolvedId || undefined)
  // Courts and the personal schedule are two reads; a realtime ping has to
  // refresh both or the strip goes stale while your own card updates.
  const refreshAll = useCallback(() => {
    refresh()
    refreshCourts()
  }, [refresh, refreshCourts])
  const { status } = useRealtime(resolvedId, refreshAll, {
    onPoll: courtsClosed ? undefined : refreshCourts,
  })
  const { phoneNumber, qrCodeUrl } = usePaymentSettings()
  const hasPaymentInfo = phoneNumber != null || qrCodeUrl != null
  const showPaymentInfo = shouldShowPaymentInfo({ isRegistered, paid, exempt, hasPaymentInfo })
  // Before games: no game of yours exists yet, so the step list is the page. It also carries the payment
  // step, with the GCash details and the receipt button, so the separate payment card only shows once the
  // schedule exists and the player still owes.
  // Once the schedule is locked the steps are over: a player with no games then gets one plain line instead.
  const beforeGames = !isLoading && matches.length === 0 && !loadFailed && !SCHEDULED_STATUSES.has(sessionStatus ?? '')

  const { receipts, activeReceiptCount, isUploading, uploadReceipt, deleteReceipt } =
    useSessionReceipts(isRegistered ? sessionId : undefined, isRegistered ? playerId : undefined)
  const [uploadOpen, setUploadOpen] = useState(false)

  // Derived, never stored -- `paid` remains the sole input to revenue.
  const paymentState = derivePaymentState({ paid, activeReceiptCount, exempt })

  function handleCopyPhone() {
    if (!phoneNumber) return
    navigator.clipboard.writeText(phoneNumber)
      .then(() => toast.success('Phone number copied'))
      .catch(() => toast.error('Could not copy — please copy it manually'))
  }

  const firstQueuedIndex = matches.findIndex((m) => m.status === 'queued')
  const playingMatch = matches.find((m) => m.status === 'playing')
  const nextUpMatch = firstQueuedIndex >= 0 ? matches[firstQueuedIndex] : null
  const live = sessionStatus === 'in_progress'

  const receiptButton = (
    <button
      onClick={() => setUploadOpen(true)}
      disabled={isUploading}
      className={`mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg text-body font-semibold transition-[background-color,transform] duration-150 ease-out-quint active:scale-[0.97] motion-reduce:transform-none disabled:opacity-50 ${
        receipts.length > 0
          ? 'bg-muted text-foreground hover:bg-muted/80'
          : 'bg-primary text-primary-foreground hover:bg-primary/90'
      }`}
    >
      <Paperclip className="h-4 w-4" aria-hidden="true" />
      {receipts.length > 0 ? 'Add another receipt' : 'Add receipt + note'}
    </button>
  )
  const receiptCount = receipts.length > 0 && receipts.length < MAX_RECEIPTS_PER_SESSION && (
    <p className="mt-1.5 text-center text-cap text-muted-foreground tabular-nums">
      {receipts.length} of {MAX_RECEIPTS_PER_SESSION} submitted
    </p>
  )

  // What sits under the payment step while the player still owes: how to pay, then the receipt.
  const paymentAction = showPaymentInfo && (paymentState === 'unpaid' || paymentState === 'submitted') ? (
    <div className="mt-3 space-y-2">
      {paymentState === 'unpaid' && (
        <>
          <p className="text-small text-muted-foreground">
            Send {sessionPrice != null ? <b className="font-semibold text-foreground tabular-nums">₱{sessionPrice}</b> : 'the fee'} on GCash. Then add the receipt.
          </p>
          <GcashDetails phoneNumber={phoneNumber} qrCodeUrl={qrCodeUrl} onCopy={handleCopyPhone} />
        </>
      )}
      <SubmittedReceipts receipts={receipts} canRemove={paid !== true} onRemove={(r) => { void deleteReceipt(r) }} />
      {receiptButton}
      {receiptCount}
    </div>
  ) : null

  const startsLabel = (() => {
    if (!sessionDate) return null
    const d = new Date(`${sessionDate}T00:00:00`)
    if (Number.isNaN(d.getTime())) return null
    const day = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    const time = formatSessionTime(sessionTime)
    return time ? `${day} · ${time}` : day
  })()

  return (
    <div className="relative">
      {isLoading ? (
        <PlayerScheduleHeaderSkeleton />
      ) : (
        <PlayerScheduleHeader
          sessionName={sessionName}
          sessionDate={sessionDate}
          sessionVenue={sessionVenue}
          sessionTime={sessionTime}
          sessionDuration={sessionDuration}
          price={sessionPrice}
          courtCount={sessionCourtCount}
          live={live}
          connection={status}
          onRefresh={refreshAll}
        />
      )}

      {/* Payment card once the schedule exists: the player may still owe after games are made or the session
          starts. Before that, the Before-games payment step carries the same details.

          Three steps rather than one wall of instructions: the flow ends with
          something the player cannot do themselves, and saying so is the point. */}
      {isRegistered && showPaymentInfo && !beforeGames && !isLoading && (
        <div className="mx-auto mt-3 max-w-sm px-4 sm:max-w-md md:max-w-lg">
          <div className="rounded-box border border-border bg-card p-4">
            <div className="mb-4 flex items-baseline gap-2.5">
              <span className="text-small font-semibold text-muted-foreground">Session fee</span>
              {sessionPrice != null && (
                <span className="ml-auto text-display font-[650] leading-none tracking-[-0.03em] tabular-nums">
                  ₱{sessionPrice}
                </span>
              )}
              <span className={`shrink-0 text-small font-semibold ${paymentState === 'submitted' ? 'text-gold-ink' : 'text-destructive'}`}>
                {paymentState === 'submitted' ? 'Sent' : 'Unpaid'}
              </span>
            </div>

            <div className="relative">
              {/* the rail the step markers sit on */}
              <span className="absolute bottom-3 left-[12.5px] top-6 w-px bg-border" aria-hidden="true" />

              {/* Always `done`: this card only mounts when `isRegistered` is
                  true, so the step exists to show the player where they already
                  are, not to be completed. */}
              <PayStep n={1} state="done" title="You are registered" />

              <PayStep n={2} state={paymentState === 'unpaid' ? 'on' : 'done'} title={`Send ${sessionPrice != null ? `₱${sessionPrice}` : 'the fee'} on GCash`}>
                {paymentState === 'unpaid' && (
                  <GcashDetails phoneNumber={phoneNumber} qrCodeUrl={qrCodeUrl} onCopy={handleCopyPhone} />
                )}
              </PayStep>

              <PayStep
                n={3}
                state={paymentState === 'submitted' ? 'done' : paymentState === 'unpaid' ? 'on' : 'off'}
                title="Upload the receipt"
              >
                {paymentState === 'unpaid' && (
                  <p className="mb-2.5 text-small text-muted-foreground">
                    A GCash or bank transfer screenshot is enough.
                  </p>
                )}
                <SubmittedReceipts
                  receipts={receipts}
                  canRemove={paid !== true}
                  onRemove={(r) => { void deleteReceipt(r) }}
                />
                {receiptButton}
                {receiptCount}
              </PayStep>

              <PayStep n={4} state={paymentState === 'submitted' ? 'on' : 'off'} title="Please wait while the admin confirms it" last>
                {/* The wait only starts once a receipt exists, which is also the
                    only moment the duration is worth stating. */}
                {paymentState === 'submitted' && (
                  <p className="text-small text-muted-foreground">
                    Nothing more to do — the admin checks your receipt, then marks it paid.
                    This usually takes a few hours, and can take up to a day.
                  </p>
                )}
              </PayStep>
            </div>
          </div>
        </div>
      )}

      {isRegistered && showPaymentInfo && (
        <ReceiptUploadDialog
          open={uploadOpen}
          onOpenChange={setUploadOpen}
          onSubmit={uploadReceipt}
          isUploading={isUploading}
          currentCount={activeReceiptCount}
        />
      )}

      {/* Registration panel for a player who is not registered yet. A registered player sees
          "You're registered" as step 1 of the Before-games list instead. */}
      {sessionStatus === 'registration_open' && !isRegistered && (() => {
        const opensLater = registrationOpensAt && new Date(registrationOpensAt) > new Date()
        const opensLabel = opensLater
          ? new Date(registrationOpensAt!).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }) +
            ' · ' + new Date(registrationOpensAt!).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : null
        const primaryButton = 'min-h-11 w-full rounded-lg bg-primary text-body font-semibold text-primary-foreground transition-[opacity,transform] duration-150 ease-out-quint active:scale-[0.97] motion-reduce:transform-none disabled:opacity-50'
        return (
          <div className="mx-auto max-w-sm space-y-3 border-b border-border px-5 py-4 sm:max-w-md md:max-w-lg">
            {sessionNotes && <SessionRules notes={sessionNotes} />}
            {opensLater ? (
              <div className="flex min-h-11 w-full items-center justify-center rounded-lg bg-muted text-body font-semibold text-muted-foreground">
                Opens at {opensLabel}
              </div>
            ) : waitlistPlace(waitlist.entries, playerId) !== null ? (
              <>
                <div className="flex items-center gap-3">
                  <span className="text-display font-[650] leading-none tabular-nums text-gold-ink" aria-hidden="true">
                    #{waitlistPlace(waitlist.entries, playerId)}
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-body">You are on the waitlist.</p>
                    <p className="text-small text-muted-foreground">If a spot opens, the admin picks who moves in.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLeaveWaitlist}
                  disabled={isJoiningWaitlist}
                  className="min-h-11 text-small font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
                >
                  Leave waitlist
                </button>
              </>
            ) : !waitlist.isLoading && !waitlist.error && mustJoinWaitlist(waitlist.registeredCount, waitlist.maxPlayers, waitlist.entries.length) ? (
              <>
                <p className="text-body">
                  {waitlist.isFull
                    ? <>All <b className="font-semibold">{waitlist.maxPlayers} spots</b> are taken.{waitlist.entries.length > 0 && ` ${waitlistSentence(waitlist.entries.length)}`}</>
                    : <>{waitlistSentence(waitlist.entries.length)} The admin picks who moves in to the open spot.</>}
                </p>
                <button onClick={onJoinWaitlist} disabled={isJoiningWaitlist} className={primaryButton}>
                  {isJoiningWaitlist ? 'Joining…' : 'Join waitlist'}
                </button>
              </>
            ) : (
              <>
                {waitlist.error && (
                  <p role="alert" className="text-small text-destructive">Could not check the waitlist. Reload the page to try again.</p>
                )}
                <button onClick={onRegister} disabled={isRegistering || waitlist.isLoading} className={primaryButton}>
                  {isRegistering ? 'Registering…' : 'Register for this session'}
                </button>
              </>
            )}
          </div>
        )
      })()}

      {!isLoading && (playingMatch || (nextUpMatch && nextUpMatch.gameNumber <= 2)) && (
        <TurnBanner playing={!!playingMatch} courtNumber={playingMatch?.courtNumber ?? null} />
      )}

      {/*
        Scheduled means the admin has locked matches; anything earlier has none
        to show. Showing the court strip in registration_closed rendered one
        empty "No match on this court" card per court for a schedule that did
        not exist yet — the Before-games list replaces both that and the
        "no games" text below with one explanation.
      */}
      {!isLoading && !openPlay && resolvedId && SCHEDULED_STATUSES.has(sessionStatus ?? '') && (
        <div className="mx-auto max-w-sm px-4 pt-4 sm:max-w-md md:max-w-lg">
          <PlayerCourtTabs courts={courts} isLoading={courtsLoading} />
        </div>
      )}

      {beforeGames ? (
        <div className="mx-auto max-w-sm pb-6 sm:max-w-md md:max-w-lg">
          <BeforeGamesChecklist
            steps={beforeGamesSteps({
              registered: isRegistered,
              paymentState,
              registrationClosed: sessionStatus != null && sessionStatus !== 'setup' && sessionStatus !== 'registration_open',
              startsLabel,
              openPlay,
            })}
            paymentAction={paymentAction}
          />
        </div>
      ) : (
        <div className="mx-auto max-w-sm px-4 py-4 sm:max-w-md md:max-w-lg">
          {!openPlay && SCHEDULED_STATUSES.has(sessionStatus ?? '') && (
            <SessionProgress
              sessionPlayed={sessionMatchPlayed}
              sessionTotal={sessionMatchTotal}
              yourPlayed={matches.filter((m) => m.status === 'complete').length}
              yourTotal={matches.length}
            />
          )}

          {isLoading ? (
            <div className="space-y-2" aria-hidden="true">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-[86px] rounded-lg bg-muted animate-pulse" />
              ))}
            </div>
          ) : loadFailed && matches.length === 0 ? (
            <p role="alert" className="py-6 text-center text-body text-muted-foreground">
              Couldn&apos;t load your games. Retrying…
            </p>
          ) : matches.length === 0 ? (
            <p className="py-6 text-center text-body text-muted-foreground">
              {openPlay ? 'This session has no match schedule.' : 'You have no games in this session.'}
            </p>
          ) : (
            <>
              {matches.some((m) => m.status !== 'playing') && (
                <h2 className="pb-2 pt-4 text-small font-semibold text-muted-foreground">Your games</h2>
              )}
              {matches.map((m, i) => (
                // Your live game is already a full card in the court strip above,
                // so rendering it again here just duplicates a court.
                m.status === 'playing' ? null : (
                  <PersonalGameCard
                    key={m.id}
                    match={m}
                    you={playerDisplayName}
                    yourAvatarUrl={playerAvatarUrl}
                    isNextUp={i === firstQueuedIndex}
                    promote={!playingMatch && i === firstQueuedIndex}
                  />
                )
              ))}
            </>
          )}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Leaderboard tab
// ---------------------------------------------------------------------------
function LeaderboardTab({ sessionId, session }: { sessionId: string; session: { name: string; date: string } | null }) {
  const { role } = useAuth()
  // Admins and moderators run the night and post it to the group chat, so they get the share button.
  const canShare = role === 'admin' || role === 'moderator'
  const [entries, setEntries] = useState<LeaderboardEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const load = useCallback(async () => {
    setIsLoading(true)
    try {
      setEntries(await fetchLeaderboard(sessionId))
    } finally {
      setIsLoading(false)
    }
  }, [sessionId])

  useEffect(() => { load() }, [load])

  // Once per burst (a split result inserts two rows), and not resubscribed when
  // `load` changes identity. match_results has no session_id to filter on.
  const loadRef = useRef(load)
  loadRef.current = load
  useEffect(() => {
    const reload = createCoalescedRunner(() => loadRef.current(), () => coalesceDelay())
    const stopListening = listenLive(sessionTopic(sessionId), (message) => {
      if (message.table === 'match_results') reload.schedule()
    })
    return () => {
      reload.cancel()
      stopListening()
    }
  }, [sessionId])

  if (isLoading) {
    return (
      <div className="mx-auto mt-4 max-w-sm divide-y divide-border border-y border-border sm:max-w-md md:max-w-lg" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 px-5 py-3">
            <div className="h-7 w-7 rounded-full bg-muted animate-pulse" />
            <div className="h-4 flex-1 rounded bg-muted animate-pulse" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-sm px-4 pb-10 sm:max-w-md md:max-w-lg">
      {entries.length === 0 ? (
        <NoResultsYet />
      ) : (
        <>
          <div className="flex min-h-11 items-center justify-between gap-3 py-1.5">
            <p className="text-small text-muted-foreground">Ranked by win rate this session</p>
            {canShare && session && <ShareLeaderboardDialog session={session} entries={entries} />}
          </div>
          <RankedBoard
            entries={entries}
            tiedNoun="players"
            keyOf={(entry) => entry.playerId}
            renderRow={(entry, variant) => <PlayerRowBody entry={entry} variant={variant} />}
          />
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------
type Tab = 'schedule' | 'allmatches' | 'leaderboard'

const TAB_LABELS: Record<Tab, string> = {
  schedule: 'My Games',
  allmatches: 'All Games',
  leaderboard: 'Leaderboard',
}

export function SessionPlayerDetailView() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const { user, isLoading: authLoading } = useAuth()
  const [tab, setTab] = useState<Tab>('schedule')
  const [nameSlug, setNameSlug] = useState<string | null>(null)
  const [slugLoading, setSlugLoading] = useState(true)
  const [slugError, setSlugError] = useState<string | null>(null)

  const [isRegistered, setIsRegistered] = useState(false)
  const [isRegistering, setIsRegistering] = useState(false)
  const [paid, setPaid] = useState<boolean | null>(null)
  const [exempt, setExempt] = useState<boolean | null>(null)
  const [sessionStatus, setSessionStatus] = useState<string | null>(null)
  const [sessionPrice, setSessionPrice] = useState<number | null>(null)
  const [sessionCourtCount, setSessionCourtCount] = useState<number | null>(null)
  const [sessionNotes, setSessionNotes] = useState<string | null>(null)
  const [openPlay, setOpenPlay] = useState(false)
  const [sessionInfo, setSessionInfo] = useState<{ name: string; date: string } | null>(null)
  const [registrationOpensAt, setRegistrationOpensAt] = useState<string | null>(null)
  const [isJoiningWaitlist, setIsJoiningWaitlist] = useState(false)
  // Roster size, limit and waitlist (migration 108). Only an open session takes sign-ups.
  const waitlist = useSessionWaitlist(sessionId, !!user && sessionStatus === 'registration_open')

  // Waits for auth: AuthContext ensures the profile exists inside its loading
  // window, so reading earlier could miss a row that is about to be created.
  useEffect(() => {
    if (authLoading) return
    if (!user) { setSlugLoading(false); return }
    supabase.from('profiles').select('name_slug').eq('id', user.id).maybeSingle().then(({ data, error }) => {
      setSlugError(error ? error.message : null)
      setNameSlug((data as { name_slug: string | null } | null)?.name_slug ?? null)
      setSlugLoading(false)
    })
  }, [user, authLoading])

  // Fetch registration status + session info
  useEffect(() => {
    if (!sessionId || !user) return
    // A session whose scheduled opening time has passed opens before we read its status (D1).
    openDueRegistrations().then(() => Promise.all([
      supabase.from('sessions').select('status, price, court_count, session_notes, open_play, registration_opens_at, name, date').eq('id', sessionId).maybeSingle(),
      // Own paid/exempt status via my_registrations (not readable as columns since migration 101).
      supabase.rpc('my_registrations', { p_session_id: sessionId }),
    ])).then(([sessionRes, regRes]) => {
      const s = sessionRes.data as { status: string; price: number | null; court_count: number | null; session_notes: string | null; open_play: boolean; registration_opens_at: string | null; name: string; date: string } | null
      const r = regRes.data?.[0] ?? null
      setSessionStatus(s?.status ?? null)
      setSessionPrice(s?.price ?? null)
      setSessionCourtCount(s?.court_count ?? null)
      setSessionNotes(s?.session_notes ?? null)
      setOpenPlay(s?.open_play ?? false)
      setSessionInfo(s ? { name: s.name, date: s.date } : null)
      setRegistrationOpensAt(s?.registration_opens_at ?? null)
      setIsRegistered(r != null)
      setPaid(r?.paid ?? null)
      setExempt(r?.payment_exempt ?? null)
    })
  }, [sessionId, user])

  // When an admin confirms payment, the player's card should follow without a
  // manual reload. The player's private user:<id> topic carries their own
  // registration changes (migration 089).
  useEffect(() => {
    if (!sessionId || !user) return
    return listenLive(userTopic(user.id), (message) => {
      if (message.table !== 'session_registrations' || message.session_id !== sessionId) return
      supabase
        .rpc('my_registrations', { p_session_id: sessionId })
        .then(({ data }) => {
          const r = data?.[0] ?? null
          setIsRegistered(r != null)
          setPaid(r?.paid ?? null)
          setExempt(r?.payment_exempt ?? null)
        })
    })
  }, [sessionId, user])

  async function handleRegister() {
    if (!sessionId || !user || isRegistering) return
    setIsRegistering(true)
    // Read the row back so the exemption, set server-side by the 082 trigger, is known at once — otherwise an
    // exempt player flashes the payment card until the realtime refetch lands. Paid/exempt are not readable as
    // columns since migration 101, so the read-back goes through my_registrations, not the insert's RETURNING.
    const { error } = await supabase
      .from('session_registrations')
      .insert({ session_id: sessionId, player_id: user.id })
    const inserted = error ? null : (await supabase.rpc('my_registrations', { p_session_id: sessionId })).data?.[0] ?? null
    if (error) {
      if (error.message.includes('session_full')) {
        // The banner now offers "Join waitlist" in place of "Register".
        toast.error('Session is full. You can join the waitlist.')
        void waitlist.reload()
      } else if (error.code === '42501' || error.message.toLowerCase().includes('violates row-level security')) {
        toast.error('Registration is not open yet.')
      } else {
        toast.error(error.message)
      }
    } else {
      const row = inserted
      setIsRegistered(true)
      setPaid(row?.paid ?? false)
      setExempt(row?.payment_exempt ?? false)
    }
    setIsRegistering(false)
  }

  async function handleJoinWaitlist() {
    if (!sessionId || !user || isJoiningWaitlist) return
    setIsJoiningWaitlist(true)
    const result = await joinWaitlist(sessionId)
    if (result.error !== null) {
      if (result.kind === 'not_full') toast.error('A spot is open. Tap Register for this session.')
      else if (result.kind === 'already_registered') toast.error('You are already registered for this session.')
      else if (result.kind === 'registration_not_open') toast.error('Registration is not open for this session.')
      else toast.error(result.error)
    }
    await waitlist.reload()
    setIsJoiningWaitlist(false)
  }

  async function handleLeaveWaitlist() {
    if (!sessionId || !user || isJoiningWaitlist) return
    setIsJoiningWaitlist(true)
    const error = await leaveWaitlist(sessionId, user.id)
    if (error) toast.error(error)
    await waitlist.reload()
    setIsJoiningWaitlist(false)
  }

  return (
    <div className="min-h-dvh text-foreground">
      {/* Tab bar. Open play has no games and no leaderboard, so it has no tabs. */}
      {!openPlay && <div className="flex justify-center items-center px-4 border-b border-border pixel:border-b-0 pixel:pt-3">
        <div className="px-tabs flex gap-6 pixel:w-full pixel:max-w-lg" role="tablist" aria-label="Session sections">
          {(['schedule', 'allmatches', 'leaderboard'] as Tab[]).map((t) => (
            <button
              key={t}
              role="tab"
              id={`tab-${t}`}
              aria-selected={tab === t}
              aria-controls={`tabpanel-${t}`}
              onClick={() => setTab(t)}
              className={`relative min-h-11 py-3 text-body font-[550] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                tab === t
                  ? 'text-primary-ink shadow-[inset_0_-2px_0_var(--primary-ink)]'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {TAB_LABELS[t]}
            </button>
          ))}
        </div>
      </div>}

      {/* Tab content */}
      {(openPlay || tab === 'schedule') && (
        <div {...(openPlay ? {} : { role: 'tabpanel', id: 'tabpanel-schedule', 'aria-labelledby': 'tab-schedule' })}>
          {slugLoading ? (
            <div className="max-w-sm sm:max-w-md md:max-w-lg mx-auto px-4 pt-6 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-14 rounded-lg bg-muted animate-pulse" />
              ))}
            </div>
          ) : nameSlug && sessionId ? (
            <ScheduleTab
              nameSlug={nameSlug}
              sessionId={sessionId}
              playerId={user?.id}
              sessionStatus={sessionStatus}
              isRegistered={isRegistered}
              isRegistering={isRegistering}
              paid={paid}
              exempt={exempt}
              sessionPrice={sessionPrice}
              sessionCourtCount={sessionCourtCount}
              sessionNotes={sessionNotes}
              openPlay={openPlay}
              registrationOpensAt={registrationOpensAt}
              onRegister={handleRegister}
              waitlist={waitlist}
              isJoiningWaitlist={isJoiningWaitlist}
              onJoinWaitlist={handleJoinWaitlist}
              onLeaveWaitlist={handleLeaveWaitlist}
            />
          ) : slugError ? (
            <div className="h-48 flex flex-col items-center justify-center gap-1 px-6 text-center">
              <p className="text-body font-medium">Couldn&apos;t load your player profile.</p>
              <p className="text-small text-muted-foreground">{slugError} — refresh the page to try again.</p>
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center">
              <p className="text-body text-muted-foreground">No schedule found for your account.</p>
            </div>
          )}
        </div>
      )}

      {!openPlay && tab === 'allmatches' && sessionId && (
        <div role="tabpanel" id="tabpanel-allmatches" aria-labelledby="tab-allmatches">
          <AllMatchesView sessionId={sessionId} embedded />
        </div>
      )}

      {!openPlay && tab === 'leaderboard' && sessionId && (
        <div role="tabpanel" id="tabpanel-leaderboard" aria-labelledby="tab-leaderboard">
          <LeaderboardTab sessionId={sessionId} session={sessionInfo} />
        </div>
      )}
    </div>
  )
}

export default SessionPlayerDetailView

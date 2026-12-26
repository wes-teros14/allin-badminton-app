import { useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { ChevronDown } from '@/components/icons'
import { toast } from 'sonner'
import { useRoster } from '@/hooks/useRoster'
import { useSessionWaitlist } from '@/hooks/useSessionWaitlist'
import { moveIn } from '@/lib/waitlist'
import { joinedLabel, rosterSpotLabel, spotsOpen, waitlistErrorText } from '@/lib/waitlistRules'
import { useAuth } from '@/hooks/useAuth'
import { formatDisplayName } from '@/lib/formatDisplayName'
import { playersWithStaleLevel } from '@/lib/rosterLevels'
import { derivePaymentState, PAYMENT_STATE_LABEL, type PaymentState } from '@/lib/paymentState'
import { ReceiptViewerDialog } from '@/components/ReceiptViewerDialog'

function SearchInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="text"
      placeholder="Search players…"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="mb-2 h-11 w-full rounded-md border border-input bg-background px-3 text-body placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
    />
  )
}

const panel = 'overflow-hidden rounded-box border border-border bg-card'

const STATE_TONE: Record<'submitted' | 'exempt', string> = {
  submitted: 'text-gold-ink',
  exempt: 'text-muted-foreground',
}

/** The header row that opens and closes a panel: label on the left, chevron on the right. */
function PanelToggle({ open, onToggle, children }: { open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-2 text-left text-body font-semibold"
    >
      {children}
      <ChevronDown
        className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out-quint ${open ? 'rotate-180' : ''}`}
        aria-hidden="true"
      />
    </button>
  )
}

const CASH = 'Cash'
const startsWithCash = (note: string) => /^cash\b/i.test(note.trim())

/**
 * The one-tap "Cash" chip on a Payment Status row. Cash is the usual note, so it is a toggle for the note
 * "Cash" itself. It never wipes a longer note: on a note like "cash, owes 50" a tap opens the editor
 * instead, and on a note that does not start with cash it adds "Cash, " in front.
 */
function CashChip({ note, onSave, onEdit }: { note: string; onSave: (note: string) => void; onEdit: () => void }) {
  const on = startsWithCash(note)
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => {
        if (on) { if (note.trim().toLowerCase() === CASH.toLowerCase()) onSave(''); else onEdit() }
        else onSave(note.trim() === '' ? CASH : `${CASH}, ${note.trim()}`)
      }}
      className={`inline-flex min-h-9 touch:min-h-11 shrink-0 items-center rounded-md border px-2.5 text-small transition-colors ${
        on ? 'border-gold-ink font-semibold text-gold-ink' : 'border-border text-muted-foreground hover:bg-muted'
      }`}
    >
      Cash
    </button>
  )
}

/**
 * The staff-only free text under a Payment Status row ("owes 50"). Shows as a line, or "+ Note" when
 * empty; tapping opens a field that saves on blur or Enter, and a blank field removes the note. A note
 * that is only "Cash" is already shown by the chip, so the link offers "Add detail" instead of repeating it.
 */
function PaymentNoteLine({
  note, onSave, editing, setEditing,
}: { note: string; onSave: (note: string) => void; editing: boolean; setEditing: (v: boolean) => void }) {
  if (editing) {
    return (
      <input
        autoFocus
        type="text"
        defaultValue={note}
        maxLength={200}
        placeholder="Note, e.g. owes 50"
        aria-label="Payment note"
        onBlur={(e) => { setEditing(false); if (e.target.value.trim() !== note) onSave(e.target.value) }}
        onKeyDown={(e) => {
          // An IME (Chinese, Japanese, Korean) uses Enter to confirm a character; do not save then.
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur()
        }}
        className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-body text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
      />
    )
  }
  const cashOnly = note.trim().toLowerCase() === CASH.toLowerCase()
  const linkClass = 'inline-flex min-h-9 touch:min-h-11 touch:min-w-11 items-center text-small text-muted-foreground underline underline-offset-4 hover:text-foreground'
  if (note && !cashOnly) {
    return (
      <div className="mt-1 flex items-baseline gap-2 text-small text-primary-ink">
        <span className="min-w-0 break-words">{note}</span>
        <button type="button" onClick={() => setEditing(true)} className={`${linkClass} shrink-0`}>edit</button>
      </div>
    )
  }
  return (
    <button type="button" onClick={() => setEditing(true)} className={linkClass}>
      {cashOnly ? 'Add detail' : '+ Note'}
    </button>
  )
}

interface Props {
  sessionId: string
  editable?: boolean
  paymentOnly?: boolean
  onRosterChange?: () => void
}

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

export function RosterPanel({ sessionId, editable = false, paymentOnly = false, onRosterChange }: Props) {
  const { players, unregisteredPlayers, isLoading, refresh: refreshRoster, addPlayer, removePlayer, updateSessionOverride, resetLevelsToProfile, updatePaid, updatePaymentNote, receiptsFor, dismissReceipt } =
    useRoster(sessionId, onRosterChange)
  const { role } = useAuth()
  // The waitlist shows under the roster rows; the payment-only panel has none.
  const waitlist = useSessionWaitlist(sessionId, !paymentOnly)
  const [movingInId, setMovingInId] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [pendingRemove, setPendingRemove] = useState<string | null>(null)
  const [addSearch, setAddSearch] = useState('')
  const [viewingPlayerId, setViewingPlayerId] = useState<string | null>(null)
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null)
  const removeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [confirmingReset, setConfirmingReset] = useState(false)
  const [flashedIds, setFlashedIds] = useState<Set<string>>(new Set())
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Defence in depth. RLS is the real enforcement — a moderator's SELECT on
  // session_receipts returns nothing and their createSignedUrl is refused —
  // but AdminRoute (src/App.tsx:28) admits moderators to /finance, so without
  // this they would see a permanently empty, broken-looking receipt column.
  const canViewReceipts = role === 'admin'

  function handleRemoveClick(registrationId: string) {
    if (pendingRemove !== registrationId) {
      if (removeTimerRef.current) clearTimeout(removeTimerRef.current)
      setPendingRemove(registrationId)
      removeTimerRef.current = setTimeout(() => setPendingRemove(null), 3000)
    } else {
      if (removeTimerRef.current) clearTimeout(removeTimerRef.current)
      setPendingRemove(null)
      removePlayer(registrationId)
    }
  }

  async function handleMoveIn(waitlistId: string, name: string) {
    if (movingInId) return
    setMovingInId(waitlistId)
    const error = await moveIn(waitlistId)
    if (error) toast.error(waitlistErrorText(error))
    else toast.success(`${name} is on the roster. Tell them in the group chat.`)
    await Promise.all([refreshRoster(), waitlist.reload()])
    if (!error) onRosterChange?.()
    setMovingInId(null)
  }

  // Same two-tap pattern as Lock Schedule and the per-row remove.
  async function handleResetLevelsClick() {
    if (!confirmingReset) {
      setConfirmingReset(true)
      resetTimerRef.current = setTimeout(() => setConfirmingReset(false), 5000)
      return
    }
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
    setConfirmingReset(false)
    const ids = await resetLevelsToProfile()
    if (ids.length === 0) return
    setFlashedIds(new Set(ids))
    setTimeout(() => setFlashedIds(new Set()), 1500)
    toast.success(`Reset ${ids.length} ${ids.length === 1 ? 'level' : 'levels'} to their /players values`)
  }

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading roster…</div>

  if (paymentOnly) {
    // Derived, never stored — `paid` stays the sole input to revenue.
    const states = players.map((p) => derivePaymentState({ paid: p.paid, activeReceiptCount: p.activeReceiptCount, exempt: p.paymentExempt }))
    const paidCount = states.filter((s) => s === 'paid').length
    const submittedCount = states.filter((s) => s === 'submitted').length
    const unpaidCount = states.filter((s) => s === 'unpaid').length
    const exemptCount = states.filter((s) => s === 'exempt').length

    // Awaiting first — those are the rows that need a decision. Sort is stable,
    // so players keep their roster order within each group.
    // Exempt last: nothing to decide, managed on Settings instead.
    const ORDER: Record<PaymentState, number> = { submitted: 0, paid: 1, unpaid: 2, exempt: 3 }
    const rows = players
      .map((player, i) => ({ player, state: states[i] }))
      .sort((a, b) => ORDER[a.state] - ORDER[b.state])

    const viewingPlayer = viewingPlayerId ? players.find((p) => p.playerId === viewingPlayerId) ?? null : null

    return (
      <section className={panel}>
        <PanelToggle open={open} onToggle={() => setOpen((v) => !v)}>
          <span>
            Payment Status — {paidCount} paid · {submittedCount} awaiting · {unpaidCount} unpaid
            {exemptCount > 0 && ` · ${exemptCount} no fee`}
          </span>
        </PanelToggle>
        {open && (
          <div className="border-t border-border">
            {players.length === 0 ? (
              <p className="px-4 py-3 text-body text-muted-foreground">No players registered.</p>
            ) : (
              <ul className="divide-y divide-border">
                {rows.map(({ player, state }) => {
                  return (
                    <li key={player.registrationId} className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-body font-medium">{formatDisplayName(player.nickname, player.nameSlug)}</span>
                          {/* Paid and Unpaid already show on the switch; only the states it cannot show get a word. */}
                          {(state === 'submitted' || state === 'exempt') && (
                            <span className={`block text-small font-semibold ${STATE_TONE[state]}`}>{PAYMENT_STATE_LABEL[state]}</span>
                          )}
                        </span>
                        {state !== 'exempt' && (
                          <div className="flex h-11 touch:h-[46px] shrink-0 overflow-hidden rounded-md border border-border text-small font-semibold">
                            <button
                              onClick={() => updatePaid(player.registrationId, false)}
                              className={`px-3 transition-colors ${
                                player.paid ? 'bg-background text-muted-foreground hover:bg-muted' : 'bg-destructive-fill text-white'
                              }`}
                            >
                              Unpaid
                            </button>
                            {/* Explicit confirm — the ONLY way to reach green (FR-018) */}
                            <button
                              onClick={() => updatePaid(player.registrationId, true)}
                              className={`border-l border-border px-3 transition-colors ${
                                player.paid ? 'bg-foreground text-background' : 'bg-background text-muted-foreground hover:bg-muted'
                              }`}
                            >
                              {player.paid ? 'Paid' : 'Confirm'}
                            </button>
                          </div>
                        )}
                      </div>

                      {/* No switch for an exempt player: nothing to confirm. They leave the list on Settings, not here. */}
                      {state !== 'exempt' && (
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <CashChip
                            note={player.paymentNote}
                            onSave={(note) => { void updatePaymentNote(player.registrationId, note) }}
                            onEdit={() => setEditingNoteId(player.registrationId)}
                          />
                          {/* Per-player receipt link (FR-022) */}
                          {canViewReceipts && (
                            player.totalReceiptCount > 0 ? (
                              <button
                                onClick={() => setViewingPlayerId(player.playerId)}
                                className="inline-flex min-h-9 touch:min-h-11 shrink-0 items-center text-small font-semibold text-primary-ink underline decoration-primary-ink/40 underline-offset-4"
                              >
                                {player.totalReceiptCount} receipt{player.totalReceiptCount === 1 ? '' : 's'}
                              </button>
                            ) : (
                              <span className="shrink-0 text-small text-muted-foreground">no receipt</span>
                            )
                          )}
                          {/* Staff-only note (migration 096). Under the controls, never inside them. */}
                          <PaymentNoteLine
                            note={player.paymentNote}
                            onSave={(note) => { void updatePaymentNote(player.registrationId, note) }}
                            editing={editingNoteId === player.registrationId}
                            setEditing={(v) => setEditingNoteId(v ? player.registrationId : null)}
                          />
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}

        {canViewReceipts && viewingPlayer && (
          <ReceiptViewerDialog
            open
            onOpenChange={(next) => { if (!next) setViewingPlayerId(null) }}
            playerName={formatDisplayName(viewingPlayer.nickname, viewingPlayer.nameSlug)}
            receipts={receiptsFor(viewingPlayer.playerId)}
            onDismiss={(receiptId) => { void dismissReceipt(receiptId) }}
          />
        )}
      </section>
    )
  }

  const maleCount = players.filter((p) => p.gender === 'M').length
  const femaleCount = players.filter((p) => p.gender === 'F').length
  const staleLevelCount = playersWithStaleLevel(players).length

  return (
    <section className={panel}>
      <PanelToggle open={open} onToggle={() => setOpen((v) => !v)}>
        <span>Roster ({players.length}) · {maleCount} M · {femaleCount} F</span>
      </PanelToggle>
      {open && <div className="border-t border-border">
        {editable && (
          <div className="flex justify-end px-4 pt-2">
            <Button
              variant="secondary"
              className="h-11 px-3 text-small"
              disabled={staleLevelCount === 0 && !confirmingReset}
              title="Clear this session's level overrides so every row uses the level set on /players"
              onClick={() => { void handleResetLevelsClick() }}
            >
              {confirmingReset ? `Confirm? (${staleLevelCount})` : 'Use profile levels'}
            </Button>
          </div>
        )}
        {players.length === 0 ? (
          <p className="px-4 py-3 text-body text-muted-foreground">No players registered yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {players.map((player) => (
              <li key={player.registrationId} className="flex min-h-[52px] items-center gap-2 py-1 pl-4 pr-2 text-body">
                <span className="min-w-0 flex-1 break-words font-medium">{formatDisplayName(player.nickname, player.nameSlug)}</span>

                {!editable && player.gender && (
                  <span className="shrink-0 text-small text-muted-foreground">{player.gender}</span>
                )}
                {!editable && player.level && (
                  <span className="shrink-0 text-small tabular-nums text-muted-foreground">L{player.level}</span>
                )}

                {editable && (
                  <>
                    <div className="flex h-11 touch:h-[46px] shrink-0 overflow-hidden rounded-md border border-border text-small font-semibold">
                      {(['M', 'F'] as const).map((g) => (
                        <button
                          key={g}
                          aria-pressed={player.gender === g}
                          onClick={() => updateSessionOverride(player.registrationId, g, player.level)}
                          className={`w-9 touch:w-11 transition-colors ${
                            player.gender === g
                              ? 'bg-foreground text-background'
                              : 'bg-background text-muted-foreground hover:bg-muted'
                          }`}
                        >
                          {g}
                        </button>
                      ))}
                    </div>

                    <select
                      value={player.level ?? ''}
                      aria-label={`Level for ${formatDisplayName(player.nickname, player.nameSlug)}`}
                      onChange={(e) => updateSessionOverride(player.registrationId, player.gender, e.target.value ? +e.target.value : null)}
                      className={`h-11 w-14 shrink-0 rounded-md border bg-background px-1.5 text-body tabular-nums text-foreground transition-colors ${
                        flashedIds.has(player.registrationId) ? 'border-court2 ring-1 ring-court2' : 'border-input'
                      }`}
                    >
                      <option value="">—</option>
                      {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>

                  </>
                )}

                <button
                  onClick={() => handleRemoveClick(player.registrationId)}
                  title={`Remove ${formatDisplayName(player.nickname, player.nameSlug)}`}
                  className={`h-11 min-w-11 shrink-0 rounded-md px-2 text-small font-semibold transition-colors ${
                    pendingRemove === player.registrationId
                      ? 'bg-destructive-fill text-white'
                      : 'text-destructive hover:bg-destructive/10'
                  }`}
                >
                  {pendingRemove === player.registrationId ? 'Sure?' : '✕'}
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* Waitlist (migration 108): join order; the admin picks who moves in and may skip the order. */}
        {waitlist.error ? (
          <p role="alert" className="border-t border-border px-4 py-3 text-small text-destructive">
            Could not load the waitlist: {waitlist.error}
          </p>
        ) : waitlist.entries.length > 0 && (() => {
          const spots = spotsOpen(players.length, waitlist.maxPlayers)
          const canMoveIn = role === 'admin' && (spots === null || spots > 0)
          return (
            <div className="border-t border-border">
              <div className="flex items-baseline justify-between gap-2 px-4 pb-1 pt-3">
                <h3 className="text-small font-semibold text-muted-foreground">Waitlist ({waitlist.entries.length})</h3>
                <span className="text-small text-muted-foreground">{rosterSpotLabel(players.length, waitlist.maxPlayers)}</span>
              </div>
              <ul className="divide-y divide-border">
                {waitlist.entries.map((entry, index) => (
                  <li key={entry.id} className="flex min-h-[52px] items-center gap-2.5 py-1 pl-4 pr-2 text-body">
                    <span className="w-5 text-small tabular-nums text-muted-foreground">{index + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-medium">{entry.name}</span>
                      <span className="block text-cap text-muted-foreground">{joinedLabel(entry.joinedAt)}</span>
                    </span>
                    {role === 'admin' && (
                      <Button
                        className="h-11 px-3.5 text-small font-semibold"
                        disabled={!canMoveIn || movingInId !== null}
                        onClick={() => { void handleMoveIn(entry.id, entry.name) }}
                      >
                        {movingInId === entry.id ? 'Moving in…' : 'Move in'}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )
        })()}

        {/* Add Player section */}
        {unregisteredPlayers.length > 0 && (
          <div className="border-t border-border">
            <button
              aria-expanded={addOpen}
              className="flex min-h-11 w-full items-center justify-between px-4 text-body font-medium text-muted-foreground transition-colors hover:text-foreground"
              onClick={() => setAddOpen((v) => !v)}
            >
              <span>Add player ({unregisteredPlayers.length})</span>
              <ChevronDown
                className={`size-4 transition-transform duration-200 ease-out-quint ${addOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            {addOpen && (
              <div className="px-4 pb-3">
                <SearchInput value={addSearch} onChange={setAddSearch} />
                <ul className="max-h-60 divide-y divide-border overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border">
                  {unregisteredPlayers.filter((p) => {
                    const name = formatDisplayName(p.nickname, p.nameSlug).toLowerCase()
                    return name.includes(addSearch.toLowerCase())
                  }).map((player) => (
                    <li key={player.id} className="flex items-center justify-between text-body">
                      <span className="min-w-0 break-words">{formatDisplayName(player.nickname, player.nameSlug)}</span>
                      <Button variant="ghost" className="h-11 px-3 text-body text-primary-ink" onClick={() => addPlayer(player.id)}>Add</Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>}
    </section>
  )
}

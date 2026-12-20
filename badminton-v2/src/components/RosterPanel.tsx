import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
      className="w-full text-xs rounded border border-input bg-background px-2 py-1 mb-2 focus:outline-none focus:ring-1 focus:ring-ring"
    />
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
      className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
        on ? 'border-amber-500 bg-amber-500/20 font-semibold text-amber-200' : 'border-border text-muted-foreground hover:bg-muted'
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
        className="mt-2 w-full rounded border border-input bg-background px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
      />
    )
  }
  const cashOnly = note.trim().toLowerCase() === CASH.toLowerCase()
  const linkClass = 'text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground'
  if (note && !cashOnly) {
    return (
      <div className="mt-1 flex items-baseline gap-2 pl-4 text-xs text-primary-ink">
        <span className="min-w-0 break-words">{note}</span>
        <button type="button" onClick={() => setEditing(true)} className={`${linkClass} shrink-0`}>edit</button>
      </div>
    )
  }
  return (
    <button type="button" onClick={() => setEditing(true)} className={`mt-1 ml-4 ${linkClass}`}>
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
      <Card>
        <CardHeader className="cursor-pointer select-none" onClick={() => setOpen((v) => !v)}>
          <CardTitle className="flex items-center justify-between text-sm font-semibold">
            <span>
              Payment Status — {paidCount} paid · {submittedCount} awaiting · {unpaidCount} unpaid
              {exemptCount > 0 && ` · ${exemptCount} no fee`}
            </span>
            <span className="text-muted-foreground">{open ? '▲' : '▼'}</span>
          </CardTitle>
        </CardHeader>
        {open && (
          <CardContent>
            {players.length === 0 ? (
              <p className="text-sm text-muted-foreground">No players registered.</p>
            ) : (
              <ul className="space-y-2">
                {rows.map(({ player, state }) => {
                  return (
                    <li key={player.registrationId} className="text-sm rounded-md border px-3 py-2">
                      <div className="flex items-center gap-2">
                      <span
                        aria-label={state}
                        title={PAYMENT_STATE_LABEL[state]}
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          state === 'paid' ? 'bg-green-600'
                          : state === 'submitted' ? 'bg-amber-500'
                          : state === 'exempt' ? 'bg-muted-foreground'
                          : 'bg-destructive'
                        }`}
                      />
                      <span className="flex-1 truncate font-medium">{formatDisplayName(player.nickname, player.nameSlug)}</span>

                      {state !== 'exempt' && (
                        <CashChip
                          note={player.paymentNote}
                          onSave={(note) => { void updatePaymentNote(player.registrationId, note) }}
                          onEdit={() => setEditingNoteId(player.registrationId)}
                        />
                      )}

                      {/* Per-player receipt link (FR-022) */}
                      {canViewReceipts && state !== 'exempt' && (
                        player.totalReceiptCount > 0 ? (
                          <button
                            onClick={() => setViewingPlayerId(player.playerId)}
                            className="shrink-0 text-xs font-semibold text-primary-ink underline decoration-primary-ink/40 underline-offset-4"
                          >
                            {player.totalReceiptCount} receipt{player.totalReceiptCount === 1 ? '' : 's'}
                          </button>
                        ) : (
                          <span className="text-xs text-muted-foreground shrink-0">no receipt</span>
                        )
                      )}

                      {state === 'exempt' ? (
                        // No switch: an exempt player has nothing to confirm. They leave the
                        // list on Settings, not here.
                        <span className="shrink-0 rounded border px-2 py-1 text-xs text-muted-foreground">No fee</span>
                      ) : (
                      <div className="flex rounded overflow-hidden border text-xs shrink-0">
                        <button
                          onClick={() => updatePaid(player.registrationId, false)}
                          className={`px-2 py-1 transition-colors ${
                            player.paid ? 'bg-background text-muted-foreground hover:bg-muted' : 'bg-destructive-fill text-white'
                          }`}
                        >
                          Unpaid
                        </button>
                        {/* Explicit confirm — the ONLY way to reach green (FR-018) */}
                        <button
                          onClick={() => updatePaid(player.registrationId, true)}
                          className={`px-2 py-1 transition-colors ${
                            player.paid ? 'bg-green-600 text-white' : 'bg-background text-muted-foreground hover:bg-muted'
                          }`}
                        >
                          {player.paid ? 'Paid' : 'Confirm'}
                        </button>
                      </div>
                      )}
                      </div>

                      {/* Staff-only note (migration 096). Under the controls, never inside them. */}
                      {state !== 'exempt' && (
                        <PaymentNoteLine
                          note={player.paymentNote}
                          onSave={(note) => { void updatePaymentNote(player.registrationId, note) }}
                          editing={editingNoteId === player.registrationId}
                          setEditing={(v) => setEditingNoteId(v ? player.registrationId : null)}
                        />
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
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
      </Card>
    )
  }

  const maleCount = players.filter((p) => p.gender === 'M').length
  const femaleCount = players.filter((p) => p.gender === 'F').length
  const staleLevelCount = playersWithStaleLevel(players).length

  return (
    <Card>
      <CardHeader className="cursor-pointer select-none" onClick={() => setOpen((v) => !v)}>
        <CardTitle className="flex items-center justify-between gap-2">
          <span>Roster ({players.length}), Male ({maleCount}), Female ({femaleCount})</span>
          <span className="flex items-center gap-2 shrink-0">
            {editable && open && (
              <Button
                size="sm"
                variant="outline"
                className="h-6 px-2 text-[11px]"
                disabled={staleLevelCount === 0 && !confirmingReset}
                title="Clear this session's level overrides so every row uses the level set on /players"
                onClick={(e) => { e.stopPropagation(); void handleResetLevelsClick() }}
              >
                {confirmingReset ? `Confirm? (${staleLevelCount})` : 'Use profile levels'}
              </Button>
            )}
            <span className="text-sm text-muted-foreground">{open ? '▲' : '▼'}</span>
          </span>
        </CardTitle>
      </CardHeader>
      {open && <CardContent className="pt-2 pb-3 px-3">
        {players.length === 0 ? (
          <p className="text-sm text-muted-foreground">No players registered yet.</p>
        ) : (
          <ul>
            {players.map((player) => (
              <li key={player.registrationId} className="flex items-center gap-2 text-xs border-b last:border-0 py-1">
                <span className="flex-1 truncate font-medium min-w-0">{formatDisplayName(player.nickname, player.nameSlug)}</span>

                {!editable && player.gender && (
                  <span className="text-muted-foreground shrink-0">{player.gender}</span>
                )}
                {!editable && player.level && (
                  <span className="text-muted-foreground shrink-0">L{player.level}</span>
                )}

                {editable && (
                  <>
                    <div className="flex rounded overflow-hidden border shrink-0">
                      {(['M', 'F'] as const).map((g) => (
                        <button
                          key={g}
                          onClick={() => updateSessionOverride(player.registrationId, g, player.level)}
                          className={`px-1.5 py-0.5 transition-colors ${
                            player.gender === g
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-background text-muted-foreground hover:bg-muted'
                          }`}
                        >
                          {g}
                        </button>
                      ))}
                    </div>

                    <select
                      value={player.level ?? ''}
                      onChange={(e) => updateSessionOverride(player.registrationId, player.gender, e.target.value ? +e.target.value : null)}
                      className={`h-6 rounded border bg-background text-foreground px-1 w-11 shrink-0 transition-colors ${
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
                  className={`shrink-0 px-1.5 py-0.5 rounded text-xs transition-colors ${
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
          <p role="alert" className="mt-4 border-t border-border pt-3 text-xs text-destructive">
            Could not load the waitlist: {waitlist.error}
          </p>
        ) : waitlist.entries.length > 0 && (() => {
          const spots = spotsOpen(players.length, waitlist.maxPlayers)
          const canMoveIn = role === 'admin' && (spots === null || spots > 0)
          return (
            <div className="mt-4 border-t border-border pt-3">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <b className="font-semibold">Waitlist ({waitlist.entries.length})</b>
                <span className="text-xs text-muted-foreground">{rosterSpotLabel(players.length, waitlist.maxPlayers)}</span>
              </div>
              <ul>
                {waitlist.entries.map((entry, index) => (
                  <li key={entry.id} className="flex items-center gap-2.5 border-b border-border py-1.5 text-sm last:border-0">
                    <span className="w-[18px] text-xs tabular-nums text-muted-foreground">{index + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{entry.name}</span>
                      <span className="block text-[11px] text-muted-foreground">{joinedLabel(entry.joinedAt)}</span>
                    </span>
                    {role === 'admin' && (
                      <Button
                        size="sm"
                        className="h-8 px-3 text-xs"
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
          <div className="mt-4 border-t border-border pt-3">
            <button
              className="flex items-center justify-between w-full text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              onClick={() => setAddOpen((v) => !v)}
            >
              <span>Add player ({unregisteredPlayers.length})</span>
              <span>{addOpen ? '▲' : '▼'}</span>
            </button>
            {addOpen && (
              <>
                <div className="mt-3">
                  <SearchInput value={addSearch} onChange={setAddSearch} />
                </div>
                <ul className="space-y-1 mt-1 max-h-48 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border">
                  {unregisteredPlayers.filter((p) => {
                    const name = formatDisplayName(p.nickname, p.nameSlug).toLowerCase()
                    return name.includes(addSearch.toLowerCase())
                  }).map((player) => (
                    <li key={player.id} className="flex items-center justify-between text-sm">
                      <span>{formatDisplayName(player.nickname, player.nameSlug)}</span>
                      <Button variant="ghost" size="sm" onClick={() => addPlayer(player.id)}>Add</Button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </CardContent>}
    </Card>
  )
}

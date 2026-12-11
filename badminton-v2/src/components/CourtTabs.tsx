import { useState, useEffect, type ReactNode } from 'react'
import { toast } from 'sonner'
import type { AdminCourtSlot, AdminMatchDisplay } from '@/hooks/useAdminSession'
import { useAdminActions } from '@/hooks/useAdminActions'
import { usePlayerList } from '@/hooks/usePlayerList'
import { supabase } from '@/lib/supabase'
import { defaultCourtLabel, findFirstOpenCourtNumber } from '@/lib/courts'
import { elapsedSecondsFromStartedAt } from '@/utils/matchTiming'
import type { SplitOutcome } from '@/lib/matchResults'
import { getEligibleSubstitutes } from '@/lib/substitutes'
import { SubsPanel } from '@/components/SubsPanel'
import { useSessionLevels } from '@/hooks/useSessionLevels'
import { useAuth } from '@/contexts/AuthContext'
import { validateMatchPlayers } from '@/lib/matchPlayers'
import { assignSlot, type MatchSlots, type SlotKey } from '@/lib/matchSlots'
import { renderPlayerOptions } from '@/components/playerOptions'

function formatElapsed(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

interface Props {
  courts: AdminCourtSlot[]
  queued: AdminMatchDisplay[]
  finished: AdminMatchDisplay[]
  isLoading: boolean
  sessionId: string | null
  onDone: () => void
  splitScoring: boolean
  /** Admin's preferred subs for this session (sessions.sub_picks). */
  subPicks: string[]
}

function CourtCard({
  court,
  sessionId,
  isSaving,
  splitScoring,
  onMarkDone,
  onEdit,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
  courtLabel,
  canEditLabel,
  onCourtLabelChange,
  onCourtLabelCommit,
  subsPanel,
  onToggleSubs,
}: {
  court: AdminCourtSlot
  sessionId: string | null
  isSaving: boolean
  splitScoring: boolean
  onMarkDone: (matchId: string, courtNumber: number, sessionId: string, winningPairIndex?: 1 | 2, startedAt?: string | null, splitOutcome?: SplitOutcome) => void
  onEdit: (m: AdminMatchDisplay) => void
  onMoveUp: () => void
  onMoveDown: () => void
  canMoveUp: boolean
  canMoveDown: boolean
  courtLabel: string
  canEditLabel: boolean
  onCourtLabelChange: (courtNumber: number, label: string) => void
  onCourtLabelCommit: (courtNumber: number, label: string) => void
  subsPanel: ReactNode
  onToggleSubs: () => void
}) {
  const current = court.current
  const [elapsed, setElapsed] = useState(0)
  const [confirmingFinish, setConfirmingFinish] = useState(false)

  useEffect(() => {
    setElapsed(elapsedSecondsFromStartedAt(current?.startedAt ?? null) ?? 0)
    setConfirmingFinish(false)
  }, [current?.id, current?.startedAt])

  useEffect(() => {
    if (!current || confirmingFinish) return

    const intervalId = setInterval(() => {
      setElapsed(elapsedSecondsFromStartedAt(current.startedAt) ?? 0)
    }, 1000)

    return () => clearInterval(intervalId)
  }, [current, confirmingFinish])

  function handleFinish(winningPairIndex?: 1 | 2, splitOutcome?: SplitOutcome) {
    if (!current || !sessionId) return
    onMarkDone(current.id, court.courtNumber, sessionId, winningPairIndex, current.startedAt, splitOutcome)
    setConfirmingFinish(false)
  }

  return (
    <div>
      {canEditLabel ? (
        <input
          value={courtLabel}
          onChange={(e) => onCourtLabelChange(court.courtNumber, e.target.value)}
          onBlur={(e) => {
            const label = e.target.value.trim() || defaultCourtLabel(court.courtNumber)
            onCourtLabelChange(court.courtNumber, label)
            onCourtLabelCommit(court.courtNumber, label)
          }}
          aria-label={`Court ${court.courtNumber} label`}
          className="mb-2 w-full max-w-[14rem] rounded bg-transparent px-0 py-0.5 text-lg font-bold uppercase tracking-widest text-muted-foreground outline-none transition-colors focus:bg-background focus:px-2 focus:text-foreground focus:ring-1 focus:ring-border"
        />
      ) : (
        <p className="mb-2 text-lg font-bold uppercase tracking-widest text-muted-foreground">{courtLabel}</p>
      )}
      {current ? (
        <div className="relative overflow-hidden rounded-xl border border-primary/30 bg-[var(--primary-subtle)] p-4 space-y-3">
          <div className="flex min-w-0 flex-col gap-1 pr-16">
            <span className="text-xs font-bold uppercase tracking-widest text-red-500">Playing</span>
            <span className="whitespace-nowrap text-2xl font-bold leading-none text-primary">Game {current.gameNumber}</span>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-red-500 tracking-widest">
                <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                LIVE
              </span>
              <span className="text-xs font-mono font-semibold text-gold-ink">{formatElapsed(elapsed)}</span>
            </div>
            <div className="absolute right-3 top-3 flex shrink-0 flex-col gap-0.5">
              <button onClick={onMoveUp} disabled={isSaving || !canMoveUp} className="px-3 py-2 text-sm rounded border border-border text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed">Up</button>
              <button onClick={onMoveDown} disabled={isSaving || !canMoveDown} className="px-3 py-2 text-sm rounded border border-border text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed">Down</button>
            </div>
          </div>

          {confirmingFinish ? (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-widest text-gold-ink text-center">Who won?</p>
              {splitScoring ? (
                <>
                  <button
                    onClick={() => handleFinish(undefined, '2-0-t1')}
                    disabled={isSaving}
                    className="w-full py-3 rounded-lg bg-primary/20 border border-primary/40 text-sm font-semibold hover:bg-primary/30 disabled:opacity-50 transition-colors"
                  >
                    {current.t1p1} &amp; {current.t1p2} won 2-0
                  </button>
                  <button
                    onClick={() => handleFinish(undefined, '1-1')}
                    disabled={isSaving}
                    className="w-full py-3 rounded-lg bg-primary/20 border border-primary/40 text-sm font-semibold hover:bg-primary/30 disabled:opacity-50 transition-colors"
                  >
                    1-1 Draw
                  </button>
                  <button
                    onClick={() => handleFinish(undefined, '2-0-t2')}
                    disabled={isSaving}
                    className="w-full py-3 rounded-lg bg-primary/20 border border-primary/40 text-sm font-semibold hover:bg-primary/30 disabled:opacity-50 transition-colors"
                  >
                    {current.t2p1} &amp; {current.t2p2} won 2-0
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => handleFinish(1)}
                    disabled={isSaving}
                    className="w-full py-3 rounded-lg bg-primary/20 border border-primary/40 text-sm font-semibold hover:bg-primary/30 disabled:opacity-50 transition-colors"
                  >
                    {current.t1p1} &amp; {current.t1p2}
                  </button>
                  <button
                    onClick={() => handleFinish(2)}
                    disabled={isSaving}
                    className="w-full py-3 rounded-lg bg-primary/20 border border-primary/40 text-sm font-semibold hover:bg-primary/30 disabled:opacity-50 transition-colors"
                  >
                    {current.t2p1} &amp; {current.t2p2}
                  </button>
                  <button
                    onClick={() => { if (current && sessionId) { onMarkDone(current.id, court.courtNumber, sessionId, undefined, current.startedAt); setConfirmingFinish(false) } }}
                    disabled={isSaving}
                    className="w-full py-3 rounded-lg border border-border text-sm font-semibold text-muted-foreground hover:bg-muted/50 disabled:opacity-50 transition-colors"
                  >
                    Draw / No Winner
                  </button>
                </>
              )}
              <button
                onClick={() => setConfirmingFinish(false)}
                disabled={isSaving}
                className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
              >
                Cancel
              </button>
            </div>
          ) : (
            <>
              <div>
                <p className="text-sm font-medium text-primary">{current.t1p1} &amp; {current.t1p2}</p>
                <p className="text-xs text-muted-foreground my-0.5">vs</p>
                <p className="text-sm font-medium text-primary">{current.t2p1} &amp; {current.t2p2}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setConfirmingFinish(true)}
                  disabled={isSaving || !sessionId}
                  className="flex-1 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  Finish
                </button>
                <button
                  onClick={onToggleSubs}
                  disabled={isSaving}
                  className="px-3 py-2.5 rounded-lg border border-border text-sm text-muted-foreground hover:text-foreground disabled:opacity-50 transition-colors"
                >
                  Subs
                </button>
                <button
                  onClick={() => onEdit(current)}
                  disabled={isSaving}
                  className="px-3 py-2.5 rounded-lg border border-border text-sm text-muted-foreground hover:text-foreground disabled:opacity-50 transition-colors"
                >
                  Edit
                </button>
              </div>
              {subsPanel}
            </>
          )}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">No match playing</p>
      )}
    </div>
  )
}

interface EditForm {
  t1p1Id: string
  t1p2Id: string
  t2p1Id: string
  t2p2Id: string
}

function PlayerSelect({
  value,
  onChange,
  players,
  disabled,
  placeholder,
  takenIds = [],
}: {
  value: string
  onChange: (id: string) => void
  players: Array<{ id: string; displayName: string }>
  disabled?: boolean
  placeholder: string
  /** Players already in one of this match's other three slots; picking one swaps. */
  takenIds?: string[]
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className="player-select border border-border rounded px-2 py-1 text-sm w-full bg-background text-foreground"
    >
      <option value="">{placeholder}</option>
      {renderPlayerOptions(players, takenIds, value, (p) => p.displayName)}
    </select>
  )
}

export function CourtTabs({ courts, queued, finished, isLoading, sessionId, onDone, splitScoring, subPicks }: Props) {
  const { isSaving, editMatch, setSubPicks, moveUp, moveDown, markDone, swapCourts, demoteToQueue, promoteTocourt, moveToCourt, unfinishMatch } = useAdminActions(onDone)
  const { players } = usePlayerList(sessionId ?? undefined)
  const { role } = useAuth()
  const isOwner = role === 'admin'
  // Levels are admin only (migration 101); moderators rank subs without them.
  const { levels, error: levelsError } = useSessionLevels(isOwner ? sessionId : null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<EditForm>({ t1p1Id: '', t1p2Id: '', t2p2Id: '', t2p1Id: '' })
  const [courtLabels, setCourtLabels] = useState<Record<number, string>>({})
  const [subsForId, setSubsForId] = useState<string | null>(null)
  const [confirmingUnfinishId, setConfirmingUnfinishId] = useState<string | null>(null)

  const currentlyPlayingMatches: AdminMatchDisplay[] = courts
    .map((c) => c.current)
    .filter((m): m is AdminMatchDisplay => m != null)

  const allMatches: AdminMatchDisplay[] = [...finished, ...currentlyPlayingMatches, ...queued]

  function renderSubsPanel(target: AdminMatchDisplay) {
    return (
      <SubsPanel
        target={target}
        eligible={getEligibleSubstitutes(target, currentlyPlayingMatches, queued, players)}
        allMatches={allMatches}
        queued={queued}
        levels={levels}
        levelsError={levelsError}
        picks={subPicks}
        showLevels={isOwner}
        canEditPicks={isOwner}
        isSaving={isSaving}
        onPicksChange={(next) => { if (sessionId) void setSubPicks(sessionId, next) }}
        onSubIn={(outId, inId) => void handleSubIn(target, outId, inId)}
      />
    )
  }

  async function handleSubIn(target: AdminMatchDisplay, outId: string, inId: string) {
    const slots: MatchSlots = { t1p1: target.t1p1Id, t1p2: target.t1p2Id, t2p1: target.t2p1Id, t2p2: target.t2p2Id }
    const key = (Object.keys(slots) as SlotKey[]).find((k) => slots[k] === outId)
    if (!key) return
    await editMatch(target.id, fromSlots(assignSlot(slots, key, inId).next))
    setSubsForId(null)
    onDone()
  }

  useEffect(() => {
    setCourtLabels(Object.fromEntries(courts.map((court) => [court.courtNumber, court.label])))
  }, [courts])

  function handleCourtLabelChange(courtNumber: number, label: string) {
    setCourtLabels((current) => ({ ...current, [courtNumber]: label }))
  }

  async function handleCourtLabelCommit(courtNumber: number, label: string) {
    if (!sessionId || courtNumber > 2) return

    const field = courtNumber === 1 ? 'court_1_label' : 'court_2_label'
    const { error } = await supabase
      .from('sessions')
      .update({ [field]: label })
      .eq('id', sessionId)

    if (error) {
      toast.error(error.message)
    }
  }

  function startEdit(m: AdminMatchDisplay) {
    setEditingId(m.id)
    setEditForm({
      t1p1Id: m.t1p1Id,
      t1p2Id: m.t1p2Id,
      t2p1Id: m.t2p1Id,
      t2p2Id: m.t2p2Id,
    })
  }

  async function handleSave(matchId: string) {
    if (!editForm.t1p1Id || !editForm.t1p2Id || !editForm.t2p1Id || !editForm.t2p2Id) {
      return
    }
    const validation = validateMatchPlayers(
      [editForm.t1p1Id, editForm.t1p2Id, editForm.t2p1Id, editForm.t2p2Id],
      (id) => players.find((p) => p.id === id)?.displayName ?? 'This player',
    )
    if (!validation.ok) {
      toast.error(validation.message)
      return
    }
    await editMatch(matchId, editForm)
    setEditingId(null)
    onDone()
  }

  const toSlots = (f: EditForm): MatchSlots => ({ t1p1: f.t1p1Id, t1p2: f.t1p2Id, t2p1: f.t2p1Id, t2p2: f.t2p2Id })
  const fromSlots = (sl: MatchSlots): EditForm => ({ t1p1Id: sl.t1p1, t1p2Id: sl.t1p2, t2p1Id: sl.t2p1, t2p2Id: sl.t2p2 })

  // Picking a player who already holds another slot swaps the two.
  function changeSlot(key: SlotKey, id: string) {
    setEditForm((f) => fromSlots(assignSlot(toSlots(f), key, id).next))
  }

  function EditFormInline({ matchId }: { matchId: string }) {
    const chosenIds = [editForm.t1p1Id, editForm.t1p2Id, editForm.t2p1Id, editForm.t2p2Id].filter(Boolean)
    return (
      <div className="space-y-2 mt-3">
        <div className="flex gap-2">
          <PlayerSelect value={editForm.t1p1Id} onChange={(id) => changeSlot('t1p1', id)} players={players} disabled={isSaving} placeholder="Player 1" takenIds={chosenIds} />
          <PlayerSelect value={editForm.t1p2Id} onChange={(id) => changeSlot('t1p2', id)} players={players} disabled={isSaving} placeholder="Player 2" takenIds={chosenIds} />
        </div>
        <p className="text-xs text-muted-foreground text-center">vs</p>
        <div className="flex gap-2">
          <PlayerSelect value={editForm.t2p1Id} onChange={(id) => changeSlot('t2p1', id)} players={players} disabled={isSaving} placeholder="Player 3" takenIds={chosenIds} />
          <PlayerSelect value={editForm.t2p2Id} onChange={(id) => changeSlot('t2p2', id)} players={players} disabled={isSaving} placeholder="Player 4" takenIds={chosenIds} />
        </div>
        <div className="flex gap-2">
          <button onClick={() => handleSave(matchId)} disabled={isSaving || !editForm.t1p1Id || !editForm.t1p2Id || !editForm.t2p1Id || !editForm.t2p2Id} className="flex-1 py-1.5 rounded bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50">Save</button>
          <button onClick={() => setEditingId(null)} disabled={isSaving} className="flex-1 py-1.5 rounded border border-border text-sm text-muted-foreground disabled:opacity-50">Cancel</button>
        </div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 gap-4">
          <div className="h-24 bg-muted rounded-xl" />
          <div className="h-24 bg-muted rounded-xl" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-12 bg-muted rounded" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className={`grid gap-4 grid-cols-1 ${courts.length > 1 ? 'sm:grid-cols-2' : ''}`}>
        {courts.map((court, index) => {
          const previousCourt = index > 0 ? courts[index - 1] : null
          const nextCourt = index < courts.length - 1 ? courts[index + 1] : null

          return (
            <div key={court.courtNumber}>
              <CourtCard
                court={court}
                sessionId={sessionId}
                isSaving={isSaving}
                splitScoring={splitScoring}
                courtLabel={courtLabels[court.courtNumber] || court.label}
                canEditLabel={court.courtNumber <= 2}
                onCourtLabelChange={handleCourtLabelChange}
                onCourtLabelCommit={handleCourtLabelCommit}
                onMarkDone={markDone}
                onEdit={startEdit}
                subsPanel={court.current && subsForId === court.current.id ? renderSubsPanel(court.current) : null}
                onToggleSubs={() => {
                  if (!court.current) return
                  setSubsForId(subsForId === court.current.id ? null : court.current.id)
                }}
                canMoveUp={!!court.current}
                canMoveDown={!!court.current}
                onMoveUp={() => {
                  if (!court.current || !sessionId) return
                  if (!previousCourt) {
                    void demoteToQueue(court.current.id, sessionId)
                    return
                  }
                  if (previousCourt.current) {
                    void swapCourts(court.current.id, court.courtNumber, previousCourt.current.id, previousCourt.courtNumber)
                    return
                  }
                  void moveToCourt(court.current.id, previousCourt.courtNumber)
                }}
                onMoveDown={() => {
                  if (!court.current || !sessionId) return
                  if (!nextCourt) {
                    void demoteToQueue(court.current.id, sessionId)
                    return
                  }
                  if (nextCourt.current) {
                    void swapCourts(court.current.id, court.courtNumber, nextCourt.current.id, nextCourt.courtNumber)
                    return
                  }
                  void moveToCourt(court.current.id, nextCourt.courtNumber)
                }}
              />
              {editingId === court.current?.id && <EditFormInline matchId={court.current.id} />}
            </div>
          )
        })}
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-2">
          Queue
        </p>
        {queued.length === 0 ? (
          <p className="text-muted-foreground text-sm">Queue is empty</p>
        ) : (
          <div className="divide-y divide-border">
            {queued.map((m, idx) => {
              const availableCourt = findFirstOpenCourtNumber(
                courts.length,
                courts.filter((court) => court.current).map((court) => court.courtNumber),
              )

              return (
                <div key={m.id} className="py-3">
                  {editingId === m.id ? (
                    <EditFormInline matchId={m.id} />
                  ) : (
                    <div className="flex items-start gap-3">
                      <span className="w-20 shrink-0 whitespace-nowrap text-lg font-bold text-muted-foreground">Game {m.gameNumber}</span>
                      <div className="text-sm flex-1 min-w-0">
                        <p className="font-medium">{m.t1p1} &amp; {m.t1p2}</p>
                        <p className="text-muted-foreground text-xs mt-0.5 mb-0.5">vs</p>
                        <p className="font-medium">{m.t2p1} &amp; {m.t2p2}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => {
                            if (idx === 0 && availableCourt != null) {
                              void promoteTocourt(m.id, availableCourt)
                              return
                            }
                            void moveUp(m.id, m.gameNumber, queued)
                          }}
                          disabled={isSaving || (idx === 0 && availableCourt == null)}
                          className="px-3 py-2 text-sm rounded border border-border text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          Up
                        </button>
                        <button
                          onClick={() => void moveDown(m.id, m.gameNumber, queued)}
                          disabled={isSaving || idx === queued.length - 1}
                          className="px-3 py-2 text-sm rounded border border-border text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          Down
                        </button>
                        <button
                          onClick={() => setSubsForId(subsForId === m.id ? null : m.id)}
                          disabled={isSaving}
                          className="px-2 py-1 text-xs rounded border border-border text-muted-foreground hover:text-foreground disabled:opacity-30"
                        >
                          Subs
                        </button>
                        <button
                          onClick={() => startEdit(m)}
                          disabled={isSaving}
                          className="px-2 py-1 text-xs rounded border border-border text-muted-foreground hover:text-foreground disabled:opacity-30"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  )}
                  {editingId !== m.id && subsForId === m.id && renderSubsPanel(m)}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {finished.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-2">
            Finished
          </p>
          <div className="divide-y divide-border">
            {finished.map((m) => (
              <div key={m.id} className="py-3 opacity-60">
                <div className="flex items-start gap-3">
                  <span className="w-20 shrink-0 whitespace-nowrap text-lg font-bold text-muted-foreground">Game {m.gameNumber}</span>
                  <div className="text-sm flex-1 min-w-0">
                    <span className="inline-block mb-1 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest bg-muted text-muted-foreground">
                      Finished
                    </span>
                    <p className="font-medium">{m.t1p1} &amp; {m.t1p2}</p>
                    <p className="text-muted-foreground text-xs mt-0.5 mb-0.5">vs</p>
                    <p className="font-medium">{m.t2p1} &amp; {m.t2p2}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {confirmingUnfinishId === m.id ? (
                      <>
                        <button
                          onClick={() => { void unfinishMatch(m.id); setConfirmingUnfinishId(null) }}
                          disabled={isSaving}
                          className="px-2 py-1 text-xs rounded border border-destructive text-destructive hover:bg-destructive/10 disabled:opacity-30"
                        >
                          Confirm?
                        </button>
                        <button
                          onClick={() => setConfirmingUnfinishId(null)}
                          disabled={isSaving}
                          className="px-2 py-1 text-xs rounded border border-border text-muted-foreground hover:text-foreground disabled:opacity-30"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => setConfirmingUnfinishId(m.id)}
                        disabled={isSaving}
                        className="px-2 py-1 text-xs rounded border border-border text-muted-foreground hover:text-foreground disabled:opacity-30"
                      >
                        Un-finish
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

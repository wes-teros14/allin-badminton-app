import { useState, useEffect, type ReactNode } from 'react'
import { toast } from 'sonner'
import { ChevronDown, ChevronUp } from '@/components/icons'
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
import { AdminMoreMenu } from '@/components/AdminMoreMenu'

const pressable = 'transition-transform duration-150 ease-out-quint active:scale-[0.97] motion-reduce:transform-none'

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
  onMarkDone: (matchId: string, winningPairIndex?: 1 | 2, splitOutcome?: SplitOutcome) => void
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
  const subsOpen = subsPanel != null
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
    onMarkDone(current.id, winningPairIndex, splitOutcome)
    setConfirmingFinish(false)
  }

  const outcome = `min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-body font-semibold hover:bg-muted disabled:opacity-50 ${pressable}`
  const mark = court.courtNumber === 2 ? 'bg-court2' : 'bg-primary-ink'

  return (
    <div className="overflow-hidden rounded-box border border-border bg-card">
      {/* Scoreboard top line: court · game · time · Live. */}
      <div className="flex items-center gap-2.5 py-2 pl-3.5 pr-3 text-small">
        <span className={`h-4 w-[3px] shrink-0 rounded-full ${mark}`} aria-hidden="true" />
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
            size={Math.max(courtLabel.length, 4)}
            className="-my-2.5 h-11 min-w-0 max-w-[9rem] rounded-md bg-transparent px-0 font-[650] text-foreground outline-none transition-colors focus:bg-background focus:px-2 focus:ring-1 focus:ring-border"
          />
        ) : (
          <span className="font-[650] text-foreground">{courtLabel}</span>
        )}
        {current && <span className="whitespace-nowrap text-muted-foreground">Game {current.gameNumber}</span>}
        {current && (
          <span className="ml-auto flex items-center gap-2.5">
            <span className="font-medium tabular-nums text-muted-foreground">{formatElapsed(elapsed)}</span>
            <span className="font-[650] text-live">Live</span>
          </span>
        )}
      </div>

      {!current ? (
        <p className="border-t border-border px-3.5 py-3 text-body text-muted-foreground">No match playing</p>
      ) : confirmingFinish ? (
        <div className="space-y-2 border-t border-border p-3">
          <p className="text-center text-small font-semibold">Who won?</p>
          {splitScoring ? (
            <>
              <button onClick={() => handleFinish(undefined, '2-0-t1')} disabled={isSaving} className={outcome}>
                {current.t1p1} &amp; {current.t1p2} won 2-0
              </button>
              <button onClick={() => handleFinish(undefined, '1-1')} disabled={isSaving} className={outcome}>
                1-1 Draw
              </button>
              <button onClick={() => handleFinish(undefined, '2-0-t2')} disabled={isSaving} className={outcome}>
                {current.t2p1} &amp; {current.t2p2} won 2-0
              </button>
            </>
          ) : (
            <>
              <button onClick={() => handleFinish(1)} disabled={isSaving} className={outcome}>
                {current.t1p1} &amp; {current.t1p2}
              </button>
              <button onClick={() => handleFinish(2)} disabled={isSaving} className={outcome}>
                {current.t2p1} &amp; {current.t2p2}
              </button>
              <button
                onClick={() => { if (current && sessionId) { onMarkDone(current.id); setConfirmingFinish(false) } }}
                disabled={isSaving}
                className={`${outcome} text-muted-foreground`}
              >
                Draw / No Winner
              </button>
            </>
          )}
          <button
            onClick={() => setConfirmingFinish(false)}
            disabled={isSaving}
            className="min-h-11 w-full text-body text-muted-foreground transition-colors hover:text-foreground"
          >
            Cancel
          </button>
        </div>
      ) : (
        <>
          <p className="border-t border-border px-3.5 py-2.5 text-[16px] font-medium leading-snug">
            {current.t1p1} &amp; {current.t1p2}
          </p>
          <p className="border-t border-border px-3.5 py-2.5 text-[16px] font-medium leading-snug">
            {current.t2p1} &amp; {current.t2p2}
          </p>
          {/* "Finish game" stays first in DOM order: tests and thumbs reach for it first. */}
          <div className="flex items-center gap-2 border-t border-border px-3 py-2.5">
            <button
              onClick={() => setConfirmingFinish(true)}
              disabled={isSaving || !sessionId}
              className={`h-11 flex-1 rounded-lg bg-primary px-4 text-body font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 ${pressable}`}
            >
              Finish game
            </button>
            <button
              onClick={onToggleSubs}
              disabled={isSaving}
              aria-expanded={subsOpen}
              className={`h-11 rounded-lg px-3.5 text-body font-medium disabled:opacity-50 ${
                subsOpen ? 'bg-foreground text-background' : 'bg-muted text-foreground hover:bg-muted/70'
              } ${pressable}`}
            >
              Subs
            </button>
            <AdminMoreMenu
              label={`More actions for game ${current.gameNumber}`}
              items={[
                { label: 'Edit', onSelect: () => onEdit(current), disabled: isSaving },
                { label: 'Move up', onSelect: onMoveUp, disabled: isSaving || !canMoveUp },
                { label: 'Move down', onSelect: onMoveDown, disabled: isSaving || !canMoveDown },
              ]}
            />
          </div>
          {subsPanel && <div className="border-t border-border px-3 py-3">{subsPanel}</div>}
        </>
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
      className="player-select h-11 w-full min-w-0 rounded-md border border-border bg-background px-2 text-body text-foreground"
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
  const [showFinished, setShowFinished] = useState(false)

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
      <div className="mt-3 space-y-2">
        <div className="flex gap-2">
          <PlayerSelect value={editForm.t1p1Id} onChange={(id) => changeSlot('t1p1', id)} players={players} disabled={isSaving} placeholder="Player 1" takenIds={chosenIds} />
          <PlayerSelect value={editForm.t1p2Id} onChange={(id) => changeSlot('t1p2', id)} players={players} disabled={isSaving} placeholder="Player 2" takenIds={chosenIds} />
        </div>
        <p className="text-center text-small text-muted-foreground">vs</p>
        <div className="flex gap-2">
          <PlayerSelect value={editForm.t2p1Id} onChange={(id) => changeSlot('t2p1', id)} players={players} disabled={isSaving} placeholder="Player 3" takenIds={chosenIds} />
          <PlayerSelect value={editForm.t2p2Id} onChange={(id) => changeSlot('t2p2', id)} players={players} disabled={isSaving} placeholder="Player 4" takenIds={chosenIds} />
        </div>
        <div className="flex gap-2">
          <button onClick={() => handleSave(matchId)} disabled={isSaving || !editForm.t1p1Id || !editForm.t1p2Id || !editForm.t2p1Id || !editForm.t2p2Id} className={`h-11 flex-1 rounded-lg bg-primary text-body font-semibold text-primary-foreground disabled:opacity-50 ${pressable}`}>Save</button>
          <button onClick={() => setEditingId(null)} disabled={isSaving} className={`h-11 flex-1 rounded-lg bg-muted text-body font-medium text-foreground disabled:opacity-50 ${pressable}`}>Cancel</button>
        </div>
      </div>
    )
  }

  const sectionHead = 'flex items-baseline justify-between pb-2 pt-[18px] text-small font-semibold text-muted-foreground'
  const iconButton =
    'grid size-10 touch:size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30 ' + pressable

  if (isLoading) {
    return (
      <div className="animate-pulse pt-[18px]" aria-busy="true">
        <div className="space-y-2.5">
          <div className="h-40 rounded-box bg-muted" />
          <div className="h-40 rounded-box bg-muted" />
        </div>
        <div className="mt-8 space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-12 rounded-md bg-muted" />
          ))}
        </div>
      </div>
    )
  }

  const availableCourt = findFirstOpenCourtNumber(
    courts.length,
    courts.filter((court) => court.current).map((court) => court.courtNumber),
  )

  return (
    <div>
      <h2 className={sectionHead}>On court</h2>
      <div className={`grid grid-cols-1 gap-2.5 ${courts.length > 1 ? 'md:grid-cols-2' : ''}`}>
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

      <h2 className={sectionHead}>
        Queue
        {queued.length > 0 && <span className="font-medium tabular-nums">{queued.length}</span>}
      </h2>
      {queued.length === 0 ? (
        <p className="px-list border-y border-border py-3 text-body text-muted-foreground">Queue is empty</p>
      ) : (
        <ol className="px-list divide-y divide-border border-y border-border">
          {queued.map((m, idx) => {
            const promotes = idx === 0 && availableCourt != null
            return (
              <li key={m.id} className="py-1.5">
                {editingId === m.id ? (
                  <div className="pb-2">
                    <p className="pt-1.5 text-small font-semibold">Game {m.gameNumber}</p>
                    <EditFormInline matchId={m.id} />
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    <span className="w-8 shrink-0 text-body font-medium tabular-nums text-muted-foreground">{m.gameNumber}</span>
                    <div className="min-w-0 flex-1 pr-1 text-body leading-snug">
                      <p className="break-words font-medium">{m.t1p1} &amp; {m.t1p2}</p>
                      <p className="break-words text-muted-foreground">vs {m.t2p1} &amp; {m.t2p2}</p>
                    </div>
                    <button
                      onClick={() => {
                        if (promotes) {
                          void promoteTocourt(m.id, availableCourt)
                          return
                        }
                        void moveUp(m.id, m.gameNumber, queued)
                      }}
                      disabled={isSaving || (idx === 0 && availableCourt == null)}
                      aria-label={promotes ? `Move game ${m.gameNumber} to court ${availableCourt}` : `Move game ${m.gameNumber} up`}
                      className={iconButton}
                    >
                      <ChevronUp className="size-5" aria-hidden="true" />
                    </button>
                    <button
                      onClick={() => void moveDown(m.id, m.gameNumber, queued)}
                      disabled={isSaving || idx === queued.length - 1}
                      aria-label={`Move game ${m.gameNumber} down`}
                      className={iconButton}
                    >
                      <ChevronDown className="size-5" aria-hidden="true" />
                    </button>
                    <AdminMoreMenu
                      size={40}
                      label={`More actions for game ${m.gameNumber}`}
                      items={[
                        { label: subsForId === m.id ? 'Hide subs' : 'Subs', onSelect: () => setSubsForId(subsForId === m.id ? null : m.id), disabled: isSaving },
                        { label: 'Edit', onSelect: () => startEdit(m), disabled: isSaving },
                      ]}
                    />
                  </div>
                )}
                {editingId !== m.id && subsForId === m.id && <div className="pb-2 pt-1">{renderSubsPanel(m)}</div>}
              </li>
            )
          })}
        </ol>
      )}

      {finished.length > 0 && (
        <div className="pt-4">
          <button
            type="button"
            aria-expanded={showFinished}
            onClick={() => setShowFinished((v) => !v)}
            className={`inline-flex h-11 items-center gap-1.5 rounded-lg bg-muted px-3.5 text-body font-medium text-foreground hover:bg-muted/70 ${pressable}`}
          >
            Finished games ({finished.length})
            <ChevronDown
              className={`size-4 text-muted-foreground transition-transform duration-200 ease-out-quint ${showFinished ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
          {showFinished && (
            <ol className="px-list mt-3 divide-y divide-border border-y border-border">
              {finished.map((m) => {
                const confirming = confirmingUnfinishId === m.id
                return (
                  <li key={m.id} className="flex items-center gap-1 py-1.5">
                    <span className="w-8 shrink-0 text-body font-medium tabular-nums text-muted-foreground">{m.gameNumber}</span>
                    <div className="min-w-0 flex-1 pr-1 text-body leading-snug text-muted-foreground">
                      <p className="break-words">{m.t1p1} &amp; {m.t1p2}</p>
                      <p className="break-words">vs {m.t2p1} &amp; {m.t2p2}</p>
                    </div>
                    <AdminMoreMenu
                      size={40}
                      label={`More actions for finished game ${m.gameNumber}`}
                      onOpenChange={(open) => { if (!open) setConfirmingUnfinishId(null) }}
                      items={[
                        {
                          label: confirming ? 'Confirm un-finish?' : 'Un-finish',
                          destructive: confirming,
                          keepOpen: !confirming,
                          disabled: isSaving,
                          onSelect: () => {
                            if (!confirming) { setConfirmingUnfinishId(m.id); return }
                            void unfinishMatch(m.id)
                            setConfirmingUnfinishId(null)
                          },
                        },
                      ]}
                    />
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      )}
    </div>
  )
}

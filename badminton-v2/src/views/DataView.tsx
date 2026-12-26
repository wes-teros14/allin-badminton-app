/**
 * Data — the Matches and Sessions tables with names instead of ids, for fixing things that would
 * otherwise mean editing rows by id in Neon (owner, 2026-12-05; POC temporary_files/db-tables-poc.html).
 *
 * Admin only. Changes are held on the page, listed for review, then written together. Match writes
 * free courts before taking them (orderMatchWrites), because the database allows one playing game
 * per court (migration 098). Who-won changes go through admin_set_match_result (same migration).
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ChevronRight, RefreshCw, Search } from '@/components/icons'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { BottomSheet } from '@/components/BottomSheet'
import { ListGroup, PRESS, SectionHead } from '@/components/ListGroup'
import { sessionStatusStyle } from '@/lib/sessionStatusStyle'
import { formatDisplayName } from '@/lib/formatDisplayName'
import { formatSessionDate } from '@/lib/sessionStamp'
import { courtWriteMessage } from '@/lib/courtGuard'
import {
  MATCH_STATUSES,
  SESSION_STATUSES,
  editProblem,
  findHiddenGames,
  matchPatch,
  orderMatchWrites,
  outcomeFromResults,
  outcomeOptions,
  searchText,
  type DataMatch,
  type DataSession,
  type MatchEdit,
  type MatchStatus,
  type Outcome,
  type SessionEdit,
} from '@/lib/adminData'

type Tab = 'matches' | 'sessions'
type StatusFilter = 'all' | MatchStatus | 'hidden'
const RECENT = 'recent'
const RECENT_COUNT = 8

const selectClass =
  'player-select min-h-9 rounded-md border border-border bg-background px-1.5 text-sm text-foreground disabled:opacity-50 [&>option]:bg-background [&>option]:text-foreground'
const changedCell = 'bg-gold/15 shadow-[inset_3px_0_0_var(--gold-ink)]'
/** Status as coloured text (no pill): playing is live, queued is muted. */
const MATCH_STATUS_TEXT: Record<MatchStatus, string> = {
  queued: 'text-muted-foreground',
  playing: 'text-live',
  complete: 'text-foreground',
}

function sessionLabel(s: DataSession) {
  return `${formatSessionDate(s.date) ?? s.date} · ${s.name?.trim() || 'Session'}`
}
function pair(t: [string, string]) {
  return `${t[0]} & ${t[1]}`
}

export function DataView() {
  const { role } = useAuth()
  const [tab, setTab] = useState<Tab>('matches')
  const [sessions, setSessions] = useState<DataSession[]>([])
  const [matches, setMatches] = useState<DataMatch[]>([])
  const [pick, setPick] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [matchEdits, setMatchEdits] = useState<Record<string, MatchEdit>>({})
  const [sessionEdits, setSessionEdits] = useState<Record<string, SessionEdit>>({})
  const [reviewOpen, setReviewOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  /** The game or session in the edit sheet. The id stays set while the sheet slides closed. */
  const [editMatchId, setEditMatchId] = useState<string | null>(null)
  const [editSessionId, setEditSessionId] = useState<string | null>(null)
  const [sheet, setSheet] = useState<'match' | 'session' | null>(null)

  const sessionById = useMemo(() => new Map(sessions.map((s) => [s.id, s])), [sessions])

  const loadSessions = useCallback(async () => {
    const { data, error: e } = await supabase
      .from('sessions')
      .select('id, name, date, status, court_count, closed_at, split_match_scoring')
      .order('date', { ascending: false })
      .limit(150)
    if (e) throw new Error(e.message)
    return (data ?? []) as DataSession[]
  }, [])

  const loadMatches = useCallback(async (ids: string[], byId: Map<string, DataSession>) => {
    if (ids.length === 0) return []
    const { data, error: e } = await supabase
      .from('matches')
      .select('id, session_id, queue_position, status, court_number, started_at, team1_player1_id, team1_player2_id, team2_player1_id, team2_player2_id, match_results(winning_pair_index, game_number)')
      .in('session_id', ids)
      .order('queue_position')
    if (e) throw new Error(e.message)
    type Row = {
      id: string; session_id: string; queue_position: number; status: MatchStatus; court_number: number | null; started_at: string | null
      team1_player1_id: string; team1_player2_id: string; team2_player1_id: string; team2_player2_id: string
      match_results: Array<{ winning_pair_index: number; game_number: number | null }> | null
    }
    const rows = (data ?? []) as Row[]
    const playerIds = [...new Set(rows.flatMap((r) => [r.team1_player1_id, r.team1_player2_id, r.team2_player1_id, r.team2_player2_id]))]
    const names = new Map<string, string>()
    if (playerIds.length) {
      const { data: people, error: pe } = await supabase.from('profiles').select('id, nickname, name_slug').in('id', playerIds)
      if (pe) throw new Error(pe.message)
      for (const p of (people ?? []) as Array<{ id: string; nickname: string | null; name_slug: string }>) names.set(p.id, formatDisplayName(p.nickname, p.name_slug))
    }
    const n = (id: string) => names.get(id) ?? '?'
    return rows.map<DataMatch>((r) => ({
      id: r.id,
      session_id: r.session_id,
      queue_position: r.queue_position,
      status: r.status,
      court_number: r.court_number,
      started_at: r.started_at,
      team1: [n(r.team1_player1_id), n(r.team1_player2_id)],
      team2: [n(r.team2_player1_id), n(r.team2_player2_id)],
      outcome: outcomeFromResults(r.match_results ?? [], byId.get(r.session_id)?.split_match_scoring === true),
    }))
  }, [])

  const reload = useCallback(async (keepPick?: string | null) => {
    setLoading(true)
    setError(null)
    try {
      const list = await loadSessions()
      const byId = new Map(list.map((s) => [s.id, s]))
      const chosen = keepPick !== undefined && keepPick !== null
        ? keepPick
        : (list.find((s) => s.status === 'in_progress') ?? list.find((s) => s.status === 'complete') ?? list[0])?.id ?? RECENT
      const ids = chosen === RECENT ? list.slice(0, RECENT_COUNT).map((s) => s.id) : [chosen]
      const rows = await loadMatches(ids, byId)
      setSessions(list)
      setPick(chosen)
      setMatches(rows)
      setMatchEdits({})
      setSessionEdits({})
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the data')
    } finally {
      setLoading(false)
    }
  }, [loadSessions, loadMatches])

  useEffect(() => { if (role === 'admin') void reload() }, [role, reload])

  async function changeSession(id: string) {
    const pending = Object.keys(matchEdits).length
    if (pending && !window.confirm(`Discard ${pending} unsaved change${pending === 1 ? '' : 's'}?`)) return
    await reload(id)
  }

  // ---- matches: the rows as edited, then filtered ----
  const edited = useMemo(
    () => matches.map((m) => {
      const e = matchEdits[m.id]
      if (!e) return m
      const status = e.status ?? m.status
      return {
        ...m,
        status,
        court_number: status === 'queued' ? null : e.court_number !== undefined ? e.court_number : m.court_number,
        outcome: e.outcome ?? m.outcome,
      }
    }),
    [matches, matchEdits],
  )
  const courtCounts = useMemo(() => new Map(sessions.map((s) => [s.id, s.court_count ?? 2])), [sessions])
  const hidden = useMemo(() => findHiddenGames(edited, courtCounts), [edited, courtCounts])

  const q = search.trim().toLowerCase()
  const visibleMatches = edited.filter((m) => {
    if (filter === 'hidden' ? !hidden.has(m.id) : filter !== 'all' && m.status !== filter) return false
    if (!q) return true
    const s = sessionById.get(m.session_id)
    return searchText([...m.team1, ...m.team2, s?.name, s?.date, formatSessionDate(s?.date)]).includes(q)
  })
  const visibleSessions = sessions.filter((s) =>
    !q || searchText([s.name, s.date, formatSessionDate(s.date), s.status]).includes(q),
  )

  function setMatchEdit(m: DataMatch, patch: MatchEdit) {
    setMatchEdits((prev) => {
      const next = { ...(prev[m.id] ?? {}), ...patch }
      if (patch.status === 'playing' && next.court_number === undefined && m.court_number == null) {
        // Suggest the first free court so the row is never "playing on no court".
        const taken = new Set(edited.filter((x) => x.id !== m.id && x.session_id === m.session_id && x.status === 'playing').map((x) => x.court_number))
        const courts = courtCounts.get(m.session_id) ?? 2
        for (let c = 1; c <= courts; c++) if (!taken.has(c)) { next.court_number = c; break }
      }
      // Drop fields that are back to the saved value.
      if (next.status === m.status) delete next.status
      if (next.court_number === m.court_number) delete next.court_number
      if (next.outcome === m.outcome) delete next.outcome
      const out = { ...prev }
      if (Object.keys(next).length) out[m.id] = next
      else delete out[m.id]
      return out
    })
  }

  function setSessionEdit(s: DataSession, patch: SessionEdit) {
    setSessionEdits((prev) => {
      const next = { ...(prev[s.id] ?? {}), ...patch }
      if (next.status === s.status) delete next.status
      if (next.closed === (s.closed_at != null)) delete next.closed
      const out = { ...prev }
      if (Object.keys(next).length) out[s.id] = next
      else delete out[s.id]
      return out
    })
  }

  // ---- review + save ----
  type Line = { key: string; what: string; from: string; to: string; warn?: string }
  const lines: Line[] = []
  const blockers: string[] = []
  for (const m of matches) {
    const e = matchEdits[m.id]
    if (!e) continue
    const s = sessionById.get(m.session_id)
    const what = `Game ${m.queue_position} · ${s ? sessionLabel(s) : ''}`
    const opts = outcomeOptions(s?.split_match_scoring === true, pair(m.team1), pair(m.team2))
    const outcomeText = (o: Outcome) => opts.find(([v]) => v === o)?.[1] ?? o
    const statusText = (st: MatchStatus) => MATCH_STATUSES.find(([v]) => v === st)?.[1] ?? st
    if (e.status) lines.push({ key: `${m.id}s`, what, from: statusText(m.status), to: statusText(e.status) })
    if (e.court_number !== undefined && (e.status ?? m.status) !== 'queued') lines.push({ key: `${m.id}c`, what, from: m.court_number ? `Court ${m.court_number}` : 'No court', to: e.court_number ? `Court ${e.court_number}` : 'No court' })
    if (e.outcome) lines.push({ key: `${m.id}o`, what, from: outcomeText(m.outcome), to: outcomeText(e.outcome) })
    const problem = editProblem(m, e)
    if (problem) blockers.push(`${what}: ${problem}`)
  }
  for (const s of sessions) {
    const e = sessionEdits[s.id]
    if (!e) continue
    const st = (v: string) => SESSION_STATUSES.find(([k]) => k === v)?.[1] ?? v
    if (e.status) lines.push({
      key: `${s.id}s`, what: sessionLabel(s), from: st(s.status), to: st(e.status),
      warn: e.status === 'complete' || s.status === 'complete'
        ? 'Moving a session into Finished adds 1 to every registered player’s sessions attended; moving it out does not take it back.'
        : undefined,
    })
    if (e.closed !== undefined) lines.push({ key: `${s.id}c`, what: sessionLabel(s), from: s.closed_at ? 'Closed' : 'Open', to: e.closed ? 'Closed' : 'Open' })
  }
  for (const id of hidden.keys()) {
    if (!matchEdits[id]) continue
    const m = edited.find((x) => x.id === id)!
    blockers.push(`Game ${m.queue_position}: ${hidden.get(id)} — no screen would show it`)
  }
  const pendingCount = Object.keys(matchEdits).length + Object.keys(sessionEdits).length

  async function save() {
    setSaving(true)
    const failures: string[] = []
    const now = new Date().toISOString()
    try {
      for (const s of sessions) {
        const e = sessionEdits[s.id]
        if (!e) continue
        const patch: Record<string, unknown> = {}
        if (e.status) patch.status = e.status
        if (e.closed !== undefined) patch.closed_at = e.closed ? now : null
        const { error: se } = await supabase.from('sessions').update(patch).eq('id', s.id)
        if (se) failures.push(`${sessionLabel(s)}: ${se.message}`)
      }
      const writes = orderMatchWrites(
        matches.filter((m) => matchEdits[m.id]).map((m) => ({ match: m, edit: matchEdits[m.id] })),
      )
      for (const { match: m, edit: e } of writes) {
        const patch = matchPatch(m, e, now)
        if (patch) {
          const { error: me } = await supabase.from('matches').update(patch).eq('id', m.id)
          if (me) { failures.push(`Game ${m.queue_position}: ${courtWriteMessage(me, (patch.court_number as number | undefined) ?? m.court_number)}`); continue }
        }
        if (e.outcome) {
          const { error: re } = await supabase.rpc('admin_set_match_result', { p_match_id: m.id, p_outcome: e.outcome })
          if (re) failures.push(`Game ${m.queue_position} result: ${re.message}`)
        }
      }
    } finally {
      setSaving(false)
    }
    setReviewOpen(false)
    if (failures.length) toast.error(`${failures.length} change${failures.length === 1 ? '' : 's'} not saved`, { description: failures.join('\n') })
    else toast.success(`${lines.length} change${lines.length === 1 ? '' : 's'} saved`)
    await reload(pick)
  }

  // ---- render ----
  if (role !== 'admin') {
    return <div className="mx-auto max-w-sm px-4 py-8 text-sm text-muted-foreground">Only admins can open Data.</div>
  }

  const filters: Array<[StatusFilter, string]> = [['all', 'All'], ['queued', 'Queued'], ['playing', 'Playing'], ['complete', 'Finished'], ['hidden', 'Not on any screen']]
  const editMatch = editMatchId ? edited.find((m) => m.id === editMatchId) : undefined
  const editMatchSession = editMatch ? sessionById.get(editMatch.session_id) : undefined
  const editSessionRow = editSessionId ? sessions.find((x) => x.id === editSessionId) : undefined
  const tabClass = (on: boolean) =>
    `min-h-11 px-1 text-body font-semibold transition-colors ${on ? 'text-primary-ink shadow-[inset_0_-2px_0_var(--primary-ink)]' : 'text-muted-foreground hover:text-foreground'}`

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-28">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-display font-[650] tracking-[-0.025em]">Data</h1>
        <button
          type="button"
          onClick={() => void reload(pick)}
          disabled={loading || saving}
          aria-label="Refresh"
          className={`grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50 ${PRESS}`}
        >
          <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      <div role="tablist" className="px-tabs mt-3 flex gap-6 border-b border-border">
        {(['matches', 'sessions'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => { setTab(t); setFilter('all') }}
            className={tabClass(tab === t)}
          >
            {t === 'matches' ? 'Matches' : 'Sessions'}
          </button>
        ))}
      </div>

      <div className="mt-3 space-y-2">
        {tab === 'matches' && (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <select
              aria-label="Session"
              value={pick ?? ''}
              onChange={(e) => void changeSession(e.target.value)}
              disabled={loading}
              className={`${selectClass} h-11 w-full min-w-0 text-base`}
            >
              <option value={RECENT}>Last {RECENT_COUNT} sessions</option>
              {sessions.map((s) => <option key={s.id} value={s.id}>{sessionLabel(s)}</option>)}
            </select>
            <select
              aria-label="Filter games"
              value={filter}
              onChange={(e) => setFilter(e.target.value as StatusFilter)}
              className={`${selectClass} h-11 w-32 text-base`}
            >
              {filters.map(([v, label]) => (
                <option key={v} value={v}>{label}{v === 'hidden' && hidden.size > 0 ? ` (${hidden.size})` : ''}</option>
              ))}
            </select>
          </div>
        )}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === 'matches' ? 'Player, session or date' : 'Name, date or status'}
            className="h-11 w-full rounded-lg border border-input bg-card pr-3 pl-9 text-base"
          />
        </div>
      </div>

      {error ? (
        <div role="alert" className="mt-4 rounded-box border border-border bg-card p-3.5 text-sm">
          <p className="font-semibold text-destructive">Couldn&rsquo;t load the data</p>
          <p className="mt-1 text-muted-foreground">{error}</p>
        </div>
      ) : loading && sessions.length === 0 ? (
        <div className="mt-4 h-64 animate-pulse rounded-box bg-muted" />
      ) : tab === 'matches' ? (
        <>
          <SectionHead
            action={hidden.size > 0 ? <span className="text-small font-semibold text-destructive">{hidden.size} not on any screen</span> : undefined}
          >
            <span className="tabular-nums">{visibleMatches.length} of {matches.length} games</span>
          </SectionHead>
          <ListGroup>
            {visibleMatches.length === 0 && (
              <p className="px-3.5 py-4 text-body text-muted-foreground">No games match these filters.</p>
            )}
            {visibleMatches.length > 0 && (
              <ul className="divide-y divide-border">
                {visibleMatches.map((m) => {
                  const s = sessionById.get(m.session_id)
                  const t1Won = m.outcome === 'team1' || m.outcome === '2-0-t1'
                  const t2Won = m.outcome === 'team2' || m.outcome === '2-0-t2'
                  const decided = t1Won || t2Won
                  const changed = !!matchEdits[m.id]
                  const statusLabel = MATCH_STATUSES.find(([v]) => v === m.status)?.[1] ?? m.status
                  return (
                    <li key={m.id} className={hidden.has(m.id) ? 'bg-destructive/10' : changed ? changedCell : ''}>
                      <button
                        type="button"
                        onClick={() => { setEditMatchId(m.id); setSheet('match') }}
                        aria-label={`Edit game ${m.queue_position}: ${pair(m.team1)} versus ${pair(m.team2)}, ${statusLabel}`}
                        className="flex min-h-16 w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        <span className="w-7 shrink-0 text-right text-small font-semibold tabular-nums text-muted-foreground">{m.queue_position}</span>
                        <span className="min-w-0 flex-1 text-body leading-snug">
                          <span className={`block break-words ${t1Won ? 'font-semibold text-foreground' : decided ? 'text-muted-foreground' : ''}`}>{pair(m.team1)}</span>
                          <span className={`block break-words ${t2Won ? 'font-semibold text-foreground' : decided ? 'text-muted-foreground' : ''}`}>{pair(m.team2)}</span>
                          {pick === RECENT && (
                            <span className="block break-words text-cap text-muted-foreground">{formatSessionDate(s?.date)} · {s?.name}</span>
                          )}
                          {hidden.has(m.id) && <span className="mt-1 inline-block rounded-md bg-destructive-fill px-2 py-0.5 text-cap font-semibold text-white">{hidden.get(m.id)}</span>}
                        </span>
                        <span className="shrink-0 text-right">
                          <span className={`block text-small font-semibold ${MATCH_STATUS_TEXT[m.status]}`}>{statusLabel}</span>
                          {m.court_number != null && m.status !== 'queued' && (
                            <span className="block text-cap tabular-nums text-muted-foreground">Court {m.court_number}</span>
                          )}
                          {changed && <span className="block text-cap font-semibold text-gold-ink">Changed</span>}
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </ListGroup>
        </>
      ) : (
        <>
          <SectionHead><span className="tabular-nums">{visibleSessions.length} of {sessions.length} sessions</span></SectionHead>
          <ListGroup>
            {visibleSessions.length === 0 && (
              <p className="px-3.5 py-4 text-body text-muted-foreground">No sessions match.</p>
            )}
            {visibleSessions.length > 0 && (
              <ul className="divide-y divide-border">
                {visibleSessions.map((s) => {
                  const e = sessionEdits[s.id] ?? {}
                  const status = e.status ?? s.status
                  const closed = e.closed ?? s.closed_at != null
                  const changed = !!sessionEdits[s.id]
                  const statusLabel = SESSION_STATUSES.find(([v]) => v === status)?.[1] ?? status
                  return (
                    <li key={s.id} className={changed ? changedCell : ''}>
                      <button
                        type="button"
                        onClick={() => { setEditSessionId(s.id); setSheet('session') }}
                        aria-label={`Edit ${s.name}, ${statusLabel}`}
                        className="flex min-h-16 w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-body font-semibold">{s.name}</span>
                          <span className="block break-words text-small tabular-nums text-muted-foreground">
                            {formatSessionDate(s.date)} · {s.court_count ?? 2} courts
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className={`block text-small font-semibold ${sessionStatusStyle(status).text}`}>{statusLabel}</span>
                          <span className="block text-cap text-muted-foreground">{closed ? 'Closed' : 'Open'}</span>
                          {changed && <span className="block text-cap font-semibold text-gold-ink">Changed</span>}
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </ListGroup>
        </>
      )}

      {/* One game's fields. Changes stay on the page until Review & save, as before. */}
      <BottomSheet
        open={sheet === 'match' && !!editMatch}
        onOpenChange={(o) => { if (!o) setSheet(null) }}
        title={editMatch ? `Game ${editMatch.queue_position}` : 'Game'}
        description={editMatchSession ? sessionLabel(editMatchSession) : undefined}
      >
        {editMatch && (() => {
          const m = editMatch
          const original = matches.find((x) => x.id === m.id)!
          const e = matchEdits[m.id] ?? {}
          const s = sessionById.get(m.session_id)
          const courts = s?.court_count ?? 2
          const split = s?.split_match_scoring === true
          return (
            <div className="space-y-3 pb-1">
              <p className="text-body leading-snug">
                {pair(m.team1)} <span className="text-muted-foreground">versus</span> {pair(m.team2)}
              </p>
              {hidden.has(m.id) && <p className="text-small font-semibold text-destructive">{hidden.get(m.id)}</p>}
              <label className={`block rounded-lg p-1 ${e.status ? changedCell : ''}`}>
                <span className="mb-1 block text-small font-semibold text-muted-foreground">Status</span>
                <select
                  aria-label={`Status of game ${m.queue_position}`}
                  value={m.status}
                  onChange={(ev) => setMatchEdit(original, { status: ev.target.value as MatchStatus })}
                  className={`${selectClass} h-11 w-full text-base`}
                >
                  {MATCH_STATUSES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </select>
              </label>
              <label className={`block rounded-lg p-1 ${e.court_number !== undefined ? changedCell : ''}`}>
                <span className="mb-1 block text-small font-semibold text-muted-foreground">Court</span>
                <select
                  aria-label={`Court of game ${m.queue_position}`}
                  value={m.court_number ?? ''}
                  disabled={m.status === 'queued'}
                  onChange={(ev) => setMatchEdit(original, { court_number: ev.target.value === '' ? null : Number(ev.target.value) })}
                  className={`${selectClass} h-11 w-full text-base`}
                >
                  <option value="">—</option>
                  {Array.from({ length: Math.max(courts, m.court_number ?? 0) }, (_, i) => i + 1).map((c) => (
                    <option key={c} value={c}>Court {c}</option>
                  ))}
                </select>
              </label>
              <label className={`block rounded-lg p-1 ${e.outcome ? changedCell : ''}`}>
                <span className="mb-1 block text-small font-semibold text-muted-foreground">Who won</span>
                <select
                  aria-label={`Who won game ${m.queue_position}`}
                  value={m.outcome}
                  onChange={(ev) => setMatchEdit(original, { outcome: ev.target.value as Outcome })}
                  className={`${selectClass} h-11 w-full text-base`}
                >
                  {outcomeOptions(split, pair(m.team1), pair(m.team2)).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </select>
              </label>
              <div className="flex items-center justify-between gap-2 pt-1">
                <CopyId id={m.id} />
                <button type="button" onClick={() => setSheet(null)} className={`h-11 rounded-lg bg-primary px-5 text-body font-semibold text-primary-foreground ${PRESS}`}>
                  Done
                </button>
              </div>
            </div>
          )
        })()}
      </BottomSheet>

      <BottomSheet
        open={sheet === 'session' && !!editSessionRow}
        onOpenChange={(o) => { if (!o) setSheet(null) }}
        title={editSessionRow?.name ?? 'Session'}
        description={editSessionRow ? formatSessionDate(editSessionRow.date) ?? editSessionRow.date : undefined}
      >
        {editSessionRow && (() => {
          const s = editSessionRow
          const e = sessionEdits[s.id] ?? {}
          const status = e.status ?? s.status
          const closed = e.closed ?? s.closed_at != null
          return (
            <div className="space-y-3 pb-1">
              <label className={`block rounded-lg p-1 ${e.status ? changedCell : ''}`}>
                <span className="mb-1 block text-small font-semibold text-muted-foreground">Status</span>
                <select aria-label={`Status of ${s.name}`} value={status} onChange={(ev) => setSessionEdit(s, { status: ev.target.value })} className={`${selectClass} h-11 w-full text-base`}>
                  {SESSION_STATUSES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </select>
              </label>
              <label className={`block rounded-lg p-1 ${e.closed !== undefined ? changedCell : ''}`}>
                <span className="mb-1 block text-small font-semibold text-muted-foreground">Closed</span>
                <select aria-label={`Closed: ${s.name}`} value={closed ? 'yes' : 'no'} onChange={(ev) => setSessionEdit(s, { closed: ev.target.value === 'yes' })} className={`${selectClass} h-11 w-full text-base`}>
                  <option value="no">Open</option>
                  <option value="yes">Closed</option>
                </select>
              </label>
              <p className="px-1 text-small tabular-nums text-muted-foreground">{s.court_count ?? 2} courts</p>
              <div className="flex items-center justify-between gap-2 pt-1">
                <CopyId id={s.id} />
                <button type="button" onClick={() => setSheet(null)} className={`h-11 rounded-lg bg-primary px-5 text-body font-semibold text-primary-foreground ${PRESS}`}>
                  Done
                </button>
              </div>
            </div>
          )
        })()}
      </BottomSheet>

      {pendingCount > 0 && (
        <div className="fixed inset-x-0 z-40 border-t-2 border-gold-ink bg-card px-4 py-3" style={{ bottom: 'var(--tabbar-h, 0px)' }}>
          <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-2">
            <span className="min-w-32 flex-1 text-body tabular-nums">{lines.length} unsaved change{lines.length === 1 ? '' : 's'}</span>
            <button type="button" onClick={() => { setMatchEdits({}); setSessionEdits({}) }} className={`h-11 rounded-lg border border-border px-4 text-body font-semibold ${PRESS}`}>Discard</button>
            <button type="button" onClick={() => setReviewOpen(true)} className={`h-11 rounded-lg bg-primary px-4 text-body font-semibold text-primary-foreground ${PRESS}`}>Review &amp; save</button>
          </div>
        </div>
      )}

      <BottomSheet open={reviewOpen} onOpenChange={setReviewOpen} title={`Save ${lines.length} change${lines.length === 1 ? '' : 's'}?`}>
        <ul className="mt-2 divide-y divide-border border-y border-border">
          {lines.map((l) => (
            <li key={l.key} className="py-2.5 text-sm">
              <span className="font-semibold">{l.what}</span>
              <span className="block">
                <span className="text-muted-foreground line-through">{l.from}</span> &rarr; <span className="font-semibold text-primary-ink">{l.to}</span>
              </span>
              {l.warn && <span className="mt-1 block text-small text-gold-ink">{l.warn}</span>}
            </li>
          ))}
        </ul>
        {blockers.length > 0 && (
          <div role="alert" className="mt-3 space-y-1 text-sm text-destructive">
            {blockers.map((b) => <p key={b}>{b}</p>)}
          </div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setReviewOpen(false)} className={`h-11 rounded-lg border border-border px-4 text-body font-semibold ${PRESS}`}>Cancel</button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || blockers.length > 0}
            className={`h-11 rounded-lg bg-primary px-4 text-body font-semibold text-primary-foreground disabled:opacity-50 ${PRESS}`}
          >
            {saving ? 'Saving…' : 'Save to database'}
          </button>
        </div>
      </BottomSheet>
    </div>
  )
}

/** The first 8 characters of an id; tap copies the full id. */
function CopyId({ id }: { id: string }) {
  return (
    <button
      type="button"
      title="Copy the full id"
      aria-label={`Copy id ${id.slice(0, 8)}`}
      onClick={() => { void navigator.clipboard?.writeText(id); toast.success('Id copied') }}
      className="min-h-11 rounded-md px-2 text-small tabular-nums text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      Id {id.slice(0, 8)}
    </button>
  )
}

export default DataView

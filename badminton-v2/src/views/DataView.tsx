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
import { RefreshCw } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { BottomSheet } from '@/components/BottomSheet'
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

  const chips: Array<[StatusFilter, string]> = [['all', 'All'], ['queued', 'Queued'], ['playing', 'Playing'], ['complete', 'Finished'], ['hidden', 'Not on any screen']]

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-28">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Data</h1>
          <p className="mt-1 text-sm text-muted-foreground">Matches and sessions, with names instead of ids. Nothing is written until you review and save.</p>
        </div>
        <button
          type="button"
          onClick={() => void reload(pick)}
          disabled={loading || saving}
          className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />Refresh
        </button>
      </div>

      <div role="tablist" className="mt-4 flex gap-1 border-b border-border">
        {(['matches', 'sessions'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => { setTab(t); setFilter('all') }}
            className={`min-h-11 border-b-2 px-3 text-sm font-semibold ${tab === t ? 'border-primary-ink text-foreground' : 'border-transparent text-muted-foreground'}`}
          >
            {t === 'matches' ? 'Matches' : 'Sessions'}
          </button>
        ))}
      </div>

      <div className="mt-3 grid gap-2 md:grid-cols-[minmax(240px,1.3fr)_minmax(180px,1fr)]">
        {tab === 'matches' && (
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold tracking-[0.07em] text-muted-foreground uppercase">Session</span>
            <select
              value={pick ?? ''}
              onChange={(e) => void changeSession(e.target.value)}
              disabled={loading}
              className={`${selectClass} min-h-11 w-full text-base`}
            >
              <option value={RECENT}>Last {RECENT_COUNT} sessions</option>
              {sessions.map((s) => <option key={s.id} value={s.id}>{sessionLabel(s)}</option>)}
            </select>
          </label>
        )}
        <label className={`block ${tab === 'sessions' ? 'md:col-span-2' : ''}`}>
          <span className="mb-1 block text-[11px] font-bold tracking-[0.07em] text-muted-foreground uppercase">Search</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === 'matches' ? 'Player, session or date' : 'Name, date or status'}
            className="min-h-11 w-full rounded-md border border-border bg-background px-2.5 text-base"
          />
        </label>
      </div>

      {tab === 'matches' && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {chips.map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={filter === v}
              onClick={() => setFilter(v)}
              className={`min-h-10 rounded-full border px-3 text-sm font-semibold ${filter === v ? 'border-primary-ink bg-primary-subtle text-primary-ink' : 'border-border text-muted-foreground'}`}
            >
              {label}{v === 'hidden' && hidden.size > 0 ? ` (${hidden.size})` : ''}
            </button>
          ))}
        </div>
      )}

      {error ? (
        <div role="alert" className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          <p className="font-semibold text-destructive">Couldn&rsquo;t load the data</p>
          <p className="mt-1 text-muted-foreground">{error}</p>
        </div>
      ) : loading && sessions.length === 0 ? (
        <div className="mt-4 h-64 animate-pulse rounded-xl bg-muted" />
      ) : tab === 'matches' ? (
        <>
          <p className="mt-3 mb-2 text-sm text-muted-foreground">
            {visibleMatches.length} of {matches.length} games
            {hidden.size > 0 && <span className="ml-2 font-semibold text-destructive">· {hidden.size} not on any screen</span>}
          </p>
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[11px] font-bold tracking-[0.07em] text-muted-foreground uppercase">
                  {pick === RECENT && <th className="px-3 py-2.5">Session</th>}
                  <th className="px-3 py-2.5 text-right">Game</th>
                  <th className="px-3 py-2.5">Team 1</th>
                  <th className="px-3 py-2.5">Team 2</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Court</th>
                  <th className="px-3 py-2.5">Who won</th>
                  <th className="px-3 py-2.5">Id</th>
                </tr>
              </thead>
              <tbody>
                {visibleMatches.length === 0 && (
                  <tr><td colSpan={8} className="px-3 py-8 text-center text-muted-foreground">No games match these filters.</td></tr>
                )}
                {visibleMatches.map((m) => {
                  const original = matches.find((x) => x.id === m.id)!
                  const e = matchEdits[m.id] ?? {}
                  const s = sessionById.get(m.session_id)
                  const courts = s?.court_count ?? 2
                  const split = s?.split_match_scoring === true
                  const t1Won = m.outcome === 'team1' || m.outcome === '2-0-t1'
                  const t2Won = m.outcome === 'team2' || m.outcome === '2-0-t2'
                  return (
                    <tr key={m.id} className={`border-b border-border last:border-0 ${hidden.has(m.id) ? 'bg-destructive/10' : ''}`}>
                      {pick === RECENT && (
                        <td className="px-3 py-1.5 whitespace-nowrap">
                          {formatSessionDate(s?.date)}
                          <span className="block text-xs text-muted-foreground">{s?.name}</span>
                        </td>
                      )}
                      <td className="px-3 py-1.5 text-right font-semibold tabular-nums">{m.queue_position}</td>
                      <td className="px-3 py-1.5 whitespace-nowrap">
                        <span className={t1Won ? 'font-bold text-gold-ink' : ''}>{pair(m.team1)}</span>
                        {hidden.has(m.id) && <span className="ml-1.5 rounded-full bg-destructive-fill px-2 py-0.5 text-[11px] font-bold text-white">{hidden.get(m.id)}</span>}
                      </td>
                      <td className={`px-3 py-1.5 whitespace-nowrap ${t2Won ? 'font-bold text-gold-ink' : ''}`}>{pair(m.team2)}</td>
                      <td className={`px-3 py-1.5 ${e.status ? changedCell : ''}`}>
                        <select
                          aria-label={`Status of game ${m.queue_position}`}
                          value={m.status}
                          onChange={(ev) => setMatchEdit(original, { status: ev.target.value as MatchStatus })}
                          className={selectClass}
                        >
                          {MATCH_STATUSES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                        </select>
                      </td>
                      <td className={`px-3 py-1.5 ${e.court_number !== undefined ? changedCell : ''}`}>
                        <select
                          aria-label={`Court of game ${m.queue_position}`}
                          value={m.court_number ?? ''}
                          disabled={m.status === 'queued'}
                          onChange={(ev) => setMatchEdit(original, { court_number: ev.target.value === '' ? null : Number(ev.target.value) })}
                          className={selectClass}
                        >
                          <option value="">—</option>
                          {Array.from({ length: Math.max(courts, m.court_number ?? 0) }, (_, i) => i + 1).map((c) => (
                            <option key={c} value={c}>Court {c}</option>
                          ))}
                        </select>
                      </td>
                      <td className={`px-3 py-1.5 ${e.outcome ? changedCell : ''}`}>
                        <select
                          aria-label={`Who won game ${m.queue_position}`}
                          value={m.outcome}
                          onChange={(ev) => setMatchEdit(original, { outcome: ev.target.value as Outcome })}
                          className={`${selectClass} max-w-[190px]`}
                        >
                          {outcomeOptions(split, pair(m.team1), pair(m.team2)).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                        </select>
                      </td>
                      <td className="px-3 py-1.5">
                        <button
                          type="button"
                          title="Copy the full id"
                          onClick={() => { void navigator.clipboard?.writeText(m.id); toast.success('Id copied') }}
                          className="rounded border border-dashed border-border px-1.5 py-0.5 font-mono text-xs text-muted-foreground"
                        >
                          {m.id.slice(0, 8)}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <p className="mt-3 mb-2 text-sm text-muted-foreground">{visibleSessions.length} of {sessions.length} sessions</p>
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[11px] font-bold tracking-[0.07em] text-muted-foreground uppercase">
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Name</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Closed</th>
                  <th className="px-3 py-2.5 text-right">Courts</th>
                  <th className="px-3 py-2.5">Id</th>
                </tr>
              </thead>
              <tbody>
                {visibleSessions.length === 0 && (
                  <tr><td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">No sessions match.</td></tr>
                )}
                {visibleSessions.map((s) => {
                  const e = sessionEdits[s.id] ?? {}
                  const status = e.status ?? s.status
                  const closed = e.closed ?? s.closed_at != null
                  return (
                    <tr key={s.id} className="border-b border-border last:border-0">
                      <td className="px-3 py-1.5 whitespace-nowrap tabular-nums">{formatSessionDate(s.date)}</td>
                      <td className="px-3 py-1.5">{s.name}</td>
                      <td className={`px-3 py-1.5 ${e.status ? changedCell : ''}`}>
                        <select aria-label={`Status of ${s.name}`} value={status} onChange={(ev) => setSessionEdit(s, { status: ev.target.value })} className={selectClass}>
                          {SESSION_STATUSES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                        </select>
                      </td>
                      <td className={`px-3 py-1.5 ${e.closed !== undefined ? changedCell : ''}`}>
                        <select aria-label={`Closed: ${s.name}`} value={closed ? 'yes' : 'no'} onChange={(ev) => setSessionEdit(s, { closed: ev.target.value === 'yes' })} className={selectClass}>
                          <option value="no">Open</option>
                          <option value="yes">Closed</option>
                        </select>
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{s.court_count ?? 2}</td>
                      <td className="px-3 py-1.5">
                        <button
                          type="button"
                          title="Copy the full id"
                          onClick={() => { void navigator.clipboard?.writeText(s.id); toast.success('Id copied') }}
                          className="rounded border border-dashed border-border px-1.5 py-0.5 font-mono text-xs text-muted-foreground"
                        >
                          {s.id.slice(0, 8)}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {pendingCount > 0 && (
        <div className="fixed inset-x-0 z-40 border-t-2 border-gold-ink bg-card px-4 py-3" style={{ bottom: 'var(--tabbar-h, 0px)' }}>
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2">
            <span className="min-w-40 flex-1 text-sm">{lines.length} unsaved change{lines.length === 1 ? '' : 's'}</span>
            <button type="button" onClick={() => { setMatchEdits({}); setSessionEdits({}) }} className="min-h-11 rounded-lg border border-border px-4 text-sm font-semibold">Discard</button>
            <button type="button" onClick={() => setReviewOpen(true)} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">Review &amp; save</button>
          </div>
        </div>
      )}

      <BottomSheet open={reviewOpen} onOpenChange={setReviewOpen} title={`Save ${lines.length} change${lines.length === 1 ? '' : 's'}?`}>
        <ul className="mt-3 space-y-2">
          {lines.map((l) => (
            <li key={l.key} className="rounded-lg bg-muted px-3 py-2 text-sm">
              <span className="font-semibold">{l.what}</span>
              <span className="block">
                <span className="text-muted-foreground line-through">{l.from}</span> &rarr; <span className="font-bold text-primary-ink">{l.to}</span>
              </span>
              {l.warn && <span className="mt-1 block text-xs text-gold-ink">{l.warn}</span>}
            </li>
          ))}
        </ul>
        {blockers.length > 0 && (
          <div role="alert" className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {blockers.map((b) => <p key={b}>{b}</p>)}
          </div>
        )}
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || blockers.length > 0}
            className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save to database'}
          </button>
          <button type="button" onClick={() => setReviewOpen(false)} className="min-h-11 rounded-lg border border-border px-4 text-sm font-semibold">Cancel</button>
        </div>
      </BottomSheet>
    </div>
  )
}

export default DataView

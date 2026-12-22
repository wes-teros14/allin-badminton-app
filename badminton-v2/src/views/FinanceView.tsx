import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { financeSessionsInSeason, summarizeFinanceTotals, useFinanceSessions } from '@/hooks/useFinanceSessions'
import { SeasonSwitcher } from '@/components/SeasonSwitcher'
import { boardScope, currentSeason, localToday, pastSeasons } from '@/lib/season'
import { formatPeso } from '@/utils/formatPeso'
import { SectionHead } from '@/components/ListGroup'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

export default function FinanceView() {
  const { sessions: allSessions, isLoading, fetchError } = useFinanceSessions()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [today] = useState(localToday)
  const options = useMemo(() => [currentSeason(today), ...pastSeasons(today)], [today])
  const season = boardScope(searchParams.get('season'), today).season
  // Totals and rows reset each season, on the leaderboard's season dates.
  const sessions = useMemo(() => financeSessionsInSeason(allSessions, season), [allSessions, season])
  const totals = useMemo(() => summarizeFinanceTotals(sessions), [sessions])

  const showSeason = useCallback((id: string) => {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev)
      // The current season is the default: its URL carries no ?season=.
      if (id === options[0].id) params.delete('season')
      else params.set('season', id)
      return params
    }, { replace: true })
  }, [setSearchParams, options])

  useEffect(() => {
    if (fetchError) toast.error('Could not load finance data. Try refreshing.')
  }, [fetchError])

  const formatDate = (dateStr: string) =>
    new Date(dateStr + 'T00:00:00').toLocaleDateString('en-PH', {
      year: 'numeric', month: 'short', day: 'numeric',
    })

  // Three display states. On fetch failure the hook leaves sessions empty and
  // clears isLoading, so rendering the raw total would show a confident ₱0.00
  // that reads as "exactly break-even" rather than "data did not load".
  // The label comes first: the value is the `p` after it (finance-totals.spec reads `~ p`).
  const renderTotal = (label: string, value: number) => (
    <div className="min-w-0">
      <p className="text-small text-muted-foreground">{label}</p>
      {isLoading ? (
        <div className="mt-1 h-8 w-28 bg-muted rounded-md animate-pulse" />
      ) : fetchError ? (
        <p className="text-display font-[650] text-muted-foreground" aria-label={`${label} unavailable`}>
          &mdash;
        </p>
      ) : (
        <p
          className={`break-words text-display font-[650] tracking-[-0.03em] tabular-nums ${
            value >= 0 ? 'text-foreground' : 'text-destructive'
          }`}
        >
          {formatPeso(value)}
        </p>
      )}
    </div>
  )

  return (
    <div className="max-w-lg lg:max-w-2xl mx-auto px-4 pt-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="text-display font-[650] tracking-[-0.025em]">Finance</h1>
        {options.length > 1 && (
          <SeasonSwitcher value={season.id} options={options} onChange={showSeason} />
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4">
        {renderTotal('All Sessions', totals.allSessions)}
        {renderTotal('Completed', totals.completed)}
      </div>

      <SectionHead>Sessions</SectionHead>
      <div className="overflow-hidden rounded-box border border-border bg-card">
        {isLoading ? (
          <div className="space-y-2 p-3.5">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-11 bg-muted rounded-md animate-pulse" />
            ))}
          </div>
        ) : sessions.length === 0 ? (
          <p className="px-3.5 py-4 text-body text-muted-foreground">
            <span className="block font-semibold text-foreground">
              {allSessions.length === 0 ? 'No sessions yet' : `No sessions in ${season.id} yet`}
            </span>
            Finance data shows here when you create a session.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-3.5">Session</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                {/* Revenue and Cost hide on a phone; the cells stay in the DOM, so Net Cash
                    stays the fifth cell (finance-totals.spec reads td 4). */}
                <TableHead className="hidden text-right sm:table-cell">Revenue</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Cost</TableHead>
                <TableHead className="pr-3.5 text-right">Net Cash</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.map((s) => (
                <TableRow
                  key={s.sessionId}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => navigate(`/finance/${s.sessionId}`)}
                >
                  <TableCell className="max-w-0 w-full py-2.5 pl-3.5">
                    <Link
                      to={`/finance/${s.sessionId}`}
                      onClick={(e) => e.stopPropagation()}
                      className="block min-h-11 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="block text-body font-semibold text-foreground">{formatDate(s.date)}</span>
                      <span className="block break-words whitespace-normal text-small text-muted-foreground">{s.name}</span>
                    </Link>
                  </TableCell>
                  <TableCell className="py-2.5 text-right text-small text-muted-foreground">
                    {/* Out of those who owe: players on the "don't pay" list are counted
                        separately, so a session you played in can still read complete. */}
                    <span className={s.paidCount < s.dueCount ? 'font-semibold text-destructive' : ''}>
                      {s.paidCount} / {s.dueCount}
                    </span>
                    {s.exemptCount > 0 && (
                      <span className="block text-cap">{s.exemptCount} no fee</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden py-2.5 text-right text-small sm:table-cell">{formatPeso(s.revenue)}</TableCell>
                  <TableCell className="hidden py-2.5 text-right text-small sm:table-cell">{formatPeso(s.totalCost)}</TableCell>
                  <TableCell
                    className={`py-2.5 pr-3.5 text-right text-body font-semibold ${
                      s.profit >= 0 ? 'text-foreground' : 'text-destructive'
                    }`}
                  >
                    {formatPeso(s.profit)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { ChevronLeft } from '@/components/icons'
import { RankDisc } from '@/components/RankDisc'
import { useAuth } from '@/hooks/useAuth'
import { useSeasonBadges, useSeasonStats, useWhereYouFinished } from '@/hooks/useSeasonStats'
import { useSeasonStatus } from '@/hooks/useSeasonStatus'
import { boardScope, localToday, type Season } from '@/lib/season'
import { seasonRange } from '@/lib/seasonCopy'
import { resolvePastSeason } from '@/lib/yearInReview'
import { SeasonSections, SectionError, SectionHeader } from '@/components/profile/SeasonSections'

/**
 * "Your 2026 season": the signed-in player's own ended season. No player id in the route, so nobody else's
 * page can be opened. The current season, an unknown id, or a season the player never played sends them
 * back to My Profile.
 */
export function YearInReviewView() {
  const { seasonId } = useParams()
  const [today] = useState(localToday)
  const season = resolvePastSeason(seasonId, today)
  if (!season) return <Navigate to="/profile" replace />
  return <YearPage key={season.id} season={season} today={today} />
}

function YearPage({ season, today }: { season: Season; today: string }) {
  const { user, isLoading: authLoading } = useAuth()
  const scope = useMemo(() => boardScope(season.id, today), [season.id, today])
  const stats = useSeasonStats(user?.id, scope)
  // The board reads wait until the stats show this player played the season; otherwise the page redirects.
  const playedId = stats.stats && stats.stats.sessionsAttended > 0 ? user?.id : undefined
  const badgesLoad = useSeasonBadges(playedId, scope)
  const finishLoad = useWhereYouFinished(playedId, scope)
  // Those reads never start while the stats have failed, so they carry the stats' error and its Retry
  // instead of a skeleton that would wait forever. Retrying the stats starts them once it succeeds.
  const badges = stats.error ? { ...badgesLoad, error: stats.error, refresh: stats.refresh } : badgesLoad
  const finish = stats.error ? { ...finishLoad, error: stats.error, refresh: stats.refresh } : finishLoad
  const { status, retry } = useSeasonStatus(scope)

  if (authLoading) return <div className="p-6">Loading…</div>
  // My Profile carries the sign-in prompt.
  if (!user) return <Navigate to="/profile" replace />
  // A season this player has no played session in has no page.
  if (stats.stats && stats.stats.sessionsAttended === 0) return <Navigate to="/profile" replace />

  const whereYouFinished = (
    <section>
      <SectionHeader title="Where you finished" />
      {finish.error ? (
        <SectionError what="your places" onRetry={finish.refresh} />
      ) : finish.rows === null ? (
        <div className="h-24 rounded-lg bg-muted animate-pulse" />
      ) : finish.rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">You didn’t place on a {season.id} board.</p>
      ) : (
        <ul className="px-list divide-y divide-border border-y border-border">
          {finish.rows.map((row) => (
            <li key={row.board} className="flex min-h-12 items-center gap-3 py-2">
              <RankDisc rank={row.rank} />
              <span className="min-w-0 flex-1 break-words text-body font-medium text-foreground">{row.board}</span>
              <span className="shrink-0 text-small text-muted-foreground tabular-nums">{row.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )

  return (
    <div className="mx-auto max-w-lg space-y-7 px-5 pt-3 pb-8">
      <div>
        <Link
          to="/profile"
          className="-ml-2 inline-flex min-h-11 items-center gap-0.5 rounded-md px-1 text-sm font-semibold text-primary-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Profile
        </Link>
        <h1 className="mt-1 text-display font-[650] tracking-[-0.025em]">Your {season.id} season</h1>
        {status.kind === 'error' ? (
          <div className="mt-3"><SectionError what="this season’s dates" onRetry={retry} /></div>
        ) : status.kind === 'loading' ? (
          <div className="mt-1.5 h-4 w-36 rounded bg-muted animate-pulse" />
        ) : (
          <p className="mt-0.5 text-small text-muted-foreground tabular-nums">
            {[seasonRange(status.played), 'final'].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>

      <SeasonSections scope={scope} stats={stats} badges={badges} afterStats={whereYouFinished} statsTitle="Stats" />
    </div>
  )
}

export default YearInReviewView

/**
 * One player's season: big stats first, then Cheered for, Awards, Best partners and Toughest opponents. My Profile
 * passes the current season and the year page passes a past one; there is no second layout to keep in sync.
 * Ruled lists, no card inside the page (redesign 2026-12-21, temporary_files/modern-ui-whole-app.html).
 */

import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { BADGE_HOLD_SESSIONS, type BoardScope } from '@/lib/season'
import { switcherLabel } from '@/lib/seasonCopy'
import { ordinal } from '@/lib/celebrationLabels'
import { cheerSharePct } from '@/lib/cheerShare'
import { CHEER_CATEGORIES, signatureCheer } from '@/lib/cheerTypes'
import { GlyphIcon } from '@/components/GlyphIcon'
import { RankDisc } from '@/components/RankDisc'
import type { CheerStatsRow } from '@/lib/leaderboardData'
import type { Badge } from '@/lib/seasonBadges'
import type { SeasonBadgesLoad, SeasonStatsLoad } from '@/hooks/useSeasonStats'

/** A section head: sentence case, 13 px, muted. With `scope`, the season label sits on the right. */
export function SectionHeader({ title, scope }: { title: string; scope?: BoardScope }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <h2 className="text-small font-semibold text-muted-foreground">{title}</h2>
      {scope && (
        <span className="shrink-0 text-small text-muted-foreground">
          {switcherLabel(scope.season, scope.isCurrent)}
        </span>
      )}
    </div>
  )
}

/** A failed read in place of a section. Never rendered as zeros or "nothing yet". */
export function SectionError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-box border border-border bg-card px-4 py-4 text-center">
      <p className="text-sm font-semibold text-foreground">Couldn’t load {what}</p>
      <Button variant="outline" onClick={onRetry} className="mt-3 min-h-11 px-5">
        Retry
      </Button>
    </div>
  )
}

/** One big figure: the number leads, the label sits under it. A trailing "%" is set smaller. */
function StatFigure({ value, label }: { value: string; label: string }) {
  const pct = value.endsWith('%')
  return (
    <div className="min-w-0">
      <p className="text-display font-[650] tracking-[-0.03em] tabular-nums">
        {pct ? value.slice(0, -1) : value}
        {pct && <span className="text-title">%</span>}
      </p>
      <p className="mt-0.5 text-small text-muted-foreground">{label}</p>
    </div>
  )
}

function RankList({ label, items, subLabel, plainRanks = false }: {
  label: string
  /** Numbered discs only, no bunnies (owner, 2026-12-21: not for Toughest opponents). */
  plainRanks?: boolean
  items: Array<{ nameSlug: string; count: number }>
  subLabel: (count: number) => string
}) {
  return (
    <section>
      <SectionHeader title={label} />
      {items.length === 0 ? (
        <p className="border-y border-border py-3 text-sm text-muted-foreground">None yet</p>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {items.map((item, i) => (
            <li key={i} className="flex min-h-12 items-center gap-3 py-2">
              <RankDisc rank={i + 1} plain={plainRanks} />
              <span className="min-w-0 flex-1 truncate text-body font-medium">{item.nameSlug}</span>
              <span className="shrink-0 text-small text-muted-foreground tabular-nums">{subLabel(item.count)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/**
 * What this player is cheered for: their strongest cheer type, and a bar
 * showing how their received cheers split across all six.
 *
 * A share rather than a count, for the same reason the boards are — cheering
 * is compulsory after every game, so a raw total only says how many matches
 * someone played. The segments add to 100%: every cheer counts toward its
 * total and exactly one category.
 */
export function CheerSignature({ stats }: { stats: CheerStatsRow | null; scope?: BoardScope }) {
  if (!stats || stats.cheers_received <= 0) return null

  const signature = signatureCheer(stats)
  if (!signature) return null

  return (
    <section>
      <SectionHeader title="Cheered for" />
      <div className="space-y-2.5">
        <div className="flex items-center gap-2.5">
          <GlyphIcon emoji={signature.emoji} size={18} />
          <p className="min-w-0 flex-1 truncate text-body font-semibold">{signature.name}</p>
          <p className="shrink-0 text-small text-muted-foreground tabular-nums">
            <b className="text-body font-semibold text-foreground">{cheerSharePct(signature.of(stats), stats.cheers_received)}%</b>
            {' '}of {stats.cheers_received} cheers received
          </p>
        </div>

        <div
          className="flex h-1.5 overflow-hidden rounded-full bg-secondary"
          role="img"
          aria-label={CHEER_CATEGORIES
            .filter((c) => c.of(stats) > 0)
            .map((c) => `${c.name} ${cheerSharePct(c.of(stats), stats.cheers_received)} percent`)
            .join(', ')}
        >
          {CHEER_CATEGORIES.map((category) => {
            const pct = cheerSharePct(category.of(stats), stats.cheers_received)
            if (pct <= 0) return null
            return (
              <span
                key={category.slug}
                style={{ width: `${pct}%`, backgroundColor: category.color }}
                className="h-full"
              />
            )
          })}
        </div>

        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {CHEER_CATEGORIES.filter((c) => c.of(stats) > 0).map((category) => (
            <span key={category.slug} className="inline-flex items-center gap-1.5 text-cap text-muted-foreground">
              <span
                className="h-2 w-2 shrink-0 rounded-[2px]"
                style={{ backgroundColor: category.color }}
                aria-hidden="true"
              />
              {category.name}
              <span className="font-semibold text-foreground tabular-nums">
                {cheerSharePct(category.of(stats), stats.cheers_received)}%
              </span>
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

function BadgeList({ badges }: { badges: Badge[] }) {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {badges.map((a) => (
        <li key={a.label} className="flex min-h-12 items-center gap-3 py-2">
          <GlyphIcon emoji={a.emoji} size={18} />
          <span className="text-body font-medium">{a.label}</span>
        </li>
      ))}
    </ul>
  )
}

function Awards({ scope, badges }: { scope: BoardScope; badges: SeasonBadgesLoad }) {
  let body: ReactNode
  if (badges.error) body = <SectionError what="your awards" onRetry={badges.refresh} />
  else if (badges.badges === null) body = <div className="h-12 rounded-lg bg-muted animate-pulse" />
  else if (badges.held) {
    body = (
      <p className="text-sm text-muted-foreground">
        Award badges appear after the season’s {ordinal(BADGE_HOLD_SESSIONS)} session.
      </p>
    )
  } else if (badges.badges.length > 0) body = <BadgeList badges={badges.badges} />
  else if (scope.isCurrent) body = <p className="text-sm text-muted-foreground">No awards yet — keep playing!</p>
  else body = <p className="text-sm text-muted-foreground">No awards in {scope.season.id}.</p>

  return (
    <section>
      <SectionHeader title="Awards" />
      {body}
    </section>
  )
}

/** The season label and the three big figures. The error and the skeleton for every stats section live here. */
function BigStats({ title, stats, lead }: { title: string; stats: SeasonStatsLoad; lead: string | null }) {
  const s = stats.stats
  let body: ReactNode
  if (stats.error) body = <SectionError what="your stats" onRetry={stats.refresh} />
  else if (!s) body = <div className="h-[60px] rounded-lg bg-muted animate-pulse" />
  else {
    body = (
      <>
        {lead && <p className="mb-3 text-sm text-muted-foreground">{lead}.</p>}
        <div className="grid grid-cols-3 gap-2">
          <StatFigure value={String(s.sessionsAttended)} label={s.sessionsAttended === 1 ? 'session' : 'sessions'} />
          <StatFigure value={String(s.gamesPlayed)} label={s.gamesPlayed === 1 ? 'game' : 'games'} />
          <StatFigure
            value={s.gamesPlayed > 0 ? `${s.winRate}%` : '—'}
            label={s.gamesPlayed > 0 ? `won · ${s.wins}W ${s.gamesPlayed - s.wins}L` : 'no games yet'}
          />
        </div>
      </>
    )
  }

  return (
    <section>
      <SectionHeader title={title} />
      {body}
    </section>
  )
}

/**
 * The season's sections. `stats` and `badges` are the hooks' load states, so each section shows its own
 * loading skeleton or error. `lead` is a line above the big stats, e.g. "Your 2027 season starts with the
 * Nov 22 session" while the season has nothing played yet. `afterStats` goes between the big stats and the
 * lists (the year page puts "Where you finished" there). `statsTitle` heads the big stats; it defaults to
 * "2027 season", which the year page replaces because its page title already names the season.
 */
export function SeasonSections({
  scope,
  stats,
  badges,
  lead = null,
  afterStats,
  statsTitle,
}: {
  scope: BoardScope
  stats: SeasonStatsLoad
  badges: SeasonBadgesLoad
  lead?: string | null
  afterStats?: ReactNode
  statsTitle?: string
}) {
  const s = stats.error ? null : stats.stats
  return (
    <>
      <BigStats title={statsTitle ?? `${scope.season.id} season`} stats={stats} lead={lead} />
      {afterStats}
      <CheerSignature stats={stats.error ? null : stats.cheers} />
      <Awards scope={scope} badges={badges} />
      {s && (
        <>
          <RankList
            label="Best partners"
            items={s.bestPartners.map((p) => ({ nameSlug: p.nameSlug, count: p.wins }))}
            subLabel={(w) => `${w} win${w !== 1 ? 's' : ''} together`}
          />
          <RankList
            label="Toughest opponents"
            plainRanks
            items={s.toughestOpponents.map((o) => ({ nameSlug: o.nameSlug, count: o.losses }))}
            subLabel={(l) => `Lost ${l}×`}
          />
        </>
      )}
    </>
  )
}

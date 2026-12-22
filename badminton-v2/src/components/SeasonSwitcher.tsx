import type { Season } from '@/lib/season'
import { switcherLabel } from '@/lib/seasonCopy'

/**
 * The Leaderboard's season choice: "2027 season | 2026". `options` is current season first, then each past
 * season newest first. A small two-part switch (square corners, not a pill — 2026-11-24 pattern ban). The selected
 * part is filled with the text colour (POC `p-switch`). The buttons keep a 44px hit area while they look 30px.
 */
export function SeasonSwitcher({
  value,
  options,
  onChange,
}: {
  value: string
  options: Season[]
  onChange: (id: string) => void
}) {
  return (
    <div role="group" aria-label="Season" className="inline-flex shrink-0 rounded-md border border-border">
      {options.map((season, i) => {
        const isOn = season.id === value
        return (
          <button
            key={season.id}
            type="button"
            aria-pressed={isOn}
            onClick={() => onChange(season.id)}
            className={`relative whitespace-nowrap px-[11px] py-[6px] text-small font-semibold tabular-nums transition-colors first:rounded-l-[calc(var(--radius-md)-1px)] last:rounded-r-[calc(var(--radius-md)-1px)] after:absolute after:inset-x-0 after:-inset-y-2 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
              i > 0 ? 'border-l border-border' : ''
            } ${
              isOn
                ? 'bg-foreground text-background'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {switcherLabel(season, i === 0)}
          </button>
        )
      })}
    </div>
  )
}

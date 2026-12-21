import { RefreshCw } from 'lucide-react'
import { DateTile } from '@/components/DateTile'
import { SessionMeta } from '@/components/SessionMeta'

interface Props {
  sessionName: string
  sessionDate: string
  sessionVenue: string | null
  sessionTime: string | null
  sessionDuration?: string | null
  price?: number | null
  courtCount?: number | null
  /** The session is in play: the date tile turns purple and price and courts drop out (owner rule). */
  live?: boolean
  /** Live-update state. The header says so when it is not connected, beside the refresh button. */
  connection?: 'connected' | 'reconnecting' | 'disconnected'
  onRefresh?: () => void
}

/**
 * Session page header: small date tile, the session name, and its facts on one muted line. Redesign
 * 2026-12-21: the full-width purple slab went, because it pushed the courts below the fold. The facts use
 * the same SessionMeta line as the Sessions list, so both screens show a session the same way.
 */
export function PlayerScheduleHeader({
  sessionName,
  sessionDate,
  sessionVenue,
  sessionTime,
  sessionDuration,
  price,
  courtCount,
  live = false,
  connection = 'connected',
  onRefresh,
}: Props) {
  return (
    <div className="border-b border-border">
      <div className="mx-auto flex max-w-sm items-center gap-3.5 px-5 py-4 sm:max-w-md md:max-w-lg">
        <DateTile date={sessionDate} live={live} size="sm" />
        <div className="min-w-0 flex-1">
          <h1 className="text-title font-[650] leading-tight tracking-[-0.02em]">{sessionName}</h1>
          <SessionMeta
            className="mt-1"
            time={sessionTime}
            duration={sessionDuration}
            price={price}
            courtCount={courtCount}
            venue={sessionVenue}
            hideCost={live}
          />
        </div>
        {connection !== 'connected' && (
          <span className={`shrink-0 text-cap font-semibold ${connection === 'reconnecting' ? 'text-gold-ink' : 'text-muted-foreground'}`}>
            {connection === 'reconnecting' ? 'Reconnecting…' : 'Offline'}
          </span>
        )}
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh"
            className="-mr-2.5 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out-quint hover:bg-muted hover:text-foreground active:scale-[0.97] motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RefreshCw className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}

/** Same shape as the header while the schedule loads, so the page does not jump. */
export function PlayerScheduleHeaderSkeleton() {
  return (
    <div className="border-b border-border" aria-hidden="true">
      <div className="mx-auto flex max-w-sm items-center gap-3.5 px-5 py-4 sm:max-w-md md:max-w-lg">
        <div className="h-[52px] w-10 shrink-0 rounded-md bg-muted animate-pulse" />
        <div className="flex-1 space-y-2">
          <div className="h-5 w-2/3 rounded bg-muted animate-pulse" />
          <div className="h-3.5 w-1/2 rounded bg-muted animate-pulse" />
        </div>
      </div>
    </div>
  )
}

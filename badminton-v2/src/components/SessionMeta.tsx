import type { ComponentType, ReactNode } from 'react'
import { Clock, MapPin, PhilippinePeso } from 'lucide-react'
import { CourtIcon } from '@/components/CourtIcon'
import { formatSessionTime } from '@/lib/sessionStamp'

type IconType = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>

/** One fact with its muted 14 px icon, kept on one line. */
export function MetaItem({ icon: Icon, children }: { icon: IconType; children: ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap">
      <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="truncate">{children}</span>
    </span>
  )
}

/**
 * The facts of a session in one muted line that wraps: time · length, price, courts, place. The date is not
 * here: the DateTile beside it shows it. `hideCost` drops price and courts (live session headers, owner rule).
 */
export function SessionMeta({
  time,
  duration,
  price,
  courtCount,
  venue,
  hideCost = false,
  className = '',
}: {
  time?: string | null
  duration?: string | number | null
  price?: number | null
  courtCount?: number | null
  venue?: string | null
  hideCost?: boolean
  className?: string
}) {
  const clock = formatSessionTime(time)
  const timeText = [clock, duration ? `${duration} hrs` : null].filter(Boolean).join(' · ')
  const showPrice = !hideCost && price != null
  const showCourts = !hideCost && courtCount != null
  if (!timeText && !showPrice && !showCourts && !venue) return null
  return (
    <p className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13.5px] leading-snug text-muted-foreground tabular-nums ${className}`}>
      {timeText && <MetaItem icon={Clock}>{timeText}</MetaItem>}
      {showPrice && <MetaItem icon={PhilippinePeso}>{price}</MetaItem>}
      {showCourts && (
        <MetaItem icon={CourtIcon}>
          {courtCount}
          <span className="sr-only"> {courtCount === 1 ? 'court' : 'courts'}</span>
        </MetaItem>
      )}
      {venue && <MetaItem icon={MapPin}>{venue}</MetaItem>}
    </p>
  )
}

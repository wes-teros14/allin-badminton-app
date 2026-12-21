import type { ReactNode } from 'react'
import timeIcon from '@/assets/pixel-icons/meta-time.png'
import priceIcon from '@/assets/pixel-icons/meta-price.png'
import courtsIcon from '@/assets/pixel-icons/meta-courts.png'
import placeIcon from '@/assets/pixel-icons/meta-place.png'

/**
 * One fact with its pixel-art icon, kept on one line. The icons are 16 x 16 palette PNGs (source:
 * scripts/pixel-icons/gen_meta.py and gen_peso.py), so they show at 16 px: any other size blurs the pixels.
 */
export function MetaItem({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap">
      <img src={icon} alt="" width={16} height={16} className="h-4 w-4 shrink-0 [image-rendering:pixelated]" />
      <span className="truncate">{children}</span>
    </span>
  )
}

/**
 * The facts of a session in one muted line that wraps: length, price, courts, place. The date and the start time
 * are not here: the DateTile beside it shows them. `hideCost` drops price and courts (live session headers, owner rule).
 */
export function SessionMeta({
  duration,
  price,
  courtCount,
  venue,
  hideCost = false,
  className = '',
}: {
  duration?: string | number | null
  price?: number | null
  courtCount?: number | null
  venue?: string | null
  hideCost?: boolean
  className?: string
}) {
  const timeText = duration ? `${duration} hrs` : null
  const showPrice = !hideCost && price != null
  const showCourts = !hideCost && courtCount != null
  if (!timeText && !showPrice && !showCourts && !venue) return null
  return (
    <p className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13.5px] leading-snug text-muted-foreground tabular-nums ${className}`}>
      {timeText && <MetaItem icon={timeIcon}>{timeText}</MetaItem>}
      {showPrice && <MetaItem icon={priceIcon}>{price}</MetaItem>}
      {showCourts && (
        <MetaItem icon={courtsIcon}>
          {courtCount}
          <span className="sr-only"> {courtCount === 1 ? 'court' : 'courts'}</span>
        </MetaItem>
      )}
      {venue && <MetaItem icon={placeIcon}>{venue}</MetaItem>}
    </p>
  )
}

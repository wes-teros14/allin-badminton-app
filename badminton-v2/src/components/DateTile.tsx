import { dateTileParts, formatSessionTimeShort } from '@/lib/sessionStamp'

/**
 * A calendar page for a session: weekday, day, month ("THU / 19 / NOV"). Owner's pick from the redesign POC
 * (2026-12-21). `live` fills it with the brand purple, so the session in play
 * stands out; the others sit on a purple tint (owner, 2026-12-21: old colours + accents). The full date is in the sr-only text, so a screen reader hears "Thursday, November 19". `time` adds a fourth line ("7 PM", "7:30 PM").
 */
export function DateTile({
  date,
  time,
  live = false,
  size = 'md',
  className = '',
}: {
  date: string | null | undefined
  time?: string | null
  live?: boolean
  size?: 'md' | 'sm'
  className?: string
}) {
  const parts = dateTileParts(date)
  const clock = formatSessionTimeShort(time)
  if (!parts) return null
  const long = new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  const box = size === 'md' ? 'w-[50px] pixel:w-15 rounded-lg pt-1.5 pb-[7px]' : 'w-10 pixel:w-12 rounded-md py-[5px]'
  const small = size === 'md' ? 'text-[10.5px]' : 'text-[9px]'
  const big = size === 'md' ? 'my-[3px] text-[22px]' : 'my-0.5 text-[17px]'
  const tone = live ? 'bg-primary text-primary-foreground' : 'bg-primary-subtle text-foreground'
  const smallTone = live ? 'text-primary-foreground/80' : 'text-primary-ink'
  return (
    <span className={`px-stub flex-none text-center leading-none ${live ? 'px-stub-live' : ''} ${box} ${tone} ${className}`}>
      <span className="sr-only">{clock ? `${long}, ${clock}` : long}</span>
      <span aria-hidden="true" className={`block font-semibold tracking-[0.08em] ${small} ${smallTone}`}>{parts.weekday}</span>
      <span aria-hidden="true" className={`px-stub-day block font-semibold tracking-[-0.02em] tabular-nums ${big}`}>{parts.day}</span>
      <span aria-hidden="true" className={`block font-semibold tracking-[0.08em] ${small} ${smallTone}`}>{parts.month}</span>
      {clock && (
        <span aria-hidden="true" className={`mx-1.5 mt-1.5 block whitespace-nowrap border-t border-current/20 pt-1.5 font-semibold tabular-nums ${small}`}>{clock}</span>
      )}
    </span>
  )
}

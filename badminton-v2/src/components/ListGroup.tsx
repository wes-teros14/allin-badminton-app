/**
 * Small layout parts for the admin screens (redesign phase 2): a section head and a
 * grouped list box. One container level only: do not put a ListGroup inside a card.
 */
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Press feedback for buttons. Add it to buttons only, not to rows or links. */
export const PRESS = 'transition-transform duration-150 ease-out-quint active:scale-[0.97] motion-reduce:transform-none'

/** Sentence case, 13 px, 600, muted. Sits above a group or a list. */
export function SectionHead({ children, action, className, as: Tag = 'h2', id }: {
  children: ReactNode
  /** Optional item at the right end, e.g. a count or a small link. */
  action?: ReactNode
  className?: string
  as?: 'h2' | 'h3'
  id?: string
}) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3 px-1 pt-5 pb-2', className)}>
      <Tag id={id} className="text-small font-semibold text-muted-foreground">{children}</Tag>
      {action}
    </div>
  )
}

/** One bordered box that holds ruled rows. */
export function ListGroup({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('divide-y divide-border overflow-hidden rounded-box border border-border bg-card', className)}>
      {children}
    </div>
  )
}

/** A short line under a group that says how it behaves (e.g. "Saved as soon as you change it"). */
export function GroupNote({ children }: { children: ReactNode }) {
  return <p className="px-1 pt-2 text-small text-muted-foreground">{children}</p>
}

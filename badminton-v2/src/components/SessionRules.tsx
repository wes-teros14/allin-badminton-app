import { splitRuleLead, splitSessionNotes } from '@/lib/sessionNotes'
import { cn } from '@/lib/utils'

/**
 * One quiet line for the session rules. A pipe list keeps each rule's figure in semibold; prose stays as
 * written. Every screen that shows the session notes uses this, so the format is the same everywhere.
 */
export function SessionRules({ notes, className }: { notes: string; className?: string }) {
  const rules = splitSessionNotes(notes)
  return (
    <p className={cn('break-words text-small leading-snug text-muted-foreground tabular-nums', className)}>
      {rules
        ? rules.map((rule, i) => {
            const { figure, rest } = splitRuleLead(rule)
            return (
              <span key={i}>
                {i > 0 && <span aria-hidden="true"> · </span>}
                {figure && <b className="font-semibold">{figure} </b>}
                {rest}
              </span>
            )
          })
        : notes}
    </p>
  )
}

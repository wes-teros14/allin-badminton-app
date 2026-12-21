import { useState } from 'react'
import { toast } from 'sonner'
import type { CheerType } from '@/types/app'
import type { PendingMatchCheer } from '@/hooks/useMatchCheers'
import { GlyphIcon } from '@/components/GlyphIcon'
import { Avatar } from '@/components/Avatar'
import { CHEER_CATEGORIES } from '@/lib/cheerTypes'

interface CheersPanelProps {
  cheerTypes: CheerType[]
  pendingMatch: PendingMatchCheer
  isLoading: boolean
  remainingCount: number
  submitCheer: (matchId: string, receiverId: string, cheerTypeId: string) => Promise<void>
}

export function CheersPanel({
  cheerTypes,
  pendingMatch,
  isLoading,
  remainingCount,
  submitCheer,
}: CheersPanelProps) {
  const [submitting, setSubmitting] = useState(false)
  const [skippedIds, setSkippedIds] = useState<Set<string>>(new Set())

  const pending = pendingMatch.players.filter(
    p => !pendingMatch.cheersGivenTo.includes(p.playerId) && !skippedIds.has(p.playerId)
  )
  const current = pending[0] ?? null
  const totalPlayers = pendingMatch.players.length
  const cheeredCount = pendingMatch.players.length - pending.length

  async function handleCheer(cheerTypeId: string) {
    if (!current || submitting) return
    setSubmitting(true)
    try {
      await submitCheer(pendingMatch.matchId, current.playerId, cheerTypeId)
      setSkippedIds(new Set()) // reset skips on successful cheer (data reloads)
    } catch {
      toast.error('Could not send cheer. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleSkip() {
    if (!current) return
    setSkippedIds(prev => new Set(prev).add(current.playerId))
  }

  if (isLoading) {
    return (
      <div className="max-w-sm mx-auto px-4 pt-6 space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-24 bg-muted rounded-xl animate-pulse" />
        ))}
      </div>
    )
  }

  if (!current) {
    // All players skipped — show a nudge
    return (
      <div className="max-w-sm mx-auto px-4 pt-10 text-center space-y-3">
        <p className="text-muted-foreground text-sm">You skipped all players for this game.</p>
        <button
          onClick={() => setSkippedIds(new Set())}
          className="min-h-11 text-sm font-semibold text-primary-ink"
        >
          Go back and give cheers
        </button>
      </div>
    )
  }

  // One part per player to cheer; parts fill up to the current one, so "cheer 2 of 3" shows two filled parts.
  const parts = Array.from({ length: totalPlayers }, (_, i) => i <= cheeredCount)

  return (
    <div className="max-w-sm mx-auto px-4 pt-6 pb-10">
      {/* Header: who you cheer, where you are, then the question. No card — the rows are the content. */}
      <div className="flex items-center gap-3">
        {/* No photo in the pending-cheer data, so this is the name-coloured initial disc. */}
        <Avatar url={null} name={current.displayName} size={44} />
        <div className="min-w-0">
          <p className="text-small text-muted-foreground tabular-nums">
            Game {pendingMatch.gameNumber} done · cheer {cheeredCount + 1} of {totalPlayers}
          </p>
          <h2 className="mt-0.5 text-title font-[650] leading-tight tracking-[-0.02em] text-balance">
            What did {current.displayName} do well?
          </h2>
        </div>
      </div>

      <div className="mt-4 mb-3 grid gap-1" style={{ gridTemplateColumns: `repeat(${Math.max(totalPlayers, 1)}, 1fr)` }} aria-hidden="true">
        {parts.map((done, i) => (
          <span key={i} className={`h-1 rounded-full ${done ? 'bg-primary-ink' : 'bg-secondary'}`} />
        ))}
      </div>

      <div className="border-t border-border">
        {cheerTypes.map(ct => (
          <button
            key={ct.id}
            disabled={submitting}
            onClick={() => handleCheer(ct.id)}
            className="flex min-h-[52px] w-full items-center gap-3.5 border-b border-border px-0.5 py-2.5 text-left text-body font-medium transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none disabled:opacity-50"
          >
            <GlyphIcon emoji={ct.emoji} swatch />
            <span className="flex min-w-0 flex-col">
              <span>{ct.name}</span>
              <span className="mt-0.5 text-small font-normal leading-snug text-muted-foreground text-pretty">
                {CHEER_CATEGORIES.find(c => c.slug === ct.slug)?.blurb}
              </span>
            </span>
          </button>
        ))}
      </div>

      <button
        onClick={handleSkip}
        disabled={submitting}
        className="mt-1 min-h-11 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
      >
        Skip {current.displayName}
      </button>

      {remainingCount > 1 && (
        <p className="mt-2 text-small text-muted-foreground tabular-nums">
          {remainingCount} games still to cheer
        </p>
      )}
    </div>
  )
}

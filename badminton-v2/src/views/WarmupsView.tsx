/**
 * /profile/warmups and /profile/cooldown — the warmup and cool-down routines (migrations 107, 109), opened from
 * My Profile. Every signed-in player reads them; admins edit them on Settings. Each row opens its video (any site) in a new tab; a row without a link
 * is listed but not tappable.
 */
import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { ChevronLeft, Play } from '@/components/icons'
import { useAuth } from '@/hooks/useAuth'
import { SectionError } from '@/components/profile/SeasonSections'
import { WarmupText } from '@/components/WarmupDose'
import { ROUTINES, doseSpoken, exerciseCountText, fetchWarmups, type Routine, type WarmupExercise } from '@/lib/warmups'

/** The play mark: 40 px, the whole row is the link. A row without a video keeps the space so the text lines up. */
function PlayMark({ linked }: { linked: boolean }) {
  return linked ? (
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-primary-ink" aria-hidden="true">
      <Play className="ml-0.5 h-4 w-4 fill-current" strokeWidth={0} />
    </span>
  ) : (
    <span className="h-10 w-10 shrink-0" aria-hidden="true" />
  )
}

function ExerciseRow({ exercise, index }: { exercise: WarmupExercise; index: number }) {
  const body = (
    <>
      <span className="w-[18px] shrink-0 text-small text-muted-foreground tabular-nums">{index + 1}</span>
      <span className="min-w-0 flex-1"><WarmupText exercise={exercise} /></span>
      <PlayMark linked={!!exercise.videoUrl} />
    </>
  )
  const row = 'flex min-h-16 items-center gap-3 py-3 pl-5 pr-3'
  return (
    <li>
      {exercise.videoUrl ? (
        <a
          href={exercise.videoUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${exercise.name}, ${doseSpoken(exercise)}. Opens the video`}
          className={`${row} transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`}
        >
          {body}
        </a>
      ) : (
        <div className={row}>{body}</div>
      )}
    </li>
  )
}

function WarmupsView({ routine }: { routine: Routine }) {
  const meta = ROUTINES[routine]
  const { user, isLoading: authLoading } = useAuth()
  const [exercises, setExercises] = useState<WarmupExercise[] | null>(null)
  const [error, setError] = useState(false)

  const load = useCallback(() => {
    setError(false)
    setExercises(null)
    fetchWarmups(routine).then(setExercises, () => setError(true))
  }, [routine])

  useEffect(() => {
    if (user) load()
  }, [user, load])

  if (!authLoading && !user) return <Navigate to="/profile" replace />

  return (
    <div className="mx-auto max-w-lg px-5 pt-3 pb-8">
      <Link
        to="/profile"
        className="-ml-2 inline-flex min-h-11 items-center gap-0.5 rounded-md px-1 text-sm font-semibold text-primary-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        Profile
      </Link>
      <div className="mt-1 mb-4 flex items-baseline justify-between gap-3">
        <h1 className="text-display font-[650] tracking-[-0.025em]">{meta.title}</h1>
        {exercises !== null && !error && (
          <span className="shrink-0 text-small text-muted-foreground tabular-nums">{exerciseCountText(exercises.length)}</span>
        )}
      </div>

      {error ? (
        <SectionError what={meta.what} onRetry={load} />
      ) : exercises === null ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-80 rounded-lg bg-muted animate-pulse" />
        </div>
      ) : (
        exercises.length > 0 && (
          <ol className="px-list -mx-5 divide-y divide-border border-y border-border">
            {exercises.map((e, i) => <ExerciseRow key={e.id} exercise={e} index={i} />)}
          </ol>
        )
      )}
    </div>
  )
}

export default WarmupsView

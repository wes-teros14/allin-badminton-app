/**
 * /profile/warmups and /profile/cooldown — the warmup and cool-down routines (migrations 107, 109), opened from
 * My Profile. Every signed-in player reads them; admins edit them on Settings. Each row opens its video (any site) in a new tab; a row without a link
 * is listed but not tappable.
 */
import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { ChevronLeft, Play } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { SectionError } from '@/components/profile/SeasonSections'
import { WarmupText } from '@/components/WarmupDose'
import { ROUTINES, doseSpoken, exerciseCountText, fetchWarmups, type Routine, type WarmupExercise } from '@/lib/warmups'

function PlayDisc({ linked }: { linked: boolean }) {
  return linked ? (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary-subtle text-primary-ink" aria-hidden="true">
      <Play className="ml-0.5 h-4 w-4 fill-current" strokeWidth={0} />
    </span>
  ) : (
    <span className="h-9 w-9 shrink-0 rounded-full border border-dashed border-border" aria-hidden="true" />
  )
}

function ExerciseRow({ exercise, index }: { exercise: WarmupExercise; index: number }) {
  const body = (
    <>
      <span className="w-[22px] shrink-0 text-right text-[13px] text-muted-foreground tabular-nums">{index + 1}</span>
      <span className="min-w-0 flex-1"><WarmupText exercise={exercise} /></span>
      <PlayDisc linked={!!exercise.videoUrl} />
    </>
  )
  const row = 'flex min-h-16 items-center gap-3 py-3 pl-3.5 pr-3'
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
    <div className="p-6 max-w-lg mx-auto">
      <div className="-ml-2.5 -mt-1.5 mb-1.5 flex items-center gap-2">
        <Link
          to="/profile"
          aria-label="Back to My Profile"
          className="grid h-10 w-10 place-items-center rounded-lg text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">{meta.title}</h1>
      </div>

      {error ? (
        <SectionError what={meta.what} onRetry={load} />
      ) : exercises === null ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-4 w-24 rounded bg-muted animate-pulse" />
          <div className="h-80 rounded-xl bg-muted animate-pulse" />
        </div>
      ) : (
        <>
          <p className="mb-4 text-[13px] text-muted-foreground tabular-nums">{exerciseCountText(exercises.length)}</p>
          {exercises.length > 0 && (
            <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {exercises.map((e, i) => <ExerciseRow key={e.id} exercise={e} index={i} />)}
            </ol>
          )}
        </>
      )}
    </div>
  )
}

export default WarmupsView

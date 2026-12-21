/**
 * One exercise's name, then its how-to and "1 set × 10 reps each leg · hold 3 s" on one line. Shared by the player's Warmups
 * page and the admin's editor list, so both print an exercise identically.
 */
import { doseParts, type WarmupExercise } from '@/lib/warmups'

type DoseFields = Pick<WarmupExercise, 'sets' | 'amount' | 'unit' | 'perSide' | 'holdSeconds'>

export function WarmupDoseLine({ exercise }: { exercise: DoseFields }) {
  const d = doseParts(exercise)
  return (
    <>
      <b className="font-medium text-foreground">{d.sets}</b> × <b className="font-medium text-foreground">{d.amount}</b>
      {d.perSide && ` ${d.perSide}`}
      {d.hold && <> · hold <b className="font-medium text-foreground">{d.hold}</b></>}
    </>
  )
}

/** Two lines: the name, then "how-to · dose" (the how-to is left out when empty). */
export function WarmupText({ exercise }: { exercise: Pick<WarmupExercise, 'name' | 'howTo'> & DoseFields }) {
  return (
    <span className="block min-w-0">
      <span className="block text-body font-medium leading-snug text-foreground">{exercise.name}</span>
      <span className="mt-0.5 block text-small leading-snug text-muted-foreground tabular-nums">
        {exercise.howTo && <>{exercise.howTo} · </>}
        <WarmupDoseLine exercise={exercise} />
      </span>
    </span>
  )
}

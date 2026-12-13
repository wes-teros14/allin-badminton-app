/**
 * One exercise's name, how-to line and "1 set × 10 reps each leg · hold 3 s". Shared by the player's Warmups
 * page and the admin's editor list, so both print an exercise identically.
 */
import { doseParts, type WarmupExercise } from '@/lib/warmups'

type DoseFields = Pick<WarmupExercise, 'sets' | 'amount' | 'unit' | 'perSide' | 'holdSeconds'>

export function WarmupDoseLine({ exercise }: { exercise: DoseFields }) {
  const d = doseParts(exercise)
  return (
    <>
      <b className="font-semibold text-foreground">{d.sets}</b> × <b className="font-semibold text-foreground">{d.amount}</b>
      {d.perSide && ` ${d.perSide}`}
      {d.hold && <> · hold <b className="font-semibold text-foreground">{d.hold}</b></>}
    </>
  )
}

export function WarmupText({ exercise }: { exercise: Pick<WarmupExercise, 'name' | 'howTo'> & DoseFields }) {
  return (
    <span className="block min-w-0">
      <span className="block text-[15px] font-medium leading-snug text-foreground">{exercise.name}</span>
      {exercise.howTo && <span className="mt-px block text-[13px] leading-snug text-muted-foreground">{exercise.howTo}</span>}
      <span className="mt-0.5 block text-[13px] text-muted-foreground tabular-nums">
        <WarmupDoseLine exercise={exercise} />
      </span>
    </span>
  )
}

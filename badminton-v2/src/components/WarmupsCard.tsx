/**
 * Settings → Warmups and Settings → Cool-down (migrations 107, 109): the admin's editor for one routine, the list
 * players see on /profile/warmups or /profile/cooldown.
 * Tap a row to edit it in a bottom sheet, arrows reorder, "Add exercise" appends. Every change saves at once,
 * like the other groups below Save on this page.
 */
import { useCallback, useEffect, useId, useState } from 'react'
import { toast } from 'sonner'
import { ChevronDown, ChevronUp, Plus } from '@/components/icons'
import { ListGroup, PRESS, SectionHead } from '@/components/ListGroup'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { BottomSheet } from '@/components/BottomSheet'
import { WarmupDoseLine, WarmupText } from '@/components/WarmupDose'
import { useAuth } from '@/hooks/useAuth'
import {
  PER_SIDE_OPTIONS,
  ROUTINES,
  WARMUP_LIMITS,
  WARMUP_UNITS,
  addWarmup,
  deleteWarmup,
  exerciseCountText,
  fetchWarmups,
  moveItem,
  reorderWarmups,
  updateWarmup,
  validateWarmup,
  type PerSide,
  type Routine,
  type WarmupDraft,
  type WarmupExercise,
  type WarmupFieldErrors,
  type WarmupUnit,
} from '@/lib/warmups'

/** Form state keeps numbers as typed text, so a cleared box stays empty instead of jumping to 0. */
interface FormState {
  name: string
  howTo: string
  videoUrl: string
  sets: string
  amount: string
  unit: WarmupUnit
  hold: string
  perSide: '' | PerSide
}

const EMPTY_FORM: FormState = { name: '', howTo: '', videoUrl: '', sets: '1', amount: '10', unit: 'reps', hold: '', perSide: '' }

const toForm = (e: WarmupExercise): FormState => ({
  name: e.name,
  howTo: e.howTo ?? '',
  videoUrl: e.videoUrl ?? '',
  sets: String(e.sets),
  amount: String(e.amount),
  unit: e.unit,
  hold: e.holdSeconds === null ? '' : String(e.holdSeconds),
  perSide: e.perSide ?? '',
})

const num = (s: string) => (s.trim() === '' ? Number.NaN : Number(s))

const toDraft = (f: FormState): WarmupDraft => ({
  name: f.name,
  howTo: f.howTo.trim() || null,
  videoUrl: f.videoUrl.trim() || null,
  sets: num(f.sets),
  amount: num(f.amount),
  unit: f.unit,
  holdSeconds: f.hold.trim() === '' ? null : Number(f.hold),
  perSide: f.perSide || null,
})

/** Same look as PlayerListCard's selects: color-scheme pinned so the native popup follows the theme. */
const SELECT_CLASS =
  'h-11 w-full rounded-lg border border-input bg-background px-2.5 text-base [color-scheme:light] dark:[color-scheme:dark] dark:bg-input/30'

function FieldError({ id, text }: { id: string; text?: string }) {
  return text ? <p id={id} className="mt-1 text-small text-destructive">{text}</p> : null
}

interface EditorProps {
  /** null = adding a new exercise. */
  exercise: WarmupExercise | null
  onClose: () => void
  onSave: (draft: WarmupDraft) => Promise<void>
  onDelete: () => Promise<void>
}

function WarmupEditor({ exercise, onClose, onSave, onDelete }: EditorProps) {
  const uid = useId()
  const [form, setForm] = useState<FormState>(exercise ? toForm(exercise) : EMPTY_FORM)
  const [errors, setErrors] = useState<WarmupFieldErrors>({})
  const [busy, setBusy] = useState<'saving' | 'deleting' | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))
  const draft = toDraft(form)
  const draftErrors = validateWarmup(draft)
  const previewOk = !draftErrors.numbers && !draftErrors.hold

  async function save() {
    const found = validateWarmup(draft)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    setBusy('saving')
    try {
      await onSave(draft)
    } finally {
      setBusy(null)
    }
  }

  async function remove() {
    setBusy('deleting')
    try {
      await onDelete()
    } finally {
      setBusy(null)
    }
  }

  const ids = {
    name: `${uid}-name`, howTo: `${uid}-howto`, link: `${uid}-link`, sets: `${uid}-sets`, amount: `${uid}-amount`,
    unit: `${uid}-unit`, hold: `${uid}-hold`, side: `${uid}-side`,
  }

  return (
    <BottomSheet open onOpenChange={(o) => { if (!o && !busy) onClose() }} title={exercise ? 'Edit exercise' : 'Add exercise'}>
      <form
        className="mt-3 space-y-3"
        noValidate
        onSubmit={(e) => { e.preventDefault(); void save() }}
      >
        <div>
          <Label htmlFor={ids.name} className="mb-1.5">Name</Label>
          <Input
            id={ids.name}
            value={form.name}
            maxLength={WARMUP_LIMITS.nameMax}
            onChange={(e) => set('name', e.target.value)}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? `${ids.name}-err` : undefined}
            className="h-11 text-base"
          />
          <FieldError id={`${ids.name}-err`} text={errors.name} />
        </div>

        <div>
          <Label htmlFor={ids.howTo} className="mb-1.5">How to</Label>
          <Input
            id={ids.howTo}
            value={form.howTo}
            maxLength={WARMUP_LIMITS.howToMax}
            placeholder="e.g. Standing, arms overhead"
            onChange={(e) => set('howTo', e.target.value)}
            aria-describedby={`${ids.howTo}-hint`}
            className="h-11 text-base"
          />
          <p id={`${ids.howTo}-hint`} className="mt-1 text-small text-muted-foreground">Optional. Shown under the name.</p>
        </div>

        <div>
          <Label htmlFor={ids.link} className="mb-1.5">Video link</Label>
          <Input
            id={ids.link}
            value={form.videoUrl}
            inputMode="url"
            placeholder="https://…"
            onChange={(e) => set('videoUrl', e.target.value)}
            aria-invalid={!!errors.videoUrl}
            aria-describedby={`${ids.link}-hint${errors.videoUrl ? ` ${ids.link}-err` : ''}`}
            className="h-11 text-base"
          />
          <FieldError id={`${ids.link}-err`} text={errors.videoUrl} />
          <p id={`${ids.link}-hint`} className="mt-1 text-small text-muted-foreground">Optional. Without one, the row can’t be tapped.</p>
        </div>

        <div>
          <div className="grid grid-cols-[1fr_1fr_1.3fr] gap-2">
            <div>
              <Label htmlFor={ids.sets} className="mb-1.5">Sets</Label>
              <Input id={ids.sets} type="number" inputMode="numeric" min={1} max={WARMUP_LIMITS.sets.max} value={form.sets}
                onChange={(e) => set('sets', e.target.value)} aria-invalid={!!errors.numbers} className="h-11 text-base tabular-nums" />
            </div>
            <div>
              <Label htmlFor={ids.amount} className="mb-1.5">Amount</Label>
              <Input id={ids.amount} type="number" inputMode="numeric" min={1} max={WARMUP_LIMITS.amount.max} value={form.amount}
                onChange={(e) => set('amount', e.target.value)} aria-invalid={!!errors.numbers} className="h-11 text-base tabular-nums" />
            </div>
            <div>
              <Label htmlFor={ids.unit} className="mb-1.5">Unit</Label>
              <select id={ids.unit} value={form.unit} onChange={(e) => set('unit', e.target.value as WarmupUnit)} className={SELECT_CLASS}>
                {WARMUP_UNITS.map((u) => <option key={u.value} value={u.value} className="bg-background text-foreground">{u.label}</option>)}
              </select>
            </div>
          </div>
          <FieldError id={`${ids.sets}-err`} text={errors.numbers} />
        </div>

        <div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor={ids.hold} className="mb-1.5">Hold (seconds)</Label>
              <Input id={ids.hold} type="number" inputMode="numeric" min={1} max={WARMUP_LIMITS.hold.max} placeholder="None" value={form.hold}
                onChange={(e) => set('hold', e.target.value)} aria-invalid={!!errors.hold} className="h-11 text-base tabular-nums" />
            </div>
            <div>
              <Label htmlFor={ids.side} className="mb-1.5">Per side</Label>
              <select id={ids.side} value={form.perSide} onChange={(e) => set('perSide', e.target.value as FormState['perSide'])} className={SELECT_CLASS}>
                <option value="" className="bg-background text-foreground">—</option>
                {PER_SIDE_OPTIONS.map((o) => <option key={o} value={o} className="bg-background text-foreground">{o}</option>)}
              </select>
            </div>
          </div>
          <FieldError id={`${ids.hold}-err`} text={errors.hold} />
        </div>

        <p className="rounded-lg bg-muted px-3 py-2.5 text-small text-muted-foreground tabular-nums" aria-live="polite">
          Players see: {previewOk ? <WarmupDoseLine exercise={draft} /> : '—'}
        </p>

        <div className="flex gap-2">
          <Button type="button" variant="outline" className={`h-11 flex-1 ${PRESS}`} onClick={onClose} disabled={!!busy}>Cancel</Button>
          <Button type="submit" className={`h-11 flex-1 ${PRESS}`} disabled={!!busy}>{busy === 'saving' ? 'Saving…' : 'Save'}</Button>
        </div>

        {exercise && (
          confirmingDelete ? (
            <div role="alert" className="space-y-2 rounded-lg border border-destructive/40 p-3 text-sm">
              <p>Delete <b>{exercise.name}</b>? Players stop seeing it straight away. This can’t be undone.</p>
              <div className="flex gap-2">
                <Button type="button" variant="outline" className={`h-11 flex-1 ${PRESS}`} onClick={() => setConfirmingDelete(false)} disabled={!!busy}>
                  Keep it
                </Button>
                <Button type="button" variant="destructive" className={`h-11 flex-1 ${PRESS}`} onClick={() => void remove()} disabled={!!busy}>
                  {busy === 'deleting' ? 'Deleting…' : 'Delete'}
                </Button>
              </div>
            </div>
          ) : (
            <Button type="button" variant="destructive" className={`h-11 w-full ${PRESS}`} onClick={() => setConfirmingDelete(true)} disabled={!!busy}>
              Delete exercise
            </Button>
          )
        )}
      </form>
    </BottomSheet>
  )
}

export function WarmupsCard({ routine }: { routine: Routine }) {
  const meta = ROUTINES[routine]
  const { user } = useAuth()
  const [exercises, setExercises] = useState<WarmupExercise[] | null>(null)
  /** A failed load must not render as an empty list. */
  const [loadError, setLoadError] = useState<string | null>(null)
  const [editing, setEditing] = useState<WarmupExercise | 'new' | null>(null)
  const [moving, setMoving] = useState(false)

  const load = useCallback(async () => {
    try {
      setExercises(await fetchWarmups(routine))
      setLoadError(null)
    } catch (e) {
      setLoadError((e as Error).message)
    }
  }, [routine])

  useEffect(() => { void load() }, [load])

  async function move(index: number, delta: -1 | 1) {
    if (!exercises) return
    const before = exercises
    const next = moveItem(before, index, delta)
    setExercises(next)
    setMoving(true)
    try {
      await reorderWarmups(routine, next.map((e) => e.id))
    } catch (e) {
      setExercises(before)
      toast.error((e as Error).message)
      void load()
    } finally {
      setMoving(false)
    }
  }

  async function save(draft: WarmupDraft) {
    try {
      if (editing === 'new') {
        const last = exercises?.reduce((m, e) => Math.max(m, e.position), 0) ?? 0
        await addWarmup(routine, draft, last + 1, user?.id ?? null)
        toast.success(`Added ${draft.name.trim()}`)
      } else if (editing) {
        await updateWarmup(editing.id, draft, user?.id ?? null)
        toast.success(`Saved ${draft.name.trim()}`)
      }
      setEditing(null)
      await load()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  async function remove() {
    if (!editing || editing === 'new') return
    try {
      await deleteWarmup(editing.id)
      toast.success(`Deleted ${editing.name}`)
      setEditing(null)
      await load()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const arrowClass =
    'grid h-11 w-10 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent'

  return (
    <section>
      <SectionHead
        as="h3"
        className="pt-0"
        action={exercises && !loadError
          ? <span className="text-small tabular-nums text-muted-foreground">{exerciseCountText(exercises.length)}</span>
          : undefined}
      >
        {meta.title}
      </SectionHead>
      <ListGroup>
        {loadError ? (
          <div role="alert" className="space-y-1 p-3.5 text-sm">
            <p className="font-medium text-destructive">Couldn&apos;t load {meta.what}</p>
            <p className="break-words text-cap text-muted-foreground">{loadError}</p>
            <button type="button" onClick={() => void load()} className="-ml-1 min-h-11 px-1 text-small font-semibold text-primary-ink hover:underline">
              Try again
            </button>
          </div>
        ) : exercises === null ? (
          <div className="p-3.5"><div className="h-32 rounded-md bg-muted animate-pulse" /></div>
        ) : (
          <>
            {exercises.length > 0 && (
              <ol className="divide-y divide-border" aria-label={`${meta.title} exercises`}>
                {exercises.map((e, i) => (
                  <li key={e.id} className="flex items-center gap-1 pr-1">
                    <button
                      type="button"
                      onClick={() => setEditing(e)}
                      aria-label={`Edit ${e.name}`}
                      className="flex min-h-14 min-w-0 flex-1 items-center gap-2.5 py-2 pl-2.5 pr-1 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <span className="w-5 shrink-0 text-right text-small text-muted-foreground tabular-nums">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <WarmupText exercise={e} />
                        {!e.videoUrl && <span className="mt-0.5 block text-cap text-gold-ink">No video link</span>}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void move(i, -1)}
                      disabled={i === 0 || moving}
                      aria-label={`Move ${e.name} up`}
                      className={arrowClass}
                    >
                      <ChevronUp className="h-[18px] w-[18px]" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void move(i, 1)}
                      disabled={i === exercises.length - 1 || moving}
                      aria-label={`Move ${e.name} down`}
                      className={arrowClass}
                    >
                      <ChevronDown className="h-[18px] w-[18px]" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ol>
            )}
            <button
              type="button"
              onClick={() => setEditing('new')}
              className="flex min-h-12 w-full items-center gap-2 px-3.5 text-body font-medium text-primary-ink transition-colors hover:bg-muted"
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Add exercise
            </button>
          </>
        )}
      </ListGroup>

      {editing && (
        <WarmupEditor
          key={editing === 'new' ? 'new' : editing.id}
          exercise={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={save}
          onDelete={remove}
        />
      )}
    </section>
  )
}

export default WarmupsCard

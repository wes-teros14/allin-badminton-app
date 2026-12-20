/**
 * Warmup and cool-down routines (migrations 107, 109): read by every signed-in player on /profile/warmups and
 * /profile/cooldown, edited by admins on Settings. Both lists live in `warmup_exercises`, told apart by `routine`
 * (owner, 2026-12-20, option A). Formatting and validation live here so the page, the editor's preview and the
 * editor's checks print and accept exactly the same thing. Video links may be on any site (owner, 2026-12-13),
 * but must be a real http(s) address, so a row can never hold a `javascript:` link.
 */
import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

type Row = Database['public']['Tables']['warmup_exercises']['Row']

export type Routine = 'warmup' | 'cooldown'

/** Everything that differs between the two lists on screen. */
export const ROUTINES: Record<Routine, { title: string; path: string; what: string }> = {
  warmup: { title: 'Warmups', path: '/profile/warmups', what: 'the warmups' },
  cooldown: { title: 'Cool-down', path: '/profile/cooldown', what: 'the cool-down' },
}

export type WarmupUnit = 'reps' | 's' | 'min'
export const WARMUP_UNITS: ReadonlyArray<{ value: WarmupUnit; label: string }> = [
  { value: 'reps', label: 'reps' },
  { value: 's', label: 'seconds' },
  { value: 'min', label: 'minutes' },
]
export const PER_SIDE_OPTIONS = ['each side', 'each leg', 'each arm', 'each way'] as const
export type PerSide = (typeof PER_SIDE_OPTIONS)[number]

/** Limits mirror the table's CHECK constraints, so the editor refuses what the database would. */
export const WARMUP_LIMITS = {
  nameMax: 60,
  howToMax: 80,
  sets: { min: 1, max: 20 },
  amount: { min: 1, max: 999 },
  hold: { min: 1, max: 120 },
} as const

export interface WarmupExercise {
  id: string
  position: number
  name: string
  howTo: string | null
  videoUrl: string | null
  sets: number
  amount: number
  unit: WarmupUnit
  holdSeconds: number | null
  perSide: PerSide | null
}

/** What the editor saves: everything but id and position. */
export type WarmupDraft = Omit<WarmupExercise, 'id' | 'position'>

function fromRow(r: Row): WarmupExercise {
  return {
    id: r.id,
    position: r.position,
    name: r.name,
    howTo: r.how_to,
    videoUrl: r.video_url,
    sets: r.sets,
    amount: r.amount,
    unit: r.unit as WarmupUnit,
    holdSeconds: r.hold_seconds,
    perSide: r.per_side as PerSide | null,
  }
}

function toColumns(d: WarmupDraft, userId: string | null) {
  return {
    name: d.name.trim(),
    how_to: d.howTo?.trim() || null,
    video_url: d.videoUrl?.trim() || null,
    sets: d.sets,
    amount: d.amount,
    unit: d.unit,
    hold_seconds: d.holdSeconds,
    per_side: d.perSide,
    updated_by: userId,
    updated_at: new Date().toISOString(),
  }
}

// ---- formatting --------------------------------------------------------------------------------

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** "10 reps", "1 rep", "30 s", "3 min". */
export function amountText(e: Pick<WarmupExercise, 'amount' | 'unit'>): string {
  return e.unit === 'reps' ? plural(e.amount, 'rep', 'reps') : `${e.amount} ${e.unit}`
}

/** The parts of "1 set × 10 reps each leg · hold 3 s", so the page can bold the numbers. */
export function doseParts(e: Pick<WarmupExercise, 'sets' | 'amount' | 'unit' | 'perSide' | 'holdSeconds'>) {
  return {
    sets: plural(e.sets, 'set', 'sets'),
    amount: amountText(e),
    perSide: e.perSide,
    hold: e.holdSeconds ? `${e.holdSeconds} s` : null,
  }
}

/** Plain-text dose for screen readers: "1 set of 10 reps each leg, hold 3 seconds". */
export function doseSpoken(e: Pick<WarmupExercise, 'sets' | 'amount' | 'unit' | 'perSide' | 'holdSeconds'>): string {
  const amount = e.unit === 'reps' ? amountText(e) : plural(e.amount, e.unit === 's' ? 'second' : 'minute', e.unit === 's' ? 'seconds' : 'minutes')
  return `${plural(e.sets, 'set', 'sets')} of ${amount}${e.perSide ? ` ${e.perSide}` : ''}${
    e.holdSeconds ? `, hold ${plural(e.holdSeconds, 'second', 'seconds')}` : ''
  }`
}

export const exerciseCountText = (n: number) => (n === 0 ? 'No exercises yet' : plural(n, 'exercise', 'exercises'))

// ---- validation --------------------------------------------------------------------------------

/** Same rule as the table's CHECK: an http(s) address with a dotted host, on any site. */
export function isVideoUrl(raw: string): boolean {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return false
  }
  return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname.includes('.')
}

export type WarmupFieldErrors = Partial<Record<'name' | 'howTo' | 'videoUrl' | 'numbers' | 'hold', string>>

const isWhole = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max

export function validateWarmup(d: WarmupDraft): WarmupFieldErrors {
  const errors: WarmupFieldErrors = {}
  const name = d.name.trim()
  if (!name) errors.name = 'Give the exercise a name.'
  else if (name.length > WARMUP_LIMITS.nameMax) errors.name = `Keep the name under ${WARMUP_LIMITS.nameMax + 1} characters.`
  if ((d.howTo?.trim().length ?? 0) > WARMUP_LIMITS.howToMax) errors.howTo = `Keep this under ${WARMUP_LIMITS.howToMax + 1} characters.`
  if (d.videoUrl?.trim() && !isVideoUrl(d.videoUrl)) {
    errors.videoUrl = "That isn't a web link. Paste the full address starting with https://, or leave it empty."
  }
  if (!isWhole(d.sets, WARMUP_LIMITS.sets.min, WARMUP_LIMITS.sets.max) || !isWhole(d.amount, WARMUP_LIMITS.amount.min, WARMUP_LIMITS.amount.max)) {
    errors.numbers = `Sets must be 1–${WARMUP_LIMITS.sets.max} and amount 1–${WARMUP_LIMITS.amount.max}, in whole numbers.`
  }
  if (d.holdSeconds !== null && !isWhole(d.holdSeconds, WARMUP_LIMITS.hold.min, WARMUP_LIMITS.hold.max)) {
    errors.hold = `Hold must be 1–${WARMUP_LIMITS.hold.max} whole seconds, or empty.`
  }
  return errors
}

/** Moves one item up (-1) or down (+1); returns the same array when the move would leave the list. */
export function moveItem<T>(items: readonly T[], index: number, delta: -1 | 1): T[] {
  const to = index + delta
  if (index < 0 || index >= items.length || to < 0 || to >= items.length) return [...items]
  const next = [...items]
  ;[next[index], next[to]] = [next[to], next[index]]
  return next
}

// ---- data --------------------------------------------------------------------------------------

/** Throws the Data API's error, so a failed load can be shown as an error, never as an empty list. */
export async function fetchWarmups(routine: Routine): Promise<WarmupExercise[]> {
  const { data, error } = await supabase
    .from('warmup_exercises')
    .select('*')
    .eq('routine', routine)
    .order('position', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw new Error(error.message)
  return ((data ?? []) as Row[]).map(fromRow)
}

/** How many exercises the routine has, for the My Profile row. Throws on a failed read. */
export async function fetchWarmupCount(routine: Routine): Promise<number> {
  const { data, error } = await supabase.from('warmup_exercises').select('id').eq('routine', routine)
  if (error) throw new Error(error.message)
  return (data ?? []).length
}

export async function addWarmup(routine: Routine, d: WarmupDraft, position: number, userId: string | null): Promise<void> {
  const { error } = await supabase.from('warmup_exercises').insert({ ...toColumns(d, userId), routine, position } as never)
  if (error) throw new Error(error.message)
}

/** Filtered by primary key: Neon's Data API ignores max-affected, so a write must name its row. */
export async function updateWarmup(id: string, d: WarmupDraft, userId: string | null): Promise<void> {
  const { error } = await supabase.from('warmup_exercises').update(toColumns(d, userId) as never).eq('id', id)
  if (error) throw new Error(error.message)
}

export async function deleteWarmup(id: string): Promise<void> {
  const { error } = await supabase.from('warmup_exercises').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

/** Every row of one routine, in the new order; the server refuses a list that is missing, repeating or mixing rows. */
export async function reorderWarmups(routine: Routine, ids: string[]): Promise<void> {
  const { error } = await supabase.rpc('reorder_exercises', { p_routine: routine, p_ids: ids } as never)
  if (error) throw new Error(error.message)
}

import { describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  result: { data: [] as unknown, error: null as { message: string } | null },
  rpcArgs: null as unknown,
  rpcName: null as string | null,
  eqs: [] as Array<[string, unknown]>,
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: vi.fn(async (fn: string, args: unknown) => { db.rpcName = fn; db.rpcArgs = args; return { error: null } }),
    from: vi.fn(() => {
      const chain = {
        select: () => chain,
        order: () => chain,
        eq: (col: string, val: unknown) => { db.eqs.push([col, val]); return chain },
        then: (resolve: (v: unknown) => void) => resolve(db.result),
      }
      return chain
    }),
  },
}))

import {
  amountText,
  doseParts,
  doseSpoken,
  exerciseCountText,
  fetchWarmupCount,
  fetchWarmups,
  isVideoUrl,
  moveItem,
  reorderWarmups,
  validateWarmup,
  type WarmupDraft,
} from '@/lib/warmups'

const draft = (over: Partial<WarmupDraft> = {}): WarmupDraft => ({
  name: 'Lat stretch',
  howTo: null,
  videoUrl: null,
  sets: 1,
  amount: 10,
  unit: 'reps',
  holdSeconds: null,
  perSide: null,
  ...over,
})

describe('warmup formatting', () => {
  it('prints reps, seconds and minutes', () => {
    expect(amountText({ amount: 10, unit: 'reps' })).toBe('10 reps')
    expect(amountText({ amount: 1, unit: 'reps' })).toBe('1 rep')
    expect(amountText({ amount: 30, unit: 's' })).toBe('30 s')
    expect(amountText({ amount: 3, unit: 'min' })).toBe('3 min')
  })

  it('splits the dose for display, with hold and per side only when set', () => {
    expect(doseParts(draft({ holdSeconds: 3 }))).toEqual({ sets: '1 set', amount: '10 reps', perSide: null, hold: '3 s' })
    expect(doseParts(draft({ sets: 2, perSide: 'each leg' }))).toEqual({ sets: '2 sets', amount: '10 reps', perSide: 'each leg', hold: null })
  })

  it('reads the dose out in words', () => {
    expect(doseSpoken(draft({ holdSeconds: 3 }))).toBe('1 set of 10 reps, hold 3 seconds')
    expect(doseSpoken(draft({ amount: 3, unit: 'min' }))).toBe('1 set of 3 minutes')
    expect(doseSpoken(draft({ sets: 2, amount: 1, unit: 's', perSide: 'each side', holdSeconds: 1 }))).toBe(
      '2 sets of 1 second each side, hold 1 second',
    )
  })

  it('counts exercises', () => {
    expect(exerciseCountText(0)).toBe('No exercises yet')
    expect(exerciseCountText(1)).toBe('1 exercise')
    expect(exerciseCountText(15)).toBe('15 exercises')
  })
})

describe('video links (any site, owner 2026-12-13)', () => {
  it.each([
    'https://www.youtube.com/watch?v=tYo5ghpLksg',
    'https://m.youtube.com/watch?v=kQS0bH93fEs',
    'https://www.youtube.com/shorts/BqenL2phhYo',
    'https://youtu.be/tYo5ghpLksg',
    'https://vimeo.com/123',
    'https://www.tiktok.com/@coach/video/1',
    'http://example.com/warmup.mp4',
    '  https://youtube.com/watch?v=x  ',
  ])('accepts %s', (url) => expect(isVideoUrl(url)).toBe(true))

  it.each([
    'javascript:alert(1)',
    'ftp://example.com/x',
    'https://localhost/x',
    'youtube.com/watch?v=x',
    '',
  ])('refuses %s', (url) => expect(isVideoUrl(url)).toBe(false))
})

describe('validateWarmup', () => {
  it('accepts a complete exercise', () => {
    expect(validateWarmup(draft({ videoUrl: 'https://youtu.be/x', holdSeconds: 3, perSide: 'each leg' }))).toEqual({})
  })

  it('needs a name', () => {
    expect(validateWarmup(draft({ name: '   ' })).name).toBeDefined()
  })

  it('treats an empty link as no link, accepts any site, refuses a non-link', () => {
    expect(validateWarmup(draft({ videoUrl: '  ' })).videoUrl).toBeUndefined()
    expect(validateWarmup(draft({ videoUrl: 'https://vimeo.com/1' })).videoUrl).toBeUndefined()
    expect(validateWarmup(draft({ videoUrl: 'not a link' })).videoUrl).toBeDefined()
  })

  it('refuses fractional or out-of-range numbers', () => {
    expect(validateWarmup(draft({ sets: 0 })).numbers).toBeDefined()
    expect(validateWarmup(draft({ amount: 2.5 })).numbers).toBeDefined()
    expect(validateWarmup(draft({ sets: 21 })).numbers).toBeDefined()
    expect(validateWarmup(draft({ amount: Number.NaN })).numbers).toBeDefined()
    expect(validateWarmup(draft({ holdSeconds: 0 })).hold).toBeDefined()
    expect(validateWarmup(draft({ holdSeconds: 121 })).hold).toBeDefined()
  })
})

describe('moveItem', () => {
  it('swaps neighbours and leaves the ends alone', () => {
    expect(moveItem(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c'])
    expect(moveItem(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b'])
    expect(moveItem(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c'])
    expect(moveItem(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'b', 'c'])
  })
})

describe('data access', () => {
  it('maps rows to exercises', async () => {
    db.result = {
      data: [{ id: 'w1', position: 1, name: 'Knee hugs', how_to: 'Standing', video_url: null, sets: 1, amount: 10, unit: 'reps', hold_seconds: 3, per_side: null }],
      error: null,
    }
    expect(await fetchWarmups('warmup')).toEqual([
      { id: 'w1', position: 1, name: 'Knee hugs', howTo: 'Standing', videoUrl: null, sets: 1, amount: 10, unit: 'reps', holdSeconds: 3, perSide: null },
    ])
  })

  it('throws a failed load instead of returning an empty list', async () => {
    db.result = { data: null, error: { message: 'permission denied' } }
    await expect(fetchWarmups('warmup')).rejects.toThrow('permission denied')
  })

  it('sends the full id order to the reorder function', async () => {
    await reorderWarmups('warmup', ['b', 'a'])
    expect(db.rpcArgs).toEqual({ p_routine: 'warmup', p_ids: ['b', 'a'] })
  })

  // Migration 109: cool-downs share the table, so every read is filtered and every reorder names its list.
  it('loads only the asked-for routine', async () => {
    db.eqs = []
    db.result = { data: [], error: null }
    await fetchWarmups('cooldown')
    expect(db.eqs).toEqual([['routine', 'cooldown']])
  })

  it('counts only the asked-for routine', async () => {
    db.eqs = []
    db.result = { data: [{ id: 'a' }, { id: 'b' }], error: null }
    expect(await fetchWarmupCount('cooldown')).toBe(2)
    expect(db.eqs).toEqual([['routine', 'cooldown']])
  })

  it('reorders a cool-down through the routine-aware function', async () => {
    await reorderWarmups('cooldown', ['c2', 'c1'])
    expect(db.rpcName).toBe('reorder_exercises')
    expect(db.rpcArgs).toEqual({ p_routine: 'cooldown', p_ids: ['c2', 'c1'] })
  })
})

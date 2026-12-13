import { beforeEach, describe, expect, it, vi } from 'vitest'

// fetchGalleryAccess asks the database rule (gallery_can_view, migration 105) instead of reading the old
// player_stats counter, so the buttons and the access check share one rule.
const db = vi.hoisted(() => ({
  view: { data: true as unknown, error: null as { message: string } | null },
  profile: { data: { nickname: 'Kim' } as unknown, error: null as { message: string } | null },
  regs: { data: [{ session_id: 's1' }] as unknown, error: null as { message: string } | null },
  tables: [] as string[],
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: vi.fn(async () => db.view),
    from: vi.fn((table: string) => {
      db.tables.push(table)
      const chain = {
        select: () => chain,
        eq: () => chain,
        in: async () => db.regs,
        maybeSingle: async () => db.profile,
      }
      return chain
    }),
  },
}))

import { fetchGalleryAccess } from '@/lib/galleryApi'
import { supabase } from '@/lib/supabase'

beforeEach(() => {
  db.view = { data: true, error: null }
  db.profile = { data: { nickname: 'Kim' }, error: null }
  db.regs = { data: [{ session_id: 's1' }], error: null }
  db.tables = []
  vi.mocked(supabase.rpc).mockClear()
})

describe('fetchGalleryAccess', () => {
  it('takes canView from the database rule', async () => {
    expect((await fetchGalleryAccess('u1', ['s1'])).canView).toBe(true)
    db.view = { data: false, error: null }
    expect((await fetchGalleryAccess('u1', ['s1'])).canView).toBe(false)
    expect(supabase.rpc).toHaveBeenCalledWith('gallery_can_view')
  })

  it('no longer reads the player_stats counter', async () => {
    await fetchGalleryAccess('u1', ['s1'])
    expect(db.tables).not.toContain('player_stats')
  })

  it('throws when the rule cannot be read, instead of showing "no access"', async () => {
    db.view = { data: null, error: { message: 'boom' } }
    await expect(fetchGalleryAccess('u1', ['s1'])).rejects.toThrow('boom')
  })

  it('keeps the name and the open sessions the player is registered for', async () => {
    const access = await fetchGalleryAccess('u1', ['s1', 's2'])
    expect(access.myName).toBe('Kim')
    expect([...access.registeredOpen]).toEqual(['s1'])
  })
})

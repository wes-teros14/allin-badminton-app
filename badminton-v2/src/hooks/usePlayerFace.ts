/**
 * The photo and the gender of each player, for `Avatar` in the pixel skin (rabbit colors).
 *
 * One small read of three public columns for each page load, shared by all photos on the screen. So the boards, schedules and
 * rosters keep their own reads, and the classic skin reads nothing. A failed read is tried again 30 s later at the earliest: many
 * phones must not repeat it at the same time. Until then a player without a photo has the grey headband.
 */
import { useEffect, useSyncExternalStore } from 'react'
import { supabase } from '@/lib/supabase'
import type { Gender } from '@/lib/rabbitLook'

export interface PlayerFace {
  gender: Gender
  avatarUrl: string | null
}

type State = { status: 'idle' | 'loading' | 'ready' | 'failed'; faces: ReadonlyMap<string, PlayerFace> }

const RETRY_MS = 30_000
let state: State = { status: 'idle', faces: new Map() }
let failedAt = 0
const listeners = new Set<() => void>()

function set(next: State) {
  state = next
  listeners.forEach((listener) => listener())
}

async function load() {
  set({ ...state, status: 'loading' })
  const { data, error } = await supabase.from('profiles').select('id, gender, avatar_url')
  if (error) {
    failedAt = Date.now()
    set({ ...state, status: 'failed' })
    return
  }
  const rows = data as Array<{ id: string; gender: string | null; avatar_url: string | null }>
  set({
    status: 'ready',
    faces: new Map(rows.map((r) => [r.id, { gender: r.gender === 'M' || r.gender === 'F' ? r.gender : null, avatarUrl: r.avatar_url }])),
  })
}

/** For the share images: the faces, read once if no photo on a screen needed them yet. Empty if the read failed. */
export async function loadPlayerFaces(): Promise<ReadonlyMap<string, PlayerFace>> {
  if (state.status === 'loading')
    await new Promise<void>((resolve) => {
      const stop = subscribe(() => { if (state.status !== 'loading') { stop(); resolve() } })
    })
  else if (state.status !== 'ready') await load()
  return state.faces
}

/** The admin changed a gender: the rabbit gets its new headband at once, without a new read. */
export function setFaceGender(playerId: string, gender: Gender) {
  const face = state.faces.get(playerId)
  if (face) set({ ...state, faces: new Map(state.faces).set(playerId, { ...face, gender }) })
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** `isLoading` is true only before the first answer, so a rabbit never shows a color that changes a moment later. */
export function usePlayerFace(playerId: string | undefined): { face: PlayerFace | null; isLoading: boolean } {
  const now = useSyncExternalStore(subscribe, () => state)
  useEffect(() => {
    if (state.status === 'idle' || (state.status === 'failed' && Date.now() - failedAt > RETRY_MS)) void load()
  }, [])
  return {
    face: (playerId && now.faces.get(playerId)) || null,
    isLoading: now.status === 'idle' || now.status === 'loading',
  }
}

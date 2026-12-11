import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

interface UseSessionLevelsResult {
  /** Effective level per player: session override ?? profile level (same rule as useRoster). */
  levels: Map<string, number | null>
  error: string | null
}

// Levels for the Subs ranking. Levels are admin only (owner, 2026-12-11; migration 101): the database refuses
// everyone else, so callers pass a null sessionId for non-admins and get an empty map (the ranking then has no levels).
export function useSessionLevels(sessionId: string | null): UseSessionLevelsResult {
  const [levels, setLevels] = useState<Map<string, number | null>>(new Map())
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!sessionId) return
    let cancelled = false

    async function load() {
      const { data, error: levelsError } = await supabase.rpc('admin_session_levels', { p_session_id: sessionId! })
      if (cancelled) return
      if (levelsError) { setError(levelsError.message); return }
      setLevels(new Map((data ?? []).map((r) => [r.player_id, r.registration_level ?? r.profile_level ?? null])))
      setError(null)
    }

    void load()
    return () => { cancelled = true }
  }, [sessionId])

  return { levels, error }
}

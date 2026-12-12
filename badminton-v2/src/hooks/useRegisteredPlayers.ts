import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { sessionTopic } from '@/lib/liveChannel'
import { listenLive } from '@/hooks/useLiveChannel'
import { coalesceDelay, createCoalescedRunner } from '@/lib/realtimePolicy'
import type { PlayerInput } from '@/lib/matchGenerator'
import { buildRegisteredPlayers, type ProfileRow, type RegistrationRow } from '@/lib/registeredPlayers'

export { buildRegisteredPlayers }

export type { PlayerInput as RegisteredPlayer }

interface RegisteredPlayersState {
  players: PlayerInput[]
  isLoading: boolean
}

export function useRegisteredPlayers(sessionId: string | undefined, refreshKey?: number): RegisteredPlayersState {
  const [players, setPlayers] = useState<PlayerInput[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let isActive = true

    async function fetchPlayers() {
      if (!sessionId) {
        if (!isActive) return
        setPlayers([])
        setIsLoading(false)
        return
      }

      // Registrations with the session gender override; levels come from admin_session_levels (admin only,
      // migration 101). Only the admin's session page mounts the generator.
      const [regsRes, levelsRes] = await Promise.all([
        supabase.from('session_registrations').select('player_id, gender').eq('session_id', sessionId),
        supabase.rpc('admin_session_levels', { p_session_id: sessionId }),
      ])
      const regsError = regsRes.error ?? levelsRes.error

      if (regsError) {
        if (!isActive) return
        toast.error(regsError.message)
        setIsLoading(false)
        return
      }

      const levelByPlayer = new Map((levelsRes.data ?? []).map((x) => [x.player_id, x]))
      const regsFull: RegistrationRow[] = ((regsRes.data ?? []) as { player_id: string; gender: 'M' | 'F' | null }[])
        .map((r) => ({ ...r, level: levelByPlayer.get(r.player_id)?.registration_level ?? null }))
      const playerIds = regsFull.map((r) => r.player_id as string)

      if (playerIds.length === 0) {
        if (!isActive) return
        setPlayers([])
        setIsLoading(false)
        return
      }

      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, name_slug, nickname, gender')
        .in('id', playerIds)

      if (profilesError) {
        if (!isActive) return
        toast.error(profilesError.message)
        setIsLoading(false)
        return
      }

      if (!isActive) return
      const profileRows: ProfileRow[] = ((profiles ?? []) as Omit<ProfileRow, 'level'>[])
        .map((p) => ({ ...p, level: levelByPlayer.get(p.id)?.profile_level ?? null }))
      setPlayers(buildRegisteredPlayers(regsFull, profileRows))
      setIsLoading(false)
    }

    setIsLoading(true)
    fetchPlayers()

    if (!sessionId) {
      return () => {
        isActive = false
      }
    }

    // Once per burst of registration changes, with jitter across devices.
    const reload = createCoalescedRunner(() => { void fetchPlayers() }, () => coalesceDelay())
    const stopListening = listenLive(sessionTopic(sessionId), (message) => {
      if (message.table === 'session_registrations') reload.schedule()
    })

    return () => {
      isActive = false
      reload.cancel()
      stopListening()
    }
  }, [sessionId, refreshKey])

  return { players, isLoading }
}

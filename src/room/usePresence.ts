import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type PresenceState = { total: number; byTeam: Record<string, number> }

// Canal presence:<mapId>. Con `me`: se anota con su team_id. Sin `me`: solo escucha.
export function usePresence(mapId: string, me?: { teamId: string }): PresenceState {
  const [state, setState] = useState<PresenceState>({ total: 0, byTeam: {} })
  const teamId = me?.teamId

  useEffect(() => {
    let alive = true
    let cleanup: (() => void) | undefined

    async function start() {
      let key: string = crypto.randomUUID()
      if (teamId) {
        const { data } = await supabase.auth.getSession()
        if (data.session?.user.id) key = data.session.user.id
      }
      if (!alive) return

      const channel = supabase.channel('presence:' + mapId, { config: { presence: { key } } })
      channel
        .on('presence', { event: 'sync' }, () => {
          const byTeam: Record<string, number> = {}
          let total = 0
          for (const metas of Object.values(channel.presenceState<{ team_id?: string }>())) {
            // Una persona = una clave, aunque tenga varias pestañas.
            total++
            const tid = metas[0]?.team_id
            if (tid) byTeam[tid] = (byTeam[tid] ?? 0) + 1
          }
          setState({ total, byTeam })
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED' && teamId) void channel.track({ team_id: teamId })
        })
      cleanup = () => {
        void supabase.removeChannel(channel)
      }
    }

    void start()
    return () => {
      alive = false
      cleanup?.()
    }
  }, [mapId, teamId])

  return state
}

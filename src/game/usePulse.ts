import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { cellKey } from '../lib/geo'

// F12: pulso de ataques. Canal `pulse:<mapId>`, Broadcast, evento `tap` (SPEC 5 y 12).

const MAX_PER_SEC = 2
const PULSE_TTL_MS = 1000

export type Pulse = { teamId: string; at: number }

export function usePulse(mapId: string): {
  sendTap: (x: number, y: number, teamId: string) => void
  pulses: Map<string, Pulse>
} {
  const [pulses, setPulses] = useState<Map<string, Pulse>>(() => new Map())
  const channelRef = useRef<RealtimeChannel | null>(null)
  const subscribedRef = useRef(false)
  const sentRef = useRef<number[]>([])

  useEffect(() => {
    if (!mapId) return
    const channel = supabase.channel('pulse:' + mapId, { config: { broadcast: { self: false } } })
    channelRef.current = channel
    channel
      .on('broadcast', { event: 'tap' }, (msg) => {
        const p = msg.payload as { x?: number; y?: number; team_id?: string } | undefined
        if (!p || typeof p.x !== 'number' || typeof p.y !== 'number' || !p.team_id) return
        const key = cellKey(p.x, p.y)
        const teamId = p.team_id
        setPulses((prev) => {
          const next = new Map(prev)
          next.set(key, { teamId, at: Date.now() })
          return next
        })
      })
      .subscribe((status) => {
        subscribedRef.current = status === 'SUBSCRIBED'
      })
    return () => {
      subscribedRef.current = false
      channelRef.current = null
      void supabase.removeChannel(channel)
    }
  }, [mapId])

  // Borra los pulsos de más de 1 s.
  useEffect(() => {
    if (pulses.size === 0) return
    const t = window.setTimeout(() => {
      const now = Date.now()
      setPulses((prev) => {
        let changed = false
        const next = new Map<string, Pulse>()
        for (const [k, v] of prev) {
          if (now - v.at < PULSE_TTL_MS) next.set(k, v)
          else changed = true
        }
        return changed ? next : prev
      })
    }, 250)
    return () => window.clearTimeout(t)
  }, [pulses])

  const sendTap = useCallback((x: number, y: number, teamId: string) => {
    const ch = channelRef.current
    if (!ch || !subscribedRef.current) return
    const now = Date.now()
    const recent = sentRef.current.filter((t) => now - t < 1000)
    if (recent.length >= MAX_PER_SEC) {
      sentRef.current = recent
      return // descartado: máximo 2 por segundo
    }
    recent.push(now)
    sentRef.current = recent
    console.debug('[pulse] tap', x, y)
    void ch.send({ type: 'broadcast', event: 'tap', payload: { x, y, team_id: teamId } })
  }, [])

  return { sendTap, pulses }
}

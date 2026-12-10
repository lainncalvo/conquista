import { useEffect, useMemo, useRef, useState } from 'react'
import type { Cell, Team } from '../types'
import { useLang } from '../i18n'
import { supabase } from '../lib/supabase'

// F19: banner "isla en peligro" con cuenta regresiva de 10 s (SPEC 3 regla 7, Guía visual F04 pantalla 8).
// Víctima: la isla es de mi equipo. Atacante: mi equipo la rodeó.
// Cuando la cuenta llega a 0 llama a resolve_threats (reintenta cada 1,5 s si sigue vencida).

export type IslandAlertProps = { mapId: string; teamId: string; teams: Team[]; cells: Map<string, Cell> }

const TEXT = {
  es: {
    victimTitle: '¡Tu isla está rodeada!',
    victimSub: (s: number) => `${s} s para rescatarla`,
    attackerTitle: (rival: string) => `¡Rodeaste una isla de ${rival}!`,
    attackerSub: (s: number) => `En ${s} s es tuya`,
    rival: 'el rival',
  },
  en: {
    victimTitle: 'Your island is surrounded!',
    victimSub: (s: number) => `${s} s to rescue it`,
    attackerTitle: (rival: string) => `You surrounded a ${rival} island!`,
    attackerSub: (s: number) => `Yours in ${s} s`,
    rival: 'rival',
  },
}

const TOTAL_S = 10
const TICK_MS = 250
const RETRY_MS = 1500
const STALE_MS = 20000
const RING = 220 // longitud aproximada del anillo (2πr, r = 35)

type Threat = { owner: string | null; team: string; until: number }

export default function IslandAlert({ mapId, teamId, teams, cells }: IslandAlertProps) {
  const { lang } = useLang()
  const t = TEXT[lang]
  const [now, setNow] = useState(() => Date.now())
  const lastCall = useRef(0)
  const vibrated = useRef(new Set<number>())

  // Celdas con amenaza (sin mirar el reloj: se recalcula solo cuando cambian las celdas).
  const threats = useMemo(() => {
    const list: Threat[] = []
    for (const c of cells.values()) {
      if (!c.threat_team || !c.threat_until) continue
      const until = Date.parse(c.threat_until)
      if (Number.isFinite(until)) list.push({ owner: c.owner, team: c.threat_team, until })
    }
    return list
  }, [cells])

  const watching = threats.some((th) => th.until > Date.now() - STALE_MS)

  useEffect(() => {
    if (!watching) return
    const id = window.setInterval(() => setNow(Date.now()), TICK_MS)
    return () => window.clearInterval(id)
  }, [watching])

  const active = threats.filter((th) => th.until > now)
  const victim = active
    .filter((th) => th.owner === teamId && th.team !== teamId)
    .sort((a, b) => a.until - b.until)[0]
  const attacker = active.filter((th) => th.team === teamId).sort((a, b) => a.until - b.until)[0]
  const expired = threats.some((th) => th.until <= now && th.until > now - STALE_MS)

  // Vibrar cuando aparece una amenaza contra mi equipo.
  const victimUntil = victim?.until
  useEffect(() => {
    if (victimUntil === undefined || vibrated.current.has(victimUntil)) return
    vibrated.current.add(victimUntil)
    navigator.vibrate?.([60, 40, 60])
  }, [victimUntil])

  // Cuenta en 0: resolver (una llamada alcanza para todas las islas del mapa).
  useEffect(() => {
    if (!expired) return
    if (Date.now() - lastCall.current < RETRY_MS) return
    lastCall.current = Date.now()
    void supabase.rpc('resolve_threats', { p_map: mapId }).then(({ error }) => {
      if (error) console.warn('[islas] resolve_threats:', error.message)
    })
  }, [expired, now, mapId])

  const shown = victim ?? attacker
  if (!shown) return null

  const isVictim = shown === victim
  const secs = Math.max(0, Math.min(TOTAL_S, Math.ceil((shown.until - now) / 1000)))
  const frac = Math.max(0, Math.min(1, (shown.until - now) / (TOTAL_S * 1000)))
  const rivalTeam = teams.find((tm) => tm.id === shown.owner)
  const rivalName = rivalTeam?.name ?? t.rival
  const accent = isVictim ? '#FFFFFF' : '#FF3B52'

  return (
    <div
      role="alert"
      style={{
        position: 'absolute',
        left: 12,
        right: 12,
        top: 'calc(env(safe-area-inset-top) + 84px)',
        zIndex: 40,
        pointerEvents: 'none',
        boxSizing: 'border-box',
        padding: '14px 16px',
        borderRadius: 18,
        border: isVictim ? '3px solid #FFFFFF' : '3px solid #D7263D',
        background: isVictim ? '#D7263D' : 'rgba(16,19,27,.94)',
        color: '#FFFFFF',
        boxShadow: '0 14px 36px rgba(0,0,0,.55)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ position: 'relative', width: 84, height: 84, flex: 'none' }}>
          <svg width={84} height={84} viewBox="0 0 84 84" aria-hidden="true">
            <circle cx={42} cy={42} r={42} fill="#0B0D12" />
            <circle
              cx={42}
              cy={42}
              r={35}
              fill="none"
              stroke={accent}
              strokeWidth={6}
              strokeLinecap="round"
              strokeDasharray={`${frac * RING} ${RING}`}
              transform="rotate(-90 42 42)"
            />
          </svg>
          <span
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: 50,
              lineHeight: 1,
              color: '#FFFFFF',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {secs}
          </span>
        </div>
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: 28,
              lineHeight: 1,
              textTransform: 'uppercase',
            }}
          >
            {isVictim ? t.victimTitle : t.attackerTitle(rivalName)}
          </div>
          <div style={{ fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 17, marginTop: 6 }}>
            {isVictim ? t.victimSub(secs) : t.attackerSub(secs)}
          </div>
        </div>
      </div>
      <div
        style={{
          marginTop: 12,
          height: 6,
          borderRadius: 3,
          background: 'rgba(255,255,255,.22)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${frac * 100}%`,
            height: '100%',
            background: accent,
            transition: `width ${TICK_MS}ms linear`,
          }}
        />
      </div>
    </div>
  )
}

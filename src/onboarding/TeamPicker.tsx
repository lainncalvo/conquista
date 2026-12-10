import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useLang } from '../i18n'
import Shield from '../components/Shield'
import type { MapRow, Team } from '../types'

export type TeamPickerProps = { mapId: string; onJoined: (teamId: string) => void }

const TEXT = {
  es: {
    step: 'Paso 3 de 3', title: 'Elegí tu equipo en', forever: 'Tu equipo es para siempre en este mapa.',
    join: 'Tocá para unirte', loading: 'Cargando…', joining: 'Entrando…',
  },
  en: {
    step: 'Step 3 of 3', title: 'Pick your team in', forever: 'Your team is forever on this map.',
    join: 'Tap to join', loading: 'Loading…', joining: 'Joining…',
  },
}

export default function TeamPicker({ mapId, onJoined }: TeamPickerProps) {
  const { lang } = useLang()
  const t = TEXT[lang]
  const [map, setMap] = useState<MapRow | null>(null)
  const [teams, setTeams] = useState<Team[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      const [m, tm] = await Promise.all([
        supabase.from('maps').select('*').eq('id', mapId).maybeSingle(),
        supabase.from('teams').select('*').eq('map_id', mapId).order('sort'),
      ])
      if (!alive) return
      if (m.error) setError(m.error.message)
      else if (tm.error) setError(tm.error.message)
      else {
        setMap(m.data as MapRow | null)
        setTeams((tm.data ?? []) as Team[])
      }
    })()
    return () => {
      alive = false
    }
  }, [mapId])

  const join = async (team: Team) => {
    if (busy) return
    setBusy(team.id)
    setError(null)
    const { data, error: e } = await supabase.rpc('join_map', { p_map: mapId, p_team: team.id })
    setBusy(null)
    if (e) setError(e.message)
    else if (!data?.ok) setError(String(data?.error ?? 'error'))
    else onJoined(data.team_id as string)
  }

  return (
    <div
      className="screen"
      style={{
        background:
          'radial-gradient(ellipse at 80% 0%, rgba(30,79,216,0.28), transparent 55%), radial-gradient(ellipse at 10% 20%, rgba(215,38,61,0.22), transparent 55%), #0B0D12',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, height: 48 }}>
        <div style={{ flex: 1, display: 'flex', gap: 6 }} aria-label={t.step}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ flex: 1, height: 4, borderRadius: 2, background: '#F4F5F7' }} />
          ))}
        </div>
        <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--muted)' }}>3/3</span>
      </div>

      <div style={{ flex: 1, minHeight: 16 }} />
      <h1 className="display" style={{ margin: '0 0 16px', fontSize: 44 }}>
        {t.title} {map?.name ?? ''}
      </h1>
      <div
        className="panel"
        style={{ marginBottom: 24, display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px' }}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFD166" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v5" />
          <path d="M12 16.5v.01" />
        </svg>
        <span style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.35 }}>{t.forever}</span>
      </div>

      {error && <div role="alert" style={{ color: '#FF6B7A', marginBottom: 12 }}>{error}</div>}
      {!teams && !error && <div style={{ color: 'var(--muted)' }}>{t.loading}</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {teams?.map((team) => (
          <button
            key={team.id}
            type="button"
            disabled={!!busy}
            onClick={() => void join(team)}
            style={{
              display: 'flex', alignItems: 'center', gap: 16, padding: 18, borderRadius: 24, textAlign: 'left',
              width: '100%', cursor: 'pointer', color: 'var(--fg)',
              background: `linear-gradient(${team.color_primary}3D, ${team.color_primary}3D), rgba(16,19,27,0.92)`,
              border: `2px solid ${team.color_primary}`,
              opacity: busy && busy !== team.id ? 0.5 : 1,
            }}
          >
            <div style={{ width: 120, height: 120, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Shield team={team} size={120} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
              <span className="display" style={{ fontSize: 30, lineHeight: 0.95 }}>{team.name}</span>
              <span style={{ fontSize: 16, fontWeight: 500, color: 'var(--fg2)' }}>
                {busy === team.id ? t.joining : t.join}
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

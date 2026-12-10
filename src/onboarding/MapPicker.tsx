import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useLang } from '../i18n'
import Shield from '../components/Shield'
import MapPreview from './MapPreview'
import { usePresence } from '../room/usePresence'
import type { MapRow, Team } from '../types'

export type MapPickerProps = { onPick: (mapId: string) => void }

const TEXT = {
  es: { step: 'Paso 2 de 3', title: 'Elegí un mapa', live: 'Jugá ahora', soon: 'Próximamente', loading: 'Cargando…', playIn: 'Jugar en', playing: 'jugando ahora' },
  en: { step: 'Step 2 of 3', title: 'Pick a map', live: 'Play now', soon: 'Coming soon', loading: 'Loading…', playIn: 'Play in', playing: 'playing now' },
}

type Data = {
  maps: MapRow[]
  teams: Team[]
  owned: Record<string, Record<string, number>> // map -> team -> celdas
  totals: Record<string, number>
}

function LivePill({ mapId, label }: { mapId: string; label: string }) {
  const { total } = usePresence(mapId)
  return (
    <div
      role="status"
      style={{
        position: 'absolute', left: 12, top: 12, display: 'flex', alignItems: 'center', gap: 8,
        padding: '6px 12px 6px 10px', borderRadius: 999, background: 'rgba(16,19,27,0.9)',
        fontSize: 15, fontWeight: 600, zIndex: 2,
      }}
    >
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--online)' }} />
      {total} {label}
    </div>
  )
}

export default function MapPicker({ onPick }: MapPickerProps) {
  const { lang } = useLang()
  const t = TEXT[lang]
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      const m = await supabase.from('maps').select('*').in('status', ['live', 'soon']).order('sort')
      if (m.error) throw m.error
      const maps = (m.data ?? []) as MapRow[]
      const ids = maps.map((x) => x.id)
      const tm = await supabase.from('teams').select('*').in('map_id', ids).order('sort')
      if (tm.error) throw tm.error
      const sc = await supabase.from('map_scores').select('map_id, team_id, cells').in('map_id', ids)
      if (sc.error) throw sc.error
      const owned: Data['owned'] = {}
      for (const r of sc.data ?? []) {
        owned[r.map_id] ??= {}
        owned[r.map_id][r.team_id] = Number(r.cells)
      }
      const totals: Data['totals'] = {}
      await Promise.all(
        maps
          .filter((x) => x.status === 'live')
          .map(async (x) => {
            const c = await supabase.from('cells').select('*', { count: 'exact', head: true }).eq('map_id', x.id)
            totals[x.id] = c.count ?? 0
          }),
      )
      if (alive) setData({ maps, teams: (tm.data ?? []) as Team[], owned, totals })
    })().catch((e) => alive && setError(e.message ?? String(e)))
    return () => {
      alive = false
    }
  }, [])

  const pct = (mapId: string, teamId: string) => {
    const total = data?.totals[mapId] ?? 0
    const n = data?.owned[mapId]?.[teamId] ?? 0
    return total > 0 ? Math.round((n / total) * 100) : 0
  }

  const live = data?.maps.filter((m) => m.status === 'live') ?? []
  const soon = data?.maps.filter((m) => m.status === 'soon') ?? []

  return (
    <div className="screen">
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, height: 48 }}>
        <div style={{ flex: 1, display: 'flex', gap: 6 }} aria-label={t.step}>
          <div style={{ flex: 1, height: 4, borderRadius: 2, background: '#F4F5F7' }} />
          <div style={{ flex: 1, height: 4, borderRadius: 2, background: '#F4F5F7' }} />
          <div style={{ flex: 1, height: 4, borderRadius: 2, background: '#2A3040' }} />
        </div>
        <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--muted)' }}>2/3</span>
      </div>

      <div style={{ flex: 1, minHeight: 16 }} />
      <h1 className="display" style={{ margin: '0 0 20px', fontSize: 44 }}>{t.title}</h1>

      {error && <div role="alert" style={{ color: '#FF6B7A' }}>{error}</div>}
      {!data && !error && <div style={{ color: 'var(--muted)' }}>{t.loading}</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {live.map((m) => {
          const mt = data!.teams.filter((x) => x.map_id === m.id)
          return (
            <button
              key={m.id}
              type="button"
              aria-label={`${t.playIn} ${m.name}`}
              onClick={() => onPick(m.id)}
              style={{
                display: 'flex', flexDirection: 'column', padding: 0, textAlign: 'left',
                borderRadius: 20, background: 'var(--card)', border: '1px solid var(--border)',
                overflow: 'hidden', cursor: 'pointer', width: '100%',
              }}
            >
              <div style={{ position: 'relative', height: 188, width: '100%' }}>
                <MapPreview mapId={m.id} height={188} />
                <LivePill mapId={m.id} label={t.playing} />
              </div>
              <div style={{ padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: 12, width: '100%' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                  <span className="display" style={{ fontSize: 30 }}>{m.name}</span>
                  <span style={{ fontSize: 16, color: 'var(--muted)', flex: 1 }}>{m.country}</span>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#A3ABBA" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ alignSelf: 'center' }}>
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {mt.map((tm, i) => (
                    <div key={tm.id} style={{ display: 'contents' }}>
                      {i === 1 && <div style={{ flex: 1 }} />}
                      {i === 0 ? (
                        <>
                          <Shield team={tm} size={28} />
                          <span style={{ fontSize: 18, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{pct(m.id, tm.id)}%</span>
                        </>
                      ) : (
                        <>
                          <span style={{ fontSize: 18, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{pct(m.id, tm.id)}%</span>
                          <Shield team={tm} size={28} />
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {soon.length > 0 && (
        <>
          <div style={{ marginTop: 24, fontSize: 14, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: 'var(--muted)' }}>
            {t.soon}
          </div>
          <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
            {soon.map((m) => (
              <div
                key={m.id}
                aria-disabled="true"
                style={{
                  height: 120, padding: 14, borderRadius: 16, background: '#12151C', border: '1px dashed var(--border)',
                  display: 'flex', flexDirection: 'column', justifyContent: 'space-between', color: 'var(--placeholder)',
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="5" y="11" width="14" height="10" rx="2" />
                  <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                </svg>
                <div>
                  <div className="display" style={{ fontSize: 24 }}>{m.name}</div>
                  <div style={{ marginTop: 4, fontSize: 15 }}>{t.soon}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

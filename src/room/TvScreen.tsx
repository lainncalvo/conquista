import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { APP_NAME, PUBLIC_URL, TAGLINE } from '../config'
import { useLang } from '../i18n'
import { supabase } from '../lib/supabase'
import { useCells } from '../game/useCells'
import GameMap from '../game/GameMap'
import { usePulse } from '../game/usePulse'
import Shield from '../components/Shield'
import Feed from './Feed'
import { usePresence } from './usePresence'

// F11: modo TV para el proyector (SPEC 6). Pensado para 1920 x 1080. No requiere login.

export type TvScreenProps = { mapId: string }

const TEXT = {
  es: { scan: 'Escaneá y elegí tu equipo', playing: 'jugando ahora', total: 'jugaron en total', loading: 'Cargando…' },
  en: { scan: 'Scan and pick your team', playing: 'playing now', total: 'played in total', loading: 'Loading…' },
}

// Tonos claros para leer sobre el panel oscuro.
const LIGHT: Record<string, string> = { '#D7263D': '#FF7A8A', '#1E4FD8': '#8FB0FF', '#0B3D91': '#8FB0FF' }
function lightColor(c: string): string {
  return LIGHT[c.toUpperCase()] ?? c
}

function pctText(n: number): string {
  return n.toFixed(1).replace('.', ',') + '%'
}

const CSS = `
html, body { overflow: hidden }
.tv-root.tv-idle, .tv-root.tv-idle * { cursor: none !important }
`

export default function TvScreen({ mapId }: TvScreenProps) {
  const { lang } = useLang()
  const t = TEXT[lang]
  const { map, teams, cells } = useCells(mapId)
  const presence = usePresence(mapId)
  const { pulses } = usePulse(mapId) // la TV solo lee; nunca llama a sendTap
  const [qr, setQr] = useState('')
  const [idle, setIdle] = useState(false)
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight })
  const scale = Math.min(size.w / 1920, size.h / 1080)

  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const isLocal = /^(localhost|127\.|\[::1\])/.test(location.hostname)
  const url = `${isLocal ? location.origin : PUBLIC_URL}/?map=${mapId}`

  // Jugadores que alguna vez entraron a este mapa (aunque no estén online ahora).
  const [everPlayed, setEverPlayed] = useState<number | null>(null)
  useEffect(() => {
    let alive = true
    const load = async () => {
      const { count, error } = await supabase
        .from('memberships')
        .select('user_id', { count: 'exact', head: true })
        .eq('map_id', mapId)
      if (alive && !error && count !== null) setEverPlayed(count)
    }
    void load()
    const timer = window.setInterval(() => void load(), 10000)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [mapId])
  const shortUrl = url.replace(/^https?:\/\//, '')

  useEffect(() => {
    let alive = true
    QRCode.toDataURL(url, { margin: 2, errorCorrectionLevel: 'M', width: 896, color: { dark: '#0B0D12', light: '#FFFFFF' } })
      .then((d) => {
        if (alive) setQr(d)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [url])

  // Oculta el cursor tras 3 s sin mover el mouse.
  useEffect(() => {
    let timer = 0
    const arm = () => {
      setIdle(false)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setIdle(true), 3000)
    }
    arm()
    window.addEventListener('mousemove', arm)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('mousemove', arm)
    }
  }, [])

  // Islas en peligro (F19): si alguna amenaza venció, resolverla. Una llamada a la vez; errores ignorados.
  const cellsRef = useRef(cells)
  cellsRef.current = cells
  useEffect(() => {
    let busy = false
    const timer = window.setInterval(() => {
      if (busy) return
      const now = Date.now()
      let expired = false
      for (const c of cellsRef.current.values()) {
        if (c.threat_until && Date.parse(c.threat_until) <= now) {
          expired = true
          break
        }
      }
      if (!expired) return
      busy = true
      Promise.resolve(supabase.rpc('resolve_threats', { p_map: mapId }))
        .catch(() => {})
        .finally(() => {
          busy = false
        })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [mapId])

  const counts = new Map<string, number>()
  for (const c of cells.values()) if (c.owner) counts.set(c.owner, (counts.get(c.owner) ?? 0) + 1)
  const total = cells.size || 1
  const pcts = teams.map((tm) => ((counts.get(tm.id) ?? 0) / total) * 100)

  const display = { fontFamily: 'var(--font-display, "Barlow Condensed", system-ui, sans-serif)', fontWeight: 800 } as const

  return (
    <div
      className={'tv-root' + (idle ? ' tv-idle' : '')}
      style={{ position: 'fixed', inset: 0, background: '#0B0D12', overflow: 'hidden' }}
    >
      <style>{CSS}</style>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: 1920,
          height: 1080,
          display: 'flex',
          color: '#F4F5F7',
          transformOrigin: '0 0',
          transform: `translate(${(size.w - 1920 * scale) / 2}px, ${(size.h - 1080 * scale) / 2}px) scale(${scale})`,
        }}
      >

      {/* Columna del QR */}
      <div
        style={{
          width: 576,
          flex: 'none',
          boxSizing: 'border-box',
          padding: '64px 56px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          textAlign: 'center',
          borderRight: '1px solid #1F2430',
        }}
      >
        <div>
          <div style={{ ...display, fontSize: 104, lineHeight: 1 }}>{APP_NAME}</div>
          <div style={{ fontSize: 28, color: '#C9CED8', marginTop: 12 }}>{TAGLINE[lang]}</div>
        </div>
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
          <div
            style={{
              width: 448,
              aspectRatio: '1',
              background: '#fff',
              borderRadius: 28,
              overflow: 'hidden',
            }}
          >
            {qr && <img src={qr} alt={url} style={{ width: '100%', height: '100%', display: 'block' }} />}
          </div>
          <div style={{ fontSize: 40, fontWeight: 700, wordBreak: 'break-all' }}>{shortUrl}</div>
        </div>
        <div
          style={{
            ...display,
            fontSize: 36,
            color: '#FFD166',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="6" y="2" width="12" height="20" rx="3" />
            <path d="M11 18h2" />
          </svg>
          {t.scan}
        </div>
      </div>

      {/* Columna del mapa */}
      <div style={{ flex: 1, position: 'relative', minWidth: 0 }}>
        {map ? (
          <GameMap
            map={map}
            teams={teams}
            cells={cells}
            interactive={false}
            pulses={pulses}
            focus={{ lng: map.view_lng, lat: map.view_lat, zoom: map.view_zoom + 0.35 }}
          />
        ) : (
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 28, color: '#A3ABBA' }}>
            {t.loading}
          </div>
        )}

        {/* Marcador */}
        <div
          style={{
            position: 'absolute',
            top: 32,
            left: 32,
            right: 32,
            boxSizing: 'border-box',
            padding: '20px 28px',
            borderRadius: 20,
            background: 'rgba(16,19,27,0.9)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            pointerEvents: 'none',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            {teams.map((tm, i) => {
              const last = i === teams.length - 1 && teams.length > 1
              const parts = [
                <Shield key="s" team={tm} size={64} />,
                <span key="n" style={{ fontSize: 40, fontWeight: 700, color: lightColor(tm.color_primary) }}>
                  {tm.name}
                </span>,
                <span
                  key="p"
                  style={{ ...display, fontSize: 64, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}
                >
                  {pctText(pcts[i])}
                </span>,
              ]
              return (
                <div key={tm.id} style={{ display: 'contents' }}>
                  {last && <span style={{ flex: 1 }} />}
                  <span style={{ display: 'flex', alignItems: 'center', gap: 16 }}>{last ? parts.reverse() : parts}</span>
                </div>
              )
            })}
          </div>
          <div style={{ display: 'flex', height: 18, borderRadius: 9, overflow: 'hidden', background: '#222838' }}>
            {teams.map((tm, i) => {
              const last = i === teams.length - 1 && teams.length > 1
              return (
                <div key={tm.id} style={{ display: 'contents' }}>
                  {last && <span style={{ flex: 1 }} />}
                  <span style={{ width: `${pcts[i]}%`, background: tm.color_primary, transition: 'width 400ms' }} />
                </div>
              )
            })}
          </div>
          <div style={{ fontSize: 28, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <span>
              <span style={{ color: '#4ADE80' }}>●</span> {presence.total} {t.playing}
            </span>
            {teams.map((tm) => (
              <span key={tm.id} style={{ color: lightColor(tm.color_primary) }}>
                · {presence.byTeam[tm.id] ?? 0} {tm.initials}
              </span>
            ))}
            {everPlayed !== null && (
              <span style={{ color: '#C9CED8' }}>
                · {everPlayed} {t.total}
              </span>
            )}
          </div>
        </div>

        {/* Feed */}
        <div
          style={{
            position: 'absolute',
            right: 32,
            bottom: 40,
            width: 540,
            pointerEvents: 'none',
          }}
        >
          <Feed mapId={mapId} teams={teams} variant="tv" limit={5} />
        </div>
      </div>
      </div>
    </div>
  )
}

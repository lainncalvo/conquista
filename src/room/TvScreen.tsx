import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { APP_NAME, TAGLINE } from '../config'
import { useLang } from '../i18n'
import { supabase } from '../lib/supabase'
import { useCells } from '../game/useCells'
import GameMap from '../game/GameMap'
import Shield from '../components/Shield'
import Feed from './Feed'
import { usePresence } from './usePresence'

// F11: modo TV para el proyector (SPEC 6). Pensado para 1920 x 1080. No requiere login.

export type TvScreenProps = { mapId: string }

const TEXT = {
  es: { scan: 'Escaneá y elegí tu equipo', playing: 'jugando ahora', loading: 'Cargando…' },
  en: { scan: 'Scan and pick your team', playing: 'playing now', loading: 'Loading…' },
}

// Tonos claros para leer sobre el panel oscuro.
const LIGHT: Record<string, string> = { '#D7263D': '#FF7A8A', '#0B3D91': '#8FB0FF' }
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
  const [qr, setQr] = useState('')
  const [idle, setIdle] = useState(false)

  const url = `${location.origin}/?map=${mapId}`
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
      style={{ position: 'fixed', inset: 0, display: 'flex', background: '#0B0D12', color: '#F4F5F7', overflow: 'hidden' }}
    >
      <style>{CSS}</style>

      {/* Columna del QR */}
      <div
        style={{
          width: '30%',
          minWidth: 360,
          maxWidth: 576,
          boxSizing: 'border-box',
          padding: '4vh 3vw',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          textAlign: 'center',
          borderRight: '1px solid #1F2430',
        }}
      >
        <div>
          <div style={{ ...display, fontSize: 'min(5.4vw, 9.6vh)', lineHeight: 1 }}>{APP_NAME}</div>
          <div style={{ fontSize: 'min(1.45vw, 2.6vh)', color: '#C9CED8', marginTop: 12 }}>{TAGLINE[lang]}</div>
        </div>
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2.4vh' }}>
          <div
            style={{
              width: 'min(23.3vw, 41vh)',
              aspectRatio: '1',
              background: '#fff',
              borderRadius: 28,
              overflow: 'hidden',
            }}
          >
            {qr && <img src={qr} alt={url} style={{ width: '100%', height: '100%', display: 'block' }} />}
          </div>
          <div style={{ fontSize: 'min(2.1vw, 3.7vh)', fontWeight: 700, wordBreak: 'break-all' }}>{shortUrl}</div>
        </div>
        <div
          style={{
            ...display,
            fontSize: 'min(1.9vw, 3.3vh)',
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
            top: 'min(2.9vh, 32px)',
            left: 'min(1.7vw, 32px)',
            right: 'min(1.7vw, 32px)',
            boxSizing: 'border-box',
            padding: '2vh 28px',
            borderRadius: 20,
            background: 'rgba(16,19,27,0.9)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.4vh',
            pointerEvents: 'none',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            {teams.map((tm, i) => {
              const last = i === teams.length - 1 && teams.length > 1
              const parts = [
                <Shield key="s" team={tm} size={64} />,
                <span key="n" style={{ fontSize: 'min(2.1vw, 3.7vh)', fontWeight: 700, color: lightColor(tm.color_primary) }}>
                  {tm.name}
                </span>,
                <span
                  key="p"
                  style={{ ...display, fontSize: 'min(3.4vw, 5.9vh)', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}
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
          <div style={{ fontSize: 'min(1.45vw, 2.6vh)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <span>
              <span style={{ color: '#4ADE80' }}>●</span> {presence.total} {t.playing}
            </span>
            {teams.map((tm) => (
              <span key={tm.id} style={{ color: lightColor(tm.color_primary) }}>
                · {presence.byTeam[tm.id] ?? 0} {tm.initials}
              </span>
            ))}
          </div>
        </div>

        {/* Feed */}
        <div
          style={{
            position: 'absolute',
            right: 'min(1.7vw, 32px)',
            bottom: 'min(4vh, 40px)',
            width: 'min(28vw, 540px)',
            pointerEvents: 'none',
          }}
        >
          <Feed mapId={mapId} teams={teams} variant="tv" limit={5} />
        </div>
      </div>
    </div>
  )
}

import { useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { useLang } from '../i18n'
import { cellCenter, cellOf } from '../lib/geo'
import { useCells } from './useCells'
import GameMap from './GameMap'
import ScoreBar from './ScoreBar'
import EnclosureBanner from './EnclosureBanner'
import IslandAlert from './IslandAlert'
import ProfileSheet from './ProfileSheet'
import OnlinePill from '../room/OnlinePill'
import Feed from '../room/Feed'
import Shield from '../components/Shield'

// F05: pantalla Juego (SPEC 6). Mapa a pantalla completa + UI flotante.

export type GameScreenProps = { mapId: string; teamId: string; onBack: () => void }

const TEXT = {
  es: { loading: 'Cargando mapa…', error: 'No pudimos cargar el mapa.', retry: 'Reintentar', back: 'Volver a mapas', profile: 'Tu perfil' },
  en: { loading: 'Loading map…', error: "We couldn't load the map.", retry: 'Retry', back: 'Back to maps', profile: 'Your profile' },
}

const FOCUS_ZOOM = 14.5

const panel: CSSProperties = { background: 'rgba(16,19,27,0.9)', border: 0, color: 'var(--fg)', cursor: 'pointer' }

export default function GameScreen({ mapId, teamId, onBack }: GameScreenProps) {
  const { lang } = useLang()
  const t = TEXT[lang]
  const { map, teams, cells, loading, error } = useCells(mapId)
  const [profileOpen, setProfileOpen] = useState(false)

  const myTeam = teams.find((x) => x.id === teamId) ?? null

  // Abre en tu base con zoom 14,5.
  const focus = useMemo(() => {
    if (!map || !myTeam) return undefined
    const c = cellOf(map, myTeam.base_lng, myTeam.base_lat)
    const [lng, lat] = cellCenter(map, c.x, c.y)
    return { lng, lat, zoom: FOCUS_ZOOM }
  }, [map, myTeam])

  const me = useMemo(() => ({ teamId }), [teamId])

  if (error) {
    return (
      <div className="center">
        <div>
          <p>{t.error}</p>
          <p style={{ fontSize: 14 }}>{error}</p>
          <button className="btn" onClick={() => location.reload()}>
            {t.retry}
          </button>
        </div>
      </div>
    )
  }
  if (loading || !map) return <div className="center">{t.loading}</div>

  // Newell's: el borde negro no se ve; usar el rojo.
  const ring = myTeam ? (myTeam.color_secondary.toLowerCase() === '#111111' ? myTeam.color_primary : myTeam.color_secondary) : '#2a3040'

  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: 'var(--bg)' }}>
      <GameMap map={map} teams={teams} cells={cells} interactive={true} focus={focus} />

      {/* Barra de arriba */}
      <div
        style={{
          position: 'absolute',
          left: 12,
          right: 12,
          top: 'calc(env(safe-area-inset-top) + 12px)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          pointerEvents: 'none',
        }}
      >
        <button
          aria-label={t.back}
          onClick={onBack}
          style={{
            ...panel,
            pointerEvents: 'auto',
            width: 52,
            height: 52,
            flex: 'none',
            borderRadius: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', pointerEvents: 'auto' }}>
          <ScoreBar teams={teams} cells={cells} size="sm" />
        </div>
        <div style={{ flex: 'none', pointerEvents: 'auto' }}>
          <OnlinePill mapId={mapId} teams={teams} me={me} />
        </div>
        {myTeam && (
          <button
            aria-label={t.profile}
            onClick={() => setProfileOpen(true)}
            style={{
              ...panel,
              pointerEvents: 'auto',
              width: 52,
              height: 52,
              flex: 'none',
              boxSizing: 'border-box',
              borderRadius: '50%',
              border: `2px solid ${ring}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 0,
            }}
          >
            <Shield team={myTeam} size={30} />
          </button>
        )}
      </div>

      <IslandAlert mapId={mapId} teamId={teamId} teams={teams} cells={cells} />

      {/* Feed abajo */}
      <div
        style={{
          position: 'absolute',
          left: 12,
          right: 12,
          bottom: 'calc(env(safe-area-inset-bottom) + 24px)',
          pointerEvents: 'none',
        }}
      >
        <div style={{ pointerEvents: 'auto' }}>
          <Feed mapId={mapId} teams={teams} limit={3} variant="compact" />
        </div>
      </div>

      <EnclosureBanner event={null} />

      {profileOpen && (
        <ProfileSheet mapId={mapId} teamId={teamId} teams={teams} onClose={() => setProfileOpen(false)} />
      )}
    </div>
  )
}

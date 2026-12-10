import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { useLang } from '../i18n'
import { cellCenter, cellOf } from '../lib/geo'
import { useCells } from './useCells'
import GameMap from './GameMap'
import ScoreBar from './ScoreBar'
import EnclosureBanner from './EnclosureBanner'
import IslandAlert from './IslandAlert'
import ProfileSheet from './ProfileSheet'
import Tutorial, { tutorialDone } from './Tutorial'
import OnlinePill from '../room/OnlinePill'
import Feed from '../room/Feed'
import Shield from '../components/Shield'
import Toast from '../components/Toast'
import { useConquest } from './useConquest'
import { usePulse } from './usePulse'
import type { EnclosedEvent } from '../types'

// F05: pantalla Juego (SPEC 6). Mapa a pantalla completa + UI flotante.

export type GameScreenProps = { mapId: string; teamId: string; onBack: () => void }

const TEXT = {
  es: { loading: 'Cargando mapa…', error: 'No pudimos cargar el mapa.', retry: 'Reintentar', back: 'Volver a mapas', profile: 'Tu perfil', hint: 'Mantené apretada una cuadra pegada a tu territorio' },
  en: { loading: 'Loading map…', error: "We couldn't load the map.", retry: 'Retry', back: 'Back to maps', profile: 'Your profile', hint: 'Press and hold a block next to your territory' },
}

const FOCUS_ZOOM = 14.5

const panel: CSSProperties = { background: 'rgba(16,19,27,0.9)', border: 0, color: 'var(--fg)', cursor: 'pointer' }

export default function GameScreen({ mapId, teamId, onBack }: GameScreenProps) {
  const { lang } = useLang()
  const t = TEXT[lang]
  const { map, teams, cells, loading, error, setCellLocal } = useCells(mapId)
  const [profileOpen, setProfileOpen] = useState(false)
  const { sendTap, pulses } = usePulse(mapId)
  const { onCellPress, progress, lastEnclosed, toast } = useConquest({ mapId, teamId, cells, setCellLocal, sendTap })

  // Posición del dedo para el anillo de 80 px.
  const fingerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  // Ayuda la primera vez: se va con la primera conquista (useConquest guarda hintHold = 1).
  const [hintOn, setHintOn] = useState(() => readHint() !== '1')
  const [tutorialOn, setTutorialOn] = useState(() => !tutorialDone())
  useEffect(() => {
    if (hintOn && readHint() === '1') setHintOn(false)
  }, [cells, hintOn])

  const myTeam = teams.find((x) => x.id === teamId) ?? null

  // Abre en tu base con zoom 14,5.
  const focus = useMemo(() => {
    if (!map || !myTeam) return undefined
    const c = cellOf(map, myTeam.base_lng, myTeam.base_lat)
    const [lng, lat] = cellCenter(map, c.x, c.y)
    return { lng, lat, zoom: FOCUS_ZOOM }
  }, [map, myTeam])

  const me = useMemo(() => ({ teamId }), [teamId])

  // F19: isla ganada. Recordamos las celdas rivales que mi equipo rodea (threat_team = mi equipo).
  // Cuando pasan a mi equipo y la amenaza se borra, mostramos el banner de encierro.
  const islandRef = useRef<Set<string>>(new Set())
  const [islandWon, setIslandWon] = useState<EnclosedEvent>(null)
  useEffect(() => {
    const pending = islandRef.current
    let won = 0
    for (const [k, c] of cells) {
      if (c.threat_team === teamId) {
        pending.add(k)
      } else if (pending.has(k)) {
        pending.delete(k)
        if (c.owner === teamId) won++
      }
    }
    for (const k of pending) if (!cells.has(k)) pending.delete(k)
    if (won > 0) setIslandWon({ count: won, at: Date.now() })
  }, [cells, teamId])
  const bannerEvent: EnclosedEvent =
    islandWon && (!lastEnclosed || islandWon.at > lastEnclosed.at) ? islandWon : lastEnclosed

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

  let pressValue = 0
  for (const v of progress.values()) pressValue = v
  const sec = myTeam?.color_secondary ?? '#ffffff'
  const ringColor = isDark(sec) ? '#ffffff' : sec

  // Newell's: el borde negro no se ve; usar el rojo.
  const ring = myTeam ? (myTeam.color_secondary.toLowerCase() === '#111111' ? myTeam.color_primary : myTeam.color_secondary) : '#2a3040'

  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: 'var(--bg)' }}>
      <div
        style={{ position: 'absolute', inset: 0 }}
        onPointerDownCapture={(e) => {
          fingerRef.current = { x: e.clientX, y: e.clientY }
        }}
      >
        <GameMap
          map={map}
          teams={teams}
          cells={cells}
          interactive={true}
          focus={focus}
          onCellPress={onCellPress}
          progress={progress}
          pulses={pulses}
        />
      </div>

      {/* Anillo de conquista sobre el dedo (Guía visual F04) */}
      {pressValue > 0 && (
        <svg
          width="80"
          height="80"
          viewBox="0 0 80 80"
          aria-hidden="true"
          className={pressValue >= 1 ? 'fx-ring fx-ring-done' : 'fx-ring'}
          style={{
            position: 'absolute',
            left: fingerRef.current.x - 40,
            top: fingerRef.current.y - 40,
            pointerEvents: 'none',
            transform: 'rotate(-90deg)',
            zIndex: 20,
          }}
        >
          <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(11,13,18,.75)" strokeWidth="9" />
          <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="5" />
          <circle
            cx="40"
            cy="40"
            r="34"
            fill="none"
            stroke={ringColor}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={`${pressValue * 213.6} 213.6`}
            style={{ filter: `drop-shadow(0 0 4px ${ringColor})` }}
          />
        </svg>
      )}

      {/* Ayuda la primera vez: tu base queda en el centro; la flechita apunta hacia ella. */}
      {hintOn && !tutorialOn && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 'calc(50% + 96px)',
            transform: 'translateX(-50%)',
            width: 'min(320px, calc(100% - 32px))',
            boxSizing: 'border-box',
            background: 'rgba(16,19,27,.94)',
            borderRadius: 14,
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 16,
            fontWeight: 600,
            color: 'var(--fg)',
            pointerEvents: 'none',
            zIndex: 15,
          }}
        >
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: -10,
              left: '50%',
              marginLeft: -10,
              width: 0,
              height: 0,
              borderLeft: '10px solid transparent',
              borderRight: '10px solid transparent',
              borderBottom: '10px solid rgba(16,19,27,.94)',
            }}
          />
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flex: 'none' }}>
            <path
              d="M9 11V5.5a1.5 1.5 0 013 0V11m0-1.5a1.5 1.5 0 013 0V11m0-.5a1.5 1.5 0 013 0V15a6 6 0 01-6 6h-.6a6 6 0 01-4.6-2.2L4.5 15.6a1.5 1.5 0 012.3-1.9L9 16V11"
              stroke="#F5C518"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>{t.hint}</span>
        </div>
      )}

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

      {/* Segunda fila: jugadores online (no se superpone con el marcador en 360–390 px) */}
      <div
        style={{
          position: 'absolute',
          left: 12,
          right: 12,
          top: 'calc(env(safe-area-inset-top) + 72px)',
          display: 'flex',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}
      >
        <div style={{ pointerEvents: 'auto' }}>
          <OnlinePill mapId={mapId} teams={teams} me={me} />
        </div>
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

      <EnclosureBanner event={bannerEvent} />

      <Toast message={toast} />

      {tutorialOn && <Tutorial teams={teams} teamId={teamId} onDone={() => setTutorialOn(false)} />}

      {profileOpen && (
        <ProfileSheet mapId={mapId} teamId={teamId} teams={teams} onClose={() => setProfileOpen(false)} />
      )}
    </div>
  )
}

function readHint(): string | null {
  try {
    return localStorage.getItem('hintHold')
  } catch {
    return null
  }
}

function isDark(hex: string): boolean {
  const h = hex.replace('#', '')
  if (h.length !== 6) return false
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return 0.299 * r + 0.587 * g + 0.114 * b < 60
}

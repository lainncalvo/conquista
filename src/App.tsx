import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { useLang } from './i18n'
import Start from './onboarding/Start'
import Alias from './onboarding/Alias'
import MapPicker from './onboarding/MapPicker'
import TeamPicker from './onboarding/TeamPicker'
import GameScreen from './game/GameScreen'
import TvScreen from './room/TvScreen'

// Máquina de pantallas (SPEC 6): Inicio → Alias → Elegir mapa → Elegir equipo → Juego.
// Sin router: estado de React + query params (?map=rosario, ?tv=1).

const TEXT = {
  es: { loading: 'Cargando…', error: 'Algo falló. Probá de nuevo.' },
  en: { loading: 'Loading…', error: 'Something went wrong. Try again.' },
}

function readParams() {
  const p = new URLSearchParams(location.search)
  return { map: p.get('map'), tv: p.get('tv') === '1' }
}

function setMapParam(mapId: string | null) {
  const url = new URL(location.href)
  if (mapId) url.searchParams.set('map', mapId)
  else url.searchParams.delete('map')
  history.replaceState(null, '', url)
}

export default function App() {
  const initial = readParams()
  if (initial.tv && initial.map) return <TvScreen mapId={initial.map} />
  return <PlayerApp initialMap={initial.map} />
}

function PlayerApp({ initialMap }: { initialMap: string | null }) {
  const { lang } = useLang()
  const t = TEXT[lang]

  // undefined = todavía no sabemos; null = no hay.
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [hasProfile, setHasProfile] = useState<boolean | undefined>(undefined)
  const [mapId, setMapId] = useState<string | null>(initialMap)
  const [teamId, setTeamId] = useState<string | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  const userId = session?.user.id ?? null

  // Sesión
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  // Perfil
  useEffect(() => {
    if (!userId) {
      setHasProfile(undefined)
      return
    }
    let alive = true
    supabase
      .from('profiles')
      .select('id')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error: e }) => {
        if (!alive) return
        if (e) setError(e.message)
        else setHasProfile(!!data)
      })
    return () => {
      alive = false
    }
  }, [userId])

  // Equipo en el mapa elegido
  useEffect(() => {
    setTeamId(undefined)
    if (!userId || !hasProfile || !mapId) return
    let alive = true
    supabase
      .from('memberships')
      .select('team_id')
      .eq('user_id', userId)
      .eq('map_id', mapId)
      .maybeSingle()
      .then(({ data, error: e }) => {
        if (!alive) return
        if (e) setError(e.message)
        else setTeamId(data?.team_id ?? null)
      })
    return () => {
      alive = false
    }
  }, [userId, hasProfile, mapId])

  const onPlay = useCallback(async () => {
    setError(null)
    const { data } = await supabase.auth.getSession()
    if (data.session) {
      setSession(data.session)
      return
    }
    const { data: signed, error: e } = await supabase.auth.signInAnonymously()
    if (e) setError(e.message)
    else setSession(signed.session)
  }, [])

  const pickMap = useCallback((id: string) => {
    setMapParam(id)
    setMapId(id)
  }, [])

  const backToMaps = useCallback(() => {
    setMapParam(null)
    setMapId(null)
  }, [])

  if (error) {
    return (
      <div className="center">
        <div>
          <p>{t.error}</p>
          <p style={{ fontSize: 14 }}>{error}</p>
          <button className="btn" onClick={() => location.reload()}>
            ↻
          </button>
        </div>
      </div>
    )
  }

  if (session === undefined) return <div className="center">{t.loading}</div>
  if (!session || !userId) return <Start onPlay={onPlay} />
  if (hasProfile === undefined) return <div className="center">{t.loading}</div>
  if (!hasProfile) return <Alias userId={userId} onDone={() => setHasProfile(true)} />
  if (!mapId) return <MapPicker onPick={pickMap} />
  if (teamId === undefined) return <div className="center">{t.loading}</div>
  if (!teamId) return <TeamPicker mapId={mapId} onJoined={(id) => setTeamId(id)} />
  return <GameScreen mapId={mapId} teamId={teamId} onBack={backToMaps} />
}

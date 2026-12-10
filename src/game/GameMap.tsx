import { useEffect, useRef, useState } from 'react'
import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl'
// MapLibre 6 busca su worker junto a su .mjs; con Vite (dev y build) esa ruta se rompe.
// Le pasamos la URL del worker como asset.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import type {
  ExpressionSpecification,
  GeoJSONSource,
  LngLatBoundsLike,
  MapLayerMouseEvent,
  MapLayerTouchEvent,
  MapMouseEvent,
  MapTouchEvent,
} from 'maplibre-gl'
import type { FeatureCollection, Polygon } from 'geojson'
import type { Cell, MapRow, PressPhase, Team } from '../types'
import { cellKey, cellPolygon } from '../lib/geo'

// F05: mapa base girado + una celda por manzana, coloreadas por feature-state (SPEC 11).

export type GameMapProps = {
  map: MapRow
  teams: Team[]
  cells: Map<string, Cell>
  interactive: boolean
  focus?: { lng: number; lat: number; zoom: number }
  onCellPress?: (x: number, y: number, phase: PressPhase) => void
  progress?: Map<string, number>
  // F12: pulsos de otros jugadores (cellKey → equipo atacante).
  pulses?: Map<string, { teamId: string; at: number }>
}

setWorkerUrl(workerUrl)

const ESRI_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'
const ESRI_ATTR = 'Tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap contributors'
const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const OSM_ATTR = '© OpenStreetMap contributors'
// F16: manzanas reales de Rosario como fondo (F17 genera el archivo).
const MANZANAS_URL = '/manzanas.geojson'
const MANZANAS_ATTR = 'Manzanas: Municipalidad de Rosario'
const EMPTY_LINE = '#9aa3b5'
const MOVE_CANCEL_PX = 10
// F13: flash al conquistar y cascada del encierro.
const FLASH_MS = 300
const CASCADE_STEP_MS = 40
const CASCADE_MAX_MS = 700
// F12: pulso de ataque de otro jugador.
const PULSE_MS = 800

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

type CellFC = FeatureCollection<Polygon, { x: number; y: number }>

// Para Newell's el rojo de amenaza es más claro (Guía visual F04).
function threatColor(t: Team): string {
  return t.color_primary.toUpperCase() === '#D7263D' ? '#FF3B52' : t.color_primary
}

function teamMatch(teams: Team[], stateKey: string, pick: (t: Team) => string, fallback: string): ExpressionSpecification {
  if (teams.length === 0) return fallback as unknown as ExpressionSpecification
  const pairs: string[] = []
  for (const t of teams) pairs.push(t.id, pick(t))
  return ['match', ['coalesce', ['feature-state', stateKey], ''], ...pairs, fallback] as unknown as ExpressionSpecification
}

function isThreatened(c: Cell, now: number): boolean {
  return !!c.threat_team && !!c.threat_until && Date.parse(c.threat_until) > now
}

function cellState(c: Cell, now: number) {
  return {
    owner: c.owner ?? '',
    base: c.is_base,
    threat: isThreatened(c, now) ? c.threat_team : '',
  }
}

function emptyFC(): CellFC {
  return { type: 'FeatureCollection', features: [] }
}

export default function GameMap(props: GameMapProps) {
  const { map: mapRow, cells, interactive, focus, progress, pulses } = props
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const readyRef = useRef(false)
  const idsRef = useRef<Map<string, number>>(new Map())
  const appliedRef = useRef<Map<string, Cell>>(new Map())
  const appliedProgressRef = useRef<Map<string, number>>(new Map())
  const flashRef = useRef<Map<number, number>>(new Map())
  const flashRafRef = useRef(0)
  const fxTimersRef = useRef<Set<number>>(new Set())
  const appliedPulseRef = useRef<Map<string, number>>(new Map())
  const latestRef = useRef(props)
  latestRef.current = props
  const [attribution, setAttribution] = useState(ESRI_ATTR)

  // Crear el mapa (uno solo por montaje).
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const p = latestRef.current
    const row = p.map

    // Features de las celdas existentes + bbox para maxBounds.
    const ids = new Map<string, number>()
    const fc: CellFC = emptyFC()
    let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity
    let id = 0
    for (const c of p.cells.values()) {
      const ring = cellPolygon(row, c.x, c.y)
      for (const [lng, lat] of ring) {
        if (lng < minLng) minLng = lng
        if (lng > maxLng) maxLng = lng
        if (lat < minLat) minLat = lat
        if (lat > maxLat) maxLat = lat
      }
      ids.set(cellKey(c.x, c.y), id)
      fc.features.push({ type: 'Feature', id, properties: { x: c.x, y: c.y }, geometry: { type: 'Polygon', coordinates: [ring] } })
      id++
    }
    idsRef.current = ids
    appliedRef.current = new Map()
    appliedProgressRef.current = new Map()

    let maxBounds: LngLatBoundsLike | undefined
    if (Number.isFinite(minLng)) {
      const dx = (maxLng - minLng) * 0.1
      const dy = (maxLat - minLat) * 0.1
      maxBounds = [
        [minLng - dx, minLat - dy],
        [maxLng + dx, maxLat + dy],
      ]
    }

    const center: [number, number] = p.focus ? [p.focus.lng, p.focus.lat] : [row.view_lng, row.view_lat]
    const zoom = p.focus ? p.focus.zoom : row.view_zoom

    const m = new MapLibreMap({
      container: el,
      style: {
        version: 8,
        sources: {
          esri: { type: 'raster', tiles: [ESRI_URL], tileSize: 256, maxzoom: 16 },
        },
        layers: [
          { id: 'bg', type: 'background', paint: { 'background-color': '#0b0d12' } },
          { id: 'base', type: 'raster', source: 'esri' },
        ],
      },
      center,
      zoom,
      bearing: -row.angle_deg,
      pitch: 0,
      maxPitch: 0,
      maxBounds,
      interactive: p.interactive,
      attributionControl: false,
      doubleClickZoom: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    })
    mapRef.current = m
    if (p.interactive) {
      m.touchZoomRotate.disableRotation()
      m.keyboard.disableRotation()
    }

    // Plan B del mapa base: más de 5 errores de Esri → OSM oscurecido.
    let esriErrors = 0
    let usingOsm = false
    let manzanasWarned = false
    m.on('error', (e) => {
      const sourceId = (e as unknown as { sourceId?: string }).sourceId
      if (sourceId === 'manzanas') {
        // F16: si el archivo no carga, no mostramos nada y seguimos.
        if (!manzanasWarned) {
          manzanasWarned = true
          console.warn('[manzanas] no se pudo cargar', MANZANAS_URL)
          try {
            if (m.getLayer('manzanas-line')) m.removeLayer('manzanas-line')
            if (m.getLayer('manzanas-fill')) m.removeLayer('manzanas-fill')
          } catch {
            /* nada */
          }
        }
        return
      }
      if (sourceId !== 'esri' || usingOsm) return
      esriErrors++
      if (esriErrors <= 5) return
      usingOsm = true
      try {
        m.removeLayer('base')
        m.removeSource('esri')
        m.addSource('osm', { type: 'raster', tiles: [OSM_URL], tileSize: 256, maxzoom: 19 })
        m.addLayer(
          {
            id: 'base',
            type: 'raster',
            source: 'osm',
            paint: { 'raster-brightness-min': 0.9, 'raster-brightness-max': 0.15, 'raster-saturation': -0.8 },
          },
          m.getLayer('manzanas-fill') ? 'manzanas-fill' : m.getLayer('cells-fill') ? 'cells-fill' : undefined,
        )
        setAttribution(OSM_ATTR)
      } catch {
        /* sin mapa base: las celdas siguen */
      }
    })

    m.on('load', () => {
      const teamsNow = latestRef.current.teams
      m.addSource('cells', { type: 'geojson', data: fc })
      m.addSource('pressing', { type: 'geojson', data: emptyFC() })

      const hasOwner: ExpressionSpecification = ['!=', ['coalesce', ['feature-state', 'owner'], ''], '']
      const prog: ExpressionSpecification = ['coalesce', ['feature-state', 'progress'], 0]
      const threatOn: ExpressionSpecification = ['!=', ['coalesce', ['feature-state', 'threat'], ''], '']

      m.addLayer({
        id: 'cells-fill',
        type: 'fill',
        source: 'cells',
        paint: {
          'fill-color': [
            'case',
            ['all', ['>', prog, 0], ['!', hasOwner]],
            '#ffffff',
            teamMatch(teamsNow, 'owner', (t) => t.color_primary, '#000000'),
          ],
          'fill-opacity': [
            'case',
            ['>', prog, 0],
            ['+', 0.3, ['*', 0.55, prog]],
            ['boolean', ['feature-state', 'base'], false],
            0.85,
            hasOwner,
            0.55,
            0,
          ],
        },
      })
      // F16: manzanas debajo de las celdas, solo en Rosario y con zoom 13 o más.
      if (row.id === 'rosario') {
        try {
          m.addSource('manzanas', { type: 'geojson', data: MANZANAS_URL, attribution: MANZANAS_ATTR })
          m.addLayer(
            {
              id: 'manzanas-fill',
              type: 'fill',
              source: 'manzanas',
              minzoom: 13,
              paint: { 'fill-color': '#c9d1e3', 'fill-opacity': 0.07 },
            },
            'cells-fill',
          )
          m.addLayer(
            {
              id: 'manzanas-line',
              type: 'line',
              source: 'manzanas',
              minzoom: 13,
              paint: { 'line-color': '#8d97ad', 'line-opacity': 0.35, 'line-width': 0.6 },
            },
            'cells-fill',
          )
        } catch (err) {
          console.warn('[manzanas] no se pudo agregar la capa', err)
        }
      }
      // F13: brillo blanco de 300 ms al conquistar (feature-state `flash` 1 → 0).
      m.addLayer({
        id: 'cells-flash',
        type: 'fill',
        source: 'cells',
        paint: {
          'fill-color': '#ffffff',
          'fill-opacity': ['*', 0.75, ['coalesce', ['feature-state', 'flash'], 0]],
        },
      })
      m.addLayer({
        id: 'cells-line',
        type: 'line',
        source: 'cells',
        paint: {
          'line-color': teamMatch(teamsNow, 'owner', (t) => t.color_secondary, EMPTY_LINE),
          'line-opacity': ['case', hasOwner, 0.8, 0.18],
          'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.3, 15, 1],
        },
      })
      // Isla en peligro (F19): halo + borde grueso del color del equipo que rodea.
      m.addLayer({
        id: 'cells-threat-halo',
        type: 'line',
        source: 'cells',
        paint: {
          'line-color': teamMatch(teamsNow, 'threat', threatColor, '#ffffff'),
          'line-opacity': ['case', threatOn, 0.35, 0],
          'line-width': 12,
          'line-blur': 4,
        },
      })
      m.addLayer({
        id: 'cells-threat',
        type: 'line',
        source: 'cells',
        paint: {
          'line-color': teamMatch(teamsNow, 'threat', threatColor, '#ffffff'),
          'line-opacity': ['case', threatOn, 1, 0],
          'line-width': 4,
        },
      })
      // F12: pulso de ataque de otro jugador (borde grueso del color del atacante).
      m.addLayer({
        id: 'cells-pulse',
        type: 'line',
        source: 'cells',
        paint: {
          'line-color': teamMatch(teamsNow, 'pulse', (t) => t.color_primary, '#ffffff'),
          'line-opacity': ['case', ['!=', ['coalesce', ['feature-state', 'pulse'], ''], ''], 0.95, 0],
          'line-width': 5,
          'line-blur': 1,
        },
      })
      // Celda que se está apretando: borde blanco de 3 px (fuente aparte, Guía visual F04).
      m.addLayer({
        id: 'cells-pressing',
        type: 'line',
        source: 'pressing',
        paint: { 'line-color': '#ffffff', 'line-width': 3 },
      })

      readyRef.current = true
      syncCells()
      syncProgress()
      syncPulses()
    })

    // Latido del borde de amenaza: 3 → 6 → 3 px cada 1 s, solo si hay amenazas.
    const pulseTimer = window.setInterval(() => {
      if (!readyRef.current) return
      const now = Date.now()
      // Limpia amenazas vencidas aunque no cambie `cells`.
      let any = false
      for (const [key, c] of appliedRef.current) {
        if (!c.threat_team) continue
        const id = idsRef.current.get(key)
        if (id === undefined) continue
        if (isThreatened(c, now)) any = true
        else m.setFeatureState({ source: 'cells', id }, { threat: '' })
      }
      if (any) {
        const phase = (now % 1000) / 1000
        const w = 3 + 3 * Math.sin(phase * Math.PI)
        m.setPaintProperty('cells-threat', 'line-width', w)
      }
    }, 100)

    // Mantener apretado (F07 mide el tiempo).
    let press: { x: number; y: number; px: number; py: number } | null = null
    const cancel = () => {
      if (!press) return
      const { x, y } = press
      press = null
      latestRef.current.onCellPress?.(x, y, 'cancel')
    }
    const start = (e: MapLayerMouseEvent | MapLayerTouchEvent) => {
      const f = e.features?.[0]
      if (!f) return
      const x = Number(f.properties?.x)
      const y = Number(f.properties?.y)
      if (!Number.isFinite(x) || !Number.isFinite(y)) return
      cancel()
      press = { x, y, px: e.point.x, py: e.point.y }
      latestRef.current.onCellPress?.(x, y, 'start')
    }
    const move = (e: MapMouseEvent | MapTouchEvent) => {
      if (!press) return
      if (Math.hypot(e.point.x - press.px, e.point.y - press.py) > MOVE_CANCEL_PX) cancel()
    }
    const onTouchStartAny = (e: MapTouchEvent) => {
      if (e.originalEvent.touches.length > 1) cancel()
    }
    const onContextMenu = (e: Event) => e.preventDefault()

    if (p.interactive) {
      m.on('mousedown', 'cells-fill', (e: MapLayerMouseEvent) => {
        if (e.originalEvent.button === 0) start(e)
      })
      m.on('touchstart', 'cells-fill', (e: MapLayerTouchEvent) => {
        if (e.originalEvent.touches.length === 1) start(e)
      })
      m.on('touchstart', onTouchStartAny)
      m.on('mousemove', move)
      m.on('touchmove', move)
      m.on('mouseup', cancel)
      m.on('touchend', cancel)
      m.on('touchcancel', cancel)
      m.on('movestart', cancel)
      el.addEventListener('contextmenu', onContextMenu)
    }

    return () => {
      window.clearInterval(pulseTimer)
      cancelAnimationFrame(flashRafRef.current)
      flashRafRef.current = 0
      flashRef.current.clear()
      for (const t of fxTimersRef.current) window.clearTimeout(t)
      fxTimersRef.current.clear()
      appliedPulseRef.current.clear()
      el.removeEventListener('contextmenu', onContextMenu)
      readyRef.current = false
      mapRef.current = null
      m.remove()
    }
    // El mapa se crea una vez por mapa (id). Los cambios de celdas van por feature-state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapRow.id, interactive])

  // Aplica solo las celdas que cambiaron (sin setData).
  function syncCells() {
    const m = mapRef.current
    if (!m || !readyRef.current) return
    const cur = latestRef.current.cells
    const applied = appliedRef.current
    const ids = idsRef.current
    const now = Date.now()
    const fx = !reducedMotion()
    const conquered: { key: string; id: number; c: Cell }[] = []
    for (const [key, c] of cur) {
      const prev = applied.get(key)
      if (prev === c) continue
      const id = ids.get(key)
      if (id === undefined) continue
      applied.set(key, c)
      // Solo animamos cambios de dueño después de la carga inicial.
      if (fx && prev && c.owner && prev.owner !== c.owner) conquered.push({ key, id, c })
      else m.setFeatureState({ source: 'cells', id }, cellState(c, now))
    }
    if (conquered.length === 0) return
    // Encierro: varias celdas a la vez → aparecen en cascada (barrido en diagonal).
    conquered.sort((a, b) => a.c.x + a.c.y - (b.c.x + b.c.y))
    const step = Math.min(CASCADE_STEP_MS, CASCADE_MAX_MS / conquered.length)
    conquered.forEach(({ key, id, c }, i) => {
      const show = () => {
        if (mapRef.current !== m || appliedRef.current.get(key) !== c) return
        m.setFeatureState({ source: 'cells', id }, cellState(c, Date.now()))
        flashCell(id)
      }
      if (i === 0) return show()
      const t = window.setTimeout(() => {
        fxTimersRef.current.delete(t)
        show()
      }, Math.round(i * step))
      fxTimersRef.current.add(t)
    })
  }

  function flashCell(id: number) {
    const m = mapRef.current
    if (!m) return
    flashRef.current.set(id, performance.now())
    m.setFeatureState({ source: 'cells', id }, { flash: 1 })
    if (flashRafRef.current) return
    const loop = () => {
      const mm = mapRef.current
      if (!mm) {
        flashRafRef.current = 0
        return
      }
      const t = performance.now()
      for (const [fid, start] of flashRef.current) {
        const k = (t - start) / FLASH_MS
        if (k >= 1) {
          mm.setFeatureState({ source: 'cells', id: fid }, { flash: 0 })
          flashRef.current.delete(fid)
        } else {
          mm.setFeatureState({ source: 'cells', id: fid }, { flash: 1 - k })
        }
      }
      flashRafRef.current = flashRef.current.size > 0 ? requestAnimationFrame(loop) : 0
    }
    flashRafRef.current = requestAnimationFrame(loop)
  }

  function syncProgress() {
    const m = mapRef.current
    if (!m || !readyRef.current) return
    const cur = latestRef.current.progress ?? new Map<string, number>()
    const applied = appliedProgressRef.current
    const ids = idsRef.current
    for (const key of [...applied.keys()]) {
      if (cur.has(key)) continue
      const id = ids.get(key)
      if (id !== undefined) m.setFeatureState({ source: 'cells', id }, { progress: 0 })
      applied.delete(key)
    }
    const pressing: CellFC = emptyFC()
    const row = latestRef.current.map
    for (const [key, v] of cur) {
      const id = ids.get(key)
      if (id === undefined) continue
      if (applied.get(key) !== v) {
        m.setFeatureState({ source: 'cells', id }, { progress: v })
        applied.set(key, v)
      }
      if (v > 0) {
        const [x, y] = key.split(',').map(Number)
        pressing.features.push({
          type: 'Feature',
          properties: { x, y },
          geometry: { type: 'Polygon', coordinates: [cellPolygon(row, x, y)] },
        })
      }
    }
    ;(m.getSource('pressing') as GeoJSONSource | undefined)?.setData(pressing)
  }

  useEffect(() => {
    syncCells()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cells])

  function syncPulses() {
    const m = mapRef.current
    if (!m || !readyRef.current) return
    const cur = latestRef.current.pulses
    if (!cur) return
    const applied = appliedPulseRef.current
    for (const [key, p] of cur) {
      if (applied.get(key) === p.at) continue
      const id = idsRef.current.get(key)
      if (id === undefined) continue
      applied.set(key, p.at)
      m.setFeatureState({ source: 'cells', id }, { pulse: p.teamId })
      const at = p.at
      const t = window.setTimeout(() => {
        fxTimersRef.current.delete(t)
        if (mapRef.current !== m || appliedPulseRef.current.get(key) !== at) return
        appliedPulseRef.current.delete(key)
        m.setFeatureState({ source: 'cells', id }, { pulse: '' })
      }, PULSE_MS)
      fxTimersRef.current.add(t)
    }
  }

  useEffect(() => {
    syncPulses()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pulses])

  useEffect(() => {
    syncProgress()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress])

  // Si cambia el foco (por ejemplo, otra base), volar ahí.
  const focusKey = focus ? `${focus.lng},${focus.lat},${focus.zoom}` : ''
  useEffect(() => {
    const m = mapRef.current
    if (!m || !focus) return
    const c = m.getCenter()
    if (Math.abs(c.lng - focus.lng) < 1e-6 && Math.abs(c.lat - focus.lat) < 1e-6) return
    m.jumpTo({ center: [focus.lng, focus.lat], zoom: focus.zoom })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey])

  return (
    <div className="no-callout" style={{ position: 'absolute', inset: 0, background: '#0b0d12' }}>
      <div ref={containerRef} style={{ position: 'absolute', inset: 0 }} />
      <div
        style={{
          position: 'absolute',
          right: 8,
          bottom: 'calc(env(safe-area-inset-bottom) + 4px)',
          fontSize: 10,
          color: '#8A93A5',
          pointerEvents: 'none',
          textAlign: 'right',
        }}
      >
        {attribution}
        {mapRow.id === 'rosario' && (
          <>
            <br />
            {MANZANAS_ATTR}
          </>
        )}
      </div>
    </div>
  )
}

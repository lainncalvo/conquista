import { useCells } from '../game/useCells'
import GameMap from '../game/GameMap'

// La tarjeta es baja (188 px): alejamos el zoom para que se vea la ciudad entera.
const PREVIEW_ZOOM_OUT = 1.1

export type MapPreviewProps = { mapId: string; height: number | string; zoomOut?: number }

// F14: vista previa en vivo del mapa (sin interacción). Reusa useCells y GameMap.
export default function MapPreview({ mapId, height, zoomOut = PREVIEW_ZOOM_OUT }: MapPreviewProps) {
  const { map, teams, cells, loading } = useCells(mapId)
  const ready = !!map && !loading

  return (
    <div style={{ position: 'relative', width: '100%', height, overflow: 'hidden', background: '#0b0d12', pointerEvents: 'none' }}>
      {ready ? (
        <GameMap
          map={map}
          teams={teams}
          cells={cells}
          interactive={false}
          focus={{ lng: map.view_lng, lat: map.view_lat, zoom: map.view_zoom - zoomOut }}
        />
      ) : (
        <div className="map-preview-shimmer" style={{ position: 'absolute', inset: 0 }} />
      )}
      <style>{`
        @keyframes map-preview-glow { 0%,100% { opacity: .35 } 50% { opacity: .75 } }
        .map-preview-shimmer { background: linear-gradient(135deg, #151a24, #0b0d12 50%, #151a24); animation: map-preview-glow 1.6s ease-in-out infinite; }
      `}</style>
    </div>
  )
}

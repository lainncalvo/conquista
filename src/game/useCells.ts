import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { fetchAll } from '../lib/fetchAll'
import { cellKey } from '../lib/geo'
import type { Cell, MapRow, Team } from '../types'

// F03: carga mapa, equipos y celdas. F06: realtime (Broadcast `cells:<mapId>`) + recarga de respaldo.

const REFRESH_MS = 15_000

type CellPatch = { x: number; y: number; owner: string | null; threat_team?: string | null; threat_until?: string | null }
type CellsMessage = { cells?: CellPatch[]; refetch?: boolean }

const CELL_COLUMNS = 'map_id,x,y,owner,is_base,threat_team,threat_until'

export async function loadCells(mapId: string): Promise<Map<string, Cell>> {
  const rows = await fetchAll<Cell>((from, to) =>
    supabase
      .from('cells')
      .select(CELL_COLUMNS)
      .eq('map_id', mapId)
      .order('x')
      .order('y')
      .range(from, to),
  )
  const out = new Map<string, Cell>()
  for (const c of rows) out.set(cellKey(c.x, c.y), c)
  return out
}

function errorText(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message)
  return String(e)
}

export function useCells(mapId: string): {
  map: MapRow | null
  teams: Team[]
  cells: Map<string, Cell>
  loading: boolean
  error: string | null
  setCellLocal: (cell: Cell) => void
} {
  const [map, setMap] = useState<MapRow | null>(null)
  const [teams, setTeams] = useState<Team[]>([])
  const [cells, setCells] = useState<Map<string, Cell>>(() => new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    ;(async () => {
      try {
        const [m, t, c] = await Promise.all([
          supabase.from('maps').select('*').eq('id', mapId).single(),
          supabase.from('teams').select('*').eq('map_id', mapId).order('sort'),
          loadCells(mapId),
        ])
        if (m.error) throw m.error
        if (t.error) throw t.error
        if (!alive) return
        setMap(m.data as MapRow)
        setTeams((t.data ?? []) as Team[])
        setCells(c)
      } catch (e) {
        if (alive) setError(errorText(e))
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [mapId])

  // F06: realtime + recarga de respaldo
  useEffect(() => {
    let alive = true
    let reloading = false

    const reload = async () => {
      if (reloading) return
      reloading = true
      try {
        const c = await loadCells(mapId)
        if (alive) setCells(c)
      } catch (e) {
        console.warn('[cells] recarga falló:', errorText(e))
      } finally {
        reloading = false
      }
    }

    const channel = supabase
      .channel('cells:' + mapId)
      .on('broadcast', { event: 'cells' }, (msg) => {
        const data = (msg.payload ?? {}) as CellsMessage
        if (data.refetch) {
          void reload()
          return
        }
        const list = data.cells ?? []
        if (list.length === 0) return
        setCells((prev) => {
          const next = new Map(prev)
          for (const p of list) {
            const k = cellKey(p.x, p.y)
            const old = prev.get(k)
            next.set(k, {
              map_id: mapId,
              is_base: old?.is_base ?? false,
              x: p.x,
              y: p.y,
              owner: p.owner ?? null,
              threat_team: p.threat_team ?? null,
              threat_until: p.threat_until ?? null,
            })
          }
          return next
        })
      })
      .subscribe((status, err) => {
        console.log('[cells] canal cells:' + mapId + ':', status, err ? errorText(err) : '')
      })

    const timer = window.setInterval(() => void reload(), REFRESH_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reload()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      alive = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      void supabase.removeChannel(channel)
    }
  }, [mapId])

  const setCellLocal = useCallback((cell: Cell) => {
    setCells((prev) => {
      const next = new Map(prev)
      next.set(cellKey(cell.x, cell.y), cell)
      return next
    })
  }, [])

  return { map, teams, cells, loading, error, setCellLocal }
}

import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { fetchAll } from '../lib/fetchAll'
import { cellKey } from '../lib/geo'
import type { Cell, MapRow, Team } from '../types'

// Versión inicial (F03): carga mapa, equipos y celdas. F06 agrega realtime.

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

  const setCellLocal = useCallback((cell: Cell) => {
    setCells((prev) => {
      const next = new Map(prev)
      next.set(cellKey(cell.x, cell.y), cell)
      return next
    })
  }, [])

  return { map, teams, cells, loading, error, setCellLocal }
}

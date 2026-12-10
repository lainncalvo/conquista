import type { Cell, MapRow, PressPhase, Team } from '../types'
// Stub de F03. La feature F05 lo implementa sin cambiar las props (SPEC 12).

export type GameMapProps = {
  map: MapRow
  teams: Team[]
  cells: Map<string, Cell>
  interactive: boolean
  focus?: { lng: number; lat: number; zoom: number }
  onCellPress?: (x: number, y: number, phase: PressPhase) => void
  progress?: Map<string, number>
}

export default function GameMap(_props: GameMapProps) {
  return <div>GameMap</div>
}

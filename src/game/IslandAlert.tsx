import type { Cell, Team } from '../types'
// Stub de F03. La feature F19 lo implementa sin cambiar las props (SPEC 12).

export type IslandAlertProps = { mapId: string; teamId: string; teams: Team[]; cells: Map<string, Cell> }

export default function IslandAlert(_props: IslandAlertProps) {
  return null
}

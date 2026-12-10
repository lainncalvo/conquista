import type { Cell, Team } from '../types'
// Stub de F03. La feature F05 lo implementa sin cambiar las props (SPEC 12).

export type ScoreBarProps = { teams: Team[]; cells: Map<string, Cell>; size?: 'sm' | 'lg' }

export default function ScoreBar(_props: ScoreBarProps) {
  return <div>ScoreBar</div>
}

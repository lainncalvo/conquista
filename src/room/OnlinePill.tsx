import type { Team } from '../types'
// Stub de F03. La feature F10 lo implementa sin cambiar las props (SPEC 12).

export type OnlinePillProps = { mapId: string; teams: Team[]; me?: { teamId: string } }

export default function OnlinePill(_props: OnlinePillProps) {
  return null
}

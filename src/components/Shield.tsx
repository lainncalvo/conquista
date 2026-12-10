import type { Team } from "../types"
// Stub de F03. La feature F04 lo implementa sin cambiar las props (SPEC 12).

export type ShieldProps = { team: Team; size?: number }

export default function Shield(_props: ShieldProps) {
  return <div>Shield</div>
}

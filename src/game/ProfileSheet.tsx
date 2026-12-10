import type { Team } from '../types'
// Stub de F03. La feature F18 lo implementa sin cambiar las props (SPEC 12).

export type ProfileSheetProps = { mapId: string; teamId: string; teams: Team[]; onClose: () => void }

export default function ProfileSheet(_props: ProfileSheetProps) {
  return null
}

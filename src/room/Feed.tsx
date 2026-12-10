import type { Team } from '../types'
// Stub de F03. La feature F09 lo implementa sin cambiar las props (SPEC 12).

export type FeedProps = { mapId: string; teams: Team[]; limit?: number; variant?: 'compact' | 'tv' }

export default function Feed(_props: FeedProps) {
  return null
}

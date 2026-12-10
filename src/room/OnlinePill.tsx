import { useLang } from '../i18n'
import type { Team } from '../types'
import { usePresence } from './usePresence'

export type OnlinePillProps = { mapId: string; teams: Team[]; me?: { teamId: string } }

const TEXT = {
  es: { playing: 'jugando', label: 'Jugadores online' },
  en: { playing: 'playing', label: 'Players online' },
}

// Si el color del equipo es muy oscuro (Newell's negro), usa el secundario.
function readable(team: Team): string {
  const lum = (hex: string) => {
    const n = parseInt(hex.replace('#', '').slice(0, 6), 16)
    return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  }
  return lum(team.color_primary) < 0.3 ? team.color_secondary : team.color_primary
}

export default function OnlinePill({ mapId, teams, me }: OnlinePillProps) {
  const { lang } = useLang()
  const t = TEXT[lang]
  const { total, byTeam } = usePresence(mapId, me)

  return (
    <div
      role="status"
      aria-label={t.label}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        padding: '6px 12px',
        borderRadius: 14,
        background: 'rgba(16,19,27,0.9)',
        color: '#F4F5F7',
        fontSize: 14,
        fontWeight: 600,
        whiteSpace: 'nowrap',
      }}
    >
      <span
        aria-hidden
        style={{ width: 8, height: 8, borderRadius: '50%', background: '#3DDC84', flex: 'none' }}
      />
      <span>
        {total} {t.playing}
      </span>
      {teams.map((team) => (
        <span key={team.id} style={{ color: readable(team) }}>
          {byTeam[team.id] ?? 0} {team.initials}
        </span>
      ))}
    </div>
  )
}

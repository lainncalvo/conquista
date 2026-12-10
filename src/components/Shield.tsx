import { useState } from 'react'
import type { Team } from '../types'

export type ShieldProps = { team: Team; size?: number }

// Siempre un cuadrado de size x size. Imagen real; plan B: escudo SVG con colores e iniciales.
export default function Shield({ team, size = 40 }: ShieldProps) {
  const [failed, setFailed] = useState(false)

  if (team.crest_url && !failed) {
    return (
      <img
        src={team.crest_url}
        alt={team.name}
        width={size}
        height={size}
        onError={() => setFailed(true)}
        style={{ width: size, height: size, objectFit: 'contain', flex: 'none', display: 'block' }}
      />
    )
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={team.name}
      style={{ flex: 'none', display: 'block' }}
    >
      <path
        d="M12 8h76v44c0 20-18 33-38 40C30 85 12 72 12 52z"
        fill={team.color_primary}
        stroke={team.color_secondary}
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <text
        x="50"
        y="56"
        textAnchor="middle"
        fontSize="34"
        fontWeight="800"
        fill={team.color_secondary}
        fontFamily="Barlow Condensed, system-ui, sans-serif"
      >
        {team.initials}
      </text>
    </svg>
  )
}

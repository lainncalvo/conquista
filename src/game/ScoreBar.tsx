import type { Cell, Team } from '../types'
import Shield from '../components/Shield'
import { useLang } from '../i18n'

// F05: escudo + % de celdas de cada equipo. Total = celdas existentes.

export type ScoreBarProps = { teams: Team[]; cells: Map<string, Cell>; size?: 'sm' | 'lg' }

function fmtPct(pct: number, lang: 'es' | 'en'): string {
  const s = pct > 0 && pct < 10 ? pct.toFixed(1) : String(Math.round(pct))
  return `${lang === 'es' ? s.replace('.', ',') : s}%`
}

export default function ScoreBar({ teams, cells, size = 'sm' }: ScoreBarProps) {
  const { lang } = useLang()
  const fmt = (pct: number) => fmtPct(pct, lang)
  const counts = new Map<string, number>()
  for (const c of cells.values()) {
    if (c.owner) counts.set(c.owner, (counts.get(c.owner) ?? 0) + 1)
  }
  const total = cells.size || 1
  const pcts = teams.map((t) => ((counts.get(t.id) ?? 0) / total) * 100)

  const lg = size === 'lg'
  const shield = lg ? 56 : 24
  const font = lg ? 48 : 17
  const barH = lg ? 12 : 6

  return (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        height: lg ? 'auto' : 52,
        boxSizing: 'border-box',
        padding: lg ? '16px 20px' : '0 8px',
        borderRadius: 14,
        background: 'rgba(16,19,27,0.9)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: lg ? 12 : 5,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: lg ? 12 : 6 }}>
        {teams.map((t, i) => {
          const last = i === teams.length - 1 && teams.length > 1
          const pct = (
            <span
              key="p"
              style={{
                fontSize: font,
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
                fontFamily: lg ? 'var(--font-display)' : undefined,
                lineHeight: 1,
              }}
            >
              {fmt(pcts[i])}
            </span>
          )
          const sh = <Shield key="s" team={t} size={shield} />
          return (
            <div key={t.id} style={{ display: 'contents' }}>
              {last && <span style={{ flex: 1 }} />}
              <span
                aria-label={`${t.name} ${fmt(pcts[i])}`}
                style={{ display: 'flex', alignItems: 'center', gap: lg ? 12 : 6 }}
              >
                {last ? [pct, sh] : [sh, pct]}
              </span>
            </div>
          )
        })}
      </div>
      <div style={{ display: 'flex', height: barH, borderRadius: barH / 2, overflow: 'hidden', background: '#222838' }}>
        {teams.map((t, i) => {
          const last = i === teams.length - 1 && teams.length > 1
          return (
            <div key={t.id} style={{ display: 'contents' }}>
              {last && <span style={{ flex: 1 }} />}
              <span style={{ width: `${pcts[i]}%`, background: t.color_primary, transition: 'width 300ms' }} />
            </div>
          )
        })}
      </div>
    </div>
  )
}

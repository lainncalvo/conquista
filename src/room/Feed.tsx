import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useLang } from '../i18n'
import type { Capture, Team } from '../types'

export type FeedProps = { mapId: string; teams: Team[]; limit?: number; variant?: 'compact' | 'tv' }

const TEXT = {
  es: {
    one: 'conquistó una manzana',
    many: (n: number) => `encerró ${n} manzanas`,
    island: (n: number) => `se quedó con una isla de ${n} ${n === 1 ? 'manzana' : 'manzanas'}`,
    empty: 'Todavía no hay jugadas.',
    label: 'Últimas jugadas',
  },
  en: {
    one: 'conquered a block',
    many: (n: number) => `enclosed ${n} blocks`,
    island: (n: number) => `took an island of ${n} ${n === 1 ? 'block' : 'blocks'}`,
    empty: 'No moves yet.',
    label: 'Latest moves',
  },
}

const CSS = `
@keyframes feedIn { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
.feed-row { animation: feedIn .3s ease-out }
`

export default function Feed({ mapId, teams, limit, variant = 'compact' }: FeedProps) {
  const { lang } = useLang()
  const t = TEXT[lang]
  const tv = variant === 'tv'
  const max = limit ?? (tv ? 8 : 3)
  const [items, setItems] = useState<Capture[]>([])

  useEffect(() => {
    let alive = true
    setItems([])

    const channel = supabase
      .channel('feed:' + mapId)
      .on('broadcast', { event: 'capture' }, (msg) => {
        const c = msg.payload as Capture | undefined
        if (!c || typeof c.nickname !== 'string') return
        setItems((prev) => (prev.some((p) => p.id === c.id) ? prev : [c, ...prev].slice(0, max)))
      })
      .subscribe()

    supabase
      .from('captures')
      .select('*')
      .eq('map_id', mapId)
      .order('created_at', { ascending: false })
      .limit(max)
      .then(({ data }) => {
        if (!alive || !data) return
        // Une lo traído con lo que llegó por Broadcast mientras tanto.
        setItems((prev) => {
          const seen = new Set(prev.map((p) => p.id))
          return [...prev, ...(data as Capture[]).filter((d) => !seen.has(d.id))]
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
            .slice(0, max)
        })
      })

    return () => {
      alive = false
      supabase.removeChannel(channel)
    }
  }, [mapId, max])

  const lines = items.slice(0, max)

  return (
    <div
      role="log"
      aria-label={t.label}
      style={{
        background: 'rgba(16,19,27,0.9)',
        borderRadius: 14,
        padding: tv ? '20px 24px' : '8px 12px',
        display: 'flex',
        flexDirection: 'column',
        gap: tv ? 14 : 4,
        maxHeight: tv ? undefined : '25vh',
        overflow: 'hidden',
        color: '#F4F5F7',
        fontSize: tv ? 28 : 14,
        lineHeight: 1.3,
      }}
    >
      <style>{CSS}</style>
      {lines.length === 0 && <div style={{ color: '#8A93A5' }}>{t.empty}</div>}
      {lines.map((c) => {
        const team = teams.find((x) => x.id === c.team_id)
        const text =
          c.kind === 'island' ? t.island(c.enclosed) : c.enclosed > 0 ? t.many(c.enclosed) : t.one
        return (
          <div
            key={c.id}
            className="feed-row"
            style={{ display: 'flex', alignItems: 'center', gap: tv ? 14 : 8, minWidth: 0 }}
          >
            <span
              aria-hidden
              style={{
                flex: 'none',
                width: tv ? 18 : 10,
                height: tv ? 18 : 10,
                borderRadius: 3,
                background: team?.color_primary ?? '#9aa3b5',
                border: `1px solid ${team?.color_secondary ?? '#fff'}`,
              }}
            />
            <span
              style={{
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: tv ? 'normal' : 'nowrap',
              }}
            >
              <strong>{c.nickname}</strong>
              {team && <span style={{ color: '#B8BFCC' }}> ({team.name})</span>} {text}
            </span>
          </div>
        )
      })}
    </div>
  )
}

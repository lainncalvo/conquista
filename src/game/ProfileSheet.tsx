import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { useLang } from '../i18n'
import { supabase } from '../lib/supabase'
import Shield from '../components/Shield'
import type { Team } from '../types'

// F18: perfil del jugador. Hoja a pantalla completa, temática según el equipo (SPEC 12).

export type ProfileSheetProps = { mapId: string; teamId: string; teams: Team[]; onClose: () => void }

const TEXT = {
  es: {
    fan: (n: string) => `Hincha de ${n}`,
    stole: 'Le robé',
    blocksFrom: 'manzanas de Rosario a',
    blocksFromRivals: 'manzanas de Rosario a los rivales',
    zero: (n: string) => `Todavía no le robaste manzanas a ${n}. ¡Salí a buscarlas!`,
    zeroRivals: 'Todavía no les robaste manzanas a los rivales. ¡Salí a buscarlas!',
    totalA: 'Conquistaste ',
    totalB: ' manzanas en total',
    back: 'Volver al mapa',
    close: 'Cerrar',
    title: 'Tu perfil',
    loading: 'Cargando…',
  },
  en: {
    fan: (n: string) => `${n} fan`,
    stole: 'I stole',
    blocksFrom: 'Rosario blocks from',
    blocksFromRivals: 'Rosario blocks from rivals',
    zero: (n: string) => `You have not stolen blocks from ${n} yet. Go get some!`,
    zeroRivals: 'You have not stolen blocks from rivals yet. Go get some!',
    totalA: 'You conquered ',
    totalB: ' blocks in total',
    back: 'Back to map',
    close: 'Close',
    title: 'Your profile',
    loading: 'Loading…',
  },
}

function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return 0
  const n = parseInt(m[1], 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}

// Aclara un color mezclándolo con blanco (para el número sobre fondo oscuro).
function lighten(hex: string, amt: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return hex
  const n = parseInt(m[1], 16)
  const f = (v: number) => Math.round(v + (255 - v) * amt)
  return `rgb(${f((n >> 16) & 255)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`
}

const display: CSSProperties = { fontFamily: 'var(--font-display)', fontWeight: 800, textTransform: 'uppercase', lineHeight: 1 }

function Screw({ pos }: { pos: CSSProperties }) {
  return <span aria-hidden style={{ position: 'absolute', width: 10, height: 10, borderRadius: '50%', background: 'rgba(11,13,18,.35)', ...pos }} />
}

export default function ProfileSheet({ mapId, teamId, teams, onClose }: ProfileSheetProps) {
  const { lang } = useLang()
  const t = TEXT[lang]
  const [data, setData] = useState<{ nickname: string; stolen: number; total: number } | null>(null)

  const mine = teams.find((x) => x.id === teamId) ?? null
  const rivals = teams.filter((x) => x.id !== teamId)
  const rival = rivals.length === 1 ? rivals[0] : null

  useEffect(() => {
    let alive = true
    ;(async () => {
      const { data: u } = await supabase.auth.getUser()
      const uid = u.user?.id
      if (!uid) return
      const [m, p] = await Promise.all([
        supabase.from('memberships').select('cells_conquered, cells_stolen').eq('user_id', uid).eq('map_id', mapId).maybeSingle(),
        supabase.from('profiles').select('nickname').eq('id', uid).maybeSingle(),
      ])
      if (!alive) return
      setData({
        nickname: (p.data?.nickname as string | undefined) ?? '',
        stolen: (m.data?.cells_stolen as number | undefined) ?? 0,
        total: (m.data?.cells_conquered as number | undefined) ?? 0,
      })
    })()
    return () => {
      alive = false
    }
  }, [mapId])

  if (!mine) return null

  const pri = mine.color_primary
  const sec = mine.color_secondary
  const lightSec = luminance(sec) > 0.4
  const bg = lightSec
    ? `repeating-linear-gradient(90deg, ${pri} 0 12.5%, ${sec} 12.5% 25%)`
    : `linear-gradient(90deg, ${pri} 50%, ${sec} 50%)`
  const ringColor = lightSec ? sec : pri
  const plate = lightSec
    ? { bg: sec, border: '#0B0D12', text: pri, num: pri }
    : { bg: sec, border: pri, text: '#fff', num: lighten(pri, 0.25) }

  const nick = data?.nickname ?? ''
  const nickSize = nick.length > 12 ? 34 : 46
  const stolen = data?.stolen ?? 0
  const total = data?.total ?? 0
  const rivalName = rival ? rival.name : ''

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
      style={{
        position: 'fixed', inset: 0, zIndex: 50, background: bg, color: '#fff', overflowY: 'auto',
        display: 'flex', flexDirection: 'column',
        paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <div
        aria-hidden
        style={{ position: 'fixed', inset: 0, pointerEvents: 'none', background: 'linear-gradient(to bottom, rgba(11,13,18,.25), rgba(11,13,18,.35) 45%, rgba(11,13,18,.8))' }}
      />
      <div style={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '16px 24px 24px', minHeight: 0 }}>
        <button
          onClick={onClose}
          aria-label={t.close}
          style={{
            position: 'absolute', top: 12, right: 16, width: 48, height: 48, borderRadius: '50%', border: 0, cursor: 'pointer',
            background: 'rgba(11,13,18,.88)', color: '#fff', fontSize: 26, lineHeight: 1,
          }}
        >
          ×
        </button>

        <div
          style={{
            marginTop: 48, width: 176, height: 176, borderRadius: '50%', background: 'rgba(11,13,18,.88)',
            border: `5px solid ${ringColor}`, display: 'grid', placeItems: 'center', flex: 'none',
          }}
        >
          <Shield team={mine} size={128} />
        </div>

        <div
          style={{
            ...display, marginTop: 16, background: '#0B0D12', padding: '6px 14px', transform: 'rotate(-2deg)',
            fontSize: nickSize, maxWidth: '100%', overflowWrap: 'anywhere', textAlign: 'center',
          }}
        >
          {nick || ' '}
        </div>
        <div style={{ ...display, marginTop: 12, fontSize: 16, fontWeight: 700, letterSpacing: '.04em' }}>{t.fan(mine.name)}</div>

        <div
          style={{
            position: 'relative', marginTop: 22, width: '100%', maxWidth: 420, transform: 'rotate(-1.5deg)', borderRadius: 20,
            background: plate.bg, border: `4px solid ${plate.border}`, color: plate.text, padding: '20px 16px',
            textAlign: 'center', boxShadow: '0 8px 24px rgba(0,0,0,.4)',
          }}
        >
          <Screw pos={{ top: 8, left: 8 }} />
          <Screw pos={{ top: 8, right: 8 }} />
          <Screw pos={{ bottom: 8, left: 8 }} />
          <Screw pos={{ bottom: 8, right: 8 }} />
          {data === null ? (
            <div style={{ ...display, fontSize: 26, padding: '40px 0' }}>{t.loading}</div>
          ) : stolen === 0 ? (
            <div style={{ ...display, fontSize: 28, lineHeight: 1.1, padding: '12px 0' }}>
              {rival ? t.zero(rivalName) : t.zeroRivals}
            </div>
          ) : (
            <>
              <div style={{ ...display, fontSize: 28 }}>{t.stole}</div>
              <div style={{ ...display, fontSize: 112, color: plate.num, fontVariantNumeric: 'tabular-nums', margin: '2px 0' }}>{stolen}</div>
              <div style={{ ...display, fontSize: 26 }}>{rival ? t.blocksFrom : t.blocksFromRivals}</div>
              {rival && (
                <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
                  <Shield team={rival} size={40} />
                  <span style={{ ...display, fontSize: 30 }}>{rivalName}</span>
                </div>
              )}
            </>
          )}
        </div>

        <div style={{ marginTop: 20, background: 'rgba(16,19,27,.88)', borderRadius: 12, padding: '10px 16px', fontSize: 16, textAlign: 'center' }}>
          {t.totalA}
          <b>{total}</b>
          {t.totalB}
        </div>

        <div style={{ flex: 1, minHeight: 16 }} />
        <button
          onClick={onClose}
          style={{
            width: '100%', maxWidth: 420, height: 56, borderRadius: 16, border: 0, cursor: 'pointer',
            background: '#F4F5F7', color: '#0B0D12', fontWeight: 700, fontSize: 18,
          }}
        >
          {t.back}
        </button>
      </div>
    </div>
  )
}

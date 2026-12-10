import { useState } from 'react'
import type { CSSProperties } from 'react'
import { useLang } from '../i18n'
import type { Team } from '../types'

export type TutorialProps = { teams: Team[]; teamId: string; onDone: () => void }

const TEXT = {
  es: {
    steps: [
      { title: 'Mantené apretado', body: 'Apoyá el dedo sobre una cuadra hasta que el anillo se llene.' },
      { title: 'Solo al lado de lo tuyo', body: 'Podés conquistar cuadras pegadas a tu territorio.' },
      { title: 'Encerrá zonas', body: 'Si rodeás una zona, toda pasa a tu color.' },
      { title: 'Islas y bases', body: 'Una isla rival sin conexión con su base es tuya en 10 s. Las bases nunca se pierden.' },
    ],
    next: 'Siguiente',
    play: '¡A jugar!',
    skip: 'Saltar',
    label: 'Cómo se juega',
  },
  en: {
    steps: [
      { title: 'Press and hold', body: 'Hold your finger on a block until the ring fills up.' },
      { title: 'Only next to yours', body: 'You can only take blocks next to your territory.' },
      { title: 'Surround areas', body: 'Surround an area and it all turns your color.' },
      { title: 'Islands and bases', body: 'A rival island cut off from its base is yours in 10 s. Bases are never lost.' },
    ],
    next: 'Next',
    play: "Let's play!",
    skip: 'Skip',
    label: 'How to play',
  },
}

export function tutorialDone(): boolean {
  try {
    return localStorage.getItem('tutorialDone') === '1'
  } catch {
    return true
  }
}

const EMPTY = '#1c2130'
const CELL = 30
const GAP = 4

export default function Tutorial({ teams, teamId, onDone }: TutorialProps) {
  const { lang } = useLang()
  const t = TEXT[lang]
  const [step, setStep] = useState(0)
  const last = step === t.steps.length - 1

  const mine = teams.find((x) => x.id === teamId)
  const rival = teams.find((x) => x.id !== teamId)
  const me = mine?.color_primary ?? '#3b82f6'
  const them = rival?.color_primary ?? '#e11d48'

  const finish = () => {
    try {
      localStorage.setItem('tutorialDone', '1')
    } catch {
      /* localStorage bloqueado */
    }
    onDone()
  }

  const s = t.steps[step]

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.label}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 40,
        background: 'rgba(5,6,10,.45)',
        display: 'flex',
        alignItems: 'flex-end',
        touchAction: 'none',
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <style>{CSS}</style>
      <div
        style={{
          margin: '0 12px calc(env(safe-area-inset-bottom) + 12px)',
          width: '100%',
          boxSizing: 'border-box',
          background: 'rgba(16,19,27,.94)',
          borderRadius: 18,
          boxShadow: '0 14px 36px rgba(0,0,0,.55)',
          padding: '20px 20px 12px',
          color: 'var(--fg, #F4F5F7)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
          <Illustration step={step} me={me} them={them} />
        </div>
        <h2
          style={{
            margin: 0,
            fontFamily: "'Barlow Condensed', system-ui, sans-serif",
            fontWeight: 800,
            fontSize: 28,
            lineHeight: 1.05,
            textTransform: 'uppercase',
          }}
        >
          {s.title}
        </h2>
        <p style={{ margin: '8px 0 16px', fontFamily: 'Inter, system-ui, sans-serif', fontSize: 17, lineHeight: 1.4, minHeight: 48 }}>
          {s.body}
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 14 }} aria-hidden="true">
          {t.steps.map((_, i) => (
            <span
              key={i}
              style={{
                width: i === step ? 22 : 8,
                height: 8,
                borderRadius: 4,
                background: i === step ? '#F4F5F7' : 'rgba(244,245,247,.3)',
                transition: 'width .2s',
              }}
            />
          ))}
        </div>
        <button
          onClick={() => (last ? finish() : setStep(step + 1))}
          style={{
            width: '100%',
            height: 52,
            border: 0,
            borderRadius: 14,
            background: '#F4F5F7',
            color: '#0B0D12',
            fontFamily: "'Barlow Condensed', system-ui, sans-serif",
            fontWeight: 800,
            fontSize: 20,
            textTransform: 'uppercase',
            cursor: 'pointer',
          }}
        >
          {last ? t.play : t.next}
        </button>
        {!last && (
          <button
            onClick={finish}
            style={{
              width: '100%',
              height: 48,
              marginTop: 4,
              border: 0,
              background: 'transparent',
              color: 'rgba(244,245,247,.7)',
              fontFamily: 'Inter, system-ui, sans-serif',
              fontSize: 16,
              cursor: 'pointer',
            }}
          >
            {t.skip}
          </button>
        )}
        {last && <div style={{ height: 52 }} />}
      </div>
    </div>
  )
}

const CSS = `
@keyframes tut-ring { from { stroke-dashoffset: 88 } to { stroke-dashoffset: 0 } }
@keyframes tut-blink { 0%,100% { opacity: 1 } 50% { opacity: .25 } }
@keyframes tut-fill { 0%,40% { fill: ${EMPTY} } 60%,100% { fill: var(--tut-me) } }
.tut-ring { animation: tut-ring 1.6s linear infinite }
.tut-blink { animation: tut-blink 1s ease-in-out infinite }
.tut-fill { animation: tut-fill 2.4s ease-in-out infinite alternate }
@media (prefers-reduced-motion: reduce) {
  .tut-ring, .tut-blink, .tut-fill { animation: none }
  .tut-fill { fill: var(--tut-me) }
}
`

function Illustration({ step, me, them }: { step: number; me: string; them: string }) {
  const cols = step === 3 ? 4 : 3
  const rows = 3
  // Color de cada celda según el paso: 'm' mío, 'r' rival, '' vacía, 'f' se pinta, 't' objetivo.
  const layouts: string[][] = [
    ['m', '', '', 'm', 't', '', 'm', '', ''],
    ['m', 't', '', 'm', 't', '', 'm', 't', ''],
    ['m', 'm', 'm', 'm', 'f', 'm', 'm', 'm', 'm'],
    ['m', 'm', 'm', '', 'm', 'r', 'm', '', 'm', 'm', 'm', ''],
  ]
  const cells = layouts[step]
  const w = cols * CELL + (cols - 1) * GAP
  const h = rows * CELL + (rows - 1) * GAP
  const style = { '--tut-me': me } as CSSProperties

  return (
    <svg width={w + 8} height={h + 8} viewBox={`-4 -4 ${w + 8} ${h + 8}`} style={style} aria-hidden="true">
      {cells.map((c, i) => {
        const x = (i % cols) * (CELL + GAP)
        const y = Math.floor(i / cols) * (CELL + GAP)
        const fill = c === 'm' ? me : c === 'r' ? them : EMPTY
        return (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width={CELL}
              height={CELL}
              rx={5}
              fill={fill}
              className={c === 'f' ? 'tut-fill' : undefined}
              stroke={c === 't' && step === 1 ? '#F4F5F7' : 'none'}
              strokeWidth={2}
              strokeDasharray={c === 't' && step === 1 ? '4 3' : undefined}
            />
            {c === 'r' && (
              <rect
                x={x - 2}
                y={y - 2}
                width={CELL + 4}
                height={CELL + 4}
                rx={6}
                fill="none"
                stroke="#F5C518"
                strokeWidth={2.5}
                className="tut-blink"
              />
            )}
            {c === 't' && step === 0 && (
              <circle
                cx={x + CELL / 2}
                cy={y + CELL / 2}
                r={14}
                fill="none"
                stroke="#F4F5F7"
                strokeWidth={3}
                strokeDasharray="88"
                className="tut-ring"
                transform={`rotate(-90 ${x + CELL / 2} ${y + CELL / 2})`}
              />
            )}
          </g>
        )
      })}
    </svg>
  )
}

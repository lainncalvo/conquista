import { useState } from 'react'
import type { ReactNode } from 'react'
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
    stepOf: (n: number) => `Paso ${n} de 4`,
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
    stepOf: (n: number) => `Step ${n} of 4`,
  },
}

export function tutorialDone(): boolean {
  try {
    return localStorage.getItem('tutorialDone') === '1'
  } catch {
    return true
  }
}

export default function Tutorial({ teams, teamId, onDone }: TutorialProps) {
  const { lang } = useLang()
  const t = TEXT[lang]
  const [step, setStep] = useState(0)
  const last = step === t.steps.length - 1

  const mine = teams.find((x) => x.id === teamId)
  const rival = teams.find((x) => x.id !== teamId)
  const colors: Colors = {
    me: mine?.color_primary ?? '#2F5BD3',
    meLine: mine ? (isDark(mine.color_secondary) ? '#FFFFFF' : mine.color_secondary) : '#FFFFFF',
    them: rival?.color_primary ?? '#D3302F',
  }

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
      style={{ position: 'absolute', inset: 0, zIndex: 40, background: 'rgba(11,13,18,0.35)', touchAction: 'none' }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <style>{CSS}</style>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.label}
        style={{
          position: 'absolute',
          left: 12,
          right: 12,
          bottom: 'calc(env(safe-area-inset-bottom) + 16px)',
          background: 'rgba(16,19,27,0.94)',
          borderRadius: 18,
          boxShadow: '0 16px 40px rgba(0,0,0,.55)',
          padding: '20px 20px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          color: '#F4F5F7',
        }}
      >
        <div
          style={{
            height: 132,
            boxSizing: 'border-box',
            background: '#0B0D12',
            border: '1px solid #2A3040',
            borderRadius: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Illustration step={step} c={colors} />
        </div>

        <div role="img" aria-label={t.stepOf(step + 1)} style={{ display: 'flex', gap: 6, height: 8 }}>
          {t.steps.map((_, i) => (
            <span
              key={i}
              style={{
                width: i === step ? 24 : 8,
                height: 8,
                borderRadius: 4,
                background: i === step ? '#F4F5F7' : i < step ? '#8A93A5' : '#2A3040',
              }}
            />
          ))}
        </div>

        <div style={{ minHeight: 108 }}>
          <h2
            style={{
              margin: 0,
              fontFamily: "'Barlow Condensed', system-ui, sans-serif",
              fontWeight: 800,
              fontSize: 32,
              lineHeight: 1,
              textTransform: 'uppercase',
            }}
          >
            {s.title}
          </h2>
          <p
            style={{
              margin: '8px 0 0',
              fontFamily: 'Inter, system-ui, sans-serif',
              fontSize: 17,
              fontWeight: 500,
              lineHeight: 1.4,
              color: '#C9CED8',
            }}
          >
            {s.body}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          {!last && (
            <button
              onClick={finish}
              style={{
                height: 56,
                minWidth: 96,
                border: 0,
                background: 'transparent',
                color: '#C9CED8',
                fontFamily: 'Inter, system-ui, sans-serif',
                fontSize: 16,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {t.skip}
            </button>
          )}
          <button
            onClick={() => (last ? finish() : setStep(step + 1))}
            style={{
              flex: 1,
              height: 56,
              border: 0,
              borderRadius: 16,
              background: '#F4F5F7',
              color: '#0B0D12',
              fontFamily: "'Barlow Condensed', system-ui, sans-serif",
              fontWeight: 800,
              fontSize: 24,
              letterSpacing: 1,
              textTransform: 'uppercase',
              cursor: 'pointer',
            }}
          >
            {last ? t.play : t.next}
          </button>
        </div>
      </div>
    </div>
  )
}

const CSS = `
@keyframes tut-pulse { 0%,100% { opacity: .35 } 50% { opacity: .08 } }
.tut-halo { animation: tut-pulse 1.2s ease-in-out infinite }
@media (prefers-reduced-motion: reduce) { .tut-halo { animation: none } }
`

type Colors = { me: string; meLine: string; them: string }

const SIZE = 26
const STEP = 30
const EMPTY_LINE = 'rgba(154,163,181,.35)'

function Illustration({ step, c }: { step: number; c: Colors }) {
  // Cada celda: 'm' propia, 'r' rival, 'n' vecina (paso 2), 'x' lejos (paso 2), 'i' adentro (paso 3),
  // 't' objetivo (paso 1), 'b' base (paso 4). Sin entrada = vacía.
  const map = new Map<string, string>()
  const set = (x: number, y: number, k: string) => map.set(`${x},${y}`, k)
  const extras: ReactNode[] = []

  if (step === 0 || step === 1) {
    for (let x = 0; x < 3; x++) for (let y = 0; y < 4; y++) set(x, y, 'm')
  }
  if (step === 0) {
    set(3, 1, 't')
    const cx = 3 * STEP + SIZE / 2
    const cy = 1 * STEP + SIZE / 2
    const len = 2 * Math.PI * 22
    extras.push(
      <g key="ring" transform={`rotate(-90 ${cx} ${cy})`}>
        <circle cx={cx} cy={cy} r={22} fill="none" stroke="rgba(11,13,18,.75)" strokeWidth={7} />
        <circle cx={cx} cy={cy} r={22} fill="none" stroke="rgba(255,255,255,.35)" strokeWidth={4} />
        <circle
          cx={cx}
          cy={cy}
          r={22}
          fill="none"
          stroke={c.meLine}
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={`${len * 0.65} ${len}`}
        />
      </g>,
    )
  }
  if (step === 1) {
    for (let y = 0; y < 4; y++) set(3, y, 'n')
    set(6, 1, 'x')
  }
  if (step === 2) {
    for (let x = 2; x < 6; x++) for (let y = 0; y < 4; y++) set(x, y, x === 2 || x === 5 || y === 0 || y === 3 ? 'm' : 'i')
  }
  if (step === 3) {
    for (let x = 0; x < 4; x++) for (let y = 0; y < 3; y++) set(x, y, 'm')
    set(1, 1, 'r')
    set(2, 1, 'r')
    for (let x = 5; x < 8; x++) for (let y = 0; y < 3; y++) set(x, y, 'b')
    // Halo y borde de amenaza alrededor de la isla rival.
    const x0 = 1 * STEP
    const y0 = 1 * STEP
    const w = STEP + SIZE
    extras.push(
      <rect key="halo" className="tut-halo" x={x0 - 5} y={y0 - 5} width={w + 10} height={SIZE + 10} rx={6} fill="none" stroke="#8FB0FF" strokeWidth={10} />,
      <rect key="threat" x={x0} y={y0} width={w} height={SIZE} rx={3} fill="none" stroke="#8FB0FF" strokeWidth={4} />,
      <g key="pill" transform={`translate(${x0 + w / 2} ${3 * STEP + SIZE / 2})`}>
        <rect x={-22} y={-12} width={44} height={24} rx={12} fill="#0B0D12" stroke="#8FB0FF" strokeWidth={1.5} />
        <text x={0} y={5} textAnchor="middle" fill="#FFFFFF" fontSize={14} fontWeight={700} fontFamily="Inter, system-ui, sans-serif">
          10 s
        </text>
      </g>,
      <g key="lock" transform={`translate(${6 * STEP + SIZE / 2} ${1 * STEP + SIZE / 2})`}>
        <path d="M-5 -2 V-6 a5 5 0 0 1 10 0 V-2" fill="none" stroke="#FFFFFF" strokeWidth={2} />
        <rect x={-7} y={-2} width={14} height={10} rx={2} fill="#FFFFFF" />
      </g>,
    )
  }

  const cells: ReactNode[] = []
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 8; x++) {
      const k = map.get(`${x},${y}`)
      const px = x * STEP
      const py = y * STEP
      const base = { x: px, y: py, width: SIZE, height: SIZE, rx: 3 }
      if (k === 'm' || k === 'b' || k === 'i') {
        const op = k === 'm' ? 0.65 : k === 'b' ? 0.9 : 0.95
        cells.push(
          <rect
            key={`${x},${y}`}
            {...base}
            fill={c.me}
            fillOpacity={op}
            stroke={k === 'i' ? '#FFFFFF' : c.meLine}
            strokeOpacity={k === 'i' ? 1 : 0.8}
            strokeWidth={k === 'i' ? 2 : 1.5}
          />,
        )
      } else if (k === 'r') {
        cells.push(<rect key={`${x},${y}`} {...base} fill={c.them} fillOpacity={0.8} />)
      } else if (k === 't') {
        cells.push(<rect key={`${x},${y}`} {...base} fill={c.me} fillOpacity={0.4} stroke="#FFFFFF" strokeWidth={3} />)
      } else if (k === 'n') {
        cells.push(
          <rect key={`${x},${y}`} {...base} fill="rgba(255,209,0,.18)" stroke="#FFD100" strokeWidth={2} strokeDasharray="4 3" />,
        )
      } else {
        cells.push(<rect key={`${x},${y}`} {...base} fill="none" stroke={EMPTY_LINE} strokeWidth={1} />)
        if (k === 'x') {
          cells.push(
            <path
              key="x"
              d={`M${px + 7} ${py + 7} L${px + SIZE - 7} ${py + SIZE - 7} M${px + SIZE - 7} ${py + 7} L${px + 7} ${py + SIZE - 7}`}
              stroke="#8A93A5"
              strokeWidth={2.5}
              strokeLinecap="round"
            />,
          )
        }
      }
    }
  }

  return (
    <svg width={240} height={120} viewBox="-6 -6 242 122" aria-hidden="true" style={{ overflow: 'visible' }}>
      {cells}
      {extras}
    </svg>
  )
}

function isDark(hex: string): boolean {
  const h = hex.replace('#', '')
  if (h.length !== 6) return false
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return 0.299 * r + 0.587 * g + 0.114 * b < 60
}

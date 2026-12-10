import { useEffect, useState } from 'react'
import type { EnclosedEvent } from '../types'
import { useLang } from '../i18n'

// F08: banner "¡Encerraste N celdas!" por 2 s cada vez que cambia `event` (SPEC 12).

export type EnclosureBannerProps = { event: EnclosedEvent }

const TEXT = {
  es: { enclosed: (n: number) => `¡Encerraste ${n} ${n === 1 ? 'celda' : 'celdas'}!` },
  en: { enclosed: (n: number) => `You enclosed ${n} ${n === 1 ? 'cell' : 'cells'}!` },
}

const DURATION_MS = 2000

export default function EnclosureBanner({ event }: EnclosureBannerProps) {
  const { lang } = useLang()
  const [shown, setShown] = useState<{ count: number; at: number } | null>(null)

  useEffect(() => {
    if (!event || event.count <= 0) return
    setShown(event)
    const t = window.setTimeout(() => setShown(null), DURATION_MS)
    return () => window.clearTimeout(t)
  }, [event])

  if (!shown) return null

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        top: '30%',
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 50,
      }}
    >
      <div
        key={shown.at}
        className="fx-banner-pop"
        style={{
          transform: 'rotate(-3deg)',
          maxWidth: 'calc(100vw - 32px)',
          padding: '10px 22px',
          background: 'var(--fg)',
          color: 'var(--bg)',
          border: '3px solid var(--bg)',
          borderRadius: 14,
          boxShadow: '0 14px 36px rgba(0,0,0,.55)',
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: 44,
          lineHeight: 1,
          textAlign: 'center',
          textTransform: 'uppercase',
          letterSpacing: 0.5,
        }}
      >
        {TEXT[lang].enclosed(shown.count)}
      </div>
    </div>
  )
}

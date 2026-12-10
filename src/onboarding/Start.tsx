import { APP_NAME, TAGLINE } from '../config'
import { useLang } from '../i18n'
import MapPreview from './MapPreview'

export type StartProps = { onPlay: () => void }

const TEXT = {
  es: { play: 'Jugar', langLabel: 'Idioma' },
  en: { play: 'Play', langLabel: 'Language' },
}

export default function Start({ onPlay }: StartProps) {
  const { lang, setLang } = useLang()
  const t = TEXT[lang]

  const langBtn = (l: 'es' | 'en') => {
    const on = lang === l
    return (
      <button
        type="button"
        lang={l}
        aria-pressed={on}
        onClick={() => setLang(l)}
        style={{
          height: 48, minWidth: 56, border: 0, borderRadius: 12, fontSize: 16, fontWeight: 700,
          cursor: 'pointer', background: on ? '#F4F5F7' : 'transparent', color: on ? '#0B0D12' : '#C9CED8',
        }}
      >
        {l.toUpperCase()}
      </button>
    )
  }

  return (
    <div
      className="screen"
      style={{
        position: 'relative', overflow: 'hidden',
        background: '#0B0D12',
      }}
    >
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <MapPreview mapId="rosario" height="100%" zoomOut={1.1} />
      </div>
      <div
        style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          background: 'linear-gradient(to bottom, rgba(11,13,18,.15) 0%, transparent 25%, rgba(11,13,18,.75) 60%, #0B0D12 78%)',
        }}
      />
      <div
        role="group"
        aria-label={t.langLabel}
        style={{
          position: 'relative', zIndex: 1, alignSelf: 'flex-end', display: 'flex', alignItems: 'center', gap: 4, padding: 4,
          borderRadius: 16, background: 'rgba(11,13,18,0.88)', border: '1px solid #2A3040',
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#C9CED8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ margin: '0 4px 0 8px' }}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
        </svg>
        {langBtn('es')}
        {langBtn('en')}
      </div>

      <div style={{ flex: 1 }} />

      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: 32, paddingBottom: 24 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h1 className="display" style={{ margin: 0, fontSize: 68, lineHeight: 0.9, letterSpacing: 0.5 }}>
            {APP_NAME}
          </h1>
          <p style={{ margin: 0, fontSize: 20, lineHeight: 1.35, fontWeight: 500, color: 'var(--fg2)', maxWidth: 300 }}>
            {TAGLINE[lang]}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onPlay}>
          {t.play}
        </button>
      </div>
    </div>
  )
}

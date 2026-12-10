import { APP_NAME } from '../config'
import { useLang } from '../i18n'

export type StartProps = { onPlay: () => void }

// Landing: imagen fija (captura real del juego en un celular inclinado) + 3 reglas. Carga al instante.

const TEXT = {
  es: {
    play: 'Jugar',
    langLabel: 'Idioma',
    kicker: 'Rosario',
    title1: 'Tu cuadra.',
    title2: 'Tu equipo.',
    rules: [
      'Mantené apretada una cuadra pegada a lo tuyo',
      'Rodeá una zona y pasa a tu color',
      'Las islas rivales caen en 10 s',
    ],
    shot: 'Captura del juego: el mapa de Rosario con cuadras de Central y de Newell’s',
  },
  en: {
    play: 'Play',
    langLabel: 'Language',
    kicker: 'Rosario',
    title1: 'Your block.',
    title2: 'Your team.',
    rules: [
      'Press and hold a block next to yours',
      'Surround an area and it turns your color',
      'Rival islands fall in 10 s',
    ],
    shot: 'Game screenshot: the Rosario map with Central and Newell’s blocks',
  },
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
          height: 48, minWidth: 52, border: 0, borderRadius: 12, fontSize: 16, fontWeight: 700,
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
        position: 'relative', overflow: 'hidden', gap: 16,
        background:
          'radial-gradient(120% 60% at 0% 10%, rgba(30,79,216,.55), transparent 60%),' +
          'radial-gradient(120% 60% at 100% 30%, rgba(215,38,61,.55), transparent 60%), #0B0D12',
      }}
    >
      {/* Arriba: marca + idioma */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <span
          className="display"
          style={{ fontSize: 16, letterSpacing: 3, color: '#FFD100', lineHeight: 1.2 }}
        >
          {APP_NAME} · {t.kicker}
        </span>
        <div
          role="group"
          aria-label={t.langLabel}
          style={{ display: 'flex', gap: 2, padding: 2, borderRadius: 14, background: 'rgba(11,13,18,0.85)', border: '1px solid #2A3040' }}
        >
          {langBtn('es')}
          {langBtn('en')}
        </div>
      </div>

      {/* Título */}
      <h1 className="display" style={{ margin: 0, fontSize: 'clamp(48px, 15.5vw, 60px)', lineHeight: 0.9 }}>
        {t.title1}
        <br />
        <span style={{ color: '#FFD100' }}>{t.title2}</span>
      </h1>

      {/* Medio: reglas a la izquierda, celular a la derecha */}
      <div style={{ position: 'relative', flex: 1, minHeight: 300 }}>
        <ol
          style={{
            listStyle: 'none', margin: 0, padding: '8px 0 0', width: '46%',
            display: 'flex', flexDirection: 'column', gap: 18, position: 'relative', zIndex: 1,
          }}
        >
          {t.rules.map((r, i) => (
            <li key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 16, fontWeight: 600, lineHeight: 1.25 }}>
              <span
                className="display"
                aria-hidden="true"
                style={{
                  width: 30, height: 30, borderRadius: 8, display: 'grid', placeItems: 'center',
                  background: '#F4F5F7', color: '#0B0D12', fontSize: 18,
                }}
              >
                {i + 1}
              </span>
              {r}
            </li>
          ))}
        </ol>
        <div
          style={{
            position: 'absolute', top: 0, right: -6, width: 'min(52%, 210px)', aspectRatio: '172 / 372',
            borderRadius: 28, background: '#000', padding: 6, transform: 'rotate(7deg)',
            boxShadow: '0 0 0 2px #2a2f3c, 0 30px 60px rgba(0,0,0,.8), 0 0 60px rgba(215,38,61,.35)',
          }}
        >
          <img
            src="/landing-phone.webp"
            alt={t.shot}
            style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 40%', borderRadius: 22, display: 'block' }}
          />
        </div>
      </div>

      <button type="button" className="btn btn-primary" onClick={onPlay} style={{ position: 'relative', zIndex: 1, boxShadow: '0 0 40px rgba(255,255,255,.25)' }}>
        {t.play}
      </button>
    </div>
  )
}

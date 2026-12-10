import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useLang } from '../i18n'

export type AliasProps = { userId: string; onDone: () => void }

const TEXT = {
  es: {
    step: 'Paso 1 de 3', title: '¿Cómo te llamamos?', label: 'Tu alias', ph: 'Ej: Rosarino10',
    help: 'Entre 3 y 20 caracteres.', cta: 'Seguir', saving: 'Guardando…',
  },
  en: {
    step: 'Step 1 of 3', title: 'What should we call you?', label: 'Your nickname', ph: 'E.g. Rosarino10',
    help: '3 to 20 characters.', cta: 'Next', saving: 'Saving…',
  },
}

export default function Alias({ userId, onDone }: AliasProps) {
  const { lang } = useLang()
  const t = TEXT[lang]
  const [alias, setAlias] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const clean = alias.trim()
  const ready = clean.length >= 3 && clean.length <= 20 && !busy

  const submit = async () => {
    if (!ready) return
    setBusy(true)
    setError(null)
    const ins = await supabase.from('profiles').insert({ id: userId, nickname: clean })
    let err = ins.error
    if (err) {
      // Ya existe la fila: actualizar.
      const upd = await supabase.from('profiles').update({ nickname: clean }).eq('id', userId)
      err = upd.error
    }
    setBusy(false)
    if (err) setError(err.message)
    else onDone()
  }

  return (
    <form
      className="screen"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, height: 48 }}>
        <div style={{ flex: 1, display: 'flex', gap: 6 }} aria-label={t.step}>
          <div style={{ flex: 1, height: 4, borderRadius: 2, background: '#F4F5F7' }} />
          <div style={{ flex: 1, height: 4, borderRadius: 2, background: '#2A3040' }} />
          <div style={{ flex: 1, height: 4, borderRadius: 2, background: '#2A3040' }} />
        </div>
        <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--muted)' }}>1/3</span>
      </div>

      <div style={{ marginTop: 32, display: 'flex', flexDirection: 'column', gap: 32 }}>
        <h1 className="display" style={{ margin: 0, fontSize: 44 }}>{t.title}</h1>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label htmlFor="alias" style={{ fontSize: 16, fontWeight: 600, color: 'var(--fg2)' }}>{t.label}</label>
          <input
            id="alias"
            type="text"
            maxLength={20}
            autoComplete="off"
            autoCapitalize="off"
            placeholder={t.ph}
            value={alias}
            onChange={(e) => setAlias(e.target.value.slice(0, 20))}
            style={{
              height: 60, padding: '0 18px', borderRadius: 16, border: '2px solid var(--border)',
              background: 'var(--card)', fontSize: 20, fontWeight: 600, width: '100%',
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, color: 'var(--muted)' }}>
            <span>{t.help}</span>
            <span>{alias.length}/20</span>
          </div>
          {error && <div role="alert" style={{ color: '#FF6B7A', fontSize: 16 }}>{error}</div>}
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 16 }} />
      <button type="submit" className="btn btn-primary" disabled={!ready}>
        {busy ? t.saving : t.cta}
      </button>
      <style>{`#alias::placeholder{color:#8A93A5}#alias:focus{outline:none;border-color:#F4F5F7}`}</style>
    </form>
  )
}

import { useSyncExternalStore } from 'react'

export type Lang = 'es' | 'en'

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem('lang')
    if (saved === 'es' || saved === 'en') return saved
  } catch {
    /* localStorage bloqueado */
  }
  return (navigator.language || '').toLowerCase().startsWith('es') ? 'es' : 'en'
}

let current: Lang = initialLang()
document.documentElement.lang = current
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function setLang(lang: Lang) {
  current = lang
  try {
    localStorage.setItem('lang', lang)
  } catch {
    /* localStorage bloqueado */
  }
  document.documentElement.lang = lang
  listeners.forEach((l) => l())
}

export function useLang(): { lang: Lang; setLang: (l: Lang) => void } {
  const lang = useSyncExternalStore(subscribe, () => current)
  return { lang, setLang }
}

import { useEffect, useState } from 'react'

export type ThemeMode = 'auto' | 'light' | 'dark'
const KEY = 'trvalky-theme'
const EVT = 'trvalky-theme-change'

export const getThemeMode = (): ThemeMode => (localStorage.getItem(KEY) as ThemeMode) || 'auto'

export function applyTheme(mode: ThemeMode = getThemeMode()) {
  const root = document.documentElement
  if (mode === 'auto') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', mode)
}

export function setThemeMode(mode: ThemeMode) {
  localStorage.setItem(KEY, mode)
  applyTheme(mode)
  window.dispatchEvent(new Event(EVT))
}

const mq = () => window.matchMedia('(prefers-color-scheme: dark)')
const isDark = () => {
  const m = getThemeMode()
  return m === 'dark' || (m === 'auto' && mq().matches)
}

/** Je právě zobrazen tmavý vzhled? (ruční volba nebo systém) */
export function useIsDark(): boolean {
  const [dark, setDark] = useState(isDark)
  useEffect(() => {
    const upd = () => setDark(isDark())
    const m = mq()
    m.addEventListener('change', upd)
    window.addEventListener(EVT, upd)
    return () => {
      m.removeEventListener('change', upd)
      window.removeEventListener(EVT, upd)
    }
  }, [])
  return dark
}

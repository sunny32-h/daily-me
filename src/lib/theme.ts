import { useEffect } from 'react'
import type { ThemeMode } from '../db/settings'

const mq = () => window.matchMedia('(prefers-color-scheme: dark)')

export function applyTheme(mode: ThemeMode) {
  const dark = mode === 'dark' || (mode === 'system' && mq().matches)
  document.documentElement.classList.toggle('dark', dark)
  const meta = document.querySelector('meta[name="theme-color"]')
  meta?.setAttribute('content', dark ? '#221B33' : '#FFF6FA')
  try {
    localStorage.setItem('dm-theme', mode)
  } catch {
    /* không sao */
  }
}

export function useTheme(mode: ThemeMode | undefined) {
  useEffect(() => {
    if (!mode) return
    applyTheme(mode)
    if (mode !== 'system') return
    const m = mq()
    const fn = () => applyTheme('system')
    m.addEventListener('change', fn)
    return () => m.removeEventListener('change', fn)
  }, [mode])
}

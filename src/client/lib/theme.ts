import { K, load, store } from './store'

export type ThemePref = 'auto' | 'light' | 'dark'
const night = window.matchMedia('(prefers-color-scheme: dark)')

export const getTheme = () => load<ThemePref>(K.theme, 'auto')

export function applyTheme(pref: ThemePref = getTheme()) {
  const dark = pref === 'dark' || (pref === 'auto' && night.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0d060b' : '#cbe4f2')
}

export function setTheme(pref: ThemePref) {
  store(K.theme, pref)
  applyTheme(pref)
}

night.addEventListener('change', () => applyTheme())

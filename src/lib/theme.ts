// Hell, dunkel oder wie das Handy. Bleibt auf dem Gerät und übersteht auch das Abmelden.
export type Theme = 'auto' | 'light' | 'dark'
export const THEMES: [Theme, string][] = [['auto', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']]
const KEY = 'panda-theme'

const system = matchMedia('(prefers-color-scheme: dark)')
export function theme(): Theme {
  try {
    const saved = localStorage.getItem(KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'auto'
  } catch { return 'auto' }
}
export const isDark = (t = theme()) => (t === 'auto' ? system.matches : t === 'dark')
const listeners = new Set<() => void>()
function apply() {
  document.documentElement.dataset.theme = isDark() ? 'dark' : 'light'
  listeners.forEach((fn) => fn())
}
export function setTheme(t: Theme) {
  try { localStorage.setItem(KEY, t) } catch { /* Gilt dann bis zum Schließen nicht weiter */ }
  apply()
}
export const onTheme = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }
system.addEventListener('change', apply)
apply()

import { useSyncExternalStore } from 'react'

export interface Route { path: string; params: URLSearchParams }

function read(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#/, '').split('?')
  return { path: path || '/heute', params: new URLSearchParams(query) }
}

const subscribe = (fn: () => void) => {
  window.addEventListener('hashchange', fn)
  return () => window.removeEventListener('hashchange', fn)
}

export function useRoute(): Route {
  return read(useSyncExternalStore(subscribe, () => window.location.hash))
}

export function go(path: string, replace = false) {
  if (replace) window.location.replace(`#${path}`)
  else window.location.hash = path
  window.scrollTo(0, 0)
}

/** iPhones öffnen die Tastatur nur direkt nach einem Fingertipp. Dieses Feld hält sie offen, bis die nächste Ansicht ihr Textfeld übernimmt. */
export function keepKeyboard() {
  const field = document.createElement('input')
  field.className = 'visually-hidden keyboard-bridge'
  field.setAttribute('aria-hidden', 'true')
  document.body.append(field)
  field.focus({ preventScroll: true })
  setTimeout(() => field.remove(), 1000)
}

/** Zurück, oder zum Ziel, falls die App direkt hier geöffnet wurde. */
export function back(fallback = '/heute') {
  if (window.history.length > 1) window.history.back()
  else go(fallback, true)
}

/** Für welchen Tag und welche Mahlzeit etwas hinzugefügt wird, steht in der Adresse. */
export interface Target { day?: string; meal?: string }
export const targetQuery = (t: Target, extra: Record<string, string> = {}) => {
  const q = new URLSearchParams(extra)
  if (t.day) q.set('tag', t.day)
  if (t.meal) q.set('mahlzeit', t.meal)
  return q.size ? `?${q}` : ''
}
export const targetOf = (params: URLSearchParams): Target => {
  const day = params.get('tag') ?? ''
  return { day: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined, meal: params.get('mahlzeit') ?? undefined }
}

import { offer } from './update.ts'

/** Meldet den Dienst an, der die App offline bereithält, und bietet neue Versionen an, sobald sie vollständig geladen sind. */
export async function watch() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const sw = navigator.serviceWorker
  // Erst die Seite, dann der Vorrat
  if (document.readyState !== 'complete') await new Promise((done) => window.addEventListener('load', done, { once: true }))
  try {
    const controlled = sw.controller !== null
    const registration = await sw.register(`${import.meta.env.BASE_URL}sw.js`)
    const change = (worker: ServiceWorker) => () => {
      const reload = () => window.location.reload()
      worker.addEventListener('statechange', () => { if (worker.state === 'activated') reload() })
      worker.postMessage({ type: 'SKIP_WAITING' })
      setTimeout(reload, 5000)
    }
    const follow = () => {
      const worker = registration.installing
      // Beim allerersten Besuch gibt es noch nichts Altes, das zu ersetzen wäre
      worker?.addEventListener('statechange', () => { if (worker.state === 'installed' && registration.active) offer(change(worker)) })
    }
    if (registration.waiting) offer(change(registration.waiting))
    follow()
    registration.addEventListener('updatefound', follow)
    // Auf dem Home-Bildschirm bleibt die App oft tagelang offen, ohne je neu zu laden
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') registration.update().catch(() => {}) })
    // Ein anderes Fenster hat schon gewechselt
    if (controlled) sw.addEventListener('controllerchange', () => offer(() => window.location.reload()))
  } catch { /* Ohne den Dienst läuft die App weiter, nur nicht offline */ }
}

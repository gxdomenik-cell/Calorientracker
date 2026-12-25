// Neue Versionen: im passenden Moment groß ankündigen und laden, danach einmal zeigen, was neu ist.
import { NEWS } from '../data/news.ts'
import { storedUser } from './api.ts'

/** app: alles wie immer. load: Die neue Version wird gerade geladen. news: Das ist neu. */
export type Phase = 'app' | 'load' | 'news'
/** Merkt sich die zuletzt gezeigten Neuigkeiten. Bleibt auf dem Gerät, auch nach dem Abmelden. */
export const SEEN = 'panda-neu'
/** Wann zuletzt gewechselt wurde, damit ein misslungener Wechsel nicht endlos von vorn beginnt. */
const TRIED = 'panda-wechsel'
/** So lange ist die Ladeseite mindestens zu sehen. */
export const SHOWN = 1900

const seen = () => { try { localStorage.setItem(SEEN, NEWS.id) } catch { /* Dann eben noch einmal */ } }
function first(): Phase {
  try {
    if (localStorage.getItem(SEEN) === NEWS.id) return 'app'
    if (storedUser()) return 'news'
  } catch { return 'app' }
  // Wer sich gerade erst anmeldet, kennt noch gar nichts Altes
  seen()
  return 'app'
}

let phase = first()
const listeners = new Set<() => void>()
const show = (next: Phase) => { phase = next; listeners.forEach((fn) => fn()) }
export const currentPhase = () => phase
export const onPhase = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }
export const showNews = () => show('news')
export const closeNews = () => { seen(); show('app') }

/** Nur wenn gerade niemand etwas eingibt: auf einer der Hauptseiten ohne offenes Fenster, oder vor dem leeren Anmeldefeld. */
function quiet() {
  if (document.visibilityState !== 'visible' || phase !== 'app' || document.querySelector('dialog[open], .toast, .snap[aria-expanded=true]') || document.activeElement?.matches('input, textarea, select')) return false
  return document.querySelector('.dock, .denied') !== null || (document.querySelector('.login') !== null && [...document.querySelectorAll('input')].every((i) => !i.value))
}

let waiting: ReturnType<typeof setInterval> | undefined
/** Eine neue Version liegt bereit. apply wechselt zu ihr. */
export function offer(apply: () => void) {
  let tried = 0
  try { tried = Number(sessionStorage.getItem(TRIED)) } catch { /* Gilt als nie */ }
  if (waiting !== undefined || phase === 'load' || Date.now() - tried < 60_000) return
  const look = () => {
    if (!quiet()) return
    clearInterval(waiting)
    waiting = undefined
    try { sessionStorage.setItem(TRIED, String(Date.now())) } catch { /* Dann ohne Schutz */ }
    show('load')
    setTimeout(apply, SHOWN)
  }
  waiting = setInterval(look, 400)
  look()
}

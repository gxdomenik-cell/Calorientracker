// Neue Versionen: im passenden Moment groß ankündigen und laden, danach kommt einmal der Bericht, was neu ist.
import { NEWS, type Note, NOTES } from '../data/news.ts'
import { storedUser } from './api.ts'

/** app: alles wie immer. load: Die neue Version wird gerade geladen. news: Das ist neu. */
export type Phase = 'app' | 'load' | 'news'
/** Merkt sich die zuletzt gezeigten Neuigkeiten. Bleibt auf dem Gerät, auch nach dem Abmelden. */
export const SEEN = 'panda-neu'
/** Merkt sich die zuletzt gezeigte kleine Nachricht. */
export const FIXED = 'panda-behoben'
/** Wann zuletzt gewechselt wurde, damit ein misslungener Wechsel nicht endlos von vorn beginnt. */
const TRIED = 'panda-wechsel'
/** Bis zu welcher Seite der Bericht gelesen ist, damit ein Neustart ihn weder überspringt noch von vorn beginnt. */
export const READ = 'panda-bericht'
/** So lange ist die Ladeseite mindestens zu sehen. */
export const SHOWN = 1900

export const closeNote = (note: Note) => { try { localStorage.setItem(FIXED, note.id) } catch { /* Dann eben noch einmal */ } }
export const closeNotes = () => closeNote(NOTES.at(-1)!)
export function nextNote(): Note | null {
  try { return NOTES[NOTES.findIndex((n) => n.id === localStorage.getItem(FIXED)) + 1] ?? null } catch { return null }
}
const seen = () => { try { localStorage.setItem(SEEN, NEWS.id) } catch { /* Dann eben noch einmal */ } }
function first(): Phase {
  try {
    if (storedUser()) return localStorage.getItem(SEEN) === NEWS.id ? 'app' : 'news'
  } catch { return 'app' }
  // Wer sich gerade erst anmeldet, kennt noch gar nichts Altes
  seen()
  closeNotes()
  return 'app'
}

let phase = first()
const listeners = new Set<() => void>()
const show = (next: Phase) => { phase = next; listeners.forEach((fn) => fn()) }
export const currentPhase = () => phase
export const onPhase = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }
export const showNews = () => show('news')
export const closeNews = () => { seen(); try { localStorage.removeItem(READ) } catch { /* Schadet nicht */ } show('app') }

export const keepPage = (page: number) => { try { localStorage.setItem(READ, `${NEWS.id}:${page}`) } catch { /* Dann nach einem Neustart von vorn */ } }
export function keptPage(last: number): number {
  try {
    const [id, page] = (localStorage.getItem(READ) ?? '').split(':')
    if (id === NEWS.id && /^\d+$/.test(page)) return Math.min(last, Number(page))
  } catch { /* von vorn */ }
  return 0
}
/** So lange braucht ein Schritt mindestens, nach der Länge seines Textes. */
export const readTime = (text: string) => 600 + text.split(/\s+/).length * 150

/** Nur wenn gerade niemand etwas eingibt oder ein Bild auswählt: auf einer der Hauptseiten ohne offenes Fenster, oder vor dem leeren Anmeldefeld. */
function quiet() {
  if (document.visibilityState !== 'visible' || phase !== 'app' || document.querySelector('dialog[open], .toast, .moves, .snap[aria-expanded=true]') || document.activeElement?.matches('input, textarea, select')) return false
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

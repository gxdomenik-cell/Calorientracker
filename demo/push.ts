// In der Testversion gibt es keinen Zustelldienst. Stattdessen erscheint oben ein Beispiel, wie die Nachricht auf dem Handy aussieht.
import type { Push } from '../src/lib/api.ts'
import { OFF } from '../src/lib/push-hours.ts'

export { HOURS, OFF } from '../src/lib/push-hours.ts'
export type PushSupport = 'ok' | 'install' | 'blocked' | 'missing'
export const pushSupport = (): PushSupport => 'ok'

const FACE = '<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="23" fill="#C5DD95"/><g fill="#141C0E"><circle cx="27" cy="29" r="13"/><circle cx="73" cy="29" r="13"/></g><circle cx="50" cy="55" r="33" fill="#fff"/><g fill="#141C0E"><ellipse cx="37" cy="52" rx="8" ry="10"/><ellipse cx="63" cy="52" rx="8" ry="10"/><ellipse cx="50" cy="66" rx="5" ry="4"/></g></svg>'
export function example(title: string, text: string, label: string, page: string) {
  document.querySelector('.demo-push')?.remove()
  const note = document.createElement('button')
  note.type = 'button'
  note.className = 'demo-push'
  note.innerHTML = `${FACE}<span><strong></strong><em></em></span><small></small>`
  for (const [tag, value] of [['strong', title], ['em', text], ['small', label]]) note.querySelector(tag)!.textContent = value
  note.addEventListener('click', () => { note.remove(); location.hash = page })
  document.body.append(note)
  setTimeout(() => note.remove(), 6000)
}

let state = OFF
let shown = false
export const pushState = async () => state
export async function pushSet(next: Push) {
  const evening = state.hour === null && next.hour !== null
  state = next
  if (!evening || shown) return
  shown = true
  setTimeout(() => example('Was gab es heute?', 'In deinem Tagebuch steht noch nichts.', 'Beispiel', '#/suche'), 1400)
}
export async function pushOff() { state = OFF }
export async function pushSync() {}

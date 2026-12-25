// In der Testversion gibt es keinen Zustelldienst. Nach dem Einschalten erscheint einmal ein Beispiel.
export { HOURS } from '../src/lib/push-hours.ts'
export type PushSupport = 'ok' | 'install' | 'blocked' | 'missing'
export const pushSupport = (): PushSupport => 'ok'

let hour: number | null = null
let shown = false
export const pushHour = async () => hour
export async function pushOn(next: number) {
  hour = next
  if (shown) return
  shown = true
  setTimeout(() => {
    const note = document.createElement('button')
    note.type = 'button'
    note.className = 'demo-push'
    note.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="23" fill="#C5DD95"/><g fill="#141C0E"><circle cx="27" cy="29" r="13"/><circle cx="73" cy="29" r="13"/></g><circle cx="50" cy="55" r="33" fill="#fff"/><g fill="#141C0E"><ellipse cx="37" cy="52" rx="8" ry="10"/><ellipse cx="63" cy="52" rx="8" ry="10"/><ellipse cx="50" cy="66" rx="5" ry="4"/></g></svg><span><strong>Was gab es heute?</strong>In deinem Tagebuch steht noch nichts.</span><small>Beispiel</small>'
    note.addEventListener('click', () => { note.remove(); location.hash = '#/suche' })
    document.body.append(note)
    setTimeout(() => note.remove(), 6000)
  }, 1400)
}
export async function pushOff() { hour = null }
export async function pushSync() {}

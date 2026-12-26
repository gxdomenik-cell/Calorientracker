// Nachrichten aufs Handy: Erinnerung am Abend und Anfeuerungen. Das Handy meldet sich beim Zustelldienst seines Herstellers an.
import { AppError, loadPush, type Push, pushKey, removePush, savePush } from './api.ts'
import { OFF } from './push-hours.ts'

export { HOURS, OFF } from './push-hours.ts'
/** install: iPhones erlauben Nachrichten nur, wenn die App auf dem Home-Bildschirm liegt. */
export type PushSupport = 'ok' | 'install' | 'blocked' | 'missing'

const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
const installed = () => (navigator as { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches
export function pushSupport(): PushSupport {
  if (isApple() && !installed()) return 'install'
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return 'missing'
  return Notification.permission === 'denied' ? 'blocked' : 'ok'
}

const worker = () => Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, reject) => { setTimeout(() => reject(new AppError('push', 'Die App ist noch nicht ganz geladen. Bitte versuch es gleich noch einmal.')), 8000) })])
const bytes = (key: string) => Uint8Array.from(atob(key.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
const current = async () => ('serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistration())?.pushManager?.getSubscription() : null) ?? null

/** Was dieses Gerät gerade bekommt. */
export async function pushState(): Promise<Push> {
  if (pushSupport() !== 'ok' || Notification.permission !== 'granted') return OFF
  const subscription = await current()
  return (subscription && await loadPush(subscription.endpoint)) ?? OFF
}

/** Einschalten muss direkt aus einem Fingertipp kommen, sonst fragt das iPhone nicht nach der Erlaubnis. */
export async function pushSet(next: Push) {
  if (next.hour === null && !next.cheers) return pushOff()
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new AppError('push', 'Ohne Erlaubnis kommt keine Nachricht an. Erlaube Mitteilungen in den Einstellungen deines Handys.')
  const { pushManager } = await worker()
  let subscription = await pushManager.getSubscription()
  // Gehörte das Gerät zuletzt jemand anderem, fängt es neu an
  if (subscription && (await loadPush(subscription.endpoint)) === null) {
    await subscription.unsubscribe()
    subscription = null
  }
  if (!subscription) {
    const key = await pushKey()
    if (!key) throw new AppError('push', 'Nachrichten sind noch nicht eingerichtet.')
    subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }).catch(() => { throw new AppError('push', 'Dein Handy hat die Anmeldung nicht angenommen. Bitte versuch es später noch einmal.') })
  }
  const { p256dh, auth } = subscription.toJSON().keys as { p256dh: string; auth: string }
  await savePush({ endpoint: subscription.endpoint, p256dh, auth }, next)
}

/** Auch beim Abmelden: Auf diesem Gerät soll danach nichts mehr ankommen. signedIn false: Die Adresse streicht dann der Server selbst. */
export async function pushOff(signedIn = true) {
  const subscription = await current()
  if (!subscription) return
  if (signedIn) await removePush(subscription.endpoint).catch(() => {})
  await subscription.unsubscribe()
}

/** Handys vergessen eine Anmeldung manchmal von allein. Beim Öffnen der App wird sie still erneuert. */
export async function pushSync(wanted: Push | null) {
  if (!wanted || (wanted.hour === null && !wanted.cheers) || pushSupport() !== 'ok' || Notification.permission !== 'granted') return
  const subscription = await current()
  if (subscription && await loadPush(subscription.endpoint)) return
  await pushSet(wanted)
}

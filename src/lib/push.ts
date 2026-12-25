// Erinnerung am Abend. Das Handy meldet sich beim Zustelldienst seines Herstellers an, gespeichert wird nur dessen Adresse.
import { AppError, loadPush, pushKey, removePush, savePush } from './api.ts'

export { HOURS } from './push-hours.ts'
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

/** Um wie viel Uhr dieses Gerät erinnert, null heißt gar nicht. */
export async function pushHour(): Promise<number | null> {
  if (pushSupport() !== 'ok' || Notification.permission !== 'granted') return null
  const subscription = await current()
  return subscription ? loadPush(subscription.endpoint) : null
}

/** Muss direkt aus einem Fingertipp kommen, sonst fragt das iPhone nicht nach der Erlaubnis. */
export async function pushOn(hour: number) {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new AppError('push', 'Ohne Erlaubnis kann ich dich nicht erinnern. Erlaube Mitteilungen in den Einstellungen deines Handys.')
  const { pushManager } = await worker()
  let subscription = await pushManager.getSubscription()
  // Gehörte das Gerät zuletzt jemand anderem, fängt es neu an
  if (subscription && (await loadPush(subscription.endpoint)) === null) {
    await subscription.unsubscribe()
    subscription = null
  }
  if (!subscription) {
    const key = await pushKey()
    if (!key) throw new AppError('push', 'Die Erinnerung ist noch nicht eingerichtet.')
    subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }).catch(() => { throw new AppError('push', 'Dein Handy hat die Anmeldung nicht angenommen. Bitte versuch es später noch einmal.') })
  }
  await savePush(subscription.endpoint, hour)
}

/** Auch beim Abmelden: Auf diesem Gerät soll danach niemand mehr erinnert werden. signedIn false: Die Adresse streicht dann der Server selbst. */
export async function pushOff(signedIn = true) {
  const subscription = await current()
  if (!subscription) return
  if (signedIn) await removePush(subscription.endpoint).catch(() => {})
  await subscription.unsubscribe()
}

/** Handys vergessen eine Anmeldung manchmal von allein. Beim Öffnen der App wird sie still erneuert. */
export async function pushSync(hour: number | null) {
  if (hour === null || pushSupport() !== 'ok' || Notification.permission !== 'granted' || (await pushHour()) !== null) return
  await pushOn(hour)
}

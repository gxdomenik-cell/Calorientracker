// Die Kamera des Handys als Ersatz, wo der Browser kein Live-Bild erlaubt. Sie öffnet sich nur direkt nach einem Fingertipp.
/** Erst nach einem echten Versuch gesetzt. Eine Vorabfrage beim Browser meldet auch dann „gesperrt“, wenn die Person noch gar nicht gefragt wurde. */
let blocked = false
let field: HTMLInputElement | null = null
let receive: ((photo: File) => void) | null = null

export const liveBlocked = () => blocked
export const setLiveBlocked = (b: boolean) => { blocked = b }

/** Wer die Fotos bekommt. Gibt eine Funktion zum Abmelden zurück. */
export function onPhonePhoto(fn: (photo: File) => void) {
  receive = fn
  return () => { if (receive === fn) receive = null }
}

export function openPhoneCamera() {
  if (!field) {
    field = document.createElement('input')
    Object.assign(field, { type: 'file', accept: 'image/*', className: 'visually-hidden', tabIndex: -1 })
    field.setAttribute('capture', 'environment')
    field.setAttribute('aria-hidden', 'true')
    field.addEventListener('change', () => { const [photo] = field!.files ?? []; field!.value = ''; if (photo) receive?.(photo) })
    document.body.append(field)
  }
  field.click()
}
/** Gleich mit dem Tipp auf den Knopf, wenn schon klar ist, dass es kein Live-Bild gibt. Am Computer ginge nur ein Dateifenster auf. */
export const openIfBlocked = () => { if (blocked && matchMedia('(pointer: coarse)').matches) openPhoneCamera() }

// Fotos aus der Galerie und die Kamera des Handys als Ersatz, wo der Browser kein Live-Bild erlaubt. Beides öffnet sich nur direkt nach einem Fingertipp.
/** Erst nach einem echten Versuch gesetzt. Eine Vorabfrage beim Browser meldet auch dann „gesperrt“, wenn die Person noch gar nicht gefragt wurde. */
let blocked = false
let field: HTMLInputElement | null = null
let receive: ((photo: File | null) => void) | null = null
/** Ein Foto, das schneller da war als die Ansicht, die es bekommt. Nur im Arbeitsspeicher und nur für einen Moment. */
let early: File | null = null

export const liveBlocked = () => blocked
export const setLiveBlocked = (b: boolean) => { blocked = b }

/** Wer die Fotos bekommt, null heißt abgebrochen. Gibt eine Funktion zum Abmelden zurück. */
export function onPhonePhoto(fn: (photo: File | null) => void) {
  receive = fn
  const photo = early
  early = null
  if (photo) fn(photo)
  return () => { if (receive === fn) receive = null }
}

/** Das Feld gehört zu keiner Ansicht: Solange die Auswahl offen ist, darf sich die Seite darunter umbauen, ohne dass das Foto verloren geht. */
function open(camera: boolean) {
  if (!field) {
    field = document.createElement('input')
    Object.assign(field, { type: 'file', accept: 'image/*', className: 'visually-hidden', tabIndex: -1 })
    field.setAttribute('aria-hidden', 'true')
    field.addEventListener('change', () => {
      const [photo] = field!.files ?? []
      field!.value = ''
      if (receive) receive(photo ?? null)
      else if (photo) {
        early = photo
        setTimeout(() => { if (early === photo) early = null }, 3000)
      }
    })
    field.addEventListener('cancel', () => receive?.(null))
    document.body.append(field)
  }
  early = null
  if (camera) field.setAttribute('capture', 'environment')
  else field.removeAttribute('capture')
  field.click()
}
export const openPhoneCamera = () => open(true)
export const openGallery = () => open(false)
/** Gleich mit dem Tipp auf den Knopf, wenn schon klar ist, dass es kein Live-Bild gibt. Am Computer ginge nur ein Dateifenster auf. */
export const openIfBlocked = () => { if (blocked && matchMedia('(pointer: coarse)').matches) openPhoneCamera() }
/** Vom Menü aus: Das Foto gehört schon der nächsten Ansicht, nicht mehr der, die gerade noch offen ist. */
export const openForNext = () => { receive = null; openIfBlocked() }

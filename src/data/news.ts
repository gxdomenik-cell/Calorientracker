/** Ein Schritt: show ist der Name eines Zeichens aus Fresh.tsx oder eines Essensbildes. *So* wird ein Knopf in der App hervorgehoben. */
export interface Step { show: string; text: string }
export interface Chapter { title: string; show: string; steps: Step[] }

/** push: Darunter lassen sich Nachrichten aufs Handy gleich einschalten. */
export interface Note { id: string; title: string; points: { show: string; text: string }[]; push?: boolean }
/** Kleine Nachrichten nach dem Laden einer neuen Version, zum Wegtippen, die neueste zuletzt. Wer eine verpasst hat, sieht sie der Reihe nach. */
export const NOTES: Note[] = [
  { id: '2026-12-26-kamera', title: 'Fehlerbehebung', points: [
    { show: 'light', text: 'Das Licht in der Kamera erscheint jetzt auch auf Android.' },
    { show: 'camera', text: 'Android-Handys nutzen jetzt die Hauptkamera, die scharf stellt.' },
    { show: 'barcode', text: 'Barcodes werden auch schräg und ganz nah gelesen.' },
  ] },
  { id: '2026-12-26-anfeuern', title: 'Neu: Freunde anfeuern', push: true, points: [
    { show: 'friends', text: 'Tippe im Profil auf „Freunde“ und wähle jemanden aus.' },
    { show: 'cheer', text: 'Dann auf „Anfeuern“. Die Person bekommt eine Nachricht.' },
    { show: 'bell', text: 'Erlaube Nachrichten, damit deine aufs Handy kommen.' },
  ] },
]

/** Erscheint nach dem Laden einer neuen Version einmal als Bericht. Zu größeren Neuerungen gehören eine neue id und neue Seiten, ohne neue id kommt nur die Ladeseite. */
export const NEWS = {
  id: '2026-12-26',
  chapters: [
    { title: 'Bewegung', show: 'shoe', steps: [
      { show: 'watch', text: 'Öffne die Health-App oder die App deiner Uhr und mach ein Bildschirmfoto.' },
      { show: 'move', text: 'Tippe in Panda Pax unten im Menü auf die Fußspuren: *Bewegung*.' },
      { show: 'images', text: 'Tippe auf *Bildschirmfoto wählen* und such das Bild aus.' },
      { show: 'check', text: 'Stimmen die Zahlen? Dann *Speichern*. Ändern geht auch.' },
      { show: 'fire', text: 'Was du mehr verbrennst als an einem normalen Tag, kommt zu deinem Tagesziel dazu.' },
    ] },
    { title: 'Stammlokal', show: 'doner', steps: [
      { show: 'snap', text: 'Halte den Kamera-Knopf gedrückt und wähle *Stammlokal*.' },
      { show: 'store', text: 'Gib dem Lokal einen Namen und ein Bild. Dann *Weiter*.' },
      { show: 'plus', text: 'Lege mit *Neues Gericht* an, was du dort gern isst.' },
      { show: 'doner', text: 'Ab dann trägt ein Tipp auf das Gericht es ein. Noch ein Tipp nimmt es zurück.' },
    ] },
  ] satisfies Chapter[] as Chapter[],
  big: { label: 'Stammlokal', text: 'Dein Lokal, deine Gerichte', picture: 'doner', path: '/lokale' },
  tiles: [
    { label: 'Imbiss', picture: 'cheeseburger', path: '/imbiss' },
    { label: 'Getränke', picture: 'cola', path: '/getraenke' },
    { label: 'Baukasten', picture: 'pizza', path: '/baukasten' },
    { label: 'Freunde', picture: 'trophy', path: '/freunde' },
    { label: 'Lieblinge', picture: 'heart', path: '/liebling/neu' },
    { label: 'Bewegung', picture: 'shoe', path: '/bewegung' },
  ],
}

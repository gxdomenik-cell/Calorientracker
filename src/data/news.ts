/** Ein Schritt: show ist der Name eines Zeichens aus Fresh.tsx oder eines Essensbildes. *So* wird ein Knopf in der App hervorgehoben. */
export interface Step { show: string; text: string }
export interface Chapter { title: string; show: string; steps: Step[] }

/** Kleine Nachricht nach dem Laden einer neuen Version, zum Wegtippen. Neue Fehlerbehebungen bekommen eine neue id. */
export const FIX = {
  id: '2026-12-26-kamera',
  title: 'Fehlerbehebung',
  points: [
    { show: 'light', text: 'Das Licht in der Kamera erscheint jetzt auch auf Android.' },
    { show: 'camera', text: 'Android-Handys nutzen jetzt die Hauptkamera, die scharf stellt.' },
    { show: 'barcode', text: 'Barcodes werden auch schräg und ganz nah gelesen.' },
  ],
}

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

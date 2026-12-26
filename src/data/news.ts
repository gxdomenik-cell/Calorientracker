/** Ein Schritt: show ist der Name eines Zeichens aus Fresh.tsx oder eines Essensbildes. *So* wird ein Knopf in der App hervorgehoben. */
export interface Step { show: string; text: string }
export interface Chapter { title: string; show: string; steps: Step[] }

/** Erscheint nach dem Laden einer neuen Version einmal als Bericht. Zu jeder Veröffentlichung gehören eine neue id und neue Seiten. */
export const NEWS = {
  id: '2026-12-26',
  chapters: [
    { title: 'Bewegung', show: 'shoe', steps: [
      { show: 'watch', text: 'Öffne die Health-App oder die App deiner Uhr und mach ein Bildschirmfoto.' },
      { show: 'shoe', text: 'Geh in Panda Pax auf *Heute* und tippe ganz unten auf *Bewegung*.' },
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
    { title: 'Der Kamera-Knopf', show: 'snap', steps: [
      { show: 'camera', text: 'Kurz tippen öffnet wie immer die Kamera.' },
      { show: 'snap', text: 'Gedrückt halten zeigt alle Wege zum Eintragen.' },
      { show: 'up', text: 'Tippe einen davon an. Oder zieh den Finger gleich dorthin und lass los.' },
    ] },
    { title: 'Einsprechen', show: 'mic', steps: [
      { show: 'snap', text: 'Halte den Kamera-Knopf gedrückt und wähle *Einsprechen*.' },
      { show: 'mic', text: 'Sag, was du gegessen hast, zum Beispiel „Zwei Brötchen mit Käse“.' },
      { show: 'check', text: 'Tippe auf den Haken. Prüfe die Mengen, dann *Ins Tagebuch*.' },
    ] },
    { title: 'Speisekarte', show: 'book', steps: [
      { show: 'snap', text: 'Halte im Restaurant den Kamera-Knopf gedrückt und wähle *Speisekarte*.' },
      { show: 'book', text: 'Fotografiere die Karte.' },
      { show: 'target', text: 'Unter *Passt noch rein* steht, was heute noch in dein Ziel passt.' },
      { show: 'spaghetti', text: 'Tippe dein Gericht an und prüfe es, dann *Ins Tagebuch*.' },
    ] },
    { title: 'Imbiss und Getränke', show: 'cheeseburger', steps: [
      { show: 'snap', text: 'Halte den Kamera-Knopf gedrückt. Dort findest du alle drei.' },
      { show: 'cheeseburger', text: '*Imbiss*: Tippe an, was du bei McDonald’s, Burger King und den anderen hattest.' },
      { show: 'pizza', text: '*Baukasten*: Bau Döner, Burger, Pizza oder Sub selbst zusammen.' },
      { show: 'cola', text: '*Getränke*: Was du trinkst, zählt sofort bei *Wasser* und *Koffein* mit.' },
    ] },
    { title: 'Lieblinge', show: 'heart', steps: [
      { show: 'heart', text: 'Öffne eine Mahlzeit aus deinem Tagebuch und tippe oben auf das Herz.' },
      { show: 'house', text: 'Auf *Heute* steht sie dann unter *Lieblinge*.' },
      { show: 'plus', text: 'Ein Tipp trägt sie ein. Noch ein Tipp nimmt sie zurück.' },
    ] },
    { title: 'Freunde und Erinnerung', show: 'trophy', steps: [
      { show: 'user', text: 'Öffne unten *Profil*.' },
      { show: 'trophy', text: '*Freunde* zeigt, wer wie viele Tage in Folge dabei ist.' },
      { show: 'lock', text: 'Dein Essen sehen sie nur, wenn du es dort einschaltest.' },
      { show: 'bell', text: '*Abends erinnern* meldet sich, wenn du noch nichts eingetragen hast.' },
      { show: 'moon', text: 'Darunter stellst du *Hell* oder *Dunkel* ein.' },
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

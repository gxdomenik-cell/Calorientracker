// Gehört zum Service Worker: zeigt Nachrichten an. Die Erinnerung am Abend kommt ohne Inhalt, ihr Text steht hier. Anfeuerungen bringen ihren Text verschlüsselt mit.
const EVENING = { title: 'Was gab es heute?', body: 'In deinem Tagebuch steht noch nichts.', tag: 'abend', page: '#/suche' }
const windows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true })
self.addEventListener('push', (event) => {
  let note = EVENING
  try { note = event.data?.json() ?? EVENING } catch { /* Unlesbar, dann die Erinnerung */ }
  event.waitUntil(Promise.all([
    self.registration.showNotification(note.title, { body: note.body, icon: 'icon-192.png', lang: 'de', tag: note.tag, renotify: true, data: { page: note.page } }),
    note === EVENING ? null : windows().then((all) => all.forEach((w) => w.postMessage('anfeuern'))),
  ]))
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(windows()
    .then(([open]) => (open ? open.focus() : self.clients.openWindow(new URL(event.notification.data?.page ?? '#/heute', self.registration.scope).href))))
})

// Gehört zum Service Worker: zeigt die Erinnerung am Abend. Der Text steht hier, übertragen wird nur ein Anstoß.
self.addEventListener('push', (event) => {
  event.waitUntil(self.registration.showNotification('Was gab es heute?', {
    body: 'In deinem Tagebuch steht noch nichts.', icon: 'icon-192.png', lang: 'de', tag: 'abend',
  }))
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(([open]) => (open ? open.focus() : self.clients.openWindow(new URL('#/suche', self.registration.scope).href))))
})

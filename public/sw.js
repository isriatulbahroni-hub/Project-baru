// Service worker Kampung Master: hanya menangani notifikasi push.
// Sengaja tanpa cache offline agar pembaruan aplikasi selalu langsung terlihat.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Kampung Master', {
      body: data.body || '',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.tag || undefined,
      data: { url: data.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    (async () => {
      const jendela = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const klien of jendela) {
        if ('focus' in klien) {
          await klien.focus()
          if ('navigate' in klien) {
            try {
              await klien.navigate(url)
            } catch {
              // diabaikan: jendela tetap difokuskan
            }
          }
          return
        }
      }
      await self.clients.openWindow(url)
    })(),
  )
})

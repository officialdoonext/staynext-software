// StayNext Service Worker - Network-Only Pass-Through (Strictly Zero Caching)

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Clear any stale cache buckets if ever present
      if ('caches' in self) {
        const keys = await self.caches.keys()
        await Promise.all(keys.map((key) => self.caches.delete(key)))
      }
      await self.clients.claim()
    })()
  )
})

self.addEventListener('fetch', (event) => {
  // Strictly network-only pass-through for page navigations (zero caching)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(
        () =>
          new Response(
            '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>StayNext - Offline</title></head><body style="font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f8fafc;color:#0f172a"><div style="text-align:center;padding:24px"><h1 style="margin:0 0 8px;color:#1868DB">StayNext</h1><p style="margin:0;color:#475569">Connection lost. Reconnect to load live hotel data.</p></div></body></html>',
            {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            }
          )
      )
    )
  }
})

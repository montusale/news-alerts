// Service worker: shows the feed alert and opens the feed when it is tapped.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function setKV(key, value) {
  const c = await caches.open('kv');
  await c.put('/kv/' + key, new Response(JSON.stringify(value)));
}

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = {}; }
  const n = d.notification || {};
  const url = d.feed_url || n.navigate || '';
  e.waitUntil(Promise.all([
    url ? setKV('feed', url) : Promise.resolve(),
    self.registration.showNotification(n.title || 'News update', {
      body: n.body || 'Your news feed was refreshed.',
      data: { url },
      // No fixed tag: a repeated tag makes iOS replace the old alert without showing a new banner.
      icon: 'icon-180.png',
    }),
  ]));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '';
  e.waitUntil((async () => {
    // If iOS only brings the app forward, the page sees this and forwards to the feed.
    await setKV('pending', Date.now());
    if (url) {
      try { const w = await self.clients.openWindow(url); if (w) return; } catch (_) {}
    }
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (wins.length) { wins[0].postMessage({ type: 'go' }); return wins[0].focus(); }
    return self.clients.openWindow('./?go=1');
  })());
});

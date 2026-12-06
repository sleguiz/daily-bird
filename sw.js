/* Offline support. The app's own files: network first, so updates arrive the
   next time it opens online. Photos, photo info and fonts: served from the
   saved copy when there is one, refreshed in the background. */
const CORE = 'daily-bird-core', EXT = 'daily-bird-ext';
const FILES = ['./', 'index.html', 'birds.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CORE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
async function trim() {
  const c = await caches.open(EXT), keys = await c.keys();
  for (let i = 0; i < keys.length - 60; i++) await c.delete(keys[i]);
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CORE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
    return;
  }
  if (/wikipedia\.org|wikimedia\.org|fonts\.(googleapis|gstatic)\.com/.test(url.hostname)) {
    e.respondWith(caches.open(EXT).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) { c.put(req, res.clone()).then(trim); }
        return res;
      }).catch(() => hit);
      return hit || net;
    }));
  }
});

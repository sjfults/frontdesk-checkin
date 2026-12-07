// Caches the app so the iPad keeps working if Wi-Fi drops. Bump VERSION when files change.
const VERSION = 'frontdesk-v2.0.0';
const FILES = ['./', 'index.html', 'styles.css', 'store.js', 'mail.js', 'app.js', 'admin.js', 'manifest.webmanifest',
  'img/logo-white.svg', 'img/logo-blue.svg', 'img/icon.svg', 'img/apple-touch-icon.png', 'img/icon-192.png', 'img/icon-512.png', 'vendor/xlsx.mini.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // never touch the email flow requests
  // network first so updates show up, cache as fallback when offline
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

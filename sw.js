/* Hält die Programmdateien für unterwegs bereit. Buchungen landen hier nie, die verwaltet Firebase verschlüsselt. */
const LAGER = 'haushaltsbuch-3', DATEIEN = ['./', 'index.html', 'config.js', 'krypto.js', 'speicher.js', 'wolke.js', 'logik.js', 'tor.js', 'app.js', 'jspdf.js', 'jspdf-tabelle.js', 'manifest.webmanifest', 'symbol-192.png', 'symbol-512.png', 'schrift/Carlito-Regular.woff2', 'schrift/Carlito-Bold.woff2', 'schrift/Caladea-Regular.woff2', 'schrift/Caladea-Bold.woff2'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(LAGER).then(c => c.addAll(DATEIEN))); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n.startsWith('haushaltsbuch-') && n !== LAGER).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Erst das Netz, damit neue Fassungen sofort ankommen, sonst die gespeicherte Datei
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(LAGER).then(c => c.put(e.request, k)); } return r; }, () => caches.match(e.request, { ignoreSearch: true })));
});

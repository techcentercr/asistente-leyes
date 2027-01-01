// Guarda la página para abrirla sin internet. Las leyes las guarda la propia página en 'leyes-datos'
const CACHE = 'leyes-app';
const ARCHIVOS = ['./', 'manifest.webmanifest', 'icono-192.png'];
const raiz = new URL('./', self.location).pathname;

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const esInicio = url.pathname === raiz || url.pathname === raiz + 'index.html';
  if (e.request.method !== 'GET' || url.origin !== location.origin || e.request.mode !== 'navigate' || !esInicio) return;
  // Primero la red, para mostrar siempre lo último; si falla o tarda, la copia guardada
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const red = fetch(e.request).then(r => { if (r.ok) c.put('./', r.clone()); return r; });
    const copia = await c.match('./');
    if (!copia) return red;
    return Promise.race([red, new Promise((_, no) => setTimeout(no, 5000))]).catch(() => copia.clone());
  })());
});

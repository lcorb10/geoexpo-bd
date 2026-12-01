// Service worker de la app del jurado: guarda la página para que abra aunque no haya señal.
// Solo maneja archivos de la propia app (HTML, JS, CSS, imágenes y fuentes).
// Las llamadas a la API (/api) siempre van a la red; los datos sin señal los maneja la app (localStorage).
const CACHE = 'jurado-v3'
const RAIZ = new URL(self.registration.scope).pathname   // /jurado/
const BASICOS = [RAIZ, '/assets/logo-geoexpo-2026-sello.webp', '/assets/favicon.webp', '/iconos/icono-192.png']

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASICOS)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  const esFuente = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com'
  if ((url.origin !== location.origin && !esFuente) || url.pathname.startsWith('/api/')) return   // API y demás: siempre red

  // Página: primero la red (versión nueva); sin señal, la copia guardada
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { const copia = r.clone(); caches.open(CACHE).then(c => c.put(RAIZ, copia)); return r })
      .catch(() => caches.match(RAIZ)))
    return
  }
  // Archivos (JS/CSS con nombre único, imágenes, fuentes): la copia guardada al instante y se actualiza por detrás
  e.respondWith(caches.open(CACHE).then(async c => {
    const guardada = await c.match(req)
    const red = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r }).catch(() => guardada)
    return guardada || red
  }))
})

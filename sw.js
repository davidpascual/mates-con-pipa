/* Service worker: guarda la app para que funcione sin internet. */
const VERSION = '2026-12-18-fc8e9f8d';
const CACHE = 'mates-pipa-' + VERSION;
// La voz grabada va en su carpeta (voz-<huella>) y su almacén: al cambiar de voz se borra la vieja
const VCACHE = 'mates-pipa-voz-955e46d2';
const FILES = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png', './voz-955e46d2/index.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('mates-pipa-') && k !== CACHE && k !== VCACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  let path = new URL(req.url).pathname;
  // Una pestaña abierta con la versión ANTERIOR pide la carpeta de voz vieja (voz-<otra huella>), que ya
  // no existe en el servidor: se le da la de ahora (mismos nombres de archivo). Si no, sonaría la voz robótica.
  const other = path.match(/\/voz-([0-9a-f]+)\/([0-9a-f]+\.mp3|index\.json|pausa\.mp3)$/);
  if (other && 'voz-' + other[1] !== 'voz-955e46d2') {
    const u = new URL('voz-955e46d2/' + other[2], self.registration.scope).href;
    e.respondWith(other[2] === 'index.json' ? fetch(u) : caches.open(VCACHE).then((c) => c.match(u).then((hit) => hit || fetch(u).then((res) => { if (res.ok) c.put(u, res.clone()); return res; }))));
    return;
  }
  if (/\/voz-[0-9a-f]+\/[0-9a-f]+\.mp3$/.test(path)) {
    // voz grabada: se guarda la primera vez que suena y luego funciona sin internet
    e.respondWith(caches.open(VCACHE).then((c) => c.match(req.url.split('?')[0]).then((hit) => hit || fetch(req).then((res) => { if (res.ok) c.put(req.url.split('?')[0], res.clone()); return res; }))));
    return;
  }
  // Una pestaña con la versión ANTERIOR de la app aún pide la carpeta vieja «voice/»: se le da la voz
  // nueva (los nombres de archivo son los mismos: dependen solo del texto). Nunca se sirve la vieja.
  const old = path.match(/\/voice\/([0-9a-f]+\.mp3|index\.json)$/);
  if (old) {
    const u = new URL('voz-955e46d2/' + old[1], self.registration.scope).href;
    e.respondWith(old[1].endsWith('.mp3')
      ? caches.open(VCACHE).then((c) => c.match(u).then((hit) => hit || fetch(u).then((res) => { if (res.ok) c.put(u, res.clone()); return res; })))
      : fetch(u));
    return;
  }
  if (req.mode === 'navigate') {
    // primero lo guardado (arranque instantáneo y sin internet)
    e.respondWith(caches.open(CACHE).then((c) => c.match('./index.html').then((hit) => hit || fetch(req))).catch(() => fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)));
});

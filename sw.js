/* Control de Flotilla · trabajador de fondo: guarda la app en el teléfono para que abra al instante y sin señal */
const CACHE = 'flotilla-v1';
const BASE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;                       // guardar datos siempre va directo al servidor
  const u = new URL(r.url);
  if (u.hostname.endsWith('google.com') || u.hostname.endsWith('googleusercontent.com')) return; // la app y los datos los maneja la página
  // archivos propios y librerías: primero lo guardado (instantáneo) y se actualiza en segundo plano
  e.respondWith(caches.open(CACHE).then(c => c.match(r).then(hit => {
    const red = fetch(r).then(resp => { if (resp && (resp.ok || resp.type === 'opaque')) c.put(r, resp.clone()); return resp; }).catch(() => hit);
    return hit || red;
  })));
});

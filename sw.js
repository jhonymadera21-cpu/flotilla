/* Control de Flotilla · trabajador de fondo: guarda la app en el teléfono para que abra al instante y sin señal,
   y recibe los avisos aunque la app esté cerrada (1.20.0, 30 dic 2026; 1.20.1: tocar un aviso abre directo lo que dice). No lleva claves: los avisos los manda el servidor. */
const CACHE = 'flotilla-v2';
const BASE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())); });
// solo se borra lo viejo de este archivo; la app guardada ('flotilla-app') se queda, para que siga abriendo sin señal
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /^flotilla-v/.test(k) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;                       // guardar datos siempre va directo al servidor
  const u = new URL(r.url);
  if (/(^|\.)(google|googleusercontent|googleapis)\.com$/.test(u.hostname)) return; // la app, los datos y el registro de avisos los maneja la página
  // archivos propios y librerías: primero lo guardado (instantáneo) y se actualiza en segundo plano
  e.respondWith(caches.open(CACHE).then(c => c.match(r).then(hit => {
    const red = fetch(r).then(resp => { if (resp && (resp.ok || resp.type === 'opaque')) c.put(r, resp.clone()); return resp; }).catch(() => hit);
    return hit || red;
  })));
});

/* ---------- avisos ---------- */
const ventanas = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });
self.addEventListener('push', e => {
  let d = {};
  try { const j = e.data.json(); d = j.data || j; } catch (x) {}
  // siempre se enseña algo: si un aviso llega y no se ve, el iPhone le quita el permiso a la app
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.ti || 'FlotaAM', { body: d.tx || 'Tienes un aviso nuevo.', icon: 'icon-192.png', tag: d.id || 'flotaam', lang: 'es-MX', data: { r: d.r || '', id: d.id || '' } }),
    ventanas().then(v => v.forEach(c => c.postMessage({ tipo: 'nuevo' })))
  ]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data || {}, r = /^#\/[A-Za-z]+/.test(d.r || '') ? d.r : '';
  // el iPhone a veces abre la app en el inicio y no en lo que se le pide: se deja anotado a dónde iba, y la app lo lee al abrir
  const nota = r ? caches.open('flotilla-aviso').then(c => c.put('https://flotaam.aviso/ir', new Response(JSON.stringify({ r: r, id: d.id, t: Date.now() })))).catch(() => {}) : null;
  const abre = ventanas().then(v => {
    const c = v.find(x => x.visibilityState === 'visible') || v[0];
    if (!c) return self.clients.openWindow(self.registration.scope + r);
    c.postMessage({ tipo: 'abrir', r: r, id: d.id });
    return c.focus();
  });
  e.waitUntil(Promise.all([nota, abre]));
});
self.addEventListener('message', e => { if (e.data === 'version' && e.ports[0]) e.ports[0].postMessage({ v: 3, avisos: true }); });

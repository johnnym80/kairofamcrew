// Service worker de Kairo: guarda la app para que abra sin internet.
// Al cambiar cualquier archivo, sube VERSION para que el iPhone baje la nueva.
const VERSION = 'kairo-web-3';
// La copia de la familia (/) y la de prueba (/dev/) viven en el mismo sitio:
// cada una usa sus propios cachés para no borrarse entre sí.
const PREFIX = 'kairo:' + self.registration.scope + ':';
const CACHE = PREFIX + VERSION;
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/i18n.js', 'js/firebase.js', 'js/firebase-config.js', 'js/session.js', 'js/qr.js', 'vendor/jsQR.js',
  'i18n/es.json', 'i18n/en.json', 'i18n/de.json', 'i18n/zh.json', 'i18n/web.json',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
];
const SDK_HOST = 'www.gstatic.com';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(k => (k.startsWith(PREFIX) && k !== CACHE) || k.startsWith('kairo-web-'))
        .map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // SDK de Firebase: versión fija, se guarda la primera vez.
  if (url.host === SDK_HOST) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req)).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
      return res;
    })));
    return;
  }

  // Archivos de la app: primero lo guardado, y se actualiza por detrás.
  if (url.origin === self.location.origin) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true })).then(hit => {
      const net = fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => hit || caches.open(CACHE).then(c => c.match('index.html')));
      return hit || net;
    }));
  }
  // Firestore y Auth van directo a la red; Firestore ya guarda su propia copia.
});

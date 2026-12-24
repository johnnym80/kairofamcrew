// Service worker de Kairo: guarda la app para que abra sin internet y muestra los avisos push.
// Al cambiar cualquier archivo, sube VERSION para que el iPhone baje la nueva.
const VERSION = 'kairo-web-23';
// La copia de la familia (/) y la de prueba (/dev/) viven en el mismo sitio:
// cada una usa sus propios cachés para no borrarse entre sí.
const PREFIX = 'kairo:' + self.registration.scope + ':';
const CACHE = PREFIX + VERSION;
const SHELL = [
  "./",
  "css/app.css",
  "fonts/jakarta_bold.ttf",
  "fonts/jakarta_extrabold.ttf",
  "fonts/jakarta_medium.ttf",
  "fonts/jakarta_regular.ttf",
  "fonts/jakarta_semibold.ttf",
  "i18n/de.json",
  "i18n/en.json",
  "i18n/es.json",
  "i18n/web.json",
  "i18n/zh.json",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon.svg",
  "index.html",
  "js/app.js",
  "js/data.js",
  "js/notes.js",
  "js/firebase-config.js",
  "js/firebase.js",
  "js/i18n.js",
  "js/logic.js",
  "js/push.js",
  "js/qr.js",
  "js/screens/calendar.js",
  "js/screens/focus.js",
  "js/screens/home.js",
  "js/screens/more.js",
  "js/screens/notices.js",
  "js/screens/requests.js",
  "js/screens/settings.js",
  "js/screens/tasks.js",
  "js/session.js",
  "js/ui.js",
  "manifest.webmanifest",
  "vendor/jsQR.js",
  "vendor/jspdf.umd.min.js",
  "vendor/twemoji/1f305.svg",
  "vendor/twemoji/1f30d.svg",
  "vendor/twemoji/1f319.svg",
  "vendor/twemoji/1f321.svg",
  "vendor/twemoji/1f32e.svg",
  "vendor/twemoji/1f331.svg",
  "vendor/twemoji/1f333.svg",
  "vendor/twemoji/1f334.svg",
  "vendor/twemoji/1f354.svg",
  "vendor/twemoji/1f355.svg",
  "vendor/twemoji/1f357.svg",
  "vendor/twemoji/1f374.svg",
  "vendor/twemoji/1f37d.svg",
  "vendor/twemoji/1f381.svg",
  "vendor/twemoji/1f383.svg",
  "vendor/twemoji/1f389.svg",
  "vendor/twemoji/1f393.svg",
  "vendor/twemoji/1f39f.svg",
  "vendor/twemoji/1f3a1.svg",
  "vendor/twemoji/1f3a7.svg",
  "vendor/twemoji/1f3a8.svg",
  "vendor/twemoji/1f3ae.svg",
  "vendor/twemoji/1f3af.svg",
  "vendor/twemoji/1f3c5.svg",
  "vendor/twemoji/1f3c6.svg",
  "vendor/twemoji/1f3d6.svg",
  "vendor/twemoji/1f3d8.svg",
  "vendor/twemoji/1f3d9.svg",
  "vendor/twemoji/1f3df.svg",
  "vendor/twemoji/1f3e0.svg",
  "vendor/twemoji/1f3e5.svg",
  "vendor/twemoji/1f3e6.svg",
  "vendor/twemoji/1f3e8.svg",
  "vendor/twemoji/1f3eb.svg",
  "vendor/twemoji/1f3f0.svg",
  "vendor/twemoji/1f3f7.svg",
  "vendor/twemoji/1f40c.svg",
  "vendor/twemoji/1f415.svg",
  "vendor/twemoji/1f41f.svg",
  "vendor/twemoji/1f437.svg",
  "vendor/twemoji/1f43e.svg",
  "vendor/twemoji/1f449.svg",
  "vendor/twemoji/1f44b.svg",
  "vendor/twemoji/1f455.svg",
  "vendor/twemoji/1f468-200d-1f469-200d-1f467-200d-1f466.svg",
  "vendor/twemoji/1f476.svg",
  "vendor/twemoji/1f487.svg",
  "vendor/twemoji/1f489.svg",
  "vendor/twemoji/1f48a.svg",
  "vendor/twemoji/1f4a1.svg",
  "vendor/twemoji/1f4aa.svg",
  "vendor/twemoji/1f4ac.svg",
  "vendor/twemoji/1f4b3.svg",
  "vendor/twemoji/1f4b5.svg",
  "vendor/twemoji/1f4bc.svg",
  "vendor/twemoji/1f4c4.svg",
  "vendor/twemoji/1f4c5.svg",
  "vendor/twemoji/1f4c8.svg",
  "vendor/twemoji/1f4cb.svg",
  "vendor/twemoji/1f4cd.svg",
  "vendor/twemoji/1f4d6.svg",
  "vendor/twemoji/1f4da.svg",
  "vendor/twemoji/1f4dd.svg",
  "vendor/twemoji/1f4e5.svg",
  "vendor/twemoji/1f4f1.svg",
  "vendor/twemoji/1f4f5.svg",
  "vendor/twemoji/1f4f7.svg",
  "vendor/twemoji/1f4fa.svg",
  "vendor/twemoji/1f50c.svg",
  "vendor/twemoji/1f512.svg",
  "vendor/twemoji/1f514.svg",
  "vendor/twemoji/1f517.svg",
  "vendor/twemoji/1f552.svg",
  "vendor/twemoji/1f5bc.svg",
  "vendor/twemoji/1f645.svg",
  "vendor/twemoji/1f64b.svg",
  "vendor/twemoji/1f68c.svg",
  "vendor/twemoji/1f695.svg",
  "vendor/twemoji/1f697.svg",
  "vendor/twemoji/1f6a2.svg",
  "vendor/twemoji/1f6b2.svg",
  "vendor/twemoji/1f6c2.svg",
  "vendor/twemoji/1f6cd.svg",
  "vendor/twemoji/1f6d2.svg",
  "vendor/twemoji/1f6df.svg",
  "vendor/twemoji/1f6e1.svg",
  "vendor/twemoji/1f912.svg",
  "vendor/twemoji/1f91d.svg",
  "vendor/twemoji/1f93f.svg",
  "vendor/twemoji/1f992.svg",
  "vendor/twemoji/1f9b7.svg",
  "vendor/twemoji/1f9d1.svg",
  "vendor/twemoji/1f9d2.svg",
  "vendor/twemoji/1f9f3.svg",
  "vendor/twemoji/1f9f9.svg",
  "vendor/twemoji/1f9fa.svg",
  "vendor/twemoji/1f9fe.svg",
  "vendor/twemoji/1fa78.svg",
  "vendor/twemoji/1fa7a.svg",
  "vendor/twemoji/1faa5.svg",
  "vendor/twemoji/1faaa.svg",
  "vendor/twemoji/1fabd.svg",
  "vendor/twemoji/23f0.svg",
  "vendor/twemoji/23f3.svg",
  "vendor/twemoji/2600.svg",
  "vendor/twemoji/2601.svg",
  "vendor/twemoji/267b.svg",
  "vendor/twemoji/2699.svg",
  "vendor/twemoji/26a0.svg",
  "vendor/twemoji/26a1.svg",
  "vendor/twemoji/26bd.svg",
  "vendor/twemoji/26c4.svg",
  "vendor/twemoji/26c8.svg",
  "vendor/twemoji/26f0.svg",
  "vendor/twemoji/26fa.svg",
  "vendor/twemoji/26fd.svg",
  "vendor/twemoji/2705.svg",
  "vendor/twemoji/2708.svg",
  "vendor/twemoji/2728.svg",
  "vendor/twemoji/2744.svg",
  "vendor/twemoji/2b50.svg",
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
  if (e.data?.type === 'lang') caches.open(PREFIX + 'prefs').then(c => c.put('lang', new Response(e.data.lang)));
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
  if (url.origin === self.location.origin && url.pathname.startsWith(new URL(self.registration.scope).pathname)) {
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

// ---------- Avisos push (sección 4) ----------
// El servidor manda los mismos datos que a Android: key + args. Aquí se arma el texto en el idioma de la app.

async function dict() {
  let lang = 'es';
  try { const r = await (await caches.open(PREFIX + 'prefs')).match('lang'); if (r) lang = await r.text(); } catch {}
  const get = async f => { const c = await caches.open(CACHE); const r = (await c.match(f)) || await fetch(f); return r.json(); };
  try {
    const [main, web] = await Promise.all([get(`i18n/${lang}.json`), get('i18n/web.json')]);
    return { ...main, ...(web[lang] || {}) };
  } catch { return {}; }
}

function fmt(s, args) {
  let i = 0;
  return String(s || '').replace(/%(?:(\d+)\$)?([sd])/g, (_, n) => { const v = args[n ? Number(n) - 1 : i++]; return v === undefined ? '' : String(v); });
}

function textOf(d, data) {
  const t = (k, ...a) => fmt(d[k] || '', a);
  let args = [];
  try { args = JSON.parse(data.args || '[]'); } catch {}
  const a = i => args[i] ?? '';
  switch (data.key) {
    case 'assigned': return [t('push_assigned', a(0)), a(1)];
    case 'assigned_wall': return [t('push_assigned_wall'), a(1)];
    case 'help': return [t('help_asks', a(0)), a(1)];
    case 'appt_new': return [t('push_appt_new', a(0)), [a(1), a(2)].filter(Boolean).join(' · ')];
    case 'appt_changed': return [t('push_appt_changed', a(0)), [a(1), a(2)].filter(Boolean).join(' · ')];
    case 'appt_note': return [t('push_appt_note', a(0)), t('push_appt_note_text')];
    case 'shop_urgent': return [t('push_shop_urgent', a(1)), t('push_shop_urgent_text', a(0))];
    case 'appt_pending': return [t('push_appt_pending', a(0)), a(1)];
    case 'trip': return [t('push_trip', a(0)), a(1)];
    case 'goal_reached': return [t('notices_goal_reached', a(0), a(1)), t('push_goal_reached_text')];
    case 'nudge': return [t('push_nudge', a(0), a(1)), a(2) ? `«${a(2)}»` : ''];
    case 'nudge_ack': return [t('push_nudge_ack', a(0)), a(1)];
    case 'reminder': {
      const which = { '60': 'reminder_in_1h', '5': 'reminder_in_5min', '0': 'reminder_now', '1d': 'reminder_tomorrow',
        slot_morning: 'reminder_slot_morning', slot_afternoon: 'reminder_slot_afternoon', slot_night: 'reminder_slot_night' }[a(1)];
      return [a(0), [which ? t(which) : '', a(2)].filter(Boolean).join(' · ')];
    }
    case 'exp_due': return [t('push_exp_due', [a(0), a(1)].filter(Boolean).join(' · ')), a(2)];
    default: return [data.title || '', data.text || ''];
  }
}

function hrefOf(data) {
  const id = data.refId || '';
  switch (data.refType) {
    case 'task': return id ? `#/tarea/${id}` : '#/tareas';
    case 'appt': return id ? `#/cita/${id}/${data.refDate || ''}` : '#/calendario';
    case 'apptnote': return id ? `#/cita/${id}/${data.refDate || ''}/nota` : '#/calendario';
    case 'trip': return id ? `#/viaje/${id}` : '#/viajes';
    case 'request': return '#/pedidos';
    case 'shopping': return '#/super';
    default: return data.kind === 'answer' ? '#/pedidos' : '#/avisos';
  }
}

self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let p = {};
    try { p = e.data ? e.data.json() : {}; } catch {}
    const data = p.data || p;
    const [title, body] = textOf(await dict(), data);
    // En iPhone cada push debe mostrar una notificación.
    await self.registration.showNotification(title || 'Kairo', {
      body, tag: data.nid || undefined, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
      data: { href: hrefOf(data) },
    });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = new URL(self.registration.scope).href + (e.notification.data?.href || '');
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const w = wins.find(x => x.url.startsWith(self.registration.scope));
    if (w) { await w.focus(); return w.navigate ? w.navigate(target) : null; }
    return self.clients.openWindow(target);
  })());
});

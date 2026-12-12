// Ayudas de pantalla: textos, íconos planos (Twemoji, igual que Android), fechas y hojas.
import { t, tp, currentLang } from './i18n.js';
export { t, tp };

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Íconos ----------
// Nombre → archivo de Twemoji (vendor/twemoji, gráficos CC‑BY 4.0). Los mismos que usa Android (tw_*).
export const ICONS = {
  family: '1f468-200d-1f469-200d-1f467-200d-1f466', raise_hand: '1f64b', stethoscope: '1fa7a', hourglass: '23f3',
  fork: '1f37d', bell: '1f514', star: '2b50', check: '2705', sparkles: '2728', game: '1f3ae', gift: '1f381',
  plane: '2708', beach: '1f3d6', car: '1f697', calendar: '1f4c5', clock: '1f552', memo: '1f4dd', house: '1f3e0',
  school: '1f3eb', briefcase: '1f4bc', hospital: '1f3e5', tickets: '1f39f', pin: '1f4cd', tada: '1f389', bulb: '1f4a1',
  cart: '1f6d2', luggage: '1f9f3', pill: '1f48a', passport: '1f6c2', idcard: '1faaa', shield: '1f6e1', books: '1f4da',
  dog: '1f415', bike: '1f6b2', ball: '26bd', pizza: '1f355', taco: '1f32e', hamburger: '1f354', chicken: '1f357',
  palm: '1f334', mountain: '26f0', tent: '26fa', ferris: '1f3a1', castle: '1f3f0', ship: '1f6a2', bus: '1f68c',
  focus: '1f3af', muscle: '1f4aa', snail: '1f40c', zap: '26a1', warning: '26a0', hand_wave: '1f44b', no_phone: '1f4f5',
  child: '1f9d2', no_good: '1f645', point_right: '1f449', lock: '1f512', plate: '1f37d', medal: '1f3c5', trophy: '1f3c6',
  headphones: '1f3a7', book: '1f4d6', shirt: '1f455', toothbrush: '1faa5', broom: '1f9f9', basket: '1f9fa',
  hotel: '1f3e8', snorkel: '1f93f', bags: '1f6cd', taxi: '1f695', fish: '1f41f', giraffe: '1f992', stadium: '1f3df',
  pumpkin: '1f383', tree: '1f333', snowman: '26c4', snowflake: '2744', sunset: '1f305', haircut: '1f487', tooth: '1f9b7',
  tv: '1f4fa', phone: '1f4f1', frame: '1f5bc', label: '1f3f7', link: '1f517', inbox: '1f4e5', page: '1f4c4', palette: '1f3a8',
  recycle: '267b', grad: '1f393', city: '1f3d9', houses: '1f3d8', fuel: '26fd', alarm: '23f0', baby: '1f476', adult: '1f9d1',
  bank: '1f3e6', basket2: '1f9fa', blood: '1fa78', buoy: '1f6df', camera: '1f4f7', card: '1f4b3', chart_up: '1f4c8',
  cloud: '2601', dollar: '1f4b5', fork_knife: '1f374', handshake: '1f91d', list: '1f4cb', pig: '1f437', plug: '1f50c',
  receipt: '1f9fe', sick: '1f912', syringe: '1f489', thermometer: '1f321', toothbrush2: '1faa5', wings: '1fabd', storm: '26c8',
  seedling: '1f331', paw: '1f43e', gear: '2699', globe: '1f30d', moon: '1f319', sun: '2600', speech: '1f4ac',
};

export function ic(name, size = 20, cls = '') {
  const file = ICONS[name] || ICONS.sparkles;
  return `<img class="tw ${cls}" src="vendor/twemoji/${file}.svg" width="${size}" height="${size}" alt="" aria-hidden="true">`;
}

// ---------- 3.0.0 · Íconos de línea del rediseño (los mismos de Android, KIcons.kt) ----------
const C = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
const R = (x, y, w, h, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>`;
const P = d => `<path d="${d}"/>`;
export const LINE = {
  home: P('M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z'),
  calendar: R(3, 5, 18, 16, 3) + P('M3 10h18M8 3v4M16 3v4'),
  tasks: R(3, 3, 18, 18, 5) + P('m8 12 3 3 5-6'),
  money: R(3, 6, 18, 14, 3) + P('M3 10h18M15 15h3'),
  trips: R(3, 7, 18, 13, 3) + P('M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2'),
  plus: P('M12 5v14M5 12h14'),
  bell: P('M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z') + P('M10 21h4'),
  sort: P('M8 4v16M8 4 4 8M8 4l4 4M16 20V4M16 20l-4-4M16 20l4-4'),
  chevron: P('M9 5l7 7-7 7'),
  back: P('M15 5l-7 7 7 7'),
  check: P('m5 12 5 5 9-10'),
  menu: P('M7 3v18M5 3v5a2 2 0 0 0 4 0V3M17 21V3c-2 0-3 3-3 6s1 4 3 4'),
  super: P('M3 4h2l2 11h11l2-8H6') + C(9, 19, 1.4) + C(17, 19, 1.4),
  docs: P('M7 3h7l5 5v13H7z') + P('M14 3v5h5M10 13h6M10 17h6'),
  health: P('M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z'),
  goals: P('m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z'),
  play: P('M8 5v14l11-7z'),
};
/** Ícono de línea (trazo redondeado, del color del texto). */
export function li(name, size = 22, cls = '') {
  const fill = name === 'play' ? 'currentColor' : 'none';
  return `<svg class="li ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LINE[name] || ''}</svg>`;
}
/** Colores de cada acceso (fondo, ícono), iguales a Android. */
export const TILE = {
  menu: ['#FFE9DE', '#C24A25'], super: ['#E2F4E7', '#1E7A3C'], docs: ['#E6EEFC', '#2F5FC4'], home: ['#DDF1EF', '#0B6E6B'],
  health: ['#FCE4EA', '#B8264F'], vehicles: ['#EEEAF9', '#6A41C2'], goals: ['#FFF3CF', '#8A6200'], trips: ['#ECE8FB', '#3B2A86'],
};

// ---------- Personas ----------

export function memberColor(m) { return m?.color || '#00696e'; }

export function avatar(m, size = 30, extra = '') {
  const inner = m?.photoUrl
    ? `<img src="${esc(m.photoUrl)}" alt="">`
    : esc((m?.name || '?').trim().charAt(0).toUpperCase());
  return `<span class="av" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px;background:${esc(memberColor(m))}${extra}">${inner}</span>`;
}

export function avatarStack(members, size = 26) {
  return `<span class="stack">${members.map(m => avatar(m, size)).join('')}</span>`;
}

export const isAdult = m => m?.role === 'admin';

/** Nombre que usa Android para un papá visto por un hijo: su nombre. */
export const nameOf = (members, id) => members.find(m => m.id === id)?.name || '';

// ---------- Fechas ----------

const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
export function parseDay(s) {
  if (!s) return null;
  const [y, m, d] = s.split('-').map(Number);
  return y ? new Date(y, m - 1, d) : null;
}
export function addDays(dayStr, n) { const d = parseDay(dayStr); d.setDate(d.getDate() + n); return iso(d); }
export function daysBetween(a, b) { return Math.round((parseDay(b) - parseDay(a)) / 86400000); }

function locale() {
  const l = currentLang();
  // El formato de hora sigue al teléfono (es-US: 4:30 p. m.), como en Android.
  const nav = (navigator.languages || [navigator.language || '']).find(x => x.toLowerCase().startsWith(l));
  return nav || ({ zh: 'zh-CN', es: 'es-US', en: 'en-US', de: 'de-DE' }[l] || l);
}

export function fmtTime(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(2000, 0, 1, h, m);
  return new Intl.DateTimeFormat(locale(), { hour: 'numeric', minute: '2-digit' }).format(d);
}
/** "3:15" y "PM" por separado, como en las tarjetas de citas. */
export function timeParts(hhmm) {
  const full = fmtTime(hhmm);
  const m = full.match(/^(.*?)\s*([^\d\s:.]+\.?\s*[^\d\s:]*)$/);
  return m && /\d/.test(m[1]) ? [m[1], m[2]] : [full, ''];
}
export function fmtDate(dayStr, opts = { weekday: 'long', day: 'numeric', month: 'long' }) {
  const d = parseDay(dayStr);
  if (!d) return '';
  const s = new Intl.DateTimeFormat(locale(), opts).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export const weekdayShort = dayStr => fmtDate(dayStr, { weekday: 'short' }).replace('.', '');
export const monthShort = dayStr => fmtDate(dayStr, { month: 'short' }).replace('.', '').toUpperCase();

export function nowHHMM() { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
export function tsMillis(ts) { return ts?.toMillis?.() ?? (typeof ts === 'number' ? ts : 0); }

/** Lunes de la semana de [dayStr]. */
export function weekStart(dayStr = today()) {
  const d = parseDay(dayStr);
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return iso(d);
}

// ---------- Hojas y avisos breves ----------

export function toast(text, ms = 3200) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

/** Hoja que sube desde abajo encima de la pantalla actual (que se oscurece y se pone borrosa).
 *  Al cerrar baja deslizándose y la pantalla de atrás se aclara mientras baja (7 dic, igual que Android).
 *  Se cierra tocando afuera, arrastrándola hacia abajo, con su botón o al cambiar de pantalla. */
export function sheet(html, { onClose } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="scrim"></div><div class="sheet" role="dialog" aria-modal="true"><div class="handle"></div>${html}</div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('no-scroll');
  const el = wrap.querySelector('.sheet');
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('in')));
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    window.removeEventListener('hashchange', close);
    el.style.transform = '';
    wrap.classList.remove('in');
    wrap.classList.add('out');
    document.body.classList.remove('no-scroll');
    setTimeout(() => wrap.remove(), 280);
    onClose?.();
  };
  wrap.querySelector('.scrim').onclick = close;
  window.addEventListener('hashchange', close);
  // Arrastrar la manija hacia abajo la cierra
  const handle = el.querySelector('.handle');
  let y0 = null, dy = 0;
  handle.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; dy = 0; el.style.transition = 'none'; }, { passive: true });
  handle.addEventListener('touchmove', e => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); el.style.transform = `translateY(${dy}px)`; }, { passive: true });
  handle.addEventListener('touchend', () => {
    el.style.transition = '';
    if (dy > 110) close(); else el.style.transform = '';
    y0 = null;
  });
  return { el, close };
}

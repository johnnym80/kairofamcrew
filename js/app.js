// Kairo Familia · versión web para iPhone (PWA).
// Entrega 1: base. Entrega 2: entrar a la familia (LOG‑1, ENT‑4, LOG‑3, LOG‑5, LOG‑7).
import { loadI18n, t } from './i18n.js';
import { hasConfig, firebase, IS_DEV } from './firebase.js';
import {
  follow, lookupInvite, joinAsChild, connectThisPhone, cancelWaiting, leaveDisconnected,
  normalizeCode, prettyCode,
} from './session.js';
import { startScanner } from './qr.js';
import { state as data, startData, updateSession, stopData, onChange } from './data.js';
import { renderHome } from './screens/home.js';
import { renderTasks, renderTaskDetail } from './screens/tasks.js';
import { renderCalendar, renderApptDetail } from './screens/calendar.js';
import { renderNotices } from './screens/notices.js';
import { renderAsk, renderRequests, renderEditRequest } from './screens/requests.js';
import { renderMenu, renderHealth, renderExpiries, renderTrips, renderTrip, renderShopping, renderMyGoals, renderAccessOrder, stopScreen } from './screens/more.js';
import { renderStart, renderReorg, renderSplit, renderCapture } from './screens/focus.js';
import { renderSettings, stopSettings, applyTheme } from './screens/settings.js';
import { refreshPush } from './push.js';
import { ic, li, sheet } from './ui.js';

const root = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = sel => root.querySelector(sel);

const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isSafari = /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|GSA/.test(navigator.userAgent);
const SKIP_KEY = 'kairo.installSkipped';

const shareIcon = `<svg class="share-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>`;

// Estado de la pantalla
let session = { kind: 'loading' };
let view = null;          // pantalla local dentro de la bienvenida: 'join' | 'who'
let joinTab = 'scan';
let invite = null;
let stopCamera = null;
let lastCode = '';

function camOff() { if (stopCamera) { stopCamera(); stopCamera = null; } }

function netBadge() {
  return navigator.onLine
    ? `<span class="sync"><i></i>${esc(t('web_online'))}</span>`
    : `<span class="sync off"><i></i>${esc(t('web_offline'))}</span>`;
}

function errBox(key) {
  return key ? `<p class="note bad mt16" role="alert">${esc(t(key))}</p>` : '';
}

function avatar(m, cls = '') {
  const color = m?.color || 'var(--primary)';
  const inner = m?.photoUrl ? `<img src="${esc(m.photoUrl)}" alt="">` : esc((m?.name || '?').trim().charAt(0).toUpperCase());
  return `<span class="av ${cls}" style="background:${esc(color)}">${inner}</span>`;
}

// ---------- Pantallas ----------

function installScreen() {
  root.innerHTML = `
  <main class="screen">
    <div class="top"><img class="logo" src="icons/icon-192.png" alt=""></div>
    <h1 class="title mt16">${esc(t('web_install_title'))}</h1>
    <p class="sub">${esc(t('web_install_text'))}</p>
    ${isSafari ? '' : `<p class="note mt16">${esc(t('web_install_safari'))}</p>`}
    <ol class="steps">
      <li><span>${esc(t('web_install_step1'))} ${shareIcon}</span></li>
      <li><span>${esc(t('web_install_step2'))}</span></li>
      <li><span>${esc(t('web_install_step3'))}</span></li>
    </ol>
    <div class="spacer"></div>
    <button class="btn tonal block mt24" id="skip">${esc(t('web_install_skip'))}</button>
  </main>`;
  $('#skip').onclick = () => {
    try { sessionStorage.setItem(SKIP_KEY, '1'); } catch {}
    render();
  };
}

function loadingScreen() {
  root.innerHTML = `<main class="screen center" style="align-items:center"><div class="spin" aria-label="…"></div></main>`;
}

// LOG‑1 en la web: solo "Unirme a una familia" (los papás usan Android con Google).
function welcomeScreen() {
  root.innerHTML = `
  <main class="screen">
    <div class="top"><span></span>${netBadge()}</div>
    <div class="spacer"></div>
    <img class="logo" src="icons/icon-192.png" alt="">
    <h1 class="title mt16">${esc(t('welcome_title'))}</h1>
    <p class="sub">${esc(t('welcome_text'))}</p>
    <button class="row mt24" id="join">
      <div class="ic"><img src="icons/icon.svg" alt=""></div>
      <div class="txt"><div class="t">${esc(t('welcome_join'))}</div><div class="s">${esc(t('welcome_join_sub'))}</div></div>
      <span class="chev">›</span>
    </button>
    <div class="spacer"></div>
  </main>`;
  $('#join').onclick = () => { view = 'join'; joinTab = 'scan'; render(); };
}

// ENT‑4: escanear el QR o escribir el código.
function joinScreen(error) {
  camOff();
  root.innerHTML = `
  <main class="screen">
    <div class="top"><button class="btn" id="back" aria-label="${esc(t('back'))}" style="padding:0 8px;font-size:22px">←</button>${netBadge()}</div>
    <h1 class="title mt8">${esc(t('join_title'))}</h1>
    <div class="seg" role="tablist">
      <button role="tab" id="tScan" class="${joinTab === 'scan' ? 'on' : ''}">${esc(t('join_tab_scan'))}</button>
      <button role="tab" id="tCode" class="${joinTab === 'code' ? 'on' : ''}">${esc(t('join_tab_code'))}</button>
    </div>
    ${joinTab === 'scan' ? `
      <div class="cam" id="cam">
        <video id="video" playsinline muted></video>
        <div class="frame" hidden id="camFrame"></div>
        <button class="btn primary" id="openCam">${esc(t('join_open_camera'))}</button>
      </div>
      <p class="sub" style="text-align:center">${esc(t('join_scan_hint'))}</p>
    ` : `
      <label class="lbl" for="code">${esc(t('join_code_label'))}</label>
      <input class="field code-input" id="code" inputmode="text" autocapitalize="characters" autocomplete="one-time-code"
        autocorrect="off" spellcheck="false" maxlength="11" placeholder="KX7‑Q4M">
      <p class="small muted mt8" style="text-align:center">${esc(t('web_code_hint'))}</p>
      <button class="btn primary block mt16" id="go" disabled>${esc(t('continue_button'))}</button>
    `}
    <div id="err">${errBox(error)}</div>
  </main>`;

  $('#back').onclick = () => { camOff(); view = null; render(); };
  $('#tScan').onclick = () => { joinTab = 'scan'; joinScreen(); };
  $('#tCode').onclick = () => { joinTab = 'code'; joinScreen(); };

  if (joinTab === 'scan') {
    const open = async () => {
      $('#openCam').hidden = true;
      try {
        stopCamera = await startScanner($('#video'), text => { stopCamera = null; checkCode(text); });
        $('#camFrame').hidden = false;
      } catch {
        $('#openCam').hidden = false;
        $('#err').innerHTML = errBox('error_scanner');
      }
    };
    $('#openCam').onclick = open;
  } else {
    const input = $('#code');
    const go = $('#go');
    input.oninput = () => {
      const code = normalizeCode(input.value).slice(0, 9);
      input.value = prettyCode(code);
      go.disabled = !(code.length === 6 || code.length === 9);
    };
    input.onkeydown = e => { if (e.key === 'Enter' && !go.disabled) go.click(); };
    go.onclick = () => checkCode(input.value);
    if (lastCode) { input.value = lastCode; input.oninput(); }
    setTimeout(() => input.focus(), 50);
  }
}

async function checkCode(raw) {
  camOff();
  lastCode = prettyCode(normalizeCode(raw).slice(0, 9));
  root.innerHTML = `<main class="screen center" style="align-items:center;gap:14px"><div class="spin"></div><p class="muted">${esc(t('web_checking'))}</p></main>`;
  try {
    const inv = await lookupInvite(raw);
    if (inv.kind === 'device') {
      await connectThisPhone(inv); // entra directo; follow() se encarga del resto
      view = null;
      start();
      return;
    }
    invite = inv;
    view = 'who';
    whoScreen();
  } catch (e) {
    view = 'join';
    joinScreen(e.key || 'error_generic');
  }
}

// LOG‑3 en la web: solo "Soy hijo o hija", sin cuenta.
function whoScreen(error) {
  root.innerHTML = `
  <main class="screen">
    <div class="top"><button class="btn" id="back" aria-label="${esc(t('back'))}" style="padding:0 8px;font-size:22px">←</button><span class="muted small">${esc(invite.familyName)}</span></div>
    <h1 class="title mt8">${esc(t('who_title'))}</h1>
    <p class="sub">${esc(t('who_text'))}</p>
    <div class="choice">
      <div class="big-ic" style="width:44px;height:44px;font-size:22px" aria-hidden="true">🧒</div>
      <div class="txt"><div class="t" style="font-weight:600">${esc(t('who_child'))}</div><div class="s small muted">${esc(t('who_child_sub'))}</div></div>
    </div>
    <label class="lbl" for="name">${esc(t('who_name_label'))}</label>
    <input class="field" id="name" maxlength="40" autocomplete="given-name" placeholder="${esc(t('who_name_field'))}">
    <div id="err">${errBox(error)}</div>
    <div class="spacer"></div>
    <button class="btn primary block mt24" id="ask" disabled>${esc(t('who_request'))}</button>
  </main>`;
  const name = $('#name');
  const ask = $('#ask');
  name.oninput = () => { ask.disabled = !name.value.trim(); };
  name.onkeydown = e => { if (e.key === 'Enter' && !ask.disabled) ask.click(); };
  $('#back').onclick = () => { view = 'join'; render(); };
  ask.onclick = async () => {
    ask.disabled = true;
    try {
      await joinAsChild(invite, name.value);
      view = null;
      start();
    } catch (e) {
      whoScreen(e.key || 'error_generic');
      $('#name').value = name.value;
    }
  };
  setTimeout(() => name.focus(), 50);
}

// Espera a que un admin acepte, o "Ahora no".
function waitingScreen(s) {
  root.innerHTML = s.declined ? `
  <main class="screen">
    <div class="spacer"></div>
    <div class="big-ic" aria-hidden="true">🙅</div>
    <h1 class="title mt16">${esc(t('wait_declined_title'))}</h1>
    <p class="sub">${esc(t('wait_declined_text'))}</p>
    <div class="spacer"></div>
    <button class="btn tonal block" id="back">${esc(t('wait_back_to_start'))}</button>
  </main>` : `
  <main class="screen">
    <div class="top"><span></span>${netBadge()}</div>
    <div class="spacer"></div>
    <div class="spin"></div>
    <h1 class="title mt16">${esc(t('wait_title'))}</h1>
    <p class="sub">${esc(t('wait_text', s.familyName))}</p>
    <div class="spacer"></div>
    <button class="btn tonal block" id="back">${esc(t('wait_cancel'))}</button>
  </main>`;
  $('#back').onclick = async () => {
    $('#back').disabled = true;
    await cancelWaiting();
    location.reload();
  };
}

// LOG‑7
function disconnectedScreen(s) {
  root.innerHTML = `
  <main class="screen">
    <div class="spacer"></div>
    <div class="big-ic" aria-hidden="true">📵</div>
    <h1 class="title mt16">${esc(t('disc_title'))}</h1>
    <p class="sub">${esc(t('disc_text', s.familyName))}</p>
    <p class="sub">${esc(t('disc_hint'))}</p>
    <div class="spacer"></div>
    <button class="btn primary block" id="scan">${esc(t('disc_scan'))}</button>
    <button class="btn tonal block mt8" id="leave">${esc(t('disc_leave'))}</button>
  </main>`;
  // Firestore quedó cerrado al desconectar: se recarga la app limpia.
  $('#scan').onclick = () => { leaveDisconnected(); sessionStorage.setItem('kairo.openJoin', '1'); location.reload(); };
  $('#leave').onclick = () => { leaveDisconnected(); location.reload(); };
}

// ---------- Ya dentro: la app del hijo ----------

// 3.0.0 · barra flotante del rediseño: 4 botones con íconos de línea y el + al centro
const TABS = [['inicio', 'nav_home', 'home'], ['calendario', 'nav_bar_calendar', 'calendar'], ['tareas', 'nav_tasks', 'tasks'], ['viajes', 'nav_trips', 'trips']];
// Pantallas con formularios: no se vuelven a dibujar cuando llegan datos nuevos.
const FORMS = ['pedir', 'pedido', 'agregar', 'dividir', 'reorganizar', 'ajustes', 'salud', 'vencimientos', 'viaje'];
let lastRoute = '';

// 7 dic: el + abre la captura rápida en una hoja encima de la pantalla actual
function openCapture() {
  const { el, close } = sheet('<div id="capRoot"></div>');
  renderCapture(el.querySelector('#capRoot'), { close });
}

// 7 dic: el botón de atrás regresa a la pantalla anterior (no a Inicio)
const trail = [location.hash || '#/inicio'];
window.addEventListener('hashchange', () => {
  const h = location.hash || '#/inicio';
  if (trail.length > 1 && trail[trail.length - 2] === h) trail.pop();
  else if (trail[trail.length - 1] !== h) trail.push(h);
  if (trail.length > 60) trail.splice(0, trail.length - 60);
});
document.addEventListener('click', e => {
  const a = e.target.closest?.('a.back');
  if (!a || e.defaultPrevented) return;
  if (trail.length > 1) { e.preventDefault(); history.back(); }
});

function parseRoute() {
  const parts = (location.hash.replace(/^#\/?/, '') || 'inicio').split('/');
  return { name: parts[0] || 'inicio', args: parts.slice(1).map(decodeURIComponent) };
}

function appScreen(force = false) {
  const { name, args } = parseRoute();
  const key = location.hash;
  if (!force && key === lastRoute && FORMS.includes(name) && !root.querySelector('#view [data-wait]')) return;
  if (key !== lastRoute) { stopScreen(); if (name !== 'ajustes') stopSettings(); }
  const changedRoute = key !== lastRoute;
  lastRoute = key;
  if (!root.querySelector('#view')) {
    root.innerHTML = `<div id="view"></div><nav class="nav" id="nav"></nav>`;
  }
  const view = root.querySelector('#view');
  const tab = { inicio: 'inicio', avisos: 'inicio', pedidos: 'inicio', pedir: 'inicio', pedido: 'inicio', menu: 'inicio', salud: 'inicio', vencimientos: 'inicio', super: 'inicio', metas: 'inicio', ordenar: 'inicio', ajustes: 'inicio', empezar: 'inicio', agregar: 'inicio',
    calendario: 'calendario', cita: 'calendario', tareas: 'tareas', tarea: 'tareas', reorganizar: 'tareas', dividir: 'tareas', viajes: 'viajes', viaje: 'viajes' }[name] || 'inicio';
  const tabHtml = ([k, label, icon]) => `<a href="#/${k}" class="${tab === k ? 'on' : ''}"><i>${li(icon, 22)}</i><span>${esc(t(label))}</span></a>`;
  root.querySelector('#nav').innerHTML = `<div class="navbar">${TABS.slice(0, 2).map(tabHtml).join('')}<span class="navgap"></span>${TABS.slice(2).map(tabHtml).join('')}</div>
    <button class="navplus" id="navplus" aria-label="${esc(t('add_button'))}">${li('plus', 26)}</button>`;
  root.querySelector('#navplus').onclick = openCapture;
  const y = changedRoute ? 0 : window.scrollY;
  switch (name) {
    case 'inicio': renderHome(view); break;
    case 'tareas': renderTasks(view); break;
    case 'tarea': renderTaskDetail(view, args[0]); break;
    case 'calendario': renderCalendar(view); break;
    case 'cita': renderApptDetail(view, args[0], args[1]); break;
    case 'avisos': renderNotices(view); break;
    case 'pedidos': renderRequests(view); break;
    case 'pedir': {
      let preset = {};
      try { preset = JSON.parse(sessionStorage.getItem('kairo.askPreset') || '{}'); sessionStorage.removeItem('kairo.askPreset'); } catch {}
      renderAsk(view, args[0], null, preset); break;
    }
    case 'pedido': renderEditRequest(view, args[0]); break;
    case 'menu': renderMenu(view); break;
    case 'salud': renderHealth(view); break;
    case 'vencimientos': renderExpiries(view); break;
    case 'super': renderShopping(view); break;
    case 'metas': renderMyGoals(view); break;
    case 'ordenar': renderAccessOrder(view); break;
    case 'viajes': renderTrips(view); break;
    case 'viaje': renderTrip(view, args[0]); break;
    case 'empezar': renderStart(view); break;
    case 'reorganizar': renderReorg(view, args[0]); break;
    case 'dividir': renderSplit(view, args[0]); break;
    case 'agregar': renderCapture(view); break;
    case 'ajustes': renderSettings(view); break;
    default: location.hash = '#/inicio'; return;
  }
  // 3.0.0: el + vive en la barra de abajo (abre la captura rápida, IA‑6)
  window.scrollTo(0, y);
}

let dataUnsub = null;
function joinedScreen(s) {
  startData(s);
  updateSession(s);
  if (!dataUnsub) {
    dataUnsub = onChange(() => { if (session.kind === 'active' && !view) appScreen(); });
    window.addEventListener('hashchange', () => { if (session.kind === 'active') appScreen(true); });
    refreshPush();
  }
  appScreen(true);
}

function noConfigScreen() {
  root.innerHTML = `<main class="screen center"><p class="note bad">${esc(t('web_no_config'))}</p></main>`;
}

// ---------- Qué pantalla toca ----------

function render() {
  if (!hasConfig()) return noConfigScreen();
  let skipped = false;
  try { skipped = sessionStorage.getItem(SKIP_KEY) === '1'; } catch {}
  if (isIOS && !isStandalone && !skipped) return installScreen();

  switch (session.kind) {
    case 'loading': return loadingScreen();
    case 'waiting': return waitingScreen(session);
    case 'disconnected': return disconnectedScreen(session);
    case 'active': return joinedScreen(session);
    default:
      if (view === 'join') return joinScreen();
      if (view === 'who' && invite) return whoScreen();
      return welcomeScreen();
  }
}

function onState(s) {
  const prev = session.kind;
  session = s;
  if (s.kind !== 'active' && prev === 'active') { stopData(); root.innerHTML = ''; }
  // Ya dentro: los cambios de miembros o familia no redibujan todo (los datos tienen su propia escucha).
  if (s.kind === 'active' && prev === 'active') { updateSession(s); return; }
  // No interrumpir a quien está escribiendo el código o su nombre.
  if (s.kind === 'welcome' && prev === 'welcome' && view) return;
  render();
}

function start() {
  follow(onState).catch(err => { console.error(err); onState({ kind: 'welcome' }); });
}

// ---------- Versión nueva ----------

function showUpdate(reg) {
  const bar = document.createElement('div');
  bar.className = 'note';
  bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));display:flex;align-items:center;justify-content:space-between;gap:12px;z-index:20';
  bar.innerHTML = `<span>${esc(t('web_update_ready'))}</span><button class="btn primary">${esc(t('web_update_now'))}</button>`;
  bar.querySelector('button').onclick = () => reg.waiting?.postMessage('skipWaiting');
  document.body.appendChild(bar);
}

async function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.register('sw.js');
  if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg);
  reg.addEventListener('updatefound', () => {
    const w = reg.installing;
    w?.addEventListener('statechange', () => {
      if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(reg);
    });
  });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!reloaded) { reloaded = true; location.reload(); }
  });
}

function devBadge() {
  if (!IS_DEV) return;
  const b = document.createElement('div');
  b.textContent = 'DEV';
  b.setAttribute('aria-hidden', 'true');
  b.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top) + 4px);left:50%;transform:translateX(-50%);z-index:30;background:#b3261e;color:#fff;font:700 11px/1 system-ui;letter-spacing:.08em;padding:4px 8px;border-radius:4px;pointer-events:none';
  document.body.appendChild(b);
}

async function boot() {
  applyTheme();
  await loadI18n();
  { const rt = document.getElementById('rotT'), rs = document.getElementById('rotS'); if (rt) rt.textContent = t('web_rotate_title'); if (rs) rs.textContent = t('web_rotate_text'); }
  devBadge();
  registerSW().catch(() => {});
  if (!hasConfig()) return render();
  try { if (sessionStorage.getItem('kairo.openJoin') === '1') { sessionStorage.removeItem('kairo.openJoin'); view = 'join'; } } catch {}
  render();
  const netChange = () => { if (['welcome', 'waiting', 'active'].includes(session.kind) && !view) render(); };
  window.addEventListener('online', netChange);
  window.addEventListener('offline', netChange);
  await firebase().catch(err => console.error('Firebase', err));
  start();
}

boot();

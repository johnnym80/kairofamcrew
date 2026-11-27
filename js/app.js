// Kairo Familia · versión web para iPhone (PWA).
// Entrega 1 (base): instalar, idioma, sin internet y conexión a Firebase.
import { loadI18n, t } from './i18n.js';
import { hasConfig, firebase } from './firebase.js';

const root = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isSafari = /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|GSA/.test(navigator.userAgent);
const SKIP_KEY = 'kairo.installSkipped';

const shareIcon = `<svg class="share-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>`;

function netBadge() {
  return navigator.onLine
    ? `<span class="sync"><i></i>${esc(t('web_online'))}</span>`
    : `<span class="sync off"><i></i>${esc(t('web_offline'))}</span>`;
}

// Pantalla para instalar en la pantalla de inicio (solo en iPhone fuera de la app instalada).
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
  root.querySelector('#skip').onclick = () => {
    try { sessionStorage.setItem(SKIP_KEY, '1'); } catch {}
    route();
  };
}

// LOG‑1 en la versión web: solo "Unirme a una familia" (los papás usan Android con Google).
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
  root.querySelector('#join').onclick = () => { location.hash = '#/unirme'; };
}

function joinScreen() {
  root.innerHTML = `
  <main class="screen">
    <div class="top"><button class="btn" id="back" aria-label="${esc(t('back'))}">←</button>${netBadge()}</div>
    <h1 class="title mt8">${esc(t('join_title'))}</h1>
    <p class="note mt16">${esc(t('web_next_delivery'))}</p>
  </main>`;
  root.querySelector('#back').onclick = () => history.back();
}

function noConfigScreen() {
  root.innerHTML = `<main class="screen center"><p class="note bad">${esc(t('web_no_config'))}</p></main>`;
}

function route() {
  if (!hasConfig()) return noConfigScreen();
  let skipped = false;
  try { skipped = sessionStorage.getItem(SKIP_KEY) === '1'; } catch {}
  if (isIOS && !isStandalone && !skipped) return installScreen();
  if (location.hash === '#/unirme') return joinScreen();
  return welcomeScreen();
}

// Aviso cuando hay versión nueva del service worker.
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

async function start() {
  await loadI18n();
  route();
  window.addEventListener('hashchange', route);
  window.addEventListener('online', route);
  window.addEventListener('offline', route);
  registerSW().catch(() => {});
  if (hasConfig()) firebase().catch(err => console.error('Firebase', err));
}

start();

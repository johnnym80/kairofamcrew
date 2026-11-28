// Ajustes del hijo: perfil y foto, avisos (y activar push en el iPhone), recordatorios, Enfoque, tema e idioma.
import { t, tp, esc, ic, avatar, toast } from '../ui.js';
import { state } from '../data.js';
import { firebase } from '../firebase.js';
import { setLang, currentLang } from '../i18n.js';
import { enablePush, pushPermission, pushSupported, hasVapid } from '../push.js';

// 28 nov: la misma versión que Android (build.gradle.kts). Se sube junto con cada entrega.
export const APP_VERSION = '2.2.0';

// Tipos de aviso de un hijo (NoticeKind.forKids + recordatorio de los papás).
const KID_KINDS = ['assigned', 'appt', 'trip', 'answer', 'help', 'goal'];
const THEME_KEY = 'kairo.theme';

export function applyTheme() {
  let v = 'system'; try { v = localStorage.getItem(THEME_KEY) || 'system'; } catch {}
  if (v === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', v);
}

let prefs = null, unsub = null;
export function stopSettings() { unsub?.(); unsub = null; }

export async function renderSettings(root) {
  const me = state.me;
  const draw = () => {
    const off = new Set(prefs?.off || []);
    const quietOn = prefs?.quietOn ?? true;
    const style = prefs?.reminderStyle || 'standard';
    const enf = state.enfoque;
    let theme = 'system'; try { theme = localStorage.getItem(THEME_KEY) || 'system'; } catch {}
    let langSaved = ''; try { langSaved = localStorage.getItem('kairo.lang') || ''; } catch {}
    const perm = pushPermission();
    const isIOS = /iPhone|iPad/.test(navigator.userAgent);
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const pushRow = !pushSupported()
      ? `<p class="note">${esc(isIOS && !standalone ? t('web_push_install_first') : t('web_push_unsupported'))}</p>`
      : perm === 'granted' ? `<p class="sync"><i></i>${esc(t('web_push_on'))}</p>`
      : perm === 'denied' ? `<p class="note bad">${esc(t('web_push_denied'))}</p>`
      : `<button class="btn primary block" id="push" ${hasVapid() ? '' : 'disabled'}>${ic('bell', 18)} ${esc(t('web_push_enable'))}</button>`;
    root.innerHTML = `<main class="screen app">
      <div class="top"><a class="back" href="#/inicio" aria-label="${esc(t('back'))}">←</a><h1 class="title" style="flex:1">${esc(t('settings_title'))}</h1></div>

      <div class="card prof mt16">${avatar(me, 64)}<div class="n"><b>${esc(me.name)}</b><small>${esc(t('profile_member_sub'))}</small>
        <label class="btn tonal sm mt8">${esc(t('profile_change_photo'))}<input type="file" accept="image/*" id="photo" hidden></label></div></div>
      <p class="foot">${esc(t('profile_kid_note'))}</p>

      <div class="lbl">${esc(t('notif_title'))}</div>
      <div class="card">${pushRow}</div>
      <div class="card list mt8">${KID_KINDS.map(k => `<label class="switch-row"><span><b>${esc(t('nk_' + k))}</b><small>${esc(t('nk_' + k + '_sub'))}</small></span><input type="checkbox" data-kind="${k}" ${off.has(k) ? '' : 'checked'}></label>`).join('')}</div>
      <div class="card list mt8">
        <label class="switch-row"><span><b>${esc(t('notif_quiet_toggle'))}</b><small>${esc(t('notif_quiet_sub'))}</small></span><input type="checkbox" id="quiet" ${quietOn ? 'checked' : ''}></label>
        <div class="two" ${quietOn ? '' : 'hidden'} id="quietTimes">
          <label class="flabel">${esc(t('notif_quiet_from'))}<input class="field" type="time" id="qf" value="${esc(prefs?.quietFrom || '22:00')}"></label>
          <label class="flabel">${esc(t('notif_quiet_to'))}<input class="field" type="time" id="qt" value="${esc(prefs?.quietTo || '06:00')}"></label>
        </div>
      </div>
      <p class="foot">${esc(t('notif_note'))}</p>

      <div class="lbl">${esc(t('settings_reminders'))}</div>
      <div class="card list">${['standard', 'at_time', 'day_before'].map(v => `<label class="switch-row"><span><b>${esc(t('rem_style_' + v))}</b><small>${esc(t('rem_style_' + v + '_sub'))}</small></span><input type="radio" name="rem" value="${v}" ${style === v ? 'checked' : ''}></label>`).join('')}</div>

      <div class="lbl">${esc(t('enfoque_title'))}</div>
      <div class="card list">
        <label class="switch-row"><span><b>${esc(t('enfoque_toggle'))}</b><small>${esc(t('enfoque_toggle_sub'))}</small></span><input type="checkbox" id="enf" ${enf.enabled ? 'checked' : ''}></label>
        ${enf.enabled ? `<div class="switch-row"><span><b>${esc(t('enfoque_per_day'))}</b><small>${esc(t('enfoque_per_day_sub'))}</small></span>
          <span class="stepper"><button id="pm" aria-label="−">−</button><b>${enf.prioritiesPerDay || 3}</b><button id="pp" aria-label="+">+</button></span></div>` : ''}
      </div>
      <p class="foot">${esc(t('enfoque_privacy'))}</p>

      <div class="lbl">${esc(t('settings_general'))}</div>
      <div class="card list">
        <div class="switch-row"><span><b>${esc(t('settings_theme'))}</b></span>
          <select class="field sm" id="theme">${['system', 'light', 'dark'].map(v => `<option value="${v}" ${theme === v ? 'selected' : ''}>${esc(t('theme_' + v))}</option>`).join('')}</select></div>
        <div class="switch-row"><span><b>${esc(t('settings_language'))}</b></span>
          <select class="field sm" id="lang"><option value="">${esc(t('lang_system'))}</option>${[['es', 'Español'], ['en', 'English'], ['de', 'Deutsch'], ['zh', '中文']].map(([v, n]) => `<option value="${v}" ${langSaved === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      </div>
      <p class="foot">${esc(t('settings_sync_sub'))}</p>
      <p class="foot">${esc(t('settings_credits', APP_VERSION))} · web</p>
    </main>`;

    const save = fields => firebase().then(({ db, fs }) => fs.setDoc(fs.doc(db, 'families', state.fid, 'members', me.id, 'private', 'notifs'),
      { ...fields, updatedAt: fs.serverTimestamp() }, { merge: true })).catch(() => toast(t('error_generic')));
    root.querySelectorAll('[data-kind]').forEach(c => c.onchange = () => {
      const now = new Set(prefs?.off || []);
      c.checked ? now.delete(c.dataset.kind) : now.add(c.dataset.kind);
      save({ off: [...now] });
    });
    root.querySelectorAll('input[name=rem]').forEach(r => r.onchange = () => save({ reminderStyle: r.value }));
    root.querySelector('#quiet').onchange = e => { save({ quietOn: e.target.checked }); root.querySelector('#quietTimes').hidden = !e.target.checked; };
    root.querySelector('#qf').onchange = e => save({ quietFrom: e.target.value });
    root.querySelector('#qt').onchange = e => save({ quietTo: e.target.value });
    const enfSave = f => firebase().then(({ db, fs }) => fs.setDoc(fs.doc(db, 'families', state.fid, 'members', me.id, 'private', 'enfoque'), { ...f, updatedAt: fs.serverTimestamp() }, { merge: true })).catch(() => toast(t('error_generic')));
    root.querySelector('#enf').onchange = e => enfSave({ enabled: e.target.checked, prioritiesPerDay: enf.prioritiesPerDay || 3 });
    root.querySelector('#pm')?.addEventListener('click', () => enfSave({ prioritiesPerDay: Math.max(1, (enf.prioritiesPerDay || 3) - 1) }));
    root.querySelector('#pp')?.addEventListener('click', () => enfSave({ prioritiesPerDay: Math.min(5, (enf.prioritiesPerDay || 3) + 1) }));
    root.querySelector('#theme').onchange = e => { try { localStorage.setItem(THEME_KEY, e.target.value); } catch {} applyTheme(); };
    root.querySelector('#lang').onchange = async e => { await setLang(e.target.value || null); draw(); };
    root.querySelector('#push')?.addEventListener('click', async e => {
      e.target.disabled = true;
      try {
        const r = await enablePush();
        if (r !== 'granted') toast(t(r === 'denied' ? 'web_push_denied' : r === 'default' ? 'web_push_blocked' : 'web_push_unsupported'), 6000);
      } catch (err) { console.error('push', err); toast(t('error_generic')); }
      draw();
    });
    root.querySelector('#photo').onchange = e => uploadPhoto(e.target.files?.[0]);
  };
  draw();
  if (!unsub) {
    const { db, fs } = await firebase();
    unsub = fs.onSnapshot(fs.doc(db, 'families', state.fid, 'members', me.id, 'private', 'notifs'), s => {
      prefs = s.exists() ? s.data() : {};
      if (location.hash === '#/ajustes') draw();
    }, () => {});
  }
}

/** Foto de perfil: se achica en el teléfono y se sube como la de Android. */
async function uploadPhoto(file) {
  if (!file) return;
  toast(t('profile_uploading'));
  try {
    const img = await createImageBitmap(file);
    const size = 512, s = Math.min(img.width, img.height);
    const c = document.createElement('canvas'); c.width = c.height = size;
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
    const { app, db, fs } = await firebase();
    const st = await import(`${(await import('../firebase.js')).SDK}/firebase-storage.js`);
    const ref = st.ref(st.getStorage(app), `families/${state.fid}/members/${state.me.id}/avatar.jpg`);
    await st.uploadBytes(ref, blob, { contentType: 'image/jpeg' });
    const url = await st.getDownloadURL(ref);
    await fs.updateDoc(fs.doc(db, 'families', state.fid, 'members', state.me.id), { photoUrl: url });
  } catch (err) { console.error('photo', err); toast(t('error_generic')); }
}

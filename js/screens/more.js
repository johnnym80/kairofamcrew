// Menú (MEN‑4), Súper, Mi salud (SAL‑9), Mis documentos (VEN‑4), Metas, Ordenar accesos y Viajes (VIA‑1, VIA‑2, VIA‑4) del hijo.
import { noteCard, fillPhotos } from '../notes.js';
import { t, tp, esc, ic, avatar, fmtDate, fmtTime, timeParts, today, addDays, weekStart, daysBetween, nameOf, toast, sheet } from '../ui.js';
import { state } from '../data.js';
import { firebase, storage } from '../firebase.js';
import { nextAppts, activeGoal, goalProgress } from '../logic.js';
import { saveAccessOrder } from '../data.js';
import { KID_ACCESS, ACCESS_LOOK, accessOrder } from './home.js';

const back = (href = '#/inicio') => `<a class="back" href="${href}" aria-label="${esc(t('back'))}">←</a>`;

// Escuchas que solo viven mientras la pantalla está abierta.
let screenUnsubs = [];
export function stopScreen() { screenUnsubs.forEach(u => { try { u(); } catch {} }); screenUnsubs = []; }
async function listen(build, cb) {
  const { db, fs } = await firebase();
  screenUnsubs.push(fs.onSnapshot(build(db, fs), cb, () => cb(null)));
}

// ---------- Menú de la semana (MEN‑4) ----------

let menuWeek = null;
// 3.0.3 · Recetas en el idioma de la app (las traduce el servidor al guardarlas)
const appLang = () => (document.documentElement.lang || 'es').slice(0, 2);
function recipeIn(r, original = false) {
  const l = appLang();
  const tr = !original && r.lang && r.lang !== l ? r.tr?.[l] : null;
  const ings = (r.ingredients || []).map((i, k) => ({ ...i, ...(tr?.ingredients?.[k] || {}) }));
  return { title: tr?.title || r.title || '', ingredients: ings, steps: tr?.steps?.length ? tr.steps : (r.steps || []), translated: !!tr };
}
const mealRecipeIds = m => [...new Set([m?.recipeId, ...(m?.recipeIds || [])].filter(Boolean))];
/** El título de la comida traducido si es el de sus recetas («Seco de pollo + Arroz»). */
function mealTitle(m) {
  const rs = mealRecipeIds(m).map(id => state.recipes[id]).filter(Boolean);
  if (!rs.length || rs.length !== mealRecipeIds(m).length) return m?.title || '';
  return m.title === rs.map(r => r.title).join(' + ') ? rs.map(r => recipeIn(r).title).join(' + ') : m.title;
}
function openRecipe(ids, start) {
  let cur = start, original = false;
  const draw = () => {
    const r = state.recipes[cur]; if (!r) return '';
    const v = recipeIn(r, original);
    const can = !!(r.lang && r.lang !== appLang() && r.tr?.[appLang()]);
    return `${ids.length > 1 ? `<div class="chips wrap mt8">${ids.filter(id => state.recipes[id]).map(id => `<button data-r="${esc(id)}" class="${id === cur ? 'on' : ''}">${esc(recipeIn(state.recipes[id]).title)}</button>`).join('')}</div>` : ''}
      <h2 class="nt-h">${esc(v.title)}</h2>
      ${r.minutes ? `<small class="muted">${esc(t('menu_minutes'))}: ${esc(String(r.minutes))}</small>` : ''}
      ${can ? `<button class="linkbtn" id="orig">${esc(t(original ? 'recipe_see_translation' : 'recipe_see_original'))}</button>` : (r.lang && r.lang !== appLang() ? `<small class="muted">${esc(t('recipe_translating'))}</small>` : '')}
      <div class="lbl">${esc(t('menu_ingredients_title'))}</div>
      <div class="card list">${v.ingredients.map(i => `<div class="row2"><span class="info"><span class="t">${esc(i.name)}</span>${i.qty ? `<small>${esc(i.qty)}</small>` : ''}</span></div>`).join('')}</div>
      ${v.steps.length ? `<div class="lbl">${esc(t('menu_steps'))}</div><div class="card notes">${v.steps.map((x, k) => `<p>${k + 1}. ${esc(x)}</p>`).join('')}</div>` : ''}
      ${v.translated ? `<p class="foot" style="text-align:left">${esc(t('recipe_translated_note'))}</p>` : ''}`;
  };
  const { el } = sheet(`<div class="rec-body">${draw()}</div>`);
  const host = el.querySelector('.rec-body');
  const paint = () => { host.innerHTML = draw(); wire(); };
  const wire = () => {
    host.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { cur = b.dataset.r; original = false; paint(); });
    const o = host.querySelector('#orig'); if (o) o.onclick = () => { original = !original; paint(); };
  };
  wire();
}

export function renderMenu(root) {
  menuWeek ||= weekStart();
  const days = [...Array(7)].map((_, i) => addDays(menuWeek, i));
  const mine = state.requests.filter(r => r.kind === 'meal' && r.status !== 'cancelled');
  const rows = days.map(d => {
    const meals = state.menu[d]?.meals || {};
    const dinner = meals.dinner;
    const other = ['breakfast', 'lunch'].filter(k => meals[k]).map(k => meals[k]);
    const req = mine.find(r => r.date === d && (r.status === 'waiting' || r.status === 'declined'));
    let title = dinner ? mealTitle(dinner) : '', sub = '';
    let tag = '';
    if (dinner) {
      if (dinner.requestBy === state.me.id) { sub = t('menu_your_request'); tag = '<span class="pl ok">✓</span>'; }
      else if (dinner.cookId) sub = `${t('menu_today_cooks')} ${nameOf(state.members, dinner.cookId)}`;
      if (dinner.note) sub = [sub, dinner.note].filter(Boolean).join(' · ');
    } else if (req) {
      title = req.title; sub = t('menu_your_request_waiting'); tag = `<span class="pl wait">${esc(t('menu_waiting_tag'))}</span>`;
    }
    const rids = mealRecipeIds(dinner).filter(id => state.recipes[id]);
    return `<div class="mday ${d === today() ? 'today' : ''}"${rids.length ? ` data-meal="${esc(rids.join(','))}" role="button" tabindex="0"` : ''}><div class="dd"><small>${esc(fmtDate(d, { weekday: 'short' }).replace('.', ''))}</small><b>${Number(d.slice(8))}</b></div>
      <div class="n">${other.map(m => `<small class="muted">${esc(mealTitle(m))}</small>`).join('')}<span class="tt">${esc(title || '—')}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</div>${tag}</div>`;
  }).join('');
  const range = `${fmtDate(days[0], { day: 'numeric' })} – ${fmtDate(days[6], { day: 'numeric', month: 'long' })}`;
  root.innerHTML = `<main class="screen app">
    <div class="top">${back()}<h1 class="title" style="flex:1">${esc(t('menu_week_title'))}</h1></div>
    <div class="weeknav"><button id="prev" aria-label="‹">‹</button><b>${esc(range)}</b><button id="next" aria-label="›">›</button></div>
    <div class="card list">${rows}</div>
    <a class="btn tonal block mt16" href="#/pedir/comida">${esc(t('menu_ask_meal'))}</a>
    <p class="foot">${esc(t('menu_kid_note'))}</p>
  </main>`;
  root.querySelectorAll('[data-meal]').forEach(x => x.onclick = () => { const ids = x.dataset.meal.split(','); openRecipe(ids, ids[0]); });
  root.querySelector('#prev').onclick = () => { menuWeek = addDays(menuWeek, -7); renderMenu(root); };
  root.querySelector('#next').onclick = () => { menuWeek = addDays(menuWeek, 7); renderMenu(root); };
}

// ---------- Mi salud (SAL‑9) ----------

let health = null;
export function renderHealth(root) {
  const me = state.me.id;
  const draw = () => {
    const h = health || {};
    const d = today();
    const meds = (h.meds || []).filter(m => !m.stopped && m.start <= d && (!m.end || m.end >= d));
    const doses = h.doses || [];
    const medRows = meds.flatMap(m => (m.asNeeded ? [] : (m.times || [])).map(time => ({ m, time }))).sort((a, b) => a.time.localeCompare(b.time)).map(({ m, time }) => {
      const given = doses.find(x => x.medId === m.id && x.date === d && x.time === time);
      const [hh, ap] = timeParts(time);
      const by = given ? state.members.find(x => x.id === given.givenBy) : null;
      return `<div class="appt"><div class="time"><b>${esc(hh)}</b><small>${esc(ap)}</small></div><div class="info"><div class="t">${esc(m.name)}</div>
        <div class="s">${esc(given ? t('health_mine_given', by?.name || '') : t('health_mine_pending'))}</div></div>${given ? '<span class="pl ok">✓</span>' : ''}</div>`;
    }).join('');
    const card = h.card || {};
    const allergies = card.allergies || [];
    const contacts = card.contacts || [];
    const next = nextAppts(state.appts.filter(a => a.type === 'doctor' || a.health), me, 120, 1)[0];
    root.innerHTML = `<main class="screen app">
      <div class="top">${back()}<h1 class="title" style="flex:1">${esc(t('access_my_health'))}</h1></div>
      <p class="sub">${esc(t('health_mine_sub'))}</p>
      ${!health ? '<div class="spin center-spin"></div>' : `
      ${medRows ? `<div class="lbl">${esc(t('health_mine_meds'))}</div><div class="card list">${medRows}</div>` : ''}
      ${allergies.length || contacts.length || card.bloodType ? `<div class="lbl">${esc(t('health_mine_if'))}</div><div class="card">
        ${allergies.length ? `<small class="muted">${esc(t('health_mine_allergic'))}</small><div class="tags">${allergies.map(a => `<span class="tag ${a.severe ? 'bad' : ''}">${esc(a.name)}</span>`).join('')}</div>` : ''}
        ${card.bloodType ? `<p class="mt8"><small class="muted">${esc(t('health_blood'))}</small> <b>${esc(card.bloodType)}</b></p>` : ''}
        ${contacts.map(c => { const m = c.memberId && state.members.find(x => x.id === c.memberId); return `<div class="who mt8">${m ? avatar(m, 30) : `<span class="av" style="background:#5b6b6b">${esc((c.name || '?')[0])}</span>`}<div class="n">${esc(c.name)}<small>${esc(c.relation || t('health_emergency_contact'))}</small></div>${c.phone ? `<a class="btn tonal sm" href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">${esc(t('home_call'))}</a>` : ''}</div>`; }).join('')}
      </div>` : ''}
      ${next ? `<div class="lbl">${esc(t('health_mine_next'))}</div><a class="card row2" href="#/cita/${esc(next.id)}/${esc(next.on)}"><span class="info"><span class="t">${esc(next.title)}</span><small>${esc(fmtDate(next.on, { weekday: 'short', day: 'numeric', month: 'short' }))}, ${esc(fmtTime(next.time))}</small></span></a>` : ''}
      ${!medRows && !allergies.length && !contacts.length && !next ? `<p class="empty mt24">${esc(t('web_health_empty'))}</p>` : ''}
      ${(() => { const ns = state.apptNotes.filter(n => n.linkKind === 'health' && (n.forWho || []).includes(me)).sort((x, y) => y.date.localeCompare(x.date)).slice(0, 10);
        return ns.length ? `<div class="lbl">${esc(t('note_from_appts'))}</div>${ns.map(n => noteCard(n, true)).join('')}` : ''; })()}
      <p class="foot">${esc(t('web_health_kid_note'))}</p>`}
    </main>`;
    fillPhotos(root);
  };
  health = null;
  draw();
  const parts = { card: null, meds: null, doses: null };
  const upd = () => { if (parts.card !== null && parts.meds !== null && parts.doses !== null) { health = { ...parts }; draw(); } };
  listen((db, fs) => fs.doc(db, 'families', state.fid, 'health', me), s => { parts.card = s?.exists() ? s.data() : {}; upd(); });
  listen((db, fs) => fs.query(fs.collection(db, 'families', state.fid, 'meds'), fs.where('memberId', '==', me)), s => { parts.meds = s ? s.docs.map(x => ({ id: x.id, ...x.data() })) : []; upd(); });
  listen((db, fs) => fs.query(fs.collection(db, 'families', state.fid, 'doses'), fs.where('memberId', '==', me)), s => { parts.doses = s ? s.docs.map(x => x.data()) : []; upd(); });
}

// ---------- Mis vencimientos (VEN‑4) ----------
// 28 nov: tocar un documento con 📎 muestra sus fotos y su PDF.
// Guardar fotos (las elegidas, como fotos), Descargar como PDF (las elegidas juntas en un PDF carta)
// y el PDF que subieron los papás aparte. Nunca se juntan fotos con PDF. Todo se arma en el teléfono.

const docCache = new Map(); // path → { url, blob, w, h }
let jsPdfLoad = null;
function loadJsPdf() {
  jsPdfLoad ||= new Promise((ok, bad) => {
    if (window.jspdf) return ok(window.jspdf);
    const el = document.createElement('script');
    el.src = 'vendor/jspdf.umd.min.js';
    el.onload = () => ok(window.jspdf);
    el.onerror = () => { jsPdfLoad = null; bad(new Error('jspdf')); };
    document.head.appendChild(el);
  });
  return jsPdfLoad;
}
async function docUrl(path) {
  const c = docCache.get(path) || {};
  if (c.url) return c.url;
  const { st, storage: sto } = await storage();
  c.url = await st.getDownloadURL(st.ref(sto, path));
  docCache.set(path, c);
  return c.url;
}
/** Baja el archivo a la memoria (y el tamaño si es foto) para poder compartir sin esperar al tocar. */
function docBlob(path, isImage) {
  const c = docCache.get(path) || {};
  docCache.set(path, c);
  c.load ||= (async () => {
    const { st, storage: sto } = await storage();
    c.blob = await st.getBlob(st.ref(sto, path));
    if (isImage) {
      c.bytes = new Uint8Array(await c.blob.arrayBuffer());
      const u = URL.createObjectURL(c.blob);
      await new Promise(res => { const im = new Image(); im.onload = () => { c.w = im.naturalWidth; c.h = im.naturalHeight; res(); }; im.onerror = res; im.src = u; });
      URL.revokeObjectURL(u);
    }
    return c;
  })().catch(err => { c.load = null; c.blob = null; throw err; });
  return c.load;
}
const safeName = s => (String(s || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Kairo').slice(0, 40);
const sizeText = n => n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

/** Comparte (iPhone: Guardar imagen / Guardar en Archivos) o, si no se puede, descarga. */
async function shareOrDownload(files) {
  if (navigator.canShare && navigator.canShare({ files })) {
    try { await navigator.share({ files }); } catch (e) { if (e?.name !== 'AbortError') throw e; }
    return;
  }
  for (const f of files) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f); a.download = f.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
}

function photosToPdf(items) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const W = 612, H = 792, M = 36;
  items.forEach((c, i) => {
    if (i > 0) doc.addPage('letter');
    const w = c.w || 1, h = c.h || 1;
    const sc = Math.min((W - 2 * M) / w, (H - 2 * M) / h);
    const dw = w * sc, dh = h * sc;
    doc.addImage(c.bytes, 'JPEG', (W - dw) / 2, (H - dh) / 2, dw, dh, undefined, 'FAST');
  });
  return doc.output('blob');
}

function docFilesHtml(e, sel) {
  const photos = (e.files || []).filter(f => f.type !== 'pdf');
  const pdf = (e.files || []).find(f => f.type === 'pdf');
  const n = photos.filter(f => sel.has(f.id)).length;
  const all = n === photos.length;
  return `<div class="docfiles">
    ${photos.length ? `
      <div class="thumbs">${photos.map(f => `<div class="th" data-view="${esc(f.path)}"><img data-src="${esc(f.path)}" alt="">
        <button class="pick ${sel.has(f.id) ? 'on' : ''}" data-pick="${esc(f.id)}" aria-label="${esc(t('exp_select_all'))}">${sel.has(f.id) ? '✓' : ''}</button></div>`).join('')}</div>
      <div class="selrow"><small>${esc(t('exp_select_hint'))}</small><button class="btn text sm" data-all="${all ? 0 : 1}">${esc(t(all ? 'exp_select_none' : 'exp_select_all'))}</button></div>
      <button class="btn primary block" data-act="photos" ${n ? '' : 'disabled'}>${esc(t('exp_save_photos', n))}</button>
      <button class="btn tonal block mt8" data-act="pdf" ${n ? '' : 'disabled'}>${esc(t('exp_save_as_pdf', n))}</button>` : ''}
    ${pdf ? `<div class="row2 pdfrow">${ic('page', 24)}<span class="info"><span class="t">${esc(pdf.name || e.title + '.pdf')}</span>${pdf.size ? `<small>${esc(sizeText(pdf.size))}</small>` : ''}</span>
      <button class="btn sm tonal" data-act="openpdf">${esc(t('exp_open'))}</button><button class="btn sm primary" data-act="dlpdf">${esc(t('exp_download'))}</button></div>` : ''}
  </div>`;
}

export function renderExpiries(root) {
  let list = null;
  let open = null;
  const sel = new Map(); // id del documento → Set de fotos elegidas
  const draw = () => {
    root.innerHTML = `<main class="screen app">
      <div class="top">${back()}<h1 class="title" style="flex:1">${esc(t('access_my_expiries'))}</h1></div>
      <p class="sub">${esc(t('exp_mine_sub'))}</p>
      ${list === null ? '<div class="spin center-spin"></div>' : !list.length ? `<p class="empty mt24">${esc(t('exp_mine_empty'))}</p>` : `
      <div class="card list mt16">${list.map(e => {
        const days = daysBetween(today(), e.date);
        const renews = e.renewBy ? nameOf(state.members, e.renewBy) : '';
        const nf = (e.files || []).length;
        const sub = [fmtDate(e.date, { day: 'numeric', month: 'short', year: days > 300 ? 'numeric' : undefined }), renews ? t('web_renews', renews) : '', nf ? `📎 ${nf}` : ''].filter(Boolean).join(' · ');
        const right = days < 0 ? `<span class="pl bad">${esc(t('web_expired'))}</span>` : days <= 60 ? `<span class="pl wait">${esc(tp('web_days_left', days))}</span>` : '';
        const head = `<span class="info"><span class="t">${esc(e.title)}</span><small>${esc(sub)}</small></span>${right}`;
        if (!nf) return `<div class="row2">${head}</div>`;
        if (!sel.has(e.id)) sel.set(e.id, new Set((e.files || []).filter(f => f.type !== 'pdf').map(f => f.id)));
        return `<div class="docitem"><button class="row2 tap" data-doc="${esc(e.id)}">${head}</button>${open === e.id ? docFilesHtml(e, sel.get(e.id)) : ''}</div>`;
      }).join('')}</div>`}
      <p class="foot">${esc(t('exp_mine_note'))}</p>
    </main>`;
    bind();
  };

  const bind = () => {
    root.querySelectorAll('[data-doc]').forEach(b => b.onclick = () => { open = open === b.dataset.doc ? null : b.dataset.doc; draw(); });
    const e = list?.find(x => x.id === open);
    if (!e) return;
    const box = root.querySelector('.docfiles');
    if (!box) return;
    const s = sel.get(e.id);
    const photos = (e.files || []).filter(f => f.type !== 'pdf');
    const pdf = (e.files || []).find(f => f.type === 'pdf');
    // Miniaturas y, de una vez, los archivos en memoria (el iPhone solo deja compartir justo al tocar)
    box.querySelectorAll('img[data-src]').forEach(async img => { try { img.src = await docUrl(img.dataset.src); } catch {} });
    photos.forEach(f => docBlob(f.path, true).catch(() => {}));
    if (pdf) docBlob(pdf.path, false).catch(() => {});
    if (photos.length) loadJsPdf().catch(() => {});

    box.querySelectorAll('[data-pick]').forEach(b => b.onclick = ev => {
      ev.stopPropagation();
      const id = b.dataset.pick;
      s.has(id) ? s.delete(id) : s.add(id);
      draw();
    });
    box.querySelector('[data-all]')?.addEventListener('click', ev => {
      photos.forEach(f => ev.currentTarget.dataset.all === '1' ? s.add(f.id) : s.delete(f.id));
      draw();
    });
    box.querySelectorAll('[data-view]').forEach(th => th.onclick = async () => {
      let url = '';
      try { url = await docUrl(th.dataset.view); } catch { return toast(t('exp_dl_error')); }
      const { close, el } = sheet(`<img class="docbig" src="${esc(url)}" alt="">`);
      el.querySelector('img').onclick = close;
    });

    const chosen = () => photos.filter(f => s.has(f.id)).map(f => docCache.get(f.path));
    const ready = items => items.length && items.every(c => c?.blob && c.bytes);
    const act = async (fn, btn) => {
      try { await fn(); }
      catch (err) { console.error(err); toast(t('exp_dl_error')); }
      finally { if (btn) btn.disabled = false; }
    };
    box.querySelectorAll('[data-act]').forEach(btn => btn.onclick = async () => {
      const kind = btn.dataset.act;
      if (kind === 'openpdf') {
        // Se abre en el visor del iPhone (no hace falta bajarlo antes)
        const w = window.open('', '_blank');
        try { const u = await docUrl(pdf.path); if (w) w.location = u; else location.href = u; } catch { w?.close(); toast(t('exp_dl_error')); }
        return;
      }
      btn.disabled = true;
      if (kind === 'dlpdf') {
        return act(async () => {
          const c = await docBlob(pdf.path, false);
          const name = safeName((pdf.name || e.title).replace(/\.pdf$/i, '')) + '.pdf';
          await shareOrDownload([new File([c.blob], name, { type: 'application/pdf' })]);
        }, btn);
      }
      let items = chosen();
      if (!ready(items)) {
        // Todavía bajando: se espera; en el iPhone puede pedir tocar otra vez
        await Promise.all(photos.filter(f => s.has(f.id)).map(f => docBlob(f.path, true))).catch(() => {});
        items = chosen();
        if (!ready(items)) { btn.disabled = false; return toast(t('exp_dl_error')); }
      }
      const base = safeName(e.title);
      if (kind === 'photos') {
        return act(() => shareOrDownload(items.map((c, i) => new File([c.blob], `${base}_${i + 1}.jpg`, { type: 'image/jpeg' }))), btn);
      }
      if (kind === 'pdf') {
        return act(async () => {
          if (!window.jspdf) await loadJsPdf();
          const blob = photosToPdf(items);
          await shareOrDownload([new File([blob], `${base}.pdf`, { type: 'application/pdf' })]);
        }, btn);
      }
    });
  };

  draw();
  listen((db, fs) => fs.query(fs.collection(db, 'families', state.fid, 'expiries'), fs.where('memberId', '==', state.me.id)), s => {
    list = s ? s.docs.map(x => ({ id: x.id, ...x.data() })).filter(e => e.date && !e.archived).sort((a, b) => a.date.localeCompare(b.date)) : [];
    draw();
  });
}

// ---------- v2 · Súper: la lista de la familia (solo ver); lo que pide el hijo va con un pedido ----------

export function renderShopping(root) {
  const items = state.shopping || [];
  const pending = items.filter(i => !i.done).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const done = items.filter(i => i.done);
  // 3.0.1 · «Se necesita ya» va arriba
  const urgent = pending.filter(i => i.urgent);
  const rest = pending.filter(i => !i.urgent);
  const row = (i, isDone) => {
    const by = !isDone && i.addedBy ? nameOf(state.members, i.addedBy) : '';
    return `<div class="row2"><span class="ico">${isDone ? '✓' : '○'}</span><span class="info"><span class="t"${isDone ? ' style="text-decoration:line-through;opacity:.6"' : ''}>${esc(i.name)}</span>${by ? `<small>${esc(t('shop_added_by', by))}</small>` : ''}</span></div>`;
  };
  root.innerHTML = `<main class="screen app">
    <div class="top">${back()}<h1 class="title" style="flex:1">${esc(t('shop_title'))}</h1></div>
    <a class="btn tonal block mt8" href="#/pedir/super">${esc(t('kid_ask_super'))}</a>
    ${!items.length ? `<p class="empty mt24">${esc(t('shop_empty'))}</p>` : ''}
    ${urgent.length ? `<section class="card list mt16 urg-card"><div class="urg-head"><span class="urg-ico sm"><svg class="li" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg></span><b>${esc(t('shop_urgent_section', urgent.length))}</b><small>${esc(t('shop_urgent_running'))}</small></div>${urgent.map(i => row(i, false)).join('')}</section>` : ''}
    ${rest.length ? `<div class="card list mt16">${rest.map(i => row(i, false)).join('')}</div>` : ''}
    ${done.length ? `<div class="lbl">${esc(t('shop_bought', done.length))}</div><div class="card list">${done.map(i => row(i, true)).join('')}</div>` : ''}
  </main>`;
}

// ---------- v2 · Mis metas (solo ver) ----------

export function renderMyGoals(root) {
  const g = activeGoal(state.goals, state.me.id);
  const past = state.goals.filter(x => x.memberId === state.me.id && x.status === 'approved').slice(0, 10);
  let card = `<p class="empty mt24">${esc(t('goals_mine_none'))}</p>`;
  if (g) {
    const target = g.target || 100;
    const p = Math.min(goalProgress(g, state.me), target);
    const reached = g.status === 'reached' || p >= target;
    card = `<div class="goal card mt8"><b>${ic(g.icon || 'gift', 20)} ${esc(g.title)}</b>
      <small>${esc(reached ? t('kid_goal_reached') : t('kid_goal_progress', p, target, target - p))}</small>
      <div class="prog"><i style="width:${Math.round(100 * p / target)}%"></i></div></div>`;
  }
  root.innerHTML = `<main class="screen app">
    <div class="top">${back()}<h1 class="title" style="flex:1">${esc(t('goals_mine'))}</h1></div>
    <p class="sub">${esc(t('goals_mine_sub'))}</p>
    ${card}
    ${past.length ? `<div class="lbl">${esc(t('goals_mine_past'))}</div><div class="card list">${past.map(x =>
      `<div class="row2"><span class="ico">${ic(x.icon || 'star', 20)}</span><span class="info"><span class="t">${esc(x.title)}</span></span><span class="pl ok">✓</span></div>`).join('')}</div>` : ''}
  </main>`;
}

// ---------- v2 · Ordenar accesos (se guarda en private/home, el mismo orden que en Android) ----------

export function renderAccessOrder(root) {
  const order = accessOrder();
  const custom = (state.accessOrder || []).length > 0;
  root.innerHTML = `<main class="screen app">
    <div class="top">${back()}<h1 class="title" style="flex:1">${esc(t('access_order_title'))}</h1></div>
    <p class="sub">${esc(t('access_order_sub'))}</p>
    <div class="card list mt8">${order.map((id, i) => {
      const a = ACCESS_LOOK[id];
      return `<div class="row2"><span class="ico">${ic(a.icon, 22)}</span><span class="info"><span class="t">${esc(t(a.label))}</span></span>
        <button class="btn text sm" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="▲">▲</button>
        <button class="btn text sm" data-down="${i}" ${i === order.length - 1 ? 'disabled' : ''} aria-label="▼">▼</button></div>`;
    }).join('')}</div>
    ${custom ? `<button class="btn text block mt16" id="reset">${esc(t('access_order_reset'))}</button>` : ''}
  </main>`;
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    const list = [...order];
    [list[i], list[j]] = [list[j], list[i]];
    saveAccessOrder(list).catch(() => {});
    renderAccessOrder(root);
  };
  root.querySelectorAll('[data-up]').forEach(b => { b.onclick = () => move(Number(b.dataset.up), -1); });
  root.querySelectorAll('[data-down]').forEach(b => { b.onclick = () => move(Number(b.dataset.down), 1); });
  const r = root.querySelector('#reset');
  if (r) r.onclick = () => { saveAccessOrder([]).catch(() => {}); renderAccessOrder(root); };
}

// ---------- Viajes (VIA‑1, VIA‑2, VIA‑4) ----------

export function renderTrips(root) {
  const d = today();
  const me = state.me.id;
  const trips = state.trips.filter(x => !(x.people?.length) || x.people.includes(me));
  const coming = trips.filter(x => (x.end || x.start) >= d).sort((a, b) => a.start.localeCompare(b.start));
  const past = trips.filter(x => (x.end || x.start) < d).sort((a, b) => b.start.localeCompare(a.start)).slice(0, 6);
  const nextTrip = coming.find(x => x.kind !== 'outing');
  const outings = coming.filter(x => x !== nextTrip);
  const range = x => x.end && x.end !== x.start ? `${fmtDate(x.start, { day: 'numeric', month: 'short' })} – ${fmtDate(x.end, { day: 'numeric', month: 'short' })}` : `${fmtDate(x.start, { weekday: 'short', day: 'numeric', month: 'short' })}${x.time ? ' · ' + fmtTime(x.time) : ''}`;
  const people = x => (x.people || []).map(id => state.members.find(m => m.id === id)).filter(Boolean);
  const row = x => `<a class="row2" href="#/viaje/${esc(x.id)}"><span class="ico">${ic(x.icon || (x.kind === 'outing' ? 'pin' : 'plane'), 20)}</span><span class="info"><span class="t">${esc(x.title)}</span><small>${esc(range(x))}</small></span><span class="stack">${people(x).map(m => avatar(m, 20)).join('')}</span></a>`;
  root.innerHTML = `<main class="screen app">
    <div class="top"><h1 class="title">${esc(t('trips_title'))}</h1></div>
    ${nextTrip ? `<div class="lbl">${esc(t('trips_next'))}<span>${esc(t('trip_in_days', Math.max(0, daysBetween(d, nextTrip.start))))}</span></div>
      <a class="trip card" href="#/viaje/${esc(nextTrip.id)}"><b>${ic(nextTrip.icon || 'beach', 24)} ${esc(nextTrip.title)}</b><small>${esc(range(nextTrip))}</small><small>${esc(t('kid_trip_sub'))}</small></a>` : ''}
    ${outings.length ? `<div class="lbl">${esc(t('trips_outings'))}</div><div class="card list">${outings.map(row).join('')}</div>` : ''}
    ${past.length ? `<div class="lbl">${esc(t('trips_past'))}</div><div class="card list">${past.map(row).join('')}</div>` : ''}
    ${!trips.length ? `<p class="empty mt24">${esc(t('trips_empty'))}</p>` : ''}
  </main>`;
}

let tripTab = 'itin';
export function renderTrip(root, id) {
  const trip = state.trips.find(x => x.id === id);
  if (!trip) { root.innerHTML = `<main class="screen app" data-wait><div class="top">${back('#/viajes')}</div><div class="spin center-spin"></div></main>`; return; }
  let itin = null, packing = null;
  const me = state.me.id;
  const draw = () => {
    const days = [];
    for (let d = trip.start; d <= (trip.end || trip.start); d = addDays(d, 1)) days.push(d);
    let body;
    if (tripTab === 'itin') {
      body = itin === null ? '<div class="spin center-spin"></div>' : days.map((d, i) => {
        const items = itin.filter(x => x.date === d).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
        const label = trip.dayLabels?.[d];
        return `<div class="lbl">${esc(t('itin_day_n', i + 1, fmtDate(d, { weekday: 'long', day: 'numeric' })))}${label ? `<span>${esc(label)}</span>` : ''}</div>
          <div class="card list">${items.length ? items.map(x => {
            const [hh, ap] = x.time ? timeParts(x.time) : ['', ''];
            const ppl = (x.people || []).map(pid => state.members.find(m => m.id === pid)).filter(Boolean);
            return `<div class="appt"><div class="time"><b>${esc(hh)}</b><small>${esc(ap)}</small></div><div class="info"><div class="t">${ic(x.icon || 'pin', 16)} ${esc(x.title)}</div>
              ${x.detail || x.code ? `<div class="s">${esc(x.detail)}${x.code ? ` · <b>${esc(x.code)}</b>` : ''}</div>` : ''}${x.note ? `<div class="s">${esc(x.note)}</div>` : ''}
              ${ppl.length ? `<div class="s">${ppl.map(m => avatar(m, 18)).join('')}</div>` : ''}</div></div>`;
          }).join('') : `<p class="empty">—</p>`}</div>`;
      }).join('');
    } else {
      if (packing === null) body = '<div class="spin center-spin"></div>';
      else {
        const mineL = packing.filter(p => p.owner === me && (!p.carrier || p.carrier === me));
        const others = packing.filter(p => (p.owner === '' || p.owner === me) && p.carrier && p.carrier !== me);
        const iCarry = packing.filter(p => p.carrier === me && p.owner !== me);
        const sections = {};
        mineL.forEach(p => { (sections[p.section || ''] ||= []).push(p); });
        const item = p => `<button class="trow ${p.done ? 'done' : ''}" data-pack="${esc(p.id)}"><span class="chk ${p.done ? 'on' : ''}">${p.done ? '✓' : ''}</span><span class="n"><span class="tt">${esc(p.name)}</span></span>${(p.qty || 1) > 1 ? `<span class="pl mut">×${p.qty}</span>` : ''}</button>`;
        body = `<div class="lbl">${esc(t('pack_your_bag', state.me.name))}<span>${esc(t('pack_n_of', mineL.filter(p => p.done).length, mineL.length))}</span></div>
          ${Object.entries(sections).map(([s, list]) => `${s ? `<small class="sec">${esc(s)}</small>` : ''}<div class="card list">${list.map(item).join('')}</div>`).join('') || `<p class="empty">—</p>`}
          ${iCarry.length ? `<div class="lbl">${esc(t('web_you_carry'))}</div><div class="card list">${iCarry.map(item).join('')}</div>` : ''}
          ${others.length ? `<div class="lbl">${esc(t('pack_others'))}</div><div class="card list">${others.map(p => {
            const c = state.members.find(m => m.id === p.carrier);
            return `<div class="who">${c ? avatar(c, 26) : ''}<div class="n">${esc(p.name)}<small>${esc(c ? (p.owner === '' ? t('pack_carried_by', c.name) : t('web_carried_by', c.name)) : t('pack_for_all'))}</small></div></div>`;
          }).join('')}</div>` : ''}
          <button class="btn tonal block mt16" id="addPack">${esc(t('pack_add_mine'))}</button>`;
      }
    }
    root.innerHTML = `<main class="screen app">
      <div class="top">${back('#/viajes')}<span class="muted small">${esc(trip.start > today() ? t('trip_in_days', daysBetween(today(), trip.start)) : '')}</span></div>
      <h1 class="title">${ic(trip.icon || 'plane', 26)} ${esc(trip.title)}</h1>
      <div class="chips" role="tablist"><button data-k="itin" class="${tripTab === 'itin' ? 'on' : ''}">${esc(t('trip_tab_itinerary'))}</button>${trip.packing !== false ? `<button data-k="pack" class="${tripTab === 'pack' ? 'on' : ''}">${esc(t('trip_tab_packing'))}</button>` : ''}</div>
      ${body}
    </main>`;
    root.querySelectorAll('.chips button').forEach(b => b.onclick = () => { tripTab = b.dataset.k; draw(); });
    root.querySelectorAll('[data-pack]').forEach(b => b.onclick = async () => {
      const p = packing.find(x => x.id === b.dataset.pack);
      const { db, fs } = await firebase();
      fs.updateDoc(fs.doc(db, 'families', state.fid, 'trips', trip.id, 'packing', p.id), { done: !p.done }).catch(() => toast(t('error_generic')));
    });
    root.querySelector('#addPack')?.addEventListener('click', () => {
      const { el, close } = sheet(`<div class="sh-top"><button class="btn text" id="x">${esc(t('cancel'))}</button><b>${esc(t('pack_add_mine'))}</b><button class="btn text" id="ok">${esc(t('save'))}</button></div>
        <label class="flabel">${esc(t('web_what'))}<input class="field" id="name" maxlength="60"></label>
        <label class="flabel">${esc(t('web_how_many'))}<input class="field" id="qty" type="number" min="1" value="1"></label>`);
      el.querySelector('#x').onclick = close;
      el.querySelector('#ok').onclick = async () => {
        const name = el.querySelector('#name').value.trim();
        if (!name) return;
        const { db, fs } = await firebase();
        fs.setDoc(fs.doc(fs.collection(db, 'families', state.fid, 'trips', trip.id, 'packing')), {
          name, qty: Math.max(1, Number(el.querySelector('#qty').value) || 1), section: '', owner: me, carrier: me, done: false, addedBy: me,
        }).catch(() => toast(t('error_generic')));
        close();
      };
      setTimeout(() => el.querySelector('#name').focus(), 50);
    });
  };
  draw();
  listen((db, fs) => fs.collection(db, 'families', state.fid, 'trips', id, 'itinerary'), s => { itin = s ? s.docs.map(x => ({ id: x.id, ...x.data() })) : []; draw(); });
  listen((db, fs) => fs.collection(db, 'families', state.fid, 'trips', id, 'packing'), s => { packing = s ? s.docs.map(x => ({ id: x.id, ...x.data() })) : []; draw(); });
}

// 11 dic · Nota de una cita (igual que Android): lo que dijeron, fotos, a dónde va y la próxima cita.
// La escribe cualquiera de la cita. En el teléfono del hijo solo se vincula a Salud (o a ninguna parte).
import { firebase } from './firebase.js';
import { t, esc, fmtDate, sheet, toast, addDays } from './ui.js';
import { state, createAppointment } from './data.js';

const MAX_PHOTOS = 6;
const urlCache = new Map();

/** ¿Puede escribir la nota? Las personas de la cita (las que van y quien lleva) y los papás. */
export function canNote(a) {
  const me = state.me?.id;
  return state.me?.role === 'admin' || (a.forWho || []).includes(me) || (a.drivers || []).includes(me);
}

/** Achica una foto a 1600 px y la deja en JPEG. */
async function shrink(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
}

async function storage() {
  const { app } = await firebase();
  const st = await import(`${(await import('./firebase.js')).SDK}/firebase-storage.js`);
  return { st, s: st.getStorage(app) };
}

/** Guarda la nota y después sube las fotos (las reglas de las fotos leen la nota ya guardada). */
export async function saveNote(appt, on, { text, linkKind, next, blobs, existing }) {
  const { db, fs } = await firebase();
  const ref = existing ? fs.doc(db, 'families', state.fid, 'apptNotes', existing.id) : fs.doc(fs.collection(db, 'families', state.fid, 'apptNotes'));
  const base = {
    apptId: appt.id, apptTitle: appt.title || '', apptType: appt.type || '', date: on, text: text.trim(),
    linkKind: linkKind || null, linkId: null, forWho: appt.forWho || [], drivers: appt.drivers || [],
    createdBy: existing?.createdBy || state.me.id, cost: existing?.cost ?? null, nextDate: existing?.nextDate || next || null,
    files: existing?.files || [],
  };
  await fs.setDoc(ref, { ...base, ...(existing ? { updatedAt: fs.serverTimestamp() } : { createdAt: fs.serverTimestamp() }) }, { merge: true });
  if (next && !existing?.nextDate) {
    // La próxima cita, igual que esta (en el teléfono del hijo queda por confirmar)
    await createAppointment({
      title: appt.title, type: appt.type || 'doctor', day: next, time: appt.time || '09:00', durationMin: appt.durationMin || 60,
      place: appt.place || '', forWho: appt.forWho || [], drivers: appt.drivers || [], repeat: 'none', notifyFamily: true, notes: '', updatedBy: state.me.id,
    });
  }
  if (blobs.length) {
    const { st, s } = await storage();
    const files = [...base.files];
    for (const b of blobs) {
      const id = Math.random().toString(36).slice(2, 14);
      const path = `families/${state.fid}/apptNotes/${ref.id}/${id}.jpg`;
      try { await st.uploadBytes(st.ref(s, path), b, { contentType: 'image/jpeg' }); files.push({ id, path, type: 'image', name: '', size: b.size }); } catch (e) { console.error('foto', e); }
    }
    await fs.setDoc(ref, { files }, { merge: true });
  }
}

/** Pone las fotos (que piden permiso) en los <img data-path> de [root]. */
export async function fillPhotos(root) {
  const imgs = [...root.querySelectorAll('img[data-path]')];
  if (!imgs.length) return;
  const { st, s } = await storage();
  for (const img of imgs) {
    const p = img.dataset.path;
    try {
      if (!urlCache.has(p)) urlCache.set(p, await st.getDownloadURL(st.ref(s, p)));
      img.src = urlCache.get(p);
    } catch {}
  }
}

/** Una nota en tarjeta. [showAppt]: con el nombre de la cita arriba (en Mi salud). */
export function noteCard(n, showAppt = false) {
  const who = state.members.find(m => m.id === n.createdBy);
  const files = n.files || [];
  return `<div class="card note" data-note="${esc(n.id)}">
    <div class="nt-top">${showAppt ? `<b>${esc(n.apptTitle)}</b>` : ''}<small class="muted">${esc(fmtDate(n.date, { day: 'numeric', month: 'short' }))}${who ? ' · ' + esc(who.name) : ''}</small></div>
    ${n.text ? `<p>${esc(n.text).replace(/\n/g, '<br>')}</p>` : ''}
    ${files.length ? `<div class="nt-photos">${files.map(f => `<a href="#" class="nt-ph"><img data-path="${esc(f.path)}" alt=""></a>`).join('')}</div>` : ''}
    ${n.nextDate ? `<small class="nt-next">${esc(t('note_next_made', fmtDate(n.nextDate, { weekday: 'short', day: 'numeric', month: 'short' })))}</small>` : ''}
  </div>`;
}

/** La hoja para escribir (o cambiar) la nota. */
export function openNoteSheet(appt, on, existing = null) {
  const people = (appt.forWho || []).map(id => state.members.find(m => m.id === id)?.name).filter(Boolean).join(', ');
  const medical = appt.type === 'doctor' || /doctor|dentist|odont|pediatr|vacun|clinic|hospital|terapia|oculist|optomet|dermat|consulta|chequeo|cvs|walgreens/i.test(`${appt.title} ${appt.place || ''}`.normalize('NFD').replace(/\p{M}/gu, ''));
  let linkKind = existing ? existing.linkKind : (medical ? 'health' : null);
  let next = null;
  let blobs = [];
  const opts = [['note_next_none', null], ['note_next_2w', addDays(on, 14)], ['note_next_1m', addMonths(on, 1)], ['note_next_3m', addMonths(on, 3)], ['note_next_6m', addMonths(on, 6)], ['note_next_1y', addMonths(on, 12)]];
  const { el, close } = sheet(`
    <small class="muted"><b>${esc(appt.title)} · ${esc(fmtDate(on, { day: 'numeric', month: 'short' }))}</b></small>
    <h2 class="nt-h">${esc(t('note_title'))}</h2>
    <label class="flabel">${esc(t('note_text_label'))}<textarea class="field" id="txt" rows="4" maxlength="1500" placeholder="${esc(t('note_text_hint'))}">${esc(existing?.text || '')}</textarea></label>
    <div class="nt-photos" id="ph"></div>
    <label class="btn tonal block" style="cursor:pointer">${esc(t('note_photos'))}<input type="file" accept="image/*" multiple id="file" hidden></label>
    <div class="flabel mt8">${esc(t('note_where'))}</div>
    <div class="chips wrap" id="link">
      ${(appt.forWho || []).length ? `<button data-v="health" class="${linkKind === 'health' ? 'on' : ''}">${esc(t('note_link_health', people))}</button>` : ''}
      <button data-v="" class="${!linkKind ? 'on' : ''}">${esc(t('note_link_none'))}</button></div>
    <small class="muted">${esc(t('note_where_hint'))}</small>
    ${existing?.nextDate ? '' : `<div class="flabel mt8">${esc(t('note_next'))}</div>
    <div class="chips wrap" id="next">${opts.map(([k, d], i) => `<button data-v="${d || ''}" class="${i === 0 ? 'on' : ''}">${esc(t(k))}</button>`).join('')}
      <label class="chipdate">${esc(t('note_next_pick'))}<input type="date" id="pick" min="${esc(on)}"></label></div>`}
    <button class="btn primary block mt16" id="save">${esc(t('note_save'))}</button>`);
  const ph = el.querySelector('#ph');
  const drawPh = () => { ph.innerHTML = blobs.map((b, i) => `<span class="nt-ph"><img src="${URL.createObjectURL(b)}" alt=""><button data-i="${i}" aria-label="✕">✕</button></span>`).join('');
    ph.querySelectorAll('button[data-i]').forEach(x => x.onclick = () => { blobs.splice(Number(x.dataset.i), 1); drawPh(); }); };
  el.querySelector('#file').onchange = async e => {
    const room = MAX_PHOTOS - blobs.length - (existing?.files?.length || 0);
    for (const f of [...e.target.files].slice(0, Math.max(0, room))) { try { blobs.push(await shrink(f)); } catch {} }
    e.target.value = ''; drawPh();
  };
  el.querySelectorAll('#link button').forEach(b => b.onclick = () => { el.querySelectorAll('#link button').forEach(x => x.classList.remove('on')); b.classList.add('on'); linkKind = b.dataset.v || null; });
  el.querySelectorAll('#next button').forEach(b => b.onclick = () => { el.querySelectorAll('#next button').forEach(x => x.classList.remove('on')); b.classList.add('on'); next = b.dataset.v || null; });
  const pick = el.querySelector('#pick');
  if (pick) pick.onchange = () => { el.querySelectorAll('#next button').forEach(x => x.classList.remove('on')); next = pick.value || null; };
  el.querySelector('#save').onclick = async e => {
    const text = el.querySelector('#txt').value;
    if (!text.trim() && !blobs.length && !existing?.files?.length) return el.querySelector('#txt').focus();
    e.target.disabled = true;
    try { await saveNote(appt, on, { text, linkKind, next, blobs, existing }); close(); toast(t('note_save')); }
    catch (err) { console.error(err); e.target.disabled = false; toast(t('error_generic')); }
  };
}

function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + n, d));
  return dt.toISOString().slice(0, 10);
}

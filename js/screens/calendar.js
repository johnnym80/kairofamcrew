// Calendario del hijo (CAL‑1) y nueva cita por confirmar (CAL‑2, solo con "Puede crear citas").
import { t, esc, ic, avatar, fmtDate, fmtTime, timeParts, today, addDays, iso, parseDay, nameOf, sheet, toast } from '../ui.js';
import { state, createAppointment } from '../data.js';
import { apptsOn, occursOn, involves, isFor, slotsOf, effectiveSlot } from '../logic.js';
import { modeSwitch } from './home.js';
import { canNote, noteCard, openNoteSheet, fillPhotos } from '../notes.js';

let sel = null;
let month = null;
const VIEW_KEY = 'kairo.calView';
const getView = () => { try { return localStorage.getItem(VIEW_KEY) || 'family'; } catch { return 'family'; } };

function dayItems(d, view) {
  const me = state.me.id;
  const appts = apptsOn(state.appts, d).filter(a => view === 'family' || involves(a, me));
  const tasks = state.tasks.filter(x => !x.done && !x.droppedAt && x.day === d && (view === 'family' || isFor(x, me)));
  const trips = state.trips.filter(x => x.start && d >= x.start && d <= (x.end || x.start) && (view === 'family' || !(x.people?.length) || x.people.includes(me)));
  return { appts, tasks, trips };
}

export function renderCalendar(root) {
  const view = getView();
  sel ||= today();
  month ||= sel.slice(0, 7);
  const first = parseDay(month + '-01');
  const startPad = first.getDay(); // domingo primero, como el mockup (D L M M J V S)
  const daysIn = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startPad; i++) cells.push(null);
  for (let d = 1; d <= daysIn; d++) cells.push(`${month}-${String(d).padStart(2, '0')}`);
  const dows = [...Array(7)].map((_, i) => new Intl.DateTimeFormat(document.documentElement.lang, { weekday: 'narrow' }).format(new Date(2024, 0, 7 + i)));

  const grid = cells.map(d => {
    if (!d) return '<span></span>';
    const { appts, tasks, trips } = dayItems(d, view);
    const colors = [...new Set(appts.flatMap(a => (a.forWho || []).map(id => state.members.find(m => m.id === id)?.color)).filter(Boolean))].slice(0, 3);
    return `<button class="cd ${d === sel ? 'sel' : ''} ${d === today() ? 'today' : ''}" data-d="${d}">
      <span>${Number(d.slice(8))}</span><span class="dots">${colors.map(c => `<i style="background:${esc(c)}"></i>`).join('')}${tasks.length ? '<i class="tdot"></i>' : ''}${trips.length ? '<i class="trdot"></i>' : ''}</span></button>`;
  }).join('');

  const { appts, tasks, trips } = dayItems(sel, view);
  const sl = slotsOf(state.enfoque);
  const title = sel === today() ? t('cal_today_title', fmtDate(sel, { weekday: 'long' }).toLowerCase(), Number(sel.slice(8)))
    : sel === addDays(today(), 1) ? t('cal_tomorrow_title', fmtDate(sel, { weekday: 'long' }).toLowerCase(), Number(sel.slice(8)))
    : fmtDate(sel);
  const apptHtml = appts.map(a => {
    const [hh, ap] = timeParts(a.time);
    const forWho = (a.forWho || []).map(id => state.members.find(m => m.id === id)).filter(Boolean);
    const drivers = (a.drivers || []).map(id => state.members.find(m => m.id === id)).filter(Boolean);
    return `<a class="appt" href="#/cita/${esc(a.id)}/${esc(sel)}"><div class="time"><b>${esc(hh)}</b><small>${esc(ap)}</small></div>
      <div class="bar" style="background:${esc(forWho[0]?.color || '#00696e')}"></div>
      <div class="info"><div class="t">${esc(a.title)} ${a.status === 'pending' ? `<span class="pl wait">${esc(t('appt_pending'))}</span>` : ''}</div>
      <div class="s">${esc([t('appt_type_' + (a.type || 'home')), a.place].filter(Boolean).join(' · '))}</div>
      ${forWho.length || drivers.length ? `<div class="s">${forWho.map(m => avatar(m, 18)).join('')}${drivers.length ? ` · ${esc(t('kid_takes_you', drivers.map(m => m.name).join(', ')))}` : ''}</div>` : ''}</div></a>`;
  }).join('');
  const noTime = [...trips.map(x => `<a class="trow" href="#/viaje/${esc(x.id)}"><span class="ico">${ic(x.icon || 'plane', 18)}</span><span class="n"><span class="tt">${esc(x.title)}</span><small>${esc(x.kind === 'outing' ? t('cal_outing') : t('cal_trip'))}</small></span></a>`),
    ...tasks.map(x => `<a class="trow" href="#/tarea/${esc(x.id)}"><span class="chk"></span><span class="n"><span class="tt">${esc(x.title)}</span><small>${esc([t('cal_task'), x.time ? fmtTime(x.time) : effectiveSlot(x, sl) ? t('slot_' + effectiveSlot(x, sl)) : ''].filter(Boolean).join(' · '))}</small></span></a>`)];
  const canCreate = state.me.canCreateAppointments === true;
  const monthName = fmtDate(month + '-01', { month: 'long', year: 'numeric' });

  root.innerHTML = `<main class="screen app">
    <div class="top"><button class="back" id="prev" aria-label="‹">‹</button><h1 class="title" style="flex:1;text-align:center">${esc(monthName)}</h1><button class="back" id="next" aria-label="›">›</button></div>
    ${modeSwitch(view, 'cmode')}
    <div class="cal card"><div class="dow">${dows.map(x => `<span>${esc(x)}</span>`).join('')}</div><div class="grid">${grid}</div></div>
    <div class="lbl">${esc(title)}<span>${esc(appts.length === 1 ? t('cal_one_appt') : appts.length ? t('cal_n_appts', appts.length) : '')}</span></div>
    ${noTime.length ? `<div class="card list">${noTime.join('')}</div>` : ''}
    <div class="card list ${noTime.length ? 'mt8' : ''}">${apptHtml || `<p class="empty">${esc(t('cal_empty_day'))}</p>`}</div>
    ${canCreate ? `<button class="fab" id="newAppt" aria-label="${esc(t('appt_new'))}">+</button>` : ''}
  </main>`;
  root.querySelectorAll('.cd').forEach(b => b.onclick = () => { sel = b.dataset.d; renderCalendar(root); });
  root.querySelectorAll('#cmode button').forEach(b => b.onclick = () => { try { localStorage.setItem(VIEW_KEY, b.dataset.v); } catch {} renderCalendar(root); });
  const shift = n => { const d = parseDay(month + '-01'); d.setMonth(d.getMonth() + n); month = iso(d).slice(0, 7); renderCalendar(root); };
  root.querySelector('#prev').onclick = () => shift(-1);
  root.querySelector('#next').onclick = () => shift(1);
  root.querySelector('#newAppt')?.addEventListener('click', () => newApptSheet(sel));
}

export function renderApptDetail(root, id, on) {
  const a = state.appts.find(x => x.id === id);
  if (!a) { root.innerHTML = `<main class="screen app"><div class="top"><a class="back" href="#/calendario">←</a></div><div class="spin center-spin"></div></main>`; return; }
  const forWho = (a.forWho || []).map(x => state.members.find(m => m.id === x)).filter(Boolean);
  const drivers = (a.drivers || []).map(x => state.members.find(m => m.id === x)).filter(Boolean);
  root.innerHTML = `<main class="screen app detail">
    <div class="top"><a class="back" href="javascript:history.back()" aria-label="${esc(t('back'))}">←</a></div>
    <h1 class="title">${esc(a.title)}</h1>
    <div class="meta"><span class="tag">${esc(t('appt_type_' + (a.type || 'home')))}</span>${a.status === 'pending' ? `<span class="pl wait">${esc(t('appt_pending'))}</span>` : ''}</div>
    <div class="kv card">
      <span>${esc(t('task_date'))}</span><b>${esc(fmtDate(on || a.day, { weekday: 'short', day: 'numeric', month: 'short' }))} · ${esc(fmtTime(a.time))}</b>
      ${a.place ? `<span>${esc(t('appt_place'))}</span><b>${esc(a.place)}</b>` : ''}
      ${forWho.length ? `<span>${esc(t('appt_for_who'))}</span><b>${forWho.map(m => esc(m.name)).join(', ')}</b>` : ''}
      ${drivers.length ? `<span>${esc(t('appt_who_drives'))}</span><b>${drivers.map(m => esc(m.name)).join(', ')}</b>` : ''}
    </div>
    ${a.notes ? `<div class="lbl">${esc(t('task_notes'))}</div><div class="card notes">${esc(a.notes).replace(/\n/g, '<br>')}</div>` : ''}
    ${notesBlock(a, on || a.day)}
  </main>`;
  // 11 dic · notas de la cita
  root.querySelector('#addNote')?.addEventListener('click', () => openNoteSheet(a, on || a.day));
  root.querySelectorAll('[data-note]').forEach(c => c.onclick = e => {
    const n = state.apptNotes.find(x => x.id === c.dataset.note);
    if (n && n.createdBy === state.me.id && !e.target.closest('.nt-ph')) openNoteSheet(a, on || a.day, n);
  });
  fillPhotos(root);
  // Desde el aviso «¿Cómo fue?»: abre la hoja una vez
  const k = `${a.id}|${on || a.day}`;
  if (location.hash.endsWith('/nota') && !openedNote.has(k) && canNote(a)) { openedNote.add(k); openNoteSheet(a, on || a.day); }
}

const openedNote = new Set();

/** 11 dic · «Notas de la cita»: desde el día de la cita, con «Agregar nota». */
function notesBlock(a, on) {
  const notes = state.apptNotes.filter(n => n.apptId === a.id && n.date === on);
  const can = canNote(a) && on <= today();
  if (!notes.length && !can) return '';
  return `<div class="lbl">${esc(t('note_notes'))}</div>
    ${notes.map(n => noteCard(n)).join('')}
    ${!notes.length ? `<p class="foot" style="text-align:left">${esc(t('note_empty_hint'))}</p>` : ''}
    ${can ? `<button class="btn primary block mt8" id="addNote">${esc(t('note_add'))}</button>` : ''}`;
}

// CAL‑2 para un hijo: queda por confirmar, sin costo ni privada.
function newApptSheet(day) {
  const kids = state.members.filter(m => !m.removed);
  const adults = state.members.filter(m => m.role === 'admin' && !m.removed);
  const types = ['doctor', 'school', 'activity', 'home'];
  const { el, close } = sheet(`
    <div class="sh-top"><button class="btn text" id="x">${esc(t('cancel'))}</button><b>${esc(t('appt_new'))}</b><button class="btn text" id="ok">${esc(t('save'))}</button></div>
    <label class="flabel">${esc(t('appt_title'))}<input class="field" id="title" maxlength="80"></label>
    <div class="chips wrap" id="type">${types.map((x, i) => `<button data-v="${x}" class="${i === 2 ? 'on' : ''}">${esc(t('appt_type_' + x))}</button>`).join('')}</div>
    <div class="two">
      <label class="flabel">${esc(t('task_date'))}<input class="field" type="date" id="day" value="${esc(day)}"></label>
      <label class="flabel">${esc(t('task_time'))}<input class="field" type="time" id="time" value="16:00"></label>
    </div>
    <label class="flabel">${esc(t('appt_place'))}<input class="field" id="place" maxlength="80"></label>
    <div class="flabel">${esc(t('appt_for_who'))}</div>
    <div class="chips wrap" id="for">${kids.map(m => `<button data-v="${esc(m.id)}" class="${m.id === state.me.id ? 'on' : ''}">${avatar(m, 20)} ${esc(m.name)}</button>`).join('')}</div>
    <div class="flabel">${esc(t('appt_who_drives'))}</div>
    <div class="chips wrap" id="drv">${adults.map(m => `<button data-v="${esc(m.id)}">${avatar(m, 20)} ${esc(m.name)}</button>`).join('')}</div>
    <p class="foot">${esc(t('web_appt_pending_hint'))}</p>`);
  const single = sel => el.querySelectorAll(sel + ' button').forEach(b => b.onclick = () => { el.querySelectorAll(sel + ' button').forEach(x => x.classList.remove('on')); b.classList.add('on'); });
  const multi = sel => el.querySelectorAll(sel + ' button').forEach(b => b.onclick = () => b.classList.toggle('on'));
  single('#type'); multi('#for'); multi('#drv');
  el.querySelector('#x').onclick = close;
  el.querySelector('#ok').onclick = async () => {
    const title = el.querySelector('#title').value.trim();
    if (!title) return el.querySelector('#title').focus();
    const pick = sel => [...el.querySelectorAll(sel + ' button.on')].map(b => b.dataset.v);
    try {
      await createAppointment({
        title, type: pick('#type')[0] || 'activity', day: el.querySelector('#day').value, time: el.querySelector('#time').value || '16:00',
        durationMin: 60, place: el.querySelector('#place').value.trim(), forWho: pick('#for'), drivers: pick('#drv'),
        repeat: 'none', notifyFamily: true, notes: '', updatedBy: state.me.id,
      });
      close(); toast(t('web_appt_sent'));
    } catch { toast(t('error_generic')); }
  };
}

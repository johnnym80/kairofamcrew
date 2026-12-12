// Enfoque del hijo: Ayúdame a empezar (ENF‑1, IA‑8), Lo que quedó de ayer (ENF‑2),
// Reorganizar (ENF‑3), Dividir en pasos (ENF‑4, IA‑7) y Captura rápida (IA‑6).
import { t, tp, esc, ic, li, avatar, fmtDate, fmtTime, today, addDays, nameOf, toast } from '../ui.js';
import {
  state, moveTask, addSteps, askHelp, dropTask, createRequest, startClock, createTask, ai, setEnfoque,
} from '../data.js';
import { ranked, slotsOf, steps, isFor, currentSlot } from '../logic.js';

const back = href => `<a class="back" href="${href}" aria-label="${esc(t('back'))}">←</a>`;
const normalize = s => String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}+/gu, '').trim();

// ---------- Ayúdame a empezar ----------

let energy = 1, idx = 0, aiStep = {};
function startList() {
  const me = state.me.id;
  const d = today();
  const pending = ranked(state.tasks, me, slotsOf(state.enfoque)).map(r => r.task).filter(x => !x.done);
  const deadline = pending.filter(x => x.realDeadline && x.day === d);
  let rest = pending.filter(x => !deadline.includes(x));
  if (energy === 0) rest = [...rest].sort((a, b) => ((a.durationMin ?? 1e9) <= 15 ? 0 : 1) - ((b.durationMin ?? 1e9) <= 15 ? 0 : 1));
  if (energy === 2) rest = rest.some(x => x.durationMin) ? [...rest].sort((a, b) => (b.durationMin || 0) - (a.durationMin || 0)) : [...rest].sort((a, b) => (b.movedCount || 0) - (a.movedCount || 0));
  return [...deadline, ...rest];
}

export function renderStart(root) {
  const list = startList();
  if (idx >= list.length) idx = 0;
  const task = list[idx];
  const draw = () => {
    const st = task ? steps(task) : [];
    const firstPending = st.find(s => !s.done);
    const key = task ? `${task.id}|${energy}` : '';
    const step = aiStep[key];
    // 3.0.0 · ENF · Ayúdame a empezar como el mockup: pantalla verde oscura, una sola cosa y su primer paso
    const sub = task ? [task.durationMin ? t('help_about_min', task.durationMin) : '', task.realDeadline && task.day === today() ? t('reason_deadline').toLowerCase() : ''].filter(Boolean).join(' · ') : '';
    const stepText = step?.step || firstPending?.title || '';
    root.innerHTML = `<main class="screen startx">
      <div class="sx-top"><a class="sx-back" href="#/inicio" aria-label="${esc(t('back'))}">${li('back', 20)}</a>${task ? `<span>${esc(t('start_n_of', idx + 1, list.length))}</span>` : ''}</div>
      ${!task ? `<h1 class="sx-title">${esc(t('start_nothing'))}</h1>` : `
      <div class="sx-head"><small>${esc(t('start_lets_one'))}</small><h1 class="sx-title">${esc(task.title)}</h1>${sub ? `<span class="sx-sub">${esc(sub)}</span>` : ''}</div>
      <a class="sx-step" href="#/tarea/${task.id}"><small>${esc(step?.minutes ? t('ai_first_step_label', step.minutes) : t('start_your_first'))}</small>
        <b>${esc(stepText || task.title)}</b><span>${esc(stepText ? t('start_only_that') : t('start_open_task'))}</span></a>
      <div class="sx-energy"><small>${esc(t('energy_optional'))}</small>
        <div>${['energy_low', 'energy_normal', 'energy_high'].map((k, i) => `<button data-e="${i}" class="${energy === i ? 'on' : ''}">${esc(t(k))}</button>`).join('')}</div></div>
      <div class="sx-btns"><button class="sx-main" id="go">${li('play', 20)}${esc(t('timer_start'))}</button>
        <div><button class="sx-ghost" id="five">${esc(t('start_five'))}</button><button class="sx-ghost" id="other">${esc(idx + 1 >= list.length ? t('start_from_beginning') : t('start_another_task'))}</button></div></div>`}
    </main>`;
    root.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { energy = Number(b.dataset.e); idx = 0; renderStart(root); });
    root.querySelector('#other')?.addEventListener('click', () => { idx = idx + 1 >= list.length ? 0 : idx + 1; renderStart(root); });
    const begin = async five => {
      try { if (!task.runningSince) await startClock(task); } catch {}
      if (five) setTimeout(() => toast(t('start_five_ask')), 5 * 60000);
      location.hash = `#/tarea/${task.id}`;
    };
    root.querySelector('#go')?.addEventListener('click', () => begin(false));
    root.querySelector('#five')?.addEventListener('click', () => begin(true));
    // IA‑8: primer paso a la medida (con la regla de siempre si no hay IA).
    if (task && !(key in aiStep)) {
      aiStep[key] = null;
      ai('start', { title: task.title, notes: (task.notes || '').slice(0, 400), energy, subtasks: st.map(s => ({ title: s.title, done: !!s.done })) })
        .then(r => { if (r?.step) { aiStep[key] = { step: r.step, minutes: r.minutes }; if (location.hash === '#/empezar') draw(); } });
    }
  };
  draw();
}

// ---------- Reorganizar (ENF‑3) ----------

function nextSlot(slot) { return { morning: 'afternoon', afternoon: 'night' }[slot] || null; }

/** Un hijo solo pasa a "Más tarde hoy" una tarea que le asignaron; lo demás lo decide quien se la dio. */
async function askMove(task, day, drop = false) {
  await createRequest({
    kind: 'move', title: task.title, items: '', date: day, time: null, endTime: null, needReturn: false,
    note: '', askTo: task.createdBy, taskId: task.id, drop,
  });
  toast(t('reorg_asked'));
}

export function renderReorg(root, id) {
  const task = state.tasks.find(x => x.id === id);
  if (!task) { root.innerHTML = '<main class="screen app" data-wait><div class="spin center-spin"></div></main>'; return; }
  const me = state.me.id;
  const assigned = task.createdBy && task.createdBy !== me;
  const sl = slotsOf(state.enfoque);
  const cur = task.scheduleType === 'flexible' ? task.slot : currentSlot(sl);
  const later = nextSlot(cur);
  const opts = [
    later && ['later', t('reorg_later'), t('reorg_later_sub')],
    ['tomorrow', t('reorg_tomorrow'), assigned ? t('reorg_ask_parent') : t('reorg_tomorrow_sub')],
    ['other', t('reorg_other_day'), assigned ? t('reorg_ask_parent') : t('reorg_other_sub')],
    ['split', t('reorg_split'), t('reorg_split_sub')],
    ['help', t('reorg_help'), t('reorg_help_sub')],
    ['drop', t('reorg_drop'), assigned ? t('reorg_ask_parent') : t('reorg_drop_sub')],
  ].filter(Boolean);
  root.innerHTML = `<main class="screen app">
    <div class="top">${back(`#/tarea/${id}`)}<span class="muted small">${esc(task.title)}</span></div>
    <h1 class="title">${esc(t('reorg_title'))}</h1>
    <div class="mt16">${opts.map(([k, l, s]) => `<button class="row" data-k="${k}"><span class="txt"><span class="t">${esc(l)}</span><span class="s">${esc(s)}</span></span><span class="chev">›</span></button>`).join('')}</div>
    <input type="date" id="pick" hidden min="${addDays(today(), 1)}">
  </main>`;
  const done = () => { location.hash = '#/tareas'; };
  root.querySelectorAll('[data-k]').forEach(b => b.onclick = async () => {
    const k = b.dataset.k;
    try {
      if (k === 'later') { await moveTask(task, today(), { counts: false, scheduleType: 'flexible', slot: later }); done(); }
      else if (k === 'tomorrow') { const d = addDays(today(), 1); assigned ? await askMove(task, d) : await moveTask(task, d, { counts: true }); done(); }
      else if (k === 'other') {
        const pick = root.querySelector('#pick');
        pick.hidden = false; pick.showPicker?.(); pick.focus();
        pick.onchange = async () => { if (!pick.value) return; assigned ? await askMove(task, pick.value) : await moveTask(task, pick.value, { counts: true }); done(); };
      }
      else if (k === 'split') location.hash = `#/dividir/${id}`;
      else if (k === 'help') helpPicker(root, task);
      else if (k === 'drop') { assigned ? await askMove(task, null, true) : await dropTask(task); done(); }
    } catch { toast(t('error_generic')); }
  });
}

function helpPicker(root, task) {
  const people = state.members.filter(m => m.id !== state.me.id && !m.removed && m.hasPhone !== false);
  const box = document.createElement('div');
  box.className = 'card mt16';
  box.innerHTML = `<div class="chips wrap">${people.map(m => `<button data-v="${esc(m.id)}">${avatar(m, 20)} ${esc(m.name)}</button>`).join('')}<button data-v="">${esc(t('req_anyone'))}</button></div>`;
  root.querySelector('main').appendChild(box);
  box.querySelectorAll('button').forEach(b => b.onclick = async () => {
    try { await askHelp(task, b.dataset.v); toast(t('web_help_sent')); location.hash = '#/tareas'; } catch { toast(t('error_generic')); }
  });
}

// ---------- Dividir en pasos (ENF‑4, IA‑7) ----------

const TEMPLATES = [
  ['workshop', ['taller', 'mecanico', 'carro', 'mechanic', 'car', 'werkstatt', 'auto', '修车', '汽车'], 4],
  ['trip', ['viaje', 'vacaciones', 'trip', 'travel', 'reise', 'urlaub', '旅行'], 5],
  ['moving', ['mudanza', 'mudar', 'moving', 'move', 'umzug', '搬家'], 5],
  ['birthday', ['cumpleanos', 'cumple', 'fiesta', 'birthday', 'party', 'geburtstag', '生日'], 5],
  ['cleaning', ['limpieza', 'limpiar', 'ordenar', 'garage', 'clean', 'cleaning', 'putzen', 'aufraumen', '打扫', '清洁'], 4],
];
function templateFor(title) {
  const n = normalize(title);
  const tpl = TEMPLATES.find(([, words]) => words.some(w => n.includes(normalize(w))));
  return tpl ? [...Array(tpl[2])].map((_, i) => ({ title: t(`tpl_${tpl[0]}_${i + 1}`) })) : [];
}

export function renderSplit(root, id) {
  const task = state.tasks.find(x => x.id === id);
  if (!task) { root.innerHTML = '<main class="screen app" data-wait><div class="spin center-spin"></div></main>'; return; }
  let list = templateFor(task.title);
  let fromAi = false, loading = true;
  const draw = () => {
    root.innerHTML = `<main class="screen app">
      <div class="top">${back(`#/tarea/${id}`)}<span class="muted small">${esc(task.title)}</span></div>
      <h1 class="title">${esc(t('split_title'))}</h1>
      ${fromAi ? `<span class="ai-tag mt8">✦ Kairo IA</span>` : list.length ? `<p class="sub">${esc(t('split_has_template'))}</p>` : ''}
      ${loading ? `<p class="sub">${esc(t('ai_capture_thinking'))}</p>` : ''}
      <div class="card list mt8" id="steps">${list.map((s, i) => `<div class="steprow"><input class="field" data-i="${i}" value="${esc(s.title)}" maxlength="80">${s.minutes ? `<small class="muted">${s.minutes} min</small>` : ''}<button class="x" data-del="${i}" aria-label="✕">✕</button></div>`).join('')}</div>
      <button class="btn text block mt8" id="add">＋ ${esc(t('split_add'))}</button>
      <div class="spacer"></div>
      <button class="btn primary block mt16" id="save" ${list.filter(s => s.title.trim()).length ? '' : 'disabled'}>${esc(tp('split_save_n', list.filter(s => s.title.trim()).length))}</button>
      <p class="foot">${esc(t('split_hint'))}</p>
    </main>`;
    root.querySelectorAll('[data-i]').forEach(inp => inp.oninput = () => { list[Number(inp.dataset.i)].title = inp.value; root.querySelector('#save').disabled = !list.some(s => s.title.trim()); });
    root.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { list.splice(Number(b.dataset.del), 1); draw(); });
    root.querySelector('#add').onclick = () => { list.push({ title: '' }); draw(); root.querySelector(`[data-i="${list.length - 1}"]`)?.focus(); };
    root.querySelector('#save').onclick = async () => {
      try { await addSteps(task, list.map(s => s.title)); location.hash = `#/tarea/${id}`; } catch { toast(t('error_generic')); }
    };
  };
  draw();
  ai('steps', { title: task.title, notes: task.notes || '', existing: steps(task).map(s => s.title), other: false })
    .then(r => {
      loading = false;
      const got = (r?.steps || []).map(s => ({ title: String(s.title || '').trim(), minutes: s.minutes })).filter(s => s.title);
      if (got.length) { list = got; fromAi = true; }
      if (location.hash === `#/dividir/${id}`) draw();
    });
}

// ---------- Captura rápida (IA‑6) ----------

export function renderCapture(root, { close } = {}) {
  let proposal = null, busy = false, failed = false, text = '';
  // 7 dic: con [close] se dibuja dentro de la hoja que sube desde abajo (el + de la barra)
  const inSheet = !!close;
  const draw = () => {
    const p = proposal;
    const askTo = p?.askTo ? state.members.find(m => m.id === p.askTo) : null;
    root.innerHTML = `<${inSheet ? 'div' : 'main class="screen app"'}>
      ${inSheet ? `<div class="cap-top"><h2>${esc(t('ai_capture_title'))}</h2><button class="x" id="capX" aria-label="${esc(t('cancel'))}">✕</button></div>`
        : `<div class="top">${back('javascript:history.back()')}<h1 class="title" style="flex:1">${esc(t('ai_capture_title'))}</h1></div>`}
      <p class="sub">${esc(t('ai_capture_sub_kid'))}</p>
      <textarea class="field mt16 capture" id="txt" rows="3" placeholder="${esc(t('ai_capture_hint_kid'))}">${esc(text)}</textarea>
      ${!p ? `<div class="two mt8"><a class="btn tonal" href="#/pedir/super">${esc(t('ai_capture_full_form'))}</a><button class="btn primary" id="go" ${busy || !text.trim() ? 'disabled' : ''}>${esc(busy ? t('ai_capture_thinking') : t('ai_capture_go'))}</button></div>` : ''}
      ${failed ? `<p class="note bad mt16">${esc(t('ai_capture_failed'))}</p>` : ''}
      ${p ? `<div class="proposal card mt16">
        <span class="ai-tag">✦ Kairo IA</span>
        <div class="tt big mt8">${esc(p.title)}</div>
        <div class="kv">
          ${p.type === 'request' ? `<span>${esc(t('ai_kv_type'))}</span><b>${esc(t({ super: 'req_kind_super', ride: 'req_kind_ride' }[p.requestKind] || 'req_kind_permission'))}</b>` : `<span>${esc(t('cal_task'))}</span><b>${esc(state.me.name)}</b>`}
          ${p.date ? `<span>${esc(t('task_date'))}</span><b>${esc(fmtDate(p.date, { weekday: 'short', day: 'numeric', month: 'short' }))}${p.time ? ' · ' + esc(fmtTime(p.time)) : ''}</b>` : ''}
          ${p.type === 'request' ? `<span>${esc(t('req_ask_who'))}</span><b>${askTo ? `${avatar(askTo, 18)} ${esc(askTo.name)}` : esc(t('req_anyone'))}</b>` : ''}
          ${p.items ? `<span>${esc(t('req_super_what'))}</span><b>${esc(p.items)}</b>` : ''}
        </div>
        <div class="two mt16"><button class="btn tonal" id="edit">${esc(t('ai_capture_edit'))}</button><button class="btn primary" id="ok">${esc(p.type === 'request' ? t('ai_capture_send_request') : t('ai_capture_create_task'))}</button></div>
      </div>
      <button class="btn text block mt8" id="again">${esc(t('ai_capture_again'))}</button>` : ''}
      ${p ? `<a class="btn text block mt8" href="#/pedir/super">${esc(t('ai_capture_full_form'))}</a>` : ''}
      <p class="foot">${esc(t('ai_capture_foot_kid'))}</p>
    </${inSheet ? 'div' : 'main'}>`;
    root.querySelector('#capX')?.addEventListener('click', () => close());
    const txt = root.querySelector('#txt');
    txt.oninput = () => { text = txt.value; const g = root.querySelector('#go'); if (g && !busy) g.disabled = !text.trim(); };
    root.querySelector('#go')?.addEventListener('click', async () => {
      if (!text.trim()) return txt.focus();
      busy = true; failed = false; draw();
      const now = new Date();
      const r = await ai('capture', {
        text: text.trim(), me: state.me.id, members: state.members.map(m => ({ id: m.id, name: m.name, role: m.role })),
        canAppt: state.me.canCreateAppointments === true, categories: [], today: today(),
        weekday: now.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase(), now: now.toTimeString().slice(0, 5),
      });
      busy = false;
      if (!r || !r.type || r.type === 'unknown' || r.type === 'expense' || r.type === 'appointment') { failed = true; draw(); return; }
      proposal = { ...r, title: String(r.title || '').trim() || text.trim() };
      draw();
    });
    root.querySelector('#again')?.addEventListener('click', () => { proposal = null; text = ''; draw(); });
    root.querySelector('#edit')?.addEventListener('click', () => {
      if (p.type === 'request') {
        const kind = { super: 'super', ride: 'ride' }[p.requestKind] || 'permiso';
        sessionStorage.setItem('kairo.askPreset', JSON.stringify({ title: p.title, items: p.items, date: p.date, time: p.time, endTime: p.endTime, needReturn: !!p.needReturn, askTo: p.askTo || '', note: p.notes || '' }));
        location.hash = `#/pedir/${kind}`;
      } else { location.hash = '#/tareas'; }
    });
    root.querySelector('#ok')?.addEventListener('click', async e => {
      e.target.disabled = true;
      try {
        if (p.type === 'request') {
          const kind = ['super', 'ride'].includes(p.requestKind) ? p.requestKind : 'permission';
          await createRequest({
            kind, title: kind === 'super' ? '' : p.title, items: kind === 'super' ? (p.items || p.title) : '',
            date: kind === 'super' ? null : p.date || null, time: kind === 'super' ? null : p.time || null,
            endTime: p.endTime || null, needReturn: !!p.needReturn, note: p.notes || '', askTo: p.askTo || '', meal: null,
          });
          toast(t('web_request_sent')); location.hash = '#/pedidos';
        } else {
          const id = await createTask({ title: p.title, notes: p.notes || '', day: p.date || null, time: p.time || null, durationMin: p.durationMin || null, repeat: p.repeat || 'none' });
          location.hash = `#/tarea/${id}`;
        }
      } catch { e.target.disabled = false; toast(t('error_generic')); }
    });
  };
  draw();
  setTimeout(() => root.querySelector('#txt')?.focus(), 50);
}

// ---------- Lo que quedó de ayer (ENF‑2) ----------

const YKEY = 'kairo.yesterdaySeen';
export function leftovers() {
  const me = state.me.id, d = today();
  return state.tasks.filter(x => isFor(x, me) && !x.done && !x.droppedAt && x.scheduleType !== 'none' && x.day && x.day < d)
    .sort((a, b) => (b.realDeadline - a.realDeadline) || a.day.localeCompare(b.day));
}

/** Tarjeta una vez al día, con Enfoque o sin él. */
export function yesterdayCard() {
  let seen = ''; try { seen = localStorage.getItem(YKEY) || ''; } catch {}
  const list = leftovers();
  if (!list.length || seen === today()) return '';
  return `<div class="card yday mt16"><div class="rh"><b>${esc(tp('yesterday_title', list.length))}</b><button class="btn text sm" id="ylater">${esc(t('yesterday_later'))}</button></div>
    ${list.slice(0, 4).map(x => `<div class="yrow"><div class="tt">${esc(x.title)}</div>
      <small class="muted">${esc((x.movedCount || 0) >= 3 ? t('web_moved_many', x.movedCount) : fmtDate(x.day, { weekday: 'short', day: 'numeric' }))}</small>
      <div class="chips"><button data-yt="${esc(x.id)}">${esc(t('day_today'))}</button><a class="chip" href="#/reorganizar/${esc(x.id)}">${esc(t('reorg_more'))} ›</a></div></div>`).join('')}
    <button class="btn tonal block mt8" id="yall">${esc(t('yesterday_all_today'))}</button></div>`;
}

export function bindYesterday(root, rerender) {
  const close = () => { try { localStorage.setItem(YKEY, today()); } catch {} rerender(); };
  root.querySelector('#ylater')?.addEventListener('click', close);
  root.querySelectorAll('[data-yt]').forEach(b => b.onclick = async () => {
    const x = state.tasks.find(y => y.id === b.dataset.yt);
    try { await moveTask(x, today(), { counts: false }); } catch { toast(t('error_generic')); }
  });
  root.querySelector('#yall')?.addEventListener('click', async () => {
    try { await Promise.all(leftovers().map(x => moveTask(x, today(), { counts: false }))); } catch { toast(t('error_generic')); }
    close();
  });
}

/** "¿Cómo quieres ver tu día?" la primera vez (Enfoque por persona). */
export function dayStyleCard() {
  if (!state.enfoque.loaded || state.enfoque.enabled !== null) return '';
  return `<div class="card mt16"><b>${esc(t('day_title'))}</b><p class="sub">${esc(t('day_text', state.me.name))}</p>
    <button class="row mt8" data-style="1"><span class="txt"><span class="t">${esc(t('day_focus'))}</span><span class="s">${esc(t('day_focus_sub'))}</span></span></button>
    <button class="row" data-style="0"><span class="txt"><span class="t">${esc(t('day_all'))}</span><span class="s">${esc(t('day_all_sub'))}</span></span></button>
    <p class="foot">${esc(t('day_hint'))}</p></div>`;
}
export function bindDayStyle(root) {
  root.querySelectorAll('[data-style]').forEach(b => b.onclick = () => setEnfoque({ enabled: b.dataset.style === '1', prioritiesPerDay: 3 }).catch(() => toast(t('error_generic'))));
}

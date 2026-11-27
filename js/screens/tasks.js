// Tareas del hijo: lista por franjas (TAR‑2), detalle (TAR‑6) y tareas en equipo (TAR‑7 a TAR‑9).
import { t, tp, esc, ic, avatar, fmtDate, fmtTime, today, addDays, nameOf, tsMillis, toast } from '../ui.js';
import { state, setStepDone, completeTask, reopenTask, takeTask, markSeen, startClock, pauseClock } from '../data.js';
import { isFor, steps, shownPoints, slotsOf, effectiveSlot, currentSlot, byTime, doers } from '../logic.js';
import { taskRow, modeSwitch } from './home.js';

const TAB_KEY = 'kairo.tasksTab', VIEW_KEY = 'kairo.tasksView';
const get = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

function visible(view) {
  const me = state.me.id;
  return state.tasks.filter(x => !x.droppedAt && (view === 'family' || isFor(x, me) || (!x.assignee && !x.team)));
}

export function renderTasks(root) {
  const view = get(VIEW_KEY, 'me');
  const tab = get(TAB_KEY, 'today');
  const sl = slotsOf(state.enfoque);
  const d = today();
  const list = visible(view);
  const pending = list.filter(x => !x.done);
  const todayL = pending.filter(x => x.day && x.day <= d && x.scheduleType !== 'none' || (x.day === d));
  const upcoming = pending.filter(x => x.day && x.day > d);
  const noTime = pending.filter(x => !x.day);
  const done = list.filter(x => x.done && tsMillis(x.doneAt) > Date.now() - 30 * 86400000)
    .sort((a, b) => tsMillis(b.doneAt) - tsMillis(a.doneAt));
  const showWho = view === 'family';

  let body = '';
  if (tab === 'today') {
    const groups = { morning: [], afternoon: [], night: [], whenever: [] };
    byTime(todayL, sl).forEach(x => { (groups[effectiveSlot(x, sl)] || groups.whenever).push(x); });
    const cur = currentSlot(sl);
    body = ['morning', 'afternoon', 'night', 'whenever'].filter(k => groups[k].length).map(k => `
      <div class="lbl">${esc(k === 'whenever' ? t('slot_whenever') : t('slot_' + k + '_range'))}${k === cur ? `<span>${esc(t('day_today'))}</span>` : ''}</div>
      <div class="card list">${groups[k].map(x => taskRow(x, sl, { showWho })).join('')}</div>`).join('');
  } else if (tab === 'upcoming') {
    const byDay = {};
    byTime(upcoming, sl).forEach(x => { (byDay[x.day] ||= []).push(x); });
    body = Object.keys(byDay).sort().map(day => `
      <div class="lbl">${esc(day === addDays(d, 1) ? t('day_tomorrow') : fmtDate(day, { weekday: 'long', day: 'numeric', month: 'short' }))}</div>
      <div class="card list">${byDay[day].map(x => taskRow(x, sl, { showWho })).join('')}</div>`).join('');
  } else if (tab === 'none') {
    body = noTime.length ? `<div class="card list mt16">${noTime.map(x => taskRow(x, sl, { showWho })).join('')}</div>` : '';
  } else {
    body = done.length ? `<div class="card list mt16">${done.map(x => taskRow(x, sl, { showWho })).join('')}</div>` : '';
  }
  if (!body) body = `<p class="empty mt24">${esc(tab === 'done' ? t('tasks_empty_done') : t('tasks_empty'))}</p>`;

  const tabs = [['today', t('tab_today'), todayL.length], ['upcoming', t('tab_upcoming'), upcoming.length],
    ['none', t('tab_no_time'), noTime.length], ['done', t('tab_done'), 0]];
  root.innerHTML = `<main class="screen app">
    <div class="top"><h1 class="title">${esc(t('tasks_title'))}</h1></div>
    ${modeSwitch(view, 'tmode')}
    <div class="chips" role="tablist">${tabs.map(([k, l, n]) => `<button role="tab" data-k="${k}" class="${tab === k ? 'on' : ''}">${esc(l)}${n ? ` <b>${n}</b>` : ''}</button>`).join('')}</div>
    ${state.enfoque.enabled && tab === 'today' ? `<a class="btn tonal block mt8" href="#/empezar">${ic('focus', 18)} ${esc(t('start_help'))}</a>` : ''}
    ${body}
  </main>`;
  root.querySelectorAll('#tmode button').forEach(b => b.onclick = () => { set(VIEW_KEY, b.dataset.v); renderTasks(root); });
  root.querySelectorAll('.chips button').forEach(b => b.onclick = () => { set(TAB_KEY, b.dataset.k); renderTasks(root); });
}

// ---------- Detalle ----------

function fmtDuration(secs) {
  const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}
function totalSecs(task) {
  const base = (task.seconds || 0) + steps(task).reduce((s, x) => s + (x.seconds || 0), 0);
  return base + (task.runningSince ? Math.max(0, Math.round((Date.now() - tsMillis(task.runningSince)) / 1000)) : 0);
}

/** Notas: texto simple con enlaces y teléfonos tocables. */
function notesHtml(text) {
  return esc(text)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
    .replace(/(\(?\d{3}\)?[\s.‑-]?\d{3}[\s.‑-]?\d{4})/g, m => `<a href="tel:${m.replace(/[^\d]/g, '')}">${m}</a>`)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
}

let timer = 0;
export function renderTaskDetail(root, id) {
  clearInterval(timer);
  const task = state.tasks.find(x => x.id === id);
  if (!task) {
    root.innerHTML = `<main class="screen app"><div class="top"><a class="back" href="#/tareas">←</a></div>${state.tasksLoaded ? `<p class="empty mt24">${esc(t('error_generic'))}</p>` : '<div class="spin center-spin"></div>'}</main>`;
    return;
  }
  markSeen(task);
  const me = state.me.id;
  const mine = isFor(task, me);
  const st = steps(task);
  const sl = slotsOf(state.enfoque);
  const who = doers(task).map(x => state.members.find(m => m.id === x)).filter(Boolean);
  const pts = shownPoints(task);
  const when = task.day
    ? `${task.day === today() ? t('day_today') : fmtDate(task.day, { weekday: 'short', day: 'numeric', month: 'short' })} · ${task.time ? fmtTime(task.time) : t(effectiveSlot(task, sl) ? 'slot_' + effectiveSlot(task, sl) : 'slot_whenever')}`
    : t('schedule_none');
  const whoLine = task.team ? t('team_detail_who', who.map(m => m.name).join(` ${t('web_and')} `))
    : who.length ? who.map(m => m.name).join(', ') : t('tasks_anyone');

  // TAR‑9 vista del hijo: quién ha ayudado.
  const helpers = task.team ? who.map(m => {
    const n = st.filter(s => s.done && s.doneBy === m.id).length;
    const status = n ? `${tp('team_steps_done', n)}` : task.seenBy?.[m.id] ? t('team_seen') : t('team_not_opened');
    const tag = n ? t('team_helping') : t('team_not_started');
    return `<div class="who">${avatar(m, 30)}<div class="n">${esc(m.id === me ? t('kid_you', m.name) : m.name)}<small>${esc(status)}</small></div><span class="pl mut">${esc(tag)}</span></div>`;
  }).join('') : '';

  const running = !!task.runningSince;
  root.innerHTML = `<main class="screen app detail">
    <div class="top"><a class="back" href="#/tareas" aria-label="${esc(t('back'))}">←</a></div>
    <h1 class="title">${esc(task.title)}</h1>
    <div class="meta">${who.length ? `<span class="stack">${who.map(m => avatar(m, 24)).join('')}</span>` : ''}<span>${esc(whoLine)}</span>
      ${(task.categories || []).map(c => `<span class="tag">${esc(c)}</span>`).join('')}</div>
    <div class="kv card">
      <span>${esc(t('task_date'))}</span><b>${esc(when)}</b>
      ${pts > 0 ? `<span>${esc(t('task_points'))}</span><b>${task.team ? esc(t('team_points_tag', task.points || 0, pts)) : pts} ${ic('star', 14)}</b>` : ''}
      ${totalSecs(task) > 0 || running ? `<span>${esc(t('task_total_time'))}</span><b id="clock">${esc(fmtDuration(totalSecs(task)))}${running ? ` · ${esc(t('task_running_now'))}` : ''}</b>` : ''}
    </div>
    ${st.length ? `<div class="lbl">${esc(t('task_subtasks'))}<span>${esc(t('tasks_n_of_m', st.filter(s => s.done).length, st.length))}</span></div>
      <div class="card list">${st.map(s => {
        const by = s.done && s.doneBy ? nameOf(state.members, s.doneBy) : '';
        const at = s.doneAt ? fmtTime(new Date(tsMillis(s.doneAt)).toTimeString().slice(0, 5)) : '';
        const added = s.addedBy && s.addedBy !== task.createdBy ? t('task_added_by', nameOf(state.members, s.addedBy)) : '';
        return `<button class="trow step ${s.done ? 'done' : ''}" data-step="${esc(s.id)}" ${mine && !task.done || s.done && s.doneBy === me ? '' : 'disabled'}>
          <span class="chk ${s.done ? 'on' : ''}">${s.done ? '✓' : ''}</span>
          <span class="n"><span class="tt">${esc(s.title)}</span>${(by || added) ? `<small>${esc([by && at ? `${by} · ${at}` : by, added].filter(Boolean).join(' · '))}</small>` : ''}</span></button>`;
      }).join('')}</div>` : ''}
    ${task.notes ? `<div class="lbl">${esc(t('task_notes'))}</div><div class="card notes">${notesHtml(task.notes)}</div>` : ''}
    ${task.team ? `<div class="lbl">${esc(t('team_helpers'))}</div><div class="card list">${helpers}</div>
      <p class="foot">${esc(pts ? t('team_done_hint_points', pts) : t('team_done_hint'))}</p>` : st.length ? `<p class="foot">${esc(t('task_auto_complete'))}</p>` : ''}
    <div class="spacer"></div>
    <div class="actions">
      ${!task.assignee && !task.team && !task.done ? `<button class="btn primary block" id="take">${esc(t('tasks_take'))}</button>` : ''}
      ${mine && !task.done ? `
        <div class="two">
          <button class="btn tonal" id="clockBtn">${esc(running ? t('timer_pause') : (task.pausedAt ? t('timer_resume') : t('timer_start')))}</button>
          <button class="btn primary" id="complete">${esc(t('task_complete'))}</button>
        </div>
        ${true ? `<a class="btn text block mt8" href="#/reorganizar/${esc(task.id)}">${esc(t('reorg_title'))}</a>` : ''}` : ''}
      ${task.done && (task.doneBy === me) ? `<button class="btn tonal block" id="reopen">${esc(t('task_reopen'))}</button>` : ''}
    </div>
  </main>`;

  root.querySelectorAll('[data-step]').forEach(b => b.onclick = async () => {
    const s = st.find(x => x.id === b.dataset.step);
    b.disabled = true;
    try {
      const completed = await setStepDone(task, s.id, !s.done);
      if (completed) toast(t('web_task_done_toast'));
    } catch { toast(t('error_generic')); b.disabled = false; }
  });
  root.querySelector('#complete')?.addEventListener('click', async e => {
    e.target.disabled = true;
    try { await completeTask(task); toast(t('web_task_done_toast')); location.hash = '#/tareas'; }
    catch { toast(t('error_generic')); e.target.disabled = false; }
  });
  root.querySelector('#reopen')?.addEventListener('click', () => reopenTask(task).catch(() => toast(t('error_generic'))));
  root.querySelector('#take')?.addEventListener('click', () => takeTask(task).catch(() => toast(t('error_generic'))));
  root.querySelector('#clockBtn')?.addEventListener('click', () => (running ? pauseClock(task) : startClock(task)).catch(() => toast(t('error_generic'))));
  if (running) timer = setInterval(() => {
    const el = document.getElementById('clock');
    if (!el || !document.body.contains(el)) return clearInterval(timer);
    el.textContent = `${fmtDuration(totalSecs(task))} · ${t('task_running_now')}`;
  }, 30000);
}

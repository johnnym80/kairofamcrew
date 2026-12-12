// Inicio del hijo: Familia (INI‑4 con los accesos de INI‑8) y Solo yo (INI‑5 con Enfoque, INI‑6 sin Enfoque).
import { t, tp, esc, ic, li, TILE, avatar, avatarStack, fmtDate, fmtTime, timeParts, today, weekdayShort, monthShort, daysBetween, nameOf } from '../ui.js';
import { state } from '../data.js';
import { yesterdayCard, bindYesterday, dayStyleCard, bindDayStyle } from './focus.js';
import {
  todayTasks, byTime, ranked, slotsOf, effectiveSlot, shownPoints, isFor, steps, apptsOn, nextAppts,
  activeGoal, goalProgress, weekPoints, nextTrip, doers,
} from '../logic.js';

const VIEW_KEY = 'kairo.homeView';
export const homeView = () => { try { return localStorage.getItem(VIEW_KEY) || 'family'; } catch { return 'family'; } };
const setHomeView = v => { try { localStorage.setItem(VIEW_KEY, v); } catch {} };

export function modeSwitch(view, id = 'mode') {
  return `<div class="mode" id="${id}" role="tablist">
    <button role="tab" data-v="family" class="${view === 'family' ? 'on' : ''}">${ic('family', 18)} ${esc(t('mode_family'))}</button>
    <button role="tab" data-v="me" class="${view === 'me' ? 'on' : ''}">${ic('raise_hand', 18)} ${esc(t('mode_me'))}</button>
  </div>`;
}

export function header(title) {
  const unread = state.notices.filter(n => !n.read).length;
  // 28 nov: solo tu foto con el engrane (la familia se ve en Miembros, en el teléfono de un papá)
  const me = state.members.find(m => m.id === state.me?.id) || state.me;
  return `<div class="top">
    <div class="hello"><small>${esc(fmtDate(today()))}</small><b>${esc(title)}</b>
      <div class="sync"><i></i> ${esc(state.family?.name || '')}</div></div>
    <div class="tr">
      <a class="bell" href="#/avisos" aria-label="${esc(t('notices_title'))}">${ic('bell', 22)}${unread ? `<span class="dot">${unread > 9 ? '9+' : unread}</span>` : ''}</a>
      <a class="me-set" href="#/ajustes" aria-label="${esc(t('settings_title'))}">${avatar(me, 38)}<span class="gear"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></span></a>
    </div>
  </div>`;
}

function taskRow(task, sl, { showWho = false } = {}) {
  const me = state.me.id;
  const pts = shownPoints(task);
  const st = steps(task);
  const sub = [];
  if (task.team) {
    const mates = (task.assignees || []).filter(id => id !== me).map(id => nameOf(state.members, id)).filter(Boolean);
    if (mates.length) sub.push(t('team_with', mates.join(', ')));
  }
  if (st.length) sub.push(t('task_steps', st.filter(s => s.done).length, st.length));
  if (task.time) sub.push(fmtTime(task.time));
  else { const s = effectiveSlot(task, sl); if (s) sub.push(t('slot_' + s)); }
  if (task.createdBy && task.createdBy !== me && !task.team) {
    const by = nameOf(state.members, task.assignedBy || task.createdBy);
    if (by) sub.push(t('kid_assigned_by', by));
  }
  const who = showWho ? doers(task).map(id => state.members.find(m => m.id === id)).filter(Boolean) : [];
  return `<a class="trow ${task.done ? 'done' : ''}" href="#/tarea/${esc(task.id)}">
    <span class="chk ${task.done ? 'on' : ''}" aria-hidden="true">${task.done ? '✓' : ''}</span>
    <span class="n"><span class="tt">${esc(task.title)}</span>${sub.length ? `<small>${esc(sub.join(' · '))}</small>` : ''}</span>
    ${who.length ? `<span class="stack">${who.map(m => avatar(m, 22)).join('')}</span>` : ''}
    ${pts > 0 ? (task.done ? `<span class="won">${esc(t('kid_points_earned', pts))}</span>` : `<span class="pl">+${pts} ${ic('star', 14)}</span>`) : ''}
  </a>`;
}

function apptRow(a, me, { showDay = false } = {}) {
  const [hh, ap] = timeParts(a.time);
  const forWho = (a.forWho || []).map(id => state.members.find(m => m.id === id)).filter(Boolean);
  const color = forWho[0]?.color || '#00696e';
  const drivers = (a.drivers || []).filter(id => id !== me).map(id => nameOf(state.members, id)).filter(Boolean);
  let sub;
  if ((a.forWho || []).includes(me) && drivers.length) sub = t('kid_takes_you', drivers.join(', '));
  else sub = [forWho.map(m => m.name).join(', '), a.place].filter(Boolean).join(' · ');
  const timeCol = showDay
    ? (a.on === today() ? `<b>${esc(hh)}</b><small>${esc(ap)}</small>`
      : daysBetween(today(), a.on) < 7 ? `<b>${esc(weekdayShort(a.on))}</b><small>${esc(fmtTime(a.time))}</small>`
      : `<b>${esc(a.on.slice(8).replace(/^0/, ''))}</b><small>${esc(monthShort(a.on))}</small>`)
    : `<b>${esc(hh)}</b><small>${esc(ap)}</small>`;
  return `<a class="appt" href="#/cita/${esc(a.id)}/${esc(a.on || today())}">
    <div class="time">${timeCol}</div><div class="bar" style="background:${esc(color)}"></div>
    <div class="info"><div class="t">${esc(a.title)}</div><div class="s">${esc(sub)}</div></div></a>`;
}

// v2 · 27 nov, igual que Android: Menú, Súper, Documentos (solo los suyos), Mi salud, Metas y Ordenar,
// en filas de 4. Cada quien los acomoda en «Ordenar» (se guarda en private/home, el mismo de Android).
export const KID_ACCESS = ['menu', 'super', 'docs', 'health', 'goals'];
export const ACCESS_LOOK = {
  menu: { icon: 'fork', label: 'access_menu', href: '#/menu' },
  super: { icon: 'cart', label: 'access_super', href: '#/super' },
  docs: { icon: 'page', label: 'access_my_expiries', href: '#/vencimientos' },
  health: { icon: 'stethoscope', label: 'access_my_health', href: '#/salud' },
  goals: { icon: 'trophy', label: 'access_goals', href: '#/metas' },
};
export function accessOrder() {
  const saved = (state.accessOrder || []).filter(x => KID_ACCESS.includes(x));
  return [...new Set(saved), ...KID_ACCESS.filter(x => !saved.includes(x))];
}

function accesses() {
  const dots = {
    menu: state.requests.some(r => r.kind === 'meal' && r.status === 'declined' && r.proposedDate),
    goals: state.goals.some(g => g.memberId === state.me.id && g.status === 'reached'),
  };
  return `<div class="lbl">${esc(t('access_title'))}</div>
  <div class="acc">
    ${accessOrder().map(id => {
      const a = ACCESS_LOOK[id];
      const [bg, fg] = TILE[id] || TILE.home;
      return `<a href="${a.href}"><span class="tile" style="background:${bg};color:${fg}">${li(id, 22)}</span><span>${esc(t(a.label))}</span>${dots[id] ? '<i class="reddot"></i>' : ''}</a>`;
    }).join('')}
    <a href="#/ordenar"><span class="tile" style="background:var(--s2);color:var(--muted)">${li('sort', 22)}</span><span>${esc(t('access_order'))}</span></a>
  </div>`;
}

function mealToday() {
  const day = state.menu[today()]?.meals || {};
  const meals = ['breakfast', 'lunch', 'dinner'].map(k => day[k] && { k, ...day[k] }).filter(Boolean);
  if (!meals.length) return '';
  return `<div class="lbl">${esc(t('menu_today'))}</div><div class="card list">
    ${meals.map(m => {
      const cook = m.cookId ? nameOf(state.members, m.cookId) : '';
      const sub = [m.time ? fmtTime(m.time) : '', cook ? `${t('menu_today_cooks')} ${cook}` : ''].filter(Boolean).join(' · ');
      return `<a class="row2" href="#/menu"><span class="ico">${ic('fork', 20)}</span><span class="info"><span class="t">${esc(m.title)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</span></a>`;
    }).join('')}
  </div>`;
}

function myTasksCard(list, sl, label) {
  const done = list.filter(x => x.done).length;
  return `<div class="lbl">${esc(label)}${list.length ? `<span>${esc(t('tasks_n_of_m', done, list.length))}</span>` : ''}</div>
  <div class="card list">${list.length ? list.map(x => taskRow(x, sl)).join('') : `<p class="empty">${esc(t('kid_tasks_none'))}</p>`}</div>`;
}

function goalCard() {
  const g = activeGoal(state.goals, state.me.id);
  if (!g) return `<div class="lbl">${esc(t('kid_your_goal'))}</div><div class="card"><p class="empty">${esc(t('kid_no_goal'))}</p></div>`;
  const p = Math.min(goalProgress(g, state.me), g.target || 100);
  const pct = Math.round(100 * p / (g.target || 100));
  const reached = g.status === 'reached' || p >= (g.target || 100);
  return `<div class="lbl">${esc(t('kid_your_goal'))}</div>
  <div class="goal card"><b>${ic(g.icon || 'gift', 20)} ${esc(g.title)}</b>
    <small>${esc(reached ? t('kid_goal_reached') : t('kid_goal_progress', p, g.target || 100, (g.target || 100) - p))}</small>
    <div class="prog"><i style="width:${pct}%"></i></div></div>`;
}

function askCard() {
  const waiting = state.requests.filter(r => r.status === 'waiting').length;
  return `<div class="lbl">${esc(t('kid_ask_parents'))}</div>
  <div class="mini">
    <a class="stat" href="#/pedir/super">${ic('cart', 26)}<span>${esc(t('kid_ask_super'))}</span></a>
    <a class="stat" href="#/pedir/permiso">${ic('raise_hand', 26)}<span>${esc(t('kid_ask_permission'))}</span></a>
  </div>
  <a class="row mt8" href="#/pedidos"><span class="txt"><span class="t">${esc(waiting ? t('kid_my_requests_n', waiting) : t('kid_my_requests'))}</span></span><span class="chev">›</span></a>`;
}

// 3.0.0 · tarjeta azul de puntos del hijo (igual que Android: puntos, lugar y meta)
function kidHero() {
  const me = state.members.find(m => m.id === state.me.id) || state.me;
  if (!me?.earnsPoints) return '';
  const pts = me.points || 0;
  const rankers = state.members.filter(m => m.role !== 'admin' && m.earnsPoints && !m.removed)
    .map(m => ({ id: m.id, p: weekPoints(state.tasks, m.id) })).sort((a, b) => b.p - a.p);
  const place = rankers.findIndex(r => r.id === me.id) + 1;
  const showPlace = state.family?.rankingVisible !== false && rankers.length > 1 && place > 0;
  const g = activeGoal(state.goals, me.id);
  let goal = '';
  if (g) {
    const target = g.target || 100;
    const p = Math.min(goalProgress(g, me), target);
    const reached = g.status === 'reached' || p >= target;
    goal = `<div class="goal"><span>${esc(t('kid_goal_label', g.title))}</span><span>${esc(reached ? t('kid_goal_reached') : t('kid_goal_left', target - p))}</span></div>
      <div class="bar"><i style="width:${Math.round(100 * p / target)}%"></i></div>`;
  }
  return `<a class="kidhero" href="#/metas"><div class="row1"><div><small>${esc(t('kid_your_points'))}</small><div class="pts">${pts}</div></div>
    ${showPlace ? `<span class="place">${esc(t('kid_place_family', place))}</span>` : ''}</div>${goal}</a>`;
}

// 28 nov: mismo orden que Android (Accesos, Citas de hoy, Hoy se come, Próximo viaje, Tareas)
function familyView(sl) {
  const me = state.me.id;
  const d = today();
  const todayAppts = apptsOn(state.appts, d);
  const mine = byTime(todayTasks(state.tasks, me), sl);
  const kids = state.members.filter(m => !m.removed);
  const progress = kids.map(m => {
    const list = todayTasks(state.tasks, m.id);
    const done = list.filter(x => x.done).length;
    const pct = list.length ? Math.round(100 * done / list.length) : 0;
    const label = m.id === me ? t('kid_you', m.name) : m.name;
    const pending = list.filter(x => !x.done).map(x => x.title).slice(0, 2).join(' · ');
    return `<div class="who"><div class="ring" style="--p:${pct};--mc:${esc(m.color || '#00696e')}" data-t="${list.length ? `${done}/${list.length}` : '–'}"></div>
      <div class="n">${esc(label)}<small>${esc(list.length ? (pending || t('tasks_all_done')) : t('kid_no_tasks'))}</small></div></div>`;
  }).join('');
  const rankers = state.members.filter(m => m.role !== 'admin' && m.earnsPoints && !m.removed)
    .map(m => ({ m, p: weekPoints(state.tasks, m.id) })).sort((a, b) => b.p - a.p);
  const trip = nextTrip(state.trips, me);
  const tripIn = trip ? daysBetween(d, trip.start) : 0;
  return `
    ${accesses()}
    <div class="lbl">${esc(t('kid_today_home'))}</div>
    <div class="card list">${todayAppts.length ? todayAppts.map(a => apptRow({ ...a, on: d }, me)).join('') : `<p class="empty">${esc(t('kid_nothing_today'))}</p>`}</div>
    ${mealToday()}
    ${trip ? `<div class="lbl">${esc(t('trips_next'))}<span>${esc(tripIn > 0 ? t('trip_in_days', tripIn) : '')}</span></div>
      <a class="trip card" href="#/viaje/${esc(trip.id)}"><b>${ic(trip.icon || 'plane', 22)} ${esc(trip.title)}</b><small>${esc(t('kid_trip_sub'))}</small></a>` : ''}
    ${myTasksCard(mine, sl, t('kid_tasks_today'))}
    <div class="lbl">${esc(t('kid_family_progress'))}</div>
    <div class="card list">${progress}</div>
    ${state.family?.rankingVisible !== false && rankers.length > 1 ? `
      <div class="lbl">${esc(t('kid_ranking'))}</div>
      <div class="card list">${rankers.map((r, i) => `<div class="who">${avatar(r.m, 30)}<div class="n">${esc(r.m.name)}</div><b class="pts">${r.p} ${ic('star', 14)}</b>${i === 0 && r.p > 0 ? ic('trophy', 18) : ''}</div>`).join('')}</div>` : ''}
    <p class="foot">${esc(t('kid_privacy', state.me.name))}</p>`;
}

function meView(sl) {
  const me = state.me.id;
  const enf = state.enfoque;
  let tasksHtml;
  if (enf.enabled) {
    const per = Math.max(1, Math.min(5, enf.prioritiesPerDay || 3));
    const list = ranked(state.tasks, me, sl).slice(0, per).map(r => r.task);
    tasksHtml = myTasksCard(list, sl, t('prio_title')) +
      `<a class="btn tonal block mt8" href="#/empezar">${ic('focus', 18)} ${esc(t('start_help'))}</a>`;
  } else {
    tasksHtml = myTasksCard(byTime(todayTasks(state.tasks, me), sl), sl, t('kid_tasks_today'));
  }
  const next = nextAppts(state.appts, me, 45, 4);
  return `
    ${tasksHtml}
    ${(state.members.find(m => m.id === state.me.id) || state.me)?.earnsPoints ? '' : goalCard()}
    <div class="lbl">${esc(t('kid_next_appts'))}</div>
    <div class="card list">${next.length ? next.map(a => apptRow(a, me, { showDay: true })).join('') : `<p class="empty">${esc(t('kid_nothing_today'))}</p>`}</div>
    ${askCard()}`;
}

export function renderHome(root) {
  const view = homeView();
  const sl = slotsOf(state.enfoque);
  const title = view === 'family' ? t('home_hello', state.me.name) : t('kid_your_things', state.me.name);
  root.innerHTML = `<main class="screen app">${header(title)}${dayStyleCard()}${state.tasksLoaded ? yesterdayCard() : ''}${modeSwitch(view)}
    ${state.tasksLoaded ? kidHero() : ''}${!state.tasksLoaded ? '<div class="spin center-spin"></div>' : view === 'family' ? familyView(sl) : meView(sl)}
  </main>`;
  bindYesterday(root, () => renderHome(root));
  bindDayStyle(root);
  root.querySelectorAll('#mode button').forEach(b => b.onclick = () => { setHomeView(b.dataset.v); renderHome(root); });
}

export { taskRow, apptRow };

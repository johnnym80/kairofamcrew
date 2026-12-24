// Reglas de tareas y citas, copiadas de Android (Task.kt, Appointment.kt, Enfoque.kt). Sin IA.
import { today, parseDay, daysBetween, nowHHMM, tsMillis, weekStart, iso } from './ui.js';

// ---------- Tareas ----------

export const steps = t => Object.entries(t.subtasks || {})
  .map(([id, s]) => ({ id, ...s }))
  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

export const doers = t => t.team ? (t.assignees || []) : [t.assignee].filter(Boolean);
export const isFor = (t, me) => !!me && (t.team ? (t.assignees || []).includes(me) : t.assignee === me);
export const shownPoints = t => t.team ? (t.pointsEach || 0) : (t.points || 0);
export const pointsFor = (t, me) => t.team ? ((t.assignees || []).includes(me) ? (t.pointsEach || 0) : 0) : (t.assignee === me ? (t.points || 0) : 0);

/** Franjas de esta persona (Enfoque). Iniciales: 6 a 12, 12 a 6 y 6 a 10. */
export function slotsOf(enfoque) {
  return {
    morning: enfoque?.morning ?? 6, afternoon: enfoque?.afternoon ?? 12,
    night: enfoque?.night ?? 18, nightEnd: enfoque?.nightEnd ?? 22,
  };
}
export function slotOfTime(hhmm, sl) {
  const h = Number(String(hhmm).split(':')[0]);
  return h < sl.afternoon ? 'morning' : h < sl.night ? 'afternoon' : 'night';
}
export function currentSlot(sl, hhmm = nowHHMM()) {
  const h = Number(hhmm.split(':')[0]);
  return h < sl.morning ? 'night' : slotOfTime(hhmm, sl);
}
export function effectiveSlot(t, sl) {
  if (t.scheduleType === 'flexible') return t.slot || null;
  if (t.scheduleType === 'fixed' && t.time) return slotOfTime(t.time, sl);
  return null;
}

const doneDay = t => t.doneAt ? iso(new Date(tsMillis(t.doneAt))) : null;

/** Tareas de [me] para hoy: las de hoy y las hechas hoy (se quedan tachadas). */
export function todayTasks(tasks, me, d = today()) {
  return tasks.filter(t => isFor(t, me) && !t.droppedAt).filter(t => t.done ? doneDay(t) === d : t.day === d);
}

/** Prioridades de hoy: orden fijo de 5 criterios (Enfoque.ranked). */
export function ranked(tasks, me, sl) {
  const now = nowHHMM(), d = today(), cur = currentSlot(sl, now);
  const R = ['DEADLINE', 'TIME', 'SLOT', 'OTHERS', 'YESTERDAY', 'MOVED', 'NONE'];
  const reasonOf = t =>
    t.realDeadline && t.day === d ? 'DEADLINE'
    : t.scheduleType === 'fixed' && t.time && t.time >= now ? 'TIME'
    : t.scheduleType === 'flexible' && t.slot === cur ? 'SLOT'
    : t.createdBy !== me ? 'OTHERS'
    : t.originalDay && t.originalDay < d ? 'YESTERDAY'
    : (t.movedCount || 0) > 0 ? 'MOVED' : 'NONE';
  return todayTasks(tasks, me, d).map(t => ({ task: t, reason: reasonOf(t) })).sort((a, b) =>
    (a.task.done - b.task.done)
    || ((a.task.scheduleType === 'none') - (b.task.scheduleType === 'none'))
    || (R.indexOf(a.reason) - R.indexOf(b.reason))
    || (a.reason === 'TIME' ? (a.task.time || '99').localeCompare(b.task.time || '99') : 0)
    || ((b.task.movedCount || 0) - (a.task.movedCount || 0))
    || ((a.task.createdAt?.seconds ?? 9e12) - (b.task.createdAt?.seconds ?? 9e12)));
}

/** Orden para "Tus tareas de hoy" sin Enfoque: pendientes por hora o franja, hechas al final. */
export function byTime(list, sl) {
  const rank = t => t.time || ({ morning: '06', afternoon: '12', night: '18' }[effectiveSlot(t, sl)] ?? '99');
  return [...list].sort((a, b) => (a.done - b.done) || rank(a).localeCompare(rank(b)));
}

/** Puntos ganados esta semana (lunes a hoy), para el ranking. */
export function weekPoints(tasks, memberId) {
  const start = parseDay(weekStart()).getTime();
  return tasks.filter(t => t.done && tsMillis(t.doneAt) >= start).reduce((s, t) => s + pointsFor(t, memberId), 0);
}

/** Meta activa de un hijo: la que espera aprobación primero. */
export function activeGoal(goals, memberId) {
  return goals.filter(g => g.memberId === memberId && g.status !== 'approved')
    .sort((a, b) => (a.status === 'reached' ? 0 : 1) - (b.status === 'reached' ? 0 : 1))[0] || null;
}
export const goalProgress = (g, member) => Math.max(0, (member?.points || 0) - (g.startPoints || 0));

// ---------- Citas ----------

/** Si la cita cae en [d], contando sus repeticiones. */
export function occursOn(a, d) {
  if (!a.day || d < a.day) return false;
  if (d === a.day) return true;
  const n = daysBetween(a.day, d);
  const s = parseDay(a.day), x = parseDay(d);
  const months = (x.getFullYear() - s.getFullYear()) * 12 + x.getMonth() - s.getMonth();
  // 3.0.3 · cada 2 meses y personalizada ('custom:week:2:1,3,5' = cada 2 semanas, lun, mié y vie)
  if (typeof a.repeat === 'string' && a.repeat.startsWith('custom:')) {
    const [, unit, ev, ds] = a.repeat.split(':');
    const every = Math.max(1, parseInt(ev, 10) || 1);
    if (unit === 'day') return n % every === 0;
    if (unit === 'month') return x.getDate() === s.getDate() && months % every === 0;
    if (unit === 'year') return x.getDate() === s.getDate() && x.getMonth() === s.getMonth() && ((x.getFullYear() - s.getFullYear()) % every === 0);
    // semanas: lunes como inicio
    const dowS = (s.getDay() + 6) % 7, dowD = (x.getDay() + 6) % 7;
    const weeks = Math.floor((n + dowS - dowD) / 7);
    const days = (ds || '').split(',').map((x) => parseInt(x, 10)).filter((x) => x >= 1 && x <= 7);
    const want = days.length ? days : [dowS + 1];
    return want.includes(dowD + 1) && weeks % every === 0;
  }
  switch (a.repeat) {
    case 'daily': return true;
    case 'bimonthly': return x.getDate() === s.getDate() && months % 2 === 0;
    case 'weekly': return n % 7 === 0;
    case 'biweekly': return n % 14 === 0;
    case 'monthly': return x.getDate() === s.getDate();
    case 'semiannual': return x.getDate() === s.getDate() && (((x.getFullYear() - s.getFullYear()) * 12 + x.getMonth() - s.getMonth()) % 6 === 0);
    case 'yearly': return x.getDate() === s.getDate() && x.getMonth() === s.getMonth();
    default: return false;
  }
}
export const involves = (a, me) => (a.forWho || []).includes(me) || (a.drivers || []).includes(me);

/** Citas de un día, por hora. Los hijos nunca ven las de trabajo ni las privadas (lo filtran las reglas). */
export function apptsOn(appts, d, me = null) {
  return appts.filter(a => occursOn(a, d) && a.type !== 'work' && (!me || involves(a, me)))
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
}

/** Próximas citas de [me] desde hoy, hasta [days] días. */
export function nextAppts(appts, me, days = 30, max = 4) {
  const out = [];
  for (let i = 0; i < days && out.length < max; i++) {
    const d = iso(new Date(Date.now() + i * 86400000));
    apptsOn(appts, d, me).forEach(a => { if (i > 0 || (a.time || '') >= nowHHMM()) out.push({ ...a, on: d }); });
  }
  return out.slice(0, max);
}

// ---------- Viajes ----------

export function nextTrip(trips, me) {
  const d = today();
  return trips.filter(t => (t.end || t.start) >= d && (!me || !(t.people?.length) || t.people.includes(me)))
    .sort((a, b) => (a.start || '').localeCompare(b.start || ''))[0] || null;
}

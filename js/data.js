// Datos de la familia que ve un hijo, en vivo y con copia local (funciona sin internet).
// Las mismas consultas que Android, para que las reglas de Firestore las dejen pasar.
import { firebase } from './firebase.js';
import { addDays, weekStart, today } from './ui.js';

export const state = {
  ready: false,
  fid: null, uid: null, me: null, family: null, members: [],
  tasks: [], tasksLoaded: false,
  appts: [], apptsLoaded: false,
  goals: [], requests: [], notices: [], noticesLoaded: false,
  menu: {}, recipes: {}, trips: [], shopping: [], // 3.0.3 · recipes: id → receta (para verla en su idioma)
  accessOrder: [], // v2 · 27 nov: orden de los accesos de esta persona (private/home), el mismo de Android
  enfoque: { loaded: false, enabled: null, prioritiesPerDay: 3 },
  apptNotes: [], // 11 dic · notas de las citas donde está o que escribió
};

const listeners = new Set();
let raf = 0;
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function changed() {
  if (raf) return;
  raf = requestAnimationFrame(() => { raf = 0; listeners.forEach(fn => { try { fn(state); } catch (e) { console.error(e); } }); });
}

let unsubs = [];
let started = null;

/** Arranca (una vez por familia y persona) las escuchas de lo que ve este hijo. */
export async function startData(session) {
  state.me = session.me;
  state.family = session.family;
  state.members = session.members;
  const key = `${session.familyId}|${session.me.id}`;
  if (started === key) { changed(); return; }
  stopData();
  started = key;
  state.fid = session.familyId;
  state.uid = session.uid;
  const { db, fs } = await firebase();
  const fam = (...p) => fs.collection(db, 'families', state.fid, ...p);
  const me = session.me.id;

  // Tareas y citas: lo visible para todos más aquello donde participa.
  const union = (name, setter) => {
    let a = [], b = [];
    const emit = () => { const map = new Map(); [...a, ...b].forEach(d => map.set(d.id, d)); setter([...map.values()]); };
    unsubs.push(
      fs.onSnapshot(fs.query(fam(name), fs.where('visibility', '==', 'all')), s => { a = s.docs.map(d => ({ id: d.id, ...d.data() })); emit(); }, () => {}),
      fs.onSnapshot(fs.query(fam(name), fs.where('people', 'array-contains', me)), s => { b = s.docs.map(d => ({ id: d.id, ...d.data() })); emit(); }, () => {}),
    );
  };
  union('tasks', list => { state.tasks = list.filter(t => !t.droppedAt); state.tasksLoaded = true; changed(); });
  union('appointments', list => { state.appts = list; state.apptsLoaded = true; changed(); });
  // 11 dic · notas de las citas: donde va, donde lleva o las que escribió (las reglas no dejan leer otras)
  {
    const parts = [[], [], []];
    const emit = () => { const map = new Map(); parts.flat().forEach(d => map.set(d.id, d)); state.apptNotes = [...map.values()]; changed(); };
    [['forWho', 'array-contains'], ['drivers', 'array-contains'], ['createdBy', '==']].forEach(([f, op], i) => unsubs.push(
      fs.onSnapshot(fs.query(fam('apptNotes'), fs.where(f, op, me)), s => { parts[i] = s.docs.map(d => ({ id: d.id, ...d.data() })); emit(); }, () => {}),
    ));
  }

  unsubs.push(
    fs.onSnapshot(fam('goals'), s => { state.goals = s.docs.map(d => ({ id: d.id, ...d.data() })); changed(); }, () => {}),
    fs.onSnapshot(fs.query(fam('requests'), fs.where('createdBy', '==', me)), s => {
      state.requests = s.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((x, y) => (y.createdAt?.seconds ?? 9e12) - (x.createdAt?.seconds ?? 9e12));
      changed();
    }, () => {}),
    fs.onSnapshot(fs.query(fam('notices'), fs.where('to', '==', me)), s => {
      state.notices = s.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((x, y) => (y.createdAt?.seconds ?? 9e12) - (x.createdAt?.seconds ?? 9e12));
      state.noticesLoaded = true;
      changed();
    }, () => {}),
    fs.onSnapshot(fs.query(fam('menu'), fs.where(fs.documentId(), '>=', addDays(weekStart(today()), -7))), s => {
      const m = {}; s.docs.forEach(d => { m[d.id] = d.data(); }); state.menu = m; changed();
    }, () => {}),
    fs.onSnapshot(fam('recipes'), s => { const m = {}; s.docs.forEach(d => { m[d.id] = { id: d.id, ...d.data() }; }); state.recipes = m; changed(); }, () => {}),
    fs.onSnapshot(fam('trips'), s => { state.trips = s.docs.map(d => ({ id: d.id, ...d.data() })); changed(); }, () => {}),
    fs.onSnapshot(fam('shopping'), s => { state.shopping = s.docs.map(d => ({ id: d.id, ...d.data() })); changed(); }, () => {}),
    fs.onSnapshot(fs.doc(db, 'families', state.fid, 'members', me, 'private', 'home'), s => {
      const o = s.exists() ? s.data().accessOrder : null;
      state.accessOrder = Array.isArray(o) ? o.filter(x => typeof x === 'string') : [];
      changed();
    }, () => {}),
    fs.onSnapshot(fs.doc(db, 'families', state.fid, 'members', me, 'private', 'enfoque'), s => {
      const d = s.exists() ? s.data() : {};
      state.enfoque = { loaded: true, enabled: d.enabled ?? null, prioritiesPerDay: d.prioritiesPerDay ?? 3, ...d };
      changed();
    }, () => {}),
  );
  state.ready = true;
  changed();
}

/** La sesión trajo miembros o familia nuevos. */
export function updateSession(session) {
  state.me = session.me; state.family = session.family; state.members = session.members;
  changed();
}

export function stopData() {
  unsubs.forEach(u => { try { u(); } catch {} });
  unsubs = [];
  started = null;
  state.ready = false;
}

// ---------- Escrituras ----------

async function ref(...path) {
  const { db, fs } = await firebase();
  return { r: fs.doc(db, 'families', state.fid, ...path), fs, db };
}

/** Marca o desmarca un paso. Al marcar el último, la tarea queda hecha (igual que Android). */
export async function setStepDone(task, stepId, done) {
  const { r, fs } = await ref('tasks', task.id);
  const me = state.me.id;
  const subs = task.subtasks || {};
  const changes = {
    [`subtasks.${stepId}.done`]: done,
    [`subtasks.${stepId}.doneBy`]: done ? me : null,
    [`subtasks.${stepId}.doneAt`]: done ? fs.Timestamp.now() : null,
  };
  const lastOne = done && Object.entries(subs).every(([id, s]) => s.done || id === stepId);
  if (lastOne) Object.assign(changes, completeFields(task, fs));
  await fs.updateDoc(r, changes);
  return lastOne;
}

function completeFields(task, fs) {
  const c = {
    done: true, doneAt: fs.Timestamp.now(), doneBy: state.me.id,
    runningSince: null, runningSub: null, runningBy: null, pausedAt: null, pausedSub: null,
  };
  // El reloj corriendo se guarda antes de cerrar.
  if (task.runningSince) {
    const secs = Math.max(0, Math.round((Date.now() - task.runningSince.toMillis()) / 1000));
    if (task.runningSub) c[`subtasks.${task.runningSub}.seconds`] = fs.increment(secs);
    else c.seconds = fs.increment(secs);
  }
  return c;
}

/** Completar. Los puntos y la siguiente repetición los cierra el teléfono de un papá. */
export async function completeTask(task) {
  const { r, fs } = await ref('tasks', task.id);
  await fs.updateDoc(r, completeFields(task, fs));
}

export async function reopenTask(task) {
  const { r, fs } = await ref('tasks', task.id);
  await fs.updateDoc(r, { done: false, doneAt: null, doneBy: null });
}

/** "Yo la hago" en una tarea para cualquiera. */
export async function takeTask(task) {
  const { r, fs } = await ref('tasks', task.id);
  const people = [...new Set([state.me.id, task.createdBy].filter(Boolean))];
  await fs.updateDoc(r, { assignee: state.me.id, assignedBy: state.me.id, people, updatedAt: fs.serverTimestamp() });
}

/** TAR‑9: la primera vez que alguien del equipo abre la tarea. */
export async function markSeen(task) {
  if (!task.team || task.seenBy?.[state.me.id]) return;
  const { r, fs } = await ref('tasks', task.id);
  fs.updateDoc(r, { [`seenBy.${state.me.id}`]: fs.serverTimestamp() }).catch(() => {});
}

export async function markNoticesRead(ids) {
  if (!ids.length) return;
  const { db, fs } = await firebase();
  const batch = fs.writeBatch(db);
  ids.forEach(id => batch.update(fs.doc(db, 'families', state.fid, 'notices', id), { read: true }));
  batch.commit().catch(() => {});
}

export async function deleteNotice(id) {
  const { r, fs } = await ref('notices', id);
  fs.deleteDoc(r).catch(() => {});
}

/** TAR‑11 "Ya voy": aviso para el papá y el recordatorio queda respondido. */
export async function nudgeAck(notice) {
  const { db, fs } = await firebase();
  const admin = notice.args?.[3] || notice.from;
  const batch = fs.writeBatch(db);
  batch.set(fs.doc(fs.collection(db, 'families', state.fid, 'notices')), {
    to: admin, from: state.me.id, kind: 'nudge_ack', key: 'nudge_ack',
    args: [state.me.name, notice.args?.[1] || ''], title: '', text: '',
    refId: notice.refId || null, refType: 'task', read: false, createdAt: fs.serverTimestamp(),
  });
  batch.update(fs.doc(db, 'families', state.fid, 'notices', notice.id), { answered: true, read: true });
  await batch.commit();
}

/** v2 · Guarda el orden de los accesos de Inicio (vacío = el de siempre). */
export async function saveAccessOrder(order) {
  state.accessOrder = order;
  changed();
  const { db, fs } = await firebase();
  await fs.setDoc(fs.doc(db, 'families', state.fid, 'members', state.me.id, 'private', 'home'),
    { accessOrder: order, updatedAt: fs.serverTimestamp() }, { merge: true });
}

export async function setEnfoque(fields) {
  const { db, fs } = await firebase();
  await fs.setDoc(fs.doc(db, 'families', state.fid, 'members', state.me.id, 'private', 'enfoque'),
    { ...fields, updatedAt: fs.serverTimestamp() }, { merge: true });
}

// ---------- Reloj de la tarea (Empezar, Pausar) ----------

function stopClockFields(task, fs) {
  const c = { runningSince: null, runningSub: null, runningBy: null };
  if (task.runningSince) {
    const secs = Math.max(0, Math.round((Date.now() - task.runningSince.toMillis()) / 1000));
    if (task.runningSub) c[`subtasks.${task.runningSub}.seconds`] = fs.increment(secs);
    else c.seconds = fs.increment(secs);
  }
  return c;
}

export async function startClock(task) {
  const { r, fs } = await ref('tasks', task.id);
  // Con pasos, el reloj corre en el primer paso pendiente (igual que Android).
  const sub = Object.entries(task.subtasks || {}).filter(([, s]) => !s.done)
    .sort((a, b) => (a[1].order ?? 0) - (b[1].order ?? 0))[0]?.[0] || null;
  await fs.updateDoc(r, { ...stopClockFields(task, fs), runningSince: fs.Timestamp.now(), runningSub: task.pausedSub || sub, runningBy: state.me.id, pausedAt: null, pausedSub: null });
}

export async function pauseClock(task) {
  const { r, fs } = await ref('tasks', task.id);
  await fs.updateDoc(r, { ...stopClockFields(task, fs), pausedAt: fs.Timestamp.now(), pausedBy: state.me.id, pausedSub: task.runningSub || null });
}

// ---------- Mover una tarea (Reorganizar) ----------

/** Un hijo solo pasa a "Más tarde hoy" una tarea que le asignaron; lo demás lo pide (RequestKind.MOVE). */
export async function moveTask(task, day, { counts, scheduleType, slot } = {}) {
  const { r, fs } = await ref('tasks', task.id);
  const changes = { day, updatedAt: fs.serverTimestamp() };
  if (counts) changes.movedCount = (task.movedCount || 0) + 1;
  if (!task.originalDay && task.day && task.day !== day) changes.originalDay = task.day;
  if (scheduleType) changes.scheduleType = scheduleType;
  if (slot) changes.slot = slot;
  await fs.updateDoc(r, changes);
}

export async function addSteps(task, titles) {
  const { r, fs } = await ref('tasks', task.id);
  let order = Math.max(-1, ...Object.values(task.subtasks || {}).map(s => s.order ?? 0)) + 1;
  const changes = {};
  titles.map(x => x.trim()).filter(Boolean).forEach(title => {
    const id = Math.random().toString(36).slice(2, 10);
    changes[`subtasks.${id}`] = { title, done: false, order: order++, addedBy: state.me.id, seconds: 0 };
  });
  if (Object.keys(changes).length) await fs.updateDoc(r, changes);
}

export async function askHelp(task, to) {
  const { r, fs } = await ref('tasks', task.id);
  const changes = { helpTo: to, helpFrom: state.me.id, helpStatus: 'waiting', helpDeclined: [], helpAskedAt: fs.Timestamp.now() };
  if (to) changes.people = fs.arrayUnion(to);
  await fs.updateDoc(r, changes);
}

export async function dropTask(task) {
  const { r, fs } = await ref('tasks', task.id);
  await fs.updateDoc(r, { droppedAt: fs.Timestamp.now(), runningSince: null, runningSub: null, runningBy: null });
}

// ---------- Pedidos ----------

export async function createRequest(fields) {
  const { db, fs } = await firebase();
  await fs.setDoc(fs.doc(fs.collection(db, 'families', state.fid, 'requests')),
    { ...fields, createdBy: state.me.id, status: 'waiting', createdAt: fs.serverTimestamp() });
}

export async function editRequest(id, fields) {
  const { r, fs } = await ref('requests', id);
  await fs.updateDoc(r, {
    ...fields, status: 'waiting', answeredBy: null, answeredAt: null, reason: '', message: '',
    proposedDate: null, proposedTime: null, editedAt: fs.Timestamp.now(),
  });
}

export async function cancelRequest(id) {
  const { r, fs } = await ref('requests', id);
  await fs.updateDoc(r, { status: 'cancelled', cancelledAt: fs.Timestamp.now() });
}

export async function acceptProposal(id) {
  const { r, fs } = await ref('requests', id);
  await fs.updateDoc(r, { status: 'accepted', acceptedAt: fs.Timestamp.now() });
}

// ---------- Citas (hijo con "Puede crear citas") ----------

export async function createAppointment(fields) {
  const { db, fs } = await firebase();
  const people = [...new Set([...(fields.forWho || []), ...(fields.drivers || []), state.me.id])];
  await fs.setDoc(fs.doc(fs.collection(db, 'families', state.fid, 'appointments')), {
    ...fields, people, visibility: 'all', private: false, status: 'pending', cost: null,
    createdBy: state.me.id, createdAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp(),
  });
}

/** Tarea nueva de un hijo (captura rápida): para él, sin puntos, igual que TaskRepository.create. */
export async function createTask(d) {
  const { db, fs } = await firebase();
  const me = state.me.id;
  const ref = fs.doc(fs.collection(db, 'families', state.fid, 'tasks'));
  await fs.setDoc(ref, {
    title: d.title, notes: d.notes || '', categories: [], assignee: me, people: [me], team: false, assignees: [], pointsEach: 0,
    visibility: 'all', private: false, points: 0, scheduleType: d.time ? 'fixed' : d.day ? 'flexible' : 'none',
    day: d.day || null, time: d.time || null, slot: d.time ? null : d.day ? (d.slot || 'afternoon') : null,
    durationMin: d.durationMin || null, realDeadline: false, repeat: d.repeat || 'none', updatedAt: fs.serverTimestamp(),
    createdBy: me, createdAt: fs.serverTimestamp(), pointsCredited: false, nextCreated: false, done: false, doneAt: null, doneBy: null,
    subtasks: {}, seconds: 0, runningSince: null, runningSub: null, runningBy: null, pausedAt: null, pausedSub: null, assignedBy: me,
  });
  return ref.id;
}

// ---------- Kairo IA (la misma Function de Android) ----------

let aiOff = null;
async function aiSettings() {
  if (aiOff) return aiOff;
  try {
    const { db, fs } = await firebase();
    const s = await fs.getDoc(fs.doc(db, 'families', state.fid, 'settings', 'ai'));
    aiOff = new Set(s.exists() ? (s.data().off || []) : []);
  } catch { aiOff = new Set(); }
  setTimeout(() => { aiOff = null; }, 5 * 60000);
  return aiOff;
}

/** Llama a kairoAi. null = la pantalla sigue con su regla de siempre (sin internet, apagada o al tope). */
export async function ai(fn, input, seconds = 60) {
  if (!navigator.onLine) return null;
  if ((await aiSettings()).has(fn)) return null;
  try {
    const { app } = await firebase();
    const { getFunctions, httpsCallable } = await import(`${(await import('./firebase.js')).SDK}/firebase-functions.js`);
    const call = httpsCallable(getFunctions(app), 'kairoAi', { timeout: seconds * 1000 });
    const lang = document.documentElement.lang.split('-')[0];
    const res = await call({ fid: state.fid, fn, input: { ...input, lang } });
    return res.data?.ok ? res.data.result : null;
  } catch { return null; }
}

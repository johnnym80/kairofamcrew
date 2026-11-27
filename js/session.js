// Entrar a la familia y seguir la sesión, igual que Android (AppViewModel.follow y FamilyRepository).
// Los hijos entran con Auth anónimo usando el código o QR del papá. Sin Google en la web.
import { firebase, IS_DEV } from './firebase.js';

const LOCAL_KEY = IS_DEV ? 'kairo.dev.local' : 'kairo.local';
// appVersion de los teléfonos web: la Function de recordatorios los encuentra por el "web" del inicio.
export const WEB_VERSION = 'web-5';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin I, L, O, 0 ni 1, como Android

// ---------- Lo guardado en este teléfono ----------

export function local() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}'); } catch {}
  if (!s.installId) {
    s.installId = (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '');
    saveLocal(s);
  }
  return s;
}

function saveLocal(s) {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(s)); } catch {}
}

function setLocal(patch) {
  const s = { ...local(), ...patch };
  for (const k of Object.keys(patch)) if (patch[k] == null) delete s[k];
  saveLocal(s);
  return s;
}

export function clearLocal() {
  const { installId } = local();
  saveLocal({ installId });
}

// ---------- Códigos ----------

/** "kx7-q4m", "KAIRO:KX7Q4M" o lo que traiga el QR, a "KX7Q4M". */
export function normalizeCode(raw) {
  const tail = String(raw || '').split(':').pop().split('/').pop().toUpperCase();
  return [...tail].filter(c => ALPHABET.includes(c)).join('');
}

/** "KX7Q4M" a "KX7-Q4M". */
export const prettyCode = code => (code.match(/.{1,3}/g) || []).join('-');

// ---------- Errores con texto listo ----------

export class KairoError extends Error {
  constructor(key) { super(key); this.key = key; }
}

function toKairo(e) {
  if (e instanceof KairoError) return e;
  const code = e?.code || '';
  if (code === 'unavailable' || code === 'auth/network-request-failed' || !navigator.onLine) return new KairoError('error_offline');
  if (code === 'permission-denied') return new KairoError('error_permission');
  return new KairoError('error_generic');
}

/** Los pasos de entrar necesitan internet: si no responde en 20 s, avisa. */
async function online(fn) {
  if (!navigator.onLine) throw new KairoError('error_offline');
  let timer;
  try {
    return await Promise.race([
      fn(),
      new Promise((_, rej) => { timer = setTimeout(() => rej(new KairoError('error_offline')), 20000); }),
    ]);
  } catch (e) {
    throw toKairo(e);
  } finally {
    clearTimeout(timer);
  }
}

function deviceModel() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iPad';
  if (/Android/.test(ua)) return 'Android (web)';
  return 'Navegador';
}

// ---------- Unirse ----------

async function ensureAnon() {
  const { auth, authMod } = await firebase();
  if (auth.currentUser) return auth.currentUser;
  return (await authMod.signInAnonymously(auth)).user;
}

/** Después de escanear o escribir el código. Abre una sesión sin cuenta si hace falta. */
export async function lookupInvite(raw) {
  const code = normalizeCode(raw);
  if (code.length < 6) throw new KairoError('error_code_invalid');
  return online(async () => {
    await ensureAnon();
    const { db, fs } = await firebase();
    const snap = await fs.getDocFromServer(fs.doc(db, 'invites', code));
    if (!snap.exists()) throw new KairoError('error_code_invalid');
    const d = snap.data();
    const inv = {
      code,
      familyId: d.familyId || '',
      familyName: d.familyName || '',
      kind: d.kind || 'join',
      memberId: d.memberId || null,
      memberName: d.memberName || null,
      memberHasGoogle: d.memberHasGoogle === true,
      memberRole: d.memberRole || 'member',
    };
    const expires = d.expiresAt?.toMillis?.() ?? 0;
    if (d.revoked === true || d.usedBy != null || expires <= Date.now()) throw new KairoError('error_code_expired');
    return inv;
  });
}

/** LOG‑3, "Soy hijo o hija": pide entrar y queda en espera de un admin. */
export async function joinAsChild(invite, name) {
  const clean = String(name || '').trim().slice(0, 40);
  if (!clean) throw new KairoError('error_name_needed');
  await online(async () => {
    const user = await ensureAnon();
    const { db, fs } = await firebase();
    await fs.setDoc(fs.doc(db, 'families', invite.familyId, 'joinRequests', user.uid), {
      name: clean,
      kind: 'child',
      model: deviceModel(),
      code: invite.code,
      google: false,
      status: 'pending',
      createdAt: fs.serverTimestamp(),
    });
  });
  setLocal({ familyId: invite.familyId, familyName: invite.familyName, status: 'pending', disconnectedName: null });
}

/** QR de "Conectar otro teléfono" (LOG‑5): entra directo como ese miembro. */
export async function connectThisPhone(invite) {
  if (invite.kind !== 'device' || !invite.memberId) throw new KairoError('error_code_invalid');
  if (invite.memberHasGoogle) throw new KairoError('web_google_member');
  await online(async () => {
    const user = await ensureAnon();
    const { db, fs } = await firebase();
    const accessRef = fs.doc(db, 'families', invite.familyId, 'access', user.uid);
    const has = await fs.getDocFromServer(accessRef).then(s => s.exists()).catch(() => false);
    if (!has) {
      const batch = fs.writeBatch(db);
      batch.update(fs.doc(db, 'invites', invite.code), { usedBy: user.uid, usedAt: fs.serverTimestamp() });
      batch.set(accessRef, {
        memberId: invite.memberId,
        role: invite.memberRole,
        inviteCode: invite.code,
        createdAt: fs.serverTimestamp(),
      });
      batch.set(fs.doc(db, 'users', user.uid), { familyId: invite.familyId, updatedAt: fs.serverTimestamp() });
      try {
        await batch.commit();
      } catch (e) {
        // Sin permiso aquí significa que el código ya se usó, venció o lo anularon.
        if (e?.code === 'permission-denied') throw new KairoError('error_code_expired');
        throw e;
      }
    }
  });
  setLocal({ familyId: invite.familyId, familyName: invite.familyName, status: 'active', disconnectedName: null });
}

/** Deja de esperar y vuelve a la Bienvenida. */
export async function cancelWaiting() {
  const s = local();
  try {
    const { auth, db, fs } = await firebase();
    if (s.familyId && auth.currentUser) {
      await fs.deleteDoc(fs.doc(db, 'families', s.familyId, 'joinRequests', auth.currentUser.uid));
    }
  } catch {}
  clearLocal();
}

// ---------- Seguir la sesión ----------

let stopAll = [];
function stop() { stopAll.forEach(f => { try { f(); } catch {} }); stopAll = []; }

/**
 * Llama a onState con:
 *  { kind: 'welcome' }
 *  { kind: 'loading' }
 *  { kind: 'waiting', familyName, declined }
 *  { kind: 'active', familyId, familyName, uid, access, family, me, members }
 *  { kind: 'disconnected', familyName }
 */
export async function follow(onState) {
  stop();
  const s = local();
  if (s.disconnectedName != null) return onState({ kind: 'disconnected', familyName: s.disconnectedName });

  const { auth, authMod, db, fs } = await firebase();
  await auth.authStateReady();
  const uid = auth.currentUser?.uid;
  if (!s.familyId || !uid) return onState({ kind: 'welcome' });

  const fid = s.familyId;
  const familyName = s.familyName || '';
  onState(s.status === 'pending' ? { kind: 'waiting', familyName, declined: false } : { kind: 'loading' });

  let activeStarted = false;
  let declinedTimer = null;

  const unAccess = fs.onSnapshot(fs.doc(db, 'families', fid, 'access', uid), { includeMetadataChanges: true }, snap => {
    if (snap.exists()) {
      if (local().status !== 'active') setLocal({ status: 'active' });
      if (!activeStarted) {
        activeStarted = true;
        fs.setDoc(fs.doc(db, 'users', uid), { familyId: fid, updatedAt: fs.serverTimestamp() }).catch(() => {});
        followActive(fid, uid, snap.data(), onState);
      }
      return;
    }
    if (local().status === 'pending') return; // la espera la maneja la petición
    if (snap.metadata.fromCache) return; // sin internet todavía
    disconnectThisPhone(familyName, onState); // un admin lo desconectó
  }, () => {});
  stopAll.push(unAccess);

  if (s.status === 'pending') {
    const unReq = fs.onSnapshot(fs.doc(db, 'families', fid, 'joinRequests', uid), { includeMetadataChanges: true }, snap => {
      if (local().status !== 'pending') return;
      if (snap.metadata.fromCache && !snap.exists()) return;
      // Sin petición y sin acceso en el servidor: no lo aceptaron.
      const declined = !snap.exists() || snap.data().status === 'declined';
      clearTimeout(declinedTimer);
      // Al aceptar, la petición se borra un instante antes de que llegue el acceso.
      if (declined) declinedTimer = setTimeout(() => {
        if (local().status === 'pending') onState({ kind: 'waiting', familyName, declined: true });
      }, 2000);
      else onState({ kind: 'waiting', familyName, declined: false });
    }, () => {});
    stopAll.push(unReq, () => clearTimeout(declinedTimer));
  }
}

function followActive(fid, uid, accessData, onState) {
  firebase().then(({ db, fs }) => {
    const { installId } = local();
    const deviceRef = fs.doc(db, 'families', fid, 'devices', `${uid}_${installId}`);
    registerDevice(deviceRef, uid, accessData.memberId);

    let family = null, members = [], revoked = false;
    const emit = () => {
      if (revoked) return;
      const me = members.find(m => m.id === accessData.memberId);
      if (!family || !me) return onState({ kind: 'loading' });
      if (family.name && family.name !== local().familyName) setLocal({ familyName: family.name });
      onState({
        kind: 'active', familyId: fid, familyName: family.name, uid,
        access: accessData, family, me: { ...me, role: accessData.role }, members,
      });
    };
    stopAll.push(
      fs.onSnapshot(fs.doc(db, 'families', fid), snap => { family = snap.exists() ? { id: snap.id, ...snap.data() } : null; emit(); }, () => {}),
      fs.onSnapshot(fs.collection(db, 'families', fid, 'members'), snap => {
        members = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(m => !m.removed);
        emit();
      }, () => {}),
      fs.onSnapshot(deviceRef, snap => {
        if (snap.exists() && snap.data().revoked === true) {
          revoked = true;
          disconnectThisPhone(local().familyName || '', onState);
        }
      }, () => {}),
    );
  });
}

/** Registra este teléfono en la familia, o actualiza su última actividad. */
async function registerDevice(ref, uid, memberId) {
  try {
    const { fs } = await firebase();
    const snap = await fs.getDoc(ref).catch(() => null);
    if (!snap || !snap.exists()) {
      await fs.setDoc(ref, {
        uid, memberId, type: 'phone', model: deviceModel(), appVersion: WEB_VERSION,
        connectedAt: fs.serverTimestamp(), lastActiveAt: fs.serverTimestamp(), revoked: false,
      });
    } else if (snap.data().revoked !== true) {
      await fs.updateDoc(ref, { lastActiveAt: fs.serverTimestamp(), model: deviceModel(), appVersion: WEB_VERSION });
    }
  } catch {}
}

/** LOG‑7: deja de leer la familia, borra la copia local y cierra la sesión. */
let disconnecting = false;
async function disconnectThisPhone(familyName, onState) {
  if (disconnecting) return;
  disconnecting = true;
  stop();
  setLocal({ disconnectedName: familyName, familyId: null, familyName: null, status: null });
  onState({ kind: 'disconnected', familyName });
  try {
    const { auth, authMod, db, fs } = await firebase();
    await new Promise(r => setTimeout(r, 400));
    await fs.terminate(db);
    await fs.clearIndexedDbPersistence(db).catch(() => {});
    await authMod.signOut(auth);
  } catch {}
  // Firestore quedó cerrado: la siguiente acción vuelve a abrir la app limpia.
  disconnecting = false;
}

/** LOG‑7, "Salir" o "Escanear un QR para volver a entrar". */
export function leaveDisconnected() {
  clearLocal();
}

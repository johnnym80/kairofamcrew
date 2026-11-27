// Avisos push en el iPhone (sección 4). El servidor manda el mismo aviso que a Android;
// el service worker (sw.js) arma el texto en el idioma de la app y lo muestra.
import { firebase, SDK } from './firebase.js';
import { vapidKey } from './firebase-config.js';
import { state } from './data.js';
import { local } from './session.js';

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const pushPermission = () => (pushSupported() ? Notification.permission : 'unsupported');
export const hasVapid = () => !!vapidKey;

/** Guarda el token de este teléfono en devices/{uid}_{installId}.fcmToken (igual que Android). */
export async function enablePush() {
  if (!pushSupported() || !vapidKey) return 'unsupported';
  // En iPhone solo se puede pedir con un toque de la persona y con Kairo instalado en la pantalla de inicio.
  const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (perm !== 'granted') return perm;
  const { app, db, fs } = await firebase();
  const { getMessaging, getToken, isSupported } = await import(`${SDK}/firebase-messaging.js`);
  if (!(await isSupported())) return 'unsupported';
  const reg = await navigator.serviceWorker.ready;
  const token = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration: reg });
  if (!token) return 'error';
  const { installId } = local();
  await fs.updateDoc(fs.doc(db, 'families', state.fid, 'devices', `${state.uid}_${installId}`), { fcmToken: token });
  // El service worker necesita el idioma para armar los textos.
  reg.active?.postMessage({ type: 'lang', lang: document.documentElement.lang.split('-')[0] });
  return 'granted';
}

/** Al abrir la app con permiso ya dado: refresca el token por si cambió. */
export async function refreshPush() {
  if (pushPermission() !== 'granted' || !vapidKey || !state.fid) return;
  try { await enablePush(); } catch {}
}

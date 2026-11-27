// Conexión al mismo Firebase que la app de Android.
// Firestore guarda una copia en el teléfono para funcionar sin internet.
import { firebaseConfig } from './firebase-config.js';

export const SDK = 'https://www.gstatic.com/firebasejs/13.4.0';

export const hasConfig = () => Boolean(firebaseConfig.apiKey && firebaseConfig.appId);

let cache = null;

export async function firebase() {
  if (cache) return cache;
  const [{ initializeApp }, auth, fs] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-firestore.js`),
  ]);
  const app = initializeApp(firebaseConfig);
  let db;
  try {
    db = fs.initializeFirestore(app, {
      localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
    });
  } catch {
    db = fs.getFirestore(app); // Si el navegador no deja guardar, funciona solo en línea.
  }
  const a = auth.initializeAuth(app, {
    persistence: [auth.indexedDBLocalPersistence, auth.browserLocalPersistence],
  });
  cache = { app, db, auth: a, authMod: auth, fs };
  return cache;
}

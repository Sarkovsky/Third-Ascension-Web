// Storage: Firebase (Google sign-in, Firestore nations + shared market) when configured,
// otherwise this device's localStorage with a local market.
import { firebaseConfig, MARKET_TICK_MS, SHARED_SHOCK_SCALE } from './firebase-config.js';
import { ensureMarket, newMarket, tick, shock, catchUp } from './market.js';

const V = '11.4.0';
const CDN = `https://www.gstatic.com/firebasejs/${V}`;
const LK = { nation: 'ta.nation.v1', market: 'ta.market.v1', legacy: 'ta.legacy.v1' };
const ls = {
  get(k) { try { const j = localStorage.getItem(k); return j ? JSON.parse(j) : null; } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
};

let activeConfig = firebaseConfig;
let fb = null;          // { auth, db, A (auth module), F (firestore module) }
let user = null;
let unsubMarket = null;

export const cloudAvailable = () => !!activeConfig;
export const currentUser = () => user;
export const isShared = () => !!(fb && user);

function handleFirestoreError(error, operationType, path) {
  const cur = fb?.auth?.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: cur?.uid,
      email: cur?.email,
      emailVerified: cur?.emailVerified,
      isAnonymous: cur?.isAnonymous,
      tenantId: cur?.tenantId,
      providerInfo: cur?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function resolveFirebaseConfig() {
  if (firebaseConfig) return firebaseConfig;
  for (const url of ['./firebase-applet-config.json', '/firebase-applet-config.json']) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const cfg = await res.json();
        if (cfg?.apiKey && cfg?.projectId && cfg.projectId !== 'remixed-project-id') {
          return cfg;
        }
      }
    } catch { /* try next path */ }
  }
  return null;
}

async function testConnection() {
  if (!fb) return;
  try {
    await fb.F.getDocFromServer(fb.F.doc(fb.db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function init(onUser) {
  activeConfig = await resolveFirebaseConfig();
  if (!activeConfig) return 'local';
  try {
    const [{ initializeApp, getApps, getApp }, A, F] = await Promise.all([
      import(`${CDN}/firebase-app.js`),
      import(`${CDN}/firebase-auth.js`),
      import(`${CDN}/firebase-firestore.js`),
    ]);
    const app = getApps().length ? getApp() : initializeApp(activeConfig);
    const databaseId = activeConfig.firestoreDatabaseId;
    let db;
    try {
      db = databaseId
        ? F.initializeFirestore(app, { localCache: F.persistentLocalCache() }, databaseId)
        : F.initializeFirestore(app, { localCache: F.persistentLocalCache() });
    } catch {
      db = databaseId ? F.getFirestore(app, databaseId) : F.getFirestore(app);
    }
    fb = { auth: A.getAuth(app), db, A, F };
    void testConnection();
    A.onAuthStateChanged(fb.auth, u => { user = u; onUser?.(u); });
    return 'cloud';
  } catch (e) {
    console.warn('Firebase unavailable, using local saves', e);
    fb = null;
    return 'local';
  }
}

export async function signIn() {
  if (!fb) throw new Error('Sign-in is not set up yet.');
  const p = new fb.A.GoogleAuthProvider();
  await fb.A.signInWithPopup(fb.auth, p);
}
export async function signOut() { if (fb) await fb.A.signOut(fb.auth); }

/* ---------- legacy / cycles ---------- */
export function loadLegacy() {
  const x = ls.get(LK.legacy);
  return {
    cycles: Number(x?.cycles) || 0,
    boons: Array.isArray(x?.boons) ? [...new Set(x.boons)] : [],
    challenges: Array.isArray(x?.challenges) ? [...new Set(x.challenges)] : [],
    nextChallenge: typeof x?.nextChallenge === 'string' ? x.nextChallenge : 'none',
    hall: Array.isArray(x?.hall) ? x.hall.slice(0, 12) : [],
  };
}
export function saveLegacy(legacy) {
  if (!legacy) return;
  ls.set(LK.legacy, {
    cycles: Number(legacy.cycles) || 0,
    boons: Array.isArray(legacy.boons) ? [...new Set(legacy.boons)] : [],
    challenges: Array.isArray(legacy.challenges) ? [...new Set(legacy.challenges)] : [],
    nextChallenge: typeof legacy.nextChallenge === 'string' ? legacy.nextChallenge : 'none',
    hall: Array.isArray(legacy.hall) ? legacy.hall.slice(0, 12) : [],
  });
}

/* ---------- nation ---------- */
export async function loadNation() {
  if (isShared()) {
    const path = `nations/${user.uid}`;
    try {
      const s = await fb.F.getDoc(fb.F.doc(fb.db, 'nations', user.uid));
      return s.exists() ? JSON.parse(s.data().json) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }
  return ls.get(LK.nation);
}
export async function saveNation(n) {
  ls.set(LK.nation, n);
  if (isShared()) {
    const path = `nations/${user.uid}`;
    try {
      await fb.F.setDoc(fb.F.doc(fb.db, 'nations', user.uid), {
        json: JSON.stringify(n),
        name: String(n.name || '').slice(0, 40),
        ap: Number(n.ap) || 0,
        tier: Number(n.tier) || 1,
        doctrine: String(n.doctrine || 'vigil'),
        updatedAt: fb.F.serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}
export async function deleteNation() {
  ls.del(LK.nation);
  if (isShared()) {
    const path = `nations/${user.uid}`;
    try {
      await fb.F.deleteDoc(fb.F.doc(fb.db, 'nations', user.uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}
export const localNation = () => ls.get(LK.nation);

/* ---------- market ---------- */
const marketRef = () => fb.F.doc(fb.db, 'market', 'global');

// Run fn(market) atomically; returns fn's result. Shared market catches up on time-based ticks first.
async function withMarket(fn, readOnly = false) {
  if (isShared()) {
    const path = 'market/global';
    try {
      if (readOnly) {
        const s = await fb.F.getDoc(marketRef());
        if (s.exists()) {
          const raw = s.data();
          const hasAllKeys = raw?.p && ['he3', 'dmo', 'alloy', 'anti', 'cryo', 'core', 'drive', 'frame'].every(k => raw.p[k] > 0 && Array.isArray(raw.h?.[k]));
          const ticksDue = Math.floor((Date.now() - (raw.lastTick || 0)) / MARKET_TICK_MS);
          if (hasAllKeys && ticksDue <= 0) return fn(raw);
        }
      }
      return await fb.F.runTransaction(fb.db, async tx => {
        const s = await tx.get(marketRef());
        const m = s.exists() ? s.data() : newMarket();
        catchUp(m, Date.now(), MARKET_TICK_MS);
        const out = fn(m);
        tx.set(marketRef(), m);
        return out;
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
  const m = ls.get(LK.market) || newMarket();
  m.lastTick ??= Date.now();
  catchUp(m, Date.now(), MARKET_TICK_MS);
  const out = fn(m);
  ls.set(LK.market, m);
  return out;
}

export async function getMarket() { return withMarket(m => structuredClone(m), true); }
export const marketTrade = fn => withMarket(fn);
export async function marketShock(id, pct, text) {
  const k = isShared() ? SHARED_SHOCK_SCALE : 1;
  return withMarket(m => { shock(m, id, Math.round(pct * k * 10) / 10, text); return structuredClone(m); });
}
// Local market moves once per turn; the shared market moves with time instead.
export async function marketTurn() {
  if (isShared()) return getMarket();
  return withMarket(m => { tick(m); return structuredClone(m); });
}
export function watchMarket(cb) {
  unsubMarket?.(); unsubMarket = null;
  if (!isShared() || !cb) return;
  unsubMarket = fb.F.onSnapshot(
    marketRef(),
    s => { if (s.exists()) cb(ensureMarket(s.data())); },
    error => { handleFirestoreError(error, OperationType.GET, 'market/global'); },
  );
}
export function resetLocalMarket() { ls.del(LK.market); }

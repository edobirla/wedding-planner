// Firebase: accesso con Google e dati condivisi su Firestore.
// La config web non è segreta: chi può leggere o scrivere lo decidono le regole
// di sicurezza nella console Firebase (con gli indirizzi email degli sposi, fuori dal codice).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, getDoc, setDoc, onSnapshot, writeBatch, Bytes,
} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';

import { SNAPSHOT } from './store.js';

const app = initializeApp({
  apiKey: 'AIzaSyCWY3uviI0oRXKGphVxQ3ek8qu1Uuf4tw8',
  authDomain: 'app-matrimonio-f615f.firebaseapp.com',
  projectId: 'app-matrimonio-f615f',
  messagingSenderId: '348730825226',
  appId: '1:348730825226:web:ad5ada877710bff3189df3',
});
const auth = getAuth(app);
// Cache locale: l'app si apre subito e funziona anche senza rete, poi si sincronizza.
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
const WEDDING = doc(db, 'weddings', 'main');

export const currentUser = () => auth.currentUser;
export const logout = () => signOut(auth).then(() => { localStorage.removeItem(SNAPSHOT); location.reload(); });

// ---------- Stato: un documento con il JSON dentro ----------
// ponytail: un solo documento (max 1 MiB, oggi ~100 KB); se due persone salvano nello
// stesso istante vince l'ultima. Dividere in un documento per sezione se diventa un problema.
export const cloudAdapter = {
  async load() {
    const snap = await getDoc(WEDDING);
    return snap.exists() ? JSON.parse(snap.data().json) : null;
  },
  save(state) {
    return setDoc(WEDDING, { json: JSON.stringify(state), updatedAt: state.updatedAt || new Date().toISOString(), by: auth.currentUser?.email || '' });
  },
  subscribe(cb) {
    return onSnapshot(WEDDING, (snap) => {
      if (snap.exists() && !snap.metadata.hasPendingWrites) cb(JSON.parse(snap.data().json));
    });
  },
};

// ---------- File (PDF) a pezzi da ~900 KB, senza Firebase Storage ----------
const CH = 900_000;
export async function cloudPut(id, blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  const n = Math.ceil(buf.length / CH) || 1;
  // Un batch per pezzo: un batch ha un limite di 10 MiB, un PDF può superarlo.
  for (let i = 0; i < n; i++) {
    await setDoc(doc(db, 'files', `${id}_${i}`), { data: Bytes.fromUint8Array(buf.subarray(i * CH, (i + 1) * CH)) });
  }
  await setDoc(doc(db, 'files', id), { n, type: blob.type || 'application/pdf', size: buf.length });
}
export async function cloudGet(id) {
  const meta = await getDoc(doc(db, 'files', id));
  if (!meta.exists()) return null;
  const { n, type } = meta.data();
  const parts = await Promise.all([...Array(n).keys()].map((i) => getDoc(doc(db, 'files', `${id}_${i}`))));
  return new Blob(parts.map((p) => p.data().data.toUint8Array()), { type });
}
export async function cloudHas(id) { return (await getDoc(doc(db, 'files', id))).exists(); }
export async function cloudDel(id) {
  const meta = await getDoc(doc(db, 'files', id));
  if (!meta.exists()) return;
  const b = writeBatch(db);
  for (let i = 0; i < meta.data().n; i++) b.delete(doc(db, 'files', `${id}_${i}`));
  b.delete(doc(db, 'files', id));
  await b.commit();
}

// ---------- Accesso ----------
const userReady = () => new Promise((ok) => { const off = onAuthStateChanged(auth, (u) => { off(); ok(u); }); });

function loginScreen(msg = '') {
  localStorage.removeItem(SNAPSHOT); // senza accesso, niente dati sul dispositivo
  return new Promise((ok) => {
    const el = document.createElement('div');
    el.className = 'login';
    el.innerHTML = `<div class="login-card">
      <img src="icon.svg" alt="" width="72" height="72">
      <h1>Il nostro matrimonio</h1>
      <p class="muted">Accedi con il tuo account Google per vedere e modificare i dati condivisi.</p>
      ${msg ? `<p class="login-err">${msg}</p>` : ''}
      <button class="btn primary" type="button">Accedi con Google</button></div>`;
    document.body.append(el);
    el.querySelector('button').onclick = async () => {
      const p = new GoogleAuthProvider();
      p.setCustomParameters({ prompt: 'select_account' });
      try { await signInWithPopup(auth, p); }
      catch (e) {
        if (/popup-blocked|operation-not-supported/.test(e.code)) return signInWithRedirect(auth, p);
        if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') alert('Accesso non riuscito: ' + e.code);
        return;
      }
      el.remove();
      ok(auth.currentUser);
    };
  });
}

// Aspetta un utente che abbia il permesso di leggere i dati (lo decidono le regole).
// Restituisce lo stato remoto (o null se non esiste ancora).
export async function signInAndLoad() {
  let user = await userReady();
  let msg = '';
  for (;;) {
    if (!user) user = await loginScreen(msg);
    try { return await cloudAdapter.load(); }
    catch (e) {
      if (e.code !== 'permission-denied') throw e;
      msg = `L'account ${user.email} non è autorizzato. Accedi con l'account di uno degli sposi.`;
      await signOut(auth);
      user = null;
    }
  }
}

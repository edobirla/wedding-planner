// Stato dell'app: un unico documento JSON, condiviso su Firestore (js/firebase.js).
// localAdapter resta come fonte per il primo caricamento sul cloud.

import { toast } from './ui.js';

const KEY = 'wedding-planner-v1';

const localAdapter = {
  async load() {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  },
  async save(doc) {
    localStorage.setItem(KEY, JSON.stringify(doc));
  },
  // Aggiorna l'app se i dati cambiano in un'altra scheda (come farà Firebase tra dispositivi).
  subscribe(cb) {
    const h = (e) => { if (e.key === KEY && e.newValue) cb(JSON.parse(e.newValue)); };
    addEventListener('storage', h);
    return () => removeEventListener('storage', h);
  },
};

let adapter = localAdapter;
let state = null;
const listeners = new Set();

export function emptyState() {
  return {
    version: 2,
    meta: { bride: '', groom: '', date: '', time: '', venue: '', place: '', vibe: '', anniversary: '', currency: '€', budgetCap: 0, giftRegistry: '', palette: ['#e5dfd5', '#e0c7bf', '#c7cdbf', '#b0b5a2'] },
    families: [], guests: [], categories: [], expenses: [], payments: [],
    vendors: [], tasks: [], tables: [], lists: {},
    // Playlist per il DJ: songs = [{ id, file, title, src, dur, start, end }] (secondi; file = id su Firestore)
    music: { playlists: ['Cerimonia', 'Aperitivo', 'Cena', 'Taglio della torta', 'Festa'].map((name, i) => ({ id: 'pl' + i, name, songs: [] })) },
  };
}

// Completa i documenti vecchi o importati con i campi mancanti.
function normalize(doc) {
  const base = emptyState();
  const out = { ...base, ...doc, meta: { ...base.meta, ...(doc.meta || {}) }, lists: { ...(doc.lists || {}) } };
  for (const k of ['families', 'guests', 'categories', 'expenses', 'payments', 'vendors', 'tasks', 'tables']) {
    if (!Array.isArray(out[k])) out[k] = [];
  }
  if (!Array.isArray(out.music?.playlists)) out.music = base.music;
  if ((doc.version || 1) < 2) migrateV2(out);
  return out;
}

// v2: menù standard = vegetariano, allergie separate dal menù,
// acquisti e abiti dentro il budget, spese collegate ai fornitori.
function migrateV2(s) {
  for (const g of s.guests) {
    if (g.menu === 'vegetariano') g.menu = 'standard';
    if (g.menu === 'senza_glutine') { g.menu = 'standard'; g.allergy = ['Glutine', g.allergy].filter(Boolean).join(', '); }
    if (g.menu === 'allergie') { g.menu = 'standard'; g.allergy = g.allergy || 'Da specificare'; }
    if (g.menu !== 'vegano') g.menu = 'standard';
  }
  const catId = (name) => {
    let c = s.categories.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!c) { c = { id: uid('c'), name }; s.categories.push(c); }
    return c.id;
  };
  const toExpense = (it, cat, name, cost) => {
    const id = uid('e');
    s.expenses.push({ id, categoryId: catId(cat), name, estimate: cost, dueDate: '', notes: [it.person, it.store, it.notes].filter(Boolean).join(' · '), link: it.link || '' });
    if (it.bought || it.ready) s.payments.push({ id: uid('p'), expenseId: id, date: '', amount: cost, note: 'Pagato' });
  };
  (s.lists.acquisti || []).forEach((it) => toExpense(it, 'Acquisti', it.name, (+it.cost || 0) * (+it.qty || 1)));
  (s.lists.abiti || []).forEach((it) => toExpense(it, s.categories.find((c) => /abiti/i.test(c.name))?.name || 'Abiti', it.item, +it.cost || 0));
  if (!s.categories.some((c) => /acquist/i.test(c.name))) catId('Acquisti');
  delete s.lists.acquisti; delete s.lists.abiti; delete s.lists.lunadimiele;
  // Collega le spese al fornitore con lo stesso nome (es. "Menù (Catering Rossi)" → Catering Rossi).
  const n = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  for (const e of s.expenses) {
    if (e.vendorId) continue;
    const v = s.vendors.find((x) => x.status === 'scelto' && x.name && (n(e.name).includes(n(x.name)) || n(e.vendor) === n(x.name)));
    if (v) e.vendorId = v.id;
    delete e.vendor;
  }
  s.version = 2;
}

// Copia dei dati su questo dispositivo: l'app si disegna subito con questa e intanto
// si collega a Firebase. Finché non è collegata non si salva nulla: le modifiche aspettano
// in coda e si applicano ai dati appena letti, così una copia vecchia non sovrascrive il cloud.
export const SNAPSHOT = 'wedding-snapshot';
export let cloud = null; // modulo firebase.js, quando è pronto
let link = 'attesa'; // attesa | ok | errore
let queue = [];

const keepSnapshot = () => { try { localStorage.setItem(SNAPSHOT, JSON.stringify(state)); } catch { localStorage.removeItem(SNAPSHOT); } };

function receive(doc) {
  const next = normalize(doc);
  if (JSON.stringify(next) === JSON.stringify(state)) return; // niente di nuovo: non ridisegnare
  state = next;
  keepSnapshot();
  emit();
}

async function sync() {
  cloud = await import('./firebase.js');
  adapter = cloud.cloudAdapter;
  let doc = await cloud.signInAndLoad();
  if (!doc) {
    // Primo accesso in assoluto: porta sul cloud i dati di questo dispositivo,
    // altrimenti quelli privati del planner (cartella esclusa da git).
    doc = normalize((await localAdapter.load()) || (await fetchSeed()) || emptyState());
    await adapter.save(doc);
  }
  const old = doc.version;
  receive(doc);
  keepSnapshot();
  if (state.version !== old) await adapter.save(state); // dati aggiornati alla nuova versione
  link = 'ok';
  const waiting = queue;
  queue = [];
  waiting.forEach((fn) => { try { fn(); } catch (e) { console.error(e); alert('Una modifica non è stata salvata: la voce è cambiata su un altro dispositivo.'); } });
  adapter.subscribe(receive);
}

export async function initStore(onSynced) {
  try { state = normalize(JSON.parse(localStorage.getItem(SNAPSHOT))); } catch { state = null; }
  const done = sync().then(onSynced);
  if (!state) return done;
  done.catch((e) => {
    console.error(e);
    link = 'errore';
    if (queue.length) notSaved();
    queue = [];
    addEventListener('online', () => location.reload());
  });
}

const notSaved = () => alert('Senza connessione: puoi guardare i dati, ma la modifica non è stata salvata. Riprova quando torna internet.');

// true se la modifica deve aspettare il collegamento (o non si può fare).
function mustWait(fn) {
  if (link === 'ok') return false;
  if (link === 'errore') notSaved();
  else { queue.push(fn); setTimeout(() => toast('Mi sto collegando: salvo tra un attimo')); }
  return true;
}

export async function fetchSeed() {
  try {
    const r = await fetch('private/seed.json', { cache: 'no-store' });
    return r.ok ? normalize(await r.json()) : null;
  } catch { return null; }
}

export const getState = () => state;

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
// Ridisegna senza modificare i dati (es. stato del lettore musicale).
export const refresh = () => emit();
function emit() { listeners.forEach((fn) => fn(state)); }

// Unico punto di scrittura: modifica lo stato, salva, ridisegna.
export function update(mutator) {
  if (mustWait(() => update(mutator))) return;
  mutator(state);
  state.updatedAt = new Date().toISOString();
  keepSnapshot();
  adapter.save(state).catch(saveFailed);
  emit();
}

export function replaceState(doc) {
  if (mustWait(() => replaceState(doc))) return;
  state = normalize(doc);
  keepSnapshot();
  adapter.save(state).catch(saveFailed);
  emit();
}

function saveFailed(e) {
  console.error(e);
  alert('Salvataggio non riuscito: ' + (e.code || e.message) + '. Ricarica la pagina e riprova.');
}

export const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

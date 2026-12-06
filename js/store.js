// Stato dell'app: un unico documento JSON.
// Oggi è salvato sul dispositivo (localStorage). Per condividerlo con la sposa
// basta sostituire `adapter` con uno che parla con Firebase (vedi README):
// stessa interfaccia load / save / subscribe.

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
  };
}

// Completa i documenti vecchi o importati con i campi mancanti.
function normalize(doc) {
  const base = emptyState();
  const out = { ...base, ...doc, meta: { ...base.meta, ...(doc.meta || {}) }, lists: { ...(doc.lists || {}) } };
  for (const k of ['families', 'guests', 'categories', 'expenses', 'payments', 'vendors', 'tasks', 'tables']) {
    if (!Array.isArray(out[k])) out[k] = [];
  }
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

export async function initStore() {
  let doc = await adapter.load();
  if (!doc) {
    // Primo avvio: prova a caricare i dati privati (cartella esclusa da git).
    doc = await fetchSeed();
    doc = doc || emptyState();
    await adapter.save(doc);
  }
  state = normalize(doc);
  if (state.version !== doc.version) await adapter.save(state); // dati aggiornati alla nuova versione
  adapter.subscribe((remote) => { state = normalize(remote); emit(); });
  return state;
}

export async function fetchSeed() {
  try {
    const r = await fetch('private/seed.json', { cache: 'no-store' });
    return r.ok ? normalize(await r.json()) : null;
  } catch { return null; }
}

export const getState = () => state;

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit() { listeners.forEach((fn) => fn(state)); }

// Unico punto di scrittura: modifica lo stato, salva, ridisegna.
export function update(mutator) {
  mutator(state);
  state.updatedAt = new Date().toISOString();
  adapter.save(state);
  emit();
}

export function replaceState(doc) {
  state = normalize(doc);
  adapter.save(state);
  emit();
}

export const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

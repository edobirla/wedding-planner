// Etichette e calcoli derivati dallo stato (conteggi, totali, scadenze).
import { daysUntil } from './ui.js';

// Il menù standard è vegetariano per tutti. Allergie e intolleranze sono a parte:
// una persona può avere il menù standard o vegano e in più un'allergia.
export const MENUS = [
  ['standard', 'Vegetariano (standard)'],
  ['vegano', 'Vegano'],
];
export const MENU_LABEL = Object.fromEntries(MENUS);
export const MENU_SHORT = { standard: '', vegano: 'VEGAN' };
export const MENU_COLOR = { standard: '#C9C1B4', vegano: '#5F7350', allergy: '#B5806F' };
export const hasAllergy = (g) => !!(g.allergy || '').trim();

export const RSVP = [['attesa', 'In attesa'], ['si', 'Confermato'], ['no', 'Non viene']];
export const RSVP_LABEL = Object.fromEntries(RSVP);
export const RSVP_TAG = { si: 'sage', no: 'rose', attesa: 'sand' };

export const DEFAULT_GROUPS = ['Famiglia sposa', 'Famiglia sposo', 'Amici sposa', 'Amici sposo', 'Chiesa', 'Musicisti', 'Colleghi', 'Altro'];
export const groupsOf = (s) => [...new Set([...DEFAULT_GROUPS, ...s.families.map((f) => f.group).filter(Boolean)])];
export const groupTone = (g = '') => (/sposa/i.test(g) ? 'b' : /sposo/i.test(g) ? '' : /chiesa/i.test(g) ? 'c' : 's');

export const VENDOR_STATUS = [['scelto', 'Scelto'], ['valutazione', 'In valutazione'], ['scartato', 'Scartato']];
export const VENDOR_TAG = { scelto: 'sage', valutazione: 'sand', scartato: 'rose' };
export const PRIORITY = [['alta', 'Alta'], ['media', 'Media'], ['bassa', 'Bassa']];

export const familyMap = (s) => new Map(s.families.map((f) => [f.id, f]));
export const membersOf = (s, famId) => s.guests.filter((g) => g.familyId === famId);

// Persone invitate (non in lista di riserva). `counted` esclude chi ha detto di no.
export function invitedGuests(s, { counted = false } = {}) {
  const fm = familyMap(s);
  return s.guests.filter((g) => {
    const f = fm.get(g.familyId);
    return f && f.status === 'invitati' && (!counted || f.rsvp !== 'no');
  });
}

export function guestStats(s) {
  const fm = familyMap(s);
  const all = invitedGuests(s);
  const counted = all.filter((g) => fm.get(g.familyId).rsvp !== 'no');
  const fams = s.families.filter((f) => f.status === 'invitati');
  const menus = Object.fromEntries(MENUS.map(([k]) => [k, { adulto: 0, bambino: 0 }]));
  counted.forEach((g) => { (menus[g.menu] || menus.standard)[g.type === 'bambino' ? 'bambino' : 'adulto']++; });
  const byRsvp = (r) => all.filter((g) => fm.get(g.familyId).rsvp === r).length;
  return {
    total: counted.length,
    adults: counted.filter((g) => g.type !== 'bambino').length,
    children: counted.filter((g) => g.type === 'bambino').length,
    confirmed: byRsvp('si'),
    declined: byRsvp('no'),
    pending: byRsvp('attesa'),
    families: fams.length,
    invitesSent: fams.filter((f) => f.inviteSent).length,
    invitesToSend: fams.filter((f) => !f.inviteSent && f.rsvp !== 'no').length,
    favors: fams.filter((f) => f.favor && f.rsvp !== 'no').length,
    reserve: s.guests.length - all.length,
    menus,
    allergies: counted.filter(hasAllergy),
    special: counted.filter((g) => g.menu === 'vegano' || hasAllergy(g)),
  };
}

export function paidByExpense(s) {
  const m = new Map();
  s.payments.forEach((p) => m.set(p.expenseId, (m.get(p.expenseId) || 0) + (+p.amount || 0)));
  return m;
}

export function budgetStats(s) {
  const paid = paidByExpense(s);
  const cats = s.categories.map((c) => {
    const ex = s.expenses.filter((e) => e.categoryId === c.id);
    return {
      cat: c, expenses: ex,
      estimate: ex.reduce((a, e) => a + (+e.estimate || 0), 0),
      paid: ex.reduce((a, e) => a + (paid.get(e.id) || 0), 0),
    };
  });
  const estimate = cats.reduce((a, c) => a + c.estimate, 0);
  const totalPaid = s.payments.reduce((a, p) => a + (+p.amount || 0), 0);
  return { cats, estimate, paid: totalPaid, toPay: Math.max(0, estimate - totalPaid), cap: +s.meta.budgetCap || 0, paidMap: paid };
}

// Regali in denaro delle famiglie (campo `donation`).
export function giftStats(s) {
  const fams = s.families.filter((f) => f.status === 'invitati');
  const donors = fams.filter((f) => (+f.donation || 0) > 0);
  const total = donors.reduce((a, f) => a + (+f.donation || 0), 0);
  return { total, donors: donors.length, families: fams.length, avg: donors.length ? total / donors.length : 0 };
}

export function taskStats(s) {
  const done = s.tasks.filter((t) => t.done).length;
  return { done, open: s.tasks.length - done, total: s.tasks.length };
}

// Scadenze: attività non fatte con data + saldi di spese con data di scadenza.
export function deadlines(s) {
  const paid = paidByExpense(s);
  const items = [];
  s.tasks.filter((t) => !t.done && t.due).forEach((t) => items.push({ kind: 'task', id: t.id, title: t.title, date: t.due, sub: t.category }));
  s.expenses.filter((e) => e.dueDate && (+e.estimate || 0) - (paid.get(e.id) || 0) > 0.009).forEach((e) =>
    items.push({ kind: 'expense', id: e.id, title: `Saldo: ${e.name}`, date: e.dueDate, amount: (+e.estimate || 0) - (paid.get(e.id) || 0) }));
  return items.sort((a, b) => a.date.localeCompare(b.date)).map((i) => ({ ...i, days: daysUntil(i.date) }));
}

// Spazio occupato su Firestore (piano gratuito: 1 GiB). Stima dai file elencati nello stato:
// la console Firebase non è leggibile dall'app. ponytail: stima, non il dato reale (scarto di pochi %).
export const STORAGE_LIMIT = 1024 ** 3;
export function storageUsed(s) {
  const pdf = s.vendors.reduce((a, v) => a + (v.docs || []).reduce((b, d) => b + (+d.size || 0), 0), 0);
  // canzoni vecchie senza size: ~192 kbit/s
  const songs = s.music.playlists.reduce((a, p) => a + p.songs.reduce((b, x) => b + (+x.size || (x.dur || 0) * 24000), 0), 0);
  return pdf + songs + JSON.stringify(s).length;
}

export const coupleNames = (s) => {
  const first = (n) => (n || '').split(' ')[0];
  return s.meta.bride || s.meta.groom ? `${first(s.meta.bride)} & ${first(s.meta.groom)}` : 'Il nostro matrimonio';
};

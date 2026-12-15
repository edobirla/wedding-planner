import { initStore, getState, onChange } from './store.js';
import { uploadLocalFiles } from './files.js';
import { icon, esc, openSheet } from './ui.js';
import { VERSION, NOTES } from './version.js';
import { coupleNames, guestStats, taskStats, storageUsed, STORAGE_LIMIT } from './model.js';
import home from './views/home.js';
import guests from './views/guests.js';
import menu from './views/menu.js';
import seating from './views/seating.js';
import gifts from './views/gifts.js';
import budget from './views/budget.js';
import tasks from './views/tasks.js';
import vendors from './views/vendors.js';
import { listViews } from './views/lists.js';
import settings from './views/settings.js';
import more from './views/more.js';
import music from './views/music.js';

const views = { home, invitati: guests, menu, tavoli: seating, regali: gifts, budget, attivita: tasks, fornitori: vendors, musica: music, ...listViews, impostazioni: settings, altro: more };

const NAV = [
  ['Matrimonio', ['home', 'invitati', 'menu', 'tavoli', 'regali']],
  ['Organizzazione', ['budget', 'attivita', 'fornitori', 'programma', 'musica']],
  ['Liste', ['portare', 'piatti', 'idee', 'valigia', 'promesse']],
  ['', ['impostazioni']],
];
const TABS = ['home', 'invitati', 'budget', 'attivita', 'altro'];

let current = 'home';
let param = '';
const main = document.getElementById('view');

function route() {
  const [, id = 'home', p = ''] = location.hash.split('/');
  current = views[id] ? id : 'home';
  param = decodeURIComponent(p);
  render(true);
}

function counts(s) {
  const g = guestStats(s);
  const t = taskStats(s);
  return { invitati: g.total, attivita: t.open || '' };
}

function renderNav() {
  const s = getState();
  const c = counts(s);
  const link = (id, cls = '') => {
    const v = views[id];
    const active = id === current || (id === 'altro' && !TABS.includes(current)) ? 'active' : '';
    return `<a href="#/${id}" class="${active} ${cls}" ${active ? 'aria-current="page"' : ''}>${icon(v.icon)}<span>${esc(v.short || v.title)}</span>${c[id] !== undefined && cls !== 'tab' ? `<span class="count">${c[id]}</span>` : ''}</a>`;
  };
  document.getElementById('side-nav').innerHTML = NAV.map(([label, ids]) =>
    `${label ? `<div class="nav-label">${label}</div>` : '<div style="height:14px"></div>'}${ids.map((id) => link(id)).join('')}`).join('');
  document.getElementById('tab-nav').innerHTML = TABS.map((id) => link(id, 'tab')).join('');
  const names = coupleNames(s);
  document.getElementById('brand-names').textContent = names;
  document.getElementById('top-title').textContent = current === 'home' ? names : (views[current].title);
  document.getElementById('top-settings').innerHTML = icon('settings');
  document.getElementById('side-foot').innerHTML = s.updatedAt
    ? `Salvato su questo dispositivo<br>${new Date(s.updatedAt).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' })}`
    : 'Dati salvati su questo dispositivo';
  document.title = `${views[current].title} · ${names}`;
}

// Avviso in cima a ogni pagina quando lo spazio gratuito di Firebase sta finendo.
function storageAlert(s) {
  const p = storageUsed(s) / STORAGE_LIMIT;
  if (p < 0.8) return '';
  return `<a class="alert" href="#/impostazioni">${icon('file')}<span><b>Spazio online quasi pieno: ${Math.round(p * 100)}%</b>
    ${p >= 0.95 ? 'Non caricare altre canzoni o PDF finché non decidiamo come liberare spazio.' : 'Restano circa ' + Math.round((STORAGE_LIMIT - storageUsed(s)) / 1048576) + ' MB per canzoni e PDF.'}</span></a>`;
}

function render(navigated = false) {
  const s = getState();
  const view = views[current];
  // Conserva il focus (es. mentre si scrive nella ricerca).
  const a = document.activeElement;
  const keep = a && a.id && main.contains(a) ? { id: a.id, start: a.selectionStart, end: a.selectionEnd } : null;
  const y = scrollY;

  // L'animazione d'ingresso solo quando si cambia sezione, non a ogni salvataggio.
  main.classList.toggle('settled', !navigated);
  main.innerHTML = storageAlert(s) + view.render(s, param);
  renderNav();
  view.after?.(main, s);

  if (keep) {
    const el = document.getElementById(keep.id);
    if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(keep.start, keep.end); } catch {} }
  }
  if (navigated) { scrollTo(0, 0); main.focus({ preventScroll: true }); } else scrollTo(0, y);
}

// ---------- Eventi (delegati) ----------
const run = (name, el, e) => {
  const fn = views[current].actions?.[name];
  if (!fn) return;
  const out = fn(el, getState(), e);
  if (out !== false) render();
};

main.addEventListener('click', (e) => {
  const seg = e.target.closest('[data-seg]');
  if (seg) { views[current].seg?.(seg.dataset.seg, seg.dataset.val); render(); return; }
  const el = e.target.closest('[data-action]');
  if (el && main.contains(el)) { e.preventDefault(); run(el.dataset.action, el, e); }
});
main.addEventListener('input', (e) => {
  const el = e.target.closest('[data-search]');
  if (el) { views[current].search?.(el.dataset.search, el.value); render(); }
});
main.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button][data-action]')) { e.preventDefault(); e.target.click(); }
});
main.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]');
  if (el) run(el.dataset.change, el, e);
});

addEventListener('scroll', () => document.querySelector('.topbar').classList.toggle('scrolled', scrollY > 4), { passive: true });
addEventListener('hashchange', route);

// ---------- Aggiornamenti ----------
const showNotes = (notes, onSubmit, submitLabel) => openSheet({
  title: 'Novità', submitLabel, onSubmit,
  body: `<ul class="notes">${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`,
});
async function checkUpdate() {
  if (document.querySelector('dialog[open]')) return; // non interrompere chi sta scrivendo
  try {
    const fresh = await import(`./version.js?${Date.now()}`);
    if (fresh.VERSION === VERSION) return;
    showNotes(fresh.NOTES, () => {
      localStorage.setItem('seenVersion', fresh.VERSION); // le novità le ha appena lette
      // ponytail: niente service worker; riscarico dal server i file già usati e ricarico la pagina.
      const files = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(location.origin));
      Promise.all(files.map((u) => fetch(u, { cache: 'reload' }).catch(() => {}))).then(() => location.reload());
      return false;
    }, 'Aggiorna');
  } catch {} // offline: riprova più tardi
}
addEventListener('visibilitychange', () => document.visibilityState === 'visible' && checkUpdate());
setInterval(checkUpdate, 30 * 60e3);

await initStore(() => { uploadLocalFiles().catch(console.error); });
onChange(() => render());
route();
// Già aggiornata (es. app riaperta): mostra le novità una volta sola.
if (+(localStorage.getItem('seenVersion') || 1) < VERSION) showNotes(NOTES, () => {}, 'Ok');
localStorage.setItem('seenVersion', VERSION);
checkUpdate();

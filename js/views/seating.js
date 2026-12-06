import { icon, esc, num, openSheet, formFields, readFields, toast, emptyBox, norm } from '../ui.js';
import { update, uid, getState } from '../store.js';
import { invitedGuests, familyMap } from '../model.js';

// Ai tavoli si sistemano solo le persone delle famiglie che hanno confermato.
const confirmed = (s) => { const fm = familyMap(s); return invitedGuests(s).filter((g) => fm.get(g.familyId)?.rsvp === 'si'); };

const ring = (n, max) => {
  const r = 19, c = 2 * Math.PI * r, p = max ? Math.min(1, n / max) : 0;
  const color = n > max ? '#9F3A35' : '#6B7A5E';
  return `<svg class="ring" viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="${r}" fill="none" stroke="#EFEAE2" stroke-width="4"/>
    <circle cx="23" cy="23" r="${r}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 23 23)"/>
    <text x="23" y="27" text-anchor="middle" font-size="12" font-family="-apple-system,sans-serif" fill="#2B2A27">${n}</text></svg>`;
};

const tableFields = [
  { k: 'name', label: 'Nome del tavolo', placeholder: 'Es. Tavolo 3 o Tavolo Firenze', required: true, autofocus: true },
  { k: 'seats', label: 'Posti', type: 'number', half: true },
];

function editTable(id) {
  const s = getState();
  const t = s.tables.find((x) => x.id === id);
  openSheet({
    title: t ? 'Modifica tavolo' : 'Nuovo tavolo',
    body: `<div class="form">${formFields(tableFields, t || { name: `Tavolo ${s.tables.length + 1}`, seats: 10 })}</div>`,
    onSubmit(form) {
      const d = readFields(form, tableFields);
      if (!d.name) return false;
      update((st) => { if (t) Object.assign(st.tables.find((x) => x.id === id), d); else st.tables.push({ id: uid('t'), ...d }); });
    },
    onDelete: t ? () => update((st) => {
      st.tables = st.tables.filter((x) => x.id !== id);
      st.guests.forEach((g) => { if (g.table === id) g.table = ''; });
    }) : null,
  });
}

function pickGuests(tableId) {
  const s = getState();
  const fm = familyMap(s);
  const free = confirmed(s).filter((g) => !g.table || !s.tables.some((t) => t.id === g.table));
  const byFam = new Map();
  free.forEach((g) => { if (!byFam.has(g.familyId)) byFam.set(g.familyId, []); byFam.get(g.familyId).push(g); });
  const table = s.tables.find((t) => t.id === tableId);
  openSheet({
    title: `Aggiungi a ${table.name}`,
    submitLabel: 'Aggiungi',
    body: free.length ? `<label class="search" style="margin-bottom:12px">${icon('search')}<input type="search" id="pick-q" placeholder="Cerca"></label>
      <div class="pick">${[...byFam].map(([fid, gs]) => `
        <label data-fam style="background:var(--surface-2)"><input type="checkbox" data-famcheck="${fid}"><b style="font-weight:600">${esc(fm.get(fid)?.name)}</b><span class="muted small" style="margin-left:auto">${gs.length}</span></label>
        ${gs.map((g) => `<label data-name="${esc(norm(g.name + ' ' + fm.get(fid)?.name))}" style="padding-left:30px"><input type="checkbox" name="g" value="${g.id}" data-of="${fid}">${esc(g.name)}${g.type === 'bambino' ? ' <span class="muted small">bambino</span>' : ''}</label>`).join('')}`).join('')}
      </div>` : emptyBox('Nessuno da sistemare', 'Tutti i confermati hanno già un tavolo. Qui compaiono solo le famiglie che hanno confermato.'),
    onOpen(d) {
      d.querySelectorAll('[data-famcheck]').forEach((c) => c.addEventListener('change', () =>
        d.querySelectorAll(`[data-of="${c.dataset.famcheck}"]`).forEach((x) => { x.checked = c.checked; })));
      d.querySelector('#pick-q')?.addEventListener('input', (e) => {
        const q = norm(e.target.value);
        d.querySelectorAll('.pick label[data-name]').forEach((l) => { l.style.display = !q || l.dataset.name.includes(q) ? '' : 'none'; });
        d.querySelectorAll('.pick label[data-fam]').forEach((l) => { l.style.display = q ? 'none' : ''; });
      });
    },
    onSubmit(form) {
      const ids = new Set([...form.querySelectorAll('input[name=g]:checked')].map((x) => x.value));
      if (!ids.size) return;
      update((st) => st.guests.forEach((g) => { if (ids.has(g.id)) g.table = tableId; }));
      toast(`${ids.size} ${ids.size === 1 ? 'persona aggiunta' : 'persone aggiunte'}`);
    },
  });
}

export default {
  title: 'Tavoli', icon: 'table',
  render(s) {
    const people = confirmed(s);
    const tableIds = new Set(s.tables.map((t) => t.id));
    const seated = people.filter((g) => tableIds.has(g.table));
    const free = people.filter((g) => !tableIds.has(g.table));
    const seats = s.tables.reduce((a, t) => a + (+t.seats || 0), 0);
    const fm = familyMap(s);

    return `
    <div class="page-head">
      <div><h1>Tavoli</h1><p>${num(seated.length)} sedute su ${num(people.length)} confermati</p></div>
      <div class="head-actions"><button class="btn primary desk-only" data-action="addTable">${icon('plus')}Nuovo tavolo</button></div>
    </div>
    <div class="kpis">
      <div class="kpi"><b>${s.tables.length}</b><span>tavoli</span></div>
      <div class="kpi"><b>${num(seats)}</b><span>posti</span></div>
      <div class="kpi"><b>${num(seated.length)}</b><span>sedute</span></div>
      <div class="kpi"><b>${num(free.length)}</b><span>da sistemare</span></div>
    </div>
    ${s.tables.length ? `<div class="tables">${s.tables.map((t, i) => {
      const at = s.guests.filter((g) => g.table === t.id);
      return `<section class="card table-card reveal" style="--i:${Math.min(i, 8)}">
        <div style="display:flex;align-items:center;gap:12px">
          ${ring(at.length, +t.seats || 0)}
          <button class="main" data-action="editTable" data-id="${t.id}" style="all:unset;cursor:pointer;flex:1;min-width:0">
            <span class="serif" style="font-size:24px;display:block;line-height:1.1">${esc(t.name)}</span>
            <span class="muted small">${at.length} / ${t.seats || 0} posti</span></button>
        </div>
        <div class="seats">${at.map((g) => `<div class="seat"><span>${esc(g.name)}${g.type === 'bambino' ? ' <span class="muted small">bambino</span>' : ''}</span>
          <button class="icon-btn" style="width:30px;height:30px" data-action="unseat" data-id="${g.id}" aria-label="Togli ${esc(g.name)} dal tavolo">${icon('x')}</button></div>`).join('') || '<span class="muted small">Ancora vuoto</span>'}</div>
        <button class="btn sm" data-action="pick" data-id="${t.id}">${icon('plus')}Aggiungi persone</button>
      </section>`;
    }).join('')}</div>` : `<div class="list">${emptyBox('Nessun tavolo', 'Crea il primo tavolo con il pulsante +.')}</div>`}

    ${free.length ? `<section class="card reveal" style="margin-top:14px"><div class="card-title"><h2>Ancora da sistemare</h2><span class="muted small">${free.length} persone</span></div>
      <div class="tags">${free.map((g) => `<span class="member ${g.type === 'bambino' ? 'child' : ''}" title="${esc(fm.get(g.familyId)?.name)}"><span class="dot"></span>${esc(g.name)}</span>`).join('')}</div></section>` : ''}
    <button class="fab" data-action="addTable" aria-label="Nuovo tavolo">${icon('plus')}</button>`;
  },
  actions: {
    addTable() { editTable(null); return false; },
    editTable(el) { editTable(el.dataset.id); return false; },
    pick(el) { pickGuests(el.dataset.id); return false; },
    unseat(el) { update((st) => { st.guests.find((g) => g.id === el.dataset.id).table = ''; }); return false; },
  },
};

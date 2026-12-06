import { icon, esc, num, pct, norm, fmtDate, relDays, daysUntil, openSheet, formFields, readFields, toast, segmented, emptyBox } from '../ui.js';
import { update, uid, getState } from '../store.js';
import { PRIORITY, taskStats } from '../model.js';

const ui = { q: '', show: 'da', by: 'categoria' };

const fieldsFor = (s) => [
  { k: 'title', label: 'Cosa fare', placeholder: 'Es. Confermare il menù con il catering', autofocus: true },
  { k: 'category', label: 'Categoria', half: true, list: [...new Set(['Cerimonia', 'Location', 'Catering', 'Musica', 'Inviti', 'Decorazioni', 'Logistica', 'Acquisti', ...s.tasks.map((t) => t.category).filter(Boolean)])] },
  { k: 'owner', label: 'Chi se ne occupa', half: true, list: [...new Set(['Sposi', s.meta.bride, s.meta.groom, 'Tutta la famiglia', ...s.tasks.map((t) => t.owner).filter(Boolean)].filter(Boolean))] },
  { k: 'due', label: 'Scadenza', type: 'date', half: true },
  { k: 'priority', label: 'Priorità', type: 'select', half: true, options: PRIORITY },
  { k: 'notes', label: 'Note', type: 'textarea' },
  { k: 'done', label: 'Fatta', type: 'checkbox' },
];

export function editTask(id) {
  const s = getState();
  const t = s.tasks.find((x) => x.id === id);
  const fields = fieldsFor(s);
  openSheet({
    title: t ? 'Modifica attività' : 'Nuova attività',
    body: `<div class="form">${formFields(fields, t || { priority: 'media' })}</div>`,
    onSubmit(form) {
      const v = readFields(form, fields);
      if (!v.title) { form.elements.title.focus(); toast('Scrivi cosa c\'è da fare'); return false; }
      update((st) => { if (t) Object.assign(st.tasks.find((x) => x.id === id), v); else st.tasks.push({ id: uid('t'), ...v }); });
    },
    onDelete: t ? () => update((st) => { st.tasks = st.tasks.filter((x) => x.id !== id); }) : null,
  });
}

function dueGroup(t) {
  if (!t.due) return 'Senza scadenza';
  const n = daysUntil(t.due);
  if (n < 0) return 'Scadute';
  if (n <= 7) return 'Questa settimana';
  if (n <= 31) return 'Questo mese';
  return 'Più avanti';
}
const DUE_ORDER = ['Scadute', 'Questa settimana', 'Questo mese', 'Più avanti', 'Senza scadenza'];

export default {
  title: 'Cose da fare', short: 'Attività', icon: 'tasks',
  render(s) {
    const st = taskStats(s);
    const open = s.tasks.filter((t) => !t.done);
    const late = open.filter((t) => t.due && daysUntil(t.due) < 0).length;
    const soon = open.filter((t) => t.due && daysUntil(t.due) >= 0 && daysUntil(t.due) <= 14).length;
    const q = norm(ui.q);
    let list = s.tasks.filter((t) => (ui.show === 'tutte' || (ui.show === 'fatte') === !!t.done) && (!q || norm(`${t.title} ${t.notes} ${t.category} ${t.owner}`).includes(q)));
    const prio = { alta: 0, media: 1, bassa: 2 };
    list = [...list].sort((a, b) => (a.done - b.done) || (a.due || '9999').localeCompare(b.due || '9999') || (prio[a.priority] ?? 1) - (prio[b.priority] ?? 1));
    const key = (t) => (ui.by === 'scadenza' ? dueGroup(t) : ui.by === 'persona' ? (t.owner || 'Da assegnare') : (t.category || 'Senza categoria'));
    let groups = [...new Set(list.map(key))];
    if (ui.by === 'scadenza') groups = DUE_ORDER.filter((g) => groups.includes(g));

    return `
    <div class="page-head">
      <div><h1>Cose da fare</h1><p>${num(st.open)} da fare · ${num(st.done)} fatte</p></div>
      <div class="head-actions"><button class="btn primary desk-only" data-action="add">${icon('plus')}Nuova attività</button></div>
    </div>
    <div class="kpis">
      <div class="kpi"><b>${num(st.open)}</b><span>da fare</span></div>
      <div class="kpi"><b>${num(st.done)}</b><span>fatte</span></div>
      <div class="kpi"><b>${num(soon)}</b><span>in scadenza (14 giorni)</span></div>
      <div class="kpi"><b style="${late ? 'color:var(--rose)' : ''}">${num(late)}</b><span>scadute</span></div>
    </div>
    <div class="card" style="padding:14px 18px;margin-bottom:16px">
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px"><span>Completamento</span><span class="muted">${pct(st.done, st.total)}%</span></div>
      <div class="bar" style="height:8px"><span style="width:${pct(st.done, st.total)}%"></span></div>
    </div>
    <div class="toolbar">
      <label class="search">${icon('search')}<input id="q-tasks" type="search" placeholder="Cerca attività" value="${esc(ui.q)}" data-search="q" aria-label="Cerca"></label>
      ${segmented('show', [['da', 'Da fare', st.open], ['fatte', 'Fatte', st.done], ['tutte', 'Tutte']], ui.show)}
      <select class="chip" data-change="by" aria-label="Raggruppa"><option value="categoria" ${ui.by === 'categoria' ? 'selected' : ''}>Per categoria</option><option value="scadenza" ${ui.by === 'scadenza' ? 'selected' : ''}>Per scadenza</option><option value="persona" ${ui.by === 'persona' ? 'selected' : ''}>Per persona</option></select>
    </div>
    ${list.length ? groups.map((g) => {
      const rows = list.filter((t) => key(t) === g);
      return `<section class="list reveal"><div class="list-head"><h3>${esc(g)}</h3><span class="muted small">${rows.length}</span></div>
        ${rows.map((t) => {
          const n = t.due ? daysUntil(t.due) : null;
          return `<div class="row" data-action="edit" data-id="${t.id}" role="button" tabindex="0">
            <button class="check ${t.done ? 'on' : ''}" data-action="toggle" data-id="${t.id}" aria-label="${t.done ? 'Segna da fare' : 'Segna come fatta'}">${icon('check')}</button>
            <span class="main"><span class="title ${t.done ? 'done' : ''}" style="display:block;font-weight:${t.done ? 400 : 500}">${esc(t.title)}</span>
              <span class="sub">${[ui.by !== 'persona' && t.owner ? esc(t.owner) : '', ui.by !== 'categoria' && t.category ? esc(t.category) : '', t.notes ? esc(t.notes) : ''].filter(Boolean).join(' · ')}</span></span>
            <span class="right">
              ${t.due ? `<span class="tag ${t.done ? '' : n < 0 ? 'rose' : n <= 14 ? 'sand' : ''}" title="${esc(relDays(t.due))}">${esc(fmtDate(t.due, n > 300 || n < -300))}</span>` : ''}
              ${t.priority === 'alta' && !t.done ? '<span class="tag blush">Alta</span>' : ''}
            </span>
          </div>`;
        }).join('')}</section>`;
    }).join('') : `<div class="list">${emptyBox(ui.show === 'da' ? 'Niente da fare' : 'Nessuna attività', ui.q ? 'Prova con altre parole.' : 'Aggiungi un\'attività con il pulsante +.')}</div>`}
    <button class="fab" data-action="add" aria-label="Nuova attività">${icon('plus')}</button>`;
  },
  seg(name, val) { ui[name] = val; },
  search(name, val) { ui[name] = val; },
  actions: {
    add() { editTask(null); return false; },
    edit(el, s, e) { if (e.target.closest('.check')) return false; editTask(el.dataset.id); return false; },
    toggle(el) { update((st) => { const t = st.tasks.find((x) => x.id === el.dataset.id); t.done = !t.done; }); return false; },
    by(el) { ui.by = el.value; },
  },
};

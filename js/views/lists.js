// Liste semplici costruite da una definizione: programma, piatti, idee, valigia, promesse, regali.
import { icon, esc, money, norm, openSheet, formFields, readFields, toast, segmented, emptyBox, fmtDate } from '../ui.js';
import { update, uid, getState } from '../store.js';

// def: { key, title, icon, intro, fields, primary, sub: [campi], amount, check, checkLabel, groupBy, sort, addLabel }
function makeListView(def) {
  const ui = { q: '', show: 'tutti' };
  const items = (s) => s.lists[def.key] || [];
  const fields = (s) => (typeof def.fields === 'function' ? def.fields(s) : def.fields);

  function edit(id) {
    const s = getState();
    const it = items(s).find((x) => x.id === id);
    const fs = fields(s);
    openSheet({
      title: it ? (it[def.primary] || def.title) : def.addLabel,
      body: `<div class="form">${formFields(fs, it || {})}</div>`,
      onSubmit(form) {
        const d = readFields(form, fs);
        if (!d[def.primary]) { form.elements[def.primary]?.focus(); toast('Compila il primo campo'); return false; }
        update((st) => {
          st.lists[def.key] = st.lists[def.key] || [];
          if (it) Object.assign(st.lists[def.key].find((x) => x.id === id), d);
          else st.lists[def.key].push({ id: uid('l'), ...d });
        });
      },
      onDelete: it ? () => update((st) => { st.lists[def.key] = st.lists[def.key].filter((x) => x.id !== id); }) : null,
    });
  }

  const subText = (it, s) => (def.sub || []).map((k) => {
    const f = fields(s).find((x) => x.k === k);
    let v = it[k];
    if (v === undefined || v === null || v === '' || v === false) return '';
    if (f?.type === 'date') v = fmtDate(v);
    if (f?.type === 'select') v = (f.options.find(([o]) => o === v) || [, v])[1];
    if (f?.type === 'money') v = money(v, s.meta.currency);
    if (k === 'link') return `<a href="${esc(v)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">link</a>`;
    return esc(v);
  }).filter(Boolean).join(' · ');

  return {
    title: def.title, short: def.short, icon: def.icon,
    edit,
    render(s, _p, embedded = false) {
      const all = items(s);
      const q = norm(ui.q);
      let list = all.filter((it) => !q || fields(s).some((f) => f.k && norm(it[f.k]).includes(q)));
      if (def.check && ui.show !== 'tutti') list = list.filter((it) => (ui.show === 'fatti') === !!it[def.check]);
      if (def.sort) list = [...list].sort(def.sort);
      const total = def.amount ? all.reduce((a, it) => a + (+it[def.amount] || 0) * (def.qty ? (+it[def.qty] || 1) : 1), 0) : 0;
      const groups = def.groupBy ? [...new Set(list.map((it) => it[def.groupBy] || 'Altro'))] : [''];
      const doneN = def.check ? all.filter((it) => it[def.check]).length : 0;

      return `
      ${embedded ? '' : `<div class="page-head">
        <div><h1>${esc(def.title)}</h1><p>${esc(def.intro || '')}</p></div>
        <div class="head-actions"><button class="btn primary desk-only" data-action="add">${icon('plus')}${esc(def.addLabel)}</button></div>
      </div>`}
      ${def.amount || def.check ? `<div class="kpis">
        <div class="kpi"><b>${all.length}</b><span>${esc(def.countLabel || 'voci')}</span></div>
        ${def.check ? `<div class="kpi"><b>${doneN}</b><span>${esc(def.checkLabel)}</span></div>` : ''}
        ${def.amount ? `<div class="kpi"><b>${money(total, s.meta.currency)}</b><span>totale</span></div>` : ''}
      </div>` : ''}
      ${all.length > 5 || def.check ? `<div class="toolbar">
        <label class="search">${icon('search')}<input id="q-${def.key}" type="search" placeholder="Cerca" value="${esc(ui.q)}" data-search="q" aria-label="Cerca"></label>
        ${def.check ? segmented('show', [['tutti', 'Tutti'], ['da', 'Da fare'], ['fatti', def.checkShort || 'Fatti']], ui.show) : ''}
      </div>` : ''}
      ${list.length ? groups.map((gname) => {
        const rows = list.filter((it) => !def.groupBy || (it[def.groupBy] || 'Altro') === gname);
        return `<section class="list reveal">${gname ? `<div class="list-head"><h3>${esc(gname)}</h3><span class="muted small">${rows.length}</span></div>` : ''}
          ${rows.map((it) => `<div class="row" data-action="edit" data-id="${it.id}" role="button" tabindex="0">
            ${def.check ? `<button class="check ${it[def.check] ? 'on' : ''}" data-action="toggle" data-id="${it.id}" aria-label="${esc(def.checkLabel)}">${icon('check')}</button>` : ''}
            ${def.lead ? `<span class="avatar" style="width:auto;min-width:56px;padding:0 8px;font-family:var(--sans);font-size:14px;font-weight:600">${esc(it[def.lead] || '—')}</span>` : ''}
            <span class="main"><span class="title ${def.check && it[def.check] ? 'done' : ''}" style="display:block">${esc(it[def.primary])}</span>
              ${subText(it, s) ? `<span class="sub">${subText(it, s)}</span>` : ''}</span>
            ${def.amount && it[def.amount] ? `<span class="amount nowrap">${money((+it[def.amount] || 0) * (def.qty ? (+it[def.qty] || 1) : 1), s.meta.currency)}</span>` : icon('chevron')}
          </div>`).join('')}</section>`;
      }).join('') : `<div class="list">${emptyBox(ui.q ? 'Nessun risultato' : def.emptyTitle || 'Ancora vuoto', ui.q ? 'Prova con altre parole.' : def.emptyText || 'Aggiungi la prima voce con il pulsante +.')}</div>`}
      <button class="fab" data-action="add" aria-label="${esc(def.addLabel)}">${icon('plus')}</button>`;
    },
    seg(name, val) { ui[name] = val; },
    search(name, val) { ui[name] = val; },
    actions: {
      add() { edit(null); return false; },
      edit(el, s, e) { if (e.target.closest('.check')) return false; edit(el.dataset.id); return false; },
      toggle(el) { update((st) => { const it = st.lists[def.key].find((x) => x.id === el.dataset.id); it[def.check] = !it[def.check]; }); return false; },
    },
  };
}

const sel = (arr) => arr.map((x) => [x, x]);
const COURSES = ['Aperitivo', 'Antipasto', 'Primo', 'Secondo', 'Contorno', 'Dolce', 'Bevande'];

export const listViews = {
  programma: makeListView({
    key: 'programma', title: 'Programma del giorno', short: 'Programma', icon: 'clock', addLabel: 'Nuovo momento',
    intro: 'La scaletta della giornata, dall\'allestimento ai saluti. Da stampare e dare ai fornitori.',
    fields: [
      { k: 'time', label: 'Ora', type: 'time', half: true, autofocus: true },
      { k: 'title', label: 'Momento', half: true, placeholder: 'Es. Arrivo invitati' },
      { k: 'place', label: 'Dove', half: true },
      { k: 'who', label: 'Chi se ne occupa', half: true },
      { k: 'notes', label: 'Note', type: 'textarea' },
    ],
    primary: 'title', lead: 'time', sub: ['place', 'who', 'notes'],
    sort: (a, b) => (a.time || '99').localeCompare(b.time || '99'),
    emptyTitle: 'Scaletta vuota', emptyText: 'Aggiungi i momenti della giornata: cerimonia, aperitivo, cena, torta, fuochi.',
  }),
  piatti: makeListView({
    key: 'piatti', title: 'Proposte di piatti', short: 'Piatti', icon: 'utensils', addLabel: 'Nuovo piatto',
    intro: 'Le opzioni del menù da valutare con il catering. Spunta quelle scelte.',
    fields: [
      { k: 'name', label: 'Piatto', autofocus: true },
      { k: 'course', label: 'Portata', type: 'select', half: true, options: sel(COURSES) },
      { k: 'rating', label: 'Voto', type: 'select', half: true, options: [['', '—'], ['5', '5 – ottimo'], ['4', '4'], ['3', '3'], ['2', '2'], ['1', '1']] },
      { k: 'vendor', label: 'Fornitore', half: true },
      { k: 'cost', label: 'Costo a persona', type: 'money', half: true },
      { k: 'notes', label: 'Note', type: 'textarea' },
      { k: 'chosen', label: 'Scelto per il menù', type: 'checkbox' },
    ],
    primary: 'name', sub: ['vendor', 'rating', 'notes'], groupBy: 'course', check: 'chosen', checkLabel: 'scelti', checkShort: 'Scelti',
    countLabel: 'piatti',
  }),
  idee: makeListView({
    key: 'idee', title: 'Idee e decorazioni', short: 'Idee', icon: 'bulb', addLabel: 'Nuova idea',
    intro: 'Brainstorming, decorazioni, cartellonistica, giochi e attività.',
    fields: [
      { k: 'title', label: 'Idea', autofocus: true },
      { k: 'category', label: 'Categoria', type: 'select', half: true, options: sel(['Decorazioni', 'Cartellonistica e stampa', 'Giochi e attività', 'Bomboniere', 'Cerimonia', 'Altro']) },
      { k: 'status', label: 'Stato', type: 'select', half: true, options: sel(['Solo idea', 'In corso', 'Fatto']) },
      { k: 'who', label: 'Proposta da', half: true },
      { k: 'cost', label: 'Costo stimato', type: 'money', half: true },
      { k: 'colors', label: 'Colori / stile', half: true },
      { k: 'where', label: 'Dove si mette', half: true },
      { k: 'link', label: 'Link o foto', type: 'url' },
      { k: 'notes', label: 'Descrizione', type: 'textarea' },
      { k: 'adopted', label: 'Approvata (entra nel programma)', type: 'checkbox' },
    ],
    primary: 'title', sub: ['status', 'who', 'where', 'link'], groupBy: 'category', amount: 'cost',
    check: 'adopted', checkLabel: 'approvate', checkShort: 'Approvate', countLabel: 'idee',
  }),
  valigia: makeListView({
    key: 'valigia', title: 'Valigia', icon: 'suitcase', addLabel: 'Nuovo oggetto',
    intro: 'Cosa portare per ogni momento, dal giorno prima alla luna di miele.',
    fields: [
      { k: 'item', label: 'Oggetto', autofocus: true },
      { k: 'occasion', label: 'Quando', type: 'select', half: true, options: sel(['Giorni prima e dopo', 'Giorno del matrimonio', 'Addio al celibato / nubilato', 'Luna di miele']) },
      { k: 'category', label: 'Tipo', type: 'select', half: true, options: sel(['Vestiti', 'Accessori', 'Bagno', 'Tecnologia', 'Documenti', 'Altro']) },
      { k: 'qty', label: 'Quantità', type: 'number', half: true },
      { k: 'packed', label: 'In valigia', type: 'checkbox', half: true },
    ],
    primary: 'item', sub: ['category', 'qty'], groupBy: 'occasion', check: 'packed', checkLabel: 'in valigia', checkShort: 'In valigia', countLabel: 'oggetti',
  }),
  promesse: makeListView({
    key: 'promesse', title: 'Promesse', icon: 'pen', addLabel: 'Nuova domanda',
    intro: 'Domande per scrivere le promesse: rispondete insieme o ognuno per conto suo.',
    fields: (s) => [
      { k: 'question', label: 'Domanda', autofocus: true, placeholder: 'Es. Quando hai capito che era la persona giusta?' },
      { k: 'together', label: 'Risposta insieme', type: 'textarea' },
      { k: 'bride', label: `Risposta di ${(s.meta.bride || 'lei').split(' ')[0]}`, type: 'textarea' },
      { k: 'groom', label: `Risposta di ${(s.meta.groom || 'lui').split(' ')[0]}`, type: 'textarea' },
    ],
    primary: 'question', sub: ['together'],
    emptyTitle: 'Nessuna domanda', emptyText: 'Aggiungi le domande che vi aiutano a scrivere le promesse.',
  }),
  regalioggetti: makeListView({
    key: 'regali', title: 'Regali ricevuti', icon: 'gift', addLabel: 'Nuovo regalo',
    fields: (s) => [
      { k: 'gift', label: 'Regalo', autofocus: true },
      { k: 'from', label: 'Da chi', list: s.families.map((f) => f.name) },
      { k: 'date', label: 'Ricevuto il', type: 'date', half: true },
      { k: 'value', label: 'Valore', type: 'money', half: true },
      { k: 'notes', label: 'Note', type: 'textarea' },
      { k: 'thanked', label: 'Ringraziamento inviato', type: 'checkbox' },
    ],
    primary: 'gift', sub: ['from', 'date'], amount: 'value', check: 'thanked', checkLabel: 'ringraziati', checkShort: 'Ringraziati', countLabel: 'regali',
  }),
};

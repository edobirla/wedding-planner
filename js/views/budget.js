import { icon, esc, money, pct, fmtDate, daysUntil, openSheet, formFields, readFields, toast, segmented, emptyBox } from '../ui.js';
import { update, uid, getState } from '../store.js';
import { budgetStats } from '../model.js';
import { docsBlock, wireDocs } from '../files.js';

const ui = { tab: 'categorie' };
const todayISO = () => new Date().toISOString().slice(0, 10);

function categoryOptions(s) {
  return [...s.categories.map((c) => [c.id, c.name]), ['__new', '+ Nuova categoria']];
}

export function editExpense(id, presetCat) {
  const s = getState();
  const e = s.expenses.find((x) => x.id === id);
  const cur = s.meta.currency;
  const pays = e ? s.payments.filter((p) => p.expenseId === id).sort((a, b) => (a.date || '').localeCompare(b.date || '')) : [];
  const paid = pays.reduce((a, p) => a + (+p.amount || 0), 0);
  const fields = [
    { k: 'name', label: 'Spesa', placeholder: 'Es. Fotografo', required: true, autofocus: !e },
    { k: 'categoryId', label: 'Categoria', type: 'select', half: true, options: categoryOptions(s) },
    { k: 'newCat', label: 'Nome nuova categoria', half: true, hint: 'Solo se scegli "Nuova categoria"' },
    { k: 'estimate', label: `Preventivo (${cur})`, type: 'money', half: true },
    { k: 'dueDate', label: 'Scadenza saldo', type: 'date', half: true },
    { k: 'vendorId', label: 'Fornitore', type: 'select', options: [['', '—'], ...s.vendors.filter((v) => v.status !== 'scartato' || v.id === e?.vendorId).map((v) => [v.id, `${v.name}${v.category ? ' · ' + v.category : ''}`])] },
    { k: 'link', label: 'Link (negozio, prodotto)', type: 'url' },
    { k: 'notes', label: 'Note', type: 'textarea' },
  ];
  const payFields = [
    { type: 'section', label: 'Aggiungi un pagamento' },
    { k: 'pDate', label: 'Data', type: 'date', half: true, default: todayISO() },
    { k: 'pAmount', label: `Importo (${cur})`, type: 'number', half: true },
    { k: 'pNote', label: 'Nota', placeholder: 'Es. acconto, saldo' },
  ];

  openSheet({
    title: e ? e.name : 'Nuova spesa',
    body: `<div class="form">${formFields(fields, e || { categoryId: presetCat || s.categories[0]?.id || '__new' })}
      <div class="section-title">Preventivi e contratti del fornitore</div>
      <div style="display:contents">${e?.vendorId ? docsBlock(e.vendorId) : '<p class="muted small" style="grid-column:1/-1;margin:0">Scegli il fornitore e salva per vedere e allegare i suoi PDF.</p>'}</div>
      ${e ? `<div class="section-title">Pagamenti</div>
      <div class="field">${pays.length ? `<ul class="payment-list">${pays.map((p) => `<li data-pay="${p.id}"><span>${esc(fmtDate(p.date))}${p.note ? ` <span class="muted">· ${esc(p.note)}</span>` : ''}</span>
        <span class="nowrap"><b>${money(p.amount, cur)}</b> <button type="button" class="icon-btn" style="width:28px;height:28px" data-delpay="${p.id}" aria-label="Elimina pagamento">${icon('x')}</button></span></li>`).join('')}</ul>` : '<span class="muted small">Nessun pagamento registrato.</span>'}
        <div class="money-row"><span>Pagato ${money(paid, cur)}</span><span>Restano ${money(Math.max(0, (+e.estimate || 0) - paid), cur)}</span></div></div>` : ''}
      ${formFields(payFields, {})}</div>`,
    onOpen(d) {
      wireDocs(d);
      const removed = new Set();
      d.querySelectorAll('[data-delpay]').forEach((b) => b.addEventListener('click', () => {
        removed.add(b.dataset.delpay);
        b.closest('li').remove();
      }));
      d._removed = removed;
    },
    onSubmit(form) {
      const v = readFields(form, fields);
      const pv = readFields(form, payFields);
      if (!v.name) { form.elements.name.focus(); toast('Scrivi il nome della spesa'); return false; }
      if (v.categoryId === '__new' && !v.newCat) { form.elements.newCat.focus(); toast('Scrivi il nome della nuova categoria'); return false; }
      const removed = document.getElementById('sheet')._removed || new Set();
      update((st) => {
        if (v.categoryId === '__new') { const c = { id: uid('c'), name: v.newCat }; st.categories.push(c); v.categoryId = c.id; }
        delete v.newCat;
        let eid = id;
        if (e) Object.assign(st.expenses.find((x) => x.id === id), v);
        else { eid = uid('e'); st.expenses.push({ id: eid, ...v }); }
        st.payments = st.payments.filter((p) => !removed.has(p.id));
        if (pv.pAmount) st.payments.push({ id: uid('p'), expenseId: eid, date: pv.pDate || todayISO(), amount: pv.pAmount, note: pv.pNote });
      });
      toast(pv.pAmount ? 'Pagamento registrato' : 'Spesa salvata');
    },
    onDelete: e ? () => update((st) => {
      st.expenses = st.expenses.filter((x) => x.id !== id);
      st.payments = st.payments.filter((p) => p.expenseId !== id);
    }) : null,
  });
}

function editPayment(id) {
  const s = getState();
  const p = s.payments.find((x) => x.id === id);
  if (!s.expenses.length) { toast('Aggiungi prima una spesa'); return; }
  const fields = [
    { k: 'expenseId', label: 'Per quale spesa', type: 'select', options: s.expenses.map((e) => [e.id, e.name]) },
    { k: 'date', label: 'Data', type: 'date', half: true },
    { k: 'amount', label: `Importo (${s.meta.currency})`, type: 'money', half: true, autofocus: true },
    { k: 'note', label: 'Nota', placeholder: 'Es. acconto, saldo' },
  ];
  openSheet({
    title: p ? 'Modifica pagamento' : 'Registra pagamento',
    body: `<div class="form">${formFields(fields, p || { date: todayISO() })}</div>`,
    onSubmit(form) {
      const v = readFields(form, fields);
      if (!v.amount) { toast('Scrivi l\'importo'); return false; }
      update((st) => { if (p) Object.assign(st.payments.find((x) => x.id === id), v); else st.payments.push({ id: uid('p'), ...v }); });
    },
    onDelete: p ? () => update((st) => { st.payments = st.payments.filter((x) => x.id !== id); }) : null,
  });
}

function editCategory(id) {
  const s = getState();
  const c = s.categories.find((x) => x.id === id);
  const fields = [{ k: 'name', label: 'Nome categoria', autofocus: true }];
  const used = s.expenses.some((e) => e.categoryId === id);
  openSheet({
    title: c ? 'Modifica categoria' : 'Nuova categoria',
    body: `<div class="form">${formFields(fields, c || {})}${used ? '<p class="muted small" style="grid-column:1/-1;margin:0">Per eliminarla sposta prima le sue spese in un\'altra categoria.</p>' : ''}</div>`,
    onSubmit(form) {
      const v = readFields(form, fields);
      if (!v.name) return false;
      update((st) => { if (c) Object.assign(st.categories.find((x) => x.id === id), v); else st.categories.push({ id: uid('c'), ...v }); });
    },
    onDelete: c && !used ? () => update((st) => { st.categories = st.categories.filter((x) => x.id !== id); }) : null,
  });
}

export default {
  title: 'Budget e spese', short: 'Budget', icon: 'wallet',
  render(s) {
    const b = budgetStats(s);
    const cur = s.meta.currency;
    const exName = new Map(s.expenses.map((e) => [e.id, e.name]));
    const vById = new Map(s.vendors.map((v) => [v.id, v]));

    const kpis = `<div class="kpis">
      <div class="kpi"><b>${money(b.estimate, cur)}</b><span>preventivato</span></div>
      <div class="kpi"><b>${money(b.paid, cur)}</b><span>pagato</span></div>
      <div class="kpi"><b>${money(b.toPay, cur)}</b><span>da pagare</span></div>
      ${b.cap ? `<div class="kpi"><b style="color:${b.estimate > b.cap ? 'var(--rose)' : 'inherit'}">${money(b.cap - b.estimate, cur)}</b><span>margine su ${money(b.cap, cur)}</span></div>`
        : `<a class="kpi" href="#/impostazioni" style="text-decoration:none"><b style="font-size:18px;font-family:var(--sans);font-weight:500;padding:6px 0">Imposta</b><span>budget massimo</span></a>`}
    </div>
    <div class="card" style="padding:16px 18px;margin-bottom:16px">
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px"><span>Pagato ${pct(b.paid, b.estimate)}% del preventivato</span><span class="muted">${money(b.paid, cur)} / ${money(b.estimate, cur)}</span></div>
      <div class="bar" style="height:9px"><span style="width:${pct(b.paid, b.estimate)}%"></span></div>
    </div>`;

    const cats = b.cats.length ? b.cats.map((c, i) => `
      <section class="list cat-card reveal" style="--i:${Math.min(i, 8)}">
        <div class="list-head" style="display:block">
          <div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px">
            <button data-action="cat" data-id="${c.cat.id}" style="all:unset;cursor:pointer"><h3>${esc(c.cat.name)}</h3></button>
            <span class="small nowrap"><b>${money(c.paid, cur)}</b> <span class="muted">/ ${money(c.estimate, cur)}</span></span>
          </div>
          <div class="bar ${c.paid > c.estimate ? 'over' : ''}"><span style="width:${pct(c.paid, c.estimate)}%"></span></div>
        </div>
        ${c.expenses.map((e) => {
          const paid = b.paidMap.get(e.id) || 0;
          const rest = (+e.estimate || 0) - paid;
          const v = vById.get(e.vendorId);
          return `<button class="row" data-action="expense" data-id="${e.id}">
            <span class="main"><span class="title" style="display:block">${esc(e.name)}</span>
              <span class="sub">${rest <= 0.009 ? '<span class="tag sage">Saldato</span>' : `Restano ${money(rest, cur)}`}
              ${e.dueDate && rest > 0.009 ? `<span class="tag ${daysUntil(e.dueDate) < 0 ? 'rose' : 'sand'}">Saldo ${esc(fmtDate(e.dueDate))}</span>` : ''}
              ${v?.docs?.length ? `<span class="tag">${icon('file')}${v.docs.length} PDF</span>` : ''}${v && !e.name.includes(v.name) ? ` · ${esc(v.name)}` : ''}</span></span>
            <span class="right"><span class="amount">${money(e.estimate, cur)}</span><span class="muted xs">pagato ${money(paid, cur)}</span></span>
          </button>`;
        }).join('')}
        <button class="row" data-action="addExpense" data-cat="${c.cat.id}" style="color:var(--muted);min-height:48px">${icon('plus')}<span>Aggiungi spesa</span></button>
      </section>`).join('') : `<div class="list">${emptyBox('Nessuna categoria', 'Aggiungi una spesa per iniziare.')}</div>`;

    const pays = [...s.payments].sort((a, b2) => (b2.date || '').localeCompare(a.date || ''));
    const payments = `<section class="list reveal">${pays.length ? pays.map((p) => `
      <button class="row" data-action="payment" data-id="${p.id}">
        <span class="avatar" style="width:46px;flex-direction:column;line-height:1;font-size:17px">${p.date ? `${new Date(p.date + 'T00:00').getDate()}<span style="font-family:var(--sans);font-size:10px;text-transform:uppercase">${esc(fmtDate(p.date).split(' ')[1])}</span>` : '—'}</span>
        <span class="main"><span class="title" style="display:block">${esc(exName.get(p.expenseId) || 'Spesa eliminata')}</span>
          <span class="sub">${esc(fmtDate(p.date))}${p.note ? ' · ' + esc(p.note) : ''}</span></span>
        <span class="amount nowrap">${money(p.amount, cur)}</span>
      </button>`).join('') : emptyBox('Nessun pagamento', 'Registra acconti e saldi per tenere il conto.')}</section>`;

    return `
    <div class="page-head">
      <div><h1>Budget e spese</h1><p>Preventivi, acquisti, abiti, acconti e saldi per categoria.</p></div>
      <div class="head-actions">
        <button class="btn desk-only" data-action="addPayment">${icon('coins')}Registra pagamento</button>
        <button class="btn primary desk-only" data-action="addExpense">${icon('plus')}Nuova spesa</button>
      </div>
    </div>
    ${kpis}
    <div class="toolbar">${segmented('tab', [['categorie', 'Per categoria'], ['pagamenti', 'Pagamenti', s.payments.length]], ui.tab)}
      <button class="btn sm ghost" data-action="addCat" style="margin-left:auto">${icon('plus')}Categoria</button></div>
    ${ui.tab === 'categorie' ? cats : payments}
    <button class="fab" data-action="${ui.tab === 'pagamenti' ? 'addPayment' : 'addExpense'}" aria-label="Aggiungi">${icon('plus')}</button>`;
  },
  seg(name, val) { ui[name] = val; },
  actions: {
    expense(el) { editExpense(el.dataset.id); return false; },
    addExpense(el) { editExpense(null, el.dataset.cat); return false; },
    payment(el) { editPayment(el.dataset.id); return false; },
    addPayment() { editPayment(null); return false; },
    cat(el) { editCategory(el.dataset.id); return false; },
    addCat() { editCategory(null); return false; },
  },
};


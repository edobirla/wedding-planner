import { icon, esc, num, norm, openSheet, formFields, readFields, toast, segmented, emptyBox } from '../ui.js';
import { update, uid, getState } from '../store.js';
import { VENDOR_STATUS, VENDOR_TAG, coupleNames } from '../model.js';
import { docsBlock, wireDocs, docChips, openDoc, deleteDocs } from '../files.js';

const ui = { q: '', show: 'scelto', cat: '' };
const CATS = ['Location', 'Catering', 'Foto e video', 'Fiori', 'Musica', 'Fuochi d\'artificio', 'Bomboniere', 'Torta', 'Trucco e capelli', 'Officiante', 'Abiti', 'Noleggi', 'Luci', 'Trasporti', 'Wedding planner'];
const STATUS_LABEL = Object.fromEntries(VENDOR_STATUS);
const cats = (s) => [...new Set([...CATS, ...s.vendors.map((v) => v.category).filter(Boolean)])];

export function editVendor(id) {
  const s = getState();
  const v = s.vendors.find((x) => x.id === id);
  const fields = [
    { k: 'name', label: 'Nome', autofocus: true, placeholder: 'Es. Fiori di campo' },
    { k: 'category', label: 'Categoria', half: true, list: cats(s) },
    { k: 'status', label: 'Stato', type: 'select', half: true, options: VENDOR_STATUS },
    { k: 'service', label: 'Cosa fa (per l\'elenco stampato)', placeholder: 'Es. Fotografo e videomaker' },
    { k: 'contact', label: 'Referente', half: true },
    { k: 'phone', label: 'Telefono', type: 'tel', half: true },
    { k: 'email', label: 'Email', type: 'email', half: true },
    { k: 'city', label: 'Città / distanza', half: true },
    { k: 'address', label: 'Indirizzo' },
    { k: 'link', label: 'Sito (link)', type: 'url' },
    { k: 'cost', label: 'Costo / preventivo', placeholder: 'Es. 3.810 € oppure 126,50 €/pers.' },
    { k: 'notes', label: 'Note, cosa include, impressioni', type: 'textarea' },
    { k: 'dayNotes', label: 'Indicazioni per il giorno del matrimonio', type: 'textarea', hint: 'Compaiono in alto nel suo programma (Programma → Stampa).' },
  ];
  openSheet({
    title: v ? v.name : 'Nuovo fornitore',
    body: `<div class="form">${formFields(fields, v || { status: 'valutazione', category: ui.cat })}
      <div class="section-title">Preventivi e contratti</div>${docsBlock(v?.id)}</div>`,
    onOpen: wireDocs,
    onSubmit(form) {
      const d = readFields(form, fields);
      if (!d.name) { form.elements.name.focus(); toast('Scrivi il nome del fornitore'); return false; }
      const vid = v ? id : uid('v');
      // Scelto un fornitore: gli altri della stessa categoria diventano scartati.
      const others = d.status === 'scelto' && v?.status !== 'scelto' && d.category
        ? s.vendors.filter((x) => x.id !== vid && x.category === d.category && x.status !== 'scartato') : [];
      update((st) => {
        if (v) Object.assign(st.vendors.find((x) => x.id === id), d); else st.vendors.push({ id: vid, ...d });
        others.forEach((o) => { st.vendors.find((x) => x.id === o.id).status = 'scartato'; });
      });
      if (others.length) toast(`${others.length === 1 ? '1 altro fornitore spostato' : others.length + ' altri fornitori spostati'} in Scartati`);
    },
    onDelete: v ? () => {
      deleteDocs(v);
      update((st) => {
        st.vendors = st.vendors.filter((x) => x.id !== id);
        st.expenses.forEach((e) => { if (e.vendorId === id) e.vendorId = ''; });
      });
    } : null,
  });
}

// ---------- Elenco stampabile su carta intestata ----------
function printSheet() {
  const s = getState();
  const groups = [...new Set(s.vendors.filter((v) => v.status !== 'scartato').map((v) => v.category || 'Altro'))];
  const fields = [
    { k: 'title', label: 'Titolo', default: 'Contatti dei fornitori' },
    { k: 'intro', label: 'Nota in alto (facoltativa)', type: 'textarea', placeholder: 'Es. Per qualsiasi necessità il giorno del matrimonio potete contattare direttamente i fornitori qui sotto.' },
    { k: 'showEmail', label: 'Includi le email', type: 'checkbox', half: true },
    { k: 'showNotes', label: 'Includi le note', type: 'checkbox', half: true },
  ];
  openSheet({
    title: 'Stampa elenco fornitori',
    submitLabel: 'Crea PDF',
    body: `<div class="form">${formFields(fields, {})}
      <div class="section-title" style="display:flex;justify-content:space-between;align-items:center">Fornitori da includere
        <span style="display:flex;gap:6px;text-transform:none;letter-spacing:0"><button type="button" class="btn sm ghost" data-sel="scelto">Scelti</button><button type="button" class="btn sm ghost" data-sel="all">Tutti</button><button type="button" class="btn sm ghost" data-sel="none">Nessuno</button></span></div>
      <div class="pick" style="grid-column:1/-1">${groups.map((g) => `<label data-fam style="background:var(--surface-2)"><b style="font-weight:600">${esc(g)}</b></label>
        ${s.vendors.filter((v) => v.status !== 'scartato' && (v.category || 'Altro') === g).map((v) => `<label style="padding-left:18px"><input type="checkbox" name="v" value="${v.id}" data-status="${v.status}" ${v.status === 'scelto' ? 'checked' : ''}>
          <span>${esc(v.name)}${v.contact ? ` <span class="muted small">· ${esc(v.contact)}</span>` : ''}${v.status !== 'scelto' ? ' <span class="muted small">(in valutazione)</span>' : ''}</span></label>`).join('')}`).join('')}</div></div>`,
    onOpen(d) {
      d.querySelectorAll('[data-sel]').forEach((b) => b.addEventListener('click', () => {
        d.querySelectorAll('input[name=v]').forEach((c) => { c.checked = b.dataset.sel === 'all' || (b.dataset.sel === 'scelto' && c.dataset.status === 'scelto'); });
      }));
    },
    onSubmit(form) {
      const opt = readFields(form, fields);
      const ids = new Set([...form.querySelectorAll('input[name=v]:checked')].map((c) => c.value));
      if (!ids.size) { toast('Scegli almeno un fornitore'); return false; }
      const list = s.vendors.filter((v) => ids.has(v.id));
      printLetter(s, opt, list);
    },
  });
}

function printLetter(s, opt, list) {
  const groups = [...new Set(list.map((v) => v.category || 'Altro'))];
  printLetterhead(s, opt.title || 'Contatti dei fornitori', `
    ${opt.intro ? `<p class="lh-intro">${esc(opt.intro)}</p>` : ''}
    <table class="lh-table">
      <thead><tr><th>Servizio</th><th>Fornitore</th><th>Referente</th><th>Telefono</th>${opt.showEmail ? '<th>Email</th>' : ''}</tr></thead>
      ${groups.map((g) => `<tbody>${list.filter((v) => (v.category || 'Altro') === g).map((v, i) => `<tr>
        <td class="svc">${i === 0 ? `<span class="cat">${esc(g)}</span>` : ''}${v.service ? `<span>${esc(v.service)}</span>` : ''}</td>
        <td><b>${esc(v.name)}</b>${opt.showNotes && v.notes ? `<span class="note">${esc(v.notes)}</span>` : ''}</td>
        <td>${esc(v.contact || '—')}</td>
        <td class="nowrap">${esc(v.phone || '—')}</td>
        ${opt.showEmail ? `<td>${esc(v.email || '—')}</td>` : ''}
      </tr>`).join('')}</tbody>`).join('')}
    </table>`);
}

// Pagina su carta intestata (monogramma, nomi, data e luogo) e stampa / salva PDF.
export function printLetterhead(s, title, inner) {
  const m = s.meta;
  const date = m.date ? new Date(m.date + 'T00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const place = [m.venue, m.place].filter(Boolean).join(', ');
  const ini = coupleNames(s).split(' & ').map((n) => n.charAt(0));
  const html = `
    <header class="lh">
      <div class="lh-mono">${esc(ini[0] || '')}<em>&amp;</em>${esc(ini[1] || '')}</div>
      <div class="lh-names">${esc(coupleNames(s))}</div>
      <div class="lh-rule"><span></span></div>
      <div class="lh-meta">${[date, place].filter(Boolean).map(esc).join('<i>·</i>')}</div>
    </header>
    <h1 class="lh-title">${esc(title)}</h1>
    ${inner}
    <footer class="lh-foot">${esc(coupleNames(s))}${date ? ` · ${esc(date)}` : ''}</footer>`;
  let root = document.getElementById('print-root');
  if (!root) { root = document.createElement('div'); root.id = 'print-root'; document.body.append(root); }
  root.innerHTML = html;
  const old = document.title;
  document.title = `${title} - ${coupleNames(s)}`; // nome del PDF salvato
  setTimeout(() => { print(); document.title = old; }, 250);
}

const tel = (p) => p.replace(/[^\d+]/g, '');
const href = (l) => (/^https?:/i.test(l) ? l : /\./.test(l) ? `https://${l}` : '');

export default {
  title: 'Fornitori', icon: 'store',
  render(s) {
    const q = norm(ui.q);
    const count = (st) => s.vendors.filter((v) => v.status === st).length;
    let list = s.vendors.filter((v) => (ui.show === 'tutti' || v.status === ui.show) && (!ui.cat || v.category === ui.cat)
      && (!q || norm(`${v.name} ${v.category} ${v.service} ${v.notes} ${v.contact} ${v.city}`).includes(q)));
    const groups = [...new Set(list.map((v) => v.category || 'Altro'))];
    const allCats = [...new Set(s.vendors.map((v) => v.category).filter(Boolean))];

    return `
    <div class="page-head">
      <div><h1>Fornitori</h1><p>${num(count('scelto'))} scelti · ${num(count('valutazione'))} in valutazione · ${num(count('scartato'))} scartati</p></div>
      <div class="head-actions">
        <button class="btn" data-action="print">${icon('printer')}Stampa elenco</button>
        <button class="btn primary desk-only" data-action="add">${icon('plus')}Nuovo fornitore</button>
      </div>
    </div>
    <div class="toolbar">
      <label class="search">${icon('search')}<input id="q-vendors" type="search" placeholder="Cerca fornitore" value="${esc(ui.q)}" data-search="q" aria-label="Cerca"></label>
      ${segmented('show', [['scelto', 'Scelti', count('scelto')], ['valutazione', 'In valutazione', count('valutazione')], ['scartato', 'Scartati', count('scartato')], ['tutti', 'Tutti']], ui.show)}
      <select class="chip" data-change="cat" aria-label="Categoria"><option value="">Tutte le categorie</option>${allCats.map((c) => `<option ${c === ui.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    </div>
    ${list.length ? groups.map((g) => {
      const rows = list.filter((v) => (v.category || 'Altro') === g);
      return `<section class="list reveal"><div class="list-head"><h3>${esc(g)}</h3><span class="muted small">${rows.length}</span></div>
        ${rows.map((v, i) => `<div class="row" data-action="edit" data-id="${v.id}" role="button" tabindex="0" style="align-items:flex-start">
          <span class="main">
            <span style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span class="title">${esc(v.name)}</span>${ui.show === 'tutti' ? `<span class="tag ${VENDOR_TAG[v.status]}">${STATUS_LABEL[v.status] || ''}</span>` : ''}</span>
            <span class="sub">${[v.service, v.contact, v.city].filter(Boolean).map(esc).join(' · ')}</span>
            ${v.notes ? `<span class="sub" style="display:block;margin-top:4px;color:var(--ink-2)">${esc(v.notes)}</span>` : ''}
            ${v.phone || v.email || href(v.link || '') || v.docs?.length ? `<span class="vendor-links" style="margin-top:8px">
              ${v.phone ? `<a href="tel:${esc(tel(v.phone))}" onclick="event.stopPropagation()">${icon('phone')}${esc(v.phone)}</a>` : ''}
              ${v.email ? `<a href="mailto:${esc(v.email)}" onclick="event.stopPropagation()">${icon('mail')}Email</a>` : ''}
              ${href(v.link || '') ? `<a href="${esc(href(v.link))}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${icon('link')}Link</a>` : ''}
              ${docChips(v)}
            </span>` : ''}
          </span>
          ${v.cost ? `<span class="amount" style="text-align:right;max-width:40%">${esc(v.cost)}</span>` : ''}
          ${rows.length > 1 ? `<span class="reorder">
            <button type="button" class="icon-btn" data-action="move" data-id="${v.id}" data-to="${rows[i - 1]?.id || ''}" ${i ? '' : 'disabled'} aria-label="Sposta su ${esc(v.name)}">${icon('chevron')}</button>
            <button type="button" class="icon-btn" data-action="move" data-id="${v.id}" data-to="${rows[i + 1]?.id || ''}" ${i < rows.length - 1 ? '' : 'disabled'} aria-label="Sposta giù ${esc(v.name)}">${icon('chevron')}</button>
          </span>` : ''}
        </div>`).join('')}</section>`;
    }).join('') : `<div class="list">${emptyBox('Nessun fornitore', ui.q ? 'Prova con altre parole.' : 'Aggiungi un fornitore con il pulsante +.')}</div>`}
    <button class="fab" data-action="add" aria-label="Nuovo fornitore">${icon('plus')}</button>`;
  },
  seg(name, val) { ui[name] = val; },
  search(name, val) { ui[name] = val; },
  actions: {
    add() { editVendor(null); return false; },
    edit(el) { editVendor(el.dataset.id); return false; },
    cat(el) { ui.cat = el.value; },
    print() { printSheet(); return false; },
    openDoc(el) { openDoc(el.dataset.id); return false; },
    // L'ordine della lista è l'ordine nell'array: scambia con il vicino visibile.
    move(el) {
      if (!el.dataset.to) return false;
      update((st) => {
        const a = st.vendors.findIndex((x) => x.id === el.dataset.id), b = st.vendors.findIndex((x) => x.id === el.dataset.to);
        [st.vendors[a], st.vendors[b]] = [st.vendors[b], st.vendors[a]];
      });
      return false;
    },
  },
};

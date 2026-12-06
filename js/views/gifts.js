import { icon, esc, money, num, norm, segmented, emptyBox, toast } from '../ui.js';
import { update } from '../store.js';
import { giftStats, membersOf, groupTone } from '../model.js';
import { listViews } from './lists.js';
import { editFamily } from './guests.js';

const ui = { tab: 'famiglie', q: '', show: 'tutte', sort: 'nome' };
const objects = listViews.regalioggetti;

export default {
  title: 'Regali', icon: 'gift',
  render(s, p) {
    const cur = s.meta.currency;
    const head = `<div class="page-head">
      <div><h1>Regali</h1><p>Il regalo di ogni famiglia e chi c'è ancora da ringraziare.</p></div>
      <div class="head-actions">${segmented('tab', [['famiglie', 'Per famiglia'], ['oggetti', 'Altri regali']], ui.tab)}</div>
    </div>`;
    if (ui.tab === 'oggetti') return head + objects.render(s, p, true);

    const d = giftStats(s);
    const q = norm(ui.q);
    let fams = s.families.filter((f) => f.status === 'invitati' && f.rsvp !== 'no');
    if (q) fams = fams.filter((f) => norm(f.name).includes(q) || membersOf(s, f.id).some((g) => norm(g.name).includes(q)));
    if (ui.show === 'donato') fams = fams.filter((f) => +f.donation > 0);
    if (ui.show === 'no') fams = fams.filter((f) => !(+f.donation > 0));
    if (ui.show === 'grazie') fams = fams.filter((f) => +f.donation > 0 && !f.thankYouSent);
    fams = [...fams].sort(ui.sort === 'importo' ? (a, b) => (+b.donation || 0) - (+a.donation || 0) : (a, b) => a.name.localeCompare(b.name));
    const toThank = s.families.filter((f) => +f.donation > 0 && !f.thankYouSent).length;

    return head + `
    <div class="kpis">
      <div class="kpi"><b>${money(d.total, cur)}</b><span>totale raccolto</span></div>
      <div class="kpi"><b>${num(d.donors)}<span style="font-family:var(--sans);font-size:14px;color:var(--muted)"> / ${num(d.families)}</span></b><span>famiglie che hanno fatto il regalo</span></div>
      <div class="kpi"><b>${money(d.avg, cur)}</b><span>media per famiglia</span></div>
      <div class="kpi"><b>${num(toThank)}</b><span>da ringraziare</span></div>
    </div>
    <div class="toolbar">
      <label class="search">${icon('search')}<input id="q-gifts" type="search" placeholder="Cerca famiglia" value="${esc(ui.q)}" data-search="q" aria-label="Cerca"></label>
      ${segmented('show', [['tutte', 'Tutte'], ['donato', 'Regalo ricevuto'], ['no', 'Non ancora'], ['grazie', 'Da ringraziare']], ui.show)}
      <select class="chip" data-change="sort" aria-label="Ordina"><option value="nome" ${ui.sort === 'nome' ? 'selected' : ''}>Ordina per nome</option><option value="importo" ${ui.sort === 'importo' ? 'selected' : ''}>Ordina per importo</option></select>
    </div>
    <section class="list reveal">
      ${fams.length ? fams.map((f) => {
        const n = membersOf(s, f.id).length;
        return `<div class="row" style="cursor:default">
          <span class="avatar ${groupTone(f.group)}" data-action="family" data-id="${f.id}" style="cursor:pointer">${esc(f.name.replace(/^Fam\.\s*/, '').charAt(0))}</span>
          <span class="main" data-action="family" data-id="${f.id}" style="cursor:pointer"><span class="title" style="display:block">${esc(f.name)}</span>
            <span class="sub">${n} ${n === 1 ? 'persona' : 'persone'}${f.donationNote ? ' · ' + esc(f.donationNote) : ''}</span></span>
          <input class="money-input" type="number" inputmode="decimal" step="any" min="0" placeholder="0" value="${+f.donation || ''}" data-change="donation" data-id="${f.id}" aria-label="Regalo di ${esc(f.name)} in ${esc(cur)}">
          <button class="check ${f.thankYouSent ? 'on' : ''}" data-action="thanks" data-id="${f.id}" title="Ringraziamento inviato" aria-label="Ringraziamento inviato a ${esc(f.name)}" ${+f.donation > 0 ? '' : 'style="visibility:hidden"'}>${icon('check')}</button>
        </div>`;
      }).join('') : emptyBox('Nessuna famiglia', 'Cambia filtro o ricerca.')}
    </section>
    <p class="muted small" style="margin-top:10px">Scrivi l'importo accanto alla famiglia: si salva da solo. La spunta indica che il ringraziamento è stato inviato.</p>`;
  },
  seg(name, val) { if (ui.tab === 'oggetti' && name !== 'tab') objects.seg(name, val); else ui[name] = val; },
  search(name, val) { if (ui.tab === 'oggetti') objects.search(name, val); else ui[name] = val; },
  actions: {
    donation(el) {
      const v = el.value === '' ? 0 : Math.max(0, parseFloat(el.value) || 0);
      update((st) => { st.families.find((f) => f.id === el.dataset.id).donation = v; });
      toast('Regalo salvato');
      return false;
    },
    thanks(el) { update((st) => { const f = st.families.find((x) => x.id === el.dataset.id); f.thankYouSent = !f.thankYouSent; }); return false; },
    family(el) { editFamily(el.dataset.id); return false; },
    sort(el) { ui.sort = el.value; },
    ...objects.actions,
  },
};

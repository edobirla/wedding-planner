import { icon, esc, num, norm, initials, openSheet, formFields, readFields, toast, segmented, emptyBox } from '../ui.js';
import { update, uid, getState } from '../store.js';
import { guestStats, groupsOf, groupTone, membersOf, MENUS, MENU_SHORT, hasAllergy, RSVP, RSVP_LABEL, RSVP_TAG } from '../model.js';

const ui = { q: '', status: 'invitati', group: '', show: '' };
// Filtri rapidi per famiglia: stato dell'invito e risposta.
const SHOW = [
  ['', 'Tutti', () => true],
  ['dare', 'Invito da dare', (f) => !f.inviteSent],
  ['dato', 'Invito dato', (f) => !!f.inviteSent],
  ['si', 'Confermati', (f) => f.rsvp === 'si'],
  ['attesa', 'In attesa', (f) => f.rsvp === 'attesa'],
  ['no', 'Non vengono', (f) => f.rsvp === 'no'],
];
const SHOW_FN = Object.fromEntries(SHOW.map(([k, , fn]) => [k, fn]));

// Riquadri in alto: toccandoli si vede chi c'è dentro. [chiave, etichetta, numero, chi (persone o famiglie)]
const KPI = [
  ['total', 'persone', (st) => st.total],
  ['adults', 'adulti', (st) => st.adults],
  ['children', 'bambini', (st) => st.children],
  ['confirmed', 'confermati', (st) => st.confirmed],
  ['pending', 'in attesa', (st) => st.pending],
  ['toSend', 'inviti da spedire', (st) => st.invitesToSend],
];
// Stessi criteri di guestStats (model.js).
const KPI_WHO = {
  total: (g, f) => f.rsvp !== 'no',
  adults: (g, f) => f.rsvp !== 'no' && g.type !== 'bambino',
  children: (g, f) => f.rsvp !== 'no' && g.type === 'bambino',
  confirmed: (g, f) => f.rsvp === 'si',
  pending: (g, f) => f.rsvp === 'attesa',
};

function showKpi(s, k) {
  const fams = s.families.filter((f) => f.status === 'invitati');
  let title, rows;
  if (k === 'toSend') {
    const list = fams.filter((f) => !f.inviteSent && f.rsvp !== 'no');
    title = `Inviti da spedire (${list.length})`;
    rows = list.map((f) => [f.id, f.name, `${membersOf(s, f.id).length} persone${f.group ? ' · ' + f.group : ''}`]);
  } else {
    const [, label] = KPI.find(([x]) => x === k);
    rows = fams.flatMap((f) => membersOf(s, f.id).filter((g) => KPI_WHO[k](g, f)).map((g) => [f.id, g.name,
      [f.name, g.type === 'bambino' && g.age ? `${String(g.age).replace('.', ',')} anni` : ''].filter(Boolean).join(' · ')]));
    title = `${label[0].toUpperCase() + label.slice(1)} (${rows.length})`;
  }
  rows.sort((a, b) => a[1].localeCompare(b[1], 'it'));
  openSheet({
    title, footer: false,
    body: rows.length ? `<div class="list" style="margin:0">${rows.map(([fid, name, sub]) => `<div class="row" role="button" tabindex="0" data-fam="${fid}">
      <span class="main"><span class="title" style="display:block">${esc(name)}</span><span class="sub">${esc(sub)}</span></span>${icon('chevron')}</div>`).join('')}</div>`
      : emptyBox('Nessuno', 'Non c\'è nessuno in questo elenco.'),
    onOpen(d) {
      // Tocca una persona per aprire la sua famiglia.
      d.querySelector('.sheet-body').onclick = (e) => { const r = e.target.closest('[data-fam]'); if (r) editFamily(r.dataset.fam); };
    },
  });
}

const memberEditor = (g = {}) => {
  const k = g.id || uid('new');
  const type = g.type || 'adulto';
  return `<div class="m-edit" data-key="${k}" data-id="${esc(g.id || '')}">
    <div class="form">
      <div class="field"><label for="mn_${k}">Nome e cognome</label><input id="mn_${k}" name="mn_${k}" value="${esc(g.name || '')}" placeholder="Es. Rossi Marco" required></div>
      <div class="field half"><span class="label">Tipo</span>
        <div class="radio-seg" role="radiogroup">
          <label><input type="radio" name="mt_${k}" value="adulto" ${type === 'adulto' ? 'checked' : ''}><span>Adulto</span></label>
          <label><input type="radio" name="mt_${k}" value="bambino" ${type === 'bambino' ? 'checked' : ''}><span>Bambino</span></label>
        </div></div>
      <div class="field half"><label for="ma_${k}">Età (bambini)</label><input id="ma_${k}" name="ma_${k}" type="number" inputmode="decimal" step="any" min="0" value="${g.age ?? ''}"></div>
      <div class="field half"><label for="mm_${k}">Menù</label><select id="mm_${k}" name="mm_${k}">${MENUS.map(([v, l]) => `<option value="${v}" ${v === (g.menu || 'standard') ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field half"><label for="ml_${k}">Allergie / intolleranze</label><input id="ml_${k}" name="ml_${k}" value="${esc(g.allergy || '')}" placeholder="Es. glutine, frutta a guscio"></div>
      <div class="field"><label for="mo_${k}">Nota</label><input id="mo_${k}" name="mo_${k}" value="${esc(g.note || '')}"></div>
    </div>
    <button type="button" class="btn sm danger" data-remove-member style="grid-column:1/-1;justify-self:start">${icon('trash')}Rimuovi persona</button>
  </div>`;
};

const familyFields = (s) => [
  { k: 'name', label: 'Nome famiglia', placeholder: 'Es. Fam. Rossi', required: true, autofocus: true },
  { k: 'group', label: 'Gruppo', half: true, list: groupsOf(s) },
  { k: 'status', label: 'Lista', type: 'select', half: true, options: [['invitati', 'Invitati'], ['riserva', 'Lista di riserva']] },
  { k: 'rsvp', label: 'Risposta (RSVP)', type: 'select', half: true, options: RSVP },
  { k: 'probability', label: 'Probabilità che venga (0–10)', type: 'number', half: true },
  { k: 'inviteSent', label: 'Invito spedito', type: 'checkbox', half: true },
  { k: 'favor', label: 'Bomboniera', type: 'checkbox', half: true },
  { k: 'country', label: 'Paese', half: true, list: ['Italia', 'Romania', 'Francia', 'Germania', 'Austria', 'Inghilterra', 'USA', 'Canada', 'Australia', 'Brasile', 'Portogallo'] },
  { k: 'lang', label: 'Lingua invito', type: 'select', half: true, options: [['', '—'], ['it', 'Italiano'], ['ro', 'Rumeno'], ['en', 'Inglese']] },
  { k: 'notes', label: 'Note', type: 'textarea' },
];

export function editFamily(id) {
  const s = getState();
  const f = s.families.find((x) => x.id === id);
  const isNew = !f;
  const fam = f || { name: '', group: '', status: 'invitati', rsvp: 'attesa', inviteSent: false, favor: true, country: 'Italia', lang: 'it', invites: 1, probability: null, notes: '', donation: 0, donationNote: '' };
  const members = isNew ? [{}] : membersOf(s, id);
  const fields = familyFields(s);
  const moneyFields = [
    { k: 'donation', label: `Regalo ricevuto (${s.meta.currency})`, type: 'money', half: true },
    { k: 'thankYouSent', label: 'Ringraziamento inviato', type: 'checkbox', half: true },
    { k: 'donationNote', label: 'Nota sul regalo' },
  ];

  openSheet({
    title: isNew ? 'Nuova famiglia' : fam.name,
    body: `<div class="form">${formFields(fields, fam)}
      <div class="section-title">Componenti</div>
      <div id="members" style="grid-column:1/-1;display:grid;gap:10px">${members.map(memberEditor).join('')}</div>
      <button type="button" class="btn" id="add-member" style="grid-column:1/-1">${icon('plus')}Aggiungi persona</button>
      <div class="section-title">Regalo</div>
      ${formFields(moneyFields, fam)}</div>`,
    onOpen(d) {
      d.querySelector('#add-member').onclick = () => {
        d.querySelector('#members').insertAdjacentHTML('beforeend', memberEditor({}));
        d.querySelector('#members .m-edit:last-child input').focus();
      };
      d.querySelector('#members').onclick = (e) => {
        if (e.target.closest('[data-remove-member]')) e.target.closest('.m-edit').remove();
      };
    },
    onSubmit(form) {
      const data = { ...readFields(form, fields), ...readFields(form, moneyFields) };
      if (!data.name) { form.elements.name.focus(); toast('Scrivi il nome della famiglia'); return false; }
      const editors = [...form.querySelectorAll('.m-edit')];
      const rows = editors.map((el) => {
        const k = el.dataset.key;
        const v = (n) => form.elements[`${n}_${k}`]?.value?.trim() ?? '';
        const type = form.querySelector(`input[name="mt_${k}"]:checked`)?.value || 'adulto';
        return { id: el.dataset.id, name: v('mn'), type, age: v('ma') === '' ? null : parseFloat(v('ma')), menu: v('mm') || 'standard', allergy: v('ml'), note: v('mo') };
      }).filter((r) => r.name);
      update((st) => {
        let fid = id;
        if (isNew) { fid = uid('f'); st.families.push({ id: fid, ...fam, ...data }); }
        else Object.assign(st.families.find((x) => x.id === id), data);
        const keep = new Set(rows.map((r) => r.id).filter(Boolean));
        st.guests = st.guests.filter((g) => g.familyId !== fid || keep.has(g.id));
        rows.forEach((r) => {
          const g = r.id && st.guests.find((x) => x.id === r.id);
          if (g) Object.assign(g, r, { age: r.type === 'bambino' ? r.age : null });
          else st.guests.push({ ...r, id: uid('g'), familyId: fid, table: '', age: r.type === 'bambino' ? r.age : null });
        });
      });
      toast(isNew ? 'Famiglia aggiunta' : 'Modifiche salvate');
    },
    onDelete: isNew ? null : () => update((st) => {
      st.families = st.families.filter((x) => x.id !== id);
      st.guests = st.guests.filter((g) => g.familyId !== id);
    }),
  });
}

function familyRow(s, f) {
  const mem = membersOf(s, f.id);
  const kids = mem.filter((g) => g.type === 'bambino').length;
  return `<div class="fam">
    <div class="fam-head" data-action="edit" data-id="${f.id}" role="button" tabindex="0">
      <span class="avatar ${groupTone(f.group)}">${esc(initials(f.name))}</span>
      <span class="main" style="flex:1;min-width:0">
        <span class="title" style="display:block;font-weight:600">${esc(f.name)}</span>
        <span class="sub" style="font-size:13px;color:var(--muted)">${mem.length} ${mem.length === 1 ? 'persona' : 'persone'}${kids ? ` · ${kids} ${kids === 1 ? 'bambino' : 'bambini'}` : ''}${f.country ? ' · ' + esc(f.country) : ''}${f.inviteSent ? ' · invito spedito' : ''}</span>
      </span>
      ${f.status === 'invitati' ? `<span class="tag ${RSVP_TAG[f.rsvp]}">${RSVP_LABEL[f.rsvp]}</span>` : '<span class="tag">Riserva</span>'}
    </div>
    ${mem.length ? `<div class="members">${mem.map((g) => `<span class="member ${g.type === 'bambino' ? 'child' : ''}"><span class="dot"></span>${esc(g.name)}${g.type === 'bambino' && g.age ? ` <span class="muted">${String(g.age).replace('.', ',')} anni</span>` : ''}${MENU_SHORT[g.menu] ? ` <span class="m">${MENU_SHORT[g.menu]}</span>` : ''}${hasAllergy(g) ? ` <span class="m" title="${esc(g.allergy)}">ALLERGIE</span>` : ''}</span>`).join('')}</div>` : ''}
  </div>`;
}

export default {
  title: 'Invitati', icon: 'users',
  render(s) {
    const st = guestStats(s);
    const q = norm(ui.q);
    const fams = s.families.filter((f) => {
      if (f.status !== ui.status) return false;
      if (ui.group && f.group !== ui.group) return false;
      if (!SHOW_FN[ui.show](f)) return false;
      if (!q) return true;
      return norm(f.name).includes(q) || membersOf(s, f.id).some((g) => norm(g.name).includes(q));
    });
    const groups = [...new Set(fams.map((f) => f.group || 'Senza gruppo'))];
    // I numeri accanto ai filtri contano le persone, non le famiglie.
    const people = (list) => list.reduce((a, f) => a + membersOf(s, f.id).length, 0);
    const nRes = people(s.families.filter((f) => f.status === 'riserva'));
    const nInv = people(s.families.filter((f) => f.status === 'invitati'));
    const inList = s.families.filter((f) => f.status === ui.status && (!ui.group || f.group === ui.group));

    return `
    <div class="page-head">
      <div><h1>Invitati</h1><p>${num(st.total)} persone · ${num(st.families)} famiglie</p></div>
      <div class="head-actions"><button class="btn primary desk-only" data-action="add">${icon('plus')}Nuova famiglia</button></div>
    </div>
    <div class="kpis k6">${KPI.map(([k, label, n]) => `<button type="button" class="kpi" data-action="kpi" data-k="${k}"><b>${num(n(st))}</b><span>${label}</span></button>`).join('')}</div>
    <div class="toolbar">
      <label class="search">${icon('search')}<input id="q-guests" type="search" placeholder="Cerca persona o famiglia" value="${esc(ui.q)}" data-search="q" aria-label="Cerca"></label>
      ${segmented('status', [['invitati', 'Invitati', nInv], ['riserva', 'Riserva', nRes]], ui.status)}
      <select class="chip" data-change="group" aria-label="Gruppo"><option value="">Tutti i gruppi</option>${groupsOf(s).map((g) => `<option ${g === ui.group ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>
    </div>
    <div class="toolbar">${segmented('show', SHOW.map(([k, l, fn]) => [k, l, people(inList.filter(fn))]), ui.show)}</div>
    ${fams.length ? groups.map((gname) => {
      const list = fams.filter((f) => (f.group || 'Senza gruppo') === gname);
      const people = list.reduce((a, f) => a + membersOf(s, f.id).length, 0);
      return `<section class="list reveal"><div class="list-head"><h3>${esc(gname)}</h3><span class="muted small">${people} persone · ${list.length} famiglie</span></div>
        ${list.map((f) => familyRow(s, f)).join('')}</section>`;
    }).join('') : `<div class="list">${emptyBox(ui.q || ui.show ? 'Nessun risultato' : 'Nessuna famiglia', ui.q ? 'Prova con un altro nome.' : ui.show ? 'Nessuna famiglia in questo filtro.' : 'Aggiungi la prima famiglia con il pulsante +.')}</div>`}
    <button class="fab" data-action="add" aria-label="Nuova famiglia">${icon('plus')}</button>`;
  },
  seg(name, val) { ui[name] = val; },
  search(name, val) { ui[name] = val; },
  actions: {
    add() { editFamily(null); return false; },
    edit(el) { editFamily(el.dataset.id); return false; },
    group(el) { ui.group = el.value; },
    kpi(el, s) { showKpi(s, el.dataset.k); return false; },
  },
};

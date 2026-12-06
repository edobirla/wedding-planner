import { icon, esc, money, num, pct, fmtDate, relDays, daysUntil, parseDate, toast } from '../ui.js';

// Riduce la foto (max 1000 px, JPEG ~100-150 KB): sta nel documento Firestore, che ha un limite di 1 MiB.
async function shrink(file, max = 1000) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.78);
}
import { update } from '../store.js';
import { guestStats, budgetStats, giftStats, taskStats, deadlines, coupleNames, MENUS, MENU_LABEL, MENU_COLOR } from '../model.js';
import { editTask } from './tasks.js';
import { editExpense } from './budget.js';

function countdown(date) {
  const n = daysUntil(date);
  if (n === null) return '';
  if (n < 0) return `<p class="muted" style="margin-top:20px">Sposati da ${-n} giorni.</p>`;
  const d = parseDate(date);
  const now = new Date();
  let months = (d.getFullYear() - now.getFullYear()) * 12 + d.getMonth() - now.getMonth();
  if (d.getDate() < now.getDate()) months--;
  const weeks = Math.floor(n / 7);
  return `<div class="countdown">
    <div><b>${num(n)}</b><span>giorni</span></div>
    <div><b>${num(weeks)}</b><span>settimane</span></div>
    <div><b>${num(Math.max(0, months))}</b><span>mesi</span></div>
  </div>`;
}

export default {
  title: 'Panoramica', short: 'Home', icon: 'home',
  render(s) {
    const m = s.meta;
    const g = guestStats(s);
    const b = budgetStats(s);
    const d = giftStats(s);
    const t = taskStats(s);
    const dl = deadlines(s).filter((x) => x.days >= -30).slice(0, 6);
    const open = s.tasks.filter((x) => !x.done).slice(0, 7);
    const chosen = s.vendors.filter((v) => v.status === 'scelto');
    const cur = m.currency || '€';
    const budgetBase = b.cap || b.estimate;
    const specialMenus = MENUS.filter(([k]) => k !== 'standard');
    const [bride, groom] = coupleNames(s).split(' & ');

    return `
    <section class="card hero reveal ${m.photo ? 'with-photo' : ''}">
      <label class="hero-photo ${m.photo ? '' : 'empty'}" title="${m.photo ? 'Cambia foto' : 'Aggiungi una vostra foto'}">
        ${m.photo ? `<img src="${m.photo}" alt="${esc(coupleNames(s))}">` : `${icon('plus')}<span>Aggiungi una vostra foto</span>`}
        <input type="file" accept="image/*" data-change="photo" hidden>
        ${m.photo ? `<button type="button" class="hero-photo-del" data-action="delPhoto" aria-label="Togli la foto">${icon('x')}</button>` : ''}
      </label>
      <div class="hero-text">
      <div class="eyebrow">${esc(m.date ? 'Il grande giorno' : 'Benvenuti')}</div>
      <h1 class="names" style="margin-top:10px">${esc(bride || 'Il nostro')} <em>&amp;</em> ${esc(groom || 'matrimonio')}</h1>
      <div class="meta">
        ${m.date ? `<span>${icon('calendar')} ${esc(new Date(m.date + 'T00:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</span>` : '<span><a href="#/impostazioni">Imposta la data del matrimonio</a></span>'}
        ${m.venue ? `<span>${esc(m.venue)}${m.place ? ', ' + esc(m.place) : ''}</span>` : ''}
      </div>
      ${countdown(m.date)}
      </div>
    </section>

    <div class="bento" style="margin-top:14px">
      <a class="card stat reveal" style="--i:1" href="#/invitati">
        <span class="eyebrow">Invitati</span>
        <span class="value">${num(g.total)}</span>
        <span class="sub">${num(g.adults)} adulti · ${num(g.children)} bambini</span>
      </a>
      <a class="card stat reveal" style="--i:2" href="#/invitati">
        <span class="eyebrow">Conferme</span>
        <span class="value">${num(g.confirmed)}<small>/ ${num(g.confirmed + g.pending)}</small></span>
        <div class="bar"><span style="width:${pct(g.confirmed, g.confirmed + g.pending)}%"></span></div>
        <span class="sub">${num(g.invitesSent)} inviti spediti su ${num(g.families)}</span>
      </a>
      <a class="card stat reveal" style="--i:3" href="#/budget">
        <span class="eyebrow">Pagato</span>
        <span class="value" style="font-size:34px">${money(b.paid, cur)}</span>
        <div class="bar ${b.estimate > (b.cap || Infinity) ? 'over' : ''}"><span style="width:${pct(b.paid, budgetBase)}%"></span></div>
        <span class="sub">${money(b.toPay, cur)} ancora da pagare</span>
      </a>
      <a class="card stat reveal" style="--i:4" href="#/regali">
        <span class="eyebrow">Regali</span>
        <span class="value" style="font-size:34px">${money(d.total, cur)}</span>
        <span class="sub">${num(d.donors)} famiglie su ${num(d.families)}</span>
      </a>

      <section class="card span2 reveal" style="--i:5">
        <div class="card-title"><h2>Prossime scadenze</h2><a href="#/attivita">Tutte</a></div>
        ${dl.length ? `<div>${dl.map((x) => `
          <button class="row" style="padding:11px 0" data-action="${x.kind === 'task' ? 'task' : 'expense'}" data-id="${x.id}">
            <span class="avatar ${x.days < 0 ? 'b' : x.days <= 14 ? 's' : ''}" style="width:44px;height:44px;flex-direction:column;line-height:1">
              <span style="font-size:18px">${parseDate(x.date).getDate()}</span><span style="font-family:var(--sans);font-size:10px;text-transform:uppercase">${fmtDate(x.date, false).split(' ')[1]}</span></span>
            <span class="main"><span class="title" style="display:block">${esc(x.title)}</span>
              <span class="sub">${x.amount ? money(x.amount, cur) + ' · ' : ''}${esc(relDays(x.date))}</span></span>
            ${icon('chevron')}
          </button>`).join('')}</div>`
          : `<p class="muted small" style="margin:0">Nessuna scadenza in arrivo. Aggiungi una data alle <a href="#/attivita">cose da fare</a> o ai saldi nel <a href="#/budget">budget</a> per vederle qui.</p>`}
      </section>

      <section class="card span2 reveal" style="--i:6">
        <div class="card-title"><h2>Da fare</h2><a href="#/attivita">${t.done} di ${t.total} fatte</a></div>
        <div class="bar" style="margin:-4px 0 10px"><span style="width:${pct(t.done, t.total)}%"></span></div>
        ${open.length ? open.map((x) => `
          <div class="row" style="padding:9px 0;min-height:0;cursor:default">
            <button class="check" data-action="toggle" data-id="${x.id}" aria-label="Segna come fatta">${icon('check')}</button>
            <span class="main" data-action="task" data-id="${x.id}" style="cursor:pointer"><span class="title" style="display:block;font-weight:400">${esc(x.title)}</span></span>
            ${x.due ? `<span class="tag ${daysUntil(x.due) < 0 ? 'rose' : 'sand'}">${esc(fmtDate(x.due, false))}</span>` : ''}
          </div>`).join('') : '<p class="muted small">Tutto fatto. Bravi!</p>'}
      </section>

      <section class="card span2 reveal" style="--i:7">
        <div class="card-title"><h2>Menù</h2><a href="#/menu">Dettagli</a></div>
        <div class="kpis" style="grid-template-columns:repeat(2,1fr);margin-bottom:12px">
          <div class="kpi"><b>${num(g.adults)}</b><span>menù adulti</span></div>
          <div class="kpi"><b>${num(g.children)}</b><span>menù bambini</span></div>
        </div>
        <div class="tags">${specialMenus.map(([k]) => {
          const n = g.menus[k].adulto + g.menus[k].bambino;
          return `<span class="tag" style="background:${MENU_COLOR[k]}22;color:#4A4741"><i style="width:7px;height:7px;border-radius:50%;background:${MENU_COLOR[k]}"></i>${esc(MENU_LABEL[k])} ${n}</span>`;
        }).join('')}<span class="tag" style="background:${MENU_COLOR.allergy}22;color:#4A4741"><i style="width:7px;height:7px;border-radius:50%;background:${MENU_COLOR.allergy}"></i>Allergie / intolleranze ${g.allergies.length}</span></div>
      </section>

      <section class="card span2 reveal" style="--i:8">
        <div class="card-title"><h2>Fornitori scelti</h2><a href="#/fornitori">Tutti</a></div>
        ${chosen.length ? chosen.map((v) => `
          <div class="row" style="padding:8px 0;min-height:0;cursor:default">
            <span class="main"><span class="title" style="display:block">${esc(v.name)}</span><span class="sub">${esc(v.category)}${v.cost ? ' · ' + esc(v.cost) : ''}</span></span>
            ${v.phone ? `<a class="icon-btn" href="tel:${esc(v.phone.replace(/\s/g, ''))}" aria-label="Chiama ${esc(v.name)}">${icon('phone')}</a>` : ''}
          </div>`).join('') : '<p class="muted small">Nessun fornitore scelto.</p>'}
      </section>
    </div>`;
  },
  actions: {
    async photo(el) {
      const f = el.files[0];
      if (!f) return false;
      try {
        const url = await shrink(f);
        update((st) => { st.meta.photo = url; });
      } catch { toast('Foto non leggibile, prova con un JPEG o PNG'); }
      return false;
    },
    delPhoto() { if (confirm('Togliere la foto?')) update((st) => { st.meta.photo = ''; }); return false; },
    toggle(el, s) { update((st) => { const t = st.tasks.find((x) => x.id === el.dataset.id); t.done = !t.done; }); return false; },
    task(el) { editTask(el.dataset.id); return false; },
    expense(el) { editExpense(el.dataset.id); return false; },
  },
};

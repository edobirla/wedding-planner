// Piccoli strumenti condivisi: icone, formati, foglio di modifica, toast.

const P = {
  home: '<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19.5c.6-3.3 2.9-5.2 5.5-5.2s4.9 1.9 5.5 5.2"/><circle cx="16.8" cy="9" r="2.5"/><path d="M15.8 14.3c2.5-.3 4.4 1.3 4.9 4.4"/>',
  wallet: '<rect x="3" y="6" width="18" height="13.5" rx="2.5"/><path d="M3 10.5h18M15.5 15h2.5"/>',
  tasks: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.3 12.2 2.5 2.5 4.9-5"/>',
  check: '<path d="m5.5 12.5 4.2 4.2L18.5 8"/>',
  store: '<path d="M4 9.2 5.7 4.5h12.6L20 9.2M4 9.2h16M4 9.2v1.3a2.67 2.67 0 0 0 5.33 0 2.67 2.67 0 0 0 5.34 0 2.67 2.67 0 0 0 5.33 0V9.2M5.5 13.5V20h13v-6.5M10 20v-4h4v4"/>',
  table: '<circle cx="12" cy="12" r="4.3"/><circle cx="12" cy="3.8" r="1.6"/><circle cx="12" cy="20.2" r="1.6"/><circle cx="3.8" cy="12" r="1.6"/><circle cx="20.2" cy="12" r="1.6"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  gift: '<rect x="3.8" y="8.5" width="16.4" height="4" rx="1"/><path d="M5.5 12.5V20h13v-7.5M12 8.5V20M12 8.5S7.2 9 7 6.6C6.8 4 10.6 4.4 12 8.5zm0 0s4.8.5 5-1.9C17.2 4 13.4 4.4 12 8.5z"/>',
  coins: '<ellipse cx="12" cy="6.8" rx="6.5" ry="2.6"/><path d="M5.5 6.8v5.1c0 1.4 2.9 2.6 6.5 2.6s6.5-1.2 6.5-2.6V6.8M5.5 11.9V17c0 1.4 2.9 2.6 6.5 2.6s6.5-1.2 6.5-2.6v-5.1"/>',
  list: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.6" cy="6.5" r="1"/><circle cx="4.6" cy="12" r="1"/><circle cx="4.6" cy="17.5" r="1"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  chevron: '<path d="m9.5 6 6 6-6 6"/>',
  phone: '<path d="M6.6 4h2.9l1.5 4-2 1.3a10 10 0 0 0 5.7 5.7l1.3-2 4 1.5v2.9a2 2 0 0 1-2.2 2A16 16 0 0 1 4.6 6.2 2 2 0 0 1 6.6 4z"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.2"/><path d="m4.2 7.2 7.8 5.8 7.8-5.8"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.3 11v5.5M13.7 11v5.5"/>',
  utensils: '<path d="M7 3v8M4.8 3v5a2.2 2.2 0 0 0 4.4 0V3M7 11v10M16.5 21V3c-2 1.5-3.3 4.2-3.3 7.3V14h3.3"/>',
  heart: '<path d="M12 19.5s-7.5-4.5-7.5-10a4.2 4.2 0 0 1 7.5-2.6 4.2 4.2 0 0 1 7.5 2.6c0 5.5-7.5 10-7.5 10z"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14"/>',
  upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 20h14"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>',
  bag: '<path d="M5 8h14l-1.1 12H6.1zM9 8V6.5a3 3 0 0 1 6 0V8"/>',
  shirt: '<path d="M8.5 4 3.8 7l1.9 3.8 2.3-1V20h8V9.8l2.3 1L20.2 7l-4.7-3c-.7 1.4-2 2.2-3.5 2.2S9.2 5.4 8.5 4z"/>',
  suitcase: '<rect x="4" y="8" width="16" height="12" rx="2.5"/><path d="M9 8V5.5h6V8M4 13h16"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.4 3.5 5.4 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.4-3.5-8.5S9.6 5.9 12 3.5z"/>',
  pen: '<path d="M4.5 19.5 5.5 15 16 4.5l3.5 3.5L9 18.5zM13.5 7l3.5 3.5"/>',
  flower: '<circle cx="12" cy="9" r="2.3"/><path d="M12 6.7c0-2.5 3.5-2.5 3.5 0 2.5-.4 2.9 3 .5 3.6 1.2 2.2-1.6 4.1-3.2 2.3M12 6.7c0-2.5-3.5-2.5-3.5 0-2.5-.4-2.9 3-.5 3.6-1.2 2.2 1.6 4.1 3.2 2.3M12 11.3V21M12 17c-2.5 0-4-1.3-4.5-3M12 18.5c2 0 3.5-1 4-2.5"/>',
  file: '<path d="M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8zM14 3.5V8h4.5M9 13h6M9 16.5h4"/>',
  printer: '<path d="M7 9V4h10v5M7 17H5a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 5 9h14a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 19 17h-2M7 14h10v6H7z"/>',
  music: '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
};

export const icon = (name, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ''}</svg>`;

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const nf0 = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' });
const nf2 = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
export const num = (n) => nf0.format(n || 0);
export const money = (n, cur = '€') => {
  const v = Math.round((+n || 0) * 100) / 100;
  return `${(v % 1 ? nf2 : nf0).format(v)} ${cur}`;
};
export const pct = (a, b) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0);

const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
export const parseDate = (s) => (s ? new Date(s + 'T00:00:00') : null);
export function fmtDate(s, withYear = true) {
  const d = parseDate(s);
  if (!d || isNaN(d)) return '';
  return `${d.getDate()} ${MESI[d.getMonth()]}${withYear ? ' ' + d.getFullYear() : ''}`;
}
export function today() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
export const daysUntil = (s) => (s ? Math.round((parseDate(s) - today()) / 86400000) : null);
export function relDays(s) {
  const n = daysUntil(s);
  if (n === null) return '';
  if (n === 0) return 'oggi';
  if (n === 1) return 'domani';
  if (n === -1) return 'ieri';
  return n > 0 ? `tra ${n} giorni` : `${-n} giorni fa`;
}

export const initials = (name) => (name || '?').replace(/^Fam\.\s*/, '').trim().charAt(0).toUpperCase();
export const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// ---------- Form ----------
// campo: { k, label, type: text|number|date|time|select|textarea|checkbox|money, options: [[val, label]], half, hint, list, placeholder }
export function formFields(fields, values = {}) {
  return fields.map((f) => {
    if (f.type === 'section') return `<div class="section-title">${esc(f.label)}</div>`;
    if (f.type === 'html') return f.html;
    const v = values[f.k] ?? f.default ?? '';
    const id = 'f_' + f.k;
    const cls = `field${f.half ? ' half' : ''}`;
    const hint = f.hint ? `<span class="hint">${esc(f.hint)}</span>` : '';
    if (f.type === 'checkbox') {
      return `<div class="${cls}"><label class="toggle"><input type="checkbox" name="${f.k}" ${v ? 'checked' : ''}> ${esc(f.label)}</label>${hint}</div>`;
    }
    let input;
    if (f.type === 'select') {
      input = `<select id="${id}" name="${f.k}">${f.options.map(([ov, ol]) => `<option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(ol)}</option>`).join('')}</select>`;
    } else if (f.type === 'textarea') {
      input = `<textarea id="${id}" name="${f.k}" placeholder="${esc(f.placeholder || '')}">${esc(v)}</textarea>`;
    } else {
      const t = f.type === 'money' ? 'number' : (f.type || 'text');
      const extra = f.type === 'money' || f.type === 'number' ? 'inputmode="decimal" step="any"' : '';
      const dl = f.list ? `list="dl_${f.k}"` : '';
      input = `<input id="${id}" name="${f.k}" type="${t}" value="${esc(v ?? '')}" ${extra} ${dl} placeholder="${esc(f.placeholder || '')}" ${f.required ? 'required' : ''} ${f.autofocus ? 'autofocus' : ''}>`;
      if (f.list) input += `<datalist id="dl_${f.k}">${f.list.map((o) => `<option value="${esc(o)}">`).join('')}</datalist>`;
    }
    return `<div class="${cls}"><label for="${id}">${esc(f.label)}</label>${input}${hint}</div>`;
  }).join('');
}

export function readFields(form, fields) {
  const out = {};
  for (const f of fields) {
    if (!f.k || f.type === 'section' || f.type === 'html') continue;
    const el = form.elements[f.k];
    if (!el) continue;
    if (f.type === 'checkbox') out[f.k] = el.checked;
    else if (f.type === 'number' || f.type === 'money') out[f.k] = el.value === '' ? (f.type === 'money' ? 0 : null) : parseFloat(el.value);
    else out[f.k] = el.value.trim();
  }
  return out;
}

// ---------- Sheet ----------
const sheet = () => document.getElementById('sheet');

export function openSheet({ title, body, submitLabel = 'Salva', onSubmit, onDelete, deleteLabel = 'Elimina', onOpen, footer = true }) {
  const d = sheet();
  d.innerHTML = `
    <form method="dialog" class="sheet-form" style="display:contents" novalidate>
      <div class="grip"></div>
      <div class="sheet-head"><h2 id="sheet-title">${esc(title)}</h2>
        <button type="button" class="icon-btn" data-close aria-label="Chiudi">${icon('x')}</button></div>
      <div class="sheet-body">${body}</div>
      ${footer ? `<div class="sheet-foot">
        ${onDelete ? `<button type="button" class="btn danger" data-delete>${icon('trash')}${esc(deleteLabel)}</button>` : ''}
        <div class="right"><button type="button" class="btn ghost" data-close>Annulla</button>
        ${onSubmit ? `<button type="submit" class="btn primary">${esc(submitLabel)}</button>` : ''}</div>
      </div>` : ''}
    </form>`;
  const form = d.querySelector('form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (onSubmit && onSubmit(form) !== false) closeSheet();
  });
  d.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeSheet));
  d.querySelector('[data-delete]')?.addEventListener('click', () => {
    if (confirm('Vuoi eliminarlo? Non si può annullare.')) { onDelete(); closeSheet(); }
  });
  // Chiude toccando fuori solo se anche la pressione è iniziata fuori:
  // selezionando del testo e rilasciando fuori dal riquadro non deve chiudersi.
  let downOut = false;
  d.onpointerdown = (e) => { downOut = e.target === d; };
  d.onclick = (e) => { if (downOut && e.target === d) closeSheet(); downOut = false; };
  if (!d.open) d.showModal(); // può già essere aperto: un foglio che ne apre un altro
  onOpen?.(d, form);
  if (matchMedia('(min-width: 768px)').matches) d.querySelector('[autofocus]')?.focus();
  return form;
}
export function closeSheet() { const d = sheet(); if (d.open) d.close(); }

// ---------- Toast ----------
let tt;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(tt);
  tt = setTimeout(() => t.classList.remove('show'), 2200);
}

export const segmented = (name, options, current) =>
  `<div class="seg" role="tablist">${options.map(([v, l, c]) =>
    `<button type="button" role="tab" data-seg="${name}" data-val="${esc(v)}" class="${String(v) === String(current) ? 'on' : ''}" aria-selected="${String(v) === String(current)}">${esc(l)}${c !== undefined ? `<span class="c">${c}</span>` : ''}</button>`).join('')}</div>`;

export const emptyBox = (title, text) => `<div class="empty"><span class="serif">${esc(title)}</span>${esc(text)}</div>`;

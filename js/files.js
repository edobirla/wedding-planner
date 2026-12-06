// PDF di preventivi e contratti, allegati ai fornitori.
// I file stanno in IndexedDB su questo dispositivo; nello stato c'è solo l'elenco
// (vendor.docs = [{ id, name, kind, size, date }]).
// ponytail: solo locale; con Firebase vanno spostati su Firebase Storage (vedi README).
import { icon, esc, fmtDate, toast } from './ui.js';
import { update, uid, getState } from './store.js';

const db = new Promise((ok, ko) => {
  const r = indexedDB.open('wedding-files', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => ko(r.error);
});
const tx = async (mode, fn) => {
  const t = (await db).transaction('files', mode);
  const req = fn(t.objectStore('files'));
  return new Promise((ok, ko) => { t.oncomplete = () => ok(req?.result); t.onerror = () => ko(t.error); });
};
const putFile = (id, blob) => tx('readwrite', (s) => s.put(blob, id));
const getFile = (id) => tx('readonly', (s) => s.get(id));
const delFile = (id) => tx('readwrite', (s) => s.delete(id));

export const KINDS = [['preventivo', 'Preventivo'], ['contratto', 'Contratto'], ['altro', 'Altro']];
const KIND_LABEL = Object.fromEntries(KINDS);
const kb = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export async function openDoc(id) {
  const blob = await getFile(id);
  if (!blob) { toast('File non presente su questo dispositivo'); return; }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Blocco "Documenti" dentro uno sheet. Le modifiche si salvano subito.
export function docsBlock(vendorId) {
  if (!vendorId) return '<p class="muted small" style="grid-column:1/-1;margin:0">Salva prima il fornitore per allegare preventivi e contratti.</p>';
  return `<div class="docs" data-docs="${vendorId}" style="grid-column:1/-1">${docsList(vendorId)}</div>`;
}

function docsList(vendorId) {
  const v = getState().vendors.find((x) => x.id === vendorId);
  const docs = v?.docs || [];
  return `${docs.length ? `<ul class="doc-list">${docs.map((d) => `<li>
      <button type="button" class="doc" data-open="${d.id}">${icon('file')}<span><b>${esc(d.name)}</b><span class="muted xs">${esc(KIND_LABEL[d.kind] || '')} · ${kb(d.size)}${d.date ? ' · ' + esc(fmtDate(d.date)) : ''}</span></span></button>
      <button type="button" class="icon-btn" style="width:30px;height:30px" data-deldoc="${d.id}" aria-label="Elimina ${esc(d.name)}">${icon('x')}</button></li>`).join('')}</ul>`
    : '<p class="muted small" style="margin:0 0 10px">Nessun documento allegato.</p>'}
    <div class="doc-add">
      <select data-kind aria-label="Tipo di documento">${KINDS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
      <label class="btn sm">${icon('upload')}Allega PDF<input type="file" accept="application/pdf,.pdf" data-file hidden></label>
    </div>`;
}

// Da chiamare in onOpen dello sheet.
export function wireDocs(root) {
  const box = root.querySelector('[data-docs]');
  if (!box) return;
  const vendorId = box.dataset.docs;
  const refresh = () => { box.innerHTML = docsList(vendorId); };
  box.addEventListener('click', async (e) => {
    const o = e.target.closest('[data-open]');
    if (o) openDoc(o.dataset.open);
    const d = e.target.closest('[data-deldoc]');
    if (d && confirm('Eliminare questo documento?')) {
      await delFile(d.dataset.deldoc);
      update((st) => { const v = st.vendors.find((x) => x.id === vendorId); v.docs = v.docs.filter((x) => x.id !== d.dataset.deldoc); });
      refresh();
    }
  });
  box.addEventListener('change', async (e) => {
    if (!e.target.matches('[data-file]')) return;
    const kind = box.querySelector('[data-kind]').value;
    for (const f of e.target.files) {
      const id = uid('d');
      try { await putFile(id, f); } catch { toast('Spazio esaurito sul dispositivo'); return; }
      update((st) => {
        const v = st.vendors.find((x) => x.id === vendorId);
        (v.docs ||= []).push({ id, name: f.name.replace(/\.pdf$/i, ''), kind, size: f.size, date: new Date().toLocaleDateString('sv') }); // AAAA-MM-GG locale
      });
    }
    toast('Documento allegato');
    refresh();
  });
}

// Link ai documenti per le righe della lista fornitori.
export const docChips = (v) => (v?.docs || []).map((d) => `<a href="#" data-action="openDoc" data-id="${d.id}" title="${esc(d.name)}">${icon('file')}${esc(KIND_LABEL[d.kind] || 'PDF')}</a>`).join('');

export const deleteDocs = (v) => (v?.docs || []).forEach((d) => delFile(d.id));

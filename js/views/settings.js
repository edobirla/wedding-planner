import { icon, esc, formFields, readFields, toast } from '../ui.js';
import { update, replaceState, fetchSeed, emptyState } from '../store.js';
import { currentUser, logout } from '../firebase.js';
import { storageUsed, STORAGE_LIMIT } from '../model.js';
import { pct } from '../ui.js';

const fields = [
  { k: 'bride', label: 'Sposa', half: true },
  { k: 'groom', label: 'Sposo', half: true },
  { k: 'date', label: 'Data del matrimonio', type: 'date', half: true },
  { k: 'time', label: 'Ora della cerimonia', type: 'time', half: true },
  { k: 'venue', label: 'Location', half: true },
  { k: 'place', label: 'Luogo', half: true },
  { k: 'vibe', label: 'Stile', half: true },
  { k: 'anniversary', label: 'Anniversario', type: 'date', half: true },
  { k: 'budgetCap', label: 'Budget massimo', type: 'money', half: true, hint: 'Lascia 0 per usare il totale dei preventivi' },
  { k: 'currency', label: 'Valuta', type: 'select', half: true, options: [['€', 'Euro (€)'], ['RON', 'Leu (RON)'], ['$', 'Dollaro ($)'], ['£', 'Sterlina (£)']] },
  { k: 'giftRegistry', label: 'Lista nozze / IBAN per i regali' },
];

function download(s) {
  const blob = new Blob([JSON.stringify(s, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `matrimonio-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default {
  title: 'Impostazioni', icon: 'settings',
  render(s) {
    return `
    <div class="page-head"><div><h1>Impostazioni</h1><p>Dettagli del matrimonio, backup e condivisione.</p></div></div>
    <div class="cols">
      <section class="card reveal">
        <div class="card-title"><h2>Il matrimonio</h2></div>
        <form id="meta-form" class="form" onsubmit="return false">${formFields(fields, s.meta)}
          <div class="field"><span class="label">Palette colori</span><div class="swatches">${(s.meta.palette || []).map((c) => `<span style="background:${esc(c)}" title="${esc(c)}"></span>`).join('')}</div></div>
          <div class="field"><button class="btn primary" data-action="saveMeta" style="justify-self:start">Salva</button></div>
        </form>
      </section>
      <div>
        <section class="card reveal" style="--i:1">
          <div class="card-title"><h2>Condivisione</h2></div>
          <p class="small" style="margin:0 0 10px">I dati sono condivisi online: ogni modifica arriva subito sugli altri dispositivi, anche PDF e foto.</p>
          <p class="small" style="margin:0 0 6px">Spazio usato (canzoni, PDF, dati): <b>${Math.round(storageUsed(s) / 1048576)} MB</b> di ${STORAGE_LIMIT / 1048576} MB gratuiti</p>
          <div class="bar ${storageUsed(s) >= STORAGE_LIMIT * 0.8 ? 'over' : ''}" style="margin:0 0 12px"><span style="width:${pct(storageUsed(s), STORAGE_LIMIT)}%"></span></div>
          <p class="small muted" style="margin:0 0 12px">Accesso come <b>${esc(currentUser()?.email || '')}</b></p>
          <button class="btn" data-action="logout">Esci</button>
        </section>
        <section class="card reveal" style="--i:2">
          <div class="card-title"><h2>Backup</h2></div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <button class="btn" data-action="export">${icon('download')}Scarica backup (.json)</button>
            <label class="btn" style="cursor:pointer">${icon('upload')}Importa backup<input type="file" accept="application/json,.json" data-change="import" hidden></label>
            <button class="btn" data-action="seed">${icon('upload')}Ricarica i dati del planner</button>
            <button class="btn danger" data-action="wipe">${icon('trash')}Cancella tutti i dati</button>
          </div>
          <p class="xs muted" style="margin:12px 0 0">Il backup contiene dati personali: non caricarlo su GitHub. I PDF dei fornitori non sono nel backup: restano online.</p>
        </section>
      </div>
    </div>`;
  },
  actions: {
    logout() { if (confirm('Uscire da questo account?')) logout(); return false; },
    saveMeta() {
      const form = document.getElementById('meta-form');
      const v = readFields(form, fields);
      update((st) => Object.assign(st.meta, v));
      toast('Dettagli salvati');
      return false;
    },
    export(el, s) { download(s); return false; },
    async import(el) {
      const file = el.files[0];
      if (!file) return false;
      try {
        const doc = JSON.parse(await file.text());
        if (!doc || !Array.isArray(doc.families)) throw new Error();
        if (!confirm('Sostituire tutti i dati con quelli del backup?')) return false;
        replaceState(doc);
        toast('Backup importato');
      } catch { toast('File non valido'); }
      return false;
    },
    async seed() {
      const doc = await fetchSeed();
      if (!doc) { toast('Nessun file private/seed.json trovato'); return false; }
      if (!confirm('Sostituire i dati attuali con quelli del planner? Le modifiche fatte nell\'app andranno perse.')) return false;
      replaceState(doc);
      toast('Dati del planner caricati');
      return false;
    },
    wipe(el, s) {
      if (!confirm('Cancellare tutti i dati per entrambi? Scarica prima un backup se ti servono.')) return false;
      replaceState(emptyState());
      toast('Dati cancellati');
      return false;
    },
  },
};

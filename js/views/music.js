// Musica: canzoni da YouTube (o mp3), playlist per momento, taglio, esportazione per il DJ.
// Scaricare da YouTube ed esportare richiede tools/server.py sul Mac; ascoltare e tagliare funziona ovunque.
import { icon, esc, openSheet, toast, emptyBox } from '../ui.js';
import { update, uid, getState, refresh as rerender } from '../store.js';
import { coupleNames } from '../model.js';
import { putFile, getFile, delFile } from '../files.js';

const ui = { url: '', pl: '', busy: '', playing: '' };
const player = new Audio();
const urls = new Map(); // id file -> blob URL già pronto
let stopAt = 0;
let helper = null; // true se l'app gira sul server del Mac
fetch('/api/ping').then((r) => { helper = r.ok; }).catch(() => { helper = false; }).finally(rerender);

export const fmtDur = (sec) => {
  sec = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = String(sec % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};
// Per i campi del taglio: al decimo di secondo ("1:02.5")
const fmtIn = (sec) => { const m = Math.floor((sec || 0) / 60), x = (Math.round(((sec || 0) % 60) * 10) / 10).toFixed(1).replace(/\.0$/, ''); return `${m}:${x.padStart(x.includes('.') ? 4 : 2, '0')}`; };
// "1:23", "1:23.5" o "83" -> secondi
const parseDur = (t) => String(t || '').trim().split(':').reduce((a, x) => a * 60 + (parseFloat(x.replace(',', '.')) || 0), 0);
export const songLen = (x) => Math.max(0, (x.end || x.dur || 0) - (x.start || 0));
const plLen = (pl) => pl.songs.reduce((a, x) => a + songLen(x), 0);
const trimmed = (x) => (x.start || 0) > 0.05 || (x.end && x.end < (x.dur || 0) - 0.05);

async function srcOf(file) {
  if (!urls.has(file)) {
    const blob = await getFile(file);
    if (!blob) throw new Error('File non trovato');
    urls.set(file, URL.createObjectURL(blob));
  }
  return urls.get(file);
}

player.ontimeupdate = () => {
  if (stopAt && player.currentTime >= stopAt) player.pause();
  // Aggiorna la barra senza ridisegnare la pagina (si può trascinare mentre suona).
  const bar = document.querySelector('[data-seek]');
  if (bar && document.activeElement !== bar) bar.value = player.currentTime;
  const t = document.querySelector('[data-seek-t]');
  if (bar && t) t.textContent = `${fmtDur(player.currentTime - bar.min)} / ${fmtDur(bar.max - bar.min)}`;
};
addEventListener('input', (e) => { if (e.target.matches('[data-seek]')) player.currentTime = +e.target.value; });
player.onpause = () => { if (ui.playing) { ui.playing = ''; rerender(); } };

async function play(song, from = song.start || 0, to = song.end || 0) {
  try {
    player.src = await srcOf(song.file);
    player.currentTime = from;
    stopAt = to;
    await player.play();
    ui.playing = song.id;
  } catch (e) { console.error(e); toast('Impossibile riprodurre'); }
  rerender();
}

const findSong = (s, id) => {
  for (const pl of s.music.playlists) { const x = pl.songs.find((y) => y.id === id); if (x) return { pl, song: x }; }
  return {};
};

function audioDur(blob) {
  return new Promise((ok) => {
    const a = new Audio();
    a.onloadedmetadata = () => ok(a.duration || 0);
    a.onerror = () => ok(0);
    a.src = URL.createObjectURL(blob);
  });
}

async function addSong(plId, blob, title, src = '', dur = 0, pendingId = '') {
  const id = uid('m');
  ui.busy = `Carico “${title}”…`; rerender();
  try {
    await putFile(id, blob);
    urls.set(id, URL.createObjectURL(blob));
    dur = dur || await audioDur(blob);
    update((st) => {
      const x = pendingId && findSong(st, pendingId).song;
      // Link messo dal telefono: si riempie al suo posto, tenendo il nome se l'avete già cambiato.
      if (x) Object.assign(x, { file: id, title: x.title === x.src ? title : x.title, dur, size: blob.size, pending: false });
      else st.music.playlists.find((p) => p.id === plId).songs.push({ id: uid('s'), file: id, title, src, dur, size: blob.size, start: 0, end: 0 });
    });
    toast('Canzone aggiunta');
  } catch (e) { console.error(e); toast('Caricamento non riuscito'); }
  ui.busy = ''; rerender();
}

async function fromYoutube(plId, url, pendingId = '') {
  ui.busy = 'Scarico da YouTube… (può volerci un minuto)'; rerender();
  try {
    const r = await fetch('/api/youtube', { method: 'POST', body: JSON.stringify({ url }) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.status);
    const title = decodeURIComponent(r.headers.get('X-Title') || 'Senza titolo');
    ui.url = '';
    await addSong(plId, await r.blob(), title, url, +r.headers.get('X-Duration') || 0, pendingId);
  } catch (e) { console.error(e); ui.busy = ''; rerender(); alert('Download non riuscito: ' + e.message); }
}

// ---------- Modifica canzone: nome, playlist, taglio ----------
function editSong(id) {
  const s = getState();
  const { pl, song } = findSong(s, id);
  if (!song) return;
  openSheet({
    title: song.title,
    body: `<div class="form">
      <div class="field"><label for="f_title">Nome della canzone</label><input id="f_title" name="title" value="${esc(song.title)}"></div>
      <div class="field"><label for="f_pl">Playlist</label><select id="f_pl" name="pl">${s.music.playlists.map((p) => `<option value="${p.id}" ${p.id === pl.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
      ${song.pending ? '<p class="muted small" style="grid-column:1/-1;margin:0">Il taglio si fa dopo averla scaricata dal Mac.</p>' : `
      <div class="section-title">Taglio</div>
      <div class="field" style="grid-column:1/-1"><audio controls preload="metadata" style="width:100%" data-prev></audio>
        <span class="hint">Fai partire la canzone, fermala nel punto giusto e premi “Inizia da qui” o “Finisci qui”. Durata originale ${fmtDur(song.dur)}.</span></div>
      <div class="field half"><label for="f_start">Inizio</label><input id="f_start" name="start" value="${fmtIn(song.start || 0)}" inputmode="decimal">
        <button type="button" class="btn sm" data-set="start" style="margin-top:6px">Inizia da qui</button></div>
      <div class="field half"><label for="f_end">Fine</label><input id="f_end" name="end" value="${fmtIn(song.end || song.dur)}" inputmode="decimal">
        <button type="button" class="btn sm" data-set="end" style="margin-top:6px">Finisci qui</button></div>
      <div class="field" style="grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn sm" data-try="start">${icon('play')}Ascolta l'inizio</button>
        <button type="button" class="btn sm" data-try="end">${icon('play')}Ascolta gli ultimi 8 s</button>
        <button type="button" class="btn sm ghost" data-try="reset">Togli il taglio</button>
      </div>
      `}
      ${song.src ? `<p class="muted small" style="grid-column:1/-1;margin:0"><a href="${esc(song.src)}" target="_blank" rel="noopener">Apri su YouTube</a></p>` : ''}
    </div>`,
    async onOpen(d) {
      player.pause();
      if (song.pending) return;
      const a = d.querySelector('[data-prev]');
      a.src = await srcOf(song.file).catch(() => '');
      const f = (n) => d.querySelector(`[name=${n}]`);
      d.querySelectorAll('[data-set]').forEach((b) => b.onclick = () => { f(b.dataset.set).value = fmtIn(a.currentTime); });
      d.querySelectorAll('[data-try]').forEach((b) => b.onclick = () => {
        const st = parseDur(f('start').value), en = parseDur(f('end').value) || song.dur;
        if (b.dataset.try === 'reset') { f('start').value = fmtIn(0); f('end').value = fmtIn(song.dur); return; }
        a.currentTime = b.dataset.try === 'start' ? st : Math.max(st, en - 8);
        a.ontimeupdate = () => { if (a.currentTime >= en) a.pause(); };
        a.play();
      });
      d.addEventListener('close', () => a.pause(), { once: true });
    },
    onSubmit(form) {
      const title = form.elements.title.value.trim() || song.title;
      let start = parseDur(form.elements.start?.value), end = parseDur(form.elements.end?.value);
      if (!song.dur || end >= song.dur - 0.05) end = 0;
      if (end && end <= start) { toast('La fine deve venire dopo l’inizio'); return false; }
      const to = form.elements.pl.value;
      update((st) => {
        const { pl: from, song: x } = findSong(st, id);
        Object.assign(x, { title, start: Math.max(0, Math.min(start, x.dur || start)), end });
        if (to !== from.id) { from.songs = from.songs.filter((y) => y.id !== id); st.music.playlists.find((p) => p.id === to).songs.push(x); }
      });
    },
    onDelete() {
      if (ui.playing === id) player.pause();
      if (song.file) delFile(song.file).catch(console.error);
      update((st) => { const { pl: p } = findSong(st, id); p.songs = p.songs.filter((y) => y.id !== id); });
    },
  });
}

function editPlaylist(id) {
  const pl = getState().music.playlists.find((p) => p.id === id);
  openSheet({
    title: pl ? pl.name : 'Nuova playlist',
    body: `<div class="form"><div class="field"><label for="f_name">Nome</label><input id="f_name" name="name" value="${esc(pl?.name || '')}" placeholder="Es. Primo ballo" autofocus></div></div>`,
    onSubmit(form) {
      const name = form.elements.name.value.trim();
      if (!name) { toast('Scrivi un nome'); return false; }
      update((st) => { if (pl) st.music.playlists.find((p) => p.id === id).name = name; else st.music.playlists.push({ id: uid('pl'), name, songs: [] }); });
    },
    onDelete: pl ? () => {
      pl.songs.forEach((x) => x.file && delFile(x.file).catch(console.error));
      update((st) => { st.music.playlists = st.music.playlists.filter((p) => p.id !== id); });
    } : null,
    deleteLabel: 'Elimina playlist e canzoni',
  });
}

// ---------- Esporta: una cartella sul Desktop, una sottocartella per playlist ----------
async function exportDJ(s) {
  const n = (i) => String(i + 1).padStart(2, '0');
  const root = `Musica ${coupleNames(s).replace('&', 'e')} ${new Date().toLocaleString('sv').slice(0, 16).replace(':', '.')}`;
  const nPending = s.music.playlists.reduce((a, p) => a + p.songs.filter((x) => x.pending).length, 0);
  if (nPending && !confirm(`${nPending} ${nPending === 1 ? 'link non è ancora scaricato e resterà fuori' : 'link non sono ancora scaricati e resteranno fuori'}. Esporto lo stesso?`)) return;
  const all = s.music.playlists.flatMap((pl, i) => pl.songs.filter((x) => !x.pending).map((x, j) => ({ x, dir: `${n(i)} ${pl.name}`, name: `${n(j)} ${x.title}` })));
  if (!all.length) { toast('Nessuna canzone da esportare'); return; }
  try {
    for (const [k, { x, dir, name }] of all.entries()) {
      ui.busy = `Esporto ${k + 1} di ${all.length}: ${x.title}`; rerender();
      const q = new URLSearchParams({ root, dir, name, start: x.start || 0, end: x.end || 0, dur: x.dur || 0 });
      const r = await fetch('/api/export?' + q, { method: 'POST', body: await getFile(x.file) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.status);
    }
    await fetch('/api/open?' + new URLSearchParams({ root }), { method: 'POST' });
    toast('Cartella pronta sul Desktop');
  } catch (e) { console.error(e); alert('Esportazione non riuscita: ' + e.message); }
  ui.busy = ''; rerender();
}

export default {
  title: 'Musica', icon: 'music',
  render(s) {
    const pls = s.music.playlists;
    if (!pls.some((p) => p.id === ui.pl)) ui.pl = pls[0]?.id || '';
    const total = pls.reduce((a, p) => a + plLen(p), 0);
    const nSongs = pls.reduce((a, p) => a + p.songs.length, 0);
    const pending = pls.flatMap((p) => p.songs.filter((x) => x.pending).map((x) => ({ x, pl: p })));
    return `
    <div class="page-head">
      <div><h1>Musica</h1><p>${nSongs} ${nSongs === 1 ? 'canzone' : 'canzoni'} · ${fmtDur(total)} in tutto${pending.length ? ` · ${pending.length} da scaricare` : ''}</p></div>
      <div class="head-actions">
        <button class="btn" data-action="export" ${helper ? '' : 'disabled title="Disponibile sul Mac con tools/server.py"'}>${icon('download')}Esporta per il DJ</button>
        <button class="btn" data-action="addPl">${icon('plus')}Nuova playlist</button>
      </div>
    </div>
    <div class="kpis">${pls.map((p) => `<div class="kpi"><b>${fmtDur(plLen(p))}</b><span>${esc(p.name)} · ${p.songs.length}</span></div>`).join('')}
      <div class="kpi"><b>${fmtDur(total)}</b><span>totale</span></div></div>
    <section class="list" style="padding:14px">
      <div class="form" style="align-items:end">
        <div class="field"><label for="yt-url">Link di YouTube</label><input id="yt-url" type="url" placeholder="https://www.youtube.com/watch?v=…" value="${esc(ui.url)}" data-search="url"></div>
        <div class="field half"><label for="yt-pl">Nella playlist</label><select id="yt-pl" data-change="pl">${pls.map((p) => `<option value="${p.id}" ${p.id === ui.pl ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
        <div class="field half" style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn primary" data-action="yt" ${ui.busy ? 'disabled' : ''}>${icon(helper ? 'download' : 'plus')}${helper ? 'Scarica mp3' : 'Aggiungi link'}</button>
          ${helper && pending.length ? `<button class="btn" data-action="dlAll" ${ui.busy ? 'disabled' : ''}>${icon('download')}Scarica i link in attesa (${pending.length})</button>` : ''}
          <label class="btn">${icon('upload')}Carica mp3<input type="file" accept="audio/*" multiple data-change="upload" hidden></label>
        </div>
      </div>
      ${ui.busy ? `<p class="small" style="margin:10px 0 0" role="status">${esc(ui.busy)}</p>`
        : helper === false ? '<p class="muted small" style="margin:10px 0 0">Da qui i link restano in attesa: li scarichi poi dal Mac (con <code>python3 tools/server.py</code>), dove si fa anche l’esportazione per il DJ.</p>' : ''}
    </section>
    ${pls.map((pl) => `<section class="list reveal">
      <div class="list-head"><h3>${esc(pl.name)}</h3><span class="muted small">${pl.songs.length} · ${fmtDur(plLen(pl))}
        <button class="icon-btn" style="width:28px;height:28px;vertical-align:middle" data-action="editPl" data-id="${pl.id}" aria-label="Rinomina ${esc(pl.name)}">${icon('pen')}</button></span></div>
      ${pl.songs.length ? pl.songs.map((x, i) => `<div class="row" data-action="edit" data-id="${x.id}" role="button" tabindex="0">
        ${x.pending ? `<button class="play-btn" data-action="dl" data-id="${x.id}" ${helper && !ui.busy ? '' : 'disabled'} aria-label="Scarica ${esc(x.title)}">${icon('download')}</button>`
          : `<button class="play-btn ${ui.playing === x.id ? 'on' : ''}" data-action="play" data-id="${x.id}" aria-label="${ui.playing === x.id ? 'Pausa' : 'Ascolta'} ${esc(x.title)}">${icon(ui.playing === x.id ? 'pause' : 'play')}</button>`}
        <span class="main"><span class="title" style="display:block">${esc(x.title)}</span>
          ${ui.playing === x.id ? `<span class="seek-row"><input type="range" class="seek" data-seek min="${x.start || 0}" max="${x.end || x.dur}" step="0.1" value="${player.currentTime}" aria-label="Posizione nella canzone"><span class="muted xs" data-seek-t>${fmtDur(player.currentTime - (x.start || 0))} / ${fmtDur(songLen(x))}</span></span>` : ''}
          <span class="sub">${x.pending ? 'Da scaricare dal Mac' : fmtDur(songLen(x))}${trimmed(x) ? ` · tagliata ${fmtDur(x.start)}–${fmtDur(x.end || x.dur)} (originale ${fmtDur(x.dur)})` : ''}</span></span>
        ${pl.songs.length > 1 ? `<span class="reorder">
          <button type="button" class="icon-btn" data-action="move" data-id="${x.id}" data-d="-1" ${i ? '' : 'disabled'} aria-label="Sposta su">${icon('chevron')}</button>
          <button type="button" class="icon-btn" data-action="move" data-id="${x.id}" data-d="1" ${i < pl.songs.length - 1 ? '' : 'disabled'} aria-label="Sposta giù">${icon('chevron')}</button>
        </span>` : ''}
      </div>`).join('') : emptyBox('Vuota', 'Aggiungi una canzone scegliendo questa playlist qui sopra.')}
    </section>`).join('')}`;
  },
  search(name, val) { ui[name] = val; },
  actions: {
    pl(el) { ui.pl = el.value; return false; },
    yt() {
      if (!/^https?:\/\/\S+$/.test(ui.url.trim())) { toast('Incolla un link di YouTube'); return false; }
      if (helper) { fromYoutube(ui.pl, ui.url.trim()); return false; }
      // Senza server (telefono): il link resta in attesa e si scarica dal Mac.
      const url = ui.url.trim();
      ui.url = '';
      update((st) => st.music.playlists.find((p) => p.id === ui.pl).songs.push({ id: uid('s'), pending: true, title: url, src: url, dur: 0, start: 0, end: 0 }));
      toast('Link aggiunto: scaricalo dal Mac');
      return false;
    },
    dl(el, s) { const { pl, song } = findSong(s, el.dataset.id); fromYoutube(pl.id, song.src, song.id); return false; },
    async dlAll(el, s) {
      for (const p of s.music.playlists) for (const x of p.songs.filter((y) => y.pending)) await fromYoutube(p.id, x.src, x.id);
      return false;
    },
    async upload(el) {
      const files = [...el.files];
      for (const f of files) await addSong(ui.pl, f, f.name.replace(/\.[^.]+$/, ''));
      return false;
    },
    play(el, s) {
      if (ui.playing === el.dataset.id) { player.pause(); return false; }
      play(findSong(s, el.dataset.id).song); return false;
    },
    edit(el, s, e) { if (!e.target.closest('.play-btn, .reorder, .seek-row')) editSong(el.dataset.id); return false; },
    editPl(el) { editPlaylist(el.dataset.id); return false; },
    addPl() { editPlaylist(null); return false; },
    move(el) {
      update((st) => {
        const { pl } = findSong(st, el.dataset.id);
        const a = pl.songs.findIndex((y) => y.id === el.dataset.id), b = a + +el.dataset.d;
        [pl.songs[a], pl.songs[b]] = [pl.songs[b], pl.songs[a]];
      });
      return false;
    },
    export(el, s) { exportDJ(s); return false; },
  },
};

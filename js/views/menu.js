import { icon, esc, num, emptyBox } from '../ui.js';
import { guestStats, familyMap, hasAllergy, MENU_LABEL, MENU_COLOR } from '../model.js';
import { editFamily } from './guests.js';

export default {
  title: 'Menù e diete', short: 'Menù', icon: 'utensils',
  render(s) {
    const g = guestStats(s);
    const fm = familyMap(s);
    const total = g.total || 1;
    const std = g.menus.standard, veg = g.menus.vegano;
    const nStd = std.adulto + std.bambino, nVeg = veg.adulto + veg.bambino;
    const allA = g.allergies.filter((p) => p.type !== 'bambino').length;
    const special = [...g.special].sort((a, b) => a.menu.localeCompare(b.menu) || a.name.localeCompare(b.name));
    const tile = (n, color, label, split) => `<div class="menu-tile"><b>${num(n)}</b>
      <span class="lbl"><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${color};margin-right:6px"></i>${esc(label)}</span>
      <span class="split">${split}</span></div>`;

    return `
    <div class="page-head">
      <div><h1>Menù e diete</h1><p>Il menù standard è vegetariano per tutti. Totali calcolati sugli invitati che non hanno rifiutato.</p></div>
      <div class="head-actions"><a class="btn" href="#/piatti">${icon('utensils')}Proposte di piatti</a></div>
    </div>

    <div class="kpis">
      <div class="kpi"><b>${num(g.total)}</b><span>coperti totali</span></div>
      <div class="kpi"><b>${num(g.adults)}</b><span>menù adulti</span></div>
      <div class="kpi"><b>${num(g.children)}</b><span>menù bambini</span></div>
      <div class="kpi"><b>${num(g.allergies.length)}</b><span>con allergie o intolleranze</span></div>
    </div>

    <section class="card reveal">
      <div class="card-title"><h2>Per tipo di menù</h2></div>
      <div class="stack" style="margin-bottom:12px">
        ${nStd ? `<span style="width:${(nStd / total) * 100}%;background:${MENU_COLOR.standard}" title="${MENU_LABEL.standard}: ${nStd}"></span>` : ''}
        ${nVeg ? `<span style="width:${(nVeg / total) * 100}%;background:${MENU_COLOR.vegano}" title="Vegano: ${nVeg}"></span>` : ''}
      </div>
      <div class="menu-grid">
        ${tile(nStd, MENU_COLOR.standard, MENU_LABEL.standard, `${std.adulto} adulti · ${std.bambino} bambini`)}
        ${tile(nVeg, MENU_COLOR.vegano, 'Vegano', `${veg.adulto} adulti · ${veg.bambino} bambini`)}
        ${tile(g.allergies.length, MENU_COLOR.allergy, 'Allergie / intolleranze', `${allA} adulti · ${g.allergies.length - allA} bambini · in più al menù`)}
      </div>
    </section>

    <section class="list reveal" style="margin-top:14px">
      <div class="list-head"><h3>Vegani e persone con allergie</h3><span class="muted small">${special.length} persone</span></div>
      ${special.length ? special.map((p) => `
        <button class="row" data-action="family" data-id="${p.familyId}">
          <span class="main"><span class="title" style="display:block">${esc(p.name)}${p.type === 'bambino' ? ' <span class="muted small">(bambino)</span>' : ''}</span>
            <span class="sub">${esc(fm.get(p.familyId)?.name || '')}${hasAllergy(p) ? ' · <b style="font-weight:600;color:var(--ink-2)">Allergie: ' + esc(p.allergy) + '</b>' : ''}</span></span>
          <span class="tag" style="background:${MENU_COLOR[p.menu]}2a;color:#3d3b36">${esc(p.menu === 'vegano' ? 'Vegano' : 'Standard')}</span>
        </button>`).join('') : emptyBox('Nessuno', 'Imposta menù e allergie di ogni persona dalla scheda della sua famiglia.')}
    </section>`;
  },
  actions: { family(el) { editFamily(el.dataset.id); return false; } },
};

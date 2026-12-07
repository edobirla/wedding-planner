import { icon, esc } from '../ui.js';

const ITEMS = [
  ['menu', 'utensils', 'Menù e diete', 'Totali per il catering'],
  ['tavoli', 'table', 'Tavoli', 'Chi siede dove'],
  ['regali', 'gift', 'Regali', 'Il regalo di ogni famiglia'],
  ['fornitori', 'store', 'Fornitori', 'Contatti, preventivi e contratti'],
  ['budget', 'wallet', 'Budget', 'Spese, acquisti e abiti'],
  ['programma', 'clock', 'Programma', 'Scaletta e indicazioni ai fornitori'],
  ['musica', 'music', 'Musica', 'Playlist per il DJ'],
  ['portare', 'tasks', 'Da portare', 'Checklist sposa e sposo'],
  ['piatti', 'utensils', 'Proposte di piatti', 'Opzioni del menù'],
  ['idee', 'bulb', 'Idee e decorazioni', 'Brainstorming e allestimenti'],
  ['valigia', 'suitcase', 'Valigia', 'Cosa portare'],
  ['promesse', 'pen', 'Promesse', 'Per scrivere i voti'],
  ['impostazioni', 'settings', 'Impostazioni', 'Dettagli e backup'],
];

export default {
  title: 'Altro', icon: 'grid',
  render() {
    return `<div class="page-head"><div><h1>Tutte le sezioni</h1></div></div>
    <div class="more-grid">${ITEMS.map(([id, ic, t, sub], i) => `
      <a class="card reveal" style="--i:${i}" href="#/${id}"><span class="ic">${icon(ic)}</span><span><b>${esc(t)}</b><br><span>${esc(sub)}</span></span></a>`).join('')}</div>`;
  },
};

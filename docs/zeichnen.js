/* Setzt die passende Ansicht in die Seite. Die Adresse hinter # bestimmt, welche. */

import { aufgabenHTML, bestandHTML, jahrHTML, letzteEintraegeHTML, ohneVolkHTML, uebersichtHTML, volkHTML } from './ansichten.js';
import { $, esc } from './helfer.js';
import { symbol } from './symbole.js';
import { faelligeAufgaben, standortVon, ui, volkMit, waehleStandort } from './zustand.js';

const BEREICHE = [
  ['voelker', 'Start', 'hive'],
  ['aufgaben', 'Aufgaben', 'tasks'],
  ['bestand', 'Völkerübersicht', 'liste'],
  ['jahr', 'Jahr', 'year'],
];

/** Aktuelle Ansicht: {ansicht: 'voelker' | 'volk' | 'aufgaben' | 'bestand' | 'offen' | 'jahr', id} */
export function aktuelleAnsicht() {
  const adresse = location.hash.slice(1);
  if (adresse.startsWith('volk-')) return { ansicht: 'volk', id: adresse.slice(5) };
  return { ansicht: ['aufgaben', 'bestand', 'jahr', 'offen'].includes(adresse) ? adresse : 'voelker' };
}

const navigationHTML = ansicht => {
  const faellig = faelligeAufgaben().length;
  const gewaehlt = { volk: 'voelker', offen: 'bestand' }[ansicht] || ansicht;
  return BEREICHE.map(
    ([key, name, bild]) =>
      `<button data-a="go" data-h="${key}" ${key === gewaehlt ? 'aria-current="page"' : ''}>${symbol(bild)}${name}${key === 'aufgaben' && faellig ? `<b>${faellig}</b>` : ''}</button>`,
  ).join('');
};

/** Wird ein Volk geöffnet oder verschoben, wechselt die Übersicht zu seinem Standort. */
const standortMitnehmen = (ansicht, id) => {
  if (ansicht !== 'volk') {
    ui.letztesVolk = null;
    return;
  }
  const volk = volkMit(id);
  if (!volk) return;
  const stand = id + standortVon(volk);
  if (ui.letztesVolk === stand) return;
  ui.letztesVolk = stand;
  if (!volk.weg) waehleStandort(standortVon(volk));
};

const HAUPTTEIL = { volk: volkHTML, jahr: jahrHTML, aufgaben: aufgabenHTML, bestand: bestandHTML, offen: ohneVolkHTML, voelker: letzteEintraegeHTML };

/** Zeichnet sofort. */
export function zeichnen() {
  if (ui.zieht) {
    ui.zeichnenNachholen = true;
    return;
  }
  const { ansicht, id } = aktuelleAnsicht();
  document.body.dataset.r = ansicht;
  $('#nav').innerHTML = navigationHTML(ansicht);
  if (!ui.bereit) {
    if (ui.fehler) $('#load').textContent = ui.fehler;
    return;
  }
  standortMitnehmen(ansicht, id);

  const filterPosition = $('.scroll')?.scrollLeft;
  const fehler = ui.fehler ? `<p class="empty err">${esc(ui.fehler)}</p>` : '';
  $('#home').innerHTML = fehler + uebersichtHTML(id);
  $('#main').innerHTML = HAUPTTEIL[ansicht](id);
  if (filterPosition && $('.scroll')) $('.scroll').scrollLeft = filterPosition;
}

let bild;
/** Zeichnet beim nächsten Bildaufbau, mehrere Aufrufe werden zusammengefasst. */
export const zeichnenBald = () => {
  cancelAnimationFrame(bild);
  bild = requestAnimationFrame(zeichnen);
};

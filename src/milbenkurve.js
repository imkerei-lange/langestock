/* Verlaufskurve: natürlicher Milbenfall pro Tag eines Volks, dazu die Behandlungen */

import { GESCHAETZT } from './felder.js';
import { alsDatum, datumText, esc, zahlText } from './helfer.js';
import { tagBekannt } from './zustand.js';

const BREITE = 360;
const HOEHE = 176;
export const spanneText = (von, bis) => (bis > von ? `${zahlText(von)}–${zahlText(bis)}` : zahlText(von));

const RAND = { links: 28, rechts: 14, oben: 26, unten: 24 };

/**
 * Zählungen mit Liegetagen, älteste zuerst. Nur daraus lässt sich ein Tageswert rechnen.
 * Ohne bekannten Tag fehlt der Platz auf der Zeitachse, solche Einträge bleiben draußen.
 */
export const tageswerte = eintraege =>
  eintraege
    .filter(e => (e.type === 'schieber' || (e.type === 'varroa' && e.methode === 'Windel')) && e.milben != null && e.tage > 0 && tagBekannt(e))
    .map(e => {
      const bis = e.milbenbis ?? e.milben;
      return {
        date: e.date,
        von: e.milben / e.tage,
        bis: bis / e.tage,
        wert: (e.milben + bis) / 2 / e.tage, // bei einer Spanne die Mitte
        gezaehlt: spanneText(e.milben, bis),
        tage: e.tage,
        geschaetzt: e.messart === GESCHAETZT,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));

const punktText = p =>
  `${datumText(p.date)}: ${spanneText(p.von, p.bis)} Milben/Tag (${p.geschaetzt ? 'geschätzt, etwa ' : ''}${p.gezaehlt} in ${zahlText(p.tage)} Tagen)`;

/** Runder oberer Wert der Skala, damit die Mitte auch eine glatte Zahl ist. */
const skalaBis = hoechster => [2, 4, 6, 10, 20, 30, 40, 60, 100, 200, 400].find(x => x >= hoechster) || Math.ceil(hoechster / 200) * 200;

export function milbenkurveHTML(eintraege) {
  const punkte = tageswerte(eintraege);
  if (punkte.length < 2) return '';
  const zeit = iso => alsDatum(iso).getTime();
  const von = zeit(punkte[0].date);
  const bis = Math.max(zeit(punkte.at(-1).date), von + 864e5);
  const oben = skalaBis(Math.max(...punkte.map(p => p.bis)));
  const x = iso => RAND.links + ((zeit(iso) - von) / (bis - von)) * (BREITE - RAND.links - RAND.rechts);
  const y = wert => HOEHE - RAND.unten - (wert / oben) * (HOEHE - RAND.oben - RAND.unten);

  const linien = [0, oben / 2, oben].map(
    w => `<line class="netz" x1="${RAND.links}" x2="${BREITE - RAND.rechts}" y1="${y(w)}" y2="${y(w)}"/><text x="${RAND.links - 6}" y="${y(w) + 4}" text-anchor="end">${zahlText(w)}</text>`,
  );
  const behandlungen = eintraege.filter(e => e.type === 'behandlung' && zeit(e.date) >= von && zeit(e.date) <= bis);
  const marken = behandlungen.map(
    e => `<line class="beh" x1="${x(e.date)}" x2="${x(e.date)}" y1="${RAND.oben - 6}" y2="${y(0)}"/>`,
  );
  const kreise = punkte.map(
    (p, i) => `<g data-a="punkt" data-x="${esc(punktText(p))}" class="${i === punkte.length - 1 ? 'an' : ''}${p.geschaetzt ? ' ca' : ''}">${p.bis > p.von ? `<line class="spanne" x1="${x(p.date)}" x2="${x(p.date)}" y1="${y(p.von)}" y2="${y(p.bis)}"/>` : ''}<circle class="ziel" cx="${x(p.date)}" cy="${y(p.wert)}" r="18"/><circle class="pkt" cx="${x(p.date)}" cy="${y(p.wert)}" r="4.5"/></g>`,
  );
  const letzter = punkte.at(-1);
  return `<figure class="kurve">
    <svg viewBox="0 0 ${BREITE} ${HOEHE}" role="img" aria-label="Milben pro Tag, ${punkte.length} Zählungen, zuletzt ${zahlText(letzter.wert)}">
      ${linien.join('')}${marken.join('')}
      <polyline points="${punkte.map(p => `${x(p.date).toFixed(1)},${y(p.wert).toFixed(1)}`).join(' ')}"/>
      ${kreise.join('')}
      <text x="${RAND.links}" y="${HOEHE - 6}">${datumText(punkte[0].date)}</text>
      <text x="${BREITE - RAND.rechts}" y="${HOEHE - 6}" text-anchor="end">${datumText(letzter.date)}</text>
    </svg>
    <figcaption><p id="kurvenwert" role="status">${punktText(letzter)}</p>${
      behandlungen.length
        ? `<p class="mute small">Gestrichelt: ${behandlungen.map(e => esc(`${e.mittel}, ${datumText(e.date)}`)).reverse().join('; ')}</p>`
        : ''
    }${punkte.some(p => p.geschaetzt) ? '<p class="mute small">Offene Punkte sind Schätzungen.</p>' : ''}</figcaption>
  </figure>`;
}

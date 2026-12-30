/* Tabellen für Excel (CSV mit Semikolon) */

import { meldung } from './aendern.js';
import { ARTEN, alleFelder } from './felder.js';
import { dateiUebergeben } from './geraet.js';
import { alsDatum, isoDatum } from './helfer.js';
import { eintraegeVon, eintragDatum, eintragVolkName, tagBekannt, ui } from './zustand.js';

const BOM = '\ufeff'; // damit Excel die Umlaute erkennt

const zelle = wert => {
  let text = String(wert ?? '');
  if (Array.isArray(wert)) text = wert.join(', ');
  else if (typeof wert === 'number') text = text.replace('.', ',');
  // Sonst würde Excel den Text als Formel ausführen.
  if (/^[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
};

const tag = iso => alsDatum(iso).toLocaleDateString('de-DE');

const feldwert = (eintrag, feld) => {
  const wert = eintrag[feld.key];
  return feld.typ === 'date' && wert ? tag(wert) : wert;
};

function tabelleText(eintraege) {
  // Eine Spalte je Feld, das in diesen Eintragsarten vorkommt.
  const arten = [...new Set(eintraege.map(e => e.type))];
  const spalten = arten.flatMap(art => alleFelder(ARTEN[art].felder).map(feld => ({ art, feld })));

  const kopf = ['Datum', 'Volk', 'Art', ...spalten.map(s => s.feld.name), 'Notiz', 'Fotos'];
  const zeilen = eintraege.map(e => [
    tagBekannt(e) ? tag(e.date) : eintragDatum(e),
    eintragVolkName(e),
    ARTEN[e.type].name,
    ...spalten.map(s => (s.art === e.type ? feldwert(e, s.feld) : '')),
    e.note,
    e.photos?.length || '',
  ]);
  return BOM + [kopf, ...zeilen].map(zeile => zeile.map(zelle).join(';')).join('\r\n');
}

/** Gibt die Einträge des gewählten Jahrs aus, auf Wunsch nur eine Art. */
export async function tabelleAusgeben(art) {
  const eintraege = eintraegeVon()
    .filter(e => +e.date.slice(0, 4) === ui.jahr && (!art || e.type === art))
    .reverse();
  if (art && !eintraege.length) return meldung(`Keine Behandlungen in ${ui.jahr}`);

  const name = `LangeStock_${isoDatum()}_${art ? 'Behandlungen' : 'Eintraege'}-${ui.jahr}.csv`;
  try {
    await dateiUebergeben(new File([tabelleText(eintraege)], name, { type: 'text/csv' }));
  } catch (fehler) {
    if (fehler?.code !== 'declined') meldung('Die Datei ließ sich hier nicht speichern. Probier es am PC.');
  }
}

/* Was die App gerade weiß: geladene Daten, Stand der Oberfläche und Abfragen darauf */

import { DATUM_UNBEKANNT, ENDE_UNBEKANNT, NUR_MONAT } from './felder.js';
import { alsDatum, datumText, isoDatum, merker, vorWann } from './helfer.js';

export const MAX_VOELKER = 10;

/** Aktueller Inhalt der Datenbank, je Sammlung eine Liste. Gefüllt in app.js. */
export const daten = { sites: [], colonies: [], entries: [], tasks: [] };

export const VERLAUF_SCHRITT = 40;

export const ui = {
  bereit: false, // alle Sammlungen sind geladen
  fehler: '',
  standort: merker.lesen('site'), // gewählter Standort, '' = „Ohne Standort“
  letztesVolk: null,
  filter: 'alle', // Filter im Verlauf eines Volks
  verlaufLaenge: VERLAUF_SCHRITT,
  jahr: new Date().getFullYear(),
  erledigteZeigen: false,
  zieht: false, // eine Kachel wird gerade gezogen, solange nicht neu zeichnen
  zeichnenNachholen: false,
};

/* Standorte */
export const standorte = () => [...daten.sites].sort((a, b) => (a.at || 0) - (b.at || 0));
export const standortMit = id => daten.sites.find(s => s.id === id);
export const standortName = id => standortMit(id)?.name || '';
/** Standort eines Volks, '' wenn keiner gesetzt ist oder es ihn nicht mehr gibt. */
export const standortVon = volk => (standortMit(volk.site) ? volk.site : '');
export const waehleStandort = id => {
  ui.standort = id;
  merker.setzen('site', id);
};

/* Völker */
const nachNummer = (a, b) => a.nr - b.nr;
export const aktiveVoelker = () => daten.colonies.filter(v => !v.weg).sort(nachNummer);
export const aufgeloesteVoelker = () => daten.colonies.filter(v => v.weg).sort(nachNummer);
/**
 * Die Plätze der Waben eines Standorts: Stelle in der Liste = Platz, Lücken bleiben frei.
 * `colonies.pos` setzt man durch Ziehen. Völker ohne Platz füllen der Nummer nach die ersten freien.
 */
export const plaetze = voelker => {
  const liste = [];
  const rest = [];
  for (const volk of voelker) {
    if (Number.isInteger(volk.pos) && volk.pos >= 0 && volk.pos < 30 && !liste[volk.pos]) liste[volk.pos] = volk;
    else rest.push(volk);
  }
  let i = 0;
  for (const volk of rest) {
    while (liste[i]) i++;
    liste[i] = volk;
  }
  return liste;
};
/** Aktive Völker eines Standorts in der Reihenfolge ihrer Waben. */
export const amStandort = ort => plaetze(aktiveVoelker().filter(v => standortVon(v) === ort)).filter(Boolean);
export const volkMit = id => daten.colonies.find(v => v.id === id);
export const volkName = volk => (volk ? `Volk ${volk.nr}${volk.name ? ' · ' + volk.name : ''}` : 'Alle Völker');
/** Nummern gelten ein Volk lang und werden nie neu vergeben, auch nicht nach dessen Ende. */
export const naechsteNummer = () => Math.max(0, ...daten.colonies.map(v => v.nr || 0)) + 1;
/** „Gestorben 19. Nov. 2026“ */
export const endeText = volk =>
  volk.ende === ENDE_UNBEKANNT
    ? 'Verbleib unbekannt, zuletzt ' + datumText(volk.weg)
    : `${volk.ende || 'Aufgelöst'} ${datumText(volk.weg)}`;

/* Einträge, neueste zuerst. Ohne id die Einträge aller Völker. */
export const eintraegeVon = id =>
  daten.entries
    .filter(e => !id || e.volk === id)
    .sort((a, b) => String(b.date).localeCompare(a.date) || (b.at || 0) - (a.at || 0));
/** Nachträge, bei denen das Volk noch offen ist. */
export const eintraegeOhneVolk = () => eintraegeVon().filter(e => !e.volk);
export const eintragVolkName = e => (e.volk ? volkName(volkMit(e.volk)) : 'Noch ohne Volk');

const monatText = iso => alsDatum(iso).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
export const tagBekannt = e => e.dateart !== NUR_MONAT && e.dateart !== DATUM_UNBEKANNT;
/** Datum eines Eintrags, ohne einen Tag vorzutäuschen, den niemand kennt. */
export const eintragDatum = e => {
  if (e.dateart === DATUM_UNBEKANNT) return 'Datum unbekannt';
  return e.dateart === NUR_MONAT ? monatText(e.date) + ', Tag unbekannt' : datumText(e.date);
};
/** „vor 5 Tagen“, bei ungenauem Datum der Monat. */
export const eintragWann = e => {
  if (e.dateart === DATUM_UNBEKANNT) return 'unbekannt';
  return e.dateart === NUR_MONAT ? monatText(e.date) : vorWann(e.date);
};

/** Tag, seit dem es ein Volk gibt: eingetragen oder der erste Eintrag mit bekanntem Datum. */
export const volkBeginn = volk => volk.seit || eintraegeVon(volk.id).filter(tagBekannt).at(-1)?.date;

const WINTER_VORBEI = '-03-01';
/**
 * Heutige Art eines Volks. Ein Ableger, der den Winter übersteht, gilt ab 1. März des
 * Folgejahrs als Wirtschaftsvolk. Gespeichert bleibt `art` = „Ableger“, das ist seine Herkunft.
 */
export const artVon = volk => {
  const beginn = volkBeginn(volk);
  if (volk.art !== 'Ableger' || !beginn) return volk.art;
  const ueberwintert = +beginn.slice(0, 4) + 1 + WINTER_VORBEI;
  return (volk.weg || isoDatum()) >= ueberwintert ? 'Wirtschaftsvolk' : 'Ableger';
};

export const eintragMit = id => daten.entries.find(e => e.id === id);

/** Zählt ein Feld über alle Einträge einer Art zusammen, auf Wunsch nur für eine Einheit. */
export const summe = (eintraege, art, key, einheit) =>
  eintraege
    .filter(e => e.type === art && (!einheit || e.einheit === einheit))
    .reduce((bisher, e) => bisher + (+e[key] || 0), 0);

/* Aufgaben, die dringendste zuerst, ohne Datum zuletzt */
export const offeneAufgaben = id =>
  daten.tasks
    .filter(a => !a.done && (!id || a.volk === id) && !(a.volk && volkMit(a.volk)?.weg))
    .sort((a, b) => ((a.due || '9') < (b.due || '9') ? -1 : 1));
export const faelligeAufgaben = id => offeneAufgaben(id).filter(a => a.due && a.due <= isoDatum());
export const aufgabeMit = id => daten.tasks.find(a => a.id === id);

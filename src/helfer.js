/* Kleine Helfer: Seite, Datum, Zahlen, Merkzettel im Browser */

export const $ = auswahl => document.querySelector(auswahl);

/** Macht Werte aus Daten sicher für die Ausgabe als HTML. */
export const esc = wert =>
  String(wert ?? '').replace(/[&<>"']/g, zeichen => '&#' + zeichen.charCodeAt(0) + ';');

const zweistellig = zahl => String(zahl).padStart(2, '0');

/** Datum als 2026-05-31, in Ortszeit. */
export const isoDatum = (d = new Date()) =>
  `${d.getFullYear()}-${zweistellig(d.getMonth() + 1)}-${zweistellig(d.getDate())}`;

/** Uhrzeit als 09-30-Uhr, für Dateinamen. Doppelpunkte sind dort nicht erlaubt. */
export const uhrzeitKurz = d => `${zweistellig(d.getHours())}-${zweistellig(d.getMinutes())}-Uhr`;

export const alsDatum = iso => {
  const [jahr, monat, tag] = String(iso).split('-').map(Number);
  return new Date(jahr, monat - 1, tag);
};

export const datumText = iso =>
  iso ? alsDatum(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

/** „Sa., 2. Jan. 2027“, für Termine. */
export const terminText = iso =>
  alsDatum(iso).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** Datum einige Tage später, wieder als 2026-05-31. */
export const plusTage = (iso, tage) => {
  const d = alsDatum(iso);
  d.setDate(d.getDate() + tage);
  return isoDatum(d);
};

const tageSeit = iso => Math.round((alsDatum(isoDatum()) - alsDatum(iso)) / 864e5);

/** „heute“, „vor 5 Tagen“, „in 3 Tagen“ … */
export const vorWann = iso => {
  const tage = tageSeit(iso);
  if (tage === 0) return 'heute';
  if (tage === 1) return 'gestern';
  if (tage === -1) return 'morgen';
  if (tage < 0) return `in ${-tage} Tagen`;
  if (tage < 60) return `vor ${tage} Tagen`;
  return `vor ${Math.round(tage / 30.4)} Mon.`;
};

export const zahlText = zahl => Number(zahl).toLocaleString('de-DE', { maximumFractionDigits: 1 });

/** Liest „1.234,5“ oder „4.5“. Leer ergibt null, alles Unlesbare oder Negative NaN. */
export const zahlLesen = eingabe => {
  if (eingabe === '' || eingabe == null) return null;
  let text = String(eingabe).trim();
  if (text.includes(',')) text = text.replace(/\./g, '').replace(',', '.');
  const zahl = Number(text);
  return Number.isFinite(zahl) && zahl >= 0 ? zahl : NaN;
};

/** Merkt sich Kleinigkeiten (Entwürfe, gewählter Standort) außerhalb der Datenbank. */
export const merker = {
  lesen(name) {
    try {
      return JSON.parse(localStorage.getItem('ls-' + name));
    } catch {
      return null;
    }
  },
  setzen(name, wert) {
    try {
      if (wert == null) localStorage.removeItem('ls-' + name);
      else localStorage.setItem('ls-' + name, JSON.stringify(wert));
    } catch {
      // Ohne localStorage läuft die App weiter, sie merkt sich nur nichts.
    }
  },
};

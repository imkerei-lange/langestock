/* Daten ändern und kurze Meldungen am unteren Rand */

import { $ } from './helfer.js';
import { dokumentSetzen, fotoLoeschen } from './speicher.js';
import { daten } from './zustand.js';

/** Bricht mit {code: 'slow'} ab, wenn der Speicher zu lange braucht. */
export const mitZeitlimit = (versprechen, ms = 20000) => {
  let uhr;
  const limit = new Promise((_, fehler) => {
    uhr = setTimeout(() => fehler({ code: 'slow' }), ms);
  });
  return Promise.race([versprechen, limit]).finally(() => clearTimeout(uhr));
};

export const fehlerText = fehler => {
  if (fehler?.code === 'slow') {
    return 'Noch nicht gespeichert, keine Verbindung. Tippe gleich noch einmal auf Speichern.';
  }
  if (fehler?.code === 'quota_exceeded') return 'Der Speicher ist voll. Lösche alte Einträge oder Fotos.';
  return 'Speichern hat nicht geklappt: ' + (fehler?.message || 'unbekannter Fehler');
};

/** Speichert ein Dokument samt `id`. Der Umweg über JSON entfernt leere Felder (undefined). */
export const speichern = (sammlung, { id, ...inhalt }) =>
  mitZeitlimit(dokumentSetzen(sammlung, id, JSON.parse(JSON.stringify(inhalt))));

export const loeschen = (sammlung, id) => mitZeitlimit(dokumentSetzen(sammlung, id, null));

/** Löscht Fotos, die weder ein Eintrag noch eine Kachel noch braucht. */
export const fotosAufraeumen = ids =>
  ids?.forEach(id => {
    const gebraucht =
      daten.colonies.some(v => v.photo === id) || daten.entries.some(e => e.photos?.includes(id));
    if (!gebraucht) fotoLoeschen(id).catch(() => {});
  });

let uhr;
let nachher = null;

/**
 * Zeigt eine Meldung. Mit `rueckgaengig` bekommt sie einen Knopf dafür.
 * `danach` läuft, sobald die Meldung weg ist und nichts rückgängig gemacht wurde.
 */
export function meldung(text, rueckgaengig, danach) {
  clearTimeout(uhr);
  nachher?.();
  nachher = danach || null;

  const kasten = $('#toast');
  kasten.innerHTML =
    '<span></span>' +
    (rueckgaengig ? '<button>Rückgängig</button>' : '<button aria-label="Schließen">×</button>');
  kasten.firstChild.textContent = text;
  kasten.hidden = false;

  kasten.lastChild.onclick = async () => {
    clearTimeout(uhr);
    kasten.hidden = true;
    if (!rueckgaengig) return;
    nachher = null;
    try {
      await rueckgaengig();
    } catch (fehler) {
      meldung(fehlerText(fehler));
    }
  };
  uhr = setTimeout(
    () => {
      kasten.hidden = true;
      nachher?.();
      nachher = null;
    },
    rueckgaengig ? 8000 : 4000,
  );
}

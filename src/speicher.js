/*
 * Speicher auf dem Gerät: IndexedDB `langestock`, Version 1.
 *   docs:  {k: 'sammlung/id', d: Objekt oder null, m: Zeit der Änderung}; d = null heißt gelöscht
 *   files: {id, buf: ArrayBuffer oder null, type, m}
 * Gelöschtes bleibt als Vermerk stehen, sonst käme es beim Abgleich zurück.
 * sw.js liest dieselbe Datenbank, um Fotos auszuliefern.
 */

import { volkUmstellen } from './umstellung.js';

export const SAMMLUNGEN = ['sites', 'colonies', 'entries', 'tasks'];

/** Alle Dokumente im Arbeitsspeicher: k -> {k, d, m} */
export const dokumente = new Map();

const abonnenten = []; // {sammlung, melde}

/* Zugriff auf IndexedDB */
const ergebnis = anfrage =>
  new Promise((ok, fehler) => {
    anfrage.onsuccess = () => ok(anfrage.result);
    anfrage.onerror = () => fehler(anfrage.error);
  });

let verbindung;
const oeffnen = () =>
  (verbindung ??= new Promise((ok, fehler) => {
    const anfrage = indexedDB.open('langestock', 1);
    anfrage.onupgradeneeded = () => {
      anfrage.result.createObjectStore('docs', { keyPath: 'k' });
      anfrage.result.createObjectStore('files', { keyPath: 'id' });
    };
    anfrage.onsuccess = () => ok(anfrage.result);
    anfrage.onerror = () => {
      verbindung = null;
      fehler(anfrage.error);
    };
  }));

const alleZeilen = async tabelle => {
  const db = await oeffnen();
  return ergebnis(db.transaction(tabelle).objectStore(tabelle).getAll());
};

const schreiben = async (tabelle, zeilen) => {
  const db = await oeffnen();
  await new Promise((ok, fehler) => {
    const vorgang = db.transaction(tabelle, 'readwrite');
    const ziel = vorgang.objectStore(tabelle);
    zeilen.forEach(zeile => ziel.put(zeile));
    const gescheitert = () =>
      fehler(
        vorgang.error?.name === 'QuotaExceededError'
          ? { code: 'quota_exceeded' }
          : { message: vorgang.error?.message || 'Der Speicher antwortet nicht.' },
      );
    vorgang.oncomplete = ok;
    vorgang.onerror = gescheitert;
    vorgang.onabort = gescheitert;
  });
};

/* Änderungen an die Oberfläche melden */
const melden = sammlung => {
  const liste = [...dokumente.values()]
    .filter(z => z.d && z.k.startsWith(sammlung + '/'))
    .map(z => ({ ...z.d, id: z.k.slice(sammlung.length + 1) }));
  abonnenten.filter(a => a.sammlung === sammlung).forEach(a => a.melde(liste));
};

/** Sagt dem Abgleich, dass sich auf diesem Gerät etwas geändert hat. */
export const aenderungMelden = () => document.dispatchEvent(new Event('langestock-geaendert'));

const laden = async () => {
  for (const zeile of await alleZeilen('docs')) {
    // Wurde während des Lesens etwas gespeichert, ist der Arbeitsspeicher schon weiter.
    if (zeile.m >= (dokumente.get(zeile.k)?.m || 0)) dokumente.set(zeile.k, zeile);
  }
  await umstellen();
  SAMMLUNGEN.forEach(melden);
};

/** Der Zeitstempel steigt nur minimal, damit jede echte Änderung beim Abgleich gewinnt. */
const umstellen = async () => {
  const zeilen = [];
  for (const { k, d, m } of dokumente.values()) {
    const neu = volkUmstellen(k, d);
    if (neu) zeilen.push({ k, d: neu, m: m + 0.5 });
  }
  if (!zeilen.length) return;
  await schreiben('docs', zeilen);
  zeilen.forEach(zeile => dokumente.set(zeile.k, zeile));
};

export const geladen = laden();

/** Ruft `melde` mit allen Dokumenten der Sammlung auf, sofort und nach jeder Änderung. */
export const beobachten = (sammlung, melde, beiFehler) => {
  abonnenten.push({ sammlung, melde });
  geladen.then(() => melden(sammlung), beiFehler);
};

/* Ist die App in mehreren Fenstern offen, lesen die anderen nach einer Änderung neu. */
const kanal = 'BroadcastChannel' in self ? new BroadcastChannel('langestock') : null;
if (kanal) {
  kanal.onmessage = () => {
    dateien = null;
    laden().catch(() => {});
  };
}

/* Dokumente */
export const neueId = () =>
  [...crypto.getRandomValues(new Uint8Array(10))].map(b => b.toString(16).padStart(2, '0')).join('');

/** Speichert ein Dokument. `inhalt` = null löscht es und lässt den Vermerk stehen. */
export const dokumentSetzen = async (sammlung, id, inhalt) => {
  await geladen;
  const k = sammlung + '/' + id;
  // Immer neuer als der alte Stand, auch wenn die Uhr des Geräts nachgeht.
  const m = Math.max(Date.now(), (dokumente.get(k)?.m || 0) + 1);
  const zeile = { k, d: inhalt, m };
  await schreiben('docs', [zeile]);
  dokumente.set(k, zeile);
  kanal?.postMessage(1);
  melden(sammlung);
  aenderungMelden();
};

/* Fotos */
export const alleDateien = () => alleZeilen('files');

let dateien = null; // Versprechen auf Map id -> {m, type, weg}, ohne die Bilder selbst

/** Welche Fotos es gibt. Geht sie einzeln durch, damit nie alle zugleich im Speicher liegen. */
const verzeichnisLesen = async () => {
  const db = await oeffnen();
  const liste = new Map();
  await new Promise((ok, fehler) => {
    const anfrage = db.transaction('files').objectStore('files').openCursor();
    anfrage.onerror = () => fehler(anfrage.error);
    anfrage.onsuccess = () => {
      const zeiger = anfrage.result;
      if (!zeiger) return ok();
      const { id, m, type, buf } = zeiger.value;
      liste.set(id, { m, type, weg: !buf });
      zeiger.continue();
    };
  });
  return liste;
};

export const dateiVerzeichnis = async () => {
  dateien ??= verzeichnisLesen();
  try {
    return await dateien;
  } catch (fehler) {
    dateien = null;
    throw fehler;
  }
};

const dateienSchreiben = async zeilen => {
  await schreiben('files', zeilen);
  if (dateien) {
    const liste = await dateien;
    for (const { id, m, type, buf } of zeilen) liste.set(id, { m, type, weg: !buf });
  }
  kanal?.postMessage(1);
};

export const fotoLesen = async id => {
  const db = await oeffnen();
  return ergebnis(db.transaction('files').objectStore('files').get(id));
};

export const fotoSpeichern = async bild => {
  const id = neueId();
  await dateienSchreiben([
    { id, buf: await bild.arrayBuffer(), type: bild.type || 'image/jpeg', m: Date.now() },
  ]);
  return id;
};

export const fotoLoeschen = async id => {
  await dateienSchreiben([{ id, buf: null, m: Date.now() }]);
  aenderungMelden();
};

/** Schreibt eingelesene Zeilen unverändert und lädt danach alles neu. */
export const zeilenUebernehmen = async (docs, files) => {
  if (files.length) await dateienSchreiben(files);
  if (docs.length) await schreiben('docs', docs);
  await laden();
  kanal?.postMessage(1);
};

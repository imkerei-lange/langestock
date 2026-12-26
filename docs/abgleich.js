/*
 * Automatischer Abgleich mit Google Drive über das Skript aus google/Code.gs.
 *
 * Beide Seiten vergleichen nur Listen „Schlüssel -> Zeit der Änderung“. Übertragen wird,
 * was auf der anderen Seite fehlt oder älter ist. Pro Dokument gilt das höhere m.
 * Ohne Verbindung läuft die App normal weiter, der Abgleich holt alles später nach.
 */

import { merker } from './helfer.js';
import { dokumentePruefen, zusammenfuehren } from './sicherung.js';
import { dateiVerzeichnis, dokumente, fotoLesen, geladen } from './speicher.js';

const NACH_AENDERUNG = 3000;
const REGELMAESSIG = 5 * 60000;
const ZEITLIMIT = 90000;
const ADRESSE = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;

/** Für die Anzeige: {laeuft, fehler, zuletzt} */
export const stand = { laeuft: false, fehler: '', zuletzt: merker.lesen('drivezeit') || 0 };

const standSetzen = neu => {
  Object.assign(stand, neu);
  document.dispatchEvent(new Event('langestock-drive'));
};

/* Verbindung: bleibt nur auf diesem Gerät, steht nie in einer Sicherung */

const zugang = () => merker.lesen('drive');
export const istVerbunden = () => !!zugang();

/** Ein Code aus Adresse und Schlüssel, um ein weiteres Gerät zu verbinden. */
export const verbindungscode = () => `${zugang().url}#${zugang().schluessel}`;

/** Verbindet dieses Gerät. `adresse` darf auch ein ganzer Verbindungscode sein. Gibt einen Fehlertext zurück. */
export async function verbinden(adresse, schluessel) {
  const [url, ausCode] = adresse.trim().split('#');
  const neu = { url, schluessel: (ausCode || schluessel).trim() };
  if (!ADRESSE.test(neu.url)) return 'Die Adresse muss mit https://script.google.com/macros/s/ beginnen und auf /exec enden.';
  if (!neu.schluessel) return 'Bitte noch den Schlüssel eintragen.';
  try {
    await anfragen({ aktion: 'pruefen' }, neu);
  } catch (fehler) {
    return fehler.message;
  }
  merker.setzen('drive', neu);
  if (!istVerbunden()) return 'Dieser Browser kann die Verbindung nicht speichern.';
  abgleichen();
  return '';
}

export const trennen = () => {
  merker.setzen('drive', null);
  merker.setzen('drivezeit', null);
  standSetzen({ laeuft: false, fehler: '', zuletzt: 0 });
};

/* Anfragen an das Skript */

async function anfragen(inhalt, mit = zugang()) {
  let ergebnis;
  try {
    // Als einfacher Text, sonst verlangt der Browser eine Vorabfrage, die das Skript nicht kann.
    const antwort = await fetch(mit.url, {
      method: 'POST',
      body: JSON.stringify({ ...inhalt, schluessel: mit.schluessel }),
      credentials: 'omit',
      signal: AbortSignal.timeout(ZEITLIMIT),
    });
    ergebnis = await antwort.json();
  } catch {
    throw new Error(
      navigator.onLine
        ? 'Google Drive antwortet nicht. Prüfe das Netz und ob das Skript für „Jeder“ freigegeben ist.'
        : 'Gerade kein Internet.',
    );
  }
  if (ergebnis.fehler) throw new Error(ergebnis.fehler);
  return ergebnis;
}

const alsBase64 = async puffer => {
  const leser = new FileReader();
  await new Promise((ok, fehler) => {
    leser.onload = ok;
    leser.onerror = () => fehler(new Error('Ein Foto lässt sich nicht lesen.'));
    leser.readAsDataURL(new Blob([puffer]));
  });
  return leser.result.split(',')[1];
};
const ausBase64 = text => Uint8Array.from(atob(text), z => z.charCodeAt(0)).buffer;

/* Ablauf */

const verzeichnis = async () => ({
  docs: Object.fromEntries([...dokumente.values()].map(z => [z.k, z.m])),
  files: Object.fromEntries([...(await dateiVerzeichnis())].map(([id, f]) => [id, f.m])),
});

const fotoSenden = async id => {
  const foto = await fotoLesen(id);
  if (!foto) return;
  const { m, type, buf } = foto;
  await anfragen({ aktion: 'fotoSenden', id, m, type, daten: buf ? await alsBase64(buf) : null });
};

const fotoHolen = async ({ id, m, type, weg }) => {
  const buf = weg ? null : ausBase64((await anfragen({ aktion: 'fotoHolen', id })).daten);
  const sicher = /^image\/[\w.+-]+$/.test(type) ? type : 'image/jpeg';
  await zusammenfuehren({ docs: [], files: [{ id, m, type: sicher, buf }] });
};

async function einmalAbgleichen() {
  await geladen;
  let antwort = await anfragen({ aktion: 'abgleich', stand: await verzeichnis(), docs: [] });
  if (antwort.docsFehlen.length) {
    const docs = antwort.docsFehlen.map(k => dokumente.get(k)).filter(Boolean);
    antwort = await anfragen({ aktion: 'abgleich', stand: await verzeichnis(), docs });
  }
  const neue = dokumentePruefen(antwort.docsNeuer);
  if (neue.length) await zusammenfuehren({ docs: neue, files: [] });
  for (const id of antwort.filesFehlen) await fotoSenden(id);
  for (const foto of antwort.filesNeuer) if (/^[\w-]{1,80}$/.test(foto.id)) await fotoHolen(foto);
}

let nochmal = false;

/** Gleicht jetzt ab. Kommt währenddessen eine Änderung dazu, folgt gleich ein zweiter Durchgang. */
export async function abgleichen() {
  if (!istVerbunden()) return;
  if (stand.laeuft) {
    nochmal = true;
    return;
  }
  standSetzen({ laeuft: true });
  let fehler = '';
  try {
    do {
      nochmal = false;
      await einmalAbgleichen();
    } while (nochmal && istVerbunden());
  } catch (problem) {
    fehler = problem?.code === 'quota_exceeded' ? 'Der Speicher auf dem Gerät ist voll.' : problem?.message || 'Der Abgleich hat nicht geklappt.';
  }
  if (!istVerbunden()) return; // inzwischen getrennt
  if (!fehler) merker.setzen('drivezeit', Date.now());
  standSetzen({ laeuft: false, fehler, ...(fehler ? {} : { zuletzt: Date.now() }) });
}

let uhr;
/** Richtet ein, wann abgeglichen wird: beim Start, nach Änderungen, beim Zurückkehren und regelmäßig. */
export function abgleichStarten() {
  document.addEventListener('langestock-geaendert', () => {
    if (stand.laeuft) nochmal = true;
    clearTimeout(uhr);
    uhr = setTimeout(abgleichen, NACH_AENDERUNG);
  });
  document.addEventListener('visibilitychange', () => document.hidden || abgleichen());
  addEventListener('online', abgleichen);
  setInterval(() => document.hidden || abgleichen(), REGELMAESSIG);
  abgleichen();
}

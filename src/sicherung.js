/* Sicherung als Zip erstellen, prüfen und mit den Daten auf dem Gerät zusammenführen */

import { isoDatum, uhrzeitKurz } from './helfer.js';
import { SAMMLUNGEN, alleDateien, dateiVerzeichnis, dokumente, geladen, zeilenUebernehmen } from './speicher.js';
import { zipLesen, zipSchreiben } from './zip.js';

/** Zeitpunkt der letzten Änderung auf diesem Gerät, 0 wenn es noch nichts gibt. */
export const letzteAenderung = () => Math.max(0, ...[...dokumente.values()].map(z => z.m));

/** Packt alle Daten und Fotos. `stand` ist die neueste Änderung, die darin steckt. */
export async function sicherungErstellen() {
  await geladen;
  const fotos = await alleDateien();
  const docs = [...dokumente.values()];
  const jetzt = new Date();

  const inhalt = {
    app: 'LangeStock',
    format: 1,
    erstellt: jetzt.toISOString(),
    docs,
    files: fotos.map(f => ({ id: f.id, m: f.m, type: f.type, weg: !f.buf })),
  };
  const teile = zipSchreiben([
    ['daten.json', new TextEncoder().encode(JSON.stringify(inhalt))],
    ...fotos.filter(f => f.buf).map(f => [`Fotos/${f.id}.jpg`, new Uint8Array(f.buf)]),
  ]);

  const name = `LangeStock_${isoDatum(jetzt)}_${uhrzeitKurz(jetzt)}_Sicherung.zip`;
  return {
    stand: Math.max(0, ...docs.map(z => z.m)),
    datei: new File(teile, name, { type: 'application/zip' }),
  };
}

/* Prüfungen: Nur bekannte Formen kommen in die Datenbank. */
const gueltigeId = id => typeof id === 'string' && /^[\w-]{1,80}$/.test(id);
const gueltigerSchluessel = k => {
  if (typeof k !== 'string') return false;
  const teile = k.split('/');
  return teile.length === 2 && SAMMLUNGEN.includes(teile[0]) && gueltigeId(teile[1]);
};
const istObjekt = o => o && typeof o === 'object' && !Array.isArray(o);
const gueltigesDokument = z => {
  if (!gueltigerSchluessel(z.k)) return false;
  if (z.d === null) return true;
  if (!istObjekt(z.d)) return false;
  return !z.k.startsWith('entries/') || /^\d{4}-\d\d-\d\d$/.test(z.d.date);
};

/** Lässt nur gültige Dokumente durch, auch für den Abgleich mit Google Drive. */
export const dokumentePruefen = docs =>
  docs.filter(gueltigesDokument).map(z => ({ k: z.k, d: z.d, m: +z.m || 1 }));

const ausZip = async puffer => {
  const zip = await zipLesen(puffer);
  const inhalt = JSON.parse(new TextDecoder().decode(zip.get('daten.json')));
  if (inhalt.app !== 'LangeStock') throw new Error('Keine LangeStock-Sicherung');
  const files = inhalt.files
    .filter(f => gueltigeId(f.id))
    .map(f => ({
      id: f.id,
      m: +f.m || 1,
      type: /^image\/[\w.+-]+$/.test(f.type) ? f.type : 'image/jpeg',
      buf: f.weg ? null : zip.get(`Fotos/${f.id}.jpg`)?.buffer,
    }))
    .filter(f => f.buf !== undefined);
  return { docs: inhalt.docs, files };
};

/** Startdaten und Ausgaben der ersten Version: JSON ohne Fotos. m = 1 verliert gegen jeden echten Stand. */
const ausJson = puffer => {
  const inhalt = JSON.parse(new TextDecoder().decode(puffer));
  if (!Array.isArray(inhalt.voelker)) throw new Error('Keine LangeStock-Daten');
  const namen = { sites: 'standorte', colonies: 'voelker', entries: 'eintraege', tasks: 'aufgaben' };
  const docs = [];
  for (const [sammlung, name] of Object.entries(namen)) {
    for (const { id, ...d } of inhalt[name] || []) {
      if (d.photos) d.photos = [];
      if (d.photo) d.photo = null;
      docs.push({ k: sammlung + '/' + id, d, m: 1 });
    }
  }
  return { docs, files: [] };
};

/** Liest eine Sicherung (Zip) oder Startdaten (JSON). Wirft, wenn die Datei nicht passt. */
export async function sicherungLesen(datei) {
  const puffer = await datei.arrayBuffer();
  const istZip = new Uint8Array(puffer)[0] === 0x50; // „P“ von „PK“
  const { docs, files } = istZip ? await ausZip(puffer) : ausJson(puffer);
  const gueltige = dokumentePruefen(docs);
  if (!gueltige.length) throw new Error('Keine Einträge gefunden');
  return { docs: gueltige, files };
}

/** Pro Dokument gilt der neuere Stand, auch beim Löschen. Gibt die Zahl der Änderungen zurück. */
export async function zusammenfuehren({ docs, files }) {
  await geladen;
  const vorhanden = await dateiVerzeichnis();
  const neueDocs = docs.filter(z => z.m > (dokumente.get(z.k)?.m || 0));
  const neueFiles = files.filter(f => !vorhanden.has(f.id) || f.m > vorhanden.get(f.id).m);
  await zeilenUebernehmen(neueDocs, neueFiles);
  return neueDocs.length;
}

/** Übernimmt die Datei komplett. Was nicht darin steht, gilt ab jetzt als gelöscht. */
export async function allesErsetzen({ docs, files }) {
  await geladen;
  const m = Math.max(Date.now(), letzteAenderung() + 1);
  const schluessel = new Set(docs.map(z => z.k));
  const ids = new Set(files.map(f => f.id));

  const neueDocs = docs.map(z => ({ ...z, m }));
  for (const k of dokumente.keys()) if (!schluessel.has(k)) neueDocs.push({ k, d: null, m });

  const neueFiles = files.map(f => ({ ...f, m }));
  for (const id of (await dateiVerzeichnis()).keys()) if (!ids.has(id)) neueFiles.push({ id, buf: null, m });

  await zeilenUebernehmen(neueDocs, neueFiles);
  return neueDocs.length;
}

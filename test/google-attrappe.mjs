// Führt google/Code.gs mit einem nachgebauten Google Drive aus, damit die Tests das echte Skript prüfen.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const QUELLE = readFileSync(new URL('../google/Code.gs', import.meta.url), 'utf8');

export function googleAttrappe() {
  const dateien = new Map(); // id -> {name, parents, trashed, bytes}
  const eigenschaften = new Map();
  let gesperrt = false;

  const holen = id => {
    if (!dateien.has(id)) throw new Error('File not found: ' + id);
    return dateien.get(id);
  };
  const blob = (inhalt, type, name) => {
    const bytes = Buffer.from(inhalt);
    return { getBytes: () => bytes, type, name };
  };

  const umgebung = vm.createContext({
    console: { error() {} },
    Logger: { log() {} },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: k => eigenschaften.get(k) ?? null,
        setProperty: (k, w) => eigenschaften.set(k, w),
        deleteProperty: k => eigenschaften.delete(k),
      }),
    },
    LockService: {
      getScriptLock: () => ({
        waitLock() {
          if (gesperrt) throw new Error('Sperre doppelt angefordert');
          gesperrt = true;
        },
        releaseLock() {
          gesperrt = false;
        },
      }),
    },
    Utilities: {
      getUuid: randomUUID,
      newBlob: blob,
      base64Decode: text => Buffer.from(text, 'base64'),
      base64Encode: bytes => Buffer.from(bytes).toString('base64'),
    },
    Drive: {
      Files: {
        create(angaben, inhalt) {
          const id = randomUUID();
          dateien.set(id, { ...angaben, trashed: false, bytes: inhalt?.getBytes() });
          return { id };
        },
        update(angaben, id, inhalt) {
          Object.assign(holen(id), angaben, inhalt ? { bytes: inhalt.getBytes() } : {});
        },
        get: id => ({ trashed: holen(id).trashed }),
      },
    },
    ScriptApp: { getOAuthToken: () => 'token' },
    UrlFetchApp: {
      fetch(adresse) {
        const { bytes } = holen(adresse.match(/files\/([^?]+)/)[1]);
        return {
          getResponseCode: () => 200,
          getContentText: () => bytes.toString('utf8'),
          getBlob: () => blob(bytes),
        };
      },
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: text => ({ text, setMimeType: () => ({ text }) }),
    },
  });
  vm.runInContext(QUELLE, umgebung);
  umgebung.einrichten();

  return {
    url: 'https://script.google.com/macros/s/TEST/exec',
    schluessel: eigenschaften.get('SCHLUESSEL'),
    /** Beantwortet eine Anfrage der App. */
    anfrage: body => umgebung.doPost({ postData: { contents: body } }).text,
    dateien: () => [...dateien.values()].filter(d => !d.trashed).map(d => d.name).sort(),
    allesWegwerfen: () => dateien.forEach(d => (d.trashed = true)),
  };
}

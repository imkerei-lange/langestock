/*
 * LangeStock: Ablage in deinem Google Drive.
 *
 * Läuft als Web-App in deinem Google-Konto und legt den Ordner „LangeStock“ an:
 *   daten.json     alle Standorte, Völker, Einträge und Aufgaben, dazu die Liste der Fotos
 *   Fotos/<id>.jpg
 * Das Skript kommt nur an Dateien, die es selbst angelegt hat (Berechtigung drive.file).
 * Jede Anfrage braucht den Schlüssel. Er steht nur hier in den Skripteigenschaften und auf deinen Geräten.
 *
 * Einmal `einrichten` ausführen, der Schlüssel steht danach im Ausführungsprotokoll.
 */

function einrichten() {
  const ablage = PropertiesService.getScriptProperties();
  if (!ablage.getProperty('SCHLUESSEL')) {
    ablage.setProperty('SCHLUESSEL', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  }
  mitSperre_(function () {
    schreiben_(lesen_());
  });
  Logger.log('Dein Schlüssel: ' + ablage.getProperty('SCHLUESSEL'));
}

/** Notfall: Ist der Schlüssel in falsche Hände geraten, ausführen und alle Geräte neu verbinden. */
function neuerSchluessel() {
  PropertiesService.getScriptProperties().deleteProperty('SCHLUESSEL');
  einrichten();
}

function doGet() {
  return antwort_({ app: 'LangeStock' });
}

function doPost(e) {
  try {
    const anfrage = JSON.parse(e.postData.contents);
    const schluessel = PropertiesService.getScriptProperties().getProperty('SCHLUESSEL');
    if (!schluessel) return antwort_({ fehler: 'Das Skript ist noch nicht eingerichtet. Führe „einrichten“ aus.' });
    if (anfrage.schluessel !== schluessel) return antwort_({ fehler: 'Der Schlüssel stimmt nicht.' });
    switch (anfrage.aktion) {
      case 'pruefen':
        return antwort_({ ok: true });
      case 'abgleich':
        return antwort_(abgleich_(anfrage));
      case 'fotoSenden':
        return antwort_(fotoSenden_(anfrage));
      case 'fotoHolen':
        return antwort_(fotoHolen_(anfrage));
      default:
        return antwort_({ fehler: 'Unbekannte Anfrage. Ist das Skript auf dem neuesten Stand?' });
    }
  } catch (fehler) {
    console.error(fehler);
    return antwort_({ fehler: 'Google Drive meldet: ' + fehler.message });
  }
}

/* Abgleich: pro Dokument gilt das höhere m, auch beim Löschen (d = null) */

function abgleich_(anfrage) {
  const neue = (anfrage.docs || []).filter(gueltig_);
  const daten = neue.length
    ? mitSperre_(function () {
        const aktuell = lesen_();
        const docs = new Map(aktuell.docs.map(z => [z.k, z]));
        let geaendert = false;
        neue.forEach(z => {
          if (docs.has(z.k) && docs.get(z.k).m >= z.m) return;
          docs.set(z.k, { k: z.k, d: z.d, m: z.m });
          geaendert = true;
        });
        aktuell.docs = Array.from(docs.values());
        if (geaendert) schreiben_(aktuell);
        return aktuell;
      })
    : lesen_();

  const docs = vergleichen_(daten.docs, z => z.k, anfrage.stand.docs);
  const files = vergleichen_(daten.files, f => f.id, anfrage.stand.files);
  return {
    docsNeuer: docs.neuer,
    docsFehlen: docs.fehlen,
    filesNeuer: files.neuer.map(f => ({ id: f.id, m: f.m, type: f.type, weg: f.weg })),
    filesFehlen: files.fehlen,
  };
}

/** neuer: hier neuer als auf dem Gerät. fehlen: hier fehlend oder älter. */
function vergleichen_(liste, schluesselVon, stand) {
  const geraet = new Map(Object.entries(stand || {}));
  const hier = new Map(liste.map(x => [schluesselVon(x), x.m]));
  return {
    neuer: liste.filter(x => x.m > (geraet.get(schluesselVon(x)) || 0)),
    fehlen: Array.from(geraet.keys()).filter(k => geraet.get(k) > (hier.get(k) || 0)),
  };
}

function gueltig_(z) {
  return (
    z &&
    /^(sites|colonies|entries|tasks)\/[\w-]{1,80}$/.test(z.k) &&
    typeof z.m === 'number' &&
    (z.d === null || (typeof z.d === 'object' && !Array.isArray(z.d)))
  );
}

/* Fotos */

function fotoSenden_(anfrage) {
  const { id, m, type, daten: bild } = anfrage;
  if (!/^[\w-]{1,80}$/.test(id) || typeof m !== 'number') throw new Error('Ungültiges Foto');
  return mitSperre_(function () {
    const daten = lesen_();
    const alt = daten.files.find(f => f.id === id);
    if (alt && alt.m >= m) return { ok: true };

    const neu = { id: id, m: m, type: type || 'image/jpeg', weg: !bild };
    if (bild) {
      const blob = Utilities.newBlob(Utilities.base64Decode(bild), neu.type, id + '.jpg');
      const datei = { name: id + '.jpg', parents: [ordner_('FOTOS', 'Fotos', ordner_('ORDNER', 'LangeStock'))] };
      neu.drive = Drive.Files.create(datei, blob, { fields: 'id' }).id;
    }
    daten.files = daten.files.filter(f => f.id !== id).concat(neu);
    schreiben_(daten);
    // Gelöschte Fotos landen im Papierkorb von Google Drive, nicht im Nichts.
    if (alt && alt.drive && vorhanden_(alt.drive)) Drive.Files.update({ trashed: true }, alt.drive);
    return { ok: true };
  });
}

function fotoHolen_(anfrage) {
  const foto = lesen_().files.find(f => f.id === anfrage.id && !f.weg);
  if (!foto) throw new Error('Ein Foto fehlt in Google Drive.');
  return { daten: Utilities.base64Encode(herunterladen_(foto.drive).getBlob().getBytes()) };
}

/* Google Drive */

function lesen_() {
  const id = PropertiesService.getScriptProperties().getProperty('DATEN');
  // Fehlt die Datei, füllen die Geräte sie beim nächsten Abgleich wieder vollständig auf.
  if (!id || !vorhanden_(id)) return { app: 'LangeStock', format: 1, docs: [], files: [] };
  return JSON.parse(herunterladen_(id).getContentText('UTF-8'));
}

function schreiben_(daten) {
  const ablage = PropertiesService.getScriptProperties();
  const id = ablage.getProperty('DATEN');
  const blob = Utilities.newBlob(JSON.stringify(daten), 'application/json', 'daten.json');
  if (id && vorhanden_(id)) {
    Drive.Files.update({}, id, blob);
    return;
  }
  const datei = { name: 'daten.json', parents: [ordner_('ORDNER', 'LangeStock')] };
  ablage.setProperty('DATEN', Drive.Files.create(datei, blob, { fields: 'id' }).id);
}

function herunterladen_(id) {
  const antwort = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '?alt=media', {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true,
  });
  if (antwort.getResponseCode() !== 200) throw new Error('Lesen fehlgeschlagen (' + antwort.getResponseCode() + ')');
  return antwort;
}

/** Nur „nicht gefunden“ und „im Papierkorb“ heißt weg. Bei jeder Störung abbrechen, nie neu anlegen. */
function vorhanden_(id) {
  try {
    return !Drive.Files.get(id, { fields: 'trashed' }).trashed;
  } catch (fehler) {
    if (/not found|nicht gefunden|404/i.test(fehler.message)) return false;
    throw fehler;
  }
}

function ordner_(name, titel, oberordner) {
  const ablage = PropertiesService.getScriptProperties();
  const id = ablage.getProperty(name);
  if (id && vorhanden_(id)) return id;
  const ordner = { name: titel, mimeType: 'application/vnd.google-apps.folder' };
  if (oberordner) ordner.parents = [oberordner];
  const neu = Drive.Files.create(ordner, null, { fields: 'id' }).id;
  ablage.setProperty(name, neu);
  return neu;
}

/* Hilfen */

function mitSperre_(tun) {
  const sperre = LockService.getScriptLock();
  sperre.waitLock(30000);
  try {
    return tun();
  } finally {
    sperre.releaseLock();
  }
}

function antwort_(inhalt) {
  return ContentService.createTextOutput(JSON.stringify(inhalt)).setMimeType(ContentService.MimeType.JSON);
}

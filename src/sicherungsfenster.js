/* Fenster „Daten sichern“ und der Hinweis darauf in den Ansichten. Knöpfe tragen data-ls. */

import { $ } from './helfer.js';
import { dateiUebergeben, istApple } from './geraet.js';
import { allesErsetzen, letzteAenderung, sicherungErstellen, sicherungLesen, zusammenfuehren } from './sicherung.js';
import { aenderungMelden, dokumente } from './speicher.js';

const WOCHE = 7 * 864e5;

/* Wann zuletzt gesichert wurde (sich) und welcher Stand darin steckt (sichm) */
const zeitLesen = name => {
  try {
    return +localStorage.getItem('ls-' + name) || 0;
  } catch {
    return 0;
  }
};
const zeitSetzen = (name, zeit) => {
  try {
    localStorage.setItem('ls-' + name, zeit);
  } catch {
    // Dann fehlt nur die Anzeige der letzten Sicherung.
  }
};

/** Kasten in der Ansicht: „Letzte Sicherung …“ oder „Schon Daten auf einem anderen Gerät?“ */
export function sicherungHinweisHTML() {
  if (!dokumente.size) {
    return `<div class="back"><p>Schon Daten auf einem anderen Gerät?</p><button class="pri" data-ls="open">Einlesen</button></div>`;
  }
  const zuletzt = zeitLesen('sich');
  const geaendert = letzteAenderung() > zeitLesen('sichm');
  const ueberfaellig = geaendert && Date.now() - zuletzt > WOCHE;
  const wann = new Date(zuletzt).toLocaleString('de-DE', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  const zeile = zuletzt
    ? `<p class="small ${ueberfaellig ? 'late' : 'mute'}">${wann}${geaendert ? ', seitdem geändert' : ''}</p>`
    : '';
  return `<div class="back"><div><p>${zuletzt ? 'Letzte Sicherung' : 'Noch nicht gesichert'}</p>${zeile}</div><button class="${geaendert ? 'pri' : 'sec'}" data-ls="open">Sichern</button></div>`;
}

let fenster;
let fertigeSicherung = null; // wartet auf „Jetzt sichern“
let geleseneSicherung = null; // wartet auf „Übernehmen“ oder „Alles hier ersetzen“
let ersetzenBestaetigen = 0; // Zeitpunkt des ersten Tippens

const status = (auswahl, text, istFehler) => {
  const zeile = fenster.querySelector(auswahl);
  if (!zeile) return;
  zeile.textContent = text;
  zeile.className = istFehler ? 'err' : 'mute';
};

const fensterHTML = () => {
  const weg = istApple
    ? 'Tippe auf den Knopf, wähle „In Dateien sichern“ und dort Google Drive.'
    : 'Die Datei landet im Download-Ordner. Leg sie dann in Google Drive ab.';
  const erstellen = `<section>
      <h3>Sicherung erstellen</h3>
      <p>${weg} Alle Einträge und Fotos sind in einer Datei.</p>
      <button type="button" class="pri big" data-ls="save" disabled>Wird vorbereitet …</button>
      <p class="mute" id="ls1" role="status"></p>
    </section>`;
  return `<form method="dialog">
    <div class="bar1"><h2 id="lst">Daten sichern</h2><button>Schließen</button></div>
    <div class="body">
      ${dokumente.size ? erstellen : ''}
      <section>
        <h3>Sicherung einlesen</h3>
        <p>Wähle die neueste Datei aus Google Drive. Neuere Einträge auf diesem Gerät bleiben erhalten.</p>
        <label class="sec big" for="ls-file" style="font-weight:600">Datei auswählen</label>
        <input type="file" id="ls-file" accept=".zip,.json,application/zip,application/json" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0;padding:0">
        <p class="mute" id="ls2" role="status"></p>
        <div id="ls3"></div>
      </section>
    </div>
  </form>`;
};

function oeffnen() {
  if (!fenster) {
    fenster = document.createElement('dialog');
    fenster.id = 'lsd';
    fenster.setAttribute('aria-labelledby', 'lst');
    document.body.append(fenster);
    fenster.addEventListener('close', () => {
      fertigeSicherung = geleseneSicherung = null;
    });
  }
  fenster.innerHTML = fensterHTML();
  fenster.showModal();
  if (dokumente.size) vorbereiten();
}

/* Schon beim Öffnen packen: Das Teilen-Menü des iPhones geht nur direkt nach dem Tippen auf. */
async function vorbereiten() {
  try {
    fertigeSicherung = await sicherungErstellen();
  } catch {
    status('#ls1', 'Die Sicherung ließ sich nicht erstellen. Starte die App neu.', true);
    return;
  }
  const knopf = fenster.querySelector('[data-ls=save]');
  if (!knopf) return;
  const mb = fertigeSicherung.datei.size / 1048576;
  knopf.disabled = false;
  knopf.textContent = `Jetzt sichern (${mb < 1 ? 'unter 1' : Math.round(mb)} MB)`;
}

async function sichern(knopf) {
  if (!fertigeSicherung) return;
  const { datei, stand } = fertigeSicherung;
  knopf.disabled = true;
  try {
    await dateiUebergeben(datei);
    zeitSetzen('sich', Date.now());
    zeitSetzen('sichm', stand);
    status('#ls1', istApple ? 'Fertig. Prüfe kurz in Google Drive, ob die Datei da ist.' : 'Datei gespeichert.');
    document.dispatchEvent(new Event('langestock-gesichert')); // app.js zeichnet den Hinweis neu
  } catch (fehler) {
    if (fehler?.code !== 'declined') status('#ls1', 'Teilen hat nicht geklappt. Tippe noch einmal.', true);
  }
  knopf.disabled = false;
}

async function dateiGewaehlt(datei) {
  status('#ls2', 'Datei wird gelesen …');
  $('#ls3').textContent = '';
  try {
    geleseneSicherung = await sicherungLesen(datei);
    const { docs, files } = geleseneSicherung;
    const anzahl = sammlung => docs.filter(z => z.d && z.k.startsWith(sammlung + '/')).length;
    const fotos = files.filter(f => f.buf).length;
    status('#ls2', `Gefunden: ${anzahl('colonies')} Völker, ${anzahl('entries')} Einträge, ${fotos} Fotos.`);
    const ersetzen = '<button type="button" class="del" data-ls="all">Alles hier ersetzen</button>';
    $('#ls3').innerHTML = `<div class="chips"><button type="button" class="pri" style="border:0;background:var(--honey);font-weight:600" data-ls="merge">Übernehmen</button>${dokumente.size ? ersetzen : ''}</div>`;
  } catch {
    geleseneSicherung = null;
    status('#ls2', 'Das ist keine LangeStock-Sicherung oder die Datei ist beschädigt.', true);
  }
}

async function einlesen(knopf, uebernehmen) {
  const sicherung = geleseneSicherung;
  geleseneSicherung = null;
  knopf.disabled = true;
  try {
    const anzahl = await uebernehmen(sicherung);
    aenderungMelden();
    $('#ls3').textContent = '';
    status(
      '#ls2',
      anzahl
        ? `${anzahl} ${anzahl === 1 ? 'Änderung' : 'Änderungen'} übernommen.`
        : 'Hier war schon alles aktuell.',
    );
  } catch (fehler) {
    const voll = fehler?.code === 'quota_exceeded';
    status('#ls2', voll ? 'Der Speicher auf dem Gerät ist voll.' : 'Einlesen hat nicht geklappt.', true);
  }
}

const AKTIONEN = {
  open: oeffnen,
  save: sichern,
  merge(knopf) {
    ersetzenBestaetigen = 0;
    if (geleseneSicherung) einlesen(knopf, zusammenfuehren);
  },
  all(knopf) {
    if (!geleseneSicherung) return;
    if (Date.now() - ersetzenBestaetigen > 5000) {
      ersetzenBestaetigen = Date.now();
      knopf.textContent = 'Wirklich alles hier ersetzen?';
      return;
    }
    ersetzenBestaetigen = 0;
    einlesen(knopf, allesErsetzen);
  },
};

document.addEventListener('click', ereignis => {
  const knopf = ereignis.target.closest('[data-ls]');
  if (knopf) AKTIONEN[knopf.dataset.ls]?.(knopf);
});

document.addEventListener('change', ereignis => {
  if (ereignis.target.id !== 'ls-file' || !ereignis.target.files[0]) return;
  const datei = ereignis.target.files[0];
  ereignis.target.value = '';
  dateiGewaehlt(datei);
});

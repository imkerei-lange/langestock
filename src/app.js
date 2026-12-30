/* Start der App und alle Aktionen hinter den Knöpfen (data-a) */

import { abgleichStarten } from './abgleich.js';
import { fehlerText, fotosAufraeumen, meldung, speichern } from './aendern.js';
import { ARTEN } from './felder.js';
import {
  auswahlTippen,
  entwurfVerwerfen,
  formularLoeschen,
  formularSchliessen,
  formularWechseln,
  fotoEntfernen,
  schrittTippen,
} from './formular.js';
import {
  aufgabeFormular,
  durchsichtFormular,
  eingesetztFormular,
  eintragFormular,
  schieberFormular,
  standortFormular,
  volkFormular,
  volkWiederAufnehmen,
} from './formulare.js';
import { fotoBlaettern, fotosZeigen, sichtbaresFoto } from './fotos.js';
import { $ } from './helfer.js';
import './installation.js';
import { SAMMLUNGEN, beobachten } from './speicher.js';
import { tabelleAusgeben } from './tabelle.js';
import { zeichnen, zeichnenBald } from './zeichnen.js';
import './tastatur.js';
import { volkFotoWaehlen } from './volkfoto.js';
import './ziehen.js';
import {
  VERLAUF_SCHRITT,
  aufgabeMit,
  daten,
  eintragMit,
  standortMit,
  ui,
  volkMit,
  waehleStandort,
} from './zustand.js';

/** Ändert den Stand der Oberfläche und zeichnet neu. */
const zeige = aenderung => {
  Object.assign(ui, aenderung);
  zeichnen();
};

async function aufgabeAbhaken({ id }, knopf) {
  const aufgabe = aufgabeMit(id);
  if (!aufgabe || knopf.disabled) return;
  knopf.disabled = true;
  try {
    const done = !aufgabe.done;
    await speichern('tasks', { ...aufgabe, done, doneAt: done ? Date.now() : null });
    if (done) meldung('Erledigt', () => speichern('tasks', aufgabe));
  } catch (fehler) {
    meldung(fehlerText(fehler));
    knopf.disabled = false;
  }
}

/** Nimmt das gerade sichtbare Foto als Bild für die Kachel. */
async function alsKachelbild({ id }) {
  const eintrag = eintragMit(id);
  const photo = eintrag?.photos[sichtbaresFoto()];
  const volk = eintrag && volkMit(eintrag.volk);
  $('#view').close();
  if (!volk || !photo) return;
  try {
    await speichern('colonies', { ...volk, photo });
    meldung(
      'Bild ist jetzt auf der Kachel',
      () => speichern('colonies', { ...volkMit(volk.id), photo: volk.photo || null }),
      () => volk.photo && fotosAufraeumen([volk.photo]),
    );
  } catch (fehler) {
    meldung(fehlerText(fehler));
  }
}

/** Name in data-a -> Funktion(dataset, knopf) */
const AKTIONEN = {
  // Navigation und Ansichten
  go: d => {
    location.hash = d.h;
  },
  site: d => {
    waehleStandort(d.s);
    zeichnen();
  },
  filt: d => zeige({ filter: d.k, verlaufLaenge: VERLAUF_SCHRITT }),
  more: () => zeige({ verlaufLaenge: ui.verlaufLaenge + VERLAUF_SCHRITT }),
  year: d => zeige({ jahr: +d.y }),
  done: () => zeige({ erledigteZeigen: !ui.erledigteZeigen }),

  // Formulare öffnen
  news: () => standortFormular(),
  eds: () => standortFormular(standortMit(ui.standort)),
  durchsicht: () => durchsichtFormular(standortMit(ui.standort)),
  schieber: () => schieberFormular(standortMit(ui.standort)),
  eingesetzt: () => formularWechseln(eingesetztFormular),
  newv: () => volkFormular(),
  editv: d => volkFormular(volkMit(d.id)),
  add: d => eintragFormular(d.t, d.v),
  edit: d => {
    const eintrag = eintragMit(d.id);
    if (ARTEN[eintrag?.type]) eintragFormular(eintrag.type, eintrag.volk, eintrag);
  },
  addt: d => aufgabeFormular(d.v),
  etask: d => aufgabeFormular(null, aufgabeMit(d.id)),

  // Im Formular
  close: formularSchliessen,
  chip: auswahlTippen,
  st: schrittTippen,
  unpic: d => fotoEntfernen(+d.i),
  nodraft: entwurfVerwerfen,
  rm: (d, knopf) => formularLoeschen(knopf),
  back: volkWiederAufnehmen,

  // Fotos
  pic: d => {
    const eintrag = eintragMit(d.id);
    if (eintrag) fotosZeigen(eintrag, +d.i);
  },
  pv: d => fotoBlaettern(+d.d),
  vclose: () => $('#view').close(),
  tile: alsKachelbild,
  volkfoto: d => volkFotoWaehlen(d.v),

  // Sonstiges
  punkt: (d, punkt) => {
    $('#kurvenwert').textContent = d.x;
    punkt.parentNode.querySelectorAll('g').forEach(g => g.classList.toggle('an', g === punkt));
  },
  tick: aufgabeAbhaken,
  csv: () => tabelleAusgeben(),
  csvb: () => tabelleAusgeben('behandlung'),
};

document.addEventListener('click', ereignis => {
  const knopf = ereignis.target.closest('[data-a]');
  if (knopf) AKTIONEN[knopf.dataset.a]?.(knopf.dataset, knopf);
});

addEventListener('hashchange', () => {
  zeige({ filter: 'alle', verlaufLaenge: VERLAUF_SCHRITT });
  scrollTo(0, 0);
});

// Beim Zurückkehren neu zeichnen, damit „heute“ und „fällig“ stimmen.
document.addEventListener('visibilitychange', () => document.hidden || zeichnenBald());
document.addEventListener('langestock-gesichert', zeichnenBald);
abgleichStarten();

/* Start: laden, dann bei jeder Änderung neu zeichnen */
zeichnen();

const ladeUhr = setTimeout(() => {
  ui.fehler = 'Keine Verbindung zum Speicher. Sobald du wieder Netz hast, erscheinen deine Völker.';
  zeichnenBald();
}, 12000);

const geladeneSammlungen = new Set();
for (const sammlung of SAMMLUNGEN) {
  beobachten(
    sammlung,
    liste => {
      daten[sammlung] = liste;
      geladeneSammlungen.add(sammlung);
      if (geladeneSammlungen.size === SAMMLUNGEN.length) {
        clearTimeout(ladeUhr);
        ui.bereit = true;
        ui.fehler = '';
      }
      zeichnenBald();
    },
    () => {
      clearTimeout(ladeUhr);
      ui.fehler = 'Die Verbindung zum Speicher ist abgebrochen. Lade die Seite neu.';
      zeichnenBald();
    },
  );
}

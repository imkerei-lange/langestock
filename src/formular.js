/*
 * Das Formularfenster: baut Felder auf, merkt Entwürfe, prüft und speichert.
 * Welche Formulare es gibt, steht in formulare.js.
 */

import { fehlerText, fotosAufraeumen, meldung, mitZeitlimit } from './aendern.js';
import { GESCHAETZT, alleFelder } from './felder.js';
import { fotoAdresse, verkleinern } from './fotos.js';
import { $, esc, merker, zahlLesen } from './helfer.js';
import { fotoSpeichern } from './speicher.js';

const fenster = $('#dlg');

/**
 * Das offene Formular oder null.
 *   key         Name des Entwurfs
 *   art         Eintragsart, nur bei Einträgen
 *   titel, untertitel, felder, pflicht
 *   alt         vorhandenes Dokument beim Bearbeiten
 *   werte       aktuelle Eingaben
 *   vorgabe     Werte, die auch einen Entwurf überschreiben
 *   mitFotos, einFoto (Beschriftung, wenn nur ein Bild erlaubt ist), fotoIds
 *   loeschText  Beschriftung des Löschknopfs
 *   oben        weiteres HTML über den Feldern
 *   zusatz      weiteres HTML am Ende
 *   pruefen(o)  gibt einen Fehlertext zurück oder nichts
 *   sichern(o, fotoIds, fotoGruppen)  fotoGruppen: ids je Feld vom Typ „fotos“
 *   entfernen(knopf)
 * Dazu kommen intern: fotos, entfernteFotos, beschaeftigt, laedtFotos, geaendert, fertig
 */
export let formular = null;

/* Aufbau */

const auswahlHTML = ({ key, name, typ, auswahl }, wert) => {
  const gewaehlt = x => (typ === 'multi' ? !!wert?.includes(x) : wert === x);
  const knoepfe = auswahl.map(
    x =>
      `<button type="button" data-a="chip" data-k="${key}" data-m="${typ}" data-x="${esc(x)}" aria-pressed="${gewaehlt(x)}">${esc(x)}</button>`,
  );
  return `<div class="f" data-f="${key}" role="group" aria-labelledby="f-${key}"><span id="f-${key}">${name}</span><div class="chips">${knoepfe.join('')}</div></div>`;
};

const eingabeHTML = ({ key, name, typ, auswahl }, wert) => {
  const kennung = `id="f-${key}" data-k="${key}"`;
  const inhalt = esc(wert);
  const schritt = (richtung, zeichen, wort) =>
    `<button type="button" data-a="st" data-k="${key}" data-d="${richtung}" aria-label="${name} ${wort}">${zeichen}</button>`;
  switch (typ) {
    case 'area':
      return `<textarea ${kennung}>${inhalt}</textarea>`;
    case 'date':
      return `<input type="date" ${kennung} value="${inhalt}">`;
    case 'num':
      return `<input inputmode="decimal" ${kennung} value="${inhalt}">`;
    case 'step':
      return `<div class="step">${schritt(-1, '−', 'weniger')}<input inputmode="decimal" ${kennung} value="${inhalt}">${schritt(1, '+', 'mehr')}</div>`;
    case 'list': {
      const vorschlaege = auswahl.map(x => `<option value="${esc(x)}">`).join('');
      return `<input ${kennung} value="${inhalt}" autocomplete="off" list="l-${key}"><datalist id="l-${key}">${vorschlaege}</datalist>`;
    }
    default:
      return `<input ${kennung} value="${inhalt}" autocomplete="off">`;
  }
};

/** Fotoauswahl. Mit `gruppe` gehören die Bilder zu einem eigenen Feld, etwa einem Volk. */
const fotowahlHTML = (name, einFoto, gruppe = '') => {
  const id = 'f-files' + (gruppe && '-' + gruppe);
  return `<div class="f" ${gruppe ? `data-f="${gruppe}"` : ''}>
    <span>${name}</span>
    <div class="pics" data-pics="${gruppe}" ${gruppe ? '' : 'id="pics"'}></div>
    <label class="sec wahl" for="${id}">Foto aufnehmen oder auswählen</label>
    <input type="file" id="${id}" data-fotos="${gruppe}" accept="image/*" ${einFoto ? '' : 'multiple'} style="position:absolute;opacity:0;width:1px;height:1px;min-height:0;padding:0">
  </div>`;
};

/** Aufklappbare Karte für ein Volk, damit bei mehreren Völkern klar bleibt, was wohin gehört. */
const karteHTML = ({ key, nr, name, zusatz, felder, offen }) => `<details class="karte" data-karte="${key}" ${offen ? 'open' : ''}>
    <summary><span class="nr">${esc(nr)}</span><span><b>${esc(name)}</b>${zusatz ? `<small>${esc(zusatz)}</small>` : ''}</span><em></em></summary>
    <div>${felder.map(feldHTML).join('')}</div>
  </details>`;

const feldHTML = feld => {
  if (Array.isArray(feld)) return `<div class="two">${feld.map(feldHTML).join('')}</div>`;
  if (feld.typ === 'karte') return karteHTML(feld);
  if (feld.typ === 'titel') return `<h3 class="zwischen">${esc(feld.name)}</h3>`;
  if (feld.typ === 'fotos') return fotowahlHTML(feld.name, false, feld.key);
  const wert = formular.werte[feld.key];
  if (feld.typ === 'one' || feld.typ === 'multi') return auswahlHTML(feld, wert);
  return `<div class="f" data-f="${feld.key}"><label for="f-${feld.key}">${feld.name}</label>${eingabeHTML(feld, wert)}</div>`;
};

const ENTWURF_HINWEIS =
  '<div class="empty head"><span>Dein angefangener Entwurf</span><button type="button" data-a="nodraft" class="del">Verwerfen</button></div>';

const formularHTML = (f, ausEntwurf) => `<form novalidate>
    <div class="bar1"><h2 id="dt">${esc(f.titel)}</h2><button type="button" data-a="close">Schließen</button><button class="kopfspeichern">Speichern</button></div>
    <div class="body">
      ${f.untertitel ? `<p class="mute">${esc(f.untertitel)}</p>` : ''}
      ${ausEntwurf ? ENTWURF_HINWEIS : ''}
      ${f.oben || ''}
      ${f.felder.map(feldHTML).join('')}
      ${f.mitFotos ? fotowahlHTML(f.einFoto || 'Fotos', f.einFoto) : ''}
      ${f.zusatz || ''}
    </div>
    <div class="foot">
      <p class="err" role="alert" hidden></p>
      <div>${f.alt ? `<button type="button" class="del" data-a="rm">${f.loeschText}</button>` : ''}<button class="pri">Speichern</button></div>
    </div>
  </form>`;

export function formularOeffnen(angaben) {
  const entwurf = !angaben.alt && merker.lesen(angaben.key);
  formular = {
    ...angaben,
    werte: { ...angaben.werte, ...(entwurf || {}), ...angaben.vorgabe },
    fotos: (angaben.fotoIds || []).map(id => ({ id, url: fotoAdresse(id), gruppe: '' })),
    entfernteFotos: [],
  };
  fenster.innerHTML = formularHTML(formular, entwurf);
  felderAnpassen();
  fotosZeichnen();
  fenster.showModal();
  $('.body').scrollTop = 0;
}

export const formularFehler = text => {
  const zeile = $('#dlg .err');
  zeile.textContent = text;
  zeile.hidden = !text;
};

/** Schließt das Fenster, ohne die Eingaben als Entwurf zu behalten. */
const fertigSchliessen = () => {
  formular.fertig = true;
  fenster.close();
};

export const formularSchliessen = () => {
  if (!formular?.beschaeftigt) fenster.close();
};

/** Schließt dieses Formular und öffnet danach ein anderes. */
export const formularWechseln = oeffnen => {
  fenster.addEventListener('close', oeffnen, { once: true });
  formularSchliessen();
};

/* Liegetage gibt es nur bei der Windel, die Bienenprobe nur bei den anderen Methoden. */
const felderAnpassen = () => {
  const bis = $('[data-f=milbenbis]');
  if (bis) bis.hidden = formular.werte.messart !== GESCHAETZT;
  // Felder mit `nurFuer` gehören zu einem Volk und erscheinen erst, wenn es ausgewählt ist.
  for (const { key, nurFuer } of alleFelder(formular.felder)) {
    if (nurFuer) $(`[data-f="${key}"]`).hidden = !formular.werte.voelker?.includes(nurFuer);
  }
  if (formular.art !== 'varroa') return;
  const { methode } = formular.werte;
  $('[data-f=tage]').hidden = methode !== 'Windel';
  $('[data-f=gramm]').hidden = !methode || methode === 'Windel';
};

/** Zeigt auch auf zugeklappten Karten, ob dort schon etwas eingetragen ist. */
const kartenAnpassen = () => {
  for (const { typ, key, felder } of formular.felder.flat()) {
    if (typ !== 'karte') continue;
    const voll = alleFelder(felder).some(f => formular.werte[f.key] || formular.fotos.some(x => x.gruppe === f.key));
    const karte = $(`[data-karte="${key}"]`);
    karte.classList.toggle('voll', voll);
    karte.querySelector('em').textContent = voll ? 'eingetragen' : '';
  }
};

/* Entwürfe: nur bei neuen Dokumenten und erst nach der ersten Eingabe */

let entwurfUhr;
const entwurfMerken = () => {
  if (formular && !formular.alt && !formular.fertig && formular.geaendert) {
    merker.setzen(formular.key, formular.werte);
  }
};

export const entwurfVerwerfen = () => {
  const { key } = formular;
  fertigSchliessen();
  merker.setzen(key, null);
  meldung('Entwurf verworfen');
};

/* Eingaben */

export const auswahlTippen = ({ k: key, x: wert, m: typ }, knopf) => {
  const { werte } = formular;
  if (typ === 'multi') {
    const menge = new Set(werte[key] || []);
    if (!menge.delete(wert)) menge.add(wert);
    werte[key] = [...menge];
  } else werte[key] = werte[key] === wert ? null : wert;

  const gewaehlt = x => (typ === 'multi' ? werte[key].includes(x) : werte[key] === x);
  knopf.parentNode
    .querySelectorAll('button')
    .forEach(b => b.setAttribute('aria-pressed', gewaehlt(b.dataset.x)));
  felderAnpassen();
  formularFehler('');
  formular.geaendert = true;
  entwurfMerken();
};

export const schrittTippen = ({ k: key, d: richtung }) => {
  const eingabe = $('#f-' + key);
  const zahl = Math.max(0, (zahlLesen(eingabe.value) || 0) + Number(richtung));
  eingabe.value = String(zahl).replace('.', ',');
  formular.werte[key] = eingabe.value;
  kartenAnpassen();
  formular.geaendert = true;
  entwurfMerken();
};

fenster.addEventListener('input', ereignis => {
  const key = ereignis.target.dataset.k;
  if (!key) return;
  formular.geaendert = true;
  formularFehler('');
  formular.werte[key] = ereignis.target.value;
  kartenAnpassen();
  clearTimeout(entwurfUhr);
  entwurfUhr = setTimeout(entwurfMerken, 300);
});

fenster.addEventListener('close', () => {
  clearTimeout(entwurfUhr);
  entwurfMerken();
  formular?.fotos.forEach(foto => foto.blob && URL.revokeObjectURL(foto.url));
  formular = null;
});

fenster.addEventListener('cancel', ereignis => {
  if (formular?.beschaeftigt) ereignis.preventDefault();
});

/* Fotos: {id, url, gruppe} für gespeicherte, {blob, url, gruppe} für neu gewählte */

const fotosZeichnen = () => {
  const bild = (foto, i) =>
    `<div class="th"><img alt="Foto ${i + 1}" src="${esc(foto.url)}"><button type="button" data-a="unpic" data-i="${i}" aria-label="Foto ${i + 1} entfernen"><span>×</span></button></div>`;
  for (const leiste of fenster.querySelectorAll('[data-pics]')) {
    leiste.innerHTML = formular.fotos
      .map((foto, i) => (foto.gruppe === leiste.dataset.pics ? bild(foto, i) : ''))
      .join('');
    leiste.hidden = !leiste.firstChild;
  }
  kartenAnpassen();
};

const fotosHerausnehmen = (start, anzahl) => {
  for (const foto of formular.fotos.splice(start, anzahl)) {
    if (foto.id) formular.entfernteFotos.push(foto.id);
  }
};

export const fotoEntfernen = nummer => {
  fotosHerausnehmen(nummer, 1);
  fotosZeichnen();
};

fenster.addEventListener('change', async ereignis => {
  const gruppe = ereignis.target.dataset.fotos;
  if (gruppe === undefined) return;
  const dieses = formular; // kann während des Verkleinerns geschlossen werden
  const dateien = [...ereignis.target.files];
  ereignis.target.value = '';
  formularFehler('');
  dieses.laedtFotos = (dieses.laedtFotos || 0) + 1;
  for (const datei of dateien) {
    try {
      const blob = await verkleinern(datei);
      if (formular !== dieses) return;
      if (dieses.einFoto) fotosHerausnehmen(0, dieses.fotos.length);
      dieses.fotos.push({ blob, url: URL.createObjectURL(blob), gruppe });
      fotosZeichnen();
    } catch {
      if (formular === dieses) {
        formularFehler('Ein Foto lässt sich nicht lesen. Bitte als JPG oder PNG wählen.');
      }
    }
  }
  dieses.laedtFotos--;
});

/* Speichern */

/** Liest die Eingaben. Gibt {werte} oder {fehler} zurück, leere Felder fehlen in werte. */
const eingabenLesen = ({ felder, werte: eingaben, pflicht }) => {
  const werte = {};
  for (const { key, name, typ } of alleFelder(felder)) {
    if ($(`[data-f="${key}"]`)?.hidden) continue;
    let wert = eingaben[key];
    if (typeof wert === 'string') wert = wert.trim();
    if (typ === 'num' || typ === 'step') {
      wert = zahlLesen(wert);
      if (Number.isNaN(wert)) return { fehler: `„${name}“ muss eine Zahl sein.` };
    }
    if (wert === '' || wert == null || wert.length === 0) {
      if (pflicht?.includes(key)) return { fehler: `Bitte noch „${name}“ ausfüllen.` };
      continue;
    }
    werte[key] = wert;
  }
  return { werte };
};

const neueFotosSpeichern = async (fotos, fortschritt) => {
  for (const [i, foto] of fotos.entries()) {
    if (foto.id) continue;
    fortschritt(`Foto ${i + 1} von ${fotos.length} …`);
    foto.id = await mitZeitlimit(fotoSpeichern(foto.blob), 60000);
  }
};

fenster.addEventListener('submit', async ereignis => {
  ereignis.preventDefault();
  if (!formular || formular.beschaeftigt) return;
  const dieses = formular;
  if (dieses.laedtFotos) {
    return formularFehler('Die Fotos werden noch vorbereitet. Gleich noch einmal tippen.');
  }
  const { werte, fehler } = eingabenLesen(dieses);
  const einwand = fehler || dieses.pruefen?.(werte);
  if (einwand) return formularFehler(einwand);

  const knopf = $('#dlg .pri');
  const beschriften = text => {
    knopf.textContent = text;
  };
  dieses.beschaeftigt = true;
  knopf.disabled = true;
  formularFehler('');
  try {
    await neueFotosSpeichern(dieses.fotos, beschriften);
    beschriften('Speichert …');
    const gruppen = {};
    for (const { id, gruppe } of dieses.fotos) (gruppen[gruppe] ??= []).push(id);
    await dieses.sichern(werte, dieses.fotos.map(foto => foto.id), gruppen);
    dieses.werte = {};
    merker.setzen(dieses.key, null);
    fotosAufraeumen(dieses.entfernteFotos);
    dieses.beschaeftigt = false;
    if (formular === dieses) fertigSchliessen();
    meldung('Gespeichert');
  } catch (problem) {
    dieses.beschaeftigt = false;
    if (formular !== dieses) return;
    formularFehler(fehlerText(problem));
    knopf.disabled = false;
    beschriften('Speichern');
  }
});

/* Löschen */

export async function formularLoeschen(knopf) {
  if (formular.beschaeftigt) return;
  const dieses = formular;
  const einwand = dieses.vorLoeschen?.(knopf);
  if (einwand) return;

  dieses.beschaeftigt = true;
  knopf.disabled = true;
  try {
    // `schliessen` ruft das Formular auf, sobald gelöscht ist, erst danach kommt die Meldung.
    await dieses.entfernen(() => {
      dieses.beschaeftigt = false;
      fenster.close();
    });
  } catch (problem) {
    if (!formular) return;
    formular.beschaeftigt = false;
    knopf.disabled = false;
    formularFehler(fehlerText(problem).replace('gespeichert', 'gelöscht').replace('Speichern', 'Löschen'));
  }
}

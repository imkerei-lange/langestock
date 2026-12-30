/* Ansichten als HTML. Knöpfe tragen data-a mit dem Namen der Aktion aus app.js. */

import { driveHinweisHTML } from './drivefenster.js';
import { ARTEN, GESCHAETZT } from './felder.js';
import { fotoAdresse } from './fotos.js';
import { datumText, esc, isoDatum, vorWann, zahlText } from './helfer.js';
import { milbenkurveHTML, spanneText } from './milbenkurve.js';
import { sicherungHinweisHTML } from './sicherungsfenster.js';
import { symbol } from './symbole.js';
import {
  MAX_VOELKER,
  aktiveVoelker,
  aufgeloesteVoelker,
  daten,
  eintraegeOhneVolk,
  eintraegeVon,
  eintragDatum,
  eintragVolkName,
  eintragWann,
  faelligeAufgaben,
  offeneAufgaben,
  standortName,
  standortVon,
  standorte,
  summe,
  tagBekannt,
  ui,
  voelkerIm,
  volkMit,
  volkMitPlatz,
  volkName,
} from './zustand.js';

const ABSTAND = 'style="margin-top:28px"';

/* Farbe der Königin nach Endziffer des Schlupfjahrs: 0 und 5 blau, 1 und 6 weiß … */
const JAHRESFARBEN = [
  ['#2f7de1', 'blau'],
  ['#fff', 'weiß'],
  ['#ffd400', 'gelb'],
  ['#e0312b', 'rot'],
  ['#2fa84f', 'grün'],
];

const koeniginPunktHTML = volk =>
  volk.qjahr ? `<i class="kq" style="background:${JAHRESFARBEN[volk.qjahr % 5][0]}"></i>` : '';

const koeniginHTML = volk => {
  if (!volk.qjahr) return 'Nicht erfasst';
  const [farbe, name] = JAHRESFARBEN[volk.qjahr % 5];
  const text = volk.qmark === 'Ja' ? 'gezeichnet ' : 'Jahresfarbe ';
  return `<span class="dot" style="background:${farbe}"></span>${esc(volk.qjahr)} (${text}${name})`;
};

/* Einträge */

/** Einträge mit gezählten Milben: Varroa immer, der Schieber nur, wenn gezählt wurde. */
const istZaehlung = e => e.type === 'varroa' || (e.type === 'schieber' && e.milben != null);

/** Anzahl oder Spanne wie „30–40“, umgerechnet mit `faktor`. */
const milbenSpanne = (e, faktor = 1) => spanneText(e.milben * faktor, (e.milbenbis ?? e.milben) * faktor);

const milbenText = e => {
  const zusatz = e.messart === GESCHAETZT ? ' (geschätzt)' : '';
  if (e.methode === 'Windel' || e.type === 'schieber') {
    return (e.tage ? milbenSpanne(e, 1 / e.tage) + ' Milben/Tag' : milbenSpanne(e) + ' Milben') + zusatz;
  }
  // 10 Bienen wiegen etwa 1 g
  return (e.gramm ? `ca. ${milbenSpanne(e, 10 / e.gramm)} % Befall` : milbenSpanne(e) + ' Milben') + zusatz;
};

const gezaehltText = e =>
  e.messart === GESCHAETZT ? `etwa ${milbenSpanne(e)} geschätzt` : `${milbenSpanne(e)} gezählt`;

const zaehlungText = e => {
  let probe = '';
  if (e.methode === 'Windel') {
    if (e.tage) probe = ` in ${zahlText(e.tage)} Tagen`;
  } else if (e.gramm) probe = ` in ${zahlText(e.gramm)} g Bienen`;
  return `${e.methode}, ${gezaehltText(e)}${probe}`;
};

const mitZusatz = (text, zusatz) => text + (zusatz ? ' ' + zusatz : '');

/** Je Art die Zeilen als [Beschriftung, Wert]. Leere Werte fallen in eintragZeilen weg. */
const ZEILEN = {
  durchsicht: e => [
    ['Gesehen', e.gesehen],
    ['Weiselzellen', e.wz],
    [
      '',
      [
        e.besetzt != null && zahlText(e.besetzt) + ' Waben besetzt',
        e.brut != null && zahlText(e.brut) + ' mit Brut',
      ].filter(Boolean),
    ],
    ['Besetzte Wabengassen', e.gassen != null && zahlText(e.gassen)],
    ['Volksstärke', e.staerke],
    ['Brutstatus', e.brutstatus],
    ['Futter', e.futter],
    ['', [e.sanft && 'Sanftmut ' + e.sanft, e.sitz && 'Wabensitz ' + e.sitz].filter(Boolean)],
    ['Erledigt', e.arbeit],
  ],
  varroa: e => [
    ['', milbenText(e)],
    ['', zaehlungText(e)],
  ],
  schieber: e => [
    ['', istZaehlung(e) && milbenText(e)],
    ['', istZaehlung(e) && e.tage && `${gezaehltText(e)} in ${zahlText(e.tage)} Tagen`],
  ],
  behandlung: e => [
    ['', [e.mittel, e.art, e.menge].filter(Boolean)],
    ['Wirkstoff', e.wirkstoff !== e.mittel && e.wirkstoff],
    ['Bis', datumText(e.bis)],
    ['Charge', e.charge],
    ['Wartezeit', e.warte != null && zahlText(e.warte) + ' Tage'],
  ],
  fuetterung: e => [['', mitZusatz(`${zahlText(e.fmenge)} ${e.einheit}`, e.futterart)]],
  ernte: e => [
    ['', mitZusatz(zahlText(e.kg) + ' kg', e.sorte)],
    ['Wassergehalt', e.wasser != null && zahlText(e.wasser) + ' %'],
  ],
  koenigin: e => [
    ['', e.ereignis],
    ['Schlupfjahr', e.jahr && String(e.jahr)],
    ['Herkunft', e.herkunft],
  ],
};

const eintragZeilen = e =>
  (ZEILEN[e.type]?.(e) || [])
    .filter(([, wert]) => wert && wert.length !== 0)
    .map(([name, wert]) => (name ? name + ': ' : '') + (Array.isArray(wert) ? wert.join(', ') : wert));

const fotoleisteHTML = e => {
  if (!e.photos?.length) return '';
  const bilder = e.photos.map(
    (id, i) =>
      `<button data-a="pic" data-id="${esc(e.id)}" data-i="${i}" aria-label="Foto ${i + 1} öffnen"><img loading="lazy" alt="" src="${fotoAdresse(id)}"></button>`,
  );
  return `<div class="pics">${bilder.join('')}</div>`;
};

/** Woher ein übernommener Eintrag stammt. Imkado-Einträge erkennt man an ihrer id. */
const herkunftText = e => (e.id.startsWith('imkado-') ? 'aus Imkado' : e.quelle || '');

const eintragHTML = (e, mitVolk) => `<li>${symbol(e.type)}<div>
    <h3>${esc(ARTEN[e.type]?.name || 'Eintrag')}</h3>
    <p class="mute small">${[mitVolk && eintragVolkName(e), eintragDatum(e), tagBekannt(e) && vorWann(e.date), herkunftText(e)].filter(Boolean).map(esc).join(', ')}</p>
    ${eintragZeilen(e).map(zeile => `<p>${esc(zeile)}</p>`).join('')}
    ${e.note ? `<p>${esc(e.note)}</p>` : ''}
    ${e.vermutung ? `<p class="vermutung"><b>Vermutung:</b> ${esc(e.vermutung)}</p>` : ''}
    ${fotoleisteHTML(e)}
    ${e.volk ? '' : `<button class="sec waehlen" data-a="edit" data-id="${esc(e.id)}">Volk wählen</button>`}
  </div><button class="ed" data-a="edit" data-id="${esc(e.id)}" aria-label="Eintrag bearbeiten">${symbol('edit')}</button></li>`;

const verlaufHTML = (eintraege, mitVolk) =>
  `<ul class="log">${eintraege.map(e => eintragHTML(e, mitVolk)).join('')}</ul>`;

/* Aufgaben */

const aufgabeHTML = (a, mitVolk) => {
  const ueberfaellig = !a.done && a.due < isoDatum();
  const angaben = [
    mitVolk ? esc(volkName(volkMit(a.volk))) : '',
    a.due ? `<span class="${ueberfaellig ? 'late' : ''}">${a.done ? datumText(a.due) : vorWann(a.due)}</span>` : '',
  ];
  return `<li class="${a.done ? 'done' : ''}">
    <button class="box ${a.done ? 'on' : ''}" data-a="tick" data-id="${esc(a.id)}" aria-pressed="${!!a.done}" aria-label="${esc(a.title)} erledigt">${a.done ? symbol('check') : ''}</button>
    <div><p>${esc(a.title)}</p><p class="small mute">${angaben.filter(Boolean).join(', ')}</p></div>
    <button class="ed" style="padding:0" data-a="etask" data-id="${esc(a.id)}" aria-label="Aufgabe bearbeiten">${symbol('edit')}</button>
  </li>`;
};

const aufgabenlisteHTML = (aufgaben, mitVolk = true) =>
  `<ul class="todo">${aufgaben.map(a => aufgabeHTML(a, mitVolk)).join('')}</ul>`;

/* Übersicht: Standorte mit Wabenkacheln */

const kachelHTML = (volk, offenesVolk) => {
  const durchsicht = eintraegeVon(volk.id).find(e => e.type === 'durchsicht');
  const faellig = faelligeAufgaben(volk.id).length;
  const untertitel = volk.name || volk.ort;
  const bild = volk.photo
    ? `<span class="ph"><img alt="" draggable="false" src="${fotoAdresse(volk.photo)}"></span>`
    : '';
  return `<div class="cell"><button class="${volk.photo ? 'pic' : ''}" data-a="go" data-h="volk-${esc(volk.id)}" data-id="${esc(volk.id)}" aria-current="${volk.id === offenesVolk}" aria-label="${esc(volkName(volk))}${faellig ? `, ${faellig} Aufgaben fällig` : ''}">
    ${bild}<strong>${esc(volk.nr)}${koeniginPunktHTML(volk)}</strong>${untertitel ? `<em>${esc(untertitel)}</em>` : ''}<small>${durchsicht ? eintragWann(durchsicht) : 'neu'}</small>
  </button>${faellig ? `<b>${faellig}</b>` : ''}</div>`;
};

const LEERE_KACHEL =
  '<div class="cell free blank" aria-hidden="true"><button tabindex="-1" disabled></button></div>';

/** Ordnet die Kacheln versetzt wie Waben an: abwechselnd drei und zwei je Reihe. */
const wabeHTML = kacheln => {
  const reihen = [];
  let i = 0;
  while (i < kacheln.length) {
    const breite = reihen.length % 2 ? 2 : 3;
    const reihe = kacheln.slice(i, i + breite);
    while (reihe.length < breite) reihe.push(LEERE_KACHEL);
    reihen.push(`<div>${reihe.join('')}</div>`);
    i += breite;
  }
  return `<div class="comb">${reihen.join('')}</div>`;
};

const standortKnopfHTML = (ort, voelker) => {
  const hier = voelker.filter(v => standortVon(v) === ort.id);
  const faellig = hier.reduce((anzahl, v) => anzahl + faelligeAufgaben(v.id).length, 0);
  return `<button data-a="site" data-s="${esc(ort.id)}" aria-pressed="${ort.id === ui.standort}">${esc(ort.name)} <i>${hier.length}</i>${faellig ? `<b>${faellig}</b>` : ''}</button>`;
};

/** Letzte Schieber-Kontrolle aller Völker an einem Standort, untereinander. */
const schieberHTML = voelker => {
  const zeilen = voelker.map(volk => {
    const letzte = eintraegeVon(volk.id).find(e => e.type === 'schieber');
    if (!letzte) return '';
    const text = [istZaehlung(letzte) ? milbenText(letzte) : '', letzte.note].filter(Boolean).join(', ');
    return `<li><p><strong>${esc(volkMitPlatz(volk))}</strong> <span class="mute small">${eintragWann(letzte)}</span></p><p>${esc(text)}</p></li>`;
  });
  return zeilen.some(Boolean) ? `<h3>Schieber zuletzt</h3><ul class="schieber">${zeilen.join('')}</ul>` : '';
};

/** Eine Zeile zum Stand am Standort: Anzahl, letzte Durchsicht, fällige Aufgaben. */
const standortStandHTML = voelker => {
  if (!voelker.length) return '';
  const durchsichten = voelker.flatMap(v => eintraegeVon(v.id).filter(e => e.type === 'durchsicht'));
  const letzte = durchsichten.sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const faellig = voelker.reduce((zahl, v) => zahl + faelligeAufgaben(v.id).length, 0);
  const teile = [
    voelker.length === 1 ? '1 Volk' : `${voelker.length} Völker`,
    letzte ? `letzte Durchsicht ${eintragWann(letzte)}` : 'noch keine Durchsicht',
    faellig ? `${faellig} ${faellig === 1 ? 'Aufgabe' : 'Aufgaben'} fällig` : '',
  ];
  return `<p class="mute small">${teile.filter(Boolean).join(', ')}</p>`;
};

const ERSTER_STANDORT = `<section>
    <h2>Wo stehen deine Bienen?</h2>
    <p>Lege zuerst einen Standort an. Darin bekommt jedes Volk seine Kachel.</p>
    <button class="pri" data-a="news">Ersten Standort anlegen</button>
  </section>`;

const standortHTML = (orte, voelker, offenesVolk) => {
  const ort = orte.find(o => o.id === ui.standort);
  const hier = voelker.filter(v => standortVon(v) === ui.standort);
  const echterStandort = !!ui.standort; // '' ist die Sammelstelle „Ohne Standort“

  const kacheln = hier.map(v => kachelHTML(v, offenesVolk));
  if (echterStandort && voelker.length < MAX_VOELKER) {
    kacheln.push('<div class="cell free"><button data-a="newv">+ Volk</button></div>');
  }
  return `<section>
    <div class="chips" id="sites" role="group" aria-label="Standorte">${orte.map(o => standortKnopfHTML(o, voelker)).join('')}<button class="plus" data-a="news" data-s="+">+ Standort</button></div>
    <div class="head"><div><h2>${esc(ort.name)}</h2>${standortStandHTML(hier)}</div>${echterStandort ? '<button class="sec" data-a="eds">Bearbeiten</button>' : ''}</div>
    ${ort.note ? `<p class="mute">${esc(ort.note)}</p>` : ''}
    ${echterStandort ? '' : '<p class="empty">Diese Völker gehören noch zu keinem Standort. Tippe auf „+ Standort“, dann kannst du sie gleich übernehmen.</p>'}
    ${wabeHTML(kacheln)}
    ${hier.length && daten.sites.length > 1 ? '<p class="mute small tipp">Kachel gedrückt halten und oben auf einen Standort ziehen, um das Volk zu verschieben.</p>' : ''}
    <div class="reihe">
      ${echterStandort && hier.length ? `<button class="pri" data-a="schieber">${symbol('schieber')}Schieber eintragen</button>` : ''}
      ${echterStandort && voelker.length > hier.length ? '<button class="sec" data-a="hol">Volk hierher holen</button>' : ''}
      ${echterStandort && hier.length ? '<button class="sec" data-a="add" data-t="schieber">Schieberfoto nachtragen</button>' : ''}
    </div>
    ${schieberHTML(hier)}
  </section>`;
};

export function uebersichtHTML(offenesVolk) {
  const voelker = aktiveVoelker();
  const orte = standorte();
  if (voelker.some(v => !standortVon(v))) orte.push({ id: '', name: 'Ohne Standort' });
  if (!orte.some(o => o.id === ui.standort)) ui.standort = orte[0]?.id ?? null;

  const ohneVolk = eintraegeOhneVolk().length;
  const naechste = offeneAufgaben().slice(0, 4);
  const aufgeloeste = aufgeloesteVoelker().map(
    v => `<button data-a="go" data-h="volk-${esc(v.id)}">${esc(volkName(v))}</button>`,
  );
  return `${orte.length ? standortHTML(orte, voelker, offenesVolk) : ERSTER_STANDORT}
    ${ohneVolk ? `<div class="back"><p>${ohneVolk === 1 ? '1 Eintrag' : ohneVolk + ' Einträge'} noch ohne Volk</p><button class="pri" data-a="go" data-h="offen">Zuordnen</button></div>` : ''}
    ${naechste.length ? `<section ${ABSTAND}><h2>Als Nächstes</h2>${aufgabenlisteHTML(naechste)}</section>` : ''}
    ${aufgeloeste.length ? `<section ${ABSTAND}><h2>Aufgelöste Völker</h2><div class="chips">${aufgeloeste.join('')}</div></section>` : ''}
    ${driveHinweisHTML()}
    ${sicherungHinweisHTML()}`;
}

/** Nachträge, denen noch ein Volk fehlt. */
export function ohneVolkHTML() {
  const offene = eintraegeOhneVolk();
  if (!offene.length) return '<section><h2>Noch ohne Volk</h2><p class="empty">Alles ist einem Volk zugeordnet.</p></section>';
  return `<section><h2>Noch ohne Volk</h2>
    <p class="mute">Tippe beim Eintrag auf „Volk wählen“. Dort kannst du auch Datum und Angaben ergänzen. Aufgelöste Völker stehen mit zur Auswahl.</p>
    ${verlaufHTML(offene, true)}</section>`;
}

/** Rechte Seite der Übersicht am PC, auf dem iPhone unter den Kacheln. */
export function letzteEintraegeHTML() {
  const eintraege = eintraegeVon().slice(0, 15);
  if (eintraege.length) return `<section><h2>Letzte Einträge</h2>${verlaufHTML(eintraege, true)}</section>`;
  if (aktiveVoelker().length && daten.sites.length) {
    return `<section><p class="empty">Tippe auf ein Volk, um den ersten Eintrag zu machen.</p></section>`;
  }
  return '';
}

/* Ein Volk */

/** Verknüpfte Völker: woher es stammt und welche Ableger oder Schwärme daraus wurden. */
const verwandtschaftHTML = volk => {
  const knopf = v => `<button data-a="go" data-h="volk-${esc(v.id)}">${esc(volkName(v))}</button>`;
  const eltern = (volk.eltern || []).map(volkMit).filter(Boolean);
  const kinder = daten.colonies.filter(v => v.eltern?.includes(volk.id));
  const zeile = (name, liste) => (liste.length ? `<p><span>${name}</span>${liste.map(knopf).join('')}</p>` : '');
  const inhalt = zeile('Stammt ab von', eltern) + zeile('Daraus gebildet', kinder);
  return inhalt ? `<div class="stamm">${inhalt}</div>` : '';
};

const VORSCHAU_FOTOS = 6;

/** Alle Fotos eines Volks, neueste zuerst. Der Rest steht im Verlauf unter „Mit Fotos“. */
const volkFotosHTML = (volk, eintraege) => {
  const fotos = eintraege.flatMap(e => (e.photos || []).map((id, i) => ({ e, id, i })));
  if (volk.weg && !fotos.length) return '';
  const bilder = fotos.slice(0, VORSCHAU_FOTOS).map(
    ({ e, id, i }) =>
      `<button data-a="pic" data-id="${esc(e.id)}" data-i="${i}" aria-label="${esc(ARTEN[e.type]?.name)} vom ${eintragDatum(e)} öffnen"><img loading="lazy" alt="" src="${fotoAdresse(id)}"><span>${tagBekannt(e) ? datumText(e.date).replace(/ \d{4}$/, '') : eintragWann(e)}</span></button>`,
  );
  return `<section ${ABSTAND}>
    <div class="head"><h2>Fotos</h2>${volk.weg ? '' : `<button class="sec" data-a="volkfoto" data-v="${esc(volk.id)}">Foto aufnehmen</button>`}</div>
    ${bilder.length ? `<div class="galerie">${bilder.join('')}</div>` : '<p class="mute">Noch keine Fotos von diesem Volk.</p>'}
    ${fotos.length > VORSCHAU_FOTOS ? `<button class="sec" data-a="filt" data-k="fotos">Alle ${fotos.length} Fotos im Verlauf zeigen</button>` : ''}
  </section>`;
};

const steckbriefHTML = (volk, eintraege) => {
  const jahr = isoDatum().slice(0, 4);
  const diesesJahr = eintraege.filter(e => String(e.date).startsWith(jahr));
  const durchsicht = eintraege.find(e => e.type === 'durchsicht');
  const varroa = eintraege.find(istZaehlung);
  const angaben = [
    standortName(volk.site),
    volk.ort,
    volk.beute,
    volk.seit ? 'seit ' + datumText(volk.seit) : '',
    volk.weg ? 'aufgelöst am ' + datumText(volk.weg) : '',
  ];
  return `<div class="volk">
    <div class="head">
      <div class="vh">${volk.photo ? `<img alt="" src="${fotoAdresse(volk.photo)}">` : ''}<div>
        <h2>${esc(volkName(volk))}</h2>
        <p class="mute">${angaben.filter(Boolean).map(esc).join(', ')}</p>
      </div></div>
      <button data-a="editv" data-id="${esc(volk.id)}">Bearbeiten</button>
    </div>
    <dl>
      <div><dt>Königin</dt><dd>${koeniginHTML(volk)}</dd></div>
      <div><dt>Letzte Durchsicht</dt><dd>${durchsicht ? eintragWann(durchsicht) : 'Noch keine'}</dd></div>
      <div><dt>Letzte Milbenzählung</dt><dd>${varroa ? esc(milbenText(varroa)) : 'Noch keine'}</dd></div>
      <div><dt>Ernte ${jahr}</dt><dd>${zahlText(summe(diesesJahr, 'ernte', 'kg'))} kg</dd></div>
    </dl>
    ${verwandtschaftHTML(volk)}
    ${volk.note ? `<p class="bemerkung">${esc(volk.note)}</p>` : ''}
  </div>`;
};

const schnellwahlHTML = volk => {
  const id = esc(volk.id);
  const arten = Object.entries(ARTEN).map(
    ([art, { name }]) => `<button data-a="add" data-t="${art}" data-v="${id}">${symbol(art)}${name}</button>`,
  );
  return `<div class="quick">${arten.join('')}<button data-a="addt" data-v="${id}">${symbol('tasks')}Aufgabe</button></div>`;
};

const volkVerlaufHTML = eintraege => {
  if (!eintraege.length) return '<p class="empty">Noch kein Eintrag. Starte oben mit einer Durchsicht.</p>';

  const auswahl = [
    ['alle', 'Alle'],
    ...Object.entries(ARTEN)
      .filter(([art]) => eintraege.some(e => e.type === art))
      .map(([art, { name }]) => [art, name]),
  ];
  if (eintraege.some(e => e.photos?.length)) auswahl.push(['fotos', 'Mit Fotos']);

  const passende = eintraege.filter(e => {
    if (ui.filter === 'alle') return true;
    return ui.filter === 'fotos' ? e.photos?.length : e.type === ui.filter;
  });
  const knoepfe = auswahl.map(
    ([key, name]) => `<button data-a="filt" data-k="${key}" aria-pressed="${key === ui.filter}">${name}</button>`,
  );
  return `<div class="chips scroll">${knoepfe.join('')}</div>
    ${verlaufHTML(passende.slice(0, ui.verlaufLaenge))}
    ${passende.length > ui.verlaufLaenge ? '<button class="sec" data-a="more">Ältere Einträge zeigen</button>' : ''}`;
};

/** Setzt den Filter zurück, wenn es dafür keinen Eintrag (mehr) gibt. */
const filterPruefen = eintraege => {
  const passt =
    ui.filter === 'fotos'
      ? eintraege.some(e => e.photos?.length)
      : ARTEN[ui.filter] && eintraege.some(e => e.type === ui.filter);
  if (!passt) ui.filter = 'alle';
};

export function volkHTML(id) {
  const volk = volkMit(id);
  if (!volk) return `<section><p class="empty">Dieses Volk gibt es nicht mehr.</p></section>`;
  const eintraege = eintraegeVon(id);
  const aufgaben = offeneAufgaben(id);
  filterPruefen(eintraege);
  const kurve = milbenkurveHTML(eintraege);
  return `<section>${steckbriefHTML(volk, eintraege)}${volk.weg ? '' : schnellwahlHTML(volk)}</section>
    ${aufgaben.length ? `<section ${ABSTAND}><h2>Offene Aufgaben</h2>${aufgabenlisteHTML(aufgaben, false)}</section>` : ''}
    ${volkFotosHTML(volk, eintraege)}
    ${kurve ? `<section ${ABSTAND}><h2>Milben pro Tag</h2>${kurve}</section>` : ''}
    <section ${ABSTAND}><h2>Verlauf</h2>${volkVerlaufHTML(eintraege)}</section>`;
}

/* Jahr */

const futterText = eintraege =>
  ['kg', 'l']
    .map(einheit => [summe(eintraege, 'fuetterung', 'fmenge', einheit), einheit])
    .filter(([menge]) => menge)
    .map(([menge, einheit]) => zahlText(menge) + ' ' + einheit)
    .join(' + ') || '0 kg';

const anzahl = (eintraege, art) => eintraege.filter(e => e.type === art).length;

const volkImJahrHTML = (volk, eintraege, meisteErnte) => {
  const eigene = eintraege.filter(e => e.volk === volk.id);
  const ernte = summe(eigene, 'ernte', 'kg');
  const varroa = eigene.find(istZaehlung);
  return `<li>
    <div class="row"><h3>${esc(volkName(volk))}</h3><b>${zahlText(ernte)} kg</b></div>
    <div class="bar"><i style="width:${(ernte / meisteErnte) * 100}%"></i></div>
    <p class="small mute">Futter ${futterText(eigene)}, Durchsichten ${anzahl(eigene, 'durchsicht')}, Behandlungen ${anzahl(eigene, 'behandlung')}${varroa ? ', zuletzt ' + esc(milbenText(varroa)) : ''}</p>
  </li>`;
};

export function jahrHTML() {
  const mitEintraegen = daten.entries.map(e => +String(e.date).slice(0, 4));
  const jahre = [...new Set([new Date().getFullYear(), ...mitEintraegen])].filter(Boolean).sort((a, b) => b - a);
  if (!jahre.includes(ui.jahr)) ui.jahr = jahre[0];

  const eintraege = eintraegeVon().filter(e => +String(e.date).slice(0, 4) === ui.jahr);
  const voelker = voelkerIm(eintraege);
  const ernteVon = v => summe(eintraege.filter(e => e.volk === v.id), 'ernte', 'kg');
  const meisteErnte = Math.max(1, ...voelker.map(ernteVon));

  const jahreswahl = jahre.map(
    j => `<button data-a="year" data-y="${j}" aria-pressed="${j === ui.jahr}">${j}</button>`,
  );
  const liste = voelker.length
    ? `<ul class="yr">${voelker.map(v => volkImJahrHTML(v, eintraege, meisteErnte)).join('')}</ul>`
    : '<p class="empty">Sobald du Völker und Einträge hast, siehst du hier Ernte, Futter und Behandlungen pro Volk.</p>';
  const tabellen = `<section ${ABSTAND}><h2>Tabellen für Excel</h2><div class="chips"><button data-a="csv">Alle Einträge ${ui.jahr}</button><button data-a="csvb">Behandlungen ${ui.jahr}</button></div></section>`;

  return `<section>
      <div class="head"><h2>Jahr ${ui.jahr}</h2><div class="chips">${jahre.length > 1 ? jahreswahl.join('') : ''}</div></div>
      <div class="sum">
        <div><b>${zahlText(summe(eintraege, 'ernte', 'kg'))} kg</b>Honig</div>
        <div><b>${futterText(eintraege)}</b>Futter</div>
        <div><b>${anzahl(eintraege, 'durchsicht')}</b>Durchsichten</div>
        <div><b>${anzahl(eintraege, 'behandlung')}</b>Behandlungen</div>
      </div>
      ${liste}
    </section>
    ${sicherungHinweisHTML()}
    ${daten.entries.length ? tabellen : ''}`;
}

/* Aufgaben */

export function aufgabenHTML() {
  const offene = offeneAufgaben();
  const erledigte = daten.tasks
    .filter(a => a.done)
    .sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0))
    .slice(0, 30);
  const umschalter = `<button class="sec" data-a="done" aria-expanded="${ui.erledigteZeigen}">${ui.erledigteZeigen ? 'Erledigte ausblenden' : 'Erledigte zeigen'}</button>`;
  return `<section>
    <div class="head"><h2>Aufgaben</h2><button class="pri" data-a="addt">Neue Aufgabe</button></div>
    ${offene.length ? aufgabenlisteHTML(offene) : '<p class="empty">Nichts offen. Aufgaben legst du hier an oder direkt beim Speichern eines Eintrags.</p>'}
    ${erledigte.length ? umschalter + (ui.erledigteZeigen ? aufgabenlisteHTML(erledigte) : '') : ''}
  </section>`;
}

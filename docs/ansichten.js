/* Ansichten als HTML. Knöpfe tragen data-a mit dem Namen der Aktion aus app.js. */

import { driveHinweisHTML } from './drivefenster.js';
import { ARTEN, GESCHAETZT } from './felder.js';
import { fotoAdresse } from './fotos.js';
import { datumText, esc, isoDatum, terminText, vorWann, zahlText } from './helfer.js';
import { milbenkurveHTML, spanneText } from './milbenkurve.js';
import { sicherungHinweisHTML } from './sicherungsfenster.js';
import { symbol } from './symbole.js';
import {
  MAX_VOELKER,
  aktiveVoelker,
  artVon,
  aufgeloesteVoelker,
  daten,
  eintraegeOhneVolk,
  eintraegeVon,
  eintragDatum,
  eintragVolkName,
  eintragWann,
  endeText,
  faelligeAufgaben,
  offeneAufgaben,
  plaetze,
  standortName,
  standortVon,
  standorte,
  summe,
  tagBekannt,
  ui,
  volkBeginn,
  volkMit,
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
    ['', e.aktion],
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
    a.due ? `<span class="${ueberfaellig ? 'late' : ''}">${a.done ? datumText(a.due) : `${terminText(a.due)} (${vorWann(a.due)})`}</span>` : '',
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

const kachelHTML = (volk, offenesVolk, platz) => {
  const durchsicht = eintraegeVon(volk.id).find(e => e.type === 'durchsicht');
  const faellig = faelligeAufgaben(volk.id).length;
  const untertitel = volk.name || artVon(volk) || volk.ort;
  const bild = volk.photo
    ? `<span class="ph"><img alt="" draggable="false" src="${fotoAdresse(volk.photo)}"></span>`
    : '';
  return `<div class="cell" data-slot="${platz}"><button class="${volk.photo ? 'pic' : ''}" data-a="go" data-h="volk-${esc(volk.id)}" data-id="${esc(volk.id)}" aria-current="${volk.id === offenesVolk}" aria-label="${esc(volkName(volk))}${faellig ? `, ${faellig} Aufgaben fällig` : ''}">
    ${bild}<strong>${esc(volk.nr)}${koeniginPunktHTML(volk)}</strong>${untertitel ? `<em>${esc(untertitel)}</em>` : ''}<small>${durchsicht ? eintragWann(durchsicht) : 'neu'}</small>
  </button>${faellig ? `<b>${faellig}</b>` : ''}</div>`;
};

const leereKachel = platz =>
  `<div class="cell free blank" data-slot="${platz}" aria-hidden="true"><button tabindex="-1" disabled></button></div>`;

/**
 * Ordnet die Kacheln versetzt wie Waben an: abwechselnd drei und zwei je Reihe.
 * Die letzte Reihe ist leer und erscheint nur beim Ziehen, als zusätzlicher Platz.
 */
const wabeHTML = kacheln => {
  const reihen = [];
  let i = 0;
  for (let extra = false; !extra; ) {
    extra = i >= kacheln.length;
    const breite = reihen.length % 2 ? 2 : 3;
    const reihe = Array.from({ length: breite }, (_, n) => kacheln[i + n] || leereKachel(i + n));
    reihen.push(`<div${extra ? ' class="extra"' : ''}>${reihe.join('')}</div>`);
    i += breite;
  }
  return `<div class="comb">${reihen.join('')}</div>`;
};

const standortKnopfHTML = (ort, voelker) => {
  const hier = voelker.filter(v => standortVon(v) === ort.id);
  const faellig = hier.reduce((anzahl, v) => anzahl + faelligeAufgaben(v.id).length, 0);
  return `<button data-a="site" data-s="${esc(ort.id)}" aria-pressed="${ort.id === ui.standort}">${esc(ort.name)} <i>${hier.length}</i>${faellig ? `<b>${faellig}</b>` : ''}</button>`;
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

/** Die zwei Wege, auf denen fast alles eingetragen wird. */
const HAUPTFELDER = `<div class="haupt">
    <button data-a="durchsicht">${symbol('durchsicht')}Durchsicht</button>
    <button data-a="schieber">${symbol('schieber')}Gemülldiagnose</button>
  </div>`;

const standortHTML = (orte, voelker, offenesVolk) => {
  const ort = orte.find(o => o.id === ui.standort);
  const hier = voelker.filter(v => standortVon(v) === ui.standort);
  const echterStandort = !!ui.standort; // '' ist die Sammelstelle „Ohne Standort“

  const kacheln = Array.from(plaetze(hier), (v, i) => (v ? kachelHTML(v, offenesVolk, i) : leereKachel(i)));
  if (echterStandort && voelker.length < MAX_VOELKER) {
    kacheln.push(`<div class="cell free" data-slot="${kacheln.length}"><button data-a="newv">+ Volk</button></div>`);
  }
  return `<section>
    <div class="chips" id="sites" role="group" aria-label="Standorte">${orte.map(o => standortKnopfHTML(o, voelker)).join('')}<button class="plus" data-a="news" data-s="+">+ Standort</button></div>
    <div class="head"><div><h2>${esc(ort.name)}</h2>${standortStandHTML(hier)}</div>${echterStandort ? '<button class="sec" data-a="eds">Bearbeiten</button>' : ''}</div>
    ${ort.note ? `<p class="mute">${esc(ort.note)}</p>` : ''}
    ${echterStandort ? '' : '<p class="empty">Diese Völker gehören noch zu keinem Standort. Tippe auf „+ Standort“, dann kannst du sie gleich übernehmen.</p>'}
    ${wabeHTML(kacheln)}
    ${hier.length ? `<p class="mute small tipp">Kachel gedrückt halten und auf einen anderen Platz${daten.sites.length > 1 ? ' oder oben auf einen Standort' : ''} ziehen.</p>` : ''}
    ${echterStandort && hier.length ? HAUPTFELDER : ''}
    ${echterStandort && !hier.length && voelker.length ? '<p class="empty">Hier steht gerade kein Volk. Ziehe eine Kachel auf diesen Standort oder hole Völker über „Bearbeiten“.</p>' : ''}
  </section>`;
};

export function uebersichtHTML(offenesVolk) {
  const voelker = aktiveVoelker();
  const orte = standorte();
  if (voelker.some(v => !standortVon(v))) orte.push({ id: '', name: 'Ohne Standort' });
  if (!orte.some(o => o.id === ui.standort)) ui.standort = orte[0]?.id ?? null;

  return `${orte.length ? standortHTML(orte, voelker, offenesVolk) : ERSTER_STANDORT}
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

const LETZTE = 4;

/** Rechte Seite der Übersicht am PC, auf dem iPhone unter den Kacheln. */
export function letzteEintraegeHTML() {
  const eintraege = eintraegeVon().slice(0, LETZTE);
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
    artVon(volk),
    standortName(volk.site),
    volk.ort,
    volk.beute,
    volk.seit ? 'seit ' + datumText(volk.seit) : '',
    volk.weg ? endeText(volk) : '',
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

/** Tage statt Einträge: Wer drei Völker an einem Tag prüft, war einmal draußen. */
const anTagen = eintraege => {
  const tage = new Set(eintraege.filter(tagBekannt).map(e => e.date)).size;
  return tage ? `an ${tage} ${tage === 1 ? 'Tag' : 'Tagen'}` : '';
};

const volksnummern = voelker => voelker.map(v => 'Volk ' + v.nr).join(', ');

/** Grobe Übersicht über ein Jahr, alle Völker zusammen. */
export function jahrHTML() {
  const mitEintraegen = daten.entries.map(e => +String(e.date).slice(0, 4));
  const jahre = [...new Set([new Date().getFullYear(), ...mitEintraegen])].filter(Boolean).sort((a, b) => b - a);
  if (!jahre.includes(ui.jahr)) ui.jahr = jahre[0];

  const eintraege = eintraegeVon().filter(e => +String(e.date).slice(0, 4) === ui.jahr);
  const von = art => eintraege.filter(e => e.type === art);
  // Nur eingesetzte Schieber sind noch keine Diagnose.
  const diagnosen = von('schieber').filter(e => !e.aktion || e.milben != null);
  const mittel = [...new Set(von('behandlung').map(e => e.mittel))].join(', ');
  const verloren = aufgeloesteVoelker().filter(v => +v.weg.slice(0, 4) === ui.jahr);
  const zeilen = [
    ['Durchsichten', von('durchsicht').length, anTagen(von('durchsicht'))],
    ['Gemülldiagnosen', diagnosen.length, anTagen(diagnosen)],
    ['Behandlungen', von('behandlung').length, mittel],
    ['Futter', futterText(eintraege), anTagen(von('fuetterung'))],
    ['Nicht mehr da', verloren.length, volksnummern(verloren)],
  ];
  const jahreswahl = jahre.map(
    j => `<button data-a="year" data-y="${j}" aria-pressed="${j === ui.jahr}">${j}</button>`,
  );
  const tabellen = `<section ${ABSTAND}><h2>Tabellen für Excel</h2><div class="chips"><button data-a="csv">Alle Einträge ${ui.jahr}</button><button data-a="csvb">Behandlungen ${ui.jahr}</button></div></section>`;

  return `<section>
      <h2>Jahr</h2>
      <div class="chips" role="group" aria-label="Jahr wählen">${jahreswahl.join('')}</div>
      <p class="honig"><b>${zahlText(summe(eintraege, 'ernte', 'kg'))} kg</b>Honig ${ui.jahr}</p>
      <dl class="bilanz">${zeilen.map(([name, wert, zusatz]) => `<div><dt>${name}${zusatz ? `<small>${esc(zusatz)}</small>` : ''}</dt><dd>${wert}</dd></div>`).join('')}</dl>
    </section>
    ${daten.entries.length ? tabellen : ''}`;
}

/* Völkerübersicht: alle Völker, die es je gab */

const aufzaehlung = voelker =>
  voelker.length > 1
    ? `Volk ${voelker.slice(0, -1).map(v => v.nr).join(', ')} und ${voelker.at(-1).nr}`
    : 'Volk ' + voelker[0].nr;

/** Woher ein Volk kommt und was daraus wurde, in kurzen Zeilen. */
const lebenslauf = volk => {
  const eltern = (volk.eltern || []).map(volkMit).filter(Boolean);
  const kinder = daten.colonies.filter(v => v.eltern?.includes(volk.id));
  const schwaerme = kinder.filter(v => v.art === 'Schwarm');
  const ableger = kinder.filter(v => v.art !== 'Schwarm');
  const beginn = volkBeginn(volk);
  let seit = '';
  if (volk.seit) seit = 'Seit ' + datumText(volk.seit);
  else if (beginn) seit = 'Erster Eintrag ' + datumText(beginn);
  return [
    artVon(volk) !== volk.art && `${beginn.slice(0, 4)} als Ableger gestartet`,
    eltern.length && 'Stammt aus ' + aufzaehlung(eltern),
    seit,
    volk.qjahr && 'Königin ' + volk.qjahr,
    schwaerme.length && 'Geschwärmt, daraus ' + aufzaehlung(schwaerme),
    ableger.length && 'Ableger daraus: ' + aufzaehlung(ableger),
  ].filter(Boolean);
};

const bestandZeileHTML = volk => {
  const stand = volk.weg ? endeText(volk) : standortName(volk.site) || 'Ohne Standort';
  return `<li><button data-a="go" data-h="volk-${esc(volk.id)}" aria-label="${esc(volkName(volk))} öffnen">
    <i class="nr ${volk.weg ? 'weg' : ''}">${esc(volk.nr)}</i>
    <span><b>${esc([artVon(volk) || 'Volk', volk.name].filter(Boolean).join(' · '))}</b><em class="${volk.weg ? 'ende' : ''}">${esc(stand)}</em>${lebenslauf(volk).map(zeile => `<small>${esc(zeile)}</small>`).join('')}</span>
  </button></li>`;
};

export function bestandHTML() {
  const da = aktiveVoelker();
  const weg = aufgeloesteVoelker();
  const ohneVolk = eintraegeOhneVolk().length;
  const liste = voelker => `<ul class="bestand">${voelker.map(bestandZeileHTML).join('')}</ul>`;
  return `<section>
      <h2>Völkerübersicht</h2>
      <p class="mute">${da.length + weg.length} Völker bisher, davon ${da.length} aktuell.</p>
      ${da.length ? liste(da) : '<p class="empty">Gerade hast du kein Volk. Auf der Startseite legst du eins an.</p>'}
    </section>
    ${weg.length ? `<section ${ABSTAND}><h2>Nicht mehr da</h2>${liste(weg)}</section>` : ''}
    <section ${ABSTAND}><h2>Nachträge</h2>
      ${ohneVolk ? `<div class="head"><p>${ohneVolk === 1 ? '1 Eintrag' : ohneVolk + ' Einträge'} noch ohne Volk</p><button class="pri" data-a="go" data-h="offen">Zuordnen</button></div>` : ''}
      <div class="reihe"><button class="sec" data-a="add" data-t="schieber">Schieberfoto nachtragen</button></div>
    </section>`;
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

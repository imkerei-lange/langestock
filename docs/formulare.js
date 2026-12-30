/* Die einzelnen Formulare: Eintrag, Volk, Standort, Aufgabe */

import { fehlerText, fotosAufraeumen, loeschen, meldung, speichern } from './aendern.js';
import { ARTEN, DATUM_FELD, EINGESETZT, ENDE_FELDER, VOLK_FELDER, feld } from './felder.js';
import { formular, formularFehler, formularOeffnen, formularSchliessen, formularWechseln } from './formular.js';
import { esc, isoDatum, plusTage } from './helfer.js';
import { neueId } from './speicher.js';
import { aktuelleAnsicht, zeichnenBald } from './zeichnen.js';
import {
  MAX_VOELKER,
  aktiveVoelker,
  amStandort,
  aufgeloesteVoelker,
  daten,
  eintraegeVon,
  naechsteNummer,
  plaetze,
  standortName,
  standortVon,
  standorte,
  ui,
  volkMit,
  volkName,
  waehleStandort,
} from './zustand.js';

/** Zahlen mit Komma, so wie sie im Formular stehen. */
const fuerEingabe = dokument =>
  Object.fromEntries(
    Object.entries(dokument).map(([key, wert]) => [
      key,
      typeof wert === 'number' ? String(wert).replace('.', ',') : wert,
    ]),
  );

const schlupfjahrFehler = jahr => {
  if (!jahr) return;
  if (jahr < 2000 || jahr > new Date().getFullYear() + 1 || jahr % 1) {
    return 'Das Schlupfjahr bitte vierstellig eingeben, z. B. 2026.';
  }
};

/** Löschen mit „Rückgängig“, für Einträge, Aufgaben und Standorte. */
const einfachLoeschen = (sammlung, dokument) => async schliessen => {
  await loeschen(sammlung, dokument.id);
  schliessen();
  meldung('Gelöscht', () => speichern(sammlung, dokument), () => fotosAufraeumen(dokument.photos));
};

/* Eintrag */

/** Überträgt ein Ereignis der Königin in die Angaben des Volks. */
const koeniginUebernehmen = (volk, { ereignis, jahr, herkunft }) => {
  if (ereignis === 'Verloren') return { ...volk, qjahr: null, qmark: null, qher: null };
  if (ereignis === 'Gezeichnet') {
    return { ...volk, qjahr: jahr || volk.qjahr, qher: herkunft || volk.qher, qmark: 'Ja' };
  }
  return { ...volk, qjahr: jahr || null, qher: herkunft || null, qmark: 'Nein' };
};

/** Auswahl „Nachkontrolle“: legt eine Aufgabe an, die nach so vielen Tagen fällig ist. */
const KONTROLLE = { 'In 3 Tagen': 3, 'In 1 Woche': 7, 'In 2 Wochen': 14, 'In 4 Wochen': 28 };
const kontrollFeld = feld('kontrolle', 'An Nachkontrolle erinnern', 'one', Object.keys(KONTROLLE));
const KONTROLL_TITEL = {
  behandlung: 'Behandlung kontrollieren, Milben zählen',
  schieber: 'Gemüll kontrollieren',
  varroa: 'Milben zählen',
};

const kontrolleAnlegen = (id, title, volk, date, wann) =>
  speichern('tasks', { id, title, due: plusTage(date, KONTROLLE[wann]), volk, done: false, at: Date.now() });

const OHNE_VOLK = 'Noch offen';

/** Eintrag anlegen oder bearbeiten. Ohne `volkId` ist es ein Nachtrag, das Volk wählt man im Formular. */
export function eintragFormular(art, volkId = null, alt = null) {
  const { name, felder, pflicht } = ARTEN[art];
  const nachtrag = alt || !volkId; // dann lassen sich Volk und Genauigkeit des Datums ändern
  const alleVoelker = verwandteZurAuswahl();
  const volkFeld = feld('fuervolk', 'Volk', 'one', [OHNE_VOLK, ...alleVoelker.map(([v]) => v)]);
  const bisher = alleVoelker.find(([, v]) => v === volkId)?.[0] || OHNE_VOLK;
  const id = alt?.id || neueId();
  const naechsteAufgabe = [
    ...(KONTROLL_TITEL[art] ? [kontrollFeld] : []),
    feld('ntitle', 'Nächste Aufgabe für dieses Volk', 'text'),
    feld('ndue', 'Fällig am', 'date'),
  ];
  formularOeffnen({
    key: `e-${art}-${volkId}`,
    art,
    titel: name,
    untertitel: volkId ? volkName(volkMit(volkId)) : 'Noch keinem Volk zugeordnet',
    alt,
    loeschText: 'Löschen',
    pflicht,
    mitFotos: true,
    werte: { ...(alt ? fuerEingabe(alt) : {}), ...(nachtrag ? { fuervolk: bisher } : {}) },
    fotoIds: alt?.photos,
    felder: [
      ...(nachtrag ? [volkFeld] : []),
      feld('date', alt ? 'Datum' : 'Datum (leer = heute)', 'date'),
      ...(nachtrag ? [DATUM_FELD] : []),
      ...felder,
      feld('note', 'Notiz', 'area'),
      ...(alt ? [] : naechsteAufgabe),
    ],
    pruefen(o) {
      const fehler = art === 'koenigin' && schlupfjahrFehler(o.jahr);
      if (fehler) return fehler;
      if (o.milbenbis != null && !(o.milbenbis >= o.milben)) {
        return '„Geschätzt bis höchstens“ muss mindestens so hoch sein wie „Milben gezählt“.';
      }
      if (o.ndue && !o.ntitle) return 'Bitte noch eintragen, was bis dahin zu tun ist.';
      if (art === 'schieber' && o.milben == null && !o.aktion && !o.note && !o.vermutung && !formular.fotos.length) {
        return 'Trag die gezählten Milben oder eine Notiz ein oder füge ein Foto hinzu.';
      }
      if (art === 'notiz' && !o.note && !formular.fotos.length) {
        return 'Schreib eine Notiz oder füge ein Foto hinzu.';
      }
    },
    async sichern({ ntitle, ndue, kontrolle, fuervolk, ...eintrag }, photos) {
      const volk = nachtrag ? alleVoelker.find(([v]) => v === fuervolk)?.[1] || null : volkId;
      const date = eintrag.date || alt?.date || isoDatum();
      await speichern('entries', {
        id,
        ...eintrag,
        type: art,
        volk,
        quelle: alt?.quelle,
        photos,
        date,
        at: alt?.at || Date.now(),
      });
      if (kontrolle) await kontrolleAnlegen(id + '-k', KONTROLL_TITEL[art], volk, date, kontrolle);
      if (ntitle) {
        await speichern('tasks', {
          id: id + '-t',
          title: ntitle,
          due: ndue || null,
          volk,
          done: false,
          at: Date.now(),
        });
      }
      if (art === 'koenigin' && !alt && volk) {
        await speichern('colonies', koeniginUebernehmen(volkMit(volk), eintrag));
      }
    },
    entfernen: einfachLoeschen('entries', alt),
  });
}

/** Eine Durchsicht für mehrere Völker: gemeinsame Angaben einmal, dazu je Volk Bemerkung und Fotos. */
export function durchsichtFormular(ort) {
  const zeilen = amStandort(ort.id)
    .map(volk => ({ volk, id: neueId(), name: volkName(volk), note: 'note-' + volk.id, foto: 'foto-' + volk.id }));

  formularOeffnen({
    key: 'durchsicht-' + ort.id,
    titel: 'Durchsicht',
    untertitel: ort.name + ': Jedes ausgewählte Volk bekommt seinen eigenen Eintrag.',
    pflicht: ['voelker'],
    werte: { voelker: zeilen.length === 1 ? [zeilen[0].name] : [] },
    felder: [
      feld('voelker', 'Welche Völker hast du geprüft?', 'multi', zeilen.map(z => z.name)),
      feld('date', 'Datum (leer = heute)', 'date'),
      ...zeilen.flatMap(({ name, note, foto }) => [
        { ...feld(note, name + ': eigene Bemerkung', 'area'), nurFuer: name },
        { ...feld(foto, name + ': Fotos', 'fotos'), nurFuer: name },
      ]),
      feld('gemeinsam', 'Gilt für alle ausgewählten', 'titel'),
      ...ARTEN.durchsicht.felder,
      feld('note', 'Notiz', 'area'),
    ],
    async sichern({ voelker, date, note: fuerAlle, ...werte }, _, gruppen) {
      const at = Date.now();
      const angaben = Object.fromEntries(Object.entries(werte).filter(([key]) => !key.startsWith('note-')));
      for (const { volk, id, name, note, foto } of zeilen) {
        if (!voelker.includes(name)) {
          fotosAufraeumen(gruppen[foto]);
          continue;
        }
        await speichern('entries', {
          id,
          ...angaben,
          type: 'durchsicht',
          volk: volk.id,
          date: date || isoDatum(),
          note: [werte[note], fuerAlle].filter(Boolean).join('\n') || undefined,
          photos: gruppen[foto] || [],
          at,
        });
      }
    },
  });
}

/** Schieber-Kontrolle für alle Völker eines Standorts. Jedes Volk bekommt seinen eigenen Eintrag. */
export function schieberFormular(ort) {
  const zeilen = amStandort(ort.id)
    .map(volk => ({ volk, id: neueId(), milben: 'milben-' + volk.id, note: 'note-' + volk.id, foto: 'foto-' + volk.id }));
  const hatFoto = z => formular.fotos.some(f => f.gruppe === z.foto);
  const ausgefuellt = o => zeilen.filter(z => o[z.milben] != null || o[z.note] || hatFoto(z));

  formularOeffnen({
    key: 'schieber-' + ort.id,
    titel: 'Gemülldiagnose',
    untertitel: ort.name + ': Tippe ein Volk an, um etwas einzutragen. Die anderen bleiben unverändert.',
    oben: '<button type="button" class="sec" data-a="eingesetzt">Schieber sauber eingesetzt</button>',
    werte: {},
    felder: [
      [feld('date', 'Datum (leer = heute)', 'date'), feld('tage', 'Liegetage', 'step')],
      ...zeilen.map(({ volk, note, milben, foto }) => ({
        ...feld('karte-' + volk.id, volkName(volk), 'karte'),
        nr: volk.nr,
        zusatz: volk.ort,
        offen: zeilen.length === 1,
        felder: [
          feld(milben, 'Milben gezählt (optional)', 'step'),
          feld(note, 'Bemerkung', 'area'),
          feld(foto, 'Foto vom Schieber', 'fotos'),
        ],
      })),
      feld('abschluss', 'Für alle', 'titel'),
      kontrollFeld,
    ],
    pruefen: o => (ausgefuellt(o).length ? '' : 'Trag bei mindestens einem Volk etwas ein.'),
    async sichern(o, _, gruppen) {
      const at = Date.now();
      const date = o.date || isoDatum();
      if (o.kontrolle) {
        await kontrolleAnlegen(neueId(), `${KONTROLL_TITEL.schieber} (${ort.name})`, null, date, o.kontrolle);
      }
      for (const { volk, id, milben, note, foto } of ausgefuellt(o)) {
        await speichern('entries', {
          id,
          type: 'schieber',
          volk: volk.id,
          date,
          milben: o[milben],
          tage: o[milben] == null ? undefined : o.tage,
          note: o[note],
          photos: gruppen[foto] || [],
          at,
        });
      }
    },
  });
}

/** Schieber gereinigt und eingelegt: Völker aller Standorte antippen, dazu eine Erinnerung je Standort. */
export function eingesetztFormular() {
  const gruppen = [...standorte(), { id: '', name: 'Ohne Standort' }]
    .map(ort => ({ ort, key: 'wo-' + ort.id, hier: amStandort(ort.id) }))
    .filter(g => g.hier.length)
    .map(g => ({ ...g, zeilen: g.hier.map(volk => ({ volk, id: neueId() })), aufgabe: neueId() }));

  const leer = standorte().filter(ort => !amStandort(ort.id).length).map(ort => ort.name);

  formularOeffnen({
    key: 'eingesetzt',
    titel: 'Schieber sauber eingesetzt',
    untertitel: [
      'Tippe die Völker an, bei denen du den Schieber gereinigt und eingesetzt hast.',
      leer.length ? `Ohne Volk und deshalb nicht zur Wahl: ${leer.join(', ')}.` : '',
    ].filter(Boolean).join(' '),
    werte: { kontrolle: 'In 3 Tagen' },
    felder: [
      ...gruppen.map(g => feld(g.key, esc(g.ort.name), 'multi', g.hier.map(volkName))),
      feld('date', 'Datum (leer = heute)', 'date'),
      kontrollFeld,
    ],
    pruefen: o => (gruppen.some(g => o[g.key]) ? '' : 'Tippe mindestens ein Volk an.'),
    async sichern(o) {
      const at = Date.now();
      const date = o.date || isoDatum();
      for (const { ort, key, zeilen, aufgabe } of gruppen) {
        const gewaehlt = zeilen.filter(z => o[key]?.includes(volkName(z.volk)));
        for (const { volk, id } of gewaehlt) {
          await speichern('entries', { id, type: 'schieber', volk: volk.id, date, aktion: EINGESETZT, photos: [], at });
        }
        if (!gewaehlt.length || !o.kontrolle) continue;
        const nummern = gewaehlt.map(z => z.volk.nr).join(', ');
        const titel = `${KONTROLL_TITEL.schieber} (${ort.name}: Volk ${nummern})`;
        await kontrolleAnlegen(aufgabe, titel, gewaehlt.length === 1 ? gewaehlt[0].volk.id : null, date, o.kontrolle);
      }
    },
  });
}

/* Volk */

let bestaetigung = {}; // erstes Tippen auf „Auflösen“ oder „Endgültig löschen“: {id, zeit}

/** Erst das zweite Tippen innerhalb von fünf Sekunden zählt. */
const zweimalTippen = (knopf, id, frage) => {
  if (bestaetigung.id === id && Date.now() - bestaetigung.zeit <= 5000) {
    bestaetigung = {};
    return true;
  }
  bestaetigung = { id, zeit: Date.now() };
  knopf.textContent = frage;
  return false;
};

/** Fragt nach dem Verbleib. Der Verlauf und die Nummer bleiben erhalten. */
const volkAufloesenFormular = volk =>
  formularOeffnen({
    key: 'ende-' + volk.id,
    titel: volkName(volk) + ' auflösen',
    untertitel: 'Der Verlauf bleibt in der Völkerübersicht. Die Nummer wird nicht neu vergeben.',
    pflicht: ['ende'],
    werte: { weg: isoDatum() },
    felder: ENDE_FELDER,
    async sichern({ ende, weg }) {
      await speichern('colonies', { ...volkMit(volk.id), ende, weg: weg || isoDatum() });
      location.hash = 'voelker';
    },
  });

const volkEndgueltigLoeschen = volk => async schliessen => {
  for (const eintrag of eintraegeVon(volk.id)) {
    await loeschen('entries', eintrag.id);
    fotosAufraeumen(eintrag.photos);
  }
  for (const aufgabe of daten.tasks.filter(a => a.volk === volk.id)) await loeschen('tasks', aufgabe.id);
  await loeschen('colonies', volk.id);
  if (volk.photo) setTimeout(() => fotosAufraeumen([volk.photo]), 1500);
  schliessen();
  location.hash = 'voelker';
  meldung('Volk gelöscht');
};

/** Andere Völker als [Beschriftung, id], auch aufgelöste. Gleiche Namen bekommen eine Zählnummer. */
const verwandteZurAuswahl = eigeneId => {
  const gesehen = {};
  return [...aktiveVoelker(), ...aufgeloesteVoelker()]
    .filter(v => v.id !== eigeneId)
    .map(v => {
      const name = volkName(v) + (v.weg ? ' (aufgelöst)' : '');
      gesehen[name] = (gesehen[name] || 0) + 1;
      return [gesehen[name] > 1 ? `${name} ${gesehen[name]}` : name, v.id];
    });
};

export function volkFormular(alt) {
  if (!alt && !daten.sites.length) return standortFormular();
  if (!alt && aktiveVoelker().length >= MAX_VOELKER) {
    return meldung('Zehn Völker sind belegt. Löse erst ein Volk auf.');
  }
  const id = alt?.id || neueId();
  const orte = standorte().map(s => s.name);
  const wo = standortName(alt ? standortVon(alt) : ui.standort) || (alt ? '' : orte[0]);
  const [ersteZeile, ...weitere] = VOLK_FELDER;
  const verwandte = verwandteZurAuswahl(id);
  const eltern = verwandte.filter(([, v]) => alt?.eltern?.includes(v)).map(([name]) => name);
  const elternFeld = feld('eltern', 'Stammt ab von (bei Ableger oder Schwarm)', 'multi', verwandte.map(([name]) => name));

  formularOeffnen({
    key: 'volk',
    titel: alt ? volkName(alt) + ' bearbeiten' : 'Volk anlegen',
    alt,
    loeschText: alt?.weg ? 'Endgültig löschen' : 'Auflösen',
    pflicht: ['nr', 'wo'],
    mitFotos: true,
    einFoto: 'Bild für die Kachel',
    fotoIds: alt?.photo ? [alt.photo] : [],
    werte: alt ? { ...fuerEingabe(alt), eltern } : { nr: String(naechsteNummer()) },
    vorgabe: { wo },
    felder: [
      ersteZeile,
      ...(orte.length ? [feld('wo', 'Standort', 'one', orte)] : []),
      ...weitere,
      ...(verwandte.length ? [elternFeld] : []),
      ...(alt?.weg ? ENDE_FELDER : []),
    ],
    zusatz: alt?.weg ? '<button type="button" class="sec" data-a="back">Volk wieder aufnehmen</button>' : '',
    pruefen(o) {
      if (o.nr % 1 || o.nr < 1 || o.nr > 999) return 'Die Nummer bitte als ganze Zahl eingeben.';
      if (!alt?.weg && aktiveVoelker().some(v => v.nr === o.nr && v.id !== id)) {
        return `Volk ${o.nr} gibt es schon.`;
      }
      if (o.nr !== alt?.nr && daten.colonies.some(v => v.nr === o.nr && v.id !== id)) {
        return `Volk ${o.nr} gab es schon. Nummern werden nicht neu vergeben, frei ist ${naechsteNummer()}.`;
      }
      return schlupfjahrFehler(o.qjahr);
    },
    async sichern({ wo: ort, eltern: namen, ...volk }, [photo]) {
      await speichern('colonies', {
        id,
        ...volk,
        eltern: namen && verwandte.filter(([name]) => namen.includes(name)).map(([, v]) => v),
        site: daten.sites.find(s => s.name === ort)?.id || null,
        photo: photo || null,
        pos: alt?.pos, // wird beim Verschieben an einen anderen Standort zurückgesetzt
        weg: alt?.weg ? volk.weg || alt.weg : null,
        at: alt?.at || Date.now(),
      });
      if (!alt) location.hash = 'volk-' + id;
    },
    vorLoeschen(knopf) {
      if (!alt.weg) {
        if (zweimalTippen(knopf, alt.id, 'Wirklich auflösen?')) formularWechseln(() => volkAufloesenFormular(alt));
        return true;
      }
      return !zweimalTippen(knopf, alt.id + '-weg', 'Mit allen Einträgen löschen?');
    },
    entfernen: volkEndgueltigLoeschen(alt),
  });
}

/** Holt ein aufgelöstes Volk zurück, aus seinem offenen Formular heraus. */
export async function volkWiederAufnehmen() {
  const volk = formular.alt;
  if (aktiveVoelker().length >= MAX_VOELKER) return formularFehler('Zehn Völker sind belegt.');
  if (aktiveVoelker().some(v => v.nr === volk.nr)) {
    return formularFehler(`Volk ${volk.nr} gibt es schon. Ändere erst die Nummer und speichere.`);
  }
  try {
    await speichern('colonies', { ...volk, weg: null, ende: null });
    formularSchliessen();
    meldung('Volk ist wieder da');
  } catch (fehler) {
    formularFehler(fehlerText(fehler));
  }
}

/* Standort */

/** Welche Völker von woanders sind, für das Feld „hierher holen“. */
const holFeld = (name, voelker) => (voelker.length ? [feld('hol', name, 'multi', voelker.map(volkName))] : []);

const voelkerHolen = async (voelker, gewaehlt, ort) => {
  for (const volk of voelker) {
    if (gewaehlt?.includes(volkName(volk))) await speichern('colonies', { ...volkMit(volk.id), site: ort });
  }
};

/**
 * Standort anlegen oder bearbeiten. `gezogen` ist die id eines Volks, das auf
 * „+ Standort“ gezogen wurde und gleich mitkommt.
 */
export function standortFormular(alt, gezogen) {
  const id = alt?.id || neueId();
  const andere = aktiveVoelker().filter(v => !alt || standortVon(v) !== alt.id);
  const ersterStandort = !daten.sites.length; // dann ziehen alle Völker ohne Standort ein
  const vorgewaehlt = andere.filter(v => (gezogen ? v.id === gezogen : ersterStandort));

  formularOeffnen({
    key: 'site',
    titel: alt ? 'Standort bearbeiten' : 'Neuer Standort',
    alt,
    loeschText: 'Löschen',
    pflicht: ['name'],
    werte: { name: alt?.name || '', note: alt?.note || '' },
    vorgabe: { hol: vorgewaehlt.map(volkName) },
    felder: [
      feld('name', 'Name des Standorts', 'text'),
      feld('note', 'Adresse oder Bemerkung', 'area'),
      ...holFeld('Völker hierher holen (optional)', andere),
    ],
    pruefen(o) {
      const name = o.name.toLowerCase();
      if (name === 'ohne standort' || daten.sites.some(s => s.id !== id && s.name.toLowerCase() === name)) {
        return 'Diesen Namen gibt es schon.';
      }
    },
    async sichern(o) {
      await speichern('sites', { id, name: o.name, note: o.note || null, at: alt?.at || Date.now() });
      await voelkerHolen(andere, o.hol, id);
      waehleStandort(id);
      if (!alt && aktuelleAnsicht().ansicht === 'volk' && !gezogen) location.hash = 'voelker';
      zeichnenBald();
    },
    vorLoeschen() {
      if (!aktiveVoelker().some(v => standortVon(v) === alt.id)) return;
      formularFehler('Hier stehen noch Völker. Verschiebe sie zuerst.');
      return true;
    },
    entfernen: einfachLoeschen('sites', alt),
  });
}

/** Stellt ein Volk an einen anderen Standort. '+' legt dafür einen neuen an. */
export async function volkVerschieben(id, ziel) {
  const volk = volkMit(id);
  if (!volk || standortVon(volk) === ziel) return;
  if (ziel === '+') return standortFormular(null, id);

  const stellen = async (dokument, ort) => {
    await speichern('colonies', dokument);
    waehleStandort(ort);
    zeichnenBald();
  };
  try {
    await stellen({ ...volk, site: ziel, pos: null }, ziel);
    meldung(`${volkName(volk)} steht jetzt am Standort ${standortName(ziel)}`, () =>
      stellen({ ...volkMit(id), site: volk.site || null, pos: volk.pos }, standortVon(volk)),
    );
  } catch (fehler) {
    meldung(fehlerText(fehler));
  }
}

/** Setzt ein Volk auf einen anderen Platz am Standort. Steht dort eines, tauschen die beiden. */
export async function volkUmstellen(id, platz) {
  const volk = volkMit(id);
  if (!volk) return;
  const belegung = plaetze(aktiveVoelker().filter(v => standortVon(v) === standortVon(volk)));
  const von = belegung.findIndex(v => v?.id === id);
  if (von < 0 || von === platz) return;
  const vorher = belegung.filter(Boolean);
  const anderes = belegung[platz];
  [belegung[von], belegung[platz]] = [anderes, belegung[von]];
  try {
    for (const [pos, v] of belegung.entries()) {
      if (v && v.pos !== pos) await speichern('colonies', { ...v, pos });
    }
    meldung(anderes ? 'Plätze getauscht' : 'Platz geändert', async () => {
      for (const v of vorher) await speichern('colonies', v);
    });
  } catch (fehler) {
    meldung(fehlerText(fehler));
  }
}

/* Aufgabe */

const ALLE = 'Alle Völker';

export function aufgabeFormular(volkId, alt) {
  const id = alt?.id || neueId();
  const voelker = aktiveVoelker();
  const auswahl = [ALLE, ...voelker.map(volkName)];
  const zugeordnet = volkMit(alt ? alt.volk : volkId);

  const gewaehltesVolk = name => {
    const stelle = auswahl.indexOf(name);
    if (stelle > 0) return voelker[stelle - 1].id;
    // Nichts gewählt: beim Bearbeiten die alte Zuordnung behalten, etwa zu einem aufgelösten Volk.
    return (stelle < 0 && alt?.volk) || null;
  };

  formularOeffnen({
    key: 'task',
    titel: alt ? 'Aufgabe bearbeiten' : 'Neue Aufgabe',
    alt,
    loeschText: 'Löschen',
    pflicht: ['title'],
    werte: { title: alt?.title || '', due: alt?.due || '', wo: zugeordnet ? volkName(zugeordnet) : ALLE },
    felder: [
      feld('title', 'Was ist zu tun?', 'text'),
      feld('due', 'Fällig am', 'date'),
      feld('wo', 'Für', 'one', auswahl),
    ],
    async sichern(o) {
      await speichern('tasks', {
        id,
        title: o.title,
        due: o.due || null,
        volk: gewaehltesVolk(o.wo),
        done: alt?.done || false,
        doneAt: alt?.doneAt || null,
        at: alt?.at || Date.now(),
      });
    },
    entfernen: einfachLoeschen('tasks', alt),
  });
}

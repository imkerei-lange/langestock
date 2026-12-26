/*
 * Eintragsarten und ihre Felder.
 *
 * Achtung: Die Schlüssel (erstes Argument von feld) stehen so in den gespeicherten Daten
 * und in alten Sicherungen. Nie umbenennen, nur neue ergänzen.
 *
 * Typen: one = eine Auswahl, multi = mehrere, step = Zahl mit − und +, num = Zahl,
 *        text, area = mehrzeilig, date = Datum, list = Text mit Vorschlägen,
 *        titel = nur eine Zwischenüberschrift.
 * Eine Liste aus Feldern statt eines Feldes steht nebeneinander in einer Zeile.
 */

export const feld = (key, name, typ, auswahl) => ({ key, name, typ, auswahl });

/** Löst nebeneinanderstehende Felder in eine einfache Liste auf. */
export const alleFelder = felder => felder.flat();

export const ARTEN = {
  durchsicht: {
    name: 'Durchsicht',
    felder: [
      feld('gesehen', 'Gesehen', 'multi', ['Königin', 'Stifte', 'Offene Brut', 'Verdeckelte Brut']),
      feld('wz', 'Weiselzellen', 'one', ['Keine', 'Spielnäpfchen', 'Schwarmzellen', 'Nachschaffung']),
      [feld('besetzt', 'Besetzte Waben', 'step'), feld('brut', 'Brutwaben', 'step')],
      feld('futter', 'Futtervorrat', 'one', ['Knapp', 'Ausreichend', 'Reichlich']),
      feld('sanft', 'Sanftmut (4 = sehr gut)', 'one', ['1', '2', '3', '4']),
      feld('sitz', 'Wabensitz (4 = sehr gut)', 'one', ['1', '2', '3', '4']),
      feld('arbeit', 'Erledigt', 'multi', [
        'Waben erweitert',
        'Honigraum aufgesetzt',
        'Honigraum abgenommen',
        'Absperrgitter eingelegt',
        'Drohnenrahmen geschnitten',
        'Weiselzellen gebrochen',
        'Ableger gebildet',
        'Windel eingelegt',
      ]),
    ],
  },
  varroa: {
    name: 'Varroa',
    felder: [
      feld('methode', 'Methode', 'one', ['Windel', 'Puderzucker', 'Auswaschen']),
      [
        feld('milben', 'Milben gezählt', 'step'),
        feld('tage', 'Liegetage der Windel', 'step'),
        feld('gramm', 'Bienenprobe in Gramm', 'num'),
      ],
    ],
    pflicht: ['methode', 'milben'],
  },
  schieber: {
    name: 'Schieber',
    felder: [[feld('milben', 'Milben gezählt', 'step'), feld('tage', 'Liegetage', 'step')]],
  },
  behandlung: {
    name: 'Behandlung',
    felder: [
      feld('mittel', 'Mittel', 'list', ['Ameisensäure', 'Oxalsäure', 'Milchsäure', 'Thymol']),
      feld('art', 'Anwendung', 'one', ['Träufeln', 'Sprühen', 'Verdunsten', 'Streifen']),
      [feld('menge', 'Dosis', 'text'), feld('bis', 'Behandlung bis', 'date')],
      [feld('charge', 'Chargen-Nr.', 'text'), feld('warte', 'Wartezeit in Tagen', 'num')],
    ],
    pflicht: ['mittel'],
  },
  fuetterung: {
    name: 'Fütterung',
    felder: [
      feld('futterart', 'Futter', 'one', ['Zuckerwasser 1:1', 'Zuckerwasser 3:2', 'Sirup', 'Futterteig', 'Futterwaben']),
      [feld('fmenge', 'Futtermenge', 'num'), feld('einheit', 'Einheit', 'one', ['kg', 'l'])],
    ],
    pflicht: ['fmenge', 'einheit'],
  },
  ernte: {
    name: 'Ernte',
    felder: [
      feld('sorte', 'Honig', 'one', ['Frühjahrsblüte', 'Sommertracht', 'Waldhonig']),
      feld('kg', 'Menge in kg', 'num'),
      feld('wasser', 'Wassergehalt in %', 'num'),
    ],
    pflicht: ['kg'],
  },
  koenigin: {
    name: 'Königin',
    felder: [
      feld('ereignis', 'Was ist passiert?', 'one', ['Geschlüpft', 'Zugesetzt', 'Umgeweiselt', 'Gezeichnet', 'Verloren']),
      feld('jahr', 'Schlupfjahr', 'num'),
      feld('herkunft', 'Herkunft', 'text'),
    ],
    pflicht: ['ereignis'],
  },
  notiz: { name: 'Notiz, Foto', felder: [] },
};

/** Felder eines Volks. Der Standort kommt im Formular nach der ersten Zeile dazu. */
export const VOLK_FELDER = [
  [feld('nr', 'Nummer', 'num'), feld('name', 'Name (optional)', 'text')],
  feld('ort', 'Platz am Standort (z. B. links)', 'text'),
  feld('beute', 'Beute', 'list', ['Zander', 'Deutsch Normal', 'Dadant', 'Segeberger', 'Langstroth']),
  feld('seit', 'Bei dir seit', 'date'),
  feld('qjahr', 'Königin: Schlupfjahr', 'num'),
  feld('qmark', 'Königin gezeichnet', 'one', ['Ja', 'Nein']),
  feld('qher', 'Königin: Herkunft', 'text'),
  feld('note', 'Bemerkung', 'area'),
];

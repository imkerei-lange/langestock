/*
 * Bringt übernommene Völker auf die Regel „eine feste Nummer, keine zweite Bezeichnung“:
 * Namen wie „Stock 1“ fallen weg, die Art des Volks und sein Ende bekommen eigene Felder.
 * Läuft nach jedem Laden und ändert nichts mehr, sobald `art` gesetzt ist.
 */

/** Umgestelltes Volk oder null, wenn nichts zu tun ist. */
export const volkUmstellen = (k, volk) => {
  if (!volk || volk.art || !k.startsWith('colonies/imkado-')) return null;
  const notiz = volk.note || '';
  const art = /Stocktyp: (Wirtschaftsvolk|Ableger)/.exec(notiz)?.[1] || (/^Schwarm/.test(notiz) ? 'Schwarm' : null);
  if (!art) return null;
  const doppelt = volk.name === 'Stock ' + volk.nr || volk.name === 'Mischableger';
  return {
    ...volk,
    art,
    name: doppelt ? null : volk.name,
    note: notiz.replace(/\b(aus|von) Stock (\d+)/g, '$1 Volk $2'),
    ...(volk.weg && !volk.ende ? { ende: /^Gestorben/.test(notiz) ? 'Gestorben' : 'Unbekannt' } : {}),
  };
};

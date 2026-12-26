/* Unterschiede zwischen iPhone und PC: Erkennen und Dateien übergeben */

/** iPhone oder iPad. Neuere iPads melden sich als Mac, haben aber einen Touchscreen. */
export const istApple =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const herunterladen = datei => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(datei);
  link.download = datei.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
};

/** iPhone: Teilen-Menü. PC: Download. Bricht der Nutzer ab, kommt {code: 'declined'}. */
export const dateiUebergeben = async datei => {
  if (!istApple || !navigator.canShare?.({ files: [datei] })) return herunterladen(datei);
  try {
    await navigator.share({ files: [datei] });
  } catch (fehler) {
    throw fehler.name === 'AbortError' ? { code: 'declined' } : fehler;
  }
};

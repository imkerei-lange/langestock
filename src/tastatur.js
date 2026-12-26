/*
 * Hält offene Fenster über der Bildschirmtastatur.
 *
 * Das iPhone legt die Tastatur über die Seite, ohne sie kleiner zu machen. Alles am unteren
 * Rand, etwa „Speichern“, liegt dann dahinter. visualViewport kennt den sichtbaren Rest:
 * Solange die Tastatur offen ist, bekommen die Fenster genau diese Höhe (siehe style.css).
 */

const MINDESTHOEHE = 120; // Pixel, darunter ist es nur eine Browserleiste und keine Tastatur

const seite = document.documentElement;
const sicht = window.visualViewport;

const tipptGerade = () => document.activeElement?.matches('input, textarea');

const anpassen = () => {
  const verdeckt = seite.clientHeight - sicht.height * sicht.scale;
  const offen = verdeckt > MINDESTHOEHE && tipptGerade();
  const geradeGeoeffnet = offen && !seite.classList.contains('tastatur');
  seite.classList.toggle('tastatur', offen);
  if (!offen) return;
  seite.style.setProperty('--sicht-hoehe', sicht.height + 'px');
  seite.style.setProperty('--sicht-oben', sicht.offsetTop + 'px');
  if (geradeGeoeffnet) document.activeElement.scrollIntoView({ block: 'center' });
};

if (sicht) {
  sicht.addEventListener('resize', anpassen);
  sicht.addEventListener('scroll', anpassen);
  document.addEventListener('focusin', anpassen);
  // Beim Wechsel zwischen zwei Feldern ist kurz keines aktiv.
  document.addEventListener('focusout', () => setTimeout(anpassen, 100));
}

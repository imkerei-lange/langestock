/* Kacheln auf einen anderen Platz oder Standort ziehen: Maus sofort, Finger nach kurzem Halten */

import { volkUmstellen, volkVerschieben } from './formulare.js';
import { $ } from './helfer.js';
import { zeichnen } from './zeichnen.js';
import { daten, ui } from './zustand.js';

const HALTEZEIT = 350; // ms, bis der Finger die Kachel anhebt
const TOLERANZ = 8; // Pixel, ab denen es als Bewegung zählt

/** Die berührte Kachel: {knopf, id, x, y, zeiger, finger, uhr} und nach dem Anheben {bild, breite, ziel, platz} */
let griff = null;
let losgelassen = 0; // der Klick direkt nach dem Ziehen soll das Volk nicht öffnen

const bewegen = (x, y) => {
  griff.x = x;
  griff.y = y;
  const abstand = griff.finger ? 26 : 12;
  griff.bild.style.transform = `translate(${x - griff.breite * 0.35}px,${y + abstand}px) scale(.7)`;

  const unter = document.elementFromPoint(x, y);
  const zelle = unter?.closest('#home .cell[data-slot]:not(.held)');
  griff.platz = zelle ? +zelle.dataset.slot : null;
  document.querySelectorAll('#home .cell').forEach(c => c.classList.toggle('ziel', c === zelle));

  const knopf = unter?.closest('#sites [data-s]');
  griff.ziel = knopf?.dataset.s || null; // '' ist „Ohne Standort“ und kein Ziel
  document
    .querySelectorAll('#sites button')
    .forEach(b => b.classList.toggle('over', b === knopf && griff.ziel !== null));
};

const anheben = () => {
  const kachel = griff.knopf.parentNode;
  const { width, height } = kachel.getBoundingClientRect();
  const kopie = kachel.cloneNode(true);
  kopie.style.width = width + 'px';
  kopie.style.height = height + 'px';

  const bild = document.createElement('div');
  bild.id = 'ghost';
  bild.append(kopie);
  document.body.append(bild);

  griff.bild = bild;
  griff.breite = width;
  kachel.classList.add('held');
  document.body.classList.add('drag');
  bewegen(griff.x, griff.y);
};

const loslassen = ablegen => {
  if (!griff) return;
  const { knopf, id, uhr, bild, ziel, platz } = griff;
  griff = null;
  ui.zieht = false;
  clearTimeout(uhr);
  if (bild) {
    bild.remove();
    knopf.parentNode.classList.remove('held');
    document.body.classList.remove('drag');
    document.querySelectorAll('.over, .cell.ziel').forEach(b => b.classList.remove('over', 'ziel'));
    losgelassen = Date.now();
  }
  if (ui.zeichnenNachholen) {
    ui.zeichnenNachholen = false;
    zeichnen();
  }
  if (!ablegen || !bild) return;
  if (ziel != null) volkVerschieben(id, ziel);
  else if (platz != null) volkUmstellen(id, platz);
};

$('#home').addEventListener('pointerdown', ereignis => {
  const knopf = ereignis.target.closest('.cell>button[data-id]');
  if (!knopf || ereignis.button || griff || !daten.sites.length) return;
  griff = {
    knopf,
    id: knopf.dataset.id,
    x: ereignis.clientX,
    y: ereignis.clientY,
    zeiger: ereignis.pointerId,
    finger: ereignis.pointerType !== 'mouse',
  };
  ui.zieht = true;
  if (griff.finger) griff.uhr = setTimeout(() => griff && !griff.bild && anheben(), HALTEZEIT);
});

document.addEventListener('pointermove', ereignis => {
  if (!griff || ereignis.pointerId !== griff.zeiger) return;
  if (griff.bild) return bewegen(ereignis.clientX, ereignis.clientY);
  const weg = Math.hypot(ereignis.clientX - griff.x, ereignis.clientY - griff.y);
  if (weg <= TOLERANZ) return;
  if (griff.finger) loslassen(); // zu früh bewegt: der Finger will scrollen
  else anheben();
});

document.addEventListener('pointerup', ereignis => {
  if (ereignis.pointerId === griff?.zeiger) loslassen(true);
});
document.addEventListener('pointercancel', ereignis => {
  if (ereignis.pointerId === griff?.zeiger) loslassen();
});
document.addEventListener('keydown', ereignis => {
  if (ereignis.key === 'Escape') loslassen();
});

/* Während des Ziehens nicht scrollen, kein Kontextmenü, kein Ziehen durch den Browser */
document.addEventListener(
  'touchmove',
  ereignis => {
    if (griff?.bild) ereignis.preventDefault();
  },
  { passive: false },
);
$('#home').addEventListener('contextmenu', ereignis => {
  if (ereignis.target.closest('.cell')) ereignis.preventDefault();
});
$('#home').addEventListener('dragstart', ereignis => ereignis.preventDefault());

document.addEventListener(
  'click',
  ereignis => {
    if (Date.now() - losgelassen >= 350 || !ereignis.target.closest('#home')) return;
    losgelassen = 0;
    ereignis.stopPropagation();
    ereignis.preventDefault();
  },
  true,
);

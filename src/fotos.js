/* Fotos: Adresse, Verkleinern, große Ansicht */

import { $, esc } from './helfer.js';
import { fotoLesen } from './speicher.js';
import { eintragDatum, eintragVolkName } from './zustand.js';

const MAX_KANTE = 1600;
const QUALITAET = 0.82;

/** Unter dieser Adresse liefert sw.js das Foto aus der Datenbank. */
export const fotoAdresse = id => '_blob/' + encodeURIComponent(id);

/* Klappt das nicht, etwa beim allerersten Start, kommt das Foto direkt aus dem Speicher. */
document.addEventListener(
  'error',
  async ereignis => {
    const bild = ereignis.target;
    if (bild.tagName !== 'IMG' || bild.dataset.tried || !bild.src.includes('/_blob/')) return;
    bild.dataset.tried = 1;
    const id = decodeURIComponent(bild.src.split('/_blob/')[1]);
    const foto = await fotoLesen(id).catch(() => null);
    if (foto?.buf) bild.src = URL.createObjectURL(new Blob([foto.buf], { type: foto.type }));
  },
  true,
);

/** Verkleinert ein gewähltes Bild und gibt es als JPG zurück. */
export async function verkleinern(datei) {
  const adresse = URL.createObjectURL(datei);
  try {
    const bild = new Image();
    bild.src = adresse;
    await bild.decode();
    const { naturalWidth: breite, naturalHeight: hoehe } = bild;
    const faktor = Math.min(1, MAX_KANTE / Math.max(breite, hoehe));

    const flaeche = document.createElement('canvas');
    flaeche.width = Math.round(breite * faktor);
    flaeche.height = Math.round(hoehe * faktor);
    flaeche.getContext('2d').drawImage(bild, 0, 0, flaeche.width, flaeche.height);
    return await new Promise((ok, fehler) =>
      flaeche.toBlob(jpg => (jpg ? ok(jpg) : fehler()), 'image/jpeg', QUALITAET),
    );
  } finally {
    URL.revokeObjectURL(adresse);
  }
}

/** Öffnet die Fotos eines Eintrags groß, beginnend mit Nummer `start`. */
export function fotosZeigen(eintrag, start) {
  const fotos = eintrag.photos;
  const blaettern =
    '<button data-a="pv" data-d="-1" aria-label="Vorheriges Foto">‹</button><button data-a="pv" data-d="1" aria-label="Nächstes Foto">›</button>';
  const bilder = fotos.map(
    (id, i) => `<figure><img alt="Foto ${i + 1} von ${fotos.length}" src="${fotoAdresse(id)}"></figure>`,
  );
  const fenster = $('#view');
  fenster.innerHTML = `<div class="vb">
      <p>${esc(eintragVolkName(eintrag))}, ${eintragDatum(eintrag)}</p>
      ${fotos.length > 1 ? blaettern : ''}
      ${eintrag.volk ? `<button data-a="tile" data-id="${esc(eintrag.id)}">Als Kachelbild</button>` : ''}
      <button data-a="vclose">Schließen</button>
    </div>
    <div class="stage" tabindex="0">${bilder.join('')}</div>`;
  fenster.showModal();
  const buehne = $('#view .stage');
  buehne.scrollLeft = start * buehne.clientWidth;
}

/** Nummer des Fotos, das gerade zu sehen ist. */
export const sichtbaresFoto = () => {
  const buehne = $('#view .stage');
  return Math.round(buehne.scrollLeft / buehne.clientWidth);
};

export const fotoBlaettern = richtung => {
  const buehne = $('#view .stage');
  buehne?.scrollBy({ left: richtung * buehne.clientWidth });
};

$('#view').addEventListener('keydown', ereignis => {
  if (ereignis.key !== 'ArrowLeft' && ereignis.key !== 'ArrowRight') return;
  ereignis.preventDefault();
  fotoBlaettern(ereignis.key === 'ArrowLeft' ? -1 : 1);
});

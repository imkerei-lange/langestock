/*
 * Foto direkt am Volk aufnehmen: wird als Eintrag „Notiz, Foto“ von heute gespeichert.
 * Hat das Volk noch kein Kachelbild, kommt das erste Foto auf die Kachel.
 */

import { fehlerText, meldung, mitZeitlimit, speichern } from './aendern.js';
import { verkleinern } from './fotos.js';
import { isoDatum } from './helfer.js';
import { fotoSpeichern, neueId } from './speicher.js';
import { volkMit } from './zustand.js';

let volkId = null;

// Außerhalb der gezeichneten Ansicht: Die wird bei der Rückkehr aus der Kamera neu gezeichnet.
const eingabe = document.createElement('input');
eingabe.type = 'file';
eingabe.accept = 'image/*';
eingabe.multiple = true;
eingabe.hidden = true;
eingabe.id = 'volkfoto';
document.body.append(eingabe);

export const volkFotoWaehlen = id => {
  volkId = id;
  eingabe.click();
};

eingabe.addEventListener('change', async () => {
  const dateien = [...eingabe.files];
  const id = volkId;
  eingabe.value = '';
  if (!dateien.length || !volkMit(id)) return;
  meldung('Foto wird gespeichert …');
  try {
    const photos = [];
    for (const datei of dateien) {
      const bild = await verkleinern(datei).catch(() => {
        throw { message: 'Ein Foto lässt sich nicht lesen.' };
      });
      photos.push(await mitZeitlimit(fotoSpeichern(bild), 60000));
    }
    await speichern('entries', { id: neueId(), type: 'notiz', volk: id, date: isoDatum(), photos, at: Date.now() });
    const volk = volkMit(id);
    const aufKachel = !volk.photo;
    if (aufKachel) await speichern('colonies', { ...volk, photo: photos[0] });
    meldung(aufKachel ? 'Gespeichert, das Bild ist auch auf der Kachel' : 'Foto gespeichert');
  } catch (fehler) {
    meldung(fehlerText(fehler));
  }
});

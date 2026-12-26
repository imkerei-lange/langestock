/* Anzeige und Fenster für den Abgleich mit Google Drive. Knöpfe tragen data-drv. */

import { abgleichen, istVerbunden, stand, trennen, verbinden, verbindungscode } from './abgleich.js';
import { esc } from './helfer.js';

const standText = () => {
  if (stand.laeuft) return 'Wird abgeglichen …';
  if (stand.fehler) return stand.fehler;
  if (!stand.zuletzt) return 'Noch nicht abgeglichen';
  const wann = new Date(stand.zuletzt).toLocaleString('de-DE', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  return 'Abgeglichen: ' + wann;
};

const standHTML = () =>
  `<p class="small ${stand.fehler && !stand.laeuft ? 'late' : 'mute'}" data-drivestand role="status">${esc(standText())}</p>`;

/** Kasten in der Übersicht. */
export const driveHinweisHTML = () =>
  istVerbunden()
    ? `<div class="back"><div><p>Google Drive</p>${standHTML()}</div><button class="sec" data-drv="open">Öffnen</button></div>`
    : `<div class="back"><p>Automatisch in deinem Google Drive sichern?</p><button class="sec" data-drv="open">Verbinden</button></div>`;

/* Fenster */

const verbindenHTML = () => `<section>
    <h3>Gerät verbinden</h3>
    <p>Ist schon ein anderes Gerät verbunden? Dann kopiere dort den Verbindungscode und füge ihn hier ein. Sonst trägst du Adresse und Schlüssel aus der Einrichtung ein.</p>
    <div class="f"><label for="drv-url">Adresse oder Verbindungscode</label><input id="drv-url" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
    <div class="f"><label for="drv-key">Schlüssel (nicht nötig beim Verbindungscode)</label><input id="drv-key" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
    <button type="button" class="pri big" data-drv="connect">Verbinden</button>
    <p id="drv-msg" role="status"></p>
  </section>`;

const verbundenHTML = () => `<section>
    <h3>Dieses Gerät ist verbunden</h3>
    ${standHTML()}
    <p>Änderungen gehen von selbst in den Ordner „LangeStock“ in deinem Google Drive. Ohne Internet kannst du normal weiterarbeiten.</p>
    <button type="button" class="pri big" data-drv="sync">Jetzt abgleichen</button>
  </section>
  <section>
    <h3>Weiteres Gerät verbinden</h3>
    <p>Kopiere den Code und füge ihn auf dem anderen Gerät unter „Verbinden“ ein. Behandle ihn wie ein Passwort: Wer ihn hat, kann deine Stockkarten lesen und ändern.</p>
    <button type="button" class="sec big" data-drv="copy">Verbindungscode kopieren</button>
    <p id="drv-msg" role="status"></p>
  </section>
  <section><button type="button" class="del" data-drv="off">Dieses Gerät trennen</button></section>`;

let fenster;

const fuellen = () => {
  fenster.innerHTML = `<form method="dialog">
    <div class="bar1"><h2 id="drvt">Google Drive</h2><button value="zu">Schließen</button></div>
    <div class="body">${istVerbunden() ? verbundenHTML() : verbindenHTML()}</div>
  </form>`;
};

const nachricht = (text, istFehler) => {
  const zeile = fenster.querySelector('#drv-msg');
  zeile.textContent = text;
  zeile.className = istFehler ? 'err' : 'mute';
};

const hinweisErneuern = () => document.dispatchEvent(new Event('langestock-gesichert'));

const AKTIONEN = {
  open() {
    if (!fenster) {
      fenster = document.createElement('dialog');
      fenster.id = 'drv';
      fenster.setAttribute('aria-labelledby', 'drvt');
      // Enter in einem Feld soll verbinden und nicht das Fenster schließen.
      fenster.addEventListener('keydown', ereignis => {
        if (ereignis.key !== 'Enter' || ereignis.target.tagName !== 'INPUT') return;
        ereignis.preventDefault();
        fenster.querySelector('[data-drv=connect]').click();
      });
      document.body.append(fenster);
    }
    fuellen();
    fenster.showModal();
  },
  async connect(knopf) {
    knopf.disabled = true;
    nachricht('Verbindung wird geprüft …');
    const wert = id => fenster.querySelector(id).value;
    const fehler = await verbinden(wert('#drv-url'), wert('#drv-key'));
    knopf.disabled = false;
    if (fehler) return nachricht(fehler, true);
    fuellen();
    hinweisErneuern();
  },
  sync: () => abgleichen(),
  async copy() {
    try {
      await navigator.clipboard.writeText(verbindungscode());
      nachricht('Kopiert.');
    } catch {
      nachricht('Kopieren hat nicht geklappt. Tippe noch einmal.', true);
    }
  },
  off(knopf) {
    if (!knopf.dataset.sicher) {
      knopf.dataset.sicher = 1;
      knopf.textContent = 'Wirklich trennen? Die Daten bleiben erhalten.';
      return;
    }
    trennen();
    fuellen();
    hinweisErneuern();
  },
};

document.addEventListener('click', ereignis => {
  const knopf = ereignis.target.closest('[data-drv]');
  if (knopf) AKTIONEN[knopf.dataset.drv]?.(knopf);
});

/* Nur die Statuszeilen erneuern, damit die Seite beim Abgleich nicht flackert. */
document.addEventListener('langestock-drive', () => {
  document.querySelectorAll('[data-drivestand]').forEach(zeile => {
    zeile.outerHTML = standHTML();
  });
});

/* Installieren und ohne Internet laufen */

import { istApple } from './geraet.js';

const alsAppGeoeffnet = navigator.standalone || matchMedia('(display-mode: standalone)').matches;

/* Auf dem iPhone erst installieren: Safari und Home-Bildschirm haben getrennte Speicher. */
if (istApple && !alsAppGeoeffnet) {
  const hinweis = document.createElement('div');
  hinweis.id = 'inst';
  hinweis.innerHTML = `<img src="logo.png" alt="">
    <h2>LangeStock installieren</h2>
    <ol>
      <li>Tippe in Safari auf „Teilen“.</li>
      <li>Wähle „Zum Home-Bildschirm“.</li>
      <li>Öffne LangeStock ab jetzt nur über das neue Symbol.</li>
    </ol>
    <p>Danach läuft die App auch ohne Internet.</p>
    <button type="button" data-ls="skip">Trotzdem hier öffnen</button>`;
  hinweis.querySelector('button').addEventListener('click', () => hinweis.remove());
  document.body.append(hinweis);
}

/* Den Browser bitten, die Daten nicht von selbst zu löschen. */
navigator.storage?.persist?.().catch(() => {});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

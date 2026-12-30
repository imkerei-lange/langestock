/* Service Worker: App ohne Internet und Fotos aus der Datenbank. build.mjs setzt Version und Dateiliste ein. */
const VERSION = 'langestock-7343eef589';
const DATEIEN = ["./","abgleich.js","aendern.js","ansichten.js","app.js","drivefenster.js","felder.js","formular.js","formulare.js","fotos.js","geraet.js","helfer.js","icon-180.png","icon-192.png","icon-512.png","installation.js","logo.png","manifest.webmanifest","milbenkurve.js","sicherung.js","sicherungsfenster.js","speicher.js","style.css","symbole.js","tabelle.js","tastatur.js","umstellung.js","volkfoto.js","zeichnen.js","ziehen.js","zip.js","zustand.js"];

self.addEventListener('install', ereignis => {
  const holen = async () => {
    const lager = await caches.open(VERSION);
    await lager.addAll(DATEIEN.map(datei => new Request(datei, { cache: 'reload' })));
    await self.skipWaiting();
  };
  ereignis.waitUntil(holen());
});

self.addEventListener('activate', ereignis => {
  const aufraeumen = async () => {
    const alte = (await caches.keys()).filter(name => name.startsWith('langestock-') && name !== VERSION);
    await Promise.all(alte.map(name => caches.delete(name)));
    await self.clients.claim();
  };
  ereignis.waitUntil(aufraeumen());
});

/** Liest ein Foto aus IndexedDB (siehe speicher.js), 404 wenn es fehlt. */
const foto = id =>
  new Promise(ok => {
    const fehlt = () => ok(new Response('', { status: 404 }));
    const anfrage = indexedDB.open('langestock', 1);
    // Die Datenbank legt nur die App an, nie der Service Worker.
    anfrage.onupgradeneeded = () => anfrage.transaction.abort();
    anfrage.onerror = fehlt;
    anfrage.onsuccess = () => {
      const db = anfrage.result;
      try {
        const lesen = db.transaction('files').objectStore('files').get(id);
        lesen.onerror = fehlt;
        lesen.onsuccess = () => {
          db.close();
          const datei = lesen.result;
          if (datei?.buf) ok(new Response(datei.buf, { headers: { 'content-type': datei.type } }));
          else fehlt();
        };
      } catch {
        db.close();
        fehlt();
      }
    };
  });

/** Erst aus dem Lager, sonst aus dem Netz. Jeder Seitenaufruf bekommt die Startseite. */
const ausLager = async anfrage => {
  const lager = await caches.open(VERSION);
  const gesucht = anfrage.mode === 'navigate' ? './' : anfrage;
  return (await lager.match(gesucht, { ignoreSearch: true })) || fetch(anfrage);
};

self.addEventListener('fetch', ereignis => {
  const adresse = new URL(ereignis.request.url);
  if (ereignis.request.method !== 'GET' || adresse.origin !== location.origin) return;
  const stelle = adresse.pathname.indexOf('/_blob/');
  ereignis.respondWith(
    stelle >= 0 ? foto(decodeURIComponent(adresse.pathname.slice(stelle + 7))) : ausLager(ereignis.request),
  );
});

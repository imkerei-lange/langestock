import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {fileURLToPath} from 'node:url';
import {chromium,devices} from 'playwright';import {serve} from '../server.mjs';import {googleAttrappe} from './google-attrappe.mjs';
const PORT=+process.env.PORT||8126,URL_=`http://localhost:${PORT}/langestock/`,FOTO=fileURLToPath(new URL('../src/icon-512.png',import.meta.url)),TMP=mkdtempSync(join(tmpdir(),'langestock-'));
let server,browser;
test.before(async()=>{server=await serve(PORT);browser=await chromium.launch()});
test.after(async()=>{await browser?.close();server?.close()});
const device=async o=>{const c=await browser.newContext({acceptDownloads:true,viewport:{width:390,height:780},...o}),p=await c.newPage();p.setDefaultTimeout(10000);p.fehler=[];p.fremd=[];p.on('pageerror',e=>p.fehler.push(e.message));p.on('request',q=>{if(!/^(http:\/\/localhost|blob:|data:)/.test(q.url()))p.fremd.push(q.url())});await p.goto(URL_);await p.waitForSelector('[data-a=news]',{state:'attached'});return p};
const home=p=>p.click('nav [data-h=voelker]');
const save=async p=>{await p.click('#dlg .pri');await p.waitForSelector('#dlg:not([open])',{state:'attached'});await p.waitForTimeout(100)};
const standort=async(p,n)=>{await p.click('[data-a=news]');await p.fill('#f-name',n);await save(p)};
const volk=async(p,n,foto)=>{await home(p);await p.click('.free:not(.blank) button');await p.fill('#f-name',n);if(foto){await p.setInputFiles('#f-files',FOTO);await p.waitForSelector('.th')}await save(p)};
const ernte=async(p,kg)=>{await p.click('[data-t=ernte]');await p.fill('#f-kg',kg);await save(p)};
const namen=p=>p.$$eval('#home .cell:not(.free) em',L=>L.map(e=>e.textContent));
const eintraege=async p=>{await home(p);await p.waitForTimeout(100);return p.locator('#main .log li').count()};
let nr=0;const sichern=async p=>{await home(p);await p.click('.back [data-ls=open]');await p.waitForSelector('[data-ls=save]:not([disabled])');const[d]=await Promise.all([p.waitForEvent('download'),p.click('[data-ls=save]')]);assert.match(d.suggestedFilename(),/^LangeStock_\d{4}-\d\d-\d\d_\d\d-\d\d-Uhr_Sicherung\.zip$/);const f=join(TMP,`s${++nr}.zip`);await d.saveAs(f);await p.click('#lsd .bar1 button');return f};
const einlesen=async(p,f,ersetzen)=>{await home(p);await p.click('.back [data-ls=open]');await p.setInputFiles('#ls-file',f);await p.waitForSelector('[data-ls=merge]');if(ersetzen){await p.click('[data-ls=all]');await p.click('[data-ls=all]')}else await p.click('[data-ls=merge]');await p.waitForFunction(()=>/übernommen|aktuell/.test(document.querySelector('#ls2').textContent));await p.click('#lsd .bar1 button');await p.waitForTimeout(150)};

test('läuft ohne Internet, mit Fotos und ohne fremde Adressen',async()=>{const p=await device();await standort(p,'Dach');await volk(p,'Emma',true);
 await p.waitForFunction(()=>navigator.serviceWorker.controller);await p.context().setOffline(true);await p.reload();await home(p);await p.waitForSelector('.cell .pic img');await p.waitForTimeout(200);
 assert.deepEqual(await namen(p),['Emma']);assert.ok(await p.$eval('.ph img',i=>i.naturalWidth)>0);assert.deepEqual(p.fremd,[]);assert.deepEqual(p.fehler,[]);await p.context().close()});

test('Sicherung gleicht zwei Geräte ab, auch Löschungen',async()=>{const a=await device(),b=await device({viewport:{width:1200,height:800}});await standort(a,'Dach');await volk(a,'Emma',true);await ernte(a,'4,5');
 const alt=await sichern(a);await einlesen(b,alt);assert.deepEqual(await namen(b),['Emma']);assert.equal(await eintraege(b),1);
 await b.click('.cell button >> nth=0');await b.click('[data-a=editv]');await b.fill('#f-name','Emma2');await save(b);
 await home(a);await a.click('#main .log .ed');await a.click('[data-a=rm]');await a.waitForSelector('#dlg:not([open])',{state:'attached'});
 await einlesen(b,await sichern(a));assert.deepEqual(await namen(b),['Emma2']);assert.equal(await eintraege(b),0);
 await einlesen(b,alt,true);assert.deepEqual(await namen(b),['Emma']);assert.equal(await eintraege(b),1);
 await a.context().close();await b.context().close()});

test('Volk zieht per Ziehen an einen anderen Standort',async()=>{const p=await device({viewport:{width:1200,height:800}});await standort(p,'Dach');await volk(p,'Emma');await home(p);await standort(p,'Garten');await p.click('#sites button >> nth=0');
 const m=async s=>{const b=await p.locator(s).first().boundingBox();return[b.x+b.width/2,b.y+b.height/2]};const x=await m('.cell button'),y=await m('#sites button >> nth=1');await p.mouse.move(...x);await p.mouse.down();await p.mouse.move(...y,{steps:6});await p.mouse.up();await p.waitForTimeout(200);
 assert.equal(await p.textContent('#sites button[aria-pressed=true]'),'Garten 1');await p.context().close()});

test('kaputte Datei ändert nichts',async()=>{const p=await device();await standort(p,'Dach');const f=join(TMP,'kaputt.zip');writeFileSync(f,'PKkaputt');await home(p);await p.click('.back [data-ls=open]');await p.setInputFiles('#ls-file',f);await p.waitForFunction(()=>/keine LangeStock-Sicherung/.test(document.querySelector('#ls2').textContent));await p.context().close()});

test('zehn Völker sind die Grenze',async()=>{const p=await device();await standort(p,'Dach');for(let i=1;i<=10;i++)await volk(p,'V'+i);await home(p);await p.waitForTimeout(100);assert.equal((await namen(p)).length,10);assert.equal(await p.locator('.free:not(.blank)').count(),0);await p.context().close()});

test('iPhone im Browser zeigt erst die Installation',async()=>{const p=await device(devices['iPhone 13']);assert.ok(await p.isVisible('#inst'));await p.context().close()});

test('Schieber lässt sich für alle Völker eines Standorts zusammen eintragen', async () => {
  const p = await device();
  await standort(p, 'Carport');
  for (const name of ['Links', 'Mitte', 'Rechts']) await volk(p, name);
  await home(p);
  await p.click('[data-a=schieber]');
  await p.click('#dlg .pri');
  assert.match(await p.textContent('#dlg .err'), /mindestens einem Volk/);
  for (const kopf of await p.locator('.karte summary').all()) await kopf.click();
  await p.fill('#f-tage', '3');
  await p.locator('#dlg textarea').nth(0).fill('viel Gemüll <b>');
  await p.locator('#dlg textarea').nth(2).fill('sauber');
  await p.locator('#dlg input[id^=f-milben]').nth(2).fill('12');
  assert.equal(await p.locator('.karte.voll').count(), 2);
  await p.locator('.karte summary').nth(2).click(); // zugeklappt zählt trotzdem
  await p.locator('.karte summary').nth(1).click();
  assert.ok(await p.locator('.karte').nth(0).evaluate(k => k.scrollHeight - k.clientHeight < 2), 'offene Karte ist abgeschnitten');
  if (process.env.BILD) await p.screenshot({ path: process.env.BILD + '-karten.png' });
  await save(p);
  assert.equal(await eintraege(p), 2); // die Mitte blieb leer
  const zeilen = (await p.$$eval('#main .log li', L => L.map(e => e.textContent))).sort();
  assert.match(zeilen.find(z => /Volk 1 · Links/.test(z)), /viel Gemüll <b>/);
  assert.match(zeilen.find(z => /Volk 3 · Rechts/.test(z)), /4 Milben\/Tag.*sauber/s);
  assert.deepEqual(p.fehler, []);
  await p.context().close();
});

test('Speichern bleibt über der Bildschirmtastatur sichtbar', async () => {
  const p = await device();
  await standort(p, 'Carport');
  await volk(p, 'Emma');
  await p.click('[data-t=durchsicht]');
  await p.focus('#f-ntitle');
  await p.waitForTimeout(300); // die Bewegung beim Öffnen abwarten
  const lage = () =>
    p.evaluate(() => {
      const kasten = e => e.getBoundingClientRect();
      const knopf = kasten(document.querySelector('#dlg .pri'));
      const feld = kasten(document.activeElement);
      const kopf = kasten(document.querySelector('#dlg .bar1'));
      return { knopf: knopf.bottom, feldOben: feld.top, feldUnten: feld.bottom, fuss: knopf.top, kopf: kopf.top };
    });
  assert.equal((await lage()).kopf, 0); // das Fenster selbst darf nicht wegrutschen
  // Wie auf dem iPhone: Der sichtbare Bereich schrumpft und verschiebt sich, die Seite bleibt gleich.
  await p.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { get: () => 400, configurable: true });
    Object.defineProperty(visualViewport, 'offsetTop', { get: () => 60, configurable: true });
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await p.waitForTimeout(300);
  const offen = await lage();
  assert.equal(offen.kopf, 60);
  assert.ok(offen.knopf <= 460, 'Speichern liegt über der Tastatur');
  assert.ok(offen.feldOben > 60 && offen.feldUnten <= offen.fuss, 'das Feld ist zu sehen');
  await p.context().close();
});

const verbunden = p => p.waitForFunction(() => /Abgeglichen/.test(document.querySelector('#home [data-drivestand]')?.textContent));
const anGoogle = async (p, google) => {
  await p.context().route('https://script.google.com/**', async r =>
    r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: google.anfrage(r.request().postData()) }),
  );
};
const verbinden = async (p, code) => {
  await home(p);
  await p.click('[data-drv=open]');
  await p.fill('#drv-url', code);
  await p.click('[data-drv=connect]');
};
const jetztAbgleichen = async p => {
  await home(p);
  await p.click('[data-drv=open]');
  const vorher = await p.evaluate(() => localStorage.getItem('ls-drivezeit'));
  await p.click('[data-drv=sync]');
  await p.waitForFunction(v => localStorage.getItem('ls-drivezeit') !== v, vorher);
  await verbunden(p);
  await p.click('#drv .bar1 button');
  await p.waitForTimeout(100);
};

test('Google Drive gleicht zwei Geräte ab, mit Fotos, Löschungen und ohne Netz', async () => {
  const google = googleAttrappe();
  const code = google.url + '#' + google.schluessel;
  const a = await device();
  const b = await device({ viewport: { width: 1200, height: 800 } });
  await anGoogle(a, google);
  await anGoogle(b, google);
  await standort(a, 'Carport');
  await volk(a, 'Emma', true);
  await ernte(a, '4,5');

  await verbinden(a, google.url + '#falsch');
  await a.waitForFunction(() => /Schlüssel stimmt nicht/.test(document.querySelector('#drv-msg').textContent));
  await a.click('#drv .bar1 button');
  await verbinden(a, 'https://example.com/macros/s/x/exec#y');
  await a.waitForFunction(() => /Adresse muss/.test(document.querySelector('#drv-msg').textContent));
  await a.click('#drv .bar1 button');

  await verbinden(a, code);
  await verbunden(a);
  await a.click('#drv .bar1 button');
  assert.equal(google.dateien().filter(n => n.endsWith('.jpg')).length, 1);

  await verbinden(b, code);
  await verbunden(b);
  await b.click('#drv .bar1 button');
  assert.deepEqual(await namen(b), ['Emma']);
  assert.equal(await eintraege(b), 1);
  await b.waitForFunction(() => document.querySelector('.ph img')?.naturalWidth > 0);

  // Von selbst: b ändert, a holt es beim nächsten Abgleich
  const vorher = await b.evaluate(() => localStorage.getItem('ls-drivezeit'));
  await b.click('.cell button >> nth=0');
  await b.click('[data-a=editv]');
  await b.fill('#f-name', 'Emma2');
  await save(b);
  await b.waitForFunction(v => localStorage.getItem('ls-drivezeit') !== v, vorher);
  await jetztAbgleichen(a);
  assert.deepEqual(await namen(a), ['Emma2']);

  // Ohne Netz weiterarbeiten, danach nachholen; Löschen kommt auch an
  await a.context().setOffline(true);
  await home(a);
  await a.click('#main .log .ed');
  await a.click('[data-a=rm]');
  await a.waitForSelector('#dlg:not([open])', { state: 'attached' });
  assert.equal(await eintraege(a), 0);
  await a.context().setOffline(false);
  await jetztAbgleichen(a);
  await jetztAbgleichen(b);
  assert.equal(await eintraege(b), 0);

  // Ordner in Drive gelöscht: die Geräte füllen ihn wieder auf und verlieren nichts
  google.allesWegwerfen();
  await jetztAbgleichen(a);
  assert.deepEqual(await namen(a), ['Emma2']);
  assert.ok(google.dateien().includes('daten.json'));
  assert.equal(google.dateien().filter(n => n.endsWith('.jpg')).length, 1);

  assert.deepEqual([...a.fehler, ...b.fehler], []);
  await a.context().close();
  await b.context().close();
});

/** Aus dem offenen Volksformular heraus. */
const aufloesen = async (p, ende) => {
  await p.click('[data-a=rm]');
  await p.click('[data-a=rm]'); // „Wirklich auflösen?“
  await p.click('#dlg [data-k=ende] >> text=' + ende);
  await save(p);
};

const inhalt = p =>
  p.evaluate(
    () =>
      new Promise(ok => {
        const anfrage = indexedDB.open('langestock');
        anfrage.onsuccess = () => {
          const alle = anfrage.result.transaction('docs').objectStore('docs').getAll();
          alle.onsuccess = () => ok(alle.result.filter(z => z.d).map(z => ({ k: z.k, ...z.d })));
        };
      }),
  );

test('Schieberfotos, Milbenkurve und Nachkontrolle gehören zum richtigen Volk', async () => {
  const p = await device();
  await standort(p, 'Carport');
  await volk(p, 'Links');
  await volk(p, 'Rechts');
  for (const [datum, milben] of [['2026-10-01', '40'], ['2026-10-20', '8']]) {
    await home(p);
    await p.click('[data-a=schieber]');
    await p.fill('#f-date', datum);
    await p.fill('#f-tage', '4');
    for (const kopf of await p.locator('.karte summary').all()) await kopf.click();
    await p.locator('#dlg input[id^=f-milben]').nth(1).fill(milben);
    await p.locator('#dlg input[type=file]').nth(1).setInputFiles(FOTO);
    await p.waitForSelector('.th');
    await p.locator('#dlg input[type=file]').nth(0).setInputFiles([FOTO, FOTO]);
    await p.waitForFunction(() => document.querySelectorAll('.th').length === 3);
    await p.click('#dlg [data-k=kontrolle] >> text=In 1 Woche');
    await save(p);
  }
  const docs = await inhalt(p);
  const id = name => docs.find(d => d.name === name).k.split('/')[1];
  const von = name => docs.filter(d => d.type === 'schieber' && d.volk === id(name));
  assert.deepEqual(von('Links').map(e => [e.photos.length, e.milben]), [[2, undefined], [2, undefined]]); // nur Fotos
  assert.deepEqual(von('Rechts').map(e => [e.photos.length, e.milben]).sort(), [[1, 40], [1, 8]]);
  assert.deepEqual(docs.filter(d => d.k.startsWith('tasks/')).map(d => d.due).sort(), ['2026-10-08', '2026-10-27']);

  await p.click('.cell button >> nth=1');
  assert.match(await p.textContent('#kurvenwert'), /20\. Okt.*2 Milben\/Tag \(8 in 4 Tagen\)/);
  await p.locator('.kurve g').nth(0).click();
  assert.match(await p.textContent('#kurvenwert'), /10 Milben\/Tag/);
  assert.equal(await p.locator('.galerie img').count(), 2);
  await p.goto(URL_ + '#volk-' + id('Links'));
  await p.waitForTimeout(200);
  assert.equal(await p.locator('.kurve').count(), 0); // ohne Zählung keine Kurve
  assert.equal(await p.locator('.galerie img').count(), 4);
  assert.deepEqual(p.fehler, []);
  await p.context().close();
});

test('Foto am Volk kommt auf die Kachel, Herkunft verknüpft beide Völker', async () => {
  const p = await device();
  await standort(p, 'Carport');
  await volk(p, 'Mutter');
  await volk(p, 'Ableger');
  await p.click('[data-a=editv]');
  await p.click('#dlg [data-k=eltern]');
  await save(p);
  assert.match(await p.textContent('.stamm'), /Stammt ab von.*Mutter/s);
  const [wahl] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-a=volkfoto]')]);
  await wahl.setFiles(FOTO);
  await p.waitForSelector('.galerie img');
  await p.waitForSelector('#home .cell .pic img', { state: 'attached' });
  // Weiteres Bearbeiten darf Herkunft und Bild nicht verlieren.
  await p.click('[data-a=editv]');
  await p.fill('#f-ort', 'links');
  await save(p);
  const docs = await inhalt(p);
  const kind = docs.find(d => d.name === 'Ableger');
  assert.deepEqual(kind.eltern, [docs.find(d => d.name === 'Mutter').k.split('/')[1]]);
  assert.ok(kind.photo);
  await p.click('.stamm button');
  await p.waitForFunction(() => /Mutter/.test(document.querySelector('.volk h2').textContent));
  assert.match(await p.textContent('.stamm'), /Daraus gebildet.*Ableger/s);
  assert.equal(await p.locator('.galerie').count(), 0); // das Foto gehört nur zum Ableger
  assert.deepEqual(p.fehler, []);
  await p.context().close();
});

test('Schieber-Nachtrag ohne Volk: Schätzung, ungenaues Datum, spätere Zuordnung', async () => {
  const p = await device();
  await standort(p, 'Carport');
  await volk(p, 'Lebt');
  await volk(p, 'Tot');
  await p.click('[data-a=editv]');
  await aufloesen(p, 'Gestorben');
  await p.click('nav [data-h=bestand]');
  await p.click('#main [data-t=schieber]');
  assert.equal(await p.isVisible('#f-milbenbis'), false); // Obergrenze nur bei Schätzungen
  await p.fill('#f-date', '2026-10-01');
  await p.click('#dlg [data-k=dateart] >> text=Nur Monat bekannt');
  await p.fill('#f-milben', '30');
  await p.fill('#f-tage', '4');
  await p.click('#dlg [data-k=messart] >> text=Geschätzt');
  await p.fill('#f-milbenbis', '20');
  await p.click('#dlg .pri');
  assert.match(await p.textContent('#dlg .err'), /mindestens so hoch/);
  await p.fill('#f-milbenbis', '40');
  await p.fill('#f-vermutung', 'vielleicht brutfrei');
  await p.setInputFiles('#f-files', FOTO);
  await p.waitForSelector('.th');
  await save(p);

  await p.click('[data-h=offen]');
  const text = await p.textContent('#main .log li');
  assert.match(text, /Noch ohne Volk, Oktober 2026, Tag unbekannt/);
  assert.match(text, /7,5–10 Milben\/Tag \(geschätzt\)/);
  assert.match(text, /Vermutung: vielleicht brutfrei/);
  await p.click('.waehlen');
  await p.click('#dlg [data-k=fuervolk] >> text=Tot'); // auch ein aufgelöstes Volk
  await save(p);
  await p.waitForFunction(() => /Alles ist einem Volk zugeordnet/.test(document.querySelector('#main').textContent));

  const docs = await inhalt(p);
  const eintrag = docs.find(d => d.type === 'schieber');
  assert.equal(eintrag.volk, docs.find(d => d.name === 'Tot').k.split('/')[1]);
  assert.deepEqual([eintrag.milben, eintrag.milbenbis, eintrag.messart, eintrag.photos.length], [30, 40, 'Geschätzt', 1]);
  assert.equal(eintrag.brutstatus, undefined); // eine Vermutung wird nie zum bestätigten Status
  assert.deepEqual(p.fehler, []);
  await p.context().close();
});

test('Eine Durchsicht für mehrere Völker, je Volk ein eigener Eintrag', async () => {
  const p = await device();
  await standort(p, 'Carport');
  for (const name of ['Links', 'Mitte', 'Rechts']) await volk(p, name);
  await home(p);
  assert.equal(await p.locator('.haupt button').count(), 2);
  await p.click('[data-a=durchsicht]');
  await p.click('#dlg .pri');
  assert.match(await p.textContent('#dlg .err'), /Welche Völker/);
  assert.equal(await p.locator('#dlg textarea[id^=f-note-]:visible').count(), 0);
  await p.click('#dlg [data-k=voelker] >> text=Links');
  await p.click('#dlg [data-k=voelker] >> text=Rechts');
  assert.equal(await p.locator('#dlg textarea[id^=f-note-]:visible').count(), 2);
  await p.locator('#dlg textarea[id^=f-note-]:visible').nth(1).fill('Königin gesehen');
  await p.locator('#dlg input[type=file]').nth(2).setInputFiles(FOTO);
  await p.waitForSelector('.th');
  await p.click('#dlg [data-k=futter] >> text=Reichlich');
  await p.fill('#f-note', 'mild, 12 Grad');
  await save(p);
  const docs = await inhalt(p);
  const von = name => docs.filter(d => d.type === 'durchsicht' && d.volk === docs.find(v => v.name === name).k.split('/')[1]);
  assert.deepEqual(von('Links').map(e => [e.futter, e.note, e.photos.length]), [['Reichlich', 'mild, 12 Grad', 0]]);
  assert.deepEqual(von('Rechts').map(e => [e.futter, e.note, e.photos.length]), [['Reichlich', 'Königin gesehen\nmild, 12 Grad', 1]]);
  assert.equal(von('Mitte').length, 0);
  assert.ok(!Object.keys(von('Rechts')[0]).some(k => /^note-|voelker|gemeinsam/.test(k)));
  assert.deepEqual(p.fehler, []);
  await p.context().close();
});

test('Nummern bleiben fest, die Völkerübersicht zeigt Herkunft und Ende', async () => {
  const p = await device();
  await standort(p, 'Carport');
  await volk(p, '');
  await volk(p, '');
  await p.click('[data-a=editv]');
  await p.click('#dlg [data-k=art] >> text=Schwarm');
  await p.click('#dlg [data-k=eltern]');
  await save(p);
  await p.click('[data-a=editv]');
  await aufloesen(p, 'Gestorben');
  await home(p);
  await p.click('.free:not(.blank) button');
  assert.equal(await p.inputValue('#f-nr'), '3'); // die 2 ist verbraucht
  await p.fill('#f-nr', '2');
  await p.click('#dlg .pri');
  assert.match(await p.textContent('#dlg .err'), /Volk 2 gab es schon.*frei ist 3/);
  await p.fill('#f-nr', '3');
  await save(p);
  await p.click('nav [data-h=bestand]');
  await p.waitForSelector('.bestand');
  const zeilen = await p.$$eval('.bestand li', L => L.map(e => e.textContent));
  assert.equal(zeilen.length, 3);
  assert.match(zeilen[0], /Geschwärmt, daraus Volk 2/);
  assert.match(zeilen[2], /Schwarm.*Gestorben.*Stammt aus Volk 1/s);
  await p.click('.bestand li:last-child button >> nth=-1');
  await p.click('[data-a=editv]');
  await p.click('[data-a=back]');
  await p.waitForSelector('#dlg:not([open])', { state: 'attached' });
  const zwei = (await inhalt(p)).find(d => d.nr === 2);
  assert.deepEqual([zwei.weg, zwei.ende], [null, null]);
  await p.click('nav [data-h=jahr]');
  assert.match(await p.textContent('.bilanz'), /Durchsichten0/);
  assert.deepEqual(p.fehler, []);
  await p.context().close();
});

test('Übernommene Völker verlieren den Doppelnamen, neuere Änderungen gewinnen', async () => {
  const p = await device();
  const ablegen = zeilen =>
    p.evaluate(
      liste =>
        new Promise(ok => {
          const anfrage = indexedDB.open('langestock');
          anfrage.onsuccess = () => {
            const vorgang = anfrage.result.transaction('docs', 'readwrite');
            liste.forEach(z => vorgang.objectStore('docs').put(z));
            vorgang.oncomplete = ok;
          };
        }),
      zeilen,
    );
  const v = (nr, d) => ({ k: 'colonies/imkado-x-' + nr, m: 1000, d: { nr, site: 's', weg: null, ...d } });
  await ablegen([
    { k: 'sites/s', m: 1000, d: { name: 'Carport' } },
    v(1, { name: 'Stock 1', note: 'Stocktyp: Wirtschaftsvolk.' }),
    v(3, { name: 'Stock 3', weg: '2026-11-19', note: 'Gestorben.\nStocktyp: Wirtschaftsvolk.' }),
    v(4, { name: 'Stock 4', weg: '2026-06-14', note: 'Schwarm vom 26.04.2026 aus Stock 2.' }),
    v(5, { name: 'Mischableger', note: 'Stocktyp: Ableger.' }),
    v(6, { name: 'Stock 9', note: 'Stocktyp: Ableger.' }),
    { k: 'colonies/eigen', m: 1000, d: { nr: 7, name: 'Stock 7', site: 's' } },
  ]);
  await p.reload();
  await p.waitForSelector('.cell');
  const zeilen = await p.evaluate(
    () =>
      new Promise(ok => {
        const anfrage = indexedDB.open('langestock');
        anfrage.onsuccess = () => {
          const alle = anfrage.result.transaction('docs').objectStore('docs').getAll();
          alle.onsuccess = () => ok(alle.result);
        };
      }),
  );
  const kurz = zeilen.filter(z => z.d.nr).sort((a, b) => a.d.nr - b.d.nr).map(({ d, m }) => [d.nr, d.name, d.art, d.ende, m]);
  assert.deepEqual(kurz, [
    [1, null, 'Wirtschaftsvolk', undefined, 1000.5],
    [3, null, 'Wirtschaftsvolk', 'Gestorben', 1000.5],
    [4, null, 'Schwarm', 'Unbekannt', 1000.5],
    [5, null, 'Ableger', undefined, 1000.5],
    [6, 'Stock 9', 'Ableger', undefined, 1000.5],
    [7, 'Stock 7', undefined, undefined, 1000], // selbst angelegt, bleibt
  ]);
  assert.match(zeilen.find(z => z.d.nr === 4).d.note, /aus Volk 2/);
  assert.deepEqual(p.fehler, []);
  await p.context().close();
});

test('Nummern bleiben, ein überwinterter Ableger wird zum Wirtschaftsvolk', async () => {
  const p = await device();
  await standort(p, 'Carport');
  for (let i = 0; i < 2; i++) {
    await volk(p, '');
    await p.click('[data-a=editv]');
    await p.click('#dlg [data-k=art] >> text=Ableger');
    await p.fill('#f-seit', '2026-05-16');
    await save(p);
  }
  await p.click('[data-a=editv]');
  await p.click('[data-a=rm]');
  await p.click('[data-a=rm]');
  await p.click('#dlg [data-k=ende] >> text=Gestorben');
  await p.fill('#f-weg', '2027-01-20'); // im Winter gestorben
  await save(p);
  const am = async tag => {
    await p.clock.setFixedTime(new Date(tag + 'T12:00:00'));
    await p.goto(URL_ + '#bestand');
    await p.reload();
    await p.waitForSelector('.bestand');
    return p.$$eval('.bestand li', L => L.map(e => [e.querySelector('b').textContent, /2026 als Ableger gestartet/.test(e.textContent)]));
  };
  assert.deepEqual(await am('2027-02-28'), [['Ableger', false], ['Ableger', false]]);
  assert.deepEqual(await am('2027-03-01'), [['Wirtschaftsvolk', true], ['Ableger', false]]);
  assert.equal((await inhalt(p)).find(d => d.nr === 1).art, 'Ableger'); // die Herkunft bleibt gespeichert
  assert.deepEqual(p.fehler, []);
  await p.context().close();
});

test('Schieber sauber eingesetzt: Völker aus zwei Standorten, Erinnerung in 3 Tagen', async () => {
  const p = await device();
  await standort(p, 'Carport');
  await volk(p, 'A');
  await volk(p, 'B');
  await home(p);
  await standort(p, 'Köbach');
  await volk(p, 'C');
  await home(p);
  await standort(p, 'Garten'); // ohne Volk
  await home(p);
  await p.click('#sites button >> nth=0');
  await p.click('[data-a=schieber]');
  await p.click('[data-a=eingesetzt]');
  await p.waitForFunction(() => document.querySelector('#dt')?.textContent === 'Schieber sauber eingesetzt');
  await p.click('#dlg .pri');
  assert.match(await p.textContent('#dlg .err'), /mindestens ein Volk/);
  const knoepfe = p.locator('#dlg [data-m=multi]');
  assert.equal(await knoepfe.count(), 3);
  await knoepfe.nth(0).click();
  await knoepfe.nth(2).click();
  if (process.env.BILD) await p.screenshot({ path: process.env.BILD });
  await p.click('#dlg .pri');
  await p.waitForFunction(() => !document.querySelector('#dlg').open);
  const docs = await p.evaluate(
    () =>
      new Promise(fertig => {
        indexedDB.open('langestock').onsuccess = e => {
          e.target.result.transaction('docs').objectStore('docs').getAll().onsuccess = a => fertig(a.target.result);
        };
      }),
  );
  const von = name => docs.filter(z => z.k.startsWith(name + '/') && z.d).map(z => z.d);
  assert.deepEqual(von('entries').map(e => [e.type, e.aktion, e.milben]), Array(2).fill(['schieber', 'Sauber eingesetzt', undefined]));
  assert.equal(new Set(von('entries').map(e => e.volk)).size, 2);
  const tasks = von('tasks');
  assert.equal(tasks.length, 2);
  for (const a of tasks) assert.equal((Date.parse(a.due) - Date.parse(von('entries')[0].date)) / 864e5, 3);
  assert.ok(tasks.some(a => /Carport: Volk \d+\)/.test(a.title)) && tasks.some(a => /Köbach: Volk \d+\)/.test(a.title)));
  await p.click('[data-h=aufgaben]');
  await p.waitForSelector('.todo');
  assert.match(await p.textContent('.todo'), /(Mo|Di|Mi|Do|Fr|Sa|So)\., \d+\. \S+ \d{4} \(in 3 Tagen\)/);
  if (process.env.BILD) await p.screenshot({ path: process.env.BILD + '-aufgaben.png' });
  await p.click('[data-h=jahr]');
  await p.waitForSelector('.bilanz');
  assert.match(await p.textContent('.bilanz'), /Gemülldiagnosen0/);
  await p.context().close();
});

test('Kacheln tauschen und frei setzen, Auflösen fragt nach, Bearbeiten bleibt im Rahmen', async () => {
  const p = await device({ viewport: { width: 375, height: 760 } });
  await standort(p, 'Carport');
  for (const n of ['A', 'B', 'C']) await volk(p, n);
  await home(p);
  const plaetze = () => p.$$eval('#home .cell[data-slot]:not(.free)', L => L.map(c => c.dataset.slot + c.querySelector('em').textContent));
  const mitte = async s => {
    const b = await p.locator(s).boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const ziehe = async (von, nach) => {
    await p.waitForSelector('body[data-r=voelker] #home .cell[data-slot]');
    await p.mouse.move(...(await mitte(`#home .cell[data-slot="${von}"]>button`)));
    await p.mouse.down();
    await p.mouse.move(10, 300, { steps: 3 }); // hebt an, die freien Plätze erscheinen
    await p.mouse.move(...(await mitte(`#home .cell[data-slot="${nach}"]>button`)), { steps: 6 });
    if (process.env.BILD) await p.screenshot({ path: process.env.BILD + '-ziehen.png' });
    await p.mouse.up();
    await p.waitForTimeout(500);
  };
  await ziehe(0, 2);
  assert.deepEqual(await plaetze(), ['0C', '1B', '2A']);
  await ziehe(1, 6);
  assert.deepEqual(await plaetze(), ['0C', '2A', '6B']);

  await p.click('#home .cell[data-slot="2"]>button');
  await p.click('[data-a=editv]');
  await p.fill('#f-name', 'Ein sehr langer Spitzname für das Volk');
  await p.fill('#f-ort', 'hinten links auf den Holzbalken');
  await save(p);
  await home(p);
  assert.deepEqual((await plaetze()).map(x => x[0]), ['0', '2', '6']); // Bearbeiten behält den Platz

  await p.click('#home .cell[data-slot="2"]>button');
  await p.waitForSelector('.volk [data-a=editv]');
  const lage = await p.evaluate(() => {
    const knopf = document.querySelector('.volk [data-a=editv]');
    return [knopf.getBoundingClientRect().right, document.querySelector('.volk').getBoundingClientRect().right, knopf.scrollWidth - knopf.clientWidth];
  });
  assert.ok(lage[0] <= lage[1] && lage[2] < 1, 'Bearbeiten ragt heraus: ' + lage);
  if (process.env.BILD) await p.screenshot({ path: process.env.BILD + '-volk.png' });
  await p.click('[data-a=editv]');
  await p.click('[data-a=rm]');
  assert.equal(await p.textContent('#dlg [data-a=rm]'), 'Wirklich auflösen?');
  assert.doesNotMatch(await p.textContent('#dt'), /auflösen$/);
  assert.deepEqual(p.fehler, []);
  await p.context().close();
});

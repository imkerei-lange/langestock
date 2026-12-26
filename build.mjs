// Kopiert src/ nach docs/ und trägt Version und Dateiliste in sw.js ein. GitHub Pages liefert docs/ aus.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const quelle = new URL('src/', import.meta.url);
const ziel = new URL('docs/', import.meta.url);

rmSync(ziel, { recursive: true, force: true });
mkdirSync(ziel);

const dateien = readdirSync(quelle)
  .filter(name => name !== 'sw.js')
  .sort();
const hash = createHash('sha256');
for (const name of dateien) {
  const inhalt = readFileSync(new URL(name, quelle));
  hash.update(name).update(inhalt);
  writeFileSync(new URL(name, ziel), inhalt);
}

// Die Version ändert sich mit jeder Datei. Daran erkennt das iPhone, dass es ein Update gibt.
const vorlage = readFileSync(new URL('sw.js', quelle), 'utf8');
hash.update(vorlage);
const version = hash.digest('hex').slice(0, 10);
const liste = ['./', ...dateien.filter(name => name !== 'index.html')];
writeFileSync(
  new URL('sw.js', ziel),
  vorlage.replace('%V%', version).replace('%FILES%', JSON.stringify(liste)),
);

writeFileSync(new URL('.nojekyll', ziel), '');
console.log('docs/ gebaut, Version', version);

// Kleiner Testserver: node server.mjs, dann http://localhost:8080/langestock/
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const TYPEN = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  png: 'image/png',
  webmanifest: 'application/manifest+json',
};

const antworten = (anfrage, antwort) => {
  let pfad = anfrage.url.split('?')[0].replace(/^\/langestock/, '');
  if (pfad === '/' || pfad === '') pfad = '/index.html';
  try {
    if (!/^\/[\w.-]+$/.test(pfad)) throw new Error('Nur Dateien direkt in docs/');
    const inhalt = readFileSync(new URL('docs' + pfad, import.meta.url));
    antwort.setHeader('content-type', TYPEN[pfad.split('.').pop()] || 'application/octet-stream');
    antwort.end(inhalt);
  } catch {
    antwort.statusCode = 404;
    antwort.end();
  }
};

/** Startet den Server, nur auf diesem PC erreichbar. */
export const serve = port =>
  new Promise(ok => {
    const server = createServer(antworten);
    server.listen(port, '127.0.0.1', () => ok(server));
  });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await serve(8080);
  console.log('http://localhost:8080/langestock/');
}

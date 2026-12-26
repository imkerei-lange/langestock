/* Zip ohne Kompression schreiben, unkomprimierte und mit Deflate gepackte lesen */

const LOKAL = 0x04034b50; // Kopf vor jeder Datei
const VERZEICHNIS = 0x02014b50; // Eintrag im Inhaltsverzeichnis
const ENDE = 0x06054b50; // Schluss der Zip-Datei
const UTF8_NAMEN = 0x800;

const CRC_TABELLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n;
});

const pruefsumme = bytes => {
  let c = -1;
  for (let i = 0; i < bytes.length; i++) c = (c >>> 8) ^ CRC_TABELLE[(c ^ bytes[i]) & 255];
  return ~c >>> 0;
};

/** Baut einen Zip-Kopf. Felder: [Position, Wert, Bytes], ohne Angabe 2 Bytes. */
const kopf = (laenge, felder) => {
  const sicht = new DataView(new ArrayBuffer(laenge));
  for (const [position, wert, bytes] of felder) {
    if (bytes === 4) sicht.setUint32(position, wert, true);
    else sicht.setUint16(position, wert, true);
  }
  return sicht.buffer;
};

/** Packt [[Name, Uint8Array], …] und gibt die Teile für `new File()` zurück. */
export function zipSchreiben(dateien) {
  const inhalt = [];
  const verzeichnis = [];
  let position = 0;

  const jetzt = new Date();
  const zeit = (jetzt.getHours() << 11) | (jetzt.getMinutes() << 5) | (jetzt.getSeconds() >> 1);
  const datum = ((jetzt.getFullYear() - 1980) << 9) | ((jetzt.getMonth() + 1) << 5) | jetzt.getDate();

  for (const [dateiname, bytes] of dateien) {
    const name = new TextEncoder().encode(dateiname);
    const crc = pruefsumme(bytes);
    const groesse = bytes.length;

    inhalt.push(
      kopf(30, [
        [0, LOKAL, 4],
        [4, 20],
        [6, UTF8_NAMEN],
        [10, zeit],
        [12, datum],
        [14, crc, 4],
        [18, groesse, 4],
        [22, groesse, 4],
        [26, name.length],
      ]),
      name,
      bytes,
    );
    verzeichnis.push(
      kopf(46, [
        [0, VERZEICHNIS, 4],
        [4, 20],
        [6, 20],
        [8, UTF8_NAMEN],
        [12, zeit],
        [14, datum],
        [16, crc, 4],
        [20, groesse, 4],
        [24, groesse, 4],
        [28, name.length],
        [42, position, 4],
      ]),
      name,
    );
    position += 30 + name.length + groesse;
  }

  const laenge = verzeichnis.reduce((summe, teil) => summe + teil.byteLength, 0);
  const ende = kopf(22, [
    [0, ENDE, 4],
    [8, dateien.length],
    [10, dateien.length],
    [12, laenge, 4],
    [16, position, 4],
  ]);
  return [...inhalt, ...verzeichnis, ende];
}

const entpacken = async bytes => {
  const strom = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(strom).arrayBuffer());
};

/** Liest eine Zip-Datei als Map Name -> Uint8Array. Wirft bei jeder Beschädigung. */
export async function zipLesen(puffer) {
  const sicht = new DataView(puffer);
  const bytes = new Uint8Array(puffer);
  const zahl2 = stelle => sicht.getUint16(stelle, true);
  const zahl4 = stelle => sicht.getUint32(stelle, true);
  const beschaedigt = () => new Error('Zip beschädigt');
  const dateien = new Map();

  let ende = puffer.byteLength - 22;
  while (ende >= 0 && zahl4(ende) !== ENDE) ende--;
  if (ende < 0) throw beschaedigt();

  let p = zahl4(ende + 16);
  for (let rest = zahl2(ende + 10); rest > 0; rest--) {
    if (zahl4(p) !== VERZEICHNIS) throw beschaedigt();
    const verfahren = zahl2(p + 10);
    const crc = zahl4(p + 16);
    const groesse = zahl4(p + 20);
    const nameLaenge = zahl2(p + 28);
    const lokal = zahl4(p + 42);
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLaenge));

    const start = lokal + 30 + zahl2(lokal + 26) + zahl2(lokal + 28);
    let inhalt = bytes.slice(start, start + groesse);
    if (verfahren === 8) inhalt = await entpacken(inhalt);
    else if (verfahren !== 0) throw beschaedigt();
    if (pruefsumme(inhalt) !== crc) throw beschaedigt();

    dateien.set(name, inhalt);
    p += 46 + nameLaenge + zahl2(p + 30) + zahl2(p + 32);
  }
  return dateien;
}

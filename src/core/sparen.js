// Hauptspeicher sparen am Handy: iOS beendet Seiten, die zu viel davon belegen, ohne Fehlermeldung. Am Rechner gibt jede Funktion ihr Argument unverändert zurück.
//   einmal(tex)      Bild oder Zahlen im Hauptspeicher hergeben, sobald sie auf der Grafikkarte sind. Nur für Texturen, die danach nie wieder needsUpdate bekommen
//   klein(tex, k)    gemaltes Bild auf k der Kantenlänge verkleinern (Texturkoordinaten zählen in Anteilen, sie bleiben richtig), dann wie einmal
//   netzEinmal(g)    dasselbe für die Punkte eines Netzes, das niemand mehr liest oder ändert
import { HANDY } from './handy.js';
const TEIL = globalThis.Lader?.knapp ? .5 : 1; // nach einem Absturz noch einmal halb so groß
const LEER = new Float32Array(0), LEER_IX = { 2: new Uint16Array(0), 4: new Uint32Array(0), 1: new Uint8Array(0) };

const weg = (b) => { if (!b) return; if (b.close) b.close(); else if (b.getContext) b.width = b.height = 1; else if ('data' in b) b.data = null; };
export function einmal(tex) { if (HANDY && tex) tex.onUpdate = () => { tex.onUpdate = null; weg(tex.source.data); }; return tex; }

export function klein(tex, k = .5) {
  const b = tex?.image; k *= TEIL; if (!HANDY || !(b?.width > 1)) return tex; const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k));
  const g = c.getContext('2d'); if (!g) return einmal(tex); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); tex.image = c; tex.needsUpdate = true; weg(b); return einmal(tex);
}

export function netzEinmal(g) {
  if (!HANDY) return g; if (!g.boundingSphere) g.computeBoundingSphere(); // die Kugel braucht die Punkte noch
  for (const a of Object.values(g.attributes)) a.onUpload(function () { this.array = LEER; }); g.index?.onUpload(function () { this.array = LEER_IX[this.array.BYTES_PER_ELEMENT]; }); return g;
}

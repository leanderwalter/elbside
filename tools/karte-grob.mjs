// Grober Abzug des ganzen Stadtplans für den ersten Blick: public/data/karte-grob.webp (4 m je Punkt). map-druck.js zeigt ihn, bis die scharfen Kacheln gemalt sind.
// Neu ziehen, wenn sich roads.json, water.json, ground.png oder die Häuser ändern. Braucht den Entwicklungsserver (Port 5180).   node tools/karte-grob.mjs [Ziel] [Güte 0..1]
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const ziel = process.argv[2] ?? 'public/data/karte-grob.webp', guete = +(process.argv[3] ?? .55), b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage(); setTimeout(() => { console.log('Zeit um'); process.exit(3); }, 200e3).unref();
await p.goto('http://localhost:5180/data/meta.json'); const r = await p.evaluate(async (q) => {
  const { Maler, STUFEN, KACHEL } = await import('/src/ui/map-maler.js'), { X0, X1, Z0, Z1 } = await import('/src/core/geo.js'), zeit = { stufe2: [] }, t0 = performance.now(), M = new Maler({ basis: location.origin + '/', k: 1 }), seit = (t) => Math.round(performance.now() - t); await M.laden(); zeit.laden = seit(t0);
  const l = 2, m = STUFEN[l], c = Object.assign(document.createElement('canvas'), { width: (X1 - X0) / m, height: (Z1 - Z0) / m }), g = c.getContext('2d');
  for (let j = 0; j * KACHEL < c.height; j++) for (let i = 0; i * KACHEL < c.width; i++) { const t = performance.now(); g.drawImage(await M.kachel(l, i, j), i * KACHEL, j * KACHEL); zeit.stufe2.push(seit(t)); }
  let t = performance.now(); await M.kachel(1, 1, 1); zeit.stufe1warm = seit(t); const x = 300, z = 0; for (const s of [3, 4, 5]) { t = performance.now(); const S = KACHEL * STUFEN[s]; await M.kachel(s, Math.floor((x - X0) / S), Math.floor((z - Z0) / S)); zeit['altstadtStufe' + s] = seit(t); }
  return { zeit, breite: c.width, hoehe: c.height, bild: c.toDataURL('image/webp', q).split(',')[1] };
}, guete);
const d = Buffer.from(r.bild, 'base64'); writeFileSync(ziel, d); console.log(JSON.stringify(r.zeit), `${r.breite} × ${r.hoehe}, ${Math.round(d.length / 1024)} KB -> ${ziel}`); await b.close(); process.exit(0);

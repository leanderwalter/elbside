// Stadion im Volkspark, Sportplatz Reinsdorf und Kaufland: Lagen, Maße und das Gelände darunter. Nur Daten und Rechnen (kein three, kein DOM): world/planum.js ruft planieren() vor Netz und Bewuchs,
// ui/map-maler.js ruft boeden() im Worker, landmarks/sportplaetze.js, landmarks/kaufland.js und vehicles/parking.js lesen die Maße.
// Örtliche Koordinaten je Platz: b quer (rechts), l längs; Welt = Mitte + b·(cos h, -sin h) + l·(sin h, cos h), also genau rotation.y = h.
import { X0, Z0 } from '../core/geo.js';
import { hofKlassen } from '../landmarks/schule/hof-boden-form.js';

const platz = (o) => { const C = Math.cos(o.h), S = Math.sin(o.h); return { ...o, welt: (b, l) => [o.x + b * C + l * S, o.z - b * S + l * C], ort: (x, z) => { const X = x - o.x, Z = z - o.z; return [X * C - Z * S, X * S + Z * C]; } }; };
/** Abstand zum gerundeten Rechteck (halbe Breite B, halbe Länge L, Eckradius R), innen negativ */
export const oval = (b, l, B, L, R) => { const u = Math.abs(b) - B + R, v = Math.abs(l) - L + R; return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - R; };

/** Stadion im Volkspark, am Luftbild eingemessen: B, L, R sind die Innenkante der Laufbahn, feld der Rasenplatz [halbe Breite, halbe Länge, Mitte l]. Der Platz fällt ganz leicht nach Südwesten, so wie draußen */
export const VOLKSPARK = platz({ x: -3354.4, z: -1558.6, h: .548, B: 38.5, L: 75.5, R: 32, bahn: 5, feld: [32, 50, -2], y: (b, l) => 13.72 + .0046 * b - .004 * l, rang: { b: 45.2, t: 1.5, h: .29, n: 5, l0: -52, l1: 46 } /* Stehtraversen auf dem Wall im Nordosten: Stufentiefe t, Stufenhöhe h */ });
export const REINSDORF = platz({ x: -2931.7, z: -2805.95, h: -1.23, B: 29.65, L: 48.65, R: .5, feld: [27, 44, 0], y: () => 31.4 });
/** Kaufland: b an den Fahrgassen entlang zur Leschenbergstraße hin, l vom Eingang weg nach Süden; Mitte ist die Ecke am Kopf der mittleren Gasse */
export const KAUFLAND = platz({ x: 1500.5, z: -1456.6, h: -.6, gassen: [50.4, 32.6, 17.3, 0, -16.2, -33.8, -48.1] });

// Hallen (Umriss aus dem Gebäudebestand, dahinter wie weit der Geländebuckel herausquoll) und die Grube an der Laderampe
const HALLEN = [
  [[1456.3, -1497.4, 1487, -1476.1, 1491.1, -1482, 1494.7, -1482.4, 1500.3, -1478.7, 1523.5, -1512.2, 1486.7, -1538.2, 1494, -1548.8, 1480.5, -1558.3, 1444.8, -1506.8], 5.8],
  [[1501.6, -1559.7, 1486.7, -1538.2, 1533.6, -1505, 1534.5, -1513.3, 1538.4, -1514.2, 1548.5, -1506.9, 1557.4, -1515.2, 1551.1, -1519.6, 1554, -1523.7, 1544.5, -1530.2, 1552.4, -1541.3, 1534.2, -1553.9], 5.8],
  [[1499.2, -1463.4, 1506.8, -1474.3, 1494.7, -1482.4, 1487, -1476.1, 1488.2, -1471], 5.8],
  [[1415.6, -1446.9, 1443, -1427.6, 1476.2, -1468.6, 1441.6, -1492.8, 1412.8, -1455.1], 9],
  [[1466, -1446, 1474, -1440, 1498, -1457, 1499, -1466, 1478, -1476, 1470, -1468], 4],
];
const innen = (p, x, z) => { let r = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) r = !r; return r; };
const abstand = (p, x, z) => { if (innen(p, x, z)) return 0; let d = 1e9; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const a = p[i] - p[j], c = p[i + 1] - p[j + 1], t = Math.min(1, Math.max(0, ((x - p[j]) * a + (z - p[j + 1]) * c) / (a * a + c * c))); d = Math.min(d, Math.hypot(x - p[j] - a * t, z - p[j + 1] - c * t)); } return d; };

const W = 2561, KW = 5120, RAND = 7;
const raster = (x, z, r, s, f) => { for (let j = Math.floor((z - r - Z0) / s); j <= (z + r - Z0) / s; j++) for (let i = Math.floor((x - r - X0) / s); i <= (x + r - X0) / s; i++) f(i, j); };
/** Gelände glattziehen (Int16, cm, 4-m-Raster) */
export function planieren(h) {
  for (const P of [VOLKSPARK, REINSDORF]) raster(P.x, P.z, 100, 4, (i, j) => {
    const [b, l] = P.ort(X0 + i * 4, Z0 + j * 4), a = P.bahn ?? 0, d = oval(b, l, P.B + a, P.L + a, P.R + a) - 2.9 /* halbe Rasterdiagonale: bis zur Kante wirklich eben */; if (d >= RAND) return; const q = j * W + i, R = P.rang; let y = P.y(b, l) * 100, t = Math.max(0, d) / RAND;
    if (R && b > R.b - 2 && b < R.b + R.t * R.n + 1.5 && l > R.l0 - 2 && l < R.l1 + 2) { h[q] = Math.round(y + Math.max(0, b - R.b - R.t) / R.t * R.h * 100 - (b > R.b ? 5 : 0)); return; } // eine Stufe tiefer als die Traverse, sonst schaut Gras heraus
    t = 1 - t * t * (3 - 2 * t); h[q] = Math.round(h[q] + (y - h[q]) * t); });
  // Kaufland: unter den Hallen lag das Gelände auf Dachhöhe und quoll als Sandhang vor die Wände. Jetzt läuft der Boden von draußen gerade durch
  const weg = new Set(), rand = []; raster(1484, -1492, 80, 4, (i, j) => { const x = X0 + i * 4, z = Z0 + j * 4; if (HALLEN.some(([p, r]) => abstand(p, x, z) < r)) weg.add(j * W + i); });
  for (const q of weg) for (const n of [q + 1, q - 1, q + W, q - W]) if (!weg.has(n)) rand.push(n % W, Math.floor(n / W), h[n]);
  for (const q of weg) { const i = q % W, j = Math.floor(q / W); let s = 0, n = 0; for (let k = 0; k < rand.length; k += 3) { const a = rand[k] - i, c = rand[k + 1] - j, d = a * a + c * c, w = 1 / (d * d); s += rand[k + 2] * w; n += w; } h[q] = Math.round(s / n); }
}
/** Bodenart (2-m-Raster): Sportrasen, Laufbahn, Asphalt. Auch für die Karte */
export function boeden(k) {
  for (const P of [VOLKSPARK, REINSDORF]) raster(P.x, P.z, 100, 2, (i, j) => { const [b, l] = P.ort(X0 + i * 2 + 1, Z0 + j * 2 + 1), d = oval(b, l, P.B, P.L, P.R), a = P.bahn ?? 0, R = P.rang; if (d < a + 2.6) k[j * KW + i] = a && d > 1.7 && d < 3.5 ? 4 /* nur die Mitte der Bahn, der Rand wäre im 2-m-Raster zackig */ : 9; else if (R && b > R.b && b < R.b + R.t * R.n && l > R.l0 && l < R.l1) k[j * KW + i] = 6; });
  raster(KAUFLAND.x, KAUFLAND.z, 80, 2, (i, j) => { const q = j * KW + i, [b, l] = KAUFLAND.ort(X0 + i * 2 + 1, Z0 + j * 2 + 1); if (k[q] === 4 && b > -52 && b < 40 && l > -52 && l < 57) k[q] = 7; });
  hofKlassen(k); // Schulhof der Hundertwasserschule
}

const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** Unterstände für die Einkaufswagen, an Stelle von je zwei Stellplätzen: [b, l, Öffnung zur Gasse ±1] */
export const WAGENBOXEN = [[13.5, 5.3, -1], [21, -21.4, 1], [16, 38, -1]];
/** Stellplätze am Kaufland, 2,5 x 5 m senkrecht zu den Gassen: [{ b, l, s (Seite), voll }]. Nur wo wirklich Platz ist */
export function stellplaetze(world) {
  if (stellplaetze.l) return stellplaetze.l; const K = KAUFLAND, o = [], R = world.roads; let n = 0;
  K.gassen.forEach((g, q) => { for (const s of [-1, 1]) for (let i = -14; i < 18; i++) { n++; const b = i * 2.55 + 1.3, l = g + s * 5.3; if (Math.abs(b) < 4.4 || b > 33.6 && Math.abs(l + 25) < 5 /* Stele */ || q > 3 && b < 0 || q === 6 && s < 0) continue;
    let frei = true; for (const [u, v] of [[-1.2, -2.3], [1.2, -2.3], [0, 0], [-1.2, 2.3], [1.2, 2.3]]) { const [x, z] = K.welt(b + u, l + v), r = R.nearest(x, z, 9); if (world.classAt(x, z) !== 7 || r && r.dist < r.edge.w / 2 + (r.edge.c < 6 ? 2.6 : r.edge.c > 6 ? .6 : -.45) || HALLEN.some(([p], i) => i < 4 && abstand(p, x, z) < 1.6)) { frei = false; break; } }
    if (!frei || o.some((p) => Math.abs(p.b - b) < 2.4 && Math.abs(p.l - l) < 4.7)) continue; const kiste = WAGENBOXEN.some(([u, v]) => Math.abs(u - b) < 2.6 && Math.abs(v - l) < 2); o.push({ b, l, s, kiste, voll: !kiste && hash(n, 7) < (l < 12 ? .3 : .16) && b > 0 }); } });
  return stellplaetze.l = o;
}

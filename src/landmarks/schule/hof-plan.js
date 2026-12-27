// Schulhof der Hundertwasserschule: Plan des Bodens rund ums Haus. Nur Daten und Rechnen (kein three, kein DOM), darum dürfen world.js, der Karten-Worker und die Außenanlagen ihn lesen.
// Alles örtlich wie im Haus: x Osten, z Süden, Mitte des H-Grundrisses, um 5,14° gedreht. Lagen nach dem amtlichen Luftbild (20 cm) und den Schrägbildern abgenommen.
// Reihenfolge der FLAECHEN = Reihenfolge des Malens: Was später kommt, liegt oben. Was nirgends liegt, ist Rasen.
const D = 5.14 * Math.PI / 180, CO = Math.cos(D), SI = Math.sin(D), OX = 949.76, OZ = -1117.43;
/** örtlich -> Welt und zurück */
export const welt = (x, z) => [OX + x * CO + z * SI, OZ - x * SI + z * CO];
export const ort = (X, Z) => { const a = X - OX, b = Z - OZ; return [a * CO - b * SI, a * SI + b * CO]; };
/** Drehung um y und Mittelpunkt, für Zeichenflächen und Schattierer */
export const LAGE = { x: OX, z: OZ, cos: CO, sin: SI };
/** Ausschnitt mit feinem Boden, Welt, auf dem 4-m-Raster des Geländes. Osten endet vor dem Bach, Westen und Süden reichen über die Gehwege */
export const RAHMEN = { x0: -5120 + 1503 * 4, z0: -4096 + 726 * 4, x1: -5120 + 1531 * 4, z1: -4096 + 763 * 4 };

/** Stoffe: Nummer = Reihenfolge der Malkanäle, k = Bodenklasse (world.SURFACES) */
export const STOFF = { rasen: 0, asphalt: 1, pflaster: 2, splitt: 3, erde: 4, gitter: 5, ziegel: 6 };
export const KLASSE = [3, 7, 11, 4, 2, 6, 6], HART = [0, 1, 1, 1, 0, 1, 1];

/** geschlossene Kurve durch die Punkte (Catmull-Rom), flach [x, z, …]; Punkte mit drittem Wert 1 bleiben Ecken */
export function rund(p, n = 5) {
  const o = [], m = p.length; for (let i = 0; i < m; i++) { const b = p[i], c = p[(i + 1) % m], a = b[2] ? b : p[(i + m - 1) % m], d = c[2] ? c : p[(i + 2) % m]; if (b[2] && c[2]) { o.push(b[0], b[1]); continue; }
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; for (const q of [0, 1]) o.push(.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)); } } return o;
}
/** offene Kurve durch die Punkte, [[x, z], …] */
export function linie(p, n = 6) { const o = [], m = p.length; for (let i = 0; i + 1 < m; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(m - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } } o.push(p[m - 1].slice(0, 2)); return o; }
/** Band der Breite b um eine Kurve, flach. b darf eine Funktion des Anteils 0..1 sein */
export function band(p, b) { const l = linie(p), L = [], R = [], n = l.length; l.forEach((q, i) => { const a = l[Math.max(0, i - 1)], c = l[Math.min(n - 1, i + 1)], dx = c[0] - a[0], dz = c[1] - a[1], s = Math.hypot(dx, dz) || 1, w = (typeof b === 'function' ? b(i / (n - 1)) : b) / 2; L.push(q[0] - dz / s * w, q[1] + dx / s * w); R.unshift(q[0] + dz / s * w, q[1] - dx / s * w); }); return [...L, ...R]; }
const kreis = (x, z, r, n = 32, a0 = 0, a1 = 2 * Math.PI, r0 = 0) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push(x + Math.cos(a) * r, z + Math.sin(a) * r); } if (r0) for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; o.push(x + Math.cos(a) * r0, z + Math.sin(a) * r0); } return o; };

/** Pflasterkreis vor dem Haupteingang und Mitte des Brunnens (steht am Südrand des Vorplatzes) */
export const ROSETTE = { x: 1, z: 33.6, r: 7.4 }, BRUNNEN = { x: -6, z: 48, r: 3.2 }, TOR = { x: 3.3, z: 62.6 };
/** gewundene Pflasterbänder [Punkte, Breite] */
export const BAENDER = [
  [[[-5.9, 36.8], [-8.4, 39.6], [-7.6, 42.6], [-4.4, 44], [-3.6, 46.2], [-4.6, 48]], 1.3],
  [[[7.9, 36.2], [11.6, 38.4], [16, 37.9], [20.4, 39.6], [25.2, 40.4], [29, 38], [32.6, 36.2], [37.2, 37.4], [41.6, 36]], 1.1],
  [[[-6.2, 35], [-10.6, 37.4], [-15, 37], [-19.5, 38.3], [-24.4, 36.8], [-29.4, 36.4]], .9],
  [[[-31.6, 33.4], [-30.7, 28], [-32.4, 23.4], [-30.8, 19], [-26, 17.6], [-20.4, 18.9], [-15, 17.8]], .9],
  [[[.9, -36.4], [-2.6, -39.4], [-1, -43.4], [3.8, -46], [4.6, -50.4], [1.2, -54]], 1.2],
];
/** Bauminseln: [Punkte, Stoff, wie hoch der Hügel in der Mitte wird] */
export const INSELN = [
  [[[-21.6, -57.2], [-17, -58.8], [-12.4, -56.4], [-10.6, -50.8], [-12, -44.6], [-16.4, -42], [-20.8, -43.8], [-22.6, -50]], 'erde', .45],
  [[[11.8, -52.4], [15.6, -55.4], [21, -55], [25.4, -51.4], [25.2, -46], [21.4, -43.6], [16.4, -44.4], [12.6, -47.6]], 'erde', 1.05],
  [[[9.4, 40.3], [11.4, 39.6], [13.6, 40.6], [13.9, 42.8], [12, 44], [9.8, 43]], 'erde', .4],
  [[[-13.8, 41.2], [-10.8, 40.8], [-8.9, 42.6], [-9.6, 44.6], [-12.4, 44.9], [-14.4, 43.3]], 'erde', .35],
  [[[29.2, 38.4], [31.4, 37.5], [33, 38.8], [32.4, 40.8], [30.2, 41.2]], 'erde', .3],
  [[[36, 31.6], [38.6, 30.8], [41.4, 33], [41.6, 36.4], [39.4, 37.4], [36.4, 34.6]], 'erde', .4],
  [[[34.2, -14.8], [36.4, -15.6], [38.6, -14.2], [38.8, -10.4], [36.6, -8.6], [34.4, -10.2]], 'erde', .35],
  [[[22.6, -3.6], [28, -5], [30.6, -2], [30.4, 3], [26.4, 5], [21.6, 3], [17.4, 3.8], [15.8, -.4], [18, -4]], 'erde', .5],
  [[[-30.6, -4.6], [-27, -6.8], [-22.4, -5.4], [-20.9, -.6], [-22.6, 3.4], [-26, 3.6], [-29.6, 1]], 'erde', .5],
  [[[33.4, 3.6], [38, 1.8], [44.4, 2.4], [48, 6], [46.4, 11.6], [40.6, 14.2], [35, 13.4], [32.2, 8.6]], 'erde', .6],
];
const F = (s, p) => ({ s: STOFF[s], p }), R = (s, ...p) => F(s, rund(p));
export const FLAECHEN = [
  // Gehölze: Erde und Laub
  R('erde', [-34.6, 41], [-28, 40.6], [-20, 42.6], [-17.6, 47.6], [-13, 50.6], [-6, 52.4], [-3, 55], [-3.6, 60], [-6.4, 65.4], [-18, 68.4], [-31, 71.4], [-34.2, 62], [-32.8, 51]),
  R('erde', [2.2, 52.2], [8, 50.8], [18, 51.4], [26, 50.6], [33.4, 51.8], [39, 54.6], [35, 56.4], [20, 59.4], [9.4, 61.4], [5.4, 60.6], [3.8, 56.4]),
  R('erde', [-22, 45.4], [-19, 44.2], [-18.4, 47.8], [-22.6, 49.4], [-26, 48]),
  R('erde', [-44.8, -44], [-41, -45], [-40.6, -58], [-42, -66], [-50, -68], [-49.6, -50], [-47, -40]),
  R('erde', [-44.2, -31], [-41, -29], [-40.8, -20], [-36.6, -14], [-35.8, -4], [-34.6, 8], [-35.4, 14.6], [-39.4, 13], [-41.6, 0], [-44.4, -16]),
  R('erde', [-35.6, 20.6], [-33.4, 22.6], [-33.2, 34], [-35.4, 38.6], [-37.8, 33]),
  R('erde', [30, -41], [36, -39.6], [46, -36], [48.4, -46], [48.6, -62], [44, -74], [28, -73], [25.6, -62], [29, -52]),
  R('erde', [-9, -61.4], [0, -57.6], [9, -57.2], [16, -61], [15, -70], [4, -74], [-8, -72]),
  R('erde', [-34, -63.6], [-26, -63.2], [-20.4, -66.6], [-20, -76], [-36, -76]),
  R('erde', [53.6, -72], [50, -71], [53, -30], [50.4, -8], [49, 12], [47.8, 34], [46.8, 54], [60, 54], [60, 0], [64, -72]),
  R('erde', [15.4, 6.2], [20.4, 7.6], [22, 13.2], [17.6, 15.8], [14.6, 15.4]),
  R('erde', [24.4, 21.4], [26, 17.8], [30, 18.4], [30.4, 22.2]),
  // Nordhof: heller, abgetretener Splitt auf altem Asphalt, davor am Haus ein Asphaltstreifen
  R('splitt', [-40.4, -61.6], [-33, -61.8], [-25, -61.4], [-18.4, -64.6], [-12.4, -62.4], [-6.6, -59.6], [1, -55.8], [9, -55], [14, -52], [20, -41.4], [29, -40], [33.6, -37.6], [34, -33.4, 1], [29, -34, 1], [-34, -34.2, 1], [-36.8, -40], [-40, -43]),
  R('asphalt', [-37, -39.4], [-24, -38.8], [-12, -39.8], [2, -38.6], [14, -39.6], [24, -37.6], [33.6, -37], [35, -30, 1], [31.2, -30, 1], [31.2, -32.6, 1], [-33.6, -33, 1]),
  R('asphalt', [-3.6, -45.4], [-1, -45.8], [2.2, -43.4], [3.4, -38], [-3.6, -38]),
  F('gitter', [-40.6, -56, -30.6, -56, -30.6, -42, -40.6, -42.4]), F('gitter', [-28.6, -55.4, -24, -55.4, -23.8, -46.2, -28.6, -46]),
  // Westhöfe
  F('asphalt', band([[-34.6, -39], [-35, -30], [-33.4, -22], [-31, -16], [-24, -13.4], [-20.4, -8], [-18.4, 0], [-18.8, 8]], (t) => 4.2 + 1.4 * Math.sin(t * 9))),
  R('splitt', [-39.6, -22.4], [-34, -21.6], [-29, -20.8], [-24.6, -19.4], [-24, -15.2], [-29.4, -13.6], [-25.8, -8.6], [-29, -8.4], [-34.6, -12.6], [-38.6, -15.6]),
  R('asphalt', [-34.4, 3], [-31, .8], [-27.6, 4.2], [-22, 5.2], [-20.6, -4], [-19.4, -15.4], [-16.3, -16, 1], [-16.3, 15.8, 1], [-5, 15.8, 1], [-5, 22, 1], [-28, 22, 1], [-34.6, 21.4]),
  F('asphalt', band([[-31, 17.6], [-36, 17], [-41.4, 17.2]], 4.6)), F('asphalt', band([[-31.6, 20], [-31.2, 26], [-31.4, 32], [-29.8, 36.4], [-24, 38.4], [-15, 39]], (t) => 3.2 + t * 2)),
  F('gitter', [-33.6, 4.4, -26.2, 4.6, -26.4, 15.2, -33.8, 15]),
  // Nordost- und Südosthof, Ostzufahrt mit Parkplatz
  R('splitt', [15.6, -14.6], [15.8, -18.4], [22.4, -20.6], [30.8, -21.8], [35, -22], [35.4, -4], [30, -5.6], [23, -6.2], [18, -7.4]),
  R('asphalt', [31.6, 30, 1], [31.6, 21], [26.4, 15.4], [21.4, 9.4], [19.2, 5.6], [23.6, 4.8], [29.4, 4.8], [31.8, .6], [31.4, -5], [32, -20], [31.6, -34], [36, -37.6], [38.6, -34], [37.4, -20], [36.6, -4], [34.6, 0], [32.8, 5.6], [34.2, 12.4], [40.6, 16.2], [44, 16.8], [44, 56.4, 1], [37.6, 57.4, 1], [39.4, 53], [35, 50.6], [30.4, 38], [30.6, 33]),
  F('splitt', [36.2, -36.4, 44.2, -36, 44.2, -1, 35.6, -1]), F('asphalt', band([[5, 19.6], [12, 18.9], [18, 17.4], [24, 17], [31, 19.4]], 3.4)),
  F('asphalt', band([[20.6, -17.4], [22.4, -13.6], [28, -11.6], [34, -9]], (t) => 3 + t)),
  // Vorplatz
  R('asphalt', [-17.4, 36.6], [-12, 36.2], [-5, 35.2], [2, 34.2], [8, 34.4], [14, 36.6], [22, 36.4], [28, 34], [31.6, 31.6], [36, 35.8], [43, 38], [43, 47], [38, 50], [31, 47.4], [27, 42.4], [20, 41.4], [12.6, 41.6], [9.8, 45.2], [7, 47.2], [3, 47.2], [-.6, 49.6], [-3, 51.4], [-8.6, 51.2], [-10.4, 47.8], [-9.6, 45], [-13, 41.8], [-17.6, 41.4]),
  R('gitter', [10.4, 41.8], [16, 41, 1], [27.4, 41.4, 1], [29.4, 46.6], [27, 49.8], [18, 50.6], [10.8, 50.2], [8.4, 48.4]),
  R('gitter', [28.6, 41.8, 1], [41.4, 40.8, 1], [42.6, 47], [41.4, 52.8], [37, 51.6], [31.4, 48.8]),
  F('pflaster', band([[-1.2, 49.6], [-1, 53], [.8, 56.4], [2.2, 59.4], [3.5, 64]], (t) => 3 + .5 * Math.sin(t * 7))),
  ...INSELN.map(([p, s]) => F(s, rund(p))), F('pflaster', kreis(BRUNNEN.x, BRUNNEN.z, BRUNNEN.r)),
  // Rosette: Kleinpflaster in Feldern (FELDER), dünner Rand und ein paar geschwungene Ziegelstreifen
  ...BAENDER.flatMap(([p, b]) => [F('ziegel', band(p, b + .36)), F('pflaster', band(p, b))]),
  F('ziegel', kreis(ROSETTE.x, ROSETTE.z, ROSETTE.r + .16, 48)), F('pflaster', kreis(ROSETTE.x, ROSETTE.z, ROSETTE.r, 48)),
  ...[[[[-6.2, 35.2], [-3.6, 36.6], [-1.4, 38.6], [-.6, 40.8]], .3], [[[-3.4, 38.9], [-.4, 37.6], [2.8, 37.7], [5.4, 38.6]], .26], [[[8.3, 34.6], [5.8, 36.4], [4.4, 38.6], [3.6, 40.6]], .3], [[[1, 40.6], [1.6, 38.8], [2.8, 37.6]], .22]].map(([p, b]) => F('ziegel', band(p, b))),
  F('ziegel', kreis(BRUNNEN.x, BRUNNEN.z, BRUNNEN.r + .02, 32, 0, 2 * Math.PI, BRUNNEN.r - .3)),
];
for (const f of FLAECHEN) { const b = f.b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < f.p.length; i += 2) { b[0] = Math.min(b[0], f.p[i]); b[1] = Math.min(b[1], f.p[i + 1]); b[2] = Math.max(b[2], f.p[i]); b[3] = Math.max(b[3], f.p[i + 1]); } }

/** Umriss des Hauses (Außenkante), für Abstand und Spritzwasser */
export const HAUS = [-28.42, 31.35, -28.42, 23.54, -3.63, 23.54, -3.63, 14.5, -14.76, 14.5, -14.76, -14.67, -3.63, -14.67, -3.63, -23.69, -28.42, -23.69, -28.42, -31.49, 27.88, -31.49, 30.14, -29.2, 30.13, -26, 27.8, -23.69, 2.33, -23.69, 2.33, -14.67, 13.42, -14.67, 13.42, 14.5, 2.33, 14.5, 2.33, 23.54, 30.09, 23.54, 30.12, 31.35];
/** ruhige Stellen [x, z, Halbmesser ganz ruhig, ab hier volle Wellen, Rest der Wellen 0..1]: Türen, Treppenfüße, Spielfeld, Brunnen, Fahrspuren */
export const RUHE = [
  [1, 33.4, 5, 8.5, 0], [.85, -33.6, 4, 7.5, 0], [20.6, -20, 3.4, 6, 0], [4, 20.4, 3.6, 6.5, 0], [35.5, -18, 8.5, 13, .06], [BRUNNEN.x, BRUNNEN.z, 3, 5, .1], [.5, 49.5, 2.6, 4, .2],
  [38, 26, 7, 13, .4], [38, 44, 7, 13, .5], [40, 54, 5, 9, .25], [40, -32, 6, 12, .3], [33, 6, 3, 7, .4], [2.2, 58.8, 3.4, 6, .12], [17.5, 53.2, 2.2, 4, .25], [-35.4, -49, 7, 10, .35], [-30, 10, 5, 8, .5],
];
/** gebaute Kuppen auf dem Belag [x, z, Halbmesser, Höhe] */
export const KUPPEN = [
  [-12, 38.8, 3.4, .28], [-3.6, 41.6, 3.8, .26], [4.6, 43.6, 4.2, .34], [13.6, 38.4, 3, .22], [21.6, 38.6, 4.2, .3], [-24, 37, 2.6, .22], [30.5, 44.6, 3.6, .18],
  [-31.6, 27, 3, .26], [-27, 19.4, 3.8, .22], [-19, -3, 3.2, .24], [-11, 19, 3.2, .22], [-34, -29, 3, .26], [-28, -18, 3.4, .26],
  [-6, -48, 4.6, .28], [4.6, -49, 4.2, .24], [-26.4, -40, 3.6, .26], [-13, -37, 3.2, .22], [9.4, -42, 3.8, .24], [22, -38, 3.2, .22], [-9, -57, 3.4, .22], [26, -13, 3.8, .22], [21.6, 14, 3, .22],
];
/** Mulden: nach Regen stehen dort Pfützen [x, z, Halbmesser, Tiefe] */
export const MULDEN = [[-8, 44.6, 1.7, .09], [.8, 44.9, 1.5, .08], [8.9, 41.2, 1.9, .1], [17.6, 40, 1.4, .07], [26.4, 37, 1.8, .08], [36, 47, 2.1, .08], [-31, 22.6, 1.4, .08], [-22.6, 17.6, 2, .1], [-17.8, 5.4, 1.4, .07], [-1.6, -43, 1.9, .1], [-10.4, -41.4, 1.6, .08], [11, -47, 1.8, .1], [-30, -58.6, 2, .08], [34, -27, 1.9, .06], [27, 10.6, 1.6, .08], [41, 22, 1.8, .06], [-34.6, -20, 1.5, .08]];
/** Bordsteine: Kurven am Rand des Belags [Punkte, geschlossen] */
export const BORDE = [
  ...INSELN.map(([p]) => [p, 1]),
  [[[8.2, 48.9], [11, 50.5], [18, 50.9], [27, 50.1], [31.2, 49.1], [37, 52], [39.4, 53.4]]], [[[-17.8, 41.7], [-13.2, 42.1], [-9.9, 45.2], [-10.6, 47.9], [-8.8, 51.4], [-3, 51.7]]],
  [[[44.2, 17], [44.2, 30], [44.2, 44], [44.2, 56]]], [[[-36.9, -39.8], [-40.4, -43.2], [-40.9, -52], [-40.7, -61.4]]], [[[9.2, -55.3], [1, -56.1], [-6.4, -59.9], [-12.2, -62.7]]],
];
/** Deckel und Einläufe [x, z, Art 0 Schacht rund | 1 Einlauf eckig, Drehung] */
export const DECKEL = [[22.9, 38.9, 0, .3], [-9.6, 39.6, 0, 1.1], [36.4, 27.4, 0, .2], [34.2, 41, 0, 2], [5.6, 45.8, 1, .4], [-30.8, 24.6, 1, 0], [-21.4, 20.8, 0, .7], [-18.2, -9.6, 1, .1], [-6.6, -36.4, 0, .5], [12.8, -36, 1, 0], [33.4, -29.4, 0, 1.4], [29.6, -14.6, 0, .9], [42.6, 41, 1, 0], [17, 17.9, 1, .2], [-32.4, -33, 0, .4]];
/** große Flächen in anderem Ton [Punkte, Ton −1..1]: alter grauer Asphalt neben rötlichem, im Pflaster rotbraune (−) und beige (+) Steinfelder */
export const FELDER = [
  [[[-18, 36], [-9, 35.4], [-6.2, 37.6], [-3.4, 40.4], [.8, 41.4, 1], [1.4, 48.6, 1], [-4, 51.6], [-11, 49], [-10, 44], [-18, 42]], -.62], [[[26.4, 33.6], [44, 36], [44.4, 57], [36.4, 58], [38, 50], [31, 47.6], [27.4, 42.6]], -.4], [[[30.6, 22], [44.4, 16.4], [44.4, 27], [31, 28.6]], .3],
  [[[-37, -39.6], [-14, -40, 1], [-13.4, -32, 1], [-37, -32]], -.45], [[[13.6, -40, 1], [34, -37.6], [36, -30], [13.8, -32, 1]], .28], [[[-35, 21.8], [-27, 22, 1], [-26.8, 40, 1], [-35, 38]], -.5], [[[-23, 22.4, 1], [-23, 8.6, 1], [-16, 8.4, 1], [-16, 15.8, 1], [-4.6, 15.8, 1], [-4.6, 22.4, 1]], -.35], [[[31, -20], [39.6, -21], [38.6, -36], [31, -36]], -.35],
  [[[-1.6, 38.2], [.2, 36.8], [2.1, 37.5], [2.2, 39.4], [.4, 40.2], [-1.1, 39.6]], -.9], [[[4.4, 37.6], [6.2, 37.3], [6.6, 38.6], [4.9, 39]], -.8], [[[6.4, 33], [8.8, 33.2], [8.2, 35.4], [6.6, 35]], -.7], [[[-6.6, 32.4], [-3.4, 34], [-3.8, 36.4], [-6.4, 36.2]], .55], [[[-4.4, 37.4], [-2.4, 37.6], [-1.6, 40.2], [-3, 40.4]], .7], [[[2.6, 39.2], [5, 39.2], [3.6, 41.2], [1.8, 41]], .4],
];
/** Flicken im Asphalt [x, z, Breite, Tiefe, Drehung, Ton −1..1] */
export const FLICKEN = [[-10.4, 40.8, 2.6, 1.4, .3, -.7], [2.8, 42, 3.4, 1.2, -.2, .5], [6.8, 45.2, 1.6, 1.8, .5, -.5], [18.6, 37.6, 4.2, 1.1, .08, -.8], [24.6, 38.6, 1.8, 1.8, .2, .6], [28.6, 36.8, 2.6, 1.5, -.4, -.4], [35.6, 30, 1.2, 7.5, .03, -.6], [40.4, 24, 3, 2.2, 0, .5], [38.6, 44, 1.1, 6, .1, -.6], [33.4, -26, 1.3, 9, .04, -.7], [35, -6, 2.4, 2, .2, .5], [-20, 19.6, 5.4, 1, .05, -.6], [-31.2, 29, 1.6, 2.2, .1, .5], [-18, -4, 1.2, 4.6, -.1, -.6], [-25, -36.4, 6.5, 1.1, .02, -.7], [9.6, -36.6, 3, 1.8, .1, .5], [20, -35.6, 5, 1, -.05, -.5], [-12, -35.6, 2, 2, .3, .6], [26, 13, 1.6, 2.6, .7, -.6], [41, 50.6, 2.6, 1.3, .2, -.5]];

const drin = (p, x, z) => { let r = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) r = !r; return r; };
export const imHaus = (x, z) => drin(HAUS, x, z);
/** Abstand zur Hauswand (m), im Haus 0 */
export const hausAbstand = (x, z) => { if (imHaus(x, z)) return 0; let d = 1e9; for (let i = 0, j = HAUS.length - 2; i < HAUS.length; j = i, i += 2) { const ax = HAUS[j], az = HAUS[j + 1], ex = HAUS[i] - ax, ez = HAUS[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); d = Math.min(d, (x - ax - ex * t) ** 2 + (z - az - ez * t) ** 2); } return Math.sqrt(d); };
/** Stoff (Nummer aus STOFF) an der örtlichen Stelle */
export function stoffBei(x, z) { for (let i = FLAECHEN.length - 1; i >= 0; i--) { const f = FLAECHEN[i], b = f.b; if (x > b[0] && x < b[2] && z > b[1] && z < b[3] && drin(f.p, x, z)) return f.s; } return 0; }
/** Stoffe zeilenweise in ein Weltraster der Weite s über RAHMEN füllen (Uint8, STOFF-Nummern). Schneller als stoffBei() je Zelle */
export function stoffe(s) {
  const R = RAHMEN, nx = Math.round((R.x1 - R.x0) / s), nz = Math.round((R.z1 - R.z0) / s), a = new Uint8Array(nx * nz);
  for (const f of FLAECHEN) { const p = []; let z0 = 1e9, z1 = -1e9; for (let i = 0; i < f.p.length; i += 2) { const [x, z] = welt(f.p[i], f.p[i + 1]); p.push(x, z); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let j = Math.max(0, Math.ceil((z0 - R.z0) / s - .5)); j < nz; j++) { const z = R.z0 + (j + .5) * s, xs = []; if (z > z1) break; for (let i = 0, k = p.length - 2; i < p.length; k = i, i += 2) if (p[i + 1] > z !== p[k + 1] > z) xs.push(p[i] + (p[k] - p[i]) * (z - p[i + 1]) / (p[k + 1] - p[i + 1])); xs.sort((u, v) => u - v);
      for (let q = 0; q + 1 < xs.length; q += 2) for (let i = Math.max(0, Math.ceil((xs[q] - R.x0) / s - .5)), e = Math.min(nx - 1, Math.floor((xs[q + 1] - R.x0) / s - .5)); i <= e; i++) a[j * nx + i] = f.s; } }
  return { a, nx, nz };
}

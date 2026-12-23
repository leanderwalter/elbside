// Luftrennen: die Strecke. Reine Daten und Rechnung (ohne three.js), damit man sie auch ohne Browser prüfen kann.
// Punkt: [x, z, y, art?, name?, breite?, hoehe?]  art: 'b' blaues Tor (Flügel waagerecht), 'r' rotes Tor (Messerflug), 'z' Ziel. Ohne art: nur Ideallinie. y absolut.
export const START = { x: -40, z: 690, h: .46 };
export const PUNKTE = [
  [-40, 690, 4], [-88, 594, 5],
  [-212, 352, 30, 'b', 'Bundesstraße'], [-340, 140, 50],
  [-441, -30, 62, 'b', 'Schlosskirche'], [-411, -118, 64], [-325, -152, 62],
  [-70, -66, 56, 'r', 'Markt'], [48, -66, 52], [165, -165, 48],
  [340, -420, 46, 'b', 'Lindenfeld'], [580, -760, 46],
  [800, -1030, 46, 'b', 'Plattenbau'], [868, -1165, 45],
  [962, -1216, 45, 'b', 'Hundertwasserschule'], [1062, -1150, 44], [1108, -980, 40],
  [1182, -560, 38, 'b', 'Bahnhofsviertel'],
  [1190, -140, 36, 'r', 'Hauptbahnhof'], [1168, 180, 34],
  [1105, 450, 32, 'b', 'Elbaue'], [1050, 590, 24], [975, 708, 12],
  [820, 855, 6.5], [668, 942, 6.2, 'b', 'Brücken'], [548, 990, 6.2],
  [430, 1022, 6.5, 'b', 'Freie Elbe'], [230, 1052, 7],
  [30, 1012, 8, 'r', 'Zwei Kähne'], [-190, 948, 6],
  [-400, 948, 6.5, 'b', 'Buhnenfeld'], [-620, 888, 6.5],
  [-830, 786, 9, 'r', 'Auwald'], [-1060, 726, 6],
  [-1320, 688, 6.5, 'b', 'Prallhang'], [-1560, 588, 6.5],
  [-1800, 478, 9, 'r', 'Hafenmund'], [-1985, 410, 19], [-2100, 325, 30],
  [-2225, 190, 37], [-2354, -20, 44, 'r', 'Christuskirche'], [-2500, -260, 48],
  [-2840, -590, 50, 'b', 'Gartensparte'], [-3300, -840, 56],
  [-3700, -940, 60, 'b', 'Werkstor'],
  [-3985, -962, 58, 'r', 'Turm und Tank'], [-4240, -1010, 66],
  [-4398, -1012, 72, 'b', 'Schornstein'], [-4490, -962, 74], [-4512, -868, 72], [-4450, -790, 68],
  [-4330, -752, 62, 'r', 'Stickstoff'],
  [-3900, -560, 50, 'b', 'Güterbahnhof'],
  [-3452, -318, 41, 'b', 'Werkssiedlung'],
  [-3000, -90, 42, 'b', 'Lange Zeile'],
  [-2560, 128, 38, 'r', 'Kleinwittenberg'], [-2200, 306, 32], [-2060, 354, 26],
  [-1840, 384, 10, 'b', 'Hafenspitze'], [-1600, 374, 15],
  [-1290, 384, 25, 'b', 'Elbblick'], [-1040, 410, 28], [-845, 450, 27],
  [-715, 486, 17, 'r', 'Elbwiese'], [-490, 538, 11],
  [-215, 606, 8, 'z', 'Ziel'], [60, 680, 22], [330, 740, 50],
];
export const WEITE = { b: 40, r: 15, z: 64 }, HOCH = { b: 30, r: 30, z: 30 };

/** Zentripetale Catmull-Rom-Kurve durch alle Punkte, alle SCHRITT Meter abgetastet. -> { n, L, x, y, z, h (Kurs), k (Krümmung 1/m), tore } */
export const SCHRITT = 5;
export function strecke(P = PUNKTE) {
  const roh = [], anf = [], q = (i) => P[Math.max(0, Math.min(P.length - 1, i))], D = (a, b) => Math.max(1e-3, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])) ** .5;
  for (let i = 0; i < P.length - 1; i++) {
    let a = q(i - 1), d = q(i + 2); const b = q(i), c = q(i + 1);
    if (a === b) a = [2 * b[0] - c[0], 2 * b[1] - c[1], 2 * b[2] - c[2]]; if (d === c) d = [2 * c[0] - b[0], 2 * c[1] - b[1], 2 * c[2] - b[2]];
    const t1 = D(a, b), t2 = t1 + D(b, c), t3 = t2 + D(c, d), m = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1])); anf.push(roh.length);
    for (let s = 0; s < m; s++) { const t = t1 + (t2 - t1) * s / m, r = [0, 1, 2].map((k) => { const A1 = a[k] + (b[k] - a[k]) * t / t1, A2 = b[k] + (c[k] - b[k]) * (t - t1) / (t2 - t1), A3 = c[k] + (d[k] - c[k]) * (t - t2) / (t3 - t2), B1 = A1 + (A2 - A1) * t / t2, B2 = A2 + (A3 - A2) * (t - t1) / (t3 - t1); return B1 + (B2 - B1) * (t - t1) / (t2 - t1); }); roh.push(r); }
  }
  anf.push(roh.length - 1); const w = [0]; for (let i = 1; i < roh.length; i++) w.push(w[i - 1] + Math.hypot(roh[i][0] - roh[i - 1][0], roh[i][1] - roh[i - 1][1], roh[i][2] - roh[i - 1][2]));
  const L = w[w.length - 1], n = Math.floor(L / SCHRITT) + 1, x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n), h = new Float32Array(n), k = new Float32Array(n);
  for (let i = 0, j = 0; i < n; i++) { const s = i * SCHRITT; while (j < w.length - 2 && w[j + 1] < s) j++; const t = (s - w[j]) / (w[j + 1] - w[j] || 1), a = roh[j], b = roh[j + 1]; x[i] = a[0] + (b[0] - a[0]) * t; z[i] = a[1] + (b[1] - a[1]) * t; y[i] = a[2] + (b[2] - a[2]) * t; }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); h[i] = Math.atan2(x[a] - x[b], z[a] - z[b]); }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 3), b = Math.min(n - 1, i + 3); k[i] = dreh(h[b] - h[a]) / ((b - a) * SCHRITT); }
  const tore = []; P.forEach((p, i) => { if (!p[3]) return; const s = w[anf[i]], j = Math.min(n - 1, Math.round(s / SCHRITT)); tore.push({ i: tore.length, x: p[0], z: p[1], y: p[2], art: p[3], name: p[4], b: p[5] ?? WEITE[p[3]], hoch: p[6] ?? HOCH[p[3]], s, h: h[j] }); });
  return { n, L, x, y, z, h, k, tore };
}
export const dreh = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
/** Punkt der Ideallinie bei s Metern, seitlich um q (rechts +) versetzt; schreibt in out {x,y,z,h,k} */
export function beiS(B, s, out, q = 0) { const f = Math.max(0, Math.min(B.n - 1.001, s / SCHRITT)), i = f | 0, t = f - i, l = (a) => a[i] + (a[i + 1] - a[i]) * t; out.h = B.h[i] + dreh(B.h[i + 1] - B.h[i]) * t; out.k = l(B.k); out.x = l(B.x) + Math.cos(out.h) * q; out.y = l(B.y); out.z = l(B.z) - Math.sin(out.h) * q; return out; }
/** nächste Stelle der Ideallinie, gesucht um s0 herum */
export function naechste(B, x, z, s0, vor = 60, rueck = 12) { const c = Math.round(s0 / SCHRITT); let m = 1e18, r = c; for (let i = Math.max(0, c - rueck); i <= Math.min(B.n - 1, c + vor); i++) { const d = (B.x[i] - x) ** 2 + (B.z[i] - z) ** 2; if (d < m) { m = d; r = i; } } return { s: r * SCHRITT, d: Math.sqrt(m) }; }

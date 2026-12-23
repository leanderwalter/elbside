// Strecke des Seifenkistenrennens am Teucheler Hang (Nordrand): Mittellinie, Höhe, Neigung, Breite, Hindernisse. Reines JS, auch in node nutzbar.
// s = Meter ab Start, d = Meter rechts der Mitte.
const P = [[-112, -3064], [-143, -3056], [-188, -3036], [-226, -2996], [-276, -2966], [-330, -2976], [-384, -2966], [-430, -2932], [-488, -2912], [-528, -2866], [-510, -2808], [-446, -2784], [-396, -2746], [-396, -2690], [-450, -2660], [-520, -2664], [-578, -2637], [-620, -2594], [-670, -2566], [-730, -2556]];
// Höhenplan (s, y). Erst Holzbahn auf Stelzen, ab etwa 450 m Erddamm im Feld.
const HOEHE = [[0, 53.6], [27, 53.35], [70, 47.0], [130, 45.0], [170, 43.7], [240, 41.6], [300, 39.8], [345, 38.3], [440, 35.4], [500, 34.0], [570, 32.4], [610, 31.75], [660, 31.2], [720, 30.2], [800, 28.95], [860, 28.0], [930, 27.0], [985, 25.7], [1035, 24.7], [1070, 24.6], [1118, 24.7]];
const BREIT = [[0, 6.2], [30, 6], [90, 5.4], [560, 5.4], [585, 5], [600, 3.7], [646, 3.7], [662, 5.2], [960, 5.3], [1010, 6], [1118, 7]];
export const START = 26, ZIEL = 1035, HEU = 1094, SCHEUNE = [600, 646], GRABEN = [847, 856.5], HOLZ = 455;
export const SPRUNG = [{ s: 299, l: 8, h: 1.15, d: [-9, 9] }, { s: 772, l: 7, h: .95, d: [.2, 9] }, { s: 838.5, l: 8.5, h: 1.35, d: [-9, 9] }, { s: 966, l: 7, h: .9, d: [-9, 9] }];
export const WELLEN = [[362, 407, .3, 9]];
// Seifenspur: schnell, aber glatt. [von, bis, d am Anfang, d am Ende]
export const SEIFE = [[36, 74, -2, -2], [112, 152, 2.2, -2.6], [196, 238, 3.9, 4.1], [276, 298, 0, .6], [414, 456, .4, -.3], [484, 566, 3.9, 3.9], [603, 643, -2.3, -2.3], [694, 762, 4, 3.9], [806, 837, -1.6, -.4], [902, 944, -3.9, -3.7], [990, 1032, 1.8, 0]];
export const DINGE = [
  { art: 'ballen', s: 104, d: 2.6 }, { art: 'ballen', s: 128, d: -3.2 }, { art: 'ballen', s: 141, d: 1.7 }, { art: 'pfuetze', s: 254, d: -2.2, l: 3, b: 1.6 }, { art: 'pfuetze', s: 263, d: 2.4, l: 3.2, b: 1.7 },
  { art: 'ballen', s: 420, d: -2.6 }, { art: 'ballen', s: 432, d: 2.7 }, { art: 'ballen', s: 445, d: -2.5 }, { art: 'pfuetze', s: 512, d: -1.2, l: 3.4, b: 1.8 }, { art: 'kuh', s: 624, d: 2.5 }, { art: 'pfuetze', s: 670, d: .3, l: 3.6, b: 2 },
  { art: 'ballen', s: 716, d: -1.6 }, { art: 'ballen', s: 742, d: 1.2 }, { art: 'pfuetze', s: 788, d: 2.6, l: 5, b: 2.4 }, { art: 'ballen', s: 800, d: -3.2 }, { art: 'pfuetze', s: 924, d: 1.4, l: 3.4, b: 2 }, { art: 'ballen', s: 950, d: -1.9 }, { art: 'ballen', s: 957, d: 2.6 }, { art: 'pfuetze', s: 1006, d: -2.6, l: 3.2, b: 1.8 },
];
// Krögers Heugebläse pusten von hinten: [von, bis, d]. Drei auf den letzten 150 m, das zweite zwischen zwei Ballen
export const GEBLAESE = [[886, 899, 2.3], [944, 957, .4], [1009, 1022, -1.7]], GEBL_B = 1.25;
export const HUEHNER = [[174, 3], [586, 4], [882, 4], [982, 3]]; // [s, Anzahl]
const lin = (T, s) => { let i = 1; while (i < T.length - 1 && T[i][0] < s) i++; const [a, b] = T[i - 1], [c, d] = T[i], t = Math.max(0, Math.min(1, (s - a) / (c - a))); return b + (d - b) * t; };

/** baut die Strecke; boden(x, z) = Geländehöhe (nur damit nichts im Acker versinkt) */
export function strecke(boden) {
  const roh = [], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < 40; k++) roh.push([cr(a[0], b[0], c[0], d[0], k / 40), cr(a[1], b[1], c[1], d[1], k / 40)]); } roh.push(P.at(-1));
  let p = [roh[0]], acc = 0; for (let i = 1; i < roh.length; i++) { let [x, z] = roh[i - 1], dx = roh[i][0] - x, dz = roh[i][1] - z, l = Math.hypot(dx, dz); while (acc + l >= 1) { const t = (1 - acc) / l; x += dx * t; z += dz * t; p.push([x, z]); dx = roh[i][0] - x; dz = roh[i][1] - z; l = Math.hypot(dx, dz); acc = 0; } acc += l; }
  const glatt = (a, w, n) => { for (let k = 0; k < n; k++) { const o = a.slice(); for (let i = 0; i < a.length; i++) { let s = 0, c = 0; for (let j = -w; j <= w; j++) { const q = o[i + j]; if (q != null) { s += q; c++; } } a[i] = s / c; } } return a; };
  { const X = p.map((q) => q[0]), Z = p.map((q) => q[1]), x0 = X.slice(), z0 = Z.slice(); glatt(X, 4, 3); glatt(Z, 4, 3); p = X.map((x, i) => i < 12 || i > X.length - 13 ? [x0[i], z0[i]] : [x, Z[i]]); }
  const n = p.length, T = { n, L: n - 1, x: new Float64Array(n), z: new Float64Array(n), y: null, tx: new Float64Array(n), tz: new Float64Array(n), k: null, bank: null, b: new Float64Array(n), basis: null }; const phi = [];
  for (let i = 0; i < n; i++) { T.x[i] = p[i][0]; T.z[i] = p[i][1]; const a = p[Math.max(0, i - 2)], b = p[Math.min(n - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; T.tx[i] = (b[0] - a[0]) / l; T.tz[i] = (b[1] - a[1]) / l; let f = Math.atan2(T.tx[i], -T.tz[i]); if (i) { while (f - phi[i - 1] > Math.PI) f -= 2 * Math.PI; while (f - phi[i - 1] < -Math.PI) f += 2 * Math.PI; } phi.push(f); T.b[i] = lin(BREIT, i); }
  T.k = glatt(phi.map((f, i) => (phi[Math.min(n - 1, i + 2)] - phi[Math.max(0, i - 2)]) / (Math.min(n - 1, i + 2) - Math.max(0, i - 2))), 5, 2); T.basis = glatt(phi.map((_, i) => lin(HOEHE, i)), 9, 3); T.basis = T.basis.map((y, i) => i < 24 ? lin(HOEHE, i) : y);
  T.bank = glatt(T.k.map((k, i) => i < 40 || i > 1030 ? 0 : Math.max(-.5, Math.min(.5, k * 15))), 6, 2); T.y = T.basis.map((y, i) => y + Math.abs(Math.sin(T.bank[i])) * T.b[i] * .85);
  if (boden) { T.h = T.y.map((y, i) => boden(T.x[i], T.z[i])); let m = 9; for (let i = 0; i < n; i++) for (const d of [-T.b[i] - .8, 0, T.b[i] + .8]) { const w = T.x[i] - T.tz[i] * d, q = T.z[i] + T.tx[i] * d, r = T.y[i] - d * Math.sin(T.bank[i]) - boden(w, q); if (r < m) { m = r; T.eng = [i, d, r]; } } T.luft = m; }
  const at = (A, s) => { const i = Math.max(0, Math.min(n - 2, Math.floor(s))), t = Math.max(0, Math.min(1, s - i)); return A[i] + (A[i + 1] - A[i]) * t; }; T.at = at;
  /** Höhenzuschlag durch Sprungschanzen, Wellen und Graben */
  T.zusatz = (s, d) => { let y = 0; for (const j of SPRUNG) if (s > j.s && s <= j.s + j.l && d > j.d[0] && d < j.d[1]) y += j.h * ((s - j.s) / j.l) ** 1.5; for (const [a, b, h, l] of WELLEN) if (s > a && s < b) y += h * (1 - Math.cos((s - a) / l * 2 * Math.PI)) * .5 * Math.min(1, (b - s) / 5); if (s > GRABEN[0] && s < GRABEN[1]) y -= 1.7; else if (s >= GRABEN[1] && s < GRABEN[1] + 7) y += .35 * (1 - (s - GRABEN[1]) / 7); return y; };
  T.hoehe = (s, d) => at(T.y, s) - d * Math.sin(at(T.bank, s)) + T.zusatz(s, d);
  /** Weltpunkt: o.x, o.y, o.z */
  T.ort = (s, d, h = 0, o = {}) => { const tx = at(T.tx, s), tz = at(T.tz, s); o.x = at(T.x, s) - tz * d; o.z = at(T.z, s) + tx * d; o.y = T.hoehe(s, d) + h; return o; };
  T.kurs = (s) => Math.atan2(-at(T.tx, s), -at(T.tz, s)); T.gefaelle = (s) => (at(T.basis, s - 1.5) - at(T.basis, s + 1.5)) / 3; T.seifeD = (z, s) => z[2] + (z[3] - z[2]) * ((q) => q * q * (3 - 2 * q))(Math.max(0, Math.min(1, (s - z[0]) / (z[1] - z[0]))));
  return T;
}

// Strecke des Bootsrennens unter der Elbbrücke: Ideallinie, Tore, Sandbank, stehende Wellen, Dampferweg. Reine Rechnung ohne Grafik, damit man sie auch in Node prüfen kann.
const P = [[262, 1069], [330, 1070], [400, 1065], [466, 1054], [524, 1037], [580, 1014], [634, 991], [684, 968], [722, 944], [741, 914], [733, 887], [706, 880], [668, 902], [618, 936], [562, 963], [510, 983], [478, 981], [451, 976], [430, 985], [410, 1000], [389, 1001], [368, 995], [350, 1004], [330, 1019], [302, 1022], [270, 1010], [239, 998], [209, 1009], [195, 1034], [213, 1059]];
/** Tore: s wird aus dem nächsten Punkt der Linie bestimmt; w = lichte Weite */
const TORE = [[400, 1065, 17], [524, 1037, 17], [634, 991, 17], [741, 913, 18], [618, 936, 16], [510, 983, 15], [451, 976, 15], [368, 995, 17], [240, 998, 16], [195, 1034, 18]];
/** Sandbank innen in der Ostkurve: Mitte, Halbachsen, Drehung; flach genug, dass nur Gleitfahrt trägt */
export const BANK = { x: 693, z: 943, a: 17, b: 9, r: -.72, tiefe: .42 };
/** stehende Wellen: Mitte, Richtung (Fahrtrichtung), halbe Breite quer, Höhe, Länge */
export const WELLEN = [
  { x: 556, z: 1025, b: 5.5, l: 3.4, a: .78, k: 'bruecke' }, { x: 569, z: 1019.5, b: 5.5, l: 3.2, a: .55, k: 'bruecke' },
  { x: 427, z: 976.5, b: 3.1, l: 3.5, a: 1.08, k: 'buhne' },
];
/** blaue Spur: von Tor sieben über die Buhnenwelle ins achte Tor; dritte Zahl = Höhe des Pfeils über dem Wasser */
export const SPRUNG = [[454, 976.6, .5], [444, 976.4, .5], [435, 976.5, .9], [426, 976.8, 1.8], [416, 979, 2.6], [406, 982, 2.7], [396, 985.5, 2], [386, 989, .9], [377, 992, .5]];
/** Fahrt des Dampfers: flussaufwärts zwischen Hin- und Rückweg */
export const DAMPFER = { p: [[60, 1036], [180, 1042], [300, 1044], [420, 1037], [520, 1016], [600, 986], [660, 962], [720, 925], [800, 862], [880, 790], [980, 700]], v: 5.6, s0: 98, l: 34, b: 6.4 };

const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/** glatte Linie gleichen Abstands durch die Punkte */
function linie(p, zu, schritt) {
  const n = p.length, roh = [], g = (i) => p[zu ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < (zu ? n : n - 1); i++) for (let k = 0; k < 24; k++) { const t = k / 24; roh.push([cr(g(i - 1)[0], g(i)[0], g(i + 1)[0], g(i + 2)[0], t), cr(g(i - 1)[1], g(i)[1], g(i + 1)[1], g(i + 2)[1], t)]); }
  roh.push(zu ? roh[0] : p[n - 1]); let len = 0; const L = [0]; for (let i = 1; i < roh.length; i++) L.push(len += Math.hypot(roh[i][0] - roh[i - 1][0], roh[i][1] - roh[i - 1][1]));
  const m = Math.round(len / schritt), out = new Float32Array((m + 1) * 2); let j = 1;
  for (let i = 0; i <= m; i++) { const s = len * i / m; while (j < L.length - 1 && L[j] < s) j++; const t = (s - L[j - 1]) / (L[j] - L[j - 1] || 1); out[i * 2] = roh[j - 1][0] + (roh[j][0] - roh[j - 1][0]) * t; out[i * 2 + 1] = roh[j - 1][1] + (roh[j][1] - roh[j - 1][1]) * t; }
  return { p: out, n: m, len, d: len / m };
}
export class Strecke {
  constructor() {
    const l = linie(P, true, 2); this.p = l.p; this.n = l.n; this.len = l.len; this.d = l.d; this.h = new Float32Array(l.n); this.k = new Float32Array(l.n);
    const q = (i) => ((i % l.n) + l.n) % l.n, roh = new Float32Array(l.n);
    for (let i = 0; i < l.n; i++) { const a = q(i - 1), b = q(i + 1); this.h[i] = Math.atan2(-(l.p[b * 2] - l.p[a * 2]), -(l.p[b * 2 + 1] - l.p[a * 2 + 1])); }
    for (let i = 0; i < l.n; i++) { let d = this.h[q(i + 2)] - this.h[q(i - 2)]; d -= Math.round(d / 6.28318) * 6.28318; roh[i] = d / (4 * l.d); }
    for (let i = 0; i < l.n; i++) { let s = 0; for (let j = -3; j <= 3; j++) s += roh[q(i + j)]; this.k[i] = s / 7; } // Krümmung, + = links
    this.tore = TORE.map(([x, z, w], i) => { const s = this.suche(x, z), h = this.bei(s).h; return { i, x, z, w, s, h, fx: -Math.sin(h), fz: -Math.cos(h), rx: Math.cos(h), rz: -Math.sin(h) }; });
    // Ziellinie = letztes Tor der Runde
    const z = this.bei(0); this.tore.push({ i: TORE.length, x: z.x, z: z.z, w: 24, s: this.len, h: z.h, ziel: true, fx: -Math.sin(z.h), fz: -Math.cos(z.h), rx: Math.cos(z.h), rz: -Math.sin(z.h) });
    const w = linie(DAMPFER.p, false, 2); this.dampfer = w;
    for (const v of WELLEN) { v.a0 = this.suche(v.x, v.z); v.dir = v.k === 'buhne' ? Math.PI / 2 + .1 : this.bei(v.a0).h; v.fx = -Math.sin(v.dir); v.fz = -Math.cos(v.dir); }
  }
  /** nächster Punkt der Linie, s in m. nah = bisheriges s (dann nur Umgebung, schneller und eindeutig) */
  suche(x, z, nah, weit = 40) { let b = 0, m = 1e12; const i0 = nah == null ? 0 : Math.round((nah - weit) / this.d), i1 = nah == null ? this.n : Math.round((nah + weit) / this.d); for (let i = i0; i < i1; i++) { const k = ((i % this.n) + this.n) % this.n, d = (this.p[k * 2] - x) ** 2 + (this.p[k * 2 + 1] - z) ** 2; if (d < m) { m = d; b = k; } } this.abst = Math.sqrt(m);
    const v = (b + this.n - 1) % this.n * 2, w = (b + 1) % this.n * 2, p = this.p, tx = p[w] - p[v], tz = p[w + 1] - p[v + 1], u = ((x - p[b * 2]) * tx + (z - p[b * 2 + 1]) * tz) / (Math.hypot(tx, tz) || 1), h = this.d * .55; return b * this.d + (u < -h ? -h : u > h ? h : u); } // zwischen den Stützpunkten weiterzählen, sonst springt der Platz in 2-m-Stufen
  bei(s, o = {}) { let u = (s / this.d) % this.n; if (u < 0) u += this.n; const i = Math.floor(u) % this.n, t = u - Math.floor(u), p = this.p; o.x = p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * t; o.z = p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * t; o.h = this.h[i]; o.k = this.k[i]; return o; }
  /** Dampfer nach t Sekunden */
  schiff(t, o = {}) { const w = this.dampfer, u = Math.max(0, Math.min(w.n - 1.01, (DAMPFER.s0 + DAMPFER.v * t) / w.d)), i = Math.floor(u), f = u - i, p = w.p; o.x = p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * f; o.z = p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * f; const a = Math.max(0, i - 5), b = Math.min(w.n, i + 6); o.h = Math.atan2(-(p[b * 2] - p[a * 2]), -(p[b * 2 + 1] - p[a * 2 + 1])); return o; }
}
/** Tiefe der Sandbank an (x,z) oder null */
export function bankTiefe(x, z) { const c = Math.cos(BANK.r), s = Math.sin(BANK.r), dx = x - BANK.x, dz = z - BANK.z, u = (dx * c - dz * s) / BANK.a, v = (dx * s + dz * c) / BANK.b, r = Math.hypot(u, v); if (r > 1.35) return null; return r < 1 ? BANK.tiefe : BANK.tiefe + (r - 1) / .35 * 2.6; }

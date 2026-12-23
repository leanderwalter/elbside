// Entwurf A der Spielfigur (Kleidung „held“): ein Mann mit echten Körpermaßen, Gesicht aus einer modellierten Fläche, Jacke, Shirt, Jeans, Turnschuhe.
// Schnittstelle wie people-build.js: makeBody(o) -> Körpermaße mit demselben Skelett, personTeile(look, body, lod) (in Häppchen), buildPerson(...), dazu stoff(material) -> Material.
// Aufbau: Kopf und Hals als Abstandsfeld in cm (Augenhöhe 0, z nach vorn), auf das ein nach Lidern, Nase und Lippen ausgerichtetes Gitter gelegt wird; Rumpf, Arme, Beine, Schuhe aus Querschnittskurven.
// Eine Textur (1024 px, im Code gemalt): RGB = Faktor auf die Eckpunktfarbe (128 = 1), A = Höhe für das Relief, bei den Haarsträhnen Deckkraft.
import * as THREE from 'three';
import { B, makeBody as rigBody } from './people-rig.js';
import { Geo, C } from './people-geo.js';
import { ITEM, hat } from './people-build.js';

const { sin, cos, abs, max, min, sqrt, PI, atan2, hypot, floor, exp } = Math, TAU = PI * 2, D2R = PI / 180, sat = (v) => v < 0 ? 0 : v > 1 ? 1 : v, ss = (a, b, v) => { v = sat((v - a) / (b - a)); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a + (b - a) * t, gl = (v, m, w) => exp(-(((v - m) / w) ** 2));
const hash = (i, j) => { let h = Math.imul(i * 16 | 0, 0x85ebca6b) ^ Math.imul(j * 16 | 0, 0xc2b2ae35) ^ 0x9e3779b9; h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h ^= h >>> 12; return (Math.imul(h, 0x297a2d39) >>> 0) / 4294967296; };
const noise = (x, y) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
/** weiche Kurve durch Stützwerte an den Stellen xs (monoton steigend) */
const kurve = (xs, ys, x) => { const n = xs.length; if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 1; while (x > xs[i]) i++; const a = xs[i - 1], b = xs[i], h = b - a, t = (x - a) / h, m = (k) => k <= 0 ? (ys[1] - ys[0]) / (xs[1] - xs[0]) : k >= n - 1 ? (ys[n - 1] - ys[n - 2]) / (xs[n - 1] - xs[n - 2]) : (ys[k + 1] - ys[k - 1]) / (xs[k + 1] - xs[k - 1]), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * ys[i - 1] + (t3 - 2 * t2 + t) * h * m(i - 1) + (3 * t2 - 2 * t3) * ys[i] + (t3 - t2) * h * m(i); };

// --- Maße ---
/** cm am Kopf -> Bindehaltung; Augenhöhe; Tiefe der Ohrachse */
const U = .0097, YE = 1.586, ZE = .012;
export function makeBody(o = {}) {
  const b = rigBody({ ...o, female: false, fat: 0, hs: .8, sh: .184 }), S = (i, x, y, z) => { b.bind[i * 3] = x * U; b.bind[i * 3 + 1] = YE + y * U; b.bind[i * 3 + 2] = ZE - z * U; };
  S(B.iris, 0, 0, 8.6); S(B.lids, 0, LID, 8.6); S(B.brR, 3.4, 2.2, 8.4); S(B.brL, -3.4, 2.2, 8.4); for (const k of [B.mUp, B.mLo, B.mCo]) S(k, 0, -7.2, 9.6); S(B.dyn, 0, 3, -10); return b;
}
const LID = .7;

// --- Netz ---
const TAUSCH = Array.from({ length: 32 }, (_, i) => i >= 5 && i <= 9 ? i + 5 : i >= 10 && i <= 14 ? i - 5 : i >= 15 && i <= 17 ? i + 3 : i >= 18 && i <= 20 ? i - 3 : i === 23 ? 24 : i === 24 ? 23 : i === 30 ? 31 : i === 31 ? 30 : i);
const n0 = (l, h) => [...new Set([...l, ...h])].sort((a, b) => a - b);
class Netz {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.m = []; this.si = []; this.sw = []; this.i = []; }
  get zahl() { return this.p.length / 3; }
  /** Eckpunkt. s: Stoff {c: Farbe aus C(), rel: Relief in mm, met: Metall, haut: 0..1, tuch: 0..1}, k: Helligkeit, w: [Knochen, Gewicht, …] */
  punkt(p, n, t, s, k, w) {
    const v = this.zahl; this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); const c = s.c, f = (typeof k === 'number' ? [k, k, k] : k ?? [1, 1, 1]); this.c.push(sqrt(min(1, c.r * f[0])), sqrt(min(1, c.g * f[1])), sqrt(min(1, c.b * f[2])), f[3] ?? c.a); this.t.push(t[0], t[1]); this.m.push(s.met ?? 0, (s.rel ?? 0) / 12, s.haut ?? 0, s.tuch ?? 0);
    const q = []; for (let i = 0; i < w.length; i += 2) if (w[i + 1] > .004) q.push([w[i], w[i + 1]]); q.sort((a, b) => b[1] - a[1]); q.length = min(4, q.length); let g = 0; for (const e of q) g += e[1]; for (let i = 0; i < 4; i++) { this.si.push(q[i]?.[0] ?? 0); this.sw.push(q[i] ? q[i][1] / g : 0); } return v;
  }
  /** Gitter aus f(i, j) -> {p, t, s, k, w, n?}; zu: Spalten schließen sich (letzte Spalte = erste, eigene Texturstelle); weg(i, j): Feld auslassen; aus: Punkt innerhalb (für die Außenseite) oder 1/-1 */
  gitter(zeilen, spalten, f, { zu = false, weg, aus, teil, halt = [] } = {}) {
    if (this.grob) { const w = (n) => Array.from({ length: n }, (_, i) => i).filter((i) => i % 2 === 0 || i === n - 1), I = n0(w(zeilen), halt), J = w(spalten), f0 = f, w0 = weg; if (zeilen > 4) { zeilen = I.length; const t0 = teil; teil = t0 && ((i) => t0(I[i])); f = (i, j, t) => f0(I[i], j, t); weg = w0 && ((i, j) => w0(I[i], j)); } if (spalten > 5) { const f1 = f, w1 = weg; spalten = J.length; f = (i, j, t) => f1(i, J[j], t); weg = w1 && ((i, j) => w1(i, J[j])); } }
    const Q = [], N = new Float64Array(zeilen * spalten * 3), at = (i, j) => i * spalten + j, F = []; for (let i = 0; i < zeilen; i++) for (let j = 0; j < spalten; j++) Q.push(f(i, j));
    if (zu) for (let i = 0; i < zeilen; i++) Q[at(i, spalten - 1)].p = Q[at(i, 0)].p;
    const wj = (j) => zu && j === spalten - 1 ? 0 : j; let vz = 0, cx = 0, cy = 0, cz = 0; if (aus === undefined || Array.isArray(aus)) { if (aus) [cx, cy, cz] = aus; else { for (const q of Q) { cx += q.p[0]; cy += q.p[1]; cz += q.p[2]; } cx /= Q.length; cy /= Q.length; cz /= Q.length; } }
    for (let i = 0; i < zeilen - 1; i++) for (let j = 0; j < spalten - 1; j++) { if (weg?.(i, j)) continue; const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j), d = at(i + 1, j + 1), k1 = this.fl(Q[a].p, Q[c].p, Q[b].p), k2 = this.fl(Q[b].p, Q[c].p, Q[d].p); for (const [n, l, e] of [[k1, [a, c, b], [[i, j], [i + 1, j], [i, j + 1]]], [k2, [b, c, d], [[i, j + 1], [i + 1, j], [i + 1, j + 1]]]]) { if (hypot(...n) < 1e-11) continue; l.push(teil?.(i) ?? 0); F.push(l); const q = Q[l[0]].p; vz += n[0] * (q[0] - cx) + n[1] * (q[1] - cy) + n[2] * (q[2] - cz); for (const [y, x] of e) { const h = at(y, wj(x)) * 3; N[h] += n[0]; N[h + 1] += n[1]; N[h + 2] += n[2]; } } }
    const sg = typeof aus === 'number' ? aus : vz < 0 ? -1 : 1, id = new Int32Array(Q.length * 2).fill(-1);
    const ek = (q, t) => { if (id[q * 2 + t] >= 0) return id[q * 2 + t]; const i = q / spalten | 0, j = q % spalten, h = at(i, wj(j)) * 3, e = t ? f(i, j, t) : Q[q]; let n = e.n; if (!n) { const l = sg / (hypot(N[h], N[h + 1], N[h + 2]) || 1); n = [N[h] * l, N[h + 1] * l, N[h + 2] * l]; } return id[q * 2 + t] = this.punkt(e.p, n, e.t ?? WEISS, e.s, e.k, e.w); };
    for (const l of F) { const a = ek(l[0], l[3]), b = ek(l[1], l[3]), c = ek(l[2], l[3]); if (sg > 0) this.i.push(a, b, c); else this.i.push(a, c, b); } return this;
  }
  fl(a, b, c) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; }
  /** alles seit Marke m noch einmal gespiegelt (rechts -> links); tex(u, v) verschiebt die Texturstelle */
  spiegel(m, tex) {
    const [v0, i0] = m, v1 = this.zahl, i1 = this.i.length, d = v1 - v0; for (let v = v0; v < v1; v++) { this.p.push(-this.p[v * 3], this.p[v * 3 + 1], this.p[v * 3 + 2]); this.n.push(-this.n[v * 3], this.n[v * 3 + 1], this.n[v * 3 + 2]); for (let k = 0; k < 4; k++) { this.c.push(this.c[v * 4 + k]); this.m.push(this.m[v * 4 + k]); this.si.push(TAUSCH[this.si[v * 4 + k]]); this.sw.push(this.sw[v * 4 + k]); } const t = tex ? tex(this.t[v * 2], this.t[v * 2 + 1]) : [this.t[v * 2], this.t[v * 2 + 1]]; this.t.push(t[0], t[1]); }
    for (let i = i0; i < i1; i += 3) this.i.push(this.i[i] + d, this.i[i + 2] + d, this.i[i + 1] + d); return this;
  }
  marke() { return [this.zahl, this.i.length]; }
  bau(gruppen) {
    const g = new THREE.BufferGeometry(), n = this.zahl, nn = new Int8Array(n * 4), cc = new Uint8Array(n * 4), mm = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), tt = new Uint16Array(n * 2), r = Math.round;
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) nn[i * 4 + k] = r(this.n[i * 3 + k] * 127); let s = 0; for (let k = 0; k < 4; k++) { cc[i * 4 + k] = r(sat(this.c[i * 4 + k]) * 255); mm[i * 4 + k] = r(sat(this.m[i * 4 + k]) * 255); s += sw[i * 4 + k] = r(this.sw[i * 4 + k] * 255); } sw[i * 4] += 255 - s; for (let k = 0; k < 2; k++) tt[i * 2 + k] = r(sat(this.t[i * 2 + k]) * 65535); }
    const S = (k, a, w, no) => g.setAttribute(k, new THREE.BufferAttribute(a, w, no)); S('position', new Float32Array(this.p), 3); S('normal', nn, 4, true); S('color', cc, 4, true); S('uv', tt, 2, true); S('stoff', mm, 4, true); S('skinIndex', new Uint8Array(this.si), 4); S('skinWeight', sw, 4, true);
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); for (const [a, b, m] of gruppen ?? []) if (b > a) g.addGroup(a, b - a, m);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, 0), 1.35); g.boundingBox = new THREE.Box3(new THREE.Vector3(-.6, 0, -.6), new THREE.Vector3(.6, 1.95, .6)); g.userData.shared = true; return g;
  }
}

// --- Textur: Felder in Pixeln [x, y, Breite, Höhe] ---
const TX = 1024, RD = 3, FELD = { kopf: [0, 0, 384, 512], jacke: [384, 0, 640, 352], aermel: [384, 352, 256, 160], arm: [640, 352, 192, 256], hand: [832, 352, 192, 160], jeans: [0, 512, 320, 512], shirt: [320, 512, 320, 224], haar: [832, 512, 192, 256], schuh: [320, 736, 256, 256], druck: [576, 768, 256, 240], uhr: [640, 608, 64, 64], weiss: [712, 616, 16, 16] };
const tx = (k, u, v) => { const [x, y, w, h] = FELD[k]; return [(x + RD + sat(u) * (w - 2 * RD)) / TX, (y + RD + sat(v) * (h - 2 * RD)) / TX]; }, WEISS = tx('weiss', .5, .5);

// --- Kopf: Abstandsfeld in cm ---
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = sqrt(a * a + b * b + c * c), q = sqrt(a * a / rx / rx + b * b / ry / ry + c * c / rz / rz); return q < 1e-6 ? -min(rx, ry, rz) : k * (k - 1) / q; };
const kap = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => { const px = x - ax, py = y - ay, pz = z - az, ux = bx - ax, uy = by - ay, uz = bz - az, t = sat((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz)), dx = px - ux * t, dy = py - uy * t, dz = pz - uz * t; return sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t); };
const vor = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, ab = (a, b, k) => -vor(-a, b, k); // weich vereinen, weich abziehen
function feld(x, y, z, ohneHals) {
  x = abs(x);
  let d = ell(x, y, z, 0, 3.1, -1.2, 7.45, 8.1, 9.3); d = vor(d, ell(x, y, z, 0, 3.7, 1.7, 6.5, 6.2, 7.7), 2); // Schädel, Stirn
  d = vor(d, ell(x, y, z, 0, -3.4, 2.2, 6.15, 7, 6.9), 2.2); // Gesicht
  d = vor(d, kap(x, y, z, .9, -9.9, 7.7, 4.6, -7.5, 1.6, 1.4, 1.25), 2.2); d = vor(d, kap(x, y, z, 4.6, -7.5, 1.6, 5.5, -1.5, .4, 1.25, 1.3), 1.8); // Unterkiefer
  d = vor(d, kap(x, y, z, 4.5, -2.3, 6.35, 6, -1.5, 2.6, 1, .8), 2.8); // Jochbein
  d = vor(d, ell(x, y, z, 0, -6.9, 4.5, 3.9, 3.2, 5.1), 2.4); d = vor(d, ell(x, y, z, 0, -10.05, 7.9, 2, 1.4, 1.85), 1.3); // Mundpartie, Kinn
  d = ab(d, ell(x, y, z, 7.7, -5, 7.2, 2, 2.4, 2.8), 3); d = ab(d, ell(x, y, z, 8.5, 1.9, 5, 1.8, 2.6, 2.6), 2); // Wangenhöhle, Schläfe
  if (y > -12 && z > 3) {
    d = vor(d, kap(x, y, z, .7, 1.85, 8.75, 4.2, 2.3, 7.55, .75, .7), 1.1); d = vor(d, kap(x, y, z, 4.2, 2.3, 7.55, 5.5, 1.3, 5.6, .7, .55), 1.3); // Brauenwulst
    d = ab(d, ell(x, y, z, 3.15, -.1, 10.1, 2.35, 1.5, 2), .9); d = ab(d, ell(x, y, z, 1.5, .2, 10.3, .8, 1.3, 1.6), .8); // Augenhöhle
    d = vor(d, sqrt((x - 3.2) ** 2 + (y - .02) ** 2 * 1.02 + (z - 7.45) ** 2) - 1.36, .5); // Lider über dem Augapfel
    d = vor(d, kap(x, y, z, 0, .7, 8.65, 0, -3, 10.25, .74, .86), 1.1); d = vor(d, ell(x, y, z, 0, -3.8, 10.5, 1.1, .88, 1), .7); d = vor(d, ell(x, y, z, 1.25, -4.2, 9.6, .7, .72, 1.05), .7); d = vor(d, kap(x, y, z, 0, -4.4, 10.6, 0, -4.95, 9.5, .42, .5), .5); // Nase
    d = ab(d, ell(x, y, z, .7, -4.95, 10.05, .34, .4, .58), .25); d = ab(d, kap(x, y, z, 2.1, -3.9, 9.8, 2.05, -5, 9.2, .02, .05), .5); // Nasenloch, Flügelfurche
    d = ab(d, kap(x, y, z, 2.5, -4.8, 9.95, 4.2, -7.9, 9, .03, .01), 1.4); d = ab(d, kap(x, y, z, 0, -5.5, 10.62, 0, -6.2, 10.62, .2, .22), .7); // Nasolabialfalte, Filtrum
    d = vor(d, kap(x, y, z, .4, -6.72, 9.85, 2.45, -7.12, 8.5, .5, .16), .4); d = vor(d, kap(x, y, z, 0, -7.75, 9.68, 2.25, -7.32, 8.55, .64, .2), .42); d = ab(d, kap(x, y, z, 0, -7.2, 10.45, 2.75, -7.25, 8.95, .07, .04), .22); // Lippen, Mundspalte
    d = ab(d, kap(x, y, z, 0, -9.05, 10, 1.5, -8.9, 9.6, .3, .2), .9); // Kinnfurche
  }
  if (ohneHals || y > 4) return d;
  let h = kap(x, y, z, 0, -4, -1.7, 0, -24, -3.4, 5.55, 6); h = vor(h, kap(x, y, z, 5.2, -5, -2.2, 1.6, -18.6, 2.5, .8, .85), 2.4); h = vor(h, ell(x, y, z, 0, -14.4, 3.1, 1, 1.5, 1.3), 1.4); h = vor(h, kap(x, y, z, 2.4, -12, -5.2, 12.5, -21.5, -3.6, 1.9, 1.6), 3); // Hals, Kopfwender, Kehlkopf, Trapez
  h = vor(h, kap(x, y, z, 1.6, -19, 3, 13, -17.6, .8, .7, .65), 1.4); return vor(d, h, 1.3);
}
const normale = (f, x, y, z, e = .06) => { const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e), nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d, l = 1 / (hypot(nx, ny, nz) || 1); return [nx * l, ny * l, nz * l]; };
/** von außen (T + d·s) auf die Fläche */
const strahl = (f, T, d, s = 7) => { let x = T[0] + d[0] * s, y = T[1] + d[1] * s, z = T[2] + d[2] * s; for (let i = 0; i < 28; i++) { const q = f(x, y, z); if (abs(q) < .004) break; const k = q * (q > 0 ? .85 : .6); x -= d[0] * k; y -= d[1] * k; z -= d[2] * k; } return [x, y, z]; };
const mulde = (f, p, n, r = .6) => { let o = 0, g = 1; for (let i = 1; i < 5; i++) { const h = r * i; o += g * (h - f(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)); g *= .6; } return sat(1 - o * .42 / r / 1.8); };

// Lider, Braue, Mund als Kurven über x (cm)
const LX = [1.72, 2.15, 2.65, 3.2, 3.8, 4.35, 4.8], LO = [-.14, .17, .345, .39, .345, .23, .08], LU = [-.18, -.36, -.47, -.5, -.43, -.24, .04], oberlid = (x) => kurve(LX, LO, x), unterlid = (x) => kurve(LX, LU, x), braue = (x) => kurve([0, 1.2, 2.5, 4.2, 5.3, 6.2], [1.55, 1.75, 2.2, 2.6, 2.15, 1.5], x);
const lippeO = (x) => kurve([0, .45, 1.2, 2, 2.7], [-6.5, -6.33, -6.55, -6.85, -7.18], x), lippeU = (x) => kurve([0, .8, 1.6, 2.2, 2.7], [-8.32, -8.24, -7.98, -7.6, -7.28], x), spalt = (x) => -7.2 + .04 * cos(x * 2.2) - .05 * ss(1.6, 2.7, x);
// Spalten: x vorn je Höhe, Winkel der Blickrichtung
const XT = { stirn: [0, .5, 1, 1.5, 2, 2.5, 3, 3.55, 4.1, 4.6, 5.05, 5.5, 5.95, 6.35], auge: [0, .42, .85, 1.28, 1.72, 2.15, 2.65, 3.2, 3.8, 4.35, 4.8, 5.2, 5.65, 6.1], nase: [0, .28, .56, .86, 1.18, 1.5, 1.84, 2.2, 2.75, 3.35, 3.95, 4.5, 5.1, 5.7], mund: [0, .34, .72, 1.12, 1.55, 1.98, 2.38, 2.7, 3.05, 3.5, 4, 4.5, 5, 5.5], kinn: [0, .4, .85, 1.3, 1.75, 2.2, 2.65, 3.1, 3.5, 3.9, 4.3, 4.7, 5.05, 5.4] };
const WB = [0, 0, 1, 2, 3, 5, 8, 12, 17, 23, 30, 37, 46, 55, 64, 74, 84, 94, 105, 117, 130, 145, 162, 180], NS = WB.length;
// Zeilen von oben nach unten: [Höhen an den Spalten 0 5 9 13 16 19 23, x-Tafel, Neigung vorn, Neigung hinten, Hals 0..1, Unterteilung bis zur nächsten]
const YS = [0, 5, 9, 13, 16, 19, 23], ZEILEN = [
  { el: 90, y: 11, x: 'stirn', n: 2 }, { el: 64, y: 9, x: 'stirn', n: 1 }, { el: 42, y: 8, x: 'stirn', n: 1 }, { el: 24, eh: 18, y: [7.4, 7.4, 7.4, 7, 6.6, 6.6, 6.6], x: 'stirn', n: 2 }, { el: 6, y: [4.8, 4.8, 4.8, 4.5, 4.2, 4.2, 4.2], x: 'stirn', n: 2 },
  { f: (x) => braue(x) + .5, y: [0, 0, 0, 2.4, 2.4, 2.4, 2.4], ab: 12, x: 'auge', n: 1 }, { f: (x) => braue(x) - .45, y: [0, 0, 0, 1.3, 1.5, 1.6, 1.6], ab: 12, x: 'auge', n: 1 },
  { f: (x) => x < 1.72 ? mix(.75, .35, x / 1.72) : x > 4.8 ? .55 : oberlid(x) + .42, y: [0, 0, 0, .6, .9, 1, 1], ab: 12, x: 'auge', n: 1 }, { f: (x) => x < 1.72 ? mix(.1, -.1, x / 1.72) : x > 4.8 ? .12 : oberlid(x), y: [0, 0, 0, .15, .3, .3, .3], ab: 12, x: 'auge', n: 1, lid: 1 },
  { f: (x) => x < 1.72 ? mix(-.15, -.18, x / 1.72) : x > 4.8 ? -.06 : unterlid(x), y: [0, 0, 0, -.1, -.1, -.2, -.2], ab: 12, x: 'auge', n: 1, lid: 2 }, { f: (x) => x < 1.72 ? mix(-.8, -.6, x / 1.72) : x > 4.8 ? -.65 : unterlid(x) - .5, y: [0, 0, 0, -.75, -.7, -.8, -.8], ab: 12, x: 'auge', n: 2 },
  { y: [-2.2, -2.1, -2.1, -2.1, -1.9, -1.9, -1.9], x: 'nase', n: 2 }, { y: [-3.6, -3.65, -3.4, -3.3, -3, -3, -3], x: 'nase', n: 2 }, { y: [-4.5, -4.65, -4.4, -4.2, -3.8, -3.8, -3.8], x: 'nase', n: 2 }, { y: [-5.15, -5.3, -5.2, -4.9, -4.4, -4.4, -4.3], x: 'nase', n: 1 },
  { f: lippeO, y: [0, -6.8, -6.6, -6, -5.2, -5.1, -5], ab: 7, x: 'mund', n: 2 }, { f: (x) => spalt(x) - .05 * ss(2.7, 2.2, x), y: [0, -7.15, -7.05, -6.7, -5.7, -5.6, -5.4], ab: 7, x: 'mund', n: 1, mund: 1 }, { f: (x) => spalt(x) - .03 + .05 * ss(2.7, 2.2, x), y: [0, -7.3, -7.3, -6.9, -5.9, -5.8, -5.6], ab: 7, x: 'mund', n: 2, mund: 2 }, { f: lippeU, y: [0, -7.6, -7.9, -7.3, -6.4, -6.2, -6], ab: 7, x: 'mund', n: 1 },
  { y: [-9.1, -9, -8.6, -7.9, -7, -6.8, -6.4], x: 'kinn', n: 1 }, { y: [-10.3, -10.2, -9.5, -8.5, -7.6, -7.3, -6.9], x: 'kinn', n: 1 }, { y: [-11.35, -11.2, -10.4, -9.4, -8.4, -7.8, -7.4], el: -36, eh: -6, x: 'kinn', n: 1, h: .15 }, { y: [-12, -11.9, -11.4, -10.6, -9.6, -8.8, -8.2], el: -70, eh: -6, x: 'kinn', n: 1, h: .55 },
  { y: [-13.4, -13.2, -12.7, -12.1, -11.3, -10.4, -9.6], el: -22, eh: 0, n: 1, h: 1 }, { y: [-15.6, -15.5, -15.1, -14.6, -14, -13, -12], el: 0, n: 1, h: 1 }, { y: [-17.6, -17.4, -17, -16.2, -15.4, -14.6, -14], el: 6, eh: 6, n: 1, h: 1 }, { y: [-20.6, -20.2, -19, -17.8, -16.8, -16, -15.5], el: 10, eh: 6, n: 0, h: 1 }];
function ziel(z, c) { // Zielpunkt und Richtung für Zeile z, Spalte c
  const b = WB[c] * D2R, el = mix(z.el ?? 0, z.eh ?? z.el ?? 0, ss(8, 18, c)) * D2R, hb = c / (NS - 1) * PI, h = z.h ?? 0; let x = z.x ? c < 14 ? XT[z.x][c] : 7 * sin(b) : 6 * sin(hb); const y = z.f && c <= z.ab ? z.f(x) : typeof z.y === 'number' ? z.y : kurve(YS, z.y, c);
  let T, a = b; if (el > .6 && !h) { const d = [sin(b) * cos(el), sin(el), cos(b) * cos(el)]; return [[d[0] * 7, 3 + d[1] * 7, -1.2 + d[2] * 8.5], d]; } if (c < 14 && z.x) T = [x, y, -1 + 10 * sqrt(max(.05, 1 - (x / 7.3) ** 2))]; else T = [7 * sin(b), y, -1 + 9 * cos(b)];
  if (h) { const H = [6 * sin(hb), y, -2.5 + 6 * cos(hb)]; T = [mix(T[0], H[0], h), y, mix(T[2], H[2], h)]; a = mix(b, hb, h); } return [T, [sin(a) * cos(el), sin(el), cos(a) * cos(el)]];
}
/** Kopfgitter: Zeilen mit Treffern, Normalen, Mulden (halber Kopf, wird gespiegelt) */
function kopfgitter() {
  const R = []; for (let i = 0; i < ZEILEN.length; i++) { const z = ZEILEN[i], q = ZEILEN[i + 1], n = max(1, z.n); for (let k = 0; k < (q ? n : 1); k++) { const t = k / n, r = []; for (let c = 0; c < NS; c++) { let [T, d] = ziel(z, c); if (t) { const [T2, d2] = ziel(q, c); T = T.map((v, m) => mix(v, T2[m], t)); d = d.map((v, m) => mix(v, d2[m], t)); const l = hypot(...d); d = d.map((v) => v / l); } const p = strahl(feld, T, d); if (c === 0 || c === NS - 1) p[0] = 0; const m = normale(feld, ...p); if (c === 0 || c === NS - 1) m[0] = 0; r.push({ p, n: m, o: mulde(feld, p, m) }); } R.push({ r, z: t ? {} : z, i: i + t }); } }
  return R;
}

let KG = null; const kopfdaten = () => {
  if (KG) return KG; const R = kopfgitter(), n = R.length, us = [0], vs = [0], d = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); // Texturraster: Abstände im Gesicht zählen doppelt
  for (let c = 1; c < NS; c++) { let q = 0; for (const i of [6, 12, 18, 24]) q += d(R[i].r[c].p, R[i].r[c - 1].p); us.push(us[c - 1] + q / 4 * (c < 14 ? 1.7 : 1)); } for (let i = 1; i < n; i++) { let q = 0; for (const c of [0, 6, 11, 16]) q += d(R[i].r[c].p, R[i - 1].r[c].p); vs.push(vs[i - 1] + max(.12, q / 4) * (R[i].i > 4 && R[i].i < 22 ? 1.6 : 1)); }
  return KG = { R, us: us.map((v) => v / us[NS - 1]), vs: vs.map((v) => v / vs[n - 1]) };
};
const kp = (x, y, z) => [x * U, YE + y * U, ZE - z * U], kn = (n) => [n[0], n[1], -n[2]];
/** Gewichte am Kopf: Hals, Kiefer, Lippen, Mundwinkel, Brauen */
function kopfgewicht(x, y, z) {
  const h = ss(-1.8, 1.4, y + 11.2 + .6 * z), c = ss(-15.5, -20.5, y), a = abs(x), w = []; if (h < 1) w.push(B.neck, (1 - h) * (1 - c), B.chest, (1 - h) * c); if (h <= 0) return w; let rest = h;
  if (z > 4) {
    const lo = ss(-7.22, -7.9, y) * (1 - ss(-10.2, -13, y)) * (1 - ss(2, 5, a)) * (.6 + .4 * ss(-9.6, -8.4, y)), up = ss(-5.3, -6.7, y) * ss(-7.35, -7.18, y) * (1 - ss(1, 2.9, a)), co = gl(a, 2.9, 1.25) * gl(y, -7.1, 1.5) * .8, br = gl(a, 3.5, 2.4) * gl(y, 2.3, 1.15) * ss(.2, 1.1, a);
    if (lo > .01) { w.push(B.mLo, lo * h * (1 - co)); rest -= lo * h * (1 - co); } if (up > .01) { w.push(B.mUp, up * h * (1 - co)); rest -= up * h * (1 - co); } if (co > .01) { w.push(B.mCo, co * h); rest -= co * h; } if (br > .02) { w.push(x >= 0 ? B.brR : B.brL, br * h); rest -= br * h; }
  } if (rest > .004) w.push(B.head, rest); return w;
}
/** Lid: aus offener Stelle yo und Weg D wird die Bindestelle mit Gewicht auf den Lidknochen (der staucht senkrecht auf .13 offen … 1.05 zu) */
const lidlage = (yo, D) => { const y = yo - .9457 * D; return [y, D / (.92 * (LID - y))]; };

function kopf(n, L) {
  const { R, us, vs } = kopfdaten(), haut = haut_(L.skin, .34, { rel: .4 }), lO = R.findIndex((r) => r.z.lid === 1), mO = R.findIndex((r) => r.z.mund === 1), m = n.marke(), fein = !n.grob, E = 4, F = 10, mitLid = (i, j) => fein && j > E - 1 && j <= F && (i === lO || i === lO - 1);
  const lage = (i, j) => { const q = R[i].r[j]; let [x, y, z] = q.p, w = kopfgewicht(x, i === mO ? max(y, -7.22) : y, z), N = kn(q.n); if (i === mO + 1 && j < 7) z -= .07 * ss(2.7, 2.2, x); if (mitLid(i, j)) { const D = max(0, oberlid(x) - unterlid(x)) * (i === lO ? 1 : .22) * .96, [yb, g] = lidlage(y, D); y = yb; if (g > .004) { w = [B.lids, g, B.head, 1 - g]; const f = 1 / max(.2, 1 - .87 * g), l = 1 / hypot(N[0], N[1] * f, N[2]); N = [N[0] * l, N[1] * f * l, N[2] * l]; } } return { p: kp(x, y, z), n: N, w, q }; };
  n.gitter(R.length, NS, (i, j) => { const a = lage(i, j), [x, y] = a.q.p, o = .42 + .58 * a.q.o, rot = .06 * gl(abs(x), 0, 2) * gl(y, -4, 1.6) + .035 * gl(abs(x), 4.8, 1.9) * gl(y, -3, 1.8); return { ...a, t: tx('kopf', us[j], vs[i]), s: haut, k: [o * (1 + rot * .4), o * (1 - rot), o * (1 - rot * 1.1) * (.93 + .07 * o)] }; }, { weg: fein ? (i, j) => (i === lO && j >= E && j < F) || (i === mO && j < 7) : undefined, aus: [0, YE, .03] });
  if (fein) {
    // Lidkanten, Wimpern, Mundhöhle, Zähne
    const kante = haut_(L.skin, .5), wimper = stoff('#17100c', .1), rachen = stoff('#4a1a18', .3), v = (a, dx, dy, dz) => [a.p[0] + dx * U, a.p[1] + dy * U, a.p[2] - dz * U];
    n.gitter(2, F - E + 1, (k, j) => { const a = lage(lO, j + E); return { p: k ? v(a, 0, .05, -.3) : a.p, s: kante, k: [.42, .3, .28], w: a.w }; }, { aus: kp(3.2, 2, 8) }); n.gitter(2, F - E + 1, (k, j) => { const a = lage(lO + 1, j + E); return { p: k ? v(a, 0, -.02, -.3) : a.p, s: kante, k: [.8, .55, .5], w: a.w }; }, { aus: kp(3.2, -2, 8) });
    n.gitter(2, F - E + 1, (k, j) => { const a = lage(lO, j + E), u = sin(PI * (j + .6) / (F - E + 1.2)); return { p: k ? v(a, .1 * (j - 2) / 4, .02, .3 * u) : v(a, 0, .06, .02), s: wimper, w: a.w }; }, { aus: 1 }); n.gitter(2, F - E + 1, (k, j) => { const a = lage(lO, j + E), u = sin(PI * (j + .6) / (F - E + 1.2)); return { p: k ? v(a, .1 * (j - 2) / 4, .02, .3 * u) : v(a, 0, .06, .02), s: wimper, w: a.w }; }, { aus: -1 });
    n.gitter(5, 8, (k, j) => { const a = lage(k < 3 ? mO : mO + 1, j), u = [0, .5, 2.6, .5, 0][k]; return { p: k === 2 ? v(a, -a.q.p[0] * .2, -.1, -u) : v(a, 0, [0, .12, 0, -.12, 0][k], -u), s: rachen, k: k === 2 ? .15 : k % 4 ? .5 : 1, w: k === 2 ? [B.head, .5, B.mUp, .25, B.mLo, .25] : a.w }; }, { aus: kp(0, -7.2, 14) });
    n.gitter(2, 8, (k, j) => { const x = j / 7 * 2.3; return { p: kp(x, -6.6 - k * .62, 9.0 - x * x * .22), s: stoff('#efe9dc', .6), k: 1 - .1 * j / 7, w: [B.mUp, .8, B.head, .2] }; }, { aus: kp(0, -7, 0) });
    auge(n, L); ohr(n, L);
  } else { n.gitter(3, 7, (i, j) => { const a = j / 6 * TAU, r = i / 2 * 1.35; return { p: kp(3.2 + cos(a) * r, sin(a) * r * .42, 9.02 - i * .16), s: stoff('#2c211b', .4), w: [B.head, 1] }; }, { zu: true, aus: kp(3.2, 0, 0) }); ohr(n, L); }
  n.spiegel(m);
}
function auge(n, L) {
  const X = 3.2, Y = .02, Z = 7.45, r = 1.23, weiss = stoff('#cdc4b8', .8), P = (a, t, e = 0) => { const q = sin(t) * (r + e); return kp(X + cos(a) * q, Y + sin(a) * q, Z + cos(t) * (r + e)); };
  n.gitter(4, 13, (i, j) => { const a = j / 12 * TAU, t = [0, .45, .9, 1.35][i], y = sin(a) * sin(t); return { p: P(a, t), s: weiss, k: [1, .96, .94].map((v) => v * (.26 + .74 * ss(.5, -.15, y)) * (1 - .4 * ss(.6, 1.2, t))), w: [B.head, 1] }; }, { zu: true, aus: kp(X, Y, Z) });
  const f = C(L.eye ?? '#5a3a22'), iris = { c: C('#ffffff', .92) }; n.gitter(5, 13, (i, j) => { const a = j / 12 * TAU, t = [0, .17, .18, .39, .47][i], q = [[.01, .01, .01], [.01, .01, .01], [f.r * .55, f.g * .5, f.b * .45], [f.r * .95, f.g * .9, f.b * .85], [f.r * .12, f.g * .12, f.b * .13]][i], h = 1 - .6 * ss(-.1, .9, sin(a)) * (i > 1 ? 1 : 0); return { p: P(a, t, .05 - .02 * i / 4), s: iris, k: q.map((v) => v * h), w: [B.iris, .55, B.head, .45] }; }, { zu: true, aus: kp(X, Y, Z) });
  n.gitter(2, 6, (i, j) => { const a = j / 5 * TAU, q = P(1.9, .3, .12); return { p: [q[0] + cos(a) * i * .09 * U, q[1] + sin(a) * i * .09 * U, q[2]], s: stoff('#ffffff', .3), w: [B.iris, .55, B.head, .45] }; }, { zu: true, aus: kp(X, Y, Z) });
}
function ohr(n, L) { // Ringe von der Muschelmitte nach außen, dann hinten zurück an den Kopf
  const haut = haut_(L.skin, .3), Q = [[0, -.55], [.26, -.5], [.44, .1], [.58, .32], [.72, .06], [.86, .3], [.97, .42], [1.03, .2], [.98, -.1], [.7, -.55]], e = 26 * D2R, kipp = -.2;
  n.gitter(Q.length, 15, (i, j) => { const f = j / 14 * TAU, s = sin(f), c = cos(f), [r, h0] = Q[i], vorn = ss(.35, .95, -c) * ss(-.8, -.2, s + .3), lapp = ss(-.45, -.95, s), R = 1 - .16 * lapp * (1 - abs(c)); let a = c * 1.6 * R * (c < 0 ? .8 : 1), b = s * (s < 0 ? 2.85 : 2.7); let h = mix(h0, .12, lapp * ss(.2, .6, r)) - vorn * .3 * ss(.5, 1, r); a *= r; b *= r; const a2 = a * cos(kipp) - b * sin(kipp), b2 = a * sin(kipp) + b * cos(kipp); return { p: kp(7.28 + a2 * sin(e) + h * cos(e) * .95 + (i > 7 ? -.35 : 0), -1.6 + b2, -.7 - a2 * cos(e) + h * sin(e)), s: haut, k: ((v) => [v, v * .88, v * .84])(i < 2 ? .4 : i === 4 ? .62 : .95), w: [B.head, 1] }; }, { zu: true, aus: kp(6, -1.6, -.6) });
}

// --- Haar: Kappe als Masse, darüber einzelne Strähnen (zweite Gruppe). Ort auf dem Haar: b Winkel um den Kopf in Grad (0 Stirn), q 0 Haarkante … 1 Wirbel ---
const schaedel = (x, y, z) => feld(x, y, z, true), kranz = (b) => kurve([0, 26, 46, 70, 97, 140, 180], [24, 30, 25, 27, 26, 24, 19], abs(b)); // Höhenwinkel der Haarkante
const haarhoehe = (b, q) => { const a = abs(b), v = ss(105, 20, a), h = ss(95, 170, a); return mix(mix(.8, 1.75, v), 1.1, h) * ss(-.03, mix(.42, .24, v), q) * mix(1, .8, ss(.45, 1, q)) + .45 * ss(.5, .8, q); };
const haarort = (b, q, off = 0, flach = false) => { const el = mix(kranz(b) - 3, 90, q * .75 + q * q * .25) * D2R, w = b * D2R, d = [sin(w) * cos(el), sin(el), cos(w) * cos(el)], p = strahl(schaedel, [d[0] * 7, 3 + d[1] * 7, -1.2 + d[2] * 8], d, 5), m = normale(schaedel, ...p), h = (flach ? .3 : haarhoehe(b, q)) + off, hoch = flach ? 0 : h * .22 * ss(75, 0, abs(b)) * ss(.0, .3, q), g = [m[0], m[1] + .55 * ss(.0, .25, q), m[2] - .25 * ss(.05, .3, q)], l = hypot(...g); return [[p[0] + g[0] / l * h + (flach ? 0 : .7 * ss(.25, .7, q) * ss(.5, 2.5, h)), p[1] + g[1] / l * h + hoch, p[2] + g[2] / l * h], m]; };
function haar(n, L) {
  const fest = stoff(L.hair.c, 0, { tuch: .4 }), flach = !!L.hat, N = 19, M = 9;
  n.gitter(M, N * 2 - 1, (i, j) => { const b = (j / (N - 1) - 1) * 180, q = i / (M - 1), z = noise(b * .06 + 9, q * 6) - .5, [p] = haarort(b, i === 0 ? -.05 : q, i === 0 ? -.6 : -.28 + z * .5, flach); return { p: kp(...p), t: tx('haar', .02 + .96 * ((j * 1.5 / (N * 2 - 2)) % 1), .2 + .08 * q), s: fest, k: i === 0 ? .3 : .55 + .2 * q, w: [B.head, 1] }; }, { zu: true, aus: kp(0, 3, -1) });
}
function straehnen(n, L) {
  if (L.hat || n.grob) return; let s0 = 0; const zuf = () => { const s = sin(++s0 * 127.1 + 2400.09) * 43758.5; return s - floor(s); }, fl = stoff(L.hair.c, 0, { tuch: .4 }), P = []; // [b, q, Weg in b, Weg in q, Breite, Abstand, Aufstellen der Spitze]
  for (let i = 0; i < 20; i++) P.push([-46 + i * 4.7 + zuf() * 2, -.04 + zuf() * .02, 17 + zuf() * 7, .34 + zuf() * .14, 1.15, .06, .8]); // Tolle: von der Stirnkante nach oben, hinten und zur Seite
  for (let r = 0; r < 4; r++) for (let i = 0; i < 17; i++) P.push([-52 + i * 6.4 + zuf() * 5, .07 + r * .1 + zuf() * .06, 24 + zuf() * 8, .32 + zuf() * .12, 1.25, .16 + r * .05, 1]);
  for (const s of [1, -1]) { for (let i = 0; i < 15; i++) P.push([s * (42 + i * 6.4 + zuf() * 4), -.03 + zuf() * .06, s * (20 + zuf() * 6), .06 + zuf() * .04, 1.1, .04, .25]); for (let i = 0; i < 13; i++) P.push([s * (42 + i * 7.4 + zuf() * 5), .1 + zuf() * .1, s * (24 + zuf() * 6), .1 + zuf() * .05, 1.2, .12, .4]); for (let i = 0; i < 9; i++) P.push([s * (52 + i * 10 + zuf() * 8), .28 + zuf() * .16, s * (30 + zuf() * 14), .06, 1.35, .2, .7]); }
  for (let i = 0; i < 18; i++) P.push([138 + i * 4.8 + zuf() * 4, .16 + zuf() * .18, (zuf() - .5) * 14, -.19 - zuf() * .04, 1.2, .1, .2]); for (let i = 0; i < 18; i++) P.push([112 + i * 7.8 + zuf() * 6, .46 + zuf() * .2, (zuf() - .5) * 22, -.24 - zuf() * .08, 1.3, .2, .45]); for (let i = 0; i < 11; i++) P.push([zuf() * 360, .78 + zuf() * .12, 18, -.3, 1.2, .24, .3]); // Seiten, Hinterkopf, Wirbel
  for (let i = 0; i < 46; i++) { const b = (zuf() - .5) * 230; P.push([b, .04 + zuf() * .45, 22 + zuf() * 14 + (abs(b) > 60 ? Math.sign(b) * 14 : 0), .1 + zuf() * .22 * ss(120, 20, abs(b)), .6, .28 + zuf() * .12, .9]); } // einzelne Büschel obenauf
  for (const [b0, q0, db, dq, breit, ab0, spitz] of P) {
    const hell = .82 + zuf() * .36, var_ = floor(zuf() * 4) / 4, w1 = (zuf() - .5) * 4, up = (zuf() - .25) * spitz * .7, M = 5, str = Array.from({ length: M }, (_, k) => { const t = k / (M - 1), b = b0 + db * t + w1 * sin(t * PI), bb = ((b + 180) % 360 + 360) % 360 - 180; return haarort(bb, min(.97, q0 + dq * t), k === 0 ? -.45 : ab0 + .12 * sin(t * PI) + up * t * t); }), mitte = str.map((q) => q[0]);
    n.gitter(M, 3, (i, j) => { const a = mitte[max(0, i - 1)], z = mitte[min(M - 1, i + 1)], t = [z[0] - a[0], z[1] - a[1], z[2] - a[2]], m = str[i][1], q = [t[1] * m[2] - t[2] * m[1], t[2] * m[0] - t[0] * m[2], t[0] * m[1] - t[1] * m[0]], l = hypot(...q) || 1, u = j - 1, w = breit * .62 * mix(1, .8, i / (M - 1)), c = mitte[i], g = abs(u) * -.2, N = [m[0] - q[0] / l * u * .18, m[1] - q[1] / l * u * .18, m[2] - q[2] / l * u * .18], nl = hypot(...N); return { p: kp(c[0] + q[0] / l * u * w + m[0] * g, c[1] + q[1] / l * u * w + m[1] * g, c[2] + q[2] / l * u * w + m[2] * g), n: kn(N.map((v) => v / nl)), t: tx('haar', var_ + .012 + j * .113, i / (M - 1)), s: fl, k: hell * mix(.5, 1.2, ss(0, .9, i / (M - 1))), w: [B.head, 1] }; }, { aus: kp(0, 2, -1) });
  }
}

function brille(n, L) {
  const art = L.glasses, sonne = art === 'sun', rahmen = stoff(L.glassC ?? '#121113', .82), m = n.marke(), CX = 3.32, CY = -.22, CZ = 10.05, N = n.grob ? 17 : 25, rund = art === 'round' ? 2 : 2.9;
  const um = (a, r) => { const c = cos(a), s = sin(a), q = 1 / Math.pow(abs(c) ** rund + abs(s) ** rund, 1 / rund), x = c * q * 2.72 * r, y = s * q * (s > 0 ? 1.75 : 2.1) * r + .12 * c, d = x - .42 * ss(0, 2, -y) * sat(c * 3); return [CX + d, CY + y]; }, ort = (x, y, z) => kp(x, y, CZ + z - max(0, x - .8) ** 2 * .052 + y * .1);
  n.gitter(6, N, (i, j) => { const a = j / (N - 1) * TAU, [r, z] = [[.95, .02], [.96, .16], [1.05, .2], [1.075, 0], [1.05, -.18], [.95, -.16]][i], [x, y] = um(a, r); return { p: ort(x, y, z), s: rahmen, w: [B.head, 1] }; }, { zu: true, aus: kp(CX, CY, CZ - 1) });
  if (sonne) n.gitter(4, N, (i, j) => { const a = j / (N - 1) * TAU, r = i / 3 * .96, [x, y] = um(a, r), h = ss(-1.9, 1.7, y); return { p: ort(x, y, .1 + .22 * (1 - (i / 3) ** 2)), s: GLAS, k: [mix(.95, .4, h), mix(.8, .47, h), mix(.62, .62, h)], w: [B.head, 1] }; }, { zu: true, aus: kp(CX, CY, 0) });
  const stab = (P, r, h) => n.gitter(P.length, 5, (i, j) => { const a = j / 4 * TAU + PI / 4, p = P[i]; return { p: kp(p[0] + cos(a) * r, p[1] + sin(a) * h * (p[3] ?? 1), p[2]), s: rahmen, w: [B.head, 1] }; }, { zu: true });
  stab([[6.2, .95, 9.05], [6.5, .95, 8.4], [6.95, .85, 6], [7.35, .7, 2], [7.45, .65, -.6], [7.35, -.1, -1.9, .8], [7.2, -1.3, -2.6, .6]], .11, .27); n.gitter(3, 5, (i, j) => { const a = j / 4 * TAU, x = [0, .4, .82][i]; return { p: ort(x, .62 - x * x * .25 + sin(a) * .13, .02 + cos(a) * .12), s: rahmen, w: [B.head, 1] }; }, { zu: true, aus: kp(.4, .5, 10) });
  n.spiegel(m);
}

// --- Stoffe ---
const stoff = (hex, glanz = 0, o = {}) => ({ c: C(hex, glanz), ...o }), haut_ = (hex, glanz, o) => { const c = C(hex, glanz); return { c: { r: c.r * .9, g: c.g * 1.01, b: c.b * 1.16, a: c.a }, haut: 1, ...o }; }, GLAS = { c: C('#aab4c0', 1), met: 1 };
// --- Gewichte am Körper ---
const WT = (x, y) => y < .93 ? [B.hips, 1] : y < 1.07 ? [B.hips, 1 - (y - .93) / .14, B.spine, (y - .93) / .14] : y < 1.22 ? [B.spine, 1 - (y - 1.07) / .15, B.chest, (y - 1.07) / .15] : y < 1.415 ? [B.chest, 1] : [B.chest, 1 - ss(1.415, 1.47, y) * .8, B.neck, ss(1.415, 1.47, y) * .8];
/** Rumpf mit Schulter: der Stoff geht beim Armheben ein Stück mit */
const WJ = (x, y) => { const k = ss(.1, .2, abs(x)) * ss(1.2, 1.31, y) * (1 - ss(1.39, 1.43, y)) * .42, w = WT(x, y).slice(); for (let i = 1; i < w.length; i += 2) w[i] *= 1 - k; w.push(x > 0 ? B.uaR : B.uaL, k); return w; };
const WA = (x, y) => { const e = sat((1.133 - y) / .08), h = sat((.888 - y) / .034); return y > 1 ? [B.uaR, 1 - e, B.laR, e] : [B.laR, 1 - h, B.haR, h]; };

// --- Rumpf: Querschnitte [Höhe, halbe Breite, vorn, hinten, Mitte z, Rundung] ---
const ringe = (T) => { const y = T.map((r) => r[0]), k = (i) => T.map((r) => r[i]), K = [1, 2, 3, 4, 5].map(k); return (h) => K.map((v) => kurve(y, v, h)); };
const hoch = (v, e) => v < 0 ? -Math.pow(-v, e) : Math.pow(v, e), punktAuf = (r, a, off = 0) => { const s = sin(a), c = cos(a), e = 2 / r[4]; return [(r[0] + off) * hoch(s, e), 0, r[3] - (c > 0 ? r[1] + off : r[2] + off) * hoch(c, e)]; };
const LEIB = ringe([[.79, .15, .072, .092, 0, 2.2], [.83, .158, .088, .112, 0, 2.2], [.88, .158, .094, .117, 0, 2.2], [.94, .15, .095, .106, 0, 2.2], [1, .142, .095, .093, 0, 2.2], [1.06, .139, .096, .087, 0, 2.2], [1.13, .147, .102, .093, 0, 2.3], [1.2, .158, .112, .103, 0, 2.35], [1.25, .165, .12, .109, 0, 2.4], [1.3, .17, .117, .112, 0, 2.4], [1.345, .172, .1, .11, .002, 2.3], [1.38, .155, .08, .1, .008, 2.2], [1.405, .118, .068, .088, .018, 2.1], [1.43, .078, .062, .068, .03, 2], [1.455, .064, .062, .062, .035, 2]]);
const leib = (y, a, off = 0) => { const p = punktAuf(LEIB(y), a, off), q = abs(a > PI ? a - TAU : a), m = .011 * gl(y, 1.285, .045) * gl(q, .55, .36) - .006 * gl(q, 0, .13) * gl(y, 1.27, .06) + .006 * gl(q, 1.9, .4) * gl(y, 1.2, .06) + .007 * gl(q, 2.55, .3) * gl(y, 1.31, .05) - .01 * gl(q, PI, .2) * gl(y, 1.12, .18) + .013 * gl(q, 2.5, .42) * gl(y, .86, .05) - .008 * gl(q, PI, .12) * gl(y, .85, .05), l = hypot(p[0], p[2]) || 1; return [p[0] * (1 + m / l), y, p[2] * (1 + m / l)]; };
const JACKE = ringe([[.944, .163, .116, .124, 0, 2.2], [.985, .162, .117, .118, 0, 2.2], [.995, .17, .126, .124, 0, 2.2], [1.015, .173, .13, .124, 0, 2.2], [1.06, .167, .129, .118, 0, 2.2], [1.13, .168, .133, .122, 0, 2.25], [1.2, .173, .139, .129, 0, 2.3], [1.25, .177, .14, .133, 0, 2.35], [1.3, .182, .133, .133, 0, 2.35], [1.345, .186, .115, .128, .002, 2.3], [1.38, .172, .095, .119, .008, 2.2], [1.405, .137, .082, .108, .016, 2.1], [1.43, .096, .073, .088, .028, 2], [1.455, .076, .068, .074, .034, 2]]);
/** Zeilen der Jacke: die ersten drei als Anteil zwischen Halsausschnitt und Schulter, dann Höhen */
const JH = [0, .34, .67, 1.375, 1.345, 1.31, 1.275, 1.24, 1.205, 1.17, 1.135, 1.1, 1.065, 1.035, 1.012, .996, .985, .965, .944];
/** Falten der Jacke in m, a 0 vorn … 2π */
const jfalten = (y, a) => { const q = a > PI ? a - TAU : a, d = abs(q), r = PI - d, sg = Math.sign(q) || 1; return .0042 * sin(a * 21 + 3 * noise(a * 3, 1)) * ss(1.085, 1.0, y) * ss(.988, 1.0, y) + .0065 * sin((y - r * .055) * 78 + 2.2 * noise(a * 1.7, y * 7)) * ss(1.3, 1.17, y) * ss(1.0, 1.05, y) * (.35 + .65 * ss(1.5, .5, r)) * (.6 + .8 * noise(a * 1.3 + 5, y * 5)) + .006 * sin((y * 60 + d * 7.5) + sg * .9) * gl(d, 1.35, .5) * gl(y, 1.22, .085) + .006 * (noise(a * 2.1 + 3, y * 11) - .5) - .005 * gl(r, 0, .22) * gl(y, 1.2, .1); };
const offen = (y) => kurve([.944, 1.06, 1.2, 1.3, 1.38, 1.43], [.098, .094, .086, .074, .06, .046], y), rand = (y) => { const r = JACKE(y); return Math.asin(min(1, Math.pow(offen(y) / r[0], r[4] / 2))); }, oben = (a) => 1.4445 - .013 * cos(a);
const jacke = (y, a, off = 0) => { const p = punktAuf(JACKE(y), a, off + jfalten(y, a)), q = abs(a > PI ? a - TAU : a), k = .01 * ss(rand(y) + .35, rand(y), q) * ss(1.42, 1.3, y) * ss(.96, 1.05, y); return [p[0], y, p[2] - k]; };

function rumpf(n, L) {
  const t = L.top, fein = !n.grob;
  // Shirt
  const hemd = stoff(t.shirt ?? '#efece4', .05, { rel: 9, tuch: 1 }), Z = 16, S = 41, sf = (y, a) => { const q = a; return .0045 * sin(y * 70 + abs(q) * 5 + 2 * noise(q * 2, y * 9)) * ss(1.24, 1.12, y) * ss(1.5, .5, abs(q)) * (.5 + noise(q * 1.4 + 2, y * 6)) + .0035 * sin(q * 13 + 2 * noise(q, y * 4)) * ss(1.05, .93, y) + .003 * sin(y * 40 - abs(q) * 9) * gl(abs(q), .9, .4) * gl(y, 1.2, .1); };
  n.gitter(Z, S, (i, j) => { const a = (j / (S - 1) * 2 - 1) * PI, q = abs(a), y0 = mix(1.398, 1.438, ss(.2, 2.2, q)), v = i / (Z - 1), y = i === Z - 1 ? .908 : i === 0 ? y0 : mix(y0, .902, Math.pow(v, 1.05)), tief = ss(rand(max(.95, y)) + .06, rand(max(.95, y)) + .3, q) * ss(.94, .97, y), o = i === Z - 1 ? .002 : .007 + (i < 2 ? .002 : 0) - tief * .014, p = leib(y, a, o + sf(y, a) * (1 - tief)), h = ss(1.26, 1.1, y) * ss(rand(1.1) + .3, .3, q); p[2] = min(p[2], mix(p[2], -.118, h * .7)); if (y < .95) { p[0] *= 1 + .045 * ss(.95, .91, y); p[2] *= 1 + .065 * ss(.95, .91, y); } return { p, t: tx('shirt', .5 - a / 2.7, v), s: hemd, k: (i === Z - 1 ? .45 : 1) * (.62 + .38 * ss(1.15, .45, q)) * (q > 1.3 && y > .95 ? .5 : 1), w: WJ(p[0], y) }; }, { zu: true, weg: (i, j) => i > 1 && i < Z - 5 && (abs(j - (S - 1) / 2 + .5) > 9), aus: [0, 1.15, 0], halt: [1, Z - 5] });
  // Jacke außen
  const top = stoff(t.c, .32, { rel: 6, tuch: .35 }), J = fein ? 45 : 41, H = JH, yo = (i, a) => i < 3 ? mix(oben(a), 1.395, H[i]) : H[i], bund = stoff(t.collar3 ?? '#17191d', .05, { rel: 6, tuch: 1 });
  n.gitter(H.length, J, (i, j) => { const u = j / (J - 1), r = rand(i < 3 ? yo(i, 0) : H[i]), a = mix(r, TAU - r, u), y = yo(i, a), p = jacke(y, a, i > 15 ? .003 : 0); return { p, t: tx('jacke', u, (1.4575 - y) / .514), s: i > 15 ? bund : top, k: i === 16 ? .6 : .9 + .1 * ss(1, 1.2, y), w: WJ(p[0], y) }; }, { aus: [0, 1.15, 0], halt: [15, 16] });
  // Futter an der offenen Kante, unten umgeschlagen; Reißverschluss
  const futter = stoff(t.lining ?? '#5e2f22', .25, { rel: 2, tuch: .4 }), zipp = stoff('#c9c6bd', .7, { met: .9 }), mitte = [0, 1.15, 0];
  for (const s of [1, -1]) { n.gitter(H.length - 1, 4, (i, j) => { const y = yo(i, 0), a = rand(y) + [0, .012, .16, .42][j], p = jacke(y, s > 0 ? a : TAU - a, [0, -.004, -.007, -.013][j]); return { p, s: futter, k: [.7, .8, .55, .3][j], w: WJ(p[0], y) }; }, { aus: [0, 1.15, -.6] }); if (fein) n.gitter(H.length - 1, 3, (i, j) => { const y = yo(i, 0), a = rand(y) + [-.004, -.03, .006][j], p = jacke(y, s > 0 ? a : TAU - a, [.0012, -.001, -.004][j]); return { p, t: tx('jacke', s > 0 ? .004 : .996, (1.4575 - y) / .514), s: zipp, k: 1, w: WJ(p[0], y) }; }, { aus: mitte }); }
  n.gitter(2, J, (i, j) => { const y = .944, r = rand(y), a = mix(r, TAU - r, j / (J - 1)), p = jacke(y, a, -i * .02); p[1] += i * .004; return { p, s: bund, k: .35, w: WT(p[0], y) }; }, { aus: [0, 1.2, 0] });
  // Stehkragen aus Rippstrick, vorn abgerundet
  const kr = stoff(t.collar3 ?? '#17191d', .05, { rel: 1.6, tuch: 1 }), K = 31, KP = [[-.004, -.001], [.014, -.0055], [.029, -.006], [.0335, -.0025], [.0315, .002], [.014, .003], [-.012, .001]];
  n.gitter(KP.length, K, (i, j) => { const u = j / (K - 1) * 2 - 1, r0 = rand(oben(0)) + .05, a = PI + u * (PI - r0), [dy, d] = KP[i], v = sqrt(max(0, 1 - ss(.86, 1.02, abs(u)) ** 2)), y0 = oben(a), p = i === 6 ? jacke(y0 + dy, a, .0015) : punktAuf(JACKE(y0), a, d + .004 * ss(.6, 1, abs(u)) * sat(dy * 30)); return { p: [p[0], y0 + dy * v * mix(1, .92, ss(.3, .9, abs(u))), p[2]], t: tx('jacke', .1 + .8 * (u * .5 + .5), .955 - .03 * i / 6), s: kr, k: i < 3 ? .5 + .15 * i : 1, w: WT(p[0], min(y0, 1.445)) }; }, { aus: 1 });
}

/** Ärmel rechts: Ringe vom Armloch über die Schulter bis zur hochgeschobenen Manschette [x, y, Kippung, Weite quer, Weite vorn/hinten] */
const AERMEL = [[.104, 1.336, 90, .058, .066], [.138, 1.337, 79, .062, .069], [.164, 1.326, 55, .063, .069], [.179, 1.302, 28, .06, .066], [.1845, 1.266, 8, .057, .062], [.184, 1.23, 0, .0548, .059], [.184, 1.195, 0, .0535, .057], [.184, 1.165, 0, .0525, .0555], [.184, 1.138, 0, .053, .056], [.184, 1.115, 0, .0555, .0585], [.184, 1.097, 0, .053, .0555], [.184, 1.08, 0, .057, .06], [.184, 1.065, 0, .053, .056], [.184, 1.051, 0, .056, .0585], [.184, 1.041, 0, .0485, .053], [.184, 1.034, 0, .049, .054], [.184, 1.012, 0, .0485, .0535], [.184, 1.01, 0, .043, .047]];
function aermel(n, L) {
  const s = stoff(L.top.c, .32, { rel: 6.5, tuch: .35 }), bund = stoff(L.top.collar3 ?? '#17191d', .05, { rel: 6, tuch: 1 }), S = 19;
  n.gitter(AERMEL.length, S, (i, j) => { const [cx, cy, f0, rq, rz] = AERMEL[i], f = f0 * D2R, a = j / (S - 1) * TAU - PI, ys = cy, fa = i > 2 && i < 15 ? .0042 * sin(ys * 150 + 2.4 * sin(a + .6) + 3 * noise(a * .8, ys * 9)) * ss(1.24, 1.1, ys) + .0035 * sin(ys * 85 - 2.5 * cos(a)) * gl(ys, 1.19, .06) + .003 * (noise(cos(a) * 1.5 + 4, ys * 22) - .5) : 0, e = (rq + fa) * cos(a), z = -(rz + fa) * sin(a) + .005 + .004 * cos(a) * 0; const p = [cx + cos(f) * e, cy + sin(f) * e, z], k = ss(100, 20, f0) * (1 - .55 * ss(1.27, 1.33, p[1]) * ss(.2, .14, p[0])); const w = p[1] > 1.2 ? [B.chest, 1 - mix(.25, 1, k), B.uaR, mix(.25, 1, k)] : WA(p[0], p[1]); return { p, t: tx('aermel', (a + PI) / TAU, i / (AERMEL.length - 1)), s: i > 14 ? bund : s, k: i === 17 ? .4 : i > 14 ? .95 : (i === 14 ? .65 : 1) * (.72 + .28 * ss(-1, -.3, cos(a))), w }; }, { zu: true, aus: [.16, 1.2, .005], halt: [14, 15] });
}
/** Unterarm und Handfläche rechts [y, Dicke, Breite, Mitte x, Mitte z] */
const ARM = [[1.06, .039, .044, 0, 0], [1.03, .0405, .046, .0005, 0], [1, .0415, .0478, .001, -.001], [.965, .038, .044, 0, 0], [.93, .0318, .0375, 0, 0], [.9, .0272, .033, 0, 0], [.876, .025, .031, 0, 0], [.858, .0242, .0325, 0, .001], [.838, .0225, .0385, .001, 0], [.818, .021, .0418, .002, 0], [.798, .0195, .0432, .003, 0], [.782, .0165, .0425, .003, 0], [.772, .0105, .04, .003, 0], [.769, .002, .034, .002, 0]];
const FINGER = [[-.0315, .0945, .0098, .08], [-.0103, .104, .0102, 0], [.0112, .0965, .0097, -.03], [.0312, .078, .0083, -.09]]; // [z, Länge, Dicke, Spreizung]
function arme(n, L, sh) {
  const haut = haut_(L.skin, .3, { rel: 1.3 }), hs = L.gloves ? stoff(L.gloves, .1) : haut_(L.skin, .3, { rel: 1.2 }), S = 15, Z = .006;
  n.gitter(ARM.length, S, (i, j, hd = 0) => { const [y, d, b, cx, cz] = ARM[i], a = j / (S - 1) * TAU - PI, c = cos(a), s = sin(a), hand = ss(.87, .83, y), innen = c < 0 ? 1 - .22 * hand : 1, m = .003 * gl(y, 1.02, .04) * gl(a, 1, .7) + .0025 * gl(y, 1, .05) * gl(abs(a), PI, .8) + .0022 * gl(y, .884, .012) * gl(a, -.7, .4) - .004 * hand * gl(abs(a), PI, .6) * ss(.775, .8, y); return { p: [sh + cx + (d * innen + m) * hoch(c, .9), y, Z + cz - (b + m) * hoch(s, .95)], t: hd ? tx('hand', .02 + .45 * (a + PI) / TAU, (.876 - y) / .11) : tx('arm', (a + PI) / TAU, (1.06 - y) / .188), s: hd ? hs : haut, k: ((v) => [v, v * (1 - .03 * hand), v * (1 - .04 * hand)])(i < 2 ? .6 + .2 * i : 1), w: WA(sh, y) }; }, { zu: true, aus: [sh, .9, Z], teil: (i) => +(ARM[i][0] < .88), halt: [6] });
  const finger = (P, r, w, sg) => n.gitter(P.length, sg + 1, (i, j) => { const a = j / sg * TAU - PI, p = P[i], q = P[min(P.length - 1, i + 1)], o = P[max(0, i - 1)], t = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], l = hypot(...t), T = t.map((v) => v / l), u = [1, 0, 0], d = T[0], X = [u[0] - T[0] * d, -T[1] * d, -T[2] * d], xl = hypot(...X), E = X.map((v) => v / xl), F = [T[1] * E[2] - T[2] * E[1], T[2] * E[0] - T[0] * E[2], T[0] * E[1] - T[1] * E[0]], c = cos(a), s = sin(a), R = r * p[3], nagel = !L.gloves && !n.grob && i >= P.length - 3 && i < P.length - 1 && c > .6; return { p: [p[0] + (E[0] * c * .92 + F[0] * s) * R, p[1] + (E[1] * c * .92 + F[1] * s) * R, p[2] + (E[2] * c * .92 + F[2] * s) * R], t: tx('hand', .52 + .46 * (a + PI) / TAU, i / (P.length - 1)), s: hs, k: nagel ? [1.12, 1.08, 1.08, .55] : c < -.5 ? [1, .93, .91] : [1, .975, .965], w: typeof w === 'function' ? w(p[1]) : w }; }, { zu: true });
  for (let f = 0; f < 4; f++) { const [z, len, r, spr] = FINGER[f], P = []; let x = sh + .003, y = .794, zz = Z + z, al = .06; const T = [0, .16, .34, .47, .6, .74, .86, .95, 1], D = [.98, 1.04, .97, 1.05, .95, .97, .88, .66, .18]; for (let i = 0; i < T.length; i++) { if (i) { const d = (T[i] - T[i - 1]) * len; al = T[i] > .74 ? .52 : T[i] > .47 ? .36 : .1; x -= sin(al) * d; y -= cos(al) * d; zz += spr * .1 * d; } P.push([x, y, zz, D[i]]); } const ix = f === 0 ? B.ixR : B.fiR; finger(P, r, (h) => { const e = sat((.797 - h) / .02); return [B.haR, 1 - e, ix, e]; }, n.grob ? 4 : 6); }
  finger([[sh + .001, .85, Z - .018, 1.15], [sh - .003, .828, Z - .035, 1.35], [sh - .007, .805, Z - .049, 1.12], [sh - .01, .786, Z - .057, 1.08], [sh - .013, .768, Z - .062, .95], [sh - .016, .752, Z - .065, .82], [sh - .018, .744, Z - .066, .3]], .0112, [B.haR, 1], n.grob ? 4 : 6);
}

// --- Jeans: jede Seite ein Schlauch, der über dem Schritt an der Mittelnaht offen ist [y, seitlich, vorn, hinten, Mitte z] ---
const BEIN = ringe([[.04, .0545, .062, .055, .004, 2], [.075, .0535, .059, .054, .002, 2], [.11, .051, .051, .052, .004, 2], [.16, .05, .048, .052, .006, 2], [.22, .051, .048, .057, .008, 2], [.29, .0535, .05, .064, .008, 2], [.36, .0555, .053, .066, .006, 2], [.43, .0575, .0585, .06, .002, 2], [.48, .061, .065, .058, 0, 2], [.53, .064, .068, .061, 0, 2], [.6, .07, .076, .069, 0, 2], [.68, .0765, .084, .079, 0, 2], [.75, .081, .087, .088, 0, 2], [.82, .084, .088, .098, 0, 2]]), BX = .086;
const bfalten = (y, a) => { const v = cos(a), s = sin(a); return .0055 * sin(y * 190 + 1.6 * sin(a * 2 + 1) + 4 * noise(v * 1.2, y * 12)) * ss(.2, .1, y) * ss(.035, .06, y) + .0045 * sin(y * 120 - abs(s) * 2.5 + 2 * noise(s * 2 + 7, y * 9)) * gl(y, .475, .065) * ss(.35, -.75, v) + .003 * sin(y * 85 + s * 3) * gl(y, .5, .08) * ss(0, .8, v) + .004 * sin(y * 95 + s * 2.4) * gl(y, .775, .05) + .003 * (noise(v * 2 + 3, y * 17) - .5); };
function hose(n, L) {
  const st = stoff(L.legs.c, .04, { rel: 9, tuch: .8 }), A = 17, I = 8, Y = [.97, .935, .9, .868, .84, .815, .793, .772, .745, .71, .665, .615, .565, .525, .495, .468, .44, .4, .345, .285, .225, .175, .145, .12, .1, .082, .064, .05, .052], cr = 6;
  n.gitter(Y.length, A + I, (i, j) => {
    const y = Y[i], aussen = j < A, u = aussen ? j / (A - 1) : (j - A + 1) / I, a = aussen ? mix(-55, 235, u) * D2R : mix(235, 305, u) * D2R, r = BEIN(max(y, .04)), q = punktAuf(r, a, i === Y.length - 1 ? -.006 : bfalten(y, a)), saum = y < .15 ? (cos(a) * .017 - .003) * ss(.13, .05, y) : 0, b = [BX + q[0], y + saum, q[2]];
    const g = ss(.838, .728, y), o = leib(max(y, .795), aussen ? u * PI : 0, .005); const eng = mix(1, .8, ss(.86, .795, y)); let h = [o[0], y, o[2] * eng]; if (!aussen) h = [0, y, mix(leib(.795, PI, .005)[2], leib(.795, 0, .005)[2], u) * eng];
    const p = [mix(h[0], b[0], g), b[1], mix(h[2], b[2], g)]; if (j === 0 || j === A - 1 || (!aussen && i <= cr)) if (i <= cr) p[0] = -.002; /* beide Hälften überlappen an der Mittelnaht, sonst blitzt der Hintergrund durch */ const e = sat((.535 - y) / .11), kn = sat((.11 - y) / .05) * .6, w = ss(.955, .79, y) * .97, rr = ss(-.05, .05, p[0]);
    return { p, t: tx('jeans', aussen ? u * .72 : .72 + .28 * u, (.97 - y) / .93), s: st, k: (i === Y.length - 1 ? .35 : 1) * (y > .885 ? .5 + .5 * ss(.92, .87, y) : 1) * (.72 + .28 * ss(-.02, .06, p[0]) * 1) * (y < .1 && i < Y.length - 1 ? .92 : 1), w: y > .56 ? [B.hips, 1 - w, B.thR, w * rr, B.thL, w * (1 - rr)] : y > .3 ? [B.thR, 1 - e, B.shR, e] : [B.shR, 1 - kn, B.ftR, kn] };
  }, { zu: true, weg: (i, j) => i < cr && j >= A - 1, aus: [BX, .5, 0], halt: [cr] });
}

// --- Schuhe [z, halbe Breite, Höhe] ---
const SCHUH = [[.083, .01, .052], [.077, .026, .078], [.06, .0345, .09], [.035, .0375, .094], [.005, .0385, .094], [-.025, .0395, .088], [-.055, .043, .076], [-.085, .047, .064], [-.115, .049, .055], [-.143, .0475, .0495], [-.168, .041, .045], [-.186, .029, .041], [-.196, .013, .0365], [-.199, .001, .033]], bug = (z) => .012 * ss(-.11, -.2, z) ** 1.5, WF = (z) => { const u = sat((-.08 - z) / .04); return [B.ftR, 1 - u, B.toR, u]; };
function schuhe(n, L) {
  const c = L.feet.c, leder = stoff(c, .35, { rel: 5 }), sohle = stoff('#ece8de', .2, { rel: 5 }), S = 15, X = BX + .003, N = SCHUH.length, innen = (z) => .006 * ss(.02, -.12, z);
  n.gitter(N, S, (i, j) => { const [z, b, h] = SCHUH[i], f = (j / (S - 1) * 2 - 1), a = f * 1.62, y0 = .026, o = cos(a), x = b * hoch(sin(a), .82), hh = (h - y0) * (o > 0 ? Math.pow(o, .72) : o * .3); return { p: [X + x * (x > 0 ? 1.04 : .97) - innen(z), y0 + hh + bug(z), z], t: tx('schuh', i / (N - 1), .02 + .7 * j / (S - 1)), s: leder, k: .55 + .45 * ss(.028, .045, y0 + hh), w: WF(z) }; }, { aus: [X, .03, -.05] });
  const U1 = []; for (let i = 0; i < N; i++) U1.push([SCHUH[i][1], SCHUH[i][0]]); for (let i = N - 2; i >= 0; i--) U1.push([-SCHUH[i][1], SCHUH[i][0]]); U1.push([SCHUH[0][1], SCHUH[0][0]]);
  n.gitter(7, U1.length, (i, j) => { const [x, z] = U1[j], [g, y] = [[0, .002], [.86, 0], [1, .003], [1.02, .011], [1.03, .024], [1, .0325], [.93, .032]][i], w = max(.001, abs(x)); return { p: [X + Math.sign(x) * (w * g + (g > 0 ? .0035 : 0)) * (x > 0 ? 1.04 : .97) - innen(z), y + bug(z) + (z > .03 ? .004 * (i > 3 ? 1 : 0) : 0), z * (z < 0 ? 1.018 : 1.05)], t: tx('schuh', j / (U1.length - 1), .74 + .24 * i / 6), s: sohle, k: i < 2 ? .45 : i < 3 ? [.52, .4, .3] : 1, w: WF(z) }; }, { aus: [X, .03, -.05] });
  if (n.grob) return; const band = stoff('#f4f1ea', .1); for (let k = 0; k < 5; k++) { const z = -.038 - k * .0165, h = kurve(SCHUH.map((r) => -r[0]), SCHUH.map((r) => r[2]), -z) + bug(z) + .0018; n.gitter(5, 5, (i, j) => { const u = i / 4 * 2 - 1, a = j / 4 * TAU; return { p: [X + u * .0215 + .001 * (k % 2 ? 1 : -1) * u - innen(z), h - u * u * .0062 + sin(a) * .0019, z + (k % 2 ? 1 : -1) * u * .003 + cos(a) * .0036], s: band, k: .75 + .25 * (sin(a) * .5 + .5), w: WF(z) }; }, { zu: true }); }
}

// --- Uhr links, Armband rechts, Ring, Kette ---
function schmuck(n, L, sh) {
  const Z = .006, y = .899; if (n.grob) return; const leder = stoff('#2a1b13', .3), stahl = stoff('#b9bcc0', .82, { met: 1 }), blatt = stoff('#ffffff', .95), W = (h) => { const e = sat((.888 - h) / .034); return [B.laL, 1 - e, B.haL, e]; };
  n.gitter(4, 17, (i, j) => { const a = j / 16 * TAU, [h, o] = [[-.0095, .0005], [-.008, .0035], [.008, .0035], [.0095, .0005]][i]; return { p: [-sh - (.0278 + o) * cos(a), y + h, Z - (.0337 + o) * sin(a)], s: leder, k: 1, w: W(y) }; }, { zu: true, aus: [-sh, y, Z] });
  const G = [[.0165, 0], [.0185, .002], [.0185, .008], [.0165, .0105], [.0145, .0105]], sch = (r, d, a) => [-sh - .0285 - d, y + sin(a) * r, Z + cos(a) * r]; n.gitter(5, 17, (i, j) => { const a = j / 16 * TAU; return { p: sch(G[i][0], G[i][1], a), s: stahl, k: i === 3 ? 1.2 : .85, w: W(y) }; }, { zu: true, aus: [-sh, y, Z] }); n.gitter(2, 17, (i, j) => { const a = j / 16 * TAU, r = i * .0147; return { p: sch(r, .0102, a), t: tx('uhr', .5 + cos(a) * .48 * i, .5 - sin(a) * .48 * i), s: blatt, w: W(y) }; }, { zu: true, aus: [-sh, y, Z] });
  for (const [h, c, r] of [[.9, '#5b3a22', .0022], [.8925, '#1d1a18', .0026]]) n.gitter(17, 5, (i, j) => { const a = i / 16 * TAU, q = j / 4 * TAU, R = r * cos(q); return { p: [sh + (.0278 + R + .001) * cos(a), h + r * sin(q) + .002 * sin(a), Z - (.0335 + R + .001) * sin(a)], s: stoff(c, .3), k: .8 + .3 * (i % 2), w: [B.laR, 1 - sat((.888 - h) / .034), B.haR, sat((.888 - h) / .034)] }; }, { zu: true, aus: [sh, h, Z] });
  { const [z, , r] = FINGER[2]; n.gitter(4, 9, (i, j) => { const a = j / 8 * TAU, [h, o] = [[-.003, .0006], [-.0022, .0018], [.0022, .0018], [.003, .0006]][i]; return { p: [-sh - .0012 - (r * .96 + o) * cos(a), .768 + h, Z + z - (r + o) * sin(a)], s: stahl, w: [B.fiL, 1] }; }, { zu: true, aus: [-sh, .768, Z + z] }); }
  const gold = stoff('#d9b45a', .8, { met: 1 }), K = 45; n.gitter(K, 4, (i, j) => { const u = i / (K - 1) * 2 - 1, a = u * 2.5, tief = .5 + .5 * cos(a), h = 1.446 - .05 * tief * tief, p = leib(h, a, .0085 + .003 * tief), q = j / 3 * TAU, r = .0011 + .0006 * (i % 2); return { p: [p[0], p[1] + r * sin(q) * 1.2, p[2] - r * cos(q) * Math.sign(cos(a) || 1)], s: gold, k: i % 2 ? 1.15 : .6, w: [B.chest, .75, B.neck, .25] }; }, { zu: true });
}

// --- Figur zusammensetzen ---
export function* teile(L, D, lod = 0) {
  const n = new Netz(); n.grob = lod > 0 ? 1 : 0; const sh = D.sh; let m;
  kopf(n, L); yield; yield; if (L.glasses) brille(n, L); rumpf(n, L); yield;
  m = n.marke(); aermel(n, L); arme(n, L, sh); hose(n, L); schuhe(n, L); n.spiegel(m, (u, v) => u >= FELD.arm[0] / TX && u < (FELD.arm[0] + FELD.arm[2]) / TX && v > FELD.arm[1] / TX && v < (FELD.arm[1] + FELD.arm[3]) / TX ? WEISS : [u, v]); yield; schmuck(n, L, sh); beiwerk(n, L, D); yield;
  const i0 = n.i.length; if (!L.hat || !['haube', 'kopftuch', 'gugel', 'kapuze', 'pilot', 'taucher', 'bade'].includes(L.hat.k)) haar(n, L); straehnen(n, L); druck(n, L); return n.bau(n.i.length > i0 ? [[0, i0, 0], [i0, n.i.length, 1]] : [[0, i0, 0]]);
}
/** Hüte und Taschen aus dem Baukasten der übrigen Figuren, an diesen Kopf und diese Jacke angepasst */
function beiwerk(n, L, D) {
  if (!L.hat && !L.items?.length) return; const lod = n.grob ? 1 : 0, hs = D.hs, S = [.8, .86, .944, .985, 1.015, 1.06, 1.13, 1.2, 1.25, 1.3, 1.345, 1.38, 1.405, 1.43].map((h) => { const r = JACKE(max(.944, h)); return { h, x: r[0], f: r[1] - r[3], b: r[2] + r[3] }; }), col = (h, s, g = 0) => C(h, g), basis = { L, D, hs, T: S, S, col, H: [], y_: (h) => YE - .024 + h * .76, skin: C(L.skin), hair: C(L.hair.c), top: C(L.top.c) };
  const nimm = (g, f) => { const v0 = n.zahl; for (let i = 0; i < g.p.length / 3; i++) { const p = f(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]); n.p.push(...p); n.n.push(g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2]); for (let k = 0; k < 4; k++) { n.c.push(g.c[i * 4 + k]); n.si.push(g.si[i * 4 + k]); n.sw.push(g.sw[i * 4 + k]); n.m.push(0); } n.t.push(...WEISS); } for (const i of g.i) n.i.push(i + v0); };
  if (L.hat) { const g = new Geo(lod); hat({ ...basis, b: g }); nimm(g, (x, y, z) => [x * .84, y + .004, z * .93 + .016]); }
  if (L.items?.length) { const g = new Geo(lod), o = { ...basis, b: g, F: (rows, off, c, op) => g.strip(S, rows, off, c, { w: WT, ...op }), dot: () => {} }; for (const i of L.items) ITEM[i.k]?.(o, i); nimm(g, (x, y, z) => [x, y, z]); }
}
/** Stickerei auf dem Rücken: dieselben Gitterpunkte wie die Jacke, 1,5 mm darüber, Umriss aus der Deckkraft der Textur */
function druck(n, L) {
  if (L.items?.some((i) => ['rucksack', 'ranzen', 'flasche', 'umhang'].includes(i.k))) return; const g = stoff(L.top.druck ?? '#d8c9a4', .25, { rel: 2, tuch: .6 }), J = n.grob ? 41 : 45, j0 = (J - 1) / 2 - 10;
  n.gitter(9, 21, (i, j) => { const y = JH[i + 4], r = rand(y), a = mix(r, TAU - r, (j + j0) / (J - 1)), p = jacke(y, a, .0015); return { p, t: tx('druck', .5 - (a - PI) / 1.9, (1.345 - y) / .27), s: g, w: WJ(p[0], y) }; }, { aus: [0, 1.2, 0] });
}
// --- Textur malen ---
/** Felder: f(u, v, i, j) setzt F.r F.g F.b (Farbfaktor) und F.h (Höhe 0..1) */
const F = { r: 1, g: 1, b: 1, h: .5 }, faktor = (x) => Math.cbrt(min(7.9, max(0, x))) * 127.5;
const grat = (x) => 1 - abs(((x % 1) + 1) % 1 * 2 - 1), linie = (d, w) => 1 - ss(w * .5, w, abs(d)), strich = (t, je = .5) => ((t % 1) + 1) % 1 < je ? 1 : 0;
const fein = (x, y) => noise(x, y) * .5 + noise(x * 2.1 + 5, y * 2.1) * .3 + noise(x * 4.3, y * 4.3 + 9) * .2;
/** Zeichnung (Leinwand) als Maske 0..1 */
function maske(w, h, mal) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; mal(g, w, h); const d = g.getImageData(0, 0, w, h).data, o = new Float32Array(w * h); for (let i = 0; i < w * h; i++) o[i] = d[i * 4] / 255; return o; }
/** Schwan mit offenen Flügeln, Mitte (0, 0), rund 200 breit */
function schwan(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s); const feder = (bx, by, a, l, w) => { const tx = bx + cos(a) * l, ty = by + sin(a) * l, nx = -sin(a) * w, ny = cos(a) * w; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + cos(a) * l * .55 + nx, by + sin(a) * l * .55 + ny, tx, ty); g.quadraticCurveTo(bx + cos(a) * l * .5 - nx, by + sin(a) * l * .5 - ny, bx, by); g.fill(); g.save(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 1.6; g.stroke(); g.restore();  };
  for (const q of [-1, 1]) { // Schwungfedern, darüber die geschlossene Flügeldecke
    g.save(); g.scale(q, 1); for (let k = 0; k < 8; k++) feder(16 + k * 1.4, 0 + k * 2.6, mix(-1.3, .5, k / 7), mix(92, 56, (k / 7) ** 1.4), 17);
    const decke = () => { g.beginPath(); g.moveTo(6, 6); g.bezierCurveTo(12, -30, 24, -52, 34, -50); g.bezierCurveTo(50, -40, 58, -14, 50, 10); g.bezierCurveTo(44, 26, 26, 34, 8, 34); g.closePath(); }; g.save(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 5; decke(); g.stroke(); g.restore(); decke(); g.fill();
    g.save(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 2; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(8, 14, 24 + k * 13, -1.15 + k * .04, .45); g.stroke(); } g.restore(); g.restore();
  }
  g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(0, 24, 20, 32, 0, 0, TAU); g.fill(); g.lineWidth = 18; g.beginPath(); g.moveTo(0, 8); g.bezierCurveTo(-6, -16, 26, -26, 13, -52); g.bezierCurveTo(8, -63, -8, -62, -9, -51); g.stroke(); g.restore();
  g.beginPath(); g.ellipse(0, 25, 16.5, 28, 0, 0, TAU); g.fill(); for (let k = -2; k < 3; k++) feder(k * 3, 44, PI / 2 - k * .3, 32 - abs(k) * 4, 5); g.lineWidth = 11; g.beginPath(); g.moveTo(0, 14); g.lineTo(0, 10); g.bezierCurveTo(-6, -16, 26, -26, 13, -52); g.bezierCurveTo(8, -63, -8, -62, -9, -51); g.stroke(); g.beginPath(); g.moveTo(-12, -55); g.lineTo(-29, -44); g.lineTo(-9, -46); g.fill(); g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(-7, -53, 1.6, 0, TAU); g.fill(); g.restore(); g.restore();
}
const bogenschrift = (g, t, x, y, r, a0, je, um = 1) => { g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < t.length; i++) { const a = a0 + (i - (t.length - 1) / 2) * je; g.save(); g.translate(x + sin(a) * r, y - cos(a) * r * um); g.rotate(a * um); g.fillText(t[i], 0, 0); g.restore(); } g.restore(); };
function malen() {
  const N = TX * TX * 4, bild = new Uint8Array(N).fill(128), feld1 = (k, f) => { const [X, Y, W, H] = FELD[k]; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { F.r = F.g = F.b = 1; F.h = .5; f(sat((i + .5 - RD) / (W - 2 * RD)), sat((j + .5 - RD) / (H - 2 * RD)), i, j); const o = ((Y + j) * TX + X + i) * 4, d = (hash(i, j) - .5) * .8; bild[o] = faktor(F.r) + .5 + d; bild[o + 1] = faktor(F.g) + .5 + d; bild[o + 2] = faktor(F.b) + .5 + d; bild[o + 3] = sat(F.h) * 254 + hash(j, i) * .999; } }, mal = (r, g = r, b = r) => { F.r *= r; F.g *= g; F.b *= b; };
  // Kopf: Haaransatz und Übergang an den Seiten, Bartschatten, Brauen, Lippen
  const { R, us, vs } = kopfdaten(), such = (l, v) => { let a = 0; while (a < l.length - 2 && l[a + 1] < v) a++; return [a, sat((v - l[a]) / (l[a + 1] - l[a]))]; }, sp = Array.from({ length: FELD.kopf[2] }, (_, i) => such(us, sat((i + .5 - RD) / (FELD.kopf[2] - 2 * RD)))), ze = Array.from({ length: FELD.kopf[3] }, (_, j) => such(vs, sat((j + .5 - RD) / (FELD.kopf[3] - 2 * RD))));
  feld1('kopf', (u, v, i, j) => {
    const [c, s] = sp[i], [q, t] = ze[j], A = R[q].r, D = R[q + 1].r, k = (m) => mix(mix(A[c].p[m], A[c + 1].p[m], s), mix(D[c].p[m], D[c + 1].p[m], s), t), x = k(0), y = k(1), z = k(2), n1 = hash(i, j), n2 = noise(i * .9, j * .9), gross = fein(x * 1.1 + 3, y * 1.1 + z), punkt = n1 * .55 + n2 * .45;
    F.h = .5 + .1 * (n2 - .5) + .06 * (n1 - .5); mal(.93 + .14 * gross, .94 + .12 * gross, .95 + .1 * gross); if (z > 5) { const st = linie(y - 3.7 - .1 * cos(x), .12) + linie(y - 4.9 - .12 * cos(x * .8), .11); F.h -= .12 * st * ss(4.5, 2, x); }
    // Bart
    const yb = -2.2 - (z - 1.5) / 7 * 4.6, wange = ss(.25, -1.3, y - yb) * ss(.7, 1.9, z), schnauz = gl(y, -5.95, .75) * ss(2.9, 2.2, x) * ss(-.1, .35, x + .15) * ss(5, 7, z), lippe = y < -6.3 && y > -8.6 && x < 2.9 ? ss(2.75, 2.35, x) * ss(-8.55, -8.25, y) * ss(-6.35, -6.6, y) : 0, bart = max(wange * ss(-13.8, -11.6, y), schnauz) * (1 - lippe) * (1 - .45 * gl(x, 1.7, .6) * gl(y, -8.6, .5)) * (y < -5 || z < 8.8 ? 1 : 0);
    if (bart > .01) { const d = bart * (.42 + .5 * ss(.38, .8, punkt)); mal(1 - d * .6, 1 - d * .55, 1 - d * .45); F.h += bart * .1 * ss(.45, .85, punkt); }
    // Haar an den Seiten: kurz, nach unten auslaufend, vorn scharf ausrasiert
    const zk = y > 3 ? mix(5, 6.6, ss(3, 7, y)) : y > 0 ? mix(3.3, 5, y / 3) : 2.9, seite = ss(.14, -.14, z - zk) * ss(-3.6, 4.6, y) ** .8 * (z > .7 ? ss(-.6, 1.2, y) : 1) + (y < 1.4 ? .62 * ss(.9, 1.5, z) * ss(3, 2.3, z - .12 * y) * ss(-6, -3.2, y) * ss(1.4, -.4, y) : 0), stirn = y > 5 ? ss(-.15, .3, y - (x < 4.2 ? 6.5 + .5 * ss(2, 4, x) : 7 - (x - 4.2) * 1.4)) : 0, hr = sat(max(seite, stirn)); if (hr > .01) { const d = hr * sat(.55 + .6 * ss(.25, .8, punkt) * (1 - .5 * hr) + .45 * hr * hr); mal(1 - d * .95, 1 - d * .945, 1 - d * .92); F.h += hr * .16 * (punkt - .4); }
    // Brauen: schräge Härchen
    if (z > 4 && y > .8 && y < 3.6) { const m = braue(x), dick = kurve([.7, 1.3, 3, 4.6, 5.9], [.1, .52, .5, .34, .06], x), e = ss(dick + .12, dick - .22, abs(y - m)) * ss(.75, 1.25, x) * ss(6, 5.3, x), st = noise((x * .75 - (y - m) * (x < 2 ? .5 : 1.1)) * 9 + 40, (y - m) * 3 + x * .8), d = e * sat(.5 + 1.1 * (st - .3)); if (d > 0) { mal(1 - d * .88, 1 - d * .87, 1 - d * .83); F.h += d * .15; } }
    // Lider, Nase, Lippen
    if (z > 6 && y > -1.6 && y < 1.4 && x > 1 && x < 5.6) { const l = ss(1.35, .2, abs(y - (y > 0 ? oberlid(x) : unterlid(x)))) * ss(1.2, 1.9, x) * ss(5.5, 4.6, x); mal(1 - l * .08, 1 - l * .15, 1 - l * .12); const k = linie(y - oberlid(x) - .05, .13) * ss(1.6, 2.2, x) * ss(5.4, 4.7, x), f = linie(y - oberlid(x) - .42, .1) * ss(1.7, 2.4, x) * ss(5.2, 4.4, x); mal(1 - .72 * k - .22 * f, 1 - .78 * k - .28 * f, 1 - .78 * k - .28 * f); F.h -= .3 * f; }
    if (z > 8 && y < -4.4 && y > -5.5) { const l = gl(x, .72, .34) * gl(y, -4.95, .22); mal(1 - l * .75, 1 - l * .82, 1 - l * .82); }
    if (z > 5 && y < -6.1 && y > -8.7 && x < 3) { const o = lippeO(x), un = lippeU(x), l = ss(o + .06, o - .12, y) * ss(un - .06, un + .14, y) * ss(2.8, 2.45, x), sl = linie(y - spalt(x), .13) * ss(3, 2.6, x), falte = noise(x * 11, y * 1.4); mal(1 - l * .1, 1 - l * (.25 + .1 * falte), 1 - l * (.24 + .1 * falte)); mal(1 - sl * .72, 1 - sl * .82, 1 - sl * .82); F.h += l * .16 * (falte - .5); }
  });
  // Jacke
  feld1('jacke', (u, v, i, j) => {
    const y = 1.4575 - v * .514, r0 = rand(min(1.43, y)), a = mix(r0, TAU - r0, u), q = a > PI ? a - TAU : a, d = abs(q), e = min(u, 1 - u) * .92, web = noise(i * .5, j * .5) + .3 * noise(i * .21, j * .21); let h = .5;
    if (y < .987) { const rp = .5 + .5 * sin(i * 1.5); h = .3 + .4 * rp; mal(.85 + .3 * rp); F.h = h + .08 * (web - .5); return; }
    const w1 = fein(q * 5 + 2 * noise(q * 2, y * 8), y * 24 + d * 3), w2 = grat(w1 * 2.6 + y * 3), knick = ss(.72, .98, w2) * (.35 + .65 * ss(1.33, 1.12, y)), raff = grat(q * 6.2 + 1.5 * noise(q * 3, y * 9)) * ss(1.075, 1, y); h += .3 * (w1 - .5) * ss(1.39, 1.25, y) + .1 * knick * ss(1.4, 1.3, y) + .16 * (raff - .5) * ss(1.075, 1, y);
    const naht = (s, b = .0035) => { const k = linie(s, b); h -= .3 * k; mal(1 - .4 * k); const st = linie(abs(s) - .0075, .0022) * strich((i + j) * .22, .62); h += .12 * st; mal(1 + .9 * st, 1 + .85 * st, 1 + .75 * st); }; if (d > .9) naht(y - 1.352 + .012 * cos(d)); else naht(y - 1.335); naht((d - 1.72) * .155 * (y < 1.27 ? 1 : 9)); if (e < .05) naht(e - .021); const tw = (d - .62) * .16, ty = y - 1.075 - (d - .8) * .16; if (tw > 0 && tw < .1) { const k = linie(ty, .006); h -= .35 * k; mal(1 - .55 * k); const st = linie(abs(ty) - .012, .0024); mal(1 + .6 * st); }
    if (e < .009) { mal(.6); h -= .1; } mal(.88 + .28 * w1 + .16 * knick); F.h = mix(.5, h, .8) + .035 * (web - .5);
  });
  feld1('aermel', (u, v, i, j) => { const w = u * TAU, x = cos(w), z = sin(w), web = noise(i * .5, j * .5) + .3 * noise(i * .21, j * .21); if (v > .835) { const rp = .5 + .5 * sin(i * 1.5); mal(.75 + .5 * rp); F.h = .3 + .4 * rp; return; } const b = ss(.3, .62, v), w1 = fein(x * 2 + z * 3.1 + 7, v * (14 + 12 * b) + z * 1.5 + x), kn = ss(.7, .97, grat(w1 * 2.7 + v * 4)); F.h = .5 + (.2 + .24 * b) * (w1 - .5) + .1 * kn * (.3 + b) + .025 * (web - .5); mal(.88 + .28 * w1 + .16 * kn); const k = linie((v - .815) * .4, .004); F.h -= .3 * k; mal(1 - .45 * k); });
  // Unterarm mit Tätowierung
  const [, , AW, AH] = FELD.arm, tat = maske(AW, AH, (g) => { // Bänder, Windrose, Wellen, Feder
    g.fillRect(0, 34, AW, 13); g.fillRect(0, 53, AW, 4); const X = 112, Y = 112; g.lineWidth = 2.2; for (const r of [35, 31]) { g.beginPath(); g.arc(X, Y, r, 0, TAU); g.stroke(); } for (let k = 0; k < 8; k++) { const a = k * PI / 4, l = k % 2 ? 24 : 44, b = k % 2 ? 6 : 8; g.save(); g.translate(X, Y); g.rotate(a); g.beginPath(); g.moveTo(0, -l); g.lineTo(b, -b); g.lineTo(0, 0); g.fill(); g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -l); g.lineTo(-b, -b); g.lineTo(0, 0); g.closePath(); g.stroke(); g.restore(); } for (let k = 0; k < 40; k++) { const a = k / 40 * TAU; g.fillRect(X + cos(a) * 33 - .8, Y + sin(a) * 33 - .8, 1.6, 1.6); }
    g.lineWidth = 2.6; for (let r = 0; r < 4; r++) { g.beginPath(); for (let x = -4; x <= AW + 4; x += 2) { const y = 176 + r * 9 + 3.6 * sin(x / AW * TAU * 8 + r * PI); x < 0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); } g.save(); g.translate(28, 116); g.rotate(.12); g.lineWidth = 1.8; g.beginPath(); g.moveTo(0, 46); g.quadraticCurveTo(-4, 0, 4, -48); g.stroke(); for (let k = 0; k < 17; k++) { const y = 26 - k * 4.4, l = 13 * sin((k + 2) / 19 * PI) + 2; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(q * l * .6, y - 3, q * l, y - 11); g.stroke(); } } g.restore(); for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(170, 84 + k * 30, 3 + k, 0, TAU); k === 1 ? g.stroke() : g.fill(); } });
  const ader = (x, y) => gl(x, 0, 1) * y; feld1('arm', (u, v, i, j) => { const m = tat[min(AH - 1, j) * AW + min(AW - 1, i)], n2 = noise(i * .8, j * .8), n3 = fein(u * 6, v * 7), hh = noise((u * 60 + v * 14), v * 46); mal(.94 + .12 * n3, .94 + .12 * n3, .95 + .1 * n3); F.h = .5 + .06 * (n2 - .5) + ader((u - .62 - .05 * sin(v * 9)) * 46, .22) * ss(.35, .6, v) + ader((u - .44 + .06 * sin(v * 7 + 1)) * 52, .18) * ss(.3, .55, v); mal(1 - .16 * ss(.62, .9, hh) * ss(.2, .5, u) * ss(1, .7, u)); const t = m * (.86 + .1 * n2); mal(1 - t * .84, 1 - t * .77, 1 - t * .66); });
  feld1('hand', (u, v, i, j) => { const n2 = noise(i * .8, j * .8), n3 = fein(u * 9, v * 8); mal(.95 + .1 * n3); F.h = .5 + .07 * (n2 - .5); if (u < .5) { const a = u / .47; let s = 0; for (const z of [.36, .455, .55, .645]) s += gl(a, z + (z - .5) * v * .35, .02); F.h += .3 * s * ss(.12, .4, v) * ss(.98, .7, v); const k = gl(v, .86, .05) * s; mal(1 + .03 * k, 1 - .1 * k, 1 - .1 * k); if (a < .15 || a > .85) { const l = linie(v - .35 - abs(a - .5) * .5, .03) + linie(v - .75, .03); F.h -= .2 * l; mal(1 - .12 * l, 1 - .2 * l, 1 - .2 * l); } } else { for (const t of [.47, .76]) { const l = grat(v * 44) * gl(v, t, .05); F.h -= .3 * l; mal(1 - .12 * l, 1 - .2 * l, 1 - .2 * l); } } });
  // Jeans: Köper, Abrieb, Nähte, Taschen
  feld1('jeans', (u, v, i, j) => {
    const y = .97 - v * .93, vorn = gl(u, .16, .12), hint = gl(u, .55, .13), koeper = ((i + j * 2) % 5) / 5, garn = noise(i * .55, j * .09) * .6 + noise(i * .11 + 4, j * .8) * .4, w1 = fein(u * 11 + 2, y * 34 + u * 4); let h = .5, hell = .62 + .16 * garn + .1 * koeper;
    hell += .62 * vorn * (gl(y, .7, .1) * .8 + gl(y, .5, .05) * .75) * (.65 + .5 * fein(u * 14, y * 40)) + .4 * hint * (gl(y, .84, .06) + .5 * gl(y, .47, .05)) + .1 * gl(y, .3, .15); // Abrieb an Schenkel, Knie, Gesäß
    const sitz = grat((y - .9 + u * .34) * 26 + noise(u * 6, y * 9)) * gl(u, .13, .09) * gl(y, .8, .05), knie = ss(.55, .95, grat(y * 27 + 1.5 * noise(u * 9, y * 14) + abs(u - .55) * 5)) * gl(y, .475, .07) * ss(.32, .48, u), saum = ss(.5, .95, grat(y * 31 + 1.8 * noise(u * 8, y * 21))) * ss(.2, .11, y); h += .22 * (w1 - .5) + .2 * sitz + .3 * knie + .3 * saum; hell += .28 * sitz + .24 * knie + .3 * saum;
    const st = [2.6, 1.65, .72], stich = (d, t) => { const k = linie(d, .0034) * (.45 + .55 * strich(t * 130, .68)); if (k > 0) { h += .1 * k; F.r = mix(F.r, st[0] * 1.5, k * .8); F.g = mix(F.g, st[1] * 1.2, k * .8); F.b = mix(F.b, st[2] * .9, k * .8); } }, kante = (d, t, zwei = true) => { const k = linie(d, .005); h -= .3 * k; mal(1 - .35 * k); stich(d - .005, t); if (zwei) stich(d - .0115, t); };
    mal(hell * 1.5, hell * 1.2, hell * .82); const m = .52; // Abwicklung: u in m
    kante((u - .36) * m, y); kante((.86 - u) * m * .9, y, false); if (y > .8 && u < .02) { h -= .25 * ss(.012, 0, u); mal(mix(.6, 1, ss(0, .012, u))); } if (y > .79 && u > .6 && u <= .725) kante((.72 - u) * m, y); if (u > .36 && u < .72) kante(y - mix(.93, .9, (u - .36) / .36), u); const jy = y > .885 ? .036 : .036 * sqrt(max(0, 1 - ((.885 - y) / .05) ** 2)); if (u < .2 && y > .834) stich((u * m - jy) * (y > .85 ? 1 : .5), y);
    const tb = [(u - .553) * m, y - .862]; { const [a, b] = tb, un = -.062 + abs(a) * .28, dx = abs(a) - .052 + (b < 0 ? .1 * -b * .6 : 0), dd = max(dx, b - .052, un - b); if (dd < .004) { const k = linie(dd, .004); h += dd < 0 ? .07 : 0; h -= .25 * k; mal(1 + (dd < 0 ? .07 : 0) - .3 * k); stich(dd + .005, a + b); if (dd < 0) { stich(dd + .0105, a + b); stich(b - .044, a); stich(b - .008 - .012 * sin(a * 62), a); } } }
    { const a = (u - .2) / .15, yy = mix(.955, .875, Math.pow(sat(a), 1.7)); if (a > -.1 && a < 1.05 && y > .86) { const dd = (y - yy) * .8; kante(-dd, u); if (y > yy) mal(.8); } if (hypot((u - .345) * m, y - .882) < .0042) { F.r = 9; F.g = 5; F.b = 1.6; h = .9; } }
    stich(y - .066, u * .5); if (y < .064) { h += .1; mal(1.12); } F.h = h + .05 * (koeper - .4) + .08 * (garn - .5);
  });
  // Shirt mit kleinem Druck, Schuh, Uhr, Haar, Rückenstickerei
  const [, , SW, SH] = FELD.shirt, sz = maske(SW, SH, (g) => { g.font = '700 25px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('96', SW / 2, 62); g.lineWidth = 1.6; g.beginPath(); g.moveTo(SW / 2 - 17, 79); g.lineTo(SW / 2 + 17, 79); g.stroke(); });
  feld1('shirt', (u, v, i, j) => { const q = (u - .5) * 2.7, w1 = fein(q * 3.2 + v * 1.5, v * 9 - abs(q) * 2.2), w2 = fein(q * 7, v * 3); const zug = ss(.45, .95, grat(v * 6.5 - abs(q) * 1.7 + 1.1 * noise(q * 2.5 + 3, v * 5))) * ss(.16, .4, v) * (.35 + .65 * noise(q * 1.7, v * 4 + 5)), laengs = ss(.5, .95, grat(q * 3.4 + .8 * noise(q * 3, v * 3))) * ss(.5, .95, v) * .6; F.h = .5 + .28 * (w1 - .5) + .24 * zug + .2 * laengs + .14 * (w2 - .5) * ss(.45, 1, v) + .05 * (hash(i, j) - .5); mal(.86 + .14 * w1 + .07 * zug + .05 * laengs); mal(1, 1, 1.01); if (v < .05) { F.h = .62 + .1 * sin(i * 1.6); } const k = linie(v - .052, .006) + linie(v - .955, .005) * .7; F.h -= .2 * k; mal(1 - .2 * k); const d = sz[j * SW + i] * (.75 + .25 * hash(i, j)); mal(1 - d * .9, 1 - d * .88, 1 - d * .86); });
  feld1('schuh', (u, v, i, j) => { const n1 = noise(i * .5, j * .5), n2 = fein(u * 9, v * 9); if (v > .73) { const t = (v - .74) / .24; F.h = .5 + .3 * linie(t - .62, .05) + (t < .45 ? .25 * strich(u * 46) : .03 * n1); mal(.93 + .1 * n2); if (abs(t - .7) < .05) mal(.55, .28, .22); return; } const f = (v - .02) / .35 - 1, a = abs(f); F.h = .5 + .06 * (n1 - .5) + .1 * (n2 - .5); mal(.94 + .08 * n2); const naht = (d, w = .012) => { const k = linie(d, w); F.h -= .3 * k; mal(1 - .3 * k); const s = linie(d - .02, .009) * strich((i + j) * .2, .6); F.h += .1 * s; mal(1 - .12 * s); }; const kappe = u - .7 - .05 * cos(f * 1.6); naht(kappe); if (kappe > .03 && ((i % 9) - 4) ** 2 + ((j % 9) - 4) ** 2 < 3 && a < .42) { mal(.55); F.h -= .2; } const auge = u > .3 && u < .7 ? a - .33 - .05 * sin((u - .3) * 8) : 1; if (auge < .02 && u > .3) { naht(auge); if (auge < -.12) { mal(.8, .79, .78); F.h -= .12; } } const welle = a - .58 - .16 * sin((u - .08) * 8.5); if (u < .66 && u > .13 && welle > 0 && a < .93) { mal(.055, .07, .105); F.h += .1; } naht(u < .66 && u > .13 ? welle : 1); if (u < .13) { mal(.055, .07, .105); naht(.13 - u); } });
  feld1('uhr', (u, v) => { const x = (u - .5) * 2, y = (v - .5) * 2, r = hypot(x, y), a = atan2(x, -y); mal(.012, .02, .035); const hand = (w, l, b) => { const d = x * cos(w) + y * sin(w), t = x * sin(w) - y * cos(w); return abs(d) < b && t > -.1 && t < l; }; if ((r > .72 && r < .9 && grat(a / TAU * 12 + .5) < 0) || (r > .74 && r < .9 && abs(((a / TAU * 12 + 12.5) % 1) - .5) < .09) || hand(-1.05, .48, .06) || hand(1.05, .7, .045)) mal(48, 40, 24); if (r > .93) mal(20); F.h = .5; });
  feld1('haar', (u, v, i, j) => { const k = i % 48, V = floor(i / 48), n1 = noise(i * .36, j * .008 + V * 7), n2 = noise(i * .95, j * .012), m = 24 + 5 * sin(v * (2 + V) + V), br = 22 * Math.pow(1 - v * .97, .75) * (.86 + .2 * noise(j * .05, V)); let da = v < .3 && v > .17 || abs(k - m) < br * mix(.3, 1, ss(-.02, .2, v)); for (let c = 0; c < 4; c++) da ||= abs(k - (24 + (c - 1.5) * 11 * (1 - .35 * v) + 5 * sin(v * 3 + c * 2 + V))) < mix(1.6, .6, v) && v < .72 + .26 * hash(c, V); mal(.3 + .7 * n1 + .6 * n2 * (.3 + n1) + .1 * hash(i, V)); F.h = da ? 1 : 0; }); // je Spalte eine spitz zulaufende Locke mit losen Haaren
  const [, , DW, DH] = FELD.druck, sw = maske(DW, DH, (g) => { schwan(g, DW / 2, 142, 1.12); g.globalCompositeOperation = 'source-over'; g.font = '700 30px "Arial Black", "Helvetica Neue", Arial, sans-serif'; bogenschrift(g, 'ELBSIDE', DW / 2, 186, 164, 0, .19); });
  feld1('druck', (u, v, i, j) => { const m = sw[j * DW + i], f = .5 + .5 * sin((i + j) * 1.7 + (i < DW / 2 ? 0 : 1.5)); mal(.78 + .34 * f); F.h = m * (.8 + .2 * f); });
  return bild;
}
let TEX = null; const textur = () => { if (TEX) return TEX; const t0 = performance.now(), t = TEX = new THREE.DataTexture(malen(), TX, TX, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.name = 'held-a'; t.userData = { ms: performance.now() - t0 }; t.needsUpdate = true; return t; };

// --- Material: das der übrigen Figuren (people.js), dazu Textur, Relief, Metall, Haut ---
let MAT = null;
const STRANG = `material.specularF90 = .3;
	#if NUM_DIR_LIGHTS > 0
	{ vec3 hL = directionalLights[ 0 ].direction, hH = normalize( hL + normalize( vViewPosition ) + 1e-4 ); float nh = saturate( dot( normal, hH ) ), sl = saturate( dot( normal, hL ) * .7 + .3 );
		#ifdef WELT_KASKADE
		sl *= receiveShadow ? weltSonnenschatten() : 1.;
		#endif
		reflectedLight.directSpecular = reflectedLight.directSpecular * .12 + directionalLights[ 0 ].color * vec3( .021, .0145, .0105 ) * fk * fk * ( pow( nh, 26. ) * .8 + pow( nh, 6. ) * .12 ) * sl; reflectedLight.indirectSpecular *= .3; }
	#endif`;
/** [Körper, Haarsträhnen und Stickerei]; grund = material() aus people.js */
export function stoffe(grund) {
  if (MAT) return MAT; const bild = { value: textur() }, ein = (s, strang) => {
    s.uniforms.bild = bild; s.vertexShader = 'attribute vec4 stoff; varying vec2 vBild; varying vec4 vStoff;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBild = uv; vStoff = stoff;');
    s.fragmentShader = `uniform sampler2D bild; varying vec2 vBild; varying vec4 vStoff;
vec3 relief( vec3 P, vec3 N, float mm, float vorn ) { vec2 dx = dFdx( vBild ), dy = dFdy( vBild ), e = vec2( max( 1. / 1024., .5 * max( length( dx ), length( dy ) ) ), 0. ); // mindestens ein Bildpunkt weit, sonst sieht man von Nahem das Raster
 vec2 g2 = vec2( texture2D( bild, vBild + e.xy ).a - texture2D( bild, vBild - e.xy ).a, texture2D( bild, vBild + e.yx ).a - texture2D( bild, vBild - e.yx ).a ) / ( 2. * e.x ); float a = dot( g2, dx ), b = dot( g2, dy ); vec3 sx = dFdx( P ), sy = dFdy( P ), r1 = cross( sy, N ), r2 = cross( N, sx ); float d = dot( sx, r1 ) * vorn; vec3 g = sign( d ) * ( a * r1 + b * r2 ) * mm; return normalize( abs( d ) * N - g ); }
` + s.fragmentShader.replace('#include <color_fragment>', `vec4 tf = texture2D( bild, vBild ); vec3 fk = tf.rgb * 2.; diffuseColor.rgb *= vColor.rgb * fk * fk * fk;${strang ? ' diffuseColor.a = tf.a * 1.6;' : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( .05, .95, pow( vColor.a, .8 ) );').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vStoff.x;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if ( vStoff.y > .01 ) normal = relief( - vViewPosition, normal, vStoff.y * .012, faceDirection );')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
	${strang ? STRANG : ''}
	float streif = pow( 1. - saturate( dot( normal, normalize( vViewPosition ) ) ), 3. ); reflectedLight.indirectDiffuse *= 1. + vStoff.w * streif * 1.4;
	#if NUM_DIR_LIGHTS > 0
	if ( vStoff.z > .02 ) { float nl = dot( normal, directionalLights[ 0 ].direction ), w = smoothstep( -.3, .2, nl ) * ( 1. - smoothstep( .05, .65, nl ) ) * vStoff.z;
		#ifdef WELT_KASKADE
		w *= receiveShadow ? weltSonnenschatten() : 1.;
		#endif
		reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[ 0 ].color * vec3( .04, .012, .006 ) * w; }
	#endif`);
  };
  const a = grund(function heldA(s) { ein(s, false); }), b = grund(function heldAStrang(s) { ein(s, true); }); b.alphaTest = .4; b.alphaToCoverage = true; b.side = THREE.DoubleSide; b.name = 'held-a-haar'; a.name = 'held-a'; a.userData.bild = bild.value; return MAT = [a, b];
}
export const personTeile = teile;
export function buildPerson(...a) { const it = teile(...a); let r; while (!(r = it.next()).done); return r.value; }
export { malen, Netz }; // für Prüfungen außerhalb des Spiels

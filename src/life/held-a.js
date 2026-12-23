// Entwurf A der Spielfigur (Kleidung „held“): ein Mann mit echten Körpermaßen, Gesicht aus einer modellierten Fläche, Jacke, Shirt, Jeans, Turnschuhe.
// Schnittstelle wie people-build.js: makeBody(o) -> Körpermaße mit demselben Skelett, personTeile(look, body, lod) (in Häppchen), buildPerson(...), dazu stoff(material) -> Material.
// Aufbau: Kopf und Hals als Abstandsfeld in cm (Augenhöhe 0, z nach vorn), auf das ein nach Lidern, Nase und Lippen ausgerichtetes Gitter gelegt wird; Rumpf, Arme, Beine, Schuhe aus Querschnittskurven.
// Eine Textur (1024 px, im Code gemalt): RGB = Faktor auf die Eckpunktfarbe (128 = 1), A = Höhe für das Relief, bei den Haarsträhnen Deckkraft.
import * as THREE from 'three';
import { B, makeBody as rigBody } from './people-rig.js';
import { Geo, C } from './people-geo.js';
import { ITEM, hat } from './people-build.js';

const { sin, cos, abs, max, min, sqrt, PI, atan2, hypot, floor, exp } = Math, TAU = PI * 2, D2R = PI / 180, sat = (v) => v < 0 ? 0 : v > 1 ? 1 : v, ss = (a, b, v) => { v = sat((v - a) / (b - a)); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a + (b - a) * t, gl = (v, m, w) => exp(-(((v - m) / w) ** 2));
const hash = (i, j) => { const s = sin(i * 127.1 + j * 311.7) * 43758.5; return s - floor(s); };
const noise = (x, y) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
/** weiche Kurve durch Stützwerte an den Stellen xs (monoton steigend) */
const kurve = (xs, ys, x) => { const n = xs.length; if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 1; while (x > xs[i]) i++; const a = xs[i - 1], b = xs[i], h = b - a, t = (x - a) / h, m = (k) => k <= 0 ? (ys[1] - ys[0]) / (xs[1] - xs[0]) : k >= n - 1 ? (ys[n - 1] - ys[n - 2]) / (xs[n - 1] - xs[n - 2]) : (ys[k + 1] - ys[k - 1]) / (xs[k + 1] - xs[k - 1]), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * ys[i - 1] + (t3 - 2 * t2 + t) * h * m(i - 1) + (3 * t2 - 2 * t3) * ys[i] + (t3 - t2) * h * m(i); };

// --- Maße ---
/** cm am Kopf -> Bindehaltung; Augenhöhe; Tiefe der Ohrachse */
const U = .0097, YE = 1.586, ZE = .012;
export function makeBody(o = {}) {
  const b = rigBody({ ...o, female: false, fat: 0, hs: .8, sh: .178 }), S = (i, x, y, z) => { b.bind[i * 3] = x * U; b.bind[i * 3 + 1] = YE + y * U; b.bind[i * 3 + 2] = ZE - z * U; };
  S(B.iris, 0, 0, 8.6); S(B.lids, 0, LID, 8.6); S(B.brR, 3.4, 2.2, 8.4); S(B.brL, -3.4, 2.2, 8.4); for (const k of [B.mUp, B.mLo, B.mCo]) S(k, 0, -7.2, 9.6); S(B.dyn, 0, 3, -10); return b;
}
const LID = .7;

// --- Netz ---
const TAUSCH = Array.from({ length: 32 }, (_, i) => i >= 5 && i <= 9 ? i + 5 : i >= 10 && i <= 14 ? i - 5 : i >= 15 && i <= 17 ? i + 3 : i >= 18 && i <= 20 ? i - 3 : i === 23 ? 24 : i === 24 ? 23 : i === 30 ? 31 : i === 31 ? 30 : i);
class Netz {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.m = []; this.si = []; this.sw = []; this.i = []; }
  get zahl() { return this.p.length / 3; }
  /** Eckpunkt. s: Stoff {c: Farbe aus C(), rel: Relief in mm, met: Metall, haut: 0..1, tuch: 0..1}, k: Helligkeit, w: [Knochen, Gewicht, …] */
  punkt(p, n, t, s, k, w) {
    const v = this.zahl; this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); const c = s.c, f = (typeof k === 'number' ? [k, k, k] : k ?? [1, 1, 1]); this.c.push(sqrt(min(1, c.r * f[0])), sqrt(min(1, c.g * f[1])), sqrt(min(1, c.b * f[2])), f[3] ?? c.a); this.t.push(t[0], t[1]); this.m.push(s.met ?? 0, (s.rel ?? 0) / 12, s.haut ?? 0, s.tuch ?? 0);
    const q = []; for (let i = 0; i < w.length; i += 2) if (w[i + 1] > .004) q.push([w[i], w[i + 1]]); q.sort((a, b) => b[1] - a[1]); q.length = min(4, q.length); let g = 0; for (const e of q) g += e[1]; for (let i = 0; i < 4; i++) { this.si.push(q[i]?.[0] ?? 0); this.sw.push(q[i] ? q[i][1] / g : 0); } return v;
  }
  /** Gitter aus f(i, j) -> {p, t, s, k, w, n?}; zu: Spalten schließen sich (letzte Spalte = erste, eigene Texturstelle); weg(i, j): Feld auslassen; aus: Punkt innerhalb (für die Außenseite) oder 1/-1 */
  gitter(zeilen, spalten, f, { zu = false, weg, aus, glatt } = {}) {
    const Q = [], N = new Float64Array(zeilen * spalten * 3), at = (i, j) => i * spalten + j, F = []; for (let i = 0; i < zeilen; i++) for (let j = 0; j < spalten; j++) Q.push(f(i, j));
    const wj = (j) => zu && j === spalten - 1 ? 0 : j; let vz = 0, cx = 0, cy = 0, cz = 0; if (aus === undefined || Array.isArray(aus)) { if (aus) [cx, cy, cz] = aus; else { for (const q of Q) { cx += q.p[0]; cy += q.p[1]; cz += q.p[2]; } cx /= Q.length; cy /= Q.length; cz /= Q.length; } }
    for (let i = 0; i < zeilen - 1; i++) for (let j = 0; j < spalten - 1; j++) { if (weg?.(i, j)) continue; const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j), d = at(i + 1, j + 1), k1 = this.fl(Q[a].p, Q[c].p, Q[b].p), k2 = this.fl(Q[b].p, Q[c].p, Q[d].p); for (const [n, l, e] of [[k1, [a, c, b], [[i, j], [i + 1, j], [i, j + 1]]], [k2, [b, c, d], [[i, j + 1], [i + 1, j], [i + 1, j + 1]]]]) { if (hypot(...n) < 1e-11) continue; F.push(l); const q = Q[l[0]].p; vz += n[0] * (q[0] - cx) + n[1] * (q[1] - cy) + n[2] * (q[2] - cz); for (const [y, x] of e) { const h = at(y, wj(x)) * 3; N[h] += n[0]; N[h + 1] += n[1]; N[h + 2] += n[2]; } } }
    const sg = typeof aus === 'number' ? aus : vz < 0 ? -1 : 1, id = new Int32Array(Q.length).fill(-1); if (glatt) glatt(N, at);
    const ek = (q) => { if (id[q] >= 0) return id[q]; const i = q / spalten | 0, j = q % spalten, h = at(i, wj(j)) * 3, e = Q[q]; let n = e.n; if (!n) { const l = sg / (hypot(N[h], N[h + 1], N[h + 2]) || 1); n = [N[h] * l, N[h + 1] * l, N[h + 2] * l]; } return id[q] = this.punkt(e.p, n, e.t ?? WEISS, e.s, e.k, e.w); };
    for (const l of F) { const a = ek(l[0]), b = ek(l[1]), c = ek(l[2]); if (sg > 0) this.i.push(a, b, c); else this.i.push(a, c, b); } return this;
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
const TX = 1024, FELD = { kopf: [0, 0, 384, 512], jacke: [384, 0, 640, 352], aermel: [384, 352, 256, 160], arm: [640, 352, 192, 256], hand: [832, 352, 192, 160], jeans: [0, 512, 320, 512], shirt: [320, 512, 320, 224], haar: [832, 512, 192, 256], schuh: [320, 736, 256, 256], uhr: [640, 608, 64, 64], weiss: [712, 616, 16, 16] };
const tx = (k, u, v) => { const [x, y, w, h] = FELD[k]; return [(x + .75 + sat(u) * (w - 1.5)) / TX, (y + .75 + sat(v) * (h - 1.5)) / TX]; }, WEISS = tx('weiss', .5, .5);

// --- Kopf: Abstandsfeld in cm ---
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = sqrt(a * a + b * b + c * c), q = sqrt(a * a / rx / rx + b * b / ry / ry + c * c / rz / rz); return q < 1e-6 ? -min(rx, ry, rz) : k * (k - 1) / q; };
const kap = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => { const px = x - ax, py = y - ay, pz = z - az, ux = bx - ax, uy = by - ay, uz = bz - az, t = sat((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz)), dx = px - ux * t, dy = py - uy * t, dz = pz - uz * t; return sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t); };
const vor = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, ab = (a, b, k) => -vor(-a, b, k); // weich vereinen, weich abziehen
function feld(x, y, z, ohneHals) {
  x = abs(x);
  let d = ell(x, y, z, 0, 3.1, -1.2, 7.45, 8.1, 9.3); d = vor(d, ell(x, y, z, 0, 3.7, 1.7, 6.5, 6.2, 7.7), 2); // Schädel, Stirn
  d = vor(d, ell(x, y, z, 0, -3.2, 2.2, 5.7, 7, 6.9), 2.2); // Gesicht
  d = vor(d, kap(x, y, z, 1.2, -10, 7.9, 5.1, -7.6, 1.4, 1.45, 1.35), 2); d = vor(d, kap(x, y, z, 5.1, -7.6, 1.4, 5.9, -1.5, .4, 1.35, 1.4), 1.6); // Unterkiefer
  d = vor(d, kap(x, y, z, 4.9, -2.1, 6.3, 6.6, -1.2, 2.2, 1.05, .95), 1.5); // Jochbein
  d = vor(d, ell(x, y, z, 0, -6.9, 4.7, 3.5, 3.1, 5), 1.6); d = vor(d, ell(x, y, z, 0, -10.2, 7.9, 2.3, 1.45, 1.9), 1.2); // Mundpartie, Kinn
  d = ab(d, ell(x, y, z, 6.4, -5.6, 5.9, 1.7, 2.6, 2.6), 1.8); d = ab(d, ell(x, y, z, 8.3, 1.8, 4.6, 1.8, 2.6, 2.6), 1.6); // Wangenhöhle, Schläfe
  if (y > -12 && z > 3) {
    d = vor(d, kap(x, y, z, .7, 1.85, 8.75, 4.2, 2.3, 7.55, .75, .7), 1.1); d = vor(d, kap(x, y, z, 4.2, 2.3, 7.55, 5.9, 1.3, 5.6, .7, .6), 1.1); // Brauenwulst
    d = ab(d, ell(x, y, z, 3.15, -.1, 10.1, 2.35, 1.5, 2), .9); d = ab(d, ell(x, y, z, 1.5, .2, 10.3, .8, 1.3, 1.6), .8); // Augenhöhle
    d = vor(d, sqrt((x - 3.2) ** 2 + (y - .02) ** 2 * 1.02 + (z - 7.45) ** 2) - 1.36, .5); // Lider über dem Augapfel
    d = vor(d, kap(x, y, z, 0, .7, 8.75, 0, -3.3, 10.75, .62, .72), .9); d = vor(d, ell(x, y, z, 0, -3.95, 10.95, .98, .82, .95), .5); d = vor(d, ell(x, y, z, 1.22, -4.35, 9.95, .66, .7, 1), .4); d = vor(d, kap(x, y, z, 0, -4.6, 11, 0, -5, 9.8, .4, .5), .4); // Nase
    d = ab(d, ell(x, y, z, .68, -5, 10.5, .36, .42, .62), .18); d = ab(d, kap(x, y, z, 1.98, -3.9, 10, 1.95, -5, 9.2, .06, .1), .35); // Nasenloch, Flügelfurche
    d = ab(d, kap(x, y, z, 2.3, -4.9, 9.75, 3.7, -7.6, 8.4, .1, .1), .9); d = ab(d, kap(x, y, z, 0, -5.4, 10.6, 0, -6.2, 10.6, .22, .25), .35); // Nasolabialfalte, Filtrum
    d = vor(d, kap(x, y, z, .45, -6.75, 9.85, 2.5, -7.12, 8.5, .42, .14), .35); d = vor(d, kap(x, y, z, 0, -7.72, 9.7, 2.3, -7.3, 8.55, .55, .16), .4); d = ab(d, kap(x, y, z, 0, -7.2, 10.45, 2.75, -7.25, 8.95, .07, .04), .22); // Lippen, Mundspalte
    d = ab(d, kap(x, y, z, 0, -9.05, 10, 1.5, -8.9, 9.6, .3, .2), .9); // Kinnfurche
  }
  if (ohneHals || y > 4) return d;
  let h = kap(x, y, z, 0, -4, -1.7, 0, -24, -3.4, 5.55, 6); h = vor(h, kap(x, y, z, 5.6, -4.5, -2, 1.5, -18.6, 3.2, 1, 1), 1.3); h = vor(h, ell(x, y, z, 0, -14.6, 3.3, 1, 1.5, 1.3), 1); h = vor(h, kap(x, y, z, 2.2, -4, -5.8, 13, -18.2, -3.4, 2.4, 2.2), 3); // Hals, Kopfwender, Kehlkopf, Trapez
  h = vor(h, kap(x, y, z, 1.6, -19, 3.4, 13, -17.6, .8, .75, .7), 1.4); return vor(d, h, 1.3);
}
const normale = (f, x, y, z, e = .06) => { const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e), nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d, l = 1 / (hypot(nx, ny, nz) || 1); return [nx * l, ny * l, nz * l]; };
/** von außen (T + d·s) auf die Fläche */
const strahl = (f, T, d, s = 7) => { let x = T[0] + d[0] * s, y = T[1] + d[1] * s, z = T[2] + d[2] * s; for (let i = 0; i < 28; i++) { const q = f(x, y, z); if (abs(q) < .004) break; const k = q * (q > 0 ? .85 : .6); x -= d[0] * k; y -= d[1] * k; z -= d[2] * k; } return [x, y, z]; };
const mulde = (f, p, n, r = .6) => { let o = 0, g = 1; for (let i = 1; i < 5; i++) { const h = r * i; o += g * (h - f(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)); g *= .6; } return sat(1 - o * .42 / r / 1.8); };

// Lider, Braue, Mund als Kurven über x (cm)
const LX = [1.72, 2.15, 2.65, 3.2, 3.8, 4.35, 4.8], LO = [-.12, .2, .43, .52, .47, .3, .06], LU = [-.16, -.36, -.48, -.52, -.46, -.27, .04], oberlid = (x) => kurve(LX, LO, x), unterlid = (x) => kurve(LX, LU, x), braue = (x) => kurve([0, 1.2, 2.5, 4.2, 5.3, 6.2], [1.55, 1.75, 2.2, 2.6, 2.15, 1.5], x);
const lippeO = (x) => kurve([0, .45, 1.2, 2, 2.7], [-6.5, -6.33, -6.55, -6.85, -7.18], x), lippeU = (x) => kurve([0, .8, 1.6, 2.2, 2.7], [-8.32, -8.24, -7.98, -7.6, -7.28], x), spalt = (x) => -7.2 + .04 * cos(x * 2.2) - .05 * ss(1.6, 2.7, x);
// Spalten: x vorn je Höhe, Winkel der Blickrichtung
const XT = { stirn: [0, .5, 1, 1.5, 2, 2.5, 3, 3.55, 4.1, 4.6, 5.05, 5.5, 5.95, 6.35], auge: [0, .42, .85, 1.28, 1.72, 2.15, 2.65, 3.2, 3.8, 4.35, 4.8, 5.2, 5.65, 6.1], nase: [0, .28, .56, .86, 1.18, 1.5, 1.84, 2.2, 2.75, 3.35, 3.95, 4.5, 5.1, 5.7], mund: [0, .34, .72, 1.12, 1.55, 1.98, 2.38, 2.7, 3.05, 3.5, 4, 4.5, 5, 5.5], kinn: [0, .4, .85, 1.3, 1.75, 2.2, 2.65, 3.1, 3.5, 3.9, 4.3, 4.7, 5.05, 5.4] };
const WB = [0, 0, 1, 2, 3, 5, 8, 12, 17, 23, 30, 37, 46, 55, 64, 74, 84, 94, 105, 117, 130, 145, 162, 180], NS = WB.length;
// Zeilen von oben nach unten: [Höhen an den Spalten 0 5 9 13 16 19 23, x-Tafel, Neigung vorn, Neigung hinten, Hals 0..1, Unterteilung bis zur nächsten]
const YS = [0, 5, 9, 13, 16, 19, 23], ZEILEN = [
  { el: 90, y: 11, x: 'stirn', n: 1 }, { el: 64, y: 9, x: 'stirn', n: 1 }, { el: 42, y: 8, x: 'stirn', n: 1 }, { el: 24, eh: 18, y: [7.4, 7.4, 7.4, 7, 6.6, 6.6, 6.6], x: 'stirn', n: 2 }, { el: 6, y: [4.8, 4.8, 4.8, 4.5, 4.2, 4.2, 4.2], x: 'stirn', n: 2 },
  { f: (x) => braue(x) + .5, y: [0, 0, 0, 2.4, 2.4, 2.4, 2.4], ab: 12, x: 'auge', n: 1 }, { f: (x) => braue(x) - .45, y: [0, 0, 0, 1.3, 1.5, 1.6, 1.6], ab: 12, x: 'auge', n: 1 },
  { f: (x) => x < 1.72 ? mix(.75, .35, x / 1.72) : x > 4.8 ? .55 : oberlid(x) + .42, y: [0, 0, 0, .6, .9, 1, 1], ab: 12, x: 'auge', n: 1 }, { f: (x) => x < 1.72 ? mix(.1, -.1, x / 1.72) : x > 4.8 ? .12 : oberlid(x), y: [0, 0, 0, .15, .3, .3, .3], ab: 12, x: 'auge', n: 1, lid: 1 },
  { f: (x) => x < 1.72 ? mix(-.15, -.18, x / 1.72) : x > 4.8 ? -.06 : unterlid(x), y: [0, 0, 0, -.1, -.1, -.2, -.2], ab: 12, x: 'auge', n: 1, lid: 2 }, { f: (x) => x < 1.72 ? mix(-.8, -.6, x / 1.72) : x > 4.8 ? -.65 : unterlid(x) - .5, y: [0, 0, 0, -.75, -.7, -.8, -.8], ab: 12, x: 'auge', n: 2 },
  { y: [-2.2, -2.1, -2.1, -2.1, -1.9, -1.9, -1.9], x: 'nase', n: 2 }, { y: [-3.7, -3.75, -3.5, -3.4, -3, -3, -3], x: 'nase', n: 2 }, { y: [-4.62, -4.78, -4.5, -4.3, -3.8, -3.8, -3.8], x: 'nase', n: 1 }, { y: [-5.15, -5.3, -5.2, -4.9, -4.4, -4.4, -4.3], x: 'nase', n: 1 },
  { f: lippeO, y: [0, -6.8, -6.6, -6, -5.2, -5.1, -5], ab: 7, x: 'mund', n: 1 }, { f: (x) => spalt(x) + .02, y: [0, -7.15, -7.05, -6.7, -5.7, -5.6, -5.4], ab: 7, x: 'mund', n: 1, mund: 1 }, { f: (x) => spalt(x) - .03, y: [0, -7.3, -7.3, -6.9, -5.9, -5.8, -5.6], ab: 7, x: 'mund', n: 1, mund: 2 }, { f: lippeU, y: [0, -7.6, -7.9, -7.3, -6.4, -6.2, -6], ab: 7, x: 'mund', n: 1 },
  { y: [-9.1, -9, -8.6, -7.9, -7, -6.8, -6.4], x: 'kinn', n: 1 }, { y: [-10.3, -10.2, -9.5, -8.5, -7.6, -7.3, -6.9], x: 'kinn', n: 1 }, { y: [-11.35, -11.2, -10.4, -9.4, -8.4, -7.8, -7.4], el: -36, eh: -6, x: 'kinn', n: 1, h: .15 }, { y: [-12, -11.9, -11.4, -10.6, -9.6, -8.8, -8.2], el: -70, eh: -6, x: 'kinn', n: 1, h: .55 },
  { y: [-13.4, -13.2, -12.7, -12.1, -11.3, -10.4, -9.6], el: -22, eh: 0, n: 1, h: 1 }, { y: [-15.6, -15.5, -15.1, -14.6, -14, -13, -12], el: 0, n: 1, h: 1 }, { y: [-18, -18, -17.6, -17, -16.6, -16, -15], el: 8, eh: 14, n: 1, h: 1 }, { y: [-20.5, -20.5, -20, -19.5, -19.2, -19, -18.5], el: 14, eh: 20, n: 0, h: 1 }];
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
export { kopfgitter, feld, ZEILEN, Netz, U, YE, ZE, tx, NS, WB };

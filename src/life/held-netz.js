// Netz der Spielfigur: Gitter, die auf Abstandsfelder gelegt werden, Hautgewichte, Farben. Modelliert wird in einer A-Haltung, punkt() rechnet in die Bindehaltung zurück.
import * as THREE from 'three';
import { B } from './people-rig.js';
import { YE, ZE, SH, ARM, BEIN, SY, HX, HY, sat, ss, mix, treffer, kopf, armS, armL, TX, RAUM } from './held-feld.js';

const { sin, cos, abs, max, min, sqrt, PI, hypot, floor, exp } = Math, TAU = PI * 2, D2R = PI / 180;
const farbe = (h) => { const n = parseInt(h.slice(1), 16), l = (v) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return [l(n >> 16), l(n >> 8 & 255), l(n & 255)]; }, mal3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

class Netz {
  constructor(lod = 0) { this.lod = lod; this.p = []; this.n = []; this.c = []; this.u = []; this.m = []; this.i = []; this.j = []; this.g = []; this.bilder = []; this.zahl = {}; }
  /** Gitter nz × ns: ort(i, j) → [x, y, z] (A-Haltung, m). normal(p) aus einem Feld oder aus dem Netz. s, t: Texturlage je Spalte und Zeile 0..1. farbe(p, i, j) → [r, g, b, matt], gew(p, i, j) → [Knochen, Gewicht, …], weg(i, j): Feld auslassen */
  gitter({ nz, ns, ort, feld, s, t, raum, farbe: f, matt = 1, stoff = [0, 0], gew, weg, roh = false, rund = false, um = false, mal, art, nach, spiegel = false, uv }) {
    const i0 = this.i.length / 3, P = [], N = [], k0 = this.p.length / 3, w = ns, R = RAUM[raum] ?? [TX - 8, TX - 8, 4, 4], S = (j) => s ? s[j] : j / (ns - 1), T = (i) => t ? t[i] : i / (nz - 1);
    for (let i = 0; i < nz; i++) for (let j = 0; j < w; j++) P.push(rund && j === w - 1 ? P[i * w] : ort(i, j));
    if (feld) for (const q of P) N.push(feld(q)); else {
      for (let k = 0; k < P.length; k++) N.push([0, 0, 0]); const add = (a, b, c) => { const p = P[a], q = P[b], r = P[c], ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const o of [a, b, c]) { N[o][0] += x; N[o][1] += y; N[o][2] += z; } };
      for (let i = 0; i < nz - 1; i++) for (let j = 0; j < ns - 1; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; if (um) { add(a, b, c); add(b, d, c); } else { add(a, c, b); add(b, c, d); } }
      if (rund) for (let i = 0; i < nz; i++) { const a = N[i * w], b = N[i * w + w - 1]; for (let k = 0; k < 3; k++) a[k] = b[k] = a[k] + b[k]; }
      for (const q of N) { const l = hypot(q[0], q[1], q[2]) || 1; q[0] /= l; q[1] /= l; q[2] /= l; }
      if (nach) { let d = 0; for (let k = 0; k < P.length; k += 1 + (P.length >> 5)) { const n = nach(P[k]); d += n[0] * N[k][0] + n[1] * N[k][1] + n[2] * N[k][2]; } if (d < 0) { um = !um; for (const q of N) { q[0] = -q[0]; q[1] = -q[1]; q[2] = -q[2]; } } } // nach: ungefähre Außenrichtung, dreht das Gitter bei Bedarf um
    }
    for (let i = 0; i < nz; i++) for (let j = 0; j < w; j++) { const k = i * w + j, p = P[k], n = N[k], c = f(p, i, j, n), W = gew(p, i, j); this.punkt(p, n, c, c[3] ?? matt, typeof stoff === 'function' ? stoff(i) : stoff, W, (R[0] + 2 + (uv ? uv(p)[0] : spiegel ? 1 - S(j) : S(j)) * (R[2] - 4)) / TX, (R[1] + 2 + (uv ? uv(p)[1] : T(i)) * (R[3] - 4)) / TX, roh); }
    const fl = (a, b, c) => { const p = P[a - k0], q = P[b - k0], r = P[c - k0], ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2]; if (abs(uy * vz - uz * vy) + abs(uz * vx - ux * vz) + abs(ux * vy - uy * vx) > 2e-9) this.i.push(a, b, c); };
    for (let i = 0; i < nz - 1; i++) for (let j = 0; j < ns - 1; j++) { if (weg?.(i, j, P)) continue; const a = k0 + i * w + j, b = a + 1, c = a + w, d = c + 1; if (um) { fl(a, b, c); fl(b, d, c); } else { fl(a, c, b); fl(b, c, d); } }
    this.zahl[raum ?? '-'] = (this.zahl[raum ?? '-'] ?? 0) + this.i.length / 3 - i0; if (mal && this.lod === 0) this.bilder.push({ P: Float32Array.from(P.flat()), nz, ns, R, s: Array.from({ length: ns }, (_, j) => S(j)), t: Array.from({ length: nz }, (_, i) => T(i)), mal, art }); return this;
  }
  punkt(p, n, c, a, st, W, u, v, roh) {
    let arm = 0, bein = 0, s = p[0] < 0 ? -1 : 1, x = p[0], y = p[1], z = p[2], nx = n[0], ny = n[1], sum = 0; for (let k = 0; k < W.length; k += 2) { const b = W[k], g = W[k + 1]; sum += g; if (roh) continue; if (b >= 5 && b <= 14) { arm += g; s = b < 10 ? 1 : -1; } else if (b >= 15 && b <= 20 || b >= 30) { bein += g; s = b <= 17 || b === 30 ? 1 : -1; } } arm /= sum; bein /= sum;
    for (const [g, w, jx, jy] of [[arm, ARM, SH, SY], [bein, BEIN, HX, HY]]) if (g > 1e-4) { const q = w * s, A = 1 - g + g * cos(q), C = g * sin(q), D = A * A + C * C, X = x - jx * s, Y = y - jy; x = jx * s + (A * X + C * Y) / D; y = jy + (-C * X + A * Y) / D; const a1 = A * nx + C * ny, b1 = -C * nx + A * ny, l = hypot(a1, b1, n[2]); nx = a1 / l; ny = b1 / l; n = [nx, ny, n[2] / l]; }
    this.p.push(x, y, z); this.n.push(nx, ny, n[2]); this.c.push(c[0], c[1], c[2], a); this.u.push(u, v); this.m.push(st[0], st[1], st[2] ?? 0); const L = []; for (let k = 0; k < W.length; k += 2) if (W[k + 1] / sum > .004) L.push([W[k], W[k + 1] / sum]); if (L.length > 4) { L.sort((q, r) => r[1] - q[1]); L.length = 4; } let g = 0; for (const e of L) g += e[1]; for (let k = 0; k < 4; k++) { this.j.push(L[k]?.[0] ?? 0); this.g.push(L[k] ? L[k][1] / g : 0); }
  }
  bauen() {
    const g = new THREE.BufferGeometry(), n = this.p.length / 3, nn = new Int16Array(n * 4), cc = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), st = new Uint8Array(n * 4), uv = new Uint16Array(n * 2);
    for (let i = 0; i < n; i++) { let s = 0, q = 0; for (let k = 0; k < 3; k++) { nn[i * 4 + k] = Math.round(this.n[i * 3 + k] * 32767); cc[i * 4 + k] = Math.round(sqrt(sat(this.c[i * 4 + k])) * 255); } cc[i * 4 + 3] = Math.round(sat(this.c[i * 4 + 3]) * 255); for (let k = 0; k < 4; k++) { s += sw[i * 4 + k] = Math.round(this.g[i * 4 + k] * 255); if (this.g[i * 4 + k] > this.g[i * 4 + q]) q = k; } sw[i * 4 + q] += 255 - s; for (let k = 0; k < 3; k++) st[i * 4 + k] = this.m[i * 3 + k] * 255; uv[i * 2] = Math.round(this.u[i * 2] * 65535); uv[i * 2 + 1] = Math.round(this.u[i * 2 + 1] * 65535); }
    const A = (k, a, s, m) => g.setAttribute(k, new THREE.BufferAttribute(a, s, m)); A('position', new Float32Array(this.p), 3); A('normal', nn, 4, true); A('color', cc, 4, true); A('uv', uv, 2, true); A('stoff', st, 4, true); A('skinIndex', new Uint8Array(this.j), 4); A('skinWeight', sw, 4, true);
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, 0), 1.35); g.boundingBox = new THREE.Box3(new THREE.Vector3(-.6, 0, -.6), new THREE.Vector3(.6, 1.95, .6)); g.userData.shared = true; return g;
  }
}
/** Normale eines Feldes in Figurenmaß; f nimmt Meter */
const normale = (f, e = 6e-4) => (p) => { const [x, y, z] = p, a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e), X = a - b - c + d, Y = -a - b + c + d, Z = -a + b - c + d, l = sqrt(X * X + Y * Y + Z * Z) || 1; return [X / l, Y / l, Z / l]; };
const kopfM = (x, y, z) => kopf(x * 1e3, (y - YE) * 1e3, (ZE - z) * 1e3) * 1e-3;

/** Verschattung aus dem Feld: 0 zu … 1 frei; f in m */
const licht = (f, p, n, h = [.008, .02, .045]) => { let a = 1; for (const q of h) a *= mix(1, sat(f(p[0] + n[0] * q, p[1] + n[1] * q, p[2] + n[2] * q) / q), .42); return a; };

// --- Gewichte ---
const WR = (y) => y < .93 ? [B.hips, 1] : y < 1.07 ? [B.hips, 1 - ss(.92, 1.08, y), B.spine, ss(.92, 1.08, y)] : y < 1.24 ? [B.spine, 1 - ss(1.07, 1.23, y), B.chest, ss(1.07, 1.23, y)] : [B.chest, 1];
/** Rumpf mit Übergang zum Arm; a = Armanteil 0..1 */
const mitArm = (W, a, k) => { if (a < .004) return W; const o = []; for (let i = 0; i < W.length; i += 2) o.push(W[i], W[i + 1] * (1 - a)); o.push(k, a); return o; };
const WRA = (p) => { const x = abs(p[0]), s = armS(x, p[1]), l = armL(x, p[1]); return mitArm(WR(p[1]), ss(-.055, .06, s) * ss(-.108, -.05, l) * ss(.1, .15, x), p[0] > 0 ? B.uaR : B.uaL); };
const WAE = (p) => { const x = abs(p[0]), s = armS(x, p[1]), k = p[0] > 0 ? B.uaR : B.uaL, e = ss(.205, .305, s); const l = armL(x, p[1]); return s < .2 ? mitArm([B.chest, 1], mix(ss(-.055, .06, s) * ss(-.108, -.05, l), 1, ss(.1, .2, s)), k) : [k, 1 - e, k + 1, e]; };
const WH = (p, f = 1, br = .035) => { const y = p[1], a = ss(.96, .81, y) * (f || 1), q = ss(-br, br, p[0]), e = ss(.545, .415, y); if (y < .74) { const k = p[0] > 0 ? B.thR : B.thL; return [k, 1 - e, k + 1, e]; } const W = WR(y), o = []; for (let i = 0; i < W.length; i += 2) o.push(W[i], W[i + 1] * (1 - a)); o.push(B.thR, a * q, B.thL, a * (1 - q)); return o; };

const WJ = (p) => p[1] < .96 ? WH(p, .55, .07) : WRA(p);


export { Netz, farbe, mal3, mix3, normale, kopfM, licht, WR, mitArm, WRA, WAE, WH, WJ };

// Entwurf B der Spielfigur (Kleidung „held“): Körper, Kleidung und Gesicht als Abstandsfelder (weich vereinigte Kapseln und Ellipsoide), auf die Gitter projiziert werden.
// Schnittstelle wie people-build.js: makeBody(o) → Körpermaße mit demselben Skelett, personTeile(look, body, lod) in Häppchen, buildPerson(...), dazu stoff(material) → Material.
// Aufbau: Modelliert wird in einer A-Haltung (Arme und Beine leicht abgespreizt), dann über die Hautgewichte in die Bindehaltung zurückgerechnet. Die Normalen kommen aus dem Feld, nicht aus dem Netz.
// Eine Textur (1024 px, im Code gemalt, keine Farbe): R, G = Normale, B = Helligkeit der Eckpunktfarbe (0,5 = 1; ab 0,84 Nahtfarbe), A = Rauheit.
import * as THREE from 'three';
import { B, HC, HP, makeBody as rigBody } from './people-rig.js';
import { Geo, C } from './people-geo.js';
import { ITEM, hat, headRings } from './people-build.js';
import { YE, ZE, SH, ARM, BEIN, CA, SA, CB, SB, SY, HX, HY, AZ, kx, ky, kz, sat, ss, mix, gl, hash, rausch2, ell, kap, smin, treffer, kopf, shirt, jacke, jackeT, aermel, hose, ring, lies, T_AUF, T_JACKE, T_ARM, BZ, FI, KNO, lid, AUGE, imHaar, haarkante, haarF, armS, armL, TX, RAUM, textur, braue, lippeO, lippeU, spalt, KM } from './held-feld.js';

const { sin, cos, abs, max, min, sqrt, PI, hypot, floor, exp } = Math, TAU = PI * 2, D2R = PI / 180;
const farbe = (h) => { const n = parseInt(h.slice(1), 16), l = (v) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return [l(n >> 16), l(n >> 8 & 255), l(n & 255)]; }, mal3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export function makeBody(o = {}) {
  const b = rigBody({ ...o, female: false, fat: 0, hs: .74, sh: SH }), S = (i, X, Y, F) => { b.bind[i * 3] = kx(X); b.bind[i * 3 + 1] = ky(Y); b.bind[i * 3 + 2] = kz(F); };
  S(B.iris, 0, 0, 82); S(B.lids, 0, 8, 80); S(B.brR, 28, 22, 92); S(B.brL, -28, 22, 92); for (const k of [B.mUp, B.mLo, B.mCo]) S(k, 0, -71, 100); S(B.dyn, 0, 30, -90); b.held = 'b'; return b;
}

// --- Netz ---
export class Netz {
  constructor(lod = 0) { this.lod = lod; this.p = []; this.n = []; this.c = []; this.u = []; this.m = []; this.i = []; this.j = []; this.g = []; this.bilder = []; this.zahl = {}; }
  /** Gitter nz × ns: ort(i, j) → [x, y, z] (A-Haltung, m). normal(p) aus einem Feld oder aus dem Netz. s, t: Texturlage je Spalte und Zeile 0..1. farbe(p, i, j) → [r, g, b, matt], gew(p, i, j) → [Knochen, Gewicht, …], weg(i, j): Feld auslassen */
  gitter({ nz, ns, ort, feld, s, t, raum, farbe: f, matt = 1, stoff = [0, 0], gew, weg, roh = false, rund = false, um = false, mal, spiegel = false, uv }) {
    const i0 = this.i.length / 3, P = [], N = [], k0 = this.p.length / 3, w = ns, R = RAUM[raum] ?? [TX - 8, TX - 8, 4, 4], S = (j) => s ? s[j] : j / (ns - 1), T = (i) => t ? t[i] : i / (nz - 1);
    for (let i = 0; i < nz; i++) for (let j = 0; j < w; j++) P.push(rund && j === w - 1 ? P[i * w] : ort(i, j));
    if (feld) for (const q of P) N.push(feld(q)); else {
      for (let k = 0; k < P.length; k++) N.push([0, 0, 0]); const add = (a, b, c) => { const p = P[a], q = P[b], r = P[c], ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const o of [a, b, c]) { N[o][0] += x; N[o][1] += y; N[o][2] += z; } };
      for (let i = 0; i < nz - 1; i++) for (let j = 0; j < ns - 1; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; if (um) { add(a, b, c); add(b, d, c); } else { add(a, c, b); add(b, c, d); } }
      if (rund) for (let i = 0; i < nz; i++) { const a = N[i * w], b = N[i * w + w - 1]; for (let k = 0; k < 3; k++) a[k] = b[k] = a[k] + b[k]; }
      for (const q of N) { const l = hypot(q[0], q[1], q[2]) || 1; q[0] /= l; q[1] /= l; q[2] /= l; }
    }
    for (let i = 0; i < nz; i++) for (let j = 0; j < w; j++) { const k = i * w + j, p = P[k], n = N[k], c = f(p, i, j, n), W = gew(p, i, j); this.punkt(p, n, c, c[3] ?? matt, typeof stoff === 'function' ? stoff(i) : stoff, W, (R[0] + 2 + (uv ? uv(p)[0] : spiegel ? 1 - S(j) : S(j)) * (R[2] - 4)) / TX, (R[1] + 2 + (uv ? uv(p)[1] : T(i)) * (R[3] - 4)) / TX, roh); }
    const fl = (a, b, c) => { const p = P[a - k0], q = P[b - k0], r = P[c - k0], ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2]; if (abs(uy * vz - uz * vy) + abs(uz * vx - ux * vz) + abs(ux * vy - uy * vx) > 2e-9) this.i.push(a, b, c); };
    for (let i = 0; i < nz - 1; i++) for (let j = 0; j < ns - 1; j++) { if (weg?.(i, j, P)) continue; const a = k0 + i * w + j, b = a + 1, c = a + w, d = c + 1; if (um) { fl(a, b, c); fl(b, d, c); } else { fl(a, c, b); fl(b, c, d); } }
    this.zahl[raum ?? '-'] = (this.zahl[raum ?? '-'] ?? 0) + this.i.length / 3 - i0; if (mal && this.lod === 0) this.bilder.push({ P: Float32Array.from(P.flat()), nz, ns, R, s: Array.from({ length: ns }, (_, j) => S(j)), t: Array.from({ length: nz }, (_, i) => T(i)), mal }); return this;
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

// Kopfgitter: Zeilen [Höhe bei r = 100, Steigung der Strahlen], Spalten in Grad. Zeilen LU/LO folgen den Lidrändern, zwischen MU und MO liegt der Mund
const KZ = [[-292, 0], [-268, 0], [-248, 0], [-231, 0], [-215, 0], [-198, 0], [-174, 0], [-150, -.02], ...[-1, -.78, -.58, -.42, -.3, -.22].map((t) => [-100 + 100 * t, t]), [-115, -.15], [-110, -.12], [-104.5, -.08], [-98, -.05], [-92, -.03], [-87, 0], [-81.3, 0, (x) => lippeU(x) - 1.2], [-80, 0, lippeU], [-75, 0, (x) => mix(lippeU(x), spalt(x), .5)], [-70.4, 0, (x) => spalt(x) - .04], [-70.3, 0, (x) => spalt(x) - .05], [-70.2, 0, (x) => spalt(x) + .05], [-70.1, 0, (x) => spalt(x) + .04], [-66.8, 0, (x) => mix(lippeO(x), spalt(x), .5)], [-63, 0, lippeO], [-61.8, 0, (x) => lippeO(x) + 1.2], [-55, .2], [-51, .3], [-47.5, .36], [-44, .36], [-40, .33], [-36, .28], [-31, .22], [-25, .16], [-19, .1], [-13, .05], [-8, .02], [-4, 0], [3.5, 0], [8, 0], [13, 0], [18, 0], [23, 0], [29, 0], [37, 0], [47, 0], [58, 0], ...[.12, .3, .52, .8, 1.2, 1.9, 3.4, 12].map((t) => [66 + 100 * t, t])];
const LU = KZ.findIndex((z) => z[0] === -4), LO = LU + 1, MU = KZ.findIndex((z) => z[0] === -70.4), E0 = 11.6, E1 = 35.6;
const KS = [0, 2.6, 5.2, 7.8, 9.8, E0, 14.6, 18, 21, 24.2, 27.4, 31, E1, 39.5, 44, 50, 58, 68, 80, 94, 110, 128, 150, 180];
const strahlen = (f, O, i, j, S, Z) => { const [y, t] = Z[i], a = S[j] * D2R, oy = y - 100 * t, r = treffer(f, 0, oy, O, sin(a), t, cos(a), t > 5 ? 11 : 155 / sqrt(1 + t * t)); return [r * sin(a), oy + r * t, O + r * cos(a)]; };
const hautton = (L) => mix3(farbe(L.skin), [.64, .43, .33], .42);
const HK = (q) => [kx(q[0]), ky(q[1]), kz(q[2])], kN = normale(kopfM), KOPF = () => [B.head, 1];

export function* kopfNetz(b, L) {
  const l = b.lod, S0 = [...KS.slice(1).reverse().map((v) => -v), ...KS], I = KZ.map((_, i) => i).filter((i) => !l || i >= LU - 1 && i <= LO + 1 || i >= MU && i <= MU + 3 && l < 2 || i % (l > 1 ? 4 : 2) === 0 || i === KZ.length - 1), J0 = S0.map((_, j) => j).filter((j) => !l || (j + 1) % (l > 1 ? 4 : 2) === 0 || j === 0 || j === S0.length - 1 || l < 2 && (abs(S0[j]) === E0 || abs(S0[j]) === E1)), S = J0.map((j) => S0[j]), ns = S.length, nz = I.length, haut = hautton(L), haar = mal3(farbe(L.hair.c), 2.1), rot = [.6, .2, .16], O = 4;
  const ort = (ii, j) => {
    const i = I[ii]; let q = strahlen(kopf, O, i, j, S, KZ); const a = abs(S[j]), e = (a - (E0 + E1) / 2) / ((E1 - E0) / 2);
    if ((i === LU || i === LO) && abs(e) < 1.5) { const y = mix(lid(max(-1, min(1, e)), i === LO ? 1 : -1), KZ[i][0], ss(1, 1.5, abs(e))), w = S[j] * D2R, r = treffer(kopf, 0, y, O, sin(w), 0, cos(w), 150); q = [r * sin(w), y, O + r * cos(w)]; }
    if (KZ[i][2]) { const w = S[j] * D2R; for (let k = 0; k < 2; k++) { const x = abs(q[0]), y = mix(KZ[i][2](min(x, 27)), KZ[i][0], ss(27, 40, x)), r = treffer(kopf, 0, y, O, sin(w), 0, cos(w), 150); q = [r * sin(w), y, O + r * cos(w)]; } }
    if ((i === MU + 1 || i === MU + 2) && q[2] > 60) { const k = 1 - ss(16, 25, abs(q[0])); q[2] -= 15 * k; q[1] += (i === MU + 1 ? -2.5 : 2.5) * k; }
    return HK(q);
  };
  const gew = (p, ii) => {
    const i = I[ii], X = p[0] * 1e3, Y = (p[1] - YE) * 1e3, F = (ZE - p[2]) * 1e3; if (Y < -112) { const k = ss(-185, -118, Y - (F > 30 ? 0 : 20)), c = ss(-160, -225, Y); return [B.head, k, B.neck, (1 - k) * (1 - c), B.chest, (1 - k) * c]; }
    if (Y > 6 && Y < 36 && F > 40) { const a = abs(X), u = .9 * gl(Y - 16.5, 9) * ss(3, 12, a) * ss(56, 46, a); return [B.head, 1 - u, X > 0 ? B.brR : B.brL, u]; } if (F < 60 || Y > -45) return [B.head, 1]; const u = abs(X), o = i <= MU + 1 ? 0 : 1, nah = o ? ss(-52, -68, Y) : ss(-100, -78, Y), m = nah * (1 - ss(18, 30, u)), c = .9 * gl(u - 25, 9) * gl(Y + 71, 11); return [B.head, max(0, 1 - m - c), o ? B.mUp : B.mLo, m * (1 - c), B.mCo, c];
  };
  const col = (p, ii, j, n) => {
    const i = I[ii], X = abs(p[0] * 1e3), Y = (p[1] - YE) * 1e3, F = (ZE - p[2]) * 1e3; let c = haut; if ((i === MU + 1 || i === MU + 2) && X < 24 && F > 60) return [.05, .012, .01, 1];
    const g = (cx, cy, cf, w) => { const e = ((X - cx) ** 2 + (Y - cy) ** 2 + (F - cf) ** 2) / (w * w); return e < 8 ? exp(-e) : 0; };
    let r = .2 * g(44, -28, 76, 19) + .24 * g(0, -40, 114, 15) + .12 * g(12, -44, 104, 9) + .1 * g(0, -98, 98, 14); c = mix3(c, [c[0] * 1.04, c[1] * .62, c[2] * .52], r * 1.6); c = mal3(c, 1 + .05 * g(0, 40, 97, 40)); c = mix3(c, [c[0] * .66, c[1] * .54, c[2] * .56], .5 * g(24, -9, 82, 9) + .35 * g(20, 3, 82, 8)); // Augenringe
    const lip = F > 70 && X < 28 ? ss(.9, -.2, max(Y - lippeO(X), lippeU(X) - Y)) * ss(27.5, 24, X) : 0; c = mix3(c, mix3(haut, rot, .34), lip * .9); if (i >= MU && i <= MU + 3 && X < 24 && F > 60) c = mal3(c, .6);
    const bart = F > 0 ? ss(6, -10, Y - (X < 34 ? -50 : mix(-50, -14, (X - 34) / 30))) * ss(-160, -130, Y) * (1 - lip) : 0; c = [c[0] * (1 - .16 * bart), c[1] * (1 - .13 * bart), c[2] * (1 - .06 * bart)]; const h = ss(-3, 6, imHaar(p[0] * 1e3, Y, F)) * (Y > -70 ? 1 : 0); c = mix3(c, mal3(haar, .55), h * ss(-30, 24, Y) * .92); const l = licht(kopfM, p, n); return [c[0] * mix(.62, 1.04, l), c[1] * mix(.55, 1.05, l), c[2] * mix(.53, 1.05, l), 1 - .3 * lip];
  };
  b.gitter({ nz, ns, ort, feld: kN, rund: true, raum: 'kopf', farbe: col, gew, stoff: [1, 0], mal: 'kopf', s: J0.map((j) => j / (S0.length - 1)), t: I.map((i) => i / (KZ.length - 1)), weg: (i, j, Q) => { const k = i * ns + j; return [k, k + 1, k + ns, k + ns + 1].every((e) => { const q = Q[e], Y = (q[1] - YE) * 1e3; return Y < -195 && abs(S[j] + S[j + 1]) > 116 || Y > 46 && imHaar(q[0] * 1e3, Y, (ZE - q[2]) * 1e3) > 9; }) || l < 2 && I[i] === LU && abs(S[j] + S[j + 1]) / 2 > E0 && abs(S[j] + S[j + 1]) / 2 < E1; } });
  yield; if (l < 2) augen(b, L, S, (i, j) => ort(I.indexOf(i), j), haut); yield; ohren(b, haut); yield; if (!L.hat || ['hoerer', 'band', 'krone', 'schleier'].includes(L.hat.k)) yield* haare(b, L, haar); if (L.glasses) brille(b, L);
}

function augen(b, L, S, ort, haut) {
  const [ex, ey, ef, er] = AUGE, K = [B.head, 1], kw = () => K; if (!b.lod) b.gitter({ nz: 2, ns: 9, ort: (i, j) => { const x = (j / 4 - 1) * 14; return HK([x, i ? -62 : -71, 88 - (x / 16) ** 2 * 9]); }, farbe: (p, i) => mal3([.62, .58, .5], i ? .5 : 1), matt: .4, gew: kw }); // Zähne
  for (const s of [1, -1]) {
    // Augapfel mit Iris (eigener Knochen)
    const kugel = (r, w, a) => HK([s * (ex + r * sin(w) * cos(a)), ey + r * sin(w) * sin(a), ef + r * cos(w)]), n = b.lod ? 8 : 12;
    b.gitter({ nz: 5, ns: n + 1, rund: true, ort: (i, j) => kugel(er, .02 + i * .33, j / n * TAU), farbe: (p, i) => { const y = (p[1] - YE) * 1e3, k = mix(1, .62, ss(1, 5, y)) * mix(1, .3, ss(9.5, 13.5, abs(abs(p[0]) * 1e3 - ex))); return [.6 * k, .565 * k, .535 * k, .14]; }, gew: kw, um: s > 0 });
    b.gitter({ nz: 2, ns: 2, um: s < 0, ort: (i, j) => HK([s * (ex + (j ? 17 : -17)), i ? 5 : -5, j ? 57 : 73]), farbe: () => [.2, .085, .07, .5], gew: kw }); // Augenwinkel
    const R = [0, .17, .19, .4, .47], iris = farbe(L.eye ?? '#5a6b4a'); b.gitter({ nz: 5, ns: n + 1, rund: true, um: s > 0, ort: (i, j) => kugel(er + .35 - i * .05, R[i] + 1e-3, j / n * TAU), farbe: (p, i, j) => i < 2 ? [.006, .006, .006, .02] : i === 4 ? [.02, .02, .02, .05] : [...mal3(iris, i === 2 ? .75 : .42), .03], gew: () => [B.iris, 1] });
    // Lidkanten, Wimpern, Lid zum Schließen
    const J = []; for (let j = 0; j < S.length; j++) if (S[j] * s >= E0 - .01 && S[j] * s <= E1 + .01) J.push(j);
    for (const o of [1, -1]) b.gitter({ nz: 2, ns: J.length, um: o > 0, ort: (i, k) => { const p = ort(o > 0 ? LO : LU, J[k]); if (!i || !p) return p; const X = p[0] * 1e3 * s - ex, Y = (p[1] - YE) * 1e3 - ey - o * .5; return HK([s * (ex + X), ey + Y, ef + sqrt(max(0, (er - .2) ** 2 - X * X - Y * Y))]); }, farbe: () => o > 0 ? [.02, .012, .01, .7] : [.3, .13, .1, .3], gew: kw });
    if (!b.lod) b.gitter({ nz: 5, ns: 7, um: s > 0, ort: (i, j) => { const u = j / 3 - 1, v = i / 4, X = u * 14, Y = 7.4 - v * 13.4 * sqrt(max(.1, 1 - u * u * .8)); return HK([s * (ex + X), ey + Y, ef + min(12.7, sqrt(max(1, 169 - X * X - Y * Y))) - 3.5 * (1 - v) ** 3]); }, farbe: (p, i) => i === 4 ? [.03, .015, .012, .8] : [...mal3(haut, .72), .9], gew: () => [B.lids, 1], stoff: [1, 0] });
  }
}

function ohren(b, haut) {
  if (b.lod > 1) return; const R = [[0, -8], [.24, -8], [.42, -4.5], [.56, .4], [.7, -1.6], [.86, 1.6], [.96, 1.4], [1, -1], [.96, -4.5], [.6, -8]], n = b.lod ? 8 : 17, K = [B.head, 1];
  for (const s of [1, -1]) b.gitter({ nz: R.length, ns: n + 1, rund: true, um: s > 0, ort: (i, j) => { const w = j / n * TAU, [r, h] = R[i], sn = sin(w), c = cos(w), A = c * 15.8 * (1 + .16 * sn) * (sn < -.4 ? 1 + (sn + .4) * .35 : 1) * r, Bh = sn * 29 * r, F = -9 - A - Bh * .16, Y = -1 + Bh, k = sat((A + 17) / 34); return HK([s * (68.5 - (Y < -10 ? (-10 - Y) * .2 : 0) + k * 13 + h * mix(.35, 1, ss(.1, .45, k)) + (k < .12 ? -3 : 0)), Y, F]); },
    farbe: (p, i) => { const k = [.5, .5, .62, 1, .82, 1.04, 1.04, .95, .7, .5][i]; return [haut[0] * k, haut[1] * k * .8, haut[2] * k * .76, .95]; }, gew: () => K, stoff: [1, 0] });
}

/** Strähne: gewölbtes Band entlang der Punkte P mit Flächennormalen N (mm); br halbe Breite, di Wölbung */
function straehne(b, P, N, br, di, c, W, u, matt = .95) {
  const n = P.length; b.gitter({ nz: n, ns: 3, ort: (i, j) => { const t = i / (n - 1), p = P[i], q = P[min(n - 1, i + 1)], o = P[max(0, i - 1)], T = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], M = N[i], S = [T[1] * M[2] - T[2] * M[1], T[2] * M[0] - T[0] * M[2], T[0] * M[1] - T[1] * M[0]], m = hypot(...S) || 1, g = (t < .4 ? mix(.6, 1, t / .4) : Math.pow(1 - (t - .4) / .6, .8)) + .06, w = br * g * (j - 1), h = j === 1 ? di * g : 0; return HK([0, 1, 2].map((k) => p[k] + S[k] / m * w + M[k] * h)); }, s: [u, u + .11, u + .22], raum: 'haar', farbe: (p, i) => { const k = mix(.6, 1.15, i / (n - 1)); return [c[0] * k, c[1] * k, c[2] * k, matt]; }, gew: () => W, stoff: [0, 0, 1] });
}
const aufKopf = (X, Y, f = kopf) => { let F = 130; for (let i = 0; i < 24; i++) { const d = f(X, Y, F); F -= d * .9; if (abs(d) < .02) break; } return [X, Y, F]; };
const kNm = (p) => { const n = kN(HK(p)); return [n[0], n[1], -n[2]]; };
/** Deckhaar: Masse als Fläche aus dem Feld haarF, darauf Strähnen, die dem Strich folgen */
function* haare(b, L, c) {
  const W0 = b.lod ? 24 : 12, S = Array.from({ length: 360 / W0 + 1 }, (_, i) => -180 + i * W0), nz = b.lod > 1 ? 5 : b.lod ? 7 : 12, f = (x, y, z) => haarF(x * 1e3, (y - YE) * 1e3, (ZE - z) * 1e3) * 1e-3, O = 4, oy = 34, E = S.map((w) => { const y = haarkante(w), a = w * D2R, r = treffer(kopf, 0, y, O, sin(a), 0, cos(a), 130); return Math.atan2(y - 2.5 - oy, r); });
  const ort = (i, j) => { const a = S[j] * D2R, q = i / (nz - 1), el = min(1.5705, mix(E[j], PI / 2, i === 0 ? 0 : i === 1 ? .045 : Math.pow(q, 1.15))), t = Math.tan(el), sx = sin(a), cz = cos(a); if (i === nz - 1) return [0, oy + treffer(haarF, 0, oy, O, 0, 1, 0, 140), O]; const r = treffer(i ? haarF : kopf, 0, oy, O, sx * cos(el), sin(el), cz * cos(el), 150) - (i ? 0 : 1.6); return [r * sx * cos(el), oy + r * sin(el), O + r * cz * cos(el)]; };
  b.gitter({ nz, ns: S.length, rund: true, ort: (i, j) => HK(ort(i, j)), feld: normale(f, 2e-3), raum: 'haar', mal: 'haar', uv: (p) => { const Y = (p[1] - YE) * 1e3 - 12; return [sat(Math.atan2(p[0] * 1e3, max(-20, Y)) / 4.2 + .5), sat(((ZE - p[2]) * 1e3 + 105) / 225)]; }, s: S.map((_, i) => i / (S.length - 1)), farbe: (p, i) => [...mal3(c, i < 2 ? .3 : .42), .95], gew: KOPF, stoff: [0, 0, 1] });
  yield; if (b.lod) return;
  const hn = normale(f, 1.5e-3), HN = (p) => { const n = hn(HK(p)); return [n[0], n[1], -n[2]]; }, auf = (p) => { for (let i = 0; i < 2; i++) { const d = haarF(...p) / .8, n = HN(p); p = p.map((q, e) => q - n[e] * d); } return p; };
  /** Strich: vorn hoch und zurück, oben nach hinten und leicht zur Seite, hinten nach unten */
  const strich = (p, n) => { const v = ss(8, 84, p[2]), o = ss(40, 78, p[1]), h = ss(-20, -85, p[2]), m = rausch2(p[0] * .04 + 7, p[2] * .04 + 3) - .5, t = [(.42 * o + m * .5) * (1 - h) + p[0] * .004, mix(-.28, 0, o) - 1.3 * h + 1.7 * v * max(0, n[2]) * ss(20, 60, 90 - abs(p[0])), -1 + .5 * h], d = t[0] * n[0] + t[1] * n[1] + t[2] * n[2], q = t.map((e, i) => e - d * n[i]), l = hypot(...q) || 1; return q.map((e) => e / l); };
  const R = []; for (let k = 0; k < 5200 && R.length < 425; k++) {
    const vorn = k < 1500, a = (hash(k, 1) * 2 - 1) * (vorn ? 66 : 180), y0 = haarkante(a), w = a * D2R, q = vorn ? hash(k, 2) ** 1.7 * .62 : hash(k, 2) ** 1.1 * .97, r0 = treffer(kopf, 0, y0, O, sin(w), 0, cos(w), 130), el = mix(Math.atan2(y0 + 1 - oy, r0), PI / 2, q), C = cos(el), r = treffer(haarF, 0, oy, O, sin(w) * C, sin(el), cos(w) * C, 150), p = [r * sin(w) * C, oy + r * sin(el), O + r * cos(w) * C];
    const n = HN(p), t = strich(p, n), eng = mix(4.6, 5.8, ss(80, -20, p[2])) * mix(.8, 1, ss(30, 60, p[1])); let ok = true; for (const o of R) { const dx = o.p[0] - p[0], dy = o.p[1] - p[1], dz = o.p[2] - p[2], u = dx * t[0] + dy * t[1] + dz * t[2], q2 = dx * dx + dy * dy + dz * dz - u * u; if (q2 + u * u * .16 < eng * eng) { ok = false; break; } } if (ok) R.push({ p, n, t, k });
    if (k % 400 === 399) yield;
  }
  for (let i = 0; i < R.length; i++) {
    if (i % 16 === 15) yield; const { p, n, k } = R[i], o = ss(40, 78, p[1]), v = ss(20, 86, p[2]), len = mix(17, 46, o) * (.75 + .5 * hash(k, 5)), frech = hash(k, 11) > .9 ? 3.5 : 0, P = [p.map((e, m) => e - n[m] * 1.4)], N = [n]; let q = p; for (let m = 1; m < 4; m++) { const nn = N[m - 1], t = strich(q, nn), z = (hash(k, 30 + m) - .5) * .22; q = auf(q.map((e, g) => e + (t[g] + (t[(g + 1) % 3] * nn[(g + 2) % 3] - t[(g + 2) % 3] * nn[(g + 1) % 3]) * z) * len / 3)); const nq = HN(q), h = [0, 1 + 1.4 * o * hash(k, 12), .9 + 1.6 * o * hash(k, 13), .2 + (1 + 2 * v) * o * hash(k, 14) + frech][m]; N.push(nq); P.push(q.map((e, g) => e + nq[g] * h)); }
    straehne(b, P, N, mix(2, 3.3, o) * (.75 + hash(k, 6) * .5), mix(.7, 1.3, o), mal3(c, .62 + .62 * hash(k, 8)), [B.head, 1], hash(k, 9) * .76);
  }
}

function brille(b, L) {
  // Form wie eine Hornbrille: oben breit und gerade, außen angehoben, unten rund; der Rahmen ist oben kräftiger
  const sun = L.glasses === 'sun', rahmen = [.012, .012, .014, .3], K = () => [B.head, 1], bog = (x) => 98.5 - (x / 60) ** 2 * 18, n = b.lod ? 12 : 28, form = (w) => { const c = cos(w), s = sin(w), r = Math.pow(abs(c) ** 2.9 + abs(s) ** 2.9, -1 / 2.9); return [c * r * 25.5 * (1 + .1 * s), s * r * (s > 0 ? 17 : 20) + (s > 0 ? 2.6 * s * c : 0)]; };
  for (const s of [1, -1]) {
    const P = (w, k, h = 0) => { const [x, y] = form(w), X = 33 + x * k; return HK([s * X, -2 + y * k, bog(X) + h + 1.8 * (1 - k * k)]); };
    b.gitter({ nz: 4, ns: n + 1, rund: true, um: s > 0, ort: (i, j) => P(j / n * TAU, [.01, .4, .75, .98][i]), farbe: (p) => { const y = (p[1] - YE) * 1e3 + 2, t = sat(y / 40 + .5); return sun ? [...mix3([.42, .36, .3], [.12, .15, .2], t), .05] : [.6, .65, .68, .05]; }, gew: K, stoff: sun ? [0, 1] : [0, .3] });
    b.gitter({ nz: 6, ns: n + 1, rund: true, um: s < 0, ort: (i, j) => { const q = i / 5 * TAU, w = j / n * TAU, o = .062 + .05 * ss(-.1, .7, sin(w)); return P(w, 1.02 + o * .4 + cos(q) * o, sin(q) * 2.1); }, farbe: () => rahmen, gew: K });
    if (b.lod < 2) b.gitter({ nz: 5, ns: 5, rund: true, um: s > 0, ort: (i, j) => { const w = j / 4 * TAU + .785, t = i / 4, X = [56, 64.5, 71, 72.5, 69][i], F = [bog(56) - 1, 72, 35, -4, -24][i], Y = [11.5, 11, 8.5, 5.5, -10][i]; return HK([s * (X + cos(w) * 1.5), Y + sin(w) * mix(3.6, 2.2, t), F]); }, farbe: () => rahmen, gew: K });
  }
  b.gitter({ nz: 5, ns: 5, rund: true, ort: (i, j) => { const w = j / 4 * TAU + .785, x = (i / 4 - .5) * 17; return HK([x, 7 + sin(w) * 2.4 + 2 * (1 - (x / 8.5) ** 2), bog(x) + cos(w) * 1.8 + .5]); }, um: true, farbe: () => rahmen, gew: K });
}

// --- Gewichte ---
const WR = (y) => y < .93 ? [B.hips, 1] : y < 1.07 ? [B.hips, 1 - ss(.92, 1.08, y), B.spine, ss(.92, 1.08, y)] : y < 1.24 ? [B.spine, 1 - ss(1.07, 1.23, y), B.chest, ss(1.07, 1.23, y)] : [B.chest, 1];
/** Rumpf mit Übergang zum Arm; a = Armanteil 0..1 */
const mitArm = (W, a, k) => { if (a < .004) return W; const o = []; for (let i = 0; i < W.length; i += 2) o.push(W[i], W[i + 1] * (1 - a)); o.push(k, a); return o; };
const WRA = (p) => { const x = abs(p[0]), s = armS(x, p[1]), l = armL(x, p[1]); return mitArm(WR(p[1]), ss(-.055, .06, s) * ss(-.108, -.05, l) * ss(.1, .15, x), p[0] > 0 ? B.uaR : B.uaL); };
const WAE = (p) => { const x = abs(p[0]), s = armS(x, p[1]), k = p[0] > 0 ? B.uaR : B.uaL, e = ss(.205, .305, s); const l = armL(x, p[1]); return s < .2 ? mitArm([B.chest, 1], mix(ss(-.055, .06, s) * ss(-.108, -.05, l), 1, ss(.1, .2, s)), k) : [k, 1 - e, k + 1, e]; };
const WH = (p, f = 1, br = .035) => { const y = p[1], a = ss(.96, .81, y) * (f || 1), q = ss(-br, br, p[0]), e = ss(.545, .415, y); if (y < .74) { const k = p[0] > 0 ? B.thR : B.thL; return [k, 1 - e, k + 1, e]; } const W = WR(y), o = []; for (let i = 0; i < W.length; i += 2) o.push(W[i], W[i + 1] * (1 - a)); o.push(B.thR, a * q, B.thL, a * (1 - q)); return o; };

const WJ = (p) => p[1] < .96 ? WH(p, .55, .07) : WRA(p);

// --- Kleidung ---
const HALS_J = (w) => 1.449 + .034 * sin(min(1, w / 1.8) * PI / 2) - .012 * gl(w, .5), HALS_S = (w) => 1.424 + .036 * ss(.1, 1.7, w);
/** Ringe um den Rumpf: gerade Zeilen, dann ein Fächer aus O bis zur Halslinie. w = Winkel 0 vorn … ±π hinten */
const rumpf = (f, Y, O, nf, hals) => (i, w) => { const a = abs(w), sx = sin(w), cz = -cos(w); if (i < Y.length) return [0, Y[i], 0].map((o, k) => o + [sx, 0, cz][k] * treffer(f, 0, Y[i], 0, sx, 0, cz, .34)); let te = 2; const yn = hals(a), u = (i - Y.length + 1) / nf; for (let k = 0; k < 5; k++) { const q = treffer(f, 0, O, 0, sx, te, cz, .36 / sqrt(1 + te * te)); te += ((yn - O) / max(.03, q) - te) * .8; } const t = te * Math.pow(u, 1.55), r = treffer(f, 0, O, 0, sx, t, cz, .4 / sqrt(1 + t * t)); return [sx * r, O + r * t, cz * r]; };
/** Punkt auf die gemeinsame Fläche ziehen (Kehle an Achsel und Schritt) */
const kehle = (f, p, g) => { const p0 = p, t = ss(-.022, -.002, g(...p)); if (t <= 0) return p; for (let k = 0; k < 4; k++) { const d = f(p[0], p[1], p[2]); if (d > -1e-4 || d < -.028) break; const n = normale(f, 2e-3)(p); p = [p[0] - n[0] * d, p[1] - n[1] * d, p[2] - n[2] * d]; } return p.map((v, k) => mix(p0[k], v, t)); };

function* oberteil(b, L) {
  const l = b.lod, T = farbe(L.top.shirt ?? '#ece8df'), J = farbe(L.top.c === '#24272d' ? '#574a3d' : L.top.c), F = farbe('#a2512a'), dunkel = mal3(J, .62);
  // Shirt
  { const Y = l ? [.836, .87, .93, 1.02, 1.12, 1.25] : [.836, .85, .87, .9, .95, 1, 1.05, 1.1, 1.15, 1.2, 1.25], nf = l ? 3 : 6, ns = l > 1 ? 9 : l ? 17 : 41, P = rumpf(shirt, Y, 1.27, nf, HALS_S), W = (j) => { const u = j / (ns - 1) * 2 - 1; return PI * (u * .55 + u * u * u * .45); };
    b.gitter({ nz: Y.length + nf, ns, rund: true, t: [...Y.map((y) => .78 * (y - Y[0]) / (1.25 - Y[0])), ...Array.from({ length: nf }, (_, i) => .78 + .22 * (i + 1) / nf)], raum: 'shirt', mal: 'shirt', ort: (i, j) => P(i, W(j)), feld: normale(shirt, 1.5e-3), gew: (p) => p[1] < .96 ? WH(p, 1, .05) : WRA(p), farbe: (p) => { const x = abs(p[0]), k = p[1] < .89 ? mix(.72, 1, ss(.89, .85, p[1])) : p[2] > 0 ? .3 : mix(.34, 1, ss(-.004, .03, lies(T_AUF, p[1], 0) - x)); return [...mal3(T, k), .97]; }, weg: (i, j) => (Y[i + 1] ?? 9) > .92 && (i < Y.length - 1 + nf * .6) && min(abs(W(j)), abs(W(j + 1))) > .6 });
    yield; // Halsbündchen
    b.gitter({ nz: 5, ns: l ? 13 : 29, rund: true, raum: 'rippe', mal: 'rippe', ort: (i, j) => { const w = (j / (l ? 12 : 28) * 2 - 1) * PI, q = P(Y.length + nf - 1, w), c = [[-.006, .001], [-.001, .0035], [.006, .0025], [.0135, -.003], [.013, -.007]][i], e = hypot(q[0], q[2]), k = (e + [.0015, .0036, .0005, -.0065, -.011][i]) / e; return [q[0] * k, q[1] + [-.006, .001, .008, .013, .008][i], q[2] * k]; }, farbe: () => [...mal3(T, .94), .97], gew: () => [B.chest, .85, B.neck, .15] }); }
  yield; // Jacke: vorn offen, innen mit Futter umgeschlagen
  { const Y = l ? [.874, .918, .955, 1.02, 1.12, 1.2, 1.285] : [.874, .896, .918, .93, .944, .962, .982, 1.005, 1.035, 1.067, 1.1, 1.14, 1.18, 1.215, 1.25, 1.285], O = 1.315, nf = l ? 4 : 8, ns = l > 1 ? 11 : l ? 21 : 47, P = rumpf(jackeT, Y, O, nf, HALS_J), W0 = [], N0 = Y.length + nf;
    for (let i = 0; i < N0; i++) { let w = .45; for (let k = 0; k < 5; k++) { const p = P(i, w), r = hypot(p[0], p[2]); w = Math.asin(min(.99, lies(T_AUF, p[1], 0) / r)); } W0.push(w); }
    const wi = (i, j) => { const u = j / (ns - 1); return mix(W0[i], TAU - W0[i], u); }, um = (w) => w > PI ? w - TAU : w, nj = normale(jacke, 1.5e-3), au = (i) => i < 3 ? .75 : 1;
    b.gitter({ nz: N0, ns, t: [...Y.map((y) => .7 * (y - Y[0]) / (1.285 - Y[0])), ...Array.from({ length: nf }, (_, i) => .7 + .3 * (i + 1) / nf)], raum: 'jacke', mal: 'jacke', ort: (i, j) => kehle(jacke, P(i, um(wi(i, j))), aermel), feld: nj, farbe: (p, i, j, n) => { const a = licht(jacke, p, n, [.02, .05, .1]), k = mix(.45, 1, a) * au(i); return [...mal3(J, k), .8]; }, gew: WJ });
    yield; // Kante: Reißverschlussband, dann Futter nach innen
    for (const s of [1, -1]) b.gitter({ nz: N0, ns: 5, um: s < 0, raum: 'zipp', mal: s > 0 ? 'zipp' : null, ort: (i, j) => { const w = W0[i] * s, p = P(i, w), r = hypot(p[0], p[2]), e = [p[0] / r, p[2] / r], t = [-e[1], e[0]], q = [[0, 0], [-.0045, .0018], [-.005, -.004], [.004, -.011], [.036, -.016]][j].map((v) => j > 2 ? v * (1 - .75 * ss(1.36, 1.42, p[1])) : v); return [p[0] + e[0] * q[1] + t[0] * q[0] * s, p[1], p[2] + e[1] * q[1] + t[1] * q[0] * s]; }, s: [0, .3, .5, .7, 1], farbe: (p, i, j) => j < 3 ? [...mal3(J, .55), .6] : [...mal3(F, .8), .85], gew: WJ });
    yield; // Kragen: steht, fällt nach außen um
    const nk = l ? 13 : 33, K = l ? [[0, .97, -.004], [.028, 1, .001], [.03, 1, .008], [0, .8, .008], [0, .6, .003]] : [[0, .95, -.004], [.012, 1, -.004], [.022, 1, -.002], [.029, 1, .002], [.031, 1, .007], [.026, 1, .0115], [.013, .97, .0125], [0, .86, .0105], [0, .72, .0085], [0, .6, .008], [0, .59, .003]], nn = normale(jackeT, 4e-3), PO = (u, w) => P(Y.length - 1 + nf * u, w);
    b.gitter({ nz: K.length, ns: nk, raum: 'kragen', um: true, mal: 'kragen', ort: (i, j) => { const u = j / (nk - 1), w = max(-3.135, min(3.135, um(mix(W0[N0 - 1] - .16, TAU - W0[N0 - 1] + .16, u)))), v = ss(1.05, .3, abs(w)), [h, t, o] = K[i], tt = t < .9 ? 1 - (1 - t) * (.62 + 1.15 * v) : t, p = PO(tt, w), n = nn(p), q = 1 - .28 * v, R0 = hypot(p[0], p[2] - .012), k = 1 - .021 * (h / .031) * (1 - .45 * v) / R0; const g = [(p[0] + n[0] * o) * k, p[1] + n[1] * o + h * q, .012 + (p[2] + n[2] * o - .012) * k], e = max(0, .008 + o * .6 - kopfM(...g)), m = hypot(g[0], g[2] - .012); return [g[0] * (1 + e / m), g[1], .012 + (g[2] - .012) * (1 + e / m)]; }, farbe: (p, i) => i < (l ? 1 : 3) ? [...mal3(F, .45 + .2 * i), .85] : [...mal3(J, i > (l ? 3 : 9) ? .6 : 1.04), .8], gew: (p) => { const W = WRA(p); return W; } }); }
  yield; // Ärmel, hochgeschoben, mit Bündchen
  { const Z = l ? [-.035, .05, .14, .21, .26, .304, .336] : [-.035, -.005, .025, .05, .075, .1, .125, .15, .172, .193, .212, .23, .247, .263, .279, .294, .304, .322, .336], ns = l > 1 ? 6 : l ? 10 : 23, f = jacke, nj = normale(jacke, 1.5e-3), nl = Z.length;
    for (const s of [1, -1]) { yield; b.gitter({ nz: nl + 2, ns, rund: true, t: [...Z.map((e) => .97 * (e + .035) / .371), .985, 1], raum: 'aermel', mal: s > 0 ? 'aermel' : null, spiegel: s < 0, um: s < 0, ort: (i, j) => { const w = j / (ns - 1) * TAU, e = Z[min(i, nl - 1)], c = cos(w), q = sin(w), ax = SH + SA * e, ay = SY - CA * e; let r = treffer((x, y, z) => aermel(x * s, y, z), ax, ay, AZ, CA * -c, SA * -c, q, .14); if (i >= nl) r = i === nl ? r - .003 : .036; const p = [s * (ax - CA * c * r), ay - SA * c * r - (i > nl ? -.01 : 0), AZ + q * r]; return e < .18 ? kehle(f, p, jackeT) : p; }, feld: (p) => nj(p), farbe: (p, i, j, n) => { const a = licht(f, p, n, [.02, .05]); return [...mal3(J, i > nl ? .2 : mix(.45, 1, a) * (i > nl - 4 ? .75 : 1)), .8]; }, gew: WAE }); } }
}

function* hosen(b, L) {
  const l = b.lod, H = farbe(L.legs.c === '#2b3850' ? '#535f6c' : L.legs.c), nh = normale(hose, 1.5e-3), ton = (p, n) => { const a = licht(hose, p, n, [.02, .05, .1]), y = p[1], v = p[2] < 0 ? 1 : .5, w = gl(abs(p[0]) - .1, .045) * v * (ss(.42, .55, y) * ss(.84, .7, y) + .5 * gl(y - .47, .05)); return [...mal3(mix3(H, [.28, .33, .4], w * .55), mix(.42, 1, a)), .95]; };
  { const Y = l ? [.795, .84, .925] : [.795, .81, .83, .85, .875, .9, .925], ns = l > 1 ? 9 : l ? 17 : 37; b.gitter({ nz: Y.length, ns, rund: true, t: Y.map((y) => (y - .795) / .13), raum: 'becken', mal: 'hose', ort: (i, j) => { const w = (j / (ns - 1) * 2 - 1) * PI, r = treffer(hose, 0, Y[i], 0, sin(w), 0, -cos(w), .3); return [sin(w) * r, Y[i], -cos(w) * r]; }, feld: nh, farbe: (p, i, j, n) => ton(p, n), gew: (p) => WH(p) }); }
  const Z = l > 1 ? [.04, .22, .4, .6, .803] : l ? [.04, .1, .18, .27, .345, .4, .455, .54, .64, .72, .803] : [.04, .065, .09, .12, .15, .185, .22, .255, .29, .32, .345, .368, .39, .412, .435, .46, .49, .525, .56, .595, .63, .66, .685, .708, .73, .75, .77, .79, .803], ns = l > 1 ? 7 : l ? 11 : 20, nl = Z.length;
  for (const s of [1, -1]) { yield; b.gitter({ nz: nl + 2, ns, rund: true, t: [...Z.map((e) => .97 * (e - .04) / .763), .985, 1], raum: 'bein', mal: s > 0 ? 'hose' : null, spiegel: s < 0, um: s > 0, ort: (i, j) => { const w = (j / (ns - 1) * 2 - 1) * PI, e = Z[min(i, nl - 1)], q = sin(w), c = -cos(w), ax = HX + SB * e, ay = HY - CB * e, az = lies(BZ, e, 0); const g = q < -.02 ? min(.16, (ax - .0006) / (-CB * q)) : .16, fb = (x, y, z) => hose(x * s, y, z); let r = g < .16 && fb(ax + CB * q * g, ay + SB * q * g, az + c * g) < 0 ? g : treffer(fb, ax, ay, az, CB * q, SB * q, c, g); if (i >= nl) r = i === nl ? r - .004 : .035; return [s * (ax + CB * q * r), ay + SB * q * r + (i > nl ? .02 : 0), az + c * r]; }, feld: nh, farbe: (p, i, j, n) => i > nl ? [.01, .012, .018, 1] : ton(p, n), gew: (p) => WH(p) }); }
}

// --- Arme, Hände, Uhr, Ring (in der Bindehaltung) ---
const handF = (a, y, z) => { let d = 9; FI.forEach((f, i) => { d = smin(d, kap(a, y, z, .0005, .866, [-.013, -.004, .005, .013][i], .003, KNO, f[0], .013, [.0112, .0116, .011, .0098][i]), .012); }); d = smin(d, ell(a, y, z, -.011, .833, -.021, .0145, .036, .02), .012); d = smin(d, ell(a, y, z, -.009, .826, .024, .0125, .036, .015), .012); return smin(d, ring(T_ARM, a, SY - y, z, 2) + max(0, .866 - y) * .8, .014); };
function* arme(b, L) {
  const l = b.lod, haut = hautton(L), H = [1, 0], nh = normale(handF, 1e-3), sil = [.5, .5, .52, .3];
  for (const s of [1, -1]) {
    const X = (a) => s * (SH + a), k = s > 0 ? B.laR : B.laL, hk = k + 1, U = { roh: true, um: s > 0 }, V = { roh: true, um: s < 0 }, wh = (p) => { const e = ss(.895, .855, p[1]); return [k, 1 - e, hk, e]; }, nm = (p) => { const n = nh([p[0] * s - SH, p[1], p[2] - AZ]); return [n[0] * s, n[1], n[2]]; }, hf = (p, m = 1) => [haut[0] * m, haut[1] * m * .97, haut[2] * m * .95, 1];
    // Unterarm und Handteller aus einem Feld; w = 0 außen (Handrücken), π/2 hinten, π innen
    const Z = l ? [.288, .36, .43, .48, .53, .574] : [.288, .312, .336, .36, .385, .41, .433, .455, .473, .488, .502, .516, .53, .544, .556, .566, .574], nl = Z.length, na = l > 1 ? 6 : l ? 9 : 17;
    b.gitter({ ...U, nz: nl + 1, ns: na, rund: true, raum: s > 0 ? 'armR' : 'armL', mal: s > 0 ? 'armR' : 'armL', t: [...Z.map((q) => (q - .288) / .3), 1], ort: (i, j) => { const w = j / (na - 1) * TAU, y = SY - Z[min(i, nl - 1)], zc = AZ + .002 * ss(.86, .8, y), c = cos(w), q = sin(w); if (i === nl) return [X(.002 + c * .002), y - .004, zc + q * .02]; const r = treffer(handF, 0, y, zc - AZ, c, 0, q, .07); return [X(c * r), y, zc + q * r]; }, feld: nm, farbe: (p) => hf(p, p[1] > 1.03 ? mix(1, .5, ss(1.02, 1.06, p[1])) : 1), gew: wh, stoff: H });
    yield; // Finger: leicht gekrümmt
    const finger = (P, R, rows, raum, kn, m) => { const n = l ? 5 : 7, nz = rows.length; b.gitter({ ...V, nz, ns: n, rund: true, raum, mal: m, ort: (i, j) => { const u = rows[i], q = min(P.length - 2, u | 0), t = u - q, A = P[q], C = P[q + 1], p = [0, 1, 2].map((e) => mix(A[e], C[e], t)), d = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], e = hypot(...d), w = j / (n - 1) * TAU, N = [d[1] / e, -d[0] / e, 0], S = [0, 0, 1], D = N.map((v) => -v), r = R(u); return [X(p[0] + D[0] * cos(w) * r * -1), p[1] + D[1] * cos(w) * r * -1, AZ + p[2] + sin(w) * r]; }, farbe: (p, i) => hf(p, i < 1 ? .8 : 1), gew: kn, stoff: H }); };
    const seg = l ? [0, 1, 2, 2.75, 3] : [-.0, .35, .82, 1, 1.18, 1.6, 2, 2.45, 2.8, 2.98];
    if (l < 2) FI.forEach(([z, len, r, kn], f) => { const P = [[.001, KNO + .006, z]]; let w = .1; len.forEach((q, i) => { const o = P[i]; P.push([o[0] - sin(w) * q, o[1] - cos(w) * (q + (i ? 0 : .006)), z * (1 - .07 * i)]); w += [.36, .26, 0][i]; }); const bk = hk + (kn === 'ix' ? 2 : 1); finger(P, (u) => r * (1 - .085 * u) * (1 + .07 * (gl(u - 1, .14) + gl(u - 2, .12))) * (u > 2.6 ? sqrt(max(.02, 1 - ((u - 2.6) / .42) ** 2)) : 1), seg, 'finger', (p) => { const e = ss(KNO + .012, KNO - .012, p[1]); return [hk, 1 - e, bk, e]; }, f === 1 && s > 0 ? 'finger' : null);
      if (f === 2 && s > 0 && !l) { const c = P[0].map((v, i) => mix(v, P[1][i], .62)); b.gitter({ ...U, nz: 5, ns: 9, rund: true, ort: (i, j) => { const w = j / 8 * TAU, q = [[.0088, .003], [.0102, .003], [.0106, 0], [.0102, -.003], [.0088, -.003]][i]; return [X(c[0] + cos(w) * q[0]), c[1] + q[1], AZ + c[2] + sin(w) * q[0]]; }, farbe: () => [.45, .42, .38, .25], gew: () => [bk, 1], stoff: [0, 1] }); } });
    finger([[-.008, .846, -.024], [-.013, .813, -.047], [-.0165, .786, -.058], [-.02, .762, -.061]], (u) => mix(.0135, .0092, u / 3) * (1 + .08 * gl(u - 1.9, .2)) * (u > 2.5 ? sqrt(max(.02, 1 - ((u - 2.5) / .52) ** 2)) : 1), l ? [0, 1, 2, 3] : [0, .5, 1, 1.4, 1.9, 2.3, 2.7, 2.98], 'finger', () => [hk, 1], null);
    yield; // Uhr links
    if (s < 0 && l < 2) { const e = .44, y0 = SY - e, ra = lies(T_ARM, e, 0), rc = lies(T_ARM, e, 1), nu = l ? 9 : 19, wu = () => [k, 1], gu = l ? 9 : 21;
      b.gitter({ ...U, nz: 4, ns: nu, rund: true, ort: (i, j) => { const w = j / (nu - 1) * TAU, q = [[.0005, .0095], [.0032, .009], [.0032, -.009], [.0005, -.0095]][i]; return [X(cos(w) * (ra + q[0])), y0 + q[1], AZ + sin(w) * (rc + q[0])]; }, farbe: () => [.035, .022, .015, .6], gew: wh });
      b.gitter({ ...V, nz: 7, ns: gu, rund: true, raum: 'uhr', mal: 'uhr', t: [0, .1, .2, .3, .36, .4, 1], ort: (i, j) => { const w = j / (gu - 1) * TAU, [r, h] = [[.018, 0], [.0198, .003], [.0198, .0075], [.0172, .0098], [.0155, .0098], [.015, .0086], [.0001, .0086]][i]; return [X(ra - .001 + h), y0 + sin(w) * r * -1, AZ + cos(w) * r]; }, um: s > 0, farbe: (p, i) => i > 4 ? [.03, .04, .055, .12] : sil, gew: wu, stoff: (i) => i > 4 ? [0, .2] : [0, 1] }); }
  }
}

// --- Turnschuhe (in der Bindehaltung) --- z entlang des Fußes
const schuhF = (x, y, z) => { let d = kap(x, y, z, 0, .042, .036, 0, .04, -.06, .038, .039); d = smin(d, ell(x, y, z, -.002, .03, -.13, .0445, .034, .068), .02); d = smin(d, kap(x, y, z, 0, .082, .004, 0, .042, -.105, .034, .029), .02); return smin(d, kap(x, y, z, 0, .055, .012, 0, .078, .01, .037, .034), .015); };
function* schuhe(b, L) {
  const l = b.lod, W = farbe(L.feet.c), G = farbe('#a9a7a0'), S = farbe('#e8e4da'), ns = l > 1 ? 7 : l ? 13 : 25, nf = normale(schuhF, 1.2e-3), A = -.128, E = .034;
  // Ursprung wandert auf der Mittellinie, Winkel w: 0 Spitze, π Ferse
  const bahn = (j) => { const w = j / (ns - 1) * TAU, c = cos(w), k = .5 - .5 * Math.sign(c) * Math.pow(abs(c), .7); return [w, mix(A, E, k)]; };
  for (const s of [1, -1]) {
    const X = (x) => s * (HX + .004) + x * s, kn = s > 0 ? B.ftR : B.ftL, zh = s > 0 ? B.toR : B.toL, gew = (p) => { const u = ss(-.075, -.125, p[2]); return [kn, 1 - u, zh, u]; }, strahl = (j, y, t) => { const [w, z] = bahn(j), sx = sin(w), cz = -cos(w), r = treffer(schuhF, 0, y, z, sx, t, cz, .13 / sqrt(1 + t * t)); return [sx * r, y + t * r, z + cz * r]; };
    const Z = l ? [[.024, 0], [.045, 0], [.05, .7], [.05, 3]] : [[.02, 0], [.03, 0], [.04, 0], [.05, 0], [.05, .3], [.05, .65], [.05, 1.15], [.05, 2], [.05, 4.5]];
    b.gitter({ nz: Z.length, ns, rund: true, roh: true, um: s < 0, raum: 'schuh', spiegel: s < 0, mal: s > 0 ? 'schuh' : null, ort: (i, j) => { const p = strahl(j, ...Z[i]); return [X(p[0]), p[1], p[2]]; }, feld: (p) => { const n = nf([(p[0] - s * (HX + .004)) * s, p[1], p[2]]); return [n[0] * s, n[1], n[2]]; }, farbe: (p) => { const z = p[2], y = p[1], u = z < -.135 && y < .052 + (z + .2) * .1 ? G : W; return [...mal3(u, mix(.62, 1, ss(.018, .036, y))), .8]; }, gew });
    yield; // Sohle
    const Q = l ? [[.02, 0, -.004], [.012, 0, .0], [0, .004, .005], [0, .026, .004], [.004, .029, -.004]] : [[.6, 0, 0], [.004, 0, .001], [0, .003, .0045], [0, .012, .006], [0, .021, .0055], [0, .027, .004], [0, .0285, -.004]];
    b.gitter({ nz: Q.length, ns, rund: true, roh: true, um: s < 0, raum: 'sohle', mal: s > 0 ? 'sohle' : null, ort: (i, j) => { const p = strahl(j, .022, 0), [, z] = bahn(j), [f, y, o] = Q[i], x = p[0], dz = p[2] - z, r = hypot(x, dz) || 1, k = f > .5 ? .02 : (r + o) / r, spitze = y < .02 ? .008 * ss(-.15, -.2, p[2]) * (1 - y / .02) : 0; return [X(x * k), y + spitze, z + dz * k]; }, farbe: (p, i) => i < (l ? 1 : 2) ? [.05, .045, .04, .9] : [...S, .75], gew });
    yield; // Zunge, Schnürsenkel
    const oben = (x, z) => { let y = .15; for (let k = 0; k < 14; k++) y -= schuhF(x, y, z) * .85; return y; }; b.gitter({ nz: 6, ns: 3, roh: true, um: s < 0, ort: (i, j) => { const z = mix(-.132, -.004, i / 5), x = (j - 1) * .0135; return [X(x), oben(x, z) + .0007 - .0011 * abs(j - 1), z]; }, farbe: (p, i) => [...mal3(W, i ? .8 : .95), .9], gew });
    if (!l) { const band = (P, r, n) => b.gitter({ nz: P.length, ns: 4, rund: true, roh: true, ort: (i, j) => { const p = P[i], w = j / 3 * TAU, q = P[min(P.length - 1, i + 1)], o = P[max(0, i - 1)], dx = q[0] - o[0], dz = q[2] - o[2], e = hypot(dx, dz) || 1; return [X(p[0] - dz / e * cos(w) * r), p[1] + sin(w) * r * .7 + r * .3, p[2] + dx / e * cos(w) * r]; }, um: s > 0, farbe: () => [.72, .69, .63, .95], gew });
      for (let i = 0; i < 5; i++) { const z = -.042 - i * .0145, w = .021 - i * .0012; band([-1, -.5, 0, .5, 1].map((u) => [u * w, oben(u * w, z + abs(u) * .004) + .0012, z + abs(u) * .004]), .0032); }
      for (const m of [1, -1]) band([[0, 0], [.012, .006], [.026, .004], [.03, -.006], [.02, -.012], [.004, -.004]].map(([x, z]) => [m * x, oben(m * x, -.034 + z) + .005, -.034 + z]), .0024); }
  }
}

/** Halskette auf dem Shirt, daran eine Münze */
function kette(b) {
  if (b.lod) return; const n = 38, P = [], f = (x, y, z) => min(shirt(x, y, z), kopfM(x, y, z)), hier = (w, y, h) => { const sx = sin(w), cz = -cos(w), r = treffer(f, 0, y, 0, sx, 0, cz, .2) + h; return [sx * r, y, cz * r]; }; for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, a = abs(u); P.push(hier(u * 1.72, 1.306 + .164 * Math.pow(a, 1.25), .0022)); }
  b.gitter({ nz: n + 1, ns: 5, rund: true, um: true, ort: (i, j) => { const p = P[i], q = P[min(n, i + 1)], o = P[max(0, i - 1)], T = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], l = hypot(...T), N = [p[0], 0, p[2]], m = hypot(...N), S = [T[1] * N[2] - T[2] * N[1], T[2] * N[0] - T[0] * N[2], T[0] * N[1] - T[1] * N[0]].map((v) => v / l / m), w = j / 4 * TAU + (i % 2) * .785, r = i % 2 ? .0026 : .0018; return [0, 1, 2].map((k) => p[k] + (N[k] / m * cos(w) + S[k] * sin(w)) * r); }, farbe: () => [.62, .6, .56, .3], gew: () => [B.chest, 1], stoff: [0, 1] });
  const c = hier(0, 1.292, .003); b.gitter({ nz: 4, ns: 13, rund: true, ort: (i, j) => { const w = j / 12 * TAU, [r, h] = [[.0125, -.002], [.0125, .001], [.0098, .0018], [.0001, .0012]][i]; return [c[0] + cos(w) * r, c[1] + sin(w) * r, c[2] - h]; }, farbe: (p, i) => i > 1 ? [.4, .37, .3, .35] : [.66, .62, .52, .25], gew: () => [B.chest, 1], stoff: [0, 1] });
}

/** Hüte und Beiwerk der übrigen Figuren (people-build.js), auf diesen Kopf und diese Jacke umgerechnet */
function fremdes(b, L, D) {
  if (!L.hat && !L.items?.length) return; const g = new Geo(b.lod), S = Array.from({ length: 15 }, (_, i) => { const h = .88 + i * .042, q = (k) => lies(T_JACKE, h, k) + .006; return { h, x: q(0) + .012 * ss(1.2, 1.35, h), f: q(1), b: q(2) }; }), wr = (x, y) => WR(y), c = (h, s, m = 0) => C(h, m), o = { b: g, L, D: { ...D, hs: 1, fat: 0 }, hs: 1, H: headRings(1), y_: (h) => HC + h, T: S, S, col: c, hair: C(L.hair.c, .1), skin: C(L.skin, .12), top: C(L.top.c), F: (q, off, f, x) => g.strip(S, q, off, f, { w: wr, ...x }), dot() {} };
  hat(o); for (let i = 0; i < g.p.length; i += 3) { g.p[i] *= .7; g.p[i + 1] = YE + (g.p[i + 1] - HC + .004) * .8; g.p[i + 2] = .008 + g.p[i + 2] * .8; } for (const i of L.items ?? []) ITEM[i.k]?.(o, i);
  const k = b.p.length / 3; for (let i = 0; i < g.p.length / 3; i++) { for (let e = 0; e < 3; e++) { b.p.push(g.p[i * 3 + e]); b.n.push(g.n[i * 3 + e]); } for (let e = 0; e < 4; e++) { const v = g.c[i * 4 + e]; b.c.push(e < 3 ? v * v : .24 + .68 * v); b.j.push(g.si[i * 4 + e]); b.g.push(g.sw[i * 4 + e]); } b.u.push((TX - 6) / TX, (TX - 6) / TX); b.m.push(0, 0, 0); } for (const i of g.i) b.i.push(k + i);
}

/** Material: dasselbe wie bei allen Figuren (material aus people.js), dazu die eine Textur, Metall und weicher Hautschatten */
let M = null, T = null;
export { stoff as stoffe };
/** es gibt eine dritte, ganz grobe Fassung für die Ferne */
export const WEIT = true;
export function stoff(material) {
  if (M) return M;
  M = material(function heldB(s) {
    s.uniforms.hNaht = { value: new THREE.Color('#b98d5a') }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 stoff; varying vec3 vStoff;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vStoff = stoff.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vStoff; uniform vec3 hNaht;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor *= 1. - .3 * vStoff.z; material.specularF90 *= 1. - .7 * vStoff.z;')
      .replace('#include <color_fragment>', 'vec4 hT = texture2D( normalMap, vNormalMapUv ); float hD = hT.b * 2.; diffuseColor.rgb = mix( vColor.rgb * hD * hD, hNaht, smoothstep( .83, .95, hT.b ) );')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( hT.a * 2. * vColor.a, .04, 1. );').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vStoff.y;')
      .replace('#include <normal_fragment_maps>', 'vec3 hN = vec3( hT.xy * 2. - 1., 0. ); hN.z = sqrt( max( .05, 1. - dot( hN.xy, hN.xy ) ) ); normal = normalize( tbn * hN ); { vec3 hV = normalize( vViewPosition ); float hd = dot( normal, hV ); if ( hd < 0. ) normal -= 2. * hd * hV; } /* bei hoch erhobenem Arm kippen die Normalen in der Achsel */')
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = mix( vec3( dotNL ), saturate( ( dot( geometryNormal, directLight.direction ) + vec3( .05, - .005, - .02 ) ) / vec3( 1.05, .995, .98 ) ), vStoff.x ) * directLight.color;'));
  });
  if (!T) { T = new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1); T.needsUpdate = true; } M.normalMap = T; return M;
}
/** Textur einmal malen, im Worker; bis dahin gelten die Eckpunktfarben. Ohne Worker nebenher in kleinen Schritten */
let malt = false;
function malen(bilder) {
  if (malt || typeof document === 'undefined') return; malt = true;
  const an = (d) => { const n = new THREE.DataTexture(d, TX, TX); n.generateMipmaps = true; n.minFilter = THREE.LinearMipmapLinearFilter; n.magFilter = THREE.LinearFilter; n.anisotropy = 4; n.needsUpdate = true; if (M) { M.normalMap = n; T.dispose(); } T = n; };
  const selbst = () => { const it = textur(bilder), los = () => { const t = performance.now(); let r; do r = it.next(); while (!r.done && performance.now() - t < 6); if (r.done) an(r.value); else setTimeout(los, 0); }; los(); };
  try { const w = new Worker(new URL('./held-feld.js', import.meta.url), { type: 'module', name: 'held' }); w.onmessage = ({ data }) => { w.terminate(); an(data); }; w.onerror = (e) => { console.warn('[held] Worker', e.message); w.terminate(); selbst(); }; w.postMessage(bilder); } catch { selbst(); }
}

/** Bauen in Häppchen; lod 0 nah, 1 mittel, 2 fern */
export function* personTeile(L, D, lod = 0, nur) {
  const b = new Netz(lod), ja = (k) => !nur || nur.includes(k); if (ja('k')) yield* kopfNetz(b, L); yield; if (ja('o')) yield* oberteil(b, L); yield; if (ja('h')) yield* hosen(b, L); yield; if (ja('a')) yield* arme(b, L); yield; if (ja('s')) yield* schuhe(b, L); yield; if (ja('o')) kette(b); fremdes(b, L, D); yield; const g = b.bauen(); if (!lod) { malen(b.bilder); if (typeof document === 'undefined') Object.assign(g.userData, { bilder: b.bilder, zahl: b.zahl }); } return g;
}
export function buildPerson(L, D, lod = 0, nur) { const it = personTeile(L, D, lod, nur); let r; while (!(r = it.next()).done); return r.value; }

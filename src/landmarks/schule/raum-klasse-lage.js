// Hilfen für Klassenzimmer: jeder Raum bekommt ein eigenes Maß von der Tafel aus. u = 0 an der Fensterseite, v = 0 an der Tafelwand; damit gilt dieselbe Sitzordnung für 7 × 4,5 m, die Eckzimmer und den Mittelbau.
//   const L = new Lage(b, R)        L.W, L.D Breite und Tiefe; L.p(u, v) -> [x, z]; L.h.tafel|hinten|licht|flur Blickrichtungen (heading); L.wand('vorn'|'hinten'|'licht'|'flur') Wände mit Fenstern und Türen
//   L.frei(u0, u1, v0, v1), L.nimm(…, luft)   Belegung am Boden; L.suche(wand, breite, tiefe, y0, y1) sucht eine freie Stelle an der Wand und merkt sie sich
//   wellenband, kachelwand, rahmenbild, girlande, tafelbild (Kreidebild, das man wechseln kann)
import * as THREE from 'three';
import { ton } from '../lib-hundert.js';
import { uv, seite, bild } from './bilder.js';
import { stoff } from './stoffe.js';
import { NISCHE } from './plan.js';

const { abs, min, max, sin, cos, atan2, hypot, round } = Math;
const SEITE = { x0: [1, 0], x1: [-1, 0], z0: [0, 1], z1: [0, -1] }, GEGEN = { x0: 'x1', x1: 'x0', z0: 'z1', z1: 'z0' };
const drinPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

export class Lage {
  constructor(b, R) {
    this.b = b; this.R = R; this.boden = []; this.waende = {}; const langs = (k) => k[0] === 'x' ? 'z' : 'x';
    const loecher = (k) => { const a = langs(k), lo = R[a + '0'], hi = R[a + '1'], o = (R.fenster ?? []).filter((f) => f.seite === k && f.a1 > lo && f.a0 < hi && !(R.umriss && a === 'z' && (f.a0 > hi || f.a1 < lo))).map((f) => ({ a0: max(lo, f.a0), a1: min(hi, f.a1), y0: f.y0, y1: f.y1, art: 'fenster' })), k0 = R[k]; for (const t of R.tueren) if (abs(t[k[0]] - k0) < .3) o.push({ a0: t[a] - t.b / 2 - .12, a1: t[a] + t.b / 2 + .12, y0: R.y, y1: R.y + t.h + .12, art: 'tuer' }); if (R.baum && k[0] === 'z' && abs(R.baum.z - k0) < 1) o.push({ a0: R.baum.x - R.baum.b / 2 - .28, a1: R.baum.x + R.baum.b / 2 + .28, y0: R.y, y1: R.y + R.h, art: 'baum' }); return o; };
    const grenzen = (k) => { const a = langs(k); let lo = R[a + '0'], hi = R[a + '1']; if (R.umriss) { const c = R[k], q = R.umriss.filter((p) => abs(p[a === 'z' ? 0 : 1] - c) < .06).map((p) => p[a === 'z' ? 1 : 0]); if (q.length > 1) { lo = min(...q); hi = max(...q); } } if (R.baum && k[0] === 'x') { const s = R.baum.n > 0; if (k === 'x0' ? R.baum.x - R.baum.b / 2 - .28 < R.x0 + .5 : R.baum.x + R.baum.b / 2 + .28 > R.x1 - .5) { if (s) hi -= NISCHE + .1; else lo += NISCHE + .1; } } return [lo, hi]; };
    // Tafelwand: die vorgesehene, wenn dort genug Platz zwischen den Fenstern ist, sonst die gegenüber
    const luecke = (k) => { const [lo, hi] = grenzen(k), o = loecher(k).sort((p, q) => p.a0 - q.a0); let best = [lo, lo], x = lo; for (const q of [...o, { a0: hi, a1: hi }]) { if (q.a0 - x > best[1] - best[0]) best = [x, q.a0]; x = max(x, q.a1); } return best; };
    let vorn = R.vorn, g = luecke(vorn); if (g[1] - g[0] < 3) for (const k of [GEGEN[vorn], ...['x0', 'x1', 'z0', 'z1'].filter((q) => q !== vorn && q !== GEGEN[vorn])]) { const q = luecke(k); if (q[1] - q[0] >= 3) { vorn = k; g = q; break; } }
    const N = SEITE[vorn], licht = R.licht[0] !== vorn[0] ? R.licht : vorn[0] === 'x' ? 'z1' : 'x0', U = SEITE[licht], x0 = vorn[0] === 'x' ? R[vorn] : R[licht], z0 = vorn[0] === 'z' ? R[vorn] : R[licht];
    this.W = vorn[0] === 'x' ? R.z1 - R.z0 : R.x1 - R.x0; this.D = vorn[0] === 'x' ? R.x1 - R.x0 : R.z1 - R.z0; this.N = N; this.U = U; this.o = [x0, z0]; const hd = (x, z) => atan2(-x, -z); this.h = { tafel: hd(-N[0], -N[1]), hinten: hd(N[0], N[1]), licht: hd(-U[0], -U[1]), flur: hd(U[0], U[1]) };
    const name = { [vorn]: 'vorn', [GEGEN[vorn]]: 'hinten', [licht]: 'licht', [GEGEN[licht]]: 'flur' };
    for (const k of ['x0', 'x1', 'z0', 'z1']) { const n = SEITE[k], ax = langs(k), [lo, hi] = grenzen(k), W = { k, name: name[k], n, rot: hd(...n), ry: atan2(n[0], n[1]), lo, hi, ax, c: R[k], zu: loecher(k), t: (u) => ax === (vorn[0] === 'x' ? 'z' : 'x') ? this.p(u, 0)[ax === 'x' ? 0 : 1] : this.p(0, u)[ax === 'x' ? 0 : 1], P: (a, d = 0) => ax === 'z' ? [R[k] + n[0] * d, a] : [a, R[k] + n[1] * d] }; this.waende[name[k]] = W; }
    this.vorn = g; for (const t of R.tueren) { const [u, v] = this.l(t.x, t.z), n = this.l2(-t.n[0], -t.n[1]), q = t.b / 2 + .2; this.nimm(...(abs(n[0]) > .5 ? [min(u, u + n[0] * 1.3), max(u, u + n[0] * 1.3), v - q, v + q] : [u - q, u + q, min(v, v + n[1] * 1.3), max(v, v + n[1] * 1.3)])); }
    if (R.baum) { const B = R.baum, h = B.b / 2 + .5, A = this.l(B.x - h, B.z), C = this.l(B.x + h, B.z - B.n * 3); this.nimm(min(A[0], C[0]), max(A[0], C[0]), min(A[1], C[1]), max(A[1], C[1])); }
  }
  p(u, v) { return [this.o[0] + this.U[0] * u + this.N[0] * v, this.o[1] + this.U[1] * u + this.N[1] * v]; }
  l(x, z) { const a = x - this.o[0], c = z - this.o[1]; return [a * this.U[0] + c * this.U[1], a * this.N[0] + c * this.N[1]]; }
  l2(x, z) { return [x * this.U[0] + z * this.U[1], x * this.N[0] + z * this.N[1]]; }
  wand(n) { return this.waende[n]; }
  nimm(u0, u1, v0, v1, luft = 0) { this.boden.push([u0 - luft, u1 + luft, v0 - luft, v1 + luft]); }
  frei(u0, u1, v0, v1) {
    if (u0 < -.02 || v0 < -.02 || u1 > this.W + .02 || v1 > this.D + .02) return false; if (this.R.umriss) for (const [u, v] of [[u0 + .03, v0 + .03], [u1 - .03, v0 + .03], [u0 + .03, v1 - .03], [u1 - .03, v1 - .03]]) if (!drinPoly(this.R.umriss, ...this.p(u, v))) return false;
    return !this.boden.some((q) => u0 < q[1] - .01 && u1 > q[0] + .01 && v0 < q[3] - .01 && v1 > q[2] + .01);
  }
  /** Bodenrechteck vor einer Wand */
  vor(w, a, b, d) { const A = this.l(...w.P(a)), C = this.l(...w.P(a + b, d)); return [min(A[0], C[0]), max(A[0], C[0]), min(A[1], C[1]), max(A[1], C[1])]; }
  wandfrei(w, a0, a1, y0, y1) { return a0 >= w.lo - .001 && a1 <= w.hi + .001 && !w.zu.some((q) => a0 < q.a1 && a1 > q.a0 && y1 > (q.art === 'fenster' && y0 < q.y0 ? this.R.y : q.y0) - .02 && y0 < q.y1 + .02); }
  /** freie Stelle: Mitte entlang der Wand oder null. o: wo 0..1 Wunschlage, luft Abstand zum Nachbarn, vorlauf freier Gang davor */
  suche(name, breite, tief, y0, y1, o = {}) {
    const w = typeof name === 'string' ? this.waende[name] : name, R = this.R, l = o.luft ?? .06, L = w.hi - w.lo - breite - .1; if (L < 0) return null; const n = max(1, round(L / .12)), s = o.wo ?? this.b.r(); let best = null, bd = 9;
    for (let i = 0; i <= n; i++) { const t = i / n, a = w.lo + .05 + L * t; if (abs(t - s) >= bd || !this.wandfrei(w, a - l, a + breite + l, R.y + y0, R.y + y1) && !(a - l < w.lo && this.wandfrei(w, w.lo, a + breite + l, R.y + y0, R.y + y1)) && !(a + breite + l > w.hi && this.wandfrei(w, a - l, w.hi, R.y + y0, R.y + y1))) continue; if (tief && y0 < 1 && !this.frei(...this.vor(w, a, breite, tief))) continue; best = a; bd = abs(t - s); }
    if (best == null) return null; w.zu.push({ a0: best, a1: best + breite, y0: R.y + y0, y1: R.y + y1, art: 'ding' }); if (tief && y0 < 1) this.nimm(...this.vor(w, best, breite, tief), .02); const [x, z] = w.P(best + breite / 2); return { x, z, rot: w.rot, ry: w.ry, w, a: best + breite / 2 };
  }
}

// ---------------------------------------------------------------- Wandmalerei
/** gemalter Streifen mit krummer Oberkante rund um das Zimmer: hoehe(a, i) über dem Boden; an Türen unterbrochen, unter Fenstern niedriger */
export function* wellenband(b, L, waende, farbe, hoehe, o = {}) {
  const R = L.R, k = o.k ?? 'wand', ab = o.ab ?? .006; let i = 0; for (const n of waende) { const w = L.wand(n), H = (a) => { let h = hoehe(a, w) + R.y; for (const q of w.zu) if (q.art === 'fenster' && a > q.a0 - .16 && a < q.a1 + .16) h = min(h, q.y0 - .05); return h; }, st = [w.lo + .012, w.hi - .012]; for (const q of w.zu) if (q.art === 'tuer' || q.art === 'baum') st.push(q.a0, q.a1); for (let a = Math.ceil(w.lo / .3) * .3 + .02; a < w.hi; a += .3) st.push(a); st.sort((p, q) => p - q);
    for (let j = 1; j < st.length; j++) { const a = st[j - 1], c = st[j], m = (a + c) / 2; if (c - a < .01 || w.zu.some((q) => (q.art === 'tuer' || q.art === 'baum') && m > q.a0 && m < q.a1)) continue; const u = (o.unten ? o.unten(a) : .1) + R.y, v = (o.unten ? o.unten(c) : .1) + R.y; if (H(a) - u < .02 || H(c) - v < .02) continue; const P = (s, y) => { const [x, z] = w.P(s, ab); return [x, y, z]; }, re = w.n[0] ? w.n[0] < 0 : w.n[1] > 0; re ? b.quad(k, P(a, u), P(c, v), P(c, H(c)), P(a, H(a)), farbe) : b.quad(k, P(c, v), P(a, u), P(a, H(a)), P(c, H(c)), farbe); if (++i % 40 === 0) yield; } }
}
/** ganze Wand mit einem kachelbaren Bild, Türen und Fenster ausgespart */
export function* kachelwand(b, L, name, bildname, kw, kh, hell = '#ffffff') {
  const R = L.R, w = L.wand(name), u = uv(bildname), A = w.lo + .004, E = w.hi - .004, Y0 = R.y + .1, Y1 = R.y + R.h - .004, re = w.n[0] ? w.n[0] < 0 : w.n[1] > 0, zu = w.zu.filter((q) => q.art !== 'ding'), as = [A, E], ys = [Y0, Y1]; for (const q of zu) { as.push(q.a0, q.a1); ys.push(q.y0, q.y1); } for (let a = A; a < E; a += kw) as.push(a); for (let y = Y0; y < Y1; y += kh) ys.push(y); const S = (l, a, e) => [...new Set(l.filter((v) => v >= a - 1e-6 && v <= e + 1e-6).map((v) => round(v * 1e4) / 1e4))].sort((p, q) => p - q), X = S(as, A, E), Y = S(ys, Y0, Y1); let n = 0;
  for (let i = 1; i < X.length; i++) for (let j = 1; j < Y.length; j++) { const a0 = X[i - 1], a1 = X[i], y0 = Y[j - 1], y1 = Y[j], m = (a0 + a1) / 2, h = (y0 + y1) / 2; if (a1 - a0 < .004 || y1 - y0 < .004 || zu.some((q) => m > q.a0 && m < q.a1 && h > q.y0 && h < q.y1)) continue;
    const U = (a, mitte) => { const t = (mitte - A) / kw, g = Math.floor(t); return u[0] + (u[2] - u[0]) * min(1, max(0, (a - A) / kw - g)); }, V = (y) => u[1] + (u[3] - u[1]) * min(1, max(0, (y - Y0) / kh - Math.floor((h - Y0) / kh))), P = (a, y) => { const [x, z] = w.P(a, .007); return [x, y, z]; };
    re ? b.quad('tafel', P(a0, y0), P(a1, y0), P(a1, y1), P(a0, y1), hell, [U(a0, m), V(y0), U(a1, m), V(y1)]) : b.quad('tafel', P(a1, y0), P(a0, y0), P(a0, y1), P(a1, y1), hell, [U(a1, m), V(y0), U(a0, m), V(y1)]); if (++n % 40 === 0) yield; }
}
/** Bild an einer freien Stelle aufhängen; false, wenn kein Platz ist */
export function aufhaengen(L, wand, name, breite, y, o = {}) { const h = o.h ?? breite / seite(name), R = L.R, q = L.suche(wand, breite + .06, 0, y - h / 2 - .03, y + h / 2 + .03, o); if (!q) return false; bild(L.b, name, q.x, R.y + y, q.z, q.ry, breite, h, { kipp: o.kipp ?? (L.b.r() - .5) * .05, ...(o.rahmen ? { rahmen: o.rahmen } : {}), ab: .022, tief: .02 }); return q; }
/** Leine mit Wimpeln oder Blättern von A nach B (Punkte im Hausystem), hängt durch */
export function girlande(b, A, B, stueck, n, durch = .22) {
  const P = (t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - durch * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t], l = hypot(B[0] - A[0], B[2] - A[2]), e = [(B[0] - A[0]) / l, 0, (B[2] - A[2]) / l]; for (let i = 0; i < 6; i++) b.stab('lack', P(i / 6), P((i + 1) / 6), .004, '#e8e2d2', 3); for (let i = 0; i < n; i++) stueck(P((i + .5) / n), e, i);
}
export const wimpel = (b, farben, w = .2, h = .26) => (p, e, i) => { const c = farben[i % farben.length], A = [p[0] - e[0] * w / 2, p[1], p[2] - e[2] * w / 2], C = [p[0] + e[0] * w / 2, p[1], p[2] + e[2] * w / 2], S = [p[0], p[1] - h, p[2]]; b.tri('wand', A, S, C, c); b.tri('wand', C, S, A, ton(c, .85)); };

// ---------------------------------------------------------------- Kreidebild
/** Bild auf der Tafel als eigenes Netz: weiter() wischt zum nächsten. q = Mitte { x, y, z, ry } der Tafelfläche */
export function tafelbild(b, q, w, h, namen) {
  const c = cos(q.ry), s = sin(q.ry), G = new THREE.BufferGeometry(), pos = new Float32Array(24), auv = new Float32Array(16), P = (a, e) => [q.x + c * a, q.y + e, q.z - s * a], nor = [], col = [], licht = [], idx = []; let von = 0, nach = 0, t = 1;
  const setz = (k) => { const m = -w / 2 + w * k, A = uv(namen[nach]), B = uv(namen[von]), mu = (U) => U[0] + (U[2] - U[0]) * k, L = [[-w / 2, m, A[0], mu(A), A], [m, w / 2, mu(B), B[2], B]]; let i = 0; for (const [a, e, u0, u1, U] of L) for (const [x, y, u, v] of [[a, -h / 2, u0, U[1]], [e, -h / 2, u1, U[1]], [e, h / 2, u1, U[3]], [a, h / 2, u0, U[3]]]) { pos[i * 3] = q.x + c * x; pos[i * 3 + 1] = q.y + y; pos[i * 3 + 2] = q.z - s * x; auv[i * 2] = u; auv[i * 2 + 1] = v; i++; } };
  for (let i = 0; i < 2; i++) { for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { nor.push(s, 0, c); col.push(1, 1, 1); const l = b.licht(P(a * w / 2, e * h / 2), [s, 0, c]); licht.push(l[0], l[1], 0, 0); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  setz(1); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.BufferAttribute(auv, 2)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.setAttribute('aL', new THREE.Float32BufferAttribute(licht, 4)); G.setIndex(idx); const m = new THREE.Mesh(G, stoff('tafel')); m.name = 'kreide'; b.extra.push(m);
  return { get name() { return namen[nach]; }, weiter() { if (t < 1) return false; von = nach; nach = (nach + 1) % namen.length; t = 0; return true; }, update(dt) { if (t >= 1) return; t = min(1, t + dt * 1.5); setz(t); G.attributes.position.needsUpdate = G.attributes.uv.needsUpdate = true; } };
}

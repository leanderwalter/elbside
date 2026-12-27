// Hilfen für Klassenzimmer: jeder Raum bekommt ein eigenes Maß von der Tafel aus. u = 0 an der Fensterseite, v = 0 an der Tafelwand; damit gilt dieselbe Sitzordnung für 7 × 4,5 m, die Eckzimmer und den Mittelbau.
//   const L = new Lage(b, R)        L.W, L.D Breite und Tiefe; L.p(u, v) -> [x, z]; L.h.tafel|hinten|licht|flur Blickrichtungen (heading); L.wand('vorn'|'hinten'|'licht'|'flur') Wände mit Fenstern und Türen
//   L.frei(u0, u1, v0, v1), L.nimm(…, luft)   Belegung am Boden; L.suche(wand, breite, tiefe, y0, y1) sucht eine freie Stelle an der Wand und merkt sie sich
//   sockel, kachelwand, dose (Schalter, Steckdosen), aufhaengen, bilderreihe, tafelbild (Kreidebild, das man wechseln kann)
import * as THREE from 'three';
import { uv, seite, bild } from './bilder.js';
import { stoff } from './stoffe.js';
import { NISCHE } from './plan.js';

const { abs, min, max, sin, cos, atan2, round } = Math;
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
    this.weg = R.tueren.map((t) => { const [u, v] = this.l(t.x, t.z), n = this.l2(-t.n[0], -t.n[1]), q = t.b / 2 + .1, e = 2.35; return abs(n[0]) > .5 ? [min(u, u + n[0] * e), max(u, u + n[0] * e), v - q, v + q] : [u - q, u + q, min(v, v + n[1] * e), max(v, v + n[1] * e)]; }); // Weg von der Tür ins Zimmer: hier steht kein Schülertisch
    if (R.baum) { const B = R.baum, h = B.b / 2 + .5, A = this.l(B.x - h, B.z), C = this.l(B.x + h, B.z - B.n * 3); this.nimm(min(A[0], C[0]), max(A[0], C[0]), min(A[1], C[1]), max(A[1], C[1])); }
  }
  p(u, v) { return [this.o[0] + this.U[0] * u + this.N[0] * v, this.o[1] + this.U[1] * u + this.N[1] * v]; }
  l(x, z) { const a = x - this.o[0], c = z - this.o[1]; return [a * this.U[0] + c * this.U[1], a * this.N[0] + c * this.N[1]]; }
  l2(x, z) { return [x * this.U[0] + z * this.U[1], x * this.N[0] + z * this.N[1]]; }
  wand(n) { return this.waende[n]; }
  nimm(u0, u1, v0, v1, luft = 0) { this.boden.push([u0 - luft, u1 + luft, v0 - luft, v1 + luft]); }
  /** ohneTische: nur gegen Tür, Pult und Baum prüfen, nicht gegen andere Tischreihen */
  frei(u0, u1, v0, v1, ohneTische) {
    if (u0 < -.02 || v0 < -.02 || u1 > this.W + .02 || v1 > this.D + .02) return false; if (this.R.umriss) for (const [u, v] of [[u0 + .03, v0 + .03], [u1 - .03, v0 + .03], [u0 + .03, v1 - .03], [u1 - .03, v1 - .03]]) if (!drinPoly(this.R.umriss, ...this.p(u, v))) return false;
    if (ohneTische && this.weg.some((q) => u0 < q[1] - .01 && u1 > q[0] + .01 && v0 < q[3] - .01 && v1 > q[2] + .01)) return false;
    return !this.boden.some((q) => !(ohneTische && q.tisch) && u0 < q[1] - .01 && u1 > q[0] + .01 && v0 < q[3] - .01 && v1 > q[2] + .01);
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

// ---------------------------------------------------------------- Wände
/** Sockelanstrich mit gerader Kante: matte Farbe bis Höhe h, darüber ein schmaler Streifen, unten Schuhspuren. Türen und Baumnische bleiben frei, unter Fenstern endet er an der Bank */
export function* sockel(b, L, waende, farbe, streifen, h = 1.2) {
  const R = L.R, ab = .006, y0 = R.y + .1; let i = 0; for (const n of waende) { const w = L.wand(n), st = [w.lo + .012, w.hi - .012], re = w.n[0] ? w.n[0] < 0 : w.n[1] > 0; for (const q of w.zu) if (q.art !== 'ding') st.push(q.a0, q.a1); st.sort((p, q) => p - q);
    const P = (a, y, t) => { const [x, z] = w.P(a, t); return [x, y, z]; }, Q = (a, c, u, v, f, t = ab) => re ? b.quad('wand', P(a, u, t), P(c, u, t), P(c, v, t), P(a, v, t), f) : b.quad('wand', P(c, u, t), P(a, u, t), P(a, v, t), P(c, v, t), f);
    for (let j = 1; j < st.length; j++) { const a = max(st[j - 1], w.lo), c = min(st[j], w.hi), m = (a + c) / 2; if (c - a < .02 || w.zu.some((q) => (q.art === 'tuer' || q.art === 'baum') && m > q.a0 && m < q.a1)) continue; let o = R.y + h; for (const q of w.zu) if (q.art === 'fenster' && m > q.a0 && m < q.a1) o = min(o, q.y0 - .06); if (o - y0 < .1) continue;
      Q(a, c, y0, o, farbe); if (o > R.y + h - .01) Q(a, c, o, o + .035, streifen, ab + .001); if (b.T.has('schatten')) schmutz(b, P(a, y0, ab + .004), P(c, y0, ab + .004), P(c, y0 + .42, ab + .004), P(a, y0 + .42, ab + .004), re); if (++i % 12 === 0) yield; } }
}
/** Abrieb: Verlauf im Stoff der Bodenschatten, unten dunkel, oben nichts */
function schmutz(b, A, B, C, D, re) { const t = b.t('schatten'), n = t.p.length / 3, u = .74; for (const [q, v] of [[A, u], [B, u], [C, 1], [D, 1]]) { t.p.push(...q); t.n.push(0, 1, 0); t.c.push(v, v * .995, v * .98); t.u.push(0, 0); } t.i.push(...(re ? [n, n + 1, n + 2, n, n + 2, n + 3] : [n, n + 2, n + 1, n, n + 3, n + 2])); }
/** kleines Gerät flach an der Wand: Mitte (a, h), Breite, Höhe, Tiefe */
export const dose = (b, L, w, a, h, bw, bh, t, f = '#f1f0eb', k = 'lack') => { const [x, z] = w.P(a, t / 2); b.box(k, x, L.R.y + h - bh / 2, z, w.ax === 'x' ? bw : t, bh, w.ax === 'x' ? t : bw, f, { unten: true }); };
/** ganze Wand mit einem kachelbaren Bild, Türen und Fenster ausgespart */
export function* kachelwand(b, L, name, bildname, kw, kh, hell = '#ffffff') {
  const R = L.R, w = L.wand(name), u = uv(bildname), A = w.lo + .004, E = w.hi - .004, Y0 = R.y + .1, Y1 = R.y + R.h - .004, re = w.n[0] ? w.n[0] < 0 : w.n[1] > 0, zu = w.zu.filter((q) => q.art !== 'ding'), as = [A, E], ys = [Y0, Y1]; for (const q of zu) { as.push(q.a0, q.a1); ys.push(q.y0, q.y1); } for (let a = A; a < E; a += kw) as.push(a); for (let y = Y0; y < Y1; y += kh) ys.push(y); const S = (l, a, e) => [...new Set(l.filter((v) => v >= a - 1e-6 && v <= e + 1e-6).map((v) => round(v * 1e4) / 1e4))].sort((p, q) => p - q), X = S(as, A, E), Y = S(ys, Y0, Y1); let n = 0;
  for (let i = 1; i < X.length; i++) for (let j = 1; j < Y.length; j++) { const a0 = X[i - 1], a1 = X[i], y0 = Y[j - 1], y1 = Y[j], m = (a0 + a1) / 2, h = (y0 + y1) / 2; if (a1 - a0 < .004 || y1 - y0 < .004 || zu.some((q) => m > q.a0 && m < q.a1 && h > q.y0 && h < q.y1)) continue;
    const U = (a, mitte) => { const t = (mitte - A) / kw, g = Math.floor(t); return u[0] + (u[2] - u[0]) * min(1, max(0, (a - A) / kw - g)); }, V = (y) => u[1] + (u[3] - u[1]) * min(1, max(0, (y - Y0) / kh - Math.floor((h - Y0) / kh))), P = (a, y) => { const [x, z] = w.P(a, .007); return [x, y, z]; };
    re ? b.quad('tafel', P(a0, y0), P(a1, y0), P(a1, y1), P(a0, y1), hell, [U(a0, m), V(y0), U(a1, m), V(y1)]) : b.quad('tafel', P(a1, y0), P(a0, y0), P(a0, y1), P(a1, y1), hell, [U(a1, m), V(y0), U(a0, m), V(y1)]); if (++n % 40 === 0) yield; }
}
/** Bild an einer freien Stelle aufhängen; false, wenn kein Platz ist */
export function aufhaengen(L, wand, name, breite, y, o = {}) { const h = o.h ?? breite / seite(name), R = L.R, q = L.suche(wand, breite + .06, 0, y - h / 2 - .03, y + h / 2 + .03, o); if (!q) return false; bild(L.b, name, q.x, R.y + y, q.z, q.ry, breite, h, { kipp: o.kipp ?? (L.b.r() - .5) * .025, ...(o.rahmen ? { rahmen: o.rahmen } : {}), ab: .022, tief: .02 }); return q; }
/** mehrere gleich große Bilder in einer Reihe, alle auf einer Höhe; hängt so viele auf, wie an die Wand passen, und gibt die Anzahl zurück */
export function bilderreihe(L, wand, namen, breite, y, o = {}) { const lw = .13, h = breite / min(...namen.map(seite)); for (let n = namen.length; n > 0; n--) { const g = n * breite + (n - 1) * lw, q = L.suche(wand, g + .1, 0, y - h / 2 - .04, y + h / 2 + .04, o); if (!q) continue; for (let i = 0; i < n; i++) { const [x, z] = q.w.P(q.a - g / 2 + breite / 2 + i * (breite + lw)), s = seite(namen[i]); bild(L.b, namen[i], x, L.R.y + y, z, q.ry, breite, breite / s, { rahmen: o.rahmen ?? '#1a1b1d', rb: .018, tief: .016 }); } return n; } return 0; }

// ---------------------------------------------------------------- Kreidebild
/** Bild auf der Tafel als eigenes Netz: weiter() wischt zum nächsten. q = Mitte { x, y, z, ry } der Tafelfläche */
export function tafelbild(b, q, w, h, namen) {
  const c = cos(q.ry), s = sin(q.ry), G = new THREE.BufferGeometry(), pos = new Float32Array(24), auv = new Float32Array(16), P = (a, e) => [q.x + c * a, q.y + e, q.z - s * a], nor = [], col = [], licht = [], idx = []; let von = 0, nach = 0, t = 1;
  const setz = (k) => { const m = -w / 2 + w * k, A = uv(namen[nach]), B = uv(namen[von]), mu = (U) => U[0] + (U[2] - U[0]) * k, L = [[-w / 2, m, A[0], mu(A), A], [m, w / 2, mu(B), B[2], B]]; let i = 0; for (const [a, e, u0, u1, U] of L) for (const [x, y, u, v] of [[a, -h / 2, u0, U[1]], [e, -h / 2, u1, U[1]], [e, h / 2, u1, U[3]], [a, h / 2, u0, U[3]]]) { pos[i * 3] = q.x + c * x; pos[i * 3 + 1] = q.y + y; pos[i * 3 + 2] = q.z - s * x; auv[i * 2] = u; auv[i * 2 + 1] = v; i++; } };
  for (let i = 0; i < 2; i++) { for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { nor.push(s, 0, c); col.push(1, 1, 1); const l = b.licht(P(a * w / 2, e * h / 2), [s, 0, c]); licht.push(l[0], l[1], 0, 0); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  setz(1); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.BufferAttribute(auv, 2)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.setAttribute('aL', new THREE.Float32BufferAttribute(licht, 4)); G.setIndex(idx); const m = new THREE.Mesh(G, stoff('tafel')); m.name = 'kreide'; b.extra.push(m);
  return { get name() { return namen[nach]; }, weiter() { if (t < 1) return false; von = nach; nach = (nach + 1) % namen.length; t = 0; return true; }, update(dt) { if (t >= 1) return; t = min(1, t + dt * 1.5); setz(t); G.attributes.position.needsUpdate = G.attributes.uv.needsUpdate = true; } };
}

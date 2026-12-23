// Formenbau für Tiere: weiche Rohre (Lofts) um eine Mittellinie, Kugeln, Flügel. Jede Ecke kennt zwei Knochen mit Gewicht, eine Farbe und eine Maske für die Fellfarbe.
// Blick nach -z, Füße bei y = 0, links ist -x.
import * as THREE from 'three';

const C = new THREE.Color(), farben = new Map();
/** '#rrggbb' -> [r,g,b] im linearen Farbraum */
export function rgb(h) { if (Array.isArray(h)) return h; if (!farben.has(h)) { C.set(h); farben.set(h, [C.r, C.g, C.b]); } return farben.get(h); }
export const misch = (a, b, t) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const stufe = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const rad = (r) => Array.isArray(r) ? [r[0], r[1], r[2] ?? r[1]] : [r, r, r];
/** wiederholbares Rauschen 0..1 */
export function rausch(x, y, z) { const f = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return f - Math.floor(f); }
export function weich(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = x - i, b = y - j, c = z - k, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c), l = (p, q, t) => p + (q - p) * t, r = rausch; return l(l(l(r(i, j, k), r(i + 1, j, k), u), l(r(i, j + 1, k), r(i + 1, j + 1, k), u), v), l(l(r(i, j, k + 1), r(i + 1, j, k + 1), u), l(r(i, j + 1, k + 1), r(i + 1, j + 1, k + 1), u), v), w); }

export class Bau {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.bone = []; this.idx = []; this.plan = []; }
  /**
   * Rohr entlang von Stützpunkten: {p:[x,y,z], r: zahl | [seite, oben, unten?], b: Knochen, c: Farbe, u: Bauchfarbe, m: Maske 0..1}
   * Fehlende Angaben erbt ein Punkt vom vorigen. o: {seg, sub, seite:[x,y,z], farbe(x,y,z,winkel,v,grund), beule(x,y,z) -> Faktor, bauch:[von,bis]}
   */
  rohr(k, o = {}) {
    this.plan.push([0, k, o]); const seg = o.seg ?? 10, sub = o.sub ?? 3, S = o.seite ?? [1, 0, 0]; let v = { b: 0, c: '#fff', m: 0, r: .1 };
    k = k.map((q) => { const n = { ...v, u: undefined, ...q }; n.u ??= q.c ? q.c : v.u ?? n.c; v = n; return n; });
    const n = (k.length - 1) * sub + 1, R = [];
    for (let i = 0; i < n; i++) {
      const s = Math.min(k.length - 2, i / sub | 0), t = i / sub - s, A = k[Math.max(0, s - 1)], B = k[s], D = k[s + 1], E = k[Math.min(k.length - 1, s + 2)], ra = rad(A.r), rb = rad(B.r), rc = rad(D.r), rd = rad(E.r);
      R.push({ p: [0, 1, 2].map((j) => cr(A.p[j], B.p[j], D.p[j], E.p[j], t)), r: [0, 1, 2].map((j) => Math.max(.0005, cr(ra[j], rb[j], rc[j], rd[j], t))), a: B.b, b: D.b, w: B.b === D.b ? 0 : stufe(0, 1, t), c: misch(B.c, D.c, t), u: misch(B.u, D.u, t), m: B.m + (D.m - B.m) * t });
    }
    const base = this.pos.length / 3, P = [], quer = []; let hoch = 0;
    for (let i = 0; i < n; i++) {
      const a = R[Math.max(0, i - 1)].p, b = R[Math.min(n - 1, i + 1)].p; let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t) || 1; t = t.map((q) => q / l);
      const d = S[0] * t[0] + S[1] * t[1] + S[2] * t[2]; let s = [S[0] - t[0] * d, S[1] - t[1] * d, S[2] - t[2] * d]; l = Math.hypot(...s) || 1; s = s.map((q) => q / l);
      const h = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]]; hoch += h[1]; quer.push([s, h]);
    }
    const um = hoch < -.2 ? -1 : 1, [b0, b1] = o.bauch ?? [.1, -.6];
    for (let i = 0; i < n; i++) { const { p, r, a, b, w, c, u, m } = R[i], [s, h] = quer[i];
      for (let j = 0; j < seg; j++) {
        const g = j / seg * Math.PI * 2, x = Math.cos(g), y = Math.sin(g), rr = y > 0 ? r[1] : r[2], q = [0, 1, 2].map((e) => p[e] + s[e] * x * r[0] + h[e] * um * y * rr);
        if (o.beule) { const f = o.beule(q[0], q[1], q[2], i / (n - 1)); for (let e = 0; e < 3; e++) q[e] = p[e] + (q[e] - p[e]) * f; }
        let f = misch(c, u, stufe(b0, b1, y)), M = m; if (o.farbe) { const z = o.farbe(q[0], q[1], q[2], g, i / (n - 1), f); if (z) { f = rgb(z); if (z.m != null) M = z.m; } }
        P.push(q); this.col.push(...f); this.bone.push(a, b, Math.round(w * 255), Math.round(M * 255));
      } }
    const I = [], tri = (a, b, c) => um > 0 ? I.push(a, c, b) : I.push(a, b, c);
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg, c = a + seg, d = b + seg; tri(a, b, c); tri(b, d, c); }
    for (const e of [0, n - 1]) { const z = P.length, { p, a, b, w, m, c } = R[e], f = o.farbe?.(...p, Math.PI / 2, e ? 1 : 0, c) ?? c; P.push(p); this.col.push(...rgb(f)); this.bone.push(a, b, Math.round(w * 255), Math.round((f.m ?? m) * 255)); for (let j = 0; j < seg; j++) { const u = e * seg + j, v = e * seg + (j + 1) % seg; e ? tri(u, v, z) : tri(v, u, z); } }
    return this.#zu(P, I, base);
  }
  /** Ellipsoid um p, Radien r (Zahl oder [x,y,z]) */
  kugel(p, r, o = {}) {
    this.plan.push([1, p, r, o]); const w = o.w ?? 8, h = o.h ?? 6, [a, b, c] = Array.isArray(r) ? r : [r, r, r], P = [], I = [], base = this.pos.length / 3, F = rgb(o.c ?? '#fff');
    for (let i = 0; i <= h; i++) for (let j = 0; j < w; j++) { const t = i / h * Math.PI, g = j / w * Math.PI * 2, n = [Math.sin(t) * Math.cos(g), Math.cos(t), Math.sin(t) * Math.sin(g)]; let q = [p[0] + n[0] * a, p[1] + n[1] * b, p[2] + n[2] * c]; if (o.beule) { const f = o.beule(...q); q = q.map((v, e) => p[e] + (v - p[e]) * f); } P.push(q); const z = o.farbe?.(...q, n) ?? F; this.col.push(...rgb(z)); this.bone.push(o.b ?? 0, o.b ?? 0, 0, Math.round((z.m ?? o.m ?? 0) * 255)); }
    for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { const u = i * w + j, v = i * w + (j + 1) % w; if (i) I.push(u, v, u + w); if (i < h - 1) I.push(v, v + w, u + w); }
    return this.#zu(P, I, base);
  }
  /** beide Seiten: fn(seite) mit seite = -1 (links) und 1 (rechts) */
  paar(fn) { fn(-1); fn(1); return this; }
  #zu(P, I, base) {
    const N = new Float32Array(P.length * 3);
    for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [P[I[i]], P[I[i + 1]], P[I[i + 2]]], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (let e = 0; e < 3; e++) for (let q = 0; q < 3; q++) N[I[i + e] * 3 + q] += n[q]; }
    for (let i = 0; i < P.length; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; this.pos.push(...P[i]); this.nor.push(N[i * 3] / l, N[i * 3 + 1] / l, N[i * 3 + 2] / l); }
    for (const i of I) this.idx.push(i + base); return this;
  }
  /** dieselbe Form mit weniger Flächen (Ferne und Schatten): gleiche Knochen und Farben, halb so viele Ecken im Umfang, winzige Teile wie Augen und Krallen fehlen */
  grob() {
    const B = new Bau(); for (const [art, a, b, c] of this.plan) if (art) { if (Math.max(...(Array.isArray(b) ? b : [b])) > this.klein) B.kugel(a, b, { ...c, w: Math.max(4, Math.round((c.w ?? 8) * .55)), h: Math.max(3, Math.round((c.h ?? 6) * .55)) }); } else B.rohr(a, { ...b, seg: Math.max(4, Math.round((b.seg ?? 10) * .55)), sub: 1 });
    return B;
  }
  /** beide Stufen in einem Netz: vorn im Index die feine, dahinter die grobe. stufen() wählt vor jedem Zeichnen den Bereich. */
  geometrie() {
    let m = 0; for (const v of this.pos) m = Math.max(m, Math.abs(v)); this.klein = m * .022; const G = this.grob(), n = this.idx.length, e = this.pos.length / 3; if (this.plan.length) { for (const k of ['pos', 'nor', 'col', 'bone']) for (const v of G[k]) this[k].push(v); for (const i of G.idx) this.idx.push(i + e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('aBone', new THREE.Uint8BufferAttribute(this.bone, 4)); g.setIndex(this.idx);
    g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6; g.userData.stufen = [0, n, n, this.idx.length - n]; g.setDrawRange(0, n); return g;
  }
}
/** Netz m zeichnet nah die feine, mit m.userData.grob = true die grobe Stufe; der Schatten nimmt immer die grobe (ein Texel der Schattenkarte ist 10 cm groß). Kein Aufruf mehr als vorher. */
export function stufen(m) {
  const setz = (g, grob) => { const s = g.userData.stufen; if (s) { const i = grob && s[3] ? 2 : 0; g.setDrawRange(s[i], s[i + 1]); } };
  m.onBeforeRender = (r, s, c, g) => setz(g, m.userData.grob); m.onBeforeShadow = (r, o, c, sc, g) => setz(g, true); m.onAfterShadow = (r, o, c, sc, g) => setz(g, false); return m;
}

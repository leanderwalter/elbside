// Baukasten für Schlosskirche und Schloss: Flächen nach Material sammeln, Wände mit Öffnungen, Gesimse, Maßwerk, Fialen, Figuren, Bilderbogen, Flutlicht.
// Punkte sind Felder [x, y, z]. Grundriss-Wege laufen so, dass links -> rechts von außen gesehen gilt (außen = (-tz, tx)).
import * as THREE from 'three';
import { amStueck } from './lib-stueck.js';
import { mat } from '../gfx/materials.js';

const TAU = Math.PI * 2, lin = new Map(), C = new THREE.Color();
export const rgb = (h) => { if (typeof h !== 'string') return h; let c = lin.get(h); if (!c) { C.set(h); lin.set(h, c = [C.r, C.g, C.b]); } return c; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Bau {
  /** M: Matrix Bau -> Welt */
  constructor(M) { this.M = M; this.b = {}; this.T = new THREE.Matrix4(); this.id = true; this.c = [1, 1, 1]; this.to('stein'); }
  to(k, col) { this.g = this.b[k] ??= { p: [], n: [], c: [], u: [] }; if (col) this.c = rgb(col); return this; }
  col(h) { this.c = rgb(h); return this; }
  in(M, fn) { const T = this.T, id = this.id; this.T = T.clone().multiply(M); this.id = false; fn(); this.T = T; this.id = id; return this; }
  /** Ursprung (x,y,z), Drehung um y (rad, wie rotation.y) */
  at(x, y, z, ry, fn) { return this.in(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), fn); }
  /** in, at und wall für Inhalte in Stücken (fn ist ein Generator, siehe lib-stueck.js) */
  *inS(M, fn) { const T = this.T, id = this.id; this.T = T.clone().multiply(M); this.id = false; yield* fn(); this.T = T; this.id = id; return this; }
  atS(x, y, z, ry, fn) { return this.inS(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), fn); }
  wallS(p0, p1, fn) { const dx = p1[0] - p0[0], dz = p1[1] - p0[1], l = Math.hypot(dx, dz), t = [dx / l, dz / l]; return this.inS(new THREE.Matrix4().set(t[0], 0, -t[1], p0[0], 0, 1, 0, 0, t[1], 0, t[0], p0[1], 0, 0, 0, 1), () => fn(l)); }
  /** Wandrahmen: x läuft von p0 nach p1, y hoch, z nach außen. fn(Länge) */
  wall(p0, p1, fn) { const dx = p1[0] - p0[0], dz = p1[1] - p0[1], l = Math.hypot(dx, dz), t = [dx / l, dz / l]; return this.in(new THREE.Matrix4().set(t[0], 0, -t[1], p0[0], 0, 1, 0, 0, t[1], 0, t[0], p0[1], 0, 0, 0, 1), () => fn(l)); }
  /** Rahmen auf einem Kreis (Radius r, Winkel a: cos = x, sin = z): x nach rechts von außen, z nach außen */
  ring(r, a, fn) { const c = Math.cos(a), s = Math.sin(a); return this.in(new THREE.Matrix4().set(s, 0, c, r * c, 0, 1, 0, 0, -c, 0, s, r * s, 0, 0, 0, 1), fn); }
  _p(a) { if (this.id) return a; const e = this.T.elements; return [e[0] * a[0] + e[4] * a[1] + e[8] * a[2] + e[12], e[1] * a[0] + e[5] * a[1] + e[9] * a[2] + e[13], e[2] * a[0] + e[6] * a[1] + e[10] * a[2] + e[14]]; }
  _n(a) { if (this.id) return a; const e = this.T.elements; return norm([e[0] * a[0] + e[4] * a[1] + e[8] * a[2], e[1] * a[0] + e[5] * a[1] + e[9] * a[2], e[2] * a[0] + e[6] * a[1] + e[10] * a[2]]); }
  /** Dreieck; ohne n Flächennormale (gegen den Uhrzeigersinn von außen), mit n [na, nb, nc] glatt und Drehsinn passend */
  tri(a, b, c, uv, n) {
    let A = this._p(a), B = this._p(b), D = this._p(c), f = cross(sub(B, A), sub(D, A)); if (dot(f, f) < 1e-12) return this; f = norm(f); let N;
    if (n) { N = n.map((q) => this._n(q)); if (dot(f, N[0]) + dot(f, N[1]) + dot(f, N[2]) < 0) { [B, D] = [D, B]; N = [N[0], N[2], N[1]]; if (uv) uv = [uv[0], uv[2], uv[1]]; f = f.map((q) => -q); } } else N = [f, f, f];
    const g = this.g, k = this.c; g.p.push(...A, ...B, ...D); g.n.push(...N[0], ...N[1], ...N[2]); g.c.push(...k, ...k, ...k);
    if (uv) g.u.push(...uv[0], ...uv[1], ...uv[2]);
    else { const h = Math.hypot(f[0], f[2]); let t = [1, 0, 0]; if (h > .04) t = [f[2] / h, 0, -f[0] / h]; const w = cross(f, t); g.u.push(dot(A, t), dot(A, w), dot(B, t), dot(B, w), dot(D, t), dot(D, w)); }
    return this;
  }
  /** Viereck unten links, unten rechts, oben rechts, oben links; uv = [u0, v0, u1, v1] oder vier Paare */
  quad(a, b, c, d, uv, n) { if (uv && typeof uv[0] === 'number') uv = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]; this.tri(a, b, c, uv && [uv[0], uv[1], uv[2]], n && [n[0], n[1], n[2]]); return this.tri(a, c, d, uv && [uv[0], uv[2], uv[3]], n && [n[0], n[2], n[3]]); }
  /** Viereck, das in Richtung n zeigt (Drehsinn egal) */
  qn(a, b, c, d, n, uv) { return this.quad(a, b, c, d, uv, [n, n, n, n]); }
  /** Kasten; skip: Seiten weglassen aus 'u'nten 'o'ben 'l'inks(-x) 'r'echts 'h'inten(-z) 'v'orn(+z) */
  box(x0, y0, z0, x1, y1, z1, skip = 'u') {
    if (!skip.includes('v')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); if (!skip.includes('h')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    if (!skip.includes('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); if (!skip.includes('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (!skip.includes('o')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); if (!skip.includes('u')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); return this;
  }
  /** Stumpf: Mitte (x,z), halbe Breite unten a, oben b (Zahl oder [x,z]) */
  frustum(x, z, y0, y1, a, b, skip = 'u') { const [ax, az] = [a].flat().length > 1 ? a : [a, a], [bx, bz] = [b].flat().length > 1 ? b : [b, b], P = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4]; this.quad([x + p[0] * ax, y0, z + p[1] * az], [x + q[0] * ax, y0, z + q[1] * az], [x + q[0] * bx, y1, z + q[1] * bz], [x + p[0] * bx, y1, z + p[1] * bz]); } if (!skip.includes('o') && bx > .01) this.quad([x - bx, y1, z + bz], [x + bx, y1, z + bz], [x + bx, y1, z - bz], [x - bx, y1, z - bz]); return this; }
  /** ebene Fläche in der xy-Ebene bei z, zeigt nach +z (oder -z bei back). P, H: [[x,y],…]; rect: uv-Rechteck auf den Umriss gelegt */
  poly(P, z = 0, H = [], { back = false, rect } = {}) {
    const V = (p) => new THREE.Vector2(p[0], p[1]), c = P.map(V), h = H.map((q) => q.map(V)); if (THREE.ShapeUtils.isClockWise(c)) c.reverse(); for (const q of h) if (!THREE.ShapeUtils.isClockWise(q)) q.reverse();
    const all = [c, ...h].flat(), T = THREE.ShapeUtils.triangulateShape(c, h); let f = null; if (rect) { const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); f = (p) => [rect[0] + (p.x - x0) / (x1 - x0) * (rect[2] - rect[0]), rect[1] + (p.y - y0) / (y1 - y0) * (rect[3] - rect[1])]; }
    const n = [0, 0, back ? -1 : 1]; for (const t of T) { const q = t.map((i) => all[i]); this.tri([q[0].x, q[0].y, z], [q[1].x, q[1].y, z], [q[2].x, q[2].y, z], f && q.map(f), [n, n, n]); } return this;
  }
  /** Laibung zwischen Umriss A (vorn, z0) und B (hinten, z1), beide gleich viele Punkte, Innenseite sichtbar; out = Außenseite */
  loft(A, B, z0, z1, { out = false, open = false } = {}) {
    let m = [0, 0]; for (const p of A) { m[0] += p[0] / A.length; m[1] += p[1] / A.length; }
    let ar = 0; for (let i = 0; i < A.length; i++) { const p = A[i], q = A[(i + 1) % A.length]; ar += p[0] * q[1] - q[0] * p[1]; } const s = (ar > 0 ? 1 : -1) * (out ? -1 : 1);
    for (let i = 0; i < A.length - (open ? 1 : 0); i++) { const j = (i + 1) % A.length, a = A[i], b = A[j], c = B[j], d = B[i], n = norm([-(b[1] - a[1]) * s, (b[0] - a[0]) * s, 0]); if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-4) continue; const N = [n, n, n]; const f = norm(cross(sub([b[0], b[1], z0], [a[0], a[1], z0]), sub([c[0], c[1], z1], [a[0], a[1], z0]))), g = dot(f, n) < 0 ? f.map((q) => -q) : f; N.fill(Math.abs(dot(f, n)) > .05 ? g : n); this.qn([a[0], a[1], z0], [b[0], b[1], z0], [c[0], c[1], z1], [d[0], d[1], z1], N[0]); } return this;
  }
  /** Stab entlang einer Linie in der xy-Ebene: Breite w, vorn z1, hinten z0 */
  bar(P, w, z0, z1, { back = false, closed = false } = {}) {
    const n = P.length, L = [], R = []; for (let i = 0; i < n; i++) { const a = P[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, h = w / 2; L.push([P[i][0] - dy / l * h, P[i][1] + dx / l * h]); R.push([P[i][0] + dy / l * h, P[i][1] - dx / l * h]); }
    for (let i = 0; i < n - (closed ? 0 : 1); i++) { const j = (i + 1) % n; this.quad([...R[i], z1], [...R[j], z1], [...L[j], z1], [...L[i], z1]); this.quad([...L[i], z1], [...L[j], z1], [...L[j], z0], [...L[i], z0]); this.quad([...R[j], z1], [...R[i], z1], [...R[i], z0], [...R[j], z0]); if (back) this.quad([...L[i], z0], [...L[j], z0], [...R[j], z0], [...R[i], z0]); } return this;
  }
  /** Platte: Umriss in xy, von z0 bis z1 (vorn), mit Rand */
  slab(P, z0, z1, { back = true } = {}) { this.poly(P, z1); if (back) this.poly(P, z0, [], { back: true }); return this.loft(P, P, z1, z0, { out: true }); }
  /** Prisma über Grundriss [[x,z],…] */
  prism(P, y0, y1, { top = true, bottom = false, side = true, y2 } = {}) {
    let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } const Q = a > 0 ? [...P].reverse() : P; // gegen den Uhrzeigersinn von oben (z nach unten)
    if (side) for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length]; this.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]); }
    if (top || bottom) { const T = THREE.ShapeUtils.triangulateShape(Q.map((p) => new THREE.Vector2(p[0], p[1])), []), U = [0, 1, 0], D = [0, -1, 0]; for (const t of T) { if (top) this.tri(...t.map((i) => [Q[i][0], y1, Q[i][1]]), null, [U, U, U]); if (bottom) this.tri(...t.map((i) => [Q[i][0], y0, Q[i][1]]), null, [D, D, D]); } } return this;
  }
  /** Drehkörper: prof [[r,y],…] von unten nach oben, harte Kanten an Knicken; flip = Innenseite */
  lathe(prof, seg = 24, { x = 0, z = 0, a0 = 0, a1 = TAU, flip = false, uv, flat = false } = {}) {
    for (let k = 0; k < prof.length - 1; k++) { const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, f = flip ? -1 : 1, nr = (y1 - y0) / l * f, ny = -(r1 - r0) / l * f;
      for (let i = 0; i < seg; i++) { const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg, m = (a + b) / 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), na = flat ? [nr * Math.cos(m), ny, nr * Math.sin(m)] : [nr * ca, ny, nr * sa], nb = flat ? na : [nr * cb, ny, nr * sb];
        const p = [x + r0 * ca, y0, z + r0 * sa], q = [x + r0 * cb, y0, z + r0 * sb], s = [x + r1 * cb, y1, z + r1 * sb], t = [x + r1 * ca, y1, z + r1 * sa], w = uv ? uv(i / seg, (i + 1) / seg, k) : null; this.quad(p, q, s, t, w, [na, nb, nb, na]); } } return this;
  }
  /** glatter Drehkörper mit gemittelten Normalen (Kuppel, Figur) */
  dome(prof, seg = 24, { x = 0, z = 0, flip = false, a0 = 0 } = {}) {
    const N = prof.map((p, k) => { const a = prof[Math.max(0, k - 1)], b = prof[Math.min(prof.length - 1, k + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, f = flip ? -1 : 1; return [(b[1] - a[1]) / l * f, -(b[0] - a[0]) / l * f]; });
    for (let k = 0; k < prof.length - 1; k++) for (let i = 0; i < seg; i++) { const a = a0 + TAU * i / seg, b = a0 + TAU * (i + 1) / seg, P = (j, w) => [x + prof[j][0] * Math.cos(w), prof[j][1], z + prof[j][0] * Math.sin(w)], M = (j, w) => [N[j][0] * Math.cos(w), N[j][1], N[j][0] * Math.sin(w)]; this.quad(P(k, a), P(k, b), P(k + 1, b), P(k + 1, a), null, [M(k, a), M(k, b), M(k + 1, b), M(k + 1, a)]); } return this;
  }
  /** Mauerzylinder mit rechteckigen Öffnungen O: {a: Winkel, w: Breite m, y0, y1}; Laibungen der Tiefe d */
  cyl(r, y0, y1, O = [], { seg = 64, d = .5, flip = false } = {}) {
    const cuts = new Set(); for (let i = 0; i < seg; i++) cuts.add(+(i / seg * TAU).toFixed(5)); const W = (a) => ((a % TAU) + TAU) % TAU; for (const o of O) { o.h = o.w / 2 / r; for (const s of [-1, 1]) cuts.add(+W(o.a + s * o.h).toFixed(5)); }
    const A = [...cuts].sort((a, b) => a - b); for (let i = 0; i < A.length; i++) { const a = A[i], b = i + 1 < A.length ? A[i + 1] : TAU, m = (a + b) / 2; if (b - a < 1e-4) continue; const f = flip ? -1 : 1, na = [Math.cos(a) * f, 0, Math.sin(a) * f], nb = [Math.cos(b) * f, 0, Math.sin(b) * f], Q = (p, q) => q - p > .01 && this.quad([r * Math.cos(a), p, r * Math.sin(a)], [r * Math.cos(b), p, r * Math.sin(b)], [r * Math.cos(b), q, r * Math.sin(b)], [r * Math.cos(a), q, r * Math.sin(a)], null, [na, nb, nb, na]);
      const hit = O.filter((o) => { let q = W(m - o.a + Math.PI) - Math.PI; return Math.abs(q) < o.h; }).sort((p, q) => p.y0 - q.y0); let y = y0; for (const o of hit) { Q(y, o.y0); y = o.y1; } Q(y, y1); }
    if (d) for (const o of O) this.ring(r, o.a, () => { const w = o.w / 2, e = -.03; this.loft([[-w, o.y0], [w, o.y0], [w, o.y1], [-w, o.y1]], [[-w, o.y0], [w, o.y0], [w, o.y1], [-w, o.y1]], e, e - d); }); return this;
  }
  /** Gesims: Weg [[x,z],…] (links -> rechts von außen), Profil [[aus, y],…] von unten nach oben */
  gesims(P, prof, { closed = false, ends = true } = {}) {
    const n = P.length, D = P.map((p, i) => { const a = i > 0 || closed ? P[(i + n - 1) % n] : null, b = i < n - 1 || closed ? P[(i + 1) % n] : null, N = (s, t) => { const x = t[0] - s[0], z = t[1] - s[1], l = Math.hypot(x, z); return [-z / l, x / l]; }; const u = a ? N(a, p) : N(p, b), v = b ? N(p, b) : u, m = [u[0] + v[0], u[1] + v[1]], k = 2 / (m[0] * m[0] + m[1] * m[1]); return [m[0] * k, m[1] * k]; });
    const at = (i, o, y) => [P[i][0] + D[i][0] * o, y, P[i][1] + D[i][1] * o];
    for (let i = 0; i < n - (closed ? 0 : 1); i++) { const j = (i + 1) % n; for (let k = 0; k < prof.length - 1; k++) this.quad(at(i, ...prof[k]), at(j, ...prof[k]), at(j, ...prof[k + 1]), at(i, ...prof[k + 1])); }
    if (ends && !closed) for (const [i, s] of [[0, 1], [n - 1, -1]]) for (let k = 1; k < prof.length - 1; k++) { const a = at(i, 0, prof[0][1]), b = at(i, ...prof[k]), c = at(i, ...prof[k + 1]); s > 0 ? this.tri(a, b, c) : this.tri(a, c, b); } return this;
  }

  // --- Zierat ---
  /** Krabbe: kleiner Haken bei p, Richtung d (aus der Kante heraus), Größe s */
  crab(p, d, s) { const u = [p[0] + d[0] * s, p[1] + s * .55, p[2] + d[2] * s], a = [p[0], p[1] - s * .35, p[2]], b = [p[0], p[1] + s * .45, p[2]], q = [-d[2] * s * .35, 0, d[0] * s * .35], l = [p[0] + q[0] + d[0] * s * .3, p[1] + s * .12, p[2] + q[2] + d[2] * s * .3], r = [p[0] - q[0] + d[0] * s * .3, p[1] + s * .12, p[2] - q[2] + d[2] * s * .3]; const f = (x, y, z) => { this.tri(x, z, y); }; f(a, l, u); f(l, b, u); f(b, r, u); f(r, a, u); return this; }
  /** Kreuzblume */
  finial(x, y, z, s) { this.lathe([[s * .1, y], [s * .1, y + s * .5], [s * .42, y + s * .62], [s * .16, y + s * .8], [s * .26, y + s * 1.05], [0, y + s * 1.25]], 5, { x, z, flat: true }); return this; }
  /** Fiale: Schaft w breit ab y, Schaft hs hoch, Helm hh hoch, n Krabbenreihen */
  fiale(x, y, z, w, hs, hh, n = 4) {
    const a = w / 2; this.box(x - a, y, z - a, x + a, y + hs, z + a, 'uo'); for (const [i, j] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const p = [x + i * a * 1.12, z + j * a * 1.12], t = [j * a * 1.05, -i * a * 1.05]; const P = [p[0] - t[0], y + hs, p[1] - t[1]], Q = [p[0] + t[0], y + hs, p[1] + t[1]], S = [p[0], y + hs + w * 1.5, p[1]]; this.tri(P, Q, S, null, [[i, 0, j], [i, 0, j], [i, 0, j]]); }
    const b = a * .82; this.frustum(x, z, y + hs, y + hs + hh, b, .03); for (let k = 0; k < n; k++) { const t = (k + .7) / (n + .4), q = b * (1 - t) + .02; for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) this.crab([x + i * q, y + hs + hh * t, z + j * q], [i * .7, 0, j * .7], w * .42); } return this.finial(x, y + hs + hh - w * .25, z, w * .95);
  }
  /** achteckiger Turmhelm mit Krabben, erste Kante bei Winkel a0 */
  helm(r0, y0, r1, y1, n = 10, { x = 0, z = 0, a0 = Math.PI / 8, s = .3, sides = 8 } = {}) {
    this.lathe([[r0, y0], [r1, y1]], sides, { x, z, a0, a1: a0 + TAU, flat: true }); for (let k = 0; k < n; k++) { const t = (k + .5) / n, r = r0 + (r1 - r0) * t; for (let i = 0; i < sides; i++) { const a = a0 + i / sides * TAU; this.crab([x + r * Math.cos(a), y0 + (y1 - y0) * t, z + r * Math.sin(a)], [Math.cos(a), 0, Math.sin(a)], s * (1.1 - .55 * t)); } } return this;
  }
  /** einfache Standfigur in Gewand, h hoch, schaut nach +z */
  figur(x, y, z, h, { ry = 0, arm = 0, book = false, seg = 9 } = {}) {
    return this.at(x, y, z, ry, () => { const s = h / 1.8, P = (r, v) => [r * s, v * s]; this.in(new THREE.Matrix4().makeScale(1, 1, .72), () => { this.dome([P(.3, 0), P(.27, .25), P(.21, .75), P(.2, 1.05), P(.25, 1.3), P(.22, 1.45), P(.09, 1.53), P(.085, 1.58)], seg); }); this.dome([P(.01, 1.52), P(.1, 1.57), P(.125, 1.67), P(.11, 1.77), P(.02, 1.83)], 8);
      for (const k of [-1, 1]) { this.at(k * .24 * s, 1.36 * s, .02 * s, 0, () => this.in(new THREE.Matrix4().makeRotationX(k === 1 && arm ? -arm : -.75), () => this.frustum(0, 0, -.62 * s, .04 * s, .055 * s, .085 * s, ''))); } if (book) this.box(-.12 * s, .92 * s, .2 * s, .14 * s, 1.12 * s, .27 * s, ''); });
  }
  /** Mesh je Material-Schlüssel */
  mesh(k, m, o) { return amStueck(this.meshS(k, m, o)); }
  *meshS(k, m, { flood = 0, cast, name, uv = true } = {}) {
    const g = this.b[k]; if (!g?.p.length) return null; const n = g.p.length / 3, P = new Float32Array(g.p), N = new Int8Array(n * 4), K = new Uint16Array(n * 4), e = this.M.elements;
    for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; P[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; const a = g.n[i * 3], b = g.n[i * 3 + 1], c = g.n[i * 3 + 2]; N[i * 4] = (e[0] * a + e[4] * b + e[8] * c) * 127; N[i * 4 + 1] = (e[1] * a + e[5] * b + e[9] * c) * 127; N[i * 4 + 2] = (e[2] * a + e[6] * b + e[10] * c) * 127; for (let j = 0; j < 3; j++) K[i * 4 + j] = Math.min(65535, g.c[i * 3 + j] * 65535); K[i * 4 + 3] = 65535; if (i % 4000 === 3999) yield; } yield;
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); G.setAttribute('color', new THREE.BufferAttribute(K, 4, true)); if (uv && g.u.length === n * 2) G.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); G.computeBoundingSphere();
    const q = new THREE.Mesh(G, m); q.name = name ?? k; q.matrixAutoUpdate = false; if (flood) q.userData.flood = flood; if (cast !== undefined) { q.castShadow = cast; q.receiveShadow = true; if (!cast) q.userData.noShadow = true; } g.p = g.n = g.c = g.u = []; return q;
  }
}

// --- Umrisse (xy), gegen den Uhrzeigersinn ---
/** Bogen von rechts nach links: Breite w, Kämpfer ys, Stich h (w/2 = rund, mehr = spitz, weniger = gedrückt) */
export function arc(cx, w, ys, h, n = 6) { const a = w / 2, P = []; if (h < a * .999) { const R = (a * a + h * h) / 2 / h, t = Math.asin(a / R); for (let i = 0; i <= 2 * n; i++) { const q = t - i / n * t; P.push([cx + R * Math.sin(q), ys + h - R + R * Math.cos(q)]); } return P; } const e = (h * h - a * a) / w, R = a + e, t = Math.atan2(h, e); for (let i = 0; i <= n; i++) { const q = i / n * t; P.push([cx - e + R * Math.cos(q), ys + R * Math.sin(q)]); } for (let i = n - 1; i >= 0; i--) { const q = i / n * t; P.push([cx + e - R * Math.cos(q), ys + R * Math.sin(q)]); } return P; }
/** Öffnung mit Bogen: [unten links, unten rechts, Bogen …] */
export const bogen = (cx, w, y0, ys, h, n) => [[cx - w / 2, y0], [cx + w / 2, y0], ...arc(cx, w, ys, h, n)];
/** Vorhangbogen (sächsische Spätgotik) mit k Bahnen */
export function vorhang(cx, w, y0, ys, h, k = 1) { const P = [[cx - w / 2, y0], [cx + w / 2, y0]]; const b = w / k; for (let j = k - 1; j >= 0; j--) { const m = cx - w / 2 + b * (j + .5), q = b / 2; for (const [s, t] of [[1, 0], [.86, .34], [.55, .56], [.34, .66], [.14, .8], [0, 1], [-.14, .8], [-.34, .66], [-.55, .56], [-.86, .34], [-1, 0]]) P.push([m + s * q, ys + t * h]); } return P; }
export const kiel = (cx, w, ys, h, n = 5) => { const P = []; for (let i = 0; i <= 2 * n; i++) { const s = 1 - i / n, a = Math.abs(s), y = a > .55 ? .5 * Math.sqrt(1 - ((a - .0) / 1) ** 2) / Math.sqrt(1 - .55 ** 2) : .5 + .5 * Math.pow(1 - a / .55, 1.7); P.push([cx + s * w / 2, ys + y * h]); } return P; };
export const kreis = (cx, cy, r, n = 12, a0 = 0) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(a0 + i / n * TAU), cy + r * Math.sin(a0 + i / n * TAU)]);

// --- Bilderbogen: mehrere Zeichnungen in einer Textur ---
export class Bogen {
  constructor(size = 2048) { this.s = size; const c = this.c = document.createElement('canvas'); c.width = c.height = size; this.g = c.getContext('2d'); this.x = this.y = this.h = 0; }
  /** Feld w×h belegen; draw(g, w, h). Gibt [u0, v0, u1, v1] (v nach oben) */
  add(w, h, draw) { if (this.x + w > this.s) { this.x = 0; this.y += this.h + 4; this.h = 0; } if (this.y + h > this.s) console.warn('[schloss] Bilderbogen voll'); const x = this.x, y = this.y, g = this.g; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g, w, h); g.restore(); this.x += w + 4; this.h = Math.max(this.h, h); const s = this.s, e = .6; return [(x + e) / s, 1 - (y + h - e) / s, (x + w - e) / s, 1 - (y + e) / s]; }
  /** add in Stücken: draw ist ein Generator */
  *addS(w, h, draw) { if (this.x + w > this.s) { this.x = 0; this.y += this.h + 4; this.h = 0; } if (this.y + h > this.s) console.warn('[schloss] Bilderbogen voll'); const x = this.x, y = this.y, g = this.g; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); yield* draw(g, w, h); g.restore(); this.x += w + 4; this.h = Math.max(this.h, h); const s = this.s, e = .6; return [(x + e) / s, 1 - (y + h - e) / s, (x + w - e) / s, 1 - (y + e) / s]; }
  texture() { return tex(this.c); }
}
export function tex(c, repeat = false) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
export function rnd(seed = 1) { let s = seed >>> 0 || 1; return () => (s = Math.imul(s ^ s >>> 15, 1 | s), s ^= s + Math.imul(s ^ s >>> 7, 61 | s), ((s ^ s >>> 14) >>> 0) / 4294967296); }

/** Material mit Flutlicht: leuchtet mit Stärke u.value (gemeinsame Uniform), unten y0 hell, bis y1 schwächer. base: Material oder [name, angaben] für mat() */
export function flut(base, { color = '#ffa35c', u, y0 = 7, y1 = 60, top = .45, k = 1, fleck = 1, voll } = {}) {
  const m = (Array.isArray(base) ? mat(...base) : base).clone(), P = Object.getPrototypeOf(m), col = new THREE.Color(color), key = P.customProgramCacheKey.call(m); if (Array.isArray(base)) m.defines = mat(...base).defines; if (m.wB) m.wB.w *= fleck; // grobe Flecken des Musters dämpfen (nur an der eigenen Kopie)
  if (voll) m.userData.flut = { r: col.r * k * voll, g: col.g * k * voll, b: col.b * k * voll, y0, y1, top }; // für die Fern-Fassung, voll = Stärke bei Nacht
  m.onBeforeCompile = function (s, r) { P.onBeforeCompile.call(this, s, r); s.uniforms.fU = u; s.uniforms.fC = { value: col }; s.uniforms.fH = { value: new THREE.Vector4(y0, y1, top, k) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 fP;').replace('#include <project_vertex>', '#include <project_vertex>\nfP = ( modelMatrix * vec4( transformed, 1. ) ).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 fP; uniform float fU; uniform vec3 fC; uniform vec4 fH;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if ( fU > .001 ) { float h = clamp( ( fP.y - fH.x ) / ( fH.y - fH.x ), 0., 1. ), up = inverseTransformDirection( normal, viewMatrix ).y; totalEmissiveRadiance += diffuseColor.rgb * fC * fU * fH.w * mix( 1., fH.z, h ) * ( 1. - .7 * max( up, 0. ) + .15 * max( - up, 0. ) ); }`); };
  m.customProgramCacheKey = () => key + '|flut'; return m;
}

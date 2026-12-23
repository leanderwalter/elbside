// Baukasten für Hundertwasserschule und Stadt-Details: sammelt Geometrie je Material in einem örtlichen Koordinatensystem (x, z gedreht um rot, y = Welthöhe),
// Wände mit beliebigen Fensterformen und Leibungen, Drehkörper, Geländer, Treppen, Laub, passende Kollisionskörper.
//   const b = new Bau(ctx, { x, z, rot }); b.def('putz', mat('plaster', { color: '#ffffff', vertexColors: true })); b.box('putz', 0, 0, 0, 4, 3, 2, '#eee'); const group = b.fertig('name');
import * as THREE from 'three';
import { mat } from '../gfx/materials.js';

export function zufall(seed) { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const cc = new Map(), tc = new THREE.Color();
/** '#rrggbb' -> [r,g,b] linear */
export function rgb(c) { if (Array.isArray(c)) return c; let v = cc.get(c); if (!v) { tc.set(c); cc.set(c, v = [tc.r, tc.g, tc.b]); } return v; }
export const ton = (c, f) => { const v = rgb(c); return [v[0] * f, v[1] * f, v[2] * f]; };
/** Standardmaterialien mit Eckenfarben */
export const M = {
  putz: () => mat('plaster', { color: '#ffffff', vertexColors: true }),
  mosaik: () => mat('white', { color: '#ffffff', vertexColors: true, pattern: 'stone', scale: .42, strength: .35, roughness: .34, joint: '#77736a', local: false }),
  scherben: () => mat('sandstone', { color: '#ffffff', vertexColors: true, turn: true, scale: .5, strength: 1.3, roughness: .72, joint: '#4e3226' }),
  ziegel: () => mat('brick', { color: '#ffffff', vertexColors: true }),
  keramik: () => mat('paint', { color: '#ffffff', vertexColors: true, roughness: .2, metalness: 0 }),
  kachel: () => mat('white', { color: '#ffffff', vertexColors: true, pattern: 'paving', scale: .8, strength: .5, roughness: .26, joint: '#3f5f74', local: false }),
  lack: () => mat('paint', { color: '#ffffff', vertexColors: true, roughness: .5, metalness: 0 }),
  metall: () => mat('metal', { color: '#ffffff', vertexColors: true, roughness: .5, metalness: .35 }),
  holz: () => mat('wood', { color: '#ffffff', vertexColors: true, local: false }),
  stein: () => mat('stone', { color: '#ffffff', vertexColors: true }),
  beton: () => mat('concrete', { color: '#ffffff', vertexColors: true }),
  platten: () => mat('paving', { color: '#ffffff', vertexColors: true }),
  dach: () => mat('rooftile', { color: '#ffffff', vertexColors: true }),
  gruen: () => mat('grass', { color: '#ffffff', vertexColors: true }),
  kies: () => mat('gravel', { color: '#ffffff', vertexColors: true }),
  sand: () => mat('sand', { color: '#ffffff', vertexColors: true }),
  gold: () => mat('gold', { roughness: .24 }),
  scheibe: () => mat('darkglass', { lit: .34 }),
  laub: () => laubMaterial(),
};

let laubMat = null;
/** Laub: gemalte Blattballen auf Karten */
function laubMaterial() {
  if (laubMat) return laubMat; const n = 256, c = new OffscreenCanvas(n, n), g = c.getContext('2d', { willReadFrequently: true }), r = zufall(77);
  for (let i = 0; i < 240; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * n * .42, x = n / 2 + Math.cos(a) * d, y = n / 2 + Math.sin(a) * d, l = i / 240, s = 9 + r() * 9; g.save(); g.translate(x, y); g.rotate(r() * 6.283); g.fillStyle = `hsl(${78 + r() * 34} ${38 + r() * 14}% ${34 + l * 26 + r() * 8}%)`; g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * .62, -s * .1, 0, s); g.quadraticCurveTo(-s * .62, -s * .1, 0, -s); g.fill(); g.strokeStyle = 'rgba(30,50,15,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s); g.stroke(); g.restore(); }
  const d = g.getImageData(0, 0, n, n), p = d.data; for (let i = 0; i < p.length; i += 4) if (p[i + 3] < 128) { p[i] = 108; p[i + 1] = 134; p[i + 2] = 66; }
  const t = new THREE.DataTexture(new Uint8Array(p.buffer.slice(0)), n, n, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return laubMat = new THREE.MeshStandardMaterial({ map: t, alphaTest: .4, vertexColors: true, roughness: .9, side: THREE.DoubleSide, name: 'laubkarten' });
}

/** Text oder Zeichnung als Textur: draw(g, w, h) */
export function bild(w, h, draw, o = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 6; Object.assign(t, o); return t; }

// --- Flächenpfade in (s, y), gegen den Uhrzeigersinn, Ursprung unten Mitte ---
/** Fensterform k: rect, rr (runde Ecken), arch (Rundbogen), seg (Flachbogen), half (Halbkreis), round, tilt (schiefe Kiste) */
export function form(k, w, h, sg = 1) {
  const p = [], a = w / 2, arc = (cx, cy, rx, ry, t0, t1, n) => { for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; p.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]); } }, P = Math.PI, N = (n) => Math.max(3, Math.round(n * sg));
  if (k === 'round') { for (let i = 0; i < N(12); i++) { const t = i / N(12) * 2 * P; p.push([Math.cos(t) * a, h / 2 + Math.sin(t) * h / 2]); } return p; }
  if (k === 'half') { p.push([-a, 0], [a, 0]); arc(0, 0, a, h, P / N(10), P - P / N(10), N(10) - 2); return p; }
  if (k === 'arch') { const r = Math.min(a, h * .6); p.push([-a, 0], [a, 0]); arc(0, h - r, a, r, 0, P, N(7)); return p; }
  if (k === 'seg') { const r = Math.min(h * .45, w * .22); p.push([-a, 0], [a, 0]); arc(0, h - r, a, r, 0, P, N(6)); return p; }
  if (k === 'rr') { const r = Math.min(.42, w * .24, h * .3); p.push([-a, 0], [a, 0]); arc(a - r, h - r, r, r, 0, P / 2, 2); arc(-a + r, h - r, r, r, P / 2, P, 2); return p; }
  if (k === 'tilt') return [[-a, 0], [a, 0], [a, h], [-a, h * .55]];
  return [[-a, 0], [a, 0], [a, h], [-a, h]];
}
/** Pfad um d nach außen (d > 0) oder innen versetzen */
export function versatz(p, d) { const n = p.length, o = []; for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n]; let ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1]; const lu = Math.hypot(ux, uy) || 1, lv = Math.hypot(vx, vy) || 1; ux /= lu; uy /= lu; vx /= lv; vy /= lv; let mx = uy + vy, my = -ux - vx; const l = Math.hypot(mx, my) || 1; mx /= l; my /= l; const k = Math.max(.5, mx * uy - my * ux); o.push([b[0] + mx * d / k, b[1] + my * d / k]); } return o; }
/** weiche Linie durch Stützpunkte [[s,y],...] alle ~d Meter; 3. Wert 1 = Knick */
export function welle(pts, d = .6) {
  const o = [];
  for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[i - 1] && !pts[i][2] ? pts[i - 1] : pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] && !p2[2] ? pts[i + 2] : p2, L = p2[0] - p1[0], n = Math.max(1, Math.round(L / d)), m = (a, b) => (b[1] - a[1]) / Math.max(.01, b[0] - a[0]), k1 = p0 === p1 ? m(p1, p2) * .4 : m(p0, p2), k2 = p3 === p2 ? m(p1, p2) * .4 : m(p1, p3);
    for (let j = 0; j < n; j++) { const t = j / n, a = 2 * t ** 3 - 3 * t * t + 1, b = t ** 3 - 2 * t * t + t, c = -2 * t ** 3 + 3 * t * t, e = t ** 3 - t * t; o.push([p1[0] + L * t, a * p1[1] + b * L * k1 + c * p2[1] + e * L * k2]); } }
  const z = pts[pts.length - 1]; o.push([z[0], z[1]]); return o;
}
const flaeche = (p) => { let a = 0; for (let i = 0, n = p.length; i < n; i++) { const q = p[(i + 1) % n]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };

export class Bau {
  constructor(ctx, { x = 0, z = 0, rot = 0, seed = 1 } = {}) { this.ctx = ctx; this.x = x; this.z = z; this.rot = rot; this.s = Math.sin(rot); this.c = Math.cos(rot); this.T = new Map(); this.r = zufall(seed); this.col = []; this.extra = []; }
  /** örtlich -> Welt */
  w(x, z) { return [this.x + x * this.c + z * this.s, this.z - x * this.s + z * this.c]; }
  /** Welt -> örtlich */
  l(X, Z) { const a = X - this.x, b = Z - this.z; return [a * this.c - b * this.s, a * this.s + b * this.c]; }
  h(x, z) { return this.ctx.world.height(...this.w(x, z)); }
  /** Weltwinkel (heading) aus örtlichem */
  a(h) { return h + this.rot; }
  def(k, m, data) { this.T.set(k, { m, data, p: [], n: [], c: [], u: [], i: [] }); return this; }
  t(k) { let b = this.T.get(k); if (!b) { this.def(k, M[k]()); b = this.T.get(k); } return b; }
  _v(b, p, n, c, u = 0, v = 0) { b.p.push(p[0], p[1], p[2]); b.n.push(n[0], n[1], n[2]); b.c.push(c[0], c[1], c[2]); b.u.push(u, v); return b.p.length / 3 - 1; }
  /** Viereck, gegen den Uhrzeigersinn von außen gesehen */
  quad(k, A, B, C, D, col = '#ffffff', uv) {
    const b = this.t(k), c = rgb(col), e = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], f = [D[0] - B[0], D[1] - B[1], D[2] - B[2]]; let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n); if (l < 1e-9) return; n = [n[0] / l, n[1] / l, n[2] / l];
    const u = uv ?? [0, 0, 1, 1], i = this._v(b, A, n, c, u[0], u[1]); this._v(b, B, n, c, u[2], u[1]); this._v(b, C, n, c, u[2], u[3]); this._v(b, D, n, c, u[0], u[3]); b.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  tri(k, A, B, C, col) { this.quad(k, A, B, C, C, col); }
  /** Vieleck aus Punkten [[a,b],...] mit Löchern; at(a,b) -> [x,y,z]; n Normale; up = Umlaufsinn erhalten */
  poly(k, pts, holes, at, n, col = '#ffffff', uv) {
    const b = this.t(k), c = rgb(col), v = (q) => new THREE.Vector2(q[0], q[1]); if (flaeche(pts) < 0) pts = pts.slice().reverse(); holes = (holes ?? []).map((h) => flaeche(h) > 0 ? h.slice().reverse() : h);
    const all = [pts, ...holes].flat(), F = THREE.ShapeUtils.triangulateShape(pts.map(v), holes.map((h) => h.map(v))), i0 = b.p.length / 3; for (const q of all) { const w = uv ? uv(q[0], q[1]) : [0, 0]; this._v(b, at(q[0], q[1]), n, c, w[0], w[1]); }
    
    for (const [x, y, z] of F) { const s = this._sign(b, i0 + x, i0 + y, i0 + z, n); if (s === 0) continue; if (s < 0) b.i.push(i0 + x, i0 + z, i0 + y); else b.i.push(i0 + x, i0 + y, i0 + z); }
  }
  _sign(b, i, j, k, n) { const P = b.p, a = i * 3, e = j * 3, g = k * 3, ex = P[e] - P[a], ey = P[e + 1] - P[a + 1], ez = P[e + 2] - P[a + 2], fx = P[g] - P[a], fy = P[g + 1] - P[a + 1], fz = P[g + 2] - P[a + 2], q = (ey * fz - ez * fy) * n[0] + (ez * fx - ex * fz) * n[1] + (ex * fy - ey * fx) * n[2]; return Math.abs(q) < 1e-9 ? 0 : Math.sign(q); }
  /** waagerechte Fläche in Höhe y (oder y(x,z)); pts [[x,z],...] */
  boden(k, pts, y, col, holes, unten) { const f = typeof y === 'function' ? y : () => y; this.poly(k, pts, holes, (x, z) => [x, f(x, z), z], unten ? [0, -1, 0] : [0, 1, 0], col); }
  /** Kasten: Mitte x,z, Unterkante y, Maße w (x), h, d (z); rot um y; o.unten = Boden mitzeichnen; o.keil = obere Breite relativ */
  box(k, x, y, z, w, h, d, col, o = {}) {
    const s = Math.sin(o.rot ?? 0), c = Math.cos(o.rot ?? 0), t = o.keil ?? 1, a = w / 2, b = d / 2, P = (u, v, q, f) => [x + u * f * c + v * f * s, y + q, z - u * f * s + v * f * c];
    const A = P(-a, b, 0, 1), B = P(a, b, 0, 1), C = P(a, -b, 0, 1), D = P(-a, -b, 0, 1), E = P(-a, b, h, t), F = P(a, b, h, t), G = P(a, -b, h, t), H = P(-a, -b, h, t);
    this.quad(k, A, B, F, E, col); this.quad(k, B, C, G, F, col); this.quad(k, C, D, H, G, col); this.quad(k, D, A, E, H, col); if (!o.offen) this.quad(k, E, F, G, H, o.oben ?? col); if (o.unten) this.quad(k, D, C, B, A, col);
  }
  /** Stab zwischen zwei Punkten, n Kanten, r Halbmesser */
  stab(k, A, B, r, col, n = 4, r2 = r) {
    const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, D = d.map((v) => v / l), h = Math.abs(D[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let U = [D[1] * h[2] - D[2] * h[1], D[2] * h[0] - D[0] * h[2], D[0] * h[1] - D[1] * h[0]]; const lu = Math.hypot(...U); U = U.map((v) => v / lu); const V = [D[1] * U[2] - D[2] * U[1], D[2] * U[0] - D[0] * U[2], D[0] * U[1] - D[1] * U[0]], b = this.t(k), c = rgb(col), i0 = b.p.length / 3;
    for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI, x = Math.cos(a), y = Math.sin(a), N = [U[0] * x + V[0] * y, U[1] * x + V[1] * y, U[2] * x + V[2] * y]; this._v(b, [A[0] + N[0] * r, A[1] + N[1] * r, A[2] + N[2] * r], N, c); this._v(b, [B[0] + N[0] * r2, B[1] + N[1] * r2, B[2] + N[2] * r2], N, c); }
    for (let i = 0; i < n; i++) { const a = i0 + i * 2; b.i.push(a, a + 2, a + 3, a, a + 3, a + 1); }
  }
  rohr(k, pts, r, col, n = 5) { for (let i = 1; i < pts.length; i++) this.stab(k, pts[i - 1], pts[i], r, col, n); }
  /** Drehkörper um (x,z): prof [[r,y],...] von unten nach oben; col Farbe oder (ring j, winkel i) -> Farbe|[Eimer, Farbe]; hart = Kanten nicht glätten */
  dreh(k, x, z, prof, n, col, o = {}) {
    const m = prof.length, N = [], a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2, seg = []; for (let j = 0; j < m - 1; j++) { const dr = prof[j + 1][0] - prof[j][0], dy = prof[j + 1][1] - prof[j][1], l = Math.hypot(dr, dy) || 1; seg.push([dy / l, -dr / l]); }
    for (let j = 0; j < m; j++) { const a = seg[Math.max(0, j - 1)], b = seg[Math.min(m - 2, j)], l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1; N.push([(a[0] + b[0]) / l, (a[1] + b[1]) / l]); }
    for (let j = 0; j < m - 1; j++) { const [r0, y0] = prof[j], [r1, y1] = prof[j + 1]; if (r0 < 1e-4 && r1 < 1e-4) continue; const hart = o.hart || Math.abs(seg[j][0]) < .05 || seg[j - 1] && seg[j - 1][0] * seg[j][0] + seg[j - 1][1] * seg[j][1] < .3, n0 = hart ? seg[j] : N[j], n1 = o.hart || seg[j + 1] && seg[j + 1][0] * seg[j][0] + seg[j + 1][1] * seg[j][1] < .3 ? seg[j] : N[j + 1];
      for (let i = 0; i < n; i++) { let c = typeof col === 'function' ? col(j, i) : col, K = k; if (c === null) continue; if (Array.isArray(c) && typeof c[0] === 'string') [K, c] = c; c = rgb(c); const b = this.t(K), t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n, tm = (t0 + t1) / 2, C0 = Math.cos(t0), S0 = Math.sin(t0), C1 = Math.cos(t1), S1 = Math.sin(t1), f = o.flach, q0 = f ? Math.cos(tm) : C0, w0 = f ? Math.sin(tm) : S0, q1 = f ? Math.cos(tm) : C1, w1 = f ? Math.sin(tm) : S1;
        const A = this._v(b, [x + C1 * r0, y0, z + S1 * r0], [q1 * n0[0], n0[1], w1 * n0[0]], c), B = this._v(b, [x + C0 * r0, y0, z + S0 * r0], [q0 * n0[0], n0[1], w0 * n0[0]], c), C = this._v(b, [x + C0 * r1, y1, z + S0 * r1], [q0 * n1[0], n1[1], w0 * n1[0]], c), D = this._v(b, [x + C1 * r1, y1, z + S1 * r1], [q1 * n1[0], n1[1], w1 * n1[0]], c);
        if (r0 > 1e-4) b.i.push(A, B, C); if (r1 > 1e-4) b.i.push(A, C, D); } }
  }
  kugel(k, x, y, z, r, col, n = 10, sy = 1) { const p = [], m = Math.max(4, n >> 1); for (let i = 0; i <= m; i++) { const t = -Math.PI / 2 + Math.PI * i / m; p.push([i === 0 || i === m ? 0 : Math.cos(t) * r, y + Math.sin(t) * r * sy]); } this.dreh(k, x, z, p, n, col); }
  zyl(k, x, z, y0, y1, r, col, n = 12, r1 = r, deckel = true) { this.dreh(k, x, z, deckel ? [[r, y0], [r1, y1], [0, y1]] : [[r, y0], [r1, y1]], n, col); }

  /**
   * Wand von a nach b (von außen gesehen links nach rechts). top: Zahl oder [[s,y],...] (fertige Linie). fenster: [{s, y, w, h, k, band, bw, blende, m:[nx,ny], tief, rahmen, loggia, voll, leer, pfad}] mit s = Mitte ab a, y = Unterkante (absolut).
   * band: Farbe oder [innen, außen] (Mosaik um die Öffnung). kappe: Farbe der Abdeckung oder null. innen: Höhe des Dachs dahinter (Brüstungsrückseite).
   */
  wand({ a, b, y0, top, fenster = [], k = 'putz', col = '#e8e6e0', kappe = '#3c3a38', dick = .34, innen, vor = 0, feld }) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-r[1], r[0]], P = (s, y, o = 0) => [a[0] + r[0] * s + n[0] * (o + vor), y, a[1] + r[1] * s + n[1] * (o + vor)], N = [n[0], 0, n[1]], T = typeof top === 'number' ? [[0, top], [L, top]] : top;
    const loch = fenster.map((f) => { f.p = f.pfad ?? form(f.k ?? 'rect', f.w, f.h, f.sg).map(([x, y]) => [x + f.s, y + f.y]); return f.p; });
    this.poly(k, [[0, y0], [L, y0], ...T.slice().reverse()], loch, (s, y) => P(s, y), N, col);
    for (const f of fenster) this.fenster(f, P, N, col);
    if (vor > 0) { this.quad(k, P(L, y0), P(L, y0, -vor), P(L, T[T.length - 1][1], -vor), P(L, T[T.length - 1][1]), col); this.quad(k, P(0, y0, -vor), P(0, y0), P(0, T[0][1]), P(0, T[0][1], -vor), col); }
    if (kappe) for (let i = 1; i < T.length; i++) { const [s0, h0] = T[i - 1], [s1, h1] = T[i]; if (s1 - s0 < 1e-3) continue; this.quad('metall', P(s0, h0 + .05, .07), P(s1, h1 + .05, .07), P(s1, h1 + .05, -dick), P(s0, h0 + .05, -dick), kappe); this.quad('metall', P(s0, h0 - .05, .07), P(s1, h1 - .05, .07), P(s1, h1 + .05, .07), P(s0, h0 + .05, .07), kappe); if (innen != null) this.quad(k, P(s1, innen, -dick), P(s0, innen, -dick), P(s0, h0 + .05, -dick), P(s1, h1 + .05, -dick), col); }
    return { P, N, L, r, n, loch, T };
  }
  /** Leibung, Scheibe, Rahmen, Sprossen, Mosaikband */
  fenster(f, P, N, col) {
    const p = f.p, n = p.length, d = f.tief ?? .24, rc = f.rahmen ?? '#2b2624', leib = f.leibung ?? '#f1efe9', k = f.kl ?? 'putz';
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; this.quad(k, P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], -d), P(a[0], a[1], -d), leib); }
    if (f.loggia) { this.poly('putz', p, null, (s, y) => P(s, y, -d), N, f.loggia); }
    else if (!f.leer) {
      if (f.voll) this.poly(f.vk ?? 'holz', p, null, (s, y) => P(s, y, -d + .02), N, f.voll); else this.poly('scheibe', p, null, (s, y) => P(s, y, -d + .02), N);
      const q = versatz(p, -(f.rb ?? .075)); for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad('metall', P(...p[i], -d + .07), P(...p[j], -d + .07), P(...q[j], -d + .07), P(...q[i], -d + .07), rc); }
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of q) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const W = x1 - x0, H = y1 - y0, [nx, ny] = f.m ?? [Math.max(1, Math.round(W / .62)), H > 1.1 ? 2 : 1], e = .03, spann = (v, ax) => { let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n], u = a[ax] - v, w = b[ax] - v; if (u * w <= 0 && u !== w) { const t = u / (u - w), o = a[1 - ax] + (b[1 - ax] - a[1 - ax]) * t; lo = Math.min(lo, o); hi = Math.max(hi, o); } } return hi > lo ? [lo, hi] : null; };
      for (let i = 1; i < nx; i++) { const v = x0 + W * i / nx, g = spann(v, 0); if (g) this.quad('metall', P(v - e, g[0], -d + .065), P(v + e, g[0], -d + .065), P(v + e, g[1], -d + .065), P(v - e, g[1], -d + .065), rc); }
      for (let i = 1; i < ny; i++) { const v = y0 + H * (ny === 2 ? .66 : i / ny), g = spann(v, 1); if (g) this.quad('metall', P(g[0], v - e, -d + .06), P(g[1], v - e, -d + .06), P(g[1], v + e, -d + .06), P(g[0], v + e, -d + .06), rc); }
      if (f.blende) { const h = H * (f.bh ?? .6), a = spann(y1 - h * .5, 1) ?? [x0, x1]; this.quad('keramik', P(a[0], y1 - h, -d + .09), P(a[1], y1 - h, -d + .09), P(a[1], y1 - .04, -d + .09), P(a[0], y1 - .04, -d + .09), f.blende); }
    }
    if (f.band) { const R = [f.band].flat(), B = [f.bw ?? .28].flat(); let i0 = p, o = .0; R.forEach((c, j) => { const w = B[j] ?? B[0], g = j === R.length - 1 ? (f.wackel ?? .05) : 0, i1 = versatz(p, (o += w)).map(([x, y]) => [x + (this.r() - .5) * g * 2, y + (this.r() - .5) * g * 2]), t = .035 + j * .004; for (let i = 0; i < n; i++) { const q = (i + 1) % n; this.quad('mosaik', P(...i0[q], t), P(...i0[i], t), P(...i1[i], t), P(...i1[q], t), ton(c, .92 + this.r() * .14)); if (f.kante && j === R.length - 1) this.quad('mosaik', P(...i1[i], 0), P(...i1[q], 0), P(...i1[q], t), P(...i1[i], t), c); } i0 = i1; }); }
  }
  /** einzelne Scherben in anderer Farbe auf eine Scherbenwand streuen */
  streu(W, y0, y1, n, farben, meide = [], s0 = 0, s1 = W.L) { for (let i = 0; i < n; i++) { const w = .16 + this.r() * .4, h = .22 + this.r() * .5, s = s0 + this.r() * (s1 - s0 - w), y = y0 + this.r() * (y1 - y0 - h), t = .014 + this.r() * .02; if (meide.some((p) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z] of p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); } return s < b + .1 && s + w > a - .1 && y < d + .1 && y + h > c - .1; })) continue; this.quad('scherben', W.P(s, y, t), W.P(s + w, y, t), W.P(s + w, y + h, t), W.P(s, y + h, t), farben[this.r() * farben.length | 0]); } }

  /** Keramiksäule: Folge von Gliedern [[halbmesser, höhe, farbe, bauch?], ...] ab y */
  saeule(x, z, y, glieder, n = 9, fuss) { let h = y; if (fuss) { this.box('scherben', x, h, z, fuss[0], fuss[1], fuss[0], fuss[2] ?? '#9a4a34'); h += fuss[1]; } for (const [r, l, c, b] of glieder) { const p = [[r * .86, h]], m = b ? 4 : 1; for (let i = b ? 0 : 1; i <= m; i++) { const t = i / m; p.push(b ? [r * (.55 + .45 * Math.sin(Math.PI * (.12 + .76 * t))), h + l * t] : [r * .86, h + l]); } if (b) p.shift(); this.dreh(c === 'gold' ? 'gold' : 'keramik', x, z, p, n, c === 'gold' ? '#ffffff' : c); h += l; } this.dreh('keramik', x, z, [[glieder.at(-1)[0] * .86, h], [0, h]], n, glieder.at(-1)[2] === 'gold' ? '#d9ae4a' : glieder.at(-1)[2]); return h; }
  /** Geländer entlang Punkten [[x,z],...] in Höhe y */
  gelaender(pts, y, o = {}) { const h = o.h ?? 1.05, c = o.col ?? '#2d2b2a', k = o.k ?? 'metall', f = typeof y === 'function' ? y : () => y; for (let i = 1; i < pts.length; i++) { const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / (o.feld ?? 1.6))), at = (t) => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t], hy = (t) => o.welle ? h + Math.sin(t * L * 1.1) * o.welle : h;
      for (let j = i > 1 ? 1 : 0; j <= n; j++) { const [x, z] = at(j / n), Y = f(x, z); this.stab(k, [x, Y, z], [x, Y + hy(j / n) + .02, z], .024, c, 4); }
      const m = o.welle ? Math.round(n * 1.5) : n; for (let j = 0; j < m; j++) { const A = at(j / m), B = at((j + 1) / m), a = f(...A), b = f(...B); this.stab(k, [A[0], a + hy(j / m), A[1]], [B[0], b + hy((j + 1) / m), B[1]], .03, c, 3); if (o.mitte !== false) this.stab(k, [A[0], a + hy(j / m) * .5, A[1]], [B[0], b + hy((j + 1) / m) * .5, B[1]], .015, c, 3); }
      if (o.stab) for (let j = 1; j < L / .14; j++) { const t = j * .14 / L; if (t >= 1) break; const [x, z] = at(t), Y = f(x, z); this.stab(k, [x, Y + .08, z], [x, Y + hy(t), z], .011, c, 3); }
      if (o.kreuz) for (let j = 0; j < n; j++) { const A = at(j / n), B = at((j + 1) / n); this.stab(k, [A[0], f(...A) + .08, A[1]], [B[0], f(...B) + hy((j + 1) / n), B[1]], .012, c, 3); this.stab(k, [A[0], f(...A) + hy(j / n), A[1]], [B[0], f(...B) + .08, B[1]], .012, c, 3); }
      if (o.sperre !== false) this.mauer(x0, z0, x1, z1, .12, f(x0, z0), f(x0, z0) + h); } }
  /** Treppe von (x0,z0,y0) nach (x1,z1,y1), Breite w; Stufen sichtbar, Kollision als Rampe */
  treppe(k, x0, z0, y0, x1, z1, y1, w, col, o = {}) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round((y1 - y0) / (o.stufe ?? .19))), rot = Math.atan2(-(z1 - z0), x1 - x0), dx = (x1 - x0) / L, dz = (z1 - z0) / L;
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = y0 + (y1 - y0) * (i + 1) / n; if (o.massiv) this.box(k, x0 + dx * L * t, y0 - (o.unter ?? 0), z0 + dz * L * t, L / n, y - y0 + (o.unter ?? 0), w, col, { rot }); else this.box(k, x0 + dx * L * t, y - .06, z0 + dz * L * t, L / n + .04, .06, w, col, { rot, unten: true }); }
    if (!o.massiv) for (const s of [-1, 1]) { const px = -dz * s * w / 2, pz = dx * s * w / 2; this.stab(o.wk ?? 'metall', [x0 + px, y0, z0 + pz], [x1 + px, y1 - .04, z1 + pz], .07, o.wange ?? '#4a4744', 4); }
    const u = [-dz * w / 2, dx * w / 2], pts = [x0 - u[0], z0 - u[1], x1 - u[0], z1 - u[1], x1 + u[0], z1 + u[1], x0 + u[0], z0 + u[1]], [X0, Z0] = this.w(x0, z0), [Dx, Dz] = [dx * this.c + dz * this.s, -dx * this.s + dz * this.c]; this.poly3(pts, y0 - .6, y1, { walkable: true, kind: 'treppe', top: (X, Z) => { const t = ((X - X0) * Dx + (Z - Z0) * Dz) / L; return y0 + (y1 - y0) * Math.min(1, Math.max(0, t * (1 + 1 / n) + .0)); } });
    if (o.gelaender) for (const s of o.gelaender === 1 ? [1] : o.gelaender === -1 ? [-1] : [-1, 1]) { const px = -dz * s * w / 2, pz = dx * s * w / 2; for (const t of [0, .33, .66, 1]) this.stab('metall', [x0 + (x1 - x0) * t + px, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t + pz], [x0 + (x1 - x0) * t + px, y0 + (y1 - y0) * t + 1, z0 + (z1 - z0) * t + pz], .022, o.gc ?? '#3a3836', 4); this.stab('metall', [x0 + px, y0 + 1, z0 + pz], [x1 + px, y1 + 1, z1 + pz], .028, o.gc ?? '#3a3836', 5); }
  }

  // --- Laub ---
  /** Blattballen: n Karten auf einem Ellipsoid */
  ballen(x, y, z, rx, ry, n, s, col = '#ffffff') { const b = this.t('laub'), r = this.r; for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - u * u), d = .55 + r() * .45, nx = q * Math.cos(a), ny = u, nz = q * Math.sin(a), px = x + nx * rx * d, py = y + ny * ry * d, pz = z + nz * rx * d, w = s * (.75 + r() * .5), t = r() * 6.283, h = Math.abs(ny) > .8 ? [1, 0, 0] : [0, 1, 0]; let U = [ny * h[2] - nz * h[1], nz * h[0] - nx * h[2], nx * h[1] - ny * h[0]]; const l = Math.hypot(...U); U = U.map((v) => v / l); const V = [ny * U[2] - nz * U[1], nz * U[0] - nx * U[2], nx * U[1] - ny * U[0]], ct = Math.cos(t) * w, st = Math.sin(t) * w, A = [U[0] * ct + V[0] * st, U[1] * ct + V[1] * st, U[2] * ct + V[2] * st], B = [V[0] * ct - U[0] * st, V[1] * ct - U[1] * st, V[2] * ct - U[2] * st], c = ton(col, .62 + .38 * (.5 + .5 * ny) * (.7 + .6 * d) + r() * .12), N = [nx * .8, ny * .8 + .35, nz * .8], v = (e, f, g, h2) => this._v(b, [px + A[0] * e + B[0] * f, py + A[1] * e + B[1] * f, pz + A[2] * e + B[2] * f], N, c, g, h2), i0 = v(-1, -1, 0, 0); v(1, -1, 1, 0); v(1, 1, 1, 1); v(-1, 1, 0, 1); b.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); } }
  /** kleiner Baum: Höhe h, Kronenbreite w */
  baum(x, y, z, h, w = h * .5, col = '#ffffff', n = 46) { const r = this.r, k = .16 * h, lx = (r() - .5) * k, lz = (r() - .5) * k, bc = '#77604a'; this.stab('holz', [x, y - .2, z], [x + lx * .5, y + h * .45, z + lz * .5], .025 + h * .012, bc, 5, .02 + h * .008); this.stab('holz', [x + lx * .5, y + h * .45, z + lz * .5], [x + lx, y + h * .85, z + lz], .02 + h * .008, bc, 4, .012); for (let i = 0; i < 3; i++) { const a = r() * 6.28; this.stab('holz', [x + lx * .5, y + h * (.42 + i * .1), z + lz * .5], [x + lx + Math.cos(a) * w * .35, y + h * (.62 + i * .1), z + lz + Math.sin(a) * w * .35], .018 + h * .003, bc, 3, .008); } const m = Math.max(3, Math.round(3 + h * .4)); for (let i = 0; i < m; i++) { const a = i / m * 6.28 + r(), t = i === 0 ? 0 : .6; this.ballen(x + lx + Math.cos(a) * w * .27 * t, y + h * (i === 0 ? .82 : .58 + r() * .2), z + lz + Math.sin(a) * w * .27 * t, w * .3, h * .17, Math.ceil(n / m), .16 + w * .13, col); } }
  busch(x, y, z, w, h, col = '#ffffff', n = 16) { this.ballen(x, y + h * .45, z, w * .42, h * .42, n, .12 + w * .2, col); }
  /** Grasbüschel */
  halme(x, y, z, h, col = '#c9d58a', n = 5) { for (let i = 0; i < n; i++) { const a = this.r() * 6.28, d = this.r() * .12, l = h * (.6 + this.r() * .5), dx = Math.cos(a), dz = Math.sin(a); const A = [x + dx * d - dz * .02, y, z + dz * d + dx * .02], B = [x + dx * d + dz * .02, y, z + dz * d - dx * .02], C = [x + dx * (d + l * .45), y + l, z + dz * (d + l * .45)]; this.tri('gruen', A, B, C, col); this.tri('gruen', B, A, C, col); } }

  // --- Kollision (örtliche Koordinaten) ---
  k(c) { this.col.push(this.ctx.world.addCollider(c)); return this.col.at(-1); }
  kasten(x, z, w, d, y0, y1, o = {}) { const [X, Z] = this.w(x, z); return this.k({ type: 'box', x: X, z: Z, w, d, rot: (o.rot ?? 0) + this.rot, y0, y1, ...o, ...{ rot: (o.rot ?? 0) + this.rot } }); }
  kreis(x, z, r, y0, y1, o = {}) { const [X, Z] = this.w(x, z); return this.k({ type: 'circle', x: X, z: Z, r, y0, y1, ...o }); }
  /** pts flach [x,z,...] oder [[x,z],...] */
  poly3(pts, y0, y1, o = {}) { const f = pts.flat(), q = []; for (let i = 0; i < f.length; i += 2) q.push(...this.w(f[i], f[i + 1])); return this.k({ type: 'poly', pts: q, y0, y1, ...o }); }
  mauer(x0, z0, x1, z1, d, y0, y1, o = {}) { const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L * d / 2, dz = (z1 - z0) / L * d / 2; return this.poly3([x0 + dz, z0 - dx, x1 + dz, z1 - dx, x1 - dz, z1 + dx, x0 - dz, z0 + dx], y0, y1, o); }

  /** Interaktion an örtlicher Stelle */
  tu(x, z, y, label, action, o = {}) { const [X, Z] = this.w(x, z); return this.ctx.interact?.add?.({ x: X, z: Z, y, r: 2.2, label: typeof label === 'string' ? { de: label } : label, key: 'use', action, ...o }); }
  /** Spieler versetzen: örtlich */
  setze(x, z, h, y) { const [X, Z] = this.w(x, z), { player, ui } = this.ctx; const go = () => player?.teleport?.(X, Z, this.a(h), y); const f = ui?.fade?.(true, 260); if (f?.then) f.then(() => { go(); ui.fade(false, 320); }); else go(); }

  dreiecke() { let n = 0; for (const b of this.T.values()) n += b.i.length / 3; return n; }
  fertig(name) {
    const g = new THREE.Group(); g.name = name; g.position.set(this.x, 0, this.z); g.rotation.y = this.rot;
    for (const [k, b] of this.T) { if (!b.i.length) continue; const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); if (b.m.map || b.uv || b.data?.uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); q.setIndex(b.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(b.i, 1) : new THREE.Uint16BufferAttribute(b.i, 1)); q.computeBoundingSphere(); const m = new THREE.Mesh(q, b.m); m.name = name + ':' + k; Object.assign(m.userData, b.data); if (k === 'laub') m.castShadow = m.receiveShadow = true; g.add(m); }
    for (const o of this.extra) g.add(o); this.T.clear(); return g;
  }
}

// Netzbau für Figuren: Ringe, Kugeln, Streifen auf Körperflächen. Eckpunktfarben (Alpha = matt), Hautgewichte, weiche Normalen je Teil.
import * as THREE from 'three';
const TAU = Math.PI * 2, { sin, cos, abs, max, min, sqrt } = Math, _c = new THREE.Color(), cols = new Map(); let nid = 1;
/** Farbe: hex, gloss 0 matt … 1 glänzend, slot > 0: Farbe kommt in der Menge aus der Palette */
export function C(hex, gloss = 0, slot = 0) { if (hex?.id) return hex; const k = hex + '/' + gloss + '/' + slot; let c = cols.get(k); if (!c) { _c.set(hex); c = { id: nid++, r: _c.r, g: _c.g, b: _c.b, a: 1 - gloss, s: slot }; cols.set(k, c); } return c; }
/** dunkler/heller, behält Slot */
export function dk(c, m, gloss) { const k = c.id + '*' + m + '/' + gloss; let o = cols.get(k); if (!o) { o = { id: nid++, r: min(1, c.r * m), g: min(1, c.g * m), b: min(1, c.b * m), a: gloss == null ? c.a : 1 - gloss, s: c.s }; cols.set(k, o); } return o; }
export function mixc(a, b, t) { const k = a.id + '~' + b.id + '/' + t; let o = cols.get(k); if (!o) { o = { id: nid++, r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t, a: a.a, s: 0 }; cols.set(k, o); } return o; }
export const interp = (R, h) => { if (h <= R[0].h) return { ...R[0], h }; for (let i = 1; i < R.length; i++) if (h <= R[i].h) { const a = R[i - 1], b = R[i], t = (h - a.h) / (b.h - a.h || 1), m = (k) => (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t; return { h, x: m('x'), f: m('f'), b: m('b'), cx: m('cx'), cz: m('cz') }; } return { ...R[R.length - 1], h }; };
export const grow = (r, o) => ({ ...r, x: r.x + o, f: r.f + o, b: (r.b ?? r.f) + o });
/** Punkt auf der Körperfläche: Winkel a (0 vorn, + nach rechts), Höhe h, Abstand off */
export const surf = (R, h, a, off = 0) => { const r = interp(R, h), s = sin(a), c = cos(a); return [(r.cx || 0) + (r.x + off) * s, h, (r.cz || 0) - (c > 0 ? r.f + off : (r.b ?? r.f) + off) * c]; };

export class Geo {
  constructor(lod = 0, slots = false) { this.lod = lod; this.slots = slots; this.p = []; this.n = []; this.c = []; this.i = []; this.si = []; this.sw = []; this.sl = []; this.tris = 0; this.fine = lod === 0; }
  s(n) { return max(4, Math.round(n * (this.lod ? [0, .56, .45][this.lod] : n < 8 || this.rund ? 1 : n < 18 ? .8 : .86))); }
  /** rows × seg Punkte aus fn(i, j) -> [x,y,z]; col Farbe oder (i, j) -> Farbe; hard: Zeilen mit harter Kante */
  grid(rows, seg, fn, { col, w, wrap = true, cap0, cap1, hard, tint, out } = {}) {
    const m = wrap ? seg : seg + 1, P = [], F = [], cf = typeof col === 'function' ? col : () => col, grp = []; let g = 0;
    for (let i = 0; i < rows; i++) { if (i && hard?.(i)) g++; grp.push(g); for (let j = 0; j < m; j++) { const q = fn(i, j); P.push(q[0], q[1], q[2]); } }
    const mid = (i) => { let x = 0, y = 0, z = 0; for (let j = 0; j < m; j++) { const k = (i * m + j) * 3; x += P[k]; y += P[k + 1]; z += P[k + 2]; } return [x / m, y / m, z / m]; };
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < seg; j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m, o = cf(i, j); F.push([a, c, b, o, grp[i]], [b, c, d, o, grp[i]]); }
    if (cap0) { const q = cap0 === true ? mid(0) : cap0, k = P.length / 3; P.push(...q); for (let j = 0; j < seg; j++) F.push([k, j, (j + 1) % m, cf(0, j), hard?.(0) ? 99 : 0]); }
    if (cap1) { const q = cap1 === true ? mid(rows - 1) : cap1, k = P.length / 3, r = (rows - 1) * m; P.push(...q); for (let j = 0; j < seg; j++) F.push([k, r + (j + 1) % m, r + j, cf(max(0, rows - 2), j), hard?.(rows - 1) ? 98 : grp[max(0, rows - 2)]]); }
    this.emit(P, F, w, tint, out); return this;
  }
  emit(P, F, w, tint, out) {
    const n = P.length / 3, m = F.length; let cx = 0, cy = 0, cz = 0, vol = 0; if (out) [cx, cy, cz] = out; else { for (let i = 0; i < n; i++) { cx += P[i * 3]; cy += P[i * 3 + 1]; cz += P[i * 3 + 2]; } cx /= n; cy /= n; cz /= n; }
    const gm = [], cm = [], fg = new Int32Array(m), fc = new Int32Array(m), fn = new Float64Array(m * 3); // Gruppen und Farben dicht nummerieren
    for (let i = 0; i < m; i++) { const f = F[i], a = f[0] * 3, b = f[1] * 3, c = f[2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; fn[i * 3] = x; fn[i * 3 + 1] = y; fn[i * 3 + 2] = z; vol += x * (P[a] - cx) + y * (P[a + 1] - cy) + z * (P[a + 2] - cz); let g = gm.indexOf(f[4]); if (g < 0) g = gm.push(f[4]) - 1; fg[i] = g; let k = cm.indexOf(f[3]); if (k < 0) k = cm.push(f[3]) - 1; fc[i] = k; }
    const G = gm.length, K = cm.length, N = new Float64Array(n * G * 3), V = new Int32Array(n * G * K).fill(-1), sg = vol < 0 ? -1 : 1, thin = (i) => abs(fn[i * 3]) + abs(fn[i * 3 + 1]) + abs(fn[i * 3 + 2]) < 1e-10;
    for (let i = 0; i < m; i++) if (!thin(i)) for (let k = 0; k < 3; k++) { const q = (F[i][k] * G + fg[i]) * 3; N[q] += fn[i * 3] * sg; N[q + 1] += fn[i * 3 + 1] * sg; N[q + 2] += fn[i * 3 + 2] * sg; }
    const vert = (pi, c, g) => {
      const e = pi * G + g, key = e * K + c; let v = V[key]; if (v >= 0) return v; v = V[key] = this.p.length / 3; const o = cm[c], x = P[pi * 3], y = P[pi * 3 + 1], z = P[pi * 3 + 2], a = N[e * 3], b = N[e * 3 + 1], d = N[e * 3 + 2], l = 1 / (Math.sqrt(a * a + b * b + d * d) || 1); this.p.push(x, y, z); this.n.push(a * l, b * l, d * l);
      const k = .87 + .13 * (b * l * .5 + .5); let r = o.r * k, gg = o.g * k, bb = o.b * k; if (tint) { const t = tint(x, y, z); r *= t[0]; gg *= t[1]; bb *= t[2]; } this.c.push(sqrt(min(1, r)), sqrt(min(1, gg)), sqrt(min(1, bb)), o.a); this.sl.push(o.s);
      if (typeof w === 'number') { this.si.push(w, 0, 0, 0); this.sw.push(1, 0, 0, 0); return v; } const q = w(x, y, z); if (q.length <= 4) { const s = q[1] + (q[3] ?? 0) || 1; this.si.push(q[0], q[2] ?? 0, 0, 0); this.sw.push(q[1] / s, (q[3] ?? 0) / s, 0, 0); return v; }
      const W = []; for (let i = 0; i < q.length; i += 2) if (q[i + 1] > .004) W.push([q[i], q[i + 1]]); if (W.length > 4) { W.sort((A, D) => D[1] - A[1]); W.length = 4; } let s = 0; for (const e2 of W) s += e2[1]; for (let i = 0; i < 4; i++) { this.si.push(W[i]?.[0] ?? 0); this.sw.push(W[i] ? W[i][1] / s : 0); } return v; };
    for (let i = 0; i < m; i++) { if (thin(i)) continue; const f = F[i], a = vert(f[0], fc[i], fg[i]), b = vert(f[1], fc[i], fg[i]), c = vert(f[2], fc[i], fg[i]); if (sg > 0) this.i.push(a, b, c); else this.i.push(a, c, b); this.tris++; }
  }
  /** Schlauch aus Ringen {h, x, f, b, cx, cz, c Farbe ab hier, hard}; axis 'y' | 'z' | 'x'; mod(a, i) -> Radiusfaktor */
  loft(R, { seg = 12, axis = 'y', col, w, cap0 = true, cap1 = true, mod, tint, a0 = 0 } = {}) {
    let R0 = R; if (this.lod && !mod && R.length > 4) { const k = [R[0]]; for (let i = 1; i < R.length - 1; i++) { const a = k[k.length - 1], q = R[i], z = R[i + 1], t = (q.h - a.h) / (z.h - a.h || 1), e = abs(a.x + (z.x - a.x) * t - q.x) + abs((a.f ?? a.x) + ((z.f ?? z.x) - (a.f ?? a.x)) * t - (q.f ?? q.x)) + abs((a.cz || 0) + ((z.cz || 0) - (a.cz || 0)) * t - (q.cz || 0)); if (q.c || q.hard || z.c || z.hard || e > (this.lod > 1 ? .012 : .006) || abs(z.h - a.h) > .24) k.push(q); } k.push(R[R.length - 1]); R = k; } const ix = R === R0 ? null : R.map((r) => R0.indexOf(r));
    const n = this.s(seg), last = []; let c = col; for (const r of R) { if (r.c) c = r.c; last.push(c); }
    const pt = (i, j) => { const r = R[i], a = (j / n + a0) * TAU, m = mod ? mod(a, i, r) : 1, s = sin(a) * m, k = cos(a) * m, u = (r.cx || 0) + r.x * s, v = (r.cz || 0) - (k > 0 ? r.f ?? r.x : r.b ?? r.f ?? r.x) * k; return axis === 'y' ? [u, r.h, v] : axis === 'z' ? [u, -v, r.h] : [r.h, -v, u]; };
    return this.grid(R.length, n, pt, { col: typeof col === 'function' ? (i, j) => col(ix ? ix[i] : i, (j + .5) / n * TAU, R[i]) ?? last[i] : (i) => last[i], w, cap0, cap1, hard: (i) => R[i].hard, tint });
  }
  ball(x, y, z, rx, ry, rz, { seg = 8, rows = 5, col, w, rot, tint, y0 = -1, y1 = 1 } = {}) {
    const n = this.s(seg), m = max(3, this.lod ? rows - 1 : rows), a0 = Math.asin(y0), a1 = Math.asin(y1), q = rot && (rot.isQuaternion ? rot : new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ'))), v = new THREE.Vector3(), P = (sx, sy, sz) => { v.set(sx * rx, sy * ry, sz * rz); if (q) v.applyQuaternion(q); return [x + v.x, y + v.y, z + v.z]; };
    return this.grid(m, n, (i, j) => { const t = a0 + (a1 - a0) * (y0 > -1 ? i / m : (i + 1) / (m + 1)), a = j / n * TAU, c = cos(t); return P(c * sin(a), sin(t), -c * cos(a)); }, { col, w, cap0: P(0, y0, 0), cap1: P(0, y1, 0), tint });
  }
  /** gewölbte Scheibe mit Blick -z (rot dreht sie) */
  disc(x, y, z, rx, ry, dome, { seg = 8, col, w, rot, tint } = {}) { const n = this.s(seg), c = cos(rot?.[1] ?? 0), s = sin(rot?.[1] ?? 0); return this.grid(1, n, (i, j) => { const a = j / n * TAU, X = sin(a) * rx; return [x + X * c, y + cos(a) * ry, z - X * s]; }, { col, w, cap1: [x - s * dome, y, z - c * dome], tint, out: [x + s * .05, y, z + c * .05] }); }
  /** Stab von a nach b */
  rod(a, b, ra, rb, { seg = 6, col, w, tint } = {}) { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), L = D.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().divideScalar(L || 1)), v = new THREE.Vector3(), n = this.s(seg); return this.grid(2, n, (i, j) => { const t = j / n * TAU, r = i ? rb : ra; v.set(sin(t) * r, i * L, -cos(t) * r).applyQuaternion(q).add(A); return [v.x, v.y, v.z]; }, { col, w, cap0: true, cap1: true, hard: () => true, tint }); }
  /** Quader mit gebrochenen Kanten */
  box(x, y, z, w2, h2, d2, { col, w, rot, r = .2 } = {}) {
    const q = rot && new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')), v = new THREE.Vector3(), sh = [[-1, -1], [1, -1], [1, 1], [-1, 1]], R = r * min(w2, h2, d2), k = [[-h2, 1], [-h2 + R, 0], [h2 - R, 0], [h2, 1]], rows = this.lod ? [[-h2, 0], [h2, 0]] : k;
    return this.grid(rows.length, 8, (i, j) => { const [a, b] = sh[j >> 1], [y0, e] = rows[i], ww = w2 - e * R, dd = d2 - e * R, o = j % 2; const cx = a * (ww - ((a * b > 0) === (o === 0) ? 0 : R * .6)), cz = b * (dd - ((a * b > 0) === (o === 0) ? R * .6 : 0)); v.set(cx, y0, cz); if (q) v.applyQuaternion(q); return [x + v.x, y + v.y, z + v.z]; }, { col, w, cap0: true, cap1: true, hard: () => true });
  }
  /** Fläche auf einer Körperform: rows [[h, a0, a1], …] */
  strip(R, rows, off, col, { w, n = 2, tint } = {}) { if (!this.fine) return this; const q = []; rows.forEach((r, i) => { if (i) { const p = rows[i - 1], mid = R.filter((g) => (g.h - p[0]) * (g.h - r[0]) < -1e-6); if (r[0] < p[0]) mid.reverse(); for (const g of mid) { const t = (g.h - p[0]) / (r[0] - p[0]); q.push([g.h, p[1] + (r[1] - p[1]) * t, p[2] + (r[2] - p[2]) * t, (p[3] ?? 0) + ((r[3] ?? 0) - (p[3] ?? 0)) * t]); } } q.push(r); }); rows = q; let y = 0; for (const r of rows) y += r[0] / rows.length; return this.grid(rows.length, n, (i, j) => { const [h, a, b, o = 0] = rows[i]; return surf(R, h, a + (b - a) * j / n, off + o); }, { col, w, wrap: false, tint, out: [0, y, 0] }); }
  /** umlaufendes Band */
  band(R, h0, h1, off, col, { w, seg = 14, mod } = {}) { const a = interp(R, h0), b = interp(R, h1), g = (r, o, h) => ({ ...grow(r, o), h, hard: true }); return this.loft([g(a, off - .012, h0), g(a, off, h0), g(b, off, h1), g(b, off - .012, h1)], { seg, col, w, cap0: false, cap1: false, mod }); }
  build() {
    const g = new THREE.BufferGeometry(), n = this.p.length / 3, nn = new Int8Array(n * 4), cc = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) nn[i * 4 + k] = Math.round(this.n[i * 3 + k] * 127); let s = 0, q = 0; for (let k = 0; k < 4; k++) { cc[i * 4 + k] = Math.round(this.c[i * 4 + k] * 255); s += sw[i * 4 + k] = Math.round(this.sw[i * 4 + k] * 255); if (this.sw[i * 4 + k] > this.sw[i * 4 + q]) q = k; } sw[i * 4 + q] += 255 - s; }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(cc, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(this.si), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); if (this.slots) g.setAttribute('slot', new THREE.BufferAttribute(new Uint8Array(this.sl), 1));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, 0), 1.35); g.boundingBox = new THREE.Box3(new THREE.Vector3(-.6, 0, -.6), new THREE.Vector3(.6, 1.95, .6)); g.userData.shared = true; return g;
  }
}

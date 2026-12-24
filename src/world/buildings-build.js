// Baut aus Gebäudedaten einer Kachel fertige Geometrie (läuft im Worker, ohne three.js, ohne DOM).
// Vertexformat (28 Byte), gelesen von buildings-shader.js:
//   pos  Int16x4  x,y,z in 1/S m relativ zur Kachelmitte; w = Türmitte auf der Wand in cm (-1 keine)
//   nor  Int8x4n  Normale; w*127 = Giebelhöhe über der Traufe in 0,25 m
//   uv   Int16x4  u (m entlang), v (m über Erdgeschossboden bzw. dachaufwärts), L Wandlänge, H Traufhöhe; alles in cm
//   m    Uint8x4  Stil-Nr, Geschosse, Fensterachsen, Schalter (1 Laden, 2 Straßenseite, 4 Tür, 8 Tore, 64/128 Oberfläche); bei Läden Geschosse + 32 * Auslage
//   col  Uint8x4n Farbe (sRGB), Zufallszahl des Hauses
import { ordnen } from '../gfx/stuecke.js';
export const STYLE = { EFH: 0, GRUENDER: 1, PLATTE: 2, ALT: 3, HALLE: 4, OEFF: 5, KIRCHE: 6, GARAGE: 7, LADEN: 8, INDUSTRIE: 9, GLATT: 10, MFH: 11, GAUBE: 14, ZIEGEL: 20, BIBER: 21, SCHIEFER: 22, BLECH: 23, BITUMEN: 24, WELLE: 25, DACHFENSTER: 30, SOLAR: 31, HAUSNR: 32, METALL: 35, MARKISE: 36 };
const FL = { SHOP: 1, STREET: 2, DOOR: 4, GATE: 8, STUCK: 16, FACHWERK: 32, BRICK: 64, CLAD: 128, WOOD: 192 };
const SP = { 0: 3.1, 1: 2.35, 2: 3, 3: 2.25, 5: 2.75, 6: 4.6, 8: 3.2, 9: 4.2, 11: 2.9 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export function rnd(i, k) { let n = Math.imul(i + 1, 374761393) + Math.imul(k + 7, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); return ((n ^ n >>> 16) >>> 0) / 4294967296; }
export function pip(p, x, z) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }

/** wachsender Puffer für das Vertexformat */
export class Buf {
  constructor(S, ox, oz) { this.S = S; this.ox = ox; this.oz = oz; this.n = this.ni = 0; this._alloc(4096, 6144); this.b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; this.nx = this.nz = 0; this.ny = 1; this.mat(10); this.col([200, 200, 200], 0); }
  _alloc(c, ci) { const g = (o, C, l) => { const a = new C(l); if (o) a.set(o); return a; }; if (c) { this.cap = c; this.pos = g(this.pos, Int16Array, c * 4); this.nor = g(this.nor, Int8Array, c * 4); this.uv = g(this.uv, Int16Array, c * 4); this.m = g(this.m, Uint8Array, c * 4); this.c = g(this.c, Uint8Array, c * 4); } if (ci) { this.capi = ci; this.idx = g(this.idx, Uint32Array, ci); } }
  mat(id, st = 1, nc = 0, fl = 0, L = 0, H = 0, door = -1, rise = 0) { this.m0 = id; this.m1 = clamp(st, 0, 255); this.m2 = clamp(nc, 0, 255); this.m3 = fl; this.L = clamp(L * 100, 0, 32767); this.H = clamp(H * 100, 0, 32767); this.door = door < 0 ? -1 : Math.round(door * 100); this.rise = clamp(Math.round(rise * 4), 0, 127); return this; }
  col(c, s) { this.r = c[0]; this.g = c[1]; this.bl = c[2]; if (s != null) this.s = s; return this; }
  norm(x, y, z) { const l = Math.hypot(x, y, z) || 1; this.nx = x / l; this.ny = y / l; this.nz = z / l; return this; }
  v(x, y, z, u = 0, v = 0) {
    if (this.n >= this.cap) this._alloc(this.cap * 2); const k = this.n * 4, S = this.S, b = this.b;
    this.pos[k] = Math.round((x - this.ox) * S); this.pos[k + 1] = Math.round(y * S); this.pos[k + 2] = Math.round((z - this.oz) * S); this.pos[k + 3] = this.door;
    this.nor[k] = Math.round(this.nx * 127); this.nor[k + 1] = Math.round(this.ny * 127); this.nor[k + 2] = Math.round(this.nz * 127); this.nor[k + 3] = this.rise;
    this.uv[k] = clamp(Math.round(u * 100), -32767, 32767); this.uv[k + 1] = clamp(Math.round(v * 100), -32767, 32767); this.uv[k + 2] = this.L; this.uv[k + 3] = this.H;
    this.m[k] = this.m0; this.m[k + 1] = this.m1; this.m[k + 2] = this.m2; this.m[k + 3] = this.m3; this.c[k] = this.r; this.c[k + 1] = this.g; this.c[k + 2] = this.bl; this.c[k + 3] = this.s;
    if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (z < b[2]) b[2] = z; if (x > b[3]) b[3] = x; if (y > b[4]) b[4] = y; if (z > b[5]) b[5] = z;
    return this.n++;
  }
  t(a, b, c) { if (this.ni + 3 > this.capi) this._alloc(0, this.capi * 2); this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c; }
  /** Viereck, Punkte [x,y,z] von vorn gesehen gegen den Uhrzeigersinn, Normale automatisch, uv in m ab erstem Punkt */
  quad(a, b, c, d, u0 = 0, v0 = 0) {
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = d[0] - a[0], fy = d[1] - a[1], fz = d[2] - a[2], gx = c[0] - a[0], gy = c[1] - a[1], gz = c[2] - a[2];
    this.norm(ey * gz - ez * gy || ey * fz - ez * fy, ez * gx - ex * gz || ez * fx - ex * fz, ex * gy - ey * gx || ex * fy - ey * fx);
    const w = Math.hypot(ex, ey, ez), h = Math.hypot(fx, fy, fz), i = this.v(a[0], a[1], a[2], u0, v0); this.v(b[0], b[1], b[2], u0 + w, v0); this.v(c[0], c[1], c[2], u0 + w, v0 + h); this.v(d[0], d[1], d[2], u0, v0 + h); this.t(i, i + 1, i + 2); this.t(i, i + 2, i + 3);
  }
  /** Kasten: Mitte (x,z), Richtung (dx,dz), halbe Maße a (längs), b (quer), Höhen y0..y1; bot: auch Unterseite */
  box(x, z, dx, dz, a, b, y0, y1, bot = false, top = true) {
    const X = (s, t) => [x + dx * a * s - dz * b * t, z + dz * a * s + dx * b * t], c = [X(-1, -1), X(-1, 1), X(1, 1), X(1, -1)];
    for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; this.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]); }
    if (top) this.quad([c[0][0], y1, c[0][1]], [c[1][0], y1, c[1][1]], [c[2][0], y1, c[2][1]], [c[3][0], y1, c[3][1]]);
    if (bot) this.quad([c[0][0], y0, c[0][1]], [c[3][0], y0, c[3][1]], [c[2][0], y0, c[2][1]], [c[1][0], y0, c[1][1]]);
  }
  /** fertige Felder zum Verschicken; null wenn leer */
  out() {
    if (!this.ni) return null; const n = this.n * 4, b = this.b, idx = this.n < 65536 ? Uint16Array.from(this.idx.subarray(0, this.ni)) : this.idx.slice(0, this.ni), st = ordnen(this.pos, 4, idx, 6400), c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2];
    return { S: this.S, ox: this.ox, oz: this.oz, n: this.n, pos: this.pos.slice(0, n), nor: this.nor.slice(0, n), uv: this.uv.slice(0, n), m: this.m.slice(0, n), c: this.c.slice(0, n), idx, st, sphere: [...c, Math.hypot(b[3] - c[0], b[4] - c[1], b[5] - c[2])] };
  }
}

/** Ohrenschneiden für kleine einfache Polygone (gegen den Uhrzeigersinn in X/Y). Gibt Eckennummern. */
export function ears(X, Y) {
  const n = X.length, out = []; if (n < 3) return out; if (n === 3) return [0, 1, 2]; const I = [...X.keys()];
  const cr = (a, b, c) => (X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a]);
  let guard = 0; while (I.length > 3 && guard++ < 4000) {
    let best = -1, bq = -1; const m = I.length;
    for (let i = 0; i < m; i++) { const a = I[(i + m - 1) % m], b = I[i], c = I[(i + 1) % m], A = cr(a, b, c); if (A <= 1e-7) { if (A > -1e-7) { best = i; bq = 9; break; } continue; }
      let ok = true; for (let k = 0; k < m && ok; k++) { const q = I[k]; if (q === a || q === b || q === c || X[q] === X[a] && Y[q] === Y[a] || X[q] === X[b] && Y[q] === Y[b] || X[q] === X[c] && Y[q] === Y[c]) continue; if (cr(a, b, q) >= -1e-9 && cr(b, c, q) >= -1e-9 && cr(c, a, q) >= -1e-9) ok = false; }
      if (!ok) continue; const l = Math.max((X[a] - X[b]) ** 2 + (Y[a] - Y[b]) ** 2, (X[c] - X[b]) ** 2 + (Y[c] - Y[b]) ** 2, (X[a] - X[c]) ** 2 + (Y[a] - Y[c]) ** 2), q = A / l; if (q > bq) { bq = q; best = i; } if (n > 40) break; }
    if (best < 0) best = 0; else if (bq !== 9) { const m2 = I.length; out.push(I[(best + m2 - 1) % m2], I[best], I[(best + 1) % m2]); } I.splice(best, 1);
  }
  out.push(I[0], I[1], I[2]); return out;
}

/** Straßen als Suchgitter */
export class Streets {
  constructor(r) { this.names = r?.names ?? []; this.g = new Map(); this.s = []; for (const e of r?.edges ?? []) { if (e.c > 9 || e.tu) continue; for (let k = 2; k < e.p.length; k += 2) { const q = [e.p[k - 2], e.p[k - 1], e.p[k], e.p[k + 1], e.c, e.n, e.w]; for (let i = Math.floor(Math.min(q[0], q[2]) / 32); i <= Math.floor(Math.max(q[0], q[2]) / 32); i++) for (let j = Math.floor(Math.min(q[1], q[3]) / 32); j <= Math.floor(Math.max(q[1], q[3]) / 32); j++) { const h = i * 4096 + j; let l = this.g.get(h); if (!l) this.g.set(h, l = []); l.push(q); } } } }
  /** beste Straße vor einer Wand: M Wandmitte, N Normale */
  front(x, z, nx, nz, name) {
    let best = null, bc = 1e9; const cx = Math.floor((x + nx * 12) / 32), cz = Math.floor((z + nz * 12) / 32);
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) for (const q of this.g.get(i * 4096 + j) ?? []) {
      const ex = q[2] - q[0], ez = q[3] - q[1], t = clamp(((x - q[0]) * ex + (z - q[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1), dx = q[0] + ex * t - x, dz = q[1] + ez * t - z, d = Math.hypot(dx, dz) || .01, f = (dx * nx + dz * nz) / d;
      if (f < .3 || d > 48) continue; const c = d * (1.6 - .6 * f) + (q[4] > 6 ? 16 : q[4] === 6 ? 9 : 0) - (name >= 0 && q[5] === name ? 25 : 0); if (c < bc) { bc = c; best = { cost: c, d, c: q[4], n: q[5], w: q[6] }; } }
    return best;
  }
  /** Luft in m zwischen einem Punkt und der nächsten Fahrbahn (Klassen 0 bis 6), höchstens 9. In der Fußgängerzone zählt nur die Gasse von 5 m in der Mitte */
  luft(x, z) {
    let m = 9; for (let i = Math.floor((x - 14) / 32); i <= Math.floor((x + 14) / 32); i++) for (let j = Math.floor((z - 14) / 32); j <= Math.floor((z + 14) / 32); j++) for (const q of this.g.get(i * 4096 + j) ?? []) { if (q[4] > 6) continue; const ex = q[2] - q[0], ez = q[3] - q[1], t = clamp(((x - q[0]) * ex + (z - q[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1); m = Math.min(m, Math.hypot(q[0] + ex * t - x, q[1] + ez * t - z) - (q[4] === 5 ? Math.min(q[6] / 2, 2.5) : q[6] / 2)); }
    return m;
  }
}

/** Rohdaten (Kachel-JSON) in Weltmeter */
export function decode(raw, ox, oz) {
  const ring = (p) => p.map((v, i) => v / 10 + (i % 2 ? oz : ox));
  return (raw?.b ?? []).map((b) => ({ i: b.i, pts: ring(b.p), holes: b.q?.map(ring), g: b.g / 10, h: b.h / 10, r: b.r / 10, t: b.t, a: b.a, k: b.k, wall: hex(b.w), roof: hex(b.d), l: b.l || 1, n: b.n, s: b.s, x: b.x, u: b.u && { y: b.u.y / 10, r: b.u.r.map(ring), w: b.u.w.map(ring), p: b.u.p.map(ring), frei: b.u.f }, f: b.f?.map((q) => { const o = [q[0]]; for (let i = 1; i < q.length; i += 3) o.push([q[i] / 10 + ox, q[i + 1] / 10, q[i + 2] / 10 + oz]); return o; }) }));
}
const hex = (h) => { const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const lum = (c) => .3 * c[0] + .59 * c[1] + .11 * c[2], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], mul = (c, f) => [clamp(c[0] * f, 0, 255), clamp(c[1] * f, 0, 255), clamp(c[2] * f, 0, 255)];

/** Wandkanten aller Häuser in ein Gitter (für Brandwände, Reihenhäuser) */
export class Edges {
  constructor() { this.g = new Map(); }
  add(list) { for (const b of list) { if (b.edges) continue; edgesOf(b); for (const e of b.edges) this._cells(e, 0, (h) => { let l = this.g.get(h); if (!l) this.g.set(h, l = []); l.push(e); }); } }
  _cells(e, m, f) { for (let i = Math.floor((Math.min(e.x0, e.x1) - m) / 12); i <= Math.floor((Math.max(e.x0, e.x1) + m) / 12); i++) for (let j = Math.floor((Math.min(e.z0, e.z1) - m) / 12); j <= Math.floor((Math.max(e.z0, e.z1) + m) / 12); j++) f(i * 65536 + j); }
  /** Anteil der Kante, der von Nachbarn verdeckt ist: cov (Nachbar mind. 2,2 m hoch), nlo (niedrigste Traufe der Nachbarn), twin (gleicher Giebel gegenüber: beide Wände unsichtbar) */
  cover(e) {
    const iv = [], b = e.b, seen = new Set(); e.dup = 0;
    const dup = (q) => { const n = q.b; if (n.h < b.h - .05 || n.h < b.h + .05 && n.i > b.i || n.g > b.g + 1 || Math.abs((q.x0 - e.x0) * e.nx + (q.z0 - e.z0) * e.nz) > .12 || Math.abs((q.x1 - e.x0) * e.nx + (q.z1 - e.z0) * e.nz) > .12) return; const a = Math.max(0, (q.x0 - e.x0) * e.dx + (q.z0 - e.z0) * e.dz), c = Math.min(e.L, (q.x1 - e.x0) * e.dx + (q.z1 - e.z0) * e.dz); if (c > a) e.dup = Math.max(e.dup, (c - a) / e.L); };
    this._cells(e, .4, (h) => { for (const q of this.g.get(h) ?? []) { if (q.b === b || seen.has(q) || q.b.x || q.b.hid) continue; seen.add(q); const dd = q.dx * e.dx + q.dz * e.dz; if (dd > .99 && !b.f && !q.b.f) { dup(q); continue; } if (dd > -.96) continue;
      const a0 = (q.x0 - e.x0) * e.nx + (q.z0 - e.z0) * e.nz, a1 = (q.x1 - e.x0) * e.nx + (q.z1 - e.z0) * e.nz; if (Math.abs(a0) > .4 || Math.abs(a1) > .4) continue;
      const u0 = Math.max(0, (q.x1 - e.x0) * e.dx + (q.z1 - e.z0) * e.dz), u1 = Math.min(e.L, (q.x0 - e.x0) * e.dx + (q.z0 - e.z0) * e.dz); if (u1 - u0 > .2) iv.push([u0, u1, q.b, q, Math.max(Math.abs(a0), Math.abs(a1))]); } });
    let cov = 0, nlo = 1e9, roof = 0, twin = iv.length === 1 && b.t === 1; const ra = b.a * Math.PI / 180, gable = Math.abs(e.dx * Math.cos(ra) - e.dz * Math.sin(ra)) < .3;
    const same = (n, q, u0, u1) => gable && n.t === 1 && Math.abs(n.h - b.h) < .12 && Math.abs(n.r - b.r) < .12 && Math.abs(q.L - e.L) < .3 && u0 < .2 && u1 > e.L - .2 && Math.abs(((n.a - b.a) % 180 + 270) % 180 - 90) < 8;
    // zu: lückenlos und dicht (< 12 cm) von Nachbarn verdeckt, nur dann darf die Wand entfallen
    iv.sort((m, n) => m[0] - n[0]); let end = 0, zE = 0, zu = 0; for (const [u0, u1, n, q, d] of iv) { if (n.h - b.g > 2.2) { cov += Math.max(0, u1 - Math.max(u0, end)); end = Math.max(end, u1); if (d < .12 && n.g < b.g + 1) { zu += Math.max(0, u1 - Math.max(u0, zE)); zE = Math.max(zE, u1); nlo = Math.min(nlo, n.h); } } if (twin && !same(n, q, u0, u1)) twin = false; if (n.r > b.h - .6) roof += u1 - u0; }
    e.cov = cov / e.L; e.zu = zu > e.L - .08; e.croof = roof / e.L; e.nlo = nlo; e.twin = twin && e.zu;
  }
}
function edgesOf(b) {
  const p = b.pts, n = p.length / 2, E = b.edges = []; let A = 0, X = 0, Z = 0, x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, x = p[2 * i], z = p[2 * i + 1], x2 = p[2 * j], z2 = p[2 * j + 1], L = Math.hypot(x2 - x, z2 - z) || .01, dx = (x2 - x) / L, dz = (z2 - z) / L; A -= x * z2 - x2 * z; X += x; Z += z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); E.push({ b, i, x0: x, z0: z, x1: x2, z1: z2, dx, dz, nx: -dz, nz: dx, L, cov: 0, croof: 0, nlo: 1e9, twin: false }); }
  b.area = Math.abs(A) / 2; b.cx = X / n; b.cz = Z / n; b.bb = [x0, z0, x1, z1];
}

/** Wand- und Dachflächen: echte LoD2-Flächen oder Modell aus Grundriss, Dachform und Firstrichtung */
function faces(b) {
  const W = [], R = [], p = b.pts, n = p.length / 2, y0 = b.g;
  if (b.f) { for (const f of b.f) { const q = f.slice(1), N = newell(q), l = Math.hypot(...N) || 1; if (l < .05) continue; if (f[0] === 0 && Math.abs(N[1]) < .5 * l || f[0] === 1 && Math.abs(N[1]) < .12 * l) W.push(q); else { if (N[1] < 0) q.reverse(); R.push(q); } } if (R.length) return { W, R }; W.length = 0; }
  const P = (i, y) => [p[(i % n) * 2], y, p[(i % n) * 2 + 1]], E = b.edges, h = b.h, r = b.r, mid = (i, y) => [(E[i].x0 + E[i].x1) / 2, y, (E[i].z0 + E[i].z1) / 2];
  const top = new Array(n).fill(h), ap = []; // Oberkante je Ecke, Giebelspitze je Kante
  if (b.t === 0 || n !== 4 || r - h < .15) R.push(Array.from({ length: n }, (_, i) => P(i, h)));
  else if (b.t === 3) { const s = b.a * Math.PI / 180, v = [0, 1, 2, 3].map((i) => -p[2 * i] * Math.sin(s) - p[2 * i + 1] * Math.cos(s)), o = [0, 1, 2, 3].sort((i, j) => v[j] - v[i]); top[o[0]] = top[o[1]] = r; R.push([0, 1, 2, 3].map((i) => P(i, top[i]))); }
  else if (b.t === 5) { const c = [b.cx, r, b.cz]; for (let i = 0; i < 4; i++) R.push([P(i, h), P(i + 1, h), c]); }
  else {
    const s = b.a * Math.PI / 180, ux = Math.cos(s), uz = -Math.sin(s), al = (i) => Math.abs(E[i].dx * ux + E[i].dz * uz); let g = al(0) + al(2) < al(1) + al(3) ? 0 : 1, m0, m1;
    if (b.t === 1) { m0 = mid(g, r); m1 = mid(g + 2, r); ap[g] = m0; ap[g + 2] = m1; }
    else { g = E[0].L + E[2].L <= E[1].L + E[3].L ? 0 : 1; m0 = mid(g, r); m1 = mid(g + 2, r); const L = Math.hypot(m1[0] - m0[0], m1[2] - m0[2]), q = Math.min(E[g].L / 2, L / 2 - .05) / L; [m0, m1] = [[m0[0] + (m1[0] - m0[0]) * q, r, m0[2] + (m1[2] - m0[2]) * q], [m1[0] + (m0[0] - m1[0]) * q, r, m1[2] + (m0[2] - m1[2]) * q]]; R.push([P(g, h), P(g + 1, h), m0], [P(g + 2, h), P(g + 3, h), m1]); }
    R.push([P(g + 1, h), P(g + 2, h), m1, m0], [P(g + 3, h), P(g + 4, h), m0, m1]);
  }
  for (let i = 0; i < n; i++) { const q = [P(i, y0), P(i + 1, y0), P(i + 1, top[(i + 1) % n])]; if (ap[i]) q.push(ap[i]); q.push(P(i, top[i])); q.e = E[i]; W.push(q); }
  for (const H of b.holes ?? []) for (let i = 0; i < H.length; i += 2) { const j = (i + 2) % H.length; W.push([[H[i], y0, H[i + 1]], [H[j], y0, H[j + 1]], [H[j], h, H[j + 1]], [H[i], h, H[i + 1]]]); }
  return { W, R };
}
function newell(q) { let a = 0, b = 0, c = 0; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const u = q[j], v = q[i]; a += (u[1] - v[1]) * (u[2] + v[2]); b += (u[2] - v[2]) * (u[0] + v[0]); c += (u[0] - v[0]) * (u[1] + v[1]); } return [a, b, c]; }

const RED = [[120, 70, 56], [108, 64, 53], [128, 80, 64], [100, 60, 51], [132, 90, 72], [112, 76, 64]], DARK = [[74, 74, 78], [88, 84, 82], [66, 70, 76], [98, 92, 88]], TRIM = [[236, 233, 226], [226, 220, 208], [240, 238, 234], [120, 86, 60], [92, 70, 54]];
const BALK = [[196, 120, 84], [214, 178, 104], [126, 150, 168], [150, 168, 132], [206, 202, 192], [178, 92, 82]];
/** Auslage im Schaufenster: 1 Waren, 2 Kleidung, 3 Backwaren und Lebensmittel, 4 Gastraum, 5 Blumen; 0 = nach Hausnummer gewürfelt */
const auslage = (q) => !q ? 0 : q.k === 'pub' || q.k === 'food' && !/eis|bäck|döner|imbiss|fleisch/i.test(q.n) ? 4 : q.k === 'bakery' || q.k === 'food' || /fleisch|bäck|konditor|wein|feinkost|obst|käse/i.test(q.n) ? 3 : /mode|moden|textil|schuh|jeans|boutique|wäsche|fashion|second|kik|takko|c&a|braut|leder/i.test(q.n) ? 2 : /blum|flor|garten|pflanz/i.test(q.n) ? 5 : q.k === 'pharmacy' || q.n ? 1 : 0;
const SHOPKIND = new Set(['shop', 'food', 'pub', 'pharmacy', 'bakery', 'hotel', 'museum', 'atm']);

/**
 * Baut eine Kachel. o: { list, edges: Edges, streets, H(x,z), pois (Map Gebäudenr -> POI-Nummern), poi (Liste), hidden:Set, near:boolean, ox, oz (Mitte), bufs: {base, det(i)} }
 * Rückgabe: { signs:[...], doors:[...] }
 */
export function build(o) {
  const signs = [], doors = [], seenNr = new Set(), B = o.base, near = o.near;
  for (const b of o.list) {
    if (b.x === 1 || o.hidden.has(b.i)) continue; if (!b.edges) edgesOf(b);
    if (b.area < 3 || !near && (b.k === 7 && b.area < 26 || b.area < 9)) continue;
    try { house(b, o, B, near && o.det ? o.det(b.cx, b.cz) : null, signs, doors, seenNr); } catch (e) { o.err?.(b, e); }
  }
  return { signs, doors };
}

function house(b, o, B, D, signs, doors, seenNr) {
  const E = b.edges, near = o.near, s = Math.floor(rnd(b.i, 1) * 256), R = (k) => rnd(b.i, k), Hg = b.h - b.g, A = b.area;
  // Häuser gleicher Adresse (Gebäudeteile) teilen sich die Zufallszahl der Adresse, damit Farben und Fenster zusammenpassen
  let hs = s; if (b.s) { let q = 7; for (let i = 0; i < b.s.length; i++) q = Math.imul(q, 31) + b.s.charCodeAt(i) | 0; hs = Math.floor(rnd(q, 3) * 256); }
  for (const e of E) o.edges.cover(e);
  // --- Straßenseite
  const nm = b.s ? o.streets.names.indexOf(b.s.replace(/\s+\d.*$/, '')) : -1; let front = null, fc = 1e9;
  for (const e of E) { if (e.L < 1.8 || e.cov > .55) continue; const q = o.streets.front((e.x0 + e.x1) / 2 + e.nx * .3, (e.z0 + e.z1) / 2 + e.nz * .3, e.nx, e.nz, nm); if (!q) continue; e.st = q; const c = q.cost - Math.min(e.L, 14) * .7; if (c < fc) { fc = c; front = e; } }
  if (!front) for (const e of E) if (e.cov < .55 && (!front || e.L > front.L)) front = e;
  const hoch = b.g - o.H(b.cx, b.cz) > 2 && o.list.some((n) => n !== b && n.g < b.g - 1.5 && n.h > b.g - 1.5 && pip(n.pts, b.cx, b.cz)); if (hoch) front = null; // auf ein anderes Teil aufgesetzt (Turmspitze)
  for (const e of E) e.street = e === front || !!(e.st && front?.st && e.st.d < 9 && e.st.c < 6);
  // --- Stil
  let id = b.k, sh0 = Hg / b.l; const red = b.wall[0] > b.wall[1] * 1.32;
  if (b.k < 4 && (sh0 < 2.4 || sh0 > 4.4)) sh0 = Hg / Math.max(1, Math.round(Hg / 3));
  let fin = 0; // Oberfläche
  if (id === 1) id = sh0 > 3.05 && b.t && Hg > 8 ? STYLE.GRUENDER : STYLE.MFH; else if (id === 4 && Hg > 6 && A < 900 && b.l > 1) id = STYLE.OEFF; else if (id === 4 && A < 220) id = b.s ? STYLE.OEFF : STYLE.GARAGE;
  if (id === 9 && !red && R(4) < .55) id = STYLE.HALLE; if (id === 5 && Hg < 3.4) id = STYLE.GARAGE;
  if (id === STYLE.HALLE) fin = R(5) < .72 ? FL.CLAD : 0; else if (id === STYLE.INDUSTRIE) fin = FL.BRICK; else if (id === STYLE.LADEN) fin = R(5) < .45 ? FL.CLAD : 0; else if (id === STYLE.KIRCHE || red && id !== STYLE.PLATTE) fin = red ? FL.BRICK : 0; else if (id === STYLE.GARAGE && A < 30 && R(6) < .45) fin = FL.WOOD;
  let wc = b.wall; if (id === STYLE.INDUSTRIE && !red) wc = mix(wc, [150, 82, 62], .75); if (fin === FL.WOOD) wc = mix(wc, [[122, 88, 58], [92, 72, 54], [140, 112, 80]][Math.floor(R(7) * 3)], .7);
  if (id === STYLE.EFH && rnd(hs, 9) < .1 && b.r - b.h > 1) fin = FL.BRICK, wc = mix(wc, [156, 84, 64], .7);
  wc = mul(wc, .97 + R(8) * .06);
  const fach = id === STYLE.ALT && rnd(hs, 11) < .05 && Hg > 5 ? FL.FACHWERK : 0;
  // --- Erdgeschosshöhe über Gelände
  let fl = 0; if (front) { const mx = (front.x0 + front.x1) / 2 + front.nx * .6, mz = (front.z0 + front.z1) / 2 + front.nz * .6; fl = clamp(o.H(mx, mz) - b.g, 0, Math.min(4, Math.max(Math.min(1.6, Hg * .3), Hg - 2.7))); } // Schwelle auf Höhe des Geländes vor der Tür, solange darüber ein Geschoss Platz hat
  if (b.k === 0 && b.s && Hg > 3.2) fl += .15 + rnd(hs, 12) * .4; if (id === STYLE.PLATTE && b.s) fl += .5; const F = b.g + fl;
  sh0 = Math.max(2.3, (b.h - F) / Math.max(1, Math.round((b.h - F) / sh0)));
  // --- Läden an den Wänden
  const own = o.pois?.get(b.i); if (own) for (const pi of own) { const q = o.poi[pi]; if (!SHOPKIND.has(q.k)) continue; let be = null, bd = 1e9; const fx = q.r != null ? -Math.sin(q.r) : 0, fz = q.r != null ? -Math.cos(q.r) : 0;
    for (const e of E) { if (e.L < 2.2 || e.cov > .6) continue; const u = clamp((q.x - e.x0) * e.dx + (q.z - e.z0) * e.dz, 0, e.L), d = Math.hypot(e.x0 + e.dx * u - q.x, e.z0 + e.dz * u - q.z) - 5 * (fx * e.nx + fz * e.nz) - (e.street ? 3 : 0); if (d < bd) { bd = d; be = e; be.pu = u; } }
    if (be) { (be.shops ??= []).push({ pi, u: be.pu, q }); if (q.k !== 'museum' && q.k !== 'hotel' && q.k !== 'atm') be.shop = true; } }
  if (id === STYLE.ALT && front?.st?.c === 5 && b.s && rnd(hs, 13) < .5) front.shop = true;
  // --- Fensterachsen je Wand
  const style = (L, He, e) => { const w = id === STYLE.KIRCHE ? Math.max(1, Math.round(He / 11)) : Math.max(1, Math.round(He / sh0)); let sp = SP[id], nc = 0; if (sp && He > 2.1 && L > 1.9) { sp *= .93 + .16 * rnd(hs, 14); nc = Math.floor((L - .6 + sp * .3) / sp); if (nc < 1 && L > 2) nc = 1; if (id === STYLE.EFH && e && !e.street && L < 5 && rnd(b.i, 20 + e.i) < .5) nc = 0; } if (e && e.cov > .5) nc = 0; return [w, nc]; };
  const { W, R: roofs } = faces(b), flags0 = fin + (fach || (id === STYLE.GRUENDER || id === STYLE.ALT && rnd(hs, 15) < .5 ? FL.STUCK : 0)), yb = (x, z) => hoch ? b.g - .1 : Math.min(b.g, o.H(x, z)) - .45;
  // Traufe und Giebel je Kante aus den Flächen
  for (const e of E) { e.lo = 1e9; e.hi = -1e9; e.ua = 0; e.ya = e.yb = -1; }
  for (const q of W) { let e = q.e ?? null; if (!e) { const m = [0, 0, 0]; for (const p of q) { m[0] += p[0] / q.length; m[1] += p[2] / q.length; } const N = newell(q), l = Math.hypot(N[0], N[2]) || 1; let bd = .45; for (const c of E) { if ((N[0] * c.nx + N[2] * c.nz) / l < .93) continue; const u = (m[0] - c.x0) * c.dx + (m[1] - c.z0) * c.dz, d = Math.abs((m[0] - c.x0) * c.nx + (m[1] - c.z0) * c.nz); if (u > -.3 && u < c.L + .3 && d < bd) { bd = d; e = c; } } q.e = e; }
    if (e) for (const p of q) if (p[1] > b.g + .4) { const u = (p[0] - e.x0) * e.dx + (p[2] - e.z0) * e.dz; if (u < .7) e.ya = Math.max(e.ya, p[1]); if (u > e.L - .7) e.yb = Math.max(e.yb, p[1]); if (p[1] > e.hi) { e.hi = p[1]; e.ua = u; } } }
  for (const e of E) if (e.hi > -1e8) e.lo = Math.min(e.ya > 0 ? e.ya : b.h, e.yb > 0 ? e.yb : b.h);
  const big = b.t === 0 && !b.f && A > 60 && b.k !== 7 && id !== STYLE.GARAGE, par = big && near ? .35 : 0;
  if (b.u) offen(b);
  // --- Wände
  let door = null;
  for (const q of W) {
    const e = q.e; let nx, nz, dx, dz, ox, oz, L, He, base = F, sid = id, st, nc, fg = flags0, dp = -1, rise = 0;
    if (e) { if (!e.auf && e.dup > .97 && e.hi < b.h + .1 || !e.auf && e.zu && (e.twin || q.every((p) => p[1] <= e.nlo + .05))) continue; ({ nx, nz, dx, dz, L } = e); ox = e.x0; oz = e.z0; He = Math.max(.5, (e.lo < 1e8 ? e.lo : b.h) - F); rise = e.hi - e.lo > 1.2 && Math.abs(e.ua - L / 2) < L * .16 && e.cov < .5 ? e.hi - e.lo : 0;
      if (!e.sty) { e.sty = style(L, He, e); if (e === front && !e.sty[1] && L > 1.6 && b.s && He > 2.1) e.sty[1] = 1; e.fg = 0;
        if (e === front && (id === STYLE.GARAGE || id === STYLE.HALLE || id === STYLE.INDUSTRIE && !b.s) && He > 2) { const g = id === STYLE.GARAGE ? L > 2.3 && Hg < 5 && A > 11 && fin !== FL.WOOD ? Math.max(1, Math.floor((L + .2) / 2.95)) : 0 : clamp(Math.floor(L / 14), 1, 6); if (g) { e.sty[1] = g; e.fg |= FL.GATE; } }
        if (e.shop && He > 2.6) e.fg |= FL.SHOP; if (e.street) e.fg |= FL.STREET;
        if (e === front && e.sty[1] && !(e.fg & FL.GATE) && (b.s || b.k === 6 || b.k === 5 || b.k === 8 || b.k === 9)) { const n = e.sty[1], cw = (L - .6) / n; let c = n < 3 ? Math.floor(rnd(hs, 16) * n) : id === STYLE.PLATTE || id === STYLE.OEFF || id === STYLE.KIRCHE ? n >> 1 : Math.floor(n * (.25 + .5 * rnd(hs, 16))); e.dp = .3 + (c + .5) * cw; const drin = (u) => e.auf?.some(([a, d]) => u > a - .9 && u < d + .9); if (drin(e.dp)) { e.dp = null; for (let k = 0; k < n && e.dp == null; k++) if (!drin(.3 + (k + .5) * cw)) e.dp = .3 + (k + .5) * cw; } if (e.dp != null) { e.fg |= FL.DOOR; door = e; } } }
      [st, nc] = e.sty; fg |= e.fg; dp = e.dp ?? -1; if (e.fg & FL.SHOP && st < 32) st += 32 * auslage(e.shops?.find((k) => k.q.k !== 'atm' && k.q.k !== 'museum' && k.q.k !== 'hotel')?.q); }
    else { const N = newell(q), l = Math.hypot(N[0], N[2]) || 1; nx = N[0] / l; nz = N[2] / l; dx = nz; dz = -nx; let u0 = 1e9, u1 = -1e9, y0 = 1e9, y1 = -1e9, tp = 1e9; for (const p of q) { const u = p[0] * dx + p[2] * dz; if (u < u0) { u0 = u; ox = p[0]; oz = p[2]; } u1 = Math.max(u1, u); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } for (const p of q) if (p[1] > y0 + .3) tp = Math.min(tp, p[1]); L = u1 - u0; He = tp - F;
      if (y0 > b.g + 2 && L > 1 && L < 6.5 && tp - y0 > 1.1 && tp - y0 < 3.3 && b.k < 6) { sid = STYLE.GAUBE; base = y0; He = tp - y0; st = 1; nc = Math.max(1, Math.round(L / 2.4)); } else { [st, nc] = style(L, He, null); if (tp - y0 < 2.4) nc = 0; } fg = fin + (fg & FL.STUCK); }
    B.mat(sid, st, nc, fg, L, He, dp, rise).col(wc, hs).norm(nx, 0, nz);
    const ins = e && e.dup > .02 ? .04 : 0; const tief = near && e && e.cov <= .3 && e.croof <= .25; // unter dem Überstand knapp unter der Dachfläche enden, sonst blitzt die Kante durch
    for (const s of e?.auf ? stuecke(q, e, b.u.y) : [q]) { const X = [], Y = [], i0 = B.n;
      for (const p of s) { let y = p[1]; if (y < b.g + .3 && base === F) y = yb(p[0], p[2]); else if (par && e && y > b.h - .05) y += par; else if (tief && y > b.g + .4) y -= .03; const u = (p[0] - ox) * dx + (p[2] - oz) * dz; X.push(u); Y.push(y); B.v(p[0] - nx * ins, y, p[2] - nz * ins, u, y - base); }
      const T = ears(X, Y); for (let i = 0; i < T.length; i += 3) B.t(i0 + T[i], i0 + T[i + 1], i0 + T[i + 2]); }
  }
  if (b.u) durchfahrt(b, B, { id, F, wc, hs, near, yb });
  // Lücken schließen: Dachkante am Grundriss ohne Wand darunter (Wände zwischen Gebäudeteilen fehlen in den Daten)
  if (b.f) for (const q of roofs) for (let i = 0; i < q.length; i++) {
    const p = q[i], r = q[(i + 1) % q.length], e = onEdge(E, p, r); if (!e || e.twin) continue; const U = (k) => (k[0] - e.x0) * e.dx + (k[2] - e.z0) * e.dz, u = (U(p) + U(r)) / 2, y = (p[1] + r[1]) / 2; let t = -1e9;
    for (const w of W) if (w.e === e) for (let k = 0; k < w.length; k++) { const m = w[k], n = w[(k + 1) % w.length], a = U(m), c = U(n); if (Math.min(a, c) <= u && Math.max(a, c) >= u && Math.abs(c - a) > .05) t = Math.max(t, m[1] + (n[1] - m[1]) * (u - a) / (c - a)); }
    const lo = Math.max(t, e.zu ? e.nlo - .4 : -1e9); if (lo > y - .25) continue; const g = (k) => lo > -1e8 ? Math.min(lo, k[1]) : yb(k[0], k[2]);
    B.mat(id, 1, 0, fin, e.L, Math.max(.5, y - F), -1, 0).col(wc, hs).norm(e.nx, 0, e.nz); const i0 = B.n; for (const [k, h] of [[p, g(p)], [r, g(r)], [r, r[1]], [p, p[1]]]) B.v(k[0], h, k[2], U(k), h - F); B.t(i0, i0 + 1, i0 + 2); B.t(i0, i0 + 2, i0 + 3); o.fill = (o.fill || 0) + 1;
  }
  // --- Dach
  const steep = b.r - b.h > .5; let rid, rc = b.roof; const rr = rc[0] > rc[1] * 1.13;
  if (id === STYLE.HALLE || id === STYLE.LADEN || id === STYLE.INDUSTRIE && !rr) rid = STYLE.BLECH; else if (b.k === 7 && A < 60 && !rr && R(30) < .5) rid = STYLE.WELLE; else if (rr) { rid = b.k === 3 || b.k === 6 || b.k === 5 && R(31) < .5 ? STYLE.BIBER : STYLE.ZIEGEL; } else rid = R(32) < .22 && b.k !== 7 ? STYLE.SCHIEFER : STYLE.ZIEGEL;
  if (rid <= STYLE.SCHIEFER) { const t = rr ? RED[Math.floor(rnd(hs, 33) * RED.length)] : DARK[Math.floor(rnd(hs, 33) * DARK.length)]; rc = mix(rc, t, rr ? .68 : .55); }
  const tr = TRIM[Math.floor(rnd(hs, 34) * (b.k === 0 || b.k === 7 ? 5 : 3))], ov = { 0: [.45, .28], 1: [.42, .2], 2: [.15, .1], 3: [.34, .12], 4: [.14, .1], 5: [.38, .18], 6: [.3, .1], 7: [.22, .16], 8: [.3, .2], 9: [.16, .1], 11: [.45, .25] }[id] ?? [.3, .15], F3 = [];
  for (const q of roofs) roofFace(q, b, B, near, { rid, rc, ov, tr, hs, big, par, zinc: mix([150, 154, 156], [120, 92, 70], rnd(hs, 35) < .2 ? 1 : 0) }, F3);
  if (id === STYLE.PLATTE || id === STYLE.MFH && Hg > 8 && R(40) < .75) balconies(b, B, near, E, front, F, sh0, hs, id);
  if (front && door && b.s) doors.push(b.i, front.x0 + front.dx * front.dp + front.nx * .6, F, front.z0 + front.dz * front.dp + front.nz * .6, Math.atan2(-front.nx, -front.nz));
  if (!D) return;
  details(b, o, D, { id, fin, wc, hs, R, front, door, F, fl, Hg, A, F3, rid, rc, tr, sh0, big, seenNr, steep });
  // --- Schilder
  for (const e of E) if (e.shops) { e.shops.sort((x, y) => x.u - y.u); const n = e.shops.length, He = (e.lo < 1e8 ? e.lo : b.h) - F, y = F + Math.min(3.22, Math.max(2.2, He - .5)); e.shops.forEach((q, k) => { const mw = Math.min(n > 1 ? e.L / n - .3 : e.L - .5, 5.2), u = n > 1 ? e.L * (k + .5) / n : clamp(q.u, mw / 2 + .2, Math.max(mw / 2 + .2, e.L - mw / 2 - .2)); if (mw < .8 || k > 11) return; signs.push({ p: q.pi, x: e.x0 + e.dx * u + e.nx * .06, y, z: e.z0 + e.dz * u + e.nz * .06, nx: e.nx, nz: e.nz, w: mw, up: q.q.k === 'hotel' || q.q.k === 'museum' });
    if (e.shop && ['shop', 'food', 'bakery'].includes(q.q.k) && rnd(q.pi, 5) < .42 && He > 3) awning(D, e, u, Math.min(mw, 3.6), F, rnd(q.pi, 6)); }); }
}

// --- Durchfahrten (Feld u aus tools/geo/fahrbahn_frei.py): Öffnung durch das Haus mit Seitenwänden und Decke
/** Portale den Grundrisskanten zuordnen: e.auf = [[von, bis] in m entlang der Kante] */
function offen(b) {
  for (const [x0, z0, x1, z1] of b.u.p) for (const e of b.edges) {
    const u = (x, z) => (x - e.x0) * e.dx + (z - e.z0) * e.dz, d = (x, z) => Math.abs((x - e.x0) * e.nx + (z - e.z0) * e.nz), a = Math.min(u(x0, z0), u(x1, z1)), c = Math.max(u(x0, z0), u(x1, z1)); if (d(x0, z0) > .2 || d(x1, z1) > .2 || a < -.3 || c > e.L + .3 || c - a < .2 || c - a < .8 * Math.hypot(x1 - x0, z1 - z0)) continue;
    const l = [...e.auf ?? [], [a < .15 ? 0 : a, c > e.L - .15 ? e.L : c]].sort((m, n) => m[0] - n[0]), o = e.auf = []; for (const s of l) if (o.length && s[0] < o.at(-1)[1] + .2) o.at(-1)[1] = Math.max(o.at(-1)[1], s[1]); else o.push(s); break;
  }
  b.edges.forEach((e, i, E) => { const v = E.at(i - 1), n = E[(i + 1) % E.length]; if (!e.auf && e.L < .6 && v.auf?.some((q) => q[1] > v.L - .2) && n.auf?.some((q) => q[0] < .2)) e.auf = [[0, e.L]]; }); // Fassadensprung mitten in der Öffnung: sonst bliebe dort ein Mauerstreifen stehen
}
/** Wandfläche q ohne die Öffnungen: links, rechts und darüber */
function stuecke(q, e, y) {
  const schnitt = (p, f) => { const o = []; p.forEach((a, i) => { const c = p[(i + 1) % p.length], m = f(a), n = f(c); if (m >= 0) o.push(a); if (m >= 0 !== n >= 0) { const t = m / (m - n); o.push([0, 1, 2].map((k) => a[k] + (c[k] - a[k]) * t)); } }); return o.length > 2 ? o : null; }, U = (p) => (p[0] - e.x0) * e.dx + (p[2] - e.z0) * e.dz, aus = []; let rest = q;
  for (const [a, c] of e.auf) { if (!rest) break; const l = schnitt(rest, (p) => a - U(p)), m = schnitt(rest, (p) => U(p) - a); if (l && a > .02) aus.push(l); const s = m && schnitt(m, (p) => c - U(p)), o = s && schnitt(s, (p) => p[1] - y); if (o) aus.push(o); rest = m && c < e.L - .02 ? schnitt(m, (p) => U(p) - c) : null; }
  if (rest) aus.push(rest); return aus;
}
/** Seitenwände, Decke (Normale fast waagerecht, sonst färbt das Bodenlicht sie braun), Bogen und Rahmen der Öffnung */
function durchfahrt(b, B, { id, F, wc, hs, near, yb }) {
  const { y, r, w, frei } = b.u, laden = id === STYLE.LADEN, alt = !frei && !laden && b.k !== 4 && b.k !== 9 && b.k !== 2, innen = frei ? b.k === 9 ? [128, 138, 136] : [124, 98, 70] : laden ? [226, 222, 212] : mul(mix(wc, [206, 200, 188], .5), .86);
  for (const [x0, z0, x1, z1] of w) { const L = Math.hypot(x1 - x0, z1 - z0); if (L < .05) continue; const nc = laden && L > 2.6 ? Math.round(L / 3.4) || 1 : 0; B.mat(nc ? STYLE.LADEN : STYLE.GLATT, 1, nc, nc ? FL.SHOP | FL.STREET : 0, L, y - F).col(innen, hs); const v = yb(x0, z0) - F; B.quad([x0, F + v, z0], [x1, F + v, z1], [x1, y, z1], [x0, y, z0], 0, v); }
  for (const p of r) { const P = []; let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { a += p[j] * p[i + 1] - p[i] * p[j + 1]; P.push([p[i], p[i + 1]]); } if (a < 0) P.reverse(); B.mat(STYLE.GLATT).col(laden ? [246, 244, 238] : mul(innen, .9), hs).norm(.95, -.3, 0); const i0 = B.n, T = ears(P.map((q) => q[0]), P.map((q) => q[1])); for (const q of P) B.v(q[0], y, q[1], q[0] - b.cx, q[1] - b.cz); for (let i = 0; i < T.length; i += 3) B.t(i0 + T[i], i0 + T[i + 1], i0 + T[i + 2]); }
  if (frei) return;
  for (const e of b.edges) for (const [a, c] of e.auf ?? []) {
    const l = c - a, m = (a + c) / 2, X = (u, k, h) => [e.x0 + e.dx * u + e.nx * k, h, e.z0 + e.dz * u + e.nz * k], bog = alt && l > 1.6 && l < 7 ? Math.min(l * .22, y - F - 2.15, 1.1) : 0, n = bog > .15 ? 12 : 1, h = (u) => { if (n === 1) return y; const R = (l * l / 4 + bog * bog) / 2 / bog; return y - R + Math.sqrt(Math.max(0, R * R - (u - m) ** 2)); }, q = Array.from({ length: n + 1 }, (_, i) => a + l * i / n);
    if (n > 1) { B.mat(STYLE.GLATT).col(wc, hs); for (let i = 0; i < n; i++) { const u = q[i], v = q[i + 1]; B.quad(X(u, 0, h(u)), X(v, 0, h(v)), X(v, 0, y), X(u, 0, y)); B.col(mul(innen, .9)); B.quad(X(u, -.3, h(u)), X(v, -.3, h(v)), X(v, 0, h(v)), X(u, 0, h(u))); B.quad(X(v, -.3, h(v)), X(u, -.3, h(u)), X(u, -.3, y), X(v, -.3, y)); B.col(wc); } }
    if (!near || e.cov > .6) continue; const t = laden ? .16 : .24, k = .07, f = laden ? [70, 74, 78] : b.k === 4 ? [150, 150, 146] : mix(wc, [214, 206, 190], .75); B.mat(laden ? STYLE.METALL : STYLE.GLATT).col(f, hs); // Einfassung
    for (const [u, s] of [[a, -1], [c, 1]]) { const g = yb(...((p) => [p[0], p[2]])(X(u, 0, 0))), o = h(u) + (n > 1 ? 0 : t), i = s > 0 ? [u, u + t] : [u - t, u]; if (i[0] < -.05 || i[1] > e.L + .05) continue; B.quad(X(i[0], k, g), X(i[1], k, g), X(i[1], k, o), X(i[0], k, o)); B.quad(X(i[1], k, g), X(i[1], 0, g), X(i[1], 0, o), X(i[1], k, o)); B.quad(X(i[0], 0, g), X(i[0], k, g), X(i[0], k, o), X(i[0], 0, o)); }
    for (let i = 0; i < n; i++) { const u = q[i], v = q[i + 1], o = n > 1 ? t : t; B.quad(X(u, k, h(u)), X(v, k, h(v)), X(v, k, h(v) + o), X(u, k, h(u) + o)); B.quad(X(u, 0, h(u)), X(v, 0, h(v)), X(v, k, h(v)), X(u, k, h(u))); B.quad(X(u, k, h(u) + o), X(v, k, h(v) + o), X(v, 0, h(v) + o), X(u, 0, h(u) + o)); }
  }
}

/** Grundrisskante, auf der die Dachkante p->r liegt */
function onEdge(E, p, r) {
  const dx = r[0] - p[0], dz = r[2] - p[2], L = Math.hypot(dx, dz), x = (p[0] + r[0]) / 2, z = (p[2] + r[2]) / 2; if (L < .15) return null;
  for (const k of E) { if (k.dx * dx + k.dz * dz < .9 * L) continue; const u = (x - k.x0) * k.dx + (z - k.z0) * k.dz; if (Math.abs((x - k.x0) * k.nx + (z - k.z0) * k.nz) < .35 && u > -.2 && u < k.L + .2) return k; }
  return null;
}
/** Dachfläche mit Überstand, Stirnbrett/Rinne und Unterseite; sammelt Angaben für Gauben usw. in F3 */
function roofFace(q, b, B, near, c, F3) {
  const N = newell(q), l = Math.hypot(...N) || 1, nx = N[0] / l, ny = N[1] / l, nz = N[2] / l, n = q.length, flat = ny > .992, hl = Math.hypot(nx, nz), P0 = q[0], plane = (x, z) => P0[1] - (nx * (x - P0[0]) + nz * (z - P0[2])) / ny;
  const e = [], th = flat ? .2 : .15, gx = nx / (hl || 1), gz = nz / (hl || 1);
  for (let i = 0; i < n; i++) { const p = q[i], r = q[(i + 1) % n], dx = r[0] - p[0], dz = r[2] - p[2], L = Math.hypot(dx, dz), x = -dz / (L || 1), z = dx / (L || 1); let o = .015, eave = false, // Kanten zwischen zwei Dachflächen: 1,5 cm übereinander, sonst blitzt durch die gerundeten Ecken eine punktierte Linie Himmel
      high = false, on = null;
    on = onEdge(b.edges, p, r);
    if (on) { const s = gx * x + gz * z; eave = !flat && s > .7; high = !flat && s < -.7; o = on.croof > .25 ? 0 : flat ? (c.par ? .05 : .1) : eave ? c.ov[0] : c.ov[1]; if (on.cov > .3 && o) o = .06; }
    e.push({ x, z, o, L, eave, high, on }); }
  // Eckpunkte versetzen (Gehrung)
  const O = []; for (let i = 0; i < n; i++) { let a = e[(i + n - 1) % n], d = e[i]; const p = q[i]; if (a.L < .15) a = d; if (d.L < .15) d = a; const cr = a.x * d.z - a.z * d.x, ac = Math.abs(cr), inn = !a.on || !d.on; let X, Z; if (inn && ac < .02) X = Z = 0; else if (!inn && ac < .2) { const k = Math.max(a.o, d.o); X = (a.o >= d.o ? a : d).x * k; Z = (a.o >= d.o ? a : d).z * k; } else { X = (a.o * d.z - d.o * a.z) / cr; Z = (d.o * a.x - a.o * d.x) / cr; } const m = Math.hypot(X, Z), mx = a.on || d.on ? .9 : .06; if (m > mx) { X *= mx / m; Z *= mx / m; } let y = flat ? 0 : -(nx * X + nz * Z) / ny; const c7 = Math.abs(y) > .8 ? .8 / Math.abs(y) : 1; O.push([p[0] + X * c7, p[1] + y * c7, p[2] + Z * c7]); }
  const rid = flat ? STYLE.BITUMEN : ny > .96 && c.rid <= STYLE.SCHIEFER && b.k !== 3 ? STYLE.BLECH : c.rid, col = flat ? mix(b.roof, [128, 126, 122], .45) : c.rc;
  let T = hl > .02 ? [nz / hl, 0, -nx / hl] : [Math.cos(b.a * Math.PI / 180), 0, -Math.sin(b.a * Math.PI / 180)], V = flat ? [T[2], 0, -T[0]] : [ny * T[2], nz * T[0] - nx * T[2], -ny * T[0]]; if (!flat && V[1] < 0) V = V.map((k) => -k);
  let lo = 0, vm = 0, um = 1e9, uM = -1e9; for (let i = 1; i < n; i++) if (q[i][1] < q[lo][1] - .02) lo = i; const o0 = q[lo], uv = (p) => [(p[0] - b.cx) * T[0] + (p[2] - b.cz) * T[2], (p[0] - o0[0]) * V[0] + (p[1] - o0[1]) * V[1] + (p[2] - o0[2]) * V[2]];
  for (const p of q) { const [u, v] = uv(p); vm = Math.max(vm, v); um = Math.min(um, u); uM = Math.max(uM, u); }
  B.mat(rid, 1, 0, 0, uM - um, Math.max(.1, vm)).col(col, c.hs).norm(nx, ny, nz); const X = [], Y = [], i0 = B.n, dy = flat && !c.par ? .06 : 0;
  for (const p of c.par ? q : O) { const [u, v] = uv(p); B.v(p[0], p[1] + dy, p[2], u, v); X.push(p[0]); Y.push(-p[2]); } const I = ears(X, Y); for (let i = 0; i < I.length; i += 3) B.t(i0 + I[i], i0 + I[i + 1], i0 + I[i + 2]);
  if (!flat && ny < .96) F3.push({ q, n: [nx, ny, nz], T, m: hl / ny, e, uv, vm, um, uM, rid, plane, area: l / 2 });
  if (!near) return;
  if (c.par) return parapet(q, e, b, B, c);
  for (let i = 0; i < n; i++) { const k = e[i], j = (i + 1) % n; if (k.o < .08) continue; const a = O[i], d = O[j], p = q[i], r = q[j], y0 = a[1] + dy, y1 = d[1] + dy;
    if (k.eave) B.mat(STYLE.METALL, 1).col(c.zinc, c.hs); else B.mat(STYLE.GLATT).col(flat ? [168, 168, 164] : c.tr, c.hs);
    B.quad([a[0], y0 - th, a[2]], [d[0], y1 - th, d[2]], [d[0], y1, d[2]], [a[0], y0, a[2]]);
    B.mat(STYLE.GLATT).col(c.tr, c.hs); B.quad([p[0], p[1] - th, p[2]], [r[0], r[1] - th, r[2]], [d[0], y1 - th, d[2]], [a[0], y0 - th, a[2]]); }
}
function parapet(q, e, b, B, c) {
  const n = q.length, y = b.h + c.par, off = (w) => q.map((p, i) => { const a = e[(i + n - 1) % n], d = e[i], cr = a.x * d.z - a.z * d.x, oa = w > 0 ? (a.o > .02 ? w : 0) : w, od = w > 0 ? (d.o > .02 ? w : 0) : w; if (Math.abs(cr) < .2) return [p[0] + d.x * od, p[2] + d.z * od]; return [p[0] + (oa * d.z - od * a.z) / cr, p[2] + (od * a.x - oa * d.x) / cr]; }), O = off(.06), I = off(-.26);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; if ((I[j][0] - I[i][0]) * e[i].z - (I[j][1] - I[i][1]) * e[i].x < .05) { /* zu schmal: nur Blende */ for (let k = 0; k < n; k++) I[k] = [q[k][0] - e[k].x * .05, q[k][2] - e[k].z * .05]; break; } }
  B.mat(STYLE.GLATT).col([176, 176, 172], c.hs);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.quad([O[i][0], y, O[i][1]], [O[j][0], y, O[j][1]], [I[j][0], y, I[j][1]], [I[i][0], y, I[i][1]]); B.quad([I[j][0], b.h - .02, I[j][1]], [I[i][0], b.h - .02, I[i][1]], [I[i][0], y, I[i][1]], [I[j][0], y, I[j][1]]); if (e[i].o) B.quad([O[i][0], y - .16, O[i][1]], [O[j][0], y - .16, O[j][1]], [O[j][0], y, O[j][1]], [O[i][0], y, O[i][1]]); }
}

function balconies(b, B, near, E, front, F, sh0, hs, id) {
  let e = null; for (const k of E) { if (k.L < 7 || k.cov > .3 || k === front || (k.st && k.st.d < 7)) continue; const c = k.L + (front && k.nx * front.nx + k.nz * front.nz < -.8 ? 20 : 0) + k.nz * 3; if (!e || c > e.c) { e = k; e.c = c; } }
  if (!e || !e.sty || !e.sty[1]) return; const n = e.sty[1], cw = (e.L - .6) / n, st = e.sty[0], col = BALK[Math.floor(rnd(hs, 41) * BALK.length)], per = id === STYLE.PLATTE ? 2 : 3, w = Math.min(1.5, cw * .48), d = 1.25, sh = (e.lo < 1e8 ? e.lo - F : b.h - F) / st;
  for (let c = Math.floor(rnd(hs, 42) * per); c < n; c += per) { const u = .3 + (c + .5) * cw, x = e.x0 + e.dx * u, z = e.z0 + e.dz * u, X = (s, k) => [x + e.dx * s * w + e.nx * k, z + e.dz * s * w + e.nz * k];
    for (let j = 1; j < st; j++) { const y = F + j * sh, a = X(-1, .02), g = X(1, .02), p = X(-1, d), q = X(1, d), y0 = y - .16, y1 = y + .98;
      B.mat(STYLE.GLATT).col(col, hs); B.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]); B.col([206, 204, 198]); B.quad([a[0], y0, a[1]], [p[0], y0, p[1]], [p[0], y1, p[1]], [a[0], y1, a[1]]); B.quad([q[0], y0, q[1]], [g[0], y0, g[1]], [g[0], y1, g[1]], [q[0], y1, q[1]]); B.quad([a[0], y0, a[1]], [g[0], y0, g[1]], [q[0], y0, q[1]], [p[0], y0, p[1]]);
      if (near) { B.quad([p[0], y, p[1]], [q[0], y, q[1]], [g[0], y, g[1]], [a[0], y, a[1]]); const p2 = X(-1, d - .07), q2 = X(1, d - .07); B.quad([q2[0], y, q2[1]], [p2[0], y, p2[1]], [p2[0], y1, p2[1]], [q2[0], y1, q2[1]]); B.quad([p[0], y1, p[1]], [q[0], y1, q[1]], [q2[0], y1, q2[1]], [p2[0], y1, p2[1]]); } } }
}

/** Kleinteile, sichtbar bis ~300 m: Schornsteine, Gauben, Dachfenster, Solar, Firstziegel, Fallrohre, Stufen, Vordächer, Hausnummern, Dachaufbauten */
function details(b, o, D, c) {
  const { id, hs, R, F, F3, A, front, door } = c, rs = (k) => rnd(hs, k), E = b.edges;
  // First: höchste fast waagerechte Dachkante
  let rg = null; for (const f of F3) for (let i = 0; i < f.q.length; i++) { const p = f.q[i], q = f.q[(i + 1) % f.q.length], L = Math.hypot(p[0] - q[0], p[2] - q[2]); if (Math.abs(p[1] - q[1]) < .3 && L > 1.5 && p[1] > b.r - .5 && (!rg || L > rg.L + .1)) rg = { p, q, L, y: (p[1] + q[1]) / 2, f }; }
  const tiled = c.rid <= STYLE.SCHIEFER, home = b.k <= 3 || b.k === 5;
  if (rg && tiled) { // Firstziegel
    const dx = (rg.q[0] - rg.p[0]) / rg.L, dz = (rg.q[2] - rg.p[2]) / rg.L, w = .15, y = rg.y; D.mat(STYLE.GLATT).col(mul(c.rc, .92), hs); for (const s of [-1, 1]) { const X = (p, k, h) => [p[0] - dz * w * k * s, y + h, p[2] + dx * w * k * s], a = s > 0 ? rg.p : rg.q, d = s > 0 ? rg.q : rg.p; D.quad(X(a, 1, -.05), X(d, 1, -.05), X(d, 0, .09), X(a, 0, .09)); }
    if (home && A > 45) { const m = b.k === 1 || b.k === 3 && A > 130 ? 2 : 1; for (let i = 0; i < m; i++) { if (R(50 + i) > .86) continue; const t = m > 1 ? [.2, .78][i] : .22 + R(52) * .56, off = (R(53 + i) - .5) * 1.6, x = rg.p[0] + dx * rg.L * t - dz * off, z = rg.p[2] + dz * rg.L * t + dx * off, sx = .28 + R(55) * .14 + (b.k === 3 ? .12 : 0), sz = .25, top = b.r + .75 + R(56) * .5;
      const br = rs(57) < .7; D.mat(STYLE.GLATT, 1, 0, br ? FL.BRICK : 0).col(br ? [146, 78, 58] : [190, 184, 172], hs); D.box(x, z, dx, dz, sx, sz, b.r - 1.3, top, false, false); D.mat(STYLE.GLATT).col([120, 116, 110]); D.box(x, z, dx, dz, sx + .06, sz + .06, top, top + .09, true); D.col([58, 52, 48]); D.box(x, z, dx, dz, .1, .1, top + .09, top + .34);
      if (i === 0 && R(58) < .3) { const ax = x + dx * (sx + .5), az = z + dz * (sx + .5); D.mat(STYLE.METALL).col([170, 172, 174]); D.box(ax, az, dx, dz, .025, .025, b.r - .3, b.r + 2); for (let k = 0; k < 4; k++) D.box(ax, az, dz, -dx, .5 - k * .07, .012, b.r + 1.9 - k * .16, b.r + 1.925 - k * .16); } } }
  }
  // Dachflächen: Gauben, Fenster, Solar
  if (F3.length < 9) for (const f of F3) { if (f.m < .42 || f.m > 1.9 || f.area < 14 || !tiled && f.rid !== STYLE.BLECH) continue;
    let ev = null; for (let i = 0; i < f.q.length; i++) if (f.e[i].eave && Math.abs(f.q[i][1] - f.q[(i + 1) % f.q.length][1]) < .04 * f.e[i].L && (!ev || f.e[i].L > ev.k.L)) ev = { k: f.e[i], p: f.q[i] }; if (!ev || ev.k.L < 3) continue;
    const { k, p } = ev, L = k.L, T = [k.z, -k.x], ring = f.q.flatMap((v) => [v[0], v[2]]), at = (s, d) => [p[0] + T[0] * s - k.x * d, p[1] + f.m * d, p[2] + T[1] * s - k.z * d], inn = (s, d) => { const v = at(s, d); return pip(ring, v[0], v[2]); }, cs = Math.hypot(1, f.m), used = [];
    const free = (s, w) => used.every((u) => Math.abs(u[0] - s) > (u[1] + w) / 2 + .25), take = (s, w) => used.push([s, w]), seed = f.uM * 7 | 0, q = (n) => rnd(b.i * 5 + seed, n), south = k.z > .35;
    if (home && b.k !== 2 && q(1) < (b.k === 3 ? .6 : b.k === 1 ? .55 : .3) && f.m > .6) { const n = Math.max(1, Math.min(5, Math.floor(L / (3.2 + q(2) * 1.6)))), w = 1.35 + q(3) * .4, hF = 1.3, d0 = .75, gab = q(4) < (b.k === 3 ? .55 : .35), kk = .18, wide = !gab && n > 1 && q(5) < .25; if (wide) dormer(D, at, inn, free, take, L / 2, Math.min(L * .6, n * 2.1), hF, d0, kk, false, f, c); else for (let i = 0; i < n; i++) dormer(D, at, inn, free, take, L * (i + .5) / n, w, hF, d0, kk, gab, f, c); }
    if (south && q(6) < (b.k === 4 || b.k === 9 ? .22 : b.k === 0 || b.k === 7 ? .16 : .04) && b.k !== 3) { // Solar: Reihen zu 1,05 x 1,75 m
      const dm = f.vm / cs, nr = clamp(Math.floor((f.vm - .9) / 1.78), 1, 3), nn = clamp(Math.floor((L - 1.6) / 1.06), 2, 14), w = nn * 1.06, h = nr * 1.78, d1 = Math.max(.3, (dm - h / cs) * .5), s = L / 2; if (free(s, w) && [[-1, 0], [1, 0], [1, 1], [-1, 1]].every(([a, t]) => inn(s + a * w / 2, d1 + t * h / cs))) { take(s, w); rect(D, at, f, s, d1, w, h, cs, .1, STYLE.SOLAR, nn, nr, [27, 32, 46], hs); } }
    if (home && b.k !== 2 && q(7) < .5) { const n = 1 + Math.floor(q(8) * Math.min(3, L / 3.5)); for (let i = 0; i < n; i++) { const s = L * (i + .5 + (q(9 + i) - .5) * .4) / n, d = Math.max(.9, f.vm / cs * (.38 + .2 * q(12))), w = .8, h = 1.2; if (free(s, w) && inn(s - w, d - .2) && inn(s + w, d - .2) && inn(s - w, d + h) && inn(s + w, d + h)) { take(s, w); rect(D, at, f, s, d, w, h, cs, .07, STYLE.DACHFENSTER, 1, 1, [90, 92, 94], hs); } } }
  }
  // Fallrohre
  if (b.h - b.g > 3.3 && b.k !== 6 && b.k !== 7) for (const e of E) { if (e.L < 3 || e.cov > .4 || e.hi - e.lo > .3 && b.t || rnd(b.i, 60 + e.i) < .35 || e.auf?.some(([a, c]) => a < .3 && c > .1)) continue; const u = .16, x = e.x0 + e.dx * u, z = e.z0 + e.dz * u, r = .055, y0 = b.g - .2, y1 = b.h - .05, a = [x - e.dx * r + e.nx * .01, z - e.dz * r + e.nz * .01], m = [x + e.nx * .12, z + e.nz * .12], d = [x + e.dx * r + e.nx * .01, z + e.dz * r + e.nz * .01]; D.mat(STYLE.METALL).col([146, 148, 148], hs); D.quad([a[0], y0, a[1]], [m[0], y0, m[1]], [m[0], y1, m[1]], [a[0], y1, a[1]]); D.quad([m[0], y0, m[1]], [d[0], y0, d[1]], [d[0], y1, d[1]], [m[0], y1, m[1]]); }
  // Eingang
  if (door) { const e = door, X = (u, k) => [e.x0 + e.dx * u + e.nx * k, e.z0 + e.dz * u + e.nz * k], w = b.k === 0 ? .8 : 1, m = X(e.dp, .8), gy = o.H(m[0], m[1]), rise = F - gy, luft = o.streets.luft(...X(e.dp, 0)) - .12; if (rise > .1 && rise < 2.2 && !e.shop) { const n = clamp(Math.ceil(rise / .17), 1, 7), T = Math.min(.9 + .28 * (n - 1), luft), t0 = Math.min(.9, T * .6); // Stufen enden vor der Fahrbahn
      if (T > .25) { D.mat(STYLE.GLATT).col([158, 154, 146], hs); for (let i = 0; i < n; i++) { const h = (n > 1 ? t0 + (T - t0) * i / (n - 1) : T) / 2, q = X(e.dp, h); D.box(q[0], q[1], e.dx, e.dz, w + .1, h, gy - .3, F - .015 - i * rise / n); } } }
    if (b.k !== 3 && !e.shop && rs(61) < .55 && b.h - F > 3 && luft > .35) { const h = Math.min(.5, luft / 2), q = X(e.dp, h); D.mat(STYLE.GLATT).col(rs(62) < .5 ? [214, 210, 202] : [96, 98, 100], hs); D.box(q[0], q[1], e.dx, e.dz, w + .25, h, F + 2.42, F + 2.5, true); }
    const nr = /(\d{1,3})\s*([a-zA-Z]?)\s*$/.exec(b.s ?? ''); if (nr && !c.seenNr.has(b.s)) { c.seenNr.add(b.s); const u = e.dp + (e.dp + 1.3 < e.L ? .98 : -.98), p = X(u - .15, .035), q = X(u + .15, .035), y = F + 1.75; D.mat(STYLE.HAUSNR, +nr[1] % 250, Math.floor(+nr[1] / 250), nr[2] ? nr[2].toLowerCase().charCodeAt(0) - 96 : 0, .3, .22).col(rs(63) < .6 ? [32, 58, 120] : [240, 240, 236], hs); D.quad([p[0], y, p[1]], [q[0], y, q[1]], [q[0], y + .22, q[1]], [p[0], y + .22, p[1]]); } }
  // Aufbauten auf großen Flachdächern
  if (b.t === 0 && A > 140 && b.k !== 7) { const s = b.a * Math.PI / 180, dx = Math.cos(s), dz = -Math.sin(s), n = Math.min(7, Math.floor(A / (id === STYLE.PLATTE ? 240 : 300)) + 1), bb = b.bb; for (let i = 0, t = 0; i < n && t < n * 4; t++) { const x = bb[0] + (bb[2] - bb[0]) * rnd(b.i, 70 + t * 2), z = bb[1] + (bb[3] - bb[1]) * rnd(b.i, 71 + t * 2), tall = id === STYLE.PLATTE, a = tall ? 1.7 : .5 + rnd(b.i, 90 + t) * .9, d = tall ? 1.35 : .5 + rnd(b.i, 91 + t) * .5; if (![[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([p, q]) => pip(b.pts, x + (dx * a - 0) * p * 1.5 - dz * d * q * 1.5, z + dz * a * p * 1.5 + dx * d * q * 1.5))) continue; i++; D.mat(STYLE.GLATT).col(tall ? [186, 182, 172] : [172, 176, 178], hs); D.box(x, z, dx, dz, a, d, b.h - .1, b.h + (tall ? 2.1 : .7 + rnd(b.i, 92 + t) * .8)); } }
}
function rect(D, at, f, s, d, w, h, cs, up, id, a, bb, col, hs) { const N = f.n, P = (x, t) => { const p = at(x, t); return [p[0] + N[0] * up, p[1] + N[1] * up, p[2] + N[2] * up]; }, d2 = d + h / cs, p = [P(s - w / 2, d), P(s + w / 2, d), P(s + w / 2, d2), P(s - w / 2, d2)], g = [at(s - w / 2, d), at(s + w / 2, d), at(s + w / 2, d2), at(s - w / 2, d2)]; D.mat(id, bb, a, 0, w, h).col(col, hs); D.quad(...p); D.mat(STYLE.GLATT).col([70, 72, 76]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; D.quad(g[i], g[j], p[j], p[i]); } }
function dormer(D, at, inn, free, take, s, w, hF, d0, k, gab, f, c) {
  const rg = gab ? w * .42 : 0, dm = gab ? (hF + rg) / f.m : hF / (f.m - k), de = gab ? hF / f.m : dm, h = w / 2; if (!(f.m - k > .2) || !free(s, w + .3) || ![[-h - .3, d0 - .3], [h + .3, d0 - .3], [h, d0 + de + .25], [-h, d0 + de + .25], [0, d0 + dm + .2]].every(([a, d]) => inn(s + a, d))) return; take(s, w + .3);
  const y0 = at(s, d0)[1], P = (a, d, y) => { const q = at(s + a, d); return [q[0], y, q[2]]; }, yt = y0 + hF, wc = c.rid === STYLE.SCHIEFER || rnd(c.hs, 71) < .35 ? mul(c.rc, .9) : mix(c.wc, [240, 238, 230], .4);
  D.mat(STYLE.GAUBE, 1, Math.max(1, Math.round(w / 1.5)), 0, w, hF, -1, 0).col(mix(c.wc, [240, 238, 230], .4), c.hs); D.quad(P(-h, d0, y0 - .02), P(h, d0, y0 - .02), P(h, d0, yt), P(-h, d0, yt)); if (gab) { const a = P(-h, d0, yt), b = P(h, d0, yt), t = P(0, d0, yt + rg), i = D.n; D.v(...a, 0, hF); D.v(...b, w, hF); D.v(...t, h, hF + rg); D.t(i, i + 1, i + 2); }
  D.mat(STYLE.GLATT).col(wc, c.hs); for (const q of [-1, 1]) { const a = P(q * h, d0, y0), t = P(q * h, d0, yt), e = P(q * h, d0 + de, gab ? yt : yt + k * de), i = D.n, T = D; T.norm(...(q < 0 ? [at(s - 1, 0)[0] - at(s, 0)[0], 0, at(s - 1, 0)[2] - at(s, 0)[2]] : [at(s + 1, 0)[0] - at(s, 0)[0], 0, at(s + 1, 0)[2] - at(s, 0)[2]])); T.v(...a, 0, 0); T.v(...t, 0, hF); T.v(...e, de, hF); if (q < 0) T.t(i, i + 1, i + 2); else T.t(i, i + 2, i + 1); }
  const x = .14, v = -.18; D.mat(c.rid, 1, 0, 0, w, de).col(c.rc, c.hs);
  if (gab) for (const q of [-1, 1]) { const m = rg / h, a = P(q * (h + x), d0 + v, yt - m * x), b = P(0, d0 + v, yt + rg), e = P(0, d0 + dm, yt + rg), g = P(q * (h + x), d0 + de - m * x / f.m, yt - m * x); if (q < 0) D.quad(g, a, b, e); else D.quad(a, g, e, b); }
  else { const a = P(-h - x, d0 + v, yt + k * v), b = P(h + x, d0 + v, yt + k * v); D.quad(a, b, P(h + x, d0 + dm, yt + k * dm), P(-h - x, d0 + dm, yt + k * dm)); D.mat(STYLE.GLATT).col(c.tr); D.quad([a[0], a[1] - .12, a[2]], [b[0], b[1] - .12, b[2]], b, a); }
}
function awning(D, e, u, w, F, r) { const X = (s, k, y) => [e.x0 + e.dx * (u + s * w / 2) + e.nx * k, F + y, e.z0 + e.dz * (u + s * w / 2) + e.nz * k], col = [[150, 60, 50], [54, 88, 76], [180, 142, 72], [66, 82, 100], [112, 54, 60]][Math.floor(r * 5)], d = 1.15, a = X(-1, .05, 2.86), b = X(1, .05, 2.86), p = X(-1, d, 2.42), q = X(1, d, 2.42), p2 = X(-1, d, 2.22), q2 = X(1, d, 2.22); D.mat(STYLE.MARKISE, 1, 0, 0, w, 1).col(col, r * 255 | 0); D.quad(p, q, b, a); D.quad(p2, q2, q, p); D.quad(b, q, p, a); D.quad(q2, p2, p, q); }

/** freistehende Mauern {p, h über Gelände} und offene Dächer {p, h Oberkante, g} aus index.json */
export function extras(o, walls, canopies) {
  const B = o.base, ccw = (p) => { let a = 0; const q = []; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; for (let i = 0; i < p.length; i += 2) q.push([p[i], p[i + 1]]); return a > 0 ? q.reverse() : q; };
  const cap = (P, y, up) => { B.norm(0, up ? 1 : -1, 0); const i0 = B.n, T = ears(P.map((p) => p[0]), P.map((p) => -p[1])); P.forEach((p, i) => B.v(p[0], typeof y === 'number' ? y : y[i], p[1], p[0] - o.ox, p[1] - o.oz)); for (let i = 0; i < T.length; i += 3) if (up) B.t(i0 + T[i], i0 + T[i + 1], i0 + T[i + 2]); else B.t(i0 + T[i], i0 + T[i + 2], i0 + T[i + 1]); };
  for (const w of walls) { const P = ccw(w.p), Y = P.map((p) => o.H(p[0], p[1])), s = rnd(Math.round(P[0][0] * 7), 1) * 255 | 0, c = s < 90 ? [168, 122, 100] : [172, 166, 154]; B.mat(STYLE.GLATT, 1, 0, s < 90 ? FL.BRICK : 0).col(c, s); P.forEach((p, i) => { const j = (i + 1) % P.length, q = P[j]; B.quad([p[0], Y[i] - .5, p[1]], [q[0], Y[j] - .5, q[1]], [q[0], Y[j] + w.h, q[1]], [p[0], Y[i] + w.h, p[1]]); }); B.mat(STYLE.GLATT).col([150, 146, 138], s); cap(P, Y.map((y) => y + w.h), true); }
  for (const d of canopies) { const P = ccw(d.p), y = d.h, n = P.length, th = .32; B.mat(STYLE.GLATT).col([214, 214, 208], 60); P.forEach((p, i) => { const q = P[(i + 1) % n]; B.quad([p[0], y - th, p[1]], [q[0], y - th, q[1]], [q[0], y, q[1]], [p[0], y, p[1]]); }); if (o.near) cap(P, y - th, false); B.mat(STYLE.BLECH, 1, 0, 0, 10, 4).col([158, 160, 160]); cap(P, y, true);
    if (!o.near) continue; let cx = 0, cz = 0; for (const p of P) { cx += p[0] / n; cz += p[1] / n; } B.mat(STYLE.METALL).col([168, 170, 172], 60); P.forEach((p, i) => { const q = P[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = n > 12 ? 0 : Math.max(1, Math.round(L / 7)); for (let k = 0; k < m; k++) { const t = k / m, x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t, l = Math.hypot(cx - x, cz - z) || 1, r = Math.min(.8, l * .3), X = x + (cx - x) / l * r, Z = z + (cz - z) / l * r; if (L < 1.2 && k === 0 && i % 2) continue; const v = [0, 1, -1, 2, -2, 3, -3].map((s) => [X + (q[0] - p[0]) / (L || 1) * s, Z + (q[1] - p[1]) / (L || 1) * s]).find(([a, c]) => o.streets.luft(a, c) > .4 && pip(P.flat(), a, c)); if (!v) continue; // Stützen stehen neben den Fahrspuren, sonst gar nicht
      B.box(v[0], v[1], 1, 0, .09, .09, o.H(v[0], v[1]) - .3, y - th, false, false); } }); }
}

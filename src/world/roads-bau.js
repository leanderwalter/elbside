// Baut Straßenflächen je Kachel als fertige Puffer (Worker). Flächen folgen exakt den Dreiecken des 4-m-Geländes, darum taucht nie Boden durch.
import { Netz, HUB, AUSSEN, RAMPE, AUFFAHRT, gehbreite, unterirdisch } from './roads-net.js';
export const X0 = -5120, Z0 = -4096, TILE = 512, NTX = 20, NTZ = 15;
export const B = { ASPHALT: 0, KOPF: 1, PLATTE: 2, BETON: 3, KLEIN: 4, BORD: 5, KIES: 6, ERDE: 7, SCHOTTER: 8, FARBE: 20, BILD: 22, ROT: 23 };
/** Merker (Byte 0 von aI1): Rinne/Bord rechts, links, weicher Rand, Feldweg mit Grasnarbe, Stufen, rot, Randstein rechts, links */
export const F = { RINNE_R: 1, RINNE_L: 2, WEICH: 4, NARBE: 8, STUFEN: 16, ROT: 32, STEIN_R: 64, STEIN_L: 128 };
/** Markierung (Byte 1 von aI0): 1 Leitlinie, 2 durchgezogen, 3 Warnlinie, 4 Randlinien, 8 außerorts, 16/32/48 Aufteilung (Einbahn n Spuren, 3 Spuren, 4 Spuren), 128 Schutzstreifen */
export const zufall = (a, b = 0) => { let h = Math.imul(a + 1, 374761393) + Math.imul(b + 1, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

export class Gelaende {
  constructor(h) { this.h = h; }
  y(x, z) { const W = 2561, H = 1921; let u = (x - X0) / 4, v = (z - Z0) / 4; u = u < 0 ? 0 : u > W - 1.001 ? W - 1.001 : u; v = v < 0 ? 0 : v > H - 1.001 ? H - 1.001 : v; const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i, h = this.h; return (a + b < 1 ? h[k] + (h[k + 1] - h[k]) * a + (h[k + W] - h[k]) * b : h[k + W + 1] + (h[k + W] - h[k + W + 1]) * (1 - a) + (h[k + 1] - h[k + W + 1]) * (1 - b)) / 100; }
}
const wachs = (a, n) => { const b = new a.constructor(n); b.set(a); return b; };
/** Straßenflächen: Lage, Normale, (seitlich, längs), 8 Merkmalsbytes */
export class Flaeche {
  constructor(cap = 4096) { this.n = 0; this.k = 0; this.p = new Float32Array(cap * 3); this.no = new Int16Array(cap * 4); this.uv = new Float32Array(cap * 2); this.a = new Uint8Array(cap * 4); this.b = new Uint8Array(cap * 4); this.ix = new Uint32Array(cap * 3); this.ia = [0, 0, 0, 0]; this.ib = [0, 0, 0, 0]; }
  art(belag, stil = 0, hw = 0, ton = 128, merk = 0, x = 0, alter = 0, winkel = 0) { this.ia = [belag, stil, Math.min(255, Math.round(hw * 10)), ton]; this.ib = [merk, x, alter, Math.round(((winkel / (2 * Math.PI)) % 1 + 1) % 1 * 255)]; return this; }
  v(x, y, z, nx, ny, nz, u, s) { const n = this.n++; if (n * 3 + 3 > this.p.length) { const c = this.p.length / 3 * 2; this.p = wachs(this.p, c * 3); this.no = wachs(this.no, c * 4); this.uv = wachs(this.uv, c * 2); this.a = wachs(this.a, c * 4); this.b = wachs(this.b, c * 4); } let q = n * 3; this.p[q] = x; this.p[q + 1] = y; this.p[q + 2] = z; this.uv[n * 2] = u; this.uv[n * 2 + 1] = s; q = n * 4; this.no[q] = nx * 32767; this.no[q + 1] = ny * 32767; this.no[q + 2] = nz * 32767; for (let i = 0; i < 4; i++) { this.a[q + i] = this.ia[i]; this.b[q + i] = this.ib[i]; } return n; }
  t(a, b, c) { if (this.k + 3 > this.ix.length) this.ix = wachs(this.ix, this.ix.length * 2); this.ix[this.k++] = a; this.ix[this.k++] = b; this.ix[this.k++] = c; }
  fertig(ox = 0, oz = 0) {
    if (!this.k) return null; const n = this.n, p = this.p.slice(0, n * 3), I = this.ix, r = kugel(p, ox, oz);
    for (let i = 0; i < this.k; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3; if (this.no[I[i] * 4 + 1] > 23000 && (p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2]) < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } } // gefaltete Innenseiten enger Kurven
    return { ...r, p, no: this.no.slice(0, n * 4), uv: this.uv.slice(0, n * 2), a: this.a.slice(0, n * 4), b: this.b.slice(0, n * 4), ix: n < 65536 ? Uint16Array.from(this.ix.subarray(0, this.k)) : this.ix.slice(0, this.k) }; }
}
/** verschiebt p auf den Ursprung (ox, oz) und liefert Mittelpunkt + Radius */
export function kugel(p, ox, oz) { let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 3) { p[i] -= ox; p[i + 2] -= oz; for (let j = 0; j < 3; j++) { const v = p[i + j]; if (v < a[j]) a[j] = v; if (v > b[j]) b[j] = v; } } const c = [0, 1, 2].map((j) => (a[j] + b[j]) / 2); return { o: [ox, 0, oz], c, r: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 }; }
/** Bauteile mit Farbe (A = Glanz: 0 matt .. 1 blankes Metall) */
export class Bau {
  constructor(cap = 2048) { this.n = 0; this.k = 0; this.p = new Float32Array(cap * 3); this.no = new Int8Array(cap * 4); this.co = new Uint8Array(cap * 4); this.ix = new Uint32Array(cap * 3); this.c = [255, 255, 255, 0]; }
  farbe(hex, glanz = 0) { const v = parseInt(hex.slice(1), 16); this.c = [v >> 16, v >> 8 & 255, v & 255, glanz * 255]; return this; }
  v(x, y, z, nx, ny, nz) { const n = this.n++; if (n * 3 + 3 > this.p.length) { const c = this.p.length / 3 * 2; this.p = wachs(this.p, c * 3); this.no = wachs(this.no, c * 4); this.co = wachs(this.co, c * 4); } this.p[n * 3] = x; this.p[n * 3 + 1] = y; this.p[n * 3 + 2] = z; const q = n * 4; this.no[q] = nx * 127; this.no[q + 1] = ny * 127; this.no[q + 2] = nz * 127; for (let i = 0; i < 4; i++) this.co[q + i] = this.c[i]; return n; }
  t(a, b, c) { if (this.k + 3 > this.ix.length) this.ix = wachs(this.ix, this.ix.length * 2); this.ix[this.k++] = a; this.ix[this.k++] = b; this.ix[this.k++] = c; }
  /** ebenes Vieleck aus Raumpunkten, Vorderseite = Umlaufsinn (gegen den Uhrzeiger von vorn) */
  viereck(...P) { const [a, b, c] = P, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const i = P.map((q) => this.v(q[0], q[1], q[2], nx, ny, nz)); for (let k = 2; k < i.length; k++) this.t(i[0], i[k - 1], i[k]); return this; }
  /** Balken von A nach B mit Breite b (waagrecht) und Höhe h; ohne = Seiten weglassen: 'e' Enden, 'u' unten */
  balken(A, C, b, h, ohne = 'e', bob = 0) { let dx = C[0] - A[0], dy = C[1] - A[1], dz = C[2] - A[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let rx = -dz, rz = dx; const q = Math.hypot(rx, rz); if (q < 1e-3) { rx = 1; rz = 0; } else { rx /= q; rz /= q; } const ux = -rz * dy, uy = rz * dx - rx * dz, uz = rx * dy, s = uy < 0 ? -1 : 1, p = (P, r, u) => [P[0] + rx * r * b / 2 + ux * u * s * h / 2, P[1] + uy * u * s * h / 2 + bob, P[2] + rz * r * b / 2 + uz * u * s * h / 2], a = [p(A, -1, -1), p(A, 1, -1), p(A, 1, 1), p(A, -1, 1)], c = [p(C, -1, -1), p(C, 1, -1), p(C, 1, 1), p(C, -1, 1)]; this.viereck(a[3], a[2], c[2], c[3]); this.viereck(a[2], a[1], c[1], c[2]); this.viereck(a[0], a[3], c[3], c[0]); if (!ohne.includes('u')) this.viereck(a[1], a[0], c[0], c[1]); if (!ohne.includes('e')) { this.viereck(a[0], a[1], a[2], a[3]); this.viereck(c[1], c[0], c[3], c[2]); } return this; }
  /** Kasten: Mitte x,z, Unterkante y, Maße, Drehung wie rotation.y */
  kasten(x, y, z, b, h, t, dreh = 0, unten = false) { const c = Math.cos(dreh), s = Math.sin(dreh), p = (i, j, k) => [x + i * b / 2 * c + k * t / 2 * s, y + j * h, z - i * b / 2 * s + k * t / 2 * c]; this.viereck(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)); this.viereck(p(-1, 0, 1), p(1, 0, 1), p(1, 1, 1), p(-1, 1, 1)); this.viereck(p(1, 0, -1), p(-1, 0, -1), p(-1, 1, -1), p(1, 1, -1)); this.viereck(p(1, 0, 1), p(1, 0, -1), p(1, 1, -1), p(1, 1, 1)); this.viereck(p(-1, 0, -1), p(-1, 0, 1), p(-1, 1, 1), p(-1, 1, -1)); if (unten) this.viereck(p(-1, 0, -1), p(1, 0, -1), p(1, 0, 1), p(-1, 0, 1)); return this; }
  /** Rundstab von A nach C, Radien ra, rc, glatte Normalen */
  stab(A, C, ra, rc = ra, seg = 6, deckel = false) { let dx = C[0] - A[0], dy = C[1] - A[1], dz = C[2] - A[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let ax = Math.abs(dy) > .9 ? 1 : 0, ay = ax ? 0 : 1, ex = ay * dz, ey = -ax * dz, ez = ax * dy - ay * dx; const q = Math.hypot(ex, ey, ez) || 1; ex /= q; ey /= q; ez /= q; const fx = dy * ez - dz * ey, fy = dz * ex - dx * ez, fz = dx * ey - dy * ex, i = []; for (let k = 0; k <= seg; k++) { const w = k / seg * 2 * Math.PI, c = Math.cos(w), s = Math.sin(w), nx = ex * c + fx * s, ny = ey * c + fy * s, nz = ez * c + fz * s; i.push(this.v(A[0] + nx * ra, A[1] + ny * ra, A[2] + nz * ra, nx, ny, nz), this.v(C[0] + nx * rc, C[1] + ny * rc, C[2] + nz * rc, nx, ny, nz)); } for (let k = 0; k < seg; k++) { const a = i[k * 2], b = i[k * 2 + 1], c = i[k * 2 + 2], d = i[k * 2 + 3]; this.t(a, c, b); this.t(b, c, d); } if (deckel) { const m = this.v(C[0], C[1], C[2], dx, dy, dz), r = []; for (let k = 0; k <= seg; k++) { const w = k / seg * 2 * Math.PI, c = Math.cos(w), s = Math.sin(w); r.push(this.v(C[0] + (ex * c + fx * s) * rc, C[1] + (ey * c + fy * s) * rc, C[2] + (ez * c + fz * s) * rc, dx, dy, dz)); } for (let k = 0; k < seg; k++) this.t(m, r[k], r[k + 1]); } return this; }
  fertig(ox = 0, oz = 0) { if (!this.k) return null; const n = this.n, p = this.p.slice(0, n * 3), r = kugel(p, ox, oz); return { ...r, p, no: this.no.slice(0, n * 4), co: this.co.slice(0, n * 4), ix: n < 65536 ? Uint16Array.from(this.ix.subarray(0, this.k)) : this.ix.slice(0, this.k) }; }
}
/** Bildtafeln aus dem Atlas (Schilder, Geländergitter) */
export class Tafel {
  constructor() { this.p = []; this.no = []; this.uv = []; this.ix = []; }
  /** a unten links, b unten rechts, c oben rechts, d oben links (von vorn), r = [u0, v0, u1, v1] mit v0 oben */
  bild(a, b, c, d, r) { const n = this.p.length / 3, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; for (const q of [a, b, c, d]) { this.p.push(q[0], q[1], q[2]); this.no.push(nx / l, ny / l, nz / l); } this.uv.push(r[0], r[3], r[2], r[3], r[2], r[1], r[0], r[1]); this.ix.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  fertig(ox, oz) { if (!this.ix.length) return null; const p = Float32Array.from(this.p), r = kugel(p, ox, oz); return { ...r, p, no: Int8Array.from(this.no, (v) => v * 127), uv: Float32Array.from(this.uv), ix: this.p.length / 3 < 65536 ? Uint16Array.from(this.ix) : Uint32Array.from(this.ix) }; }
}

/** konvexes Vieleck (Punkte [x,z,u,s,l]) an a*x + b*z = c teilen -> [<=, >=] */
function teilen(P, a, b, c) { const L = [], R = []; for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n], d = a * p[0] + b * p[1] - c, e = a * q[0] + b * q[1] - c; if (d <= 1e-7) L.push(p); if (d >= -1e-7) R.push(p); if (d < -1e-7 && e > 1e-7 || d > 1e-7 && e < -1e-7) { const t = d / (d - e), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, p[3] + (q[3] - p[3]) * t, p[4] + (q[4] - p[4]) * t]; L.push(m); R.push(m); } } return [L, R]; }
function schneiden(P, a, b, raus) { let lo = 1e9, hi = -1e9; for (const p of P) { const v = a * p[0] + b * p[1]; if (v < lo) lo = v; if (v > hi) hi = v; } for (let c = (Math.floor(lo / 4 + 1e-5) + 1) * 4; c < hi - 1e-4; c += 4) { const [L, R] = teilen(P, a, b, c); if (L.length > 2) raus.push(L); P = R; if (P.length < 3) return; } raus.push(P); }

export class Bauer {
  constructor(roads, hoehen, klassen) { this.net = new Netz(roads); this.g = new Gelaende(hoehen); this.net.grund = (x, z) => this.g.y(x, z); this.kl = klassen; this.tol = .012; this._kacheln(); }
  klasse(x, z) { if (!this.kl) return 0; const i = (x - X0) / 2 | 0, j = (z - Z0) / 2 | 0; return i < 0 || j < 0 || i >= 5120 || j >= 3840 ? 0 : this.kl[j * 5120 + i]; }
  _kacheln() {
    const T = this.kach = Array.from({ length: NTX * NTZ }, () => ({ e: new Set(), n: [] })), { edges, nodes } = this.net, id = (x, z) => { const i = Math.floor((x - X0) / TILE), j = Math.floor((z - Z0) / TILE); return i < 0 || j < 0 || i >= NTX || j >= NTZ ? -1 : j * NTX + i; };
    this.id = id; edges.forEach((e, i) => { if (unterirdisch(e)) return; for (let k = 2; k < e.p.length; k += 2) { const ax = e.p[k - 2], az = e.p[k - 1], bx = e.p[k], bz = e.p[k + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 60) || 1; for (let q = 0; q <= n; q++) { const t = id(ax + (bx - ax) * q / n, az + (bz - az) * q / n); if (t >= 0) T[t].e.add(i); } } });
    for (let n = 0; n < nodes.length / 2; n++) { const t = id(nodes[n * 2], nodes[n * 2 + 1]); if (t >= 0) T[t].n.push(n); }
    // Radwege neben Straßen: rot
    const gr = new Map(), k = (a, b) => a * 4096 + b; edges.forEach((e) => { if (e.c > 3) return; for (let q = 2; q < e.p.length; q += 2) { const n = Math.ceil(Math.hypot(e.p[q] - e.p[q - 2], e.p[q + 1] - e.p[q - 1]) / 8) || 1; for (let j = 0; j <= n; j++) gr.set(k(Math.round((e.p[q - 2] + (e.p[q] - e.p[q - 2]) * j / n) / 12) + 600, Math.round((e.p[q - 1] + (e.p[q + 1] - e.p[q - 1]) * j / n) / 12) + 600), 1); } });
    for (const e of edges) if (e.c === 8 && !unterirdisch(e)) { let j = 0, m = 0; for (let q = 0; q < e.p.length; q += 2) { m++; const a = Math.round(e.p[q] / 12) + 600, b = Math.round(e.p[q + 1] / 12) + 600; if (gr.has(k(a, b)) || gr.has(k(a + 1, b)) || gr.has(k(a - 1, b)) || gr.has(k(a, b + 1)) || gr.has(k(a, b - 1))) j++; } e.rot = j / m > .6; }
  }
  normal(x, z) { const g = this.g, e = 3, a = g.y(x - e, z) - g.y(x + e, z), b = g.y(x, z - e) - g.y(x, z + e), l = 1 / Math.hypot(a, 2 * e, b); this._n = [a * l, 2 * e * l, b * l]; return this._n; }
  /** Vieleck auf das Gelände legen. P: [[x, z, u, s, lift], ...] konvex. hub(s, y): zusätzliche Höhe über dem Gelände y, an jeder Schnittecke neu gerechnet */
  decke(M, P, tol = this.tol, hub = null) {
    let A = 0; for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; } if (Math.abs(A) < 1e-4) return; if (A > 0) P = P.slice().reverse();
    const s1 = [], s2 = [], s3 = []; schneiden(P, 1, 0, s1); for (const q of s1) schneiden(q, 0, 1, s2); for (const q of s2) schneiden(q, 1, 1, s3); const g = this.g;
    if (s3.length > 1 && !hub) { // eben genug? dann ungeteilt
      const [a, b] = P; let c = P[2]; const ya = g.y(a[0], a[1]) + a[4], yb = g.y(b[0], b[1]) + b[4], yc = g.y(c[0], c[1]) + c[4], bx = b[0] - a[0], bz = b[1] - a[1], cx = c[0] - a[0], cz = c[1] - a[1], d = bx * cz - bz * cx; let eben = Math.abs(d) > .02;
      if (eben) { const mx = ((yb - ya) * cz - (yc - ya) * bz) / d, mz = ((yc - ya) * bx - (yb - ya) * cx) / d; aus: for (const q of s3) for (const p of q) if (Math.abs(ya + mx * (p[0] - a[0]) + mz * (p[1] - a[1]) - g.y(p[0], p[1]) - p[4]) > tol) { eben = false; break aus; } }
      if (eben) { s3.length = 0; s3.push(P); }
    }
    for (const q of s3) { const i = []; for (const p of q) { const n = this.normal(p[0], p[1]); const y = g.y(p[0], p[1]); i.push(M.v(p[0], y + p[4] + (hub ? hub(p[3], y) : 0), p[1], n[0], n[1], n[2], p[2], p[3])); } for (let k = 2; k < i.length; k++) M.t(i[0], i[k - 1], i[k]); }
  }
  /** Vieleck in fester Höhe (Brücken): P: [[x, z, u, s, y], ...] */
  platte(M, P) { let A = 0; for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; } if (A > 0) P = P.slice().reverse(); const i = P.map((p) => M.v(p[0], p[4], p[1], 0, 1, 0, p[2], p[3])); for (let k = 2; k < i.length; k++) M.t(i[0], i[k - 1], i[k]); }
  /** senkrechte Fläche entlang (a -> b), Vorderseite rechts der Laufrichtung. a,b: [x, z, s, oben, unten] relativ zum Gelände oder (fest) absolut */
  wand(M, a, b, fest) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 1e-3) return; const nx = -dz / l, nz = dx / l, g = this.g, T = [0, 1];
    if (!fest) { const c = []; for (const [p, q] of [[a[0], b[0]], [a[1], b[1]], [a[0] + a[1], b[0] + b[1]]]) { const lo = Math.min(p, q), hi = Math.max(p, q); for (let v = (Math.floor(lo / 4) + 1) * 4; v < hi; v += 4) c.push((v - p) / (q - p)); } const ya = g.y(a[0], a[1]), yb = g.y(b[0], b[1]); if (c.some((t) => Math.abs(g.y(a[0] + dx * t, a[1] + dz * t) - ya - (yb - ya) * t) > this.tol)) T.push(...c); T.sort((p, q) => p - q); }
    let o = -1, u = -1; for (const t of T) { const x = a[0] + dx * t, z = a[1] + dz * t, y = fest ? 0 : g.y(x, z), s = a[2] + (b[2] - a[2]) * t, h = a[3] + (b[3] - a[3]) * t, k = a[4] + (b[4] - a[4]) * t, p = M.v(x, y + h, z, nx, 0, nz, 0, s), q = M.v(x, y + k, z, nx, 0, nz, h - k, s); if (o >= 0) { M.t(o, q, p); M.t(o, u, q); } o = p; u = q; }
  }
  /** Stationen einer Kante: höchstens schritt Meter auseinander, mit Zusatzgrenzen */
  stationen(f, schritt, extra) { const r = []; let l = [...f.s.subarray(0, f.n)]; if (extra?.length) { l.push(...extra.filter((v) => v > .05 && v < f.len - .05)); l.sort((a, b) => a - b); } let v = 0; r.push(0); for (const s of l) { if (s - v < .04) continue; const n = Math.ceil((s - v) / schritt - .01); for (let k = 1; k <= n; k++) r.push(v + (s - v) * k / n); v = s; } if (f.len - r[r.length - 1] > .001) r[r.length - 1] = f.len; return r; }
  /** Aussehen einer Kante */
  stil(i) {
    const e = this.net.edges[i]; if (e.st) return e.st; const z = zufall(i), nam = e.n >= 0 ? zufall(e.n, 7) : z, c = e.c, ort = e.v <= 60; let b = B.ASPHALT, m = 0, merk = 0, x = 0, alter = 0, ton = 128;
    if (e.s === 1) b = c <= 4 || c === 7 || c === 6 ? B.KOPF : B.KLEIN; else if (e.s === 2) b = c >= 9 || c === 5 ? B.PLATTE : B.BETON; else if (e.s === 3) b = c === 7 ? B.ERDE : B.KIES;
    if (c === 8 && e.rot) { merk |= F.ROT; if (e.s === 0) ton = 120; } if (b === B.KIES || b === B.ERDE || c >= 7) merk |= F.WEICH; if (c === 7 && e.s === 3 && z < .8) merk |= F.NARBE; if (c === 10) { merk |= F.STUFEN; b = B.PLATTE; }
    if (b === B.ASPHALT) { alter = c <= 1 ? 30 + nam * 90 : c === 2 ? 60 + nam * 110 : c <= 4 ? 80 + nam * 150 : c === 6 ? 90 + z * 160 : 40 + z * 90; ton = 128 + (c <= 1 ? -14 : c <= 3 ? 2 : 8) + (nam - .5) * 26 + (z - .5) * 8; } else ton = 128 + (nam - .5) * 24;
    if (e.s === 0 && c <= 2 && e.w >= 5.8) { m = e.ow ? 0 : 1; if (!ort) m |= 8; if (c <= 1 || !ort) m |= 4; if (e.ow && e.ln > 1) { m |= 16 | 1; x = e.ln; } else if (!e.ow && e.ln === 3) m |= 32; else if (!e.ow && e.ln >= 4) m |= 48; if (c === 2 && ort && !e.ow && e.w >= 7.4 && e.ln === 2) m |= 128; }
    else if (e.s === 0 && c <= 1 && e.w >= 4) m = 4 | (ort ? 0 : 8);
    return e.st = { b, m, merk, x, alter: Math.min(255, alter), ton: Math.max(60, Math.min(200, ton)) };
  }
  /** Fußwege auf Plätzen und Pflasterflächen nicht noch einmal zeichnen */
  aufPlatz(i) { const e = this.net.edges[i]; if (e.pl != null) return e.pl; if (e.c < 5 || e.c === 7 || e.c === 6 || e.br) return e.pl = false; const f = this.net.frame(i), p = [0, 0, 0]; let n = 0, m = 0; for (let s = Math.min(1, f.len / 2); s < f.len; s += 3) for (const u of [-1, 1]) { this.net.punkt(f, s, u * (e.w / 2 + 1.2), p); const k = this.klasse(p[0], p[1]); n++; if (k === 6 || k === 11 && e.c >= 8 || k === 7 && e.c >= 8) m++; } return e.pl = n > 0 && m / n > .72; }
  /** Wie weit an den vier Enden einer Kante (Anfang rechts/links, Ende rechts/links) die Kreuzungsecke reicht: Dort weicht der Bordstein zurück, der Schneesaum läuft aus */
  saum(i) {
    const e = this.net.edges[i]; if (e.sm !== undefined) return e.sm; const r = [0, 0, 0, 0]; for (const [n, vor] of [[e.a, true], [e.b, false]]) for (const c of this.net.node(n).ecken) { if (c.A.zufahrt || c.B.zufahrt || c.A.part === c.B) continue; if (c.A.i === i && !c.A.vor === !vor) r[vor ? 0 : 3] = c.ea; if (c.B.i === i && !c.B.vor === !vor) r[vor ? 1 : 2] = c.eb; }
    return e.sm = r.some((v) => v > .5) ? r : null;
  }
  /** Fahrbahnband einer Kante in Kachel T (-1 = alles) */
  band(M, i, T, fern = 0) {
    const net = this.net, e = net.edges[i], f = net.frame(i), st = this.stil(i), hw = e.w / 2, en = e.c <= 7 && !fern ? net.enden(i) : null; let t0 = 0, t1 = 0, m0 = 0, m1 = 0;
    if (en) { const A = net.node(e.a), Z = net.node(e.b); if (en.a && !en.a.zufahrt && (A.echt || A.f.filter((q) => !q.zufahrt).length > 2)) { t0 = en.a.trim; m0 = en.a.vorrang && !this.ampelKnoten?.has(e.a) ? 0 : t0 + (this.ampelKnoten?.has(e.a) ? 4.2 : 0); } if (en.b && !en.b.zufahrt && (Z.echt || Z.f.filter((q) => !q.zufahrt).length > 2)) { t1 = en.b.trim; m1 = en.b.vorrang && !this.ampelKnoten?.has(e.b) ? 0 : t1 + (this.ampelKnoten?.has(e.b) ? 4.2 : 0); } }
    const ex = [t0, f.len - t1, m0, f.len - m1], w0 = m0 ? 18 : 0, w1 = m1 ? 18 : 0; if (st.m & 1 && !(st.m & 48) && f.len > 60) { if (w0) ex.push(m0 + w0); if (w1) ex.push(f.len - m1 - w1); }
    const hb = !fern && net.huebe?.[i]; if (hb) for (const u of hb) for (let q = -u.p - 9; q <= u.p + 9; q += q > -u.p - .5 && q < u.p + .5 ? .8 : 1.5) ex.push(u.s + q); const ad = fern ? null : net.auf(i), L = Math.min(AUFFAHRT, f.len * .5), naht = (s) => ad && (ad[0] != null && s < L - .01 || ad[1] != null && f.len - s < L - .01); if (ad) for (let q = 1; q <= L; q += 1.5) ex.push(ad[0] != null ? q : -1, ad[1] != null ? f.len - q : -1); if (ad) ex.push(ad[0] != null ? L : -1, ad[1] != null ? f.len - L : -1);
    const sm = !en || e.br || (st.m & 48) === 16 || st.b > B.KLEIN ? null : this.saum(i), aus = (v, q) => Math.max(0, Math.min(1.6, (Math.max(sm[v] - q, q - f.len + sm[v + 2])) * .42)); if (sm) sm.forEach((v, k) => { for (let q = v; q > 0 && q > v - 4; q -= 1.3) ex.push(k < 2 ? q : f.len - q); });
    const S = fern ? this.fernStationen(f, fern) : this.stationen(f, 4, ex), p = [0, 0, 0], ort = e.v <= 60 && e.c <= 4 && e.s === 0; let ax, az, bx, bz, ya; const rinne = ort ? (e.sw & 1 ? F.RINNE_R : F.STEIN_R) | (e.sw & 2 ? F.RINNE_L : F.STEIN_L) : 0;
    for (let k = 0; k < S.length; k++) {
      const s = S[k]; net.punkt(f, s, hw, p); const cx = p[0], cz = p[1], yc = p[2]; net.punkt(f, s, -hw, p); const dx = p[0], dz = p[1];
      if (k && (T < 0 || this.id((ax + bx + cx + dx) / 4, (az + bz + cz + dz) / 4) === T)) {
        const v = S[k - 1], q = (s + v) / 2, kurz = f.len - m0 - m1 < 5, mR = q > t0 && q < f.len - t1, mM = !kurz && q > m0 && q < f.len - m1; let m = mM ? st.m : st.m & ~3; if (!mR || f.len - t0 - t1 < 5) m &= ~132; if (mM && (st.m & 51) === 1 && f.len > 60 && (w0 && q < m0 + w0 || w1 && q > f.len - m1 - w1)) m = m & ~3 | 3; if (!mM) m &= ~48 & ~3;
        M.art(st.b, m, hw, st.ton, st.merk | (mR ? rinne : 0), st.x, st.alter, Math.atan2(cz - az + dz - bz, cx - ax + dx - bx));
        if (e.br) { if (fern) this.platte(M, [[ax, az, hw, v, ya + .1], [bx, bz, -hw, v, ya + .1], [dx, dz, -hw, s, yc + .1], [cx, cz, hw, s, yc + .1]]); else this.platte(M, [[ax, az, hw, v, ya + HUB], [bx, bz, -hw, v, ya + HUB], [dx, dz, -hw, s, yc + HUB], [cx, cz, hw, s, yc + HUB]]); }
        else if (fern) { const g = this.g, y0 = Math.max(g.y(ax, az), g.y(bx, bz), g.y((ax + bx) / 2, (az + bz) / 2)) + .1, y1 = Math.max(g.y(cx, cz), g.y(dx, dz), g.y((cx + dx) / 2, (cz + dz) / 2)) + .1; this.platte(M, [[ax, az, hw, v, y0], [bx, bz, -hw, v, y0], [dx, dz, -hw, s, y1], [cx, cz, hw, s, y1]]); }
        else if (hb && (this.amHub(hb, v) || this.amHub(hb, s)) || naht((v + s) / 2)) this.rampe(M, i, [ax, az], [bx, bz], [cx, cz], [dx, dz], v, s, hw);
        else if (sm && (aus(0, q) || aus(1, q))) for (const [w, a, b] of [[aus(0, q), hw, 0], [aus(1, q), 0, -hw]]) { // Kreuzungsbereich: jede Seite für sich, der Schneesaum wandert zum Rand hinaus
          M.ib[1] = w ? Math.round(w * 100) : st.x; M.ia[1] = w ? m | 64 : m; const P = (x0, z0, x1, z1, u, t) => { const k = (hw - u) / (2 * hw); return [x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, u, t, HUB]; }; this.decke(M, [P(ax, az, bx, bz, a, v), P(ax, az, bx, bz, b, v), P(cx, cz, dx, dz, b, s), P(cx, cz, dx, dz, a, s)]); }
        else this.decke(M, [[ax, az, hw, v, HUB], [bx, bz, -hw, v, HUB], [dx, dz, -hw, s, HUB], [cx, cz, hw, s, HUB]]);
      }
      ax = cx; az = cz; bx = dx; bz = dz; ya = yc;
    }
  }
  amHub(l, s) { return l.some((u) => Math.abs(s - u.s) < u.p + 9); }
  /** Stück einer Fahrbahn an einem Bahnübergang oder vor einem Brückendeck: quer zweigeteilt, Höhe = Gelände + Hub, nie unter dem Gelände */
  rampe(M, i, a, b, c, d, v, s, hw) { const g = this.g, H = (q, y) => Math.max(0, this.hub?.(i, q, y) ?? 0, this.net.steig(i, q, y)), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2], P = (p, u, q) => [p[0], p[1], u, q, HUB]; this.decke(M, [P(a, hw, v), P(m, 0, v), P(n, 0, s), P(c, hw, s)], 0, H); this.decke(M, [P(m, 0, v), P(b, -hw, v), P(d, -hw, s), P(n, 0, s)], 0, H);
    const W = (p, q, sp, sq) => { const hp = this.net.steig(i, sp, g.y(p[0], p[1])), hq = this.net.steig(i, sq, g.y(q[0], q[1])); if (Math.max(hp, hq) > .03) this.wand(M, [p[0], p[1], sp, HUB + hp, -.05], [q[0], q[1], sq, HUB + hq, -.05]); }; W(a, c, v, s); W(d, b, s, v); } // Flanken der Auffahrt vor einem Brückendeck
  fernStationen(f, max) { const r = [0]; let l = 0; for (let k = 1; k < f.n; k++) { const last = k === f.n - 1; if (!last && f.s[k] - f.s[l] < max && f.nx[k] * f.nx[l] + f.nz[k] * f.nz[l] > .992 && f.nx[k + 1] * f.nx[l] + f.nz[k + 1] * f.nz[l] > .985) continue; const a = r[r.length - 1], n = Math.ceil((f.s[k] - a) / max); for (let q = 1; q <= n; q++) r.push(a + (f.s[k] - a) * q / n); l = k; } return r; }
  /** Fahrbahnecken eines Knotens (Fächer vom Knoten aus) */
  ecken(M, kn) {
    const u = (x, z) => [x, z, x, z, HUB]; for (const c of kn.ecken) { const da = c.A.c === c.B.c && c.A.e.s !== c.B.e.s && c.A.part !== c.B && kn.f.length > 2, m = da ? !c.A.part !== !c.B.part ? c.A.part ? c.A : c.B : c.A.hw < c.B.hw ? c.B : c.A : c.A.c > c.B.c || c.A.c === c.B.c && c.A.hw < c.B.hw ? c.A : c.B; /* gleicher Rang, zweierlei Belag: Die Ecke gehört zur durchgehenden, sonst breiteren Straße, sonst läge ein Keil aus dem Belag der Seitengasse quer in ihr */ if ((c.A.zufahrt || c.B.zufahrt) && kn.geh.length) { const h = c.A.zufahrt ? c.B.wl : c.A.wr; if (h && !(c.A.zufahrt && c.B.zufahrt)) continue; } const st = this.stil(m.i); let R = 0; // Asphaltecken: u = Weite vom Knoten zum Bordstein, damit der Schneesaum (Winter) der Ecke folgt
      if (st.b === B.ASPHALT) { R = 25; for (let k = 0; k < c.I.length; k += 2) R = Math.min(R, Math.hypot(c.I[k] - kn.x, c.I[k + 1] - kn.z)); R = Math.round(R * 10) / 10; if (R < 1.5) R = 0; } const o = (x, z) => [x, z, R, 0, HUB]; M.art(st.b, R ? 64 : 0, 0, st.ton, st.merk & F.ROT, R * 10, st.alter, 0);
      for (let k = 2; k < c.I.length; k += 2) { const P = R ? [[kn.x, kn.z, 0, 0, HUB], o(c.I[k - 2], c.I[k - 1]), o(c.I[k], c.I[k + 1])] : [u(kn.x, kn.z), u(c.I[k - 2], c.I[k - 1]), u(c.I[k], c.I[k + 1])]; if (kn.y != null) { for (const q of P) q[4] = kn.y + HUB; this.platte(M, P); } else this.decke(M, P); } }
    if (kn.fuss.length > 1 && kn.fuss.some((a) => !a.part)) { const a = kn.fuss.reduce((p, q) => q.hw < p.hw ? q : p), st = this.stil(a.i), r = a.hw, P = []; if (this.aufPlatz(a.i)) return; M.art(st.b, 0, 0, st.ton, st.merk & F.ROT, 0, st.alter, 0); for (let k = 0; k < 8; k++) P.push([kn.x + Math.cos(k * Math.PI / 4) * r, kn.z + Math.sin(k * Math.PI / 4) * r, kn.x + Math.cos(k * Math.PI / 4) * r, kn.z + Math.sin(k * Math.PI / 4) * r, kn.y != null ? kn.y + HUB : HUB]); if (kn.y != null) this.platte(M, P); else this.decke(M, P); }
  }
  /** Bordstein + Gehweg eines Stücks: innere und äußere Linie (je [x,z]), s, Bordhöhe. fest = absolute Grundhöhe je Ende */
  gehstueck(M, i0, o0, s0, h0, i1, o1, s1, h1, w, fest, ton = 128, auf = null) {
    const q = .15 / Math.max(.3, w), m0 = [i0[0] + (o0[0] - i0[0]) * q, i0[1] + (o0[1] - i0[1]) * q], m1 = [i1[0] + (o1[0] - i1[0]) * q, i1[1] + (o1[1] - i1[1]) * q], a = Math.atan2(i1[1] - i0[1], i1[0] - i0[0]) - Math.PI / 2, k0 = h0 + (AUSSEN - h0) * q, k1 = h1 + (AUSSEN - h1) * q, y0 = fest ? fest[0] : 0, y1 = fest ? fest[1] : 0, [a0, b0, a1, b1] = auf ?? [0, 0, 0, 0] /* Auffahrt zum Brückendeck: Bord und Außenkante, vorn und hinten */, c0 = a0 + (b0 - a0) * q, c1 = a1 + (b1 - a1) * q, D = (P) => fest ? this.platte(M, P) : this.decke(M, P);
    // Umlauf prüfen: Vorderseite der Bordwand zeigt von der Gehwegseite weg
    const kreuz = (i1[0] - i0[0]) * (o0[1] - i0[1]) - (i1[1] - i0[1]) * (o0[0] - i0[0]) + (i1[0] - i0[0]) * (o1[1] - i1[1]) - (i1[1] - i0[1]) * (o1[0] - i1[0]), W = (a, b) => kreuz > 0 ? this.wand(M, b, a, !!fest) : this.wand(M, a, b, !!fest);
    M.art(B.BORD, 0, 0, ton, 0, 0, 0, a); W([i0[0], i0[1], s0, y0 + h0 + a0, y0 + HUB - .03], [i1[0], i1[1], s1, y1 + h1 + a1, y1 + HUB - .03]); D([[i0[0], i0[1], 0, s0, y0 + h0 + a0], [m0[0], m0[1], .15, s0, y0 + k0 + c0], [m1[0], m1[1], .15, s1, y1 + k1 + c1], [i1[0], i1[1], 0, s1, y1 + h1 + a1]]);
    if (w > .3) { M.art(B.PLATTE, 0, 0, ton, 0, 0, 0, a); D([[m0[0], m0[1], .15, s0, y0 + k0 + c0], [o0[0], o0[1], w, s0, y0 + AUSSEN + b0], [o1[0], o1[1], w, s1, y1 + AUSSEN + b1], [m1[0], m1[1], .15, s1, y1 + k1 + c1]]); if (!fest) { M.art(B.BORD, 0, 0, ton - 10, 0, 0, 0, a); if (kreuz > 0) this.wand(M, [o0[0], o0[1], s0, AUSSEN + b0, -.12], [o1[0], o1[1], s1, AUSSEN + b1, -.12]); else this.wand(M, [o1[0], o1[1], s1, AUSSEN + b1, -.12], [o0[0], o0[1], s0, AUSSEN + b0, -.12]); } }
  }
  gehwege(M, i, T) {
    const net = this.net, e = net.edges[i]; if (!e.sw || e.c > 5) return; const f = net.frame(i), en = net.enden(i), w = gehbreite(e.c), hw = e.w / 2, ton = 128 + (zufall(e.n + 9, 3) - .5) * 30;
    for (const re of [true, false]) { if (!(e.sw & (re ? 1 : 2))) continue; const g = re ? 1 : -1, a = re ? en.r0 : en.l0, b = f.len - (re ? en.r1 : en.l1), t0 = re ? en.tr0 : en.tl0, t1 = re ? en.tr1 : en.tl1; if (b - a < .2) continue;
      const ad = net.auf(i), L = Math.min(AUFFAHRT, f.len * .5), st = (p, s) => net.steig(i, s, this.g.y(p[0], p[1])), S = this.stationen(f, 4, [...(ad ? [L, L / 2, f.len - L, f.len - L / 2] : []), a, b, t0, t0 + (t0 ? RAMPE : 0), f.len - t1, f.len - t1 - (t1 ? RAMPE : 0)]).filter((s) => s >= a - .06 && s <= b + .06); let v = null;
      for (const s of S) { const p = net.punkt(f, s, g * hw), q = net.punkt(f, s, g * (hw + w)), h = net.bord(en, f.len, s, re), c = { p, q, s, h }; if (v && this.id((v.p[0] + q[0]) / 2, (v.p[1] + q[1]) / 2) === T) this.gehstueck(M, v.p, v.q, v.s, v.h, p, q, s, h, w, e.br && e.y ? [v.p[2], p[2]] : null, ton, ad ? [st(v.p, v.s), st(v.q, v.s), st(p, s), st(q, s)] : null); v = c; }
      // offene Enden schließen, wenn dort keine Ecke anschließt
    }
  }
  gehecken(M, kn) { const h = (c) => HUB + (c.tief ? .03 : .12), fest = kn.y != null ? [kn.y, kn.y] : null; for (const c of kn.geh) { if (!c.O.length) continue; const n = c.I.length / 2, L = [0]; for (let k = 1; k < n; k++) L.push(L[k - 1] + Math.hypot(c.I[k * 2] - c.I[k * 2 - 2], c.I[k * 2 + 1] - c.I[k * 2 - 1])); const ton = 128 + (zufall(c.A.e.n + 9, 3) - .5) * 30; for (let k = 1; k < n; k++) { const i0 = [c.I[k * 2 - 2], c.I[k * 2 - 1]], i1 = [c.I[k * 2], c.I[k * 2 + 1]], o0 = [c.O[k * 2 - 2], c.O[k * 2 - 1]], o1 = [c.O[k * 2], c.O[k * 2 + 1]], w = (Math.hypot(o0[0] - i0[0], o0[1] - i0[1]) + Math.hypot(o1[0] - i1[0], o1[1] - i1[1])) / 2; if (w < .05 || Math.hypot(i1[0] - i0[0], i1[1] - i0[1]) + Math.hypot(o1[0] - o0[0], o1[1] - o0[1]) < .03) continue; const e0 = c.tief ? h(c) : c.A.tiefR ? h(c) : h(c); this.gehstueck(M, i0, o0, L[k - 1], e0, i1, o1, L[k], e0, w, fest, ton); } } }

  /** Aufgemaltes und Eingelassenes: Rechteck auf dem Band einer Kante, seitlich u0..u1, längs s0..s1 (von a->b gemessen) */
  fleck(M, i, u0, u1, s0, s1, lift = HUB) { const net = this.net, e = net.edges[i], f = net.frame(i); if (s1 - s0 < .02) return; const n = Math.max(1, Math.ceil((s1 - s0) / 3)); let a = null, b = null; for (let k = 0; k <= n; k++) { const s = s0 + (s1 - s0) * k / n, c = net.punkt(f, s, u1), d = net.punkt(f, s, u0), v = s0 + (s1 - s0) * (k - 1) / n; if (a) { const P = [[a[0], a[1], u1, v], [b[0], b[1], u0, v], [d[0], d[1], u0, s], [c[0], c[1], u1, s]]; if (e.br && e.y) { P[0].push(a[2] + lift); P[1].push(a[2] + lift); P[2].push(c[2] + lift); P[3].push(c[2] + lift); this.platte(M, P); } else { for (const q of P) q.push(lift); this.decke(M, P, .02); } } a = c; b = d; } }
  /** Bild aus dem Fahrbahnatlas: Mitte (u, s), Maße b x l, gedreht in Fahrtrichtung (vor = a->b), nr = Feld 0..15 */
  bild(M, i, u, s, b, l, vor, nr) { const net = this.net, f = net.frame(i); if (s - l / 2 < 0 || s + l / 2 > f.len) return; const br = net.edges[i].br, n = l > 3 ? 2 : 1, c = nr % 4, r = nr >> 2; for (let k = 0; k < n; k++) { const s0 = s - l / 2 + l * k / n, s1 = s0 + l / n, U = (q) => (c + .02 + .96 * q) / 4, V = (q) => (r + .02 + .96 * q) / 4, P = [[u + b / 2, s0], [u - b / 2, s0], [u - b / 2, s1], [u + b / 2, s1]].map(([q, t]) => { const p = net.punkt(f, t, q), a = (q - u) / b + .5, d = (t - s) / l + .5; return [p[0], p[1], U(vor ? a : 1 - a), V(vor ? 1 - d : d), br ? p[2] + HUB : HUB]; }); if (br) this.platte(M, P); else this.decke(M, P, .02); } }
}

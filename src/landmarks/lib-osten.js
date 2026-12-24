// Baukasten für Bahnhof und Osten: sammelt Dreiecke je Material (mit Eckenfarbe) und macht daraus wenige Meshes.
//   const b = new Bau(x0, z0);  b.in(x, y, z, ry, () => { b.use('metall', '#444'); b.box(...); });  const g = b.fertig({ metall: mat(...), ... });
// Örtliches System: x rechts, y hoch, z nach vorn (zum Betrachter); ry wie Object3D.rotation.y. kante(ax,az,bx,bz) legt x auf die Kante, z zeigt nach außen (Grundriss gegen den Uhrzeigersinn, Norden oben).
import * as THREE from 'three';
import { amStueck } from './lib-stueck.js';

const C = new THREE.Color();
export const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
/** kleiner Zufall mit festem Anfang */
export function zufall(s) { let a = s >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export class Bau {
  /** Ursprung des Ergebnisses in der Welt (für Genauigkeit und Kugelhülle) */
  /** ry gesetzt: alles wird im gedrehten örtlichen Rahmen gebaut (Ursprung x,z), Muster mit local:true liegen dann an den Fluchten */
  constructor(x = 0, z = 0, ry = null) { this.R = ry == null ? null : rahmenWelt(x, z, ry); this.P0 = [x, 0, z]; this.ry = ry ?? 0; this.O = ry == null ? [x, 0, z] : [0, 0, 0]; this.teile = new Map(); this.F = { x: 0, y: 0, z: 0, c: 1, s: 0 }; this.use('weiss'); }
  use(name, farbe = '#ffffff') { let t = this.teile.get(name); if (!t) this.teile.set(name, t = { p: [], n: [], c: [], u: [] }); this.t = t; C.set(farbe); this.r = C.r; this.g = C.g; this.b = C.b; return this; }
  /** Rahmen verschieben/drehen, fn ausführen, zurück */
  in(x, y, z, ry, fn) { const f = this.F, c = Math.cos(ry), s = Math.sin(ry); this.F = { x: f.x + x * f.c + z * f.s, y: f.y + y, z: f.z - x * f.s + z * f.c, c: f.c * c - f.s * s, s: f.s * c + f.c * s }; fn(this); this.F = f; return this; }
  /** Rahmen auf eine Kante der Welt/des Rahmens: x von a nach b, z nach außen. fn(b, Länge) */
  kante(ax, az, bx, bz, fn, y = 0) { const l = Math.hypot(bx - ax, bz - az); return this.in(ax, y, az, Math.atan2(-(bz - az), bx - ax), () => fn(this, l)); }
  /** örtlich -> Welt */
  welt(x, y, z) { const f = this.F; return [f.x + x * f.c + z * f.s, f.y + y, f.z - x * f.s + z * f.c]; }
  winkel() { return Math.atan2(this.F.s, this.F.c); }

  v(x, y, z, nx, ny, nz, u = 0, v = 0) { const f = this.F, t = this.t; t.p.push(f.x + x * f.c + z * f.s - this.O[0], f.y + y, f.z - x * f.s + z * f.c - this.O[2]); t.n.push(nx * f.c + nz * f.s, ny, -nx * f.s + nz * f.c); t.c.push(this.r, this.g, this.b); t.u.push(u, v); }
  /** Dreieck a,b,c (von außen gegen den Uhrzeigersinn), Normalen freiwillig */
  tri(a, b, c, na, nb, nc, ua, ub, uc) {
    if (!na) { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], X = c[0] - a[0], Y = c[1] - a[1], Z = c[2] - a[2], i = y * Z - z * Y, j = z * X - x * Z, k = x * Y - y * X, l = Math.hypot(i, j, k); if (l < 1e-9) return this; na = nb = nc = [i / l, j / l, k / l]; }
    this.v(a[0], a[1], a[2], na[0], na[1], na[2], ua?.[0], ua?.[1]); this.v(b[0], b[1], b[2], nb[0], nb[1], nb[2], ub?.[0], ub?.[1]); this.v(c[0], c[1], c[2], nc[0], nc[1], nc[2], uc?.[0], uc?.[1]); return this;
  }
  quad(a, b, c, d, N, U) { const [na, nb, nc, nd] = N ?? [], [ua, ub, uc, ud] = U ?? []; this.tri(a, b, c, na, nb, nc, ua, ub, uc); return this.tri(a, c, d, na, nc, nd, ua, uc, ud); }
  /** Quader; ohne = weggelassene Seiten aus 'xXyYzZ' (klein = kleinere Koordinate) */
  box(x0, y0, z0, x1, y1, z1, ohne = '') {
    if (!ohne.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); if (!ohne.includes('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    if (!ohne.includes('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); if (!ohne.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (!ohne.includes('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); if (!ohne.includes('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); return this;
  }
  /** Quader um (x,z), Unterkante y, gedreht */
  kiste(x, y, z, w, h, d, ry = 0, ohne = '') { return this.in(x, y, z, ry, () => this.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, ohne)); }
  /** Rundstab zwischen zwei Punkten */
  stab(a, b, r0, r1 = r0, n = 8, deckel = true) {
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    let ux = Math.abs(dy) > .9 ? 1 : 0, uy = Math.abs(dy) > .9 ? 0 : 1, uz = 0; let vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux; const m = Math.hypot(vx, vy, vz); vx /= m; vy /= m; vz /= m; ux = vy * dz - vz * dy; uy = vz * dx - vx * dz; uz = vx * dy - vy * dx;
    const R = []; for (let i = 0; i <= n; i++) { const w = i / n * TAU, c = Math.cos(w), s = Math.sin(w); R.push([ux * c + vx * s, uy * c + vy * s, uz * c + vz * s]); }
    for (let i = 0; i < n; i++) { const p = R[i], q = R[i + 1], P = (o, k, r) => [o[0] + k[0] * r, o[1] + k[1] * r, o[2] + k[2] * r]; this.quad(P(a, p, r0), P(a, q, r0), P(b, q, r1), P(b, p, r1), [p, q, q, p]); if (deckel) { if (r1 > .001) this.tri(b, P(b, p, r1), P(b, q, r1)); if (r0 > .001) this.tri(a, P(a, q, r0), P(a, p, r0)); } }
    return this;
  }
  rohr(pts, r, n = 6) { for (let i = 1; i < pts.length; i++) this.stab(pts[i - 1], pts[i], r, r, n, i === 1 || i === pts.length - 1); return this; }
  /** Drehkörper um (x,z): Profil [[r,y],...] von unten nach oben, außen; hart = Kanten nicht runden */
  dreh(x, z, prof, n = 24, { a0 = 0, a1 = TAU, hart = false, innen = false } = {}) {
    const N = prof.map((p, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    for (let i = 0; i < n; i++) { const w0 = lerp(a0, a1, i / n), w1 = lerp(a0, a1, (i + 1) / n), c0 = Math.cos(w0), s0 = Math.sin(w0), c1 = Math.cos(w1), s1 = Math.sin(w1);
      for (let k = 1; k < prof.length; k++) { const [r0, y0] = prof[k - 1], [r1, y1] = prof[k]; let n0 = N[k - 1], n1 = N[k]; if (hart) { const l = Math.hypot(r1 - r0, y1 - y0) || 1; n0 = n1 = [(y1 - y0) / l, -(r1 - r0) / l]; }
        const g = innen ? -1 : 1, A = [x + r0 * c1, y0, z + r0 * s1], B = [x + r0 * c0, y0, z + r0 * s0], D = [x + r1 * c0, y1, z + r1 * s0], E = [x + r1 * c1, y1, z + r1 * s1], na = [n0[0] * c1 * g, n0[1] * g, n0[0] * s1 * g], nb = [n0[0] * c0 * g, n0[1] * g, n0[0] * s0 * g], nd = [n1[0] * c0 * g, n1[1] * g, n1[0] * s0 * g], ne = [n1[0] * c1 * g, n1[1] * g, n1[0] * s1 * g];
        if (innen) { if (r0 > 1e-4) this.tri(B, A, D, nb, na, nd); if (r1 > 1e-4) this.tri(A, E, D, na, ne, nd); } else { if (r0 > 1e-4) this.tri(A, B, D, na, nb, nd); if (r1 > 1e-4) this.tri(A, D, E, na, nd, ne); } } }
    return this;
  }
  /** Fläche über einem Vieleck [[x,z],...] bei y (nach oben, unten: true = nach unten) */
  flaeche(pts, y, unten = false, loecher = []) {
    const V = pts.map((p) => new THREE.Vector2(p[0], -p[1])), H = loecher.map((h) => h.map((p) => new THREE.Vector2(p[0], -p[1]))); if (THREE.ShapeUtils.isClockWise(V)) V.reverse(); for (const h of H) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse();
    const A = [V, ...H].flat(), Y = typeof y === 'function' ? y : () => y; for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(V, H)) { const a = [A[i].x, 0, -A[i].y], b = [A[j].x, 0, -A[j].y], c = [A[k].x, 0, -A[k].y]; for (const p of [a, b, c]) p[1] = Y(p[0], p[2]); unten ? this.tri(a, c, b) : this.tri(a, b, c); } return this;
  }
  /** Körper über einem Vieleck (beliebige Drehrichtung) von y0 bis y1 (Zahl oder fn(x,z)) */
  prisma(pts, y0, y1, { deckel = true, boden = false, waende = true, loecher = [] } = {}) {
    let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } const P = s < 0 ? pts : [...pts].reverse(), Y = typeof y1 === 'function' ? y1 : () => y1;
    if (waende) for (const [ring, um] of [[P, false], ...loecher.map((h) => [h, true])]) { let q = ring; if (um) { let a = 0; for (let i = 0; i < q.length; i++) { const m = q[i], n = q[(i + 1) % q.length]; a += m[0] * n[1] - n[0] * m[1]; } if (a < 0) q = [...q].reverse(); } for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], Y(...b), b[1]], [a[0], Y(...a), a[1]]); } }
    if (deckel) this.flaeche(P, y1, false, loecher); if (boden) this.flaeche(P, y0, true, loecher); return this;
  }
  /** Profil [[z,y],...] entlang x von x0 bis x1 gezogen; rund = weiche Normalen; beide = auch Rückseite. Außenseite links der Laufrichtung (z wächst -> oben) */
  zug(prof, x0, x1, { rund = false, enden = false, stuecke = 1 } = {}) {
    const N = prof.map((p, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [0, (b[0] - a[0]) / l, -(b[1] - a[1]) / l]; });
    for (let s = 0; s < stuecke; s++) { const X0 = lerp(x0, x1, s / stuecke), X1 = lerp(x0, x1, (s + 1) / stuecke); for (let i = 1; i < prof.length; i++) { const [za, ya] = prof[i - 1], [zb, yb] = prof[i]; this.quad([X0, yb, zb], [X1, yb, zb], [X1, ya, za], [X0, ya, za], rund ? [N[i], N[i], N[i - 1], N[i - 1]] : null); } }
    if (enden) { const V = prof.map((p) => new THREE.Vector2(p[0], p[1])); for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(V, [])) { const a = prof[i], b = prof[j], c = prof[k]; this.tri([x1, a[1], a[0]], [x1, c[1], c[0]], [x1, b[1], b[0]]); this.tri([x0, a[1], a[0]], [x0, b[1], b[0]], [x0, c[1], c[0]]); this.tri([x1, a[1], a[0]], [x1, b[1], b[0]], [x1, c[1], c[0]]); this.tri([x0, a[1], a[0]], [x0, c[1], c[0]], [x0, b[1], b[0]]); } }
    return this;
  }
  /** Wand in der Ebene z = 0 (Vorderseite +z) von (0,y0) bis (w,y1) mit Öffnungen [x0,y0,x1,y1]; tief = Leibung nach innen */
  wand(w, y0, y1, loch = [], tief = .25) {
    const xs = [...new Set([0, w, ...loch.flatMap((l) => [clamp(l[0], 0, w), clamp(l[2], 0, w)])])].sort((a, b) => a - b), ys = [...new Set([y0, y1, ...loch.flatMap((l) => [clamp(l[1], y0, y1), clamp(l[3], y0, y1)])])].sort((a, b) => a - b);
    for (let j = 1; j < ys.length; j++) { let s = null; const yy = (ys[j] + ys[j - 1]) / 2; for (let i = 1; i <= xs.length; i++) { const xx = i < xs.length ? (xs[i] + xs[i - 1]) / 2 : null, frei = xx == null || loch.some((l) => xx > l[0] && xx < l[2] && yy > l[1] && yy < l[3]); if (!frei && s == null) s = xs[i - 1]; if (frei && s != null) { const e = xs[i - 1]; this.quad([s, ys[j - 1], 0], [e, ys[j - 1], 0], [e, ys[j], 0], [s, ys[j], 0]); s = null; } } }
    if (tief) for (const [a, b, c, d] of loch) { this.quad([a, b, 0], [a, b, -tief], [a, d, -tief], [a, d, 0]); this.quad([c, b, -tief], [c, b, 0], [c, d, 0], [c, d, -tief]); this.quad([a, d, 0], [a, d, -tief], [c, d, -tief], [c, d, 0]); this.quad([a, b, -tief], [a, b, 0], [c, b, 0], [c, b, -tief]); }
    return this;
  }
  /** Fensterrahmen + Teilung vor der Ebene z: Rahmen r breit, nx/ny Felder */
  rahmen(x0, y0, x1, y1, z, { r = .06, t = .06, nx = 1, ny = 1 } = {}) { this.box(x0, y0, z, x0 + r, y1, z + t, 'z'); this.box(x1 - r, y0, z, x1, y1, z + t, 'z'); this.box(x0 + r, y0, z, x1 - r, y0 + r, z + t, 'zxX'); this.box(x0 + r, y1 - r, z, x1 - r, y1, z + t, 'zxX'); for (let i = 1; i < nx; i++) { const x = lerp(x0, x1, i / nx); this.box(x - r / 2, y0 + r, z, x + r / 2, y1 - r, z + t, 'zyY'); } for (let i = 1; i < ny; i++) { const y = lerp(y0, y1, i / ny); this.box(x0 + r, y - r / 2, z, x1 - r, y + r / 2, z + t, 'zxX'); } return this; }
  scheibe(x0, y0, x1, y1, z) { return this.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]); }
  /** Bild aus der Tafel: Mitte x, Unterkante y, in Ebene z, Vorderseite +z; hinten = auch von hinten lesbar */
  bild(f, x, y, z, w, h, hinten = 0) { const [u0, v0, u1, v1] = f, a = x - w / 2, b = x + w / 2, U = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; this.quad([a, y, z], [b, y, z], [b, y + h, z], [a, y + h, z], null, U); if (hinten) this.quad([b, y, z - hinten], [a, y, z - hinten], [a, y + h, z - hinten], [b, y + h, z - hinten], null, U); return this; }
  /** Fläche auf dem Gelände (Welt-Vieleck [[x,z],...]), genau auf den Geländedreiecken, um `ab` angehoben */
  decke(pts, hoehe, ab = .04, X0 = -5120, Z0 = -4096, G = 4) {
    const R = this.R; if (R) pts = pts.map((p) => R.w(...p));
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const F = this.F; this.F = { x: 0, y: 0, z: 0, c: 1, s: 0 }; const Y = R ? (x, z) => hoehe(...R.w(x, z)) + ab : (x, z) => hoehe(x, z) + ab;
    for (let i = Math.floor((x0 - X0) / G); X0 + i * G < x1; i++) for (let j = Math.floor((z0 - Z0) / G); Z0 + j * G < z1; j++) { const a = X0 + i * G, b = Z0 + j * G; for (const T of [[[a, b], [a + G, b], [a, b + G]], [[a + G, b], [a + G, b + G], [a, b + G]]]) { const q = kappen(pts, T); if (q.length > 2) this.flaeche(R ? q.map((p) => R.l(...p)) : q, Y); } }
    this.F = F; return this;
  }
  /** Meshes: {name: Material}. opt: {name: {maxDist, far, noShadow}} */
  fertig(M, opt) { return amStueck(this.fertigS(M, opt)); }
  *fertigS(M, opt = {}) {
    const g = new THREE.Group(); g.position.set(...this.P0); g.rotation.y = this.ry;
    for (const [k, t] of this.teile) { if (!t.p.length) continue; const m = M[k]; if (!m) { console.warn('[bau] kein Material', k); continue; } const B = new THREE.BufferGeometry(); B.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3)); B.setAttribute('normal', new THREE.Float32BufferAttribute(t.n, 3)); if (m.vertexColors) B.setAttribute('color', new THREE.Float32BufferAttribute(t.c, 3)); if (m.map || m.userData?.uv) B.setAttribute('uv', new THREE.Float32BufferAttribute(t.u, 2)); const q = new THREE.Mesh(B, m); q.name = k; Object.assign(q.userData, opt[k] ?? {}); g.add(q); yield; }
    this.teile.clear(); return g;
  }
}
/** schneidet ein Vieleck auf ein konvexes Vieleck T zu */
function kappen(P, T) {
  let s = 0; for (let i = 0; i < T.length; i++) { const a = T[i], b = T[(i + 1) % T.length]; s += a[0] * b[1] - b[0] * a[1]; } const g = Math.sign(s); let out = P;
  for (let i = 0; i < T.length && out.length; i++) { const [ax, az] = T[i], [bx, bz] = T[(i + 1) % T.length], D = (p) => ((bx - ax) * (p[1] - az) - (bz - az) * (p[0] - ax)) * g, q = out; out = []; for (let k = 0; k < q.length; k++) { const a = q[k], b = q[(k + 1) % q.length], u = D(a), v = D(b); if (u >= 0) out.push(a); if (u * v < 0) { const t = u / (u - v); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } }
  return out.filter((p, i) => { const q = out[(i + 1) % out.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
}

/** Schildertafel: eine Textur für alle Schilder, dazu eine zweite für das nächtliche Leuchten. neu(name, w, h, zeichne(g, w, h), licht 0..1) -> UV-Feld */
export class Tafel {
  constructor(w = 2048, h = 1024) { this.w = w; this.h = h; const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }; this.a = mk(); this.b = mk(); this.g = this.a.getContext('2d'); this.k = this.b.getContext('2d'); this.k.fillStyle = '#000'; this.k.fillRect(0, 0, w, h); this.x = 2; this.y = 2; this.z = 0; this.f = {}; }
  neu(name, w, h, fn, licht = 0) {
    if (this.x + w + 2 > this.w) { this.x = 2; this.y += this.z + 4; this.z = 0; } if (this.y + h > this.h) console.warn('[tafel] voll', name); const { x, y } = this; this.x += w + 4; this.z = Math.max(this.z, h);
    for (const g of licht ? [this.g, this.k] : [this.g]) { g.save(); g.beginPath(); g.rect(x - 1, y - 1, w + 2, h + 2); g.clip(); g.translate(x, y); g.textBaseline = 'middle'; g.textAlign = 'center'; fn(g, w, h); g.restore(); }
    if (licht && licht < 1) { this.k.fillStyle = `rgba(0,0,0,${1 - licht})`; this.k.fillRect(x - 1, y - 1, w + 2, h + 2); }
    return this.f[name] = [(x + .5) / this.w, 1 - (y + h - .5) / this.h, (x + w - .5) / this.w, 1 - (y + .5) / this.h];
  }
  /** Material; emissiveIntensity im update() mit der Nacht setzen */
  material(o = {}) { const T = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 6; return t; }, m = new THREE.MeshStandardMaterial({ map: T(this.a), emissive: '#ffffff', emissiveMap: T(this.b), emissiveIntensity: 0, roughness: .55, ...o }); this.a = this.b = null; return m; }
}
export const schrift = (g, t, x, y, px, farbe = '#fff', art = 'bold', max) => { g.fillStyle = farbe; g.font = `${art} ${px}px "Helvetica Neue", Arial, sans-serif`; max ? g.fillText(t, x, y, max) : g.fillText(t, x, y); };
export const rund = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

/** Körper-Helfer in einem örtlichen Rahmen (x0, z0, ry): Punkte -> Welt */
export function rahmenWelt(x0, z0, ry) { const c = Math.cos(ry), s = Math.sin(ry); return { ry, w: (x, z) => [x0 + x * c + z * s, z0 - x * s + z * c], l: (X, Z) => [(X - x0) * c - (Z - z0) * s, (X - x0) * s + (Z - z0) * c], poly: (p) => p.flatMap(([x, z]) => [x0 + x * c + z * s, z0 - x * s + z * c]), box: (a, b, c2, d) => [[a, b], [c2, b], [c2, d], [a, d]].flatMap(([x, z]) => [x0 + x * c + z * s, z0 - x * s + z * c]) }; }

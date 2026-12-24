// Baukasten für Stadtkirche, Rathaus und Markt: sammelt Flächen je Material und macht daraus wenige, zusammengefasste Netze.
// Rahmen: x rechts, y hoch, z zum Betrachter. Grundrisse [[x,z], ...] gegen den Uhrzeigersinn von oben (Norden oben, z = Süd).
import * as THREE from 'three';
import { mat } from '../gfx/materials.js';
import { amStueck } from './lib-stueck.js';

const { ShapeUtils, Vector2, Vector3, Matrix4 } = THREE;
const A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3(), N = new Vector3(), U = new Vector3(), W = new Vector3();
const M4 = new Matrix4(), PI = Math.PI, WEISS = [1, 1, 1], FARBEN = new Map(), F1 = new THREE.Color();
const farbe = (h) => { let f = FARBEN.get(h); if (!f) { F1.set(h); FARBEN.set(h, f = [F1.r, F1.g, F1.b]); } return f; };

export class Bau {
  /** grund: Name -> Farbe, wenn ohne '#...' aufgerufen */
  constructor(grund = {}) { this.t = new Map(); this.m = new Matrix4(); this.grund = grund; }
  /** Rahmen verschieben und drehen (ry wie object3d.rotation.y) */
  bei(x, y, z, ry, fn, s = 1) { const alt = this.m.clone(); this.m.multiply(M4.makeTranslation(x, y, z)).multiply(new Matrix4().makeRotationY(ry)); if (s !== 1) this.m.multiply(new Matrix4().makeScale(s, s, s)); fn(this); this.m.copy(alt); return this; }
  /** bei und wandbei für Inhalte in Stücken (fn ist ein Generator, siehe lib-stueck.js) */
  *beiS(x, y, z, ry, fn, s = 1) { const alt = this.m.clone(); this.m.multiply(M4.makeTranslation(x, y, z)).multiply(new Matrix4().makeRotationY(ry)); if (s !== 1) this.m.multiply(new Matrix4().makeScale(s, s, s)); yield* fn(this); this.m.copy(alt); return this; }
  wandbeiS(ax, az, bx, bz, y, fn) { return this.beiS(ax, y, az, Math.atan2(az - bz, bx - ax), () => fn(this, Math.hypot(bx - ax, bz - az))); }
  /** Rahmen mit beliebiger Matrix */
  mit(M, fn) { const alt = this.m.clone(); this.m.multiply(M); fn(this); this.m.copy(alt); return this; }
  /** Wandrahmen: x läuft von (ax,az) nach (bx,bz), z zeigt nach außen (Grundriss gegen den Uhrzeigersinn). fn(b, länge) */
  wandbei(ax, az, bx, bz, y, fn) { return this.bei(ax, y, az, Math.atan2(az - bz, bx - ax), () => fn(this, Math.hypot(bx - ax, bz - az))); }
  /** Name mit Farbe je Ecke: 'putz#e0cfa6' landet im Netz 'putz' (Material braucht vertexColors) */
  _s(name) { const k = name.indexOf('#'), n = k < 0 ? name : name.slice(0, k); let s = this.t.get(n); if (!s) this.t.set(n, s = { p: [], n: [], u: [], c: [], i: [] }); s.f = k < 0 ? this.grund[n] ? farbe(this.grund[n]) : WEISS : farbe(name.slice(k)); return s; }

  /** Drei- oder Viereck, Ecken gegen den Uhrzeigersinn von außen gesehen */
  dreieck(name, a, b, c, uv) { return this.viereck(name, a, b, c, null, uv); }
  viereck(name, a, b, c, d, uv) {
    const s = this._s(name), k = s.p.length / 3; A.fromArray(a).applyMatrix4(this.m); B.fromArray(b).applyMatrix4(this.m); C.fromArray(c).applyMatrix4(this.m);
    if (d) { D.fromArray(d).applyMatrix4(this.m); N.subVectors(C, A).cross(U.subVectors(D, B)); } else N.subVectors(B, A).cross(U.subVectors(C, A)); if (N.lengthSq() < 1e-12) return this; N.normalize();
    for (const [q, j] of d ? [[A, 0], [B, 1], [C, 2], [D, 3]] : [[A, 0], [B, 1], [C, 2]]) { s.p.push(q.x, q.y, q.z); s.n.push(N.x, N.y, N.z); if (uv) s.u.push(uv[j][0], uv[j][1]); else s.u.push(0, 0); s.c.push(...s.f); }
    s.i.push(k, k + 1, k + 2); if (d) s.i.push(k, k + 2, k + 3); return this;
  }
  /** ebene Fläche in der XY-Ebene (z fest), Normale +z, UV = Meter */
  flaeche(name, umriss, loecher = [], z = 0, um = false) {
    const o = umriss.map((p) => new Vector2(p[0], p[1])), h = loecher.map((l) => l.map((p) => new Vector2(p[0], p[1]))), alle = [...umriss, ...loecher.flat()];
    for (const [i, j, k] of ShapeUtils.triangulateShape(o, h)) { const a = alle[i], b = alle[j], c = alle[k], l = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 !== um, q = l ? [a, b, c] : [a, c, b]; this.dreieck(name, [q[0][0], q[0][1], z], [q[1][0], q[1][1], z], [q[2][0], q[2][1], z], q); }
    return this;
  }
  /** waagerechte Fläche aus Grundriss [[x,z]] in Höhe y, Normale nach oben (oder unten) */
  boden(name, pts, y, unten = false, loecher = []) {
    const alle = [...pts, ...loecher.flat()]; for (const [i, j, k] of ShapeUtils.triangulateShape(pts.map((p) => new Vector2(p[0], p[1])), loecher.map((l) => l.map((p) => new Vector2(p[0], p[1]))))) { const a = alle[i], b = alle[j], c = alle[k], l = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0 !== unten, q = l ? [a, b, c] : [a, c, b]; this.dreieck(name, [q[0][0], y, q[0][1]], [q[1][0], y, q[1][1]], [q[2][0], y, q[2][1]], q); }
    return this;
  }
  /** senkrechtes Prisma über Grundriss */
  prisma(name, pts, y0, y1, o = {}) {
    pts = links(pts); for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.viereck(name, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [[0, y0], [l, y0], [l, y1], [0, y1]]); }
    if (o.oben !== false) this.boden(o.dach ?? name, pts, y1); if (o.unten) this.boden(name, pts, y0, true); return this;
  }
  /** Quader; weg: Buchstaben der weggelassenen Seiten: u unten, o oben, n -z, s +z, w -x, e +x */
  kasten(name, x0, y0, z0, x1, y1, z1, weg = 'u') {
    const q = (s, a, b, c, d) => { if (!weg.includes(s)) this.viereck(name, a, b, c, d, [[a[0] + a[2], a[1]], [b[0] + b[2], b[1]], [c[0] + c[2], c[1]], [d[0] + d[2], d[1]]]); };
    q('s', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); q('n', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); q('e', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); q('w', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    q('o', [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); q('u', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); return this;
  }
  /** Quader um die Mitte (x,z), auf y stehend */
  klotz(name, x, y, z, w, h, d, weg = 'u') { return this.kasten(name, x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, weg); }
  /** Gesims: Profil [[auskragung, y], ...] von unten nach oben um einen Grundriss (zu) oder entlang einer Linie */
  profil(name, pts, prof, zu = true) {
    if (zu) pts = links(pts); const R = prof.map(([a]) => versatz(pts, a, zu)), n = zu ? pts.length : pts.length - 1;
    for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % pts.length, a = R[k][i], b = R[k][j], c = R[k + 1][j], d = R[k + 1][i]; this.viereck(name, [a[0], prof[k][1], a[1]], [b[0], prof[k][1], b[1]], [c[0], prof[k + 1][1], c[1]], [d[0], prof[k + 1][1], d[1]]); }
    if (!zu) for (const [i, um] of [[0, false], [pts.length - 1, true]]) for (let k = 1; k + 1 < prof.length; k++) { const p = [0, k, k + 1].map((q) => [R[q][i][0], prof[q][1], R[q][i][1]]); this.dreieck(name, p[0], um ? p[1] : p[2], um ? p[2] : p[1]); }
    return this;
  }
  /** Drehkörper um (x,z): Profil [[r,y], ...] von unten nach oben; glatt = weiche Normalen */
  dreh(name, prof, seg, o = {}) {
    const x = o.x ?? 0, z = o.z ?? 0, ph = o.phase ?? (seg === 8 ? PI / 8 : seg === 4 ? PI / 4 : 0), kx = o.kx ?? 1, kz = o.kz ?? 1, n = o.n ?? seg, P = (r, y, j) => [x + r * kx * Math.cos(ph + j * 2 * PI / seg), y, z - r * kz * Math.sin(ph + j * 2 * PI / seg)];
    if (o.glatt) return this.haut(name, (u, v) => { const t = v * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(t + 1e-6)), f = t - i, r = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * f, y = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * f, a = ph + u * 2 * PI; return [x + r * kx * Math.cos(a), y, z - r * kz * Math.sin(a)]; }, seg, prof.length - 1, true);
    for (let k = 0; k + 1 < prof.length; k++) for (let j = 0; j < n; j++) { const [r0, y0] = prof[k], [r1, y1] = prof[k + 1]; if (r0 < 1e-4 && r1 < 1e-4) continue; if (r1 < 1e-4) this.dreieck(name, P(r0, y0, j), P(r0, y0, j + 1), P(0, y1, 0)); else if (r0 < 1e-4) this.dreieck(name, P(0, y0, 0), P(r1, y1, j + 1), P(r1, y1, j)); else this.viereck(name, P(r0, y0, j), P(r0, y0, j + 1), P(r1, y1, j + 1), P(r1, y1, j), [[j, y0], [j + 1, y0], [j + 1, y1], [j, y1]]); }
    return this;
  }
  /** glatte Fläche f(u,v) -> [x,y,z], u rechtsherum = gegen den Uhrzeigersinn von oben, v nach oben */
  haut(name, f, nu, nv, zu = false) {
    const s = this._s(name), k0 = s.p.length / 3, e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v); A.fromArray(p); const a = f(zu ? u + e : Math.min(1, u + e), v), b = f(zu ? u - e : Math.max(0, u - e), v), c = f(u, Math.min(1, v + .5 / nv)), d = f(u, Math.max(0, v - .5 / nv));
      U.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]); W.set(c[0] - d[0], c[1] - d[1], c[2] - d[2]); N.crossVectors(U, W); if (N.lengthSq() < 1e-16) N.set(0, v > .5 ? 1 : -1, 0); N.normalize().transformDirection(this.m); A.applyMatrix4(this.m);
      s.p.push(A.x, A.y, A.z); s.n.push(N.x, N.y, N.z); s.u.push(u, v); s.c.push(...s.f); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k0 + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1; s.i.push(a, b, c, a, c, d); }
    return this;
  }
  /** Rohr von a nach b (Radien r0, r1); glatt oder kantig */
  rohr(name, a, b, r0, r1 = r0, seg = 6, deckel = false) {
    A.fromArray(a); B.fromArray(b); C.subVectors(B, A); const L = C.length(); if (L < 1e-5) return this; const M = new Matrix4().compose(A.clone(), new THREE.Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), C.clone().normalize()), new Vector3(1, 1, 1));
    return this.mit(M, () => { this.haut(name, (u, v) => { const r = r0 + (r1 - r0) * v, w = u * 2 * PI; return [r * Math.cos(w), v * L, -r * Math.sin(w)]; }, seg, 1, true); if (deckel) this.boden(name, Array.from({ length: seg }, (_, i) => [r1 * Math.cos(i / seg * 2 * PI), -r1 * Math.sin(i / seg * 2 * PI)]), L); });
  }
  kugel(name, x, y, z, r, o = {}) { const sx = o.sx ?? 1, sy = o.sy ?? 1, sz = o.sz ?? 1, n = o.seg ?? 10, m = o.ringe ?? Math.max(r < .15 ? 3 : 4, n * .5 | 0); return this.haut(name, (u, v) => { const a = u * 2 * PI, b = (v - .5) * PI, c = Math.cos(b); return [x + r * sx * c * Math.cos(a), y + r * sy * Math.sin(b), z - r * sz * c * Math.sin(a)]; }, n, m, true); }
  /** Schlauch durch Punkte mit Radien: pts [[x,y,z,r], ...] */
  schlauch(name, pts, seg = 8, fein = 3) {
    const n = pts.length - 1, V = (i) => pts[Math.max(0, Math.min(n, i))], P = (t) => { const i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, a = V(i - 1), b = V(i), c = V(i + 1), d = V(i + 2); return [0, 1, 2, 3].map((k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3)); };
    return this.haut(name, (u, v) => { const p = P(v), q = P(Math.min(1, v + .02)), r = P(Math.max(0, v - .02)); const T = new Vector3(q[0] - r[0], q[1] - r[1], q[2] - r[2]).normalize(), S = Math.abs(T.y) > .9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0), X = new Vector3().crossVectors(S, T).normalize(), Y = new Vector3().crossVectors(T, X), a = -u * 2 * PI; return [0, 1, 2].map((k) => p[k] + p[3] * (Math.cos(a) * X.getComponent(k) - Math.sin(a) * Y.getComponent(k))); }, seg, n * fein, true);
  }
  /** Leiste entlang einer Linie in der XY-Ebene: Breite b, von z0 bis z1 (Vorderseite z1) */
  leiste(name, pts, b, z0, z1, zu = false, flach = false) {
    const n = pts.length, L = versatzXY(pts, b / 2, zu), R = versatzXY(pts, -b / 2, zu);
    for (let i = 0; i < (zu ? n : n - 1); i++) { const j = (i + 1) % n, a = L[i], c = L[j], d = R[i], e = R[j]; this.viereck(name, [a[0], a[1], z1], [c[0], c[1], z1], [e[0], e[1], z1], [d[0], d[1], z1]); if (flach) continue; this.viereck(name, [a[0], a[1], z0], [c[0], c[1], z0], [c[0], c[1], z1], [a[0], a[1], z1]); this.viereck(name, [e[0], e[1], z0], [d[0], d[1], z0], [d[0], d[1], z1], [e[0], e[1], z1]); }
    return this;
  }
  /** Rippe entlang einer Raumlinie [[x,y,z], ...]: Breite b, Höhe h nach unten */
  rippe(name, pts, b, h) {
    const n = pts.length, Q = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)], dx = c[0] - a[0], dz = c[2] - a[2], l = Math.hypot(dx, dz) || 1, sx = -dz / l * b / 2, sz = dx / l * b / 2; return [[p[0] + sx, p[1], p[2] + sz], [p[0] - sx, p[1], p[2] - sz], [p[0] + sx * .55, p[1] - h, p[2] + sz * .55], [p[0] - sx * .55, p[1] - h, p[2] - sz * .55]]; });
    for (let i = 0; i + 1 < n; i++) { const p = Q[i], q = Q[i + 1]; this.viereck(name, p[3], q[3], q[2], p[2]); this.viereck(name, p[2], q[2], q[0], p[0]); this.viereck(name, p[1], q[1], q[3], p[3]); } return this;
  }

  // --- Wände und Fenster ---
  /** Wand mit Öffnungen. Öffnung: { x, y, form, tief, laib, glas, s (Verjüngung), rand: [mat, breite, vor], mass(b) , innen: {name, z, s} } */
  wand(name, umriss, off = [], z = 0, um = false) { this.flaeche(name, umriss, off.map((o) => o.form.map(([a, b]) => [a + o.x, b + o.y])), z, um); if (!um) for (const o of off) this.oeffnung(o, z); return this; }
  oeffnung(o, z = 0) {
    const F = o.form, s = o.s ?? 1, H = Math.max(...F.map((p) => p[1])), sy = o.sy ?? (1 + s) / 2, dy = o.sohle ?? 0, G = F.map(([a, b]) => [a * s, dy + b * (sy - dy / H)]), t = o.tief ?? .3, n = F.length;
    this.bei(o.x, o.y, z, 0, () => {
      if (o.laib) for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.viereck(o.laib, [...F[i], 0], [...F[j], 0], [...G[j], -t], [...G[i], -t]); }
      if (o.glas) { if (Array.isArray(o.glas)) this.scheibe(o.glas[0], G, -t, o.glas[1]); else this.flaeche(o.glas, G, [], -t); }
      if (o.rand) { const [m, b, v] = o.rand, R = versatzXY(F, b, true, true); for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.viereck(m, [...F[i], v], [...R[i], v], [...R[j], v], [...F[j], v]); if (v < .045) continue; this.viereck(m, [...R[i], 0], [...R[j], 0], [...R[j], v], [...R[i], v]); this.viereck(m, [...F[j], 0], [...F[i], 0], [...F[i], v], [...F[j], v]); } }
      if (o.mass) this.bei(0, 0, -t, 0, () => o.mass(this, G));
    }); return this;
  }
  /** Scheibe mit UV 0..1 über die Hüllbox, uv = [u0,v0,u1,v1] */
  scheibe(name, form, z, uv = [0, 0, 1, 1]) { const X = form.map((p) => p[0]), Y = form.map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), f = (p) => [uv[0] + (uv[2] - uv[0]) * (p[0] - x0) / (x1 - x0), uv[1] + (uv[3] - uv[1]) * (p[1] - y0) / (y1 - y0)]; for (const [i, j, k] of ShapeUtils.triangulateShape(form.map((p) => new Vector2(...p)), [])) { const q = [form[i], form[j], form[k]]; if ((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0) q.reverse(); this.dreieck(name, [...q[0], z], [...q[1], z], [...q[2], z], q.map(f)); } return this; }
  /** Bild (Rechteck in der XY-Ebene, Mitte x, unten y) mit UV-Ausschnitt */
  bild(name, x, y, z, w, h, uv = [0, 0, 1, 1]) { return this.viereck(name, [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]); }
  /** Gotisches Maßwerk in eine Spitzbogenform (Breite w, Höhe h, Bogenfaktor k) */
  masswerk(name, w, h, k, bahnen, d = .12, b = .1, fein = 1) {
    const ah = bogenhoehe(w, k), hs = h - ah, lw = w / bahnen, bg = (cx, y, bw, kk, n = fein ? 4 : 3) => bogen(bw, kk, n).map(([p, q]) => [cx + p, y + q]);
    this.leiste(name, spitz(w - b, h - b * .6, k, fein ? 5 : 3).map(([x, y]) => [x, y + b * .3]), b * 1.1, 0, d, true, !fein); for (let i = 1; i < bahnen; i++) this.kasten(name, -w / 2 + i * lw - b * .36, 0, 0, -w / 2 + i * lw + b * .36, hs - lw * .1 + (bahnen === 4 && i === 2 ? lw * .7 : lw * .4), d * .9, 'uon');
    for (let i = 0; i < bahnen; i++) this.leiste(name, bg(-w / 2 + (i + .5) * lw, hs - lw * .35, lw, .85), b * .7, 0, d * .85, false, true);
    if (bahnen === 4) for (const s of [-1, 1]) { this.leiste(name, bg(s * w / 4, hs - lw * .1, w / 2, .95), b * .85, 0, d, false, !fein); this.leiste(name, pass(s * w / 4, hs + lw * .82, lw * .42, 3, s, 5), b * .55, 0, d * .8, true, true); }
    const r = bahnen === 1 ? w * .2 : bahnen === 2 ? w * .2 : bahnen === 3 ? w * .19 : w * .17, cy = hs + ah * (bahnen === 4 ? .6 : bahnen === 3 ? .5 : .43); if (bahnen > 1) { this.leiste(name, kreis(r, fein ? 12 : 8).map(([x, y]) => [x, y + cy]), b * .7, 0, d, true, !fein); this.leiste(name, pass(0, cy, r * .86, bahnen === 2 ? 3 : 4, 0, fein ? 5 : 3), b * .5, 0, d * .8, true, true); }
    if (bahnen === 3) for (const s of [-1, 1]) this.leiste(name, kreis(w * .105, 8).map(([x, y]) => [x + s * w * .27, y + hs + ah * .2]), b * .55, 0, d * .85, true, !fein);
    return this;
  }

  /** Netze erzeugen. M: Name -> Material | { m, maxDist, flood, schatten:false, fern:false, nurEmpfang } */
  gruppe(M, name) { return amStueck(this.gruppeS(M, name)); }
  *gruppeS(M, name = '') {
    const g = new THREE.Group(); g.name = name; for (const [k, s] of this.t) {
      if (!s.i.length) continue; const e = M[k] ?? mat('white'), o = e.isMaterial ? { m: e } : e, q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(s.p, 3)); yield; q.setAttribute('normal', new THREE.Float32BufferAttribute(s.n, 3)); yield; if (o.m.map || o.m.emissiveMap || o.m.alphaTest || o.uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(s.u, 2)); if (o.m.vertexColors) q.setAttribute('color', new THREE.Float32BufferAttribute(s.c, 3)); yield; q.setIndex(s.i.length > 65535 * 3 || s.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(s.i, 1) : new THREE.Uint16BufferAttribute(s.i, 1)); yield; q.computeBoundingSphere(); yield;
      const m = new THREE.Mesh(q, o.m); m.name = name + ':' + k; m.matrixAutoUpdate = false; if (o.maxDist) m.userData.maxDist = o.maxDist; if (o.flood) m.userData.flood = o.flood; if (o.fern === false) m.userData.far = false; if (o.schatten === false) { m.castShadow = false; m.receiveShadow = true; m.userData.noShadow = true; } else { m.castShadow = true; m.receiveShadow = true; } if (o.ordnung) m.renderOrder = o.ordnung; g.add(m);
    } this.t.clear(); return g;
  }
  get dreiecke() { let n = 0; for (const s of this.t.values()) n += s.i.length / 3; return n; }
}

// --- Formen ---
export function links(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a > 0 ? [...p].reverse() : p; }
/** Grundrisspolygon nach außen versetzen (gegen den Uhrzeigersinn von oben) */
export function versatz(p, d, zu = true) { return ver(p, d, zu, (dx, dz) => [-dz, dx]); }
function versatzXY(p, d, zu, aussen) { if (aussen) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } if (a < 0) d = -d; } return ver(p, d, zu, (dx, dy) => [dy, -dx]); }
function ver(p, d, zu, nor) {
  const n = p.length, E = []; for (let i = 0; i < n; i++) { const q = p[(i + 1) % n], dx = q[0] - p[i][0], dy = q[1] - p[i][1], l = Math.hypot(dx, dy) || 1; E.push(nor(dx / l, dy / l)); }
  return p.map((q, i) => { let a = E[(i + n - 1) % n], b = E[i]; if (!zu && i === 0) a = b; if (!zu && i === n - 1) b = a; const k = d / Math.max(.35, 1 + a[0] * b[0] + a[1] * b[1]); return [q[0] + (a[0] + b[0]) * k, q[1] + (a[1] + b[1]) * k]; });
}
export const recht = (w, h) => [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
export function kreis(r, n = 16) { return Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * 2 * PI), r * Math.sin(i / n * 2 * PI)]); }
export function bogenhoehe(w, k) { return Math.sqrt((k * w) ** 2 - (k * w - w / 2) ** 2); }
/** Spitzbogenlinie von rechts nach links, Kämpfer bei y = 0 */
export function bogen(w, k = 1, n = 6) { const R = k * w, h = bogenhoehe(w, k), e = Math.asin(h / R), r = []; for (let i = 0; i <= n; i++) { const a = e * i / n; r.push([w / 2 - R + R * Math.cos(a), R * Math.sin(a)]); } return [...r, ...r.slice(0, -1).reverse().map(([x, y]) => [-x, y])]; }
export function spitz(w, h, k = 1, n = 6) { const s = h - bogenhoehe(w, k); return [[-w / 2, 0], [w / 2, 0], ...bogen(w, k, n).map(([x, y]) => [x, y + s])]; }
export function rundbogen(w, h, n = 10) { const r = w / 2; return [[-r, 0], [r, 0], ...Array.from({ length: n + 1 }, (_, i) => [r * Math.cos(i / n * PI), h - r + r * Math.sin(i / n * PI)])]; }
/** Vorhangbogen: hängende Bögen, Spitze in der Mitte (typisch für das Rathaus) */
export function vorhang(w, h, n = 3) { const a = [w / 2, h - .24 * w], b = [.26 * w, h - .13 * w], c = [0, h], q = (p, r, t) => { const s = .055 * w * Math.sin(t * PI); return [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t - s]; }, r = []; for (let i = 0; i <= n; i++) r.push(q(a, b, i / n)); for (let i = 1; i <= n; i++) r.push(q(b, c, i / n)); return [[-w / 2, 0], [w / 2, 0], ...r, ...r.slice(0, -1).reverse().map(([x, y]) => [-x, y])]; }
/** Drei- oder Vierpass als geschlossene Linie */
export function pass(x, y, r, n = 3, dreh = 0, seg = 7) { return Array.from({ length: n * seg }, (_, i) => { const a = i / (n * seg) * 2 * PI, q = r * (.52 + .48 * Math.abs(Math.cos(n * a / 2)) ** .55); return [x + q * Math.sin(a + dreh * .3), y + q * Math.cos(a + dreh * .3)]; }); }

/** kleine Steinfigur (h m hoch, Blick nach +z), sparsam für Portale */
export function figur(b, m, x, y, z, h, o = {}) {
  const s = h / 1.8; b.bei(x, y, z, 0, () => { b.haut(m, (u, v) => { const a = u * 2 * PI, r = [.3, .27, .23, .26, .24, .09][Math.round(v * 5)] ?? .2, f = 1 + (v < .7 ? .1 * Math.sin(a * 4) : 0); return [r * f * Math.cos(a), v * 1.5, -r * .72 * f * Math.sin(a)]; }, 10, 5, true); b.kugel(m, 0, 1.64, .01, .13, { sy: 1.25, seg: 7, ringe: 4 }); if (o.bart) b.kugel(m, 0, 1.5, .08, .08, { sy: 1.4, seg: 5, ringe: 3 }); for (const q of [-1, 1]) b.schlauch(m, [[q * .22, 1.32, 0, .08], [q * .28, 1.05, .08, .07], [q * .06, 1.06, .24, .06]], 5, 1); b.klotz(m, 0, .98, .26, .22, .26, .06, ''); }, s);
}

// --- Figuren (vereinfacht, etwa 1,8 m hoch, Blick nach -z) ---
/** Standbild. o: { stoff, haut?, haar?, bart, art: 'luther'|'melanchthon'|'heilig'|'justitia'|'frau', gold } */
export function standbild(b, m, o = {}) {
  const k = o.kopf ?? m, h = o.haar ?? m, fa = o.falten ?? 11, prof = [[.02, .34, .27], [.12, .335, .26], [.45, .3, .235], [.8, .265, .2], [1.02, .255, .19], [1.22, .275, .19], [1.38, .27, .17], [1.46, .17, .125], [1.5, .085, .085]];
  const R = (v) => { const t = v * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(t)), f = t - i, a = prof[i], c = prof[i + 1]; return [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f, a[2] + (c[2] - a[2]) * f]; };
  b.haut(m, (u, v) => { const [y, rx, rz] = R(v), a = u * 2 * PI, w = Math.max(0, 1 - v * 1.15), f = 1 + w * (.075 * Math.sin(a * fa + Math.sin(a * 3) * 1.4) + .035 * Math.sin(a * 5 + 1)) + (v < .02 ? .03 : 0); return [rx * f * Math.cos(a), y, -rz * f * Math.sin(a)]; }, o.fein ?? 44, 14, true);
  if (o.art !== 'justitia') for (const s of [-1, 1]) b.kugel(m, s * .1, .04, -.27, .07, { sz: 1.7, sy: .7, seg: 7 });
  b.rohr(k, [0, 1.44, .01], [0, 1.56, 0], .062, .055, 8); b.kugel(k, 0, 1.655, -.008, .1, { sy: 1.26, sz: 1.08, seg: 12 }); b.kugel(k, 0, 1.645, -.115, .02, { sy: 1.6, sz: 1.2, seg: 6 }); b.kugel(k, 0, 1.575, -.07, .04, { seg: 6, sx: 1.2 }); b.haut(h, (u, v) => { const a = u * 2 * PI, y = (v - .5) * PI * .98, c = Math.cos(y), f = 1 + .05 * Math.sin(a * 7 + v * 5); return [.118 * f * c * Math.cos(a), 1.685 + .118 * Math.sin(y) - (Math.sin(a) < 0 ? .03 : 0), .022 - .112 * f * c * Math.sin(a) * (Math.sin(a) > 0 ? .55 : 1)]; }, 16, 7, true);
  const arm = (s, e, w, r = [.1, .1, .13]) => { b.schlauch(m, [[s * .2, 1.38, .01, .085], [s * .29, 1.27, 0, r[0]], [...e, r[1]], [...w, r[2]]], 9, 3); b.kugel(k, ...w, .045, { seg: 7, sy: .8 }); };
  if (o.art === 'luther') { // offene Bibel links vor der Brust, rechte Hand darauf
    arm(1, [.36, 1.02, -.08], [.1, 1.1, -.34]); arm(-1, [-.35, 1.0, -.06], [-.14, .98, -.32]); b.mit(new Matrix4().makeTranslation(-.06, 1.1, -.38).multiply(new Matrix4().makeRotationX(.85)).multiply(new Matrix4().makeRotationY(.12)), () => { b.kasten(m, -.2, -.14, -.02, -.004, .14, .03, ''); b.kasten(m, .004, -.14, -.02, .2, .14, .03, ''); });
    for (const s of [-1, 1]) b.schlauch(m, [[s * .07, 1.5, -.07, .035], [s * .1, 1.3, -.19, .045], [s * .1, 1.0, -.2, .04], [s * .12, .5, -.25, .035], [s * .13, .06, -.28, .03]], 6, 2);
  } else if (o.art === 'melanchthon') { // Hand auf der Brust, rechte reicht die Schrift
    arm(-1, [-.34, 1.06, -.04], [-.04, 1.24, -.24], [.095, .1, .11]); arm(1, [.35, 1.07, -.02], [.42, .87, -.24], [.095, .11, .13]); b.rohr(k, [.4, .93, -.14], [.44, .82, -.3], .06, .045, 7, true); b.rohr(m, [.42, .94, -.29], [.47, .68, -.34], .032, .032, 7, true);
    for (const s of [-1, 1]) b.schlauch(m, [[s * .09, 1.5, .02, .05], [s * .15, 1.4, -.12, .07], [s * .11, 1.15, -.2, .06], [s * .1, .6, -.24, .05], [s * .11, .06, -.27, .04]], 7, 2); b.schlauch(m, [[-.16, 1.44, .06, .05], [0, 1.5, .1, .07], [.16, 1.44, .06, .05]], 6, 3);
  } else if (o.art === 'justitia') { // Schwert rechts erhoben, Waage links
    const g = o.gold ?? m; b.schlauch(m, [[.17, 1.4, 0, .07], [.3, 1.34, -.05, .06], [.36, 1.5, -.12, .05], [.33, 1.66, -.16, .04]], 7, 3); b.schlauch(m, [[-.17, 1.4, 0, .07], [-.3, 1.2, -.04, .06], [-.36, 1.1, -.2, .045]], 7, 3); b.kugel(k, .33, 1.68, -.17, .045, { seg: 6 }); b.kugel(k, -.36, 1.1, -.22, .045, { seg: 6 });
    b.mit(new Matrix4().makeTranslation(.33, 1.68, -.17).multiply(new Matrix4().makeRotationZ(-.5)), () => { b.kasten(g, -.022, -.1, -.008, .022, .85, .008, ''); b.kasten(g, -.12, .06, -.015, .12, .1, .015, ''); }); b.rohr(g, [-.52, 1.05, -.22], [-.2, 1.05, -.22], .012, .012, 5); for (const x of [-.51, -.21]) { b.rohr(g, [x, 1.05, -.22], [x, .85, -.22], .006, .006, 4); b.dreh(g, [[.005, .8], [.05, .81], [.085, .85]], 8, { x, z: -.22 }); }
  } else { arm(1, [.3, 1.08, -.1], [.1, 1.14, -.27], [.07, .07, .08]); arm(-1, [-.3, 1.06, -.1], [-.08, 1.05, -.27], [.07, .07, .08]); if (o.bart) b.kugel(h, 0, 1.55, -.09, .07, { sy: 1.5, seg: 7 }); }
  return b;
}

// --- Texturen und Materialien ---
/** Leinwand-Textur (null, wenn es keine Leinwand gibt) */
export function leinwand(w, h, malen, o = {}) {
  if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); malen(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = o.daten ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8; if (o.kachel) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export const zufall = (n) => { let a = n * 2654435761 >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

/** Putz mit Anstrahlung von unten: Leuchten nur nachts (flut.value = 0..1). y0 = Boden, h = Reichweite, oben = Grundhelligkeit weiter oben */
export function angestrahlt(basis, farbe, flut, y0, h, oben = .2, staerke = 1) {
  const m = basis.clone(); m.emissive = new THREE.Color(farbe); m.emissiveIntensity = 1; const alt = basis.constructor.prototype.onBeforeCompile;
  m.onBeforeCompile = function (s, r) { alt.call(m, s, r); s.uniforms.uFlut = flut; s.uniforms.uFlutP = { value: new THREE.Vector4(y0, h, oben, staerke) }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFlut; uniform vec4 uFlutP;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float fh = max( vWP.y - uFlutP.x, 0. ); totalEmissiveRadiance *= diffuseColor.rgb * uFlut * uFlutP.w * ( exp( - fh / uFlutP.y ) * smoothstep( -.4, 1.2, fh ) + uFlutP.z ); }`); };
  m.customProgramCacheKey = () => 'welt-flut'; return m;
}

/** Bleiverglasung: 1 m x 1 m, Rautenfeld; Licht = warme Fassung für die Nacht */
export function bleiglas(art = 'raute', saat = 3) {
  const mal = (licht) => (x, w, h) => { const r = zufall(saat), n = art === 'raute' ? 5 : 4; x.fillStyle = licht ? '#1a0f06' : '#0c1012'; x.fillRect(0, 0, w, h); const s = w / n; for (let j = -1; j <= n * 2; j++) for (let i = -1; i <= n; i++) { const q = r(), a = i * s + (j % 2 ? s / 2 : 0), b = j * s / 2; x.fillStyle = licht ? `hsl(${32 + q * 14},${70 + q * 20}%,${44 + q * 26}%)` : `hsl(${190 + q * 40},${6 + q * 9}%,${17 + q * 15}%)`; x.beginPath(); if (art === 'raute') { const g = s * .46; x.moveTo(a + s / 2, b - g + s / 2); x.lineTo(a + s / 2 + g, b + s / 2); x.lineTo(a + s / 2, b + g + s / 2); x.lineTo(a + s / 2 - g, b + s / 2); } else x.rect(i * s + 2, j * s / 2 * 1.4 + 2, s - 4, s * .7 - 4); x.fill(); } };
  const o = { kachel: true }; return [leinwand(256, 256, mal(false), o), leinwand(256, 256, mal(true), o)];
}

/** Gitter-Material aus Leinwand mit Durchbrüchen */
export function gitter(w, h, malen, farbe, o = {}) { const t = leinwand(w, h, (x) => { x.clearRect(0, 0, w, h); x.strokeStyle = x.fillStyle = '#fff'; malen(x, w, h); }, { kachel: true }); const m = new THREE.MeshStandardMaterial({ color: farbe, roughness: .5, metalness: .4, side: THREE.DoubleSide, alphaTest: .35, ...o }); if (t) m.map = t; return m; }

/** Kollision im gedrehten Bauwerksrahmen. ox, oz: Weltlage des Ursprungs, th: Drehung (rotation.y), oy: Höhe des Nullpunkts */
export class Koerper {
  constructor(ox, oy, oz, th) { Object.assign(this, { ox, oy, oz, th, c: Math.cos(th), s: Math.sin(th), liste: [] }); }
  welt(u, v) { return [this.ox + u * this.c + v * this.s, this.oz - u * this.s + v * this.c]; }
  lokal(x, z) { const a = x - this.ox, b = z - this.oz; return [a * this.c - b * this.s, a * this.s + b * this.c]; }
  poly(pts, y0, y1, o = {}) { const top = o.top; this.liste.push({ type: 'poly', pts: links(pts).flatMap(([u, v]) => this.welt(u, v)), y0: this.oy + y0, y1: this.oy + y1, ...o, ...(top ? { top: (x, z) => { const [u, v] = this.lokal(x, z), t = top(u, v); return t == null ? null : this.oy + t; } } : {}) }); return this; }
  kasten(x0, z0, x1, z1, y0, y1, o) { return this.poly([[x0, z0], [x0, z1], [x1, z1], [x1, z0]], y0, y1, o); }
  kreis(u, v, r, y0, y1, o = {}) { const [x, z] = this.welt(u, v); this.liste.push({ type: 'circle', x, z, r, y0: this.oy + y0, y1: this.oy + y1, ...o }); return this; }
  linie(pts, d, y0, y1, o) { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = pts[i], [c, e] = pts[i + 1], l = Math.hypot(c - a, e - b) || 1, nx = -(e - b) / l * d / 2, nz = (c - a) / l * d / 2; this.poly([[a + nx, b + nz], [c + nx, e + nz], [c - nx, e - nz], [a - nx, b - nz]], y0, y1, o); } return this; }
}

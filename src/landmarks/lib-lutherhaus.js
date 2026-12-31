// Baukasten für lutherhaus.js, melanchthonhaus.js, leucorea.js, cranachhof.js, luthereiche.js.
// Alles wird direkt in wenige große Netze geschrieben (je Stoff eines, Farben als Eckfarben). Zwei Gruppen: 'grob' (immer) und 'fein' (Sprossen, Zierrat, nur nah).
// Wandkoordinaten (Flucht): von außen gesehen u nach rechts, y hoch (absolut), n nach außen. Grundrisse gegen den Uhrzeigersinn (Norden oben), jede Kante a->b ist dann von außen gesehen links->rechts.
import * as THREE from 'three';
import { amStueck } from './lib-stueck.js';
import { mat } from '../gfx/materials.js';

const C = new THREE.Color(), V2 = THREE.Vector2, TAU = Math.PI * 2;
const W = { vertexColors: true, color: '#ffffff' }, L = { ...W, local: false };
const STOFF = {
  putz: ['plaster', W], rau: ['plaster', { ...W, strength: 2.6, scale: 1.5 }], stein: ['concrete', { ...W, strength: .8 }], quader: ['sandstone', W], bruch: ['stone', W], dach: ['rooftile', W], schiefer: ['slate', W], ziegel: ['brick', W],
  holz: ['wood', L], balken: ['darkwood', L], metall: ['metal', L], bronze: ['bronze', L], weiss: ['white', L], pflaster: ['cobble', W], platten: ['paving', W], laub: ['leaf', { ...W, side: THREE.DoubleSide }], gras: ['grass', W], erde: ['dirt', W], stoff: ['fabric', L], schirm: ['fabric', L], glas: ['darkglass', W], borke: ['bark', L],
  innenputz: ['plaster', { ...W, dry: true }], innenziegel: ['brick', { ...W, dry: true }], innenholz: ['wood', { ...L, dry: true }], innenmetall: ['metal', { ...L, dry: true }], papier: ['white', { ...L, dry: true, side: THREE.DoubleSide }],
};
/** Material um warmes Lampenlicht im Innenraum erweitern (Schattierung im Shader, keine echten Lichter); L: zwei Lampen, I: Stärke */
const mitLampen = (m, L, I) => { const c = m.clone(), alt = m.onBeforeCompile; c.onBeforeCompile = function (s, r) { alt.call(c, s, r); s.uniforms.uRL = L; s.uniforms.uRI = I;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW; varying vec3 vRN;').replace('#include <project_vertex>', '#include <project_vertex>\nvRW = ( modelMatrix * vec4( transformed, 1. ) ).xyz; vRN = mat3( modelMatrix ) * objectNormal;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRL[2]; uniform float uRI; varying vec3 vRW; varying vec3 vRN;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfor ( int i = 0; i < 2; i ++ ) { vec3 rd = uRL[ i ] - vRW; float rq = dot( rd, rd ); totalEmissiveRadiance += diffuseColor.rgb * vec3( 1., .7, .4 ) * uRI * ( .3 + .7 * abs( dot( normalize( vRN ), normalize( rd ) ) ) ) / ( 1. + rq * .38 ); }'); };
  c.customProgramCacheKey = () => 'lampen-' + m.customProgramCacheKey().length; return c; };
/** fester Zufall */
export const zufall = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** Zahlenliste a, a+s, … (n Stück) */
export const reihe = (a, s, n) => Array.from({ length: n }, (_, i) => a + s * i);

/** Wandflucht von (ax,az) nach (bx,bz); außen liegt rechts der Laufrichtung */
export class Flucht {
  constructor(ax, az, bx, bz) { this.ax = ax; this.az = az; const l = this.l = Math.hypot(bx - ax, bz - az); this.dx = (bx - ax) / l; this.dz = (bz - az) / l; this.nx = -this.dz; this.nz = this.dx; }
  p(u, y, n = 0) { return [this.ax + this.dx * u + this.nx * n, y, this.az + this.dz * u + this.nz * n]; }
  /** Weltpunkt -> [u, n] */
  uv(x, z) { const a = x - this.ax, b = z - this.az; return [a * this.dx + b * this.dz, a * this.nx + b * this.nz]; }
  /** gleiche Wand, um n nach außen verschoben */
  vor(n, u0 = 0, u1 = this.l) { const a = this.p(u0, 0, n), b = this.p(u1, 0, n); return new Flucht(a[0], a[2], b[0], b[2]); }
  /** Rückseite derselben Wand (von innen gesehen), um d nach innen */
  innen(d = 0) { const a = this.p(this.l, 0, -d), b = this.p(0, 0, -d); return new Flucht(a[0], a[2], b[0], b[2]); }
  /** Querwand bei u von n0 nach n1: n1 < n0 sichtbar von rechts (größeres u), n1 > n0 sichtbar von links */
  quer(u, n0, n1) { const a = this.p(u, 0, n0), b = this.p(u, 0, n1); return new Flucht(a[0], a[2], b[0], b[2]); }
  /** Blickrichtung (heading) eines Betrachters, der auf die Wand schaut */
  get blick() { return Math.atan2(this.nx, this.nz); }
}

/** Umriss einer Öffnung, gegen den Uhrzeigersinn, Start unten links. art: r Rechteck, b Bogen (Stich b = Höhe des Bogens), s Spitzbogen */
export function umriss(o, n = 10) {
  const { u, y, w, h, art = 'r' } = o, a = w / 2, p = [[u - a, y], [u + a, y]]; if (art === 'r') return [...p, [u + a, y + h], [u - a, y + h]];
  const b = Math.min(h, o.b ?? (art === 's' ? a * 1.35 : a)), s = y + h - b;
  if (art === 's') { const R = (a * a + b * b) / (2 * a), c = R - a, e = Math.asin(Math.min(1, b / R)); for (let i = 0; i <= n / 2; i++) { const t = e * i / (n / 2); p.push([u - c + R * Math.cos(t), s + R * Math.sin(t)]); } for (let i = n / 2 - 1; i >= 0; i--) { const t = e * i / (n / 2); p.push([u + c - R * Math.cos(t), s + R * Math.sin(t)]); } return p; }
  if (art === 'k') { for (let i = 0; i <= n; i++) { const t = Math.PI * i / n, c = Math.cos(t), q = Math.sin(t); p.push([u + a * Math.sign(c) * Math.abs(c) ** .72, s + b * q ** .72]); } return p; } // Korbbogen
  const R = (a * a + b * b) / (2 * b), e = Math.asin(Math.min(1, a / R)) * (b > a ? 1 : 1); for (let i = 0; i <= n; i++) { const t = e - 2 * e * i / n; p.push([u + R * Math.sin(t), s + b - R + R * Math.cos(t)]); } return p;
}
/** Umriss um d nach außen versetzen (Gehrung) */
export function versatz(p, d) {
  const n = p.length, out = []; for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n]; let x1 = b[1] - a[1], y1 = a[0] - b[0], x2 = c[1] - b[1], y2 = b[0] - c[0]; const l1 = Math.hypot(x1, y1) || 1, l2 = Math.hypot(x2, y2) || 1; x1 /= l1; y1 /= l1; x2 /= l2; y2 /= l2; const k = d / Math.max(.35, 1 + x1 * x2 + y1 * y2); out.push([b[0] + (x1 + x2) * k, b[1] + (y1 + y2) * k]); } return out;
}

/** Bäume und Möbel der Welt anpassen, sobald die Systeme stehen. weg: [[x,z,r]] Bäume entfernen, neu: [{x,z,h,name}], kahl: [[x,z,r]] kein Gras, moebel: [[x,z,r]] Stadtmöbel weg. -> Funktion, je Bild aufrufen */
export function garten(ctx, { weg = [], neu = [], kahl = [], moebel = [] }) {
  let v = false, m = false; return () => { if (v && m) return; const V = ctx.vegetation, F = ctx.furniture;
    if (!v && V && !V.stub && V.T && V.far && V.ground) { v = true; try { for (const q of weg) V.clear?.(...q); for (const q of kahl) V.ground.mask?.(...q); if (neu.length) V.plant?.(neu); } catch (e) { console.warn('[wahrzeichen] Pflanzen', e); } }
    if (!m && F?.p?.masken) { m = true; try { for (const q of moebel) F.clear?.(...q); } catch (e) { console.warn('[wahrzeichen] Möbel', e); } } };
}

export class Bau {
  constructor(ctx, name) { this.ctx = ctx; this.world = ctx.world; this.name = name; this.sets = new Map(); this.teil = 'grob'; this.col = []; this.fl = []; this.nr = 1; this.schild = null; this.weg = []; }
  set(k) { k = this.teil + '|' + k; let s = this.sets.get(k); if (!s) this.sets.set(k, s = { p: [], n: [], c: [], uv: null, i: [] }); return s; }
  /** nur nah sichtbar */
  /** dasselbe für Inhalte in Stücken (f, zu: Generatoren) */
  *feinS(f) { const t = this.teil; if (t !== 'raum' && t !== 'zu') this.teil = 'fein'; yield* f(); this.teil = t; }
  fein(f) { const t = this.teil; if (t !== 'raum' && t !== 'zu') this.teil = 'fein'; f(); this.teil = t; }
  /** Innenraum: nur gezeichnet, wenn die Kamera näher als r an (x,z) ist; zu(): Ersatz (dunkle Scheiben, Tür), wenn nicht */
  *raumS(x, z, r, f, zu) { const t = this.teil; this.nah = [x, z, r]; this.teil = 'raum'; yield* f(); if (zu) { this.teil = 'zu'; zu(); } this.teil = t; }
  raum(x, z, r, f, zu) { const t = this.teil; this.nah = [x, z, r]; this.teil = 'raum'; f(); if (zu) { this.teil = 'zu'; zu(); } this.teil = t; }
  rgb(f) { if (Array.isArray(f)) return f; const c = (this.cc ??= new Map()).get(f); if (c) return c; C.set(f); const r = [C.r, C.g, C.b]; this.cc.set(f, r); return r; }
  /** Farbe leicht verändert (k = 1 gleich) */
  ton(f, k) { const c = this.rgb(f); return [c[0] * k, c[1] * k, c[2] * k]; }
  /** Vieleck aus 3D-Punkten (eben, konvex), Vorderseite gegen den Uhrzeigersinn */
  flaeche(k, P, f = '#ffffff', nor) {
    const s = this.set(k), o = s.p.length / 3, c = this.rgb(f); let n = nor; if (!n) { let x = 0, y = 0, z = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); } const l = Math.hypot(x, y, z) || 1; n = [x / l, y / l, z / l]; }
    for (const q of P) { s.p.push(q[0], q[1], q[2]); s.n.push(n[0], n[1], n[2]); s.c.push(c[0], c[1], c[2]); } for (let i = 2; i < P.length; i++) s.i.push(o, o + i - 1, o + i);
  }
  /** Netz mit eigenen Normalen: Raster aus Punktreihen (rund, glatt) */
  gitter(k, R, f, { zu = false, umkehren = false } = {}) {
    const s = this.set(k), o = s.p.length / 3, m = R[0].length, c = this.rgb(f), N = R.length, nor = Array.from({ length: N * m }, () => [0, 0, 0]), at = (i, j) => R[i][j];
    const tri = (a, b, d) => { const A = at(...a), B = at(...b), D = at(...d), x = B[0] - A[0], y = B[1] - A[1], z = B[2] - A[2], X = D[0] - A[0], Y = D[1] - A[1], Z = D[2] - A[2], n = [y * Z - z * Y, z * X - x * Z, x * Y - y * X]; for (const [i, j] of [a, b, d]) { const q = nor[i * m + j]; q[0] += n[0]; q[1] += n[1]; q[2] += n[2]; } s.i.push(o + a[0] * m + a[1], o + b[0] * m + b[1], o + d[0] * m + d[1]); };
    for (let i = 0; i + 1 < N; i++) for (let j = 0; j + 1 < m; j++) { if (umkehren) { tri([i, j], [i + 1, j + 1], [i, j + 1]); tri([i, j], [i + 1, j], [i + 1, j + 1]); } else { tri([i, j], [i, j + 1], [i + 1, j + 1]); tri([i, j], [i + 1, j + 1], [i + 1, j]); } }
    if (zu) for (let i = 0; i < N; i++) { const a = nor[i * m], b = nor[i * m + m - 1]; for (let q = 0; q < 3; q++) a[q] = b[q] = a[q] + b[q]; }
    for (let i = 0; i < N; i++) for (let j = 0; j < m; j++) { const q = at(i, j), n = nor[i * m + j], l = Math.hypot(...n) || 1; s.p.push(q[0], q[1], q[2]); s.n.push(n[0] / l, n[1] / l, n[2] / l); s.c.push(c[0], c[1], c[2]); }
  }
  /** Kasten in Weltachsen, gedreht um y. ohne: Zeichen aus 'o' oben, 'u' unten */
  box(k, x, y, z, w, h, d, f, rot = 0, ohne = 'u') {
    const c = Math.cos(rot), s = Math.sin(rot), q = (a, b, e) => [x + a * c + e * s, y + b, z - a * s + e * c], a = w / 2, e = d / 2, A = q(-a, 0, e), B = q(a, 0, e), D = q(a, 0, -e), E = q(-a, 0, -e), A1 = q(-a, h, e), B1 = q(a, h, e), D1 = q(a, h, -e), E1 = q(-a, h, -e);
    this.flaeche(k, [A, B, B1, A1], f); this.flaeche(k, [B, D, D1, B1], f); this.flaeche(k, [D, E, E1, D1], f); this.flaeche(k, [E, A, A1, E1], f); if (!ohne.includes('o')) this.flaeche(k, [A1, B1, D1, E1], f); if (!ohne.includes('u')) this.flaeche(k, [E, D, B, A], f);
  }
  /** Kasten in Wandkoordinaten. ohne: h hinten, v vorn, o oben, u unten, l links, r rechts */
  kasten(k, F, u0, u1, y0, y1, n0, n1, f, ohne = 'h') {
    const p = (u, y, n) => F.p(u, y, n), z = (c) => !ohne.includes(c);
    if (z('v')) this.flaeche(k, [p(u0, y0, n1), p(u1, y0, n1), p(u1, y1, n1), p(u0, y1, n1)], f); if (z('h')) this.flaeche(k, [p(u1, y0, n0), p(u0, y0, n0), p(u0, y1, n0), p(u1, y1, n0)], f);
    if (z('l')) this.flaeche(k, [p(u0, y0, n0), p(u0, y0, n1), p(u0, y1, n1), p(u0, y1, n0)], f); if (z('r')) this.flaeche(k, [p(u1, y0, n1), p(u1, y0, n0), p(u1, y1, n0), p(u1, y1, n1)], f);
    if (z('o')) this.flaeche(k, [p(u0, y1, n1), p(u1, y1, n1), p(u1, y1, n0), p(u0, y1, n0)], f); if (z('u')) this.flaeche(k, [p(u0, y0, n0), p(u1, y0, n0), p(u1, y0, n1), p(u0, y0, n1)], f);
  }
  /** beliebiges Vieleck in der Wandebene, mit Löchern; seite -1 = von hinten sichtbar */
  tafel(k, F, kontur, loecher = [], n = 0, f, seite = 1) {
    const a = kontur.map((q) => new V2(q[0], q[1])), h = loecher.map((l) => l.map((q) => new V2(q[0], q[1]))), T = THREE.ShapeUtils.triangulateShape(a, h), P = [...a, ...h.flat()], s = this.set(k), o = s.p.length / 3, c = this.rgb(f);
    for (const q of P) { const w = F.p(q.x, q.y, n); s.p.push(...w); s.n.push(F.nx * seite, 0, F.nz * seite); s.c.push(...c); }
    for (const [i, j, m] of T) { const A = P[i], B = P[j], D = P[m], r = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x); if (Math.abs(r) < 1e-9) continue; if (r * seite > 0) s.i.push(o + i, o + j, o + m); else s.i.push(o + i, o + m, o + j); }
  }
  /** Mantel eines Umrisses zwischen n0 (hinten) und n1 (vorn). innen = Laibung (Blick hinein). offen = Kante unten weglassen */
  mantel(k, F, U, n0, n1, f, { innen = false, offen = false } = {}) { for (let i = offen ? 1 : 0; i < U.length; i++) { const a = U[i], b = U[(i + 1) % U.length], P = [F.p(a[0], a[1], n1), F.p(a[0], a[1], n0), F.p(b[0], b[1], n0), F.p(b[0], b[1], n1)]; if (innen) P.reverse(); this.flaeche(k, P, f); } }
  /** Ring zwischen zwei gleich langen Umrissen */
  ring(k, F, I, A, n, f, offen = false) { for (let i = offen ? 1 : 0; i < I.length; i++) { const j = (i + 1) % I.length; this.flaeche(k, [F.p(...A[i], n), F.p(...A[j], n), F.p(...I[j], n), F.p(...I[i], n)], f, [F.nx, 0, F.nz]); } }
  /** ausgestanzter Körper: Vorderseite + Mantel (+ Rückseite) */
  platte(k, F, U, n0, n1, f, { hinten = false, loecher = [], fr } = {}) { this.tafel(k, F, U, loecher, n1, f); this.mantel(k, F, U, n0, n1, fr ?? f); for (const l of loecher) this.mantel(k, F, l, n0, n1, fr ?? f, { innen: true }); if (hinten) this.tafel(k, F, U, loecher, n0, f, -1); }

  // --- Öffnungen ---
  /** Fenster oder Tür. o: {u,y,w,h, art, b, g Gewändebreite, p Vorstand, t Tiefe, gf Gewändefarbe, gs Gewändestoff, sf Sprossenfarbe, sp Spalten, re Reihen, gitter, licht 0..1, sims, tuer 'holz'|'glas', tf Türfarbe, offen} */
  oeffnung(F, o) {
    const U = umriss(o, o.seg ?? 10), g = o.g ?? .16, p = o.p ?? .04, t = o.t ?? .22, gf = o.gf ?? '#cdbfa0', gs = o.gs ?? 'stein', A = g ? versatz(U, g) : U, unten = !!(o.tuer || o.offen); if (unten && g) { A[0][1] = o.y; A[1][1] = o.y; }
    if (g) { this.ring(gs, F, U, A, p, gf, unten); this.mantel(gs, F, A, 0, p, gf, { offen: unten }); }
    if (o.offen) return U; this.mantel(gs, F, U, -t, p, gf, { innen: true, offen: false });
    if (o.sims) this.kasten(gs, F, o.u - o.w / 2 - g - .06, o.u + o.w / 2 + g + .06, o.y - (g || .1) - .02, o.y - (g ? .02 : 0), 0, p + .1, gf);
    if (o.blind) { this.tafel(o.blindStoff ?? 'putz', F, U, [], -t, o.blind); return U; }
    if (o.tuer === 'holz') { this._tuer(F, o, U, t); return U; }
    const an = zufall(++this.nr * 3.7 + F.ax) < (o.licht ?? .4); if (o.durch === 2) ; else if (o.durch) this.tafel('scheibe', F, U, [], -t, '#cfdfe2'); else this.tafel(an ? 'glasAn' : 'glas', F, U, [], -t, an ? '#ffffff' : o.glas ?? '#2c3a42');
    const sf = o.sf ?? '#6e4a2c', n = -t + .05, r = o.rb ?? .065, I = versatz(U, -r), sp = o.sp ?? 2, re = o.re ?? 3, u0 = o.u - o.w / 2, st = o.stange ?? .045;
    this.fein(() => {
      this.ring('weiss', F, I, U, n, sf); const oben = (u) => { if (!o.art || o.art === 'r') return o.y + o.h; const a = o.w / 2, d = Math.abs(u - o.u); let m = o.y; for (let i = 1; i + 1 < U.length; i++) { const A1 = U[i], B1 = U[i + 1], lo = Math.min(A1[0], B1[0]), hi = Math.max(A1[0], B1[0]); if (u >= lo - 1e-6 && u <= hi + 1e-6 && hi - lo > 1e-6) m = Math.max(m, A1[1] + (B1[1] - A1[1]) * (u - A1[0]) / (B1[0] - A1[0])); } return d <= a ? m : o.y; };
      for (let i = 1; i < sp; i++) { const u = u0 + o.w * i / sp, b = i * 2 === sp ? st * 1.3 : st * .6; this.kasten('weiss', F, u - b, u + b, o.y, oben(u) - .01, n - .04, n + .015, sf, 'hou'); }
      const top = o.art && o.art !== 'r' ? o.y + o.h - (o.b ?? (o.art === 's' ? o.w * .675 : o.w / 2)) : o.y + o.h, kr = o.kreuz ?? .62;
      for (let i = 1; i <= re - (top < o.y + o.h ? 0 : 1); i++) { const y = o.y + (top - o.y) * i / re, kk = Math.abs(i / re - kr) < .5 / re, b = kk ? st * 1.25 : st * .55; this.kasten('weiss', F, u0 + .01, u0 + o.w - .01, y - b, y + b, n - .04, n + (kk ? .02 : .005), sf, 'hlr'); }
      if (o.gitter) { const gn = -t * .35, nx = Math.round(o.w / .17), ny = Math.round(o.h / .19); for (let i = 1; i < nx; i++) { const u = u0 + o.w * i / nx; this.kasten('metall', F, u - .012, u + .012, o.y, o.y + o.h, gn - .012, gn + .012, '#2b2a28', 'hou'); } for (let i = 1; i < ny; i++) { const y = o.y + o.h * i / ny; this.kasten('metall', F, u0, u0 + o.w, y - .012, y + .012, gn - .01, gn + .014, '#2b2a28', 'hlr'); } }
    }); return U;
  }
  _tuer(F, o, U, t) {
    const f = o.tf ?? '#7a4a2a', u0 = o.u - o.w / 2, u1 = o.u + o.w / 2; if (o.oberlicht) { this.tafel('glas', F, U, [], -t, '#2c3a42'); this.kasten('holz', F, u0, u1, o.y, o.y + o.oberlicht, -t, -t + .07, f, 'hlru'); this.kasten('weiss', F, u0, u1, o.y + o.oberlicht - .05, o.y + o.oberlicht + .05, -t, -t + .1, f, 'hlr'); } else this.tafel('holz', F, U, [], -t + .05, f);
    const h = (o.oberlicht ?? o.h * (o.art && o.art !== 'r' ? .72 : 1)) - .1, zwei = o.w > 1.15; this.fein(() => { for (const [a, b] of zwei ? [[u0 + .1, o.u - .06], [o.u + .06, u1 - .1]] : [[u0 + .12, u1 - .12]]) for (const [c, d] of [[.14, .42], [.48, .97]]) { const R = [[a, o.y + h * c], [b, o.y + h * c], [b, o.y + h * d], [a, o.y + h * d]], I = versatz(R, -.05); this.platte('weiss', F, R, -t + .05, -t + .085, this.ton(f, .9), { loecher: [I.slice().reverse()] }); } if (zwei) this.kasten('weiss', F, o.u - .03, o.u + .03, o.y, o.y + h, -t + .05, -t + .11, this.ton(f, .8), 'hu'); this.kasten('metall', F, o.u + (zwei ? .08 : o.w * .3), o.u + (zwei ? .2 : o.w * .3 + .12), o.y + 1.02, o.y + 1.07, -t + .05, -t + .13, '#3a3733'); });
  }
  /** Wand mit Öffnungen. kontur: [[u,y],…] oder [u0,u1,y0,y1] */
  wand(F, kontur, oe, f, k = 'putz') { const K = typeof kontur[0] === 'number' ? [[kontur[0], kontur[2]], [kontur[1], kontur[2]], [kontur[1], kontur[3]], [kontur[0], kontur[3]]] : kontur; this.tafel(k, F, K, oe.map((o) => this.oeffnung(F, o)), 0, f); }

  /** gekuppeltes Fenster: zwei Flügel mit Steinpfosten; u = Mitte, w = Gesamtbreite */
  doppel(u, y, w, h, o = {}) { const m = o.m ?? .16, b = (w - m) / 2; return [-1, 1].map((s) => ({ u: u + s * (b + m) / 2, y, w: b, h, g: m, ...o })); }
  fallrohr(F, u, y0, y1, f = '#5a4a40', n = .12) { this.fein(() => { this.stab('metall', F.p(u, y0, n), F.p(u, y1, n), .055, f, 6); for (let y = y0 + 1.4; y < y1; y += 2.6) this.kasten('metall', F, u - .08, u + .08, y, y + .05, 0, n + .07, f, 'h'); this.kasten('metall', F, u - .12, u + .12, y1 - .02, y1 + .2, 0, n + .12, f, 'h'); }); }
  /** Eckquader abwechselnd lang und kurz; seite 1 = wächst nach rechts, -1 nach links */
  quaderEcke(F, u, seite, y0, y1, f, { h = .42, lang = .62, kurz = .38, n = .035, k = 'stein' } = {}) { const m = Math.round((y1 - y0) / h), q = (y1 - y0) / m; for (let i = 0; i < m; i++) { const w = i % 2 ? kurz : lang; this.kasten(k, F, seite > 0 ? u : u - w, seite > 0 ? u + w : u, y0 + q * i + .015, y0 + q * (i + 1) - .015, 0, n, this.ton(f, .94 + zufall(i * 3.3 + F.ax) * .12)); } }
  /** Fläche, die nach unten (oder oben) zeigt, Reihenfolge egal */
  platteWaagerecht(k, P, f, oben = false) { let y = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; y += (a[2] - b[2]) * (a[0] + b[0]); } if (y > 0 !== oben) P = P.slice().reverse(); this.flaeche(k, P, f); }
  /** Begehbare Durchfahrt zwischen zwei gegenüberliegenden Wänden: Laibungen, Seitenwände, Decke, Boden. o, o2 = Bogenöffnungen (offen: true) in F und F2 */
  durchgang(F, o, F2, o2, { br = o.w + .5, ho = o.h + .4, t = .5, k = 'innenputz', f = '#e8decb', boden = 'pflaster', fb = '#a09a90', ls = 'stein' } = {}) {
    const D = Math.min(o.y, o2.y) + ho; for (const [A, q] of [[F, o], [F2, o2]]) { const U = umriss(q, q.seg ?? 12), yb = q.y - 1.2; this.mantel(ls, A, U, -t, q.p ?? 0, q.gf ?? f, { innen: true, offen: true }); const H = U.map((v) => v.slice()); H[0][1] = H[1][1] = yb + .05; this.tafel(k, A, [[q.u - br / 2, yb], [q.u + br / 2, yb], [q.u + br / 2, D], [q.u - br / 2, D]], [H], -t, f, -1); }
    const P = (A, u) => A.p(u, D, -t), W = (a, b) => new Flucht(a[0], a[2], b[0], b[2]), l = P(F, o.u - br / 2), r = P(F, o.u + br / 2), l2 = P(F2, o2.u + br / 2), r2 = P(F2, o2.u - br / 2), y0 = Math.min(o.y, o2.y) - 1.2, L = W(l, l2), R = W(r2, r); this.tafel(k, L, [[0, y0], [L.l, y0], [L.l, D], [0, D]], [], 0, f); this.tafel(k, R, [[0, y0], [R.l, y0], [R.l, D], [0, D]], [], 0, f); this.platteWaagerecht(k, [l, r, r2, l2], f);
    if (boden) { const a = F.p(o.u - o.w / 2, 0, .35), b = F.p(o.u + o.w / 2, 0, .35), c = F2.p(o2.u - o2.w / 2, 0, .35), d = F2.p(o2.u + o2.w / 2, 0, .35); const e = [F.p(o.u - br / 2, 0, -t), F.p(o.u + br / 2, 0, -t), F2.p(o2.u - br / 2, 0, -t), F2.p(o2.u + br / 2, 0, -t), F.p(o.u - o.w / 2, 0, -t), F.p(o.u + o.w / 2, 0, -t), F2.p(o2.u - o2.w / 2, 0, -t), F2.p(o2.u + o2.w / 2, 0, -t)]; this.boden(boden, [a, b, e[5], e[1], e[2], e[6], c, d, e[7], e[3], e[0], e[4]].flatMap((q) => [q[0], q[2]]), fb, { dy: .07 }); } return { L, R, D };
  }

  // --- Leisten, Dächer ---
  /** Profil [[n,y],…] (von unten nach oben, n nach außen) entlang eines waagerechten Wegs [[x,z],…]; außen rechts der Laufrichtung */
  leiste(k, weg, y, prof, f, { zu = false, kappen = true } = {}) {
    const n = weg.length, dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }, M = weg.map((q, i) => { const a = i || zu ? dir(weg[(i + n - 1) % n], q) : null, b = i < n - 1 || zu ? dir(q, weg[(i + 1) % n]) : null; if (!a) return b; if (!b) return a; const d = 1 + a[0] * b[0] + a[1] * b[1]; return [(a[0] + b[0]) / Math.max(d, .3), (a[1] + b[1]) / Math.max(d, .3)]; });
    const P = (i, j) => [weg[i][0] + M[i][0] * prof[j][0], y + prof[j][1], weg[i][1] + M[i][1] * prof[j][0]];
    for (let i = 0; i < (zu ? n : n - 1); i++) for (let j = 0; j + 1 < prof.length; j++) { const e = (i + 1) % n; this.flaeche(k, [P(i, j), P(e, j), P(e, j + 1), P(i, j + 1)], f); }
    if (kappen && !zu) { this.flaeche(k, prof.map((_, j) => P(0, prof.length - 1 - j)), f); this.flaeche(k, prof.map((_, j) => P(n - 1, j)), f); }
  }
  /** Leiste auf einer Wandflucht von u0 bis u1 */
  gesims(k, F, u0, u1, y, prof, f) { const a = F.p(u0, 0), b = F.p(u1, 0); this.leiste(k, [[a[0], a[2]], [b[0], b[2]]], y, prof, f); }
  /** Dachflächen [[x,y,z],…] (von oben gegen den Uhrzeigersinn). Traufkanten werden erkannt und um ov hinausgezogen, mit Traufbrett und Rinne */
  dach(P, { f = '#a4523a', k = 'dach', ov = .35, rinne = '#6b5a4c', dicke = .13, fang = false } = {}) {
    const E = [], mn = Math.min(...P.map((q) => q[1])); let x = 0, y = 0, z = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); }
    if (y < 0) { P = P.slice().reverse(); x = -x; y = -y; z = -z; } const n = P.length, a0 = -x / y, b0 = -z / y, m = P.reduce((s, q) => [s[0] + q[0] / n, s[1] + q[1] / n, s[2] + q[2] / n], [0, 0, 0]), hoch = (X, Z) => m[1] + a0 * (X - m[0]) + b0 * (Z - m[2]), flach = Math.hypot(a0, b0) < .02;
    for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; E.push(!flach && a[1] < mn + .7 && b[1] < mn + .7 && Math.hypot(b[0] - a[0], b[2] - a[2]) > .05 && Math.abs(a[1] - b[1]) < .12 * Math.hypot(b[0] - a[0], b[2] - a[2]) + .02); }
    const nn = (i) => { const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [-(b[2] - a[2]) / l, (b[0] - a[0]) / l]; };
    const Q = P.map((q, i) => { const v = (i + n - 1) % n, ev = E[v], en = E[i]; if (!ev && !en) return [q[0], hoch(q[0], q[2]), q[2]]; let X, Z; if (ev && en) { const a = nn(v), b = nn(i), d = Math.max(.3, 1 + a[0] * b[0] + a[1] * b[1]); X = q[0] + (a[0] + b[0]) / d * ov; Z = q[2] + (a[1] + b[1]) / d * ov; } else { const w = ev ? P[(i + 1) % n] : P[v], N = nn(ev ? v : i); let dx = q[0] - w[0], dz = q[2] - w[2]; const s = dx * N[0] + dz * N[1]; if (s < .15 * Math.hypot(dx, dz)) { X = q[0] + N[0] * ov; Z = q[2] + N[1] * ov; } else { X = q[0] + dx / s * ov; Z = q[2] + dz / s * ov; } } return [X, hoch(X, Z), Z]; });
    this.flaeche(k, Q, f);
    for (let i = 0; i < n; i++) if (E[i]) { const a = Q[i], b = Q[(i + 1) % n], N = nn(i), A = P[i], B = P[(i + 1) % n], d = (q, e, h) => [q[0] + N[0] * e, q[1] + h, q[2] + N[1] * e]; if (Math.hypot(b[0] - a[0], b[2] - a[2]) < .3) continue; this.flaeche('weiss', [d(a, 0, -dicke), d(b, 0, -dicke), b, a], '#5a4636'); this.flaeche('weiss', [[A[0], a[1] - dicke, A[2]], [B[0], b[1] - dicke, B[2]], d(b, 0, -dicke), d(a, 0, -dicke)], '#c9bda6');
      if (rinne) this.fein(() => this.leiste('metall', [[a[0], a[2]], [b[0], b[2]]], (a[1] + b[1]) / 2 - .1, [[0, 0], [.07, -.05], [.13, 0], [.14, .08], [.11, .08]], rinne, { kappen: false }));
      if (fang) this.fein(() => { const e = -.45, y1 = a0 * N[0] * e + b0 * N[1] * e; this.flaeche('metall', [d(a, e, y1 + .02), d(b, e, y1 + .02), d(b, e, y1 + .3), d(a, e, y1 + .3)], '#6d3b2c'); }); }
    return (X, Z) => hoch(X, Z);
  }
  /** Firstziegel */
  first(p, q, f = '#96472f', w = .17) { const l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, x = -(q[2] - p[2]) / l * w, z = (q[0] - p[0]) / l * w, o = (a, s, h) => [a[0] + x * s, a[1] + h, a[2] + z * s]; this.fein(() => { this.flaeche('dach', [o(p, 1, -.1), o(q, 1, -.1), o(q, .45, .1), o(p, .45, .1)], f); this.flaeche('dach', [o(p, .45, .1), o(q, .45, .1), o(q, -.45, .1), o(p, -.45, .1)], f); this.flaeche('dach', [o(p, -.45, .1), o(q, -.45, .1), o(q, -1, -.1), o(p, -1, -.1)], f); }); }
  schornstein(x, z, y0, y1, w, d, rot, f = '#8d4c38', k = 'ziegel') { this.box(k, x, y0, z, w, y1 - y0, d, f, rot); this.box('stein', x, y1, z, w + .14, .12, d + .14, '#8f8578', rot, ''); this.fein(() => this.box('weiss', x, y1 + .12, z, w * .55, .18, d * .55, '#3a322c', rot)); }

  // --- Runde Körper ---
  /** Drehkörper: Profil [[r,y],…] von unten nach oben um (x,z); n Ecken */
  dreh(k, x, y, z, prof, n, f, { rot = 0, eckig = false, sx = 1, sz = 1 } = {}) {
    const P = (r, h, i) => { const a = rot + TAU * i / n; return [x + Math.sin(a) * r * sx, y + h, z + Math.cos(a) * r * sz]; };
    if (eckig) { for (let j = 0; j + 1 < prof.length; j++) for (let i = 0; i < n; i++) { const [r0, h0] = prof[j], [r1, h1] = prof[j + 1], Q = [P(r0, h0, i), P(r0, h0, i + 1), P(r1, h1, i + 1), P(r1, h1, i)]; if (r1 < 1e-3) Q.splice(2, 2, P(0, h1, 0)); else if (r0 < 1e-3) Q.splice(0, 2, P(0, h0, 0)); this.flaeche(k, Q, f); } return; }
    this.gitter(k, prof.map(([r, h]) => Array.from({ length: n + 1 }, (_, i) => P(Math.max(r, 1e-3), h, i))), f, { zu: true });
  }
  saeule(k, x, y0, z, r, h, f, n = 10) { this.dreh(k, x, y0, z, [[r * 1.45, 0], [r * 1.45, .12], [r * 1.15, .2], [r, .28], [r * .94, h - .34], [r * 1.12, h - .28], [r * 1.05, h - .22], [r * 1.5, h - .06], [r * 1.5, h]], n, f); }
  kugel(k, x, y, z, r, f, n = 8) { this.dreh(k, x, y, z, Array.from({ length: 6 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 5; return [Math.cos(a) * r, Math.sin(a) * r]; }), n, f); }
  /** Stab zwischen zwei Punkten */
  stab(k, a, b, r, f, n = 5, r1 = r) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, w = d.map((v) => v / l), h = Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let s = [w[1] * h[2] - w[2] * h[1], w[2] * h[0] - w[0] * h[2], w[0] * h[1] - w[1] * h[0]]; const q = Math.hypot(...s); s = s.map((v) => v / q); const t = [w[1] * s[2] - w[2] * s[1], w[2] * s[0] - w[0] * s[2], w[0] * s[1] - w[1] * s[0]], R = (c, e) => Array.from({ length: n + 1 }, (_, i) => { const A = TAU * i / n, C1 = Math.cos(A) * e, S1 = Math.sin(A) * e; return [c[0] + s[0] * C1 + t[0] * S1, c[1] + s[1] * C1 + t[1] * S1, c[2] + s[2] * C1 + t[2] * S1]; }); this.gitter(k, [R(a, r), R(b, r1)], f, { zu: true }); }
  /** Netz einer fertigen three-Geometrie übernehmen */
  geo(k, g, m, f) { const G = g.index ? g.toNonIndexed() : g; if (m) G.applyMatrix4(m); if (!G.attributes.normal) G.computeVertexNormals(); const s = this.set(k), o = s.p.length / 3, c = this.rgb(f), p = G.attributes.position, n = G.attributes.normal; for (let i = 0; i < p.count; i++) { s.p.push(p.getX(i), p.getY(i), p.getZ(i)); s.n.push(n.getX(i), n.getY(i), n.getZ(i)); s.c.push(...c); s.i.push(o + i); } }
  /** Laubhaufen: verbeulte Kugel */
  busch(x, y, z, r, h, f, seed = 1, n = 8) { const R = []; for (let j = 0; j <= 5; j++) { const a = -.5 + (Math.PI / 2 + .5) * j / 5, q = []; for (let i = 0; i <= n; i++) { const t = TAU * (i % n) / n, k = 1 + (zufall(seed * 13 + j * 7.3 + (i % n) * 3.1) - .5) * .5; q.push([x + Math.sin(t) * Math.cos(a) * r * k, y + Math.max(0, .25 + Math.sin(a)) / 1.25 * h * (.8 + .2 * k), z + Math.cos(t) * Math.cos(a) * r * k]); } R.push(q); } this.gitter('laub', R, f, { zu: true }); }
  /** Staude: Fächer aus schmalen Blättern, b = Blütenfarbe */
  staude(x, y, z, r, h, f, seed = 1, bl = null, n = 9) { for (let i = 0; i < n; i++) { const a = zufall(seed * 3.1 + i * 7.7) * TAU, q = r * (.35 + .65 * zufall(seed + i * 2.3)), hh = h * (.65 + .35 * zufall(seed * 2 + i)), w = .035 + r * .06, c = Math.cos(a) * w, s = Math.sin(a) * w, X = x + Math.sin(a) * q * .25, Z = z + Math.cos(a) * q * .25; this.flaeche('laub', [[X - c, y, Z + s], [X + c, y, Z - s], [x + Math.sin(a) * q + c * .2, y + hh, z + Math.cos(a) * q - s * .2]], this.ton(f, .8 + zufall(seed + i) * .4), [Math.sin(a) * .5, .8, Math.cos(a) * .5]); if (bl && i % 3 === 0) { const Y = y + hh, U = x + Math.sin(a) * q * .7, V = z + Math.cos(a) * q * .7; for (const t of [0, 1.57]) this.flaeche('laub', [[U - Math.cos(t) * .05, Y - .04, V - Math.sin(t) * .05], [U + Math.cos(t) * .05, Y - .04, V + Math.sin(t) * .05], [U, Y + .12, V]], bl, [0, 1, 0]); } } }
  /** Efeu an einer Wand */
  efeu(F, u0, u1, y0, y1, f = '#3d5a2a', dick = .4, seed = 1) { const nu = Math.max(3, Math.round((u1 - u0) / .5)), ny = Math.max(3, Math.round((y1 - y0) / .5)), R = []; for (let j = 0; j <= ny; j++) { const q = []; for (let i = 0; i <= nu; i++) { const r = zufall(seed + i * 7.7 + j * 31.3), rand = i === 0 || i === nu || j === ny, y = y0 + (y1 - y0) * j / ny - (j === ny ? r * 1.6 : 0) - (j === 0 ? 0 : (r - .5) * .3); q.push(F.p(u0 + (u1 - u0) * i / nu + (r - .5) * .5, y, rand ? .02 : dick * (.35 + .9 * r))); } R.push(q); } this.gitter('laub', R, f);
    // lose Blätterbüschel vor dem Teppich, damit der Rand ausfranst
    const m = Math.min(560, Math.round((u1 - u0) * (y1 - y0) * 9)), nor = [F.nx * .98, .12, F.nz * .98]; for (let i = 0; i < m; i++) { const a = zufall(i * 1.7 + seed), c = zufall(i * 2.9 + seed * 3), e = zufall(i * 4.3 + seed), g = .07 + .09 * zufall(i * 5.1 + seed), u = u0 - .15 + (u1 - u0 + .3) * a, y = y0 - .1 + (y1 - y0) * (1.02 - .1 * zufall(Math.round(a * 9) + seed)) * c, n = .08 + dick * (.35 + .75 * e), w = e * 6.28, q = (k, r, z) => F.p(u + Math.cos(w + k) * r, y + Math.sin(w + k) * r, n + z); this.flaeche('laub', [q(0, g, -.05), q(1.57, g * .6, .05 + e * .08), q(3.14, g, .02), q(4.71, g * .6, -.04)], this.ton(f, .55 + .45 * zufall(i * 3.3)), nor); } }

  // --- Schrift ---
  /** Schriftfeld: Text auf Fläche w x h m, Mitte u, Unterkante y */
  text(F, u, y, n, w, h, zeilen, { fg = '#2a2420', bg = null, font = '700', art = 'Georgia, serif', abstand = 1.15, hoch = false } = {}) {
    const s = this.schild ??= { c: document.createElement('canvas'), y: 0 }; if (!s.g) { s.c.width = 1024; s.c.height = 1024; s.g = s.c.getContext('2d'); } zeilen = [].concat(zeilen); const pw = Math.min(1020, Math.round(w * 200)), k = pw / w, ph = Math.max(12, Math.round(h * k)), g = s.g; if (s.x == null || s.x + pw > 1022) { s.x = 0; s.y += s.zh ?? 0; s.zh = 0; } if (s.y + ph > 1022) return; const X = s.x, Y = s.y; s.x += pw + 2; s.zh = Math.max(s.zh, ph + 2);
    if (bg) { g.fillStyle = bg; g.fillRect(X, Y, pw, ph); } g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(X + pw / 2, Y + ph / 2); if (hoch) g.rotate(-Math.PI / 2); const [tw, th] = hoch ? [ph, pw] : [pw, ph], lh = th / (zeilen.length + (bg ? .5 : 0)); g.font = `${font} 100px ${art}`; const mw = Math.max(...zeilen.map((t) => g.measureText(t).width)), fs = Math.min(lh / abstand, 100 * tw * (bg ? .9 : .98) / mw); g.font = `${font} ${fs}px ${art}`; zeilen.forEach((t, i) => g.fillText(t, 0, (i - (zeilen.length - 1) / 2) * lh)); g.restore();
    this.fein(() => { const e = this.set('schrift'), o = e.p.length / 3; e.uv ??= []; for (const [a, b, c, d] of [[-w / 2, 0, X, Y + ph], [w / 2, 0, X + pw, Y + ph], [w / 2, h, X + pw, Y], [-w / 2, h, X, Y]]) { e.p.push(...F.p(u + a, y + b, n)); e.n.push(F.nx, 0, F.nz); e.c.push(1, 1, 1); e.uv.push(c / 1024, 1 - d / 1024); } e.i.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  }

  // --- Licht ---
  /** Lichtschein an der Wand (nachts), von unten nach oben auslaufend */
  fluter(F, u0, u1, y0, y1, n = .06, f = '#ffb870', st = .5, tore = []) { // tore: [[ua, ub, oben], ...] offene Durchgänge aussparen
    const s = this.fl, m = 6, c = this.rgb(f), K = [...new Set([u0, u1, ...tore.flatMap((t) => [t[0], t[1]])])].sort((a, b) => a - b), q = (u, t) => { const w = (1 - t) ** 1.7 * (.75 + .25 * Math.sin((u - u0) * 1.25)) * st; return [...F.p(u, y0 + (y1 - y0) * t, n), c[0] * w, c[1] * w, c[2] * w]; };
    for (let k = 0; k + 1 < K.length; k++) { const A = K[k], B = K[k + 1], tor = tore.find((t) => (A + B) / 2 > t[0] && (A + B) / 2 < t[1]), ts = tor ? (tor[2] - y0) / (y1 - y0) : 0, nu = Math.max(1, Math.round((B - A) / 5)); for (let i = 0; i < nu; i++) for (let j = 0; j < m; j++) { const a = A + (B - A) * i / nu, b = A + (B - A) * (i + 1) / nu, t0 = Math.max(ts, j / m), t1 = (j + 1) / m; if (t1 > t0) s.push(q(a, t0), q(b, t0), q(b, t1), q(a, t0), q(b, t1), q(a, t1)); } } }
  /** Lichtkreis am Boden */
  schein(x, z, r, st = .4, f = '#ffb870', dy = .1) { const c = this.rgb(f), y = (X, Z) => this.world.height(X, Z) + dy, n = 14; for (let i = 0; i < n; i++) { const a = TAU * i / n, b = TAU * (i + 1) / n, P = (t) => { const X = x + Math.sin(t) * r, Z = z + Math.cos(t) * r; return [X, y(X, Z), Z, 0, 0, 0]; }; this.fl.push([x, y(x, z), z, c[0] * st, c[1] * st, c[2] * st], P(a), P(b)); } }

  // --- Boden und Kollision ---
  /** Bodenbelag auf dem Gelände (Vieleck), begehbar */
  boden(k, pts, f, { dy = .05, raster = 2, gehen = true, y } = {}) {
    const a = []; for (let i = 0; i < pts.length; i += 2) a.push([pts[i], pts[i + 1]]); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of a) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    const h = (x, z) => y ?? this.world.height(x, z) + dy, schnitt = (P, ax, c, s) => { const o = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], d = (p[ax] - c) * s, e = (q[ax] - c) * s; if (d >= 0) o.push(p); if ((d > 0) !== (e > 0) && d !== e) { const t = d / (d - e); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return o; };
    const T = THREE.ShapeUtils.triangulateShape(a.map((q) => new V2(q[0], q[1])), []); if (y != null) raster = 1e4;
    for (const t of T) { const tri = t.map((i) => a[i]); for (let i = Math.floor(x0 / raster); i * raster < x1; i++) { let S = schnitt(schnitt(tri, 0, i * raster, 1), 0, (i + 1) * raster, -1); if (S.length < 3) continue; for (let j = Math.floor(z0 / raster); j * raster < z1; j++) { const Q = schnitt(schnitt(S, 1, j * raster, 1), 1, (j + 1) * raster, -1); if (Q.length < 3) continue; let ar = 0; for (let m = 0; m < Q.length; m++) { const p = Q[m], q = Q[(m + 1) % Q.length]; ar += p[0] * q[1] - q[0] * p[1]; } if (Math.abs(ar) < 1e-4) continue; if (ar > 0) Q.reverse(); this.flaeche(k, Q.map((q) => [q[0], h(...q), q[1]]), f); } } }
    if (gehen) this.fest({ type: 'poly', pts, y0: (y ?? 0) - 3, y1: y ?? 30, top: (x, z) => h(x, z), walkable: true, kind: 'paving' });
  }
  fest(c) { c.kind ??= 'landmark'; this.col.push(this.world.addCollider(c)); return c; }
  /** Baukörper: Grundriss massiv von y0 bis y1; dach(x,z) = begehbare Dachhöhe */
  massiv(pts, y0, y1, dach) { return this.fest({ type: 'poly', pts, y0, y1, walkable: true, ...(dach ? { top: dach } : {}) }); }
  /** Wandstück als Kasten entlang einer Flucht, von n0 bis n1 */
  mauer(F, u0, u1, n0, n1, y0, y1, o = {}) { const a = F.p(u0, 0, n1), b = F.p(u1, 0, n1), c = F.p(u1, 0, n0), d = F.p(u0, 0, n0); return this.fest({ type: 'poly', pts: [a[0], a[2], b[0], b[2], c[0], c[2], d[0], d[2]], y0, y1, ...o }); }
  kreis(x, z, r, y0, y1, o = {}) { return this.fest({ type: 'circle', x, z, r, y0, y1, ...o }); }

  /** Netze bauen. -> { object3d, colliders, update } */
  fertig(x, z, o) { return amStueck(this.fertigS(x, z, o)); }
  *fertigS(x, z, { weit = 260, zusammen = {} } = {}) {
    const g = new THREE.Group(), fein = new THREE.Group(), raum = new THREE.Group(), zu = new THREE.Group(), wohin = { grob: g, fein, raum, zu }; g.name = this.name; fein.name = this.name + ':fein'; raum.name = this.name + ':raum'; zu.name = this.name + ':zu'; raum.visible = false; g.add(fein, raum, zu); let tri = 0, n = 0; const night = [], rl = { value: (this.lampen ?? []).map((p) => new THREE.Vector3(...p)) }, ri = { value: 0 }; if (this.lampen) night.push((v) => { ri.value = .18 + v * .95; });
    const klein = { fein: [700, 'stoff papier bronze balken holz dach schiefer innenholz innenmetall innenputz ziegel quader borke'], grob: [220, 'stoff papier bronze metall balken innenmetall innenholz'], raum: [900, 'innenputz stoff bronze holz weiss'], zu: [0, ''] };
    // Kleine Mengen zusammenlegen: weniger Zeichenaufrufe
    const nach = (key, ziel) => { const s = this.sets.get(key), z = this.sets.get(ziel) ?? { p: [], n: [], c: [], uv: null, i: [] }, o = z.p.length / 3; this.sets.set(ziel, z); for (const q of 'pnc') for (const v of s[q]) z[q].push(v); for (const v of s.i) z.i.push(v + o); this.sets.delete(key); };
    for (const [a, z] of Object.entries(zusammen)) if (this.sets.has(a)) nach(a, z);
    for (const k of ['glas', 'glasAn', 'glut', 'laub']) if (this.sets.has('fein|' + k)) nach('fein|' + k, 'grob|' + k); for (const [a, m, z] of [['fein|metall', 1500, 'fein|weiss'], ['fein|stein', 1000, 'grob|stein'], ['grob|bruch', 130, 'grob|stein']]) if (this.sets.has(a) && this.sets.get(a).i.length / 3 < m) nach(a, z);
    for (const [key, s] of [...this.sets]) { const [t, k] = key.split('|'), [m, l] = klein[t]; if (s.i.length / 3 >= m || !l.split(' ').includes(k)) continue; nach(key, t === 'raum' ? 'raum|papier' : t + '|weiss'); yield; }
    for (const [key, s] of this.sets) { const [t, k] = key.split('|'); if (!s.i.length) continue; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(s.p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(s.n, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(s.c, 3)); if (s.uv) G.setAttribute('uv', new THREE.Float32BufferAttribute(s.uv, 2)); G.setIndex(s.i); G.computeBoundingSphere();
      let M; if (k === 'glasAn') { M = new THREE.MeshStandardMaterial({ color: '#2b3033', roughness: .14, metalness: .1, emissive: '#ffb25c', emissiveIntensity: 0, vertexColors: true }); night.push((v) => { M.emissiveIntensity = v * 1.05; }); } else if (k === 'glut') { M = new THREE.MeshStandardMaterial({ color: '#fff2d8', roughness: .5, emissive: '#ffcf8a', emissiveIntensity: .25, vertexColors: true }); night.push((v) => { M.emissiveIntensity = .25 + v * 1.9; }); } else if (k === 'glutimmer') M = new THREE.MeshStandardMaterial({ color: '#fff2d8', emissive: '#ffcf8a', emissiveIntensity: 1.5, vertexColors: true });
      else if (k === 'scheibe') M = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: .1, metalness: 0, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide });
      else if (k === 'schrift') { const T = this.schild.t ??= new THREE.CanvasTexture(this.schild.c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 8; M = new THREE.MeshStandardMaterial({ map: T, transparent: true, alphaTest: .35, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); } else { const d = STOFF[k]; if (!d) throw new Error('Stoff ' + k); M = mat(...d); }
      if (t === 'raum' && !/glut|scheibe/.test(k)) { if (k === 'schrift') { M.emissiveMap = M.map; M.emissive.set('#ffb469'); night.push((v) => { M.emissiveIntensity = .05 + v * .3; }); } else if (this.lampen) M = mitLampen(M, rl, ri); }
      const m = new THREE.Mesh(G, M); m.name = key; m.castShadow = t === 'grob' && !/glas|scheibe|schrift|glut|pflaster|platten|erde/.test(k); m.receiveShadow = !/glas|scheibe|schrift|glut/.test(k); m.matrixAutoUpdate = false; if (!m.castShadow && !m.receiveShadow) m.userData.noShadow = true; if (t === 'fein' || t === 'raum') m.userData.far = false; else if (/putz|rau|stein|quader|ziegel/.test(k)) m.userData.flood = this.flut ?? .35; wohin[t].add(m); tri += s.i.length / 3; n++; yield; }
    if (this.fl.length) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(this.fl.flatMap((q) => q.slice(0, 3)), 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(this.fl.flatMap((q) => q.slice(3)), 3)); const M = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false }), m = new THREE.Mesh(G, M); m.name = 'fluter'; /* nur von vorn: Steht die Kamera in der Einfahrt dahinter, läge sonst eine orange Scheibe im Bild */ m.userData.far = false; m.userData.noShadow = true; m.visible = false; m.renderOrder = 2; g.add(m); night.push((v) => { m.visible = v > .02; M.opacity = v * .8; }); tri += this.fl.length / 3; n++; }
    this.sets.clear(); const { camera, sky } = this.ctx; let last = -1; g.userData = { dreiecke: tri, netze: n };
    const update = (dt) => { const d = Math.hypot(camera.position.x - x, camera.position.z - z); fein.visible = d < weit * (this.ctx.quality ? 1 : .6); if (this.nah) { const [a, b, r] = this.nah; raum.visible = Math.hypot(camera.position.x - a, camera.position.z - b) < r; zu.visible = !raum.visible; } const v = this.ctx.sky?.night ?? sky?.night ?? 0; if (Math.abs(v - last) > .004) { last = v; for (const f of night) f(v); } this.jedesBild?.(dt, d); };
    update(0); return { object3d: g, colliders: this.col, update };
  }
}

// Werkbank für den Weihnachtsschmuck der Stadt: sammelt Geometrie, Lichtpunkte und Lichtflecken eines Ortes in drei Netze (Körper, Punkte, Boden), also höchstens drei Zeichenaufrufe je Ort.
// Keine echten Lampen: Leuchtendes glüht im Material (aG.x), bekommt einen Schein als Punkt und malt einen warmen Fleck auf den Boden.
//   const w = new Werk(); w.farbe('#2f5a35', .8); w.kugel(0, 2, 0, .1); w.licht(0, 2, 0, WARM, .5); w.fleck(0, 0, 5, .8); const { netz, punkte, flecken } = w.fertig(boden)
// Ecken: color, aG = (Glühen, Phase, Rauheit, Metall). Phase < 0 leuchtet ruhig, 0..1 funkelt, 2..3 flackert wie eine Kerze.
import * as THREE from 'three';
import { fest } from '../gfx/sicht.js';
const { sin, cos, abs, min, max, hypot, sqrt, PI } = Math, TAU = PI * 2, misch = (a, b, t) => a + (b - a) * t;
/** gemeinsame Uniforms, setzt weihnachtsstadt.js: uAn Lichter an 0..1, uPx Bildhöhe je Radiant, uNebel 0..1 */
export const U = { uAn: { value: 0 }, uZeit: { value: 0 }, uPx: { value: 500 }, uNebel: { value: 0 }, uAuge: { value: new THREE.Vector3() } };
export const WARM = '#ffc27a', GOLD = '#ffd89a', ROT = '#ff4a30', WEISS = '#fff1d8', BLAU = '#9cc4ff';
const GLSL_FLACKER = /* glsl */`float flacker( float p, float t ) { return p < 0. ? 1. : p < 1.5 ? .7 + .3 * sin( t * ( 1.1 + 2.3 * fract( p * 7.3 ) ) + p * 41. ) : .84 + .1 * sin( t * 11. + p * 57. ) + .06 * sin( t * 23.7 + p * 91. ); }`;

let MAT, PMAT, FMAT;
export function material() {
  if (MAT) return MAT; const m = MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }); m.name = 'weihnachtsschmuck';
  m.onBeforeCompile = (s) => {
    s.uniforms.uAn = U.uAn; s.uniforms.uZeit = U.uZeit;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aG; varying vec4 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = aG;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vG; uniform float uAn, uZeit;\n' + GLSL_FLACKER)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vG.z; if ( vG.z > 1.5 ) { roughnessFactor -= 2.; weltDecke = 0.; }').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vG.w;')
      .replace('#include <emissivemap_fragment>', 'if ( vG.x > .001 ) totalEmissiveRadiance += diffuseColor.rgb * vG.x * uAn * flacker( vG.y, uZeit );');
  };
  m.customProgramCacheKey = () => 'weihnachtsschmuck'; return m;
}
/** Schein um jedes Lämpchen: ein Punkt, Größe in Metern, in der Ferne ein ruhiger Bildpunkt */
export function punktMaterial() {
  return PMAT ??= new THREE.ShaderMaterial({ name: 'weihnachtslichter', uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: /* glsl */`attribute vec3 color; attribute vec2 aS; uniform float uAn, uZeit, uPx, uNebel; varying vec3 vC; varying float vK; ${GLSL_FLACKER}
      void main() { vec4 v = viewMatrix * vec4( position, 1. ); float d = length( v.xyz ), roh = uPx * aS.x / max( d, .4 ); v.xyz *= 1. - min( .3, aS.x * .4 ) / max( d, 1. ); gl_Position = projectionMatrix * v; gl_PointSize = clamp( roh, 1.6, 340. );
        float a = uAn * flacker( aS.y, uZeit ) * min( 1., roh / 1.6 ) * smoothstep( .3, 2.6 + aS.x, d ) * exp( - d * mix( .00012, .012, uNebel ) ); vK = smoothstep( 14., 3., gl_PointSize ); vC = color * a; if ( a < .004 ) gl_Position = vec4( 2., 2., 2., 1. ); }`,
    fragmentShader: /* glsl */`varying vec3 vC; varying float vK; void main() { float r = length( gl_PointCoord - .5 ) * 2.; if ( r > 1. ) discard; float f = 1. - r, k = f * f * f * .42 + exp( - r * r * 34. ) * .9; gl_FragColor = vec4( vC * mix( k, .55 * f + .25, vK ), 1. ); }` });
}
/** gemalte warme Flecken auf Schnee und Pflaster */
export function fleckMaterial() {
  return FMAT ??= new THREE.ShaderMaterial({ name: 'weihnachtsflecken', uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: 'attribute vec3 color; attribute vec2 aQ; uniform vec3 uAuge; varying vec3 vC; varying vec2 vQ; void main() { vQ = aQ; float f = 1. - smoothstep( 150., 230., distance( position, uAuge ) ); vC = color * f; gl_Position = f <= 0. ? vec4( 2., 2., 2., 1. ) : projectionMatrix * viewMatrix * vec4( position, 1. ); }',
    fragmentShader: 'uniform float uAn, uNebel; varying vec3 vC; varying vec2 vQ; void main() { float k = max( 0., 1. - length( vQ ) ); k = k * k * ( 3. - 2. * k ); gl_FragColor = vec4( vC * k * uAn * ( 1. - uNebel * .4 ) * .25, 1. ); }' });
}

/** wiederholbarer Zufall */
export const zufall = (n) => { let a = (n * 2654435761) >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const C = new THREE.Color(), HEX = new Map(), rgb = (h) => { let c = HEX.get(h); if (!c) { C.set(h); HEX.set(h, c = [C.r, C.g, C.b]); } return c; };
const VOR = {}, vorlage = (k, f) => VOR[k] ??= (() => { let g = f(); if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); } return { p: g.attributes.position.array, n: g.attributes.normal.array, i: g.index.array }; })();
const kugelnetz = (d) => vorlage('k' + d, () => { const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position, q = [], ix = [], M = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); if (!M.has(k)) { M.set(k, q.length / 3); q.push(p.getX(i), p.getY(i), p.getZ(i)); } ix.push(M.get(k)); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); o.setIndex(ix); return o; });
const OKTA = { p: [1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1], i: [0, 2, 4, 4, 2, 1, 1, 2, 5, 5, 2, 0, 4, 3, 0, 1, 3, 4, 5, 3, 1, 0, 3, 5] };
/** 26 Richtungen des Herrnhuter Sterns: 18 vierseitige und 8 dreiseitige Zacken auf einem Rhombenkuboktaeder */
const ZACKEN = (() => { const l = [], N = (a) => { const q = hypot(...a); return a.map((v) => v / q); }; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) { const n = abs(x) + abs(y) + abs(z); if (n) l.push({ d: N([x, y, z]), n }); } return l; })();

export class Werk {
  constructor() { this.P = []; this.N = []; this.F = []; this.G = []; this.I = []; this.L = []; this.K = []; this.m = null; this.c = [1, 1, 1]; this.g = [0, -1, .8, 0]; this.r = zufall(7); }
  /** Farbe, Rauheit, Metall, Glühen (1 = Papier von innen, 3 = Lämpchen), Phase */
  farbe(h, rauh = .85, metall = 0, glut = 0, phase = -1) { this.c = Array.isArray(h) ? h : rgb(h); this.g = [glut, phase, rauh + (this.dach ? 2 : 0), metall]; return this; }
  /** Was fn baut, steht unter einem Dach: Darauf bleibt kein Schnee liegen */
  trocken(fn) { this.dach = true; fn(); this.dach = false; return this; }
  hell(k) { const c = this.c; this.c = [c[0] * k, c[1] * k, c[2] * k]; return this; }
  /** Untergruppe: verschoben, um y gedreht, geneigt (rx, rz), vergrößert */
  an(x, y, z, ry, fn, s = 1, rx = 0, rz = 0) { const alt = this.m, m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s)); this.m = alt ? alt.clone().multiply(m) : m; this.s = (this.s ?? 1) * s; fn(this); this.m = alt; this.s /= s; return this; }
  welt(x, y, z) { const e = this.m?.elements; return e ? [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]] : [x, y, z]; }
  v(x, y, z, a, b, c) { const e = this.m?.elements; if (e) { const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13]; z = e[2] * x + e[6] * y + e[10] * z + e[14]; x = X; y = Y; const A = e[0] * a + e[4] * b + e[8] * c, B = e[1] * a + e[5] * b + e[9] * c; c = e[2] * a + e[6] * b + e[10] * c; a = A; b = B; } const l = hypot(a, b, c) || 1; this.P.push(x, y, z); this.N.push(a / l, b / l, c / l); this.F.push(this.c[0], this.c[1], this.c[2]); this.G.push(this.g[0], this.g[1], this.g[2], this.g[3]); return this.P.length / 3 - 1; }
  tri(a, b, c) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], i = this.v(...a, ...n); this.v(...b, ...n); this.v(...c, ...n); this.I.push(i, i + 1, i + 2); return this; }
  /** Viereck, von vorn gegen den Uhrzeigersinn; n: vorgegebene Normale */
  quad(a, b, c, d, n) { if (!n) { const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]; n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; } const i = this.v(...a, ...n); this.v(...b, ...n); this.v(...c, ...n); this.v(...d, ...n); this.I.push(i, i + 1, i + 2, i, i + 2, i + 3); return this; }
  netz(t, x, y, z, sx, sy = sx, sz = sx) { const o = this.P.length / 3; for (let i = 0; i < t.p.length; i += 3) { const n = t.n ?? t.p; this.v(x + t.p[i] * sx, y + t.p[i + 1] * sy, z + t.p[i + 2] * sz, n[i] / sx, n[i + 1] / sy, n[i + 2] / sz); } for (let i = 0; i < t.i.length; i++) this.I.push(o + t.i[i]); return this; }
  kugel(x, y, z, r, d = 1, sy = 1) { return this.netz(kugelnetz(d), x, y, z, r, r * sy, r); }
  /** Lämpchen: kleiner Glaskörper */
  birne(x, y, z, r = .022) { return this.netz(OKTA, x, y, z, r, r * 1.5, r); }
  kasten(x, y, z, b, h, t) { const X = b / 2, Z = t / 2, p = (i, j, k) => [x + i * X, y + (j + 1) * h / 2, z + k * Z]; return this.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)).quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)).quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)).quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)).quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)).quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)); }
  /** Drehkörper um y: Profil [[r, y], …] von unten nach oben */
  dreh(x, y, z, P, n = 12) { const o = this.P.length / 3; P.forEach(([r, h], i) => { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], dr = b[0] - a[0], dh = b[1] - a[1]; for (let k = 0; k <= n; k++) { const w = k / n * TAU; this.v(x + cos(w) * r, y + h, z + sin(w) * r, cos(w) * dh, -dr, sin(w) * dh); } }); for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < n; k++) { const a = o + i * (n + 1) + k, b = a + n + 1; this.I.push(a, b, a + 1, a + 1, b, b + 1); } return this; }
  /** Rohr durch Punkte; r Zahl oder (i, k) => Halbmesser */
  rohr(pts, r, seg = 5, zu = false) {
    const n = pts.length, o = this.P.length / 3, R = typeof r === 'number' ? () => r : r; let ax = 0, ay = 1, az = 0;
    for (let i = 0; i < n; i++) { const a = pts[zu ? (i - 1 + n) % n : max(0, i - 1)], b = pts[zu ? (i + 1) % n : min(n - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; if (!i && abs(ty) > .9) { ax = 1; ay = 0; } const q = ax * tx + ay * ty + az * tz; ax -= tx * q; ay -= ty * q; az -= tz * q; const m = hypot(ax, ay, az) || 1; ax /= m; ay /= m; az /= m; const bx = ty * az - tz * ay, by = tz * ax - tx * az, bz = tx * ay - ty * ax; for (let k = 0; k < seg; k++) { const w = k / seg * TAU, c = cos(w), s = sin(w), X = ax * c + bx * s, Y = ay * c + by * s, Z = az * c + bz * s, e = R(i, k); this.v(pts[i][0] + X * e, pts[i][1] + Y * e, pts[i][2] + Z * e, X, Y, Z); } }
    for (let i = 0; i < (zu ? n : n - 1); i++) for (let k = 0; k < seg; k++) { const a = o + i * seg + k, b = o + i * seg + (k + 1) % seg, c = o + (i + 1) % n * seg + k, d = o + (i + 1) % n * seg + (k + 1) % seg; this.I.push(a, b, c, b, d, c); } return this;
  }
  /** Schein eines Lichts: Größe in m, Phase wie oben */
  licht(x, y, z, farbe = WARM, gross = .5, phase = -1, k = 1) { const c = rgb(farbe), p = this.welt(x, y, z); this.L.push(...p, c[0] * k, c[1] * k, c[2] * k, gross * (this.s ?? 1), phase); return this; }
  /** warmer Fleck am Boden (Weltmaß) */
  fleck(x, z, r, k = 1, farbe = '#ffbb80') { const p = this.welt(x, 0, z), c = rgb(farbe); this.K.push([p[0], p[2], r, c[0] * k, c[1] * k, c[2] * k]); return this; }

  // ---------------------------------------------------------------- Bausteine
  /** Lichterkette durch Punkte: Lämpchen im Abstand d */
  kette(pts, d = .3, o = {}) {
    let rest = d * .5; const F = o.farben ?? [WARM], r = this.r; let n = 0;
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); while (rest <= l) { const t = rest / l, x = misch(a[0], b[0], t), y = misch(a[1], b[1], t) - (o.tief ?? .03), z = misch(a[2], b[2], t), f = F[n++ % F.length], p = o.ruhig ? -1 : r(); if (o.birne !== 0) this.farbe(f, .3, 0, o.glut ?? 3.2, p).birne(x, y, z, o.birne ?? .022); this.licht(x, y, z, f, o.schein ?? .42, p, o.k ?? .8); rest += d; } rest -= l; } return this;
  }
  /** Tanne: h Höhe, r unterster Halbmesser; o.fein 0..1, o.licht Zahl der Lämpchen, o.kugeln, o.stern Halbmesser, o.farben der Kugeln, o.ketten Lichtfarben */
  tanne(x, y, z, h, o = {}) { for (const _ of this.wachse(x, y, z, h, o)) void _; return this; }
  /** dieselbe Tanne als Generator: yield* w.wachse(…) für große Bäume, damit kein Bild stockt */
  *wachse(x, y, z, h, o = {}) {
    const r = this.r, R0 = o.r ?? h * .31, fuss = o.fuss ?? h * .09, H = h - fuss, fein = o.fein ?? 1, lagen = max(11, Math.round(h * 1.9 * (.6 + .4 * fein)) + 4), T = [rgb('#1d4227'), rgb('#275833'), rgb('#34693a'), rgb('#234e30')];
    this.farbe('#4a3524', .95).dreh(x, y - .2, z, [[h * .022 + .03, 0], [h * .018 + .02, fuss + .3], [.01, h * .9]], 7);
    for (let i = 0; i < lagen; i++) {
      if (i && h > 4) yield; const t = i / lagen, yy = y + fuss + H * t ** .94, rr = R0 * (1 - t) ** .92 + h * .012, n = max(6, Math.round((8 + rr * 5.4) * (.72 + .28 * fein))), dreh = i * 2.4 + r() * .4;
      for (let k = 0; k < n; k++) { const a = dreh + k / n * TAU + (r() - .5) * .22, L = rr * (.86 + r() * .28), fall = .34 + .2 * (1 - t) + r() * .1, ca = cos(a), sa = sin(a), g = T[r() * 4 | 0], hell = .8 + r() * .45, brei = L * .3 + .07, st = L > .9 && fein > .6 ? 5 : L > .4 ? 4 : 3; // Zweig: gezackter Fächer mit First, Spitze leicht hochgezogen
        const P = (s, q) => { const l = L * s, d = -fall * l + .22 * L * s * s * s - abs(q) * .34; return [x + ca * l - sa * q, yy + d + H * .035, z + sa * l + ca * q]; }, W = (s) => brei * (s < .12 ? .35 : (1 - s) ** .7 * (1.12 - .25 * s));
        const c0 = [g[0] * hell * .5, g[1] * hell * .5, g[2] * hell * .5], c1 = [g[0] * hell, g[1] * hell, g[2] * hell], c2 = [g[0] * hell * 1.5, g[1] * hell * 1.42, g[2] * hell * 1.3]; this.g = [0, -1, .92, 0];
        for (let j = 0; j < st; j++) { const s0 = .06 + .94 * j / st, s1 = .06 + .94 * (j + 1) / st, sm = s0 + (s1 - s0) * .72; for (const q of [1, -1]) { const A = P(s0, 0), B = P(s1, 0), E = P(sm, q * W(s0) * (1 + r() * .25)), D = P(s0, q * W(s0) * .45), nx = -sa * q * .75 + ca * .35, nz = ca * q * .75 + sa * .35, ny = r() < .4 ? 1.05 : .4, N = (u) => [ca * .95 + nx * u, ny, sa * .95 + nz * u] /* nach außen gekippt: Schnee liegt nur auf manchen Zweigen */, z4 = [[A, N(.25), c0], [B, N(.35), c1], [E, N(.8), c2], [D, N(.7), c1]].map(([p, m, c]) => { this.c = c; return this.v(...p, ...m); }); q > 0 ? this.I.push(z4[0], z4[2], z4[1], z4[0], z4[3], z4[2]) : this.I.push(z4[0], z4[1], z4[2], z4[0], z4[2], z4[3]);
          if (fein > .3) { this.c = c0; const u = [A, B, E, D].map((p) => this.v(p[0], p[1] - .012, p[2], nx * .3, -1, nz * .3)); q > 0 ? this.I.push(u[0], u[1], u[2], u[0], u[2], u[3]) : this.I.push(u[0], u[2], u[1], u[0], u[3], u[2]); } } } }
    }
    if (h > 4) yield; const huelle = (t) => R0 * (1 - t) ** .92 * .93 + h * .02, hoch = (t) => y + fuss + H * t ** .94 - (huelle(t) * .34);
    // Lichterkette in Schrauben, Kugeln versetzt dazwischen
    const nl = o.licht ?? Math.round(h * h * 2.6), F = o.ketten ?? [WARM, WARM, GOLD], win = h * 1.5; let sum = 0; for (let i = 0; i < nl; i++) { const t = 1 - sqrt(1 - (i + .5) / nl * .985); sum += TAU * win / nl; const a = i * 2.39996 + r() * .3, e = huelle(t) * (.94 + r() * .1), X = x + cos(a) * e, Z = z + sin(a) * e, Y = hoch(t) + .05 + r() * .12, f = F[i % F.length], p = r(); this.farbe(f, .3, 0, 3.4, p).birne(X, Y, Z, .024 + h * .0012); this.licht(X, Y, Z, f, .3 + h * .035, p, .9); }
    const nk = o.kugeln ?? Math.round(h * h * .62), B = o.farben ?? ['#b01c22', '#c9252b', '#d6a23a', '#8f151c', '#e6dcc8']; for (let i = 0; i < nk; i++) { const t = 1 - sqrt(1 - (i + .5) / nk * .96), a = i * 2.39996 * 1.7 + 1.1, e = huelle(t) * (1 + r() * .06), g = (.045 + h * .0062) * (.8 + r() * .5); this.farbe(B[r() * B.length | 0], .16, .55).kugel(x + cos(a) * e, hoch(t) - g * .9 - .02, z + sin(a) * e, g, 1); }
    if (o.stern) this.spitze(x, y + h + o.stern * .7, z, o.stern);
  }
  /** grober Baum für die Ferne */
  kegelbaum(x, y, z, h, r) { for (const [a, b, q] of [[0, .46, 1], [.26, .72, .74], [.52, 1, .48]]) this.farbe(['#4d6a58', '#446250', '#3b5846'][q * 3 - 1 | 0] ?? '#446250', .95).dreh(x, y + h * a, z, [[r * q, 0], [.01, h * (b - a)]], 9); return this; }
  /** Christbaumspitze: gelber Stern mit fünf Zacken, dick, von beiden Seiten */
  spitze(x, y, z, R, farbe = '#ffd46a', ry = .4) { return this.an(x, y, z, ry, () => { this.farbe(farbe, .4, .2, 2.4); const q = (i) => { const a = PI / 2 + i * PI / 5, e = i % 2 ? R * .42 : R; return [cos(a) * e, sin(a) * e, 0]; }; for (let i = 0; i < 10; i++) { this.tri([0, 0, R * .24], q(i), q(i + 1)); this.tri([0, 0, -R * .24], q(i + 1), q(i)); } this.licht(0, 0, 0, GOLD, R * 6.5, -1, .8); }); }
  /** Herrnhuter Stern, R Spitze; innen hell, außen farbig (paar = [Grund, Spitze], wechselnd) */
  herrnhuter(x, y, z, R, o = {}) {
    const paare = o.farben ?? [['#ffe3a4', '#ffc05a']], a = R * .162, r0 = R * .39, k = o.glut ?? 2.1; this.an(x, y, z, o.ry ?? .3, () => { ZACKEN.forEach(({ d, n }, i) => {
      const [c0, c1] = paare[(n === 2 ? 1 : 0) % paare.length].map(rgb), up = abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let u = [up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]]; const l = hypot(...u); u = u.map((v) => v / l); const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], m = n === 3 ? 3 : 4, e = m === 3 ? a * 1.155 : a * 1.414, off = m === 3 ? PI / 2 : PI / 4;
      const B = Array.from({ length: m }, (_, j) => { const t = off + j / m * TAU, c = cos(t) * e, s = sin(t) * e; return [0, 1, 2].map((q) => d[q] * r0 + u[q] * c + w[q] * s); }), S = d.map((v) => v * R * (n === 3 ? .84 : n === 2 ? .93 : 1));
      for (let j = 0; j < m; j++) { const p = B[j], q = B[(j + 1) % m], N = [p[0] + q[0], p[1] + q[1], p[2] + q[2]].map((v, h) => v * .5 - d[h] * r0 * .8); this.g = [k, -1, .6, 0]; this.c = c0; const i0 = this.v(...p, ...N), i1 = this.v(...q, ...N); this.g = [k * .62, -1, .6, 0]; this.c = c1; const i2 = this.v(...S, ...N); this.I.push(i0, i1, i2); } }); });
    this.licht(x, y, z, o.schein ?? GOLD, R * (o.gross ?? 5), -1, o.k ?? .75); return this;
  }
  /** Tannengirlande zwischen zwei Punkten mit Lämpchen; gibt die Punkte zurück */
  girlande(a, b, sag, o = {}) {
    const L = hypot(b[0] - a[0], b[2] - a[2]), n = max(6, Math.round(L / .34)), r = this.r, P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [misch(a[0], b[0], t), misch(a[1], b[1], t) - sag * 4 * t * (1 - t), misch(a[2], b[2], t)]; });
    if (o.gruen !== 0) { this.farbe(['#1f4427', '#234b2b', '#1b3d24'][r() * 3 | 0], .95); const d = o.dick ?? .075; this.rohr(P, (i, k) => i === 0 || i === n ? .02 : d * ((i + k) % 2 ? 1.35 : .62) * (.85 + r() * .3), 5); } else this.farbe('#20242a', .8).rohr(P, .011, 3);
    this.kette(P, o.d ?? .3, { tief: o.gruen === 0 ? .03 : .07, ...o }); return P;
  }
  /** Kranz in der xy-Ebene (Loch in z-Richtung), R Mitte des Wulstes */
  kranz(x, y, z, R, o = {}) {
    const n = o.n ?? 18, r = this.r, d = R * (o.dick ?? .3); this.farbe('#224a2a', .95); this.rohr(Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [x + cos(a) * R, y + sin(a) * R, z]; }), (i, k) => d * ((i + k) % 2 ? 1.22 : .74) * (.9 + r() * .2), o.seg ?? 6, true);
    for (let i = 0, m = o.beeren ?? 6; i < m; i++) { const a = i / m * TAU + .4, q = R + (i % 2 ? d * .3 : -d * .3); this.farbe('#c4202a', .25, .1).netz(OKTA, x + cos(a) * q, y + sin(a) * q, z + d * .85, R * .09); if (o.licht) { const b = a + PI / m; this.farbe(GOLD, .3, 0, 3, r()).birne(x + cos(b) * R, y + sin(b) * R, z + d * .95, .02); this.licht(x + cos(b) * R, y + sin(b) * R, z + d, GOLD, .28, r(), .8); } }
    if (o.schleife !== 0) this.schleife(x, y - R * .92, z + d * .8, R * .62); return this;
  }
  /** rote Schleife, schaut nach +z */
  schleife(x, y, z, s, c = '#b8161e') { this.farbe(c, .55); for (const q of [1, -1]) { const A = [x, y, z + s * .1], B = [x + q * s * .62, y + s * .34, z + s * .16], D = [x + q * s * .66, y - s * .2, z + s * .12], E = [x + q * s * .1, y - s * .05, z + s * .06], F = [x + q * s * .42, y - s * .92, z + s * .05], H = [x + q * s * .16, y - s * .98, z + s * .05]; q > 0 ? this.tri(A, D, B).tri(E, H, F).tri(B, D, A).tri(F, H, E) : this.tri(A, B, D).tri(E, F, H).tri(D, B, A).tri(H, F, E); } return this.kugel(x, y, z + s * .1, s * .13, 0); }
  /** Lichtlinie: Schlauch in Leuchtfarbe, dazu Scheinpunkte */
  linie(P, farbe = GOLD, r = .022, o = {}) { this.farbe(farbe, .4, 0, o.glut ?? 3); this.rohr(P, r, 4, o.zu); let s = 0; const Q = o.zu ? [...P, P[0]] : P; for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], b = Q[i], l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); for (; s < l; s += o.d ?? .16) { const t = s / l; this.licht(misch(a[0], b[0], t), misch(a[1], b[1], t), misch(a[2], b[2], t), farbe, o.schein ?? .34, -1, o.k ?? .5); } s -= l; } return this; }
  /** Kerze mit Flamme; an = brennt */
  kerze(x, y, z, r, h, an = true, c = '#b3222a') { this.farbe(c, .5, 0, .12).dreh(x, y, z, [[r, 0], [r * 1.02, h - r * .2], [r * .8, h], [.001, h - r * .1]], 12); if (!an) { this.farbe('#2a2420', .9).rohr([[x, y + h - .02, z], [x + r * .05, y + h + r * .5, z]], r * .06, 3); return this; } const p = 2 + this.r(), f = r * .42; this.farbe('#ffcf6a', .4, 0, 5, p).dreh(x, y + h + r * .15, z, [[.001, 0], [f, f * 1.2], [f * .7, f * 2.6], [.001, f * 4.4]], 7); return this.licht(x, y + h + r * .8, z, '#ffb65c', r * 13, p, 1); }

  /** boden(x, z) -> Höhe für die Lichtflecken. Gibt Netze zurück, die null sein können */
  fertig(boden) {
    const F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n), out = { netz: null, punkte: null, flecken: null, dreiecke: this.I.length / 3 };
    if (this.I.length) { const g = new THREE.BufferGeometry(), n = this.P.length / 3, nor = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nor[i * 4 + k] = Math.round(this.N[i * 3 + k] * 127);
      g.setAttribute('position', F(this.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', F(this.F, 3)); g.setAttribute('aG', F(this.G, 4)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); const m = out.netz = new THREE.Mesh(g, material()); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'weihnachtsschmuck'; m.raycast = () => {}; fest(m); }
    if (this.L.length) { const n = this.L.length / 8, p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p.set(this.L.slice(i * 8, i * 8 + 3), i * 3); c.set(this.L.slice(i * 8 + 3, i * 8 + 6), i * 3); s.set(this.L.slice(i * 8 + 6, i * 8 + 8), i * 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 2)); g.computeBoundingSphere(); const m = out.punkte = new THREE.Points(g, punktMaterial()); m.renderOrder = 21; m.matrixAutoUpdate = false; m.name = 'weihnachtslichter'; m.raycast = () => {}; }
    if (this.K.length && boden) { const Q = 7, P = [], c = [], q = [], ix = []; for (const [x, z, r, a, b, d] of this.K) { const o = P.length / 3; for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const u = i / (Q - 1) * 2 - 1, v = j / (Q - 1) * 2 - 1, X = x + u * r, Z = z + v * r; P.push(X, boden(X, Z) + .05, Z); c.push(a, b, d); q.push(u, v); if (i < Q - 1 && j < Q - 1) { const e = o + j * Q + i; ix.push(e, e + Q, e + 1, e + 1, e + Q, e + Q + 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', F(P, 3)); g.setAttribute('color', F(c, 3)); g.setAttribute('aQ', F(q, 2)); g.setIndex(ix); g.computeBoundingSphere(); const m = out.flecken = new THREE.Mesh(g, fleckMaterial()); m.renderOrder = 3; m.matrixAutoUpdate = false; m.name = 'weihnachtsflecken'; m.raycast = () => {}; }
    return out;
  }
}
export { TAU, misch };

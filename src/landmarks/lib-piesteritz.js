// Baukasten für Piesteritz, Stickstoffwerk und Hafen: sammelt Geometrie nach Stoff (ein Zeichenaufruf je Stoff), backt das Nachtlicht der
// Strahler in die Ecken, dazu Lichterketten (eine Instanzgruppe), Dampf und Laufstege mit Geländern.
import * as THREE from 'three';
import { mat } from '../gfx/materials.js';
import { GLSL_WELT, W, U } from '../gfx/welt.js';

const colors = new Map(), tmp = new THREE.Color();
/** Farbe '#rrggbb' -> [r,g,b] linear */
export function rgb(c) { if (Array.isArray(c)) return c; let q = colors.get(c); if (!q) { tmp.set(c); colors.set(c, q = [tmp.r, tmp.g, tmp.b]); } return q; }
export function zufall(seed = 1) { let s = seed * 7919 + 13; return () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 12, 0x297a2d39); t ^= t >>> 15; return (t >>> 0) / 4294967296; }; }
const TAU = Math.PI * 2, V = (a) => a;

// --- Nacht: gemeinsame Uniform, vor jedem Zeichnen vom Himmel geholt ---
export const NACHT = { value: 0 };
let ctx0 = null; const holeNacht = () => { if (ctx0) NACHT.value = ctx0.sky?.night ?? 0; };

/** Material um das Eckenattribut `glut` (Strahlerlicht bei Nacht) erweitern */
function mitGlut(m, key) {
  const c = m.clone(), alt = m.onBeforeCompile; c.vertexColors = true;
  c.onBeforeCompile = function (s, r) {
    alt.call(c, s, r); s.uniforms.uNacht = NACHT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 glut; varying vec3 vGlut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlut = glut.rgb;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNacht; varying vec3 vGlut;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlut * vGlut * uNacht * 2.6;');
  };
  c.customProgramCacheKey = () => 'glut-' + key; return c;
}

// --- Gitterblatt: Geländer, Zaun, Fachwerk, Leiter, Rost, Spalier. Zeile -> [Meter je Wiederholung, Höhe in m] ---
const ZEILEN = { rail: [4, 1.1], zaun: [4, 2.4], fachwerk: [4, 2.4], leiter: [4, .8], rost: [2, 2], spalier: [4, 2.2], netz: [2, 2], ranke: [4, 2.2] };
const NAMEN = Object.keys(ZEILEN), ZH = 1 / NAMEN.length; let blatt = null;
function gitterblatt() {
  if (blatt) return blatt; const Wd = 1024, H = 128, k = document.createElement('canvas'); k.width = Wd; k.height = H * NAMEN.length; const g = k.getContext('2d');
  const rand = zufall(4);
  NAMEN.forEach((n, i) => {
    const [w, h] = ZEILEN[n], sx = Wd / w, sy = (H - 8) / h; g.save(); g.beginPath(); g.rect(0, i * H, Wd, H); g.clip(); g.translate(0, i * H + 4); g.fillStyle = g.strokeStyle = '#fff';
    const R = (x, y, a, b) => g.fillRect(x * sx, (h - y - b) * sy, a * sx, b * sy);
    if (n === 'rail') { R(0, 1.03, w, .07); R(0, .5, w, .045); R(0, 0, w, .13); for (let x = 0; x < w; x += 2) R(x, 0, .06, 1.1); }
    else if (n === 'zaun') { for (let x = 0; x < w; x += .125) R(x, 0, .024, 2.3); for (let y = .1; y < 2.3; y += .4) R(0, y, w, .045); for (let x = 0; x < w; x += 2) R(x, 0, .1, 2.4); }
    else if (n === 'fachwerk') { R(0, 2.24, w, .16); R(0, 0, w, .16); g.lineWidth = .11 * sx; for (let x = 0; x < w; x += 2) { R(x - .06, 0, .13, 2.4); g.beginPath(); g.moveTo(x * sx, h * sy); g.lineTo((x + 1) * sx, 0); g.lineTo((x + 2) * sx, h * sy); g.stroke(); } }
    else if (n === 'leiter') { R(0, .1, w, .05); R(0, .62, w, .05); for (let x = 0; x < w; x += .25) R(x, .1, .045, .56); for (let x = 0; x < w; x += 1) R(x, 0, .06, .8); R(0, 0, w, .03); R(0, .77, w, .03); }
    else if (n === 'rost') { g.globalAlpha = .82; R(0, 0, w, h); g.globalAlpha = 1; for (let x = 0; x < w; x += .1) R(x, 0, .03, h); for (let y = 0; y < h; y += .25) R(0, y, w, .05); }
    else if (n === 'spalier') { for (let x = .05; x < w; x += .25) R(x, 0, .035, 2.15); for (const y of [.12, .75, 1.4, 2.02]) R(0, y, w, .045); }
    else if (n === 'netz') { g.lineWidth = 2; for (let a = -h; a < w; a += .125) { g.beginPath(); g.moveTo(a * sx, 0); g.lineTo((a + h) * sx, h * sy); g.moveTo((a + h) * sx, 0); g.lineTo(a * sx, h * sy); g.stroke(); } }
    else { for (let q = 0; q < 900; q++) { const x = rand() * w, p = Math.abs(((x / 1.0) % 1) - .5) * 2, y = rand() * h * (1 - p * .55); g.fillStyle = `rgba(${200 + rand() * 55},255,${190 + rand() * 40},1)`; g.beginPath(); g.ellipse(x * sx, (h - y) * sy, 5 + rand() * 9, 3 + rand() * 4, rand() * 3, 0, TAU); g.fill(); } }
    g.restore();
  });
  const t = new THREE.CanvasTexture(k); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return blatt = t;
}

const stoffe = new Map();
/** Stoffe des Baukastens (alle mit Eckenfarbe und Nachtglut) */
export function stoff(n) {
  if (stoffe.has(n)) return stoffe.get(n); const w = { color: '#ffffff' }; let m;
  if (n === 'stahl') m = mitGlut(mat('metal', { ...w, metalness: .12, roughness: .55 }), n);
  else if (n === 'blech') m = mitGlut(mat('metal', { ...w, metalness: .55, roughness: .42 }), n);
  else if (n === 'beton') m = mitGlut(mat('concrete', w), n);
  else if (n === 'putz') m = mitGlut(mat('plaster', w), n);
  else if (n === 'ziegel') m = mitGlut(mat('brick', { ...w, joint: '#b9ab98' }), n);
  else if (n === 'dach') m = mitGlut(mat('rooftile', w), n);
  else if (n === 'holz') m = mitGlut(mat('wood', w), n);
  else if (n === 'pflaster') m = mitGlut(mat('cobble', w), n);
  else if (n === 'laub') m = mitGlut(mat('leaf', w), n);
  else if (n === 'glas') m = mat('darkglass', { lit: .55, color: '#2b3a44' });
  else if (n === 'gitter') m = mitGlut(new THREE.MeshStandardMaterial({ map: gitterblatt(), transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .7, metalness: .1, alphaTest: .03 }), n);
  else throw new Error('Stoff ' + n);
  m.name = 'bau-' + n; stoffe.set(n, m); return m;
}

/** Sammler. Koordinaten immer in Weltmetern, intern relativ zu (ox, oz). lod 1 = Fern-Fassung (alles in einem Stoff, Kleinkram fehlt). */
export class Bau {
  constructor(ctx, ox, oz, lod = 0) { ctx0 = ctx; this.ctx = ctx; this.world = ctx.world; this.ox = ox; this.oz = oz; this.lod = lod; this.gr = new Map(); this.lampen = []; this.lichter = []; this.puffs = []; this.koerper = []; this.f = [1, 1, 1]; this.g = null; this.eigen = 0; this.m('stahl', '#ffffff'); }
  /** Stoff und Farbe wählen */
  m(key, farbe, eigen = 0) { if (this.lod) key = 'stahl'; this.g = this.gr.get(key); if (!this.g) this.gr.set(key, this.g = { p: [], n: [], c: [], u: [], e: [], i: [], uv: key === 'gitter' }); if (farbe) this.f = rgb(farbe); this.eigen = eigen; return this; }
  v(x, y, z, a, b, c, u = 0, w = 0) { const g = this.g, f = this.f; g.p.push(x - this.ox, y, z - this.oz); g.n.push(a, b, c); g.c.push(f[0], f[1], f[2]); g.e.push(this.eigen); if (g.uv) g.u.push(u, w); return g.p.length / 3 - 1; }
  /** Viereck, von vorn gegen den Uhrzeigersinn, Punkte [x,y,z] */
  quad(a, b, c, d, uv) {
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2]; let gx = ey * fz - ez * fy, gy = ez * fx - ex * fz, gz = ex * fy - ey * fx, l = Math.hypot(gx, gy, gz);
    if (l < 1e-9) { const hx = d[0] - a[0], hy = d[1] - a[1], hz = d[2] - a[2]; gx = fy * hz - fz * hy; gy = fz * hx - fx * hz; gz = fx * hy - fy * hx; l = Math.hypot(gx, gy, gz) || 1; } gx /= l; gy /= l; gz /= l;
    const i = this.v(a[0], a[1], a[2], gx, gy, gz, uv?.[0], uv?.[1]); this.v(b[0], b[1], b[2], gx, gy, gz, uv?.[2], uv?.[3]); this.v(c[0], c[1], c[2], gx, gy, gz, uv?.[4], uv?.[5]); this.v(d[0], d[1], d[2], gx, gy, gz, uv?.[6], uv?.[7]); this.g.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  tri(a, b, c) { this.quad(a, b, c, c); this.g.i.length -= 3; }
  /** beliebiges ebenes Vieleck (konvex), gegen den Uhrzeigersinn */
  poly(P) { for (let i = 1; i + 1 < P.length; i++) this.tri(P[0], P[i], P[i + 1]); }
  /** Kasten: Mitte (x,z), Unterkante y, Maße w (längs), h, d (quer), Drehung wie rotation.y; o: {boden, oben:false, nur:'...'} */
  box(x, y, z, w, h, d, rot = 0, o) {
    const s = Math.sin(rot), k = Math.cos(rot), P = (u, v) => [x + u * k + v * s, z - u * s + v * k], a = w / 2, b = d / 2, c = [P(-a, b), P(a, b), P(a, -b), P(-a, -b)], y1 = y + h;
    for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; this.quad([p[0], y, p[1]], [q[0], y, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]); }
    if (o?.oben !== false) this.quad([c[0][0], y1, c[0][1]], [c[1][0], y1, c[1][1]], [c[2][0], y1, c[2][1]], [c[3][0], y1, c[3][1]]);
    if (o?.boden) this.quad([c[3][0], y, c[3][1]], [c[2][0], y, c[2][1]], [c[1][0], y, c[1][1]], [c[0][0], y, c[0][1]]);
  }
  /** Balken von a nach b mit Querschnitt w x h (ohne Stirnflächen) */
  beam(a, b, w = .25, h = w, stirn = false) {
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    let sx, sy = 0, sz; if (Math.abs(dy) > .98) { sx = 1; sz = 0; } else { const q = Math.hypot(dx, dz); sx = -dz / q; sz = dx / q; } // Seite
    const ux = dy * sz - dz * sy, uy = dz * sx - dx * sz, uz = dx * sy - dy * sx, W2 = w / 2, H2 = h / 2, P = (p, s, t) => [p[0] + sx * s + ux * t, p[1] + sy * s + uy * t, p[2] + sz * s + uz * t];
    const R = [[-W2, -H2], [W2, -H2], [W2, H2], [-W2, H2]]; for (let i = 0; i < 4; i++) { const [s, t] = R[i], [S, T] = R[(i + 1) % 4]; this.quad(P(a, S, T), P(a, s, t), P(b, s, t), P(b, S, T)); }
    if (stirn) { this.quad(...R.map(([s, t]) => P(a, s, t))); this.quad(...R.slice().reverse().map(([s, t]) => P(b, s, t))); }
  }
  /** Drehkörper um die Senkrechte bei (x,z): Profil [[r,y],...] von unten nach oben; weich gerundet entlang des Umfangs, seg Seiten */
  lathe(x, z, P, seg = 16, o = {}) {
    if (this.lod) seg = Math.max(6, Math.round(seg * .5)); const a0 = o.von ?? 0, a1 = o.bis ?? TAU, w = a1 - a0;
    for (let k = 0; k + 1 < P.length; k++) {
      const [r0, y0] = P[k], [r1, y1] = P[k + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1; if (l < 1e-6) continue;
      let n0r = (y1 - y0) / l, n0y = (r0 - r1) / l, n1r = n0r, n1y = n0y;
      if (o.weich) { if (k) { const [a, b] = P[k - 1], q = Math.hypot(r0 - a, y0 - b) || 1; n0r += (y0 - b) / q; n0y += (a - r0) / q; const m = Math.hypot(n0r, n0y) || 1; n0r /= m; n0y /= m; } if (k + 2 < P.length) { const [a, b] = P[k + 2], q = Math.hypot(a - r1, b - y1) || 1; n1r += (b - y1) / q; n1y += (r1 - a) / q; const m = Math.hypot(n1r, n1y) || 1; n1r /= m; n1y /= m; } }
      const s = o.innen ? -1 : 1; let i0; for (let j = 0; j <= seg; j++) { const a = a0 + w * j / seg, c = Math.cos(a), q = -Math.sin(a), i = this.v(x + c * r0, y0, z + q * r0, c * n0r * s, n0y * s, q * n0r * s); this.v(x + c * r1, y1, z + q * r1, c * n1r * s, n1y * s, q * n1r * s); if (j) { if (o.innen) this.g.i.push(i0, i0 + 1, i + 1, i0, i + 1, i); else this.g.i.push(i0, i, i + 1, i0, i + 1, i0 + 1); } i0 = i; }
    }
  }
  /** Rohr/Zylinder zwischen zwei Punkten */
  rohr(a, b, r, seg = 6, deckel = false) {
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let sx, sy = 0, sz; if (Math.abs(dy) > .98) { sx = 1; sz = 0; } else { const q = Math.hypot(dx, dz); sx = -dz / q; sz = dx / q; } const ux = dy * sz - dz * sy, uy = dz * sx - dx * sz, uz = dx * sy - dy * sx;
    const n = this.lod ? 4 : seg, st = Math.max(1, Math.min(12, Math.round(l / 30))); let p0;
    for (let k = 0; k <= st; k++) { const t = l * k / st, m = this.g.p.length / 3; for (let j = 0; j <= n; j++) { const q = TAU * j / n, c = Math.cos(q), s = Math.sin(q), X = sx * c + ux * s, Y = sy * c + uy * s, Z = sz * c + uz * s; this.v(a[0] + dx * t + X * r, a[1] + dy * t + Y * r, a[2] + dz * t + Z * r, X, Y, Z); } if (k) for (let j = 0; j < n; j++) this.g.i.push(p0 + j, m + j, m + j + 1, p0 + j, m + j + 1, p0 + j + 1); p0 = m; }
    if (deckel) for (const [p, d] of [[a, -1], [b, 1]]) { const m = this.v(p[0], p[1], p[2], dx * d, dy * d, dz * d); for (let j = 0; j <= n; j++) { const q = TAU * j / n, c = Math.cos(q) * r, s = Math.sin(q) * r; this.v(p[0] + sx * c + ux * s, p[1] + sy * c + uy * s, p[2] + sz * c + uz * s, dx * d, dy * d, dz * d); if (j) d > 0 ? this.g.i.push(m, m + j, m + j + 1) : this.g.i.push(m, m + j + 1, m + j); } }
  }
  /** liegender Kessel mit gewölbten Böden */
  kessel(a, b, r, seg = 12) { this.rohr(a, b, r, seg); const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1, k = r * .45 / l; for (const [p, s] of [[a, -1], [b, 1]]) this._kegel(p, [p[0] + dx * k * s, p[1] + dy * k * s, p[2] + dz * k * s], r, r * .5, seg, true); }
  _kegel(a, b, r0, r1, seg, zu) {
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let sx, sy = 0, sz; if (Math.abs(dy) > .98) { sx = 1; sz = 0; } else { const q = Math.hypot(dx, dz); sx = -dz / q; sz = dx / q; } const ux = dy * sz - dz * sy, uy = dz * sx - dx * sz, uz = dx * sy - dy * sx, n = this.lod ? 5 : seg, m = this.g.p.length / 3, k = (r0 - r1) / l;
    for (let j = 0; j <= n; j++) { const q = TAU * j / n, c = Math.cos(q), s = Math.sin(q), X = sx * c + ux * s, Y = sy * c + uy * s, Z = sz * c + uz * s, L = Math.hypot(1, k); this.v(a[0] + X * r0, a[1] + Y * r0, a[2] + Z * r0, (X + dx * k) / L, (Y + dy * k) / L, (Z + dz * k) / L); this.v(b[0] + X * r1, b[1] + Y * r1, b[2] + Z * r1, (X + dx * k) / L, (Y + dy * k) / L, (Z + dz * k) / L); if (j) { const i = m + j * 2 - 2; this.g.i.push(i, i + 1, i + 3, i, i + 3, i + 2); } }
    if (zu) { const c = this.v(b[0], b[1], b[2], dx, dy, dz); for (let j = 0; j < n; j++) this.g.i.push(c, m + j * 2 + 1, m + j * 2 + 3); }
  }
  kegel(a, b, r0, r1, seg = 12, zu = false) { this._kegel(a, b, r0, r1, seg, zu); }
  kugel(x, y, z, r, seg = 20) { const P = [], n = this.lod ? 5 : Math.max(5, seg >> 1); for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n; P.push([Math.max(.001, Math.cos(a) * r), y + Math.sin(a) * r]); } this.lathe(x, z, P, seg, { weich: true }); }
  /** Prisma über Grundriss pts [x,z,...] (gegen den Uhrzeigersinn von oben, Norden oben) */
  prisma(pts, y0, y1, o = {}) {
    const n = pts.length / 2; let A = 0; for (let i = 0, j = n - 1; i < n; j = i++) A += pts[j * 2] * pts[i * 2 + 1] - pts[i * 2] * pts[j * 2 + 1]; const Q = []; for (let i = 0; i < n; i++) { const k = A > 0 ? n - 1 - i : i; Q.push([pts[k * 2], pts[k * 2 + 1]]); } // jetzt: Umlauf so, dass Aussenwände nach aussen zeigen
    if (!o.ohneWand) for (let i = 0; i < n; i++) { const p = Q[i], q = Q[(i + 1) % n]; this.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]); }
    if (o.oben !== false) { const V2 = Q.map((p) => new THREE.Vector2(p[0], -p[1])), T = THREE.ShapeUtils.triangulateShape(V2, []); const m = this.g.p.length / 3; for (const p of Q) this.v(p[0], y1, p[1], 0, 1, 0); for (const t of T) this.g.i.push(m + t[0], m + t[1], m + t[2]); if (o.boden) { const b = this.g.p.length / 3; for (const p of Q) this.v(p[0], y0, p[1], 0, -1, 0); for (const t of T) this.g.i.push(b + t[0], b + t[2], b + t[1]); } }
  }
  /** Gitterstreifen (Zeile des Blatts) senkrecht zwischen a und b [x,y,z]; h Höhe */
  strip(zeile, a, b, h = ZEILEN[zeile][1], farbe = '#ffffff') {
    if (this.lod) return; const alt = this.g, f = this.f; this.m('gitter', farbe); const k = NAMEN.indexOf(zeile), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.ceil(l / 24)), v0 = 1 - (k + 1) * ZH + ZH * .035, v1 = 1 - k * ZH - ZH * .035, w = ZEILEN[zeile][0] * (h / ZEILEN[zeile][1] > 1.8 ? h / ZEILEN[zeile][1] : 1);
    for (let i = 0; i < n; i++) { const s = i / n, t = (i + 1) / n, P = (q, y) => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q + y, a[2] + (b[2] - a[2]) * q]; this.quad(P(s, 0), P(t, 0), P(t, h), P(s, h), [s * l / w, v0, t * l / w, v0, t * l / w, v1, s * l / w, v1]); }
    this.g = alt; this.f = f;
  }
  /** senkrechte Leiter mit Rückenschutz, Breite quer zu (nx,nz) */
  leiter(x, z, y0, y1, nx, nz, farbe = '#d8b23a') { if (this.lod) return; const alt = this.g, f = this.f; this.m('gitter', farbe); const k = NAMEN.indexOf('leiter'), v0 = 1 - (k + 1) * ZH + ZH * .035, v1 = 1 - k * ZH - ZH * .035, h = y1 - y0, n = Math.max(1, Math.round(h / 24)), a = .4; for (let i = 0; i < n; i++) { const s = y0 + h * i / n, t = y0 + h * (i + 1) / n; this.quad([x + nz * a, s, z - nx * a], [x - nz * a, s, z + nx * a], [x - nz * a, t, z + nx * a], [x + nz * a, t, z - nx * a], [s / 4, v0, s / 4, v1, t / 4, v1, t / 4, v0]); } this.g = alt; this.f = f; }
  /** Bodenrost als Fläche */
  rost(x, y, z, w, d, rot = 0, farbe = '#8d9499') { if (this.lod) return this.box(x, y - .1, z, w, .1, d, rot); this.box(x, y - .12, z, w, .12, d, rot, { boden: true }); }
  /** Umlaufendes Geländer um ein Rechteck; ohne: Seitenliste (0 Süd, 1 Ost, 2 Nord, 3 West) */
  umrandung(x, y, z, w, d, rot = 0, ohne = [], farbe = '#e2b93b') { const s = Math.sin(rot), k = Math.cos(rot), P = (u, v) => [x + u * k + v * s, y, z - u * s + v * k], a = w / 2, b = d / 2, c = [P(-a, b), P(a, b), P(a, -b), P(-a, -b)]; for (let i = 0; i < 4; i++) if (!ohne.includes(i)) this.strip('rail', c[i], c[(i + 1) % 4], 1.1, farbe); }

  // --- Licht und Dampf ---
  /** sichtbares Lämpchen. s Durchmesser des Scheins (m), blink: Takt in s (0 = Dauerlicht) */
  licht(x, y, z, farbe = '#ffc578', s = 1.1, blink = 0) { this.lichter.push(x, y, z, s, ...rgb(farbe), blink); }
  /** Strahler: hellt bei Nacht die Ecken in der Umgebung auf */
  flut(x, y, z, kraft = 1, r = 26, farbe = '#ffb866') { this.lampen.push([x, y, z, kraft, r, ...rgb(farbe)]); }
  /** Lampe mit beidem */
  lampe(x, y, z, farbe = '#ffc578', s = 1.2, kraft = .5, r = 16) { this.licht(x, y, z, farbe, s); this.flut(x, y, z, kraft, r, farbe); }
  /** Dampffahne: n Wolken aus (x,y,z), Höhe h, Größe s0 -> s1 */
  dampf(x, y, z, { n = 8, h = 30, s0 = 3, s1 = 16, v = .06, a = .5, w = 1 } = {}) { for (let i = 0; i < n; i++) this.puffs.push(x, y, z, h, s0, s1, i / n + (x * .13 % 1), v, a, w); }

  // --- Begehbares ---
  k(c) { if (!this.lod) this.koerper.push(c); return c; }
  /** Fester Kasten (gedreht) */
  kKasten(x, z, w, d, rot, y0, y1, o) { return this.k({ type: 'box', x, z, w, d, rot, y0, y1, kind: 'landmark', ...o }); }
  /** Rampe: Rechteck von a nach b [x,y,z], Breite w */
  kRampe(a, b, w, o) { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, h = w / 2; return this.k({ type: 'poly', pts: [a[0] - uz * h, a[2] + ux * h, b[0] - uz * h, b[2] + ux * h, b[0] + uz * h, b[2] - ux * h, a[0] + uz * h, a[2] - ux * h], y0: Math.min(a[1], b[1]) - .15, y1: Math.max(a[1], b[1]), top: (x, z) => a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[2]) * uz) / l)), walkable: true, kind: 'steg', ...o }); }
  /** Geländerkörper von a nach b (y = Bodenhöhe) */
  kRail(a, b, h = 1.02) { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz); if (l < .1) return; const n = Math.abs(b[1] - a[1]) > .7 ? 2 : 1; for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = a[1] + (b[1] - a[1]) * i / n, Y = a[1] + (b[1] - a[1]) * (i + 1) / n; this.k({ type: 'box', x: a[0] + dx * t, z: a[2] + dz * t, w: l / n, d: .06, rot: -Math.atan2(dz, dx), y0: Math.min(y, Y) - .05, y1: Math.max(y, Y) + h, kind: 'rail' }); } }

  /** Netze anlegen, Nachtlicht einbacken, Körper anmelden. -> THREE.Group */
  fertig(name, o = {}) {
    const G = new THREE.Group(); G.name = name; const zell = 32, grid = new Map(); G.position.set(this.ox, 0, this.oz);
    for (const L of o.lampen ?? this.lampen) { const r = L[4], X = L[0] - this.ox, Z = L[2] - this.oz; for (let i = Math.floor((X - r) / zell); i <= Math.floor((X + r) / zell); i++) for (let j = Math.floor((Z - r) / zell); j <= Math.floor((Z + r) / zell); j++) { const k = i * 4096 + j; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(L); } }
    this.dreiecke = 0;
    for (const [key, g] of this.gr) {
      if (!g.i.length) continue; const n = g.p.length / 3, geo = new THREE.BufferGeometry(), e = new Uint8Array(n * 4);
      if (key !== 'glas') for (let i = 0; i < n; i++) {
        const x = g.p[i * 3], y = g.p[i * 3 + 1], z = g.p[i * 3 + 2], nx = g.n[i * 3], ny = g.n[i * 3 + 1], nz = g.n[i * 3 + 2]; let r = g.e[i], q = r, b = r;
        for (const L of grid.get(Math.floor(x / zell) * 4096 + Math.floor(z / zell)) ?? []) { const dx = L[0] - this.ox - x, dy = L[1] - y, dz = L[2] - this.oz - z, d = Math.hypot(dx, dy, dz); if (d > L[4]) continue; const w = Math.max(0, (dx * nx + dy * ny + dz * nz) / (d + .3)) * .75 + .25, f = 1 - d / L[4], k = L[3] * w * f * f; r += L[5] * k; q += L[6] * k; b += L[7] * k; }
        e[i * 4] = Math.min(255, Math.sqrt(r) * 180); e[i * 4 + 1] = Math.min(255, Math.sqrt(q) * 180); e[i * 4 + 2] = Math.min(255, Math.sqrt(b) * 180);
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(g.n, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127)), 3, true)); if (key !== 'glas') { geo.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(g.c, (v) => Math.round(Math.min(1, v) * 255)), 3, true)); geo.setAttribute('glut', new THREE.BufferAttribute(e, 4, true)); } if (g.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2));
      geo.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(g.i, 1) : new THREE.Uint16BufferAttribute(g.i, 1)); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, stoff(key)); m.name = name + ':' + key; m.castShadow = key !== 'gitter' && key !== 'glas' && !this.lod; m.receiveShadow = true; if (key === 'gitter') { m.renderOrder = 2; m.userData.noShadow = true; } if (key === 'glas') m.castShadow = false;
      m.onBeforeRender = holeNacht; m.matrixAutoUpdate = false; G.add(m); this.dreiecke += g.i.length / 3;
    }
    this.gr.clear(); this.m('stahl', '#ffffff'); return G;
  }
}

// --- Lichterkette: ein InstancedMesh, Quads zur Kamera, nie kleiner als ~2 Pixel (deshalb funkelt das Werk bis über die Elbe) ---
let lichtMat = null; const vp = new THREE.Vector2();
export function lichterMesh(L, ox, oz, name = 'lichter') {
  const n = L.length / 8; if (!n) return null; const g = new THREE.PlaneGeometry(2, 2), a = new Float32Array(n * 4), b = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { a.set([L[i * 8] - ox, L[i * 8 + 1], L[i * 8 + 2] - oz, L[i * 8 + 3]], i * 4); b.set([L[i * 8 + 4], L[i * 8 + 5], L[i * 8 + 6], L[i * 8 + 7]], i * 4); }
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4));
  if (!lichtMat) lichtMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNacht: NACHT, uZeit: { value: 0 }, uPx: { value: new THREE.Vector2(1280, 720) }, welt: { value: W } },
    vertexShader: /* glsl */`
      attribute vec4 iA, iB; uniform float uNacht, uZeit; uniform vec2 uPx; varying vec2 vQ; varying vec3 vF; varying vec3 vR;
      void main() {
        vQ = position.xy; vec4 w = modelMatrix * vec4( iA.xyz, 1. ), mv = viewMatrix * w; float d = max( - mv.z, .1 ), f = projectionMatrix[ 1 ][ 1 ] * uPx.y * .5;
        float h = fract( iA.x * 12.9898 + iA.z * 78.233 + iA.y * 3.1 ), px = iA.w * f / d, m = max( px, 2.1 );
        float an = smoothstep( .12 + .3 * h, .3 + .3 * h, uNacht ); if ( iB.w > 0. ) an = max( an, .25 ) * smoothstep( .35, .5, abs( fract( uZeit / iB.w + h * .2 ) - .5 ) * 1.6 ); else an *= .86 + .14 * sin( uZeit * ( 2. + 5. * h ) + h * 40. ) * step( .7, h );
        float k = clamp( px / 2.1, .0, 1. ); vF = iB.rgb * an * ( iB.w > 0. ? 2.6 : 1.7 ) * mix( .34, 1., k ); vR = w.xyz - cameraPosition;
        mv.z += min( .9, d * .2 ); vec4 p = projectionMatrix * mv; p.xy += position.xy * m / uPx * 2. * p.w; if ( an < .004 ) p = vec4( 2., 2., 2., 1. ); gl_Position = p;
      }`,
    fragmentShader: GLSL_WELT + /* glsl */`
      varying vec2 vQ; varying vec3 vF; varying vec3 vR;
      void main() { float r = length( vQ ); if ( r > 1. ) discard; float a = exp( - r * r * 22. ) * 1.8 + pow( 1. - r, 2.6 ) * .34; vec3 c = vF * a; float T = clamp( weltNebel( vec3( 1. ), vR, cameraPosition ).g - weltNebel( vec3( 0. ), vR, cameraPosition ).g, 0., 1. ); gl_FragColor = vec4( c * T, 1. );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  g.boundingSphere = new THREE.Sphere(); const bx = new THREE.Box3(); for (let i = 0; i < n; i++) bx.expandByPoint(new THREE.Vector3(a[i * 4], a[i * 4 + 1], a[i * 4 + 2])); bx.getBoundingSphere(g.boundingSphere); g.boundingSphere.radius += 4;
  const m = new THREE.InstancedMesh(g, lichtMat, n); m.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), 16, false, n); m.boundingSphere = g.boundingSphere; m.name = name; m.position.set(ox, 0, oz); m.renderOrder = 6; m.userData.noShadow = true; m.userData.far = false; m.raycast = () => {};
  m.onBeforeRender = (r) => { holeNacht(); const t = r.getRenderTarget(); if (t) lichtMat.uniforms.uPx.value.set(t.width, t.height); else lichtMat.uniforms.uPx.value.copy(r.getDrawingBufferSize(vp)); lichtMat.uniforms.uZeit.value = (ctx0?.time.now ?? 0) % 3600; lichtMat.uniformsNeedUpdate = true; };
  return m;
}

// --- Dampf: weiche Wolken, ganz auf der Grafikkarte bewegt ---
let dampfMat = null;
export function dampfMesh(P, ox, oz, name = 'dampf') {
  const n = P.length / 10; if (!n) return null; const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n; const a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 2), bx = new THREE.Box3();
  for (let i = 0; i < n; i++) { const k = i * 10; a.set([P[k] - ox, P[k + 1], P[k + 2] - oz, P[k + 3]], i * 4); b.set([P[k + 4], P[k + 5], P[k + 6], P[k + 7]], i * 4); c.set([P[k + 8], P[k + 9]], i * 2); bx.expandByPoint(new THREE.Vector3(P[k] - ox, P[k + 1], P[k + 2] - oz)); bx.expandByPoint(new THREE.Vector3(P[k] - ox, P[k + 1] + P[k + 3], P[k + 2] - oz)); }
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(c, 2)); g.boundingSphere = bx.expandByScalar(60).getBoundingSphere(new THREE.Sphere());
  if (!dampfMat) dampfMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uNacht: NACHT, uZeit: { value: 0 }, uSonne: U.sunColor, uDir: U.sunDir, welt: { value: W } },
    vertexShader: /* glsl */`
      attribute vec4 iA, iB; attribute vec2 iC; uniform float uZeit; uniform vec4 welt[ 8 ]; varying vec2 vQ; varying float vA, vT, vP; varying vec3 vR;
      void main() {
        float t = fract( uZeit * iB.w + iB.z ), r = iB.z * 6.28 + floor( uZeit * iB.w + iB.z ) * 2.4, s = mix( iB.x, iB.y, pow( t, .8 ) ); vec2 wd = welt[ 7 ].zw; float wl = length( wd ); wd = wl > .05 ? wd / max( wl, 1. ) : vec2( .8, -.35 );
        vec3 p = iA.xyz + vec3( 0., iA.w * pow( t, .75 ), 0. ) + vec3( wd.x, 0., wd.y ) * t * t * iA.w * 1.1 * iC.y + vec3( sin( r ), 0., cos( r ) ) * t * iB.y * .22;
        vec4 mv = modelViewMatrix * vec4( p, 1. ); float c = cos( r + t * .7 ), q = sin( r + t * .7 ); vQ = position.xy; mv.xy += mat2( c, q, - q, c ) * position.xy * s; vA = iC.x * smoothstep( 0., .1, t ) * pow( 1. - t, 1.35 ); vT = t; vP = r; vR = ( modelMatrix * vec4( p, 1. ) ).xyz - cameraPosition; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: GLSL_WELT + /* glsl */`
      uniform float uNacht, uZeit; uniform vec3 uSonne; varying vec2 vQ; varying float vA, vT, vP; varying vec3 vR;
      void main() { float r = length( vQ ), n = weltRausch( vQ * 2.1 + vP * 3. ) * .65 + weltRausch( vQ * 4.7 - vP + vT * 2. ) * .35, a = smoothstep( 1., .15, r + ( n - .5 ) * .75 ) * vA; if ( a < .004 ) discard;
        vec3 tag = vec3( .9, .92, .95 ) * ( .72 + .32 * n - .14 * vQ.y * 0. ), nacht = mix( vec3( .17, .115, .062 ), vec3( .03, .034, .045 ), smoothstep( 0., .6, vT ) ) * ( .7 + .6 * n ); vec3 c = mix( tag, nacht, smoothstep( .1, .85, uNacht ) );
        gl_FragColor = vec4( weltNebel( c, vR, cameraPosition ), a );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(g, dampfMat); m.name = name; m.position.set(ox, 0, oz); m.renderOrder = 4; m.userData.noShadow = true; m.userData.far = false; m.raycast = () => {}; m.onBeforeRender = () => { holeNacht(); dampfMat.uniforms.uZeit.value = (ctx0?.time.now ?? 0) % 3600; dampfMat.uniformsNeedUpdate = true; }; return m;
}

/** Schild als eigene Fläche mit Schrift, leuchtet nachts. zeichnen(g, w, h) malt auf die Leinwand. b,h in m; steht bei (x,y,z) mittig, blickt nach -z gedreht um rot */
export function schild(x, y, z, b, h, rot, zeichnen, { px = 512, leucht = .8, tag = .0, doppelt = false, klar = false } = {}) {
  const k = document.createElement('canvas'); k.width = px; k.height = Math.max(32, Math.round(px * h / b)); const g = k.getContext('2d'); zeichnen(g, k.width, k.height); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: tag, roughness: .7, side: doppelt ? THREE.DoubleSide : THREE.FrontSide, transparent: klar, depthWrite: !klar }), q = new THREE.Mesh(new THREE.PlaneGeometry(b, h), m); q.position.set(x, y, z); q.rotation.y = rot + Math.PI; q.userData.noShadow = true; q.onBeforeRender = () => { m.emissiveIntensity = tag + leucht * (ctx0?.sky?.night ?? 0); }; return q;
}
export function schrift(g, text, x, y, gr, farbe = '#fff', o = {}) { g.fillStyle = farbe; g.font = `${o.fett ?? 'bold'} ${gr}px ${o.art ?? '"Helvetica Neue", Arial, sans-serif'}`; g.textAlign = o.aus ?? 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y, o.max); }

/** Alltagsgebäude ausblenden, wo dieses Modell sie ersetzt. test(b) entscheidet. ohneKoerper: auch Kollision entfernen */
export async function verstecke(ctx, x0, z0, x1, z1, test, ohneKoerper = () => false) {
  const { world } = ctx, out = [], P = []; for (let i = Math.floor((x0 + 5120) / 512); i <= Math.floor((x1 + 5120) / 512); i++) for (let j = Math.floor((z0 + 4096) / 512); j <= Math.floor((z1 + 4096) / 512); j++) P.push(world.tileBuildings(i, j));
  for (const l of await Promise.all(P)) for (const b of l) { let cx = 0, cz = 0; const n = b.pts.length / 2; for (let i = 0; i < b.pts.length; i += 2) { cx += b.pts[i] / n; cz += b.pts[i + 1] / n; } if (cx < x0 || cx > x1 || cz < z0 || cz > z1 || !test(b, cx, cz)) continue; if (ohneKoerper(b, cx, cz) && b.collider) { world.removeCollider(b.collider); b.collider = null; } b.mitte = [cx, cz]; out.push(b); }
  for (const b of out) ctx.buildings?.setHidden?.(b.i, true); return out;
}
export { THREE, TAU };

// Baukasten für Piesteritz, Stickstoffwerk und Hafen: sammelt Geometrie nach Stoff (ein Zeichenaufruf je Stoff), backt das Nachtlicht der
// Strahler in die Ecken, dazu Lichterketten (eine Instanzgruppe), Dampf und Laufstege mit Geländern.
import * as THREE from 'three';
import { amStueck } from './lib-stueck.js';
import { mat } from '../gfx/materials.js';
import { GLSL_WELT, W, U } from '../gfx/welt.js';

const colors = new Map(), tmp = new THREE.Color();
/** Farbe '#rrggbb' -> [r,g,b] linear */
export function rgb(c) { if (Array.isArray(c)) return c; let q = colors.get(c); if (!q) { tmp.set(c); colors.set(c, q = [tmp.r, tmp.g, tmp.b]); } return q; }
export function zufall(seed = 1) { let s = seed * 7919 + 13; return () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 12, 0x297a2d39); t ^= t >>> 15; return (t >>> 0) / 4294967296; }; }
const TAU = Math.PI * 2;

// --- Nacht: gemeinsame Uniform, vor jedem Zeichnen vom Himmel geholt ---
export const NACHT = { value: 0 };
let ctx0 = null; const holeNacht = () => { if (ctx0) NACHT.value = ctx0.sky?.night ?? 0; };

/** Material um das Eckenattribut `glut` (Strahlerlicht bei Nacht) erweitern */
function mitGlut(m, key) {
  const c = m.clone(), alt = m.onBeforeCompile; c.vertexColors = true;
  c.onBeforeCompile = function (s, r) {
    alt.call(c, s, r); s.uniforms.uNacht = NACHT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 glut; varying vec4 vGlut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlut = glut;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNacht; varying vec4 vGlut;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlut.rgb * vGlut.rgb * uNacht * 2.6;' + (key === 'fenster' ? 'totalEmissiveRadiance += ( diffuseColor.rgb * .5 + .5 ) * vec3( 1., .6, .25 ) * vGlut.a * scheibe * smoothstep( .25, .8, uNacht ) * 1.25;' : ''));
    if (key === 'fenster') s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat scheibe = smoothstep( .9, .6, diffuseColor.a ); diffuseColor.a = 1.;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, .12, scheibe );').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix( metalnessFactor, .35, scheibe );');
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
    else if (n === 'spalier') { for (let x = .06; x < w; x += .25) R(x, 0, .055, 2.15); for (const y of [.12, .75, 1.4, 2.0]) R(0, y, w, .07); }
    else if (n === 'netz') { g.lineWidth = 2; for (let a = -h; a < w; a += .125) { g.beginPath(); g.moveTo(a * sx, 0); g.lineTo((a + h) * sx, h * sy); g.moveTo((a + h) * sx, 0); g.lineTo(a * sx, h * sy); g.stroke(); } }
    else { for (let q = 0; q < 2600; q++) { const x = rand() * w, p = Math.abs(((x / 1.0) % 1) - .5) * 2, y = rand() * h * (1 - p * .5) * (.7 + .3 * Math.sin(x * 9)), L = 95 + 160 * rand() * (1 - .35 * p); g.fillStyle = `rgb(${L * .92 | 0},${L | 0},${L * .8 | 0})`; g.beginPath(); g.ellipse(x * sx, (h - y) * sy, 4 + rand() * 6, 2 + rand() * 2.4, rand() * 3, 0, TAU); g.fill(); } }
    g.restore();
  });
  const t = new THREE.CanvasTexture(k); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return blatt = t;
}

// --- Fensterblatt: Fenster, Türen und Läden der Werkssiedlung als gemalte Felder; Scheiben haben halbe Deckkraft (= leuchten nachts) ---
const FELDER = {}; let fblatt = null;
/** Feld im Fensterblatt: [u0, v0, u1, v1] */
export function feld(n) { fensterblatt(); return FELDER[n]; }
function fensterblatt() {
  if (fblatt) return fblatt; const N = 1024, k = document.createElement('canvas'); k.width = k.height = N; const g = k.getContext('2d'), rnd = zufall(8); g.fillStyle = '#e9e6dc'; g.fillRect(0, 0, N, N); let cx = 0, cy = 0, zh = 0;
  const neu = (name, w, h, f) => { if (cx + w > N) { cx = 0; cy += zh; zh = 0; } g.save(); g.beginPath(); g.rect(cx, cy, w, h); g.clip(); g.translate(cx, cy); f(w, h); g.restore(); FELDER[name] = [(cx + 1.5) / N, 1 - (cy + h - 1.5) / N, (cx + w - 1.5) / N, 1 - (cy + 1.5) / N]; cx += w; zh = Math.max(zh, h); };
  const R = (f, x, y, w, h) => { g.fillStyle = f; g.fillRect(x, y, w, h); }, scheibe = (x, y, w, h, vor = 0) => { g.clearRect(x, y, w, h); const v = g.createLinearGradient(x, y, x + w * .4, y + h); v.addColorStop(0, 'rgba(120,140,150,.5)'); v.addColorStop(.45, 'rgba(60,74,82,.5)'); v.addColorStop(1, 'rgba(34,42,48,.5)'); g.fillStyle = v; g.fillRect(x, y, w, h); if (vor) { g.fillStyle = 'rgba(235,232,222,.5)'; g.clearRect(x, y, w * .2, h); g.fillRect(x, y, w * .2, h); } };
  const fenster = (nx, ny, kaempfer = 0, vor = 1) => (w, h) => { R('#f4f2ea', 0, 0, w, h); R('#c9c5b8', 0, h - 7, w, 7); R('#dad7cc', 5, 5, w - 10, h - 14); const x0 = 11, y0 = 11, b = w - 22, t = h - 26; R('#f8f7f1', x0 - 3, y0 - 3, b + 6, t + 6); const sx = b / nx, ty = kaempfer ? t * .32 : 0; for (let i = 0; i < nx; i++) { const m = Math.floor(nx / 2), off = i >= m ? 3 : -3; if (kaempfer) scheibe(x0 + i * sx + 3, y0, sx - 6, ty - 5); for (let j = 0; j < ny; j++) scheibe(x0 + i * sx + 3 + off * .5, y0 + ty + j * (t - ty) / ny + 2, sx - 6, (t - ty) / ny - 4, vor && (i === 0 || i === nx - 1)); } };
  neu('f2', 116, 160, fenster(4, 3)); neu('f1', 88, 150, fenster(2, 3)); neu('f3', 190, 150, fenster(6, 3)); neu('klein', 70, 80, fenster(2, 2, 0, 0)); neu('gaube', 128, 84, fenster(4, 2, 0, 1)); neu('hoch', 104, 190, fenster(2, 4, 1));
  neu('fleder', 230, 84, (w, h) => { R('#f4f2ea', 0, 0, w, h); for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) scheibe(14 + i * 41, 10 + j * 32, 35, 27); });
  neu('laden', 150, 190, (w, h) => { const n = 7; for (let i = 0; i < n; i++) { g.fillStyle = `rgb(${225 + rnd() * 20 | 0},${230 + rnd() * 15 | 0},${225 + rnd() * 15 | 0})`; g.fillRect(0, i * h / n, w, h / n); R('#a9ada8', 0, i * h / n, w, 1.5); } g.strokeStyle = '#f7f7f2'; g.lineWidth = 9; for (const x of [0, w / 2]) g.strokeRect(x + 4, 4, w / 2 - 8, h - 8); });
  const lade = (name, f) => neu(name, 64, 176, (w, h) => { R('#ffffff', 0, 0, w, h); for (let y = 12; y < h - 10; y += 11) R('#d6d8d4', 7, y, w - 14, 2.5); g.strokeStyle = '#c4c8c3'; g.lineWidth = 2; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#26302e'; f(w / 2, h * .2); });
  lade('herz', (x, y) => { g.beginPath(); g.moveTo(x, y + 11); g.bezierCurveTo(x - 20, y - 4, x - 8, y - 16, x, y - 5); g.bezierCurveTo(x + 8, y - 16, x + 20, y - 4, x, y + 11); g.fill(); }); lade('kreuz', (x, y) => { g.fillRect(x - 3.5, y - 12, 7, 24); g.fillRect(x - 12, y - 3.5, 24, 7); }); lade('raute', (x, y) => { g.beginPath(); g.moveTo(x, y - 13); g.lineTo(x + 9, y); g.lineTo(x, y + 13); g.lineTo(x - 9, y); g.fill(); });
  const tuer = (name, art) => neu(name, 128, 256, (w, h) => { R('#ffffff', 0, 0, w, h); R('#e3e3e0', 6, 6, w - 12, h - 6); if (art === 1) { for (let i = 0; i < 4; i++) scheibe(18 + i * 23.5, 16, 19, 30); } R('#ffffff', 12, 54, w - 24, h - 54); g.fillStyle = 'rgba(0,0,0,.13)'; if (art === 1) { for (const [y, t] of [[118, 58], [186, 58]]) for (const x of [22, 68]) { g.fillRect(x, y, 38, t); } scheibe(26, 64, 76, 42); g.fillStyle = '#fff'; g.fillRect(62, 64, 4, 42); } else { for (let i = 0; i < 6; i++) g.fillRect(14 + i * 17, 56, 2.5, h - 60); scheibe(44, 74, 40, 44); g.fillStyle = '#fff'; g.fillRect(62, 74, 4, 44); g.fillRect(44, 94, 40, 4); } R('#8c7a4e', w - 24, 150, 6, 16); });
  tuer('tuer1', 1); tuer('tuer2', 2); neu('tor', 200, 200, (w, h) => { R('#ffffff', 0, 0, w, h); for (let i = 0; i < 12; i++) R('#d2d3cf', i * w / 12, 0, 2.5, h); g.strokeStyle = '#c0c2bd'; g.lineWidth = 8; g.strokeRect(4, 4, w / 2 - 4, h - 8); g.strokeRect(w / 2, 4, w / 2 - 4, h - 8); });
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return fblatt = t;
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
  else if (n === 'fenster') m = mitGlut(new THREE.MeshStandardMaterial({ map: fensterblatt(), roughness: .75, metalness: 0 }), n);
  else throw new Error('Stoff ' + n);
  m.name = 'bau-' + n; stoffe.set(n, m); return m;
}

/** größter Abstand (Quadrat) der Ecken von..bis zur Mitte */
function weite(F, m, von, bis) { const { P } = F; let r = F.r2; for (let i = von * 3; i < bis * 3; i += 3) { const x = P[i] - m.x, y = P[i + 1] - m.y, z = P[i + 2] - m.z, q = x * x + y * y + z * z; if (q > r) r = q; } F.r2 = r; }

/** Sammler. Koordinaten immer in Weltmetern, intern relativ zu (ox, oz). lod 1 = Fern-Fassung (alles in einem Stoff, Kleinkram fehlt). */
export class Bau {
  constructor(ctx, ox, oz, lod = 0) { ctx0 = ctx; this.ctx = ctx; this.world = ctx.world; this.ox = ox; this.oz = oz; this.lod = lod; this.gr = new Map(); this.lampen = []; this.lichter = []; this.puffs = []; this.koerper = []; this.f = [1, 1, 1]; this.g = null; this.eigen = 0; this.m('stahl', '#ffffff'); }
  /** Stoff und Farbe wählen */
  m(key, farbe, eigen = 0) { if (this.lod) key = 'stahl'; this.g = this.gr.get(key); if (!this.g) this.gr.set(key, this.g = { p: [], n: [], c: [], u: [], e: [], i: [], uv: key === 'gitter' || key === 'fenster' }); if (farbe) this.f = rgb(farbe); this.eigen = eigen; return this; }
  v(x, y, z, a, b, c, u = 0, w = 0) { const g = this.g, f = this.f; g.p.push(x - this.ox, y, z - this.oz); g.n.push(a, b, c); g.c.push(f[0], f[1], f[2]); g.e.push(this.eigen); if (g.uv) g.u.push(u, w); return g.p.length / 3 - 1; }
  /** Viereck, von vorn gegen den Uhrzeigersinn, Punkte [x,y,z] */
  quad(a, b, c, d, uv) {
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2]; let gx = ey * fz - ez * fy, gy = ez * fx - ex * fz, gz = ex * fy - ey * fx, l = Math.hypot(gx, gy, gz);
    if (l < 1e-9) { const hx = d[0] - a[0], hy = d[1] - a[1], hz = d[2] - a[2]; gx = fy * hz - fz * hy; gy = fz * hx - fx * hz; gz = fx * hy - fy * hx; l = Math.hypot(gx, gy, gz) || 1; } gx /= l; gy /= l; gz /= l;
    const i = this.v(a[0], a[1], a[2], gx, gy, gz, uv?.[0], uv?.[1]); this.v(b[0], b[1], b[2], gx, gy, gz, uv?.[2], uv?.[3]); this.v(c[0], c[1], c[2], gx, gy, gz, uv?.[4], uv?.[5]); this.v(d[0], d[1], d[2], gx, gy, gz, uv?.[6], uv?.[7]); this.g.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  tri(a, b, c) { this.quad(a, b, c, c); this.g.i.length -= 3; }
  /** Feld des Fensterblatts auf ein Viereck legen (a unten links, dann gegen den Uhrzeigersinn). hell 0..1 = leuchtet nachts */
  bild(n, a, b, c, d, farbe = '#ffffff', hell = 0) { if (this.lod) { const w = n[0] === 'f' || n === 'gaube' || n === 'hoch' || n === 'klein'; this.m('stahl', w ? hell ? '#a59a86' : '#8e989c' : farbe, w ? hell * .4 : 0); this.quad(a, b, c, d); this.eigen = 0; return; } const alt = this.g, f = this.f, e = this.eigen, [u0, v0, u1, v1] = feld(n); this.m('fenster', farbe, hell); this.quad(a, b, c, d, [u0, v0, u1, v0, u1, v1, u0, v1]); this.g = alt; this.f = f; this.eigen = e; }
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
    const n = this.lod ? 4 : seg, st = Math.max(1, Math.min(8, Math.round(l / 50))); let p0;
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

  /** Ecken von..bis in die fertigen Felder schreiben, dabei Hülle messen und Nachtlicht einbacken */
  _fuelle({ P, N, K, e, box }, g, key, grid, zell, von, bis) {
    const { min, max } = box, { ox, oz } = this;
    for (let i = von * 3; i < bis * 3; i++) { P[i] = g.p[i]; const v = g.n[i]; N[i] = Math.round((v < -1 ? -1 : v > 1 ? 1 : v) * 127); if (K) K[i] = Math.round(Math.min(1, g.c[i]) * 255); }
    for (let i = von * 3; i < bis * 3; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (x < min.x) min.x = x; if (x > max.x) max.x = x; if (y < min.y) min.y = y; if (y > max.y) max.y = y; if (z < min.z) min.z = z; if (z > max.z) max.z = z; }
    if (K) for (let i = von; i < bis; i++) {
      const x = g.p[i * 3], y = g.p[i * 3 + 1], z = g.p[i * 3 + 2], nx = g.n[i * 3], ny = g.n[i * 3 + 1], nz = g.n[i * 3 + 2]; let r = key === 'fenster' ? 0 : g.e[i], q = r, b = r; const nah = grid.get(Math.floor(x / zell) * 4096 + Math.floor(z / zell));
      if (nah) for (const L of nah) { const dx = L[0] - ox - x, dy = L[1] - y, dz = L[2] - oz - z, d = Math.hypot(dx, dy, dz); if (d > L[4]) continue; const w = Math.max(0, (dx * nx + dy * ny + dz * nz) / (d + .3)) * .75 + .25, f = 1 - d / L[4], k = L[3] * w * f * f; r += L[5] * k; q += L[6] * k; b += L[7] * k; }
      e[i * 4] = Math.min(255, Math.sqrt(r) * 180); e[i * 4 + 1] = Math.min(255, Math.sqrt(q) * 180); e[i * 4 + 2] = Math.min(255, Math.sqrt(b) * 180); if (key === 'fenster') e[i * 4 + 3] = Math.min(255, g.e[i] * 255);
    }
  }
  /** Netze anlegen, Nachtlicht einbacken, Körper anmelden. -> THREE.Group */
  fertig(name, o) { return amStueck(this.fertigS(name, o)); }
  *fertigS(name, o = {}) {
    const G = new THREE.Group(); G.name = name; const zell = 32, grid = new Map(); G.position.set(this.ox, 0, this.oz);
    for (const L of o.lampen ?? this.lampen) { const r = L[4], X = L[0] - this.ox, Z = L[2] - this.oz; for (let i = Math.floor((X - r) / zell); i <= Math.floor((X + r) / zell); i++) for (let j = Math.floor((Z - r) / zell); j <= Math.floor((Z + r) / zell); j++) { const k = i * 4096 + j; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(L); } }
    this.dreiecke = 0;
    for (const [key, g] of this.gr) {
      if (!g.i.length) continue; const n = g.p.length / 3, geo = new THREE.BufferGeometry(), e = new Uint8Array(n * 4);
      const F = { P: new Float32Array(n * 3), N: new Int8Array(n * 3), K: key === 'glas' ? null : new Uint8Array(n * 3), e, box: new THREE.Box3(), r2: 0 }; yield;
      for (let i = 0; i < n; i += 500) { this._fuelle(F, g, key, grid, zell, i, Math.min(n, i + 500)); yield; }
      geo.setAttribute('position', new THREE.BufferAttribute(F.P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(F.N, 3, true)); if (F.K) { geo.setAttribute('color', new THREE.BufferAttribute(F.K, 3, true)); geo.setAttribute('glut', new THREE.BufferAttribute(e, 4, true)); } if (g.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); yield;
      geo.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(g.i, 1) : new THREE.Uint16BufferAttribute(g.i, 1)); const mitte = F.box.getCenter(new THREE.Vector3()); yield;
      for (let i = 0; i < n; i += 20000) { weite(F, mitte, i, Math.min(n, i + 20000)); yield; } geo.boundingBox = F.box; geo.boundingSphere = new THREE.Sphere(mitte, Math.sqrt(F.r2));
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
        float h = fract( iA.x * 12.9898 + iA.z * 78.233 + iA.y * 3.1 ), px = iA.w * f / d, m = max( px, 2.7 );
        float an = smoothstep( .12 + .3 * h, .3 + .3 * h, uNacht ); if ( iB.w > 0. ) an = max( an, .25 ) * smoothstep( .35, .5, abs( fract( uZeit / iB.w + h * .2 ) - .5 ) * 1.6 ); else an *= .86 + .14 * sin( uZeit * ( 2. + 5. * h ) + h * 40. ) * step( .7, h );
        float k = clamp( px / 2.7, .0, 1. ); vF = iB.rgb * an * ( iB.w > 0. ? 2.6 : 1.7 ) * mix( .62, 1., k ); vR = w.xyz - cameraPosition;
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
  m.onBeforeRender = (r) => { holeNacht(); const t = r.getRenderTarget(); if (t) lichtMat.uniforms.uPx.value.set(t.viewport.z, t.viewport.w); else lichtMat.uniforms.uPx.value.copy(r.getDrawingBufferSize(vp)); lichtMat.uniforms.uZeit.value = (ctx0?.time.now ?? 0) % 3600; lichtMat.uniformsNeedUpdate = true; };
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
        vec3 tag = vec3( .9, .92, .95 ) * ( .72 + .32 * n - .14 * vQ.y * 0. ), nacht = mix( vec3( .42, .27, .14 ), vec3( .17, .125, .11 ), smoothstep( 0., .75, vT ) ) * ( .7 + .6 * n ); vec3 c = mix( tag, nacht, smoothstep( .1, .85, uNacht ) );
        gl_FragColor = vec4( weltNebel( c, vR, cameraPosition ), a );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(g, dampfMat); m.name = name; m.position.set(ox, 0, oz); m.renderOrder = 4; m.userData.noShadow = true; m.userData.far = false; m.raycast = () => {}; m.onBeforeRender = () => { holeNacht(); dampfMat.uniforms.uZeit.value = (ctx0?.time.now ?? 0) % 3600; dampfMat.uniformsNeedUpdate = true; }; return m;
}

/** Lichtglocke: warmer Schein am Nachthimmel über einer Anlage, nur aus der Ferne zu sehen. Mitte (x,y,z) am Boden, w breit, h hoch */
let scheinMat = null;
export function scheinMesh(x, y, z, w, h, kraft = 1) {
  if (!scheinMat) scheinMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNacht: NACHT },
    vertexShader: 'attribute vec3 iS; varying vec2 vQ; varying float vK; void main() { vec4 m = modelMatrix * vec4( 0., 0., 0., 1. ); vec3 v = cameraPosition - m.xyz; float d = length( v.xz ); vec2 r = vec2( v.z, - v.x ) / max( d, 1. ); vQ = position.xy; vK = iS.z * smoothstep( 420., 1050., d ); vec3 p = m.xyz + vec3( r.x, 0., r.y ) * position.x * iS.x * .5 + vec3( 0., position.y * iS.y, 0. ); gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. ); }',
    fragmentShader: 'uniform float uNacht; varying vec2 vQ; varying float vK; void main() { float a = exp( - vQ.x * vQ.x * 4.2 - vQ.y * vQ.y * 5. ) * ( 1. - smoothstep( .7, 1., abs( vQ.x ) ) ) * ( 1. - smoothstep( .75, 1., vQ.y ) ); gl_FragColor = vec4( vec3( 1., .52, .2 ) * a * vK * smoothstep( .3, .95, uNacht ) * .17, 1. );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -.05, 0, 1, -.05, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('iS', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [w, h, kraft]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, h / 2, 0), Math.hypot(w, h) / 2);
  const m = new THREE.Mesh(g, scheinMat); scheinMat.side = THREE.DoubleSide; m.name = 'schein'; m.position.set(x, y, z); m.renderOrder = 3; m.userData.noShadow = true; m.userData.far = false; m.raycast = () => {}; m.onBeforeRender = holeNacht; return m;
}

/** Schild als eigene Fläche mit Schrift, leuchtet nachts. zeichnen(g, w, h) malt auf die Leinwand. b,h in m; steht bei (x,y,z) mittig, blickt nach -z gedreht um rot */
export function schild(x, y, z, b, h, rot, zeichnen, { px = 512, leucht = .8, tag = .0, doppelt = false, klar = false } = {}) {
  const k = document.createElement('canvas'); k.width = px; k.height = Math.max(32, Math.round(px * h / b)); const g = k.getContext('2d'); zeichnen(g, k.width, k.height); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: tag, roughness: .7, side: doppelt ? THREE.DoubleSide : THREE.FrontSide, transparent: klar, depthWrite: !klar }), q = new THREE.Mesh(new THREE.PlaneGeometry(b, h), m); q.position.set(x, y, z); q.rotation.y = rot + Math.PI; q.userData.noShadow = true; q.onBeforeRender = () => { m.emissiveIntensity = tag + leucht * (ctx0?.sky?.night ?? 0); }; return q;
}
export function schrift(g, text, x, y, gr, farbe = '#fff', o = {}) { g.fillStyle = farbe; g.font = `${o.fett ?? 'bold'} ${gr}px ${o.art ?? '"Helvetica Neue", Arial, sans-serif'}`; g.textAlign = o.aus ?? 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y, o.max); }

/** Viele Schilder in einem Netz, in Stücken (yield* schilderS(…)). L: [x, y, z, b, h, rot, malen(g, w, h), px = 256] wie bei schild() */
export function* schilderS(L, ox, oz, { breite = 1024, leucht = .8, tag = 0, name = 'schilder' } = {}) {
  if (!L.length) return null; const Q = L.map((s, i) => ({ s, i, w: s[7] ?? 256, h: Math.max(16, Math.round((s[7] ?? 256) * s[4] / s[3])) })).sort((a, b) => b.h - a.h); let x = 0, y = 0, zh = 0; for (const q of Q) { if (x + q.w > breite) { x = 0; y += zh + 2; zh = 0; } q.x = x; q.y = y; x += q.w + 2; zh = Math.max(zh, q.h); } const H = 2 ** Math.ceil(Math.log2(y + zh)), k = document.createElement('canvas'); k.width = breite; k.height = H; const g = k.getContext('2d'), p = [], n = [], u = [], I = [];
  for (const q of Q) { const [X, Y, Z, b, h, rot, malen] = q.s; g.save(); g.beginPath(); g.rect(q.x, q.y, q.w, q.h); g.clip(); g.translate(q.x, q.y); malen(g, q.w, q.h); g.restore(); const rx = -Math.cos(rot) * b / 2, rz = Math.sin(rot) * b / 2, m = p.length / 3, u0 = (q.x + .5) / breite, u1 = (q.x + q.w - .5) / breite, v0 = 1 - (q.y + q.h - .5) / H, v1 = 1 - (q.y + .5) / H; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(X - ox + rx * s, Y + t * h / 2, Z - oz + rz * s); n.push(-Math.sin(rot), 0, -Math.cos(rot)); u.push(s < 0 ? u0 : u1, t < 0 ? v0 : v1); } I.push(m, m + 1, m + 2, m, m + 2, m + 3); yield; }
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); G.setIndex(I);
  const M = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: tag, roughness: .7 }), m = new THREE.Mesh(G, M); m.name = name; m.userData.noShadow = true; m.onBeforeRender = () => { M.emissiveIntensity = tag + leucht * (ctx0?.sky?.night ?? 0); }; return m;
}

/** Wandfläche mit Öffnungen, Leibungen, Scheiben und Sprossen. a, b [x,z]: von außen gesehen links nach rechts. y1 Zahl oder f(u) (dann knick: [u, ...] angeben).
 *  O: [{ u Mitte, w, y, h, bogen: Stich in m, f: 'glas'|'sprossen' (ohne Scheibe)|'offen'|'zu', farbe, rahmen, teil: [nx, ny], tiefe }], o: { stoff, farbe, tiefe, leibung, knick, rahmen } */
export function fassade(B, a, b, y0, y1, O = [], o = {}) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, nx = -uz, nz = ux, P = (u, y, d = 0) => [a[0] + ux * u + nx * d, y, a[1] + uz * u + nz * d], oben = typeof y1 === 'function' ? y1 : () => y1, st = o.stoff ?? 'putz', N = B.lod ? 4 : 8;
  const cut = new Set([0, l, ...(o.knick ?? [])]), Q = O.map((q) => ({ ...q, u0: q.u - q.w / 2, u1: q.u + q.w / 2 })), top = (q, u) => q.bogen ? q.y + q.h - q.bogen + q.bogen * Math.sqrt(Math.max(0, 1 - ((u - q.u) / (q.w / 2)) ** 2)) : q.y + q.h; for (const q of Q) { q.s = q.bogen ? [...Array(N + 1).keys()].map((i) => q.u - q.w / 2 * Math.cos(Math.PI * i / N)) : [q.u0, q.u1]; for (const v of q.s) cut.add(v); }
  const C = [...cut].filter((v) => v > -1e-6 && v < l + 1e-6).sort((m, n) => m - n); B.m(st, o.farbe); for (let i = 0; i + 1 < C.length; i++) { const c0 = C[i], c1 = C[i + 1], m = (c0 + c1) / 2; if (c1 - c0 < 1e-4) continue; let a0 = y0, a1 = y0; for (const q of Q.filter((k) => m > k.u0 && m < k.u1).sort((k, n) => k.y - n.y)) { if (q.y > a0 + 1e-3) B.quad(P(c0, a0), P(c1, a1), P(c1, q.y), P(c0, q.y)); a0 = top(q, c0); a1 = top(q, c1); } if (oben(c0) > a0 + 1e-3 || oben(c1) > a1 + 1e-3) B.quad(P(c0, a0), P(c1, a1), P(c1, oben(c1)), P(c0, oben(c0))); }
  for (const q of Q) {
    const t = -(q.tiefe ?? o.tiefe ?? .2), y = q.y, s = q.s; B.m(st, q.leibung ?? o.leibung ?? o.farbe); const yk = q.y + q.h - (q.bogen ?? 0);
    B.quad(P(q.u0, y), P(q.u0, y, t), P(q.u0, yk, t), P(q.u0, yk)); B.quad(P(q.u1, y, t), P(q.u1, y), P(q.u1, yk), P(q.u1, yk, t)); B.quad(P(q.u0, y), P(q.u1, y), P(q.u1, y, t), P(q.u0, y, t)); for (let i = 0; i + 1 < s.length; i++) B.quad(P(s[i], top(q, s[i]), t), P(s[i + 1], top(q, s[i + 1]), t), P(s[i + 1], top(q, s[i + 1])), P(s[i], top(q, s[i])));
    const f = q.f ?? 'glas', leer = f === 'sprossen'; if (f === 'offen') continue; if (f === 'glas' || leer) B.m('glas', B.lod ? '#5d6a72' : undefined); else B.m('holz', q.farbe ?? '#6b4a30'); if (!leer || B.lod) for (let i = 0; i + 1 < s.length; i++) B.quad(P(s[i], y, t), P(s[i + 1], y, t), P(s[i + 1], top(q, s[i + 1]), t), P(s[i], top(q, s[i]), t)); if (B.lod) continue;
    const r = q.rahmen ?? o.rahmen; if (r && (f === 'glas' || leer)) { B.m('stahl', r); const k = q.dick ?? .07, d = t + .05, [mx, my] = q.teil ?? [2, 3], bar = (u0, v0, u1, v1) => { B.quad(P(u0, v0, d), P(u1, v0, d), P(u1, v1, d), P(u0, v1, d)); if (leer) B.quad(P(u1, v0, d), P(u0, v0, d), P(u0, v1, d), P(u1, v1, d)); }; bar(q.u0, y, q.u1, y + k); if (!q.bogen) bar(q.u0, yk - k, q.u1, yk); bar(q.u0, y, q.u0 + k, yk); bar(q.u1 - k, y, q.u1, yk); for (let i = 1; i < mx; i++) { const u = q.u0 + q.w * i / mx, w = i * 2 === mx ? k * .75 : k * .35; bar(u - w, y, u + w, top(q, u)); } for (let i = 1; i < my; i++) { const v = y + (yk - y) * i / my; bar(q.u0, v - k * .35, q.u1, v + k * .35); } if (q.bogen) { bar(q.u0, yk - k * .5, q.u1, yk + k * .5); for (let i = 0; i + 1 < s.length; i++) B.quad(P(s[i], Math.max(yk, top(q, s[i]) - k * 1.4), d), P(s[i + 1], Math.max(yk, top(q, s[i + 1]) - k * 1.4), d), P(s[i + 1], top(q, s[i + 1]), d), P(s[i], top(q, s[i]), d)); } }
    if (q.bank) { B.m(st === 'ziegel' ? 'beton' : 'ziegel', q.bank); B.beam(P(q.u0 - .08, y - .04, .05), P(q.u1 + .08, y - .04, .05), .16, .08); }
    if (q.kranz) { B.m(q.kranzStoff ?? 'ziegel', q.kranz); const w = q.kranzBreite ?? .25, e = .05, A = (u, k) => { const c = (u - q.u) / (q.w / 2), z = q.bogen ? (q.bogen + w * k) * Math.sqrt(Math.max(0, 1 - c * c)) : 0; return P(q.u + c * (q.w / 2 + w * k), q.bogen ? yk + z : yk + w * k, e); }; if (q.bogen) for (let i = 0; i + 1 < s.length; i++) { B.quad(A(s[i], 0), A(s[i + 1], 0), A(s[i + 1], 1), A(s[i], 1)); const m = A(s[i], 1), n = A(s[i + 1], 1), h = (v) => [v[0] - nx * e, v[1], v[2] - nz * e]; B.quad(m, n, h(n), h(m)); } }
  }
  return P;
}

/** Alltagsgebäude suchen, die dieses Modell ersetzt. test(b) entscheidet. Ausgeblendet werden sie erst mit blendeAus(), wenn das Modell steht, sonst klafft so lange eine Lücke. ohneKoerper: auch Kollision entfernen */
export async function verstecke(ctx, x0, z0, x1, z1, test, ohneKoerper = () => false) {
  const { world } = ctx, out = [], P = []; for (let i = Math.floor((x0 + 5120) / 512); i <= Math.floor((x1 + 5120) / 512); i++) for (let j = Math.floor((z0 + 4096) / 512); j <= Math.floor((z1 + 4096) / 512); j++) P.push(world.tileBuildings(i, j));
  for (const l of await Promise.all(P)) for (const b of l) { let cx = 0, cz = 0; const n = b.pts.length / 2; for (let i = 0; i < b.pts.length; i += 2) { cx += b.pts[i] / n; cz += b.pts[i + 1] / n; } if (cx < x0 || cx > x1 || cz < z0 || cz > z1 || !test(b, cx, cz)) continue; if (ohneKoerper(b, cx, cz) && b.collider) { world.removeCollider(b.collider); b.collider = null; } b.mitte = [cx, cz]; out.push(b); }
  return out;
}
export const blendeAus = (ctx, liste) => { for (const b of liste) ctx.buildings?.setHidden?.(b.i, true); };
export { THREE, TAU };

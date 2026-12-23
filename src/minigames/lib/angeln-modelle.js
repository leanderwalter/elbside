// Angeln: Fische und Fundstücke als Geometrie im Code. Fischlänge = 1, Kopf bei -z. Farben je Ecke, ein Material für alle.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat } from '../../gfx/materials.js';
import { TAU, hash, rausch, kurve, glatt } from './angeln-hilfen.js';

const S = [0, .04, .12, .25, .4, .55, .7, .85, 1];
const PROFIL = {
  norm: { o: [.12, .36, .64, .9, 1, .92, .66, .34, .25], u: [.12, .32, .6, .88, 1, .9, .6, .32, .25], b: [.2, .5, .85, 1, 1, .84, .55, .27, .1] },
  hecht: { o: [.18, .24, .44, .74, .94, 1, .98, .52, .36], u: [.2, .34, .56, .84, .98, 1, .95, .5, .36], b: [.5, .56, .74, 1, 1, .95, .75, .4, .14] },
  wels: { o: [.3, .52, .74, .95, .9, .74, .58, .42, .2], u: [.34, .7, 1, 1.15, 1, .8, .62, .42, .2], b: [.75, 1.05, 1.3, 1.2, .86, .56, .38, .2, .06] },
  aal: { o: [.35, .58, .84, 1, 1, .98, .9, .72, .12], u: [.35, .6, .88, 1, 1, .98, .9, .72, .12], b: [.4, .7, .95, 1, 1, .95, .8, .5, .08] },
  stoer: { o: [.05, .16, .46, .92, 1, .84, .6, .36, .22], u: [.05, .14, .4, .66, .72, .64, .46, .3, .2], b: [.12, .3, .66, 1, 1, .84, .58, .3, .12] },
};
const c1 = new THREE.Color(), c2 = new THREE.Color();
class Bau { // sammelt Dreiecke mit Eckfarben
  constructor() { this.p = []; this.c = []; this.i = []; }
  v(x, y, z, c, k = 1) { this.p.push(x, y, z); this.c.push(c.r * k, c.g * k, c.b * k); return this.p.length / 3 - 1; }
  t(a, b, c) { this.i.push(a, b, c); }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  kugel(x, y, z, rx, ry, rz, c, n = 8) { const g = []; for (let i = 0; i <= n; i++) { g.push([]); for (let j = 0; j <= n; j++) { const a = i / n * Math.PI, b = j / n * TAU; g[i].push(this.v(x + Math.sin(a) * Math.cos(b) * rx, y + Math.cos(a) * ry, z + Math.sin(a) * Math.sin(b) * rz, c)); } } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) this.q(g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]); }
  faden(pts, r, c) { let vor = null; pts.forEach((p, i) => { const k = r * (1 - i / pts.length * .8), ring = [0, 1, 2].map((j) => this.v(p[0] + Math.cos(j * TAU / 3) * k, p[1] + Math.sin(j * TAU / 3) * k, p[2], c)); if (vor) for (let j = 0; j < 3; j++) this.q(vor[j], vor[(j + 1) % 3], ring[(j + 1) % 3], ring[j]); vor = ring; }); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}
const KOERPER = .86; // Anteil ohne Schwanzflosse
/** Fischgeometrie, Länge 1 */
export function fischGeo(f, seed = 1) {
  const B = new Bau(), P = PROFIL[f.wels ? 'wels' : f.aal ? 'aal' : f.stoer ? 'stoer' : f.schnabel ? 'hecht' : 'norm'], N = 76, M = 40, kl = f.aal ? .97 : KOERPER;
  const oben = (s) => kurve(S, P.o, s) * f.h / 2, unten = (s) => kurve(S, P.u, s) * f.h / 2, breit = (s) => kurve(S, P.b, s) * f.w / 2, mitte = (s) => (f.maul ? -.25 : f.wels ? -.05 : 0) * f.h * (1 - glatt(0, .2, s));
  const R = new THREE.Color(f.ruecken), F = new THREE.Color(f.flanke), U = new THREE.Color(f.bauch), X = new THREE.Color(f.flosse), DUNKEL = new THREE.Color('#16130f'), c = c1, ringe = [];
  for (let i = 0; i <= N; i++) { const s = i / N, z = s * kl - .5, r = []; for (let j = 0; j <= M; j++) {
    const a = j / M * TAU, n = Math.cos(a), x = Math.sin(a) * breit(s) * (1 + .12 * (1 - n * n)), y = mitte(s) + (n > 0 ? n * oben(s) : n * unten(s)), seite = Math.sin(a) >= 0 ? 1 : -1;
    c.copy(F).lerp(R, glatt(.12, .72, n)).lerp(U, glatt(-.2, -.75, n)); let k = 1;
    const m = f.muster, w = rausch(s * 26 + seed * 7, a * 3.1), hoch = glatt(-.45, .05, n);
    if (m === 'schuppen') { const g = f.gross ? 2 : 1; k *= 1 + ((Math.floor(i / g) + Math.floor(j / g)) % 2 ? .07 : -.07) * (s > f.kopf ? 1 : .2) * (f.gross ? 1.5 : 1); }
    if (m === 'streifen') { const b = glatt(.1, .65, Math.sin((s - .24) * f.n * TAU * 1.15 + rausch(n * 3, seed) * .8)); c.lerp(c2.copy(R).multiplyScalar(.45), b * hoch * (f.blass ? .45 : .85) * glatt(.2, .3, s)); }
    if (m === 'flecken') c.lerp(c2.copy(R).multiplyScalar(.6), glatt(.55, .7, w) * hoch * .75);
    if (m === 'marmor') c.lerp(c2.copy(R).multiplyScalar(.7), glatt(.4, .62, rausch(s * 15 + seed, a * 2.2)) * glatt(-.7, -.2, n) * .8);
    if (m === 'tupfen') { const q = Math.sin(s * 82 + (j % 40 > 20 ? 40 - j : j) * 1.05) * Math.sin(a * 6.5 + s * 9); c.lerp(c2.set('#dbd88c'), glatt(.2, .55, q) * glatt(-.6, -.25, n) * glatt(.93, .7, n) * .85 * glatt(.2, .28, s)); }
    if (m === 'punkte') c.lerp(DUNKEL, glatt(.72, .8, hash(Math.floor(i / 2) + seed, Math.floor(j / 2))) * glatt(.1, .4, n) * .8);
    if (f.stoer && s > .22) c.lerp(U, glatt(.4, .8, Math.sin(s * 92)) * (glatt(.14, .05, Math.abs(n - .1)) + glatt(.82, .95, n)) * .8);
    if (Math.abs(s - f.kopf - .02 * (1 - n * n)) < .009 && Math.abs(n) < .72) k *= .5; // Kiemendeckel
    const maul = f.maul ? -.75 : -.12; if (s < f.kopf * (f.schnabel || f.wels ? .5 : .3) && Math.abs(n - maul - s * .8) < .12) k *= .35; // Maul
    if (f.wels && s < .03) k *= .75;
    r.push(B.v(x, y, z, c, k * (.94 + .12 * hash(i, j * seite)))); } ringe.push(r); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) B.q(ringe[i][j], ringe[i + 1][j], ringe[i + 1][j + 1], ringe[i][j + 1]);
  const spitze = B.v(0, mitte(0), -.5 - .012, F, .7), ende = B.v(0, 0, kl - .5 + .004, F, .8); for (let j = 0; j < M; j++) { B.t(spitze, ringe[0][j], ringe[0][j + 1]); B.t(ende, ringe[N][j + 1], ringe[N][j]); }
  /** Flosse als Fächer: Grundlinie basis(u), Spitze spitze(u), u 0..1 */
  const flosse = (basis, tip, n = 10, hell = 1.25) => { let vor = null; for (let i = 0; i <= n; i++) { const u = i / n, a = basis(u), b = tip(u, i), k = i % 2 ? .82 : 1.08, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], q = [B.v(...a, X, k * .8), B.v(...m, X, k), B.v(...b, X, k * hell)]; if (vor) { B.q(vor[0], vor[1], q[1], q[0]); B.q(vor[1], vor[2], q[2], q[1]); } vor = q; } };
  const bogen = (u) => Math.min(1, u * 5) * (1 - u * .55) * Math.min(1, (1 - u) * 6);
  for (const [a, b, h, stachel] of f.rf) flosse((u) => { const s = a + (b - a) * u; return [0, mitte(s) + oben(s) * .93, s * kl - .5]; }, (u, i) => { const s = a + (b - a) * u, hh = h * (b - a > .3 ? Math.min(1, u * 8) * (1 - .25 * u) * Math.min(1, (1 - u) * 8) : bogen(u)) * (stachel ? (i % 2 ? .72 : 1) : 1); return [0, mitte(s) + oben(s) * .93 + hh, s * kl - .5 + hh * .5]; }, b - a > .3 ? 26 : 12);
  for (const [a, b, h] of f.af ?? []) flosse((u) => { const s = a + (b - a) * u; return [0, mitte(s) - unten(s) * .93, s * kl - .5]; }, (u) => { const s = a + (b - a) * u, hh = h * (b - a > .3 ? Math.min(1, u * 8) * Math.min(1, (1 - u) * 8) : bogen(u)); return [0, mitte(s) - unten(s) * .93 - hh, s * kl - .5 + hh * .5]; }, b - a > .3 ? 24 : 10);
  if (f.fett) flosse((u) => [0, oben(.82 + u * .03) * .95, (.82 + u * .03) * kl - .5], (u) => [0, oben(.83) + .035, (.86 + u * .02) * kl - .5], 3);
  for (const s of [1, -1]) { // Brust- und Bauchflossen
    const kb = f.kopf + .035, g = f.aal ? .05 : f.wels ? .1 : .115; flosse((u) => [s * breit(kb) * .92, mitte(kb) - unten(kb) * (.25 + u * .3), kb * kl - .5 + u * .015], (u) => [s * (breit(kb) + g * .55), mitte(kb) - unten(kb) * (.35 + u * .5) - g * .25 * u, kb * kl - .5 + g * (.95 - Math.abs(u - .4) * .5)], 7);
    if (!f.aal) { const sb = f.wels ? .4 : /streifen/.test(f.muster ?? '') ? .31 : .47; flosse((u) => [s * breit(sb) * .4, mitte(sb) - unten(sb) * .9, sb * kl - .5 + u * .03], (u) => [s * (breit(sb) * .4 + g * .3), mitte(sb) - unten(sb) * .9 - g * .5 * (1 - u * .4), sb * kl - .5 + g * (.35 + u * .4)], 6); }
    const se = f.kopf * (f.schnabel ? .5 : f.wels ? .28 : f.stoer ? .5 : .36), re = f.wels ? .008 : f.aal ? .006 : .0105 + f.h * .025, ny = f.wels ? .62 : .42, ex = Math.sqrt(1 - ny * ny) * breit(se) * 1.04, ey = mitte(se) + ny * oben(se);
    B.kugel(s * ex, ey, se * kl - .5, re * .55, re, re, new THREE.Color(f.auge ?? '#d8c48a')); B.kugel(s * (ex + re * .32), ey, se * kl - .5, re * .36, re * .58, re * .58, DUNKEL);
  }
  if (!f.aal) { const g = .135 * (f.gr ?? 1) * (f.h > .28 ? 1.15 : f.h < .18 ? .8 : 1), tief = { gabel: .52, kerbe: .22, rund: -.22, spitz: 0, hai: .5 }[f.schwanz] ?? .3, yb = oben(1); flosse((u) => [0, yb * (1 - 2 * u), KOERPER - .5 - .012], (u) => { const v = 1 - 2 * u, l = 1 - tief * (1 - Math.abs(v)) - (tief < 0 ? v * v * .3 : 0), hai = f.schwanz === 'hai'; return [0, v * g * (hai && v < 0 ? .6 : 1) * (tief < 0 ? .72 : 1), KOERPER - .5 + .14 * Math.max(.3, l) * (hai && v < 0 ? .7 : 1.05)]; }, 18, .8); }
  if (f.bart) { const lang = f.wels ? .2 : .035; for (const s of [1, -1]) { const y = mitte(.02) - (f.wels ? -.002 : unten(.03) * .7), x = breit(.03) * .8; if (f.wels) B.faden([0, 1, 2, 3, 4, 5].map((i) => [s * (x + i / 5 * lang * .8), y + Math.sin(i * .62) * .06, -.47 - Math.sin(i / 5 * 2.6) * .11 + i / 5 * .03]), .006, R); if (f.bart > 1) for (const q of f.wels ? [.35, .7] : [.6]) B.faden([0, 1, 2, 3].map((i) => [s * (x * q + i * .004), mitte(.05) - unten(.05) * .9 - i / 3 * (f.wels ? .055 : lang), -.455 + i * .006]), f.wels ? .003 : .0035, F); if (f.bart > 2 && !f.wels) B.faden([0, 1, 2].map((i) => [s * (x + i * .008), y - i * .014, -.47 + i * .012]), .003, F); } if (f.bart === 1) B.faden([0, 1, 2].map((i) => [0, mitte(.05) - unten(.05) - i * .014, -.45 + i * .005]), .003, F); }
  if (f.punkt) B.kugel(0, oben(.33) + .075, .33 * kl - .5 + .05, .003, .018, .018, DUNKEL, 6);
  const g = B.geo(); g.userData.ruhe = Float32Array.from(B.p); return g;
}
/** Körperschlag: phase läuft, amp ~ .02 (müde) bis .14 (wild) */
export function biege(geo, phase, amp, krumm = 0) { const r = geo.userData.ruhe, p = geo.attributes.position; for (let i = 0; i < r.length; i += 3) { const t = r[i + 2] + .5; p.array[i] = r[i] + amp * Math.sin(phase - t * 4.6) * (.12 + t * t * .95) + krumm * (t - .4) ** 2; } p.needsUpdate = true; }
let fischMat; export const fischMaterial = () => { if (!fischMat) { fischMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .12, side: THREE.DoubleSide }); fischMat.defines = { ...fischMat.defines, BEWEGT: '' }; } return fischMat; }; // kein Schnee auf dem Fang
export function fischMesh(form, laenge, seed) { const m = new THREE.Mesh(fischGeo(form, seed), fischMaterial()); m.scale.setScalar(laenge); m.castShadow = true; return m; }

// --- Kleinteile sammeln und je Material zusammenfassen ---
export class Teile {
  constructor() { this.m = new Map(); }
  add(geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { geo = geo.index ? geo.toNonIndexed() : geo; geo.deleteAttribute('uv'); if (rx || ry || rz) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); geo.translate(x, y, z); if (!this.m.has(material)) this.m.set(material, []); this.m.get(material).push(geo); return this; }
  kasten(w, h, d, m, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), m, x, y, z, rx, ry, rz); }
  rohr(r0, r1, h, m, x, y, z, rx, ry, rz, n = 10) { return this.add(new THREE.CylinderGeometry(r0, r1, h, n), m, x, y, z, rx, ry, rz); }
  kugel(r, m, x, y, z, sx = 1, sy = 1, sz = 1) { return this.add(new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz), m, x, y, z); }
  drehe(pts, m, x, y, z, rx, ry, rz, n = 18) { return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), n), m, x, y, z, rx, ry, rz); }
  strang(pts, r, m, n = 20) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 6), m); }
  gruppe(schatten = true) { const g = new THREE.Group(); for (const [m, l] of this.m) { const q = new THREE.Mesh(mergeGeometries(l), m); q.castShadow = schatten; q.receiveShadow = true; g.add(q); } return g; }
}
/** Bildfläche mit Schrift/Zeichnung */
export function bild(w, h, zeichne) { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = w; c.height = h; zeichne(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/** Fundstück, etwa 0,3 bis 0,6 m groß, Mitte im Ursprung */
export function muellModell(id) {
  const T = new Teile(), alge = mat('leaf', { color: '#4c5f33' }); const extra = [];
  if (id === 'rad') { T.add(new THREE.TorusGeometry(.225, .065, 12, 30), mat('rubber')); T.rohr(.165, .165, .07, mat('metal', { color: '#cfc8b4', metalness: .3 }), 0, 0, 0, Math.PI / 2, 0, 0, 26); T.drehe([[0, .05], [.05, .048], [.085, .03], [.1, 0]], mat('metal', { color: '#d9d6cc' }), 0, 0, .03, Math.PI / 2); for (let i = 0; i < 8; i++) T.rohr(.012, .012, .02, mat('black'), Math.cos(i * TAU / 8) * .13, Math.sin(i * TAU / 8) * .13, .036, Math.PI / 2); T.strang([[-.2, .15, .06], [-.12, .0, .085], [-.16, -.12, .08], [-.13, -.33, .05]], .012, alge); T.strang([[.05, .24, .05], [.09, .1, .09], [.05, -.05, .09]], .01, alge); }
  if (id === 'papierboot') { const tx = bild(256, 128, (g, w, h) => { g.fillStyle = '#efe6cf'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2620'; g.font = 'bold 15px Georgia,serif'; g.fillText('DISPUTATIO', 18, 24); g.fillRect(12, 30, w - 24, 2); for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) g.fillRect(14 + j * 122, 40 + i * 9, 60 + hash(i, j) * 48, 3); }), m = new THREE.MeshStandardMaterial({ map: tx, color: '#fff', roughness: .95, side: THREE.DoubleSide, flatShading: true }), g = new THREE.BufferGeometry(), v = { bl: [-.3, .13, 0], br: [.3, .13, 0], ul: [-.15, -.06, 0], ur: [.15, -.06, 0], v1: [-.17, .05, .09], v2: [.17, .05, .09], h1: [-.17, .05, -.09], h2: [.17, .05, -.09], s: [0, .27, 0], sl: [-.14, .03, 0], sr: [.14, .03, 0] }, f = [['bl', 'ul', 'v1'], ['v1', 'ul', 'ur'], ['v1', 'ur', 'v2'], ['v2', 'ur', 'br'], ['bl', 'h1', 'ul'], ['h1', 'ur', 'ul'], ['h1', 'h2', 'ur'], ['h2', 'br', 'ur'], ['s', 'sl', 'sr'], ['s', 'v1', 'v2'], ['s', 'h2', 'h1']]; g.setAttribute('position', new THREE.Float32BufferAttribute(f.flat().flatMap((k) => v[k]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(f.flat().flatMap((k) => [v[k][0] / .6 + .5, (v[k][1] + .06) / .34]), 2)); g.computeVertexNormals(); const q = new THREE.Mesh(g, m); q.castShadow = true; q.userData.eigen = true; extra.push(q); }
  if (id === 'tinte') { T.drehe([[0, -.14], [.13, -.14], [.15, -.11], [.15, .0], [.12, .06], [.05, .08], [.05, .12], [.065, .125], [.065, .145], [.04, .145]], mat('darkglass', { color: '#1b2340', roughness: .12 }), 0, 0, 0, 0, 0, 0, 8); T.kasten(.13, .09, .01, mat('white', { color: '#e6dab8' }), 0, -.05, .146); T.kasten(.08, .008, .012, mat('black'), 0, -.035, .147).kasten(.06, .008, .012, mat('black'), -.01, -.06, .147); T.strang([[.03, .14, .03], [.09, .12, .08], [.12, .02, .12], [.12, -.1, .13]], .012, mat('black', { color: '#10132a', roughness: .15 })); T.strang([[-.04, .13, 0], [.06, .32, .03], [.2, .47, .02]], .006, mat('white')); T.add(new THREE.ConeGeometry(.035, .24, 4).scale(1, 1, .2), mat('white', { color: '#e8e4da' }), .17, .43, .02, 0, 0, -.65); }
  if (id === 'stiefel') { const m = mat('rubber', { color: '#3e5a35', roughness: .4 }); T.drehe([[.0, -.11], [.084, -.11], [.078, -.02], [.076, .1], [.09, .25], [.098, .27], [.086, .27], [.07, .1], [0, .05]], m, -.04, 0, 0); T.add(new THREE.SphereGeometry(.085, 14, 10).scale(1.55, .75, .95), m, .06, -.06, 0); T.kasten(.27, .03, .15, mat('rubber', { color: '#cdbb8d' }), .035, -.125, 0); T.strang([[-.08, .25, .07], [-.02, .1, .1], [.03, -.02, .09]], .009, alge); }
  if (id === 'pfand' || id === 'post') { const gl = id === 'post' ? new THREE.MeshStandardMaterial({ color: '#7fae8d', roughness: .08, transparent: true, opacity: .5, side: THREE.DoubleSide }) : mat('darkglass', { color: '#5a3517', roughness: .12 }); T.drehe([[0, -.2], [.07, -.2], [.078, -.18], [.078, .03], [.06, .09], [.03, .14], [.028, .2], [.036, .205], [.036, .22]], gl, 0, 0, 0, 0, 0, 0, 20); if (id === 'post') { T.rohr(.026, .024, .06, mat('wood', { color: '#b98d57' }), 0, .225, 0); T.rohr(.03, .03, .2, mat('white', { color: '#f2e7c8' }), .01, -.08, 0, .1, 0, .16); T.rohr(.032, .032, .014, mat('paint'), .01, -.08, 0, .1, 0, .16); } else { T.rohr(.0795, .0795, .1, mat('white', { color: '#e8dcb4' }), 0, -.09, 0, 0, 0, 0, 20); T.rohr(.0805, .0805, .03, mat('paint'), 0, -.09, 0, 0, 0, 0, 20); } }
  if (id === 'schloss') { T.add(new THREE.TorusGeometry(.17, .022, 8, 26, TAU * .9), mat('rubber', { color: '#26364a' }), 0, 0, 0, 0, 0, -1.257); T.kasten(.09, .13, .06, mat('metal', { color: '#6f7577' }), 0, -.17, 0); T.rohr(.02, .02, .065, mat('gold'), 0, -.18, 0, Math.PI / 2); T.strang([[-.12, .13, .02], [-.05, -.02, .03], [-.09, -.2, .02]], .009, alge); }
  if (id === 'luther') { const m = mat('paint', { color: '#2f8f4a', roughness: .28 }); T.drehe([[0, -.27], [.13, -.27], [.13, -.24], [.115, -.23], [.125, -.2], [.1, .0], [.095, .1], [.05, .15], [0, .16]], m, 0, 0, 0, 0, 0, 0, 14); T.kugel(.062, m, 0, .205, 0, 1, 1.05, 1); T.rohr(.09, .075, .028, m, 0, .262, -.005, -.12); T.rohr(.06, .07, .02, m, 0, .28, -.005, -.12); T.kugel(.045, m, 0, .175, .02, 1.25, .8, 1); for (const s of [1, -1]) T.strang([[s * .09, .1, 0], [s * .12, .0, .05], [s * .035, -.01, .12]], .032, m, 8); T.kasten(.12, .085, .045, m, 0, .0, .135, -.35); T.kasten(.3, .035, .3, m, 0, -.285, 0); }
  if (id === 'handy') { const m = mat('black', { color: '#27395c', roughness: .4 }); T.kasten(.12, .27, .045, m, 0, 0, 0); T.kasten(.09, .075, .01, mat('glow', { color: '#a9c95e', glow: .5 }), 0, .06, .024); for (let i = 0; i < 12; i++) T.kasten(.022, .014, .012, mat('white', { color: '#c9ccd2' }), (i % 3 - 1) * .03, -.02 - Math.floor(i / 3) * .027, .024); T.rohr(.012, .014, .06, mat('black'), .04, .155, 0); }
  if (id === 'rute') { T.rohr(.006, .02, 1.1, mat('wood', { color: '#6d4423' }), 0, .2, 0, 0, 0, -1.1); T.rohr(.024, .024, .3, mat('wood', { color: '#c49a63' }), -.36, .02, 0, 0, 0, -1.1); T.rohr(.055, .055, .05, mat('metal'), -.22, .0, .06, Math.PI / 2); T.rohr(.02, .02, .09, mat('black'), -.22, .0, .08, Math.PI / 2); T.kasten(.09, .012, .012, mat('metal'), -.19, .0, .125); T.strang([[-.3, .02, .03], [-.1, -.08, .04], [.1, .0, .04], [.3, -.12, .03]], .009, alge); }
  const g = T.gruppe(); for (const e of extra) g.add(e); return g;
}

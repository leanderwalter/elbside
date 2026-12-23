// Modelle für "Wurf frei Haus" (paketbote): Lastenrad, Pakete, Huhn, Kugel, Tinte, Hunde, Lieferwagen, Türen, Balkone, Schilder. Alles aus eingefärbten Grundkörpern, je Teil ein Netz.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();

/** Sammelt Grundkörper mit Eckenfarben und macht daraus eine Geometrie */
export class Bau {
  constructor() { this.t = []; this.basis = null; }
  add(g, farbe, m) {
    const q = g.index ? g.toNonIndexed() : g; if (q !== g) g.dispose(); for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
    if (m) q.applyMatrix4(m); if (this.basis) q.applyMatrix4(this.basis);
    const n = q.attributes.position.count, a = new Float32Array(n * 3); C.set(farbe); for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; }
    q.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.t.push(q); return this;
  }
  m(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { return M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)); }
  box(w, h, d, x, y, z, f, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), f, this.m(x, y, z, rx, ry, rz)); }
  zyl(r1, r2, h, x, y, z, f, rx, ry, rz, n = 12) { return this.add(new THREE.CylinderGeometry(r1, r2, h, n), f, this.m(x, y, z, rx, ry, rz)); }
  kugel(r, x, y, z, f, sx = 1, sy = 1, sz = 1, n = 12, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.SphereGeometry(r, n, Math.ceil(n * .7)), f, this.m(x, y, z, rx, ry, rz, sx, sy, sz)); }
  ring(R, r, x, y, z, f, rx = 0, ry = PI / 2, n = 26, arc = PI * 2, rz = 0) { const g = new THREE.TorusGeometry(R, r, 7, n, arc); if (rz) g.rotateZ(rz); return this.add(g, f, this.m(x, y, z, rx, ry, 0)); }
  /** Stab von a nach b */
  stab(a, b, r, f, r2 = r, n = 8) { A.set(...a); B.set(...b); const l = A.distanceTo(B); Q.setFromUnitVectors(UP, B.clone().sub(A).normalize()); M.compose(P.copy(A).add(B).multiplyScalar(.5), Q, S.set(1, 1, 1)); return this.add(new THREE.CylinderGeometry(r2, r, l, n), f, M); }
  rohr(pts, r, f, n = 16) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n, r, 7), f); }
  leer() { return !this.t.length; }
  geo() { const g = mergeGeometries(this.t); this.t.forEach((x) => x.dispose()); this.t = []; g.computeBoundingSphere(); return g; }
  netz(mat = MATT(), schatten = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = m.receiveShadow = schatten; return m; }
}
let matt, glanz;
export const MATT = () => matt ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 });
export const GLANZ = () => glanz ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .12 });
export function leinwand(w, h, mal) { const c = document.createElement('canvas'); c.width = w; c.height = h; mal(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// ---------------------------------------------------------------- Lastenrad
const RAHMEN = '#1c8f86', GUMMI = '#1d1e20', STAHL = '#c6cdd2', HOLZ = '#c99a5e', HOLZ2 = '#a97a44', CREME = '#f4e8cb', ROT = '#c23a2c';
/** Kiste innen: Mitte z, Boden y, halbe Breite, halbe Länge */
export const KISTE = { z: -.62, y: .41, w: .37, l: .45 };
/** Fahrersitz: Figur steht mit den Füßen bei (0, 0, SITZ) */
export const SITZ = .66;
function laufrad(R, r, speichen) { const b = new Bau(); b.ring(R - r, r, 0, 0, 0, GUMMI, 0, PI / 2, 30); b.ring(R - r * 2.2, r * .5, 0, 0, 0, STAHL, 0, PI / 2, 28); b.zyl(.03, .03, .11, 0, 0, 0, STAHL, 0, 0, PI / 2); for (let i = 0; i < speichen; i++) { const a = i / speichen * PI * 2; b.stab([(i % 2 ? .035 : -.035), 0, 0], [0, Math.sin(a) * (R - r * 2), Math.cos(a) * (R - r * 2)], .0045, '#dfe4e7', .0045, 4); } return b.netz(GLANZ()); }
export function baueRad() {
  const g = new THREE.Group(), k = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(k); // k: Aufbau (wackelt, neigt)
  const b = new Bau(), hz = SITZ + .42;
  // Rahmen: Unterrohr unter der Kiste, Sitzrohr, Streben
  b.rohr([[0, .96, -.02], [0, .62, .1], [0, .33, .06], [0, .3, -.2], [0, .3, -1.05], [0, .42, -1.2], [0, .62, -1.28]], .032, RAHMEN, 34).stab([0, .29, SITZ - .22], [0, .82, SITZ - .02], .026, RAHMEN).stab([0, .33, .08], [0, .29, SITZ - .22], .028, RAHMEN).stab([0, .78, .04], [0, .74, SITZ - .05], .024, RAHMEN);
  for (const s of [1, -1]) b.stab([s * .05, .33, hz], [s * .025, .76, SITZ], .011, RAHMEN).stab([s * .05, .33, hz], [s * .03, .29, SITZ - .22], .012, RAHMEN).stab([s * .06, .86, SITZ + .1], [s * .06, .86, hz + .26], .008, '#2c2f33').stab([s * .06, .86, hz + .16], [s * .055, .33, hz], .007, '#2c2f33');
  for (const z of [.12, .3, .48, .66]) b.box(.13, .012, .02, 0, .86, SITZ + z, '#2c2f33');
  b.stab([0, .8, SITZ - .02], [0, .94, SITZ + .01], .014, STAHL).kugel(.1, 0, .965, SITZ + .03, '#5b3a26', .95, .36, 1.35, 12).kugel(.05, 0, .96, SITZ - .11, '#5b3a26', .6, .5, 1.6, 8);
  // Schutzblech hinten, Rücklicht, Kettenkasten
  b.ring(.37, .022, 0, .33, hz, RAHMEN, 0, PI / 2, 22, PI * .95, PI * .12); b.box(.09, .045, .03, 0, .81, hz + .28, '#e03a2a'); b.box(.03, .07, .5, .07, .32, SITZ + .08, '#2c2f33');
  // Kiste: Bretter, Leisten, Beschläge
  const K = KISTE, W = K.w + .02, L = K.l + .02;
  b.box(W * 2, .03, L * 2, 0, K.y - .02, K.z, HOLZ2); for (const s of [1, -1]) { for (let i = 0; i < 3; i++) b.box(.024, .128, L * 2, s * (W + .012 + i * .012), K.y + .07 + i * .137, K.z, i % 2 ? HOLZ : '#d2a569', 0, 0, -s * .09); b.box(.04, .04, L * 2 + .07, s * (W + .05), K.y + .445, K.z, RAHMEN); for (const z of [-1, 1]) b.box(.035, .43, .05, s * (W + .035), K.y + .22, K.z + z * (L - .06), RAHMEN, 0, 0, -s * .09); }
  for (const z of [-1, 1]) { for (let i = 0; i < 3; i++) b.box(W * 2 + .06 + i * .024, .128, .024, 0, K.y + .07 + i * .137, K.z + z * (L + .005), i % 2 ? '#d2a569' : HOLZ); b.box(W * 2 + .14, .04, .04, 0, K.y + .445, K.z + z * (L + .02), RAHMEN); }
  // Lenksäule unter der Kiste, Halter vorn
  b.stab([.09, .3, .02], [.09, .3, -1.12], .009, '#2c2f33').box(.16, .05, .06, 0, .33, -1.1, RAHMEN);
  const fein = b.netz(GLANZ()); k.add(fein);
  // Schriftzug
  const tx = leinwand(512, 128, (c, w, h) => { c.fillStyle = CREME; c.fillRect(0, 0, w, h); c.strokeStyle = ROT; c.lineWidth = 7; c.strokeRect(9, 9, w - 18, h - 18); c.fillStyle = ROT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 62px "Avenir Next Condensed", "Arial Narrow", sans-serif'; c.fillText('KÄTHES KURIER', w / 2, 52); c.fillStyle = '#23423f'; c.font = 'italic 600 26px Georgia, serif'; c.fillText('Klingeln wird überbewertet', w / 2, 98); });
  const tm = new THREE.MeshStandardMaterial({ map: tx, roughness: .6 }); for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.78, .195), tm); p.position.set(s * (W + .058), K.y + .225, K.z); p.rotation.set(0, s * PI / 2, 0); p.rotateX(-.09); k.add(p); }
  // Lenker (dreht mit)
  const l = new Bau(); l.stab([0, .5, .02], [0, 1.02, .05], .016, STAHL).rohr([[-.27, 1.08, .06], [-.25, 1.09, 0], [-.1, 1.06, -.06], [.1, 1.06, -.06], [.25, 1.09, 0], [.27, 1.08, .06]], .013, STAHL, 24); for (const s of [1, -1]) l.stab([s * .262, 1.082, .0], [s * .275, 1.075, .13], .02, '#3b2a20'); l.kugel(.032, -.16, 1.11, -.03, '#e8d9a0', 1, .8, 1, 10).box(.05, .03, .05, .15, 1.1, -.03, '#26292d');
  const lenker = l.netz(GLANZ()); k.add(lenker);
  // Gabel vorn
  const gabel = new THREE.Group(); gabel.position.set(0, .62, -1.28); const f = new Bau(); for (const s of [1, -1]) f.stab([s * .045, .02, 0], [s * .055, -.37, -.1], .013, RAHMEN); f.stab([-.05, .02, 0], [.05, .02, 0], .018, RAHMEN).stab([0, -.02, 0], [0, .12, .02], .024, RAHMEN); f.ring(.275, .02, 0, -.37, -.1, RAHMEN, 0, PI / 2, 18, PI * .8, PI * .25).zyl(.055, .04, .08, 0, .1, -.05, '#2c2f33', PI / 2); gabel.add(f.netz(GLANZ()));
  const licht = new THREE.Mesh(new THREE.CircleGeometry(.05, 16), new THREE.MeshBasicMaterial({ color: '#fff2c8' })); licht.position.set(0, .1, -.095); licht.rotation.y = PI; gabel.add(licht);
  const rv = laufrad(.25, .026, 14); rv.position.set(0, -.37, -.1); gabel.add(rv); k.add(gabel); const rh = laufrad(.33, .024, 18); rh.position.set(0, .33, hz); k.add(rh);
  // Kurbel
  const kb = new Bau(); kb.ring(.09, .008, .06, 0, 0, STAHL, 0, PI / 2, 20).stab([.07, 0, 0], [.09, -.165, 0], .012, STAHL).stab([-.07, 0, 0], [-.09, .165, 0], .012, STAHL).box(.1, .025, .08, .14, -.165, 0, '#26292d').box(.1, .025, .08, -.14, .165, 0, '#26292d'); const kurbel = kb.netz(GLANZ()); kurbel.position.set(0, .29, SITZ - .22); k.add(kurbel);
  // Wimpel am Heck
  const st = new Bau(); st.stab([0, .86, hz + .2], [0, 1.75, hz + .3], .008, '#e9e4d6'); k.add(st.netz()); const wg = new THREE.PlaneGeometry(.34, .2, 6, 1); { const p = wg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 - (p.getX(i) + .17) / .34 * .85)); } wg.translate(.17, 0, 0); wg.rotateY(-PI / 2); const wimpel = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: '#f2b632', side: THREE.DoubleSide, roughness: .8 })); wimpel.position.set(0, 1.64, hz + .3); k.add(wimpel);
  return { g, k, lenker, gabel, rv, rh, kurbel, wimpel, texturen: [tx], mats: [tm, licht.material, wimpel.material] };
}

// ---------------------------------------------------------------- Ladung
/** Paket als Einheitswürfel (Kante 1) mit Klebeband; Farbe kommt je Stück aus instanceColor */
export function paketGeo() { const b = new Bau(); b.box(1, 1, 1, 0, 0, 0, '#c79a63'); b.box(1.012, 1.012, .17, 0, 0, 0, '#efe2bd'); b.box(.42, .012, .3, -.2, .506, .26, '#fbf6e6'); b.box(.2, .014, .03, -.24, .508, .3, '#443a30'); b.box(.28, .014, .03, -.2, .508, .22, '#443a30'); b.box(.16, .16, .012, .3, .28, .506, '#c23a2c'); return b.geo(); }
export function baueTinte() { const b = new Bau(); for (const s of [1, -1]) { b.box(.03, .2, .34, s * .19, .1, 0, HOLZ).box(.41, .2, .03, 0, .1, s * .16, '#d2a569'); } b.box(.4, .02, .34, 0, .01, 0, HOLZ2); for (let i = 0; i < 14; i++) b.box(.16, .02, .02, Math.sin(i * 2.4) * .1, .12 + (i % 3) * .012, Math.cos(i * 1.7) * .09, '#e6c96b', 0, i * 1.3, .2); const g = new Bau(); for (const [x, z] of [[-.09, -.06], [.09, -.05], [0, .07]]) g.zyl(.065, .07, .13, x, .17, z, '#1f3fae').zyl(.03, .06, .04, x, .255, z, '#2f55d8').zyl(.026, .026, .05, x, .295, z, '#8a5a34'); const o = new THREE.Group(); o.add(b.netz(), g.netz(GLANZ())); return o; }
export function baueKugel() { const b = new Bau(); b.kugel(.17, 0, 0, 0, '#5a2bb0', 1, 1, 1, 24); for (const [x, y] of [[-.035, .02], [.035, .02], [0, -.045]]) b.zyl(.018, .018, .02, x, y, -.163, '#120a22', PI / 2); b.ring(.168, .008, 0, 0, 0, '#f05fb0', .5, .4, 30).ring(.168, .006, 0, 0, 0, '#45c6e8', -.7, 1.3, 30); return b.netz(GLANZ()); }
export function baueHuhn() {
  const g = new THREE.Group(), b = new Bau(), W = '#f3ead8', O = '#e79a32', R = '#d8322c';
  b.kugel(.16, 0, .2, .02, W, .85, .88, 1.22, 14).kugel(.1, 0, .27, .17, W, .7, 1, .9, 10, -.5).kugel(.09, 0, .3, -.14, W, .8, 1.35, .85, 10, .25); for (let i = -1; i <= 1; i++) b.box(.02, .17, .08, i * .035, .36, .23, i ? '#d9c7a4' : '#b98d57', -.55, 0, -i * .25);
  for (const s of [1, -1]) b.stab([s * .055, .1, .02], [s * .06, .012, .02], .011, O).box(.055, .012, .1, s * .06, .008, -.01, O);
  const kopf = new THREE.Group(); kopf.position.set(0, .4, -.18); const k = new Bau(); k.kugel(.068, 0, .03, -.01, W, .9, 1, 1, 12).zyl(0, .024, .075, 0, .025, -.095, O, -PI / 2).kugel(.022, 0, .1, .005, R, .6, 1.2, 1).kugel(.026, 0, .108, -.03, R, .6, 1.3, 1).kugel(.02, 0, .09, .035, R, .6, 1.1, 1).kugel(.018, 0, -.018, -.07, R, .7, 1.3, .8); for (const s of [1, -1]) k.kugel(.014, s * .052, .045, -.045, '#16110c').kugel(.005, s * .064, .05, -.05, '#ffffff'); kopf.add(k.netz()); g.add(kopf);
  const flueg = [1, -1].map((s) => { const w = new Bau(); w.kugel(.13, s * .07, -.03, .03, '#e6d8bd', .28, .62, 1.05, 10).box(.02, .05, .16, s * .08, -.07, .1, '#c9ad7c', .3); const m = w.netz(); m.position.set(s * .1, .26, 0); g.add(m); return m; });
  g.add(b.netz()); return { g, kopf, flueg };
}

// ---------------------------------------------------------------- Dackel
export function baueHund(fell = '#8a4f2a', dunkel = '#5c3218', band = '#c23a2c') {
  const g = new THREE.Group(), leib = new THREE.Group(); g.add(leib); const b = new Bau();
  b.kugel(.15, 0, .3, -.18, fell, .95, 1, 1.15, 12).kugel(.135, 0, .29, .08, fell, .95, .95, 1.7, 12).kugel(.14, 0, .3, .28, fell, .95, 1, 1, 12).kugel(.1, 0, .24, -.2, dunkel, .9, .9, 1, 10); const r = b.netz(); leib.add(r);
  const kopf = new THREE.Group(); kopf.position.set(0, .4, -.3); const k = new Bau(); k.stab([0, -.08, .08], [0, .06, -.02], .075, fell, .065).ring(.074, .014, 0, -.02, .035, band, PI / 2 - .55, 0, 18).kugel(.09, 0, .09, -.04, fell, .9, .9, 1.1, 12).kugel(.055, 0, .06, -.15, fell, .85, .75, 1.7, 10).kugel(.025, 0, .075, -.245, '#17120f', 1.1, .9, .9, 8); for (const s of [1, -1]) k.kugel(.06, s * .085, .06, -.01, dunkel, .35, 1.35, .85, 10, 0, 0, s * .2).kugel(.016, s * .042, .125, -.115, '#17120f').kugel(.006, s * .046, .131, -.128, '#fff'); kopf.add(k.netz());
  const maul = new Bau(); maul.kugel(.04, 0, 0, -.06, '#7a2f2a', .8, .4, 1.7, 8).box(.035, .008, .07, 0, -.012, -.08, '#e2697a', .25); const mund = maul.netz(); mund.position.set(0, .03, -.08); kopf.add(mund); leib.add(kopf);
  // jedes Bein dreht um seine Hüfte: vorn links, vorn rechts, hinten links, hinten rechts
  const bn = [[-.085, -.22], [.085, -.22], [-.085, .29], [.085, .29]].map(([x, z]) => { const q = new Bau(); q.stab([0, .03, 0], [0, -.17, 0], .042, fell, .028).kugel(.04, 0, -.18, -.02, dunkel, .9, .6, 1.3, 8); const n = q.netz(); n.position.set(x, .22, z); leib.add(n); return n; });
  const s = new Bau(); s.stab([0, 0, 0], [0, .05, .22], .026, fell, .008); const schwanz = s.netz(); schwanz.position.set(0, .38, .4); leib.add(schwanz);
  return { g, leib, kopf, mund, beine: bn, schwanz };
}

// ---------------------------------------------------------------- Lieferwagen der Konkurrenz
export function baueWagen() {
  const g = new THREE.Group(), b = new Bau(), G = '#f0b429', D = '#2a2d31', F = '#2b3a42';
  b.box(1.9, 1.55, 3.1, 0, 1.38, .75, G).box(1.86, .22, 4.6, 0, .55, 0, D).box(1.86, .72, 1.5, 0, .95, -1.5, G).add(new THREE.BoxGeometry(1.8, .85, 1.05), G, new THREE.Matrix4().makeTranslation(0, 1.6, -1.12)).box(1.62, .62, .06, 0, 1.66, -1.68, F, .32).box(1.9, .14, 3.12, 0, 1.2, .75, ROT);
  for (const s of [1, -1]) { b.box(.03, .5, .7, s * .905, 1.62, -1.15, F).box(.28, .16, .06, s * .66, .98, -2.27, '#fff3cf').box(.16, .3, .06, s * .8, 1.1, 2.31, '#c8281e').box(.09, .2, .14, s * 1.02, 1.5, -1.5, D); for (const z of [-1.45, 1.4]) { b.zyl(.36, .36, .24, s * .86, .36, z, '#191a1c', 0, 0, PI / 2, 18).zyl(.19, .19, .26, s * .87, .36, z, '#c9ced2', 0, 0, PI / 2, 14); } }
  b.box(1.2, .2, .05, 0, .72, -2.27, '#1d1f22').box(1.7, .16, .1, 0, .5, -2.3, '#3b3f44').box(1.7, .16, .1, 0, .5, 2.3, '#3b3f44').box(.02, 1.3, .03, 0, 1.4, 2.31, '#b9861c'); g.add(b.netz(GLANZ()));
  const tx = leinwand(512, 200, (c, w, h) => { c.fillStyle = '#f0b429'; c.fillRect(0, 0, w, h); c.fillStyle = '#b42318'; c.textAlign = 'center'; c.font = 'italic 900 84px "Avenir Next Condensed", "Arial Narrow", sans-serif'; c.fillText('BLITZ & WEG', w / 2, 92); c.fillStyle = '#23262a'; c.font = '600 32px "Avenir Next", Arial, sans-serif'; c.fillText('Wir waren da. Sie nicht.', w / 2, 146); }), tm = new THREE.MeshStandardMaterial({ map: tx, roughness: .5 });
  for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.05), tm); p.position.set(s * .957, 1.62, .75); p.rotation.y = s * PI / 2; g.add(p); }
  return { g, texturen: [tx], mats: [tm] };
}

// ---------------------------------------------------------------- Ziele: Haustür mit Stufe, Balkon. Lokale Achsen: Wand bei z = 0, Straße bei +z, x längs der Wand
const TUER = ['#2f5d54', '#7c2f2a', '#2b4a74', '#8a6a2f', '#5b3f6e', '#3f6b3a', '#9b4a26', '#37474f'];
export function baueTuer(b, basis, i, stufe) {
  b.basis = basis; const f = TUER[i % TUER.length], st = '#cfc4ad', s2 = '#b9ad95';
  b.box(1.98, 2.86, .5, 0, 1.43 + stufe, -.1, st).box(2.14, .16, .62, 0, 2.92 + stufe, -.06, s2).box(1.3, .12, .66, 0, 3.05 + stufe, -.06, st); // Gewände mit Verdachung
  b.box(1.36, 2.3, .06, 0, 1.15 + stufe, .165, '#1f1a16').box(1.28, 2.22, .06, 0, 1.12 + stufe, .185, f); for (const s of [1, -1]) { b.box(.48, .8, .03, s * .31, .56 + stufe, .222, f, 0, 0, 0).box(.4, .7, .03, s * .31, .56 + stufe, .235, new THREE.Color(f).multiplyScalar(.78)).box(.48, .92, .03, s * .31, 1.56 + stufe, .222, new THREE.Color(f).multiplyScalar(.85)).box(.38, .8, .03, s * .31, 1.56 + stufe, .235, '#33464c'); }
  b.box(.03, 2.2, .04, 0, 1.12 + stufe, .225, new THREE.Color(f).multiplyScalar(.6)).kugel(.035, .07, 1.04 + stufe, .27, '#d9ae4a').box(1.28, .34, .05, 0, 2.43 + stufe, .19, '#2c3b40');
  b.box(1.9, stufe * 2 + .3, 1.36, 0, -.15 + .001, .62, st).box(2.3, .3 + stufe, 1.72, 0, -.09 - stufe / 2, .76, s2); // Stufen (zweite fast bodengleich)
  // Blumenkübel und Laterne
  for (const s of [1, -1]) { b.zyl(.2, .15, .36, s * 1.28, .18, .5, '#a65a3a', 0, 0, 0, 12); for (let k = 0; k < 7; k++) b.kugel(.13, s * 1.28 + Math.sin(k * 2.1 + i) * .13, .46 + (k % 3) * .09, .5 + Math.cos(k * 1.7) * .13, k % 3 ? '#4f7f38' : ['#d8483c', '#f2c33b', '#e88bb0', '#f4f0e4'][(k + i) % 4], 1, .9, 1, 7); }
  b.box(.05, .05, .3, 1.2, 2.5, .2, '#26292c').zyl(.09, .06, .22, 1.2, 2.36, .36, '#ffe7ae', 0, 0, 0, 8).zyl(.02, .12, .1, 1.2, 2.52, .36, '#26292c', 0, 0, 0, 8);
  b.basis = null;
}
export const BALKON = { y: 3.3, w: 3, d: 1.35 };
export function baueBalkon(b, basis, i, y) {
  b.basis = basis; const { w, d } = BALKON, st = '#d6ccb6', E2 = '#24302f';
  b.box(w, .16, d + .12, 0, y - .08, d / 2 - .02, st).box(w + .1, .07, .1, 0, y - .02, d + .02, '#bfb399'); for (const s of [-1, 1]) b.box(.18, .5, .7, s * w * .36, y - .38, .3, st).box(.17, .22, .34, s * w * .36, y - .26, .72, st);
  b.box(1.5, 2.45, .36, 0, y + 1.2, -.02, '#e9e1cd').box(1.24, 2.24, .05, 0, y + 1.12, .17, TUER[(i + 3) % TUER.length]); for (const s of [-1, 1]) b.box(.48, 1.7, .03, s * .3, y + 1.28, .205, '#35474e').box(.5, .03, .04, s * .3, y + 1.2, .22, '#e9e1cd'); for (const s of [-1, 1]) for (let k = 0; k < 9; k++) b.box(.44, .1, .035, s * 1.02, y + .42 + k * .21, .06, '#4b7065', -.4); for (const s of [-1, 1]) b.box(.5, 2, .03, s * 1.02, y + 1.25, .03, '#3d5d54');
  // Geländer
  b.box(w, .05, .06, 0, y + .92, d, E2).box(w, .03, .03, 0, y + .1, d, E2); for (const s of [-1, 1]) b.box(.05, .05, d, s * (w / 2 - .02), y + .92, d / 2, E2).box(.03, .03, d, s * (w / 2 - .02), y + .1, d / 2, E2); for (let k = 0; k <= 16; k++) b.box(.018, .84, .018, -w / 2 + .03 + k * (w - .06) / 16, y + .5, d, E2); for (const s of [-1, 1]) for (let k = 1; k < 7; k++) b.box(.018, .84, .018, s * (w / 2 - .02), y + .5, k * d / 7, E2);
  // Blumenkästen außen am Geländer
  for (const s of [-1, 1]) { b.box(1.1, .2, .2, s * .74, y + .78, d + .13, '#8d4a2f'); for (let k = 0; k < 9; k++) b.kugel(.1, s * .74 - .48 + k * .12, y + .93 + (k % 2) * .05, d + .14 + Math.sin(k * 2.3) * .04, k % 3 === 1 ? '#4f7f38' : i % 2 ? (k % 2 ? '#e2453a' : '#f06a58') : (k % 2 ? '#d86fb4' : '#f2e4f0'), 1, .85, 1, 7); }
  b.basis = null;
}
/** Straßenschild "Einbahnstraße" (blau) oder "Verbot der Einfahrt" (rot) an einem Pfosten, Blick nach +z */
export function baueSchild(b, basis, verboten) { b.basis = basis; b.zyl(.035, .035, 2.7, 0, 1.35, 0, '#aeb4b8', 0, 0, 0, 8); if (verboten) b.zyl(.34, .34, .02, 0, 2.5, .05, '#f2f2ee', PI / 2, 0, 0, 28).zyl(.31, .31, .022, 0, 2.5, .055, '#c4221c', PI / 2, 0, 0, 28).box(.46, .11, .012, 0, 2.5, .072, '#f6f6f2'); else { b.box(1.02, .34, .02, 0, 2.5, .05, '#f2f2ee').box(.98, .3, .022, 0, 2.5, .055, '#1d55a8').box(.6, .07, .012, -.05, 2.5, .072, '#f6f6f2').add(new THREE.ConeGeometry(.12, .2, 3), '#f6f6f2', b.m(.32, 2.5, .072, 0, 0, -PI / 2, 1, 1, .06)); } b.basis = null; }

/** Hausnummern, Fußmatten: ein Bild für alle. Gibt Textur und UV-Fenster je Ziel zurück */
export function schilderBild(ziele) {
  const Z = 128, tex = leinwand(1024, Z * ziele.length, (c) => {
    c.textAlign = 'center'; c.textBaseline = 'middle';
    ziele.forEach((z, i) => { const y = i * Z;
      c.fillStyle = '#1b4d92'; c.fillRect(0, y, 512, Z); c.strokeStyle = '#f4f2ea'; c.lineWidth = 6; c.strokeRect(8, y + 8, 496, Z - 16); c.fillStyle = '#f7f5ee'; let n = 62; const s = z.strasse + ' ' + z.nr; do c.font = `800 ${n}px "Avenir Next Condensed", "Arial Narrow", sans-serif`; while (c.measureText(s).width > 460 && --n > 24); c.fillText(s, 256, y + Z / 2 + 3);
      c.fillStyle = ['#8a5a2e', '#4d5a3a', '#6b3a34', '#44505a'][i % 4]; c.fillRect(512, y, 512, Z); c.fillStyle = 'rgba(0,0,0,.16)'; for (let k = 0; k < 90; k++) c.fillRect(512 + k * 5.7, y, 2, Z); c.strokeStyle = '#e8dcc0'; c.lineWidth = 7; c.strokeRect(526, y + 13, 484, Z - 26); c.fillStyle = '#f0e6cd'; n = 58; do c.font = `800 ${n}px "Avenir Next Condensed", "Arial Narrow", sans-serif`; while (c.measureText(z.matte).width > 440 && --n > 20); c.fillText(z.matte, 768, y + Z / 2 + 3); });
  }); return { tex, uv: (i, matte) => [matte ? .5 : 0, 1 - (i + 1) / ziele.length, matte ? 1 : .5, 1 - i / ziele.length] };
}
/** Fläche mit UV-Fenster */
export function flaeche(w, h, [u0, v0, u1, v1], m) { const g = new THREE.PlaneGeometry(w, h), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) ? u1 : u0, a.getY(i) ? v1 : v0); return g.applyMatrix4(m); }
export { mergeGeometries, THREE };
/** Gelber Briefkasten an der Hauswand mit Aufkleber „Keine Werbung" (z zeigt zur Straße) */
export function baueKasten(b, basis, i) {
  b.basis = basis; const G = ['#f2c22e', '#efb81f'][i % 2]; b.box(.44, .5, .24, 0, 1.0, .15, G).box(.48, .05, .29, 0, 1.27, .16, '#d99f14', .16).box(.3, .035, .012, 0, 1.15, .275, '#2a2622').box(.36, .012, .02, 0, 1.18, .28, '#fff1c0'); b.box(.2, .1, .008, .06, .95, .274, '#fbf7ea').box(.14, .014, .004, .06, .965, .28, '#b5392b').box(.1, .012, .004, .06, .94, .28, '#4a4038'); b.zyl(.018, .018, .02, -.15, .88, .275, '#7a6a4a', PI / 2, 0, 0, 8); b.box(.1, .12, .05, 0, .72, .05, '#8a8478'); b.basis = null;
}

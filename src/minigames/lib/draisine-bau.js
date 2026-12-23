// Modelle für das Handhebel-Derby: Draisinen, Kühe, Kohle, Weichen, Tafeln, Federbetten, Züge. Modellraum: vorn = -z, y über Schienenoberkante.
import * as THREE from 'three';
import { Bau, Gleis, klemm, lerp, glatt } from './zugdach-bau.js';

export const DECK = .52, DREH = .95, ARM = .86, STAND = 1.2, RAD = .27; // DREH = Hebellager über dem Deck, STAND = Fußpunkt der Leute vor und hinter dem Lager
const EISEN = '#3f4347', STAHL = '#9ba1a6', HOLZ = '#a57c4b', HELL = '#c79f66';

// --- Strecke: zwei Gleise nebeneinander. s in m auf Gleis 0, l = 0 (rechts) … 1 (links) ---
export class Strecke {
  constructor(a, b, von, bis) { this.g = new Gleis(a, von, bis); const B = new Gleis(b), p = new THREE.Vector3(), q = new THREE.Vector3(); this.von = von; this.u = []; this.y = []; for (let s = von; s <= bis; s += 5) { this.g.at(s, p); const n = B.nahe(p.x, p.z), h = this.g.heading(s); B.at(n.s, q); this.u.push(klemm((q.x - p.x) * Math.cos(h) - (q.z - p.z) * Math.sin(h), -14, 14)); this.y.push(q.y - p.y); } }
  _t(t, s) { const f = klemm((s - this.von) / 5, 0, t.length - 1.001), i = f | 0; return t[i] + (t[i + 1] - t[i]) * (f - i); }
  /** Abstand des linken Gleises (negativ = links) */
  breit(s) { return this._t(this.u, s); }
  at(s, l, out, u = 0, v = 0) { return this.g.at(s, out, l * this.breit(s) + u, l * this._t(this.y, s) + v); }
  /** Kurs; dl = Änderung von l je Meter */
  kurs(s, dl = 0) { return this.g.heading(s) - Math.atan(dl * this.breit(s)); }
  nick(s) { return Math.atan(this.g.steigung(s)); }
}

// --- Tafeln: ein Bild für alle Schriften ---
const TX = ['1000', '800', '600', '400', '200', 'H', 'Gefälle.|Glaub’s einfach.', '5', 'START', 'Achtung,|Kühe', 'Wackelschiene|seit 1911', 'Pfeifen!', 'BRIGADE|FEIERABEND', 'KÄTHES ECK|liefert aus', 'Bitte nicht|kuppeln', 'Fast da'];
export function tafelBild() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  TX.forEach((t, i) => { const x = i % 4 * 256, y = (i >> 2) * 128, z = t.split('|'), art = i === 5 ? ['#fbf8ee', '#16181a'] : i === 7 ? ['#f7c421', '#16181a'] : i === 12 ? ['#7d2a24', '#f4ead2'] : i === 13 ? ['#1f5a50', '#f7e9c4'] : i === 9 || i === 10 ? ['#f7c421', '#16181a'] : ['#f4efe0', '#23262a']; g.fillStyle = art[0]; g.fillRect(x, y, 256, 128); g.strokeStyle = art[1]; g.lineWidth = 7; g.strokeRect(x + 8, y + 8, 240, 112); g.fillStyle = art[1]; let s = z.length > 1 ? 40 : 92; do g.font = `800 ${s}px "Helvetica Neue",Arial,sans-serif`; while (z.some((q) => g.measureText(q).width > 214) && --s > 8); z.forEach((q, k) => g.fillText(q, x + 128, y + 66 + (k - (z.length - 1) / 2) * s * 1.12)); });
  g.fillStyle = '#b5392b'; g.fillRect(0, 512, 1024, 128); g.fillStyle = '#f7e9c4'; g.fillRect(0, 520, 1024, 5); g.fillRect(0, 627, 1024, 5); let s = 78; do g.font = `800 ${s}px "Helvetica Neue",Arial,sans-serif`; while (g.measureText('WITTENBERGER HANDHEBEL-DERBY').width > 960 && --s > 8); g.fillText('WITTENBERGER HANDHEBEL-DERBY', 512, 578);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: .7, side: THREE.DoubleSide });
}
/** Schildfläche Nummer i (16 = Banner) */
export function schild(i, w, h, mat) { const g = new THREE.PlaneGeometry(w, h), a = g.attributes.uv; for (let k = 0; k < 4; k++) { const u = a.getX(k), v = a.getY(k); if (i > 15) a.setXY(k, u, v * .2); else a.setXY(k, (i % 4 + u) / 4, 1 - ((i >> 2) + 1 - v) * .2); } const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; }
export function mast(i, w, h, hoch, T, mat) { const o = new THREE.Group(), b = new Bau(); b.rohr(.045, .045, hoch, 0, -.6, -.04, '#8b9196', { seg: 8 }); b.box(w + .06, h + .06, .03, 0, hoch - .6 - h - .03, -.03, '#5b6065'); o.add(b.netz(T.matt)); const s = schild(i, w, h, mat); s.position.set(0, hoch - .6 - h / 2, 0); o.add(s); return o; }

// --- Draisine ---
/** gast = die von Horst und Günter. -> { o, wipp, raeder, kamin, glut } */
export function draisine(gast, T, mat) {
  const o = new THREE.Group(), b = new Bau(), L = 3.3, F = gast ? '#7d2a24' : '#1f6a5c', F2 = gast ? '#e2c27a' : '#f0d9a0';
  for (const x of [-.5, .5]) b.box(.1, .15, L, x, DECK - .2, 0, F); for (const z of [-L / 2 + .05, -.55, .55, L / 2 - .05]) b.box(1.2, .13, .1, 0, DECK - .19, z, F);
  for (let i = 0; i < 17; i++) b.box(1.52, .05, .18, 0, DECK - .05, -L / 2 + .1 + i * (L - .2) / 16, i % 3 ? HOLZ : HELL, { y: (i * 37 % 5 - 2) * .004 });
  for (const s of [1, -1]) { b.box(.05, .07, L, s * .77, DECK - .06, 0, F2); for (const z of [-.85, .85]) { b.box(.16, .2, .26, s * .62, RAD - .06, z, EISEN); b.box(.1, .1, .5, s * .62, RAD + .12, z, EISEN); } }
  // Bock für den Hebel
  for (const s of [1, -1]) { b.stab([s * .3, DECK, .42], [s * .1, DECK + DREH + .02, 0], .035, F); b.stab([s * .3, DECK, -.42], [s * .1, DECK + DREH + .02, 0], .035, F); b.stab([s * .22, DECK + .36, .27], [s * .22, DECK + .36, -.27], .02, EISEN); } b.rohr(.05, .05, .34, 0, DECK + DREH, 0, STAHL, { achse: 'x', seg: 12 }); b.box(.26, .24, .4, 0, DECK, .1, EISEN); b.rohr(.16, .16, .08, .2, DECK + .2, .1, STAHL, { achse: 'x', seg: 16 });
  // Trittkante und Griffbügel, damit keiner runterkippt
  for (const z of [-L / 2 + .04, L / 2 - .04]) b.box(1.5, .06, .06, 0, DECK, z, F2);
  const r = { o, kamin: new THREE.Vector3(.53, DECK + 1.62, .28) };
  if (!gast) { // Hilfskessel aus Käthes Küche, Kohlenkiste, Kuhfänger, Wimpel
    b.rohr(.2, .2, .74, .53, DECK + .08, .28, ['#2f3336', '#4d5357'], { seg: 18 }); b.rohr(.21, .21, .05, .53, DECK + .2, .28, '#c9973a', { seg: 18 }); b.rohr(.21, .21, .05, .53, DECK + .66, .28, '#c9973a', { seg: 18 }); b.kugel(.2, .53, DECK + .82, .28, '#c9973a', { sy: .55, seg: 14 }); b.rohr(.06, .055, .72, .53, DECK + .86, .28, '#26292b', { seg: 12 }); b.rohr(.06, .1, .12, .53, DECK + 1.54, .28, '#26292b', { seg: 12 }); b.rohr(.07, .07, .02, .33, DECK + .56, .28, '#f4f0e2', { achse: 'x', seg: 14 }); b.box(.02, .16, .2, .325, DECK + .22, .28, '#ff8b32'); for (const z of [.12, .44]) b.box(.06, .1, .06, .53, DECK, z, EISEN);
    b.box(.42, .3, .5, -.52, DECK, .3, ['#6b4b2c', '#8c6539']); for (let i = 0; i < 12; i++) b.geo(new THREE.IcosahedronGeometry(.075 + i % 3 * .015, 0), i % 2 ? '#1c1d20' : '#2c2e33', -.52 + (i % 3 - 1) * .12, DECK + .31 + i % 2 * .03, .3 + ((i / 3 | 0) - 1.5) * .11, { x: i, y: i * 2 });
    for (let i = 0; i < 9; i++) { const x = -.8 + i * .2; b.stab([x, .1, -2.42 + Math.abs(x) * .42], [x * .82, DECK + .02, -L / 2], .03, i % 2 ? '#c8372a' : '#f4efe2'); } b.stab([-.8, .1, -2.08], [0, .1, -2.42], .035, '#c8372a'); b.stab([.8, .1, -2.08], [0, .1, -2.42], .035, '#c8372a');
    b.rohr(.02, .02, 1.7, -.7, DECK, L / 2 - .12, HOLZ, { seg: 6 }); b.geo(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -.34, 0, 0, -.17, .62, 0, -.34, 0, 0, 0, 0, 0, -.17, .62], 3)).setAttribute('normal', new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0], 3)), '#ffcf3f', -.7, DECK + 1.68, L / 2 - .1);
  } else { // Klappstühle, Thermoskanne, Gartenzwerg, Sonnenschirm, Kühlbox
    for (const s of [1, -1]) { const f = s > 0 ? '#3f7a4a' : '#c78a2e'; for (let i = 0; i < 5; i++) b.box(.03, .5, .07, s * .73, DECK + .05, -.16 + i * .1, i % 2 ? '#f1ead8' : f); for (const z of [-.22, .28]) b.stab([s * .75, DECK, z], [s * .69, DECK + .82, z], .016, STAHL); }
    b.rohr(.065, .065, .26, .5, DECK, .72, '#c23b2c', { seg: 12 }); b.rohr(.05, .05, .07, .5, DECK + .26, .72, '#e9e4d4', { seg: 12 }); b.box(.4, .28, .3, -.5, DECK, .74, ['#2f74a8', '#3d8cc4']); b.box(.42, .05, .32, -.5, DECK + .28, .74, '#f2efe6');
    const zx = -.52, zz = -1.42; b.rohr(.09, .07, .16, zx, DECK, zz, '#2f5da0', { seg: 10 }); b.kugel(.075, zx, DECK + .22, zz, '#eebd98', { seg: 10 }); b.rohr(.09, .005, .2, zx, DECK + .24, zz, '#c8302a', { seg: 10 }); b.kugel(.07, zx, DECK + .17, zz - .035, '#f7f4ea', { sy: 1.1, sz: .7, seg: 8 }); b.stab([zx + .1, DECK, zz - .06], [zx + .1, DECK + .32, zz - .06], .012, HOLZ);
    b.stab([.62, DECK, -.02], [.62, DECK + 2.05, -.02], .02, '#e9e4d4'); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, c = (i + 1) / 8 * Math.PI * 2, R = 1.02, y0 = DECK + 1.86, y1 = DECK + 2.1, p = [.62, y1, -.02], q = [.62 + Math.cos(a) * R, y0, -.02 + Math.sin(a) * R], w = [.62 + Math.cos(c) * R, y0, -.02 + Math.sin(c) * R], g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...p, ...w, ...q, ...p, ...q, ...w], 3)); g.computeVertexNormals(); b.geo(g, i % 2 ? '#f3ead0' : '#c8472f'); }
    r.kamin.set(.5, DECK + .36, .72); // Thermoskanne, dampft im Endspurt
  }
  o.add(b.netz(T.matt)); const n1 = schild(gast ? 12 : 13, .92, .3, mat), n2 = n1.clone(); n1.position.set(0, DECK - .14, L / 2 + .012); n2.rotation.y = Math.PI; n2.position.set(0, DECK - .14, -L / 2 - .012); o.add(n1); if (gast) o.add(n2);
  // Räder
  r.raeder = [-.85, .85].map((z) => { const w = new Bau(); w.rohr(.035, .035, 1.5, 0, 0, 0, STAHL, { achse: 'x', seg: 8 }); for (const s of [1, -1]) { const x = s * .75; w.ring(RAD - .03, .035, x, 0, 0, STAHL, { seg: 22 }); w.ring(RAD + .012, .014, x - s * .05, 0, 0, STAHL, { seg: 22 }); w.rohr(.07, .07, .12, x, 0, 0, F, { achse: 'x', seg: 10 }); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; w.stab([x, Math.sin(a) * .05, Math.cos(a) * .05], [x, Math.sin(a) * (RAD - .04), Math.cos(a) * (RAD - .04)], .018, F, 5); } } const m = w.netz(T.blech); m.position.set(0, RAD, z); o.add(m); return m; });
  // Hebel
  const h = new Bau(); h.box(.09, .11, 1.56, 0, -.055, 0, F); for (const s of [1, -1]) { h.box(.12, .13, .12, 0, -.065, s * .8, EISEN); h.rohr(.024, .024, .94, 0, 0, s * ARM, HELL, { achse: 'x', seg: 10 }); for (const x of [-.45, .45]) h.kugel(.034, x, 0, s * ARM, '#c9973a', { seg: 8 }); } r.wipp = h.netz(T.matt); r.wipp.position.set(0, DECK + DREH, 0); o.add(r.wipp); return r;
}

// --- Vieh ---
export function kuh(T, art = 0) {
  const o = new THREE.Group(), b = new Bau(), [A, F] = [['#f4efe6', '#2b2623'], ['#b4703d', '#f1e6d2'], ['#f4efe6', '#8a4a2a']][art % 3];
  b.kugel(.5, 0, 1.0, 0, [A, A], { sx: .86, sy: .84, sz: 1.72, seg: 18 }); b.kugel(.4, 0, 1.12, .52, A, { sx: .95, sy: .9, seg: 14 }); b.kugel(.38, 0, 1.08, -.55, A, { sx: .92, sy: .95, seg: 14 });
  for (const [x, y, z, r, q] of [[.3, 1.18, .1, .26, 1.3], [-.33, 1.1, .42, .24, 1.1], [-.28, 1.22, -.32, .22, 1.4], [.32, 1.02, -.5, .19, 1.1], [.06, 1.36, .28, .22, 1.4]]) b.kugel(r, x, y, z, F, { sx: x > .2 || x < -.2 ? .62 : 1, sy: x > -.1 && x < .1 ? .42 : .8, sz: q, seg: 10 });
  for (const x of [-.24, .24]) for (const z of [-.56, .56]) { b.rohr(.075, .11, .62, x, .1, z, A, { seg: 9 }); b.rohr(.085, .08, .12, x, 0, z, '#3a3029', { seg: 9 }); } b.kugel(.17, 0, .62, .38, '#eeb0a0', { sy: .8, seg: 10 }); for (const x of [-.06, .06]) b.rohr(.02, .025, .09, x, .43, .38, '#e59c8c', { seg: 6 }); b.stab([0, 1.25, .86], [.05, .62, .98], .025, A); b.kugel(.06, .05, .58, .98, F, { sy: 1.6, seg: 7 }); o.add(b.netz(T.matt));
  const k = new THREE.Group(), h = new Bau(); h.stab([0, -.05, .28], [0, .1, -.1], .17, A, 10); h.kugel(.21, 0, .18, -.22, A, { sx: .8, sy: .95, sz: 1.1, seg: 12 }); h.kugel(.15, 0, .08, -.43, '#eeb7a6', { sx: 1.0, sy: .8, seg: 10 }); for (const s of [1, -1]) { h.kugel(.022, s * .06, .1, -.565, '#6b3f36', { seg: 6 }); h.kugel(.04, s * .13, .24, -.34, '#fff', { seg: 8 }); h.kugel(.027, s * .15, .24, -.365, '#17120f', { seg: 7 }); h.kugel(.1, s * .27, .24, -.14, F, { sx: 1.3, sy: .5, sz: .7, seg: 8, r: { z: s * -.3 } }); h.stab([s * .1, .34, -.16], [s * .2, .5, -.2], .026, '#e8dcc0', 6); } h.kugel(.12, 0, .36, -.18, F, { sy: .6, seg: 8 }); h.rohr(.05, .065, .1, 0, -.2, -.02, '#c9973a', { seg: 9 }); h.ring(.17, .018, 0, -.03, .08, '#7d2a24', { achse: 'z', seg: 14 }); k.add(h.netz(T.matt)); k.position.set(0, 1.28, -.86); o.add(k); return { o, kopf: k };
}
export function kohle(T) { const b = new Bau(); b.box(1.0, .1, .8, 0, -.1, 0, '#7a5530'); for (let i = 0; i < 20; i++) { const a = i * 2.4, r = .36 * Math.sqrt(1 - i / 22); b.geo(new THREE.IcosahedronGeometry(.13 + i % 4 * .02, 0), i % 3 ? '#1b1c1f' : '#33363c', Math.cos(a) * r, .04 + i * .017, Math.sin(a) * r * .8, { x: i, y: i * 3 }); } b.box(.5, .025, .025, .3, .38, .1, HOLZ, { z: .5 }); return b.geometrie(); }
export function busch() { const b = new Bau(), F = ['#4f7d34', '#5d9040', '#44702e', '#6b9c49']; for (let i = 0; i < 15; i++) { const a = i * 2.4, r = i ? .5 + i % 4 * .28 : 0; b.geo(new THREE.IcosahedronGeometry(.52 + i % 3 * .14, 1), [F[2], F[i % 4]], Math.cos(a) * r, .22 + (i % 3) * .24, Math.sin(a) * r, { y: i }); } for (let i = 0; i < 16; i++) { const a = i * 1.7, r = 1.1 + i % 3 * .15; b.kugel(.05, Math.cos(a) * r, .5 + i % 5 * .16, Math.sin(a) * r, '#f3eff6', { seg: 5 }); } return b.geometrie(); }
/** eine Feder, flach und leicht gebogen, Länge rund 1,5 */
export function feder() { const g = new THREE.PlaneGeometry(1, 1.5, 2, 6).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getZ(i) / 1.5 + .5, b = .1 + .75 * Math.sin(Math.min(1, v * 1.15) * Math.PI) ** .7, x = p.getX(i) * b; p.setXYZ(i, x, (v - .5) ** 2 * .7 + Math.abs(x) * .25, p.getZ(i)); } g.computeVertexNormals(); return g; }
/** Prellbock aus Federbetten */
export function betten(T) { const o = new THREE.Group(), F = ['#f6f2e8', '#c9daea', '#f0cfc4', '#f6f2e8', '#d9e4c8', '#eadcb4'], l = []; for (let i = 0; i < 16; i++) { const b = new Bau(), f = F[i % 6]; b.geo(polster(.98, .3, .72), [f, '#fffdf6'], 0, 0, 0); for (const z of [-.2, 0, .2]) if (i % 2) b.geo(polster(1.0, .305, .05), '#8fb0cc', 0, 0, z); const m = b.netz(T.matt), r = i < 6 ? 0 : i < 11 ? 1 : i < 14 ? 2 : 3, k = i - [0, 6, 11, 14][r]; m.position.set((k % 3 - 1) * .74 * (r > 1 ? .7 : 1) + (r % 2) * .16, r * .32 + .14, k > 2 ? -.7 : .05 + r * -.1); m.rotation.set((i * 7 % 5 - 2) * .05, i * 1.3 % .8 - .4, (i * 3 % 5 - 2) * .06); m.userData.p = m.position.clone(); m.userData.r = m.rotation.clone(); o.add(m); l.push(m); } const b = new Bau(); b.box(2.6, .9, .2, 0, 0, -1.5, ['#6b4b2c', '#8c6539']); for (const s of [1, -1]) b.stab([s * 1.1, 0, -2.4], [s * 1.1, 1.1, -1.55], .07, '#6b4b2c'); for (let i = 0; i < 6; i++) b.box(.42, .24, .03, -1.05 + i * .42, .6, -1.385, i % 2 ? '#c8372a' : '#f4efe2'); o.add(b.netz(T.matt)); return { o, teile: l }; }
function polster(w, h, d) { const g = new THREE.SphereGeometry(1, 16, 10), p = g.attributes.position, f = (v) => Math.sign(v) * Math.abs(v) ** .5; for (let i = 0; i < p.count; i++) { const x = f(p.getX(i)), y = p.getY(i), z = f(p.getZ(i)), r = Math.max(Math.abs(x), Math.abs(z)); p.setXYZ(i, x * w / 2, Math.sign(y) * Math.abs(y) ** .8 * h / 2 * (1.15 - r * .3), z * d / 2); } g.computeVertexNormals(); return g; }

// --- Weichen ---
/** Doppelte Gleisverbindung zwischen beiden Gleisen von s0 bis s0 + lang */
export function ueberleitung(st, s0, lang, T) {
  const b = new Bau(), o = new THREE.Group(), M = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3(); st.at(s0 + lang / 2, .5, M); o.position.copy(M);
  for (let i = 0; i < 17; i++) { const s = s0 + (i + .5) * lang / 17; st.at(s, .5, P, 0, -.21); b.box(Math.abs(st.breit(s)) - .9, .13, .24, P.x - M.x, P.y - M.y, P.z - M.z, i % 2 ? '#5f4a36' : '#6d553d', { y: st.kurs(s) }); }
  for (const r of [0, 1]) for (const x of [-.7525, .7525]) for (let i = 0; i < 14; i++) { const t0 = i / 14, t1 = (i + 1) / 14, l0 = glatt(0, 1, t0), l1 = glatt(0, 1, t1), a = s0 + t0 * lang, c = s0 + t1 * lang; st.at(a, r ? 1 - l0 : l0, P, x, -.075); st.at(c, r ? 1 - l1 : l1, Q, x, -.075); const L = P.distanceTo(Q); b.box(.07, .082, L + .02, (P.x + Q.x) / 2 - M.x, (P.y + Q.y) / 2 - M.y, (P.z + Q.z) / 2 - M.z, ['#6a4a38', '#b9bfc3'], { y: Math.atan2(P.x - Q.x, P.z - Q.z) }); }
  const m = b.netz(T.blech); m.castShadow = false; o.add(m); return o;
}
/** Weichenlaterne: Pfosten und drehbarer Kopf */
export function laterne(T) { const o = new THREE.Group(), b = new Bau(), k = new Bau(), l = new Bau(); b.box(.5, .12, .5, 0, -.4, 0, '#8f8a80'); b.rohr(.04, .04, .75, 0, -.35, 0, EISEN, { seg: 8 }); b.stab([0, -.1, 0], [.46, .22, 0], .025, EISEN); b.rohr(.1, .1, .16, .46, .18, 0, '#f4efe2', { achse: 'x', seg: 12 }); k.box(.3, .34, .3, 0, 0, 0, '#1b1d1f'); k.box(.36, .04, .36, 0, .34, 0, EISEN); l.box(.2, .2, .01, 0, .07, .152, '#fff6d8'); l.box(.2, .2, .01, 0, .07, -.152, '#fff6d8'); for (const s of [1, -1]) { l.box(.01, .08, .22, s * .152, .13, 0, '#ffb21e'); l.box(.01, .16, .08, s * .152, .09, .07, '#ffb21e'); } const kopf = new THREE.Group(); kopf.position.y = .42; kopf.add(k.netz(T.matt), l.netz(T.licht, false)); o.add(b.netz(T.matt), kopf); return { o, kopf }; }
export function pfeil() { const s = new THREE.Shape([[-.42, 0], [0, .62], [.42, 0], [.42, .5], [0, 1.12], [-.42, .5]].map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); return g; }

// --- Start und Ziel ---
export function starttor(st, s, T, mat) { const o = new THREE.Group(), b = new Bau(), br = st.breit(s), r = 3.1, l = br - 3.1, w = r - l, m = (r + l) / 2; for (const x of [r, l]) { b.rohr(.09, .07, 6.4, x, -.7, 0, HOLZ, { seg: 9 }); b.kugel(.14, x, 5.75, 0, '#c9973a', { seg: 9 }); b.box(.5, .4, .5, x, -.8, 0, '#7a7469'); } for (let i = 0; i < 18; i++) { const t = i / 17, x = lerp(l, r, t), y = 5.6 - Math.sin(t * Math.PI) * .32; b.geo(new THREE.ConeGeometry(.12, .3, 3).rotateX(Math.PI), ['#c8372a', '#f2c230', '#2f7f86', '#f4efe2'][i % 4], x, y - .15, .02); if (i) b.stab([lerp(l, r, (i - 1) / 17), 5.6 - Math.sin((i - 1) / 17 * Math.PI) * .32, 0], [x, y, 0], .012, '#f4efe2', 4); } o.add(b.netz(T.matt)); const f = schild(16, w * .82, w * .82 / 8, mat); f.position.set(m, 4.7, .03); o.add(f); for (const x of [-1, 1]) { const c = new Bau().stab([m + x * w * .41, 4.7 + w * .05, .03], [x > 0 ? r : l, 5.15, 0], .012, '#f4efe2', 4).netz(T.matt); o.add(c); } return o; }

// --- Züge ---
/** Regionalzug, n Wagen zu 26,6 m; teile[0] ist der Kopf (vorn = -z). -> { o, teile, tl } */
export function regionalzug(T, n = 6) {
  const bau = (kopf) => { const b = new Bau(), L = 26, l = new Bau(); const P = [[-1.4, .95], [1.4, .95], [1.45, 2.6], [1.32, 3.7], [.9, 4.15], [-.9, 4.15], [-1.32, 3.7], [-1.45, 2.6]]; b.profil(P, -L / 2 + (kopf ? 1.4 : .1), L / 2 - .1, ['#a8261f', '#d23a2f']); b.box(2.93, .22, L - 2.8, 0, 1.35, 0, '#f0ece2'); for (const s of [1, -1]) { b.box(.05, .72, L - 5, s * 1.44, 1.75, .6, '#1d2a31'); b.box(.05, .62, L - 5, s * 1.4, 3.0, .6, '#1d2a31', { z: s * .06 }); for (const z of [-7, 6.5]) b.box(.06, 2.1, 1.5, s * 1.45, 1.0, z, '#f0ece2'); } for (const z of [-9, 9]) { b.box(2.2, .5, 3, 0, .4, z, '#2f3235'); for (const s of [1, -1]) for (const q of [-.9, .9]) b.rohr(.45, .45, .12, s * .75, .45, z + q, '#26282b', { achse: 'x', seg: 12 }); }
    if (kopf) { b.seite([[-L / 2, .95], [-L / 2 + 1.5, .95], [-L / 2 + 1.5, 4.12], [-L / 2 + 1.2, 4.12], [-L / 2 + .25, 2.4]], 2.76, ['#a8261f', '#d23a2f']); b.box(2.2, 1.2, .06, 0, 2.5, -L / 2 + .56, '#16222a', { x: .5 }); for (const s of [1, -1]) l.rohr(.16, .16, .06, s * .95, 1.6, -L / 2 + .02, '#fffbe6', { achse: 'z', seg: 14 }); l.rohr(.14, .14, .06, 0, 3.95, -L / 2 + 1.0, '#fffbe6', { achse: 'z', seg: 14 }); } return [b.geometrie(), kopf ? l.geometrie() : null]; };
  const o = new THREE.Group(), teile = [], K = bau(true), W = n > 1 ? bau(false) : null, netz = (g, m, s) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = s; return x; }; for (let i = 0; i < n; i++) { const q = new THREE.Group(), [a, l] = i ? W : K; q.add(netz(a, T.blech, true)); if (l) q.add(netz(l, T.licht, false)); teile.push(q); o.add(q); } return { o, teile, tl: 26.6 };
}

// Kleinkram der Passanten: Schirme, Hunde, Kinderwagen, Räder, Taschen, Melonen, Martin der Schwan. Jede Sorte ist ein InstancedMesh,
// das jedes Bild neu gefüllt wird: dinge.anfang(); dinge.an(...)/frei(...) beliebig oft; dinge.ende(). Eine Sorte = ein Zeichenaufruf, leere Sorten kosten nichts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { edition } from '../core/edition.js';
import { strick } from './animals-winter.js';

const C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3();
/** Teil mit Farbe: t(geometrie, '#farbe', [x,y,z], [rx,ry,rz], [sx,sy,sz]) */
function t(g, farbe, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  g = g.index ? g.toNonIndexed() : g; E.set(r[0], r[1], r[2]); g.applyMatrix4(M.compose(V.set(...p), Q.setFromEuler(E), S.set(...s))); C.set(farbe);
  const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = C.r; c[i * 3 + 1] = C.g; c[i * 3 + 2] = C.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), kugel = (r, a = 10, b = 7) => new THREE.SphereGeometry(r, a, b), rohr = (r, h, n = 7, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n), ring = (r, d, n = 14, a = Math.PI * 2) => new THREE.TorusGeometry(r, d, 5, n, a), kegel = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
/** Schlauch durch Punkte */
const schlauch = (p, r, n = 10, k = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))), n, r, k);
const W = '#ffffff';

const BAU = {
  // Schirm: Spitze oben, Griff bei y=0 (Hand)
  schirm() { const L = [t(rohr(.011, .92, 5), '#33363a', [0, .4, 0]), t(schlauch([[0, -.05, 0], [0, -.13, 0], [.03, -.16, 0], [.055, -.13, 0]], .014, 6, 5), '#5a3b22'), t(kegel(.012, .07, 5), '#33363a', [0, .9, 0])]; const n = 8, R = .58; // Schirmdach als gewölbte Felder
    const pos = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, m = (a + b) / 2, P = (w, r, y) => [Math.cos(w) * r, y, Math.sin(w) * r], o = [0, .86, 0], i1 = P(a, R * .55, .79), i2 = P(b, R * .55, .79), im = P(m, R * .53, .785), a1 = P(a, R, .6), a2 = P(b, R, .6), am = P(m, R * .93, .625); for (const q of [[o, im, i1], [o, i2, im], [i1, im, am], [i1, am, a1], [im, i2, a2], [im, a2, am]]) for (const v of q) pos.push(...v); }
    for (const seite of [0, 1]) { const p = seite ? pos.map((_, i) => { const k = i - i % 9, v = (i % 9) / 3 | 0, j = [0, 2, 1][v]; return pos[k + j * 3 + i % 3] - (i % 3 === 1 ? .006 : 0); }) : pos, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.length / 3 * 2, 2)); L.push(t(g, seite ? '#9a9a9a' : W)); } return L; },
  // Hund: Rumpf mit Kopf (Blick -z), Beine und Schwanz einzeln
  hund() { return [t(kugel(.13, 9, 7), W, [0, .36, .16], [0, 0, 0], [1, 1, 1.25]), t(kugel(.145, 9, 7), W, [0, .37, -.12], [0, 0, 0], [1, 1.05, 1.2]), t(rohr(.125, .3, 9), W, [0, .365, .02], [Math.PI / 2, 0, 0]), t(rohr(.085, .24, 8, .07), W, [0, .5, -.27], [-.75, 0, 0]), t(kugel(.1, 9, 7), W, [0, .6, -.36], [0, 0, 0], [.95, .95, 1.1]), t(rohr(.06, .14, 8, .045), W, [0, .57, -.48], [-Math.PI / 2, 0, 0]), t(kugel(.024, 6, 5), '#141414', [0, .59, -.555]), t(kugel(.016, 6, 5), '#141414', [.045, .635, -.44]), t(kugel(.016, 6, 5), '#141414', [-.045, .635, -.44]), t(box(.02, .12, .075), '#8a8a8a', [.1, .6, -.34], [0, 0, .2]), t(box(.02, .12, .075), '#8a8a8a', [-.1, .6, -.34], [0, 0, -.2]), t(ring(.083, .014, 10), '#c33a2f', [0, .5, -.27], [.85, 0, 0])]; },
  hundebein() { return [t(rohr(.026, .3, 6, .042), W, [0, -.14, 0]), t(kugel(.036, 6, 5), W, [0, -.285, -.015], [0, 0, 0], [1, .6, 1.3])]; },
  hundeschwanz() { return [t(schlauch([[0, 0, 0], [0, .06, .1], [0, .17, .16], [0, .26, .15]], .022, 7, 5), W)]; },
  kinderwagen() { const g = '#3c4046'; return [t(new THREE.SphereGeometry(.31, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), W, [0, .78, 0], [0, 0, 0], [.72, 1, 1.35]), t(new THREE.SphereGeometry(.315, 12, 6, 0, Math.PI, 0, Math.PI / 2), W, [0, .78, .02], [0, 0, 0], [.72, 1.05, -1.3]), t(box(.36, .05, .62), '#f3efe6', [0, .79, 0]), t(kugel(.075, 8, 6), '#e8b796', [0, .85, -.19]), t(schlauch([[-.2, .74, .3], [-.2, .98, .62], [.2, .98, .62], [.2, .74, .3]], .014, 12, 5), g), t(rohr(.013, .62, 5), g, [.19, .43, 0], [.75, 0, 0]), t(rohr(.013, .62, 5), g, [.19, .43, 0], [-.75, 0, 0]), t(rohr(.013, .62, 5), g, [-.19, .43, 0], [.75, 0, 0]), t(rohr(.013, .62, 5), g, [-.19, .43, 0], [-.75, 0, 0]), ...[[.22, -.26], [-.22, -.26], [.22, .26], [-.22, .26]].flatMap(([x, z]) => [t(ring(.13, .02, 12), '#1e1f22', [x, .15, z], [0, Math.PI / 2, 0]), t(box(.012, .24, .02), '#a5aab0', [x, .15, z]), t(box(.012, .02, .24), '#a5aab0', [x, .15, z])])]; },
  rad() { const s = '#2a2c30', L = [], R = (a, b, r = .017, f = W) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = rohr(r, d.length(), 6); Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); g.applyMatrix4(new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), Q, new THREE.Vector3(1, 1, 1))); L.push(t(g, f)); };
    for (const z of [-.53, .53]) L.push(t(ring(.33, .018, 20), s, [0, .345, z], [0, Math.PI / 2, 0]), t(ring(.305, .008, 20), '#c4c8cc', [0, .345, z], [0, Math.PI / 2, 0]));
    R([0, .345, .53], [0, .32, .09]); R([0, .32, .09], [0, .84, .2]); R([0, .32, .09], [0, .78, -.35]); R([0, .8, .19], [0, .8, -.36]); R([0, .345, .53], [0, .8, .19], .011); R([0, .9, -.33], [0, .345, -.53], .015, '#b9bdc2'); R([0, .9, -.33], [0, 1.06, -.3], .014, s); R([-.29, 1.07, -.2], [0, 1.06, -.3], .013, s); R([.29, 1.07, -.2], [0, 1.06, -.3], .013, s); L.push(t(box(.15, .05, .26), s, [0, .9, .22]), t(rohr(.07, .02, 10), '#8f9398', [.03, .32, .09], [0, 0, Math.PI / 2]), t(kugel(.045, 7, 5), '#f7f0cf', [0, .87, -.42]), t(box(.24, .16, .3), '#7a5a36', [0, .96, .5])); return L; },
  pedal() { return [t(box(.022, .18, .022), '#8f9398', [0, -.08, 0]), t(box(.1, .02, .07), '#222', [.05, -.17, 0])]; },
  tuete() { return [t(box(.3, .32, .13), W, [0, -.3, 0]), t(ring(.075, .008, 8, Math.PI), '#6b6b6b', [0, -.14, .04]), t(ring(.075, .008, 8, Math.PI), '#6b6b6b', [0, -.14, -.04]), t(box(.16, .1, .134), '#d8d2c2', [0, -.29, 0])]; },
  koffer() { return [t(box(.38, .55, .22), W, [0, .36, 0]), t(box(.02, .56, .23), '#777', [.1, .36, 0]), t(box(.02, .56, .23), '#777', [-.1, .36, 0]), t(rohr(.008, .42, 5), '#99a', [.1, .82, .08]), t(rohr(.008, .42, 5), '#99a', [-.1, .82, .08]), t(box(.24, .03, .03), '#222', [0, 1.03, .08]), t(rohr(.04, .03, 8), '#111', [.14, .05, .08], [0, 0, Math.PI / 2]), t(rohr(.04, .03, 8), '#111', [-.14, .05, .08], [0, 0, Math.PI / 2])]; },
  paket() { return [t(box(.42, .3, .32), '#b98d58'), t(box(.06, .304, .324), '#e2d1a3')]; },
  handy() { return [t(box(.08, .155, .012), '#17191c'), t(box(.068, .13, .002), '#8fc7e8', [0, 0, .0075])]; },
  blitz() { return [t(new THREE.OctahedronGeometry(.16, 0), W, [0, 0, 0], [0, 0, 0], [1, 1, .3]), t(new THREE.OctahedronGeometry(.3, 0), W, [0, 0, 0], [0, 0, 0], [.18, 1, .18]), t(new THREE.OctahedronGeometry(.3, 0), W, [0, 0, 0], [0, 0, 0], [1, .18, .18])]; },
  stern() { return [t(new THREE.OctahedronGeometry(.055, 0), '#ffd84a', [0, 0, 0], [0, 0, 0], [1, 1.2, .5]), t(new THREE.OctahedronGeometry(.055, 0), '#ffd84a', [0, 0, 0], [0, 0, Math.PI / 4], [1, 1.2, .5])]; },
  staub() { return [t(kugel(.13, 8, 6), '#d9d2c4')]; },
  note() { return [t(kugel(.05, 7, 5), W, [0, 0, 0], [0, 0, .5], [1.3, .9, .6]), t(box(.016, .24, .016), W, [.055, .12, 0]), t(box(.1, .035, .016), W, [.1, .22, 0], [0, 0, -.45])]; },
  herz() { return [t(kugel(.06, 7, 6), W, [-.04, .03, 0], [0, 0, 0], [1, 1, .6]), t(kugel(.06, 7, 6), W, [.04, .03, 0], [0, 0, 0], [1, 1, .6]), t(kegel(.09, .13, 8), W, [0, -.045, 0], [Math.PI, 0, 0], [1, 1, .55])]; },
  rufzeichen() { return [t(rohr(.035, .26, 7, .06), W, [0, .22, 0]), t(kugel(.05, 7, 6), W, [0, .02, 0])]; },
  melone() { const L = [t(kugel(.17, 14, 10), '#2f7a38')]; for (let i = 0; i < 7; i++) L.push(t(new THREE.SphereGeometry(.1735, 3, 9, 0, .2), '#8fc26a', [0, 0, 0], [0, i / 7 * Math.PI * 2, 0])); return L; },
  melonenstueck() { return [t(new THREE.SphereGeometry(.17, 8, 6, 0, Math.PI, 0, Math.PI), '#2f7a38'), t(new THREE.CircleGeometry(.165, 14), '#f5ecd6', [0, 0, -.001], [0, Math.PI, 0]), t(new THREE.CircleGeometry(.15, 14), '#e2453d', [0, 0, -.004], [0, Math.PI, 0]), ...[[.05, .05], [-.06, .03], [0, -.06], [.08, -.03], [-.03, .09]].map(([x, y]) => t(kugel(.011, 4, 3), '#241712', [x, y, -.006]))]; },
  handtasche() { return [t(box(.3, .2, .1), W), t(box(.31, .08, .105), '#8a8a8a', [0, .07, 0]), t(kugel(.016, 6, 4), '#e0b64c', [0, .03, .056]), t(ring(.1, .011, 10, Math.PI), '#5a5a5a', [0, .1, 0])]; },
  papiertuete() { return [t(box(.17, .26, .11), '#c69a63'), t(box(.172, .05, .112), '#a87f4c', [0, .12, 0]), t(kugel(.05, 7, 5), '#dda04f', [.03, .16, 0], [0, 0, 0], [1.4, .8, .8]), t(kugel(.045, 7, 5), '#e4ac5e', [-.04, .16, .01], [0, 0, .4], [1.3, .8, .8])]; },
  fussball() { const L = [t(kugel(.11, 14, 10), '#f4f4f0')], d = new THREE.IcosahedronGeometry(.1, 0).attributes.position, s = new Set(); for (let i = 0; i < d.count; i++) { const k = [d.getX(i), d.getY(i), d.getZ(i)], id = k.map((v) => v.toFixed(2)).join(); if (s.has(id)) continue; s.add(id); const g = new THREE.CircleGeometry(.038, 5), n = new THREE.Vector3(...k).normalize(); g.applyQuaternion(Q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)); g.translate(n.x * .1112, n.y * .1112, n.z * .1112); L.push(t(g, '#1b1c1f')); } return L; },
  // Bollerwagen mit Melonenkiste
  karren() { return [t(box(.62, .05, 1.05), '#8a6238', [0, .4, 0]), t(box(.04, .24, 1.05), '#9c7142', [.31, .53, 0]), t(box(.04, .24, 1.05), '#9c7142', [-.31, .53, 0]), t(box(.62, .24, .04), '#9c7142', [0, .53, .52]), t(box(.62, .24, .04), '#9c7142', [0, .53, -.52]), t(schlauch([[0, .4, .52], [0, .5, .9], [0, .86, 1.2]], .018, 8, 5), '#4a4d52'), t(rohr(.018, .3, 6), '#4a4d52', [0, .86, 1.2], [0, 0, Math.PI / 2]), t(box(.66, .03, .03), '#4a4d52', [0, .26, .36]), t(box(.66, .03, .03), '#4a4d52', [0, .26, -.36])]; },
  karrenrad() { return [t(ring(.22, .035, 14), '#1e1f22', [0, 0, 0], [0, Math.PI / 2, 0]), t(rohr(.17, .035, 12), '#c8372d', [0, 0, 0], [0, 0, Math.PI / 2]), t(rohr(.04, .07, 8), '#d9d9d2', [0, 0, 0], [0, 0, Math.PI / 2])]; },
  // Martin: Rumpf, Hals mit Kopf, Flügel, Fuß (Blick -z)
  schwan() { return [t(kugel(.26, 14, 10), W, [0, .46, .02], [.12, 0, 0], [.9, .78, 1.6]), t(kugel(.19, 10, 8), W, [0, .44, -.26], [0, 0, 0], [.95, .95, 1]), t(kegel(.15, .34, 8), W, [0, .53, .48], [1.95, 0, 0], [1, 1, .5])]; },
  schwanenschal() { const g = strick().clone(); return [g]; }, // Winteredition
  schwanenhals() { return [t(schlauch([[0, 0, 0], [0, .16, -.1], [0, .36, -.07], [0, .54, -.02], [0, .65, -.09], [0, .66, -.18]], .052, 16, 8), W), t(kugel(.078, 9, 7), W, [0, .655, -.19], [0, 0, 0], [.9, .9, 1.25]), t(kegel(.044, .17, 7), '#e8792b', [0, .63, -.335], [-Math.PI / 2 - .12, 0, 0], [1, 1, .7]), t(kugel(.028, 6, 5), '#161616', [0, .672, -.262]), t(kugel(.012, 5, 4), '#101010', [.052, .675, -.225]), t(kugel(.012, 5, 4), '#101010', [-.052, .675, -.225])]; },
  schwanenfluegel() { return [t(kugel(.2, 9, 7), W, [.14, 0, .06], [0, .2, 0], [1.1, .2, 1.3]), t(kugel(.2, 9, 7), '#f1f1ec', [.42, 0, .14], [0, .5, 0], [1.25, .14, 1]), t(kugel(.16, 8, 6), '#e9e9e3', [.68, 0, .24], [0, .8, 0], [1.2, .12, .75])]; },
  schwanenfuss() { return [t(rohr(.018, .24, 5), '#3a3a3a', [0, -.12, 0]), t(new THREE.CircleGeometry(.085, 3), '#3a3a3a', [0, -.235, -.045], [-Math.PI / 2, 0, Math.PI / 2]), t(box(.1, .012, .12), '#2f2f2f', [0, -.24, -.045])]; },
  // Marktstand mit Schirm und Gurkenfass
  stand() { const L = [t(box(2.6, .06, 1), '#a87b48', [0, .86, 0]), t(box(2.64, .5, .03), '#3f7d4d', [0, .6, -.5]), ...[-1.2, 1.2].flatMap((x) => [-.4, .4].map((z) => t(box(.07, .86, .07), '#7a5630', [x, .43, z])))]; for (let i = 0; i < 10; i++) L.push(t(box(.264, .02, 1.7), i % 2 ? '#f3eee0' : '#3f8a52', [-1.188 + i * .264, 2.3 + .0, -.05], [.16, 0, 0])); for (const x of [-1.25, 1.25]) for (const z of [-.8, .75]) L.push(t(rohr(.03, 1.5, 6), '#d9d4c6', [x, 1.55 - z * .08, z * .9])); L.push(t(rohr(.3, .6, 12, .3), '#8a6238', [1.75, .3, -.1]), t(ring(.3, .02, 14), '#555', [1.75, .45, -.1], [Math.PI / 2, 0, 0]), t(rohr(.27, .02, 12), '#55702c', [1.75, .59, -.1]));
    for (let i = 0; i < 16; i++) L.push(t(kugel(.055, 7, 5), i % 3 ? '#4d7a2e' : '#648f3a', [-1.05 + (i % 8) * .1, .92 + (i > 7 ? .05 : 0), -.25 + (i > 7 ? .1 : 0)], [0, .6, 0], [.7, .7, 2])); for (const [x, y, z] of [[.15, 1.02, -.2], [.5, 1.02, -.2], [.85, 1.02, -.2], [.33, 1.02, .12], [.68, 1.02, .12], [.5, 1.26, -.06]]) L.push(t(kugel(.165, 11, 8), '#2f7a38', [x, y, z]), t(ring(.166, .012, 14), '#8fc26a', [x, y, z], [0, .5, 0]), t(ring(.166, .012, 14), '#8fc26a', [x, y, z], [0, 1.6, 0])); return L; },
  // Staffelei, Klappstuhl, Hut, Schild, Eimer, Lampe, Besen, Angel
  staffelei() { return [t(box(.04, 1.6, .04), '#8a6238', [.3, .78, .06], [-.12, 0, .1]), t(box(.04, 1.6, .04), '#8a6238', [-.3, .78, .06], [-.12, 0, -.1]), t(box(.04, 1.5, .04), '#8a6238', [0, .72, .3], [.28, 0, 0]), t(box(.72, .04, .1), '#8a6238', [0, .78, .02]), t(box(.8, .6, .03), '#f6f1e4', [0, 1.13, .03], [-.12, 0, 0]), t(box(.76, .22, .004), '#8db6d6', [0, 1.29, .03], [-.12, 0, 0]), t(box(.76, .2, .004), '#a9bf83', [0, .94, .072], [-.12, 0, 0]), ...[-.1, .1].flatMap((x) => [t(box(.12, .28, .006), '#cdb68f', [x, 1.12, .05], [-.12, 0, 0]), t(box(.1, .1, .007), '#5b6a72', [x, 1.3, .027], [-.12, 0, 0])])].map((g) => g); },
  klappstuhl() { return [t(box(.42, .03, .4), '#3f6a8a', [0, .44, 0]), t(box(.42, .4, .03), '#3f6a8a', [0, .72, .22], [-.15, 0, 0]), ...[[-1, 1], [1, 1]].flatMap(([s]) => [t(box(.025, .62, .025), '#b8bcc0', [s * .2, .22, 0], [.75, 0, 0]), t(box(.025, .62, .025), '#b8bcc0', [s * .2, .22, 0], [-.75, 0, 0]), t(box(.025, .5, .025), '#b8bcc0', [s * .2, .68, .23], [-.15, 0, 0])])]; },
  eimer() { return [t(rohr(.13, .28, 11, .16), W, [0, .14, 0]), t(rohr(.145, .01, 11), '#3d5a66', [0, .25, 0]), t(ring(.15, .008, 12, Math.PI), '#777', [0, .28, 0], [.4, 0, 0])]; },
  angel() { return [t(rohr(.014, 3.4, 5, .004), '#27313a', [0, 1.7, 0]), t(rohr(.02, .4, 6), '#c08a4a', [0, .1, 0]), t(rohr(.045, .05, 8), '#777', [.05, .3, 0], [0, 0, Math.PI / 2])]; },
  besen() { return [t(rohr(.016, 1.5, 6), '#b08a55', [0, .85, 0]), t(box(.42, .06, .07), '#7a5630', [0, .13, 0]), t(box(.4, .11, .05), '#c9a35a', [0, .055, 0])]; },
  laterne() { return [t(box(.16, .22, .16), '#ffd98a', [0, -.2, 0]), t(kegel(.15, .1, 4), '#2c2c2c', [0, -.04, 0], [0, Math.PI / 4, 0]), t(box(.19, .02, .19), '#2c2c2c', [0, -.32, 0]), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => t(box(.02, .24, .02), '#2c2c2c', [x * .08, -.2, z * .08])), t(ring(.05, .008, 8), '#2c2c2c', [0, .04, 0])]; },
  gieskanne() { return [t(rohr(.12, .24, 11), W, [0, .12, 0]), t(rohr(.018, .3, 6), W, [0, .17, -.22], [-.9, 0, 0]), t(kegel(.05, .05, 8), W, [0, .27, -.35], [.7, 0, 0]), t(ring(.1, .012, 10, Math.PI), W, [0, .22, .04], [0, Math.PI / 2, 0])]; },
  hut() { return [t(rohr(.17, .015, 14), W, [0, .01, 0]), t(rohr(.1, .12, 12, .09), W, [0, .07, 0]), t(rohr(.103, .025, 12), '#222', [0, .03, 0]), ...[[.03, .02], [-.04, 0], [.01, -.04]].map(([x, z]) => t(rohr(.018, .006, 8), '#e0b64c', [x, .136, z]))]; },
  akkordeon() { const L = [t(box(.1, .34, .2), W, [-.2, 0, 0]), t(box(.1, .34, .2), W, [.2, 0, 0])]; for (let i = 0; i < 7; i++) L.push(t(box(.022, i % 2 ? .3 : .33, i % 2 ? .16 : .19), i % 2 ? '#5c1f1f' : '#efe6d2', [-.125 + i * .042, 0, 0])); for (let i = 0; i < 9; i++) L.push(t(box(.02, .028, .012), '#fbfbf5', [-.255, -.13 + i * .033, .06])); return L; },
  kamera() { return [t(box(.15, .1, .07), '#1c1d20'), t(rohr(.036, .07, 10), '#2c2d31', [0, 0, -.06], [Math.PI / 2, 0, 0]), t(box(.05, .03, .04), '#1c1d20', [0, .06, 0]), t(rohr(.028, .004, 10), '#6fa6c4', [0, 0, -.097], [Math.PI / 2, 0, 0])]; },
  strauss() { return [t(kegel(.07, .2, 8), '#5d8a3c', [0, -.06, 0], [Math.PI, 0, 0]), ...[[0, .06, 0], [.05, .04, .02], [-.05, .04, .02], [0, .04, -.05], [.03, .05, .05], [-.03, .07, -.02]].map(([x, y, z], i) => t(kugel(.036, 6, 5), i % 2 ? '#fff' : '#eeb4bd', [x, y, z]))]; },
  // Winter: Glühweinbecher, Geschenk mit Schleife, Weihnachtsbaum im Netz (Stamm +y), Schlitten (Blick -z), Schneeball
  becher() { return [t(rohr(.036, .085, 12, .041), W, [0, .03, 0]), t(rohr(.036, .002, 12), '#4a1420', [0, .066, 0]), t(ring(.024, .007, 9), W, [.05, .03, 0]), t(rohr(.0405, .02, 12, .0405), '#f0e2c0', [0, .035, 0])]; },
  geschenk() { return [t(box(.4, .26, .3), W), t(box(.052, .264, .304), '#f4ead0', [.05, 0, 0]), t(box(.404, .264, .052), '#f4ead0'), ...[1, -1].map((s) => t(ring(.05, .013, 10), '#f4ead0', [.05 + s * .045, .155, 0], [.3, 0, s * .8], [1, .75, 1]))]; },
  tanne() { const L = [t(rohr(.032, .5, 7), '#5a4030', [0, 1.02, 0])]; for (let i = 0; i < 7; i++) { const u = i / 6, R = .09 + .15 * (u ** .8); L.push(t(rohr(R, .36, 11, R * .62), i % 2 ? '#24402c' : '#2c4b34', [0, -.95 + u * 1.65, 0], [0, i, 0])); L.push(t(ring(R * .93, .006, 12), '#dfe3de', [0, -1.02 + u * 1.65, 0], [Math.PI / 2, 0, 0])); } L.push(t(kegel(.055, .26, 8), '#2c4b34', [0, -1.22, 0], [Math.PI, 0, 0])); return L; },
  schlitten() { const h = '#b98a52', L = []; for (const s of [1, -1]) { L.push(t(schlauch([[s * .2, .02, .5], [s * .2, .015, 0], [s * .2, .02, -.42], [s * .2, .1, -.58], [s * .19, .24, -.6]], .017, 14, 5), '#8d949a')); for (const z of [-.3, .3]) L.push(t(box(.03, .22, .04), h, [s * .19, .13, z])); L.push(t(box(.04, .03, .94), h, [s * .19, .25, 0])); } for (let i = 0; i < 5; i++) L.push(t(box(.075, .02, .92), i % 2 ? h : '#c99a60', [(i - 2) * .084, .275, 0])); L.push(t(box(.38, .035, .5), '#a8322c', [0, .298, .12]), t(box(.386, .037, .06), '#efe6d2', [0, .298, .3]), t(box(.386, .037, .06), '#efe6d2', [0, .298, -.06]), t(rohr(.014, .4, 6), h, [0, .24, -.6], [0, 0, Math.PI / 2])); return L; },
  schneeball() { return [t(kugel(.045, 8, 6), '#f2f6fb')]; },
  buch() { return [t(box(.2, .26, .03), W), t(box(.19, .25, .034), '#f7f2e2', [.006, 0, 0])]; },
};
/** Obergrenzen je Sorte; Rest 12. Werfen Schatten: alles außer der Liste */
const MAX = { schirm: 60, hund: 12, hundebein: 48, hundeschwanz: 12, tuete: 24, koffer: 16, stern: 24, staub: 90, note: 40, herz: 40, melone: 24, melonenstueck: 40, handy: 20, blitz: 8, karrenrad: 16, pedal: 24, schwanenfluegel: 6, schwanenfuss: 6, rufzeichen: 16, becher: 24, geschenk: 16, tanne: 6, schlitten: 8, schneeball: 24 };
const OHNE_SCHATTEN = new Set(['laterne', 'staub', 'note', 'stern', 'herz', 'blitz', 'rufzeichen', 'handy', 'pedal', 'tuete', 'handtasche', 'kamera', 'buch', 'hundeschwanz', 'melonenstueck', 'becher', 'schneeball']), LEUCHTET = new Set(['blitz', 'note', 'stern', 'herz', 'rufzeichen', 'laterne', 'schein']);

export class Dinge {
  constructor(ctx) {
    this.root = new THREE.Group(); this.root.name = 'peds:dinge'; ctx.scene.add(this.root); this.netze = new Map(); this.neu = new THREE.Color(); this.m = new THREE.Matrix4(); this.l = new THREE.Matrix4(); this.fertig = 0;
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }); this.mat.defines = { ...this.mat.defines, BEWEGT: '' }; this.hell = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); this.dunst = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .3, depthWrite: false });
    // Hundeleinen: Linien, dynamisch
    this.leinen = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#7c2f28' })); this.lp = new Float32Array(14 * 8 * 6); this.leinen.geometry.setAttribute('position', new THREE.BufferAttribute(this.lp, 3).setUsage(THREE.DynamicDrawUsage)); this.leinen.frustumCulled = false; this.ln = 0; this.root.add(this.leinen);
    this.#schattenfleck();
  }
  /** weicher dunkler Fleck unter Füßen, Rädern und Pfoten: erdet die Figuren auch im Schatten der Häuser */
  #schattenfleck() {
    const N = 48, D = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const r = Math.min(1, Math.hypot(i % N + .5 - N / 2, (i / N | 0) + .5 - N / 2) / (N / 2 - 1)); D[i * 4 + 3] = 205 * (1 - r * r) ** 1.7; }
    const bild = new THREE.DataTexture(D, N, N); bild.minFilter = THREE.LinearMipmapLinearFilter; bild.magFilter = THREE.LinearFilter; bild.generateMipmaps = true; bild.needsUpdate = true;
    const n = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: bild, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }), 90); n.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(270).fill(1), 3); n.instanceMatrix.setUsage(THREE.DynamicDrawUsage); n.frustumCulled = false; n.renderOrder = 1; n.count = 0; n.visible = false; n.max = 90; n.name = 'peds:fleck'; this.netze.set('fleck', n); this.root.add(n);
  }
  /** Fleck bei (x,y,z): halbe Breite b, halbe Länge l entlang Blick h, n = Bodennormale */
  fleck(x, y, z, h, b, l, n) { Q.setFromUnitVectors(this.oben ??= new THREE.Vector3(0, 1, 0), n ?? this.oben); this.qf ??= new THREE.Quaternion(); E.set(0, h, 0); Q.multiply(this.qf.setFromEuler(E)); this.m.compose(V.set(x, y + .025, z), Q, S.set(b, 1, l)); this.#setz('fleck', null); }
  netz(art) {
    let n = this.netze.get(art); if (n) return n; const g = mergeGeometries(BAU[art]()), max = MAX[art] ?? 12; g.computeBoundingSphere();
    n = new THREE.InstancedMesh(g, art === 'staub' ? this.dunst : LEUCHTET.has(art) ? this.hell : this.mat, max); n.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); n.instanceMatrix.setUsage(THREE.DynamicDrawUsage); n.instanceColor.setUsage(THREE.DynamicDrawUsage); n.frustumCulled = false; n.castShadow = !OHNE_SCHATTEN.has(art); n.receiveShadow = !LEUCHTET.has(art); n.count = 0; n.visible = false; n.max = max; this.netze.set(art, n); this.root.add(n); return n;
  }
  /** Geometrie schon beim Laden bauen, damit später nichts ruckelt */
  vorbereiten() { for (const a of Object.keys(BAU)) this.netz(a); }
  anfang() { for (const n of this.netze.values()) n.count = 0; this.ln = 0; }
  #setz(art, farbe) { const n = this.netz(art), i = n.count; if (i >= n.max) return; n.count++; this.m.toArray(n.instanceMatrix.array, i * 16); if (farbe == null) n.instanceColor.array.fill(1, i * 3, i * 3 + 3); else this.neu.set(farbe).toArray(n.instanceColor.array, i * 3); }
  /** an einer Figur: P = Matrix4 der Figur, Rest örtlich */
  an(P, art, x, y, z, rx = 0, ry = 0, rz = 0, farbe = null, sx = 1, sy = sx, sz = sx) { E.set(rx, ry, rz); this.l.compose(V.set(x, y, z), Q.setFromEuler(E), S.set(sx, sy, sz)); this.m.multiplyMatrices(P, this.l); this.#setz(art, farbe); }
  /** frei in der Welt */
  frei(art, x, y, z, rx = 0, ry = 0, rz = 0, farbe = null, sx = 1, sy = sx, sz = sx) { E.set(rx, ry, rz); this.m.compose(V.set(x, y, z), Q.setFromEuler(E), S.set(sx, sy, sz)); this.#setz(art, farbe); }
  /** Stiel: örtliches +y zeigt entlang (dx,dy,dz), Ursprung bei (x,y,z). Für Angel, Besen, Pinsel */
  stab(art, x, y, z, dx, dy, dz, farbe = null, s = 1) { const l = Math.hypot(dx, dy, dz) || 1; this.m.compose(V.set(x, y, z), Q.setFromUnitVectors(this.oben ??= new THREE.Vector3(0, 1, 0), S.set(dx / l, dy / l, dz / l)), S.set(s, s, s)); this.#setz(art, farbe); }
  /** mit fertiger Drehung (THREE.Quaternion) */
  rollend(art, x, y, z, q, s = 1, farbe = null) { this.m.compose(V.set(x, y, z), q, S.set(s, s, s)); this.#setz(art, farbe); }
  /** durchhängende Leine zwischen zwei Weltpunkten */
  leine(ax, ay, az, bx, by, bz, durch = .12) { if (this.ln >= 14) return; let k = this.ln++ * 48; const p = this.lp; for (let i = 0; i < 8; i++) for (const u of [i / 8, (i + 1) / 8]) { p[k++] = ax + (bx - ax) * u; p[k++] = ay + (by - ay) * u - durch * 4 * u * (1 - u); p[k++] = az + (bz - az) * u; } }
  ende() { for (const n of this.netze.values()) { n.visible = n.count > 0; if (n.count) { n.instanceMatrix.clearUpdateRanges(); n.instanceMatrix.addUpdateRange(0, n.count * 16); n.instanceMatrix.needsUpdate = true; n.instanceColor.clearUpdateRanges(); n.instanceColor.addUpdateRange(0, n.count * 3); n.instanceColor.needsUpdate = true; } } this.leinen.visible = this.ln > 0; if (this.ln) { this.leinen.geometry.setDrawRange(0, this.ln * 16); this.leinen.geometry.attributes.position.needsUpdate = true; } }

  // --- zusammengesetzte Dinge ---
  /** Hund bei (x,y,z), Blick h, Laufphase f (rad), Tempo 0..1, Maß {s, lang, hoch, farbe}, sitzt? */
  hund(x, y, z, h, f, tempo, o, t = 0, sitz = false) {
    this.fleck(x, y, z, h, .2 * o.s, .42 * o.s * (o.lang ?? 1)); const s = o.s, P = this.hp ??= new THREE.Matrix4(), hop = Math.abs(Math.sin(f)) * .035 * tempo * s, L = o.lang ?? 1, H = o.hoch ?? 1; E.set(sitz ? .38 : Math.sin(f * 2) * .03 * tempo, h, 0); P.compose(V.set(x, y + hop - (sitz ? .05 * s : 0) - (1 - H) * .28 * s, z), Q.setFromEuler(E), S.set(s, s, s * L));
    this.an(P, 'hund', 0, 0, 0, 0, 0, 0, o.farbe); const w = Math.sin(t * (sitz ? 14 : 9)) * (.35 + .3 * tempo); this.an(P, 'hundeschwanz', 0, .42, .3, .15, w * .6, w, o.farbe, 1, 1, 1 / L);
    for (let i = 0; i < 4; i++) { const v = i < 2 ? -1 : 1, q = i % 2 ? 1 : -1, a = sitz ? (v > 0 ? -1.25 : -.38) : Math.sin(f + (i === 0 || i === 3 ? 0 : Math.PI)) * .62 * tempo; this.an(P, 'hundebein', q * .075, .3 + (sitz && v > 0 ? -.02 : 0), v * .17, a, 0, 0, o.farbe, 1, H, 1 / L); }
  }
  /** Martin: Laufphase f, Flügelschlag w 0..1 (Ausbreitung), Hals nick -1..1, Papier im Schnabel? */
  schwan(x, y, z, h, f, w, nick, beute, t = 0) {
    this.fleck(x, y, z, h, .3, .46); const P = this.hp ??= new THREE.Matrix4(); E.set(0, h, Math.sin(f) * .13); P.compose(V.set(x, y + Math.abs(Math.sin(f)) * .03, z), Q.setFromEuler(E), S.set(1.15, 1.15, 1.15)); this.an(P, 'schwan', 0, 0, 0); this.an(P, 'schwanenhals', 0, .5, -.34, -.1 - nick * .5, Math.sin(t * 1.7) * .2, 0); if (edition.winter) this.an(P, 'schwanenschal', 0, .69, -.44 - nick * .06, -.1 - nick * .5, Math.sin(t * 1.7) * .2, 0, null, .72);
    if (beute) this.an(P, 'papiertuete', 0, .5 + .5 + nick * .22, -.74 - nick * .1, .2, 0, Math.sin(f) * .2, null, .8);
    const fl = Math.sin(t * 17) * .75 * w; for (const s of [1, -1]) this.an(P, 'schwanenfluegel', s * .17, .58, -.08, 0, s > 0 ? -1.15 * (1 - w) : Math.PI + 1.15 * (1 - w), s * (fl - .15 * (1 - w) + .1) * (s > 0 ? 1 : 1), null, s > 0 ? 1 : 1, 1, s > 0 ? 1 : -1);
    for (const s of [1, -1]) this.an(P, 'schwanenfuss', s * .1, .26, .06, Math.sin(f + (s > 0 ? 0 : Math.PI)) * .6 * (1 - w * .5), 0, 0);
  }
}
/** Hundesorten */
export const HUNDE = [{ s: .78, lang: 1.35, hoch: .62, farbe: '#7a4a28' }, { s: 1.15, farbe: '#d8b277' }, { s: 1.05, farbe: '#3a322c' }, { s: .72, farbe: '#efe9dc' }, { s: .95, farbe: '#a9764a' }, { s: 1.3, farbe: '#8c8c88' }];
export const SCHIRMFARBEN = ['#c8372d', '#2f5f9a', '#24262b', '#e0a63a', '#3f7d4d', '#24262b', '#7b4a8c', '#d8d4c8', '#24262b', '#d96f92', '#4a8f98'];

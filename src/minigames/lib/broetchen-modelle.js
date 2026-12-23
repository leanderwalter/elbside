// Käthes Eck: Kulisse und Requisiten für das Minispiel "broetchen". Alles in Standkoordinaten: Kundschaft bei -z, Käthes Seite +z, Arbeitsfläche auf TRESEN.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const TRESEN = 1.2, ROST = 1.262, WR = .034, STRICH = .76;
/** Orte auf dem Tresen [x, z, y] */
export const ORT = {
  g0: [-.96, -.22, ROST], g1: [-.665, -.22, ROST], g2: [-.96, 0, ROST], g3: [-.665, 0, ROST], g4: [-.96, .22, ROST], g5: [-.665, .22, ROST],
  r0: [-1.08, -.42, 1.4], r1: [-.81, -.42, 1.4], r2: [-.54, -.42, 1.4],
  brett: [-.16, .13, TRESEN + .02], korb: [-.17, -.2, TRESEN],
  senf: [.2, -.13, TRESEN], ketchup: [.37, -.13, TRESEN], zwiebel: [.19, .13, TRESEN], gurke: [.38, .13, TRESEN],
  limo: [.71, -.02, TRESEN], bier: [1.0, -.02, TRESEN], napf: [.68, .27, TRESEN], glas: [.27, -.36, TRESEN],
};
export const PLATZ_X = [-1, -.3, .4, 1.1], PLATZ_Z = -.98;
const C = (h) => new THREE.Color(h);
const X = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);

/** Sammelt eingefärbte Grundkörper und fasst sie je Oberfläche zu einem Mesh zusammen */
export class Kit {
  constructor() { this.t = {}; }
  add(art, geo, farbe, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], oben } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); geo.dispose(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(X.compose(V.fromArray(p), Q.setFromEuler(EU.fromArray(r)), V2.fromArray(s))); const n = g.attributes.position.count, a = new Float32Array(n * 3), c = C(farbe), d = oben ? C(oben) : null, no = g.attributes.normal;
    for (let i = 0; i < n; i++) { const e = d && no.getY(i) > .6 ? d : c; a[i * 3] = e.r; a[i * 3 + 1] = e.g; a[i * 3 + 2] = e.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); (this.t[art] ??= []).push(g); return this;
  }
  box(art, w, h, d, x, y, z, f, o = {}) { return this.add(art, new THREE.BoxGeometry(w, h, d), f, { p: [x, y, z], ...o }); }
  rund(art, w, h, d, x, y, z, f, r = .012, o = {}) { return this.add(art, new RoundedBoxGeometry(w, h, d, 2, r), f, { p: [x, y, z], ...o }); }
  rohr(art, r1, r2, h, x, y, z, f, o = {}, n = 18) { return this.add(art, new THREE.CylinderGeometry(r1, r2, h, n), f, { p: [x, y, z], ...o }); }
  dreh(art, pts, x, y, z, f, o = {}, n = 24) { return this.add(art, new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(q[0], q[1])), n), f, { p: [x, y, z], ...o }); }
  gruppe(M, schatten = true) { const o = new THREE.Group(); for (const [k, l] of Object.entries(this.t)) { const m = new THREE.Mesh(mergeGeometries(l), M[k]); m.castShadow = schatten; m.receiveShadow = true; o.add(m); for (const g of l) g.dispose(); } return o; }
}

/** Materialien des Spiels; muell nimmt alles auf, was am Ende freigegeben wird */
export function stoffe(muell) {
  const m = (o) => { const x = new THREE.MeshStandardMaterial(o); muell.push(x); return x; };
  return {
    matt: m({ vertexColors: true, roughness: .86 }), glanz: m({ vertexColors: true, roughness: .32 }), metall: m({ vertexColors: true, roughness: .34, metalness: .8 }), doppel: m({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }),
    glas: m({ color: '#dff1f2', roughness: .05, metalness: 0, transparent: true, opacity: .17, side: THREE.DoubleSide, depthWrite: false }),
    limo: m({ color: '#f59d00', roughness: .2, emissive: '#c46a00', emissiveIntensity: .38 }), bier: m({ color: '#a85600', roughness: .25, emissive: '#8a4400', emissiveIntensity: .3 }), schaum: m({ color: '#fff6e2', roughness: .95 }), boden: m({ color: '#8fb0b4', roughness: .1, transparent: true, opacity: .55 }), strich: m({ color: '#c8342b', roughness: .5, emissive: '#c8342b', emissiveIntensity: .45 }),
  };
}

function bild(w, h, malen, muell) { const k = document.createElement('canvas'); k.width = w; k.height = h; malen(k.getContext('2d'), w, h); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; muell.push(t); return t; }
const SCHRIFT = '"Avenir Next","Helvetica Neue",Arial,sans-serif', KREIDE = '"Chalkboard SE","Marker Felt","Comic Sans MS",cursive';

/** Der Stand. -> { o, kohle(dt, luft) } */
export function baueStand(M, muell) {
  const o = new THREE.Group(), k = new Kit(), gruen = '#2f5d4c', hell = '#efe4cb', holz = ['#b98a55', '#c39560', '#b1814d', '#bd8f5b', '#c79a66'];
  // Boden hinter dem Tresen, Vorderfront, Arbeitsplatte aus Bohlen
  k.box('matt', 3.3, .1, 2.3, 0, .05, .72, '#7a5a3c'); k.box('matt', 3.1, 1.08, .06, 0, .62, -.4, gruen); k.box('matt', 3.1, 1.08, .06, 0, .62, .4, '#5f4632'); for (const x of [-1.55, 1.55]) k.box('matt', .06, 1.08, .86, x, .62, 0, gruen);
  for (let i = 0; i < 12; i++) k.box('matt', .235, .78, .02, -1.43 + i * .26, .62, -.438, i % 2 ? '#e9dcc0' : hell); k.box('matt', 3.14, .07, .04, 0, 1.06, -.445, '#b8453a'); k.box('matt', 3.14, .09, .04, 0, .17, -.445, '#23463a');
  for (let i = 0; i < 5; i++) k.rund('matt', 3.2, .05, .178, 0, TRESEN - .025, -.36 + i * .18, holz[i], .006); k.rund('matt', 3.2, .035, .3, 0, TRESEN - .09, -.58, '#c39560', .01);
  // Pfosten, Dach, Markise mit Bogenkante
  for (const x of [-1.6, 1.6]) for (const z of [-.42, 1.7]) k.box('matt', .075, 2.75, .075, x, 1.37, z, gruen); k.box('doppel', 3.42, .07, 2.4, 0, 2.86, .66, '#23463a'); k.box('doppel', 3.3, .5, .05, 0, 2.62, 1.72, gruen); k.box('matt', 3.2, 1.5, .05, 0, .75, 1.72, gruen);
  const n = 17, bw = 3.5 / n; for (let i = 0; i < n; i++) { const x = -1.75 + bw * (i + .5), f = i % 2 ? '#f3e8d2' : '#b8453a'; k.box('doppel', bw, .02, .82, x, 2.7, -.86, f, { r: [-.42, 0, 0] }); k.box('doppel', bw, .1, .02, x, 2.49, -1.23, f); k.add('doppel', new THREE.CylinderGeometry(bw / 2, bw / 2, .02, 14, 1, false, 0, Math.PI), f, { p: [x, 2.44, -1.23], r: [Math.PI / 2, Math.PI / 2, 0] }); }
  // Grill: Blechwanne, Rand, Rost, Ablage
  const gx = -.812, gw = .72, gz = 0, gd = .76; k.box('metall', gw, .02, gd, gx, TRESEN + .005, gz, '#2a2a2c'); for (const [w, d, x, z] of [[gw + .04, .03, gx, gz - gd / 2], [gw + .04, .03, gx, gz + gd / 2], [.03, gd, gx - gw / 2, gz], [.03, gd, gx + gw / 2, gz]]) k.rund('metall', w, .085, d, x, TRESEN + .035, z, '#4a4d50', .008);
  for (let i = 0; i <= 16; i++) k.rohr('metall', .0042, .0042, gd, gx - gw / 2 + .02 + i * (gw - .04) / 16, ROST - .004, gz, '#8d9296', { r: [Math.PI / 2, 0, 0] }, 6); for (const z of [-.3, -.11, .11, .3]) k.rohr('metall', .0055, .0055, gw, gx, ROST - .011, z, '#8d9296', { r: [0, 0, Math.PI / 2] }, 6);
  for (let i = 0; i < 7; i++) k.rohr('metall', .0045, .0045, .84, gx, 1.395, -.47 + i * .018, '#a5abaf', { r: [0, 0, Math.PI / 2] }, 6); for (const x of [gx - .41, gx + .41]) for (const z of [-.47, -.362]) k.rohr('metall', .006, .006, .2, x, TRESEN + .1, z, '#8d9296', {}, 8);
  k.rohr('matt', .014, .014, .13, gx - .2, TRESEN + .04, gd / 2 + .04, '#3a2a1e', { r: [0, 0, Math.PI / 2] }); k.rohr('matt', .014, .014, .13, gx + .2, TRESEN + .04, gd / 2 + .04, '#3a2a1e', { r: [0, 0, Math.PI / 2] });
  // Schneidbrett, Brötchenkorb
  const [bx, bz] = ORT.brett; k.rund('matt', .42, .022, .27, bx, TRESEN + .011, bz, '#dcb888', .01); k.rund('matt', .42, .004, .012, bx, TRESEN + .023, bz + .1, '#b98f5d', .001);
  const [kx, kz] = ORT.korb; k.dreh('matt', [[.14, 0], [.175, .1], [.165, .1], [.13, .012], [0, .012]], kx, TRESEN, kz, '#a8743c', { s: [1.25, 1, .8] }); for (let i = 0; i < 3; i++) k.add('matt', new THREE.TorusGeometry(.148 + i * .011, .007, 5, 26), '#8a5c2c', { p: [kx, TRESEN + .03 + i * .032, kz], r: [Math.PI / 2, 0, 0], s: [1.25, .8, 1] });
  for (const [x, y, z, a] of [[-.09, .1, .02, .3], [.02, .1, -.05, -.4], [.1, .1, .03, .9], [-.02, .1, .06, 1.7], [.03, .15, 0, .2], [-.06, .145, -.02, 1.2]]) k.add('matt', new THREE.SphereGeometry(1, 14, 10), '#c98a43', { p: [kx + x, TRESEN + y, kz + z], r: [0, a, 0], s: [.075, .042, .05], oben: '#d79c52' });
  // Schalen: Röstzwiebeln, Gurken
  for (const [id, f] of [['zwiebel', '#e8dcc4'], ['gurke', '#dfe7e2']]) { const [x, z] = ORT[id]; k.dreh('glanz', [[.062, 0], [.09, .06], [.082, .06], [.055, .008], [0, .008]], x, TRESEN, z, f); }
  { const [x, z] = ORT.zwiebel; for (let i = 0; i < 70; i++) { const a = i * 2.399, r = .07 * Math.sqrt(i / 70), h = .05 + (.07 - r) * .35; k.box('matt', .022, .006, .007, x + Math.cos(a) * r, TRESEN + h, z + Math.sin(a) * r, ['#a5601f', '#c07a2c', '#8b4a17', '#d59a45'][i % 4], { r: [i * .7 % 1 - .5, i * 1.7, i * .9 % 1 - .5] }); } }
  { const [x, z] = ORT.gurke; for (let i = 0; i < 16; i++) { const a = i * 2.399, r = .058 * Math.sqrt(i / 16), y = .046 + (i % 3) * .006, rr = [.35 * Math.cos(a), 0, .35 * Math.sin(a)]; k.rohr('glanz', .026, .026, .006, x + Math.cos(a) * r, TRESEN + y, z + Math.sin(a) * r, '#4f7a2a', { r: rr }, 14); k.rohr('glanz', .021, .021, .0072, x + Math.cos(a) * r, TRESEN + y, z + Math.sin(a) * r, '#a9c46a', { r: rr }, 14); } }
  // Zapfsäule: Messingrohr mit zwei Hähnen, Abtropfblech
  for (const id of ['limo', 'bier']) { const [x, z] = ORT[id]; k.rohr('metall', .03, .038, .34, x, TRESEN + .17, z - .19, '#c79a48'); k.rohr('metall', .055, .06, .03, x, TRESEN + .015, z - .19, '#a87d35'); k.rohr('metall', .012, .012, .17, x, TRESEN + .285, z - .1, '#d0a552', { r: [Math.PI / 2, 0, 0] }); k.rohr('metall', .011, .014, .05, x, TRESEN + .265, z - .012, '#d0a552'); k.rund('metall', .2, .012, .17, x, TRESEN + .006, z + .015, '#7d8286', .004); for (let i = -4; i <= 4; i++) k.box('metall', .006, .004, .14, x + i * .019, TRESEN + .0135, z + .015, '#4c5053'); }
  k.rohr('metall', .024, .024, .4, .855, TRESEN + .335, -.21, '#c79a48', { r: [0, 0, Math.PI / 2] });
  // Martins Napf
  { const [x, z] = ORT.napf; k.dreh('glanz', [[.098, 0], [.09, .048], [.078, .046], [.06, .012], [0, .012]], x, TRESEN, z, '#3f6f8f'); }
  // Trinkgeldglas-Deckelring, Kästen neben dem Stand
  { const [x, z] = ORT.glas; k.add('metall', new THREE.TorusGeometry(.052, .004, 6, 24), '#b9bec2', { p: [x, TRESEN + .15, z], r: [Math.PI / 2, 0, 0] }); }
  for (const [x, z, y, f, r] of [[-1.72, -.98, 0, '#a3472f', .1], [-1.7, -.99, .3, '#2f5d4c', -.08], [2.05, -.35, 0, '#a3472f', .3]]) { k.rund('matt', .46, .28, .34, x, y + .15, z, f, .015, { r: [0, r, 0] }); k.box('matt', .14, .05, .36, x, y + .22, z, '#2b2018', { r: [0, r, 0] }); }
  { const x = 2.7, z = -2.75; k.box('matt', .46, .03, .44, x, .45, z, '#b98a55'); k.box('matt', .46, .34, .03, x + .02, .78, z - .24, '#b98a55', { r: [.12, 0, 0] }); for (const a of [-.2, .2]) for (const b of [-.19, .19]) k.rohr('metall', .012, .012, .45, x + a, .225, z + b, '#4a4d50', {}, 8); k.rund('matt', .4, .26, .3, x - .06, .13, z + .72, '#a3472f', .015); k.rund('matt', .36, .07, .26, x - .06, .295, z + .72, '#e4d3ae', .03);
    k.rohr('matt', .3, .3, .025, x - .72, .68, z + .05, '#c39560', {}, 28); k.rohr('metall', .02, .02, .66, x - .72, .34, z + .05, '#4a4d50', {}, 10); k.rohr('metall', .2, .22, .02, x - .72, .012, z + .05, '#4a4d50', {}, 20); k.rohr('glanz', .035, .028, .08, x - .66, .733, z + .1, '#f3ead6', {}, 16); k.box('matt', .2, .004, .14, x - .8, .696, z + .05, '#f4f1e6', { r: [0, .3, 0] }); }
  o.add(k.gruppe(M)); o.children[0].traverse((m) => { if (m.material === M.doppel) m.castShadow = false; });
  // Schilder
  const tafel = (w, h, tex, x, y, z, ry = 0, rx = 0) => { const m = new THREE.MeshStandardMaterial({ map: tex, roughness: .85 }); muell.push(m); const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.set(x, y, z); q.rotation.set(rx, ry, 0, 'YXZ'); q.receiveShadow = true; o.add(q); return q; };
  tafel(2.3, .34, bild(1380, 204, (c, w, h) => { c.fillStyle = '#2f5d4c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d8b45c'; c.lineWidth = 7; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = '#f5ead0'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 118px ${SCHRIFT}`; c.fillText('KÄTHES ECK', w / 2, h / 2 + 2); c.font = `600 30px ${SCHRIFT}`; c.fillStyle = '#d8b45c'; c.fillText('seit', 170, h / 2 - 22); c.fillText('1971', 170, h / 2 + 18); c.fillText('Wurst', w - 170, h / 2 - 22); c.fillText('& Rat', w - 170, h / 2 + 18); }, muell), 0, .66, -.452, Math.PI);
  tafel(3.2, .3, bild(1280, 120, (c, w, h) => { c.fillStyle = '#23463a'; c.fillRect(0, 0, w, h); c.fillStyle = '#f5ead0'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 52px ${SCHRIFT}`; c.fillText('Bratwurst · Brause · Belehrung', w / 2, h / 2 + 2); }, muell), 0, 2.98, -.55, Math.PI);
  const kreide = (zeilen, w = 512, h = 384) => bild(w, h, (c) => { c.fillStyle = '#26302d'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a6238'; c.lineWidth = 22; c.strokeRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; zeilen.forEach(([t, g, f], i) => { c.font = `${g}px ${KREIDE}`; c.fillStyle = f ?? '#eef0ea'; c.fillText(t, w / 2, h * (i + .75) / (zeilen.length + .5)); }); }, muell);
  tafel(.3, .225, kreide([['KÄTHES REGELN', 48, '#ffd76a'], ['1. Reihenfolge ist Reihenfolge', 34], ['2. Zapfen bis zum Strich', 34], ['3. Der Schwan zahlt nie', 34]]), -1.385, TRESEN + .125, -.33, .3, -.2);
  tafel(.62, .78, kreide([['HEUTE', 60, '#ffd76a'], ['Bratwurst', 50], ['MORGEN', 60, '#ffd76a'], ['Bratwurst', 50], ['Anschreiben nur', 38, '#f3b8a0'], ['an der Kirchentür', 38, '#f3b8a0']], 512, 644), 1.72, .62, -1.2, Math.PI + .25, .12);
  { const [x, z] = ORT.napf; tafel(.12, .032, bild(240, 64, (c, w, h) => { c.fillStyle = '#f5ead0'; c.fillRect(0, 0, w, h); c.fillStyle = '#23463a'; c.font = `800 46px ${SCHRIFT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('MARTIN', w / 2, h / 2 + 3); }, muell), x, TRESEN + .026, z + .097, 0, -.12); }
  for (const [id, t, f] of [['limo', 'BRAUSE', '#d99a1c'], ['bier', 'KUCKUCK', '#7b3a14']]) { const [x, z] = ORT[id]; tafel(.18, .064, bild(340, 120, (c, w, h) => { c.fillStyle = f; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff3d6'; c.lineWidth = 7; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#fff3d6'; c.font = `800 58px ${SCHRIFT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, w / 2, h / 2 + 4); }, muell), x - .035, TRESEN + .335, z - .158, 0, -.3); }
  // Trinkgeldglas
  { const [x, z] = ORT.glas, j = new THREE.Mesh(new THREE.CylinderGeometry(.052, .048, .15, 24, 1, true), M.glas); j.position.set(x, TRESEN + .075, z); j.renderOrder = 3; o.add(j); }
  // Kohlen mit Glut
  const uni = { uT: { value: 0 }, uL: { value: 1 } }, km = new THREE.MeshStandardMaterial({ color: '#37302d', roughness: 1 }); muell.push(km);
  km.onBeforeCompile = (s) => { Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aGlut; varying vec2 vGlut; varying vec3 vKp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlut = aGlut; vKp = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT, uL; varying vec2 vGlut; varying vec3 vKp;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    float gl = vGlut.x * (.62 + .38 * sin(uT * (.9 + vGlut.y) + vGlut.y * 40.)) * uL; gl *= .55 + .45 * sin(vKp.x * 90. + vKp.y * 70. + vGlut.y * 9. + uT * .6);
    gl = clamp(gl, 0., 1.); totalEmissiveRadiance += mix(vec3(.5, .02, .0), vec3(1.25, .24, .015), gl) * gl * gl * 1.5;`); };
  const kg = new THREE.IcosahedronGeometry(.027, 1), P = kg.attributes.position; for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i); const f = 1 + .16 * Math.sin(V.x * 160 + V.y * 90) * Math.cos(V.z * 130); P.setXYZ(i, V.x * f, V.y * f * .8, V.z * f); } kg.computeVertexNormals();
  const N = 260, kohlen = new THREE.InstancedMesh(kg, km, N), gl = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const u = (i * .61803) % 1, w = (i * .7548777) % 1, x = gx - gw / 2 + .035 + u * (gw - .07), z = -gd / 2 + .035 + w * (gd - .07), h = 1 - Math.min(1, Math.hypot((x - gx) / .5, z / .52)); X.compose(V.set(x, TRESEN + .022 + (i % 5) * .003, z), Q.setFromEuler(EU.set(i, i * 2.1, i * .7)), V2.setScalar(.8 + (i % 7) * .07)); kohlen.setMatrixAt(i, X); gl[i * 2] = .35 + .75 * h; gl[i * 2 + 1] = (i * .37) % 1; }
  kg.setAttribute('aGlut', new THREE.InstancedBufferAttribute(gl, 2)); kohlen.receiveShadow = true; o.add(kohlen);
  return { o, kohle(t, luft) { uni.uT.value = t; uni.uL.value = luft; }, schuettel: kohlen };
}

/** Bratwürste als ein InstancedMesh. Jede hat zwei Seiten mit eigener Bräune (0 roh, 1 goldbraun, 1.8 Kohle) */
export class Wuerste {
  constructor(n, muell) {
    this.n = n; this.uni = { uT: { value: 0 } }; const m = new THREE.MeshStandardMaterial({ roughness: .5 }); muell.push(m);
    m.onBeforeCompile = (s) => { s.uniforms.uT = this.uni.uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aBr; varying vec4 vBr; varying vec3 vWp, vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBr = aBr; vWp = position; vWn = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uT; varying vec4 vBr; varying vec3 vWp, vWn; float wBr;
        float wn(vec2 p) { return sin(p.x * 1.7 + sin(p.y * 1.3)) * sin(p.y * 1.9 + sin(p.x * 1.1)); }
        vec3 wf(float b) { vec3 r = vec3(.72, .42, .33), h = vec3(.60, .29, .13), g = vec3(.36, .115, .026), d = vec3(.13, .036, .013), k = vec3(.012, .01, .009);
          return b < .45 ? mix(r, h, b / .45) : b < .95 ? mix(h, g, (b - .45) / .5) : b < 1.4 ? mix(g, d, (b - .95) / .45) : mix(d, k, clamp((b - 1.4) / .4, 0., 1.)); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float wno = wn(vWp.xy * 85. + vBr.w * 20.) * .5 + wn(vWp.xz * 190. + vBr.w * 7.) * .3; float wsd = smoothstep(-.5, .5, vWn.y + wno * .25); wBr = mix(vBr.y, vBr.x, wsd); float wb = max(0., wBr + wno * .13 * smoothstep(.1, .8, wBr));
        vec3 wc = wf(wb); float st = smoothstep(.62, .9, sin((vWp.x + vWp.z * .55) * 165.)) * smoothstep(.35, .75, abs(vWn.y)) * smoothstep(.3, .85, wBr); wc *= mix(1., .3, st); diffuseColor.rgb = wc;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.55, .2, smoothstep(.4, 1., wBr)) + .6 * smoothstep(1.35, 1.8, wBr);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float wu = smoothstep(-.15, .9, dot(normal, -normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz))); totalEmissiveRadiance += vec3(.8, .13, .015) * vBr.z * wu * (.75 + .25 * sin(uT * 9. + vBr.w * 30.)) * .55; float em = smoothstep(1.45, 1.8, wBr) * smoothstep(.35, .8, wn(vWp.xz * 120. + uT * .7)); totalEmissiveRadiance += vec3(1.3, .28, .03) * em;`); };
    const g = new THREE.CapsuleGeometry(WR, .185, 8, 18, 8); g.rotateZ(Math.PI / 2); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), e = Math.max(0, Math.abs(x) - .112) * 7, w = 1 + .03 * Math.sin(x * 55) - e * .35; P.setXYZ(i, x + Math.sign(x) * e * .012, P.getY(i) * w, P.getZ(i) * w + x * x * 1.5 - .009); } g.computeVertexNormals();
    this.br = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.br.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aBr', this.br); this.o = new THREE.InstancedMesh(g, m, n); this.o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.o.castShadow = this.o.receiveShadow = true; this.o.frustumCulled = false; this.frei = [...Array(n).keys()]; X.makeScale(0, 0, 0); for (let i = 0; i < n; i++) this.o.setMatrixAt(i, X);
  }
  nimm() { return this.frei.pop() ?? -1; }
  gib(i) { if (i < 0) return; X.makeScale(0, 0, 0); this.o.setMatrixAt(i, X); this.o.instanceMatrix.needsUpdate = true; this.frei.push(i); }
  setze(i, m, a, b, glut, saat) { if (i < 0) return; this.o.setMatrixAt(i, m); this.br.setXYZW(i, a, b, glut, saat); this.o.instanceMatrix.needsUpdate = this.br.needsUpdate = true; }
}

/** Geteilte Geometrien für Brötchen, Soßen, Gläser */
export function backwaren(M, muell) {
  const halb = (oben) => { const g = new THREE.SphereGeometry(1, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2), P = g.attributes.position, N = P.count, c = new Float32Array(N * 3), a = C('#d99a4e'), b = C('#a9632a'), w = C('#e9bd7e');
    for (let i = 0; i < N; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = oben ? 1 : .8, k = oben ? 1 - .13 * Math.exp(-z * z * 60) * Math.max(0, y) * (Math.abs(x) < .8 ? 1 : 0) : 1; P.setXYZ(i, x * .108, y * (oben ? .05 : .034) * k, z * .07 * (1 - .12 * x * x)); const t = Math.max(0, y) + .15 * Math.sin(x * 9) * Math.sin(z * 7), q = t < .35 ? w.clone().lerp(a, t / .35) : a.clone().lerp(b, Math.min(1, (t - .35) / .6) * f); if (oben && Math.exp(-z * z * 60) > .6 && y > .5) q.lerp(w, .7); q.toArray(c, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const d = new THREE.CircleGeometry(1, 26); d.rotateX(Math.PI / 2); d.scale(.108, 1, .07); const DP = d.attributes.position; for (let i = 0; i < DP.count; i++) DP.setZ(i, DP.getZ(i) * (1 - .12 * (DP.getX(i) / .108) ** 2)); const dc = new Float32Array(DP.count * 3), kr = C('#f6e4bd'), ra = C('#dba866'); for (let i = 0; i < DP.count; i++) (i === 0 ? kr : ra).clone().lerp(kr, i ? .45 : 1).toArray(dc, i * 3); d.setAttribute('color', new THREE.BufferAttribute(dc, 3)); const m = mergeGeometries([g.toNonIndexed(), d.toNonIndexed()]); if (!oben) { m.scale(1, -1, 1); const A = m.attributes; for (const k of ['position', 'normal', 'color', 'uv']) if (A[k]) for (let i = 0; i < A[k].count; i += 3) { const n = A[k].itemSize; for (let j = 0; j < n; j++) { const s = A[k].array[(i + 1) * n + j]; A[k].array[(i + 1) * n + j] = A[k].array[(i + 2) * n + j]; A[k].array[(i + 2) * n + j] = s; } } } return m; };
  const zick = (r, amp, saat) => { const pts = []; for (let i = 0; i <= 9; i++) pts.push(new THREE.Vector3(-.098 + i * .0218, .004 * Math.sin(i * 2 + saat) - Math.abs(i - 4.5) * .0008, (i % 2 ? amp : -amp))); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, r, 7, false); };
  const zw = new Kit(), gu = new Kit(); for (let i = 0; i < 46; i++) { const x = -.1 + .2 * ((i * .618) % 1), z = -.03 + .06 * ((i * .7549) % 1), y = .006 + .008 * ((i * .37) % 1) - Math.abs(z) * .35; zw.add('matt', new THREE.TorusGeometry(.0085, .0028, 5, 8, 3.6), ['#a5601f', '#c9852f', '#8b4a17', '#dba24c'][i % 4], { p: [x, y, z], r: [1.2 + i % 3 * .3, i * 1.3, i * .7] }); }
  for (let i = 0; i < 5; i++) { const x = -.08 + i * .04, r = [.25 * (i % 2 ? 1 : -1), 0, .3]; gu.rohr('glanz', .027, .027, .006, x, .008, (i % 2 - .5) * .016, '#4f7a2a', { r }, 18); gu.rohr('glanz', .0225, .0225, .0074, x, .008, (i % 2 - .5) * .016, '#b4cc76', { r }, 18); }
  const mg = (k) => { const g = k.gruppe(M).children[0]; return g.geometry; }, S = new THREE.MeshStandardMaterial({ color: '#e0a918', roughness: .28 }), T = new THREE.MeshStandardMaterial({ color: '#b5200f', roughness: .25 }); muell.push(S, T);
  const B = { oben: halb(true), unten: halb(false), senf: zick(.0062, .017, 0), ketchup: zick(.0066, .013, 2), zwiebel: mg(zw), gurke: mg(gu), glas: new THREE.CylinderGeometry(.051, .047, .2, 28, 1, true), boden: new THREE.CylinderGeometry(.046, .046, .008, 28), saft: new THREE.CylinderGeometry(.0464, .0446, 1, 28), schaum: new THREE.CylinderGeometry(.0466, .046, 1, 28), ring: new THREE.TorusGeometry(.0508, .0024, 6, 36), strahl: new THREE.CylinderGeometry(.0055, .0045, 1, 10), M, S, T };
  B.saft.translate(0, .5, 0); B.schaum.translate(0, .5, 0); B.strahl.translate(0, -.5, 0); muell.push(...Object.values(B).filter((g) => g.isBufferGeometry)); return B;
}

export class Semmel {
  constructor(B) {
    this.o = new THREE.Group(); const m = (g, x) => { const q = new THREE.Mesh(g, x); q.castShadow = q.receiveShadow = true; return q; };
    this.unten = m(B.unten, B.M.matt); this.unten.position.y = .035; this.deckel = new THREE.Group(); this.deckel.position.set(0, .036, -.05); const d = m(B.oben, B.M.matt); d.position.z = .05; this.deckel.add(d); this.o.add(this.unten, this.deckel);
    this.lagen = {}; for (const k of ['senf', 'ketchup', 'zwiebel', 'gurke']) { const q = this.lagen[k] = m(B[k], k === 'senf' ? B.S : k === 'ketchup' ? B.T : k === 'gurke' ? B.M.glanz : B.M.matt); q.visible = false; q.castShadow = false; this.o.add(q); }
    this.auf = 0; this.wachs = []; this.wm = new THREE.Matrix4(); this.setAuf(0);
  }
  setAuf(k) { this.auf = k; this.deckel.rotation.x = -k * 1.28; this.deckel.position.y = .036 + k * .012; this.deckel.position.z = -.05 - k * .012; }
  /** Lage auftragen; hoehe = laufende Nummer */
  lage(k, i, wurst) { const q = this.lagen[k]; q.visible = true; q.position.set(0, (wurst ? .093 : .04) + i * .0075, wurst ? .004 : 0); this.wachs.push({ q, t: 0 }); }
  /** Matrix einer Wurst im Brötchen (Standkoordinaten) */
  wurstMatrix(S) { if (this.o.parent !== S) { this.o.updateWorldMatrix(true, false); return this.wm.makeTranslation(0, .062, .004).premultiply(this.o.matrixWorld).premultiply(X.copy(S.matrixWorld).invert()); } this.o.updateMatrix(); return this.wm.makeTranslation(0, .062, .004).premultiply(this.o.matrix); }
  update(dt) { if (!this.wachs.length) return; for (const w of this.wachs) { w.t = Math.min(1, w.t + dt * 4.5); w.q.scale.x = Math.max(.02, w.t); w.q.position.x = -.1 * (1 - w.t); } this.wachs = this.wachs.filter((w) => w.t < 1); }
}

/** Glas mit Eichstrich. stand 0..1.15 */
export class Glas {
  constructor(B, art) {
    this.o = new THREE.Group(); this.art = art; const m = (g, x) => new THREE.Mesh(g, x); this.g = m(B.glas, B.M.glas); this.g.position.y = .1; this.g.renderOrder = 4; const b = m(B.boden, B.M.boden); b.position.y = .006;
    this.saft = m(B.saft, B.M[art]); this.saft.position.y = .012; this.saft.renderOrder = 2; this.schaum = m(B.schaum, B.M.schaum); this.strich = m(B.ring, B.M.strich); this.strich.rotation.x = Math.PI / 2; this.strich.position.y = .012 + STRICH * .185; this.strich.renderOrder = 5; this.o.add(this.g, b, this.saft, this.schaum, this.strich); this.g.castShadow = false; this.saft.castShadow = true; this.set(0, 0);
  }
  /** stand: Oberkante gesamt, schaum: Anteil davon */
  set(stand, schaum) { const h = Math.min(1, stand) * .185, s = Math.min(h, schaum * .185); this.saft.visible = h - s > .001; this.saft.scale.set(1, Math.max(.0001, h - s), 1); this.schaum.visible = s > .0015; this.schaum.scale.set(1, Math.max(.0001, s), 1); this.schaum.position.y = .012 + h - s; }
}

/** Werkzeuge: Zange, Messer, Soßenflaschen, Zapfhebel */
export function werkzeuge(M) {
  const zange = new THREE.Group(), arme = [];
  for (const s of [1, -1]) { const k = new Kit(); k.box('metall', .012, .34, .006, 0, .17, 0, '#b9bfc3'); k.rund('metall', .03, .05, .007, 0, .012, -.002 * s, '#c8cdd1', .003); k.box('metall', .03, .006, .014, 0, -.008, .007 * -s, '#c8cdd1'); const a = k.gruppe(M); a.position.set(0, 0, .03 * s); a.rotation.x = -.09 * s; arme.push(a); zange.add(a); }
  { const k = new Kit(); k.rohr('metall', .014, .014, .05, 0, .335, 0, '#9aa1a6', { r: [0, 0, Math.PI / 2] }); k.rund('matt', .022, .12, .05, 0, .27, 0, '#23463a', .008); zange.add(k.gruppe(M)); }
  zange.userData.greif = (k) => { arme[0].position.z = .036 - k * .012; arme[1].position.z = -.036 + k * .012; };
  const messer = new Kit().add('metall', new THREE.BoxGeometry(.25, .034, .003), '#dfe4e7', { p: [-.06, 0, 0] }).box('metall', .25, .006, .0016, -.06, -.02, 0, '#f4f7f8').rund('matt', .11, .028, .02, .12, .004, 0, '#4e3826', .008).gruppe(M); messer.visible = false;
  const fl = (id, f, kappe) => { const o = new THREE.Group(), g = new Kit().dreh('glanz', [[0, 0], [.036, 0], [.039, .012], [.039, .13], [.03, .15], [.022, .155], [0, .155]], 0, 0, 0, f).dreh('glanz', [[.024, .153], [.024, .165], [.009, .175], [.004, .21], [0, .21]], 0, 0, 0, kappe).rohr('glanz', .0396, .0396, .055, 0, .075, 0, '#f8efd9').gruppe(M); o.add(g); const [x, z] = ORT[id]; o.position.set(x, TRESEN, z); o.userData.heim = o.position.clone(); return o; };
  const flaschen = { senf: fl('senf', '#e2ad1e', '#c98a10'), ketchup: fl('ketchup', '#b82a1a', '#f3ead6') };
  const hebel = {}; for (const [id, f] of [['limo', '#e8b02c'], ['bier', '#6d3413']]) { const p = new THREE.Group(), [x, z] = ORT[id]; p.position.set(x, TRESEN + .29, z - .03); p.add(new Kit().rohr('metall', .006, .006, .06, 0, .03, 0, '#d0a552', {}, 10).dreh('glanz', [[0, .05], [.012, .052], [.02, .08], [.022, .12], [.014, .145], [0, .15]], 0, 0, 0, f).gruppe(M)); hebel[id] = p; }
  return { zange, messer, flaschen, hebel };
}

/** Schwan Martin. Schaut nach -z. ziel = Kopfposition in Schwankoordinaten */
export class Schwan {
  constructor(M) {
    this.o = new THREE.Group(); const w = '#f7f5ee', k = new Kit(), g = new THREE.SphereGeometry(1, 26, 18), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), t = Math.max(0, z), f = 1 - .5 * t * t; P.setXYZ(i, x * .17 * f, y * .15 * f + t * t * .11 + (z < 0 ? z * z * .03 : 0), z * .34 + t * t * .07); } g.computeVertexNormals(); k.add('matt', g, w); for (let i = -2; i <= 2; i++) k.add('matt', new THREE.SphereGeometry(1, 8, 6), '#fffdf6', { p: [i * .022, .125 + Math.abs(i) * -.008, .37], r: [-.75, i * .18, 0], s: [.022, .011, .1] });
    for (const x of [-.07, .07]) { k.rohr('matt', .012, .014, .2, x, -.2, .03, '#2b2b2e', {}, 8); k.add('matt', new THREE.SphereGeometry(1, 10, 6), '#2b2b2e', { p: [x, -.3, -.02], s: [.045, .01, .06] }); } this.leib = new THREE.Group(); this.leib.add(k.gruppe(M)); this.o.add(this.leib); this.leib.position.y = .31;
    this.fluegel = [1, -1].map((s) => { const p = new THREE.Group(), q = new Kit(); q.add('matt', new THREE.SphereGeometry(1, 16, 10), '#fbf9f2', { p: [s * .018, -.01, .12], s: [.03, .1, .2] }); for (let i = 0; i < 6; i++) q.add('matt', new THREE.SphereGeometry(1, 8, 6), i % 2 ? '#ffffff' : '#efece2', { p: [s * .022, -.06 + i * .026, .24 + i * .012], r: [.12 + i * .05, 0, 0], s: [.012, .018, .15] }); p.add(q.gruppe(M)); p.position.set(s * .145, .05, -.1); this.leib.add(p); return p; });
    this.kopf = new THREE.Group(); const h = new Kit(); h.add('matt', new THREE.SphereGeometry(1, 16, 12), w, { s: [.04, .042, .058] }); h.add('glanz', new THREE.ConeGeometry(.024, .1, 12), '#e8862a', { p: [0, -.012, -.092], r: [-Math.PI / 2, 0, 0], s: [1, 1, .62] }); h.add('glanz', new THREE.SphereGeometry(.014, 10, 8), '#1c1b1d', { p: [0, .016, -.058] }); h.add('matt', new THREE.SphereGeometry(1, 12, 8), '#1c1b1d', { p: [0, 0, -.046], s: [.031, .018, .02] }); h.box('glanz', .02, .008, .014, 0, -.02, -.142, '#1c1b1d');
    for (const x of [-1, 1]) { h.add('glanz', new THREE.SphereGeometry(.0085, 10, 8), '#0d0d0f', { p: [x * .034, .012, -.026] }); h.add('glanz', new THREE.SphereGeometry(.0028, 6, 5), '#ffffff', { p: [x * .041, .016, -.03] }); } this.kopf.add(h.gruppe(M));
    this.brauen = [1, -1].map((s) => { const b = new Kit().box('matt', .006, .006, .032, s * .037, .028, -.026, '#3a3835').gruppe(M); this.kopf.add(b); return b; }); this.o.add(this.kopf);
    this.R = 16; this.S = 12; const hg = this.hg = new THREE.BufferGeometry(), nn = (this.R + 1) * (this.S + 1), idx = []; hg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nn * 3), 3)); hg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nn * 3), 3)); const cf = new Float32Array(nn * 3).fill(1), cw = C(w); for (let i = 0; i < nn; i++) cw.toArray(cf, i * 3); hg.setAttribute('color', new THREE.BufferAttribute(cf, 3)); for (let i = 0; i < this.R; i++) for (let j = 0; j < this.S; j++) { const a = i * (this.S + 1) + j, b = a + this.S + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } hg.setIndex(idx); const hm = this.hals = new THREE.Mesh(hg, M.matt); hm.castShadow = true; hm.frustumCulled = false; this.o.add(hm);
    this.ziel = new THREE.Vector3(0, .85, -.35); this.blick = new THREE.Vector3(0, .6, -1); this.t = 0; this.flatter = 0; this.wut = 0; this.o.traverse((m) => { m.frustumCulled = false; });
  }
  /** ziel (Kopf) und blick (Punkt) in Schwankoordinaten setzen, dann update */
  update(dt) {
    this.t += dt; const f = this.flatter; this.fluegel.forEach((p, i) => { const s = i ? -1 : 1; p.rotation.z = s * (f * (1.05 + .75 * Math.sin(this.t * 24)) + .03 * Math.sin(this.t * 2)); p.rotation.y = s * f * .35; }); this.brauen.forEach((b) => { b.rotation.x = this.wut * .55; }); this.leib.rotation.z = f * .06 * Math.sin(this.t * 17); this.leib.position.y = .31 + .006 * Math.sin(this.t * 2.2);
    const K = this.kopf; K.position.lerp(this.ziel, 1 - Math.exp(-dt * 16)); V.copy(this.blick).sub(K.position); const yaw = Math.atan2(-V.x, -V.z), pit = Math.atan2(V.y, Math.hypot(V.x, V.z)); K.rotation.set(pit, yaw, 0, 'YXZ');
    // Hals als kubische Kurve vom Leib zum Hinterkopf
    const a = V.set(0, .4, -.27), d = V2.set(0, -.012, .045).applyEuler(K.rotation).add(K.position), dist = a.distanceTo(d), pos = this.hg.attributes.position, no = this.hg.attributes.normal, bx = 0, by = a.y + dist * .55, bz = a.z - .16, back = V3.set(0, -.1, .9).applyEuler(K.rotation), cx = d.x + back.x * dist * .38, cy = d.y + back.y * dist * .3 + .03, cz = d.z + back.z * dist * .38; 
    for (let i = 0; i <= this.R; i++) { const t = i / this.R, u = 1 - t, A = u * u * u, B = 3 * u * u * t, D = 3 * u * t * t, E = t * t * t, x = A * a.x + B * bx + D * cx + E * d.x, y = A * a.y + B * by + D * cy + E * d.y, z = A * a.z + B * bz + D * cz + E * d.z, tx = 3 * u * u * (bx - a.x) + 6 * u * t * (cx - bx) + 3 * t * t * (d.x - cx), ty = 3 * u * u * (by - a.y) + 6 * u * t * (cy - by) + 3 * t * t * (d.y - cy), tz = 3 * u * u * (bz - a.z) + 6 * u * t * (cz - bz) + 3 * t * t * (d.z - cz), l = Math.hypot(tx, ty, tz) || 1;
      // Seitenachse immer nahe x halten: Tangente x (tangente x X)
      const Tx = tx / l, Ty = ty / l, Tz = tz / l; let ux = 1 - Tx * Tx, uy = -Tx * Ty, uz = -Tx * Tz; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul; const vx = Ty * uz - Tz * uy, vy = Tz * ux - Tx * uz, vz = Tx * uy - Ty * ux, r = .056 * (1 - t) ** 1.6 + .029 + (i === this.R ? -.006 : 0);
      for (let j = 0; j <= this.S; j++) { const w = j / this.S * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), q = i * (this.S + 1) + j, nx = ux * c + vx * s, ny = uy * c + vy * s, nz = uz * c + vz * s; pos.setXYZ(q, x + nx * r, y + ny * r, z + nz * r); no.setXYZ(q, nx, ny, nz); } }
    pos.needsUpdate = no.needsUpdate = true;
  }
  /** Punkt vor dem Schnabel in Standkoordinaten */
  schnabel(out) { return out.set(0, -.015, -.13).applyEuler(this.kopf.rotation).add(this.kopf.position).multiply(this.o.scale).applyQuaternion(this.o.quaternion).add(this.o.position); }
}

/** Rauch, Funken, Federn, Krümel, Tropfen: ein Zeichenaufruf. arten: 0 weich, 1 Punkt, 2 Feder, 3 Stern */
export class Partikel {
  constructor(n, muell) {
    this.n = n; this.i = 0; this.d = Array.from({ length: n }, () => ({ l: 0 })); const g = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.c = new THREE.BufferAttribute(new Float32Array(n * 4), 4); this.e = new THREE.BufferAttribute(new Float32Array(n * 4), 4); for (const [k, a] of [['position', this.p], ['aC', this.c], ['aE', this.e]]) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    this.uni = { uH: { value: 720 } }; const m = new THREE.ShaderMaterial({ uniforms: this.uni, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 aC, aE; varying vec4 vC, vE; uniform float uH; void main() { vC = aC; vE = aE; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = aC.a <= .001 ? 0. : aE.x * uH * projectionMatrix[1][1] * .5 / max(.05, -p.z); }',
      fragmentShader: `varying vec4 vC, vE; void main() { vec2 q = gl_PointCoord * 2. - 1.; float c = cos(vE.y), s = sin(vE.y); q = mat2(c, -s, s, c) * q; float r = length(q), a; 
        if (vE.z < .5) { a = smoothstep(1., .1, r + .16 * sin(q.x * 5. + vE.y * 3.) * sin(q.y * 6.)); a *= a; } else if (vE.z < 1.5) a = smoothstep(1., .72, r); else if (vE.z < 2.5) { float w = .34 * (1. - q.x * q.x) * (1. + .25 * q.x); a = smoothstep(w, w * .75, abs(q.y)) * step(abs(q.x), .96) * (.82 + .18 * step(.04, abs(q.y))); } else a = max(0., smoothstep(.16, .0, abs(q.x) * (abs(q.y) + .1) * 2.4) * smoothstep(1., .2, r));
        if (a * vC.a < .004) discard; gl_FragColor = vec4(vC.rgb, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float A = a * vC.a; gl_FragColor = vec4(gl_FragColor.rgb * A, A * (1. - vE.w)); }` }); muell.push(m); this.o = new THREE.Points(g, m); this.o.frustumCulled = false; this.o.renderOrder = 8;
  }
  /** {x,y,z,vx,vy,vz,g,zieh,s,s2,l,r,gr,b,a,art,add,dreh} */
  neu(q) { const d = this.d[this.i = (this.i + 1) % this.n]; Object.assign(d, { vx: 0, vy: 0, vz: 0, g: 0, zieh: 1, s: .05, s2: null, r: 1, gr: 1, b: 1, a: 1, art: 0, add: 0, w: Math.random() * 6.3, dreh: 0, ein: 0 }, q); d.L = d.l; d.s2 ??= d.s; return d; }
  update(dt) { for (let i = 0; i < this.n; i++) { const d = this.d[i]; if (d.l <= 0) { if (this.c.array[i * 4 + 3] !== 0) this.c.setW(i, 0); continue; } d.l -= dt; const k = Math.exp(-dt * d.zieh); d.vx *= k; d.vy = d.vy * k - d.g * dt; d.vz *= k; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.g > 0 && d.y < (d.boden ?? -9)) { d.y = d.boden; d.vx = d.vz = d.vy = 0; } d.w += d.dreh * dt; const t = 1 - Math.max(0, d.l) / d.L; this.p.setXYZ(i, d.x, d.y, d.z); this.c.setXYZW(i, d.r, d.gr, d.b, d.l <= 0 ? 0 : d.a * Math.min(1, t / Math.max(.001, d.ein)) * Math.min(1, (1 - t) * 2.2)); this.e.setXYZW(i, d.s + (d.s2 - d.s) * t, d.w, d.art, d.add); } this.p.needsUpdate = this.c.needsUpdate = this.e.needsUpdate = true; }
}

/** Auswahlrahmen und Bräune-Anzeigen (flache Schilder ohne Tiefenprüfung) */
export function rahmen(muell) {
  const u = { uS: { value: new THREE.Vector2(.1, .1) }, uC: { value: C('#fff2c4') }, uA: { value: 1 } }, m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'uniform vec2 uS; varying vec2 vP; void main() { vP = position.xy * (uS + .03) * 2.; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0., 1.); }', fragmentShader: 'uniform vec2 uS; uniform vec3 uC; uniform float uA; varying vec2 vP; void main() { vec2 q = abs(vP) - uS + .035; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .035; float w = fwidth(d); float a = smoothstep(.0052 + w, .0052 - w, abs(d)) + .22 * smoothstep(.026, 0., abs(d)); if (a < .01) discard; gl_FragColor = vec4(uC, min(1., a) * uA); }' }); muell.push(m); const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); o.rotation.x = -Math.PI / 2; o.renderOrder = 20; o.frustumCulled = false; return { o, u };
}
export class Anzeigen {
  constructor(n, muell) {
    this.n = n; this.uni = { uT: { value: 0 } }; const g = new THREE.PlaneGeometry(1, 1); this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aA', this.a);
    const m = new THREE.ShaderMaterial({ uniforms: this.uni, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'attribute vec4 aA; varying vec4 vA; varying vec2 vU; void main() { vA = aA; vU = uv; vec4 c = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * vec2(.23, .041); gl_Position = projectionMatrix * c; }',
      fragmentShader: `uniform float uT; varying vec4 vA; varying vec2 vU; vec3 f(float b) { vec3 r = vec3(.93, .66, .58), g = vec3(1., .76, .2), d = vec3(.62, .25, .08), k = vec3(.12); return b < .88 ? mix(r, vec3(.95, .7, .4), b / .88) : b < 1.28 ? g : b < 1.7 ? d : k; }
      float box(vec2 p, vec2 s, float r) { vec2 q = abs(p) - s + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
      void main() { vec2 p = (vU - .5) * vec2(5.6, 1.); float o = box(p, vec2(2.76, .46), .46), w = fwidth(p.y); if (o > 0.) discard; vec3 c = vec3(.07, .06, .06); float a = .8, puls = .5 + .5 * sin(uT * 11.);
        // links: Zustand der oberen Seite, rechts: Balken der Seite auf der Glut mit goldener Zone
        float k = length(p - vec2(-2.28, 0.)); if (k < .33) { c = f(vA.x); a = 1.; if (k > .25) c = vA.x > .88 && vA.x < 1.28 ? vec3(1.) : c * .55; }
        vec2 b = p - vec2(.42, 0.); float r = box(b, vec2(2.25, .24), .24); if (r < 0.) { float v = (b.x + 2.25) / 4.5 * 1.9; bool z = v > .88 && v < 1.28; c = z ? vec3(.5, .39, .12) : vec3(.24, .22, .21); if (v < vA.y) c = f(vA.y) * (z ? 1.12 : 1.); a = .98; if (z && vA.y > .88 && vA.y < 1.28) c = mix(vec3(1., .82, .3), vec3(1., .98, .8), puls); if (vA.y > 1.28 && vA.y < 1.8 && v < vA.y) c = mix(c, vec3(1., .25, .1), puls * .75); }
        if (vA.z > .5 && o > -.09) { c = mix(vec3(1., .8, .3), vec3(1., 1., .85), puls); a = 1.; }
        gl_FragColor = vec4(c, a * vA.w); }` }); muell.push(m); this.o = new THREE.InstancedMesh(g, m, n); this.o.frustumCulled = false; this.o.renderOrder = 18;
  }
  setze(i, x, y, z, oben, unten, fertig, a) { X.makeTranslation(x, y, z); this.o.setMatrixAt(i, X); this.a.setXYZW(i, oben, unten, fertig ? 1 : 0, a); this.o.instanceMatrix.needsUpdate = this.a.needsUpdate = true; }
}

/** Münzen, die ins Trinkgeldglas fliegen und liegen bleiben */
export class Muenzen {
  constructor(n, muell) { const m = new THREE.MeshStandardMaterial({ color: '#e2b13c', roughness: .28, metalness: .85, emissive: '#5a3a00', emissiveIntensity: .5 }); muell.push(m); this.n = n; this.i = 0; this.o = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0135, .0135, .0035, 14), m, n); this.o.frustumCulled = false; X.makeScale(0, 0, 0); for (let i = 0; i < n; i++) this.o.setMatrixAt(i, X); this.flug = []; this.liegt = 0; }
  wirf(x, y, z, spaeter = 0) { const i = this.i++ % this.n, a = i * 2.399, r = .034 * Math.sqrt((i % 9) / 9), h = Math.min(.13, .006 + i * .0021), [gx, gz] = ORT.glas; this.flug = this.flug.filter((f) => f.i !== i); this.flug.push({ i, t: -spaeter, a: [x, y, z], b: [gx + Math.cos(a) * r, TRESEN + h, gz + Math.sin(a) * r], w: a }); }
  update(dt, klang) { if (!this.flug.length) return; for (const f of this.flug) { f.t += dt * 1.9; const t = Math.max(0, Math.min(1, f.t)); if (f.t < 0) continue; V.set(f.a[0] + (f.b[0] - f.a[0]) * t, f.a[1] + (f.b[1] - f.a[1]) * t + Math.sin(t * Math.PI) * .32, f.a[2] + (f.b[2] - f.a[2]) * t); if (t > .8) { V.x = f.b[0]; V.z = f.b[2]; } X.compose(V, Q.setFromEuler(EU.set(t < 1 ? f.w + t * 14 : (f.w % .6) - .3, f.w, t < 1 ? t * 9 : (f.w * 1.7 % .6) - .3)), ONE); this.o.setMatrixAt(f.i, X); if (t >= 1) { f.fertig = true; klang?.(); } } this.o.instanceMatrix.needsUpdate = true; this.flug = this.flug.filter((f) => !f.fertig); }
}

/** Zeigende Hand für die Touristen: weißer Handschuh wie ein Mauszeiger, damit niemand einen Arm vermisst */
export function zeigehand(M) { const k = new Kit(), h = '#fffdf6', d = '#e9dfca'; k.rund('matt', .066, .054, .034, 0, .115, 0, h, .014); k.add('matt', new THREE.CapsuleGeometry(.0125, .058, 4, 10), h, { p: [-.018, .06, 0] }); for (let i = 0; i < 3; i++) k.add('matt', new THREE.CapsuleGeometry(.0115, .016, 4, 10), d, { p: [.002 + i * .017, .088, .009] }); k.add('matt', new THREE.CapsuleGeometry(.0115, .03, 4, 8), h, { p: [-.038, .105, .008], r: [0, 0, .6] }); k.add('matt', new THREE.TorusGeometry(.027, .0095, 8, 20), '#2f5d4c', { p: [0, .147, 0], r: [Math.PI / 2, 0, 0] }); k.add('matt', new THREE.SphereGeometry(.027, 14, 8), h, { p: [0, .148, 0], s: [1, .55, 1] }); return k.gruppe(M, false); }
/** der Schein im Trinkgeldglas, auf den es Martin abgesehen hat */
export function geldschein(M) { const k = new Kit(); k.box('matt', .12, .066, .0016, 0, .02, 0, '#f1d9cf'); k.box('matt', .106, .053, .0024, 0, .02, 0, '#d9756c'); k.add('matt', new THREE.CylinderGeometry(.018, .018, .0034, 18), '#f6e6dd', { p: [.022, .02, 0], r: [Math.PI / 2, 0, 0] }); k.box('matt', .02, .03, .0034, -.03, .02, 0, '#f0b9ad'); return k.gruppe(M, false); }

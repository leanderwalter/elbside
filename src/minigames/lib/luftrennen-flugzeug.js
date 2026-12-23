// Luftrennen: Doppeldecker als Modell (ein Körper mit Eckenfarben, bewegliche Ruder, Luftschraube, Abziehbilder). Blick nach -z, Räder bei y = -1,5.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const F = (c) => new THREE.Color(c), sg = Math.sign, ab = Math.abs;

/** Farbe je Dreieck: fn(x, y, z) -> THREE.Color. Macht die Geometrie unindiziert, weiche Normalen bleiben. */
export function farbe(g, fn) {
  const o = g.index ? g.toNonIndexed() : g; if (o !== g) g.dispose(); const p = o.attributes.position, c = new Float32Array(p.count * 3), f = typeof fn === 'function' ? fn : () => fn;
  for (let i = 0; i < p.count; i += 3) { const q = f((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3); for (let k = 0; k < 3; k++) { c[(i + k) * 3] = q.r; c[(i + k) * 3 + 1] = q.g; c[(i + k) * 3 + 2] = q.b; } }
  o.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.deleteAttribute('uv'); return o;
}
export const bund = (l) => { const g = mergeGeometries(l, false); l.forEach((x) => x.dispose()); return g; };
/** Rumpf aus Querschnitten [z, y, rx, ry, eckig] */
function rumpf(S, n = 20) {
  const p = [], ix = []; for (const [z, y, rx, ry, e = 2] of S) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); p.push(rx * sg(c) * ab(c) ** (2 / e), y + ry * sg(s) * ab(s) ** (2 / e), z); }
  for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); }
  for (const [j, d] of [[0, 1], [S.length - 1, 0]]) { const m = p.length / 3; p.push(0, S[j][1], S[j][0]); for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; d ? ix.push(m, b, a) : ix.push(m, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); return g;
}
/** Tragfläche: halbe Spannweite b, Tiefe t, Dicke d, V-Form v; runde Enden */
const PROFIL = [[1, 0], [.8, .32], [.55, .75], [.3, 1], [.12, .82], [.03, .42], [0, 0], [.05, -.25], [.2, -.38], [.5, -.3], [.8, -.12]];
export function flaeche(b, t, d, v = 0, n = 32, rund = .95) {
  const p = [], ix = [], m = PROFIL.length; for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, x = u * b, r = Math.max(0, (ab(x) - (b - rund)) / rund), k = Math.max(.04, Math.sqrt(Math.max(0, 1 - r * r))), c = t * (.35 + .65 * k) * (r > .98 ? .55 : 1); for (const [q, y] of PROFIL) p.push(x, y * d * (.25 + .75 * k) + ab(x) * v, -t * .35 + (t - c) * .45 + q * c); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, c = i * m + (j + 1) % m; ix.push(a, a + m, c, c, a + m, c + m); }
  for (const [i, s] of [[0, 1], [n, 0]]) for (let j = 1; j < m - 1; j++) { const o = i * m; s ? ix.push(o, o + j, o + j + 1) : ix.push(o, o + j + 1, o + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); return g;
}
const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), OBEN = new THREE.Vector3(0, 1, 0);
/** Stab von a nach b; flach: Stromlinie */
export function stab(a, b, r = .03, flach = 1, seg = 6) { A.fromArray(a); B.fromArray(b); const l = A.distanceTo(B), g = new THREE.CylinderGeometry(r, r, l, seg, 1); g.scale(1, 1, flach); g.applyQuaternion(Q.setFromUnitVectors(OBEN, B.clone().sub(A).normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g; }

/** Abziehbilder: Startnummer im Kreis, Schriftzug, Zeichen */
function bogen(o) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'), P = '"Avenir Next Condensed","HelveticaNeue-CondensedBlack","Roboto Condensed","Arial Narrow",Impact,sans-serif';
  x.translate(256, 256); x.fillStyle = o.hell; x.beginPath(); x.arc(0, 0, 236, 0, 7); x.fill(); x.lineWidth = 26; x.strokeStyle = o.dunkel; x.beginPath(); x.arc(0, 0, 214, 0, 7); x.stroke(); x.fillStyle = o.dunkel; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${String(o.nr).length > 1 ? 270 : 330}px ${P}`; x.fillText(o.nr, 0, 18); x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = o.schrift ?? o.dunkel; x.font = `900 104px ${P}`; x.textAlign = 'center'; x.fillText(o.text, 768, 100, 490); x.font = `italic 700 50px Georgia,serif`; x.fillText(o.unter, 768, 190, 480);
  x.translate(768, 380); x.lineWidth = 24; x.strokeStyle = o.schrift ?? o.dunkel; x.lineCap = 'round'; o.zeichen?.(x); x.setTransform(1, 0, 0, 1, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function bild(w, h, u, m) { const g = new THREE.PlaneGeometry(w, h), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, u[0] + a.getX(i) * u[2], u[1] + a.getY(i) * u[3]); return g.applyMatrix4(m); }
const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));

let scheibenBild; // verwischte Luftschraube
function scheibe() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 10, 128, 128, 127); g.addColorStop(0, 'rgba(30,24,18,.5)'); g.addColorStop(.5, 'rgba(60,54,48,.2)'); g.addColorStop(.86, 'rgba(70,64,58,.17)'); g.addColorStop(.9, 'rgba(255,205,70,.42)'); g.addColorStop(.97, 'rgba(255,205,70,.36)'); g.addColorStop(1, 'rgba(255,205,70,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 3; i++) { x.save(); x.translate(128, 128); x.rotate(i * 2.094); const q = x.createLinearGradient(0, -40, 0, 40); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(.5, 'rgba(0,0,0,.45)'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, -40, 128, 80); x.restore(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Bemalungen: Du, Käthe, Dr. Tetzlaff */
export const LACK = {
  du: { rumpf: '#f1e6cd', haupt: '#c23a2b', zwei: '#f1e6cd', nase: '#c23a2b', leit: '#17474a', nr: 96, text: 'ELBSIDE', unter: 'geliehen, nicht geklaut', hell: '#f6eedb', dunkel: '#17383a', schrift: '#17383a', helm: '#6b4226', schal: '#c23a2b', jacke: '#4b3526', rauch: '#f2efe8', zeichen: (x) => { x.beginPath(); for (let i = 0; i < 3; i++) { x.moveTo(-150, -40 + i * 40); x.bezierCurveTo(-80, -90 + i * 40, -60, 10 + i * 40, 0, -40 + i * 40); x.bezierCurveTo(60, -90 + i * 40, 80, 10 + i * 40, 150, -40 + i * 40); } x.stroke(); } },
  kaethe: { rumpf: '#f3c64b', haupt: '#f3c64b', zwei: '#fff3cf', nase: '#7a4a24', leit: '#7a4a24', nr: 78, text: 'KÄTHES ECK', unter: 'heiß und fettig', hell: '#fff5dc', dunkel: '#6d3f1d', schrift: '#6d3f1d', helm: '#5a3a26', schal: '#3f7fb0', jacke: '#8d3f56', rauch: '#ffd97a', brille: 1, zeichen: (x) => { x.lineWidth = 30; x.beginPath(); x.moveTo(-60, 66); x.bezierCurveTo(-20, -10, 150, -10, 110, -70); x.bezierCurveTo(80, -110, 10, -90, 0, -40); x.bezierCurveTo(-10, -90, -80, -110, -110, -70); x.bezierCurveTo(-150, -10, 20, -10, 60, 66); x.stroke(); } },
  tetzlaff: { rumpf: '#1c1a22', haupt: '#1c1a22', zwei: '#d8a63c', nase: '#d8a63c', leit: '#d8a63c', nr: 1, text: 'ABLASS 2.0', unter: 'Jetzt im Abo', hell: '#d8a63c', dunkel: '#17151c', schrift: '#e2b654', helm: '#16151a', schal: '#f4f0e6', jacke: '#2a2634', rauch: '#b79be0', zeichen: (x) => { x.lineWidth = 22; x.beginPath(); x.arc(0, 0, 80, 0, 7); x.stroke(); x.fillStyle = '#e2b654'; x.font = '900 120px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('§', 0, 6); } },
};

/** baut einen Doppeldecker. geist: durchsichtige Fassung ohne Kleinteile */
export function doppeldecker(o = LACK.du, { geist = false } = {}) {
  const R = F(o.rumpf), H = F(o.haupt), Z = F(o.zwei), N = F(o.nase), L = F(o.leit), T = [], stahl = F('#8f979c'), dunkel = F('#24262a'), leder = F('#5b3a26'), gummi = F('#1b1b1d'), holz = F('#8a5a34');
  // Rumpf mit Motorhaube
  T.push(farbe(rumpf([[-2.62, 0, .5, .5], [-2.56, 0, .56, .56], [-2.3, 0, .61, .61], [-1.75, 0, .62, .62], [-1.68, 0, .56, .57]], 24), N));
  T.push(farbe(rumpf([[-1.72, 0, .53, .54, 2.1], [-1.3, .01, .52, .56, 2.3], [-1.1, .01, .515, .565, 2.4], [-.6, .02, .5, .58, 2.6], [-.42, .02, .495, .58, 2.6], [.1, .03, .48, .58, 2.6], [.6, .04, .45, .55, 2.5], [1.2, .07, .37, .46, 2.4], [1.42, .08, .345, .43, 2.4], [1.7, .1, .3, .38, 2.3], [1.95, .11, .265, .34, 2.2], [2.5, .15, .17, .26, 2.1], [3.25, .2, .05, .16, 2]], 20), (x, y, z) => z < -1.1 ? L : z < -1.02 ? Z : z > 1.42 && z < 1.7 ? H : z > 1.7 && z < 1.95 ? L : z > 2.5 ? H : y < -.18 && z < 1.4 ? H : R));
  // Sternmotor: Ring, Zylinder, Nabe
  T.push(farbe(new THREE.TorusGeometry(.5, .075, 8, 28).translate(0, 0, -2.6), N)); T.push(farbe(new THREE.CircleGeometry(.47, 20).rotateY(Math.PI).translate(0, 0, -2.5), dunkel));
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + .2, c = Math.cos(a), s = Math.sin(a); T.push(farbe(stab([c * .14, s * .14, -2.55], [c * .44, s * .44, -2.55], .085, 1, 8), (x, y) => (Math.hypot(x, y) * 30 | 0) % 2 ? stahl : dunkel)); }
  T.push(farbe(stab([.3, -.5, -1.9], [.36, -.66, -1.2], .06, 1, 8), F('#5c4a3e')), farbe(stab([-.3, -.5, -1.9], [-.36, -.66, -1.2], .06, 1, 8), F('#5c4a3e')));
  // Tragflächen mit Strahlenmuster
  const strahl = (x, y, z) => { const a = Math.atan2(ab(x) + .25, z + 1.9) * 7.4; return ab(x) > 3.55 ? L : (a | 0) % 2 ? H : Z; }, oben = flaeche(4.3, 1.34, .1, .012, 44), unten = flaeche(3.85, 1.2, .09, .035, 40);
  T.push(farbe(oben.translate(0, 1.18, -.5), strahl), farbe(unten.translate(0, -.36, .05), strahl));
  for (const s of [-1, 1]) {
    // Baldachin, N-Stiele, Drähte
    for (const [x0, y0, z0, x1, z1] of [[.4, .5, -.95, .62, -.85], [.4, .5, -.1, .62, -.12]]) T.push(farbe(stab([s * x0, y0, z0], [s * x1, 1.2, z1], .035, 1.7), stahl));
    T.push(farbe(stab([s * 2.75, -.26, -.15], [s * 2.9, 1.21, -.72], .034, 2), Z), farbe(stab([s * 2.75, -.26, .5], [s * 2.9, 1.21, -.05], .034, 2), Z), farbe(stab([s * 2.75, -.26, .5], [s * 2.9, 1.21, -.72], .026, 2), Z));
    if (!geist) for (const [a, b] of [[[.5, -.4, .1], [2.88, 1.2, -.4]], [[.62, 1.2, -.5], [2.75, -.26, .15]], [[.5, -.4, .35], [2.88, 1.2, -.2]]]) T.push(farbe(stab([s * a[0], a[1], a[2]], [s * b[0], b[1], b[2]], .011, 1, 4), stahl));
    // Fahrwerk mit Radschuhen
    T.push(farbe(stab([s * .38, -.48, -1.15], [s * .86, -1.18, -1], .04, 1.8), Z), farbe(stab([s * .38, -.5, -.45], [s * .86, -1.18, -.92], .035, 1.8), Z)); T.push(farbe(rumpf([[-.52, 0, .02, .02], [-.44, 0, .1, .15], [-.22, 0, .15, .26], [.05, 0, .15, .26], [.4, .03, .09, .16], [.72, .06, .02, .03]], 12).translate(s * .9, -1.17, -.98), (x, y, z) => z < -1.18 ? L : H)); T.push(farbe(new THREE.CylinderGeometry(.23, .23, .13, 18).rotateZ(Math.PI / 2).translate(s * .9, -1.3, -1.02), gummi));
    // Höhenflosse
    T.push(farbe(stab([s * .1, -.05, 2.75], [s * .75, .2, 2.7], .018, 1, 4), stahl));
  }
  T.push(farbe(stab([-.9, -1.2, -.98], [.9, -1.2, -.98], .03, 1.6), stahl)); T.push(farbe(flaeche(1.32, .52, .05, 0, 16, .4).translate(0, .2, 2.75), (x) => ab(x) > .95 ? L : Z)); T.push(farbe(flaeche(.62, .62, .05, 0, 10, .35).rotateZ(Math.PI / 2).translate(0, .66, 2.72), (x, y) => y > .98 ? L : H)); T.push(farbe(stab([0, -.1, 2.9], [0, -.32, 3.2], .03), stahl), farbe(new THREE.CylinderGeometry(.07, .07, .05, 10).rotateZ(Math.PI / 2).translate(0, -.34, 3.22), gummi));
  // Sitz mit Rand, Scheibe, Kopf
  T.push(farbe(rumpf([[.75, .56, .3, .1], [1.1, .56, .22, .16], [1.7, .46, .06, .05]], 10), R));
  const KO = []; // Pilot und Sitzrand, im Cockpit ausgeblendet
  KO.push(farbe(new THREE.TorusGeometry(.32, .05, 8, 22).rotateX(Math.PI / 2).scale(1, 1, 1.25).translate(0, .58, .42), leder)); KO.push(farbe(new THREE.CircleGeometry(.3, 18).rotateX(-Math.PI / 2).scale(1, 1, 1.25).translate(0, .6, .42), dunkel));
  KO.push(farbe(new THREE.SphereGeometry(.26, 14, 10).scale(1, .85, .7).translate(0, .68, .5), F(o.jacke))); KO.push(farbe(new THREE.SphereGeometry(.175, 16, 12).scale(1, 1.12, 1.05).translate(0, 1.0, .46), (x, y, z) => z < .36 && y < 1.03 && ab(x) < .13 ? F('#dda985') : F(o.helm))); for (const s of [-1, 1]) { KO.push(farbe(new THREE.CylinderGeometry(.062, .062, .06, 12).rotateX(Math.PI / 2).translate(s * .068, 1.04, .285), F('#c9b37a'))); KO.push(farbe(new THREE.CircleGeometry(.05, 12).rotateY(Math.PI).translate(s * .068, 1.04, .252), F('#9fd4e0'))); } KO.push(farbe(new THREE.TorusGeometry(.13, .05, 8, 14).rotateX(Math.PI / 2).translate(0, .84, .46), F(o.schal)));
  const g = bund(geist ? [...T, ...KO] : T); g.computeBoundingSphere(); g.userData.shared = true; const gr = new THREE.Group(), weg = [g], mats = []; gr.name = 'doppeldecker'; gr.rotation.order = 'YXZ';
  const mk = (p) => { const m = new THREE.MeshStandardMaterial(p); m.defines = { ...m.defines, BEWEGT: '' }; mats.push(m); return m; };
  if (geist) { const m = new THREE.MeshBasicMaterial({ color: '#bfeaff', transparent: true, opacity: .26, depthWrite: false }); mats.push(m); gr.add(new THREE.Mesh(g, m)); return { o: gr, mat: m, weg() { g.dispose(); m.dispose(); }, bewege() {} }; }
  const lack = mk({ vertexColors: true, roughness: .36, metalness: .08 }), k = new THREE.Mesh(g, lack); k.castShadow = true; gr.add(k); const kg = bund(KO), pilot = new THREE.Mesh(kg, lack); pilot.castShadow = true; gr.add(pilot); weg.push(kg);
  // Ruder
  const ruder = (geo, x, y, z) => { const q = new THREE.Mesh(geo, lack); q.position.set(x, y, z); q.castShadow = true; gr.add(q); weg.push(geo); return q; }, platte = (w, t, c1, c2) => farbe(new THREE.BoxGeometry(w, .035, t, Math.max(1, Math.round(w * 3)), 1, 1).translate(0, 0, t / 2), (x) => (Math.round((x + 9) * 3) % 2 ? c1 : c2));
  const ql = ruder(platte(1.7, .3, H, Z), -2.75, -.25, .82), qr = ruder(platte(1.7, .3, H, Z), 2.75, -.25, .82), ho = ruder(farbe(new THREE.BoxGeometry(2.4, .04, .34, 9, 1, 1).translate(0, 0, .17), (x) => ab(x) > .8 ? L : H), 0, .2, 3.07), se = ruder(farbe(new THREE.BoxGeometry(.045, 1.02, .42, 1, 5, 1).translate(0, 0, .2), (x, y) => y > .3 ? L : y > .1 ? Z : H), 0, .68, 3.12);
  // Luftschraube
  const bl = bund([0, 1].map((i) => farbe(new THREE.BoxGeometry(.17, 1.12, .035, 1, 6, 1).translate(0, .62, 0).rotateZ(i * Math.PI), (x, y) => Math.hypot(x, y) > .98 ? F('#ffcc3f') : holz)).concat(farbe(new THREE.ConeGeometry(.17, .42, 16).rotateX(-Math.PI / 2).translate(0, 0, -.14), N))), prop = new THREE.Mesh(bl, lack); prop.position.z = -2.74; gr.add(prop); weg.push(bl);
  scheibenBild ??= scheibe(); const sm = new THREE.MeshBasicMaterial({ map: scheibenBild, transparent: true, depthWrite: false, side: THREE.DoubleSide }), sg_ = new THREE.CircleGeometry(1.2, 40), sch = new THREE.Mesh(sg_, sm); sch.position.z = -2.76; sch.renderOrder = 3; gr.add(sch); mats.push(sm); weg.push(sg_);
  // Abziehbilder
  const tex = bogen(o), dm = mk({ map: tex, transparent: true, alphaTest: .35, roughness: .45, polygonOffset: true, polygonOffsetFactor: -2 }), nr = [0, 0, .5, 1], tx = [.5, .56, .5, .44], ze = [.5, 0, .5, .5], dg = mergeGeometries([bild(1.02, 1.02, nr, M(-2.35, 1.315, -.42, -Math.PI / 2, 0, 0)), bild(1.02, 1.02, nr, M(2.35, 1.315, -.42, -Math.PI / 2, 0, 0)), bild(.98, .98, nr, M(-2.1, -.42, .1, Math.PI / 2, 0, 0)), bild(.98, .98, nr, M(2.1, -.42, .1, Math.PI / 2, 0, 0)), bild(1.35, .56, tx, M(.488, .1, -.05, 0, Math.PI / 2 + .045)), bild(1.35, .56, tx, M(-.488, .1, -.05, 0, -Math.PI / 2 - .045)), bild(.52, .52, nr, M(.41, .1, 1.05, 0, Math.PI / 2 + .13)), bild(.52, .52, nr, M(-.41, .1, 1.05, 0, -Math.PI / 2 - .13)), bild(.5, .5, ze, M(.055, .72, 2.78, 0, Math.PI / 2)), bild(.5, .5, ze, M(-.055, .72, 2.78, 0, -Math.PI / 2))]), dec = new THREE.Mesh(dg, dm); gr.add(dec); weg.push(dg);
  // Windschutzscheibe, Schal
  const wg = new THREE.CylinderGeometry(.3, .34, .3, 12, 1, true, Math.PI * .7, Math.PI * .6).translate(0, .8, .18), wm = mk({ color: '#cfe6ea', transparent: true, opacity: .35, roughness: .05, side: THREE.DoubleSide, depthWrite: false }); gr.add(new THREE.Mesh(wg, wm)); weg.push(wg);
  const sG = new THREE.PlaneGeometry(.16, 1.5, 1, 8).rotateX(-Math.PI / 2).translate(0, 0, .75), sp = sG.attributes.position, sM = mk({ color: o.schal, side: THREE.DoubleSide, roughness: .9 }), schal = new THREE.Mesh(sG, sM); schal.position.set(.05, .88, .56); schal.frustumCulled = false; gr.add(schal); weg.push(sG);
  let w = 0, zt = Math.random() * 9;
  return {
    o: gr, rauch: o.rauch, lack, pilot, schal,
    /** drehzahl 0..1, quer/hoch/seit -1..1 */
    bewege(dt, dz, quer = 0, hoch = 0, seit = 0) { w += dt * (6 + dz * 60); zt += dt * (8 + dz * 14); prop.rotation.z = w; prop.visible = dz < .75; sch.visible = dz > .2; sch.rotation.z = w * .23; sm.opacity = Math.min(1, dz * 1.4); const d = .35; ql.rotation.x += (quer * d - ql.rotation.x) * .3; qr.rotation.x += (-quer * d - qr.rotation.x) * .3; ho.rotation.x += (-hoch * .45 - ho.rotation.x) * .3; se.rotation.y += (seit * .5 - se.rotation.y) * .3; for (let i = 0; i < sp.count; i++) { const l = (i >> 1) / 8; sp.setX(i, (i & 1 ? .08 : -.08) + Math.sin(zt - l * 5) * .13 * l); sp.setY(i, Math.sin(zt * 1.3 - l * 7) * .16 * l - (1 - dz) * l * .5); } sp.needsUpdate = true; },
    weg() { for (const q of weg) q.dispose(); for (const m of mats) m.dispose(); tex.dispose(); },
  };
}
/** Armaturenbrett, nur in der Sicht aus dem Cockpit. Uhren: Tempo, Höhe, Lachgas */
export function armaturen() {
  const c = document.createElement('canvas'); c.width = 1240; c.height = 440; const x = c.getContext('2d'), P = '"Avenir Next Condensed","HelveticaNeue-CondensedBlack","Roboto Condensed","Arial Narrow",Impact,sans-serif', UHR = [[385, 118, 800, 100, 'km/h'], [620, 104, 150, 25, 'Meter'], [855, 118, 100, 25, 'Lachgas']], GR = .6, W0 = Math.PI * .75, WB = Math.PI * 1.5;
  x.fillStyle = '#6d4022'; x.fillRect(0, 0, 1240, 440); for (let i = 0; i < 70; i++) { x.strokeStyle = i % 3 ? '#0000001c' : '#ffd9a01a'; x.lineWidth = 2 + i % 5; x.beginPath(); const y = i * 6.6; x.moveTo(0, y); x.bezierCurveTo(400, y + 22 * Math.sin(i), 800, y - 22 * Math.sin(i * 1.7), 1240, y + 9 * Math.sin(i * 2.3)); x.stroke(); }
  x.textAlign = 'center'; x.textBaseline = 'middle'; for (const [X0, Y0, max, st, n] of UHR) { const X = 0, Y = 0; x.save(); x.translate(X0, Y0); x.scale(GR, GR); x.fillStyle = '#c9a35a'; x.beginPath(); x.arc(X, Y, 146, 0, 7); x.fill(); x.fillStyle = '#7b5f2c'; x.beginPath(); x.arc(X, Y, 134, 0, 7); x.fill(); x.fillStyle = '#14181a'; x.beginPath(); x.arc(X, Y, 128, 0, 7); x.fill(); x.lineWidth = 11; if (n[0] === 'L') { x.strokeStyle = '#35d3a4'; x.beginPath(); x.arc(X, Y, 117, W0 + WB * .06, W0 + WB); x.stroke(); } if (n[0] === 'M') { x.strokeStyle = '#35d3a4'; x.beginPath(); x.arc(X, Y, 117, W0, W0 + WB * .06); x.stroke(); }
    x.strokeStyle = x.fillStyle = '#f3ead6'; for (let v = 0; v <= max + .1; v += st / 2) { const a = W0 + WB * v / max, h = Math.round(v / st * 2) % 2 === 0, r = h ? 94 : 104; x.lineWidth = h ? 7 : 4; x.beginPath(); x.moveTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); x.lineTo(X + Math.cos(a) * 118, Y + Math.sin(a) * 118); x.stroke(); if (h) { x.font = `700 28px ${P}`; x.fillText(max > 500 ? v / 10 : v, X + Math.cos(a) * 72, Y + Math.sin(a) * 72); } } x.font = `700 30px ${P}`; x.fillText(max > 500 ? n + ' ×10' : n, X, Y + 98); x.restore(); }
  for (const [X, w, a, b] of [[178, 170, 'RAUCHEN', 'verboten. Motor darf.'], [1062, 170, 'KEINE HUPE', 'Bitte rufen.']]) { x.fillStyle = '#d3b064'; x.fillRect(X - w / 2, 148, w, 76); x.fillStyle = '#2b2013'; x.font = `800 30px ${P}`; x.fillText(a, X, 172, w - 12); x.font = `600 21px ${P}`; x.fillText(b, X, 203, w - 12); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; const s = new THREE.Shape(); s.moveTo(-.62, 0); s.lineTo(.62, 0); s.lineTo(.62, .3); s.quadraticCurveTo(.42, .43, 0, .44); s.quadraticCurveTo(-.42, .43, -.62, .3); s.closePath(); const g = new THREE.ShapeGeometry(s, 16), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + .62) / 1.24, uv.getY(i) / .44);
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: .5, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .3 }), o = new THREE.Group(), rm = new THREE.MeshStandardMaterial({ color: '#3a2416', roughness: .8 }), kurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.64, .29, 0), new THREE.Vector3(0, .585, 0), new THREE.Vector3(.64, .29, 0)), wulst = new THREE.TubeGeometry(kurve, 24, .02, 8); o.add(new THREE.Mesh(g, m), new THREE.Mesh(wulst, rm)); const ng = new THREE.ShapeGeometry(new THREE.Shape([[-.0035, -.014], [.0035, -.014], [.0012, .056], [-.0012, .056]].map((q) => new THREE.Vector2(...q)))), nm = new THREE.MeshBasicMaterial({ color: '#ff8f3a' }), N = UHR.map(([X, Y]) => { const n = new THREE.Mesh(ng, nm); n.position.set((X / 1240 - .5) * 1.24, (1 - Y / 440) * .44, .004); o.add(n); return n; }); o.position.set(0, .335, .07); o.rotation.x = -.12; o.visible = false; let zt = 0;
  return { o, zeige(dt, v, h, gas) { zt += dt; [v * 3.6 / 800, h / 150, gas].forEach((w, i) => { w = Math.max(0, Math.min(1.03, w)) + Math.sin(zt * (31 + i * 7)) * .004; N[i].rotation.z = -(W0 + WB * w) - Math.PI / 2 + Math.PI * 2; }); }, weg() { tex.dispose(); g.dispose(); m.dispose(); rm.dispose(); wulst.dispose(); ng.dispose(); nm.dispose(); } };
}
export function flugzeugEnde() { scheibenBild?.dispose(); scheibenBild = null; }

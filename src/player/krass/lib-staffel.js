// Zwei F-17 vom Düsenhof und ihre Bomben, nur zum Anschauen: Modell aus vehicles/aircraft-modelle.js, Fahrwerk eingefahren, Nachbrenner an. Kein Fahrzeug, kein Stoß, kein Eintrag in vehicles.
//   bau(ms) -> fertig?     baut in Häppchen vor; ohne Angabe am Stück
//   fliegt(i, s, …)        Maschine i an Bahnmeter s; weg() alles unsichtbar
import * as THREE from 'three';
import { vorbau, modell } from '../../vehicles/aircraft-modelle.js';
import { profil, klotz, rolle, fertig, FARBE as F } from '../waffe-bild.js';
const { PI, sin, cos, min, max } = Math, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), NULL = new THREE.Matrix4().makeScale(0, 0, 0);
export const BOMBEN = 8, HINTEN = [.63, 1.95, 7.4];
/** beide Düsen: heller Kern, orange Hülle, Stoßknoten */
function flamme() {
  const P = [], K = [], I = [], n = 10, m = 16, L = 10; for (const s of [-1, 1]) for (const [q, st, c] of [[1, .55, [1, .42, .1]], [.52, 1.1, [1, .82, .6]]]) { const o = P.length / 3; for (let i = 0; i <= m; i++) { const t = i / m, r = .4 * q * (1 + .3 * sin(t * 2.4)) * (1 - t * t), a = st * (1 - t) ** 1.4 * (.6 + .7 * max(0, cos(t * 25)) ** 2 * (1 - t)); for (let j = 0; j < n; j++) { const f = j / n * PI * 2; P.push(s * HINTEN[0] + cos(f) * r, HINTEN[1] + sin(f) * r, HINTEN[2] + t * L * (q < 1 ? .62 : 1)); K.push(c[0] * a, c[1] * a, c[2] * a); } } for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = o + i * n + j, b = o + i * n + (j + 1) % n; I.push(a, a + n, b, b, a + n, b + n); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); return g;
}
/** dicke Comicbombe, 2,1 m: gelbe Nase, roter Ring, Leitwerk, an der Seite ein Herz. Es ist ja ein Gruß */
function bombe() {
  const O = ['#4f5a3e', .5], D = ['#38402c', .55], G = ['#f4c02c', .4], R = ['#c8341f', .45], l = []; const lauf = [[-900, 90], [-780, 170], [-560, 262], [-260, 318], [80, 326], [380, 300], [640, 236], [800, 160], [900, 84]];
  for (let i = 0; i < lauf.length - 1; i++) { const [a, r0] = lauf[i], [b, r1] = lauf[i + 1]; const g = new THREE.CylinderGeometry(r1, r0, b - a, 20, 1, true).rotateX(-PI / 2).translate(0, 0, -(a + b) / 2), q = rolle(0, 0, 0, 1, 1, i >= 6 ? G : i === 5 ? R : O, 3); const c = q.attributes.color.array.slice(0, 4), h = g.toNonIndexed(), n = h.attributes.position.count, C = new Float32Array(n * 4); for (let k = 0; k < n; k++) C.set(c, k * 4); h.deleteAttribute('uv'); h.setAttribute('color', new THREE.BufferAttribute(C, 4)); l.push(h); }
  l.push(rolle(910, 0, 0, 86, 24, F.blank, 16), rolle(945, 0, 0, 34, 60, F.stahl, 12), rolle(-905, 0, 0, 92, 16, D, 16), rolle(-1060, 0, 0, 262, 130, D, 20), rolle(-1127, 0, 0, 226, 4, F.dunkel, 20), rolle(120, 0, 0, 330, 34, G, 24));
  for (let i = 0; i < 4; i++) l.push(profil([[-520, 150], [-700, 330], [-1120, 330], [-1120, 60], [-880, 60]], 22, D, { fase: 3 }).rotateZ(PI / 4 + i * PI / 2)); for (const v of [-120, 220]) l.push(klotz(v, 336, 0, 60, 60, 26, F.stahl));
  for (const s of [1, -1]) l.push(profil([[-10, -120], [-110, -10], [-122, 48], [-96, 88], [-54, 94], [-10, 52], [34, 94], [76, 88], [102, 48], [90, -10]], 10, R, { fase: 2, x: s * 326 })); return fertig(l);
}
export class Staffel {
  constructor(ctx, mat) {
    this.ctx = ctx; const w = this.w = new THREE.Group(); w.name = 'luftschlag'; ctx.scene.add(w); this.da = null; const b = this.bomben = new THREE.InstancedMesh(bombe(), mat, BOMBEN); b.name = 'luftschlag:bomben'; b.castShadow = true; b.receiveShadow = false; b.frustumCulled = false; b.raycast = () => {}; b.visible = false; b.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < BOMBEN; i++) b.setMatrixAt(i, NULL); w.add(b);
    this.feuerM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, color: new THREE.Color(2.2, 2, 1.9) }); this.feuerM.name = 'luftschlag:feuer'; this.feuerG = flamme(); ctx.programme?.vorrat?.(w);
  }
  bau(ms = Infinity) {
    if (this.da) return true; if (!vorbau('f17', ms) && ms !== Infinity) return false; this.da = [0, 1].map(() => { const M = modell('f17'), r = M.root; M.fahr?.removeFromParent(); M.fern.removeFromParent(); M.u.uL.value.set(0, 1, 1, .8); M.u.uC.value[4] = 1; for (const o of r.children) { o.frustumCulled = false; o.raycast = () => {}; } const f = M.feuer = new THREE.Mesh(this.feuerG, this.feuerM); f.renderOrder = 5; f.frustumCulled = false; f.raycast = () => {}; f.userData.noShadow = true; r.add(f); r.visible = false; r.rotation.order = 'YXZ'; this.w.add(r); return M; }); this.ctx.programme?.vorrat?.(this.w); return true;
  }
  /** x, y, z, Richtung h, Nick, Roll; t für das Flackern */
  fliegt(i, x, y, z, h, nick, roll, t) { const M = this.da?.[i]; if (!M) return; const r = M.root; r.visible = true; r.position.set(x, y, z); r.rotation.set(nick, h, roll); M.feuer.scale.z = .9 + .12 * sin(t * 83 + i) * sin(t * 51); M.feuer.position.z = HINTEN[2] * (1 - M.feuer.scale.z); }
  bombe(i, x, y, z, h, nick, roll) { this.bomben.visible = true; this.bomben.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(nick, h, roll)), _s.setScalar(1.15))); this.bomben.instanceMatrix.needsUpdate = true; }
  bombeWeg(i) { this.bomben.setMatrixAt(i, NULL); this.bomben.instanceMatrix.needsUpdate = true; }
  jetsWeg() { for (const M of this.da ?? []) M.root.visible = false; }
  weg() { this.jetsWeg(); for (let i = 0; i < BOMBEN; i++) this.bombeWeg(i); this.bomben.visible = false; }
}
/** Rauchpatrone aus der Signalpistole: rote Hülse, Messingboden, glüht vorn */
export const patrone = () => fertig([rolle(0, 0, 0, 34, 150, ['#c8341f', .4], 18), rolle(-72, 0, 0, 37, 16, F.messing, 18), rolle(20, 0, 0, 35, 22, ['#efe9db', .5], 18), rolle(78, 0, 0, 27, 10, ['#ff7a4a', .5], 16), rolle(84, 0, 0, 14, 8, F.dunkel, 12)]);

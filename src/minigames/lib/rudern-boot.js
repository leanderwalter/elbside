// Der Achter: Rumpf, Ausleger und Riemen als Instanzen für alle Boote zusammen; dazu Tretboot, Zielgirlande, Pontons.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { teile, bunt, mesh, tafel } from './rudern-fx.js';
import { PIN } from './rudern-figuren.js';
import { winkel, LEN } from './rudern-regatta.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, H = LEN / 2;
/** Rollsitze von Bug (0) nach Schlag (7), Bootskoordinaten: Bug -z, Heck +z */
export const SITZ = Array.from({ length: 8 }, (_, k) => -5.35 + k * 1.33), STEUER = 5.98, SEITE = (k) => k % 2 ? -1 : 1;

const breit = (z) => .295 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z / H), 2.5)), .82) + .012, bord = (z) => .2 + .12 * Math.pow(Math.abs(z / H), 2.6);
function rumpf() {
  const N = 64, R = 12, pos = [], col = [], idx = [], c = (v) => col.push(v, v, v);
  for (let i = 0; i <= N; i++) { const z = -H + LEN * i / N, w = breit(z), o = bord(z), t = -.13 * Math.pow(Math.max(0, 1 - Math.abs(z / H) ** 5), .6); for (let j = 0; j <= R; j++) { const a = Math.PI * j / R; pos.push(-Math.cos(a) * w, o + (t - o) * Math.pow(Math.sin(a), .72), z); c(j < 2 || j > R - 2 ? .32 : 1); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j; idx.push(a, a + R + 1, a + 1, a + 1, a + R + 1, a + R + 2); }
  const deck = (z0, z1, n) => { const b = pos.length / 3; for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n, w = breit(z) * .985, o = bord(z); pos.push(-w, o - .004, z, 0, o + .05 * Math.min(1, w * 5), z, w, o - .004, z); c(.94); c(1); c(.94); } for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = b + i * 3 + j; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } };
  deck(-H, -6.15, 10); deck(6.75, H, 8); // Bug- und Heckdeck
  { const b = pos.length / 3, n = 20; for (let i = 0; i <= n; i++) { const z = -6.2 + 12.95 * i / n, w = breit(z) * .93; pos.push(-w, .06, z, w, .06, z); c(.17); c(.17); } for (let i = 0; i < n; i++) { const a = b + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const rohr = (a, b, r, n = 6) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = A.distanceTo(B), g = new THREE.CylinderGeometry(r, r, l, n, 1); g.translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize())); g.translate(...a); return g; };
function ausruestung() {
  const l = []; for (let k = 0; k < 8; k++) { const z = SITZ[k], s = SEITE(k), px = s * PIN.x, pz = z + PIN.z, g = '#c9ced2'; for (const dz of [-.36, .36]) l.push([rohr([s * breit(z + dz), .22, pz + dz], [px, PIN.y - .05, pz], .016), g]); l.push([rohr([s * breit(z), .06, pz], [px, PIN.y - .05, pz], .011), g], [new THREE.CylinderGeometry(.018, .018, .16, 6).translate(px, PIN.y + .01, pz), '#5a6065'], [new THREE.BoxGeometry(.09, .05, .06).translate(px, PIN.y, pz), '#e8b43a']);
    for (const x of [-.12, .12]) l.push([new THREE.BoxGeometry(.018, .025, .78).translate(x, .19, z + .02), '#8b9095']); l.push([new THREE.BoxGeometry(.36, .02, .17).rotateX(-.75).translate(0, .15, z + .66), '#7b5a38']); }
  l.push([new THREE.SphereGeometry(.05, 10, 8).translate(0, bord(-H) - .02, -H - .02), '#ffffff'], [new THREE.BoxGeometry(.4, .34, .04).rotateX(.2).translate(0, .3, STEUER + .3), '#6b4a30'], [new THREE.BoxGeometry(.012, .2, .3).translate(0, -.12, H - .7), '#b9bec2']); return teile(l);
}
function riemen() { return teile([[new THREE.CylinderGeometry(.021, .024, 3.3, 8).rotateZ(-Math.PI / 2).translate(.57, 0, 0), '#e9e4d6'], [new THREE.CylinderGeometry(.03, .03, .12, 8).rotateZ(-Math.PI / 2).translate(-.02, 0, 0), '#26282b'], [new THREE.CylinderGeometry(.024, .024, .55, 8).rotateZ(-Math.PI / 2).translate(-.86, 0, 0), '#3a4a52']]); }
function blatt() { const s = new THREE.Shape(); s.moveTo(2.12, .015); s.lineTo(2.3, .1); s.quadraticCurveTo(2.5, .13, 2.68, .12); s.lineTo(2.69, -.15); s.quadraticCurveTo(2.45, -.17, 2.27, -.08); s.lineTo(2.12, -.015); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .012, bevelEnabled: false, curveSegments: 5 }); g.translate(0, 0, -.006); return teile([[g, '#ffffff']]); }

const M = new THREE.Matrix4(), O = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), E1 = new THREE.Vector3(1, 1, 1), C = new THREE.Color();
export class Flotte {
  /** boote: [{farbe, blatt, name}] */
  constructor(root, boote) {
    const n = this.n = boote.length, inst = (g, k, m) => { const i = new THREE.InstancedMesh(g, m, n * k); i.castShadow = i.receiveShadow = true; i.frustumCulled = false; i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(i); return i; };
    this.lack = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .05, side: THREE.DoubleSide }); this.h = inst(rumpf(), 1, this.lack); this.a = inst(ausruestung(), 1, bunt()); this.r = inst(riemen(), 8, bunt()); this.b = inst(blatt(), 8, this.lack);
    boote.forEach((o, i) => { this.h.setColorAt(i, C.set(o.farbe)); this.a.setColorAt(i, C.set('#fff')); for (let k = 0; k < 8; k++) { this.b.setColorAt(i * 8 + k, C.set(o.blatt)); this.r.setColorAt(i * 8 + k, C.set('#fff')); } });
    this.namen = boote.map((o) => { const G = new THREE.Group(); G.matrixAutoUpdate = false; for (const s of [-1, 1]) { const t = tafel(o.name, 1.9, .17, { grund: o.farbe, farbe: o.schrift ?? '#fff', gross: .86, px: 1 }), z = -6.6; t.rotation.y = s * (Math.PI / 2 - .045); t.position.set(s * (breit(z) + .014), .13, z); G.add(t); } root.add(G); return G; });
    this.sp = Array.from({ length: n * 8 }, () => new THREE.Vector3());
  }
  /** Bootsmatrix und Riemen setzen; federn 0 aufgedreht .. 1 flach; wasser: Blätter im Wasser. sp = Blattspitzen in der Welt */
  set(i, base, a, wasser, federn, zappel = 0, vers = null) {
    this.h.setMatrixAt(i, base); this.a.setMatrixAt(i, base); this.namen[i].matrix.copy(base); this.namen[i].matrixWorldNeedsUpdate = true;
    for (let k = 0; k < 8; k++) { const s = SEITE(k), krebs = k === 7 ? zappel : 0, th = winkel(clamp(a + (vers ? vers[k] : 0) + krebs * .3, 0, 1.12)); EU.set(0, s > 0 ? -th : Math.PI + th, 0); Q.setFromEuler(EU); O.makeRotationFromQuaternion(Q); M.makeRotationZ((wasser ? -.205 : -.115) - krebs * .12); O.multiply(M); M.makeRotationX(federn * Math.PI / 2 * (s > 0 ? 1 : -1)); O.multiply(M); O.setPosition(s * PIN.x, PIN.y, SITZ[k] + PIN.z); O.premultiply(base); this.r.setMatrixAt(i * 8 + k, O); this.b.setMatrixAt(i * 8 + k, O); this.sp[i * 8 + k].set(2.45, 0, 0).applyMatrix4(O); }
  }
  fertig() { for (const m of [this.h, this.a, this.r, this.b]) m.instanceMatrix.needsUpdate = true; }
  weg() { this.lack.dispose(); for (const m of [this.h, this.a, this.r, this.b]) m.dispose(); }
}

/** Tretboot (Bug -z) mit Sonnendach, zwei Sitze bei x = ±.38 */
export function tretboot() { const l = []; for (const s of [-1, 1]) l.push([new THREE.CapsuleGeometry(.26, 2.3, 5, 12).rotateX(Math.PI / 2).scale(1, .8, 1).translate(s * .62, .08, 0), '#e8542f'], [new THREE.BoxGeometry(.5, .08, .5).translate(s * .38, .34, .45), '#f3ead6'], [new THREE.BoxGeometry(.5, .5, .07).rotateX(.2).translate(s * .38, .6, .74), '#f3ead6']); l.push([new THREE.BoxGeometry(1.5, .07, 1.9).translate(0, .26, 0), '#f7f3e8'], [new THREE.CylinderGeometry(.05, .05, .5, 8).translate(0, .5, -.3), '#3a3f43']); for (const x of [-.75, .75]) for (const z of [-.7, .85]) l.push([new THREE.CylinderGeometry(.02, .02, 1.5, 6).translate(x, 1.0, z), '#dfe3e4']); for (let i = 0; i < 7; i++) l.push([new THREE.BoxGeometry(.25, .035, 1.8).translate(-.75 + i * .25, 1.75 + .06 * Math.cos((i - 3) * .5), .08), i % 2 ? '#f7f3e8' : '#2f8f8a']); return mesh(l); }

/** Ziel: zwei Türme auf Pontons, dazwischen Girlande und großes ZIEL. w = Abstand, Ursprung Mitte auf dem Wasser, Türme auf ±x, Schrift nach +z (den Booten entgegen) */
export function zielbogen(w, text = 'ZIEL') {
  const G = new THREE.Group(), l = [], h = 8.2; for (const s of [-1, 1]) { const x = s * w / 2; l.push([new THREE.BoxGeometry(3.4, .5, 3.4).translate(x, .12, 0), '#d8cdb4'], [new THREE.BoxGeometry(3.5, .16, 3.5).translate(x, .4, 0), '#8a6440']); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) l.push([rohr([x + a * .8, .4, b * .8], [x + a * .34, h, b * .34], .06, 7), '#e8e4d8']); for (let k = 1; k < 5; k++) { const y = .4 + k * 1.6, q = .8 - .46 * (y - .4) / (h - .4); for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) l.push([rohr([x + a * q, y, b * q], [x + c * q, y, d * q], .035, 5), '#b5392b']); } l.push([new THREE.ConeGeometry(.75, .9, 4).rotateY(Math.PI / 4).translate(x, h + .45, 0), '#b5392b'], [new THREE.CylinderGeometry(.025, .025, 1.6, 5).translate(x, h + 1.6, 0), '#e8e4d8']); }
  const F = ['#d9a441', '#b5392b', '#f3ead6', '#2f8f8a', '#2f6fb0'], n = Math.round(w / 1.05), dh = (u) => h - .3 - 1.9 * (1 - (2 * u - 1) ** 2), tri = []; for (let i = 0; i < n; i++) { const u = (i + .5) / n, x = -w / 2 + u * w, y = dh(u); if (Math.abs(x) < 6.4) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x - .36, y, 0, x + .36, y, 0, x, y - .95, .06, x - .36, y, -.01, x, y - .95, .05, x + .36, y, -.01], 3)); g.computeVertexNormals(); tri.push([g, F[i % 5]]); } for (let i = 0; i < 26; i++) l.push([rohr([-w / 2 + w * i / 26, dh(i / 26), 0], [-w / 2 + w * (i + 1) / 26, dh((i + 1) / 26), 0], .025, 5), '#5a4a38']);
  G.add(mesh(l)); const f = mesh(tri); f.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }); f.userData.eigen = true; G.add(f);
  const t = tafel(text, 11.6, 2.5, { grund: '#b5392b', farbe: '#f8f0de', gross: .82, rand: '#f8f0de', px: 1.4 }), r = t.clone(); t.position.set(0, h - 3, .06); r.position.set(0, h - 3, -.06); r.rotation.y = Math.PI; G.add(t, r); return G;
}
/** Schwimmponton mit Fähnchen */
export function ponton(w, d, farbe = '#8a6440') { const l = [[new THREE.BoxGeometry(w, .42, d).translate(0, .1, 0), '#cfc6b0'], [new THREE.BoxGeometry(w + .1, .09, d + .1).translate(0, .35, 0), farbe]]; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) l.push([new THREE.CylinderGeometry(.05, .05, 1.1, 7).translate(a * (w / 2 - .12), .9, b * (d / 2 - .12)), '#f3ead6']); return mesh(l); }
/** Pavillon auf der Wiese, Ursprung am Boden */
export function zelt(a = '#b5392b', b = '#f3ead6') { const l = []; for (const x of [-1.4, 1.4]) for (const z of [-1.4, 1.4]) l.push([new THREE.CylinderGeometry(.04, .04, 2.3, 6).translate(x, 1.15, z), '#e8e4d8']); for (let i = 0; i < 4; i++) { const g = new THREE.BufferGeometry(), c = Math.cos(i * Math.PI / 2), s = Math.sin(i * Math.PI / 2), p = (x, y, z) => [x * c + z * s, y, -x * s + z * c]; g.setAttribute('position', new THREE.Float32BufferAttribute([...p(-1.6, 2.25, 1.6), ...p(1.6, 2.25, 1.6), ...p(0, 3.3, 0), ...p(1.6, 2.25, 1.6), ...p(-1.6, 2.25, 1.6), ...p(0, 3.25, 0)], 3)); g.computeVertexNormals(); l.push([g, i % 2 ? a : b], [new THREE.BoxGeometry(3.2, .3, .03).translate(0, 2.13, 1.6).rotateY(i * Math.PI / 2), i % 2 ? b : a]); } l.push([new THREE.BoxGeometry(2.4, .06, .8).translate(0, .85, .9), '#8a6440'], [new THREE.BoxGeometry(2.3, .8, .04).translate(0, .43, 1.25), b]); for (let i = 0; i < 7; i++) l.push([new THREE.CylinderGeometry(.04, .03, .13, 8).translate(-.9 + i * .3, .95, .9 + (i % 2) * .15), '#e8b43a']); return mesh(l); }
export { rohr };

// Blüten für „Die Dicke Hummel": Auf jeder Strecke schweben welche, denn eine Hummel fliegt nie leer.
// Leer liegen sie bequem auf dem Weg, mit Last am Seil neben dem Weg: Wer sie holt, bringt die Last ins Schwingen. Das ist der Witz.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), VOR = new THREE.Vector3(0, 0, 1);
const FARBEN = ['#ff8fb8', '#ffd45c', '#f7f1e4', '#b79cff', '#ff9a62'], RADIUS = 3.1, N = 6;

function form() {
  const teile = [], mal = (g, hell, gelb) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(gelb ? [1, .8, .22] : [hell, hell, hell], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); teile.push(g); };
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; mal(new THREE.SphereGeometry(1, 14, 8).scale(1.02, 1.5, .24).translate(0, RADIUS + .75, 0).rotateX(i % 2 ? .1 : -.06).rotateZ(a), i % 2 ? .86 : 1); }
  mal(new THREE.TorusGeometry(RADIUS - .28, .3, 8, 40), 1, true); return mergeGeometries(teile);
}

export class Blueten {
  constructor(g, W) {
    this.g = g; const m = W.merke(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: THREE.DoubleSide })); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * .3;'); };
    this.m = new THREE.InstancedMesh(form(), m, N); this.m.frustumCulled = false; this.l = Array.from({ length: N }, (_, i) => { this.m.setColorAt(i, C.set(FARBEN[i % FARBEN.length])); return { x: 0, y: -99, z: 0, h: 0, da: false, gr: 0, t: 0, i }; }); this.t = 0; this.zahl = 0; this.kette = 0; this.soll = 0; g.add(this.m); this.schritt(0);
  }
  /** Blüten zwischen zwei Punkten aufhängen; last = mit Last am Seil: weniger, höher, neben dem Weg */
  haenge(a, b, last) {
    const w = this.g.world, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d, n = d < 90 ? 0 : last ? 3 : Math.min(5, Math.round(d / 42)), seite = Math.random() < .5 ? 1 : -1; this.aus(); this.kette = 0; this.soll = n; this.last = last; let y0 = null, vx = a.x, vz = a.z;
    for (let i = 0; i < n; i++) { const q = this.l[i], u = last ? .28 + i * .22 : .2 + i * .62 / Math.max(1, n - 1), o = last ? (i === 1 ? -1 : 1) * seite * 15 : Math.sin(i * 1.9 + seite) * 7; q.x = a.x + dx * u - uz * o; q.z = a.z + dz * u + ux * o; let h = -99; for (let k = 0; k < 9; k++) { const r = k ? 9 : 0, v = k * .785; h = Math.max(h, w.ground(q.x + Math.cos(v) * r, q.z + Math.sin(v) * r).y); } for (let k = 1; k < 8; k++) h = Math.max(h, w.ground(vx + (q.x - vx) * k / 8, vz + (q.z - vz) * k / 8).y - 2); vx = q.x; vz = q.z; // Dächer auf dem Weg dorthin zählen mit
      let y = h + (last ? 25 : 18); for (let k = 0; k < 5 && w.collideCircle(q.x, q.z, 6, y - 3, 7, .6).hit; k++) y += 3; /* nicht in Baumkronen */ q.y = y0 == null ? y : Math.max(y, y0 - 7); y0 = q.y; q.h = Math.atan2(ux, uz); q.da = true; q.gr = 0; q.t = -.15 * i; }
  }
  aus() { for (const q of this.l) q.da = false; }
  /** dichteste Blüte, die Hubschrauber oder Last gerade streift; sonst null */
  fang(k) { const p = k.p; for (const q of this.l) if (q.da && q.gr > .5 && (Math.hypot(q.x - k.x, q.z - k.z) < 6.6 && Math.abs(q.y - k.y) < 7.5 || Math.hypot(q.x - p.x, q.z - p.z) < 4.2 && Math.abs(q.y - p.y + p.H * .5) < 5)) { q.da = false; this.zahl++; this.kette++; return q; } return null; }
  /** k: Hubschrauber; knapp vorbei zählt auch: der Rotorwind zieht nahe Blüten heran, mit Last am Seil nur ein bisschen */
  schritt(dt, k = null) {
    this.t += dt; const nah = this.last ? 9 : 15; for (const q of this.l) { q.t += dt; if (k && q.da && q.gr > .4) { const dx = k.x - q.x, dy = k.y - q.y, dz = k.z - q.z, d = Math.hypot(dx, dy, dz); if (d < nah) { const f = Math.min(1, dt * 5.5 * (1.25 - d / nah)); q.x += dx * f; q.y += dy * f; q.z += dz * f; } } q.gr += ((q.da && q.t > 0 ? 1 : 0) - q.gr) * Math.min(1, dt * (q.da ? 5 : 14)); const s = q.gr < .02 ? 0 : q.gr * (1 + .04 * Math.sin(this.t * 3 + q.i)); Q.setFromAxisAngle(UP, q.h + Math.sin(this.t * .7 + q.i * 2) * .22); Q2.setFromAxisAngle(VOR, this.t * .5 + q.i); this.m.setMatrixAt(q.i, M.compose(P.set(q.x, q.y + Math.sin(this.t * 1.3 + q.i) * .5, q.z), Q.multiply(Q2), S.setScalar(s))); } this.m.instanceMatrix.needsUpdate = true;
  }
}

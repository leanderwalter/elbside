// Die acht Wasserspeier auf dem Beckenrand von "95 bar": Messingrohre, in denen seit Jahren ein Korken steckt. Nadelstrahl drauf, dann fliegt er, und der Speier läuft.
import * as THREE from 'three';
import { Bau } from './armbrust-werkzeug.js';
import { schneefrei } from './kaercher-geraet.js';
const V = THREE.Vector3, W = Math.PI / 4, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), E = new THREE.Euler(), S = new V(1, 1, 1), A = new V(), AUF = new V(0, 1, 0);
/** Mündung des Speiers i im Raum des Brunnens; dort beginnt auch der Wasserbogen */
export const MUND = { r: 1.325, y: 1.17 };

export class Speier {
  constructor(parent, k) {
    const b = new Bau(() => .5), MS = '#c79a3c', DU = '#7d5f22'; this.l = Array.from({ length: 8 }, (_, i) => {
      const s = Math.sin(i * W), c = Math.cos(i * W), am = (r, y) => [s * r, y, c * r]; b.zyl(.062, .072, .022, DU, ...am(1.43, 1.05), 0, 0, 0, { n: 14 }); b.stab(am(1.43, 1.04), am(1.425, 1.115), .031, MS, { n: 12 }); b.kugel(.037, MS, ...am(1.42, 1.118), { n: 12, m: 8 }); b.stab(am(1.42, 1.118), am(MUND.r, MUND.y), .029, MS, { r1: .035, n: 12 }); b.stab(am(1.35, 1.156), am(MUND.r - .004, MUND.y + .002), .042, DU, { n: 12 });
      const n = new V(-s, .55, -c).normalize(), p = new V(s * MUND.r, MUND.y, c * MUND.r).addScaledVector(n, .038); return { i, n, heim: p.clone(), p, fest: 1, z: 'zu', t: 0, T: 0, zit: 0, v: new V(), dreh: new V(), q: new THREE.Quaternion().setFromUnitVectors(AUF, n) };
    });
    parent.add(b.netz(schneefrei(k.stoff({ vertexColors: true, roughness: .38, metalness: .35 }))));
    const c = new Bau(() => .5); c.zyl(.043, .031, .085, '#cf9a5e', 0, 0, 0, 0, 0, 0, { n: 14 }); c.zyl(.05, .05, .028, '#c0392b', 0, .05, 0, 0, 0, 0, { n: 14 }); c.kugel(.046, '#c0392b', 0, .06, 0, { sy: .5 }); for (let i = 0; i < 5; i++) { const a = i * 1.257; c.kugel(.02, i % 2 ? '#5d7f27' : '#466319', Math.cos(a) * .04, .008, Math.sin(a) * .04, { sy: .7, n: 7, m: 5 }); }
    this.mesh = new THREE.InstancedMesh(c.geometrie(), schneefrei(k.stoff({ vertexColors: true, roughness: .7 })), 8); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(this.mesh); this.update(0);
  }
  /** nächster Korken im Strahl vor Entfernung t: {t, q} oder null. Großzügig, denn der Korken ist klein */
  trifft(o, d, t) { let r = null; for (const q of this.l) { if (q.z !== 'zu') continue; const x = q.p.x - o.x, y = q.p.y + .02 - o.y, z = q.p.z - o.z, b = x * d.x + y * d.y + z * d.z; if (b > 0 && b < t + .1 && x * x + y * y + z * z - b * b < .0081) { t = b; r = { t: b, q }; } } return r; }
  /** Korken fliegt: in T Sekunden genau auf ziel, sonst irgendwohin nach außen */
  los(q, ziel) {
    q.z = 'fliegt'; q.t = 0; q.ziel = ziel ?? null; q.dreh.set(Math.random() * 14 - 7, Math.random() * 8, Math.random() * 14 - 7); if (ziel) { q.T = 1.05; A.subVectors(ziel, q.p); q.v.set(A.x / q.T, A.y / q.T + 4.905 * q.T, A.z / q.T); return; }
    const a = q.i * W + (Math.random() - .5) * 1.6, v = 1.6 + Math.random() * 1.5; q.v.set(Math.sin(a) * v, 5.2 + Math.random() * 1.6, Math.cos(a) * v);
  }
  /** h(x, z): Boden; an(q): Korken trifft Ziel oder schlägt auf */
  update(dt, h, an) {
    for (const q of this.l) {
      q.t += dt; q.zit = Math.max(0, q.zit - dt * 5);
      if (q.z === 'fliegt') { q.v.y -= 9.81 * dt; q.p.addScaledVector(q.v, dt); if (q.ziel && q.t >= q.T) { an?.(q, true); q.ziel = null; q.v.set((Math.random() - .5) * 2, 2.2, (Math.random() - .5) * 2); } const y = h(q.p.x, q.p.z) + .045; if (q.p.y < y && q.v.y < 0) { q.p.y = y; if (q.v.y < -1.2) { an?.(q, false); q.v.y *= -.38; q.v.x *= .6; q.v.z *= .6; q.dreh.multiplyScalar(.5); } else { q.z = 'liegt'; q.liegt = Math.random() * 6; } } }
      if (q.z === 'zu') { const w = q.zit * .16; R.setFromEuler(E.set(Math.sin(q.t * 71) * w, 0, Math.cos(q.t * 63) * w)); Q.copy(q.q).multiply(R); A.copy(q.heim).addScaledVector(q.n, (1 - q.fest) * .045); q.p.copy(A); } else if (q.z === 'liegt') Q.setFromEuler(E.set(Math.PI / 2, q.liegt, 0, 'YXZ')); else Q.setFromEuler(E.set(q.dreh.x * q.t, q.dreh.y * q.t, q.dreh.z * q.t)); this.mesh.setMatrixAt(q.i, M.compose(q.p, Q, S));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

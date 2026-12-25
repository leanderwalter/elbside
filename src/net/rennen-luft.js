// Luftrennen mit der F-17: Bahn durch die Ringe (Strecke.flug) und die Ringe selbst. Gestartet wird von der Startbahn, danach zählt jeder Ring. Wird von rennen-strecken.js und rennen.js benutzt.
import * as THREE from 'three';
const { hypot, sin, cos, max, min } = Math, TAU = Math.PI * 2, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S3 = new THREE.Vector3(), N = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), C = new THREE.Color();
/** Ringgröße, so weit daneben gilt er noch, Strafe in ms */
export const RING = 34, KNAPP = 8, STRAFE = 3000;

/** Ringe, die nächsten zwei leuchten; m.takt(dt) je Bild, .naechster setzen, .funken(i) beim Durchflug */
export class Ringe {
  constructor(ctx, S) {
    this.ctx = ctx; this.S = S; this.t = 0; this.naechster = 0; const n = S.tore.length, m = this.netz = new THREE.InstancedMesh(new THREE.TorusGeometry(1, .045, 8, 48), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false, transparent: true, opacity: .92 }), n);
    m.name = 'rennen-ringe'; m.frustumCulled = false; m.userData.noShadow = true; for (let i = 0; i < n; i++) m.setColorAt(i, C.set('#ffd36b')); ctx.scene.add(m); this.takt(0);
  }
  takt(dt) {
    this.t += dt; const { tore } = this.S; tore.forEach((q, i) => { const k = i - this.naechster, r = k < 0 || k > 3 ? 0 : RING * (k ? 1 : 1 + .035 * sin(this.t * 5)); N.set(-sin(q.h), 0, -cos(q.h)); this.netz.setMatrixAt(i, M.compose(P.set(q.x, q.y, q.z), Q.setFromUnitVectors(Z, N), S3.set(r, r, r))); this.netz.setColorAt(i, i === tore.length - 1 ? C.set('#ff5a45').multiplyScalar(k ? .9 : 1.6) : k ? C.set('#fff0c8').multiplyScalar(k > 1 ? .5 : .8) : C.set('#ffc83d').multiplyScalar(1.7)); }); this.netz.instanceMatrix.needsUpdate = this.netz.instanceColor.needsUpdate = true;
    const q = tore[this.naechster]; this.ctx.ui.marker('rennen:tor', q ? { x: q.x, y: q.y, z: q.z, label: this.naechster === tore.length - 1 ? 'Ziel' : `Ring ${this.naechster + 1}`, icon: 'flugzeug', color: '#dfa21b' } : null);
  }
  funken(i) { const q = this.S.tore[i], fx = this.ctx.vehicles?.fx; if (!q || !fx) return; const c = cos(q.h), s = sin(q.h); for (let k = 0; k < 30; k++) { const a = k / 30 * TAU, u = cos(a), w = sin(a); fx.puff({ x: q.x + u * c * RING, y: q.y + w * RING, z: q.z - u * s * RING, vx: u * c * 14 - s * 60, vy: w * 14, vz: -u * s * 14 - c * 60, life: .5 + Math.random() * .4, s0: 1.4, s1: .2, color: k % 3 ? '#ffd36b' : '#fff6dc', a: 1, add: true, glow: 4, drag: 1.2 }); } }
  weg() { this.ctx.ui.marker('rennen:tor', null); this.netz.removeFromParent(); this.netz.geometry.dispose(); this.netz.material.dispose(); this.netz.dispose(); }
}

/** glatte Bahn genau durch alle Punkte [x, z, y], alle ds Meter ein Punkt */
export function bahn(p, ds) {
  const roh = [], k = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  for (let i = 0; i < p.length - 1; i++) { const b = p[i], c = p[i + 1], a = p[i - 1] ?? b.map((v, j) => 2 * v - c[j]), d = p[i + 2] ?? c.map((v, j) => 2 * v - b[j]), n = max(2, Math.ceil(hypot(c[0] - b[0], c[1] - b[1]) / 10)); /* ungleiche Abstände: Tangenten auf die Länge dieses Stücks bringen, sonst schlägt die Kurve aus */ const L = hypot(c[0] - b[0], c[1] - b[1]), la = hypot(b[0] - a[0], b[1] - a[1]) || L, ld = hypot(d[0] - c[0], d[1] - c[1]) || L, A = b.map((v, j) => v - (v - a[j]) * min(1.6, L / la)), D = c.map((v, j) => v + (d[j] - v) * min(1.6, L / ld)); for (let s = 0; s < n; s++) roh.push(b.map((v, j) => j === 2 ? v + (c[2] - v) * (s / n) ** 2 * (3 - 2 * s / n) : k(A[j], v, c[j], D[j], s / n))); }
  roh.push(p.at(-1)); const l = [0]; for (let i = 1; i < roh.length; i++) l.push(l[i - 1] + hypot(roh[i][0] - roh[i - 1][0], roh[i][1] - roh[i - 1][1])); const len = l.at(-1), n = Math.round(len / ds), o = []; for (let q = 0, i = 0; q <= n; q++) { const s = min(len, q * len / n); while (i < roh.length - 2 && l[i + 1] <= s) i++; const t = (s - l[i]) / (l[i + 1] - l[i] || 1); o.push(roh[i].map((v, j) => v + (roh[i + 1][j] - v) * t)); } return { o, len };
}

// Der goldene Schwan vom Marktplatz: hohl, zwei Meter hoch, schwimmt. new GoldSchwan(ctx) → o3 (Ursprung unter dem Sockel, Blick −z), oese (Haken oben, lokal), schwimme(dt, x, z, h), glanz(dt)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { sin, cos, PI, max } = Math;
function bau() {
  const T = [], nimm = (g, ...m) => { for (const f of m) f(g); g.deleteAttribute('uv'); T.push(g); return g; };
  nimm(new THREE.SphereGeometry(1, 26, 18), (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const h = z > 0 ? z : 0; x *= .52 * (1 - h * .35); y = y * .46 * (1 - h * .3) + h * h * .28; z *= z > 0 ? 1.05 : .85; p.setXYZ(i, x, y + .72, z); } g.computeVertexNormals(); });
  const hals = new THREE.CatmullRomCurve3([[0, .82, -.62], [0, 1.08, -.92], [0, 1.36, -.86], [0, 1.62, -.64], [0, 1.86, -.66], [0, 1.96, -.86]].map((q) => new THREE.Vector3(...q))); nimm(new THREE.TubeGeometry(hals, 26, .115, 12), (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = max(0, 1.25 - p.getY(i)) * .55; p.setX(i, p.getX(i) * (1 + k * 1.5)); } g.computeVertexNormals(); });
  nimm(new THREE.SphereGeometry(.17, 16, 12).scale(.86, .9, 1.2).translate(0, 1.95, -.92)); nimm(new THREE.ConeGeometry(.075, .3, 10).rotateX(-PI / 2).scale(1.1, .7, 1).translate(0, 1.91, -1.2)); nimm(new THREE.SphereGeometry(.05, 8, 6).translate(0, 1.99, -1.08));
  for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) nimm(new THREE.SphereGeometry(1, 10, 6).scale(.055, .19 - r * .02, .42 - r * .05).rotateX(-.42 - i * .05).rotateY(s * (.1 + r * .05)).translate(s * (.5 + r * .035 - i * .03), .8 + r * .12 + i * .035, -.12 + i * .2 + r * .06));
  for (let i = -2; i <= 2; i++) nimm(new THREE.SphereGeometry(1, 8, 6).scale(.07, .04, .3).rotateX(.55).rotateY(i * .22).translate(i * .1, 1.02, 1.02));
  nimm(new THREE.CylinderGeometry(.3, .42, .3, 20).scale(1, 1, 1.5).translate(0, .28, .05)); nimm(new THREE.CylinderGeometry(.62, .7, .16, 28).scale(1, 1, 1.35).translate(0, .16, .05)); nimm(new THREE.CylinderGeometry(.74, .8, .1, 28).scale(1, 1, 1.35).translate(0, .05, .05)); nimm(new THREE.TorusGeometry(.13, .028, 8, 18).translate(0, 1.3, .06)); nimm(new THREE.CylinderGeometry(.03, .03, .16, 6).translate(0, 1.12, .06));
  const g = mergeGeometries(T); for (const q of T) q.dispose(); return g;
}
export class GoldSchwan {
  constructor(ctx) {
    this.ctx = ctx; this.o3 = new THREE.Group(); this.o3.name = 'goldschwan'; this.m = new THREE.MeshStandardMaterial({ color: '#ffcf4a', metalness: .32, roughness: .2, emissive: '#9a6400', emissiveIntensity: .5 }); this.m.defines = { ...this.m.defines, TROCKEN: '' }; /* im Winter kein Schnee drauf, sonst ist er von oben weiß statt golden */ this.netz = new THREE.Mesh(bau(), this.m); this.netz.castShadow = true; this.o3.add(this.netz); const a = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6), new THREE.MeshBasicMaterial({ color: '#14110f' })), b = a.clone(); a.position.set(.12, 1.99, -1); b.position.set(-.12, 1.99, -1); this.o3.add(a, b); this.oese = new THREE.Vector3(0, 1.45, .06); this.t = 0; this.gT = 0; ctx.scene.add(this.o3);
  }
  get pos() { return this.o3.position; }
  /** Haken in der Welt */
  haken(v = new THREE.Vector3()) { this.o3.updateWorldMatrix(true, false); return v.copy(this.oese).applyMatrix4(this.o3.matrixWorld); }
  /** auf dem Wasser: schaukelt, zieht Wellen. k = Tempo m/s */
  schwimme(dt, x, z, h, k = 0) { this.t += dt; const y = this.ctx.world.waterLevel(x, z) ?? this.o3.position.y; this.o3.position.set(x, y - .2 + sin(this.t * 1.7) * .06, z); this.o3.rotation.set(sin(this.t * 1.3) * .05 - Math.min(.16, k * .008), h, cos(this.t * 1.1) * .06, 'YXZ'); if (k > 3 && (this.wT = (this.wT ?? 0) - dt) <= 0) { this.wT = .06; const f = this.ctx.vehicles.fx; for (const s of [-1, 1]) f?.puff({ x: x + cos(h) * s * .6, y: y + .1, z: z - sin(h) * s * .6, vx: cos(h) * s * 1.8, vy: 1.2, vz: -sin(h) * s * 1.8, life: .7, s0: .15, s1: .7, color: '#e3eef0', a: .5, g: 6 }); } }
  /** funkelt ab und zu, damit man ihn von Weitem findet */
  glanz(dt) { if ((this.gT -= dt) > 0) return; this.gT = .22 + Math.random() * .3; const p = V.set((Math.random() - .5) * 1.1, .5 + Math.random() * 1.5, (Math.random() - .5) * 1.8).applyMatrix4(this.o3.matrixWorld); this.ctx.vehicles.fx?.puff({ x: p.x, y: p.y, z: p.z, life: .5, s0: .02, s1: Math.min(.13, .012 * this.ctx.camera.position.distanceTo(p)), color: '#ffe9a8', a: 1, add: true, glow: 4 }); }
  weg() { this.o3.removeFromParent(); this.o3.traverse((c) => { c.geometry?.dispose(); }); this.m.dispose(); }
}
const V = new THREE.Vector3();

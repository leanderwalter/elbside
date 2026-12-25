// DDR-Fahne als Umhang für alle, die im Schwalben-Cup mitfahren. Ein Netz je Fahrer, am Brustknochen der Figur (people-rig.js, Knochen 2) aufgehängt; der Stoff weht mit dem Tempo.
import * as THREE from 'three';
const { sin, cos, min, max, PI } = Math, BR = 14, HO = 11, LANG = .8, BRUST = 2, Q = new THREE.Vector3();
let stoff = null;
/** Schwarz, Rot, Gold mit Hammer, Zirkel und Ährenkranz */
function tuch() {
  const c = document.createElement('canvas'), W = c.width = 640, H = c.height = 512, g = c.getContext('2d'), gold = '#f2b91d'; ['#17130f', '#c4161c', gold].forEach((f, i) => { g.fillStyle = f; g.fillRect(0, i * H / 3, W, H / 3 + 1); });
  g.translate(W / 2, H / 2); g.scale(1.06, 1.06); g.lineCap = g.lineJoin = 'round'; g.fillStyle = '#c4161c'; g.beginPath(); g.arc(0, 0, 118, 0, 7); g.fill();
  for (const s of [-1, 1]) { g.strokeStyle = gold; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 122, PI / 2, s > 0 ? -PI * .36 : PI * 1.36, s > 0); g.stroke(); g.fillStyle = gold; g.strokeStyle = '#7d1410'; g.lineWidth = 2.5; for (let i = 0; i < 13; i++) { const a = PI / 2 - s * (.42 + i * .172); for (const r of [111, 133]) { g.save(); g.translate(cos(a) * r, sin(a) * r); g.rotate(a - s * (PI / 2 + (r < 120 ? -.42 : .42))); g.beginPath(); g.ellipse(0, 0, 17, 7.5, 0, 0, 7); g.fill(); g.stroke(); g.restore(); } } }
  for (const [f, y] of [['#17130f', 108], ['#c4161c', 119], [gold, 130]]) { g.strokeStyle = f; g.lineWidth = 11; g.beginPath(); g.moveTo(-46, y - 6); g.quadraticCurveTo(0, y + 14, 46, y - 6); g.stroke(); } // Schleife
  g.strokeStyle = gold; g.lineWidth = 11; g.beginPath(); g.moveTo(0, -78); g.lineTo(-52, 72); g.moveTo(0, -78); g.lineTo(52, 72); g.stroke(); g.fillStyle = gold; g.beginPath(); g.arc(0, -80, 13, 0, 7); g.fill(); // Zirkel
  g.strokeStyle = '#7d1410'; g.lineWidth = 22; g.beginPath(); g.moveTo(0, -36); g.lineTo(0, 84); g.stroke(); g.strokeStyle = gold; g.lineWidth = 15; g.stroke(); g.fillStyle = gold; g.strokeStyle = '#7d1410'; g.lineWidth = 4; g.beginPath(); g.moveTo(-46, -54); g.lineTo(34, -54); g.lineTo(50, -40); g.lineTo(50, -24); g.lineTo(-46, -24); g.closePath(); g.fill(); g.stroke(); // Hammer
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function material() { if (!stoff) { stoff = new THREE.MeshStandardMaterial({ map: tuch(), side: THREE.DoubleSide, roughness: .86 }); stoff.defines = { ...stoff.defines, BEWEGT: '' }; } return stoff; } // BEWEGT: kein liegender Schnee
class Fahne {
  constructor() {
    const g = new THREE.PlaneGeometry(1, 1, BR, HO); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, .4), 1.3); g.attributes.position.setUsage(THREE.DynamicDrawUsage); g.attributes.normal.setUsage(THREE.DynamicDrawUsage);
    const m = this.mesh = new THREE.Mesh(g, material()); m.name = 'ddr-fahne'; m.matrixAutoUpdate = false; m.castShadow = true; m.raycast = () => {}; this.alt = new THREE.Vector3(); this.tempo = 0; this.t = Math.random() * 9; this.neu = true;
  }
  takt(person, dt) {
    const m = this.mesh; if (m.parent !== person.in) { person.in.add(m); this.neu = true; } m.matrix.fromArray(person.bones, BRUST * 16); m.matrixWorldNeedsUpdate = true;
    Q.setFromMatrixPosition(person.in.matrixWorld); const v = dt > 0 && !this.neu ? Q.distanceTo(this.alt) / dt : 0; this.alt.copy(Q); this.neu = false; this.tempo += (min(25, v) - this.tempo) * (1 - Math.exp(-dt * 4)); this.t += dt * (2.2 + this.tempo * .55);
    const k = min(1, this.tempo / 15), auf = .1 + 1.12 * k * (2 - k), welle = .1 + .2 * k, p = m.geometry.attributes.position.array, ds = LANG / HO; let y0 = 0, z0 = 0;
    for (let j = 0; j <= BR; j++) {
      const u = 1 - j / BR * 2, a = u * 2.15; let x = sin(a) * .1, y = 1.475, z = .015 + cos(a) * .1; // oben um den Hals gerafft
      for (let i = 0; i <= HO; i++) {
        const n = (i * (BR + 1) + j) * 3, s = i / HO; p[n] = x; p[n + 1] = y; p[n + 2] = z; if (i === HO) break;
        const s1 = (i + 1) / HO; if (i === 0) { x = u * .235; y = 1.425 - .03 * u * u; z = .155 - .1 * u * u; continue; } // über die Schultern
        const f = max(.04, auf * min(1, s1 * 2.2) + sin(this.t * 3 - s1 * 5 + u * 1.7) * welle * s1 * 1.5 + sin(this.t * 1.9 + u * 3) * welle * .4 * s1), w = u * (.25 + .2 * min(1, s1 * 1.7)); x = w; y -= cos(f) * ds; z += sin(f) * ds + sin(u * 9 + 1) * .008;
      }
    }
    m.geometry.attributes.position.needsUpdate = true; m.geometry.computeVertexNormals();
  }
  weg() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}
/** Fahnen für genau diese Figuren; wer nicht mehr in der Liste steht, gibt seine ab */
export class Fahnen {
  constructor() { this.L = new Map(); }
  takt(wer, dt) { for (const [id, f] of this.L) if (!wer.get(id)) { f.weg(); this.L.delete(id); } for (const [id, p] of wer) if (p?.in && !p.gone) { let f = this.L.get(id); if (!f) this.L.set(id, f = new Fahne()); f.takt(p, dt); } }
}

// Teilchen für "laternen" und "apfelernte": ein Zeichenaufruf, Bilder aus einem gemalten Atlas, Leuchten (add) und Deckendes gemischt (vormultipliziertes Alpha).
import * as THREE from 'three';
export const BILD = { glut: 0, funke: 1, blatt: 2, herz: 3, note: 4, stern: 5, rauch: 6, ring: 7, tropfen: 8, strich: 9, blume: 10, tatze: 11, zorn: 12, kruemel: 13, halbmond: 14, frage: 15 };
let atlas;
function male() {
  if (atlas) return atlas; const S = 128, c = document.createElement('canvas'); c.width = c.height = S * 4; const x = c.getContext('2d');
  const feld = (i, f) => { x.save(); x.translate((i % 4 + .5) * S, (Math.floor(i / 4) + .5) * S); x.beginPath(); x.rect(-S / 2 + 1, -S / 2 + 1, S - 2, S - 2); x.clip(); x.fillStyle = x.strokeStyle = '#fff'; x.lineJoin = x.lineCap = 'round'; f(); x.restore(); };
  const rund = (stufen) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, 62); for (const [a, b] of stufen) g.addColorStop(a, `rgba(255,255,255,${b})`); x.fillStyle = g; x.fillRect(-64, -64, 128, 128); };
  feld(0, () => rund([[0, 1], [.12, .62], [.32, .24], [.62, .07], [1, 0]]));
  feld(1, () => rund([[0, 1], [.35, .95], [.55, .35], [1, 0]]));
  feld(2, () => { x.beginPath(); x.moveTo(-46, 8); x.quadraticCurveTo(-10, -44, 48, -6); x.quadraticCurveTo(4, 40, -46, 8); x.fill(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = 3; x.beginPath(); x.moveTo(-44, 8); x.quadraticCurveTo(0, -2, 44, -5); x.stroke(); });
  feld(3, () => { x.beginPath(); x.moveTo(0, 42); x.bezierCurveTo(-66, -6, -34, -56, 0, -20); x.bezierCurveTo(34, -56, 66, -6, 0, 42); x.fill(); });
  feld(4, () => { x.beginPath(); x.ellipse(-18, 34, 17, 12, -.4, 0, 7); x.ellipse(30, 24, 17, 12, -.4, 0, 7); x.fill(); x.lineWidth = 7; x.beginPath(); x.moveTo(-4, 32); x.lineTo(-4, -34); x.lineTo(44, -44); x.lineTo(44, 22); x.stroke(); x.lineWidth = 13; x.beginPath(); x.moveTo(-3, -30); x.lineTo(43, -40); x.stroke(); });
  feld(5, () => { x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 20 : 50, a = i * Math.PI / 5 - Math.PI / 2; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); });
  feld(6, () => { for (const [a, b, r] of [[-12, 4, 34], [16, -8, 30], [6, 18, 30], [-6, -18, 26]]) { const g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128); } });
  feld(7, () => { x.lineWidth = 8; x.beginPath(); x.arc(0, 0, 48, 0, 7); x.stroke(); });
  feld(8, () => { x.beginPath(); x.moveTo(0, -46); x.bezierCurveTo(10, -14, 30, 4, 30, 20); x.arc(0, 20, 30, 0, Math.PI); x.bezierCurveTo(-30, 4, -10, -14, 0, -46); x.fill(); });
  feld(9, () => { const g = x.createLinearGradient(-60, 0, 60, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.6, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, 60, 4, 0, 0, 7); x.fill(); });
  feld(10, () => { for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4; x.beginPath(); x.ellipse(Math.cos(a) * 26, Math.sin(a) * 26, 23, 16, a, 0, 7); x.fill(); } });
  feld(11, () => { x.beginPath(); x.ellipse(0, 16, 26, 20, 0, 0, 7); for (const [a, b] of [[-32, -8], [-12, -28], [12, -28], [32, -8]]) { x.moveTo(a + 10, b); x.ellipse(a, b, 10, 13, 0, 0, 7); } x.fill(); });
  feld(12, () => { x.lineWidth = 10; for (let i = 0; i < 4; i++) { x.rotate(Math.PI / 2); x.beginPath(); x.moveTo(12, 44); x.quadraticCurveTo(12, 12, 44, 12); x.stroke(); } });
  feld(13, () => { x.beginPath(); x.moveTo(-26, 10); x.lineTo(-8, -26); x.lineTo(24, -16); x.lineTo(28, 14); x.lineTo(0, 28); x.closePath(); x.fill(); });
  feld(14, () => { x.beginPath(); x.arc(0, 0, 44, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(20, -8, 40, 0, 7); x.fill(); });
  feld(15, () => { x.font = '900 104px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 0, 4); });
  atlas = new THREE.CanvasTexture(c); atlas.colorSpace = THREE.NoColorSpace; atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; return atlas;
}
const farben = new Map(), farbe = (h) => { let c = farben.get(h); if (!c) farben.set(h, c = new THREE.Color(h)); return c; };
const VERT = `attribute vec4 aA; attribute vec4 aB; attribute vec3 aF; varying vec4 vA; varying vec3 vF; uniform float uH;
void main() { vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = min(500., aA.x * uH * projectionMatrix[1][1] / max(.1, -m.z)); vA = vec4(aA.y * smoothstep(.35, 1.4, -m.z), aB.xyz); vF = aF; if (aA.y <= .002) gl_Position = vec4(2., 2., 2., 1.); }`;
const FRAG = `uniform sampler2D uT; varying vec4 vA; varying vec3 vF;
void main() { vec2 p = gl_PointCoord - .5; float s = sin(vA.z), c = cos(vA.z); p = mat2(c, -s, s, c) * p; if (max(abs(p.x), abs(p.y)) > .49) discard; float i = floor(vA.w + .5); vec2 f = vec2(mod(i, 4.), floor(i / 4.));
  float a = texture2D(uT, vec2((f.x + .5 + p.x) / 4., 1. - (f.y + .5 + p.y) / 4.)).a * vA.x; if (a < .003) discard;
  gl_FragColor = vec4(vF, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - vA.y)); }`;
export class Funken {
  /** max: Zahl der Teilchen */
  constructor(max = 500, order = 20) {
    this.max = max; this.n = 0; this.l = []; const g = this.geo = new THREE.BufferGeometry(), at = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a.array; };
    this.p = at('position', 3); this.a = at('aA', 4); this.b = at('aB', 4); this.f = at('aF', 3); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({ uniforms: { uT: { value: male() }, uH: { value: 360 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation });
    this.object3d = new THREE.Points(g, this.mat); this.object3d.frustumCulled = false; this.object3d.renderOrder = order; this.fest = [];
  }
  /** ein Teilchen: x,y,z, vx,vy,vz, t (Lebenszeit), g (Fallbeschleunigung), k (Bremsung), s (Größe m), s1 (Endgröße), a (Deckkraft), add 0..1, c Farbe, bild, rot, dreh, wirbel, ein (Einblendzeit) */
  neu(o) { if (this.l.length >= this.max - this.fest.length) this.l.shift(); this.l.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 1, g: 0, k: 0, s: .1, a: 1, add: 1, c: '#ffffff', bild: 0, rot: 0, dreh: 0, wirbel: 0, ein: .06, ...o, t0: o.t ?? 1 }); }
  /** Schwall in alle Richtungen */
  schwall(n, o, streu = 1, hoch = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * streu; this.neu({ ...o, x: o.x + (o.r ? Math.cos(a) * o.r * Math.random() : 0), z: o.z + (o.r ? Math.sin(a) * o.r * Math.random() : 0), vx: (o.vx ?? 0) + Math.cos(a) * r, vz: (o.vz ?? 0) + Math.sin(a) * r, vy: (o.vy ?? 0) + (Math.random() * .8 + .2) * hoch, t: (o.t ?? 1) * (.6 + Math.random() * .7), s: (o.s ?? .1) * (.6 + Math.random() * .8), rot: Math.random() * 6.3, dreh: (o.dreh ?? 0) * (Math.random() * 2 - 1), c: Array.isArray(o.c) ? o.c[Math.random() * o.c.length | 0] : o.c }); } }
  /** dauerhaftes Leuchten: gibt ein Objekt zurück, dessen Felder (x,y,z,s,a,c) man verändern darf */
  dauer(o) { const f = { x: 0, y: 0, z: 0, s: 1, a: 1, add: 1, c: '#ffffff', bild: 0, rot: 0, ...o }; this.fest.push(f); return f; }
  update(dt, h) {
    this.mat.uniforms.uH.value = (h ?? innerHeight) * .5; const { l, p, a, b, f } = this; let n = 0;
    const put = (q, al, s) => { const c = q.c.isColor ? q.c : farbe(q.c), i = n * 3, j = n * 4; p[i] = q.x; p[i + 1] = q.y; p[i + 2] = q.z; a[j] = s; a[j + 1] = al; b[j] = q.add; b[j + 1] = q.rot; b[j + 2] = q.bild; const m = q.hell ?? 1; f[i] = c.r * m; f[i + 1] = c.g * m; f[i + 2] = c.b * m; n++; };
    for (const q of this.fest) if (q.a > .003) put(q, q.a, q.s);
    let w = 0; for (let i = 0; i < l.length; i++) { const q = l[i]; q.t -= dt; if (q.t <= 0) continue; l[w++] = q; if (q.k) { const e = Math.exp(-q.k * dt); q.vx *= e; q.vy *= e; q.vz *= e; } q.vy -= q.g * dt; if (q.wirbel) { const t = q.t * 5 + q.rot; q.x += Math.sin(t) * q.wirbel * dt; q.z += Math.cos(t * 1.3) * q.wirbel * dt; } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.boden != null && q.y < q.boden) { q.y = q.boden; q.vy *= -.35; q.vx *= .5; q.vz *= .5; q.dreh *= .4; } q.rot += q.dreh * dt; const e = 1 - q.t / q.t0, al = q.a * Math.min(1, (q.t0 - q.t) / q.ein) * Math.min(1, q.t / (q.t0 * .45)); put(q, al, q.s1 == null ? q.s : q.s + (q.s1 - q.s) * e); }
    l.length = w; const g = this.geo; g.setDrawRange(0, n); for (const k of ['position', 'aA', 'aB', 'aF']) { const t = g.attributes[k]; t.clearUpdateRanges(); t.addUpdateRange(0, n * t.itemSize); t.needsUpdate = true; }
  }
  dispose() { this.mat.dispose(); }
}

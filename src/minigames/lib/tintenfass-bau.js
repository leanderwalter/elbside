// Baukasten für „tintenfass" und „dosen": sammelt einfache Körper mit Eckfarben zu einer Geometrie (ein Zeichenaufruf), dazu kleine Canvas-Texturen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export class Bau {
  constructor(seed = 7) { this.l = []; this.seed = seed; }
  r(a = 0, b = 1) { this.seed = this.seed * 1664525 + 1013904223 >>> 0; return a + this.seed / 4294967296 * (b - a); }
  /** Geometrie einfärben und einsetzen. o: x,y,z, rx,ry,rz, s | sx,sy,sz, tint (zufällige Helligkeit) */
  put(g, color, o = {}) {
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const n = g.attributes.position.count, a = new Float32Array(n * 3); C.set(color); if (o.tint) C.multiplyScalar(1 + this.r(-o.tint, o.tint));
    for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    const s = o.s ?? 1; g.applyMatrix4(M.compose(P.set(o.x ?? 0, o.y ?? 0, o.z ?? 0), Q.setFromEuler(EU.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), S.set(o.sx ?? s, o.sy ?? s, o.sz ?? s)));
    this.l.push(g); return this;
  }
  /** Kasten mit Mitte x,y,z; Maserung läuft längs */
  box(w, h, d, color, o = {}) {
    const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, dim = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], a = this.r(), b = this.r();
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k, x = u.getX(i) * dim[f][0], y = u.getY(i) * dim[f][1]; if (dim[f][1] > dim[f][0]) u.setXY(i, y + a, x + b); else u.setXY(i, x + a, y + b); }
    return this.put(g, color, o);
  }
  cyl(rt, rb, h, color, o = {}) { return this.put(new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 16, 1, !!o.open), color, o); }
  kugel(r, color, o = {}) { return this.put(new THREE.SphereGeometry(r, o.seg ?? 18, o.seg2 ?? 12), color, o); }
  ring(r, t, color, o = {}) { return this.put(new THREE.TorusGeometry(r, t, o.t ?? 8, o.seg ?? 24, o.arc ?? Math.PI * 2), color, o); }
  rohr(pts, r, color, o = {}) { return this.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), o.seg ?? 14, r, o.t ?? 7), color, o); }
  dreh(pts, color, o = {}) { return this.put(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), o.seg ?? 20), color, o); }
  /** gebogenes Horn, Fuß im Ursprung, Spitze oben; k = Krümmung zur Seite, kz nach vorn */
  horn(r, h, color, o = {}) { const g = new THREE.ConeGeometry(r, h, 10, 6).translate(0, h / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h; p.setX(i, p.getX(i) + (o.k ?? 0) * t * t * h); p.setZ(i, p.getZ(i) + (o.kz ?? 0) * t * t * h); } g.computeVertexNormals(); return this.put(g, color, o); }
  platte(shape, depth, color, o = {}) { return this.put(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: !!o.fase, bevelSize: o.fase ?? 0, bevelThickness: o.fase ?? 0, bevelSegments: 2, curveSegments: o.kurve ?? 10 }), color, o); }
  fertig() { const g = mergeGeometries(this.l); for (const x of this.l) x.dispose(); this.l = []; return g; }
  mesh(material, schatten = true) { const m = new THREE.Mesh(this.fertig(), material); m.castShadow = m.receiveShadow = schatten; return m; }
}
export function leinwand(w, h, malen, o = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; malen(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 4; if (o.wdh) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
/** Holzmaserung, hell (wird mit der Eckfarbe multipliziert), läuft entlang u */
export const maserung = () => leinwand(256, 256, (c) => { c.fillStyle = '#f1ece6'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 230; i++) { const y = Math.random() * 256, a = Math.random(); c.strokeStyle = a > .5 ? `rgba(70,45,25,${.03 + a * .09})` : `rgba(255,250,235,${.05 + a * .2})`; c.lineWidth = .5 + Math.random() * 2; c.beginPath(); for (let x = 0; x <= 256; x += 32) c.lineTo(x, y + Math.sin(x / 256 * Math.PI * 2 + i) * 2.5); c.stroke(); } for (let i = 0; i < 4; i++) { const x = 30 + Math.random() * 196, y = 20 + Math.random() * 216; for (let k = 5; k > 0; k--) { c.strokeStyle = 'rgba(60,36,18,.16)'; c.beginPath(); c.ellipse(x, y, k * 4, k * 1.7, 0, 0, 7); c.stroke(); } } }, { wdh: true });
/** Kalkputz: fleckig, hell */
export const putz = () => leinwand(256, 256, (c) => { c.fillStyle = '#f3efe8'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { const x = Math.random() * 256, y = Math.random() * 256, r = 6 + Math.random() * 34, d = Math.random() > .5; for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); g.addColorStop(0, d ? 'rgba(150,120,80,.06)' : 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); } } }, { wdh: true });
/** Tintenklecks, weiß mit Alpha */
export function klecksLeinwand(seed) {
  let s = seed * 7919 + 13; const r = (a = 0, b = 1) => { s = s * 1664525 + 1013904223 >>> 0; return a + s / 4294967296 * (b - a); }, c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.translate(128, 128);
  const N = 15 + Math.floor(r(0, 6)), pt = []; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2 + r(-.1, .1), R = 48 + r(0, 14); pt.push([a, R], [a + Math.PI / N, 34 + r(0, 10)]); }
  g.beginPath(); for (let i = 0; i <= pt.length; i++) { const [a, R] = pt[i % pt.length], [b, Q] = pt[(i + 1) % pt.length], x = Math.cos(a) * R, y = Math.sin(a) * R, X = Math.cos(b) * Q, Y = Math.sin(b) * Q; if (!i) g.moveTo((x + X) / 2, (y + Y) / 2); else g.quadraticCurveTo(x, y, (x + X) / 2, (y + Y) / 2); } g.fill();
  for (let i = 0; i < N; i++) { if (r() < .25) continue; const a = pt[i * 2][0], L = 58 + r(0, 48), w = r(3, 7); g.beginPath(); g.moveTo(Math.cos(a - .09) * 40, Math.sin(a - .09) * 40); g.quadraticCurveTo(Math.cos(a) * L * .7, Math.sin(a) * L * .7, Math.cos(a) * L, Math.sin(a) * L); g.quadraticCurveTo(Math.cos(a) * L * .7, Math.sin(a) * L * .7, Math.cos(a + .09) * 40, Math.sin(a + .09) * 40); g.fill(); g.beginPath(); g.ellipse(Math.cos(a) * L, Math.sin(a) * L, w * 1.5, w, a, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) { const a = r(0, 7), L = r(62, 120); g.beginPath(); g.arc(Math.cos(a) * L, Math.sin(a) * L, r(1, 4.5), 0, 7); g.fill(); } return c;
}
export const klecks = (seed) => { const t = new THREE.CanvasTexture(klecksLeinwand(seed)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export const weich = () => leinwand(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
export const schrift = "700 1em Georgia, 'Times New Roman', serif";

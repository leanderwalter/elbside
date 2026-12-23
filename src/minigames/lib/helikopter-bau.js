// Kleiner Baukasten für „helikopter": sammelt eingefärbte Körper und verschmilzt sie zu wenigen Netzen. Farbe je Fläche: Hexwert oder Funktion (x,y,z,nx,ny,nz) -> Hexwert | null (Fläche weglassen).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const M = new THREE.Matrix4(), E = new THREE.Euler(), C = new THREE.Color(), A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), cache = new Map();
const lin = (h) => { let c = cache.get(h); if (!c) { C.set(h); cache.set(h, c = [C.r, C.g, C.b]); } return c; };
/** gleichmäßiger Zufall aus einer Zahl */
export const zuf = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** Farbe leicht verändern: heller > 0, dunkler < 0 */
export const ton = (h, d) => { C.set(h).offsetHSL(0, 0, d); return '#' + C.getHexString(); };

export class Bau {
  constructor() { this.t = { matt: [], glanz: [], glas: [], licht: [] }; }
  geo(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, art = 'matt', paare = 0) {
    if (g.index) { const n = g.toNonIndexed(); g.dispose(); g = n; } g.deleteAttribute('uv'); if (rx || ry || rz) g.applyMatrix4(M.makeRotationFromEuler(E.set(rx, ry, rz))); const f = typeof c === 'function', p = g.attributes.position, N = g.attributes.normal;
    if (f) { // Farbe je Fläche in Körperkoordinaten (vor dem Verschieben), null = weglassen; die ersten `paare` Vierecke bekommen eine gemeinsame Farbe (glatte Kanten)
      const P = [], K = [], F = []; for (let i = 0, w = 3; i < p.count; i += w) { w = i / 3 < paare * 2 ? 6 : 3; const m = (f) => { let q = 0; for (let j = i; j < i + w; j++) q += f.call(p, j); return q / w; }, h = c(m(p.getX), m(p.getY), m(p.getZ), N.getX(i), N.getY(i), N.getZ(i)); if (h == null) continue; const k = lin(h); for (let j = i; j < i + w; j++) { P.push(p.getX(j), p.getY(j), p.getZ(j)); K.push(N.getX(j), N.getY(j), N.getZ(j)); F.push(...k); } }
      g.dispose(); g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(F, 3));
    } else { const k = lin(c), a = new Float32Array(p.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = k[0]; a[i + 1] = k[1]; a[i + 2] = k[2]; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    if (x || y || z) g.translate(x, y, z); if (g.attributes.position.count) this.t[art].push(g); return this;
  }
  /** Kasten; y = Unterkante */
  box(w, h, d, x, y, z, c, rx, ry, rz, art, teile = 1) { return this.geo(new THREE.BoxGeometry(w, h, d, teile, teile, teile), c, x, y + h / 2, z, rx, ry, rz, art, 6 * teile * teile); }
  /** Zylinder oder Kegel (r1 oben); y = Unterkante */
  zyl(r0, r1, h, x, y, z, c, seg = 16, rx, ry, rz, art) { return this.geo(new THREE.CylinderGeometry(r1, r0, h, seg), c, x, y + h / 2, z, rx, ry, rz, art); }
  kugel(r, x, y, z, c, sx = 1, sy = 1, sz = 1, seg = 14, art) { return this.geo(new THREE.SphereGeometry(r, seg, Math.max(6, seg * .7 | 0)).scale(sx, sy, sz), c, x, y, z, 0, 0, 0, art); }
  ring(r, d, x, y, z, c, rx = Math.PI / 2, ry = 0, rz = 0, art) { return this.geo(new THREE.TorusGeometry(r, d, 8, 28), c, x, y, z, rx, ry, rz, art); }
  /** Stange von a nach b */
  stab(ax, ay, az, bx, by, bz, r, c, seg = 6, art) { A.set(ax, ay, az); B.set(bx, by, bz).sub(A); const l = B.length(), g = new THREE.CylinderGeometry(r, r, l, seg); g.applyQuaternion(Q.setFromUnitVectors(UP, B.normalize())); return this.geo(g, c, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, 0, 0, 0, art); }
  /** Platte aus Umriss [[a,b],...] mit Dicke d; liegt in der x-y-Ebene, Mitte bei z = 0 */
  platte(p, d, c, x, y, z, rx, ry, rz, art) { const s = new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, b))); return this.geo(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), c, x, y, z, rx, ry, rz, art); }
  /** Glatter Schlauch längs z durch Querschnitte [z, y, breite, höhe, n (2 = Ellipse, größer = kantiger)]; o: {n Ringe, seg, falten(a, t) -> Faktor, x, y, z, rx, ry, rz, art} */
  loft(R, c, o = {}) {
    const n = o.n ?? 24, seg = o.seg ?? 24, P = [], I = [], cr = (a, b, d, e, t) => .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t), po = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), 2 / k);
    for (let i = 0; i <= n; i++) { const u = i / n * (R.length - 1), k = Math.min(R.length - 2, u | 0), t = u - k, q = [0, 1, 2, 3, 4].map((j) => cr((R[k - 1] ?? R[k])[j] ?? 2, R[k][j] ?? 2, R[k + 1][j] ?? 2, (R[k + 2] ?? R[k + 1])[j] ?? 2, t)); for (let s = 0; s < seg; s++) { const a = s / seg * 6.28318, f = o.falten ? o.falten(a, i / n) : 1; P.push(Math.max(.005, q[2]) / 2 * po(Math.cos(a), q[4]) * f, q[1] + Math.max(.005, q[3]) / 2 * po(Math.sin(a), q[4]) * f, q[0]); } }
    for (let i = 0; i < n; i++) for (let s = 0; s < seg; s++) { const a = i * seg + s, b = i * seg + (s + 1) % seg; I.push(a, b, a + seg, b, b + seg, a + seg); }
    for (const [r, dreh] of [[0, 1], [n, 0]]) { const m = P.length / 3; let x = 0, y = 0; for (let s = 0; s < seg; s++) { x += P[(r * seg + s) * 3] / seg; y += P[(r * seg + s) * 3 + 1] / seg; } P.push(x, y, P[r * seg * 3 + 2]); for (let s = 0; s < seg; s++) { const a = r * seg + s, b = r * seg + (s + 1) % seg; dreh ? I.push(m, b, a) : I.push(m, a, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return this.geo(g, c, o.x, o.y, o.z, o.rx, o.ry, o.rz, o.art, n * seg);
  }
  /** Fachwerkträger längs von a nach b, Kantenlänge s */
  traverse(ax, ay, az, bx, by, bz, s, c = '#b9bdc2') {
    const L = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(2, Math.round(L / (s * 1.6))), hoch = Math.abs(by - ay) > L * .7, u = hoch ? [1, 0, 0] : [0, 1, 0], d = [(bx - ax) / L, (by - ay) / L, (bz - az) / L], v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], h = s / 2, e = (t, i, j) => [ax + (bx - ax) * t + u[0] * h * i + v[0] * h * j, ay + (by - ay) * t + u[1] * h * i + v[1] * h * j, az + (bz - az) * t + u[2] * h * i + v[2] * h * j];
    for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) this.stab(...e(0, i, j), ...e(1, i, j), .035, c, 5, 'glanz');
    for (let k = 0; k < n; k++) { const z = k % 2 ? 1 : -1; for (const s2 of [1, -1]) { this.stab(...e(k / n, z, s2), ...e((k + 1) / n, -z, s2), .02, c, 4, 'glanz'); this.stab(...e(k / n, s2, z), ...e((k + 1) / n, s2, -z), .02, c, 4, 'glanz'); } } return this;
  }
  /** Wimpelkette mit Durchhang */
  wimpel(ax, ay, az, bx, by, bz, durch = .8, F = ['#c8463a', '#f3ead6', '#2f6f73', '#e0ac3a']) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(3, Math.round(L / .62)), p = (t) => [ax + (bx - ax) * t, ay + (by - ay) * t - durch * 4 * t * (1 - t), az + (bz - az) * t]; for (let i = 0; i < n; i++) { const a = p(i / n), b = p((i + 1) / n); this.stab(...a, ...b, .012, '#54504a', 3); const q = p((i + .15) / n), r = p((i + .85) / n), m = p((i + .5) / n), g = new THREE.BufferGeometry(), v = [...q, ...r, m[0], m[1] - .5, m[2]]; g.setAttribute('position', new THREE.Float32BufferAttribute([...v, ...r, ...q, m[0], m[1] - .5, m[2]], 3)); g.computeVertexNormals(); this.geo(g, F[i % F.length]); } return this;
  }
  /** Netze bauen; mats: {matt, glanz, glas, licht} */
  netz(mats, schatten = true) { const o = new THREE.Group(); for (const [k, l] of Object.entries(this.t)) if (l.length) { const g = l.length > 1 ? mergeGeometries(l) : l[0]; if (l.length > 1) l.forEach((x) => x.dispose()); const m = new THREE.Mesh(g, mats[k]); m.castShadow = schatten && k !== 'glas'; m.receiveShadow = k !== 'licht'; o.add(m); } this.t = { matt: [], glanz: [], glas: [], licht: [] }; return o; }
}

// Werkzeug für „rasen" und „turmspringen": Körper aus gefärbten Teilen, Partikel, hochspringende Zahlen, Beschriftungstafeln.
import * as THREE from 'three';
import '../../gfx/welt.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
/** weich nachziehen, unabhängig von der Bildrate */
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/** Sammelt gefärbte Teile zu einer Geometrie: ein Körper = ein Zeichenaufruf */
export class Bau {
  constructor() { this.l = []; }
  /** o: x,y,z, rx,ry,rz, sx,sy,sz */
  add(geo, color, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(M.compose(P.set(o.x ?? 0, o.y ?? 0, o.z ?? 0), Q.setFromEuler(E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), S.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1)));
    const n = g.attributes.position.count, c = new Float32Array(n * 3); C.set(color); for (let i = 0; i < n; i++) { c[i * 3] = C.r; c[i * 3 + 1] = C.g; c[i * 3 + 2] = C.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.l.push(g); return this;
  }
  box(w, h, d, c, x, y, z, o = {}) { return this.add(o.r === 0 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, Math.min(o.r ?? .05, w / 2, h / 2, d / 2)), c, { ...o, x, y, z }); }
  zyl(r1, r2, h, c, x, y, z, o = {}) { return this.add(new THREE.CylinderGeometry(r1, r2, h, o.n ?? 20, 1, !!o.offen), c, { ...o, x, y, z }); }
  kugel(r, c, x, y, z, o = {}) { return this.add(new THREE.SphereGeometry(r, o.n ?? 16, o.m ?? 12), c, { ...o, x, y, z }); }
  ring(r, t, c, x, y, z, o = {}) { return this.add(new THREE.TorusGeometry(r, t, 8, o.n ?? 28), c, { ...o, x, y, z }); }
  /** Rohr durch Punkte [[x,y,z],…] */
  rohr(pts, r, c, o = {}) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', o.spannung ?? .3), o.seg ?? pts.length * 6, r, 8), c); }
  geo() { const g = mergeGeometries(this.l); this.l = []; return g; }
  mesh(o = {}) { const m = new THREE.Mesh(this.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, ...o })); m.castShadow = m.receiveShadow = true; return m; }
}

/** Partikel als kleine Körper: feste Anzahl, ein Zeichenaufruf. spray({n, x,y,z, vx,vy,vz, streu, color(s), size, life, g, drag}) */
export class Partikel {
  constructor(n = 700, geo = new THREE.TetrahedronGeometry(1), mat = null, boden = null) {
    this.n = n; this.i = 0; this.boden = boden; this.m = new THREE.InstancedMesh(geo, mat ?? new THREE.MeshLambertMaterial(), n); this.m.frustumCulled = false; this.m.count = n; this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.d = new Float32Array(n * 14); this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); this.m.instanceMatrix.array.fill(0); this.lebt = false;
  }
  eins(x, y, z, vx, vy, vz, color, size, life, g = 9.8, drag = .6, strecken = 0) {
    const k = this.i; this.i = (k + 1) % this.n; const d = this.d, o = k * 14; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = life; d[o + 7] = life; d[o + 8] = size; d[o + 9] = g; d[o + 10] = drag; d[o + 11] = Math.random() * 6; d[o + 12] = Math.random() * 12 - 6; d[o + 13] = strecken;
    C.set(color).toArray(this.m.instanceColor.array, k * 3); this.neu = true; this.lebt = true;
  }
  spray(o) { const R = Math.random, s = o.streu ?? 1, col = Array.isArray(o.color) ? o.color : [o.color ?? '#fff']; for (let i = 0; i < o.n; i++) this.eins(o.x + (R() - .5) * (o.rx ?? .2), o.y + (R() - .5) * (o.ry ?? .1), o.z + (R() - .5) * (o.rz ?? o.rx ?? .2), (o.vx ?? 0) + (R() - .5) * s * 2, (o.vy ?? 0) + (R() - .3) * s * 1.4, (o.vz ?? 0) + (R() - .5) * s * 2, col[R() * col.length | 0], (o.size ?? .05) * (.6 + R() * .8), (o.life ?? .8) * (.6 + R() * .7), o.g ?? 9.8, o.drag ?? .6, o.strecken ?? 0); }
  update(dt) {
    if (!this.lebt) return; const d = this.d, a = this.m.instanceMatrix.array; let leb = false;
    for (let k = 0, o = 0; k < this.n; k++, o += 14) {
      if (d[o + 6] <= 0) continue; leb = true; d[o + 6] -= dt; if (d[o + 6] <= 0) { a.fill(0, k * 16, k * 16 + 16); continue; }
      const f = Math.exp(-d[o + 10] * dt); d[o + 3] *= f; d[o + 4] = d[o + 4] * f - d[o + 9] * dt; d[o + 5] *= f; d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt; d[o + 11] += d[o + 12] * dt;
      if (this.boden != null) { const b = typeof this.boden === 'function' ? this.boden(d[o], d[o + 2], k) : this.boden; if (d[o + 1] < b) { d[o + 1] = b; d[o + 3] = d[o + 5] = 0; d[o + 4] = 0; d[o + 12] = 0; d[o + 6] = Math.min(d[o + 6], .5); } }
      const s = d[o + 8] * Math.min(1, d[o + 6] / d[o + 7] * 3); P.set(d[o], d[o + 1], d[o + 2]);
      if (d[o + 13]) { const v = Math.hypot(d[o + 3], d[o + 4], d[o + 5]) || 1; Q.setFromUnitVectors(S.set(0, 1, 0), C2.set(d[o + 3] / v, d[o + 4] / v, d[o + 5] / v)); S.set(s, s * (1 + v * d[o + 13]), s); }
      else { Q.setFromEuler(E.set(d[o + 11], d[o + 11] * 1.3, 0)); S.set(s, s, s); }
      M.compose(P, Q, S).toArray(a, k * 16);
    }
    this.m.instanceMatrix.needsUpdate = true; if (this.neu) { this.m.instanceColor.needsUpdate = true; this.neu = false; } this.lebt = leb;
  }
  weg() { this.m.geometry.dispose(); this.m.material.dispose(); this.m.dispose(); }
}
const C2 = new THREE.Vector3();

/** Hochspringende Zahlen und Rufe über Weltpunkten, als HTML */
export class Rufe {
  constructor(g, n = 14) { this.g = g; this.v = new THREE.Vector3(); this.box = g.html('', 'overflow:hidden'); this.l = Array.from({ length: n }, () => { const e = document.createElement('div'); e.style.cssText = 'position:absolute;left:0;top:0;opacity:0;white-space:nowrap;font:800 1.5em/1 var(--schrift-plakat,sans-serif);text-shadow:0 .08em 0 #14110f,0 0 .35em #14110fcc;will-change:transform'; this.box.append(e); return { e, t: 9, d: 0 }; }); this.i = 0; }
  /** p: {x,y,z} in der Welt, oder {sx, sy} in Bildanteilen */
  ruf(text, p, o = {}) { const q = this.l[this.i++ % this.l.length]; q.t = 0; q.d = o.dauer ?? 1.1; q.p = { ...p }; q.s = o.gross ?? 1; q.e.textContent = text; q.e.style.color = o.farbe ?? '#fff6dc'; q.dx = (Math.random() - .5) * 40; }
  update(dt) {
    const c = this.g.ctx.camera, w = innerWidth, h = innerHeight;
    for (const q of this.l) { if (q.t > q.d) { if (q.an) { q.e.style.opacity = 0; q.an = false; } continue; } q.t += dt; q.an = true; const k = q.t / q.d; let x, y; if (q.p.sx != null) { x = q.p.sx * w; y = q.p.sy * h; } else { this.v.set(q.p.x, q.p.y, q.p.z).project(c); if (this.v.z > 1) { q.e.style.opacity = 0; continue; } x = (this.v.x * .5 + .5) * w; y = (-this.v.y * .5 + .5) * h; }
      const s = q.s * (k < .12 ? .4 + k / .12 * .85 : 1.25 - .25 * Math.min(1, (k - .12) * 8)); q.e.style.opacity = k > .7 ? (1 - k) / .3 : 1; q.e.style.transform = `translate(${x + q.dx * k}px,${y - k * 70}px) translate(-50%,-50%) scale(${s})`; }
  }
}

/** Beschriftete Fläche aus einer gemalten Textur */
export function tafel(w, h, px, malen, o = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); const x = c.getContext('2d'); malen(x, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .7, side: o.beide ? THREE.DoubleSide : THREE.FrontSide, ...o.mat })); m.userData = { c, x, t, malen: (f) => { f(x, c.width, c.height); t.needsUpdate = true; } }; m.receiveShadow = true; return m;
}
/** Text so groß wie möglich in ein Feld setzen */
export function schrift(x, text, mx, my, maxW, size, color = '#14110f', font = '"Avenir Next Condensed","Roboto Condensed","Arial Narrow",sans-serif', w = 800) { x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = size; do { x.font = `${w} ${s}px ${font}`; s *= .94; } while (x.measureText(text).width > maxW && s > 6); x.fillText(text, mx, my); }
/** eigene Materialien und Texturen eines Baumes freigeben (nichts Geteiltes hineingeben) */
export function frei(o) { o.traverse((k) => { if (k.userData?.geteilt) return; k.geometry?.dispose(); for (const m of [k.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } }); }

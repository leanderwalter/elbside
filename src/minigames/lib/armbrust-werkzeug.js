// Kleine Werkstatt für armbrust und kaercher: Geometrie mit Eckfarben sammeln, Teilchen, hochspringende Zahlen, Schilder, Zufall.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), O = new THREE.Object3D();
export const klemm = (v, a, b) => v < a ? a : v > b ? b : v;
export const misch = (a, b, t) => a + (b - a) * t;
/** weich 0..1 */
export const weich = (t) => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); };
/** federt über das Ziel hinaus: gut zum Aufploppen */
export const plopp = (t) => { t = klemm(t, 0, 1); const c = 1.9, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };

/** Sammelt Teile mit Farbe und macht daraus ein einziges Netz (ein Zeichenaufruf). */
export class Bau {
  constructor(rnd = Math.random) { this.teile = []; this.rnd = rnd; }
  /** beliebige Geometrie; streu = Helligkeitsstreuung je Teil, fuss = Abdunkelung nach unten (0..1) */
  geo(g, farbe, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, { streu = .06, fuss = 0, sx = 1, sy = 1, sz = 1 } = {}) {
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.computeBoundingBox(); const b = g.boundingBox, n = g.attributes.position.count, f = new Float32Array(n * 3), h = 1 + (this.rnd() - .5) * 2 * streu, H = b.max.y - b.min.y || 1; C.set(farbe);
    for (let i = 0; i < n; i++) { const k = h * (1 - fuss * (1 - (g.attributes.position.getY(i) - b.min.y) / H)); f[i * 3] = C.r * k; f[i * 3 + 1] = C.g * k; f[i * 3 + 2] = C.b * k; }
    g.setAttribute('color', new THREE.BufferAttribute(f, 3)); g.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), S.set(sx, sy, sz))); this.teile.push(g); return this;
  }
  box(w, h, d, farbe, x, y, z, rx, ry, rz, o) { return this.geo(new THREE.BoxGeometry(w, h, d), farbe, x, y, z, rx, ry, rz, o); }
  zyl(r0, r1, h, farbe, x, y, z, rx, ry, rz, o) { return this.geo(new THREE.CylinderGeometry(r0, r1, h, o?.n ?? 10, 1, !!o?.offen), farbe, x, y, z, rx, ry, rz, o); }
  kugel(r, farbe, x, y, z, o) { return this.geo(new THREE.SphereGeometry(r, o?.n ?? 12, o?.m ?? 8), farbe, x, y, z, 0, 0, 0, o); }
  ring(r, d, farbe, x, y, z, rx, ry, rz, o) { return this.geo(new THREE.TorusGeometry(r, d, o?.m ?? 6, o?.n ?? 20, o?.bogen ?? Math.PI * 2), farbe, x, y, z, rx, ry, rz, o); }
  /** Stab zwischen zwei Punkten */
  stab(a, b, r, farbe, o = {}) { const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = v.length(), g = new THREE.CylinderGeometry(o.r1 ?? r, r, l, o.n ?? 7); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); return this.geo(g, farbe, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 0, 0, 0, o); }
  /** Umriss [[x,y],...] mit Dicke d (Mitte auf z = 0) */
  brett(pkt, d, farbe, x, y, z, rx, ry, rz, o) { const s = new THREE.Shape(pkt.map((p) => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: !!o?.fase, bevelSize: o?.fase, bevelThickness: o?.fase, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -d / 2); return this.geo(g, farbe, x, y, z, rx, ry, rz, o); }
  geometrie() { const g = this.teile.length ? mergeGeometries(this.teile) : new THREE.BufferGeometry(); for (const t of this.teile) t.dispose(); this.teile = []; return g; }
  netz(material, { schatten = true, empfang = true } = {}) { const m = new THREE.Mesh(this.geometrie(), material); m.castShadow = schatten; m.receiveShadow = empfang; return m; }
}

/** Alles, was die Karte bekommt, aber geometry.dispose nicht erwischt (Stoffe, Texturen), hier anmelden. */
export function lager(g) {
  const l = []; g.off.push(() => { for (const x of l) { x.map?.dispose?.(); x.dispose?.(); } });
  const k = {
    merk(x) { l.push(x); return x; },
    stoff(o) { return k.merk(new THREE.MeshStandardMaterial({ roughness: .88, ...o })); },
    /** Leinwand-Textur; mal(ctx2d, w, h) */
    bild(w, h, mal, o = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); mal(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = o.daten ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8; t.zeichne = (f) => { f(x, w, h); t.needsUpdate = true; }; return k.merk(t); },
  };
  const bunt = new Map(); k.farbig = (c) => { if (!bunt.has(c)) bunt.set(c, k.stoff({ color: c })); return bunt.get(c); };
  k.farben = k.stoff({ vertexColors: true }); return k;
}

/** Teilchenvorrat (ein InstancedMesh): Splitter, Stroh, Konfetti, Tropfen. */
export class Teilchen {
  constructor(parent, n, { geo = new THREE.BoxGeometry(1, 1, 1), material, schatten = false } = {}) {
    this.n = n; this.i = 0; this.mesh = new THREE.InstancedMesh(geo, material, n); this.mesh.frustumCulled = false; this.mesh.castShadow = schatten; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.p = Array.from({ length: n }, () => ({ t: 0, T: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, dx: 0, dy: 0, dz: 0, sx: 0, sy: 0, sz: 0, g: 9.81, luft: 0, wind: 0, boden: -1e9 }));
    O.scale.setScalar(0); O.updateMatrix(); for (let i = 0; i < n; i++) { this.mesh.setMatrixAt(i, O.matrix); this.mesh.setColorAt(i, C.set('#fff')); } parent.add(this.mesh); this.lebt = 0;
  }
  /** o: {x,y,z, n, farben:[], tempo, richtung:[x,y,z], streu, g, leben, groesse:[x,y,z], wind, luft, drall, boden} */
  streue(o) {
    for (let k = 0; k < (o.n ?? 12); k++) {
      const p = this.p[this.i], r = () => Math.random() * 2 - 1, s = o.streu ?? 1, v = (o.tempo ?? 2) * (.4 + Math.random() * .8), d = o.richtung ?? [0, 1, 0], gr = o.groesse ?? [.03, .03, .03], q = .6 + Math.random() * .8, m = o.ort ?? 0;
      p.t = p.T = (o.leben ?? .8) * (.6 + Math.random() * .6); p.x = o.x + r() * m; p.y = o.y + r() * m; p.z = o.z + r() * m; p.vx = (d[0] + r() * s) * v; p.vy = (d[1] + r() * s) * v; p.vz = (d[2] + r() * s) * v; p.rx = r() * 3; p.ry = r() * 3; p.rz = r() * 3; const w = o.drall ?? 8; p.dx = r() * w; p.dy = r() * w; p.dz = r() * w;
      p.sx = gr[0] * q; p.sy = gr[1] * q; p.sz = gr[2] * q; p.g = o.g ?? 9.81; p.luft = o.luft ?? .6; p.wind = o.wind ?? .3; p.boden = o.boden ?? -1e9; this.mesh.setColorAt(this.i, C.set(o.farben ? o.farben[Math.random() * o.farben.length | 0] : '#fff')); this.i = (this.i + 1) % this.n; this.lebt = this.n;
    }
    this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt, wx = 0, wz = 0) {
    if (!this.lebt) return; let l = 0;
    for (let i = 0; i < this.n; i++) { const p = this.p[i]; if (p.t <= 0) continue; l++; p.t -= dt; const b = Math.exp(-p.luft * dt); p.vx = (p.vx + (wx - p.vx) * p.wind * dt) * b; p.vz = (p.vz + (wz - p.vz) * p.wind * dt) * b; p.vy = (p.vy - p.g * dt) * b; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.boden) { p.y = p.boden; p.vy *= -.25; p.vx *= .5; p.vz *= .5; p.dx *= .3; p.dy *= .3; p.dz *= .3; } p.rx += p.dx * dt; p.ry += p.dy * dt; p.rz += p.dz * dt;
      const k = p.t <= 0 ? 0 : Math.min(1, p.t / p.T * 2.5); O.position.set(p.x, p.y, p.z); O.rotation.set(p.rx, p.ry, p.rz); O.scale.set(p.sx * k, p.sy * k, p.sz * k); O.updateMatrix(); this.mesh.setMatrixAt(i, O.matrix); }
    this.mesh.instanceMatrix.needsUpdate = true; this.lebt = l;
  }
}

/** Zahlen und Wörter, die am Ort des Geschehens hochspringen. */
export class Zahlen {
  constructor(g, n = 14) { this.g = g; this.el = g.html(''); this.l = Array.from({ length: n }, () => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;left:0;top:0;opacity:0;font-family:var(--schrift-plakat,inherit);font-weight:800;white-space:nowrap;text-align:center;line-height:1.05;text-shadow:0 2px 0 #0007,0 0 10px #0008;will-change:transform'; this.el.append(d); return { d, t: 0, T: 1, p: new THREE.Vector3() }; }); this.i = 0; }
  /** pos in Weltkoordinaten */
  zeig(pos, text, { farbe = '#fff', px = 30, dauer = 1.1, hub = 60, unter } = {}) { const z = this.l[this.i]; this.i = (this.i + 1) % this.l.length; z.p.copy(pos); z.t = z.T = dauer; z.hub = hub; z.d.style.color = farbe; z.d.style.fontSize = px + 'px'; z.d.textContent = text; if (unter) { const u = document.createElement('div'); u.style.cssText = `font-size:${Math.max(13, px * .45)}px;font-weight:600;opacity:.95`; u.textContent = unter; z.d.append(u); } }
  update(real, cam) {
    const w = innerWidth, h = innerHeight;
    for (const z of this.l) { if (z.t <= 0) continue; z.t -= real; const a = 1 - z.t / z.T; P.copy(z.p).project(cam); if (z.t <= 0 || P.z > 1) { z.d.style.opacity = 0; continue; } const s = plopp(a * 6), y = z.hub * (1 - (1 - a) ** 2); z.d.style.opacity = Math.min(1, z.t / z.T * 3.2); z.d.style.transform = `translate(${(klemm(P.x, -.92, .92) * .5 + .5) * w}px,${(klemm(-P.y, -.86, .86) * .5 + .5) * h - y}px) translate(-50%,-50%) scale(${s})`; }
  }
}

/** Farbband hinter etwas Schnellem, wird nach hinten dünn und durchsichtig. */
export class Spur {
  constructor(parent, n = 26, farbe = '#fff6da') {
    this.n = n; this.pkt = []; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(n * 2), 1).setUsage(THREE.DynamicDrawUsage)); const ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { f: { value: new THREE.Color(farbe) }, k: { value: 1 } }, vertexShader: 'attribute float a; varying float v; void main(){ v=a; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 f; uniform float k; varying float v; void main(){ gl_FragColor=vec4(f,v*k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.visible = false; parent.add(this.mesh); this.alt = 0;
  }
  start() { this.pkt = []; this.alt = 0; this.aktiv = true; this.mesh.visible = true; }
  punkt(x, y, z) { this.pkt.push(x, y, z); if (this.pkt.length > this.n * 3) this.pkt.splice(3, 3); }
  /** auge: Kameraort im selben Raum */
  update(dt, auge, breite = .0016) {
    if (!this.mesh.visible) return; if (!this.aktiv) this.alt += dt; const k = 1 - this.alt / .7; if (k <= 0) { this.mesh.visible = false; return; } this.material.uniforms.k.value = k;
    const p = this.pkt, m = p.length / 3, A = this.mesh.geometry.attributes.position, B = this.mesh.geometry.attributes.a;
    for (let i = 0; i < this.n; i++) { const j = Math.min(i, m - 1) * 3, q = Math.min(i + 1, m - 1) * 3, r = Math.max(Math.min(i, m - 1) - 1, 0) * 3; if (m < 2) { A.setXYZ(i * 2, 0, -99, 0); A.setXYZ(i * 2 + 1, 0, -99, 0); continue; } P.set(p[q] - p[r], p[q + 1] - p[r + 1], p[q + 2] - p[r + 2]); S.set(p[j] - auge.x, p[j + 1] - auge.y, p[j + 2] - auge.z); const d = S.length(); P.cross(S).normalize().multiplyScalar(d * breite); A.setXYZ(i * 2, p[j] + P.x, p[j + 1] + P.y, p[j + 2] + P.z); A.setXYZ(i * 2 + 1, p[j] - P.x, p[j + 1] - P.y, p[j + 2] - P.z); const a = i >= m ? 0 : (i / Math.max(1, m - 1)) ** 1.4 * .75 * klemm(d / 4 - .3, 0, 1); B.setX(i * 2, a); B.setX(i * 2 + 1, a); }
    A.needsUpdate = B.needsUpdate = true;
  }
}

/** weiches Rauschen -1..1 über der Zeit */
export function wackel(t, s = 0) { return Math.sin(t * 1.0 + s * 7.1) * .45 + Math.sin(t * 2.17 + s * 3.7) * .3 + Math.sin(t * 3.71 + s * 1.3) * .16 + Math.sin(t * 6.3 + s * 5.3) * .09; }

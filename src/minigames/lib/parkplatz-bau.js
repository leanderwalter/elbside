// Kleiner Modellbaukasten für parkplatz und simsontrial: sammelt Teile in eine Geometrie mit Eckfarben (ein Zeichenaufruf je Modell), dazu ein Lack-Material mit zwei Farben und vier Lichtkanälen.
import * as THREE from 'three';
const PI = Math.PI, Y = new THREE.Vector3(0, 1, 0), V = (x, y, z) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4();
/** farbe1/2 färben mit lackiert(1|2) gebaute Teile; userData.u.licht = vec4 (vorn, hinten, links, rechts) */
export function lack(farbe = '#888888', zweit = '#efe8d8', o = {}) {
  const u = { lack1: { value: new THREE.Color(farbe) }, lack2: { value: new THREE.Color(zweit) }, licht: { value: new THREE.Vector4() } }, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, ...o }); m.userData.u = u;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 teil; varying vec4 vTeil;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTeil = teil;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTeil; uniform vec3 lack1, lack2; uniform vec4 licht;').replace('#include <color_fragment>', '#include <color_fragment>\nif (vTeil.w > 1.5) diffuseColor.rgb *= lack2; else if (vTeil.w > .5) diffuseColor.rgb *= lack1;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vTeil.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vTeil.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vTeil.z > .5) totalEmissiveRadiance += diffuseColor.rgb * (vTeil.z < 1.5 ? licht.x : vTeil.z < 2.5 ? licht.y : vTeil.z < 3.5 ? licht.z : licht.w);'); };
  m.customProgramCacheKey = () => 'pk-lack'; return m;
}
export class Bau {
  constructor() { this.g = []; this.c = new THREE.Color(); this.t = [.5, 0, 0, 0]; this.mx = null; this.n = 0; }
  mat(c, rauh = .5, metall = 0, kanal = 0, lackNr = 0) { this.c.set(c); this.t = [rauh, metall, kanal, lackNr]; return this; }
  lackiert(n = 1, rauh = .34, metall = .08) { return this.mat('#ffffff', rauh, metall, 0, n); }
  add(g, mx) {
    if (g.index) { const q = g.toNonIndexed(); g.dispose(); g = q; } if (!g.attributes.normal) g.computeVertexNormals(); if (mx) g.applyMatrix4(mx); if (this.mx) g.applyMatrix4(this.mx);
    const p = g.attributes.position.array, n = g.attributes.normal.array; if ((mx?.determinant() ?? 1) * (this.mx?.determinant() ?? 1) < 0) for (const a of [p, n]) for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const h = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = h; }
    this.g.push([p, n, this.c.r, this.c.g, this.c.b, this.t]); this.n += p.length / 3; g.dispose(); return this;
  }
  /** Teile auf beiden Seiten (an x = 0 gespiegelt) */
  beide(f) { f(1); const a = this.mx; this.mx = (a ?? M4()).clone().multiply(M4().makeScale(-1, 1, 1)); f(-1); this.mx = a; return this; }
  bei(x, y, z, f, rx = 0, ry = 0, rz = 0) { const a = this.mx; this.mx = (a ?? M4()).clone().multiply(M4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))); f(this); this.mx = a; return this; }
  stab(a, b, r, r2 = r, seg = 8) { const A = V(...a), B = V(...b), l = A.distanceTo(B) || .001; return this.add(new THREE.CylinderGeometry(r2, r, l, seg), M4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(Y, B.sub(A).normalize()), V(1, 1, 1))); }
  rohr(p, r, n = 14, seg = 7, zu = false) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => V(...q)), zu, 'centripetal'), n, r, seg, zu)); }
  /** Kasten mit weicher Kante f */
  kasten(w, h, d, x = 0, y = 0, z = 0, o = {}) {
    const f = Math.min(o.f ?? .012, w / 2.05, h / 2.05, d / 2.05); let g; if (f < .003) g = new THREE.BoxGeometry(w, h, d); else {
      g = new THREE.BoxGeometry(w, h, d, 3, 3, 3); const p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], v = [0, 0, 0], q = [0, 0, 0]; // Zwischenpunkte an die Fasen schieben, Ecken abrunden
      for (let i = 0; i < p.count; i++) { let L = 0; for (let k = 0; k < 3; k++) { const c = p.getComponent(i, k), s = Math.sign(c), rand = Math.abs(c) > H[k] - 1e-4, i0 = s * (H[k] - f); v[k] = i0; q[k] = rand ? s : 0; L += q[k] * q[k]; } L = Math.sqrt(L) || 1; for (let k = 0; k < 3; k++) { p.setComponent(i, k, v[k] + q[k] / L * f); n.setComponent(i, k, q[k] / L); } }
      for (let i = 0; i < p.count; i++) { /* Flächen flach: Normale der Seite, nur an der Fase weich */ }
    } return this.add(g, M4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), V(1, 1, 1)));
  }
  kugel(r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 12) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * .7)), M4().compose(V(x, y, z), new THREE.Quaternion(), V(sx, sy, sz))); }
  /** Ring um die x-Achse, a0/bogen in Grad (0 = vorn = -z, 90 = oben) */
  ring(R, r, x, y, z, o = {}) { const g = new THREE.TorusGeometry(R, r, o.t ?? 8, o.n ?? 28, (o.bogen ?? 360) * PI / 180); if (o.a0) g.rotateZ(o.a0 * PI / 180); g.rotateY(PI / 2); if (o.bx) g.scale(o.bx, 1, 1); return this.add(g, M4().makeTranslation(x, y, z)); }
  /** Scheibe längs x */
  welle(r, w, x, y, z, seg = 14, r2 = r) { const g = new THREE.CylinderGeometry(r2, r, w, seg); g.rotateZ(-PI / 2); return this.add(g, M4().makeTranslation(x, y, z)); }
  /** Scheibe längs z */
  topf(r, r2, l, x, y, z, seg = 16, rx = 0) { const g = new THREE.CylinderGeometry(r2, r, l, seg); g.rotateX(PI / 2 + rx); return this.add(g, M4().makeTranslation(x, y, z)); }
  /** Haut über Ringe gleicher Punktzahl, beide Enden zu. Die Normalen zeigen immer nach außen, egal wie herum die Ringe laufen. */
  haut(R) {
    const n = R[0].length, v = [], ix = [], mitte = (r) => r.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0]); for (const r of R) for (const p of r) v.push(...p);
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); }
    const wand = ix.length, a = mitte(R[0]), z = mitte(R[R.length - 1]); // Enden mit eigenen Punkten, damit die Kante scharf bleibt
    for (const [r, m, um] of [[R[0], a, 1], [R[R.length - 1], z, 0]]) { const c = v.length / 3; v.push(...m); for (const p of r) v.push(...p); for (let j = 0; j < n; j++) um ? ix.push(c, c + 1 + (j + 1) % n, c + 1 + j) : ix.push(c, c + 1 + j, c + 1 + (j + 1) % n); }
    let vol = 0; for (let i = 0; i < ix.length; i += 3) { const [p, q, s] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3]; vol += v[p] * (v[q + 1] * v[s + 2] - v[q + 2] * v[s + 1]) + v[p + 1] * (v[q + 2] * v[s] - v[q] * v[s + 2]) + v[p + 2] * (v[q] * v[s + 1] - v[q + 1] * v[s]); }
    if (vol < 0) for (let i = 0; i < ix.length; i += 3) { const h = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = h; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return this.add(g);
  }
  geo() {
    const N = this.n, P = new Float32Array(N * 3), Q = new Float32Array(N * 3), C = new Float32Array(N * 3), T = new Float32Array(N * 4); let o = 0;
    for (const [p, n, r, g, b, t] of this.g) { P.set(p, o * 3); Q.set(n, o * 3); for (let i = 0; i < p.length / 3; i++) { C.set([r, g, b], (o + i) * 3); T.set(t, (o + i) * 4); } o += p.length / 3; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('teil', new THREE.BufferAttribute(T, 4)); g.computeBoundingSphere(); this.g = []; return g;
  }
  /** fertiges Mesh mit Schatten */
  mesh(m) { const x = new THREE.Mesh(this.geo(), m); x.castShadow = x.receiveShadow = true; return x; }
}
/** Superellipse quer (xy) bei z, von y0 bis y1, Halbbreite a */
export const quer = (z, y0, y1, a, e = 5, n = 22, cx = 0) => Array.from({ length: n }, (_, i) => { const t = (i + .5) / n * 2 * PI, c = Math.cos(t), s = Math.sin(t), k = 2 / e, b = (y1 - y0) / 2; return [cx + a * Math.sign(c) * Math.abs(c) ** k, (y0 + y1) / 2 + b * Math.sign(s) * Math.abs(s) ** k, z]; });
/** Superellipse waagerecht (xz) bei y, von z0 bis z1 */
export const flach = (y, z0, z1, a, e = 6, n = 22) => Array.from({ length: n }, (_, i) => { const t = (i + .5) / n * 2 * PI, c = Math.cos(t), s = Math.sin(t), k = 2 / e, b = (z1 - z0) / 2; return [a * Math.sign(s) * Math.abs(s) ** k, y, (z0 + z1) / 2 + b * Math.sign(c) * Math.abs(c) ** k]; });

/** Rauch, Staub, Konfetti, Spritzer: eine Punktwolke (ein Zeichenaufruf). teil({x,y,z,vx,vy,vz,farbe,r,T,a,g,wachs}) */
export class Wolke {
  constructor(g, n = 220) {
    this.n = n; this.i = 0; this.d = Array.from({ length: n }, () => ({ t: 0 })); this.f = new THREE.Color(); this.ctx = g.ctx; const q = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); this.c = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); q.setAttribute('lage', this.p); q.setAttribute('farbe', this.c); this.u = { h: { value: 700 }, hell: { value: 1 } };
    this.m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 lage, farbe; varying vec4 c; uniform float h; void main() { c = farbe; vec4 v = viewMatrix * vec4(lage.xyz, 1.); gl_Position = farbe.a < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v; gl_PointSize = min(260., lage.w * h * projectionMatrix[1][1] / max(.3, -v.z)); }',
      fragmentShader: 'varying vec4 c; uniform float hell; void main() { vec2 p = gl_PointCoord * 2. - 1.; float d = dot(p, p); if (d > 1.) discard; float w = c.a > 1. ? 1. : c.a * (1. - d) * (1.1 - d * .4); gl_FragColor = vec4(c.rgb * hell, w);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    this.o = new THREE.Points(q, this.m); this.o.frustumCulled = false; this.o.renderOrder = 6; g.ctx.scene.add(this.o); g.off.push(() => { this.o.removeFromParent(); q.dispose(); this.m.dispose(); });
  }
  teil(o) { const q = this.d[this.i], i = this.i; this.i = (i + 1) % this.n; Object.assign(q, { vx: 0, vy: 0, vz: 0, r: .2, T: .8, a: .5, g: 0, wachs: 1.4, zug: 2 }, o); q.t = q.T; this.f.set(o.farbe ?? '#cfcac0'); this.c.setXYZW(i, this.f.r, this.f.g, this.f.b, 0); }
  update(dt) {
    this.u.h.value = this.ctx.renderer.domElement.height * .5; this.u.hell.value = 1 - .75 * (this.ctx.sky?.night ?? 0);
    for (let i = 0; i < this.n; i++) { const q = this.d[i]; if (q.t <= 0) { this.c.setW(i, 0); continue; } q.t -= dt; const k = Math.max(0, q.t / q.T), f = Math.exp(-q.zug * dt); q.vx *= f; q.vz *= f; q.vy = q.vy * (q.g ? Math.exp(-q.zug * .3 * dt) : f) - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.boden != null && q.y < q.boden) { q.y = q.boden; q.vx = q.vz = q.vy = 0; } this.p.setXYZW(i, q.x, q.y, q.z, q.r * (1 + (1 - k) * q.wachs)); this.c.setW(i, q.a > 1 ? (k > .02 ? 1.5 : 0) : q.a * Math.min(1, k * 1.7)); }
    this.p.needsUpdate = this.c.needsUpdate = true;
  }
}
/** Schild: Leinwand mit Text -> Mesh. zeichne(ctx2d, w, h) */
export function schild(w, h, px, zeichne, o = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); const x = c.getContext('2d'); zeichne(x, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: .7, transparent: !!o.durch, alphaTest: o.durch ? .02 : 0, side: o.zwei ? THREE.DoubleSide : THREE.FrontSide, polygonOffset: !!o.durch, polygonOffsetFactor: -2 }); if (o.glut) { m.emissive.set('#ffffff'); m.emissiveMap = t; m.emissiveIntensity = o.glut; } const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.userData.weg = () => { t.dispose(); m.dispose(); q.geometry.dispose(); }; return q;
}
/** Text passend in einen Kasten schreiben */
export function text(x, s, cx, cy, breit, gross, farbe = '#222', o = {}) { let g = gross; const f = () => { x.font = `${o.stil ?? ''} ${o.dick ?? 800} ${g}px ${o.schrift ?? '"Avenir Next", "Segoe UI", system-ui, sans-serif'}`; }; f(); while (x.measureText(s).width > breit && g > 6) { g -= 1; f(); } x.fillStyle = farbe; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, cx, cy); }

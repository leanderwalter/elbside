// Baukasten für die Spiele stunt und seifenkiste: Geometrie sammeln, Schilder, Publikum, Staub/Feuer, Fetzen, Fahrtwind, große Schrift.
// Alles hängt an einem Kit und verschwindet mit dem Spiel (kit räumt Materialien und Texturen selbst auf).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, weich = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
const STOFF = { matt: { roughness: .85 }, lack: { roughness: .32, metalness: .12 }, metall: { roughness: .42, metalness: .75 }, glas: { roughness: .12, metalness: .3 }, licht: { roughness: .6, emissive: '#ffffff', emissiveIntensity: .55 } };

export class Kit {
  constructor(g) { this.g = g; this.weg = []; this.stoff = {}; g.off.push(() => { for (const x of this.weg) x.dispose?.(); this.weg = []; }); }
  merk(x) { this.weg.push(x); return x; }
  /** gemeinsames Material mit Eckenfarben */
  mat(k) { return this.stoff[k] ??= this.merk(new THREE.MeshStandardMaterial({ vertexColors: true, ...STOFF[k] })); }
  bau() { return new Bau(this); }
  /** Schild aus einer Leinwand. zeichne(ctx2d, w, h) oder Text */
  bild(w, h, zeichne) { const c = document.createElement('canvas'); c.width = w; c.height = h; zeichne(c.getContext('2d'), w, h); const t = this.merk(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  schild(text, { w = 4, h = 1, bg = '#f3ead6', fg = '#2b2a28', font = '700', px = 128, rand = null, doppelt = false, licht = 0 } = {}) {
    const zl = [].concat(text), H = px, W = Math.round(px * w / h), t = this.bild(W, H, (c) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); if (rand) { c.strokeStyle = rand; c.lineWidth = H * .06; c.strokeRect(H * .05, H * .05, W - H * .1, H - H * .1); } c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; zl.forEach((s, i) => { let f = H / zl.length * .74; do { c.font = `${font} ${f}px "Avenir Next", "Segoe UI", Helvetica, Arial, sans-serif`; f *= .94; } while (c.measureText(s).width > W * .9 && f > 6); c.fillText(s, W / 2, H * (i + .5) / zl.length + H * .02); }); });
    const m = this.merk(new THREE.MeshStandardMaterial({ map: t, roughness: .8, ...(licht ? { emissive: '#ffffff', emissiveMap: t, emissiveIntensity: licht } : {}) })), vorn = new THREE.PlaneGeometry(w, h), o = new THREE.Mesh(doppelt ? mergeGeometries([vorn, new THREE.PlaneGeometry(w, h).rotateY(Math.PI).translate(0, 0, -.012)]) : vorn, m); o.castShadow = doppelt; return o;
  }
}

/** Sammelt Grundkörper und gibt am Ende je Stoff ein einziges Netz zurück. Farben stecken in den Ecken. */
export class Bau {
  constructor(kit) { this.kit = kit; this.t = {}; this.basis = null; }
  geo(g, farbe, x = 0, y = 0, z = 0, o = {}) {
    if (!g.index) { const n = g.attributes.position.count, a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new THREE.BufferAttribute(a, 1)); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); if (!g.attributes.normal) g.computeVertexNormals();
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, o.ord ?? 'YXZ')), S.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1)); if (o.m) M.premultiply(o.m); if (this.basis) M.premultiply(this.basis); g.applyMatrix4(M);
    const n = g.attributes.position.count, c = new Float32Array(n * 3); C.set(farbe); const v = o.streu ? 1 - o.streu * ((this.z = (this.z ?? 7) * 16807 % 2147483647) / 2147483647) : 1; for (let i = 0; i < n; i++) { c[i * 3] = C.r * v; c[i * 3 + 1] = C.g * v; c[i * 3 + 2] = C.b * v; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); (this.t[o.stoff ?? 'matt'] ??= []).push(g); return this;
  }
  box(w, h, d, x, y, z, f, o) { return this.geo(new THREE.BoxGeometry(w, h, d), f, x, y, z, o); }
  /** Quader mit gebrochenen Kanten */
  rund(w, h, d, r, x, y, z, f, o) { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b - r); s.lineTo(a, -b - r); s.quadraticCurveTo(a + r, -b - r, a + r, -b); s.lineTo(a + r, b); s.quadraticCurveTo(a + r, b + r, a, b + r); s.lineTo(-a, b + r); s.quadraticCurveTo(-a - r, b + r, -a - r, b); s.lineTo(-a - r, -b); s.quadraticCurveTo(-a - r, -b - r, -a, -b - r); const e = r * .6, g = new THREE.ExtrudeGeometry(s, { depth: d - e * 2, bevelEnabled: true, bevelThickness: e, bevelSize: e * .6, bevelOffset: -e * .6, bevelSegments: 2, curveSegments: 3 }); g.translate(0, 0, -d / 2 + e); return this.geo(g, f, x, y, z, o); }
  /** Seitenriss (x = Länge, y = Höhe) auf Breite w gezogen; Länge läuft entlang z */
  riss(pts, w, r, x, y, z, f, o) { const s = new THREE.Shape(); pts.forEach((p, i) => i ? (p.length > 2 ? s.quadraticCurveTo(p[2], p[3], p[0], p[1]) : s.lineTo(p[0], p[1])) : s.moveTo(p[0], p[1])); const g = new THREE.ExtrudeGeometry(s, { depth: w - r * 2, bevelEnabled: r > 0, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -w / 2 + r); g.rotateY(Math.PI / 2); return this.geo(g, f, x, y, z, o); }
  zyl(r1, r2, h, n, x, y, z, f, o) { return this.geo(new THREE.CylinderGeometry(r1, r2, h, n, 1, o?.offen), f, x, y, z, o); }
  kugel(r, x, y, z, f, o) { return this.geo(new THREE.SphereGeometry(r, o?.n ?? 12, o?.n2 ?? 8), f, x, y, z, o); }
  ring(R, r, x, y, z, f, o) { return this.geo(new THREE.TorusGeometry(R, r, 6, o?.n ?? 16, o?.bogen ?? Math.PI * 2), f, x, y, z, o); }
  /** Stab zwischen zwei Punkten */
  stab(a, b, r, f, o) { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), l = D.length(), g = o?.eckig ? new THREE.BoxGeometry(r * 2, l, r * 2) : new THREE.CylinderGeometry(r, r, l, o?.n ?? 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize())); g.translate(...A.addScaledVector(D, l / 2).toArray()); return this.geo(g, f, 0, 0, 0, o); }
  /** freie Dreiecke [x,y,z, ...] */
  drei(v, f, o) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return this.geo(g, f, 0, 0, 0, o); }
  /** Wimpelkette zwischen zwei Punkten */
  wimpel(a, b, n, farben, tief = .5, gross = .34) { const v = [[], [], [], [], []], at = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(Math.PI * t) * tief, lerp(a[2], b[2], t)]; for (let i = 0; i < n; i++) { const p = at((i + .15) / n), q = at((i + .85) / n), m = at((i + .5) / n); m[1] -= gross * 1.5; const k = i % farben.length; v[k].push(...p, ...q, ...m, ...q, ...p, ...m); } farben.forEach((f, i) => v[i].length && this.drei(v[i], f)); const L = []; for (let i = 0; i < 8; i++) this.stab(at(i / 8), at((i + 1) / 8), .012, '#e8e2d4', { n: 3 }); return this; }
  /** -> Gruppe mit einem Netz je Stoff */
  fertig({ schatten = true, empfang = true } = {}) { const g = new THREE.Group(); for (const [k, l] of Object.entries(this.t)) { const m = new THREE.Mesh(mergeGeometries(l), this.kit.mat(k)); for (const x of l) x.dispose(); m.castShadow = schatten; m.receiveShadow = empfang; g.add(m); } this.t = {}; return g; }
  /** -> eine einzige Geometrie (für InstancedMesh) */
  geometrie() { const l = Object.values(this.t).flat(), g = mergeGeometries(l); for (const x of l) x.dispose(); this.t = {}; return g; }
}

/** Weiche Teilchen: Staub, Rauch, Feuer, Schaum. Ein Zeichenaufruf. */
export class Wolken {
  constructor(kit, n = 700, leuchtend = false) {
    this.n = n; this.i = 0; this.a = new Float32Array(n * 16); this.leb = 0; const g = this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.gr = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('farbe', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('gross', new THREE.BufferAttribute(this.gr, 1).setUsage(THREE.DynamicDrawUsage)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.mat = kit.merk(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: leuchtend ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { hoehe: { value: 720 } },
      vertexShader: 'attribute vec4 farbe; attribute float gross; varying vec4 vF; varying float vN; uniform float hoehe; void main(){ vF = farbe; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; vN = clamp(-m.z * .35, 0., 1.); gl_PointSize = min(420., gross * projectionMatrix[1][1] * hoehe * .5 / max(.1, -m.z)); }',
      fragmentShader: ['varying vec4 vF; varying float vN; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1. || vF.a < .003) discard; float a = 1. - r; a *= a;', `gl_FragColor = vec4(vF.rgb${leuchtend ? '' : ' * (1. - .2 * p.y)'}, vF.a * a * vN);`, '#include <tonemapping_fragment>', '#include <colorspace_fragment>', '}'].join('\n') }));
    this.punkte = new THREE.Points(g, this.mat); this.punkte.frustumCulled = false; this.punkte.renderOrder = leuchtend ? 6 : 5; kit.g.add(this.punkte); this.r = kit.g.ctx.renderer;
  }
  /** o: {gross, wachs, leben, farbe, alpha, schwer, brems} */
  neu(x, y, z, vx, vy, vz, o = {}) { const k = this.i * 16, a = this.a; this.i = (this.i + 1) % this.n; C.set(o.farbe ?? '#cfc2a4'); a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = vx; a[k + 4] = vy; a[k + 5] = vz; a[k + 6] = 0; a[k + 7] = o.leben ?? 1; a[k + 8] = o.gross ?? .6; a[k + 9] = o.wachs ?? 1.4; a[k + 10] = C.r; a[k + 11] = C.g; a[k + 12] = C.b; a[k + 13] = o.alpha ?? .5; a[k + 14] = o.schwer ?? 0; a[k + 15] = o.brems ?? 1.4; }
  puff(n, x, y, z, streu, o = {}) { for (let i = 0; i < n; i++) { const w = Math.random() * 6.283, s = streu * (.35 + Math.random() * .65); this.neu(x + Math.cos(w) * s * .15, y + Math.random() * .3, z + Math.sin(w) * s * .15, Math.cos(w) * s + (o.vx ?? 0), (o.vy ?? s * .5) * (.4 + Math.random()), Math.sin(w) * s + (o.vz ?? 0), { ...o, gross: (o.gross ?? .8) * (.6 + Math.random() * .8), leben: (o.leben ?? 1.1) * (.6 + Math.random() * .7) }); } }
  update(dt) { const { a, pos, col, gr, n } = this; let v = 0; for (let i = 0; i < n; i++) { const k = i * 16; if (a[k + 7] <= 0) { gr[i] = 0; col[i * 4 + 3] = 0; continue; } a[k + 6] += dt; const t = a[k + 6] / a[k + 7]; if (t >= 1) { a[k + 7] = 0; gr[i] = 0; col[i * 4 + 3] = 0; continue; } v++; const b = Math.exp(-a[k + 15] * dt); a[k + 3] *= b; a[k + 4] = a[k + 4] * b - a[k + 14] * dt; a[k + 5] *= b; for (let j = 0; j < 3; j++) pos[i * 3 + j] = a[k + j] += a[k + 3 + j] * dt; gr[i] = a[k + 8] * (1 + a[k + 9] * Math.sqrt(t)); col[i * 4] = a[k + 10]; col[i * 4 + 1] = a[k + 11]; col[i * 4 + 2] = a[k + 12]; col[i * 4 + 3] = a[k + 13] * (1 - t) * Math.min(1, t * 9 + .25); }
    this.punkte.visible = v > 0; if (v) { for (const q of ['position', 'farbe', 'gross']) this.geo.attributes[q].needsUpdate = true; } this.mat.uniforms.hoehe.value = this.r.domElement.height; }
}

/** Feste Schnipsel mit Schwerkraft: Stroh, Federn, Konfetti, Splitter. */
export class Fetzen {
  constructor(kit, n = 260, boden = () => 0) { this.n = n; this.i = 0; this.boden = boden; const m = kit.merk(new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide })); this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, n); this.m.frustumCulled = false; this.m.castShadow = false; this.d = Array.from({ length: n }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: new THREE.Vector3() })); M.makeScale(0, 0, 0); for (let i = 0; i < n; i++) { this.m.setMatrixAt(i, M); this.m.setColorAt(i, C.set('#fff')); } kit.g.add(this.m); this.m.visible = false; }
  neu(x, y, z, vx, vy, vz, { groesse = [.25, .03, .04], farbe = '#e2c25e', leben = 2.4, luft = 1.2, schwer = 9 } = {}) { const d = this.d[this.i]; d.p.set(x, y, z); d.v.set(vx, vy, vz); d.q.random(); d.w.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(18); const k = .6 + Math.random() * .8; d.s.set(groesse[0] * k, groesse[1] * k, groesse[2] * k); d.l = leben * (.7 + Math.random() * .6); d.luft = luft; d.g = schwer; this.m.setColorAt(this.i, C.set(farbe)); this.m.instanceColor.needsUpdate = true; this.i = (this.i + 1) % this.n; }
  wurf(n, x, y, z, kraft, o = {}) { const f = [].concat(o.farbe ?? '#e2c25e'); for (let i = 0; i < n; i++) { const w = Math.random() * 6.283, s = kraft * (.3 + Math.random() * .7); this.neu(x, y + Math.random() * .3, z, Math.cos(w) * s + (o.vx ?? 0), kraft * (.4 + Math.random() * .9), Math.sin(w) * s + (o.vz ?? 0), { ...o, farbe: f[i % f.length] }); } }
  update(dt) { let v = 0; for (let i = 0; i < this.n; i++) { const d = this.d[i]; if (d.l <= 0) continue; d.l -= dt; v++; const b = Math.exp(-d.luft * dt); d.v.multiplyScalar(b); d.v.y -= d.g * dt; d.p.addScaledVector(d.v, dt); const h = this.boden(d.p.x, d.p.z) + .03; if (d.p.y < h) { d.p.y = h; d.v.set(d.v.x * .4, 0, d.v.z * .4); d.w.multiplyScalar(.5); } const l = d.w.length(); if (l > .01) d.q.premultiply(Q.setFromAxisAngle(P.copy(d.w).divideScalar(l), l * dt)); const k = Math.min(1, d.l * 2); M.compose(d.p, d.q, S.copy(d.s).multiplyScalar(k)); if (d.l <= 0) M.makeScale(0, 0, 0); this.m.setMatrixAt(i, M); } this.m.visible = v > 0; if (v) this.m.instanceMatrix.needsUpdate = true; }
}

/** Zuschauer: drei Zeichenaufrufe für beliebig viele. plaetze: [x, y, z, heading]; update(dt, jubel 0..1) */
export class Publikum {
  constructor(kit, plaetze, { hell = 1 } = {}) {
    const n = this.n = plaetze.length, b = kit.bau(), FARB = ['#b8413a', '#e4b441', '#3f6d8f', '#5f8a55', '#e9e2d2', '#7a5a8c', '#d97f42', '#4a4f57', '#93b7c4', '#c98f9a'], HAAR = ['#ffffff', '#f3ddc4', '#d9b48f', '#fff4e4', '#e8c8a8'];
    b.zyl(.17, .21, .58, 7, 0, 1.08, 0, '#ffffff', { sz: .72 }); b.kugel(.2, 0, 1.36, 0, '#ffffff', { sy: .5, sz: .7, n: 8, n2: 5 }); const rumpf = b.geometrie();
    b.box(.15, .84, .19, -.1, .42, 0, '#3c4250'); b.box(.15, .84, .19, .1, .42, 0, '#3c4250'); b.box(.16, .08, .28, -.1, .04, -.04, '#2a2522'); b.box(.16, .08, .28, .1, .04, -.04, '#2a2522'); b.kugel(.125, 0, 1.58, 0, '#dba884', { sy: 1.15, n: 9, n2: 7 }); b.kugel(.138, 0, 1.63, .025, '#5a4030', { sy: .95, n: 8, n2: 6 }); b.zyl(.05, .06, .12, 6, 0, 1.43, 0, '#d09c78'); const rest = b.geometrie();
    for (const s of [-1, 1]) { b.zyl(.05, .042, .56, 6, s * .25, -.27, 0, '#ffffff', { rz: s * .1 }); b.kugel(.055, s * .28, -.58, 0, '#e8c4a4', { n: 6, n2: 5 }); } const arme = b.geometrie(); const mt = kit.mat('matt');
    this.r = new THREE.InstancedMesh(rumpf, mt, n); this.k = new THREE.InstancedMesh(rest, mt, n); this.a = new THREE.InstancedMesh(arme, mt, n); this.p = plaetze.map((p, i) => { const z = (i * 7919 % 97) / 97, h = (.9 + (i * 31 % 23) / 23 * .2) * hell; for (const [m, f] of [[this.r, FARB], [this.a, FARB], [this.k, HAAR]]) m.setColorAt(i, C.set(f[(i * 13 + (i >> 2)) % f.length])); return { x: p[0], y: p[1], z: p[2], h: p[3] + (z - .5) * .5, f: z * 6.28, t: 4.4 + z * 2, s: h, e: .4 + ((i * 53) % 41) / 41 * .6 }; });
    for (const m of [this.r, this.k, this.a]) { m.castShadow = m !== this.a; m.receiveShadow = false; m.frustumCulled = false; kit.g.add(m); } this.zeit = 0; this.j = 0; this.update(0, 0);
  }
  update(dt, jubel = 0) { this.zeit += dt; this.j = damp(this.j, jubel, jubel > this.j ? 8 : 1.6, dt); if (dt && this.j < .02 && (this.takt = (this.takt ?? 0) + 1) % 4) return; const T = this.zeit; for (let i = 0; i < this.n; i++) { const p = this.p[i], j = this.j * p.e, s = Math.sin(T * p.t + p.f), hop = Math.max(0, s) * .34 * j * (p.f > 2 ? 1 : .3); M.compose(P.set(p.x, p.y + hop, p.z), Q.setFromEuler(E.set(0, p.h + Math.sin(T * .7 + p.f) * .12, s * .03 * (1 + j), 'YXZ')), S.setScalar(p.s)); this.r.setMatrixAt(i, M); this.k.setMatrixAt(i, M); M2.makeRotationX(.12 + (2.6 + s * .4) * clamp(j * 1.6) + Math.sin(T * 1.3 + p.f) * .06); M2.setPosition(0, 1.32, 0); this.a.setMatrixAt(i, M.multiply(M2)); } for (const m of [this.r, this.k, this.a]) m.instanceMatrix.needsUpdate = true; }
}

/** Weiße Fahrtwindstriche rund um die Kamera */
export class Fahrtwind {
  constructor(kit, n = 46) { this.n = n; this.v = new Float32Array(n * 6); this.d = Array.from({ length: n }, () => ({ w: Math.random() * 6.28, r: 2.6 + Math.random() * 3.6, z: -Math.random() * 34, l: 1 + Math.random() * 2 })); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.v, 3).setUsage(THREE.DynamicDrawUsage)); this.m = kit.merk(new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false })); this.o = new THREE.LineSegments(g, this.m); this.o.frustumCulled = false; this.cam = kit.g.ctx.camera; kit.g.add(this.o); }
  update(dt, k, tempo) { this.m.opacity = damp(this.m.opacity, k * .42, 6, dt); this.o.visible = this.m.opacity > .01; if (!this.o.visible) return; this.o.position.copy(this.cam.position); this.o.quaternion.copy(this.cam.quaternion); for (let i = 0; i < this.n; i++) { const d = this.d[i]; d.z += tempo * dt; if (d.z > -1) { d.z = -30 - Math.random() * 8; d.w = Math.random() * 6.28; } const x = Math.cos(d.w) * d.r * 1.5, y = Math.sin(d.w) * d.r, l = d.l * (.5 + k * 1.6), j = i * 6; this.v[j] = this.v[j + 3] = x; this.v[j + 1] = this.v[j + 4] = y; this.v[j + 2] = d.z; this.v[j + 5] = d.z - l; } this.o.geometry.attributes.position.needsUpdate = true; }
}

/** Schrift über dem Bild: ruf (groß, springt), klein (steigt auf) */
export class Schrift {
  constructor(g) { this.g = g; this.el = g.html('', 'font-family:var(--schrift-plakat,"Avenir Next Condensed","Arial Narrow",system-ui,sans-serif);color:#fff;overflow:hidden;font-stretch:condensed;z-index:4;'); this.spur = 0; }
  ruf(text, unter = '', { farbe = '#fff', ms = 1300, oben = 24 } = {}) { this.letzter?.remove(); const d = this.letzter = document.createElement('div'); d.style.cssText = `position:absolute;left:0;right:0;top:${oben}%;text-align:center;font-weight:800;line-height:1;text-transform:uppercase;letter-spacing:.01em;text-shadow:0 2px 0 #0005,0 4px 26px #0009;color:${farbe}`; d.innerHTML = `<div style="font-size:clamp(32px,6vw,78px)">${text}</div>${unter ? `<div style="font-size:clamp(15px,1.9vw,24px);font-weight:600;margin-top:.35em;color:#fff">${unter}</div>` : ''}`; this.el.append(d); d.animate([{ transform: 'scale(.55)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: .11 }, { transform: 'scale(1)', opacity: 1, offset: .2 }, { transform: 'scale(1)', opacity: 1, offset: .8 }, { transform: 'scale(1.05)', opacity: 0 }], { duration: ms, easing: 'ease-out' }).onfinish = () => d.remove(); }
  klein(text, { farbe = '#ffe08a', ms = 1200 } = {}) { this.kleine ??= []; while (this.kleine.length > 1) this.kleine.shift().remove(); const d = document.createElement('div'), y = 37 + (this.spur++ % 2) * 6; this.kleine.push(d); d.style.cssText = `position:absolute;left:60%;right:1%;top:${y}%;text-align:left;font-weight:800;font-size:clamp(17px,2.1vw,29px);text-shadow:0 1px 0 #0006,0 2px 14px #000a;color:${farbe}`; d.textContent = text; this.el.append(d); d.animate([{ transform: 'translateY(26px) scale(.8)', opacity: 0 }, { transform: 'translateY(0) scale(1.06)', opacity: 1, offset: .16 }, { transform: 'translateY(-8px) scale(1)', opacity: 1, offset: .72 }, { transform: 'translateY(-34px)', opacity: 0 }], { duration: ms, easing: 'ease-out' }).onfinish = () => { d.remove(); this.kleine = this.kleine.filter((q) => q !== d); }; }
}

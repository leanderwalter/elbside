// Zeichnet für blut.js: Flecken (ein Zeichenaufruf für alle), Tropfen samt Stümpfen (einer für alle) und abgegangene Körperteile (je Stück einer, höchstens TEILE).
// Alles liegt fest bereit und ist unsichtbar, solange nichts los ist.
import * as THREE from 'three';
const { PI, sin, cos, min, max, hypot, abs, random } = Math, TAU = PI * 2, V = THREE.Vector3, VORN = new V(0, 0, 1);
export const NF = 260, NT = 190, TEILE = 8;
export const rr = (a, b) => a + random() * (b - a);
/** Felder im Bild: 0 bis 3 Spritzer, 4 und 5 Lache, 6 Reifenspur, 7 Schliere */
const blatt = () => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); let k = 77; const r = () => (k = (k * 16807) % 2147483647) / 2147483647;
  const feld = (i, f) => { g.save(); g.translate(i % 4 * 256 + 128, (i >> 2) * 256 + 128); g.beginPath(); g.rect(-126, -126, 252, 252); g.clip(); f(); g.restore(); };
  const form = (R, zacken, farbe) => { const n = 40, q = Array.from({ length: n }, () => 1 - r() * zacken); g.fillStyle = farbe; g.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * TAU, b = (i + .5) / n * TAU, u = R * q[i % n], v = R * (q[i % n] + q[(i + 1) % n]) / 2; if (i) g.quadraticCurveTo(cos(a) * u, sin(a) * u, cos(b) * v, sin(b) * v); else g.moveTo(cos(b) * v, sin(b) * v); } g.fill(); };
  const punkt = (x, y, q, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }, RAND = '#4c0305', ROT = '#800709', HELL = '#a51114';
  for (const i of [0, 1, 2, 3]) feld(i, () => { const R = 44 + i * 5, n = 9 + i * 3, S = []; for (let j = 0; j < n; j++) { const a = (j + r() * .8) / n * TAU, l = R + 8 + r() * (100 - R), b = 4 + r() * 8; S.push([a, l, b]); }
    for (const [d, f] of [[3, RAND], [0, ROT]]) { form(R + d, .3, f); k = 77 + i; for (const [a, l, b] of S) { g.fillStyle = f; g.beginPath(); g.moveTo(cos(a - .16) * R * .7, sin(a - .16) * R * .7); g.lineTo(cos(a) * l, sin(a) * l); g.lineTo(cos(a + .16) * R * .7, sin(a + .16) * R * .7); g.fill(); punkt(cos(a) * l, sin(a) * l, b * .8 + d * .7, f); } } form(R * .5, .4, HELL); });
  for (const i of [4, 5]) feld(i, () => { k = 300 + i * 7; form(117, .2, RAND); k = 300 + i * 7; form(110, .2, ROT); for (let j = 0; j < 5; j++) { g.save(); g.translate((r() - .5) * 90, (r() - .5) * 90); g.globalAlpha = .55; form(14 + r() * 20, .25, HELL); g.restore(); } });
  feld(6, () => { for (let y = -124; y < 124; y += 11) for (const x of [-74, -26, 26, 74]) { if (r() < .12) continue; g.fillStyle = r() < .3 ? RAND : ROT; g.globalAlpha = .6 + r() * .4; g.save(); g.translate(x, y); g.transform(1, x < 0 ? .3 : -.3, 0, 1, 0, 0); g.fillRect(-21, -1, 42, 9); g.restore(); } g.globalAlpha = .45; g.fillStyle = ROT; g.fillRect(-92, -128, 184, 256); });
  feld(7, () => { for (let j = 0; j < 26; j++) { const x = (r() - .5) * 130, l = 60 + r() * 64, b = 5 + r() * 15; g.fillStyle = r() < .35 ? RAND : ROT; g.globalAlpha = .5 + r() * .5; g.beginPath(); g.ellipse(x, (r() - .5) * 40, b, l, 0, 0, 7); g.fill(); } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
function fleckStoff() {
  const bild = { value: blatt() }, m = new THREE.MeshStandardMaterial({ roughness: .72, metalness: 0, envMapIntensity: .45, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -10 }); m.name = 'blut:flecken'; m.defines = { ...m.defines, BEWEGT: '', TROCKEN: '' }; // BEWEGT, TROCKEN: kein Schnee darauf (gfx/welt.js)
  m.onBeforeCompile = (s) => {
    s.uniforms.bild = bild; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 iD; varying vec3 vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = vec3( ( mod( iD.x, 4. ) + position.x * .97 + .5 ) * .25, 1. - ( floor( iD.x / 4. ) + .5 - position.y * .97 ) * .5, iD.y );')
      .replace('#include <project_vertex>', '#include <project_vertex>\nfloat weg = length( mvPosition.xyz ); mvPosition.xyz *= 1. - iD.z * clamp( weg * .12, .4, 2. ) / max( weg, .5 ); gl_Position = projectionMatrix * mvPosition;'); // Vorzug zum Auge wie bei den Einschusslöchern
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D bild; varying vec3 vU;').replace('#include <map_fragment>', 'vec4 tb = texture2D( bild, vU.xy ); diffuseColor = vec4( tb.rgb, tb.a * vU.z ); if ( diffuseColor.a < .01 ) discard;');
  }; m.customProgramCacheKey = () => 'blut:flecken'; return m;
}
const _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _a = new V(), _b = new V(), _c = new V(), _s = new V(), NULL = new THREE.Matrix4().makeScale(0, 0, 0);
const menge = (w, name, g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.name = name; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; o.raycast = () => {}; o.visible = false; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) o.setMatrixAt(i, NULL); w.add(o); return o; };

/** Flecken: Ring aus NF Stück. t < 0 = frei */
export class Flecken {
  constructor(w) {
    const g = new THREE.PlaneGeometry(1, 1); this.iD = new THREE.InstancedBufferAttribute(new Float32Array(NF * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iD', this.iD); this.netz = menge(w, 'blut:flecken', g, fleckStoff(), NF); this.netz.renderOrder = 2;
    this.l = Array.from({ length: NF }, () => ({ t: -1, m: new THREE.Matrix4(), p: new V(), an: null, bleibt: null })); this.i = 0; this.lebt = false;
  }
  /** { x, y, z, nx?, ny?, nz? (Normale), feld, g (Breite), l? (Länge), dreh?, a?, dauer?, wuchs? (s bis zur vollen Größe), an? (Object3D: fährt mit), bleibt? () => bool: altert so lange nicht } */
  neu(o) {
    let i = this.i; for (let k = 0; k < NF && this.l[i].t >= 0 && this.l[i].bleibt; k++) i = (i + 1) % NF; this.i = (i + 1) % NF; const f = this.l[i], n = _a.set(o.nx ?? 0, o.ny ?? 1, o.nz ?? 0).normalize();
    Object.assign(f, { t: 0, w: 0, feld: o.feld, a: o.a ?? 1, dauer: o.dauer ?? 55, wuchs: o.wuchs ?? 0, an: o.an ?? null, bleibt: o.bleibt ?? null, g: o.g, x: o.x, y: o.y, z: o.z, alt: -1 }); _q.setFromUnitVectors(VORN, n);
    if (o.richtung) { const d = _b.copy(o.richtung).addScaledVector(n, -n.dot(o.richtung)).normalize(); _c.crossVectors(d, n); _m.makeBasis(_c, d, n); _q.setFromRotationMatrix(_m); } else _q.multiply(_r.setFromAxisAngle(VORN, o.dreh ?? random() * TAU));
    f.m.compose(f.p.set(o.x, o.y, o.z).addScaledVector(n, .004 + (i % 14) * .0006), _q, _s.set(o.g, o.l ?? o.g, 1)); if (f.an) { f.an.updateWorldMatrix(true, false); f.m.premultiply(_n.copy(f.an.matrixWorld).invert()); }
    this.iD.setXYZ(i, f.feld, 0, f.an ? .012 : n.y > .6 ? .13 : .02); this._setze(f, i); this.netz.count = max(this.netz.count, i + 1); this.netz.visible = this.lebt = true; return f;
  }
  _setze(f, i) {
    const w = f.wuchs ? min(1, .12 + .88 * (1 - (1 - min(1, f.w / f.wuchs)) ** 2)) : min(1, .4 + f.w * 6), rest = f.dauer - f.t, a = f.a * min(1, max(0, rest / 9)); if (f.an) { let v = f.an.visible; for (let q = f.an.parent; q && v; q = q.parent) v = q.visible; if (v) _n.multiplyMatrices(f.an.matrixWorld, f.m); else _n.copy(NULL); } else _n.copy(f.m);
    if (w < 1) _n.scale(_s.set(w, w, 1)); this.netz.setMatrixAt(i, _n); this.iD.setY(i, a); this.netz.instanceMatrix.needsUpdate = this.iD.needsUpdate = true; f.alt = w * 100 + a;
  }
  late(dt) {
    if (!this.lebt) return; let hoch = 0; for (let i = 0; i < this.netz.count; i++) { const f = this.l[i]; if (f.t < 0) continue; if (f.bleibt && !f.bleibt()) f.bleibt = null; f.w += dt; if (!f.bleibt) f.t += dt;
      if (f.t >= f.dauer || f.an && !f.an.parent) { f.t = -1; f.an = f.bleibt = null; this.netz.setMatrixAt(i, NULL); this.netz.instanceMatrix.needsUpdate = true; continue; } hoch = i + 1; if (f.an) f.an.updateWorldMatrix(true, false); if (f.an || f.w < (f.wuchs || .2) + dt * 2 || f.dauer - f.t < 9 + dt * 2) this._setze(f, i); }
    this.netz.count = hoch; this.lebt = this.netz.visible = hoch > 0;
  }
  leeren() { for (const f of this.l) { f.t = -1; f.an = f.bleibt = null; } this.netz.count = 0; this.netz.visible = this.lebt = false; this.i = 0; }
}

/** Tropfen, dazu rote Stümpfe, die an etwas hängen */
export class Tropfen {
  constructor(w) { const m = new THREE.MeshStandardMaterial({ color: '#8a0a0d', roughness: .42, metalness: 0 }); m.name = 'blut:tropfen'; m.defines = { ...m.defines, BEWEGT: '', TROCKEN: '' }; this.netz = menge(w, 'blut:tropfen', new THREE.IcosahedronGeometry(1, 1), m, NT + 24); this.l = Array.from({ length: NT }, () => ({ t: 0 })); this.i = 0; this.n = 0; this.stumpf = []; }
  neu(x, y, z, vx, vy, vz, r, boden) { const p = this.l[this.i]; this.i = (this.i + 1) % NT; Object.assign(p, { x, y, z, vx, vy, vz, r, boden, t: 2.4 }); this.n = 1; }
  /** landet(p): Tropfen p hat den Boden erreicht */
  update(dt, landet) { if (!this.n) return; let n = 0; for (const p of this.l) { if (p.t <= 0) continue; p.t -= dt; p.vy -= 11 * dt; const k = 1 - .5 * dt; p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.boden && p.vy < 0) { p.t = 0; landet(p); } else if (p.t > 0) n++; } this.n = n; }
  /** auge: Dicht vor der Kamera werden Tropfen winzig, sonst hängt ein roter Ballon im Bild */
  late(auge) {
    const S = this.stumpf; if (!this.n && !S.length) { if (this.netz.visible) { this.netz.visible = false; this.netz.count = 0; } return; } let k = 0;
    if (this.n) for (const p of this.l) { if (p.t <= 0) continue; const v = hypot(p.vx, p.vy, p.vz); _b.set(p.vx, p.vy, p.vz); if (v > .1) _q.setFromUnitVectors(VORN, _b.divideScalar(v)); const l = min(3.4, 1 + v * .22), r = p.r * max(.05, min(1, (hypot(p.x - auge.x, p.y - auge.y, p.z - auge.z) - .5) / 4)); this.netz.setMatrixAt(k++, _m.compose(_a.set(p.x, p.y, p.z), _q, _s.set(r, r, r * l))); }
    for (const s of S) if (k < NT + 24 && s.wo(_a)) this.netz.setMatrixAt(k++, _m.compose(_a, _q.identity(), _s.set(s.r, s.r * .8, s.r))); this.netz.count = k; this.netz.visible = k > 0; this.netz.instanceMatrix.needsUpdate = true;
  }
  leeren() { for (const p of this.l) p.t = 0; this.n = 0; this.stumpf.length = 0; }
}

/** Knochen je Körperteil (people-rig.js): g = Gelenk, an dem es abgeht, k = alles daran; ab = Mitte des losen Stücks unter dem Gelenk, halb = halbe Länge, dick = Halbmesser */
export const GLIED = { kopf: { g: 4, k: [4, 21, 22, 23, 24, 25, 26, 27, 28], ab: .12, halb: .02, dick: .115, stumpf: .062 }, armR: { g: 5, k: [5, 6, 7, 8, 9], ab: -.27, halb: .27, dick: .052, stumpf: .062 }, armL: { g: 10, k: [10, 11, 12, 13, 14], ab: -.27, halb: .27, dick: .052, stumpf: .062 }, beinR: { g: 15, k: [15, 16, 17, 30], ab: -.42, halb: .4, dick: .07, stumpf: .085 }, beinL: { g: 18, k: [18, 19, 20, 31], ab: -.42, halb: .4, dick: .07, stumpf: .085 } };
const EPS = 1e-3; // nicht ganz null: Die Normalen bleiben so rechenbar
/** zieht die Knochen k auf das Gelenk g zusammen: Der Körperteil ist weg, das Gelenk schließt sich von selbst */
export function stauche(M, bd, { g, k }) {
  const j = g * 16, x = bd[g * 3], y = bd[g * 3 + 1], z = bd[g * 3 + 2], X = M[j] * x + M[j + 4] * y + M[j + 8] * z + M[j + 12], Y = M[j + 1] * x + M[j + 5] * y + M[j + 9] * z + M[j + 13], Z = M[j + 2] * x + M[j + 6] * y + M[j + 10] * z + M[j + 14];
  for (const b of k) { const o = b * 16; for (let i = 0; i < 11; i++) M[o + i] *= EPS; M[o + 12] = X + EPS * (M[o + 12] - X); M[o + 13] = Y + EPS * (M[o + 13] - Y); M[o + 14] = Z + EPS * (M[o + 14] - Z); }
}
/** Gelenk g der Figur in der Welt */
export function gelenk(fig, g, out) { const M = fig.bones, bd = fig.body.bind, j = g * 16, x = bd[g * 3], y = bd[g * 3 + 1], z = bd[g * 3 + 2]; out.set(M[j] * x + M[j + 4] * y + M[j + 8] * z + M[j + 12], M[j + 1] * x + M[j + 5] * y + M[j + 9] * z + M[j + 13], M[j + 2] * x + M[j + 6] * y + M[j + 10] * z + M[j + 14]); fig.in.updateWorldMatrix(true, false); return out.applyMatrix4(fig.in.matrixWorld); }

/** Loses Körperteil: dieselbe Form wie an der Figur (also passende Kleidung, Haut, Haare und Mütze), nur ist alles andere daran zusammengezogen */
export class Teil {
  constructor(w, mat) {
    const NB = 32; this.w = w; this.g = new THREE.Group(); this.g.name = 'blut:teil'; this.g.visible = false; this.bones = new Float32Array(NB * 16); this.tex = new THREE.DataTexture(this.bones, NB * 4, 1, THREE.RGBAFormat, THREE.FloatType);
    this.mat = mat; this.mesh = null; this.ent = null; this.v = new V(); this.d = new V(); this.t = -1; w.add(this.g);
  }
  /** muss vor stauche() laufen, solange der Körperteil an der Figur noch da ist */
  ab(fig, was) {
    const G = this.G = GLIED[was], M = this.bones, bd = fig.body.bind, bx = bd[G.g * 3], by = bd[G.g * 3 + 1], bz = bd[G.g * 3 + 2]; this.weg();
    if (!this.mesh) { const s = this.skelett = { boneTexture: this.tex, boneMatrices: this.bones, bones: [], frame: -1, update() {}, computeBoneTexture() { return this; }, calculateInverses() {}, pose() {}, dispose() {} }, m = this.mesh = new THREE.SkinnedMesh(fig.mesh.geometry, this.mat); m.bindMode = THREE.DetachedBindMode; m.skeleton = s; m.boundingSphere = new THREE.Sphere(new V(0, .95, 0), 1.3); m.boundingBox = new THREE.Box3(new V(-1, -.3, -1), new V(1, 2.2, 1)); m.raycast = () => {}; m.castShadow = m.receiveShadow = true; this.g.add(m); }
    this.ent = fig.ent; this.ent.n++; this.mesh.geometry = fig.mesh.geometry; this.mesh.material = fig.mesh.material; _n.fromArray(fig.bones, G.g * 16).invert(); const drin = new Set(G.k);
    for (let b = 0; b < 32; b++) { const o = b * 16; if (drin.has(b)) _m.fromArray(fig.bones, o).premultiply(_n).toArray(M, o); else { for (let i = 0; i < 16; i++) M[o + i] = i % 5 ? 0 : EPS; M[o + 12] = bx * (1 - EPS); M[o + 13] = by * (1 - EPS); M[o + 14] = bz * (1 - EPS); M[o + 15] = 1; } } this.tex.needsUpdate = true;
    const k = this.k = fig.scale; this.halb = G.halb * k; this.dick = G.dick * k; this.mesh.scale.setScalar(k); this.mesh.position.set(-bx, -(by + G.ab), -bz).multiplyScalar(k);
    // Lage in der Welt: wie eben noch am Körper
    fig.in.updateWorldMatrix(true, false); _m.fromArray(fig.bones, G.g * 16).premultiply(fig.in.matrixWorld); this.g.position.set(bx, by + G.ab, bz).applyMatrix4(_m); _m.decompose(_a, this.g.quaternion, _s); this.g.visible = true; this.t = 0; this.ruht = false; this.auf = 0; this.tropf = 0; this.kopf = was === 'kopf';
  }
  /** Mitte des Stumpfs am losen Stück */
  stumpf(out) { if (this.t < 0) return false; return out.set(0, -this.G.ab * this.k, 0).applyQuaternion(this.g.quaternion).add(this.g.position); }
  /** welt: ctx.world, boden(x, z, y) -> Höhe, tupf(x, y, z, stark): Aufprall */
  update(dt, welt, boden, tupf) {
    if (this.t < 0) return; this.t += dt; if (this.ruht) return; const p = this.g.position, v = this.v, q = this.g.quaternion, w = this.d; v.y -= 13 * dt; p.addScaledVector(v, dt); const c = welt.collideCircle(p.x, p.z, .12, p.y - .1, .3, 0); if (c.hit && hypot(c.x - p.x, c.z - p.z) < 2) { p.x = c.x; p.z = c.z; const n = v.x * c.nx + v.z * c.nz; if (n < 0) { v.x -= 1.45 * n * c.nx; v.z -= 1.45 * n * c.nz; if (n < -3) tupf(p.x, p.y, p.z, .5, c.nx, 0, c.nz); } }
    const L = w.length(); if (L > .02) q.premultiply(_q.setFromAxisAngle(_a.copy(w).divideScalar(L), L * dt)); const a = _b.set(0, 1, 0).applyQuaternion(q), h = abs(a.y) * this.halb + this.dick, y = boden(p.x, p.z, p.y);
    if (p.y < y + h) { if (v.y < -1.6 && this.auf < 5) { this.auf++; tupf(p.x, y, p.z, min(1, -v.y * .12), 0, 1, 0); v.y *= -.4; v.x *= .72; v.z *= .72; w.multiplyScalar(.6); w.x += rr(-3, 3); w.z += rr(-3, 3); } else v.y = max(0, v.y); p.y += (y + h - p.y) * (v.y > 0 ? 1 : min(1, dt * 18));
      if (v.y <= .5) { const s = hypot(v.x, v.z), br = max(0, 1 - (this.kopf ? 1.5 : 5) * dt / max(.4, s)); v.x *= br; v.z *= br; if (this.kopf) w.set(v.z / this.dick, 0, -v.x / this.dick); /* der Kopf rollt */ else { w.multiplyScalar(Math.exp(-6 * dt)); _c.set(a.x, 0, a.z); if (_c.lengthSq() < .01) _c.set(1, 0, 0); _q.setFromUnitVectors(a, _c.normalize()); q.premultiply(_r.identity().slerp(_q, 1 - Math.exp(-9 * dt))); } if (s < .12 && (this.kopf || abs(a.y) < .08)) this.ruht = true; } } if (this.t > 9) this.ruht = true;
  }
  weg() { if (this.ent) { this.ent.n--; this.ent = null; } this.t = -1; this.g.visible = false; }
}

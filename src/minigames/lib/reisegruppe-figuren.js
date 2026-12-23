// Menschenmengen für "reisegruppe" und "hochzeit": viele einfache Leute aus wenigen Zeichenaufrufen, dazu Zeichen über Köpfen, Bodenmarken und Rasternavigation.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const HIP = .84, KNEE = .43, SH = 1.36, M = new THREE.Matrix4(), B = new THREE.Matrix4(), P = new THREE.Matrix4(), Q = new THREE.Matrix4(), NULL = new Float32Array(16), COL = new THREE.Color();
/** Geometrie einfärben (Eckenfarbe, wird mit der Farbe je Figur malgenommen) und auf gleiche Merkmale bringen */
export function tint(geo, color = '#fff', move, rot, scale) { const g = geo.index ? geo.toNonIndexed() : geo; if (scale) g.scale(...scale); if (rot) { g.rotateX(rot[0]); g.rotateY(rot[1]); g.rotateZ(rot[2]); } if (move) g.translate(...move); g.deleteAttribute('uv'); g.deleteAttribute('uv1'); COL.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([COL.r, COL.g, COL.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
export const join = (l) => { const g = mergeGeometries(l); l.forEach((x) => x.dispose()); return g; };
const lathe = (pts, n = 12) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const ball = (r, w = 10, h = 7) => new THREE.SphereGeometry(r, w, h), cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), box = (a, b, c) => new THREE.BoxGeometry(a, b, c);

const PART = {
  thigh: () => join([tint(cyl(.088, .066, KNEE, 8), '#fff', [0, -KNEE / 2, 0]), tint(ball(.066, 8, 5), '#fff', [0, -KNEE, 0])]),
  shin: () => join([tint(cyl(.062, .05, .36, 8), '#fff', [0, -.18, 0]), tint(box(.1, .08, .25), '#2b2623', [0, -.37, -.05])]),
  torso: () => join([tint(lathe([[.001, .8], [.165, .8], [.15, .98], [.185, 1.2], [.185, 1.34], [.12, 1.43], [.055, 1.46], [.001, 1.46]]), '#fff', null, null, [1.12, 1, .74]), tint(ball(.085, 8, 6), '#fff', [-.2, SH - .02, 0]), tint(ball(.085, 8, 6), '#fff', [.2, SH - .02, 0]), tint(cyl(.05, .055, .1, 8), '#d8a88a', [0, 1.47, 0])]),
  arm: () => join([tint(cyl(.05, .042, .28, 7), '#fff', [0, -.14, 0]), tint(cyl(.042, .034, .25, 7), '#fff', [0, -.38, -.03], [.22, 0, 0])]),
  hand: () => tint(ball(.047, 7, 5), '#fff', [0, -.53, -.065]),
  head: () => join([tint(ball(.138, 12, 9), '#fff', [0, 1.6, 0], null, [.94, 1, 1]), tint(ball(.026, 6, 4), '#fff', [0, 1.59, -.142]), tint(ball(.019, 6, 4), '#1c1a1a', [-.05, 1.625, -.124]), tint(ball(.019, 6, 4), '#1c1a1a', [.05, 1.625, -.124]), tint(box(.06, .012, .012), '#8a4a40', [0, 1.545, -.128])]),
  hair: () => join([tint(new THREE.SphereGeometry(.15, 12, 7, 0, Math.PI * 2, 0, 1.55), '#fff', [0, 1.615, .014], [.3, 0, 0]), tint(ball(.1, 8, 6), '#fff', [0, 1.575, .07])]),
  skirt: () => tint(lathe([[.16, 1.0], [.2, .84], [.3, .45], [.37, .12], [.36, .1], [.001, .3]], 14), '#fff', null, null, [1.05, 1, .95]),
  bag: () => join([tint(box(.27, .36, .15), '#fff', [0, 1.2, .2]), tint(box(.2, .14, .06), '#cfcfcf', [0, 1.12, .29]), tint(box(.04, .34, .02), '#777', [-.1, 1.24, -.13]), tint(box(.04, .34, .02), '#777', [.1, 1.24, -.13])]),
  // Hüte (Kopflage)
  sonnenhut: () => join([tint(cyl(.28, .29, .02, 16), '#fff', [0, 1.68, 0]), tint(cyl(.11, .15, .12, 12), '#fff', [0, 1.74, 0]), tint(cyl(.153, .156, .035, 12), '#b98a55', [0, 1.705, 0])]),
  kappe: () => join([tint(new THREE.SphereGeometry(.158, 12, 6, 0, Math.PI * 2, 0, 1.5), '#fff', [0, 1.62, 0]), tint(box(.2, .018, .16), '#e4e4e4', [0, 1.645, -.2])]),
  kapuze: () => join([tint(ball(.178, 10, 8), '#fff', [0, 1.6, .035]), tint(cyl(.1, .42, .55, 12), '#fff', [0, 1.2, 0])]),
  haube: () => join([tint(new THREE.SphereGeometry(.165, 12, 7, 0, Math.PI * 2, 0, 1.75), '#fff', [0, 1.615, .02], [.35, 0, 0]), tint(new THREE.TorusGeometry(.135, .022, 5, 14), '#eee', [0, 1.615, -.03])]),
  barett: () => join([tint(ball(.2, 12, 6), '#fff', [.03, 1.72, .01], [0, 0, -.14], [1, .34, 1]), tint(cyl(.146, .146, .04, 12), '#ddd', [0, 1.69, 0]), tint(box(.02, .05, .2), '#f3efe2', [-.14, 1.78, .06], [.5, 0, .3])]),
  // Dinge in der rechten Hand (Armlage)
  eis: () => join([tint(cyl(.045, .012, .15, 8), '#d9a55c', [0, -.56, -.16], [-1.3, 0, 0]), tint(ball(.055, 8, 6), '#fff', [0, -.545, -.26]), tint(ball(.045, 8, 6), '#ffb3c6', [0, -.53, -.32])]),
  kamera: () => join([tint(box(.15, .1, .07), '#26282b', [0, -.58, -.1]), tint(cyl(.035, .035, .07, 8), '#101214', [0, -.58, -.16], [Math.PI / 2, 0, 0])]),
  krug: () => join([tint(cyl(.055, .06, .15, 9), '#b98d5e', [0, -.56, -.14], [-1.4, 0, 0]), tint(ball(.056, 8, 5), '#fff6e2', [0, -.55, -.23], null, [1, 1, .6])]),
  tuba: () => join([tint(new THREE.TorusGeometry(.2, .055, 7, 14), '#fff', [0, -.3, -.12], [0, Math.PI / 2, 0]), tint(cyl(.27, .06, .42, 14), '#fff', [0, .12, -.12]), tint(cyl(.22, .2, .01, 14), '#6b4c12', [0, .33, -.12])]),
  trompete: () => join([tint(cyl(.018, .018, .5, 6), '#fff', [0, -.58, -.22], [Math.PI / 2, 0, 0]), tint(cyl(.02, .1, .16, 10), '#fff', [0, -.58, -.53], [Math.PI / 2, 0, 0])]),
  trommel: () => join([tint(cyl(.27, .27, .3, 16), '#fff', [-.2, -.42, -.36], [0, 0, Math.PI / 2]), tint(cyl(.275, .275, .02, 16), '#f4ead2', [-.36, -.42, -.36], [0, 0, Math.PI / 2]), tint(cyl(.275, .275, .02, 16), '#f4ead2', [-.04, -.42, -.36], [0, 0, Math.PI / 2])]),
};
const HATS = ['sonnenhut', 'kappe', 'kapuze', 'haube', 'barett'], ITEMS = ['eis', 'kamera', 'krug', 'tuba', 'trompete', 'trommel'];
export const SKIN = ['#f0c4a0', '#e6b08a', '#d99d74', '#b97c55', '#8d5a3c', '#f3cdb0'], HAIR = ['#2d2320', '#5a3d28', '#8a6239', '#c9a468', '#b9b6b0', '#dedad2', '#7a3b22'];

/** Ruhelage einer Figur; das Spiel verändert die Werte und ruft schar.set(i, f). h Blickrichtung, lean/nod > 0 nach vorn, aL/aR Arme (0 unten, 1.57 vorn, 3 oben), oL/oR abgespreizt, gait 0 stehen .. 1 rennen, sit 0..1 */
export const figur = (o = {}) => ({ x: 0, y: 0, z: 0, h: 0, s: 1, phase: Math.random() * 6, gait: 0, lean: 0, roll: 0, hop: 0, aL: 0, aR: 0, oL: .09, oR: .09, sit: 0, nod: 0, hat: null, item: null, bag: false, skirt: false, ...o });

/** Winter: auf Leuten, Schirm, Tanzboden und Krügen bleibt kein Schnee liegen, sonst ist alles weiß auf weiß */
export const trocken = (m) => { m.defines = { ...m.defines, TROCKEN: '' }; return m; };
/** Umriss, der nur hinter Dächern und Wänden erscheint (mit 2,6 m Luft, damit Nachbarn einander nicht überstrahlen) */
export const durchblick = (opacity, o = {}) => { const x = new THREE.MeshBasicMaterial({ transparent: true, opacity, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false, ...o }); x.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 vq = projectionMatrix * (mvPosition + vec4(0., 0., 2.6, 0.)); gl_Position.z = vq.z / vq.w * gl_Position.w;'); }; return x; };

/** n Leute als InstancedMesh je Körperteil. use: benötigte Hüte, Dinge und Extras; xray: Umriss hinter Dächern zeigen */
export class Schar {
  constructor(n, { use = [], xray = false, shadow = true } = {}) {
    this.n = n; this.group = new THREE.Group(); this.mat = trocken(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 })); this.m = {}; this.mats = [this.mat];
    const mk = (k, c, share) => { const m = new THREE.InstancedMesh(PART[k](), this.mat, c); if (share) m.instanceMatrix = share.instanceMatrix; else { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceMatrix.array.fill(0); } m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(c * 3).fill(1), 3); m.frustumCulled = false; m.castShadow = shadow && !['hand', 'hair', 'eis', 'kamera', 'krug'].includes(k); m.receiveShadow = false; this.group.add(m); return this.m[k] = m; };
    mk('thigh', 2 * n); mk('shin', 2 * n); mk('torso', n); mk('arm', 2 * n); mk('hand', 2 * n, this.m.arm); mk('head', n); mk('hair', n, this.m.head); for (const k of use) mk(k, n);
    this.own = Object.values(this.m).filter((m) => m !== this.m.hand && m !== this.m.hair);
    if (xray) { const x = durchblick(.62); this.geist = new THREE.Group(); this.group.add(this.geist); this.mats.push(x); for (const k of ['torso', 'head']) { const m = new THREE.InstancedMesh(this.m[k].geometry, x, n); m.instanceMatrix = this.m[k].instanceMatrix; m.instanceColor = this.m.torso.instanceColor; m.frustumCulled = false; m.renderOrder = 50; this.geist.add(m); } }
  }
  /** Farben je Figur: {shirt, pants, sleeve, skin, hair, skirt, bag, hatc, item} */
  color(i, c) {
    const put = (k, col, two) => { const m = this.m[k]; if (!m || col == null) return; COL.set(col); if (two) { COL.toArray(m.instanceColor.array, i * 6); COL.toArray(m.instanceColor.array, i * 6 + 3); } else COL.toArray(m.instanceColor.array, i * 3); m.instanceColor.needsUpdate = true; };
    put('torso', c.shirt); put('thigh', c.pants ?? '#4a5568', 1); put('shin', c.shin ?? c.pants ?? '#4a5568', 1); put('arm', c.sleeve ?? c.skin, 1); put('hand', c.skin, 1); put('head', c.skin); put('hair', c.hair); put('skirt', c.skirt ?? c.shirt); put('bag', c.bag ?? '#59636e'); for (const k of HATS) put(k, c.hatc); for (const k of ITEMS) put(k, c.item ?? '#fff');
  }
  hide(i) { for (const m of this.own) { const a = m.instanceMatrix.array; if (m.count === this.n * 2) { a.set(NULL, i * 32); a.set(NULL, i * 32 + 16); } else a.set(NULL, i * 16); } }
  set(i, f) {
    const m = this.m, sw = Math.sin(f.phase), g = f.gait, st = f.sit; // g: 0 stehen .. 1 rennen
    const bob = Math.abs(Math.cos(f.phase)) * .07 * g + f.hop - st * .42;
    B.makeRotationFromEuler(E3.set(-f.lean, f.h, f.roll, 'YXZ')); if (f.s !== 1) B.scale(V.set(f.s, f.s, f.s)); B.setPosition(f.x, f.y + bob * f.s, f.z);
    for (let k = 0; k < 2; k++) { const v = k ? sw : -sw, up = Math.max(0, k ? Math.cos(f.phase) : -Math.cos(f.phase)), a = st * 1.5 + v * .75 * g + .12 * g, kn = st * 1.5 + (.18 + up * 1.25) * g; rx(P, a, k ? .09 : -.09, HIP, 0); M.multiplyMatrices(B, P); M.toArray(m.thigh.instanceMatrix.array, (i * 2 + k) * 16); rx(P, -kn, 0, -KNEE, 0); Q.multiplyMatrices(M, P); Q.toArray(m.shin.instanceMatrix.array, (i * 2 + k) * 16); }
    B.toArray(m.torso.instanceMatrix.array, i * 16); if (m.skirt) f.skirt ? B.toArray(m.skirt.instanceMatrix.array, i * 16) : m.skirt.instanceMatrix.array.set(NULL, i * 16); if (m.bag) f.bag ? B.toArray(m.bag.instanceMatrix.array, i * 16) : m.bag.instanceMatrix.array.set(NULL, i * 16);
    for (let k = 0; k < 2; k++) { const a = (k ? f.aR : f.aL) + (k ? -sw : sw) * .8 * g * (k && f.item ? .2 : 1), o = k ? f.oR : -f.oL; rx(P, a, k ? .235 : -.235, SH, 0, o); M.multiplyMatrices(B, P); M.toArray(m.arm.instanceMatrix.array, (i * 2 + k) * 16); }
    for (const k of ITEMS) if (m[k]) f.item === k ? M.toArray(m[k].instanceMatrix.array, i * 16) : m[k].instanceMatrix.array.set(NULL, i * 16);
    if (f.nod) { rx(P, -f.nod, 0, 1.46, 0); M.multiplyMatrices(B, P); P.makeTranslation(0, -1.46, 0); M.multiply(P); } else M.copy(B); M.toArray(m.head.instanceMatrix.array, i * 16);
    for (const k of HATS) if (m[k]) f.hat === k ? M.toArray(m[k].instanceMatrix.array, i * 16) : m[k].instanceMatrix.array.set(NULL, i * 16);
  }
  commit() { for (const m of this.own) m.instanceMatrix.needsUpdate = true; }
  dispose() { for (const m of this.mats) m.dispose(); this.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); }
}
const E3 = new THREE.Euler(), V = new THREE.Vector3();
/** Drehung um X (vor/zurück) und danach Z (abspreizen) mit Verschiebung */
function rx(m, a, x, y, z, o = 0) { const c = Math.cos(a), s = Math.sin(a), k = Math.cos(o), q = Math.sin(o); m.set(k, -q, 0, x, c * q, c * k, -s, y, s * q, s * k, c, z, 0, 0, 0, 1); return m; }

/** Kleine Schilder über Köpfen (immer zur Kamera). draw: { name: (ctx2d, 64) => ... } */
export class Zeichen {
  constructor(n, draw) { this.group = new THREE.Group(); this.k = {}; this.n = n; for (const [id, f] of Object.entries(draw)) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; f(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, fog: false, toneMapped: false }), n); m.frustumCulled = false; m.renderOrder = 60; m.count = 0; this.group.add(m); this.k[id] = m; } }
  begin() { for (const m of Object.values(this.k)) m.count = 0; }
  put(id, x, y, z, s, cam) { const m = this.k[id]; if (!m || m.count >= this.n) return; M.compose(V.set(x, y, z), cam.quaternion, S.set(s, s, s)); m.setMatrixAt(m.count++, M); }
  commit() { for (const m of Object.values(this.k)) m.instanceMatrix.needsUpdate = true; }
  dispose() { for (const m of Object.values(this.k)) { m.material.map.dispose(); m.material.dispose(); m.dispose(); } }
}
const S = new THREE.Vector3();
export const badge = (g, bg, fg, txt, font = 'bold 44px system-ui') => { g.fillStyle = bg; g.beginPath(); g.arc(32, 32, 29, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = fg; g.font = font; g.fillText(txt, 32, 35); };

/** Ring, der dem Gelände folgt. from..to in Anteilen des Vollkreises */
export function bodenring(yAt, x, z, r0, r1, n = 48, lift = .1) { const pos = new Float32Array((n + 1) * 6), idx = []; for (let i = 0; i <= n; i++) { const a = -i / n * Math.PI * 2 + Math.PI / 2; [r0, r1].forEach((r, k) => { const X = x + Math.cos(a) * r, Z = z - Math.sin(a) * r; pos.set([X, yAt(X, Z) + lift, Z], (i * 2 + k) * 3); }); if (i < n) { const q = i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g; }
export const decal = (color, opacity = .8) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });

/** Rasternavigation auf freiem Boden: Wege, Entfernungen, breite Straßen bevorzugt */
export class Raster {
  constructor(world, x0, z0, x1, z1, c = 2, r = .7) {
    Object.assign(this, { x0, z0, c, w: Math.round((x1 - x0) / c), h: Math.round((z1 - z0) / c) }); const n = this.w * this.h; this.free = new Uint8Array(n); this.clear = new Uint8Array(n);
    for (let j = 1; j < this.h - 1; j++) for (let i = 1; i < this.w - 1; i++) { const x = x0 + (i + .5) * c, z = z0 + (j + .5) * c; if (!world.collideCircle(x, z, r, world.height(x, z), 1.8).hit && world.waterLevel(x, z) == null) this.free[j * this.w + i] = 1; }
    let q = []; for (let k = 0; k < n; k++) if (!this.free[k]) q.push(k); else this.clear[k] = 99; for (let d = 1; q.length && d < 12; d++) { const nx = []; for (const k of q) for (const o of [1, -1, this.w, -this.w]) { const m = k + o; if (m >= 0 && m < n && this.clear[m] > d && this.free[m]) { this.clear[m] = d; nx.push(m); } } q = nx; }
  }
  cell(x, z) { const i = (x - this.x0) / this.c | 0, j = (z - this.z0) / this.c | 0; return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  pos(k) { return { x: this.x0 + (k % this.w + .5) * this.c, z: this.z0 + ((k / this.w | 0) + .5) * this.c }; }
  /** nächste freie Zelle */
  snap(x, z, max = 14) { let b = -1, m = 1e9; for (let dz = -max; dz <= max; dz += this.c) for (let dx = -max; dx <= max; dx += this.c) { const k = this.cell(x + dx, z + dz); if (k >= 0 && this.free[k]) { const d = dx * dx + dz * dz; if (d < m) { m = d; b = k; } } } return b; }
  /** Entfernungsfeld zum Ziel; tight: Zuschlag für wandnahe Zellen */
  field(x, z, tight = 1.2) {
    const { w } = this, D = new Float32Array(this.free.length).fill(1e9), F = new Int32Array(this.free.length).fill(-1), s = this.snap(x, z), H = [], K = []; if (s < 0) return { D, F, s }; D[s] = 0;
    const push = (d, k) => { let i = H.length; H.push(d); K.push(k); while (i) { const p = i - 1 >> 1; if (H[p] <= d) break; H[i] = H[p]; K[i] = K[p]; i = p; } H[i] = d; K[i] = k; };
    const pop = () => { const r = K[0], d = H.pop(), k = K.pop(), n = H.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && H[c + 1] < H[c]) c++; if (d <= H[c]) break; H[i] = H[c]; K[i] = K[c]; i = c; } H[i] = d; K[i] = k; } return r; };
    push(0, s); const done = new Uint8Array(this.free.length), O = [[1, 1], [-1, 1], [w, 1], [-w, 1], [w + 1, 1.414], [w - 1, 1.414], [-w + 1, 1.414], [-w - 1, 1.414]];
    while (H.length) { const k = pop(); if (done[k]) continue; done[k] = 1; for (let i = 0; i < 8; i++) { const o = O[i][0], m = k + o; if (!this.free[m] || done[m] || i > 3 && (!this.free[k + (o > 0 ? w : -w)] || !this.free[k + (o > 0 ? o - w : o + w)])) continue; const d = D[k] + O[i][1] * this.c * (1 + (this.clear[m] < 3 ? tight * (3 - this.clear[m]) * .5 : 0)); if (d < D[m]) { D[m] = d; F[m] = k; push(d, m); } } }
    return { D, F, s };
  }
  dist(f, x, z) { let k = this.cell(x, z); if (k < 0 || f.D[k] > 1e8) k = this.snap(x, z, 8); return k < 0 ? 1e9 : f.D[k]; }
  /** Zelle, von der aus es ab (x,z) wirklich weitergeht: frei erreichbar und nah am Ziel. An einem Geländer liegt die nächste freie Zelle sonst gern auf der falschen Seite */
  von(world, f, x, z) { const c = this.cell(x, z), y = world.height(x, z); let b = -1, m = 1e8; if (c < 0) return b; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = c + j * this.w + i; if (!this.free[k]) continue; const p = this.pos(k), d = Math.hypot(p.x - x, p.z - z), q = f.D[k] + d; if (q < m && [.35, .7, 1].every((t) => !world.collideCircle(x + (p.x - x) * t, z + (p.z - z) * t, .5, y, 1.8).hit)) { m = q; b = k; } } return b; }
  /** Weg von (x,z) zum Ziel des Feldes, geglättet, Punkte alle ~step m; von: Startzelle, sonst die unter (x,z) */
  way(f, x, z, step = 1, max = 1e9, von = -1) {
    let k = von >= 0 ? von : this.cell(x, z); if (k < 0 || f.D[k] > 1e8) k = this.snap(x, z, 8); if (k < 0 || f.D[k] > 1e8) return []; let p = []; for (let n = 0; k >= 0 && n < max; n++) { const q = this.pos(k); q.eng = this.clear[k] < 2; p.push(q); k = f.F[k]; } // in engen Durchlässen (Stege, Lücken zwischen Buden) bleibt der Weg genau in der Mitte
    for (let r = 0; r < 4; r++) p = p.map((q, i) => i && i < p.length - 1 && !q.eng ? { x: (p[i - 1].x + q.x * 2 + p[i + 1].x) / 4, z: (p[i - 1].z + q.z * 2 + p[i + 1].z) / 4, eng: false } : q);
    return resample(p, step);
  }
}
export function resample(p, step) { if (p.length < 2) return p; const out = [p[0]]; let rest = step; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b.x - a.x, b.z - a.z); let s = rest; for (; s <= l; s += step) out.push({ x: a.x + (b.x - a.x) * s / l, z: a.z + (b.z - a.z) * s / l }); rest = s - l; } return out; }
export const winkel = (a) => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };
export const zu = (a, b, d) => { const e = winkel(b - a); return a + Math.max(-d, Math.min(d, e)); };

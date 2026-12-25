// Modelle der Flieger. Je Flugzeug: Rumpf (ein Netz mit Eckfarben), Glas, Luftschraube, Flirrscheibe, Aufschrift. Ruder, Licht und Rauheit stecken als Eckwerte im Netz,
// der Shader dreht die Ruder. So bleibt jeder Flieger bei höchstens sechs Zeichenaufrufen, Lack teilen sich alle ein Programm.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { f17 } from './jet-modell.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), C = new THREE.Color();
export const RUDER = { hoehe: 1, seite: 2, querL: 3, querR: 4, klappe: 5, bug: 6 };
export const LICHT = { land: 1, pos: 2, blitz: 3, innen: 4 };

// ---------------------------------------------------------------- Lack
function shader(sh) {
  Object.assign(sh.uniforms, this.userData.u);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aM; attribute vec3 aP; attribute vec3 aX; uniform float uC[6]; varying vec2 vM;
vec3 dreh(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }`)
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (aM.z > .5) objectNormal = dreh(objectNormal, aX, uC[int(aM.z + .1) - 1]);')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = aM.xy; if (aM.z > .5) transformed = aP + dreh(transformed - aP, aX, uC[int(aM.z + .1) - 1]);');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vM; uniform vec4 uL;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vM.x;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vM.y > .5) totalEmissiveRadiance += diffuseColor.rgb * (vM.y < 1.5 ? uL.x : vM.y < 2.5 ? uL.y : vM.y < 3.5 ? uL.z : uL.w);');
}
/** eigenes Material je Flieger (Ruderstellung, Licht), gleiches Programm */
export function lack(schatten = THREE.BackSide) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .06, side: THREE.DoubleSide, shadowSide: schatten });
  m.userData.u = { uC: { value: [0, 0, 0, 0, 0, 0] }, uL: { value: new THREE.Vector4(0, .5, 0, 0) } }; m.onBeforeCompile = shader; m.customProgramCacheKey = () => 'flieger1'; return m;
}
let teile;
export function shared() {
  if (teile) return teile;
  const glas = new THREE.MeshStandardMaterial({ color: '#a8c6d2', roughness: .06, metalness: .25, transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide });
  const scheibe = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  TEXTE.forEach(([t, f, s, k], i) => { g.font = f; g.fillStyle = s; const x = i % 2 * 512 + 256, y = (i >> 1) * 64 + 32; if (k) { g.strokeStyle = k; g.lineWidth = 7; g.lineJoin = 'round'; g.strokeText(t, x, y, 490); } g.fillText(t, x, y, 490); });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const schrift = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
  return teile = { glas, scheibe, schrift };
}
const F1 = '700 56px "Helvetica Neue", Arial, sans-serif', F2 = 'italic 700 46px Georgia, serif', F3 = '700 30px "Helvetica Neue", Arial, sans-serif';
const TEXTE = [['D-95TH', F1, '#22333f'], ['D-1517', F1, '#f4ead2'], ['D-1483', F1, '#24323c'], ['D-HUI', F1, '#fbf6ea'], ['Elbschwalbe', F2, '#b23a2e'], ['Rote Katharina', F2, '#f4ead2'], ['Leiser Storch', F2, '#b23a2e'], ['Libelle', F2, '#fbf6ea'], ['Flugsportverein Elbaue', F3, '#33434d'], ['Nicht drauftreten!', F3, '#a8352a'], ['D-OHA', F1, '#f5efdf'], ['Lutherstadt Wittenberg', F2, '#f5efdf'], ['95', F1, '#b23a2e'], ['Bitte nicht anlehnen', F3, '#f4ead2']];

// ---------------------------------------------------------------- Baukasten
// Was lange rechnet, ist ein Generator und macht an jedem yield Pause: vorbau() verteilt es auf viele Bilder, ganz() rechnet am Stück.
const ganz = (g) => { let r; while (!(r = g.next()).done); return r.value; };
export class Kit {
  constructor(lod = 0) { this.lod = lod; this.g = []; this.gl = []; this.de = []; }
  /** Netz mit Farbe dazu. o: r Rauheit, l Lichtkanal, c Ruder, p Drehpunkt, a Achse */
  add(g, color, o = {}) {
    if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count, col = g.attributes.color ? null : new Float32Array(n * 3), m = new Float32Array(n * 3), p = new Float32Array(n * 3), x = new Float32Array(n * 3);
    if (col) { C.set(color); for (let i = 0; i < n; i++) { col[i * 3] = C.r; col[i * 3 + 1] = C.g; col[i * 3 + 2] = C.b; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
    for (let i = 0; i < n; i++) { m[i * 3] = o.r ?? .45; m[i * 3 + 1] = o.l ?? 0; m[i * 3 + 2] = o.c ?? 0; if (o.p) { p.set(o.p, i * 3); x.set(o.a, i * 3); } }
    g.setAttribute('aM', new THREE.BufferAttribute(m, 3)); g.setAttribute('aP', new THREE.BufferAttribute(p, 3)); g.setAttribute('aX', new THREE.BufferAttribute(x, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aM', 'aP', 'aX'].includes(k)) g.deleteAttribute(k); this.g.push(g); return this;
  }
  glass(g) { if (this.lod) return this.add(g, '#33505e', { r: .12 }); if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); this.gl.push(g); return this; }
  /** Schriftfeld i aus dem Bogen, Breite w, Mitte pos, Drehung rot (Euler) */
  text(i, w, pos, rot = [0, 0, 0], rows = 1) { if (this.lod) return this; const g = new THREE.PlaneGeometry(w, w / 8 * rows).toNonIndexed(), u = g.attributes.uv, a = i % 2 / 2, b = 1 - ((i >> 1) + 1) / 8; for (let k = 0; k < u.count; k++) u.setXY(k, a + u.getX(k) / 2, b + u.getY(k) / 8); g.applyMatrix4(new THREE.Matrix4().compose(V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), V(1, 1, 1))); this.de.push(g); return this; }
  box(w, h, d, x, y, z, color, o = {}) { const b = o.b ?? Math.min(w, h, d) * .22, g = this.lod || b < .004 ? new THREE.BoxGeometry(w, h, d) : fase(w, h, d, b); if (o.rot) g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.rot))); g.translate(x, y, z); return this.add(g, color, o); }
  ball(rx, ry, rz, x, y, z, color, o = {}) { return this.add(new THREE.SphereGeometry(1, this.lod ? 8 : 16, this.lod ? 6 : 12).scale(rx, ry, rz).translate(x, y, z), color, o); }
  rod(a, b, r, color, o = {}) { const A = V(...a), B = V(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(o.r2 ?? r, r, d.length(), this.lod ? 4 : o.n ?? 7, 1); if (o.flat) g.scale(1, 1, o.flat); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); const m = A.add(B).multiplyScalar(.5); return this.add(g.translate(m.x, m.y, m.z), color, o); }
  /** Rad mit Felge, Achse x */
  wheel(x, y, z, r, w, o = {}) { const n = this.lod ? 8 : 18, t = new THREE.TorusGeometry(r - w * .5, w * .5, this.lod ? 4 : 8, n).rotateY(PI / 2).translate(x, y, z); this.add(t, '#1b1d1f', { r: .92, ...o }); this.add(new THREE.CylinderGeometry(r * .66, r * .66, w * .7, n).rotateZ(PI / 2).translate(x, y, z), o.felge ?? '#d6d9d8', { r: .35, ...o }); if (!this.lod) this.add(new THREE.CylinderGeometry(r * .18, r * .18, w * .95, 8).rotateZ(PI / 2).translate(x, y, z), '#5a6268', { ...o }); return this; }
  body() { return mergeGeometries(this.g); }
  glasses() { return this.gl.length ? mergeGeometries(this.gl) : null; }
  texts() { return this.de.length ? mergeGeometries(this.de) : null; }
}
/** Quader mit gefasten Kanten */
export function fase(w, h, d, b) { const s = new THREE.Shape(), a = w / 2 - b, c = h / 2 - b; s.moveTo(-a, -c - b); s.lineTo(a, -c - b); s.lineTo(a + b, -c); s.lineTo(a + b, c); s.lineTo(a, c + b); s.lineTo(-a, c + b); s.lineTo(-a - b, c); s.lineTo(-a - b, -c); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b * .001, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -d / 2 + b); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) > d / 2 - b * .5) p.setXYZ(i, p.getX(i) * (1 - b / w * 1.6), p.getY(i) * (1 - b / h * 1.6), p.getZ(i)); g.computeVertexNormals(); return g; }
const cr = (a, b, c, d, t) => { const u = t * t, w = u * t; return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * u + (3 * b - a - 3 * c + d) * w); };
/** Rumpf aus Schnitten [z, cy, rx, oben, unten, eckig]; n Ecken, m Ringe. farbe(x,y,z,w,ny) -> Farbe | null (Loch). grow: aufblasen, um Glas darüberzulegen */
export function loft(sec, o) { return ganz(loftG(sec, o)); }
export function* loftG(sec, { n = 22, m = 22, farbe, grow = 0, cap = true, glatt = true, von = -1e9, bis = 1e9 }) {
  const P = [], R = []; const N = sec.length - 1;
  for (let i = 0; i <= m; i++) { const u = i / m * N, k = Math.min(N - 1, u | 0), t = u - k, s = [0, 1, 2, 3, 4, 5].map((q) => { const a = sec[Math.max(0, k - 1)][q] ?? 2.5, b = sec[k][q] ?? 2.5, c = sec[k + 1][q] ?? 2.5, d = sec[Math.min(N, k + 2)][q] ?? 2.5; return glatt && q ? cr(a, b, c, d, t) : b + (c - b) * t; }); R.push(s); for (let j = 0; j < n; j++) { const w = j / n * 2 * PI, c = Math.cos(w), q = Math.sin(w), e = 2 / s[5]; P.push((s[2] + grow) * Math.sign(c) * Math.abs(c) ** e, s[1] + ((q > 0 ? s[3] : s[4]) + grow) * Math.sign(q) * Math.abs(q) ** e, s[0]); } }
  const T = [], at = (i, j) => i * n + (j + n) % n, W = 360 / n, f = farbe ? (x, y, z, w, i) => farbe(x, y, z, w, i) : () => '#fff';
  for (let i = 0; i < m; i++) { const z = (R[i][0] + R[i + 1][0]) / 2; if (z < von || z > bis) continue; for (let j = 0; j < n; j++) { const a = j * W, b = a + W; T.push([at(i, j), at(i + 1, j), at(i + 1, j + 1), a, a, b, i], [at(i, j), at(i + 1, j + 1), at(i, j + 1), a, b, b, i]); } }
  if (cap) for (const i of [0, m]) { const c = P.length / 3; P.push(0, R[i][1] + (R[i][3] - R[i][4]) / 2, R[i][0]); for (let j = 0; j < n; j++) { const a = j * W, b = a + W; T.push(i ? [c, at(i, j + 1), at(i, j), a, b, a, i] : [c, at(i, j), at(i, j + 1), a, a, b, i]); } }
  return yield* schneidenG(P, T, f);
}
/** Dreiecke an Farbkanten zerschneiden: scharfe Streifen und Fensterränder statt Sägezähne. T = [a, b, c, wa, wb, wc, i], f(x, y, z, w, i) -> Farbe | null (Loch) */
function schneiden(P, T, f) { return ganz(schneidenG(P, T, f)); }
function* schneidenG(P, T, f) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(T.flatMap((t) => [t[0], t[1], t[2]])); g.computeVertexNormals(); const N = g.attributes.normal.array, op = [], on = [], oc = [], mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t); let seg = 0;
  const pt = (a, w) => [P[a * 3], P[a * 3 + 1], P[a * 3 + 2], N[a * 3], N[a * 3 + 1], N[a * 3 + 2], w], F = (p) => f(p[0], p[1], p[2], p[6], seg), raus = (a, b, c, q) => { if (!q) return; C.set(q); for (const v of [a, b, c]) { const l = Math.hypot(v[3], v[4], v[5]) || 1; op.push(v[0], v[1], v[2]); on.push(v[3] / l, v[4] / l, v[5] / l); oc.push(C.r, C.g, C.b); } };
  const cut = (p, q, fp) => { let a = 0, b = 1; for (let i = 0; i < 11; i++) { const m = (a + b) / 2; if (F(mix(p, q, m)) === fp) a = m; else b = m; } return mix(p, q, (a + b) / 2); };
  const vier = (a, b, c, d) => { const x = mix(a, b, .5), y = mix(b, c, .5), z = mix(c, a, .5); teil(a, x, z, d + 1); teil(x, b, y, d + 1); teil(z, y, c, d + 1); teil(x, y, z, d + 1); };
  const teil = (a, b, c, d) => { const m = [0, 1, 2, 3, 4, 5, 6].map((k) => (a[k] + b[k] + c[k]) / 3), fa = F(mix(a, m, .01)), fb = F(mix(b, m, .01)), fc = F(mix(c, m, .01)); if (fa === fb && fb === fc) { if (d < 4 && [m, ...[.25, .5, .75].flatMap((u) => [mix(mix(a, b, u), m, .02), mix(mix(b, c, u), m, .02), mix(mix(c, a, u), m, .02)])].some((p) => F(p) !== fa)) return vier(a, b, c, d); return raus(a, b, c, fa); }
    if (fa !== fb && fb !== fc && fa !== fc) return d < 4 ? vier(a, b, c, d) : raus(a, b, c, F(m)); if (fa === fc) [a, b, c] = [b, c, a]; else if (fa === fb) [a, b, c] = [c, a, b]; const A = F(mix(a, m, .01)), B = F(mix(b, m, .01)), p = cut(a, b, A), q = cut(a, c, A); if (d < 3 && F(mix(mix(p, q, .5), mix(b, c, .5), .3)) !== B) return vier(a, b, c, d); raus(a, p, q, A); raus(p, b, c, B); raus(p, c, q, B); };
  let n = 0; for (const t of T) { if (++n % 48 === 0) yield; seg = t[6]; teil(pt(t[0], t[3]), pt(t[1], t[4]), pt(t[2], t[5]), 0); }
  yield; const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(op, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(on, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(oc, 3)); return o;
}
function netz(P, I, K) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const q = g.toNonIndexed(), c = new Float32Array(I.length * 3);
  K.forEach((f, i) => { C.set(f); for (let k = 0; k < 3; k++) c.set([C.r, C.g, C.b], (i * 3 + k) * 3); }); q.setAttribute('color', new THREE.BufferAttribute(c, 3)); return q;
}
/** Tragflügel-Schnitt von Tiefe a bis b (0 Nase, 1 Hinterkante): [[z, y], ...] in Anteilen der Tiefe */
function profil(a, b, d, w, k) { const o = [], u = [], f = (x) => 5 * d * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4), y = (x) => w * 4 * x * (1 - x); for (let i = 0; i <= k; i++) { const t = i / k, x = a + (b - a) * (a === 0 ? t * t : t); o.push([x, y(x) + f(x)]); u.push([x, y(x) - f(x)]); } return [...o, ...u.reverse()]; }
/** Fläche zwischen zwei Schnitten: s = [{x, y, z, t (Tiefe), d? (Dicke), w? (Wölbung)}, ...] entlang x (oder hoch: up). a..b Tiefenanteil */
export function flaeche(s, { a = 0, b = 1, k = 6, d = .13, w = .025, farbe = () => '#fff', up = false, naht } = {}) {
  if (naht) { const o = [], ax = (q) => Math.abs(up ? q.y : q.x); for (let i = 0; i < s.length; i++) { o.push(s[i]); if (i + 1 === s.length) break; const u = ax(s[i]), v = ax(s[i + 1]); for (const x of naht.filter((x) => x > Math.min(u, v) + .004 && x < Math.max(u, v) - .004).sort((g, h) => (v > u ? g - h : h - g))) { const t = (x - u) / (v - u), m = (k, e) => (s[i][k] ?? e) + ((s[i + 1][k] ?? e) - (s[i][k] ?? e)) * t; o.push({ x: m('x'), y: m('y'), z: m('z'), t: m('t'), d: m('d', d), w: m('w', w) }); } } s = o; }
  const P = [], T = [], n = (k + 1) * 2; for (const q of s) for (const [x, y] of profil(a, b, q.d ?? d, q.w ?? w, k)) up ? P.push(q.x + y * q.t, q.y, q.z + x * q.t) : P.push(q.x, q.y + y * q.t, q.z + x * q.t);
  const put = (i, j, l, m) => T.push([i, j, l, 0, 0, 0, m]);
  for (let i = 0; i < s.length - 1; i++) for (let j = 0; j < n; j++) { const p = i * n + j, q = i * n + (j + 1) % n; put(p, q, p + n, i); put(q, q + n, p + n, i); }
  for (const i of [0, s.length - 1]) for (let j = 0; j < k; j++) { const p = i * n + j, q = p + 1, r = i * n + n - 1 - j, t = r - 1; put(p, q, r, i); put(q, t, r, i); }
  return schneiden(P, T, (x, y, z, w, m) => farbe(m, x, z, y));
}
const mische = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, t: a.t + (b.t - a.t) * t });
/** Flügelhälfte mit Querruder. w = Wurzel, e = Spitze (Schnitte), q = [von, bis] Anteil der Spannweite, s Seite */
function* fluegel(K, w, e, { q = [.52, .94], tiefe = .74, farbe, seite, d = .13, wd = .025, naht }) {
  const far = K.lod, f = farbe, o = { d, w: wd, k: far ? 3 : 6, farbe: f, naht }; if (far) { K.add(flaeche([w, e], o)); return; }
  const A = mische(w, e, q[0]), B = mische(w, e, q[1]), T = { ...e, x: e.x + (e.x - B.x) * .12, y: e.y + .015, z: e.z + e.t * .16, t: e.t * .62 };
  K.add(flaeche([w, A], o)); yield; K.add(flaeche([A, B], { ...o, b: tiefe - .012 })); yield; K.add(flaeche([B, e, T], o)); const p = mische(A, B, .5), a = V(B.x - A.x, B.y - A.y, B.z + B.t * tiefe - A.z - A.t * tiefe).normalize(); if (a.x < 0) a.negate();
  yield; K.add(flaeche([A, B].map((s, i) => ({ ...s, x: s.x + (B.x - A.x) * (i ? -.006 : .006) })), { ...o, a: tiefe, k: 2 }), null, { c: seite < 0 ? RUDER.querL : RUDER.querR, p: [p.x, p.y + .02, p.z + p.t * tiefe], a: [a.x, a.y, a.z] });
}
/** Leitwerksfläche mit Ruder */
function leitwerk(K, w, e, o) { const { ruder, tiefe = .58, up = false, farbe, d = .09, naht } = o, q = { d, w: 0, k: K.lod ? 2 : 4, up, farbe, naht }; if (K.lod) { K.add(flaeche([w, e], q)); return; } K.add(flaeche([w, e], { ...q, b: tiefe - .015 })); const a = V(e.x - w.x, e.y - w.y, e.z + e.t * tiefe - w.z - w.t * tiefe).normalize(); if (!up && a.x < 0) a.negate(); K.add(flaeche([w, e], { ...q, a: tiefe, k: 2 }), null, { c: ruder, p: [w.x, w.y, w.z + w.t * tiefe], a: [a.x, a.y, a.z] }); }

/** Luftschraube in der x-y-Ebene, Nabe im Ursprung */
function schraube(n, r, { farbe = '#23272a', spitze = '#e8d9a8', haube = '#c9cdd0', tiefe = .15, nase = .3 } = {}) {
  const K = new Kit(0); for (let i = 0; i < n; i++) { const g = [], c = 7; for (let j = 0; j <= c; j++) { const u = j / c, y = .1 + (r - .1) * u, w = tiefe * (.55 + 1.1 * Math.sin(Math.min(1, u * 1.15) * PI * .72)) * (u > .9 ? .72 : 1), a = 1.05 - u * .75; g.push([y, w * Math.cos(a) * .5, w * Math.sin(a) * .5]); }
    const P = [], I = [], F = []; for (const [y, x, z] of g) P.push(-x, y, z + .012, x, y, -z + .012, -x, y, z - .012, x, y, -z - .012); for (let j = 0; j < c; j++) { const a = j * 4, b = a + 4, f = j === c - 1 ? spitze : farbe; for (const [p, q, s, t] of [[a, a + 1, b, b + 1], [a + 3, a + 2, b + 3, b + 2], [a + 2, a, b + 2, b], [a + 1, a + 3, b + 1, b + 3]]) { I.push(p, q, s, q, t, s); F.push(f, f); } }
    K.add(netz(P, I, F).rotateZ(i / n * 2 * PI), null, { r: .35 }); }
  if (nase) K.add(new THREE.SphereGeometry(1, 14, 10, 0, 2 * PI, 0, PI / 2).rotateX(-PI / 2).scale(nase * .62, nase * .62, nase), haube, { r: .2 }); return K.body();
}
/** Flirrscheibe: durchsichtig, dunkle Schlieren, heller Rand */
function flirr(r, blaetter, { rand = '#e8d9a8', innen = .12, a = .2 } = {}) {
  const n = 72, P = [], K = [], I = [], ring = [[innen, .6], [.55, 1], [.9, .8], [.965, 1.5], [1, 0]]; C.set(rand); for (const [q, k] of ring) for (let i = 0; i < n; i++) { const w = i / n * 2 * PI, s = .35 + .65 * Math.max(0, Math.cos(w * blaetter)) ** 3, e = q > .95; P.push(Math.cos(w) * r * q, Math.sin(w) * r * q, 0); K.push(e ? C.r : .07, e ? C.g : .075, e ? C.b : .08, a * k * s); }
  for (let j = 0; j < ring.length - 1; j++) for (let i = 0; i < n; i++) { const p = j * n + i, q = j * n + (i + 1) % n; I.push(p, q, p + n, q, q + n, p + n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(I); return g;
}

// ---------------------------------------------------------------- Muster
const WEISS = '#eeeae0', ROT = '#b23a2e', BLAU = '#2f5872', CREME = '#efe2c4', DUNKEL = '#2b3136', GRAU = '#8d959a';

const SPORT = [[-3.42, 1.2, .4, .34, .36, 2.6], [-3.05, 1.2, .52, .42, .47, 2.9], [-2.1, 1.22, .57, .46, .58, 3.1], [-1.42, 1.24, .6, .52, .64, 3.2], [-.7, 1.26, .62, .9, .68, 3.4], [.6, 1.27, .61, .9, .66, 3.4], [1.55, 1.32, .44, .6, .52, 2.9], [2.7, 1.42, .24, .34, .32, 2.5], [4.05, 1.52, .06, .16, .14, 2.2]];
function* sport(lod) {
  const K = new Kit(lod), n = lod ? 12 : 28, m = lod ? 12 : 34, win = (x, y, z, w) => { const s = w > 180 ? 0 : 1; if (!s) return false; const h = w > 90 ? 180 - w : w; if (z < -.78 && z > -1.42) return h > 12; if (z >= -.7 && z < .62) return h > 11 && h < 52 && !(Math.abs(z + .02) < .055); return z >= .68 && z < 1.4 && h > 20; };
  const band = (x, y, z) => { const t = y - (1.18 + (z + 3) * .035); return z < -3.3 ? GRAU : Math.abs(t) < .07 ? ROT : t < -.07 && t > -.15 ? BLAU : t < -.45 ? '#d9d5ca' : WEISS; };
  yield; K.add(yield* loftG(SPORT, { n, m, farbe: (x, y, z, w) => win(x, y, z, w) ? null : band(x, y, z) }), null, { r: .32 }); K.glass(yield* loftG(SPORT, { n, m, grow: .004, cap: false, farbe: (x, y, z, w) => win(x, y, z, w) ? '#fff' : null }));
  for (const s of [-1, 1]) {
    yield; const wf = (i, x, z) => Math.abs(x) > 4.35 ? ROT : Math.abs(x) > 4.2 ? BLAU : WEISS; yield* fluegel(K, { x: s * .3, y: 2.1, z: -.86, t: 1.62 }, { x: s * 5.1, y: 2.24, z: -.68, t: 1.18 }, { farbe: wf, seite: s, naht: [4.2, 4.35] });
    yield; K.rod([s * .56, .82, -.18], [s * 2.55, 2.12, -.2], .042, WEISS, { flat: 2.2 });
    yield; leitwerk(K, { x: s * .06, y: 1.56, z: 3.02, t: 1.02 }, { x: s * 1.72, y: 1.58, z: 3.24, t: .72 }, { ruder: RUDER.hoehe, farbe: (i, x) => Math.abs(x) > 1.45 ? ROT : WEISS, naht: [1.45] });
    yield; K.rod([s * .4, .78, .22], [s * 1.12, .24, .36], .05, WEISS, { flat: 2.4 }); K.wheel(s * 1.18, .2, .36, .2, .13); if (!lod) K.ball(.12, .15, .36, s * 1.18, .3, .36, WEISS, { r: .3 });
    yield; K.box(.06, .05, .12, s * 5.15, 2.262, -.36, s < 0 ? '#ff3524' : '#2fe06a', { l: LICHT.pos }); K.box(.05, .04, .06, s * 5.15, 2.262, -.22, '#ffffff', { l: LICHT.blitz });
    K.text(0, 1.9, [s * .372, 1.36, 1.98], [0, s * PI / 2, 0]); K.text(4, 1.25, [s * .578, 1.44, -2.2], [0, s * PI / 2, 0]);
  }
  yield; K.add(flaeche([{ x: -.3, y: 2.1, z: -.86, t: 1.62 }, { x: .3, y: 2.1, z: -.86, t: 1.62 }], { farbe: () => WEISS, k: lod ? 3 : 6 }));
  yield; leitwerk(K, { x: 0, y: 1.52, z: 2.85, t: 1.25 }, { x: 0, y: 2.86, z: 3.55, t: .72 }, { ruder: RUDER.seite, up: true, farbe: (i, x, z, y) => y > 2.35 ? ROT : y > 2.22 ? BLAU : WEISS, naht: [2.22, 2.35] });
  yield; if (!lod) { K.add(flaeche([{ x: 0, y: 1.7, z: 1.7, t: 1.4 }, { x: 0, y: 1.98, z: 2.75, t: .45 }], { up: true, w: 0, d: .05, k: 2, farbe: () => WEISS })); K.box(.7, .08, .5, 0, .84, -.25, '#4a4038', { r: .9 }); K.box(.7, .62, .1, 0, 1.12, .12, '#4a4038', { r: .9, rot: [-.15, 0, 0] }); K.box(1.02, .26, .14, 0, 1.36, -1.3, DUNKEL, { r: .7 }); K.box(.9, .03, 1.7, 0, .72, -.4, '#3a3f43', { r: .9 }); }
  yield; K.rod([0, .82, -2.62], [0, .26, -2.78], .045, GRAU, { r: .3 }); K.wheel(0, .18, -2.8, .18, .12, { c: RUDER.bug, p: [0, .2, -2.7], a: [0, 1, 0] }); if (!lod) K.ball(.11, .14, .32, 0, .29, -2.76, WEISS, { r: .3, c: RUDER.bug, p: [0, .2, -2.7], a: [0, 1, 0] });
  yield; K.ball(.09, .09, .05, -.24, 1.02, -3.39, '#fff6da', { l: LICHT.land }); K.ball(.09, .09, .05, .24, 1.02, -3.39, '#fff6da', { l: LICHT.land }); K.ball(.06, .07, .06, 0, 2.92, 3.86, '#ff2a1c', { l: LICHT.blitz }); if (!lod) K.rod([.24, .9, -2.95], [.28, .64, -2.72], .038, DUNKEL);
  return { K, prop: { r: .95, n: 2, at: [0, 1.2, -3.44], o: { farbe: '#2a2e31' } } };
}

const DOPPEL = [[-2.35, 1.42, .5, .48, .5, 2.1], [-1.9, 1.42, .54, .52, .54, 2.2], [-1.0, 1.44, .5, .52, .56, 2.5], [-.1, 1.46, .44, .5, .56, 2.7], [.8, 1.5, .38, .44, .5, 2.6], [1.9, 1.55, .25, .3, .36, 2.4], [3.35, 1.6, .05, .14, .14, 2.1]];
function* doppel(lod) {
  const K = new Kit(lod), n = lod ? 12 : 26, m = lod ? 12 : 32, loch = (x, y, z, w) => z > .18 && z < .98 && w > 48 && w < 132, FELD = '#b5352a';
  yield; K.add(yield* loftG(DOPPEL, { n, m, farbe: (x, y, z, w) => loch(x, y, z, w) ? null : z < -2.02 ? '#2a2d2f' : z < -1.05 ? '#c9c3b2' : Math.abs(y - 1.5) < .055 ? CREME : z > 2.55 ? CREME : FELD }), null, { r: .3 });
  // Sternmotor
  yield; K.add(new THREE.CylinderGeometry(.66, .69, .62, lod ? 14 : 28, 1, true).rotateX(PI / 2).translate(0, 1.42, -2.12), FELD, { r: .28 }); K.add(new THREE.TorusGeometry(.655, .035, lod ? 4 : 8, lod ? 14 : 28).translate(0, 1.42, -2.43), CREME, { r: .28 }); K.add(new THREE.CylinderGeometry(.2, .26, .36, 14).rotateX(PI / 2).translate(0, 1.42, -2.42), '#6b7378', { r: .35 });
  yield; if (!lod) for (let i = 0; i < 7; i++) { yield; const a = i / 7 * 2 * PI + .2; K.rod([Math.cos(a) * .2, 1.42 + Math.sin(a) * .2, -2.3], [Math.cos(a) * .58, 1.42 + Math.sin(a) * .58, -2.3], .085, '#7d8488', { n: 8, r: .5 }); K.rod([Math.cos(a) * .3, 1.42 + Math.sin(a) * .3, -2.4], [Math.cos(a + .06) * .56, 1.42 + Math.sin(a + .06) * .56, -2.4], .018, '#b0a27a'); }
  const strahl = (i, x, z) => { const a = Math.abs(x), k = Math.floor(a * 1.55 + 0 * z); return a < 1.1 ? FELD : k % 2 ? CREME : FELD; };
  for (const s of [-1, 1]) {
    yield; const o1 = { x: s * .34, y: 2.42, z: -1.22, t: 1.14 }, e1 = { x: s * 3.95, y: 2.5, z: -1.14, t: 1.0 }, o2 = { x: s * .3, y: .98, z: -.62, t: 1.06 }, e2 = { x: s * 3.7, y: 1.14, z: -.54, t: .94 }; yield* fluegel(K, o1, e1, { farbe: strahl, seite: s, q: [.45, .93], d: .1, naht: [1.1, 1.2903, 1.9355, 2.5806, 3.2258, 3.871] }); yield* fluegel(K, o2, e2, { farbe: strahl, seite: s, q: [.45, .93], d: .1, naht: [1.1, 1.2903, 1.9355, 2.5806, 3.2258, 3.871] });
    for (const [a, b] of [[-.98, -.42], [-.42, .16]]) K.rod([s * 2.9, 1.14, a === -.98 ? -.42 : .14], [s * 2.9, 2.44, a === -.98 ? -.98 : -.38], .028, CREME, { flat: 2 }); if (!lod) K.rod([s * 2.9, 1.14, .14], [s * 2.9, 2.42, -.98], .02, CREME);
    yield; K.rod([s * .4, 1.84, -.72], [s * .56, 2.44, -.98], .024, CREME, { flat: 2 }); K.rod([s * .4, 1.86, -.2], [s * .56, 2.44, -.4], .024, CREME, { flat: 2 });
    yield; if (!lod) { K.rod([s * .46, 1.1, -.5], [s * 2.88, 2.42, -.98], .006, '#c9cdd0', { n: 4 }); K.rod([s * .46, 1.1, .1], [s * 2.88, 2.42, -.4], .006, '#c9cdd0', { n: 4 }); K.rod([s * .56, 2.42, -.98], [s * 2.88, 1.16, -.44], .006, '#c9cdd0', { n: 4 }); K.rod([s * .1, 2.35, 2.9], [s * 1.2, 1.68, 2.9], .005, '#c9cdd0', { n: 4 }); }
    yield; K.rod([s * .34, 1.0, -1.35], [s * .92, .32, -1.12], .034, FELD, { flat: 1.8 }); K.rod([s * .34, .98, -.55], [s * .92, .32, -1.05], .028, FELD, { flat: 1.8 }); K.wheel(s * .98, .32, -1.1, .32, .14, { felge: CREME });
    yield; leitwerk(K, { x: s * .05, y: 1.66, z: 2.35, t: 1.0 }, { x: s * 1.38, y: 1.68, z: 2.6, t: .66 }, { ruder: RUDER.hoehe, farbe: (i, x) => Math.abs(x) > .9 ? FELD : CREME, naht: [.9] });
    yield; K.box(.06, .05, .12, s * 3.99, 2.52, -.88, s < 0 ? '#ff3524' : '#2fe06a', { l: LICHT.pos }); K.text(1, 1.35, [s * .335, 1.32, 1.62], [0, s * PI / 2, 0]); K.text(5, 1.15, [s * .51, 1.63, -.62], [0, s * PI / 2, 0]);
  }
  yield; K.add(flaeche([{ x: -.34, y: 2.42, z: -1.22, t: 1.14 }, { x: .34, y: 2.42, z: -1.22, t: 1.14 }], { farbe: () => FELD, d: .1, k: lod ? 3 : 6 })); K.rod([-.92, .32, -1.09], [.92, .32, -1.09], .03, '#555c60');
  yield; leitwerk(K, { x: 0, y: 1.66, z: 2.35, t: 1.15 }, { x: 0, y: 2.62, z: 2.88, t: .62 }, { ruder: RUDER.seite, up: true, tiefe: .5, farbe: (i, x, z, y) => y > 2.25 ? CREME : FELD, naht: [2.25] });
  yield; if (!lod) { K.add(new THREE.TorusGeometry(.34, .035, 6, 20).rotateX(PI / 2).scale(.92, 1, 1.16).translate(0, 1.93, .58), '#4a3024', { r: .9 }); K.box(.56, .5, .08, 0, 1.55, .92, '#5a3b2a', { r: .9, rot: [-.15, 0, 0] }); K.box(.5, .06, .7, 0, 1.18, .6, '#3b2a20', { r: .9 }); K.box(.56, .3, .08, 0, 1.74, .16, '#6b4a30', { r: .6 }); }
  yield; K.glass(new THREE.CylinderGeometry(.3, .36, .24, 10, 1, true, PI - 1.15, 2.3).translate(0, 2.04, .48));
  yield; K.rod([0, 1.48, 2.9], [0, 1.02, 3.2], .03, '#6b7378'); K.wheel(0, .985, 3.22, .11, .07, { c: RUDER.bug, p: [0, 1.05, 3.12], a: [0, 1, 0] }); K.rod([-.16, .92, -1.7], [-.2, .84, -1.1], .04, '#6a5a4a', { r: .4 }); K.rod([.16, .92, -1.7], [.2, .84, -1.1], .04, '#6a5a4a', { r: .4 }); K.ball(.05, .06, .05, 0, 2.68, 3.2, '#ff2a1c', { l: LICHT.blitz }); K.ball(.075, .075, .06, -2.0, 1.065, -.575, '#fff6da', { l: LICHT.land });
  return { K, prop: { r: 1.12, n: 2, at: [0, 1.42, -2.64], o: { farbe: '#8a5a34', spitze: '#d9b25a', haube: '#b98f3c', nase: .22, tiefe: .19 } } };
}

const SEGEL = [[-2.95, .6, .03, .03, .03, 2], [-2.6, .62, .2, .2, .2, 2.1], [-1.9, .67, .31, .36, .36, 2.2], [-1.0, .7, .335, .48, .42, 2.3], [-.2, .71, .33, .45, .42, 2.3], [.7, .72, .25, .31, .31, 2.2], [1.8, .72, .13, .15, .15, 2], [3.9, .72, .08, .1, .09, 2]];
function* segel(lod) {
  const K = new Kit(lod), n = lod ? 10 : 24, m = lod ? 14 : 36, kab = (x, y, z, w) => z > -2.3 && z < -.32 && w < 180 && y > .76 + (z + 2.3) * .025, W = '#f3f1ea';
  yield; K.add(yield* loftG(SEGEL, { n, m, farbe: (x, y, z, w) => kab(x, y, z, w) ? null : z < -2.55 ? ROT : W }), null, { r: .22 }); K.glass(yield* loftG(SEGEL, { n, m, grow: .004, cap: false, farbe: (x, y, z, w) => kab(x, y, z, w) ? '#fff' : null }));
  for (const s of [-1, 1]) {
    const w = { x: s * .24, y: .99, z: -.66, t: .92 }, k = { x: s * 4.6, y: 1.11, z: -.56, t: .74 }, e = { x: s * 7.35, y: 1.33, z: -.34, t: .4 }, f = (i, x) => Math.abs(x) > 6.95 ? ROT : W;
    yield; if (lod) K.add(flaeche([w, k, e], { farbe: f, k: 3 })); else { K.add(flaeche([w, k], { farbe: f, k: 7 })); yield* fluegel(K, k, e, { farbe: f, seite: s, q: [.04, .86], tiefe: .78 }); K.add(flaeche([{ x: s * 7.6, y: 1.35, z: -.24, t: .26 }, { x: s * 7.72, y: 1.69, z: .02, t: .14 }], { farbe: () => ROT, k: 3 })); }
    yield; leitwerk(K, { x: s * .03, y: 1.9, z: 3.55, t: .54 }, { x: s * 1.3, y: 1.94, z: 3.68, t: .32 }, { ruder: RUDER.hoehe, tiefe: .68, farbe: (i, x) => Math.abs(x) > 1.1 ? ROT : W }); K.text(2, 1.3, [s * .165, .75, 1.62], [0, s * PI / 2, 0]); K.text(6, 1.0, [s * .3, .57, -1.7], [0, s * PI / 2, 0]);
  }
  yield; leitwerk(K, { x: 0, y: .7, z: 3.12, t: 1.0 }, { x: 0, y: 1.92, z: 3.5, t: .66 }, { ruder: RUDER.seite, up: true, tiefe: .62, farbe: (i, x, z, y) => y > 1.6 ? ROT : W });
  yield; if (!lod) { K.box(.44, .5, .08, 0, .67, -.62, '#6b2f28', { r: .9, rot: [-.5, 0, 0] }); K.box(.44, .06, .8, 0, .41, -1.1, '#6b2f28', { r: .9 }); K.box(.3, .2, .05, 0, .79, -1.86, DUNKEL, { rot: [.4, 0, 0] }); K.box(.6, .03, .06, 0, 1.14, -.36, W); }
  K.wheel(0, .2, -.32, .2, .12); K.wheel(0, .385, 3.3, .09, .06, { c: RUDER.bug, p: [0, .4, 3.3], a: [0, 1, 0] }); K.box(.2, .16, .5, 0, .33, -.32, W, { r: .3 }); K.rod([0, .4, 3.32], [0, .7, 3.4], .045, W, { flat: 2.4 }); K.ball(.03, .03, .05, 0, 2.0, 3.86, '#ff2a1c', { l: LICHT.blitz }); return { K };
}

const HELI = [[-2.5, 1.18, .12, .12, .12, 2.1], [-2.3, 1.2, .5, .48, .42, 2.3], [-1.7, 1.28, .8, .84, .66, 2.5], [-.8, 1.36, .9, .96, .8, 2.8], [.3, 1.4, .86, .92, .8, 2.8], [1.1, 1.52, .62, .66, .62, 2.6], [1.7, 1.66, .3, .34, .36, 2.3], [2.6, 1.8, .17, .19, .2, 2.1], [5.6, 1.98, .1, .11, .11, 2]];
function* heli(lod) {
  const K = new Kit(lod), n = lod ? 12 : 28, m = lod ? 14 : 38, OR = '#d5782a', A = '#26343c', win = (x, y, z, w) => z < -.2 && z > -2.485 && y > .96 + Math.max(0, z + 1.4) * .16 && !(Math.abs(z + .86) < .05) && !(w > 86 && w < 94 && z < -.9) || z > -.1 && z < .72 && w < 180 && (w < 50 || w > 130) && y > 1.38;
  yield; K.add(yield* loftG(HELI, { n, m, farbe: (x, y, z, w) => win(x, y, z, w) ? null : z < -2.48 ? A : z > 5.1 ? OR : z > 2.5 && z < 2.9 ? OR : z > 1.6 ? '#f2ecdd' : y < .86 ? A : y < 1.0 + (z + 2) * .06 ? '#f2ecdd' : OR }), null, { r: .28 }); K.glass(yield* loftG(HELI, { n, m, grow: .004, cap: false, farbe: (x, y, z, w) => win(x, y, z, w) ? '#fff' : null }));
  yield; K.box(.8, .42, 1.5, 0, 2.42, .42, OR, { b: .12 }); K.box(.5, .3, .6, 0, 2.5, 1.2, A, { b: .08 }); K.rod([0, 2.5, .2], [0, 3.16, .2], .07, '#70787d', { n: 10, r: .3 }); if (!lod) { K.rod([-.16, 2.5, .2], [-.12, 3.0, .2], .02, GRAU); K.rod([.16, 2.5, .2], [.12, 3.0, .2], .02, GRAU); K.rod([.26, 2.5, 1.45], [.3, 2.56, 1.75], .07, '#5a4f44'); K.rod([-.26, 2.5, 1.45], [-.3, 2.56, 1.75], .07, '#5a4f44'); }
  for (const s of [-1, 1]) {
    yield; K.rod([s * 1.05, .06, -1.75], [s * 1.05, .06, 1.5], .055, '#4b5358', { n: 8, r: .5 }); K.rod([s * 1.05, .06, -1.75], [s * 1.05, .24, -2.08], .05, '#4b5358', { n: 8, r: .5 }); for (const z of [-1.05, .75]) K.rod([s * .5, .74, z], [s * 1.05, .08, z], .045, '#4b5358', { flat: 1.6, r: .5 });
    yield; K.add(flaeche([{ x: s * .1, y: 1.95, z: 4.5, t: .5 }, { x: s * .95, y: 1.95, z: 4.58, t: .36 }], { w: 0, k: lod ? 2 : 4, farbe: (i, x) => Math.abs(x) > .75 ? OR : '#f2ecdd' })); K.text(3, 1.4, [s * .19, 1.86, 3.5], [0, s * PI / 2, 0]); K.text(7, .95, [s * .885, 1.12, .2], [0, s * PI / 2, 0]);
    yield; K.box(.05, .05, .08, s * .97, 1.96, 4.66, s < 0 ? '#ff3524' : '#2fe06a', { l: LICHT.pos });
  }
  yield; K.add(flaeche([{ x: 0, y: 1.3, z: 5.35, t: .5 }, { x: 0, y: 1.95, z: 5.1, t: .72 }, { x: 0, y: 2.95, z: 5.62, t: .5 }], { up: true, w: 0, k: lod ? 2 : 4, d: .1, farbe: (i, x, z, y) => y > 2.55 ? '#f2ecdd' : OR }));
  yield; if (!lod) { for (const s of [-.4, .4]) { K.box(.5, .1, .5, s, .98, -.62, '#3a3532', { r: .9 }); K.box(.5, .7, .1, s, 1.3, -.34, '#3a3532', { r: .9, rot: [-.14, 0, 0] }); } K.box(.62, .5, .22, 0, 1.02, -1.86, DUNKEL, { r: .7, rot: [.3, 0, 0] }); K.box(1.5, .04, 2.2, 0, .82, -.7, '#3a3f43', { r: .9 }); }
  yield; K.ball(.12, .1, .12, 0, .62, -1.55, '#fff6da', { l: LICHT.land }); K.ball(.07, .08, .07, 0, 3.02, 5.86, '#ff2a1c', { l: LICHT.blitz }); K.ball(.06, .05, .06, 0, .56, .3, '#ff2a1c', { l: LICHT.blitz }); K.rod([0, .62, 0], [0, .5, 0], .09, '#8d959a');
  return { K, rotor: 1 };
}
function rotorblatt(n, r, t) { const K = new Kit(0); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, g = flaeche([{ x: .55, y: 0, z: -t * .3, t: t * .7 }, { x: .9, y: .01, z: -t * .35, t }, { x: r * .94, y: .05, z: -t * .35, t }, { x: r, y: .05, z: -t * .25, t: t * .8 }], { k: 3, d: .1, farbe: (j) => j === 2 ? '#e8b52a' : '#2b2f32' }); K.add(g.rotateY(a), null, { r: .5 }); K.rod([0, 0, 0], [Math.cos(a) * .62, 0, -Math.sin(a) * .62], .05, '#70787d'); } K.add(new THREE.CylinderGeometry(.13, .16, .2, 12), '#8d959a'); return K.body(); }

/** Korb mit Brenner */
function* korb(lod) {
  const K = new Kit(lod), hell = '#b98d55', dun = '#94693a'; const w = 1.5, d = 1.25, h = 1.1;
  yield; for (const [x, z, a, b] of [[0, -d / 2, w, .07], [0, d / 2, w, .07], [-w / 2, 0, .07, d], [w / 2, 0, .07, d]]) { const r = lod ? 1 : 7; for (let i = 0; i < r; i++) K.box(a + (i % 2 ? .02 : 0), h / r - .006, b + (i % 2 ? .02 : 0), x, .1 + h / r * (i + .5), z, i % 2 ? hell : dun, { r: .92, b: .02 }); }
  yield; K.box(w, .1, d, 0, .06, 0, '#5d4228', { r: .9 }); for (const [x, z, a, b] of [[0, -d / 2, w + .16, .13], [0, d / 2, w + .16, .13], [-w / 2, 0, .13, d + .16], [w / 2, 0, .13, d + .16]]) K.box(a, .12, b, x, h + .12, z, '#6e2f26', { r: .85, b: .04 });
  yield; for (const x of [-1, 1]) for (const z of [-1, 1]) { K.rod([x * w * .46, h, z * d * .46], [x * .42, 2.35, z * .38], .028, '#c9b58a', { r: .8 }); if (!lod) { K.rod([x * .42, 2.35, z * .38], [x * 1.25, 4.6, z * 1.25], .008, '#d8d2c0', { n: 4 }); K.rod([x * .12, 2.35, z * .42], [x * .45, 4.6, z * 1.7], .008, '#d8d2c0', { n: 4 }); } }
  yield; K.box(.96, .05, .06, 0, 2.36, -.38, '#8d959a', { r: .3 }); K.box(.96, .05, .06, 0, 2.36, .38, '#8d959a', { r: .3 }); K.box(.06, .05, .8, -.42, 2.36, 0, '#8d959a', { r: .3 }); K.box(.06, .05, .8, .42, 2.36, 0, '#8d959a', { r: .3 }); K.box(.96, .05, .06, 0, 2.36, 0, '#8d959a', { r: .3 });
  yield; for (const x of [-.2, .2]) { K.add(new THREE.CylinderGeometry(.13, .1, .34, lod ? 8 : 16, 1, true).translate(x, 2.56, 0), '#c3c8ca', { r: .22 }); if (!lod) K.add(new THREE.TorusGeometry(.115, .018, 6, 16).rotateX(PI / 2).translate(x, 2.48, 0), '#8a6b45', { r: .3 }); } if (!lod) { K.add(new THREE.CylinderGeometry(.14, .14, .62, 12).translate(.52, .42, .4), '#c8ccd0', { r: .25 }); K.add(new THREE.CylinderGeometry(.14, .14, .62, 12).translate(-.52, .42, .4), '#c8ccd0', { r: .25 }); K.rod([.52, .72, .4], [.2, 2.4, 0], .012, '#2b2f32', { n: 5 }); K.text(10, 1.0, [0, .72, -d / 2 - .06], [0, PI, 0]); K.text(10, 1.0, [0, .72, d / 2 + .06]); }
  return { K };
}
/** Ballonhülle: Bahnen mit Bauch, Farben in Rautenringen, Rose oben */
function huelle(lod) {
  const B = 24, sub = lod ? 1 : 3, n = B * sub, m = lod ? 16 : 34, prof = []; for (let i = 0; i <= m; i++) { const t = i / m, a = PI * (.955 - .955 * t); const r = 8.6 * Math.sin(a) ** .86, y = 13.1 - 8.6 * Math.cos(a) * (a > PI / 2 ? 1.12 : .98); prof.push([Math.max(r, i === m ? .01 : 1.25 * (1 - t)), y]); }
  prof[0] = [1.35, 4.6]; const P = [], I = [], K = [], F = ['#24475e', '#e9dfc6', '#a83a2d', '#d9a63f']; for (const [r, y] of prof) for (let j = 0; j < n; j++) { const w = j / n * 2 * PI, b = 1 + .028 * Math.abs(Math.sin(w * B / 2)) * Math.min(1, r / 5); P.push(Math.cos(w) * r * b, y, Math.sin(w) * r * b); }
  const col = (i, j) => { const u = i / m, g = Math.floor(j / sub); if (u < .07) return F[0]; if (u > .9) return F[2]; if (u > .84) return F[3]; const zz = Math.abs((g % 4) - 1.5) * .045; if (u > .62 + zz && u < .72 + zz) return F[3]; if (u > .3 + zz && u < .55 + zz) return g % 4 < 2 ? F[1] : F[2]; if (u > .24 + zz && u < .3 + zz) return F[3]; return u > .72 + zz ? F[1] : F[0]; };
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = col(i + .5, j); I.push(a, a + n, b, b, a + n, b + n); K.push(c, c); }
  const g = netz(P, I, K), q = new THREE.CylinderGeometry(1.35, 1.02, 1.15, n, 1, true).translate(0, 4.05, 0).toNonIndexed(); q.deleteAttribute('uv'); const c = new Float32Array(q.attributes.position.count * 3); C.set('#a83a2d'); for (let i = 0; i < c.length; i += 3) c.set([C.r, C.g, C.b], i); q.setAttribute('color', new THREE.BufferAttribute(c, 3)); return mergeGeometries([g, q]);
}

// ---------------------------------------------------------------- Zusammenbau
const geo = new Map();
function* geosG(type) {
  const F = { sportflugzeug: sport, doppeldecker: doppel, gleiter: segel, hubschrauber: heli, ballon: korb, f17 }[type], a = yield* F(0), o = { nah: a.K.body() }; yield; o.glas = a.K.glasses(); o.text = a.schilder ? mergeGeometries(a.schilder) : a.K.texts(); if (a.bogen) o.schrift = a.bogen(); if (a.fahr) o.fahr = a.fahr.body(); yield; o.fern = (yield* F(1)).K.body(); yield; shared(); yield;
  if (a.prop) { o.prop = schraube(a.prop.n, a.prop.r, a.prop.o); o.disc = flirr(a.prop.r, a.prop.n); o.at = a.prop.at; }
  if (type === 'hubschrauber') { o.prop = rotorblatt(3, 5, .3); o.disc = flirr(5, 3, { rand: '#e8b52a', innen: .1, a: .16 }).rotateX(PI / 2); o.at = [0, 3.22, .2]; o.heck = mergeGeometries([rotorblatt(2, .82, .12).rotateZ(PI / 2)]); o.heckAt = [-.2, 2.05, 5.62]; }
  if (type === 'ballon') { yield; o.huelle = huelle(0); yield; o.huelleFern = huelle(1); o.flamme = flamme(); }
  for (const g of Object.values(o)) if (g?.isBufferGeometry) g.userData.shared = true; geo.set(type, o);
}
const offen = new Map();
/** steht das Muster? Dann hat modell() nichts mehr zu rechnen */
export const gebaut = (type) => geo.has(type);
/** baut etwa ms Millisekunden am Muster eines Fliegers weiter. -> true, wenn es schon beim Aufruf fertig war */
export function vorbau(type, ms = 3) {
  if (geo.has(type)) return true; let g = offen.get(type); if (!g) offen.set(type, g = geosG(type)); const t = performance.now();
  do if (g.next().done) { offen.delete(type); break; } while (performance.now() - t < ms); return false;
}
function geos(type) { vorbau(type, Infinity); return geo.get(type); }
function flamme() { const P = [], K = [], I = [], n = 10, r = [[.05, 0, 1, .85], [.13, .25, 1, .8], [.2, .8, .8, .5], [.13, 1.7, .5, .3], [.02, 2.7, .1, 0]]; for (const x of [-.2, .2]) { const o = P.length / 3; for (const [q, y, a] of r) for (let i = 0; i < n; i++) { const w = i / n * 2 * PI; P.push(x + Math.cos(w) * q, 2.7 + y, Math.sin(w) * q); K.push(a > .9 ? .5 : 1, a > .9 ? .65 : .62 + a * .2, a > .9 ? 1 : .2 + .2 * a, a * .85); } for (let j = 0; j < r.length - 1; j++) for (let i = 0; i < n; i++) { const p = o + j * n + i, q = o + j * n + (i + 1) % n; I.push(p, p + n, q, q, p + n, q + n); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(I); return g; }

/** baut das Bild eines Fliegers. -> {root, u (Ruder/Licht), prop, disc, setRpm(0..1, dt), lod(abstand), dispose()} */
export function modell(type) {
  const g = geos(type), S = shared(), m = lack(), root = new THREE.Group(), mk = (q, mm, sh = true) => { const x = new THREE.Mesh(q, mm); x.castShadow = sh; x.receiveShadow = sh; root.add(x); return x; };
  const M = { root, mat: m, u: m.userData.u, nah: mk(g.nah, m), fern: mk(g.fern, m), ang: 0, far: false }; M.fern.visible = false;
  if (g.glas) { M.glas = mk(g.glas, S.glas, false); M.glas.renderOrder = 3; } if (g.text) M.text = mk(g.text, g.schrift ?? S.schrift, false); if (g.fahr) M.fahr = mk(g.fahr, m);
  if (g.prop) { M.prop = mk(g.prop, m); M.prop.position.set(...g.at); M.disc = mk(g.disc, S.scheibe, false); M.disc.position.set(...g.at); M.disc.visible = false; M.disc.renderOrder = 4; } if (g.heck) { M.heck = mk(g.heck, m); M.heck.position.set(...g.heckAt); }
  if (g.huelle) {
    const hm = M.hm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide, emissive: '#ffb469', emissiveIntensity: 0 }); g.huelle.computeBoundingBox(); const hb = g.huelle.boundingBox, gl = (q) => q.toFixed(2); // Glut: von unten nach oben schwächer, in der Farbe des Stoffs
    hm.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vGlut;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvGlut = clamp((position.y - ${gl(hb.min.y)}) / ${gl(hb.max.y - hb.min.y)}, 0., 1.);`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlut;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= (.03 + diffuseColor.rgb * 1.1) * mix(1.35, .3, smoothstep(0., .95, vGlut));'); }; hm.customProgramCacheKey = () => 'ballon2';
    M.huelle = new THREE.Group(); root.add(M.huelle); M.h0 = new THREE.Mesh(g.huelle, hm); M.h1 = new THREE.Mesh(g.huelleFern, hm); for (const h of [M.h0, M.h1]) { h.castShadow = true; M.huelle.add(h); } M.h1.visible = false; M.flamme = mk(g.flamme, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), false); M.flamme.visible = false;
  }
  /** Drehzahl 0..1 und Vorschub */
  M.dreh = (rpm, dt, k = 1) => { if (!M.prop) return; const h = type === 'hubschrauber'; M.ang = (M.ang + rpm * dt * (h ? 34 : 70) * k) % (2 * PI); const fast = rpm > (h ? .5 : .32); M.prop.visible = !fast || h && rpm < .8; M.disc.visible = fast; if (h) { M.prop.rotation.y = M.ang; M.disc.rotation.y = M.ang * .37; if (M.heck) M.heck.rotation.x = M.ang * 3.1; } else { M.prop.rotation.z = -M.ang; M.disc.rotation.z = -M.ang * .31; } };
  /** Fern-Fassung ab 80 m */
  M.lod = (d) => { const f = M.far ? d > 74 : d > 82; if (f === M.far) return; M.far = f; M.nah.visible = !f; M.fern.visible = f; if (M.glas) M.glas.visible = !f; if (M.text) M.text.visible = !f; if (M.heck) M.heck.visible = !f; };
  M.dispose = () => { m.dispose(); M.hm?.dispose(); M.flamme?.material.dispose(); }; return M;
}
export { SPORT, WEISS, ROT, BLAU, CREME };

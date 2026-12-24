// Bootsmodelle, alles im Code gebaut. y = 0 ist die Schwimmlinie, Bug zeigt nach -z. Geometrie je Typ und Farbe nur einmal, Materialien geteilt.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat } from '../gfx/materials.js';

let M;
/** geteilte Materialien aller Boote und Stege */
export function mats() {
  return M ??= {
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .06 }),
    matt: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86 }),
    glass: mat('glass'),
    light: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    // unsichtbarer Deckel: hält das (durchsichtig gezeichnete) Wasser aus dem Bootsinneren
    lid: new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, side: THREE.DoubleSide }),
  };
}
const V = (x, y, z) => new THREE.Vector3(x, y, z), _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

// ---------------------------------------------------------------- Baukasten
/** sammelt gefärbte Teile je Material und fasst sie zusammen */
export class Kit {
  constructor() { this.b = {}; }
  /** o: {p:[x,y,z], r:[x,y,z], s:[x,y,z]|zahl, far:false (nur nah)} */
  add(to, geo, color, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (color != null) { _c.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    if (o.p || o.r || o.s != null) { const s = o.s == null ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s]; _m.compose(V(...(o.p ?? [0, 0, 0])), _q.setFromEuler(_e.set(...(o.r ?? [0, 0, 0]))), V(...s)); g.applyMatrix4(_m); }
    (this.b[to] ??= []).push({ g, far: o.far !== false }); return this;
  }
  /** Teil links und rechts */
  both(to, geo, color, o = {}) { const p = o.p ?? [0, 0, 0], r = o.r ?? [0, 0, 0]; this.add(to, geo, color, o); return this.add(to, geo, color, { ...o, p: [-p[0], p[1], p[2]], r: [r[0], -r[1], -r[2]] }); }
  /** fasst zusammen, ein Material je Schritt */
  *fassen() { const r = {}; for (const [k, l] of Object.entries(this.b)) { r[k] = mergeGeometries(l.map((q) => q.g)); yield; } const f = Object.entries(this.b).filter(([k]) => k !== 'light').flatMap(([k, l]) => l.filter((q) => q.far && (k !== 'glass')).map((q) => q.g)); if (f.length) r.far = mergeGeometries(f); return r; }
  out() { const g = this.fassen(); let q; while (!(q = g.next()).done); return q.value; }
}
/** Quader mit Fase c */
export function cbox(w, h, d, c = .03) {
  c = Math.min(c, w * .49, h * .49, d * .49); const a = [w / 2, h / 2, d / 2], P = (s, k) => a.map((v, i) => s[i] * (i === k ? v : v - c)), out = [];
  const tri = (p, q, r) => { const n = V(...q).sub(V(...p)).cross(V(...r).sub(V(...p))), m = V(p[0] + q[0] + r[0], p[1] + q[1] + r[1], p[2] + q[2] + r[2]); n.dot(m) >= 0 ? out.push(...p, ...q, ...r) : out.push(...p, ...r, ...q); }, quad = (p, q, r, s) => { tri(p, q, r); tri(p, r, s); };
  for (let k = 0; k < 3; k++) { const i = (k + 1) % 3, j = (k + 2) % 3, S = (x, y, z) => { const s = []; s[k] = x; s[i] = y; s[j] = z; return s; };
    for (const x of [-1, 1]) { quad(P(S(x, -1, -1), k), P(S(x, 1, -1), k), P(S(x, 1, 1), k), P(S(x, -1, 1), k)); for (const y of [-1, 1]) quad(P(S(x, y, -1), k), P(S(x, y, 1), k), P(S(x, y, 1), i), P(S(x, y, -1), i)); } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(P([x, y, z], 0), P([x, y, z], 1), P([x, y, z], 2));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.computeVertexNormals(); return g;
}
const cyl = (r, h, n = 8, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n), ball = (r, a = 12, b = 8) => new THREE.SphereGeometry(r, a, b);
/** Stange von a nach b */
export function rod(a, b, r = .02, n = 6) { const A = V(...a), B = V(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), n, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); const m = A.add(B).multiplyScalar(.5); g.translate(m.x, m.y, m.z); return g; }
/** Rohr mit wechselndem Radius durch Punkte */
function tube(pts, rad, n = 18, k = 10) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), f = c.computeFrenetFrames(n, false), pos = [], idx = [], p = V();
  for (let i = 0; i <= n; i++) { c.getPoint(i / n, p); const u = i / n * (rad.length - 1), j = Math.min(rad.length - 2, u | 0), r = rad[j] + (rad[j + 1] - rad[j]) * (u - j); for (let a = 0; a < k; a++) { const t = a / k * Math.PI * 2, x = Math.cos(t) * r, y = Math.sin(t) * r, N = f.normals[i], B = f.binormals[i]; pos.push(p.x + N.x * x + B.x * y, p.y + N.y * x + B.y * y, p.z + N.z * x + B.z * y); } }
  for (let i = 0; i < n; i++) for (let a = 0; a < k; a++) { const q = i * k + a, w = i * k + (a + 1) % k; idx.push(q, q + k, w, w, q + k, w + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** freie Dreiecke/Vierecke, beidseitig */
function sheet(...quads) { const o = []; for (const [a, b, c, d] of quads) { o.push(...a, ...b, ...c); if (d) o.push(...a, ...c, ...d); o.push(...a, ...c, ...b); if (d) o.push(...a, ...d, ...c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); g.computeVertexNormals(); return g; }
/** Spantenwerte [z, halbe Breite, Kiel-y, Kante-y] glatt zwischen den Stützstellen */
function station(st, t) { const n = st.length - 1, u = Math.max(0, Math.min(n, t * n)), i = Math.min(n - 1, u | 0), f = u - i, g = (k) => st[Math.max(0, Math.min(n, k))]; return st[0].map((_, j) => { const a = g(i - 1)[j], b = g(i)[j], c = g(i + 1)[j], d = g(i + 2)[j]; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }); }
const atZ = (st, z) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; station(st, m)[0] < z ? a = m : b = m; } return station(st, (a + b) / 2); };
/** Rumpfschale. sec: [[u, v], ...] vom Kiel zur Kante; col: Farbe je Gurt; inset: Innenschale (um inset kleiner, nach innen gerichtet, nicht unter floor) */
function shell(st, sec, col, { n = 16, inset = 0, floor = -9, z0 = -99, z1 = 99, crease = .5, cap = true } = {}) {
  const m = sec.length, rings = [], pos = [], cs = [], C = (Array.isArray(col) ? col : [col]).map((c) => new THREE.Color(c));
  for (let i = 0; i <= n; i++) { let q = station(st, i / n); if (z0 > -99 || z1 < 99) { const a = Math.max(z0, st[0][0]), b = Math.min(z1, st[st.length - 1][0]); q = atZ(st, a + (b - a) * i / n); } const [z, b, k, s] = q, r = []; for (let j = 1 - m; j < m; j++) { const [u, v] = sec[Math.abs(j)]; r.push([Math.sign(j) * Math.max(0, b - inset) * u, Math.max(floor, k + inset + (s - k - inset) * v), z]); } rings.push(r); }
  const tri = (a, b, c, k) => { inset ? pos.push(...a, ...b, ...c) : pos.push(...a, ...c, ...b); const q = C[Math.min(k, C.length - 1)]; for (let i = 0; i < 3; i++) cs.push(q.r, q.g, q.b); };
  for (let i = 0; i < n; i++) for (let j = 0; j < 2 * m - 2; j++) { const a = rings[i][j], b = rings[i][j + 1], c = rings[i + 1][j + 1], d = rings[i + 1][j], k = j < m - 1 ? m - 2 - j : j - m + 1; tri(a, d, b, k); tri(b, d, c, k); }
  if (cap) for (const [r, back] of [[rings[n], 1], [rings[0], 0]]) for (let j = 0; j < m - 1; j++) { const a = r[m - 1 - j], b = r[m - 1 + j], c = r[m + j], d = r[m - 2 - j]; if (back) { tri(a, c, b, j); tri(a, d, c, j); } else { tri(a, b, c, j); tri(a, c, d, j); } } // Spiegel und Bug, waagrecht gestreift wie der Rumpf
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); return toCreasedNormals(g, crease);
}
/** Kantenleiste entlang der Bordkante (beide Seiten, optional Heck) */
function rim(st, w, h, { n = 16, out = .02, stern = true, z0 = -99, dy = 0 } = {}) {
  const pos = [], q = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (const sd of [-1, 1]) { let p; for (let i = 0; i <= n; i++) { const s = station(st, i / n); if (s[0] < z0) continue; const [z, b, , y] = s, B = Math.max(b, .01) + out, I = Math.max(.001, B - w), r = [[sd * B, y - h / 2 + dy, z], [sd * B, y + h / 2 + dy, z], [sd * I, y + h / 2 + dy, z], [sd * I, y - h / 2 + dy, z]]; if (p) for (let k = 0; k < 4; k++) { const l = (k + 1) % 4; sd > 0 ? q(p[k], p[l], r[l], r[k]) : q(p[k], r[k], r[l], p[l]); } p = r; } }
  if (stern) { const [z, b, , y] = st[st.length - 1], a = cbox(b * 2 + out * 2, h, w, .01); a.translate(0, y + dy, z - w / 2 + out); pos.push(...a.attributes.position.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return toCreasedNormals(g, .5);
}
/** Deck zwischen den Bordkanten von z0 bis z1, Wölbung bow, optional feste Höhe y */
function plate(st, z0, z1, { inset = 0, y, bow = 0, n = 10, m = 4, dy = 0 } = {}) {
  const R = [], pos = []; for (let i = 0; i <= n; i++) { const [z, b, , s] = atZ(st, z0 + (z1 - z0) * i / n), B = Math.max(.001, b - inset); R.push(Array.from({ length: m + 1 }, (_, j) => { const u = j / m * 2 - 1; return [B * u, (y ?? s) + dy + bow * (1 - u * u) * Math.min(1, B), z]; })); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = R[i][j], b = R[i][j + 1], c = R[i + 1][j + 1], d = R[i + 1][j]; pos.push(...a, ...d, ...b, ...b, ...d, ...c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return toCreasedNormals(g, .5);
}
/** Geländer: pts [[x,y,z],...], Höhe h */
function railing(k, to, pts, h, col, { r = .022, every = 1.6, mid = 1, far = false } = {}) {
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / every)), up = (p, d) => [p[0], p[1] + d, p[2]];
    k.add(to, rod(up(a, h), up(b, h), r * 1.25, 6), col, { far }); for (let m = 1; m <= mid; m++) k.add(to, rod(up(a, h * m / (mid + 1)), up(b, h * m / (mid + 1)), r * .6, 4), col, { far: false });
    for (let j = i > 1 ? 1 : 0; j <= n; j++) { const t = j / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; k.add(to, rod(p, up(p, h), r, 5), col, { far: false }); } }
}
const ROUND = [[0, 0], [.34, .05], [.63, .2], [.85, .45], [.96, .72], [1, 1]], CHINE = [[0, 0], [.46, .15], [.86, .33], [.92, .42], [.97, .7], [1, 1]], BOX = [[0, 0], [.8, 0], [.96, .06], [1, .2], [1, .55], [1, .8], [1, 1]];
const WOOD = '#a9753f', WOOD2 = '#8a5a30', DARK = '#23282c', CREAM = '#efe6d2', STEEL = '#b8bec2', WHITE = '#f3f1ea';

// ---------------------------------------------------------------- einzelne Boote. Rückgabe: { body: Kit, parts: {name: {k: Kit, p:[x,y,z]}}, lid }
/** Riemen: Drehpunkt = Dolle, Blatt nach +x */
function oar(len = 1.95, inb = .6) { const k = new Kit(); k.add('matt', rod([-inb, 0, 0], [len, 0, 0], .022, 7), WOOD); k.add('matt', rod([-inb, 0, 0], [-inb + .2, 0, 0], .03, 7), WOOD2); k.add('matt', cbox(.62, .17, .028, .012), '#d8503a', { p: [len + .2, 0, 0] }); k.add('matt', cbox(.16, .172, .03, .012), WHITE, { p: [len + .1, 0, 0] }); k.add('matt', cyl(.034, .07, 8), DARK, { p: [0, 0, 0], r: [0, 0, Math.PI / 2] }); return k; }
const SEATST = { ruderboot: [[-2.15, .03, .2, .7], [-1.75, .36, -.06, .58], [-.9, .64, -.15, .47], [.1, .73, -.17, .43], [1.1, .66, -.14, .45], [1.95, .46, -.02, .54]], kanu: [[-2.45, .02, .1, .62], [-2.1, .16, -.08, .5], [-1.2, .37, -.12, .36], [0, .44, -.13, .32], [1.2, .37, -.12, .36], [2.1, .16, -.08, .5], [2.45, .02, .1, .62]], motor: [[-2.95, .05, .42, .98], [-2.45, .46, .02, .95], [-1.45, .93, -.24, .88], [0, 1.09, -.34, .8], [1.4, 1.1, -.34, .74], [2.6, 1.02, -.3, .72]], jet: [[-1.6, .04, .28, .6], [-1.15, .36, -.04, .58], [-.3, .54, -.2, .47], [.7, .56, -.22, .38], [1.5, .5, -.16, .36]], schwan: [[-1.75, .2, .12, .6], [-1.3, .7, -.16, .62], [-.3, 1, -.24, .56], [.8, .93, -.22, .6], [1.55, .55, .02, .84], [2.05, .1, .55, 1.2]] };
// Jedes Boot ist ein Generator: an jedem yield darf vorbau() Pause machen und im nächsten Bild weiterbauen.
const BUILD = {
  *ruderboot(col = '#2f6b4f') {
    const k = new Kit(), st = SEATST.ruderboot; k.add('paint', shell(st, ROUND, ['#7c3b2c', '#7c3b2c', col, col, WHITE], { crease: .12 }), null); k.add('matt', shell(st, ROUND, [WOOD2, WOOD, WOOD], { inset: .035, floor: .06, crease: .3 }), null); k.add('matt', rim(st, .075, .055), WOOD2);
    yield; k.add('matt', plate(st, -1.6, 1.86, { inset: .18, y: .07, n: 6 }), '#b98a52'); for (let i = -2; i <= 2; i++) k.add('matt', cbox(.025, .012, 3.1, .004), WOOD2, { p: [i * .17, .076, .1], far: false });
    yield; for (const [z, w] of [[-.95, 1.16], [.12, 1.36], [1.15, 1.2]]) { k.add('matt', cbox(w, .035, .27, .012), WOOD, { p: [0, .3, z] }); k.add('matt', cbox(.05, .22, .2, .01), WOOD2, { p: [0, .18, z], far: false }); }
    yield; k.add('matt', plate(st, -2.1, -1.45, { inset: .04, dy: -.02, bow: .04 }), WOOD); k.add('matt', cbox(.05, .85, .07, .015), WOOD2, { p: [0, .38, -2.13], r: [-.32, 0, 0] });
    yield; for (let z = -1.2; z < 1.8; z += .42) { const [, b, , s] = atZ(st, z); k.both('matt', cbox(.02, s - .17, .035, .006), WOOD2, { p: [b * .94 - .05, .07 + s / 2, z], r: [0, 0, -.25], far: false }); }
    yield; k.both('paint', cyl(.02, .1, 6), STEEL, { p: [.74, .5, .47], far: false }); k.add('matt', new THREE.TorusGeometry(.12, .025, 5, 12), '#c9b48a', { p: [.2, .1, -1.35], r: [Math.PI / 2, 0, 0], far: false });
    yield; return { k, lid: plate(st, -2, 1.92, { inset: .03, dy: -.05, n: 8, m: 1 }), parts: { oarR: { k: oar(), p: [.76, .53, .47] }, oarL: { k: oar(), p: [-.76, .53, .47], flip: true } } };
  },
  *kanu(col = '#c23b2a') {
    const k = new Kit(), st = SEATST.kanu; k.add('paint', shell(st, ROUND, [col, col, col, col, CREAM], { n: 20, crease: .12, cap: false }), null); k.add('matt', shell(st, ROUND, [WOOD, WOOD], { n: 20, inset: .02, floor: .03, crease: .3, cap: false }), null); k.add('matt', rim(st, .045, .035, { n: 20, stern: false }), WOOD2); k.add('matt', plate(st, -1.9, 1.9, { inset: .13, y: .035, n: 8 }), '#b98a52');
    yield; for (const z of [-1.05, .95]) k.add('matt', cbox(.72, .025, .24, .008), '#d9bd84', { p: [0, .25, z] }); for (const z of [-.25, .5]) k.add('matt', rod([-.42, .31, z], [.42, .31, z], .018, 6), WOOD, { far: false });
    yield; k.add('matt', plate(st, -2.42, -1.95, { inset: .01 }), WOOD2); k.add('matt', plate(st, 1.95, 2.42, { inset: .01 }), WOOD2); k.add('matt', cyl(.1, .3, 9), '#2d5f8b', { p: [.05, .14, .25], r: [Math.PI / 2, 0, .2], far: false });
    yield; const p = new Kit(); p.add('matt', rod([-1.2, 0, 0], [1.2, 0, 0], .017, 6), WOOD); for (const x of [-1.2, 1.2]) { p.add('matt', cbox(.46, .17, .022, .01), '#e2a23c', { p: [x, 0, 0] }); p.add('matt', cbox(.1, .172, .024, .01), WHITE, { p: [x * .84, 0, 0] }); } // Doppelpaddel
    yield; return { k, lid: plate(st, -1.95, 1.95, { inset: .02, dy: -.04, n: 10, m: 1 }), parts: { paddle: { k: p, p: [0, .33, .1], r: [0, 1.45, 0] } } };
  },
  *tretboot(col = '#f6f4ee') { // Schwan. Manche tragen ein Barett, schließlich ist der Schwan Luthers Wappentier.
    const barett = col.endsWith('!'), c = col.replace('!', ''), k = new Kit(), st = SEATST.schwan, sh = '#dfe1df'; k.add('paint', shell(st, ROUND, ['#c9ced0', c, c, c, c], { n: 20, crease: .9 }), null); k.add('paint', rim(st, .13, .1, { n: 20, out: .03, stern: false }), c); k.add('matt', shell(st, ROUND, ['#7fa6b8', '#9dbccb'], { inset: .07, floor: .08, z0: -.95, z1: .95, crease: .3 }), null); k.add('matt', plate(st, -.9, .9, { inset: .22, y: .09, n: 5 }), '#6f97aa');
    yield; k.add('paint', plate(st, -1.74, -.9, { inset: .05, bow: .12, n: 8, m: 6 }), c); k.add('paint', plate(st, .9, 2.02, { inset: .04, bow: .16, n: 8, m: 6 }), c);
    yield; for (const [x, y, z, l, h, t] of [[1.02, .66, .25, 1.15, .4, .1], [1.08, .55, .45, 1.05, .32, .09], [1.02, .82, .1, .9, .3, .09]]) k.both('paint', ball(1, 14, 8), y > .7 ? c : sh, { p: [x, y, z], s: [t, h, l], r: [.16, -.06, .12] }); for (const [x, z, h] of [[0, 1.98, .34], [.16, 1.9, .27], [-.16, 1.9, .27]]) k.add('paint', new THREE.ConeGeometry(.12, h * 2, 7), c, { p: [x, 1.15, z], r: [.75, 0, 0] });
    yield; k.add('paint', tube([[0, .5, -1.1], [0, .95, -1.6], [0, 1.45, -1.62], [0, 1.95, -1.3], [0, 2.3, -1.42], [0, 2.32, -1.7]], [.36, .26, .185, .16, .165, .15], 22, 12), c); k.add('paint', ball(.21, 14, 10), c, { p: [0, 2.3, -1.68], s: [.88, .92, 1.15] });
    yield; k.add('paint', new THREE.ConeGeometry(.095, .4, 8), '#e8862c', { p: [0, 2.24, -2.04], r: [-Math.PI / 2 - .2, 0, 0], s: [1, 1, .7] }); k.add('paint', ball(.07, 8, 6), '#1d1d1f', { p: [0, 2.35, -1.9] }); k.both('paint', ball(.034, 8, 6), '#121214', { p: [.15, 2.36, -1.8], far: false });
    yield; if (barett) { k.add('matt', cyl(.24, .07, 14, .27), '#1c1c20', { p: [0, 2.46, -1.64], r: [.12, 0, .1] }); k.add('matt', ball(.27, 14, 6), '#1c1c20', { p: [.02, 2.49, -1.63], s: [1, .3, 1], r: [.12, 0, .1] }); }
    yield; k.both('matt', cbox(.62, .12, .5, .05), '#d4553d', { p: [.36, .3, .42] }); k.both('matt', cbox(.6, .5, .1, .045), '#d4553d', { p: [.36, .58, .7], r: [.16, 0, 0] }); k.add('paint', rod([0, .1, -.2], [0, .62, -.05], .022), STEEL, { far: false }); k.add('matt', ball(.05, 8, 6), DARK, { p: [0, .64, -.05], far: false });
    yield; const w = new Kit(); w.add('matt', cyl(.06, .8, 8), DARK, { r: [0, 0, Math.PI / 2] }); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; w.add('paint', cbox(.72, .16, .025, .01), '#3f7ea6', { p: [0, Math.cos(a) * .24, Math.sin(a) * .24], r: [a, 0, 0] }); }
    yield; const pd = new Kit(); for (const x of [-.44, -.28, .28, .44]) { const s = x === -.44 || x === .28 ? 1 : -1; pd.add('matt', cbox(.12, .03, .09, .01), DARK, { p: [x, .11 * s, 0] }); pd.add('paint', rod([x, 0, 0], [x, .11 * s, 0], .012), STEEL); } pd.add('paint', rod([-.5, 0, 0], [.5, 0, 0], .015), STEEL);
    yield; return { k, lid: plate(st, -.93, .93, { inset: .06, dy: -.05, n: 6, m: 1 }), parts: { wheel: { k: w, p: [0, .02, 1.72] }, pedals: { k: pd, p: [0, .26, -.28] } } };
  },
  *motorboot(col = '#1f5f8f') {
    const k = new Kit(), st = SEATST.motor; k.add('paint', shell(st, CHINE, ['#31373b', '#31373b', col, WHITE, WHITE], { n: 20, crease: .35 }), null); k.add('matt', rim(st, .06, .05, { n: 20, out: .035 }), DARK); k.add('paint', plate(st, -2.93, -.55, { inset: .02, bow: .1, n: 10, m: 6 }), WHITE); k.add('paint', shell(st, CHINE, ['#e9e4d8', '#e9e4d8'], { inset: .13, floor: .12, z0: -.6, z1: 2.35, crease: .4 }), null); k.add('matt', plate(st, -.6, 2.35, { inset: .16, y: .125, n: 5 }), '#a98257');
    yield; for (const s of [-1, 1]) k.add('paint', sheet([[s * .98, .83, -.6], [s * 1.12, .77, .6], [s * .95, .78, .6], [s * .84, .84, -.6]], [[s * 1.12, .77, .6], [s * 1.05, .745, 2.5], [s * .87, .745, 2.5], [s * .95, .78, .6]]), WHITE); k.add('paint', cbox(1.9, .08, .34, .03), WHITE, { p: [0, .72, 2.46] });
    yield; k.add('paint', cbox(1.66, .42, .34, .08), WHITE, { p: [0, .68, -.5] }); k.add('matt', cbox(1.4, .2, .1, .04), DARK, { p: [0, .82, -.31], r: [-.5, 0, 0] }); // Armaturen
    yield; const W = [[-.86, .9, -.42], [-.62, .93, -1.12], [.62, .93, -1.12], [.86, .9, -.42]], T = [[-.76, 1.34, -.12], [-.54, 1.38, -.68], [.54, 1.38, -.68], [.76, 1.34, -.12]]; for (let i = 0; i < 3; i++) { k.add('glass', sheet([W[i], W[i + 1], T[i + 1], T[i]]), null); k.add('paint', rod(T[i], T[i + 1], .02), STEEL); k.add('paint', rod(W[i], W[i + 1], .016), DARK); } for (let i = 0; i < 4; i++) k.add('paint', rod(W[i], T[i], .018), STEEL);
    yield; k.both('matt', cbox(.52, .14, .5, .05), CREAM, { p: [.42, .46, .42] }); k.both('matt', cbox(.52, .56, .13, .055), CREAM, { p: [.42, .75, .69], r: [.14, 0, 0] }); k.both('matt', cbox(.36, .3, .02, .01), col, { p: [.42, .77, .615], r: [.14, 0, 0], far: false }); k.both('paint', cyl(.06, .3, 8), STEEL, { p: [.42, .27, .42], far: false });
    yield; k.add('matt', cbox(1.6, .3, .5, .06), CREAM, { p: [0, .3, 1.95] }); k.add('matt', cbox(1.62, .36, .12, .05), CREAM, { p: [0, .62, 2.2], r: [.12, 0, 0] }); k.add('matt', cbox(1.5, .03, .06, .01), col, { p: [0, .46, 1.72], far: false });
    yield; railing(k, 'paint', [[-.62, .9, -1.6], [-.3, .98, -2.5], [0, 1, -2.82], [.3, .98, -2.5], [.62, .9, -1.6]], .24, STEEL, { mid: 0, r: .016, every: .7 }); k.both('paint', cbox(.05, .05, .2, .015), STEEL, { p: [.86, .82, 2.2], far: false });
    yield; k.add('paint', rod([-.8, .7, 2.4], [-.8, 1.7, 2.4], .014), STEEL, { far: false }); k.add('light', ball(.035, 8, 6), '#fff6df', { p: [-.8, 1.72, 2.4] }); k.add('light', ball(.03, 8, 6), '#22e07a', { p: [.24, 1.03, -2.5] }); k.add('light', ball(.03, 8, 6), '#ff3d2e', { p: [-.24, 1.03, -2.5] }); k.both('light', cbox(.12, .05, .03, .012), '#fff2cc', { p: [.3, .74, -2.66], r: [0, .75, 0] });
    yield; const o = new Kit(); o.add('paint', cbox(.4, .5, .56, .11), '#24292d', { p: [0, .42, .16] }); o.add('paint', cbox(.41, .1, .5, .04), col, { p: [0, .5, .16] }); o.add('paint', cbox(.14, .85, .24, .05), '#2d3338', { p: [0, -.22, .17] }); o.add('paint', cbox(.3, .025, .42, .01), '#2d3338', { p: [0, -.42, .22] }); o.add('paint', ball(.1, 10, 8), '#2d3338', { p: [0, -.62, .18], s: [.8, .9, 2.1] }); for (let i = 0; i < 3; i++) o.add('paint', cbox(.09, .16, .02, .008), STEEL, { p: [Math.sin(i * 2.09) * .1, -.62 + Math.cos(i * 2.09) * .1, .42], r: [0, .5, -i * 2.09] });
    yield; const w = new Kit(); w.add('matt', new THREE.TorusGeometry(.17, .02, 6, 18), DARK); for (let i = 0; i < 3; i++) w.add('paint', rod([0, 0, 0], [Math.sin(i * 2.09) * .16, Math.cos(i * 2.09) * .16, 0], .012, 5), STEEL);
    yield; return { k, lid: plate(st, -.6, 2.4, { inset: .12, dy: -.03, n: 6, m: 1 }), parts: { motor: { k: o, p: [0, .5, 2.66] }, lenkrad: { k: w, p: [-.42, .87, -.2], r: [-.5, 0, 0] } } };
  },
  *jetski(col = '#e8b21e') {
    const k = new Kit(), st = SEATST.jet; k.add('paint', shell(st, CHINE, [DARK, DARK, col, col, WHITE], { n: 14, crease: .4 }), null); k.add('matt', rim(st, .06, .05, { out: .03, n: 14 }), DARK); k.add('matt', plate(st, -1.58, 1.48, { inset: .02, n: 12, bow: .02 }), '#3a4146');
    yield; const h = [[-1.62, .05, .5, .62], [-1.2, .33, .5, .82], [-.7, .36, .5, .96], [-.35, .24, .5, 1.0]]; k.add('paint', shell(h, ROUND.map(([u, v]) => [1 - (1 - u) * .2 - v * .55 * (v > .9 ? 1 : v), v]), [col, col, col, WHITE, WHITE], { n: 10, crease: .7, cap: true }), null); k.add('paint', plate(h.map(([z, b, a, y]) => [z, b * .46, a, y]), -1.6, -.36, { n: 8, bow: .05 }), WHITE);
    yield; k.add('paint', cbox(.42, .34, 1.35, .1), col, { p: [0, .56, .45] }); k.add('matt', cbox(.36, .14, .72, .06), DARK, { p: [0, .78, .1], r: [.05, 0, 0] }); k.add('matt', cbox(.38, .16, .62, .065), DARK, { p: [0, .82, .78], r: [-.1, 0, 0] }); k.add('matt', cbox(.2, .03, .5, .01), col, { p: [0, .905, .78], r: [-.1, 0, 0], far: false }); k.add('glass', sheet([[-.2, .98, -.75], [.2, .98, -.75], [.15, 1.2, -.52], [-.15, 1.2, -.52]]), null);
    yield; k.add('paint', cbox(.3, .1, .12, .03), DARK, { p: [0, .3, 1.55], far: false }); k.both('light', cbox(.12, .05, .04, .015), '#fff2cc', { p: [.17, .76, -1.32], r: [0, -.5, 0] }); k.add('light', cbox(.22, .04, .03, .01), '#ff3d2e', { p: [0, .62, 1.14] }); k.both('paint', cbox(.12, .08, .03, .015), DARK, { p: [.36, 1.0, -.66], far: false });
    yield; const b = new Kit(); b.add('paint', rod([0, -.18, .02], [0, .06, 0], .04), DARK); b.add('matt', rod([-.36, .06, .06], [0, .08, 0], .02), DARK); b.add('matt', rod([.36, .06, .06], [0, .08, 0], .02), DARK); b.both('matt', rod([.24, .063, .04], [.38, .058, .065], .03), col); b.add('matt', cbox(.2, .07, .1, .03), DARK, { p: [0, .09, 0] });
    yield; return { k, parts: { lenker: { k: b, p: [0, 1.0, -.36] } } };
  },
  *floss() {
    const k = new Kit(); for (let i = -4; i <= 4; i++) k.add('matt', cyl(.21, 5.6 + (i * 7 % 3) * .12, 9, .19), i % 2 ? '#7d5c3c' : '#8a6844', { p: [i * .39, -.02, (i * 5 % 3) * .06], r: [Math.PI / 2, i, 0] }); for (const z of [-2.1, 0, 2.1]) k.add('matt', cbox(3.5, .1, .14, .03), '#6b4d30', { p: [0, .2, z] });
    yield; for (let i = 0; i < 19; i++) k.add('matt', cbox(3.3 + (i * 7 % 5) * .03, .05, .255, .012), ['#b58a58', '#a97d4c', '#bf955f'][i % 3], { p: [(i % 2) * .02, .275, -2.5 + i * .278] });
    yield; k.add('matt', rod([0, .3, 1.35], [0, 2.25, 1.35], .035), WOOD2); k.add('matt', new THREE.ConeGeometry(1.35, .5, 8), '#d4553d', { p: [0, 2.35, 1.35] }); k.add('matt', new THREE.ConeGeometry(1.36, .1, 8, 1, true), CREAM, { p: [0, 2.12, 1.35] }); // Schirm
    yield; k.both('matt', cbox(.38, .42, 1.2, .03), WOOD, { p: [1.25, .5, 1.3] }); k.add('matt', cyl(.27, .62, 12, .27), WOOD2, { p: [-.75, .6, 2.1] }); k.add('paint', cyl(.28, .05, 12), DARK, { p: [-.75, .48, 2.1] }); k.add('paint', cyl(.28, .05, 12), DARK, { p: [-.75, .75, 2.1] }); k.add('matt', cbox(.62, .36, .4, .03), '#caa24e', { p: [.7, .48, 2.15] }); for (let i = 0; i < 4; i++) k.add('paint', cyl(.035, .22, 7, .022), '#5b3a1e', { p: [.5 + i * .13, .72, 2.15], far: false });
    yield; k.add('matt', rod([-1.5, .3, -2.35], [-1.5, 1.9, -2.35], .03), WOOD2); k.add('matt', sheet([[-1.5, 1.88, -2.35], [-1.5, 1.42, -2.35], [-1.5, 1.5, -1.65], [-1.5, 1.82, -1.65]]), '#d8a92f'); k.add('light', ball(.07, 8, 6), '#ffd98a', { p: [0, 1.95, 1.35] });
    yield; const s = new Kit(); s.add('matt', rod([0, -2.6, 0], [0, 1.3, 0], .032, 7), WOOD); s.add('matt', cbox(.16, .5, .03, .01), WOOD2, { p: [0, -2.4, 0] }); return { k, parts: { stake: { k: s, p: [1.35, 1.3, -1.6] } } };
  },
  // 30 m Ausflugsschiff: Hauptdeck 1,2 m, Salon mit Glas, Sonnendeck 3,65 m, Treppe am Heck
  *fahrgastschiff(col = '#1d4f66') {
    const k = new Kit(), D = 1.2, S = 3.65, st = SHIP; k.add('paint', shell(st, BOX, ['#8c3b2d', '#8c3b2d', '#8c3b2d', col, WHITE, col], { n: 26, crease: .45 }), null); k.add('matt', plate(st, -14.9, 14.9, { inset: .02, y: D, n: 22, m: 1 }), '#b9966a'); k.add('paint', rim(st, .1, .1, { n: 26, out: .06, dy: .02 }), WHITE); k.add('matt', rim(st, .1, .12, { n: 26, out: .1, dy: -.42 }), DARK);
    yield; for (let i = -6; i <= 6; i++) k.add('matt', cbox(.02, .006, i > -5 && i < 5 ? 26 : 22, .002), '#8c6f4b', { p: [i * .43, D + .006, .6], far: false });
    // Salon: x ±2.15, z -6.2 .. 8
    yield; const zb = -6.2, zh = 8, zm = (zb + zh) / 2, L = zh - zb; k.both('paint', cbox(.09, .8, L, .02), WHITE, { p: [2.15, D + .4, zm] }); for (const z of [zb, zh]) k.add('paint', cbox(4.3, .8, .09, .02), WHITE, { p: [0, D + .4, z] }); k.both('paint', cbox(.09, .28, L, .02), WHITE, { p: [2.15, D + 2.2, zm] }); k.both('glass', cbox(.03, 1.3, L - .1, .005), null, { p: [2.15, D + 1.43, zm] }); for (const z of [zb, zh]) { k.add('glass', cbox(4.2, 1.3, .03, .005), null, { p: [0, D + 1.43, z] }); k.add('paint', cbox(4.3, .28, .09, .02), WHITE, { p: [0, D + 2.2, z] }); }
    yield; for (let z = zb; z <= zh + .01; z += L / 8) k.both('paint', cbox(.11, 1.5, .12, .02), WHITE, { p: [2.15, D + 1.45, z] }); k.add('paint', cbox(.95, 2.05, .07, .02), col, { p: [-1.1, D + 1.03, zh + .04] }); k.add('paint', cbox(5.5, .11, L + .9, .04), WHITE, { p: [0, S - .06, zm + .1] }); k.add('matt', cbox(5.3, .02, L + .7, .005), '#c2a077', { p: [0, S + .002, zm + .1] }); k.both('paint', cbox(.05, .07, L + .9, .02), col, { p: [2.77, S - .06, zm + .1] });
    yield; for (let i = 0; i < 6; i++) { const z = zb + 1.3 + i * 2.25; k.both('matt', cbox(.9, .05, .75, .015), WOOD, { p: [1.35, D + .74, z], far: false }); k.both('matt', rod([1.35, D, z], [1.35, D + .72, z], .04), DARK, { far: false }); for (const q of [-.72, .72]) k.both('matt', cbox(1, .44, .42, .05), '#7f2f33', { p: [1.4, D + .22, z + q], far: false }); k.both('light', ball(.07, 8, 6), '#ffdf9e', { p: [1.35, D + 2.08, z] }); } k.both('light', cbox(.16, .03, L - 1.4, .01), '#ffd28a', { p: [1.35, D + 2.3, zm] }); k.both('light', cbox(.02, .16, L - .4, .006), '#e9b566', { p: [2.085, D + 1.98, zm] }); k.add('light', cbox(.02, 1.5, L - .5, .006), '#6b4a26', { p: [0, D + 1.4, zm] });
    // Brücke (Steuerhaus): z -9.2 .. -6.9, Boden 0,7 höher
    yield; const wz = -8.05; k.add('paint', cbox(3, 1.75, 2.3, .06), WHITE, { p: [0, D + .86, wz] }); k.add('paint', cbox(3.02, .16, 2.32, .02), col, { p: [0, D + 1.45, wz] }); k.add('glass', cbox(2.9, .95, 2.2, .02), null, { p: [0, D + 2.2, wz] }); for (const x of [-1.42, 1.42]) for (const z of [-1.08, 1.08]) k.add('paint', cbox(.09, 1, .09, .02), WHITE, { p: [x, D + 2.2, wz + z] }); for (const x of [-.48, .48]) k.add('paint', cbox(.06, 1, .06, .02), WHITE, { p: [x, D + 2.2, wz - 1.1] }); k.add('paint', cbox(3.5, .12, 2.9, .05), WHITE, { p: [0, D + 2.76, wz - .1] });
    yield; k.add('matt', cbox(1.6, .5, .4, .06), WOOD2, { p: [0, D + 1.95, wz - .75] }); k.add('matt', new THREE.TorusGeometry(.34, .03, 6, 20), WOOD, { p: [0, D + 2.2, wz - .48], r: [-.25, 0, 0] }); for (let i = 0; i < 8; i++) k.add('matt', rod([0, 0, 0], [Math.cos(i * .785) * .44, Math.sin(i * .785) * .44, 0], .016, 5), WOOD, { p: [0, D + 2.2, wz - .48], r: [-.25, 0, 0], far: false });
    yield; k.add('paint', rod([0, D + 2.8, wz + .5], [0, D + 4.9, wz + .5], .05), WHITE); k.add('paint', rod([-.7, D + 4.3, wz + .5], [.7, D + 4.3, wz + .5], .03), WHITE); k.add('paint', cbox(1.3, .12, .16, .04), WHITE, { p: [0, D + 3.05, wz - .6] }); k.add('paint', new THREE.ConeGeometry(.13, .5, 10), '#d2a63a', { p: [.5, D + 3.0, wz - 1.1], r: [Math.PI / 2, 0, 0] });
    // Bug: Bänke, Winde, Anker, Glocke
    yield; k.both('matt', cbox(.42, .07, 2.4, .02), WOOD, { p: [1.55, D + .46, -11.1], r: [0, .16, 0] }); k.both('matt', cbox(.3, .42, .12, .02), DARK, { p: [1.6, D + .22, -10.2], far: false }); k.both('matt', cbox(.3, .42, .12, .02), DARK, { p: [1.42, D + .22, -12], far: false }); k.add('paint', cyl(.18, .7, 10), DARK, { p: [0, D + .35, -13.2], r: [0, 0, Math.PI / 2] }); k.add('paint', cbox(.5, .3, .4, .05), col, { p: [0, D + .16, -13.2] }); for (const [x, z] of [[2.6, -7], [2.75, 6], [2.6, 11.2], [1.7, -12.6]]) k.both('paint', cyl(.08, .3, 8, .1), DARK, { p: [x, D + .16, z], far: false });
    // Treppe zum Sonnendeck: x -2.55..-1.45? mittig rechts, z 8.4 (oben) .. 11.6 (unten)
    yield; for (let i = 0; i < 9; i++) k.add('matt', cbox(1.15, .05, .34, .01), '#8f979c', { p: [1.35, D + .26 + i * .27, 11.4 - i * .355] }); for (const x of [.76, 1.94]) { k.add('paint', rod([x, D, 11.75], [x, S, 8.35], .05), WHITE); k.add('paint', rod([x, D + .95, 11.75], [x, S + .95, 8.35], .028), WHITE, { far: false }); for (let i = 0; i <= 4; i++) { const t = i / 4, y = D + (S - D) * t, z = 11.75 - 3.4 * t; k.add('paint', rod([x, y, z], [x, y + .95, z], .02), WHITE, { far: false }); } }
    // Heck: Tische, Flagge (rot-weiß gestreift, Fantasie)
    yield; for (const [x, z] of [[-1.35, 10.1], [0, 13.75]]) { k.add('matt', cyl(.42, .05, 14), WOOD, { p: [x, D + .74, z] }); k.add('matt', rod([x, D, z], [x, D + .72, z], .04), DARK, { far: false }); for (let i = 0; i < 4; i++) k.add('matt', cyl(.17, .45, 9), ['#d4553d', '#e0a93b'][i % 2], { p: [x + Math.sin(i * 1.57 + .8) * .75, D + .22, z + Math.cos(i * 1.57 + .8) * .75] }); }
    yield; k.add('paint', rod([0, D, 14.5], [0, D + 2.4, 15.1], .03), WHITE); k.add('matt', sheet([[0, D + 2.35, 15.08], [0, D + 1.5, 14.87], [.1, D + 1.4, 16.1], [.1, D + 2.2, 16.3]]), '#b3352c');
    // Sonnendeck: Bänke, Schornstein, Rettungsringe
    yield; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const z = zb + 1.5 + i * 2.4; k.add('matt', cbox(1.5, .06, .42, .02), WOOD, { p: [s * 1.55, S + .44, z] }); k.add('matt', cbox(1.5, .4, .05, .02), WOOD, { p: [s * 1.55, S + .72, z + .22], r: [.12, 0, 0] }); for (const q of [-.55, .55]) k.add('matt', cbox(.06, .44, .36, .01), DARK, { p: [s * 1.55 + q, S + .22, z], far: false }); }
    yield; railing(k, 'paint', [[.7, S, zh + .5], [-2.62, S, zh + .5], [-2.62, S, zb - .1], [2.62, S, zb - .1], [2.62, S, zh + .5], [2, S, zh + .5]], 1.02, WHITE, { every: 1.9, mid: 2, far: true });
    yield; const rp = (z0, z1, s) => { const o = []; for (let i = 0; i <= 8; i++) { const [z, b] = atZ(st, z0 + (z1 - z0) * i / 8); o.push([s * Math.max(0, b - .06), D + .05, z]); } return o; }; for (const s of [-1, 1]) { railing(k, 'paint', rp(-14.8, GATE[0], s), 1, WHITE, { mid: 2, far: true }); railing(k, 'paint', rp(GATE[1], 14.85, s), 1, WHITE, { mid: 2, far: true }); } railing(k, 'paint', [[-2.3, D, 14.88], [2.3, D, 14.88]], 1, WHITE, { mid: 2, far: true });
    yield; k.both('paint', new THREE.TorusGeometry(.3, .075, 8, 18), '#e2532f', { p: [2.7, S + .55, 1], r: [0, Math.PI / 2, 0] });
    yield; k.add('light', ball(.09, 8, 6), '#fff6df', { p: [0, D + 4.95, wz + .5] }); k.add('light', ball(.08, 8, 6), '#22e07a', { p: [1.6, D + 2.4, wz - 1.2] }); k.add('light', ball(.08, 8, 6), '#ff3d2e', { p: [-1.6, D + 2.4, wz - 1.2] }); k.add('light', ball(.08, 8, 6), '#fff6df', { p: [0, D + 2.45, 15.12] }); for (let i = 0; i < 12; i++) k.both('light', ball(.05, 6, 5), ['#ffd36b', '#ff9d5c', '#fff0c0'][i % 3], { p: [2.62, S + 1.1, zb + .2 + i * 1.22] });
    yield; const g = new Kit(); g.add('matt', cbox(1.6, .06, 1.1, .02), '#8f979c'); for (const z of [-.5, .5]) { g.add('paint', rod([-.75, .9, z], [.75, .9, z], .022), WHITE); g.add('paint', rod([-.72, 0, z], [-.72, .9, z], .02), WHITE); g.add('paint', rod([.72, 0, z], [.72, .9, z], .02), WHITE); }
    yield; return { k, parts: { gangway: { k: g, p: [0, D, 0] } }, name: [['MS KATHARINA', 2.98, .72, -10.6, 3.2], ['MS KATHARINA', 3.06, .72, 12.2, 2.6]] };
  },
  // 80 m Güterschiff
  *frachtschiff(col = '#23343c') {
    const k = new Kit(), st = BARGE; k.add('paint', shell(st, BOX, ['#7a3326', '#7a3326', '#7a3326', '#2b3238', col, col], { n: 26, crease: .5 }), null); k.add('matt', plate(st, -39.8, 39.8, { inset: .05, n: 24, m: 1, dy: -.02 }), '#6e7a70'); k.add('paint', rim(st, .16, .16, { n: 26, out: .06 }), '#d9d4c4');
    yield; k.both('paint', cbox(.16, 1.1, 54, .04), '#4c6a5f', { p: [3.6, 1.7, -5] }); for (const z of [-32, 22]) k.add('paint', cbox(7.3, 1.1, .16, .04), '#4c6a5f', { p: [0, 1.7, z] }); k.add('matt', cbox(7.1, .2, 53.8, .02), '#3b3a36', { p: [0, 1.45, -5] });
    yield; for (let i = 0; i < 9; i++) { const z = -28.6 + i * 5.9, t = ['#a7a094', '#8f8778', '#b5a888'][i % 3]; k.add('matt', new THREE.ConeGeometry(3.2, 2.1 + (i * 7 % 4) * .22, 9), t, { p: [(i % 2) * .5 - .25, 2.3, z], r: [0, i, 0], s: [1.05, 1, 1.12] }); }
    yield; k.add('paint', cbox(7.4, 2.5, 8.5, .12), '#e9e4d6', { p: [0, 2.3, 30.6] }); k.add('paint', cbox(7.5, .25, 8.7, .06), '#4c6a5f', { p: [0, 3.6, 30.6] }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.add('paint', cbox(.06, .75, 1.1, .02), '#26343c', { p: [s * 3.71, 2.6, 27.7 + i * 1.9] }); k.add('paint', cbox(4.6, 1.1, 3.6, .08), '#e9e4d6', { p: [0, 4.2, 28.6] }); k.add('paint', cbox(4.5, 1, 3.5, .04), '#26343c', { p: [0, 5.2, 28.6] }); k.add('paint', cbox(5.4, .18, 4.5, .06), '#e9e4d6', { p: [0, 5.8, 28.5] }); k.add('paint', rod([0, 5.8, 29.5], [0, 8.4, 29.5], .07), WHITE); k.add('paint', cbox(1.7, .14, .2, .04), WHITE, { p: [0, 6.3, 27.6] });
    yield; k.add('paint', cbox(1.75, 1.4, 3.8, .2), '#b23a2e', { p: [1.2, 4.35, 33] }); k.add('paint', cbox(1.6, .5, 1.8, .1), '#26343c', { p: [1.2, 5.1, 33] }); // das Auto des Schiffers
    yield; k.add('paint', cyl(.3, 1.3, 10), '#4c6a5f', { p: [0, 1.7, -36.5], r: [0, 0, Math.PI / 2] }); k.add('paint', rod([0, 1.4, -38], [0, 5.2, -38], .06), WHITE); railing(k, 'paint', [[-1.6, 1.5, -39], [0, 1.7, -39.9], [1.6, 1.5, -39]], 1, WHITE, { far: true }); for (const s of [-1, 1]) railing(k, 'paint', [[s * 4.4, 1.15, 24], [s * 4.3, 1.15, 38.5]], 1, WHITE, { far: true, mid: 1, every: 2.4 }); railing(k, 'paint', [[-3.6, 1.15, 39.5], [3.6, 1.15, 39.5]], 1, WHITE, { far: true });
    yield; k.add('light', ball(.12, 8, 6), '#fff6df', { p: [0, 5.25, -38] }); k.add('light', ball(.12, 8, 6), '#fff6df', { p: [0, 8.45, 29.5] }); k.add('light', ball(.11, 8, 6), '#22e07a', { p: [2.8, 5.5, 27] }); k.add('light', ball(.11, 8, 6), '#ff3d2e', { p: [-2.8, 5.5, 27] }); for (let i = 0; i < 3; i++) k.both('light', cbox(.03, .4, .6, .01), '#ffdf9e', { p: [3.74, 2.6, 28.2 + i * 1.9] });
    yield; return { k, parts: {}, name: [['ELBTAL 7', 4.05, .85, -33.4, 3], ['ELBTAL 7', 4.4, .8, 36, 2.6]] };
  },
};
export const SHIP = [[-15, .12, .1, 1.5], [-13.8, 1.1, -.5, 1.38], [-11.5, 2.2, -.85, 1.27], [-8, 2.95, -.95, 1.2], [-2, 3.1, -.95, 1.2], [5, 3.1, -.95, 1.2], [11, 3.0, -.9, 1.2], [15, 2.45, -.4, 1.2]];
export const BARGE = [[-40, .6, -.4, 1.7], [-38, 2.7, -1.2, 1.45], [-34, 4.1, -1.5, 1.2], [-24, 4.6, -1.5, 1.1], [0, 4.6, -1.5, 1.1], [24, 4.6, -1.5, 1.1], [34, 4.5, -1.4, 1.1], [40, 3.8, -.5, 1.15]];
/** Einstieg der MS Katharina: Lücke im Geländer (z von, bis) */
export const GATE = [12.2, 13.4];
export { atZ, SEATST };

const cache = new Map();
function label(text) { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d'); g.font = '700 46px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f7f3e6'; g.fillText(text, 256, 34, 500); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function* bau(type, color, key) {
  const b = yield* BUILD[type](color); yield; const g = yield* b.k.fassen(), parts = []; for (const [n, p] of Object.entries(b.parts ?? {})) { yield; parts.push({ n, p: p.p, r: p.r, flip: p.flip, g: p.k.out() }); }
  yield; cache.set(key, { g, lid: b.lid, parts, name: b.name?.map(([t, x, y, z, w]) => ({ x, y, z, w, mat: new THREE.MeshStandardMaterial({ map: label(t), transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }) })) ?? null });
}
const offen = new Map();
/** baut etwa ms Millisekunden an der Geometrie eines Boots weiter. -> true, wenn sie schon beim Aufruf fertig war und build() nichts mehr zu rechnen hat */
export function vorbau(type, color, ms = 3) {
  const key = type + (color ?? ''); if (cache.has(key)) return true; let g = offen.get(key); if (!g) offen.set(key, g = bau(type, color, key)); const t = performance.now();
  do if (g.next().done) { offen.delete(key); break; } while (performance.now() - t < ms); return false;
}
/** Boot bauen: { object3d, near, far, parts: {name: Object3D}, lights, tris } */
export function build(type, color, st) {
  vorbau(type, color, Infinity); const m = mats(), d = cache.get(type + (color ?? ''));
  const o = new THREE.Group(), near = new THREE.Group(), parts = {}; o.name = 'boot:' + type; o.rotation.order = 'YXZ'; o.add(near); let lights = null;
  const mesh = (g, k, to) => { const q = new THREE.Mesh(g, m[k]); q.castShadow = k === 'paint' || k === 'matt'; q.receiveShadow = q.castShadow; to.add(q); return q; };
  for (const k of ['paint', 'matt', 'glass', 'light']) if (d.g[k]) { const q = mesh(d.g[k], k, near); if (k === 'light') { lights = q; q.castShadow = q.receiveShadow = false; } }
  if (d.lid) { const l = new THREE.Mesh(d.lid, m.lid); l.renderOrder = -12; near.add(l); }
  for (const p of d.parts) { const g = new THREE.Group(); g.position.set(...p.p); g.rotation.order = 'YXZ'; if (p.r) g.rotation.set(...p.r); const i = new THREE.Group(); if (p.flip) i.rotation.y = Math.PI; for (const k of ['paint', 'matt']) if (p.g[k]) mesh(p.g[k], k, i); g.add(i); near.add(g); parts[p.n] = g; }
  for (const n of d.name ?? []) for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(n.w, n.w / 8), n.mat), b = atZ(type === 'frachtschiff' ? BARGE : SHIP, n.z), e = atZ(type === 'frachtschiff' ? BARGE : SHIP, n.z + .5); q.position.set(s * (b[1] + .03), n.y, n.z); q.rotation.order = 'YXZ'; q.rotation.y = s * (Math.PI / 2 + Math.atan2(e[1] - b[1], .5)); near.add(q); }
  const far = new THREE.Mesh(d.g.far, m.matt); far.visible = false; far.castShadow = false; o.add(far); void st;
  return { object3d: o, near, far, parts, lights };
}

// ---------------------------------------------------------------- Stege
/** Holzsteg: Ursprung am Ufer, läuft nach -z. len Länge, w Breite, y0 Höhe am Ufer, y Deckhöhe, ramp Rampenlänge, bed(z) Grundhöhe, head {l, w}: Querkopf */
export function jettyGeo({ len, w, y0, y, ramp, bed, head, metal, sign }) {
  const k = new Kit(), top = (d) => ramp > 0 && d < ramp ? y0 + (y - y0) * d / ramp : y, tint = metal ? ['#8d959a', '#959da2', '#868e93'] : ['#a58660', '#97784f', '#b0926c', '#8d7049'], post = metal ? '#6d757a' : '#5d4630';
  for (let d = .1, i = 0; d < len; d += .2, i++) { const sl = d < ramp ? Math.atan2(y - y0, ramp) : 0; k.add('matt', cbox(w + (i * 7 % 4) * .02, .05, .185, .008), tint[i * 5 % tint.length], { p: [0, top(d) - .025, -d], r: [sl, 0, 0] }); }
  for (const x of [-w / 2 + .12, w / 2 - .12]) { if (ramp > 0) k.add('matt', rod([x, y0 - .13, 0], [x, y - .13, -ramp], .07, 4), post); k.add('matt', cbox(.12, .16, len - ramp, .02), post, { p: [x, y - .14, -(ramp + len) / 2] }); }
  for (let d = Math.max(1.2, ramp * .6); d <= len + .01; d += Math.max(1.8, (len - 1.2) / Math.round(len / 2.6))) for (const s of [-1, 1]) { const e = Math.min(d, len - .1), b = Math.min(bed(e, s * w / 2), top(e) - .3) - .5, hi = Math.round(d) % 2 ? .42 : .3; k.add('matt', cyl(.085, top(e) + hi - b, 8), post, { p: [s * (w / 2 + .05), (top(e) + hi + b) / 2, -e] }); k.add('matt', cyl(.09, .04, 8), '#e6e0d0', { p: [s * (w / 2 + .05), top(e) + hi, -e] }); }
  if (head) { for (let d = -head.w / 2 + .1, i = 0; d < head.w / 2; d += .2, i++) k.add('matt', cbox(.185, .05, head.l, .008), tint[i * 3 % tint.length], { p: [d, y - .03, -len - head.l / 2] }); for (const x of [-1, 1]) for (const q of [.15, head.l - .15]) { const b = bed(len + q, x * head.w / 2) - .5; k.add('matt', cyl(.1, y + .45 - b, 8), post, { p: [x * (head.w / 2 - .1), (y + .45 + b) / 2, -len - q] }); } k.add('matt', cbox(head.w, .16, .12, .02), post, { p: [0, y - .15, -len - .1] }); k.add('matt', cbox(head.w, .16, .12, .02), post, { p: [0, y - .15, -len - head.l + .1] }); }
  const E = len + (head ? head.l : 0); for (const x of [-.2, .2]) k.add('paint', rod([x, y + .3, -E - .06], [x, y - 1.5, -E - .06], .022), STEEL); for (let i = 0; i < 5; i++) k.add('paint', rod([-.2, y - .2 - i * .28, -E - .06], [.2, y - .2 - i * .28, -E - .06], .018), STEEL, { far: false }); // Leiter
  k.add('paint', new THREE.TorusGeometry(.28, .07, 8, 18), '#e2532f', { p: [w / 2 + .05, y + .62, -(ramp + 1.4)], r: [0, Math.PI / 2, 0], far: false }); k.add('matt', cyl(.05, 1.1, 6), post, { p: [w / 2 + .05, y + .4, -(ramp + 1.4)] });
  if (sign) { k.add('matt', cyl(.05, 2.3, 7), post, { p: [-w / 2 - .5, y0 + 1.1, .3] }); k.add('matt', cyl(.05, 2.3, 7), post, { p: [-w / 2 - 1.9, y0 + 1.1, .3] }); }
  return k.out();
}
/** Schild mit Text (Canvas), Vorderseite nach +z */
export function sign(lines, w = 1.5, h = .8) { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'); g.fillStyle = '#1d4f66'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#f3efe2'; g.lineWidth = 8; g.strokeRect(12, 12, c.width - 24, c.height - 24); g.fillStyle = '#f3efe2'; g.textAlign = 'center'; lines.forEach(([t, s], i) => { g.font = `${i ? 500 : 700} ${s}px Georgia, serif`; g.fillText(t, c.width / 2, c.height * (i + 1) / (lines.length + .55) + s * .2, c.width - 50); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, .05), [0, 1, 2, 3, 4, 5].map((i) => i === 4 ? new THREE.MeshStandardMaterial({ map: t, roughness: .7 }) : mat('darkwood'))); b.castShadow = true; return b; }

let gm = null; const gc = new Map();
/** Bugwelle und Hahnenschwanz eines gleitenden Boots: weiße, rauschende Schleier, ein Zeichenaufruf */
export function gischt(l, w) {
  if (!gm) { const N = 64, d = new Uint8Array(N * N * 4), h = (x, y, n) => { x = (x % n + n) % n; y = (y % n + n) % n; const q = Math.sin(x * 127.1 + y * 311.7 + n) * 43758.5; return q - Math.floor(q); }, no = (u, v, n) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, e = a * a * (3 - 2 * a), f = b * b * (3 - 2 * b); return (h(i, j, n) * (1 - e) + h(i + 1, j, n) * e) * (1 - f) + (h(i, j + 1, n) * (1 - e) + h(i + 1, j + 1, n) * e) * f; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, q = no(u, v, 5) * .45 + no(u, v, 12) * .35 + no(u, v, 26) * .3, i = (y * N + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.max(0, Math.min(255, (q - .36) * 620)); }
    const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; gm = new THREE.MeshLambertMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, emissive: '#5b666b' }); }
  const key = l + '/' + w; let g = gc.get(key); if (!g) {
    const pos = [], col = [], uv = [], idx = [], strip = (nu, nv, f) => { const b = pos.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [x, y, z, a, u, v] = f(i / nu, j / nv); pos.push(x, y, z); col.push(1, 1, 1, a); uv.push(u, v); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = b + i * (nv + 1) + j; idx.push(q, q + 1, q + nv + 1, q + 1, q + nv + 2, q + nv + 1); } };
    for (const s of [-1, 1]) for (const [k, hy, ox] of [[0, .62, 1.15], [1, .36, 1.75]]) strip(10, 4, (t, r) => { const e = Math.sin(Math.min(1, t * 2.6) * Math.PI / 2), f = Math.pow(1 - t, .7), out = r * ox * (.12 + t) * w * .5; return [s * (w * .43 + t * .12 * w + out), .02 + hy * e * f * Math.sin(Math.min(1, r * 1.15 + .08) * Math.PI * .72) * (.4 + r * .8), l * (-.2 + t * .92) + r * .5, Math.min(1, t * 5) * f * (1 - r * r * r) * Math.min(1, Math.max(0, .62 - t) * 5 + r * 2.6) * (k ? .75 : 1), r * .9 + k * .37, t * 2.4]; });
    strip(9, 4, (t, r) => { const x = (r - .5) * 2; return [x * w * (.12 + t * .26), .05 + .78 * Math.sin(Math.min(1, t * 1.08) * Math.PI) * (1 - x * x * .5), l * .5 + t * l * .72, Math.min(1, t * 6) * Math.pow(1 - t, .8) * (1 - x * x * .9), r * .8, t * 1.7]; });
    g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); gc.set(key, g); }
  const m = new THREE.Mesh(g, gm); m.name = 'gischt'; m.visible = false; m.raycast = () => {}; return m;
}
/** Rauschen weiterschieben (einmal je Bild) */
export function gischtLauf(t) { if (gm) gm.map.offset.set(0, -(t * 2.6) % 1); }

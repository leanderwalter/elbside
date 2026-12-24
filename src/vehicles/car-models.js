// Automodelle im Code: Karosserien werden als Haut um einen gerundeten Grundriss gezogen (echte Radläufe, Glashaus, Sicken), dazu Anbauteile. Alles eines Typs steckt in einer Geometrie
// mit einem gemeinsamen Material; gezeichnet wird instanziert (CarRenderer), also 2 Aufrufe je Typ, egal wie viele Autos. Blick nach -z, Ursprung am Boden.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const interp = (l, x) => { if (x <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (x <= l[i][0]) return lerp(l[i - 1][1], l[i][1], (x - l[i - 1][0]) / (l[i][0] - l[i - 1][0] || 1)); return l[l.length - 1][1]; };
const col = new THREE.Color(), _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1);

// --- Schriftbild: Kennzeichen, Aufschriften; Punkt (0,0) ist weiß für alles Übrige ---
const AW = 1024, AH = 512, ATLAS = { polizei: [200, 0, 256, 56], feuerwehr: [200, 64, 320, 56], notruf: [200, 128, 160, 48], rettung: [200, 184, 400, 56], taxi: [470, 0, 128, 52], ziel: [200, 248, 400, 48], stadt: [200, 304, 512, 56], bote: [200, 368, 400, 64], rein: [200, 440, 420, 56], start: [610, 0, 96, 96], heck: [730, 0, 128, 128], eber: [610, 104, 110, 40], bk: [540, 64, 60, 60] };
let atlasTex;
function atlas() {
  if (atlasTex) return atlasTex; const c = document.createElement('canvas'); c.width = AW; c.height = AH; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, AW, AH); g.textBaseline = 'middle'; g.textAlign = 'center';
  const word = (k, bg, fg, t, f = '700', px = .74) => { const [x, y, w, h] = ATLAS[k]; g.fillStyle = bg; g.fillRect(x, y, w, h); g.fillStyle = fg; g.font = `${f} ${h * px}px Arial, sans-serif`; g.fillText(t, x + w / 2, y + h / 2 + 2, w - 14); };
  const L = ['EL 96', 'KB 1517', 'SW 31', 'HP 204', 'AK 77', 'LU 95', 'TR 601', 'ME 508']; for (let i = 0; i < 8; i++) { const y = i * 40 + 12; g.fillStyle = '#f7f7f2'; g.fillRect(12, y, 172, 36); g.strokeStyle = '#111'; g.lineWidth = 2; g.strokeRect(14, y + 2, 168, 32); g.fillStyle = '#1d4f9c'; g.fillRect(15, y + 3, 14, 30); g.fillStyle = '#15171a'; g.font = '700 27px Arial, sans-serif'; g.fillText('WB·' + L[i], 106, y + 20, 148); }
  word('polizei', '#1d4c9e', '#fff', 'POLIZEI'); word('feuerwehr', '#f2f2ee', '#a81f1a', 'FEUERWEHR'); word('notruf', '#f2f2ee', '#a81f1a', '112'); word('rettung', '#d8432b', '#fff', 'RETTUNGSDIENST'); word('taxi', '#f3c62c', '#17181a', 'TAXI', '900'); word('ziel', '#0c0d0e', '#ffb02e', 'Hauptbahnhof', '700', .7); word('stadt', '#f4f1e8', '#7c2f38', 'Lutherstadt Wittenberg', '600', .6); word('bote', '#f4f1e8', '#2f6b5e', 'Elbtal-Bote · bringt’s', '700 italic', .56); word('rein', '#e8792b', '#fff', 'Stadtreinigung', '700', .66); word('eber', '#b8362a', '#f3ead2', 'EBER 40', '900', .62);
  { const [x, y, w] = ATLAS.start; g.fillStyle = '#f7f3e6'; g.fillRect(x, y, w, w); g.fillStyle = '#17181a'; g.font = `900 ${w * .62}px Arial`; g.fillText('95', x + w / 2, y + w / 2 + 3); }
  { const [x, y, w, h] = ATLAS.heck; for (let i = -8; i < 16; i++) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = i % 2 ? '#d5321f' : '#f3efe2'; g.beginPath(); g.moveTo(x + i * 24, y); g.lineTo(x + i * 24 + 24, y); g.lineTo(x + i * 24 - h + 24, y + h); g.lineTo(x + i * 24 - h, y + h); g.fill(); g.restore(); } }
  { const [x, y, w] = ATLAS.bk; g.fillStyle = '#f2f2ee'; g.fillRect(x, y, w, w); g.fillStyle = '#1b56a8'; for (let i = 0; i < 3; i++) { g.save(); g.translate(x + w / 2, y + w / 2); g.rotate(i * Math.PI / 3); g.fillRect(-w * .08, -w * .4, w * .16, w * .8); g.restore(); } }
  atlasTex = new THREE.CanvasTexture(c); atlasTex.colorSpace = THREE.SRGBColorSpace; atlasTex.anisotropy = 4; atlasTex.generateMipmaps = true; return atlasTex;
}

// --- Material ---
/** Himmelsfarben für die Spiegelung im Lack; setzt der Fuhrpark nach Tageszeit */
export const ENV = { uSky: { value: new THREE.Color('#8fb4d4') }, uHor: { value: new THREE.Color('#dfe6e6') }, uGnd: { value: new THREE.Color('#6b6a5c') }, uEnv: { value: 1 } };
const REFL = `vec3 rV = normalize(vViewPosition); vec3 rW = inverseTransformDirection(reflect(-rV, normal), viewMatrix); float nv = clamp(dot(normal, rV), 0., 1.); float fr = .05 + .95 * pow(1. - nv, 5.);
  vec3 env = rW.y > 0. ? mix(uHor, uSky, pow(rW.y, .6)) : mix(uHor * .55, uGnd, min(1., -rW.y * 4.)); env += uHor * smoothstep(.02, .05, rW.y) * smoothstep(.2, .1, rW.y) * .25; env *= uEnv;`;
function hook(m, glass, inst) {
  if (glass) m.defines = { ...m.defines, BEWEGT: '' }; // Scheiben sind freigekratzt
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, ENV); const V = s.vertexShader, F = s.fragmentShader;
    s.vertexShader = V.replace('#include <common>', `#include <common>\nattribute vec4 aM; varying vec4 vM; varying vec4 vS1, vS2; ${inst ? 'attribute vec3 aPaint; attribute vec4 aS, aS2;' : ''}`).replace('#include <uv_vertex>', `#include <uv_vertex>\nvM = aM; ${inst ? `vS1 = aS; vS2 = aS2;\n#ifdef USE_MAP\nif (aM.w > 8.5) vMapUv.y -= floor(aS2.w * 7.99) * ${(40 / AH).toFixed(6)};\n#endif` : 'vS1 = vec4(0.); vS2 = vec4(0.);'}`).replace('#include <color_vertex>', `#include <color_vertex>${inst ? '\nif (aM.x > .5) vColor.rgb *= aPaint;' : ''}`);
    s.fragmentShader = F.replace('#include <common>', '#include <common>\nvarying vec4 vM, vS1, vS2; uniform vec3 uSky, uHor, uGnd; uniform float uEnv;')
      .replace('#include <roughnessmap_fragment>', glass ? 'float roughnessFactor = .06;' : 'float roughnessFactor = vM.y;').replace('#include <metalnessmap_fragment>', glass ? 'float metalnessFactor = 0.;' : 'float metalnessFactor = vM.z;')
      .replace('#include <emissivemap_fragment>', glass ? '' : 'float ch = vM.w, lv = ch < .5 || ch > 8.5 ? 0. : ch < 1.5 ? vS1.x : ch < 2.5 ? vS1.y : ch < 3.5 ? vS1.z : ch < 4.5 ? vS1.w : ch < 5.5 ? vS2.x : ch < 6.5 ? vS2.y : ch < 7.5 ? 1.2 : vS2.z; totalEmissiveRadiance += diffuseColor.rgb * lv;')
      .replace('#include <opaque_fragment>', glass ? `${REFL}\ndiffuseColor.a = mix(diffuseColor.a, .96, fr); outgoingLight = mix(outgoingLight, env, min(1., fr * 1.1 + .06));\n#include <opaque_fragment>` : `${REFL}\nfloat gl = smoothstep(.62, .22, vM.y); outgoingLight = mix(outgoingLight, env * mix(vec3(1.), diffuseColor.rgb, vM.z), gl * mix(fr * .72 + .015, .62, vM.z));\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'auto2' + (glass ? 'g' : 's') + (inst ? 'i' : ''); return m;
}
/** Garagenlicht auf dem Lack, wo es keine echten Lampen gibt (niedrige Güte), setzt landmarks/garage.js */
export const HALLE = { value: 0 };
/** Lack, auf dem im Winter kein Schnee liegen bleibt (def.schneefrei): der Wagen aus der Garage */
const frei = (m) => { m.defines = { ...m.defines, BEWEGT: '' }; const alt = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s) => { alt(s); s.uniforms.uHalle = HALLE; s.fragmentShader = s.fragmentShader.replace('uniform float uEnv;', 'uniform float uEnv, uHalle;').replace('diffuseColor.rgb * lv;', 'diffuseColor.rgb * (lv + uHalle);'); }; m.customProgramCacheKey = () => key + 'f'; return m; };
let MATS; export function mats() { return MATS ??= { solid: hook(new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas() }), false, true), glass: hook(new THREE.MeshStandardMaterial({ color: '#1c2a30', transparent: true, opacity: .42, depthWrite: false }), true, false), one: hook(new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas() }), false, false), get solidFrei() { return this._sf ??= frei(hook(new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas() }), false, true)); }, get oneFrei() { return this._of ??= frei(hook(new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas() }), false, false)); } }; }

// --- Baukasten ---
const RUBBER = ['#1c1d1f', { rough: .9 }], PLASTIC = ['#2a2c2f', { rough: .75 }], CHROME = ['#d5d9dc', { rough: .18, metal: 1 }], STEEL = ['#8e9498', { rough: .45, metal: .6 }], INNER = ['#232528', { rough: .95 }], SEAT = ['#4b4a48', { rough: .95 }];
export class Kit {
  constructor(lod = 0) { this.lod = lod; this.P = []; this.C = []; this.M = []; this.T = []; this.G = []; this.lamps = []; this.parts = []; this.c = [1, 1, 1]; this.m = [0, .5, 0, 0]; this.mx = null; }
  set(c, o = {}) { if (Array.isArray(c)) { o = { ...c[1], ...o }; c = c[0]; } col.set(c); this.c = [col.r, col.g, col.b]; this.m = [o.paint ? 1 : 0, o.rough ?? .5, o.metal ?? 0, o.lamp ?? 0]; return this; }
  paint(c = '#ffffff', rough = .3) { return this.set(c, { paint: 1, rough, metal: .08 }); }
  tri(a, b, c, ua, ub, uc) {
    if (this.mx) [a, b, c] = [a, b, c].map((p) => _p.set(...p).applyMatrix4(this.mx).toArray()); const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-7) return;
    this.P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { this.C.push(...this.c); this.M.push(...this.m); } const w = [4 / AW, 1 - 4 / AH]; this.T.push(...(ua ?? w), ...(ub ?? w), ...(uc ?? w));
  }
  /** Viereck; h = grobe Außenrichtung, danach wird die Reihenfolge gewählt */
  q(a, b, c, d, h, uv) {
    const n = nrm(a, b, c, d); if (n[0] * h[0] + n[1] * h[1] + n[2] * h[2] < 0) { [b, d] = [d, b]; if (uv) uv = [uv[0], uv[3], uv[2], uv[1]]; } this.tri(a, b, c, uv?.[0], uv?.[1], uv?.[2]); this.tri(a, c, d, uv?.[0], uv?.[2], uv?.[3]);
  }
  glass(a, b, c, d, h) { const n = nrm(a, b, c, d); if (n[0] * h[0] + n[1] * h[1] + n[2] * h[2] < 0) [b, d] = [d, b]; if (this.lod) { const s = [this.c, this.m]; this.set('#202a30', { rough: .2 }); this.tri(a, b, c); this.tri(a, c, d); [this.c, this.m] = s; return; } for (const p of [a, b, c, a, c, d]) this.G.push(...(this.mx ? _p.set(...p).applyMatrix4(this.mx).toArray() : p)); }
  /** Scheibe mit Gummirand */
  pane(bl, br, tr, tl, h, f = .028, half = false) {
    if (this.lod || f <= 0) return this.glass(bl, br, tr, tl, h); const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) || 1, w = (d(bl, br) + d(tl, tr)) / 2, hh = (d(bl, tl) + d(br, tr)) / 2, a = Math.min(.3, f / w), b = Math.min(.3, f / hh), P = (u, v) => mix(mix(bl, br, u), mix(tl, tr, u), v), l = half ? 0 : a, i = [P(l, b), P(1 - a, b), P(1 - a, 1 - b), P(l, 1 - b)], o = [bl, br, tr, tl], s = [this.c, this.m]; this.set('#17181a', { rough: .6 });
    for (let k = 0; k < 4; k++) this.q(o[k], o[(k + 1) % 4], i[(k + 1) % 4], i[k], h); [this.c, this.m] = s; this.glass(...i, h);
  }
  at(x, y, z, rx = 0, ry = 0, rz = 0) { this.mx = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), _s); return this; }
  off() { this.mx = null; return this; }
  /** Kasten mit Fase b; o: rx ry rz, tx/tz Verjüngung oben, dz Versatz oben in z */
  box(w, h, d, x, y, z, o = {}) {
    const b = this.lod ? 0 : Math.min(o.b ?? .02, w * .45, h * .45, d * .45), X = w / 2, Y = h / 2, Z = d / 2, old = this.mx; if (o.rx || o.ry || o.rz) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), _s); this.mx = old ? new THREE.Matrix4().multiplyMatrices(old, m) : m; x = y = z = 0; }
    const t = (p) => { const k = (p[1] / h + .5); return [x + p[0] * lerp(1, o.tx ?? 1, k), y + p[1], z + p[2] * lerp(1, o.tz ?? 1, k) + (o.dz ?? 0) * k]; }, Q = (l, n) => this.q(...l.map(t), n);
    for (const s of [1, -1]) { if (!(o.skip?.includes('x'))) Q([[s * X, -Y + b, -Z + b], [s * X, Y - b, -Z + b], [s * X, Y - b, Z - b], [s * X, -Y + b, Z - b]], [s, 0, 0]); if (!(s < 0 && o.skip?.includes('b'))) Q([[-X + b, s * Y, -Z + b], [X - b, s * Y, -Z + b], [X - b, s * Y, Z - b], [-X + b, s * Y, Z - b]], [0, s, 0]); Q([[-X + b, -Y + b, s * Z], [X - b, -Y + b, s * Z], [X - b, Y - b, s * Z], [-X + b, Y - b, s * Z]], [0, 0, s]); }
    if (b) for (const s of [1, -1]) for (const r of [1, -1]) { Q([[s * X, r * (Y - b), -Z + b], [s * X, r * (Y - b), Z - b], [s * (X - b), r * Y, Z - b], [s * (X - b), r * Y, -Z + b]], [s, r, 0]); Q([[s * X, -Y + b, r * (Z - b)], [s * X, Y - b, r * (Z - b)], [s * (X - b), Y - b, r * Z], [s * (X - b), -Y + b, r * Z]], [s, 0, r]); Q([[-X + b, s * Y, r * (Z - b)], [X - b, s * Y, r * (Z - b)], [X - b, s * (Y - b), r * Z], [-X + b, s * (Y - b), r * Z]], [0, s, r]); for (const v of [1, -1]) { const A = t([s * X, r * (Y - b), v * (Z - b)]), B = t([s * (X - b), r * Y, v * (Z - b)]), C = t([s * (X - b), r * (Y - b), v * Z]); s * r * v > 0 ? this.tri(A, B, C) : this.tri(A, C, B); } }
    this.mx = old; return this;
  }
  /** Kegelstumpf längs Achse a ('x','y','z') von r0 nach r1; o.in: innen hohl, o.caps */
  cyl(r0, r1, len, a, x, y, z, seg = 14, o = {}) {
    if (this.lod) seg = Math.max(5, seg >> 1); const P = (r, t, i) => { const w = i / seg * 6.28319, u = Math.cos(w) * r, v = Math.sin(w) * r; return a === 'x' ? [x + t, y + u, z + v] : a === 'y' ? [x + u, y + t, z + v] : [x + u, y + v, z + t]; }, L = len / 2, ax = a === 'x' ? [1, 0, 0] : a === 'y' ? [0, 1, 0] : [0, 0, 1];
    for (let i = 0; i < seg; i++) { const p = P(r0, -L, i), q = P(r0, -L, i + 1), r = P(r1, L, i + 1), s = P(r1, L, i), m = P(1, 0, i + .5); this.q(p, q, r, s, [m[0] - x, m[1] - y, m[2] - z]); if (o.caps !== false) { const c0 = P(0, -L, 0), c1 = P(0, L, 0); this.q(c0, p, q, c0, ax.map((k) => -k)); this.q(c1, s, r, c1, ax); } } return this;
  }
  /** Rohr durch Punkte */
  pipe(pts, r, seg = 6) { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), old = this.mx, m = new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), _s); this.mx = old ? old.clone().multiply(m) : m; this.cyl(r, r, l + r * .6, 'y', 0, 0, 0, this.lod ? 4 : seg, { caps: i === 1 || i === pts.length - 1 }); this.mx = old; } return this; }
  /** Drehkörper um x aus Profil [[x,r],...] */
  lathe(prof, seg = 20, x = 0, y = 0, z = 0) { for (let i = 0; i < seg; i++) { const a = i / seg * 6.28319, b = (i + 1) / seg * 6.28319, P = ([u, r], w) => [x + u, y + Math.cos(w) * r, z + Math.sin(w) * r]; for (let k = 1; k < prof.length; k++) { const [p, q] = [prof[k - 1], prof[k]], n = [q[1] - p[1], -(q[0] - p[0])], m = (a + b) / 2; this.q(P(p, a), P(q, a), P(q, b), P(p, b), [-n[0], -n[1] * Math.cos(m), -n[1] * Math.sin(m)]); } } return this; }
  /** Schild aus dem Schriftbild: Mitte, Breite, Höhe, ry = Drehung (0 = zeigt nach hinten +z) */
  sign(key, x, y, z, w, h, ry = 0, rx = 0, lamp = 0) { if (this.lod) return this; const [ax, ay, aw, ah] = key === 'plate' ? [12, 12, 172, 36] : ATLAS[key], u0 = (ax + 1) / AW, u1 = (ax + aw - 1) / AW, v0 = 1 - (ay + ah - 1) / AH, v1 = 1 - (ay + 1) / AH, s = [this.c, this.m], m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), _s), old = this.mx; this.mx = old ? old.clone().multiply(m) : m; this.set('#ffffff', { rough: .55, lamp: key === 'plate' ? 9 : lamp }); this.q([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], [0, 0, 1], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); this.mx = old; [this.c, this.m] = s; return this; }
  /** Lampe anmelden (Schein bei Nacht): ch 1 vorn 2 hinten 3 links 4 rechts 5 rückwärts 6 blau 8 gelb */
  lamp(ch, x, y, z, dz, size = 1) { this.lamps.push({ ch, x, y, z, dz, size }); return this; }
  geo() {
    const f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); let g = new THREE.BufferGeometry(); g.setAttribute('position', f(this.P, 3)); g.setAttribute('color', f(this.C, 3)); g.setAttribute('aM', f(this.M, 4)); g.setAttribute('uv', f(this.T, 2)); g = toCreasedNormals(g, this.lod ? .5 : .72); g.computeBoundingSphere();
    let glass = null; if (this.G.length) { glass = new THREE.BufferGeometry(); glass.setAttribute('position', f(this.G, 3)); glass = toCreasedNormals(glass, .6); const n = this.G.length / 3; glass.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); } return { solid: g, glass, lamps: this.lamps, parts: this.parts };
  }
}
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function nrm(a, b, c, d) { const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; }

// --- Karosserie ---
/** S: {l,w,h,sill, prof:[[z,Oberkante]], side:[[y,Einzug]], nose, tail, axles:[{z,r,ra}], cab:{A,B,C,D,wr,win:[[u0,u1]],rear}, tf, tr, rf, rr, bow, r, crown, tint(z,y,nz) -> Farbangabe|null} */
export class Shell {
  constructor(k, S) {
    this.k = k; this.S = S = { sill: .2, side: [[.2, .05], [.3, .012], [.52, 0], [.6, .012], [.8, .035], [1.1, .07]], tf: .08, tr: .06, rf: .26, rr: .2, bow: .07, bowR: .04, r: .05, crown: .03, ...S }; this.zf = -S.l / 2 + (S.zo ?? 0); this.zr = S.l / 2 + (S.zo ?? 0); this.#outline();
    const Y = S.side.map((p) => p[0]), hi = Math.max(...S.prof.map((p) => p[1])); if (!k.lod) for (const q of [...(S.nose ?? []), ...(S.tail ?? [])]) if (q[0] < hi && !Y.some((y) => Math.abs(y - q[0]) < .035)) Y.push(q[0]); this.Y = Y.sort((a, b) => a - b);
  }
  hw(z) { const { S } = this; return S.w / 2 - S.tf * (1 - sm((z - this.zf) / (S.tfl ?? 1.3))) - S.tr * (1 - sm((this.zr - z) / (S.trl ?? 1.1))); }
  top(z) { return interp(this.S.prof, z); }
  inset(y, nz) { const { S } = this; let i = interp(S.side, y); if (nz < -.05 && S.nose) i = lerp(i, interp(S.nose, y), nz * nz); if (nz > .05 && S.tail) i = lerp(i, interp(S.tail, y), nz * nz); return i; }
  /** Punkt der Außenhaut an Spalte c, Höhe y, um off nach außen */
  pt(c, y, off = 0) { if (c.a) { const p = this.#skin(c.a, y), q = this.#skin(c.b, y); return [lerp(p[0], q[0], c.t) + c.nx * off, y, lerp(p[2], q[2], c.t) + c.nz * off]; } const p = this.#skin(c, y); return [p[0] + c.nx * off, y, p[2] + c.nz * off]; }
  /** wie das Blech wirklich verläuft: zwischen den Höhenstufen gerade */
  #skin(c, y) { const { Y } = this; let i; if (!Y || y <= Y[0] || y >= Y[Y.length - 1]) i = this.inset(y, c.nz); else { let k = 1; while (Y[k] < y) k++; const t = this.top(c.z) - this.S.r, a = Math.max(Y[k - 1], c.yb), b = Y[k] > t && t > a ? t : Y[k]; i = y >= b || b - a < 1e-4 ? this.inset(y, c.nz) : lerp(this.inset(a, c.nz), this.inset(b, c.nz), clamp((y - a) / (b - a), 0, 1)); } return [c.x - c.nx * i, y, c.z - c.nz * i]; }
  #outline() {
    const { S, zf, zr } = this, lod = this.k.lod, C = [], cn = lod ? 1 : 4, add = (x, z, yb) => C.push({ x, z, yb: yb ?? S.sill, nx: 1, nz: 0 });
    const face = (z0, dir, rc, bow, out) => { const z1 = z0 + dir * (bow + rc), W = this.hw(z1), a = W - rc, n = lod ? 1 : 2; for (let i = 0; i <= n; i++) { const x = a * i / n; out.push([x, z0 + dir * bow * (x / W) ** 2]); } const zb = z0 + dir * bow * (a / W) ** 2; for (let i = 1; i <= cn; i++) { const t = i / cn * Math.PI / 2; out.push([a + rc * Math.sin(t), zb + dir * rc * (1 - Math.cos(t))]); } return out; };
    const F = face(zf, 1, S.rf, S.bow, []), R = face(zr, -1, S.rr, S.bowR, []); for (const [x, z] of F) add(x, z); const z0 = F[F.length - 1][1], z1 = R[R.length - 1][1], zs = [];
    for (const a of S.axles ?? []) { const s = Math.max(0, Math.asin(clamp((S.sill - a.r) / a.ra, -1, .99))), n = lod ? 4 : 10, low = S.sill < a.r; if (low) zs.push([a.z - a.ra - .012, S.sill, 1], [a.z + a.ra + .012, S.sill, 1]); for (let i = 0; i <= n; i++) { const t = lerp(s, Math.PI - s, i / n); zs.push([a.z - Math.cos(t) * a.ra, !low && (i === 0 || i === n) ? S.sill : a.r + Math.sin(t) * a.ra, 1]); } }
    const free = (z) => !(S.axles ?? []).some((a) => Math.abs(z - a.z) < (S.sill < a.r ? a.ra : Math.sqrt(Math.max(0, a.ra ** 2 - (S.sill - a.r) ** 2))) + .025); const c = S.cab; for (const z of [...S.prof.map((p) => p[0]), ...(c ? [c.A, c.D] : []), ...(lod ? [] : [zf + .9, 0, zr - .8])]) if (z > z0 + .03 && z < z1 - .03) { if (free(z)) zs.push([z, S.sill, 0]); else { const a = S.axles.find((q) => Math.abs(z - q.z) < q.ra); zs.push([z, a ? a.r + Math.sqrt(Math.max(0, a.ra ** 2 - (z - a.z) ** 2)) : S.sill, 0]); } }
    zs.sort((a, b) => a[0] - b[0]); let last = z0; for (const [z, y] of zs) if (z > last + .008 && z < z1 - .008) { add(this.hw(z), z, y); last = z; } for (const [x, z] of R.reverse()) add(x, z);
    for (let i = 0; i < C.length; i++) { const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; C[i].nx = dz / l; C[i].nz = -dx / l; } C[0].nx = 0; C[0].nz = -1; C[C.length - 1].nx = 0; C[C.length - 1].nz = 1; this.C = C;
    // Wegstrecke ab Mitte vorn und ab Mitte hinten
    let s = 0; C.forEach((c, i) => { if (i) s += Math.hypot(c.x - C[i - 1].x, c.z - C[i - 1].z); c.s = s; }); this.len = s;
  }
  /** Spalte bei s Metern ab Mitte vorn (dir 'f'), Mitte hinten ('r') oder bei z auf der Seite ('z') */
  col(dir, s) { const { C } = this; if (dir === 'z') { for (let i = 1; i < C.length; i++) if (C[i].z >= s && C[i].nx > .3) { const a = C[i - 1], b = C[i]; return this.#mix(a, b, clamp((s - a.z) / (b.z - a.z || 1), 0, 1)); } return C[C.length - 1]; } if (dir === 'r') s = this.len - s; for (let i = 1; i < C.length; i++) if (C[i].s >= s) return this.#mix(C[i - 1], C[i], (s - C[i - 1].s) / (C[i].s - C[i - 1].s || 1)); return C[C.length - 1]; }
  #mix(a, b, t) { const nx = lerp(a.nx, b.nx, t), nz = lerp(a.nz, b.nz, t), l = Math.hypot(nx, nz) || 1; return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), nx: nx / l, nz: nz / l, yb: lerp(a.yb, b.yb, t), s: lerp(a.s, b.s, t), a, b, t }; }
  /** Aufkleber/Band auf der Haut: dir, von s0 bis s1, y0..y1, off = Dicke (mit Fase), beidseitig gespiegelt; sides: 1 | -1 | 0 (beide) */
  band(dir, s0, s1, y0, y1, off = .008, sides = 0) {
    const { k, C } = this, A = this.col(dir, s0), Z = this.col(dir, s1), rev = Z.s < A.s, lo = Math.min(A.s, Z.s) + .004, hi = Math.max(A.s, Z.s) - .004, cs = [A, ...(rev ? [...C].reverse() : C).filter((c) => c.s > lo && c.s < hi), Z], N = cs.length - 1, b = off > .02 && !k.lod ? Math.min(.02, (y1 - y0) * .3) : 0, Ym = this.Y.filter((y) => y > y0 + b + .004 && y < y1 - b - .004), rows = b ? [[y0, 0], [y0 + b, off], ...Ym.map((y) => [y, off]), [y1 - b, off], [y1, 0]] : off > .02 ? [[y0, 0], [y0, off], ...Ym.map((y) => [y, off]), [y1, off], [y1, 0]] : [[y0, off], ...Ym.map((y) => [y, off]), [y1, off]], mir = (p, s) => [p[0] * s, p[1], p[2]];
    for (const s of sides ? [sides] : [1, -1]) { for (let i = 0; i < N; i++) for (let j = 1; j < rows.length; j++) { const [ya, oa] = rows[j - 1], [yb, ob] = rows[j], a = cs[i], c = cs[i + 1]; const Q = [this.pt(a, ya, oa), this.pt(c, ya, oa), this.pt(c, yb, ob), this.pt(a, yb, ob)], nx = a.nx + c.nx, nz = a.nz + c.nz; if ((Q[0][0] + Q[2][0] - Q[1][0] - Q[3][0]) * nx + (Q[0][2] + Q[2][2] - Q[1][2] - Q[3][2]) * nz < 0) Q.push(Q.shift()); k.q(...Q.map((p) => mir(p, s)), [nx * s, ob !== oa ? j === 1 ? -1 : 1 : 0, nz]); } if (off > .02) for (const [c, g] of [[cs[0], -1], [cs[N], 1]]) { const t = [-c.nz * g * (dir === 'r' ? -1 : 1), 0, c.nx * g * (dir === 'r' ? -1 : 1)]; k.q(mir(this.pt(c, y0, 0), s), mir(this.pt(c, y0 + b, off), s), mir(this.pt(c, y1 - b, off), s), mir(this.pt(c, y1, 0), s), [t[0] * s, 0, t[2]]); } }
    return this;
  }
  body() {
    const { k, S, C } = this, lod = k.lod, mir = (p, s) => [p[0] * s, p[1], p[2]], c = S.cab, r = S.r, paint = () => k.paint(S.color ?? '#ffffff'), open = c && !lod && c.tub !== false, inCab = (z) => open && z > c.A - .001 && z < c.D + .001;
    const { Y } = this, rows = C.map((q) => { const t = this.top(q.z) - r, y = [q.yb]; for (const v of Y.slice(1)) y.push(clamp(v, q.yb, t)); y.push(t); return y; }), R = rows[0].length, edge = [[.29 * r, .71 * r], [r, r]];
    // Seiten
    for (let i = 1; i < C.length; i++) { const a = C[i - 1], b = C[i], ya = rows[i - 1], yb = rows[i]; for (let j = 1; j < R; j++) { const my = (ya[j] + yb[j - 1]) / 2, t = S.tint?.((a.z + b.z) / 2, my, (a.nz + b.nz) / 2, (a.x + b.x) / 2); if (t) k.set(...[t].flat()); else paint(); const h = [a.nx + b.nx, 0, a.nz + b.nz], Q = [this.pt(a, ya[j - 1]), this.pt(b, yb[j - 1]), this.pt(b, yb[j]), this.pt(a, ya[j])], w = (p, q) => (p[0] + q[0]) * h[0] + (p[2] + q[2]) * h[2]; if (w(Q[0], Q[2]) > w(Q[1], Q[3])) Q.push(Q.shift()); for (const s of [1, -1]) k.q(...Q.map((p) => mir(p, s)), [h[0] * s, 0, h[2]]); } }
    // Kante und Deckel
    const T = C.map((q) => { const t = this.top(q.z), p = [this.pt(q, t - r)]; for (const [i, y] of lod ? [edge[1]] : edge) { const base = this.inset(t - r, q.nz) + i; p.push([q.x - q.nx * base, t - r + y, q.z - q.nz * base]); } return p; }), E = T[0].length - 1; for (let i = 1; i < T.length; i++) for (let j = 1; j <= E; j++) if (T[i][j][2] < T[i - 1][j][2] + .004 && Math.abs(T[i][j][0] - T[i - 1][j][0]) < .06) T[i][j] = [...T[i - 1][j]]; // keine Falten in der Haube
    const tt = (z) => { const t = S.tintTop?.(z); if (t) k.set(...[t].flat()); else paint(); };
    for (let i = 1; i < C.length; i++) { const a = C[i - 1], b = C[i], mz = (a.z + b.z) / 2; tt(mz); for (let j = 1; j <= E; j++) for (const s of [1, -1]) k.q(mir(T[i - 1][j - 1], s), mir(T[i][j - 1], s), mir(T[i][j], s), mir(T[i - 1][j], s), [(a.nx + b.nx) * s, 1.2, a.nz + b.nz]);
      const p = T[i - 1][E], q = T[i][E], f = lod ? [1, -1] : [1, .62, 0, -.62, -1], P = (v, u) => [v[0] * u, v[1] + S.crown * (1 - u * u) * Math.min(1, v[0] * 2), v[2]]; if (!(inCab(a.z) && inCab(b.z)) && !(S.bed && mz > S.bed[0] && mz < S.bed[1])) for (let j = 1; j < f.length; j++) k.q(P(p, f[j - 1]), P(p, f[j]), P(q, f[j]), P(q, f[j - 1]), [0, 1, 0]);
      k.set(...INNER); k.q([a.x * .97, a.yb, a.z], [-a.x * .97, a.yb, a.z], [-b.x * .97, b.yb, b.z], [b.x * .97, b.yb, b.z], [0, -1, 0]); }
    if (open) this.#tub(T, E, c.A, c.D, S.floor ?? S.sill + .1, INNER); if (S.bed) this.#tub(T, E, S.bed[0], S.bed[1], S.bed[2], S.bedColor ?? PLASTIC, true); return this;
  }
  /** Wanne (Innenraum, Ladefläche) */
  #tub(T, E, z0, z1, y, colr) {
    const { k, C } = this, w = .055; k.set(...colr); let first = null, last = null; for (let i = 1; i < C.length; i++) { const a = C[i - 1], b = C[i]; if (a.z < z0 - .002 || b.z > z1 + .002 || b.nx < .3) continue; const p = T[i - 1][E], q = T[i][E]; first ??= [p, a]; last = [q, b]; for (const s of [1, -1]) { k.q([p[0] * s, p[1], p[2]], [q[0] * s, q[1], q[2]], [(q[0] - w) * s, q[1] - .02, q[2]], [(p[0] - w) * s, p[1] - .02, p[2]], [0, 1, 0]); k.q([(p[0] - w) * s, p[1] - .02, p[2]], [(q[0] - w) * s, q[1] - .02, q[2]], [(q[0] - w) * s, y, q[2]], [(p[0] - w) * s, y, p[2]], [-s, 0, 0]); } k.q([p[0] - w, y, p[2]], [w - p[0], y, p[2]], [w - q[0], y, q[2]], [q[0] - w, y, q[2]], [0, 1, 0]); }
    for (const [e, d] of [[first, 1], [last, -1]]) if (e) { const [p] = e; k.q([p[0], p[1], p[2]], [-p[0], p[1], p[2]], [-p[0] + w, y, p[2]], [p[0] - w, y, p[2]], [0, 0, d]); }
  }
  /** Glashaus: Scheiben, Säulen, Dach */
  cabin() {
    const { k, S } = this, c = S.cab, lod = k.lod, h = S.h, wr = c.wr, dh = c.dh ?? .085, top = (z) => h - dh - (c.slope ? c.slope * Math.abs(z - (c.B + c.C) / 2) : 0), bw = (z) => { const q = this.col('z', clamp(z, this.zf + .5, this.zr - .3)), i = this.inset(this.top(z) - S.r, 0); return q.x - i - S.r * .75; }, e = c.e ?? .09, bA = c.bow ?? .07, roof = () => c.roof ? k.set(c.roof, { rough: .35, paint: 0 }) : k.paint(S.color ?? '#ffffff'), pil = () => c.pillar ? k.set(c.pillar, { rough: c.pillar === '#16181b' ? .85 : .5 }) : roof();
    const Y = (z) => this.top(z) - .004, tw = (t) => wr - (c.twR ?? 0) * t, zb = (u) => lerp(c.A + e, c.D - e, u), zt = (u) => lerp(c.B + e, c.C - e, u);
    const L = [{ b: [0, Y(c.A), c.A - bA], t: [0, top(c.B), c.B - bA], n: [0, -1] }, { b: [bw(c.A) - e * .8, Y(c.A), c.A], t: [tw(0) - e * .8, top(c.B), c.B], n: [0, -1] }, { b: [bw(c.A + e), Y(c.A + e), c.A + e], t: [tw(0), top(c.B + e), c.B + e], n: [1, 0], u: 0 }];
    const us = new Set([0, 1]); for (const [a, b] of c.win ?? []) { us.add(a); us.add(b); } const U = [...us].sort((a, b) => a - b); for (const u of U.slice(1)) L.push({ b: [bw(zb(u)), Y(zb(u)), zb(u)], t: [tw(u), top(zt(u)), zt(u)], n: [1, 0], u });
    const bR = c.bowR ?? .03; L.push({ b: [bw(c.D) - e * .8, Y(c.D), c.D], t: [tw(1) - e * .8, top(c.C), c.C], n: [0, 1] }, { b: [0, Y(c.D), c.D + bR], t: [0, top(c.C), c.C + bR], n: [0, 1] });
    const isWin = (i) => { if (i === 1) return c.front !== false; if (i === L.length - 1) return c.rear !== false; if (i === 2 || i === L.length - 2) return false; const m = (L[i - 1].u + L[i].u) / 2; return (c.win ?? []).some(([a, b]) => m > a && m < b); }, mir = (p, s) => [p[0] * s, p[1], p[2]], lo = c.lo ?? 0, hi = c.hi ?? 0; // lo/hi: Brüstung/Sturz über der Gürtellinie als Anteil
    for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], H = (s) => [(a.n[0] + b.n[0]) * s, .3, a.n[1] + b.n[1]]; if (isWin(i)) { const f = i === 1 ? 'front' : i === L.length - 1 ? 'back' : 'side', l0 = c['lo' + f] ?? lo, h0 = c['hi' + f] ?? hi, bl = mix(a.b, a.t, l0), br = mix(b.b, b.t, l0), tl = mix(a.t, a.b, h0), tr = mix(b.t, b.b, h0); if (f === 'side') { for (const s of [1, -1]) k.pane(mir(bl, s), mir(br, s), mir(tr, s), mir(tl, s), H(s)); } else { const [m0, c0, c1, m1] = i === 1 ? [bl, br, tr, tl] : [br, bl, tl, tr]; for (const s of [1, -1]) k.pane(mir(m0, s), mir(c0, s), mir(c1, s), mir(m1, s), [0, .3, a.n[1]], .03, true); } pil(); if (l0) for (const s of [1, -1]) k.q(mir(a.b, s), mir(b.b, s), mir(br, s), mir(bl, s), H(s)); if (h0) for (const s of [1, -1]) k.q(mir(tl, s), mir(tr, s), mir(b.t, s), mir(a.t, s), H(s)); } else { pil(); for (const s of [1, -1]) k.q(mir(a.b, s), mir(b.b, s), mir(b.t, s), mir(a.t, s), H(s)); } }
    // die flachen Front-/Heckscheiben haben einen Bogen; Mitte vorn wird über die Ecken gespannt
    roof(); const st = lod ? [[.05, dh * .8]] : [[.018, dh * .42], [.06, dh * .75], [.15, dh * .93]], P = L.map((q) => { const l = [q.t]; for (const [i, y] of st) l.push([q.t[0] - (q.n[0] ? i : q.t[0] ? i * .3 : 0), q.t[1] + y, q.t[2] - q.n[1] * i * 1.2]); return l; }), E = st.length;
    for (let i = 1; i < L.length; i++) { for (let j = 1; j <= E; j++) for (const s of [1, -1]) k.q(mir(P[i - 1][j - 1], s), mir(P[i][j - 1], s), mir(P[i][j], s), mir(P[i - 1][j], s), [(L[i].n[0] + L[i - 1].n[0]) * s, 1.4, L[i].n[1] + L[i - 1].n[1]]); const p = P[i - 1][E], q = P[i][E], f = lod ? [1, -1] : [1, .5, 0, -.5, -1], C = (v, u) => [v[0] * u, v[1] + dh * .35 * (1 - u * u) * Math.min(1, v[0] * 3), v[2]]; for (let j = 1; j < f.length; j++) k.q(C(p, f[j - 1]), C(p, f[j]), C(q, f[j]), C(q, f[j - 1]), [0, 1, 0]); }
    if (!lod) { k.set('#8d8a84', { rough: .95 }); for (let i = 1; i < L.length; i++) { const p = L[i - 1].t, q = L[i].t; k.q([p[0], p[1] - .005, p[2]], [-p[0], p[1] - .005, p[2]], [-q[0], q[1] - .005, q[2]], [q[0], q[1] - .005, q[2]], [0, -1, 0]); } } // Dachhimmel
    this.L = L; return this;
  }
  /** Türfugen bei z-Werten, Griffe */
  doors(zs, handles = [], y0 = this.S.sill + .1, y1) { const { k, S } = this; if (k.lod) return this; for (const z of zs) { const t = y1 ?? this.top(z) - S.r; k.set('#15161a', { rough: .9 }); const Y = [y0, ...this.Y.filter((y) => y > y0 && y < t), t]; for (let i = 1; i < Y.length; i++) { const a = this.col('z', z - .007), b = this.col('z', z + .007); if (Y[i] <= a.yb) continue; for (const s of [1, -1]) k.q(...[this.pt(a, Math.max(a.yb, Y[i - 1]), .005), this.pt(b, Math.max(a.yb, Y[i - 1]), .005), this.pt(b, Y[i], .005), this.pt(a, Y[i], .005)].map((p) => [p[0] * s, p[1], p[2]]), [s, 0, 0]); } } for (const [z, y, c] of handles) { k.set(...(c ?? PLASTIC)); const p = this.pt(this.col('z', z), y); for (const s of [1, -1]) k.box(.03, .03, .15, (p[0] + .008) * s, y, z, { b: .01 }); } return this; }
  /** Spiegel am Dreiecksfenster */
  mirrors(z, y, c = null, big = 1) { const { k } = this, p = this.pt(this.col('z', z), this.top(z) - .05); for (const s of [1, -1]) { if (c) k.set(c, { rough: .4 }); else k.paint(this.S.color ?? '#fff'); k.box(.17 * big, .12 * big, .09, (p[0] + .1 * big) * s, y, z, { b: .03 }); if (!k.lod) k.set('#a9bcc6', { rough: .1, metal: .9 }).box(.13 * big, .085 * big, .01, (p[0] + .1 * big) * s, y, z + .045, { b: 0 }); } return this; }
  /** Leuchtband auf der Haut mit dunklem Rand; dir 'f'|'r', s0..s1 ab Mitte, y0..y1 */
  light(ch, dir, s0, s1, y0, y1, c, o = {}) { const { k } = this, p = o.p ?? .012; if (o.frame !== 0 && !k.lod) { k.set(...(o.frame ?? PLASTIC)); this.band(dir, s0 - p, s1 + p, y0 - p, y1 + p, .006); } const mk = (s, chn) => { k.set(c, { rough: .15, lamp: chn }); this.band(dir, s0, s1, y0, y1, o.off ?? .012, s); const m = this.col(dir, (s0 + s1) / 2), q = this.pt(m, (y0 + y1) / 2, .04); k.lamp(chn, q[0] * s, q[1], q[2], dir === 'f' ? -1 : 1, o.size ?? 1); }; mk(1, ch === 3 ? 4 : ch); mk(-1, ch); return this; }
}
/** runde Lampe mit Ring */
export function roundLamp(k, ch, x, y, z, r, dz, o = {}) { for (const s of o.one ? [1] : [1, -1]) { const X = x * s, c = ch === 3 ? s > 0 ? 4 : 3 : ch; if (o.ring !== 0) k.set(...(o.ring ?? CHROME)).cyl(r * 1.18, r * 1.1, .05, 'z', X, y, z, 16); k.set(o.c ?? '#f4f0e0', { rough: .12, lamp: c }).cyl(dz < 0 ? r * .82 : r, dz < 0 ? r : r * .82, .03, 'z', X, y, z + dz * .03, 16); k.lamp(c, X, y, z + dz * .06, dz, o.size ?? 1); } }
export { RUBBER, PLASTIC, CHROME, STEEL, INNER, SEAT, clamp, lerp, interp };

/** Innenraum: Sitze (z-Reihen), Armaturenbrett, Lenkrad */
export function interior(k, S, o = {}) {
  if (k.lod) return; const f = o.floor ?? (S.sill ?? .2) + .1, x = o.x ?? .36, c = o.color ?? SEAT; for (const [z, n, w] of o.rows ?? []) { for (const X of n === 1 ? [0] : [x, -x]) { k.set(...[c].flat()); const sw = w ?? .48; k.box(sw, .16, .48, X, f + .2, z, { b: .05 }); k.box(sw, .56, .13, X, f + .5, z + .27, { b: .05, rx: .18 }); if (n !== 1) k.box(.22, .15, .09, X, f + .87, z + .35, { b: .035, rx: .12 }); } }
  const d = o.dash; if (d) { k.set('#2b2d30', { rough: .85 }); k.box(S.w * .8, .2, .34, 0, d[1], d[0], { b: .06 }); k.box(.32, .1, .16, -x, d[1] + .1, d[0] + .02, { b: .04 }); k.set('#9fd0c8', { rough: .4, lamp: 7 }).box(.22, .045, .01, -x, d[1] + .11, d[0] + .105, { b: 0 }); }
}

// --- Räder: Radius 1, Breite 1, Außenseite +x ---
const WHEELS = {
  stahl: (k) => { tyre(k, .68); k.set('#a7adb1', { rough: .4, metal: .5 }); k.lathe([[.3, .69], [.18, .6], [.26, .42], [.36, .3], [.34, 0]], 20); k.set('#1b1c1e', { rough: .8 }); if (!k.lod) for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; k.box(.04, .1, .1, .235, Math.cos(a) * .5, Math.sin(a) * .5, { b: 0, rx: a }); } },
  chrom: (k) => { tyre(k, .66); k.set('#e6e2d6', { rough: .8 }).lathe([[.452, .86], [.462, .8], [.452, .74]], 22); k.set('#b9c0c4', { rough: .35, metal: .5 }).lathe([[.32, .68], [.2, .6], [.24, .46]], 20); k.set('#e2e6e8', { rough: .15, metal: 1 }).lathe([[.24, .46], [.4, .36], [.47, .2], [.48, 0]], 20); },
  alu: (k) => { tyre(k, .72); k.set('#c3c8cc', { rough: .28, metal: .7 }).lathe([[.4, .73], [.38, .68], [.2, .66]], 24); k.set('#33363a', { rough: .6, metal: .3 }).lathe([[.1, .67], [.1, 0]], 20); k.set('#c3c8cc', { rough: .28, metal: .7 }); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; for (const d of [-.13, .13]) k.box(.12, .56, .1, .3, Math.cos(a + d) * .4, Math.sin(a + d) * .4, { b: .03, rx: a + d * 1.3 }); } k.cyl(.17, .13, .2, 'x', .3, 0, 0, 10); },
  sport: (k) => { tyre(k, .78, .47); k.set('#2c2f33', { rough: .3, metal: .7 }).lathe([[.43, .79], [.4, .73], [.1, .7]], 24); k.set('#8b8f92', { rough: .5, metal: .7 }).lathe([[.05, .6], [.05, 0]], 20); k.set('#c5342a', { rough: .5 }).box(.14, .26, .3, .1, .42, .3, { b: .03 }); k.set('#3a3e43', { rough: .28, metal: .7 }); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; k.box(.1, .62, .065, .3, Math.cos(a) * .4, Math.sin(a) * .4, { b: .02, rx: a }); } k.cyl(.15, .1, .16, 'x', .32, 0, 0, 10); },
  gold: (k) => { tyre(k, .8, .48); k.set('#c79a45', { rough: .28, metal: .75 }).lathe([[.45, .81], [.43, .745], [.12, .72]], 28); k.set('#6f7478', { rough: .45, metal: .7 }).lathe([[.02, .66], [.02, 0]], 24); k.set('#f0641e', { rough: .45 }).box(.16, .28, .34, .08, .4, .34, { b: .03 }); k.set('#c79a45', { rough: .26, metal: .75 }); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; for (const d of [-.07, .07]) k.box(.09, .62, .045, .33, Math.cos(a + d * .6) * .43, Math.sin(a + d * .6) * .43, { b: .014, rx: a + d * 1.9 }); } k.set('#1a1c1f', { rough: .4, metal: .4 }).cyl(.13, .1, .16, 'x', .34, 0, 0, 12); k.set('#f0641e', { rough: .4 }).cyl(.065, .055, .06, 'x', .44, 0, 0, 6); }, // Reformator: neun Doppelspeichen, Zentralverschluss
  lkw: (k) => { tyre(k, .64, .44); k.set('#d8d6cf', { rough: .5, metal: .2 }).lathe([[.34, .65], [.1, .58], [.02, .4], [.3, .3], [.42, .22], [.42, 0]], 20); k.set('#8b8f92', { rough: .5, metal: .5 }); if (!k.lod) for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; k.cyl(.035, .035, .1, 'x', .1, Math.cos(a) * .47, Math.sin(a) * .47, 5); } },
  traktor: (k) => { k.set('#1d1e20', { rough: .95 }).lathe([[-.3, .62], [-.46, .74], [-.46, .88], [-.34, .95], [.34, .95], [.46, .88], [.46, .74], [.3, .62]], 26); if (!k.lod) for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283, s = i % 2 ? 1 : -1; k.at(0, 0, 0, a); k.box(.52, .09, .09, .21 * s, .965, 0, { b: .02, ry: .55 * s }); k.off(); } k.set('#e0c23c', { rough: .5 }).lathe([[.3, .63], [.12, .58], [.02, .36], [.16, .26], [.2, 0]], 22); k.lathe([[-.3, 0], [-.3, .63]], 14); },
  klein: (k) => { tyre(k, .58, .42); k.set('#e9e6dc', { rough: .5 }).lathe([[.36, .59], [.24, .5], [.3, .2], [.34, 0]], 16); },
  kiste: (k) => { k.set('#26272a', { rough: .9 }).lathe([[-.3, .86], [-.5, .92], [-.3, 1], [.3, 1], [.5, .92], [.3, .86], [-.3, .86]], 26); k.set('#c0392b', { rough: .5 }).lathe([[-.2, .86], [-.2, .8], [.2, .8], [.2, .86]], 26); k.set('#d8d4c8', { rough: .4, metal: .3 }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; k.box(.09, .8, .045, 0, Math.cos(a) * .42, Math.sin(a) * .42, { b: 0, rx: a }); } k.cyl(.12, .12, .9, 'x', 0, 0, 0, 10); },
};
function tyre(k, ri, w = .45) { k.set('#1c1d1f', { rough: .92 }).lathe([[-w + .12, ri], [-w, ri + (1 - ri) * .35], [-w, ri + (1 - ri) * .72], [-w + .1, .985], [-w + .22, 1], [w - .22, 1], [w - .1, .985], [w, ri + (1 - ri) * .72], [w, ri + (1 - ri) * .35], [w - .12, ri]], k.lod ? 10 : 24); if (!k.lod) { k.set('#0f1011', { rough: 1 }); for (const x of [-.12, .12]) k.lathe([[x - .025, 1.003], [x + .025, 1.003]], 24); } k.set('#2c2e31', { rough: .8 }).lathe([[-w + .12, 0], [-w + .12, ri]], 12); }

/** Fahrer für Mitspielerautos: sitzt mit der Hüfte im Ursprung, Hände am Lenkrad */
function bust(k) {
  k.paint('#ffffff', .9); k.box(.4, .5, .24, 0, .3, .04, { b: .08, tx: 1.05 }); k.box(.34, .14, .24, 0, .02, 0, { b: .05 }); for (const s of [1, -1]) { k.pipe([[.2 * s, .48, .02], [.25 * s, .28, -.12], [.14 * s, .32, -.38]], .05, 6); }
  k.set('#3a4048', { rough: .95 }); for (const s of [1, -1]) k.pipe([[.1 * s, 0, 0], [.12 * s, .06, -.44], [.12 * s, -.3, -.62]], .075, 6); k.set('#dba887', { rough: .8 }); k.cyl(.055, .055, .12, 'y', 0, .59, .03, 8); k.lathe([[-.1, 0], [-.09, .075], [0, .105], [.09, .075], [.1, 0]].map(([a, b]) => [a * .95, b]), 10, 0, .74, 0); for (const s of [1, -1]) k.box(.07, .06, .08, .13 * s, .33, -.4, { b: .02 }); k.box(.03, .04, .04, 0, .72, -.1, { b: .01 }); k.set('#4a3524', { rough: 1 }); k.box(.2, .1, .2, 0, .82, .025, { b: .045 }); k.box(.19, .14, .07, 0, .75, .09, { b: .03 });
}

// --- Zeichnen: ein InstancedMesh je Geometrie ---
class Batch {
  constructor(root, geo, mat, cast, state = true) { this.root = root; this.geo = geo; this.mat = mat; this.cast = cast; this.state = state; this.cap = 0; this.n = 0; this.#grow(8); }
  #grow(c) {
    const old = this.mesh, g = this.geo.clone(); for (const k of Object.keys(this.geo.attributes)) g.setAttribute(k, this.geo.attributes[k]); const A = {}; if (this.state) for (const [k, n] of [['aPaint', 3], ['aS', 4], ['aS2', 4]]) { A[k] = new THREE.InstancedBufferAttribute(new Float32Array(c * n), n).setUsage(THREE.DynamicDrawUsage); if (this.A) A[k].array.set(this.A[k].array); g.setAttribute(k, A[k]); } const m = new THREE.InstancedMesh(g, this.mat, c); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); old.removeFromParent(); old.dispose(); } m.frustumCulled = false; m.castShadow = this.cast; m.receiveShadow = this.state; m.count = 0; if (!this.state) m.renderOrder = 3; this.root.add(m); this.mesh = m; this.A = A; this.cap = c;
  }
  add(mx, L) { if (this.n >= this.cap) this.#grow(this.cap * 2); const i = this.n++; mx.toArray(this.mesh.instanceMatrix.array, i * 16); if (this.state && L) { const { aPaint: P, aS: S, aS2: T } = this.A; P.array.set(L.paint, i * 3); S.array.set(L.a, i * 4); T.array.set(L.b, i * 4); } }
  flush() { const m = this.mesh, n = this.n; m.count = n; m.visible = n > 0; if (n) for (const [a, s] of [[m.instanceMatrix, 16], ...Object.values(this.A).map((a) => [a, a.itemSize])]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * s); a.needsUpdate = true; } this.n = 0; }
}
const PL = new THREE.Color(), cache = new Map(), geos = new Map();
export const paintOf = (c) => { let p = cache.get(c); if (!p) { PL.set(c ?? '#888'); cache.set(c, p = [PL.r, PL.g, PL.b]); } return p; };
const BLANK = { paint: [1, 1, 1], a: [0, 0, 0, 0], b: [0, 0, 0, 0] };
/** Geometrien eines Typs: build(k, lod) füllt den Baukasten. Räder kommen in der fernen Fassung gleich mit hinein. */
export function geometry(type, def, lod) { const key = type + lod; if (geos.has(key)) return geos.get(key); const k = new Kit(lod); def.build(k); if (lod) for (const w of def.wheels ?? []) { k.set('#1f2022', { rough: .9 }).cyl(w.r, w.r, (w.w ?? .2) * .95, 'x', w.x, w.r, w.z, 16); k.set('#9da2a6', { rough: .5 }).cyl(w.r * .6, w.r * .6, .02, 'x', w.x + Math.sign(w.x) * (w.w ?? .2) * .5, w.r, w.z, 12); } const g = k.geo(); geos.set(key, g); return g; }
const wgeo = new Map(); function wheelGeo(s) { if (!wgeo.has(s)) { const k = new Kit(0); (WHEELS[s] ?? WHEELS.stahl)(k); wgeo.set(s, k.geo().solid); } return wgeo.get(s); }
/** Netze aller Sorten bauen (nah, fern, Räder); gibt alle 30 ms den Hauptfaden frei, damit das Ladebild weiterläuft */
export async function vorbauen(types) { let t0 = performance.now(); for (const [t, d] of Object.entries(types)) if (d.build) { for (const l of [1, 0]) { try { geometry(t, d, l); } catch (e) { console.error('[fahrzeug] Modell', t, e); } if (performance.now() - t0 > 30 && !document.hidden) { await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); } } for (const w of d.wheels ?? []) wheelGeo(w.style ?? d.wheel ?? 'stahl'); } }

export class CarRenderer {
  constructor(ctx) { this.ctx = ctx; this.root = new THREE.Group(); this.root.name = 'autos'; ctx.scene.add(this.root); this.b = new Map(); this.fr = new THREE.Frustum(); this.sp = new THREE.Sphere(); this.near = 75; this.far = 620; this.queue = []; }
  #batch(key, geo, mat, cast, state) { let b = this.b.get(key); if (!b) this.b.set(key, b = new Batch(this.root, geo(), mat, cast, state)); return b; }
  begin() { const c = this.ctx.camera; c.updateMatrixWorld(); this.fr.setFromProjectionMatrix(_m.multiplyMatrices(c.projectionMatrix, _i.copy(c.matrixWorld).invert())); this.near = [45, 75, 100][this.ctx.quality]; this.built = 0; }
  /** ein Fahrzeug zeichnen; L = {paint:[r,g,b], a:[vorn,hinten,links,rechts], b:[rück,blau,gelb,Kennzeichen 0..1]}. Gibt die Entfernungsstufe zurück (0 nah, 1 fern, -1 nicht im Bild) */
  draw(v, L) {
    const o = v.object3d, c = this.ctx.camera.position, d = Math.hypot(o.position.x - c.x, o.position.y - c.y, o.position.z - c.z); v.camDist = d; if (!o.visible || d > this.far * (v.dims.l > 6 ? 1.6 : 1)) return -1; this.sp.center.copy(o.position); this.sp.center.y += v.dims.h * .5; this.sp.radius = v.rad + 1; const see = this.fr.intersectsSphere(this.sp); if (!see && d > 45) return -1;
    const M = _v.compose(o.position, o.quaternion, o.scale), t = v.type, def = v.def; let lod = d < this.near * (v.dims.l > 6 ? 1.3 : 1) ? 0 : 1; const key = t + lod; if (!this.b.has(key)) { if (this.built > 0) { const alt = t + (1 - lod); if (!this.b.has(alt)) return -1; lod = 1 - lod; } this.built++; }
    if (lod) { this.#batch(t + 1, () => geometry(t, def, 1).solid, def.schneefrei ? mats().solidFrei : mats().solid, false, true).add(M, L); return 1; }
    const g = geometry(t, def, 0); this.#batch(t + 0, () => g.solid, def.schneefrei ? mats().solidFrei : mats().solid, true, true).add(M, L); if (g.glass) this.#batch(t + 'g', () => g.glass, mats().glass, false, false).add(M);
    for (const w of v.wheels) { const s = w.x < 0 ? -1 : 1, y = w.r + clamp(w.c, -.14, .2); _e.set(0, -(w.angle ?? 0) + (s < 0 ? Math.PI : 0), 0); _q.setFromEuler(_e); _w.makeRotationFromQuaternion(_q); _r.makeRotationX(-w.spin * s); _w.multiply(_r); _r.makeScale(w.w, w.r, w.r); _w.multiply(_r).setPosition(w.x, y, w.z); _w.premultiply(M); const st = w.style ?? def.wheel ?? 'stahl'; this.#batch('rad:' + st, () => wheelGeo(st), mats().solid, true, true).add(_w, BLANK); }
    if (v.driver === 'npc' && v.showDriver !== false && !v.person) { _w.makeTranslation(v.seat.x, v.seat.y - (v.def.low ?? 0), v.seat.z).premultiply(M); this.#batch('fahrer', () => { const k = new Kit(0); bust(k); return k.geo().solid; }, mats().solid, false, true).add(_w, v._shirt ??= { paint: paintOf(['#3f6fa8', '#a84f3f', '#4f7d5a', '#d8cfb8', '#5a5a66', '#c48a3a', '#7a4f6d', '#2f4a5a'][v.id % 8]), a: BLANK.a, b: BLANK.b }); } return 0;
  }
  flush() { for (const b of this.b.values()) b.flush(); }
  lampsOf(type, def) { return (geos.get(type + 0) ?? geos.get(type + 1) ?? geometry(type, def, 1)).lamps; }
}
const _v = new THREE.Matrix4(), _w = new THREE.Matrix4(), _r = new THREE.Matrix4(), _i = new THREE.Matrix4();
/** Einzelnes Standmodell (Schaufenster, Autozug, Kulisse): Object3D ohne Fahrverhalten */
export function staticModel(type, def, color, lod = 0) {
  const o = new THREE.Group(), g = geometry(type, def, lod), bake = (src) => { const n = src.clone(), c = n.attributes.color, m = n.attributes.aM, p = paintOf(color ?? def.colors?.[0] ?? '#888'); n.setAttribute('color', c.clone()); const k = n.attributes.color; for (let i = 0; i < k.count; i++) if (m.getX(i) > .5) k.setXYZ(i, k.getX(i) * p[0], k.getY(i) * p[1], k.getZ(i) * p[2]); return n; }, b = new THREE.Mesh(bake(g.solid), mats().one); b.castShadow = b.receiveShadow = true; o.add(b); if (g.glass) o.add(new THREE.Mesh(g.glass, mats().glass));
  if (!lod) for (const w of def.wheels ?? []) { const m = new THREE.Mesh(wheelGeo(w.style ?? def.wheel ?? 'stahl'), mats().one); m.position.set(w.x, w.r, w.z); if (w.x < 0) m.rotation.y = Math.PI; m.scale.set(w.w ?? .2, w.r, w.r); m.castShadow = true; o.add(m); } o.name = 'modell:' + type; return o;
}
/** Teil mit eigener Bewegung (Bürsten, Lenkrad): Mesh aus einer Baukastenfunktion */
export function partMesh(fn, cast = true, schneefrei = false) { const k = new Kit(0); fn(k); const m = new THREE.Mesh(k.geo().solid, schneefrei ? mats().oneFrei : mats().one); m.castShadow = cast; return m; }
export const wheelStyles = Object.keys(WHEELS);

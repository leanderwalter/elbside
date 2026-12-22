// Baukasten der Stadtmöbel: ein Material für alles, ein Texturatlas, Kit = kleine Geometrie-Werkbank, Platte = fertige Vorlage aus getippten Feldern.
import * as THREE from 'three';
import { SW, ATLAS } from './furniture-atlas.js';

/** Gemeinsame Uniforms (Zeit, Nacht, Auge, Güte, Schnee, Markttag) */
export const U = { uEye: { value: new THREE.Vector3() }, uNight: { value: 0 }, uTime: { value: 0 }, uFar: { value: 1 }, uSnow: { value: 0 }, uDay: { value: 1 } };

const VERT_HEAD = `
attribute vec4 aLod; uniform vec3 uEye; uniform float uFar, uTime, uDay; varying float vHoehe;
#ifndef NUR_TIEFE
attribute vec3 aCol; attribute vec4 aMat; varying vec3 vCol; varying vec4 vMatz; varying float vOben;
#endif
`;
// aLod: Mitte (1/64 m), Fußhöhe, Kennzahl. |Kennzahl| = dMax/4*128 + dMin/4, negativ = harter Wechsel (Fernfassung übernimmt), sonst sanftes Einsinken.
const VERT_BODY = `
{ vec3 mi = aLod.xyz / 64.; float k = abs(aLod.w), dMax = floor(k / 128.) * 4., dMin = mod(k, 128.) * 4.;
  vec3 wm = (modelMatrix * vec4(mi, 1.)).xyz; float d = distance(wm.xz, uEye.xz) * uFar;
  float s = step(dMin, d) * (aLod.w < 0. ? 1. - step(dMax, d) : 1. - smoothstep(dMax * .84, dMax, d));
  #ifdef MARKT
    s *= smoothstep(0., .12, uDay * 1.12 - fract(sin(dot(floor(mi.xz * 2.), vec2(12.98, 78.23))) * 437.5));
  #endif
  vHoehe = transformed.y - mi.y;
  #ifndef NUR_TIEFE
    if (aMat.w > .02 && aMat.w < .9) { float t = uTime * 1.6 + mi.x * .7 + mi.z * .4; transformed.x += sin(t) * aMat.w * .12; transformed.z += cos(t * .83) * aMat.w * .08; }
  #endif
  transformed.y = mi.y + (transformed.y - mi.y) * s; if (s < .02) transformed = mi; }
`;
function patch(shader, depth) {
  Object.assign(shader.uniforms, U);
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY + (depth ? '' : `
    vec3 c0 = aCol; vCol = c0 * (c0 * (c0 * .305306011 + .682171111) + .012522878); vMatz = aMat; vOben = normalize(mat3(modelMatrix) * normal).y;`));
  if (depth) return;
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vCol; varying vec4 vMatz; varying float vHoehe, vOben; uniform float uNight, uSnow, uTime;`)
    .replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb *= vCol * mix(.7, 1., smoothstep(-.05, .55, vHoehe));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82, .85, .9), uSnow * smoothstep(.45, .85, vOben) * step(vMatz.z, .1));`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMatz.x;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMatz.y;')
    .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vCol * vMatz.z * mix(.04, 3.4, uNight) * (vMatz.w > .9 ? step(.55, fract(uTime * .8)) * 1.6 : 1.);`);
}
let mats;
/** Materialien: fest, cut (Netze, Glas, Speichen), dazu die Tiefenfassung für Schatten; markt = eigene Fassung, die nachts verschwindet */
export function materials(atlas) {
  if (mats) return mats;
  const make = (defs, cut) => { const m = new THREE.MeshStandardMaterial({ map: atlas, transparent: cut, depthWrite: !cut, side: cut ? THREE.DoubleSide : THREE.FrontSide }); m.defines = { ...m.defines, ...defs }; m.onBeforeCompile = (s) => patch(s); m.customProgramCacheKey = () => 'moebel' + JSON.stringify(defs) + cut; return m; };
  const depth = (defs) => { const m = new THREE.MeshDepthMaterial(); m.defines = { ...m.defines, NUR_TIEFE: 1, ...defs }; m.onBeforeCompile = (s) => patch(s, true); m.customProgramCacheKey = () => 'moebeltiefe' + JSON.stringify(defs); return m; };
  return mats = { fest: make({}, false), cut: make({}, true), tiefe: depth({}), markt: make({ MARKT: 1 }, false), marktTiefe: depth({ MARKT: 1 }) };
}

/** kleiner Zufallsgenerator (0..1), aus Zahlen gesät */
export function rng(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };

const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), eu = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), nm = new THREE.Matrix3(), UP = new THREE.Vector3(0, 1, 0);
const hexes = new Map(); const rgb = (h) => { let c = hexes.get(h); if (!c) { const n = parseInt(h.slice(1), 16); hexes.set(h, c = [n >> 16, n >> 8 & 255, n & 255]); } return c; };
const part = () => ({ p: [], n: [], c: [], m: [], u: [], t: [], i: [] });

/** Werkbank. Angaben je Teil: x,y,z, rx,ry,rz, c Farbe, sw Muster aus dem Atlas, r Rauheit, m Metall, g Glühen, w Wackeln, tint 1 = Stückfarbe, uv [Musterfeld] = ganzes Bild, cut = durchsichtig */
export class Kit {
  constructor(seed = 7) { this.fest = part(); this.cut = part(); this.stack = [new THREE.Matrix4()]; this.rnd = rng(seed); }
  /** Untergruppe an anderer Stelle */
  at(x, y, z, ry, fn, s = 1) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(s, s, s)); this.stack.push(this.stack.at(-1).clone().multiply(m)); fn(this); this.stack.pop(); return this; }
  geo(g, o = {}) {
    const P = o.cut ? this.cut : this.fest, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, base = P.p.length / 3, c = rgb(o.c ?? '#ffffff');
    m4.compose(v1.set(o.x ?? 0, o.y ?? 0, o.z ?? 0), q4.setFromEuler(eu.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), v2.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1)).premultiply(this.stack.at(-1)); nm.getNormalMatrix(m4);
    const f = SW[o.uv ?? o.sw ?? 'plain'], pad = o.uv ? 1 : 6, mpp = (o.sm ?? 2) / f[2], oa = this.rnd(), ob = this.rnd(), dim = o.dim; // dim: [Länge u, Länge v] in m
    const W = f[2] - pad * 2, H = f[3] - pad * 2; let su = 1, sv = 1, u0 = 0, v0 = 0; if (!o.uv && dim) { su = Math.min(1, dim[0] / mpp / W); sv = Math.min(1, dim[1] / mpp / H); u0 = oa * (1 - su); v0 = ob * (1 - sv); }
    const mt = [Math.round((o.r ?? .85) * 255), Math.round((o.m ?? 0) * 255), Math.round((o.g ?? 0) * 255), Math.round((o.w ?? 0) * 255)];
    for (let k = 0; k < pos.count; k++) {
      v3.fromBufferAttribute(pos, k).applyMatrix4(m4); P.p.push(v3.x, v3.y, v3.z); v3.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize(); P.n.push(v3.x, v3.y, v3.z);
      P.c.push(c[0], c[1], c[2]); P.m.push(...mt); P.t.push(o.tint ? 1 : 0);
      let a = uv ? uv.getX(k) : 0, b = uv ? uv.getY(k) : 0; if (o.uw) a = o.uw[0] + a * (o.uw[1] - o.uw[0]);
      P.u.push((f[0] + pad + (u0 + a * su) * W) / ATLAS, (f[1] + pad + (1 - v0 - b * sv) * H) / ATLAS);
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) P.i.push(base + g.index.getX(k)); else for (let k = 0; k < pos.count; k++) P.i.push(base + k);
    return this;
  }
  /** Quader w×h×d, Mitte unten bei (x,y,z) (o.mid: Mitte). Maserung läuft längs. o.skip: Seiten weglassen ('px nx py ny pz nz') */
  box(w, h, d, o = {}) {
    const F = [['px', 1, 0, 0, d, h], ['nx', -1, 0, 0, d, h], ['py', 0, 1, 0, w, d], ['ny', 0, -1, 0, w, d], ['pz', 0, 0, 1, w, h], ['nz', 0, 0, -1, w, h]], p = [], n = [], u = [], ix = [], oy = o.mid ? 0 : h / 2, tx = o.taper ?? 1;
    for (const [name, a, b, c, A, B] of F) {
      if (o.skip?.includes(name) || name === 'ny' && !o.mid && !(o.y > .12)) continue; const k = p.length / 3;
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { let X, Y, Z; if (a) { X = a * w / 2; Y = t * h / 2; Z = -a * s * d / 2; } else if (b) { X = s * w / 2; Y = b * h / 2; Z = -b * t * d / 2; } else { X = c * s * w / 2; Y = t * h / 2; Z = c * d / 2; } const q = Y > 0 ? tx : 1; p.push(X * q, Y + oy, Z * q); n.push(a, b, c); const U0 = (s + 1) / 2, V0 = (t + 1) / 2; if (o.uv) u.push(U0, V0); else { const l = o.sm ?? 2, m = this._o ??= 0; B > A ? u.push(fit(V0, B, l, m), fit(U0, A, l, m)) : u.push(fit(U0, A, l, m), fit(V0, B, l, m)); } }
      ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    this._o = ((this._o ?? 0) + .37) % 1; return this.geo(raw(p, n, u, ix), o);
  }
  /** Zylinder/Kegel von y aus nach oben */
  cyl(r0, r1, h, seg, o = {}) { const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, !!o.open, o.t0 ?? 0, o.tl ?? Math.PI * 2); if (!o.mid) g.translate(0, h / 2, 0); let dim = [Math.PI * 2 * Math.max(r0, r1), h]; if (o.sw === 'wood') { const a = g.attributes.uv.array; for (let i = 0; i < a.length; i += 2) [a[i], a[i + 1]] = [a[i + 1], a[i]]; dim = [h, dim[0]]; } return this.geo(g, { dim, ...o }); }
  ball(r, a, b, o = {}) { return this.geo(new THREE.SphereGeometry(r, a, b, 0, Math.PI * 2, 0, o.halb ? Math.PI / 2 : Math.PI), { dim: [Math.PI * 2 * r, Math.PI * r], ...o }); }
  /** Drehkörper aus Profil [[r,y],...] */
  lathe(prof, seg, o = {}) { return this.geo(new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), seg), { dim: [1, 1], ...o }); }
  /** Rohr durch Punkte [[x,y,z],...] */
  tube(pts, r, seg = 5, o = {}) {
    const p = [], n = [], u = [], ix = [], V = pts.map((q) => new THREE.Vector3(...q)), T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(); let len = 0;
    V.forEach((q, i) => {
      if (i) len += q.distanceTo(V[i - 1]); const a = V[o.closed ? (i - 1 + V.length) % V.length : Math.max(0, i - 1)], b = V[o.closed ? (i + 1) % V.length : Math.min(V.length - 1, i + 1)]; T.subVectors(b, a).normalize();
      A.set(Math.abs(T.y) > .9 ? 1 : 0, Math.abs(T.y) > .9 ? 0 : 1, 0).cross(T).normalize(); B.crossVectors(T, A);
      for (let k = 0; k <= seg; k++) { const w = k / seg * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), nx = A.x * c + B.x * s, ny = A.y * c + B.y * s, nz = A.z * c + B.z * s; p.push(q.x + nx * r, q.y + ny * r, q.z + nz * r); n.push(nx, ny, nz); u.push(Math.min(1, len / 2), k / seg * .1); }
    });
    const m = V.length, S = seg + 1; for (let i = 0; i < (o.closed ? m : m - 1); i++) for (let k = 0; k < seg; k++) { const a = i * S + k, b = (i + 1) % m * S + k; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    return this.geo(raw(p, n, u, ix), o);
  }
  /** Rechteck w×h, schaut nach -z (ry dreht), ganzes Atlasbild bei uv */
  quad(w, h, o = {}) { const y = o.mid ? -h / 2 : 0; return this.geo(raw([w / 2, y, 0, -w / 2, y, 0, -w / 2, y + h, 0, w / 2, y + h, 0], [0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1], [0, 0, 1, 0, 1, 1, 0, 1], [0, 1, 2, 0, 2, 3]), { dim: [w, h], ...o }); }
  /** freie Dreiecke: Punkte flach, Flächennormalen, uv 0..1 */
  tris(p, u, o = {}) { const n = []; for (let i = 0; i < p.length; i += 9) { v1.set(p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]); v2.set(p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]); v3.crossVectors(v1, v2).normalize(); for (let k = 0; k < 3; k++) n.push(v3.x, v3.y, v3.z); } return this.geo(raw(p, n, u ?? new Array(p.length / 3 * 2).fill(.5), null), o); }
  /** Viereck aus vier Ecken (von vorn gegen den Uhrzeigersinn) */
  face(a, b, c, d, o = {}) { return this.tris([...a, ...b, ...c, ...a, ...c, ...d], [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], { dim: [Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2])], ...o }); }
  /** knubbeliger Klumpen (Busch, Gemüse, Sand) */
  lump(r, o = {}) { const g = new THREE.IcosahedronGeometry(r, o.det ?? 1), p = g.attributes.position, k = o.noise ?? .16, s = this.rnd() * 50; for (let i = 0; i < p.count; i++) { v1.fromBufferAttribute(p, i); const f = 1 + (hash(Math.round(v1.x * 40) + s, Math.round(v1.y * 40) * 3 + Math.round(v1.z * 40)) - .5) * 2 * k; p.setXYZ(i, v1.x * f, v1.y * f, v1.z * f); } const e = g.clone(); e.computeVertexNormals(); const n = e.attributes.normal; for (let i = 0; i < p.count; i++) { v1.fromBufferAttribute(p, i).normalize(); v2.fromBufferAttribute(n, i).lerp(v1, .7).normalize(); n.setXYZ(i, v2.x, v2.y, v2.z); } return this.geo(e, { dim: [r * 4, r * 3], ...o }); }
  done() { return { fest: pack(this.fest), cut: pack(this.cut) }; }
}
/** Strecke der Länge len im Musterfeld (l Meter breit): Anteil t 0..1 -> uv, zufällig verschoben */
function fit(t, len, l, off) { const s = Math.min(1, len / l); return off * (1 - s) + t * s; }
function raw(p, n, u, ix) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); if (ix) g.setIndex(ix); return g; }
function pack(P) {
  const N = P.p.length / 3; if (!N) return null; let r = 0, h = 0; for (let i = 0; i < N; i++) { r = Math.max(r, Math.hypot(P.p[i * 3], P.p[i * 3 + 2])); h = Math.max(h, P.p[i * 3 + 1]); }
  return { N, p: Float32Array.from(P.p), n: Float32Array.from(P.n), c: Uint8Array.from(P.c), m: Uint8Array.from(P.m), u: Uint16Array.from(P.u, (v) => Math.max(0, Math.min(65535, Math.round(v * 65535)))), t: Uint8Array.from(P.t), i: Uint32Array.from(P.i), r, h };
}
/** Kennzahl für aLod.w */
export const lod = (dMin, dMax, hart) => (Math.round(dMax / 4) * 128 + Math.round(dMin / 4)) * (hart ? -1 : 1);

/** Fügt Stücke [{tpl, x,y,z, rot, s, tint:[r,g,b] 0..255, code, cx,cy,cz}] zu einer Geometrie zusammen (Generator, gibt zwischendurch Zeit ab). org = Ursprung des Netzes */
export function* merge(list, org) {
  let N = 0, I = 0; for (const q of list) { N += q.tpl.N; I += q.tpl.i.length; } if (!N) return null;
  const p = new Float32Array(N * 3), n = new Int8Array(N * 4), c = new Uint8Array(N * 4), m = new Uint8Array(N * 4), u = new Uint16Array(N * 2), l = new Int16Array(N * 4), ix = N > 65535 ? new Uint32Array(I) : new Uint16Array(I); let b = 0, bi = 0, work = 0, r2 = 0, y0 = 1e9, y1 = -1e9, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const q of list) {
    const t = q.tpl, s = q.s ?? 1, C = Math.cos(q.rot ?? 0) , S = Math.sin(q.rot ?? 0), ox = q.x - org.x, oy = q.y - org.y, oz = q.z - org.z, T = q.tint, nei = q.nei ?? 0, sx = s * (q.sx ?? 1), lx = Math.round(((q.cx ?? q.x) - org.x) * 64), ly = Math.round(((q.cy ?? q.y) - org.y) * 64), lz = Math.round(((q.cz ?? q.z) - org.z) * 64);
    if (q.ref) { q.ref.off = b; q.ref.N = t.N; }
    for (let k = 0; k < t.N; k++) {
      const a = k * 3, e = b + k, X = t.p[a] * sx, Y = t.p[a + 1] * s + X * nei, Z = t.p[a + 2] * s, wx = X * C + Z * S + ox, wy = Y + oy, wz = -X * S + Z * C + oz; p[e * 3] = wx; p[e * 3 + 1] = wy; p[e * 3 + 2] = wz;
      if (wx < x0) x0 = wx; if (wx > x1) x1 = wx; if (wy < y0) y0 = wy; if (wy > y1) y1 = wy; if (wz < z0) z0 = wz; if (wz > z1) z1 = wz;
      const nx = t.n[a], nz = t.n[a + 2]; n[e * 4] = (nx * C + nz * S) * 127; n[e * 4 + 1] = t.n[a + 1] * 127; n[e * 4 + 2] = (-nx * S + nz * C) * 127;
      if (T && t.t[k]) { c[e * 4] = t.c[a] * T[0] / 255; c[e * 4 + 1] = t.c[a + 1] * T[1] / 255; c[e * 4 + 2] = t.c[a + 2] * T[2] / 255; } else { c[e * 4] = t.c[a]; c[e * 4 + 1] = t.c[a + 1]; c[e * 4 + 2] = t.c[a + 2]; }
      const f = e * 4; m[f] = t.m[k * 4]; m[f + 1] = t.m[k * 4 + 1]; m[f + 2] = t.m[k * 4 + 2]; m[f + 3] = t.m[k * 4 + 3]; l[f] = lx; l[f + 1] = ly; l[f + 2] = lz; l[f + 3] = q.code; u[e * 2] = t.u[k * 2]; u[e * 2 + 1] = t.u[k * 2 + 1];
    }
    for (let k = 0; k < t.i.length; k++) ix[bi + k] = t.i[k] + b; b += t.N; bi += t.i.length; if ((work += t.N) > 2500) { work = 0; yield; }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2, true)); g.setAttribute('aCol', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(m, 4, true)); g.setAttribute('aLod', new THREE.BufferAttribute(l, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2; r2 = Math.hypot(x1 - cx, y1 - cy, z1 - cz); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), r2 + .3); g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)); g.userData.tris = I / 3; return g;
}

// Modelle für "biber": fällbare Bäume (aus den Baummodellen der Welt), Äste, Damm aus Knüppeln, Biberburg, Fuchs, Libellen. Tiere kommen aus ctx.animals, sonst einfache Ersatzformen.
import * as THREE from 'three';
import { Bau, Schlauch, canvasTex, clamp, damp, klumpen, lerp, smooth } from './schwan-fx.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), P = V(), S = V(1, 1, 1), UP = V(0, 1, 0), K = new THREE.Color(), K2 = new THREE.Color();
const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), HOLZ = '#e3c188', RINDE = '#6d5a43';

/** Schlauch durch Punkte {p:[x,y,z], r:[rx,ry]|r} als Geometrie */
export function rohr(punkte, seg = 10, sub = 3) {
  const n = punkte.length, kp = new THREE.CatmullRomCurve3(punkte.map((q) => V(...q.p))), R = (q) => Array.isArray(q.r) ? q.r : [q.r, q.r], pos = [], idx = [], N = (n - 1) * sub, t = V(), u = V(), x = V(1, 0, 0), c = V();
  for (let i = 0; i <= N; i++) { const f = i / N * (n - 1), a = Math.min(n - 2, f | 0), k = f - a, w = k * k * (3 - 2 * k), A = R(punkte[a]), B = R(punkte[a + 1]), rx = lerp(A[0], B[0], w), ry = lerp(A[1], B[1], w); kp.getPoint(i / N, c); kp.getTangent(i / N, t); u.crossVectors(t, x).normalize(); const s = V().crossVectors(u, t).normalize(); for (let j = 0; j <= seg; j++) { const a2 = j / seg * 6.28319, cs = Math.cos(a2) * rx, sn = Math.sin(a2) * ry; pos.push(c.x + s.x * cs + u.x * sn, c.y + s.y * cs + u.y * sn, c.z + s.z * cs + u.z * sn); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- Tiere der Welt, mit Ersatz
const ERSATZ = { biber: ['#6f4c30', .5, .2, .22], hund: ['#b98046', .5, .5, .5], frosch: ['#6d9a3a', .09, .05, .05], ente: ['#8a7355', .26, .16, .12], entin: ['#8a7355', .26, .16, .12], kueken: ['#e6c353', .14, .1, .07], storch: ['#f1efe8', .3, .9, .7], schwan: ['#f4f2ea', .6, .4, .3] };
export function tier(g, kind, o = {}) {
  let f = null; try { f = g.ctx.animals?.make?.(kind, o); } catch (e) { console.warn('[biber]', kind, e); } if (f) { g.add(f.object3d); let weg = false; const w = f.dispose.bind(f); f.dispose = () => { if (!weg) { weg = true; w(); } }; g.off.push(() => f.dispose()); return f; }
  const [c, l, h, y] = ERSATZ[kind] ?? ERSATZ.biber, k = o.scale ?? 1, b = new Bau().add(klumpen((v) => v.set(v.x * l * .32, v.y * h * .45 + y, v.z * l * .62)), c).add(new THREE.SphereGeometry(l * .2, 10, 8), c, { p: [0, y + h * .3, -l * .62] }); if (kind === 'biber') b.add(klumpen((v) => v.set(v.x * .09, v.y * .015 + .06, v.z * .2)), '#3a322d', { p: [0, 0, .42] }).add(new THREE.BoxGeometry(.03, .035, .01), '#e08a2c', { p: [0, y + .01, -.41] });
  const m = b.mesh(g.s.m.matt), G = new THREE.Group(); m.scale.setScalar(k); G.add(m); g.add(G); return { object3d: G, ersatz: true, play() { return this; }, update() {}, lookAt() { return this; }, carry() { return this; }, ruf() { return this; }, setSpeed() { return this; }, set lage(v) {}, dispose() { G.removeFromParent(); } };
}

// ---------------------------------------------------------------- Laubmaterial: Blattkarten der Welt plus eigenes Kernholz
export function laub(ctx) {
  const tex = ctx.vegetation?.tex ?? null, m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: !tex }), d = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, alphaTest: .4 }); m.name = 'biber-laub'; if (!tex) return { m, d, tex };
  const u = { uLeaf: { value: tex }, uZit: { value: 0 } }, VS = (s, wind) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aV; varying vec4 vV; varying vec2 vBl; uniform float uZit;').replace('#include <begin_vertex>', `vec3 transformed = position; vV = aV; vBl = uv; ${wind ? 'transformed += aV.w * .05 * vec3(sin(uZit * 2.7 + position.x * 1.9), sin(uZit * 3.1 + position.z * 2.3), cos(uZit * 2.3 + position.y * 1.7));' : ''}`); };
  const FS = 'uniform sampler2DArray uLeaf; varying vec4 vV; varying vec2 vBl;\n';
  m.onBeforeCompile = (s) => { VS(s, true); s.fragmentShader = FS + s.fragmentShader.replace('#include <map_fragment>', 'vec4 tb = texture(uLeaf, vec3(vBl, floor(vV.x + .5))); if (vV.w > .5 && tb.a < .42) discard; diffuseColor.rgb = mix(tb.rgb, vec3(.72, .52, .25) * (.82 + .3 * tb.g), vV.z) * vV.y;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 1. + .45 * vV.w; reflectedLight.directDiffuse += vV.w * diffuseColor.rgb * vec3(.2, .22, .07);').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  d.onBeforeCompile = (s) => { VS(s, false); s.fragmentShader = FS + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a = vV.w > .5 ? texture(uLeaf, vec3(vBl, floor(vV.x + .5))).a : 1.;'); }; m.customProgramCacheKey = () => 'biber-laub'; d.customProgramCacheKey = () => 'biber-laubtiefe'; return { m, d, tex, u };
}
const YS = .42, OBEN = 1.25, NW = 32; // Schnitthöhe, Ende des eigenen Stammstücks, Ecken im Umfang
export const SORTEN = {
  birke: { welt: 'birke', s: .84, H: 10.1, r: .17, R: 2.1, zeit: 1.9, aeste: 3, holz: .3, name: 'Birke', rinde: '#cfcabf', blatt: '#8fae4e', ebene: 2 },
  weide: { welt: 'silberweide', s: .6, H: 10.8, r: .3, R: 3.6, zeit: 3.1, aeste: 5, holz: .42, name: 'Weide', rinde: '#6b5d49', blatt: '#93a873', ebene: 0 },
  pappel: { welt: 'saeulenpappel', s: .6, H: 16.2, r: .29, R: 1.5, zeit: 4.2, aeste: 4, holz: .6, name: 'Pappel', rinde: '#7d735f', blatt: '#6f9440', ebene: 0 },
};
/** Krone und Stamm oberhalb der Schnittstelle als festes Netz, je Sorte einmal */
function backe(ctx, a, mitTex) {
  const mo = mitTex && ctx.vegetation?.models?.find((m) => m.id === a.welt), g = new THREE.BufferGeometry();
  if (mo?.near?.attributes?.aOff) {
    const n = mo.near, p = n.attributes.position, o = n.attributes.aOff, d = n.attributes.aDat, N = p.count, pos = new Float32Array(N * 3), v4 = new Float32Array(N * 4), ix = n.index?.array ?? Array.from({ length: N }, (_, i) => i), idx = [];
    for (let i = 0; i < N; i++) { pos[i * 3] = (p.getX(i) + o.getX(i)) * a.s; pos[i * 3 + 1] = (p.getY(i) + o.getY(i)) * a.s - YS; pos[i * 3 + 2] = (p.getZ(i) + o.getZ(i)) * a.s; const l = d.getX(i); v4.set([l, d.getW(i), 0, l > 3.5 ? 1 : 0], i * 4); }
    for (let i = 0; i < ix.length; i += 3) { const q = [ix[i], ix[i + 1], ix[i + 2]]; if (q.every((k) => v4[k * 4 + 3] < .5 && pos[k * 3 + 1] < OBEN - YS - .05)) continue; for (const k of q) if (v4[k * 4 + 3] < .5 && pos[k * 3 + 1] < OBEN - YS - .1) pos[k * 3 + 1] = OBEN - YS - .1; idx.push(...q); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', n.attributes.normal.clone()); g.setAttribute('uv', n.attributes.uv.clone()); g.setAttribute('aV', new THREE.BufferAttribute(v4, 4)); g.setIndex(idx); g.computeBoundingSphere(); return g;
  }
  const b = new Bau().add(cyl(a.r * .3, a.r * .95, a.H * .8 - OBEN, 10), a.rinde, { p: [0, OBEN - YS + (a.H * .8 - OBEN) / 2, 0] }); let s = 5; const Z = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 16; i++) { const f = i / 15, y = lerp(a.H * .28, a.H * .94, f), w = i * 2.4, q = a.R * Math.sin(Math.PI * (.18 + f * .72)) * .62, r = a.R * lerp(.5, .28, f) * (.8 + Z() * .4); b.add(klumpen((v) => { const k = 1 + .16 * Math.sin(v.x * 7 + i) * Math.sin(v.y * 6) * Math.cos(v.z * 8); v.multiplyScalar(k * r); v.y *= .8; }, 10, 8), a.blatt, { p: [Math.cos(w) * q, y - YS, Math.sin(w) * q], fn: (x, Y, z, c) => c.multiplyScalar(.7 + .4 * clamp((Y + YS - y) / r * .5 + .5) + Z() * .08) }); }
  const q = b.geo(); q.computeBoundingSphere(); return q;
}
/** Drehkörper zwischen y0 und y1 mit Nagekerbe bei YS */
class Stueck {
  constructor(a, y0, y1, versatz, m, mitTex) {
    this.a = a; this.y0 = y0; this.y1 = y1; const R = this.R = 13, n = R * (NW + 1); this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 4); this.c = new Float32Array(n * 3); const uv = new Float32Array(n * 2), idx = []; this.versatz = versatz;
    for (let i = 0; i < R; i++) for (let j = 0; j <= NW; j++) { const k = i * (NW + 1) + j; uv.set([j / NW * 2, this.y(i) * .6], k * 2); this.v.set([a.ebene, .95, 0, 0], k * 4); if (i < R - 1 && j < NW) idx.push(k, k + NW + 1, k + 1, k + 1, k + NW + 1, k + NW + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (mitTex) g.setAttribute('aV', new THREE.BufferAttribute(this.v, 4)); else g.setAttribute('color', new THREE.BufferAttribute(this.c, 3)); g.setIndex(idx); this.mesh = new THREE.Mesh(g, m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.rinde = new THREE.Color(a.rinde); this.holz = new THREE.Color(HOLZ); this.forme(new Float32Array(16));
  }
  y(i) { const t = i / (this.R - 1), oben = this.y1 > YS + .1; return oben ? this.y0 + (this.y1 - this.y0) * t * t : this.y1 - (this.y1 - this.y0) * (1 - t) ** 2; }
  forme(d, zahn = 0) { const { a, p, v, c } = this; for (let i = 0; i < this.R; i++) { const y = this.y(i), e = Math.exp(-(((y - YS) / .15) ** 2)), wurzel = 1 + .5 * Math.exp(-y * 7); for (let j = 0; j <= NW; j++) { const w = j / NW * 6.28319, f = j / NW * 16, k = f | 0, t = f - k, D = lerp(d[k % 16], d[(k + 1) % 16], t * t * (3 - 2 * t)), tief = D * e, rauh = tief * .1 * Math.sin(w * 9 + y * 60) * (1 - tief), r = a.r * wurzel * Math.max(.02, 1 - tief * .97 + rauh), o = i * (NW + 1) + j; p[o * 3] = Math.sin(w) * r; p[o * 3 + 1] = y - this.versatz + (zahn ? Math.sin(w * 5) * .03 * e : 0); p[o * 3 + 2] = Math.cos(w) * r; const h = clamp(tief * 5); v[o * 4 + 1] = .95 - .25 * tief; v[o * 4 + 2] = h; K.copy(this.rinde).lerp(this.holz, h); c[o * 3] = K.r; c[o * 3 + 1] = K.g; c[o * 3 + 2] = K.b; } } const g = this.mesh.geometry; for (const n of ['position', 'aV', 'color']) if (g.attributes[n]) g.attributes[n].needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); }
}
/** Fällbarer Baum. d: Nagetiefe je Sechzehntel (Winkel w: Richtung (sin w, cos w)) */
export class Baum {
  constructor(g, sorte, x, y, z, dreh = 0) {
    const s = g.s, a = this.a = SORTEN[sorte]; Object.assign(this, { g, sorte, x, y, z, zu: 'steht', th: 0, om: 0, t: 0, wackel: 0 }); const L = s.laub, T = !!L.tex, geo = (s.kronen ??= {})[sorte] ??= Object.assign(backe(g.ctx, a, T), { userData: { shared: true } }); this.d = new Float32Array(16); this.o = new THREE.Group(); this.o.position.set(x, y, z); this.kipp = new THREE.Group(); this.kipp.position.y = YS; this.innen = new THREE.Group(); this.kipp.add(this.innen); this.o.add(this.kipp);
    this.krone = new THREE.Mesh(geo, L.m); this.krone.castShadow = this.krone.receiveShadow = true; if (T) this.krone.customDepthMaterial = L.d; this.krone.rotation.y = dreh; this.innen.add(this.krone); this.unten = new Stueck(a, -.35, YS, 0, L.m, T); this.oben = new Stueck(a, YS, OBEN, YS, L.m, T); this.o.add(this.unten.mesh); this.innen.add(this.oben.mesh); g.add(this.o); this.neig = { x: 0, z: 0 }; this.achse = V(1, 0, 0); this.dir = { x: 0, z: 1, k: 0 };
  }
  get rest() { let s = 0; for (const v of this.d) s += v; return s / 16; }
  /** nagt am Winkel w; gibt den Zuwachs zurück */
  nage(w, dt) { let z = 0; for (let i = 0; i < 16; i++) { const e = Math.abs(Math.atan2(Math.sin(i * Math.PI / 8 - w), Math.cos(i * Math.PI / 8 - w))); if (e > 1.25) continue; const v = Math.min(1 - this.d[i], dt / this.a.zeit * 1.18 * Math.cos(e * 1.2) * (1.15 - this.d[i] * .7)); this.d[i] += v; z += v; } this.unten.forme(this.d); this.oben.forme(this.d); return z; }
  /** vorhergesagte Fallrichtung und Sicherheit k 0..1 */
  richtung() { let x = this.neig.x, z = this.neig.z; for (let i = 0; i < 16; i++) { const v = this.d[i] ** 1.6; x += Math.sin(i * Math.PI / 8) * v; z += Math.cos(i * Math.PI / 8) * v; } const l = Math.hypot(x, z) || 1; this.dir.x = x / l; this.dir.z = z / l; this.dir.k = clamp(l / 3.2); return this.dir; }
  get reif() { return this.rest / .3; }
  falle() { this.zu = 'faellt'; this.achse.set(this.dir.z, 0, -this.dir.x); this.th = .03; this.om = .05; this.t = 0; }
  /** Höhe des Bodens entlang der Fallrichtung bestimmt den Endwinkel */
  ende(boden) { let m = 1.72; for (let r = 1.5; r < this.a.H * .8; r += .5) { const h = boden(this.x + this.dir.x * r, this.z + this.dir.z * r) - (this.y + YS) + this.a.r * .9; m = Math.min(m, Math.PI / 2 - Math.atan2(h, r)); } return this.endw = m; }
  schwung(dt) { this.t += dt; this.om += 2.9 * (9.8 / this.a.H) * Math.sin(Math.max(.05, this.th)) * dt; this.om *= Math.exp(-.12 * dt); this.th += this.om * dt; if (this.th >= this.endw) { this.th = this.endw; const v = this.om; this.om = 0; return v; } return 0; }
  zeig(dt, zeit) { this.wackel = Math.max(0, this.wackel - dt * 2.2); const w = this.wackel * .02; this.kipp.quaternion.setFromAxisAngle(this.achse, this.th); if (w) this.kipp.quaternion.multiply(Q.setFromEuler(E.set(Math.sin(zeit * 38) * w, 0, Math.cos(zeit * 31) * w))); }
  punkt(r, out) { return out.set(0, r, 0).applyQuaternion(this.kipp.quaternion).add(P.set(this.x, this.y + YS, this.z)); }
}

// ---------------------------------------------------------------- Äste, Stämme, Knüppel
/** Ast: dickes Ende bei z = 0, Laub nach +z. Länge 2,3 m */
export function astGeo() {
  const b = new Bau(), blatt = (x, y, z, w, n, s, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, .3 * s, .06 * s, .42 * s, 0, -.02, 1 * s, 0, 0, 0, 0, -.02, 1 * s, -.3 * s, .06 * s, .42 * s], 3)); g.computeVertexNormals(); b.add(g, c, { p: [x, y, z], r: [n, w, n * .5] }); }; let s = 11; const Z = () => (s = s * 16807 % 2147483647) / 2147483647, F = ['#7f9c4a', '#93ad58', '#6c8a3f', '#a3b56a'];
  b.add(rohr([{ p: [0, 0, 0], r: .055 }, { p: [.03, .01, .7], r: .048 }, { p: [-.04, .04, 1.4], r: .034 }, { p: [.05, .08, 2.3], r: .012 }], 7, 3), RINDE, { fn: (x, y, z, c) => z < .13 ? c.set(HOLZ) : c.multiplyScalar(.85 + .3 * Math.abs(Math.sin(z * 23))) }).add(new THREE.ConeGeometry(.056, .13, 7), HOLZ, { p: [0, 0, -.05], r: [-Math.PI / 2, 0, 0] });
  for (let i = 0; i < 7; i++) { const z = .75 + i * .22, w = (i % 2 ? 1 : -1) * (.6 + Z() * .4), n = -.25 - Z() * .4, l = .75 - i * .05, dx = Math.sin(w) * l, dz = Math.cos(w) * l, dy = -Math.sin(n) * l * .6; b.add(rohr([{ p: [0, .03, z], r: .02 }, { p: [dx * .5, .03 + dy * .6, z + dz * .5], r: .014 }, { p: [dx, .03 + dy, z + dz], r: .005 }], 5, 2), '#7c6a4a'); for (let k = 0; k < 7; k++) { const t = .3 + k * .12; blatt(dx * t, .03 + dy * t, z + dz * t, w + (Z() - .5) * 2.4, (Z() - .6) * .9, .2 + Z() * .1, F[(Z() * 4) | 0]); } }
  for (let k = 0; k < 8; k++) blatt(.04, .08, 1.7 + k * .08, (Z() - .5) * 2.6, (Z() - .6) * .8, .22, F[(Z() * 4) | 0]); return b.geo();
}
export function stammGeo() { const b = new Bau().add(cyl(.2, .27, 5.2, 12), '#75664f', { r: [Math.PI / 2, 0, 0], fn: (x, y, z, c) => c.multiplyScalar(.8 + .35 * Math.abs(Math.sin(Math.atan2(y, x) * 7 + z * 1.3))) }).add(new THREE.ConeGeometry(.27, .42, 12), HOLZ, { p: [0, 0, 2.8], r: [Math.PI / 2, 0, 0] }).add(new THREE.ConeGeometry(.2, .3, 12), HOLZ, { p: [0, 0, -2.75], r: [-Math.PI / 2, 0, 0] }); for (const [z, w] of [[-1.5, .4], [-.4, 2.6], [.9, 4.4]]) b.add(cyl(.035, .06, .4, 6), '#75664f', { p: [Math.cos(w) * .32, Math.sin(w) * .32, z], r: [0, 0, w - Math.PI / 2] }); return b.geo(); }
export function knueppelGeo() { return new Bau().add(cyl(.036, .046, 1, 6), '#ffffff', { fn: (x, y, z, c) => Math.abs(y) > .44 ? c.set('#fff2d2') : c.setRGB(.62, .5, .38) }).geo(); }

/** Damm als Bild: Schlammkern (Höhenfeld) und Knüppel. dm: Damm aus biber-wasser */
export class DammBild {
  constructor(g, dm, boden, alt) {
    this.g = g; this.dm = dm; this.boden = boden; this.alt = alt; this.l = []; const NQ = this.NQ = 61, NS = this.NS = 13, B = this.B = 15, idx = []; this.p = new Float32Array(NQ * NS * 3); this.c = new Float32Array(NQ * NS * 3); this.h0 = new Float32Array(NQ * NS);
    for (let i = 0; i < NQ; i++) for (let j = 0; j < NS; j++) { const o = dm.ort(this.qi(i), this.sj(j)), k = i * NS + j; this.h0[k] = boden(o.x, o.z); if (i < NQ - 1 && j < NS - 1) idx.push(k, k + 1, k + NS, k + NS, k + 1, k + NS + 1); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(NQ * NS * 3), 3)); G.setAttribute('color', new THREE.BufferAttribute(this.c, 3)); G.setIndex(idx); this.kern = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide })); this.kern.castShadow = this.kern.receiveShadow = true; this.kern.frustumCulled = false; g.add(this.kern);
    this.N = 900; this.im = new THREE.InstancedMesh(knueppelGeo(), g.s.m.matt, this.N); this.im.castShadow = this.im.receiveShadow = true; this.im.frustumCulled = false; this.im.count = 0; this.im.setColorAt(0, K.set('#fff')); g.add(this.im);
    for (let i = 0; i < 330; i++) { const s = i % 2 ? 1 : -1, q = s * (dm.breite / 2 + .1 + g.rnd() * 8), S = (g.rnd() - .5) * 3.4; this.knuettel(q, S, g, 0, true); } this.forme();
  }
  qi(i) { return (i / (this.NQ - 1) - .5) * 2 * this.B; } sj(j) { return (j / (this.NS - 1) - .5) * 5.6; }
  /** Kronenhöhe quer zum Damm */
  krone(q) { const d = this.dm, h = d.breite / 2; if (Math.abs(q) >= h) return this.alt + .1 * Math.sin(q * 1.7) + .06 * Math.sin(q * 4.1); const f = clamp(q / d.w + (d.n - 1) / 2, 0, d.n - 1), i = Math.min(d.n - 2, f | 0), t = f - i, v = lerp(d.k[i], d.k[i + 1], t * t * (3 - 2 * t)), r = smooth(h - .5, h, Math.abs(q)); return lerp(v, this.alt, r * .55); }
  /** Oberkante des Damms an (q, s), ohne Damm -9 */
  hoch(q, s) { const a = Math.abs(s); if (a > 2.7 || Math.abs(q) > this.B) return -9; return this.krone(q) - (a < .45 ? 0 : (a - .45) * (s > 0 ? .72 : .95)); }
  knuettel(q, s, g = this.g, fall = 0, alt = false) { if (this.l.length >= this.N) this.l.splice(330, 1); const R = () => alt ? g.rnd() : Math.random(), quer = R() < .72, o = { q, s, len: .8 + R() * 1.5, w: quer ? (R() - .5) * .9 : Math.PI / 2 + (R() - .5) * .8, n: (R() - .5) * .5 + (quer ? 0 : (s > 0 ? -.55 : .55)), dick: .8 + R() * .9, t: fall ? -R() * .25 : 1, fall, dy: R() * .14 - .03, hell: .55 + R() * .6, y: -9 }; this.l.push(o); this.neu = true; return o; }
  forme() {
    const { NQ, NS, p, c, dm } = this; for (let i = 0; i < NQ; i++) { const q = this.qi(i), kr = this.krone(q), innen = Math.abs(q) < dm.breite / 2, sp = innen ? dm.spalte(q) : 0, d = innen ? dm.d[sp] : .8; for (let j = 0; j < NS; j++) { const s = this.sj(j), k = i * NS + j, o = dm.ort(q, s), w = Math.sin(q * 5.3 + s * 3.1) * .05 + Math.sin(q * 11 + s * 7) * .025, h = this.hoch(q, s) + w - .1, y = kr > dm.bett[sp] + .12 || !innen ? h : -9; p[k * 3] = o.x; p[k * 3 + 1] = Math.max(y, this.h0[k] - .25); p[k * 3 + 2] = o.z; const nass = .55 + .3 * Math.sin(q * 7 + s * 9) * .3; K.set('#3d3022').lerp(K2.set('#6b5335'), clamp(d * .9 + w * 3)).multiplyScalar(nass + .35); c[k * 3] = K.r; c[k * 3 + 1] = K.g; c[k * 3 + 2] = K.b; } }
    const G = this.kern.geometry; G.attributes.position.needsUpdate = G.attributes.color.needsUpdate = true; G.computeVertexNormals(); this.neu = true;
  }
  update(dt) {
    let lebt = this.neu; for (const o of this.l) if (o.t < 1) { o.t += dt * 2.6; lebt = true; } if (!lebt) return; this.neu = false; const im = this.im; let n = 0;
    for (const o of this.l) { const y = this.hoch(o.q, o.s) + o.dy, p = this.dm.ort(o.q, o.s), innen = Math.abs(o.q) < this.dm.breite / 2 - .1; if (innen && this.krone(o.q) < this.dm.bett[this.dm.spalte(o.q)] + .1) continue; const t = clamp(o.t), f = (1 - t) * (1 - t) * (o.fall || 0), b = this.dm.b; Q.setFromUnitVectors(UP, P.set(-b.uz * Math.cos(o.w) + b.ux * Math.sin(o.w), o.n, b.ux * Math.cos(o.w) + b.uz * Math.sin(o.w)).normalize()); if (f) Q.premultiply(Q2.setFromAxisAngle(UP, f * 1.5)); im.setMatrixAt(n, M.compose(P.set(p.x, y + f * 2.2, p.z), Q, S.set(o.dick, o.len * (o.t < 0 ? 0 : 1), o.dick))); im.setColorAt(n++, K.setRGB(o.hell, o.hell * .97, o.hell * .9)); }
    S.set(1, 1, 1); im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
  }
  /** Knüppel einer Spalte wegspülen; gibt Orte zurück */
  spuele(i, n) { const r = []; for (let k = this.l.length - 1; k >= 330 && r.length < n; k--) if (this.dm.spalte(this.l[k].q) === i && Math.abs(this.l[k].q) < this.dm.breite / 2) { r.push(this.l[k]); this.l.splice(k, 1); } this.neu = true; return r; }
}

/** Biberburg: Reisighaufen mit Schlammhaube, Höhe etwa 1,7 m */
export function burg(m) { const b = new Bau(); b.add(klumpen((v) => { const k = 1 + .08 * Math.sin(v.x * 9) * Math.cos(v.z * 8); v.set(v.x * 2.5 * k, Math.max(-.2, v.y) * 1.55, v.z * 2.3 * k); }, 22, 12), '#4d3d2a', { fn: (x, y, z, c) => c.multiplyScalar(.75 + .3 * Math.abs(Math.sin(x * 5 + z * 7))) }); for (let i = 0; i < 150; i++) { const a = i * 2.39996, h = (i % 25) / 25, r = 2.45 * Math.sqrt(1 - h * h * .92), y = h * 1.5, n = .5 + h * .7; b.add(cyl(.03, .045, 1 + (i % 5) * .22, 5), ['#8b7350', '#a08a62', '#6f5a3e', '#c2a978', '#7d6846'][i % 5], { p: [Math.cos(a) * r, y + .08, Math.sin(a) * r], r: [0, -a + (i % 7 - 3) * .22, n + (i % 4) * .12] }); } return b.mesh(m.matt); }
export function schild(m) { const o = new THREE.Group(), b = new Bau().add(new THREE.BoxGeometry(.09, 1.7, .09), '#7d5d38', { p: [-.5, .85, 0] }).add(new THREE.BoxGeometry(.09, 1.7, .09), '#7d5d38', { p: [.5, .85, 0] }); o.add(b.mesh(m.matt)); const t = canvasTex(384, 220, (c) => { c.fillStyle = '#f2c12e'; c.fillRect(0, 0, 384, 220); c.strokeStyle = '#17181a'; c.lineWidth = 10; c.strokeRect(9, 9, 366, 202); c.fillStyle = '#17181a'; c.textAlign = 'center'; c.font = '800 52px Arial'; c.fillText('BAUSTELLE', 192, 78); c.font = '600 27px Arial'; c.fillText('Bauherr: Biber', 192, 126); c.fillText('Genehmigung: beantragt', 192, 162); c.fillText('(seit 1571)', 192, 194); }), f = new THREE.Mesh(new THREE.BoxGeometry(1.35, .78, .04), new THREE.MeshStandardMaterial({ map: t, roughness: .7 })); f.position.set(0, 1.35, .06); f.castShadow = true; o.add(f); o.userData.weg = () => { t.dispose(); f.material.dispose(); }; return o; }

// ---------------------------------------------------------------- Fuchs
export class Fuchs {
  constructor(m) {
    this.object3d = new THREE.Group(); const o = this.o = new THREE.Group(); this.object3d.add(o); this.object3d.scale.setScalar(1.25); const F = '#c8642b', W = '#f4ecdf', S2 = '#2b1f1a', w = (x, y, z, c) => y < .345 - Math.max(0, z) * .06 ? c.set(W) : c.multiplyScalar(.92 + .12 * Math.sin(x * 40 + z * 33));
    o.add(new Bau().add(rohr([{ p: [0, .40, .33], r: .03 }, { p: [0, .41, .27], r: [.075, .08] }, { p: [0, .405, .12], r: [.082, .09] }, { p: [0, .40, -.04], r: [.078, .092] }, { p: [0, .40, -.18], r: [.085, .115] }, { p: [0, .45, -.29], r: [.07, .1] }, { p: [0, .53, -.35], r: [.058, .075] }], 12, 3), F, { fn: w }).mesh(m.matt));
    this.kopf = new THREE.Group(); this.kopf.position.set(0, .56, -.37); const k = new Bau().add(klumpen((v) => v.set(v.x * .088, v.y * .074, v.z * .092), 14, 10), F, { fn: (x, y, z, c) => y < -.012 && Math.abs(x) > .02 || y < -.03 ? c.set(W) : c }).add(rohr([{ p: [0, -.012, -.05], r: [.052, .046] }, { p: [0, -.026, -.12], r: [.032, .028] }, { p: [0, -.034, -.2], r: [.016, .015] }], 9, 3), F, { fn: (x, y, z, c) => y < -.028 ? c.set(W) : c }).add(new THREE.SphereGeometry(.019, 8, 6), '#17110e', { p: [0, -.028, -.206] });
    for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(.042, .125, 6), F, { p: [s * .055, .1, .012], r: [.1, 0, s * -.22], s: [1, 1, .5], fn: (x, y, z, c) => y > .115 ? c.set(S2) : c }).add(new THREE.ConeGeometry(.026, .08, 5), W, { p: [s * .054, .085, -.004], r: [.1, 0, s * -.22], s: [1, 1, .4] }).add(new THREE.SphereGeometry(.0135, 8, 6), '#d99a2b', { p: [s * .043, .018, -.078] }).add(new THREE.SphereGeometry(.0085, 6, 5), '#120d0b', { p: [s * .046, .018, -.087] });
    this.kopf.add(k.mesh(m.matt)); o.add(this.kopf); this.bein = [[-.05, .37, -.2], [.05, .37, -.2], [-.055, .39, .22], [.055, .39, .22]].map(([x, y, z], i) => { const g = new THREE.Group(), u = new THREE.Group(); g.position.set(x, y, z); u.position.y = -.17; g.add(new Bau().add(cyl(i > 1 ? .055 : .042, .024, .19, 8), F, { p: [0, -.075, 0] }).mesh(m.matt)); u.add(new Bau().add(cyl(.022, .016, .19, 7), S2, { p: [0, -.09, 0] }).add(klumpen((v) => v.set(v.x * .022, v.y * .013, v.z * .036), 8, 6), S2, { p: [0, -.185, -.014] }).mesh(m.matt)); g.add(u); o.add(g); return { g, u }; });
    const R = [.022, .035, .05, .064, .075, .082, .084, .08, .07, .054, .034, .008]; this.rute = new Schlauch(m.fell ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), R, 9); const n = this.rute.pos.length / 3, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const r = i / 10 | 0; K.set(r > 7 ? W : r > 6 ? '#7a4a30' : F); c.set([K.r, K.g, K.b], i * 3); } this.rute.mesh.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.add(this.rute.mesh); this.t = Math.random() * 9; this.ph = 0; this.duck = 0; this.platt = 0; this.zu = 'lauf'; this.sp = 0;
  }
  update(dt, v = 0) {
    this.t += dt; this.sp = damp(this.sp, v, 8, dt); const { t, sp } = this, lauf = clamp((sp - 2.5) / 2), geh = clamp(sp / .8); this.ph += dt * (sp > 2.5 ? 2.1 + sp * .42 : 1.2 + sp * 1.5) * 6.283 * .55; const ph = this.ph; this.duck = damp(this.duck, this.zu === 'lauer' ? 1 : 0, 6, dt); this.platt = damp(this.platt, this.zu === 'platt' ? 1 : 0, this.zu === 'platt' ? 22 : 6, dt);
    const sitz = this.zu === 'sitz' ? 1 : 0; this.si = damp(this.si ?? 0, sitz, 7, dt); this.bein.forEach((b, i) => { const vorn = i < 2, p1 = ph + (vorn ? 0 : 2.3) + (i % 2 ? .5 : 0), p2 = ph + [0, Math.PI, Math.PI, 0][i], a = lerp(Math.sin(p2) * .5, Math.sin(p1) * .95, lauf) * geh; b.g.rotation.x = a + (vorn ? -1 : 1) * this.duck * .55 - (vorn ? 0 : 1) * this.si * 1.1; b.u.rotation.x = -(vorn ? -1 : 1) * 0 + Math.max(0, lerp(Math.cos(p2) * .7, Math.cos(p1) * 1.1, lauf)) * geh * (vorn ? 1 : -1) * -1 + this.duck * (vorn ? .9 : -.9) + (vorn ? 0 : 1) * this.si * 1.4; });
    this.o.position.y = Math.abs(Math.sin(ph)) * .09 * lauf - this.duck * .1; this.o.rotation.x = Math.sin(ph + .6) * .13 * lauf + this.si * .5; this.o.scale.set(1 + this.platt * .5, 1 - this.platt * .82, 1 + this.platt * .3); this.kopf.rotation.set(this.duck * .25 - this.si * .4 - Math.sin(ph + .6) * .1 * lauf, Math.sin(t * .9) * .35 * (1 - geh), Math.sin(t * 1.3) * .08);
    const w = Math.sin(t * 2.1) * .12 + Math.sin(ph) * .1 * geh, h = lerp(.24, .42, lauf) + Math.sin(ph + 1) * .05 * lauf; this.rute.set(P.set(0, .43, .3), V(w * .3, .44, .48), V(w, h, .62), V(w * 1.8, h - .06 + this.duck * .05, .92)); return this;
  }
}

/** Libellen: kleiner Schwarm in einem Netz je Tier */
export class Libellen {
  constructor(g, m, n = 7) { this.l = []; this.mf = new THREE.MeshBasicMaterial({ color: '#dff3f7', transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false }); g.off.push(() => this.mf.dispose()); for (let i = 0; i < n; i++) { const o = new THREE.Group(), f = i % 2 ? '#2f7fb5' : '#3a9a6a', b = new Bau().add(cyl(.008, .006, .15, 5), f, { p: [0, 0, .05], r: [Math.PI / 2, 0, 0] }).add(new THREE.SphereGeometry(.018, 7, 5), f, { p: [0, 0, -.035] }).add(new THREE.SphereGeometry(.014, 7, 5), '#1c2b2b', { p: [0, .003, -.058] }); o.add(b.mesh(m.lack, false)); const fl = [-1, 1].map((s) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(.15, .035).rotateX(-Math.PI / 2).translate(s * .08, 0, 0), this.mf), r = new THREE.Group(); const q2 = q.clone(); q2.position.z = -.03; r.add(q, q2); o.add(r); return r; }); o.scale.setScalar(1.6); o.visible = false; g.add(o); this.l.push({ o, fl, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, t: 0, h: 0, i }); } }
  zeig(x, z) { this.an = true; for (const l of this.l) { l.o.visible = true; l.x = x + Math.random() * 8 - 4; l.z = z + Math.random() * 8 - 4; l.y = 6; l.t = 0; } }
  update(dt, ort) { if (!this.an) return; for (const l of this.l) { if ((l.t -= dt) < 0) { l.t = .4 + Math.random() * 1.6; const p = ort(); l.tx = p.x; l.ty = p.y; l.tz = p.z; } const k = 1 - Math.exp(-dt * 3.4), dx = (l.tx - l.x) * k, dz = (l.tz - l.z) * k; l.x += dx; l.z += dz; l.y += (l.ty - l.y) * k; if (Math.hypot(dx, dz) > dt * .8) l.h = Math.atan2(-dx, -dz); l.o.position.set(l.x, l.y, l.z); l.o.rotation.y = l.h; const f = Math.sin(performance.now() * .06 + l.i) * .5; l.fl[0].rotation.z = -f; l.fl[1].rotation.z = f; } }
}

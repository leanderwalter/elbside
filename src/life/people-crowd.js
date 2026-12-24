// Billige Menge: dieselben Figuren und Bewegungen wie people.make, aber als Instanzen. Die Bewegungen werden einmal in eine Textur gebacken (24 Bilder je Schleife), der Vertexshader mischt sie.
// 200 Figuren = eine Handvoll Zeichenaufrufe (einer je Kleidungsvariante, dazu der Schatten).
//   const c = ctx.people.crowd(200, { outfits: ['alltag', 'kind'], variants: 6, shadow: true });
//   c.set(i, { x, y, z, heading, anim, seed, scale })   nur geänderte Angaben nötig; y weggelassen = Boden; anim wechselt weich
//   c.block(start, { x, z, heading, rows, cols, gap, stufe, anim, seed })   Tribünenblock; gibt den nächsten freien Index zurück
//   c.excite(0..1)   Stimmung: 'publikum'-Figuren wechseln zwischen Zuschauen, Klatschen und Jubeln, alles wird lebhafter
//   Option fern: 22   ab dieser Entfernung zur Kamera (m) grobe Körper mit rund einem Drittel der Dreiecke; kostet je Variante höchstens einen Zeichenaufruf mehr
//   c.hide(i), c.count, c.object3d (hängt sich selbst in die Szene, falls niemand es tut), c.dispose()
// anim: idle, publikum, cheer, clap, dance, wave, talk, sit, sitclap, walk, run, laugh, drink, sad, arms, point, photo
import * as THREE from 'three';
import { NB, Rig, Pose, makeBody } from './people-rig.js';
import { ANIM, idle, gait, gaitOf } from './people-anim.js';
import { buildPerson } from './people-build.js';
import { makeLook } from './people-look.js';

const FR = 24, W = NB * 3, ST = { crouch: 0, stoop: 0, wide: 0, arms: .03, sway: 1, bounce: 1, swing: 1, lift: 1, tempo: 1, toes: .05 }, hash = (a, b = 0) => { const s = Math.sin(a * 91.7 + b * 47.3 + 3.1) * 43758.5; return s - Math.floor(s); };
// Name -> [Bewegung, Saatwerte (Varianten), Schleife in s, Optionen]
const CLIPS = { idle: ['idle', [.05, .4, .75], 8], cheer: ['cheer', [.1, .5, .9], 1.2], clap: ['clap', [.2, .8], .9], dance: ['dance', [.05, .3, .55, .8], 4], wave: ['wave', [.3], 1.4], talk: ['talk', [.2, .6], 6], sit: ['sit', [.05, .4, .75], 8], sitclap: ['sit', [.3], .9], walk: ['walk', [.3], 0, { v: 1.35 }], run: ['run', [.3], 0, { v: 3.6 }], laugh: ['laugh', [.3], 1.8], drink: ['drink', [.3], 4], sad: ['sad', [.3], 6], arms: ['arms', [.3], 6], point: ['point', [.3], 4], photo: ['photo', [.3], 5] };
let bake = null;
/** alle Schleifen in eine Fließkommatextur: Zeile = Bild, 3 Texel je Knochen */
function clips() {
  if (bake) return bake; const rig = new Rig(), a = new Pose(), b = new Pose(), o = new Pose(), g = new Pose(), body = makeBody({ sh: .155 }), M = new Float32Array(NB * 16), E = { yaw: 0, pitch: 0, gx: 0, gy: 0, dynX: 0, dynZ: 0, capeX: .05, capeZ: 0, breath: 0, mouth: 0, blink: 0, bank: 0, leanX: 0 }, map = {}; let rows = 0; for (const [n, c] of Object.entries(CLIPS)) { map[n] = { row: rows, n: c[1].length, dur: c[2] || 1 / gaitOf(c[3].v, ST).f }; rows += c[1].length * FR; }
  const D = new Float32Array(W * rows * 4), c = { v: 0, ph: 0, k: null, st: ST, o: {}, ctl: {} };
  for (const [name, [an, seeds, len, op]] of Object.entries(CLIPS)) seeds.forEach((sd, vi) => { const L = map[name].dur, f = ANIM[an]; c.seed = sd; c.v = op?.v ?? 0; c.o = {};
    const at = (P, t) => { rig.begin(P, body); if (op?.v) { c.ph = (t / L + 1) % 1; gait(rig, c); } else { f.f(rig, t, c); if (name === 'sitclap') { ANIM.clap.f(rig.begin(g, body), t, c); for (let i = 20; i < 56; i++) P.q[i] = g.q[i]; } } };
    for (let i = 0; i < FR; i++) { const t = i / FR * L, w = op?.v ? 0 : Math.max(0, (i / FR - .72) / .28); at(a, t); let P = a; if (w > 0) { at(b, t - L); P = o.mix(a, b, w * w * (3 - 2 * w)); } rig.solve(P, body, E, M, null); const y = map[name].row + vi * FR + i; for (let k = 0; k < NB; k++) for (let r = 0; r < 3; r++) { const q = (y * W + k * 3 + r) * 4; D[q] = M[k * 16 + r]; D[q + 1] = M[k * 16 + 4 + r]; D[q + 2] = M[k * 16 + 8 + r]; D[q + 3] = M[k * 16 + 12 + r]; } } });
  const tex = new THREE.DataTexture(D, W, rows, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; return bake = { tex, map };
}
const PAL = { skin: ['#efc7a6', '#e6b48f', '#efc7a6', '#e6b48f', '#dba47c', '#efc7a6', '#e6b48f', '#dba47c', '#c48a62', '#9c6644', '#74472f', '#efc7a6', '#e6b48f', '#efc7a6', '#dba47c', '#e6b48f'], hair: ['#3a271b', '#5b3d28', '#7d5735', '#a97f4c', '#d2ae6d', '#1d1714', '#9b4a26', '#c9c6c0', '#a7a39c', '#3a271b', '#5b3d28', '#2a1d17', '#7d5735', '#857c72', '#a97f4c', '#3a271b'], top: ['#b84a3e', '#d98a3d', '#e0b84e', '#6f9a5b', '#3f7f78', '#3f6fa8', '#5a5f9c', '#c8788a', '#e9e4d6', '#c9c4b6', '#4a4f57', '#2f3a4d', '#a9c0c9', '#93a86b', '#f1eee5', '#8d5f8c'], legs: ['#3a4a63', '#2c3546', '#55667d', '#3b3a3c', '#7d6f5a', '#a3967c', '#4c5344', '#5d4a3c', '#26282c', '#3a4a63', '#2c3546', '#6b7280', '#3b3a3c', '#8b8f76', '#2f3a4d', '#55667d'] };
const ALT = { top: ['#8a7a52', '#7a6248', '#6b7350', '#9a6a45', '#94504a', '#4f6d5b', '#4a5f7d', '#a08a5a', '#7a4a34', '#6b5b7a', '#b59a68', '#5f6b56', '#8a4038', '#c0a878', '#56604a', '#86664a'], legs: ['#5d4a3c', '#6b6a52', '#7a5d42', '#4a4038', '#6b5a48', '#8a7a60', '#54483a', '#70604a', '#5d4a3c', '#6b6a52', '#7a5d42', '#4a4038', '#6b5a48', '#8a7a60', '#54483a', '#70604a'] };
function palette(alt) { const d = new Float32Array(16 * 4 * 4), c = new THREE.Color(); ['skin', 'hair', 'top', 'legs'].forEach((k, r) => ((alt && ALT[k]) || PAL[k]).forEach((h, i) => { c.set(h); const q = (r * 16 + i) * 4; d[q] = c.r; d[q + 1] = c.g; d[q + 2] = c.b; d[q + 3] = 1; })); const t = new THREE.DataTexture(d, 16, 4, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }
const FREE = ['alltag', 'student', 'tourist', 'sport', 'kind', 'oma', 'opa', 'bauer', 'magd', 'winter', 'anzug'], MITTEL = ['bauer', 'magd', 'moench', 'stadtknecht', 'luther', 'katharina'];

const PARS = /* glsl */`
attribute vec4 skinIndex; attribute vec4 skinWeight; attribute float slot; attribute vec4 iPos; attribute vec4 iAn; attribute vec4 iSe;
uniform highp sampler2D uBones; uniform highp sampler2D uPal; uniform float uT; mat4 gM;
mat4 zeile( int b, int y ) { vec4 a = texelFetch( uBones, ivec2( b, y ), 0 ), c = texelFetch( uBones, ivec2( b + 1, y ), 0 ), d = texelFetch( uBones, ivec2( b + 2, y ), 0 ); return mat4( a.x, c.x, d.x, 0., a.y, c.y, d.y, 0., a.z, c.z, d.z, 0., a.w, c.w, d.w, 1. ); }
mat4 haltung( float row, float ph ) { float q = fract( ph ) * ${FR}., f0 = min( floor( q ), ${FR - 1}. ), f = q - f0; int a = int( row + f0 ), b = int( row + mod( f0 + 1., ${FR}. ) ); mat4 m = mat4( 0. ); float sum = 0.; for ( int i = 0; i < 4; i ++ ) if ( skinWeight[ i ] > 0. ) { sum += skinWeight[ i ]; int k = int( skinIndex[ i ] ) * 3; m += skinWeight[ i ] * ( zeile( k, a ) * ( 1. - f ) + zeile( k, b ) * f ); } return m / max( sum, .001 ); }
void figur() { float t = uT * iSe.y + iAn.z, e = smoothstep( 0., .4, uT - iAn.w ); gM = haltung( iAn.x, t ); if ( e < 1. ) gM = haltung( iAn.y, t ) * ( 1. - e ) + gM * e; float s = sin( iPos.w ), c = cos( iPos.w ), k = iSe.z; gM = mat4( c * k, 0., - s * k, 0., 0., k, 0., 0., s * k, 0., c * k, 0., iPos.xyz, 1. ) * gM; }
`;
function patch(s, u, color) { Object.assign(s.uniforms, u); s.vertexShader = PARS + s.vertexShader.replace('vColor.rgb *= vColor.rgb;', '').replace('void main() {', 'void main() { figur();').replace('#include <begin_vertex>', 'vec3 transformed = ( gM * vec4( position, 1. ) ).xyz;'); if (color) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize( mat3( gM ) * normal );').replace('#include <color_vertex>', 'vColor = vec4( color.rgb * color.rgb, color.a ); if ( slot > .5 ) vColor.rgb *= texelFetch( uPal, ivec2( int( fract( iSe.x * ( slot * 7.31 + 1.7 ) ) * 16. ), int( slot ) - 1 ), 0 ).rgb;'); }

/** grober Körper: Ecken auf ein Raster zusammengezogen (je Farbe getrennt, damit Mantel, Schal und Mütze ihre Form behalten), Kleinteile unter 9 cm fallen weg */
export function vergroebert(g, zelle = .11) {
  const A = g.attributes, n = A.position.count, neu = new Map(), wo = new Uint16Array(n), sum = [], erst = [], P = A.position.array, N = A.normal.array, K = A.color.array, B = A.skinIndex.array, S = A.slot?.array, I = g.index.array, v = new Uint16Array(n).map((_, i) => i), wurzel = (i) => { while (v[i] !== i) i = v[i] = v[v[i]]; return i; }, ort = new Map();
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2e3)},${Math.round(P[i * 3 + 1] * 2e3)},${Math.round(P[i * 3 + 2] * 2e3)}`, q = ort.get(k); if (q == null) ort.set(k, i); else v[wurzel(i)] = wurzel(q); } for (let i = 0; i < I.length; i += 3) { v[wurzel(I[i])] = wurzel(I[i + 1]); v[wurzel(I[i + 2])] = wurzel(I[i + 1]); }
  const box = new Map(); for (let i = 0; i < n; i++) { const w = wurzel(i), b = box.get(w) ?? [9, 9, 9, -9, -9, -9]; for (let c = 0; c < 3; c++) { b[c] = Math.min(b[c], P[i * 3 + c]); b[c + 3] = Math.max(b[c + 3], P[i * 3 + c]); } box.set(w, b); } const klein = (i) => { const b = box.get(wurzel(i)); return Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) < .09; };
  for (let i = 0; i < n; i++) { const y = P[i * 3 + 1], z = y > 1.4 ? zelle * .8 : zelle, k = `${Math.round(P[i * 3] / z)},${Math.round(y / (z * 1.5))},${Math.round(P[i * 3 + 2] / z)},${K[i * 4] >> 5},${K[i * 4 + 1] >> 5},${K[i * 4 + 2] >> 5},${S?.[i] ?? 0}`; let q = neu.get(k); if (q == null) { neu.set(k, q = sum.length); sum.push([0, 0, 0, 0, 0, 0, 0]); erst.push(i); } wo[i] = q; const s = sum[q]; for (let c = 0; c < 3; c++) { s[c] += P[i * 3 + c]; s[c + 3] += N[i * 4 + c]; } s[6]++; }
  const m = sum.length, aus = new THREE.BufferGeometry(); for (const k of Object.keys(A)) { const a = A[k], w = a.itemSize, d = new a.array.constructor(m * w); for (let i = 0; i < m; i++) for (let c = 0; c < w; c++) d[i * w + c] = k === 'position' ? sum[i][c] / sum[i][6] : k === 'normal' ? c < 3 ? Math.round(sum[i][3 + c] / (Math.hypot(sum[i][3], sum[i][4], sum[i][5]) || 1) * 127) : 0 : a.array[erst[i] * w + c]; aus.setAttribute(k, new THREE.BufferAttribute(d, w, a.normalized)); }
  const ix = [], da = new Set(); for (let i = 0; i < I.length; i += 3) { const a = wo[I[i]], b = wo[I[i + 1]], c = wo[I[i + 2]]; if (a === b || b === c || a === c || klein(I[i])) continue; const t = a < b && a < c ? `${a},${b},${c}` : b < c ? `${b},${c},${a}` : `${c},${a},${b}`; if (!da.has(t)) { da.add(t); ix.push(a, b, c); } }
  aus.setIndex(new THREE.BufferAttribute(new Uint16Array(ix), 1)); return aus;
}

export class Crowd {
  constructor(sys, n, o = {}) {
    this.sys = sys; this.count = n; this.o = o; this.mood = o.mood ?? .15; this.object3d = new THREE.Group(); this.object3d.name = 'menge'; this.object3d.userData.crowd = this; const { tex, map } = clips(); this.map = map; const fits = o.outfits ?? ['alltag', 'alltag', 'kind', 'alltag', 'oma', 'alltag', 'student'], K = Math.max(fits.length, o.variants ?? 6), alt = fits.every((f) => MITTEL.includes(f)); this.pal = palette(alt);
    const u = this.u = { uBones: { value: tex }, uPal: { value: this.pal }, uT: { value: 10 } }; this.t = 10;
    const mat = this.mat = sys.material(function menge(s) { patch(s, u, true); }), dep = this.dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dep.onBeforeCompile = (s) => patch(s, u, false); dep.customProgramCacheKey = () => 'mengeTiefe';
    this.v = []; for (let k = 0; k < K; k++) {
      const fit = fits[k % fits.length], m = makeLook({ outfit: fit, seed: 100 + k * 13 + (o.seed ?? 0), fat: (hash(k, 5) - .35) * .5 }), free = FREE.includes(fit); if (fit !== 'kind') delete m.look.top.stripe2; if (!free) { m.look.top.fix = m.look.legs.fix = 1; } const body = { ...makeBody({ ...m.body, sh: .155 }), fat: m.body.fat, female: m.body.female }, src = buildPerson(m.look, body, 2, true), netz = (src) => { const g = new THREE.InstancedBufferGeometry(); g.index = src.index; for (const a of Object.keys(src.attributes)) g.setAttribute(a, src.attributes[a]);
      const at = ['iPos', 'iAn', 'iSe'].map((q) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(q, b); return b; }); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(); g.userData.shared = true;
      const mesh = new THREE.Mesh(g, mat); mesh.customDepthMaterial = dep; mesh.castShadow = o.shadow !== false; mesh.receiveShadow = true; mesh.raycast = () => {}; mesh.visible = false; this.object3d.add(mesh); return { mesh, g, at, h: m.height / 1.755, kid: m.kid, n: 0 }; }; this.v.push(netz(src)); if (o.fern) (this.w ??= []).push(netz(vergroebert(src)));
    }
    this.p = new Array(n).fill(null); this.dirty = false; this.moodAt = -1;
  }
  clip(p) { let a = p.anim; if (a === 'publikum' || a === 'auto') { const q = hash(p.seed, 9), w = Math.floor(this.t / (2.5 + q * 3) + q * 7), z = hash(p.seed, w); a = z < this.mood * .75 ? 'cheer' : z < this.mood * 1.3 ? 'clap' : z > .93 && this.mood > .1 ? 'wave' : 'idle'; if (p.sitzt) a = a === 'idle' ? 'sit' : 'sitclap'; } const c = this.map[a] ?? this.map.idle; return c; }
  /** Figur i setzen; nur geänderte Angaben nötig */
  set(i, d) {
    if (i < 0 || i >= this.count || !d) return; let p = this.p[i]; if (!p) { p = this.p[i] = { x: 0, y: 0, z: 0, heading: 0, anim: 'idle', seed: i + 1, scale: 1, row: -1, old: -1, t0: -9, v: 0 }; p.neu = true; }
    if (d.x != null) p.x = d.x; if (d.z != null) p.z = d.z; if (d.heading != null) p.heading = d.heading; if (d.scale != null) p.scale = d.scale; if (d.sitzt != null) p.sitzt = d.sitzt; if (d.y != null) p.y = d.y; else if (p.neu || d.x != null && !p.fest) p.y = this.sys.ctx.world?.ground?.(p.x, p.z).y ?? 0; if (d.y != null) p.fest = true; if (d.seed != null || p.neu) { p.seed = d.seed ?? p.seed; p.v = Math.floor(hash(p.seed, 1) * this.v.length) % this.v.length; } if (d.anim && d.anim !== p.anim) p.anim = d.anim; this.pick(p); p.neu = false; this.dirty = true;
  }
  pick(p) { const c = this.clip(p), row = c.row + Math.floor(hash(p.seed, 2) * c.n) % c.n * FR; if (row !== p.row) { p.old = p.row < 0 ? row : p.row; p.row = row; p.t0 = p.neu ? -9 : this.t; p.rate = (.92 + hash(p.seed, 3) * .16) / c.dur; p.ph = hash(p.seed, 4) * 20 - this.t * p.rate * 0; this.dirty = true; } }
  hide(i) { if (this.p[i]) { this.p[i] = null; this.dirty = true; } }
  block(i, { x = 0, z = 0, y, heading = 0, rows = 4, cols = 10, gap = .75, tiefe = .9, stufe = 0, anim = 'publikum', seed = 1, sitzt } = {}) { const s = Math.sin(heading), c = Math.cos(heading); for (let r = 0; r < rows; r++) for (let k = 0; k < cols && i < this.count; k++, i++) { const u = (k - (cols - 1) / 2 + (r % 2) * .5 + (hash(i, seed) - .5) * .35) * gap, v = (r + (hash(i, seed + 7) - .5) * .25) * tiefe, X = x + u * c + v * s, Z = z - u * s + v * c; this.set(i, { x: X, z: Z, y: y == null && !stufe ? undefined : (y ?? this.sys.ctx.world?.ground?.(x, z).y ?? 0) + r * stufe, heading: heading + (hash(i, seed + 3) - .5) * .4, anim, seed: seed * 1000 + i, sitzt }); } return i; }
  /** Stimmung 0..1 */
  excite(e) { this.mood = Math.max(0, Math.min(1, e)); this.moodAt = -1; }
  update(dt) {
    if (this.gone) return; if (!this.object3d.parent) { if (this.war) return; this.sys.ctx.scene.add(this.object3d); } this.war = true; this.t += dt; this.u.uT.value = this.t; if (this.t > this.moodAt) { this.moodAt = this.t + .4; for (const p of this.p) if (p && (p.anim === 'publikum' || p.anim === 'auto')) this.pick(p); }
    if (this.w && (this.fernIn = (this.fernIn ?? 0) - dt) < 0) { this.fernIn = .25; const c = this.sys.ctx.camera.position, r = this.o.fern; for (const p of this.p) if (p) { const d = (p.x - c.x) ** 2 + (p.z - c.z) ** 2, f = d > (p.fern ? (r - 2) ** 2 : r * r); if (f !== !!p.fern) { p.fern = f; this.dirty = true; } } }
    if (this.dirty) this.rebuild();
  }
  rebuild() {
    this.dirty = false; const alle = this.w ? [...this.v, ...this.w] : this.v; for (const v of alle) { v.n = 0; v.x0 = v.y0 = v.z0 = 1e9; v.x1 = v.y1 = v.z1 = -1e9; }
    for (const p of this.p) if (p) { const v = (p.fern ? this.w : this.v)[p.v], k = v.n++ * 4, [A, N, S] = v.at, h = v.h * p.scale * (v.kid ? 1 : .96 + hash(p.seed, 6) * .08); A.array[k] = p.x; A.array[k + 1] = p.y; A.array[k + 2] = p.z; A.array[k + 3] = p.heading; N.array[k] = p.row; N.array[k + 1] = p.old; N.array[k + 2] = p.ph; N.array[k + 3] = p.t0; S.array[k] = hash(p.seed, 8) * 10 + 1; S.array[k + 1] = p.rate; S.array[k + 2] = h; if (p.x < v.x0) v.x0 = p.x; if (p.x > v.x1) v.x1 = p.x; if (p.y < v.y0) v.y0 = p.y; if (p.y > v.y1) v.y1 = p.y; if (p.z < v.z0) v.z0 = p.z; if (p.z > v.z1) v.z1 = p.z; }
    for (const v of alle) { v.mesh.visible = v.n > 0; v.g.instanceCount = v.n; if (!v.n) continue; for (const a of v.at) { a.clearUpdateRanges(); a.addUpdateRange(0, v.n * 4); a.needsUpdate = true; } const b = v.g.boundingSphere; b.center.set((v.x0 + v.x1) / 2, (v.y0 + v.y1) / 2 + 1, (v.z0 + v.z1) / 2); b.radius = Math.hypot(v.x1 - v.x0, v.y1 - v.y0, v.z1 - v.z0) / 2 + 1.6; }
  }
  dispose() { if (this.gone) return; this.gone = true; this.object3d.removeFromParent(); for (const v of [...this.v, ...this.w ?? []]) v.g.dispose(); this.mat.dispose(); this.dep.dispose(); this.pal.dispose(); this.sys.crowds.delete(this); }
}

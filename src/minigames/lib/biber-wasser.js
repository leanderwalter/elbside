// Wasserbau für "biber": Talbecken mit wachsender Fläche (Flutfüllung im echten Gelände), Damm aus Spalten, Strömung, Überlauf.
import * as THREE from 'three';
import { clamp, canvasTex, ohneSchnee } from './schwan-fx.js';

/** Becken oberhalb des Damms. o: {x,z (Dammitte), ux,uz (flussauf), grenze:[x0,z0,x1,z1], lmax, hoehe(x,z), achse:[[x,z],...] flussauf} */
export class Becken {
  constructor(ctx, o) {
    Object.assign(this, o); this.ctx = ctx; const c = this.c = 2, [x0, z0, x1, z1] = o.grenze, nx = this.nx = Math.round((x1 - x0) / c) + 1, nz = this.nz = Math.round((z1 - z0) / c) + 1, n = nx * nz, h = this.h = new Float32Array(n), F = this.F = new Float32Array(n).fill(1e3), S = this.S = new Float32Array(n);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * c, z = z0 + j * c, k = j * nx + i; h[k] = o.hoehe(x, z); S[k] = (x - o.x) * o.ux + (z - o.z) * o.uz; }
    // Füllhöhe: niedrigster Pegel, bei dem die Stelle mit dem Becken verbunden ist
    const heap = [], push = (v, k) => { heap.push([v, k]); let i = heap.length - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let q = 2 * i + 1; if (q >= heap.length) break; if (q + 1 < heap.length && heap[q + 1][0] < heap[q][0]) q++; if (heap[i][0] <= heap[q][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } } return r; };
    let best = -1; for (let k = 0; k < n; k++) if (S[k] > 3 && S[k] < 12 && Math.abs(this.quer(k)) < 6 && (best < 0 || h[k] < h[best])) best = k; F[best] = h[best]; push(h[best], best);
    while (heap.length) { const [v, k] = pop(); if (v > F[k] || v > o.lmax + .3) continue; const i = k % nx, j = k / nx | 0; for (const [m, ok] of [[k - 1, i > 0], [k + 1, i < nx - 1], [k - nx, j > 0], [k + nx, j < nz - 1]]) { if (!ok || S[m] < .4) continue; const w = Math.max(v, h[m]); if (w < F[m]) { F[m] = w; push(w, m); } } }
    // Fläche und Volumen je Pegel
    this.l0 = h[best]; this.tab = []; for (let L = this.l0; L <= o.lmax + .31; L += .02) { let a = 0; for (let k = 0; k < n; k++) if (F[k] < L) a++; this.tab.push(a * c * c); }
  }
  quer(k) { const x = this.grenze[0] + k % this.nx * this.c, z = this.grenze[1] + (k / this.nx | 0) * this.c; return -(x - this.x) * this.uz + (z - this.z) * this.ux; }
  flaeche(L) { const i = clamp((L - this.l0) / .02, 0, this.tab.length - 1.001), k = i | 0; return this.tab[k] + (this.tab[k + 1] - this.tab[k]) * (i - k); }
  /** Füllhöhe an der Stelle (1e3 = nie nass) */
  fuell(x, z) { const i = Math.round((x - this.grenze[0]) / this.c), j = Math.round((z - this.grenze[1]) / this.c); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? 1e3 : this.F[j * this.nx + i]; }
  /** Fließrichtung flussab an der Stelle, dazu Abstand zur Achse */
  richtung(x, z, out) { const A = this.achse; let m = 1e9; for (let i = 1; i < A.length; i++) { const ax = A[i - 1][0], az = A[i - 1][1], ex = A[i][0] - ax, ez = A[i][1] - az, l = ex * ex + ez * ez, t = clamp(((x - ax) * ex + (z - az) * ez) / l), d = Math.hypot(x - ax - ex * t, z - az - ez * t); if (d < m) { m = d; const q = Math.sqrt(l); out.x = -ex / q; out.z = -ez / q; out.d = d; out.mx = ax + ex * t; out.mz = az + ez * t; } } return out; }
  /** Pegel, bei dem der Teich die Fläche a erreicht */
  pegelFuer(a) { const i = this.tab.findIndex((v) => v >= a); return i < 0 ? this.lmax : this.l0 + i * .02; }
  /** Netz der Oberfläche; Pegel als Uniform. Nutzt das Wassermaterial der Welt, sonst ein eigenes. */
  netz() {
    const { nx, nz, c, F, h, S } = this, [x0, z0] = this.grenze, pos = [], aF = [], aB = [], idx = [], id = new Int32Array(nx * nz).fill(-1), r = {}, FF = F.slice(); // zwei Zellen Rand mitnehmen, damit die Fläche bis unter die Böschung reicht
    for (let w = 0; w < 2; w++) { const A = FF.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; if (A[k] > 900) { const m = Math.min(A[k - 1], A[k + 1], A[k - nx], A[k + nx]); if (m < 900) FF[k] = m; } } }
    const V = (k) => { if (id[k] >= 0) return id[k]; const x = x0 + k % nx * c, z = z0 + (k / nx | 0) * c; this.richtung(x, z, r); pos.push(x, 0, z); aF.push(r.x, r.z, 3); aB.push(h[k], FF[k] > 900 ? 9 : FF[k], S[k]); return id[k] = pos.length / 3 - 1; };
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i, q = [k, k + 1, k + nx, k + nx + 1]; if (Math.min(...q.map((m) => FF[m])) > this.lmax + .15) continue; const [a, b, d, e] = q.map(V); idx.push(a, d, b, b, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(aF, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(aB, 3)); g.setIndex(idx);
    const u = this.u = { uPegel: { value: 2 }, uStrom: { value: 1 }, uZeitB: { value: 0 } }, W = this.ctx.water?.material, TIEF = /float tief = [^;]+;/, VT = /vec3 transformed = position;/;
    const flick = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aB; varying vec3 vB; uniform float uPegel, uStrom;').replace(VT, 'vec3 transformed = vec3(position.x, uPegel, position.z); vB = aB;').replace('vF = aF;', 'vF = vec3(aF.xy * uStrom, aF.z);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; uniform float uPegel;').replace(TIEF, 'if (uPegel < vB.y - .03 || vB.z < .1) discard; float tief = max(0., uPegel - vB.x);'); };
    let geht = false; if (W?.onBeforeCompile) try { const p = { uniforms: {}, vertexShader: '#include <common>\nvoid main() {\n#include <beginnormal_vertex>\n#include <begin_vertex>\n}', fragmentShader: '#include <common>\nvoid main() {\n#include <map_fragment>\n}' }; W.onBeforeCompile(p, this.ctx.renderer); geht = TIEF.test(p.fragmentShader) && VT.test(p.vertexShader); } catch { geht = false; }
    let m; if (geht) { m = ohneSchnee(W.clone(), 'TROCKEN'); /* clone() verliert die defines, ohne sie läge Schnee auf dem Teich */ m.onBeforeCompile = (s, R) => { W.onBeforeCompile(s, R); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>'); flick(s); }; m.customProgramCacheKey = () => 'biber-teich'; }
    else { m = ohneSchnee(new THREE.MeshStandardMaterial({ color: '#4a5a48', roughness: .14, transparent: true, polygonOffset: true, polygonOffsetFactor: -1 }), 'TROCKEN'); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aB; varying vec3 vB; varying vec2 vP; uniform float uPegel;').replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x, uPegel, position.z); vB = aB; vP = position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; varying vec2 vP; uniform float uPegel, uZeitB;').replace('#include <map_fragment>', 'if (uPegel < vB.y - .03 || vB.z < .1) discard; float tief = max(0., uPegel - vB.x); diffuseColor.rgb *= mix(1.5, .7, smoothstep(0., 1.2, tief)); diffuseColor.a = smoothstep(0., .5, tief) * .5 + smoothstep(0., .06, tief) * .42;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(normal + (viewMatrix * vec4(sin(vP.x * 2.1 + uZeitB * 1.7 + sin(vP.y * 1.3)), 0., cos(vP.y * 2.4 - uZeitB * 1.4 + sin(vP.x * 1.7)), 0.)).xyz * .035);'); }; m.customProgramCacheKey = () => 'biber-teich-not'; }
    const o = this.mesh = new THREE.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = -9; o.name = 'biberteich'; return o;
  }
}

/** Damm: n Spalten zwischen den alten Enden. k = Kronenhöhe (absolut), d = Dichte 0..1 */
export class Damm {
  constructor(b, n, breite, hoehe, lmax) { Object.assign(this, { b, n, breite, w: breite / n, lmax }); this.bett = Array.from({ length: n }, (_, i) => { const p = this.ort(this.q(i), 0); return hoehe(p.x, p.z); }); this.grund = this.bett.slice(); this.k = this.bett.slice(); this.d = new Array(n).fill(0); this.kz = this.k.slice(); this.ab = new Array(n).fill(0); }
  q(i) { return (i - (this.n - 1) / 2) * this.w; }
  ort(q, s) { const b = this.b; return { x: b.x + b.ux * s - b.uz * q, z: b.z + b.uz * s + b.ux * q }; }
  lokal(x, z, out = {}) { const b = this.b, X = x - b.x, Z = z - b.z; out.s = X * b.ux + Z * b.uz; out.q = -X * b.uz + Z * b.ux; return out; }
  spalte(q) { return clamp(Math.round(q / this.w + (this.n - 1) / 2), 0, this.n - 1); }
  /** Holz an Stelle q: menge in Metern Höhe */
  holz(q, menge) { const i = this.spalte(q), top = this.lmax + .12; this.kz[i] += menge * .5; for (const j of [i - 1, i + 1]) if (j >= 0 && j < this.n) this.kz[j] += menge * .25; else this.kz[i] += menge * .15; for (let r = 0; r < 12; r++) for (let a = 0; a < this.n - 1; a++) { const e = this.kz[a] - this.kz[a + 1]; if (Math.abs(e) > .38) { const v = (Math.abs(e) - .38) * .5 * Math.sign(e); this.kz[a] -= v; this.kz[a + 1] += v; } } for (let a = 0; a < this.n; a++) this.kz[a] = Math.min(top, this.kz[a]); return i; }
  schlamm(q) { let i = this.spalte(q), m = 9; for (let j = Math.max(0, i - 2); j <= Math.min(this.n - 1, i + 2); j++) { const v = this.d[j] + Math.abs(j - i) * .12; if (v < m) { m = v; this.si = j; } } i = this.si; for (let j = i - 1; j <= i + 1; j++) if (j >= 0 && j < this.n) { this.d[j] = Math.min(1, this.d[j] + (j === i ? .85 : .5)); this.kz[j] = Math.min(this.lmax + .12, this.kz[j] + .06); } return i; }
  get hoch() { return Math.min(...this.kz); }
  get dicht() { return this.d.reduce((a, b) => a + b, 0) / this.n; }
  /** wie hoch die Spalte i im Verhältnis zum fertigen Damm steht, 0..1 */
  anteil(i) { return clamp((this.kz[i] - this.grund[i]) / (this.lmax - this.grund[i])); }
  get aufbau() { let s = 0; for (let i = 0; i < this.n; i++) s += this.anteil(i); return s / this.n; }
  /** Baufortschritt 0..1: Holz zählt sechs Zehntel, Schlamm dichtet den Rest */
  get fertig() { let s = 0; for (let i = 0; i < this.n; i++) s += this.anteil(i) * (.6 + .4 * this.d[i]); return s / this.n; }
  /** Abfluss in m³/s bei Pegel L */
  abfluss(L) { let s = 0; this.leck = this.ueber = 0; for (let i = 0; i < this.n; i++) { const u = Math.max(0, L - this.k[i]), hw = Math.max(0, Math.min(L, this.k[i]) - this.bett[i]); this.ab[i] = 18 * this.w * u ** 1.5; const l = 2.6 * this.w * hw * (1 - this.d[i] * .97); this.leck += l; this.ueber += this.ab[i]; s += this.ab[i] + l; } return s; } // leck: durch die Ritzen, ueber: über die Krone
}

/** Überlauf und Lecks: ein Band je Spalte, scrollende Textur */
export class Ueberlauf {
  constructor(damm, unten) {
    this.dm = damm; this.unten = unten; const n = damm.n, R = 6; this.R = R; const v = n * R * 2, uv = new Float32Array(v * 2), idx = []; this.pos = new Float32Array(v * 3); this.col = new Float32Array(v * 4).fill(1);
    for (let i = 0; i < n; i++) for (let r = 0; r < R; r++) { const o = (i * R + r) * 2; uv.set([i * .37, 1 - r / (R - 1), i * .37 + .3, 1 - r / (R - 1)], o * 2); if (r < R - 1) idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(v * 3).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx);
    this.tex = canvasTex(128, 128, (c) => { c.fillStyle = 'rgba(190,205,190,.55)'; c.fillRect(0, 0, 128, 128); let s = 5; const Z = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${.15 + Z() * .5})`; const x = Z() * 128, w = 1 + Z() * 3.5, y = Z() * 128, h = 20 + Z() * 60; c.fillRect(x, y, w, h); c.fillRect(x, y - 128, w, h); } }); this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping; this.mat = ohneSchnee(new THREE.MeshStandardMaterial({ map: this.tex, vertexColors: true, transparent: true, depthWrite: false, roughness: .3, side: THREE.DoubleSide }), 'TROCKEN'); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3;
  }
  update(dt, L) { const D = this.dm, { pos, col, R } = this; this.tex.offset.y += dt * 1.5; for (let i = 0; i < D.n; i++) { const u = L - D.k[i], a = clamp(u * 7), q = D.q(i), st = clamp(u * 1.6, .1, .8), y0 = Math.max(D.k[i], Math.min(L, D.k[i] + u)) + .02, yu = Math.min(this.unten, y0 - .02); for (let r = 0; r < R; r++) { const t = r / (R - 1), s = .7 - t * (1.1 + st) - t * t * .5, y = y0 - (y0 - yu) * t * t, o = (i * R + r) * 2; for (const [e, m] of [[0, -.5], [1, .5]]) { const p = D.ort(q + m * D.w * 1.02, s), k = (o + e) * 3; pos[k] = p.x; pos[k + 1] = y; pos[k + 2] = p.z; const kk = (o + e) * 4; col[kk + 3] = a * (r === 0 ? 0 : r === R - 1 ? .35 : .9); } } } const g = this.mesh.geometry; g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; }
}

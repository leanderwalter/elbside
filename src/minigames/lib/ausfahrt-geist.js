// Ausfahrt: Geisterfahrer. Zeichnet die eigene Fahrt auf (alle 0,4 s ein Punkt, 4 Zeichen, eine Ausfahrt also rund 3 kB), spielt sie als durchscheinende Schwalbe wieder ab.
import * as THREE from 'three';
const Z = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', W = Object.fromEntries([...Z].map((c, i) => [c, i])), klemm = (v, a, b) => v < a ? a : v > b ? b : v, wrap = (a) => a - Math.PI * 2 * Math.round(a / Math.PI / 2);
export const TAKT = .4;

/** Aufzeichnung: takt(dt, x, z) in jedem Bild, fertig() -> {k, x, z, d} zum Speichern */
export class Schreiber {
  constructor(kennung) { this.kennung = kennung; this.P = []; this.t = 0; this.n = 0; }
  takt(dt, x, z) { this.t += dt; while (this.t >= this.n * TAKT && this.n < 2200) { this.P.push(x, z); this.n++; } }
  fertig() {
    const P = this.P; if (P.length < 8) return null; let x = Math.round(P[0] * 10), z = Math.round(P[1] * 10), d = ''; const x0 = x, z0 = z;
    for (let i = 2; i < P.length; i += 2) { const dx = klemm(Math.round(P[i] * 10) - x, -2047, 2047), dz = klemm(Math.round(P[i + 1] * 10) - z, -2047, 2047); x += dx; z += dz; for (const v of [dx + 2048, dz + 2048]) d += Z[v >> 6] + Z[v & 63]; }
    return { k: this.kennung, x: x0, z: z0, d };
  }
}
/** gespeicherte Fahrt -> Float32Array [x, z, ...] oder null, wenn sie zu einer anderen Streckenfassung gehört */
export function lies(o, kennung) { if (!o?.d || o.k !== kennung) return null; const n = o.d.length >> 2, P = new Float32Array(n * 2 + 2); let x = o.x, z = o.z; P[0] = x / 10; P[1] = z / 10; for (let i = 0; i < n; i++) { const q = (k) => (W[o.d[i * 4 + k]] << 6 | W[o.d[i * 4 + k + 1]]) - 2048; x += q(0); z += q(2); P[i * 2 + 2] = x / 10; P[i * 2 + 3] = z / 10; } return P; }

/** Lage zur Zeit t: weiche Kurve durch die Punkte */
export function lage(P, t, o) {
  const n = P.length >> 1, u = klemm(t / TAKT, 0, n - 1.001), i = u | 0, f = u - i, a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), c = Math.min(n - 1, i + 2), k = (j) => { const p0 = P[a * 2 + j], p1 = P[i * 2 + j], p2 = P[b * 2 + j], p3 = P[c * 2 + j]; return [p1 + .5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0))), .5 * (p2 - p0 + f * (2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) + 3 * f * (3 * (p1 - p2) + p3 - p0)))]; };
  const [x, dx] = k(0), [z, dz] = k(1); o.x = x; o.z = z; o.v = Math.hypot(dx, dz) / TAKT; if (o.v > .4) o.h = Math.atan2(-dx, -dz); o.ende = u >= n - 1.01; return o;
}

function geisterStoff(farbe) {
  const m = new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: .5, depthWrite: true, blending: THREE.NormalBlending }), u = m.userData.u = { uDa: { value: 0 } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNo; varying vec3 vBl;').replace('#include <project_vertex>', `#include <project_vertex>
vec3 oN = normal;
#ifdef USE_SKINNING
{ mat4 sk = skinWeight.x * getBoneMatrix( skinIndex.x ) + skinWeight.y * getBoneMatrix( skinIndex.y ) + skinWeight.z * getBoneMatrix( skinIndex.z ) + skinWeight.w * getBoneMatrix( skinIndex.w ); oN = ( bindMatrixInverse * sk * bindMatrix * vec4( oN, 0. ) ).xyz; }
#endif
vNo = normalize( normalMatrix * oN ); vBl = - mvPosition.xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNo; varying vec3 vBl; uniform float uDa;').replace('#include <opaque_fragment>', `float rand = 1. - abs( dot( normalize( vNo ), normalize( vBl ) ) ); outgoingLight *= .75 + 1.1 * rand; diffuseColor.a = uDa * ( .10 + .62 * pow( rand, 1.6 ) );
#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'ausfahrt-geist'; return m;
}

/** Durchscheinende Schwalbe samt Fahrer; folge(t, S, s) in jedem Bild */
export class Geist {
  constructor(g, P, { farbe = '#bfe3ff', y = null } = {}) {
    this.g = g; this.P = P; this.o = { x: P[0], z: P[1], h: 0, v: 0 }; lage(P, .8, this.o); this.stoff = geisterStoff(farbe); const typ = g.ctx.vehicles.types.schwalbe ? 'schwalbe' : 'moped', v = this.v = g.vehicle(typ, this.o.x, this.o.z, this.o.h, { driver: 'npc', y: y ?? undefined }); if (!v) return;
    v.kinematic = true; v.solid = false; v.exitable = false; v.geist = true; v.name = { de: 'Geist' }; for (const k of ['_klang', '_partikel', '_licht']) if (typeof v[k] === 'function') v[k] = () => {}; this.s = 0; this.da = 0; this.neu = 0; g.off.push(() => this.stoff.dispose());
  }
  _einkleiden() { for (const w of [this.v.object3d, this.v.rider?.object3d]) w?.traverse((o) => { if (o.isMesh && o.material !== this.stoff) { o.material = this.stoff; o.castShadow = o.receiveShadow = false; o.renderOrder = 3; } else if (o.isSprite || o.isLight) o.visible = false; }); }
  folge(dt, t, S, pos) {
    const { v, o } = this; if (!v || v.removed) return; if ((this.neu -= dt) <= 0) { this.neu = .5; this._einkleiden(); } lage(this.P, t, o); const q = S.suche(o.x, o.z, this.s, 50); this.s = q.s; const y = S.an(q.s).y, a = v.pos.y, d = Math.hypot(o.x - pos.x, o.z - pos.z);
    v.pos.set(o.x, Math.abs(a - y) > 3 ? y : a + (y - a) * Math.min(1, dt * 14), o.z); v.heading = o.h ?? v.heading; const st = (S.an(q.s + 1).y - S.an(q.s - 1).y) / 2; v.pitch = Math.atan(klemm(st, -.3, .3)); const soll = o.ende ? 0 : klemm((d - 1.6) / 3.5, .05, 1) * klemm((190 - d) / 60, 0, 1); this.da += (soll - this.da) * Math.min(1, dt * 4); this.stoff.userData.u.uDa.value = this.da; const an = this.da > .02; v.object3d.visible = an; if (v.rider) v.rider.object3d.visible = an && d < 200;
  }
  weg() { if (this.v) this.v.object3d.visible = false; }
}
export { wrap };

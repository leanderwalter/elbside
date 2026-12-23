// Niederschlag um die Kamera: Regenstriche, Schneeflocken, Aufschlagringe, Blitz. Zusammen höchstens vier Zeichenaufrufe.
// Unter Dächern, Brücken und in Räumen fällt nichts: eine kleine Höhenkarte (32 x 32 m, ein Wert je Meter) wandert mit der Kamera mit.
import * as THREE from 'three';
import { U } from '../gfx/welt.js';
import { innen } from '../gfx/innen.js';

const TROPFEN_V = /* glsl */`
attribute vec4 zufall; uniform vec3 uKam, uWeg; uniform vec4 uP; uniform highp sampler2D uDach; // uP: Schnee 0/1, Stärke, Freiraum um die Kamera (Fahrgastraum), Zeit | uDach: Höhe des obersten Dachs
uniform vec3 uWind; varying vec2 vQ; varying float vA;
void main() {
	bool schnee = uP.x > .5; vec3 kasten = schnee ? vec3( 26., 16., 26. ) : vec3( 30., 20., 30. ); float tempo = .85 + .3 * zufall.w;
	vec3 p = zufall.xyz * kasten + uWeg * tempo; if ( schnee ) p.xz += vec2( sin( uP.w * .9 + zufall.w * 40. ), cos( uP.w * .7 + zufall.w * 70. ) ) * .35;
	p = mod( p - uKam, kasten ) - kasten * .5; float L = length( p ); vec3 w = p + uKam;
	vec3 zu = normalize( - p ), lang = schnee ? ( vec4( 0., 1., 0., 0. ) * viewMatrix ).xyz : normalize( uWind ), quer = normalize( cross( lang, zu ) );
	vec2 g = schnee ? vec2( .018 + .016 * zufall.w ) : vec2( .0028 + L * .0007, .26 + .2 * zufall.w );
	w += quer * position.x * g.x + lang * position.y * g.y; vQ = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1. );
	vA = smoothstep( .9, 3.2, L ) * smoothstep( kasten.x * .5, kasten.x * .3, L ) * smoothstep( uP.z - .5, uP.z + 1.5, L + .6 ) * step( zufall.w * .98, uP.y );
	if ( vA < .01 || p.y + uKam.y < texelFetch( uDach, ivec2( mod( floor( p.xz + uKam.xz ), 32. ) ), 0 ).r ) gl_Position = vec4( 2., 2., 2., 1. );
}`, TROPFEN_F = /* glsl */`
uniform vec3 uFarbe; uniform vec4 uP; varying vec2 vQ; varying float vA;
void main() { float a = uP.x > .5 ? smoothstep( 1., .25, length( vQ ) ) * .92 : ( 1. - abs( vQ.x ) ) * ( 1. - vQ.y * vQ.y ) * .3; gl_FragColor = vec4( uFarbe, a * vA );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;
const RING_V = /* glsl */`
attribute vec4 ort; uniform float uZeit; varying vec2 vQ; varying float vT;
void main() { float t = ( uZeit - ort.w ) / .34; vT = t; vQ = position.xy; bool steht = position.z > .5; vec3 w = ort.xyz; if ( t < 0. || t > 1. ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
	if ( steht ) { vec3 r = normalize( vec3( viewMatrix[ 0 ][ 0 ], 0., viewMatrix[ 2 ][ 0 ] ) ); w += r * position.x * .06 + vec3( 0., ( position.y * .5 + .5 ) * .13, 0. ); vT = - t - .001; } else w += vec3( position.x, .15, position.y ) * vec3( .16, .1, .16 );
	gl_Position = projectionMatrix * viewMatrix * vec4( w, 1. ); }`, RING_F = /* glsl */`
uniform vec3 uFarbe; varying vec2 vQ; varying float vT;
void main() { float a; if ( vT < 0. ) { float t = - vT; vec2 p = vec2( vQ.x, vQ.y * .5 + .5 ); float h = 4. * t * ( 1. - t ); a = 0.; for ( int i = 0; i < 3; i ++ ) { float s = float( i ) - 1.; vec2 c = vec2( s * t * .85, h * ( .8 - .25 * abs( s ) ) ); a += smoothstep( .16, .04, length( ( p - c ) * vec2( .6, 1. ) ) ); } a *= .5 * ( 1. - t ); }
	else { float l = length( vQ ), q = ( l - vT * .85 ) * 9.; a = exp( - q * q ) * ( 1. - vT ) * .42; } if ( a < .01 ) discard; gl_FragColor = vec4( uFarbe, a );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;
const N_RING = 180, v = new THREE.Vector3();

/** Höhe des obersten Dachs, der Brücke oder des Bodens je Quadratmeter um die Kamera. Feld läuft im Kreis: beim Gehen kommen nur die neuen Meter dazu. */
export class Dachkarte {
  constructor() { const n = 1024; this.h = new Float32Array(n).fill(-1e9); this.i = new Int32Array(n).fill(1 << 30); this.j = new Int32Array(n); this.k = 0; const t = this.t = new THREE.DataTexture(this.h, 32, 32, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; }
  _mess(w, k, i, j) { this.i[k] = i; this.j[k] = j; const h = Math.max(w.ground(i + .5, j + .5, 1e9).y, innen.decke(i + .5, j + .5)), neu = h !== this.h[k]; this.h[k] = h; return neu; }
  /** menge = wie viele Meter höchstens neu gemessen werden */
  update(w, x, z, menge = 96) {
    const X = Math.floor(x) - 16, Z = Math.floor(z) - 16; let neu = false; for (let b = 0; b < 32; b++) for (let a = 0; a < 32; a++) { const i = X + a, j = Z + b, k = (j & 31) * 32 + (i & 31); if (this.i[k] === i && this.j[k] === j) continue; if (menge-- > 0) { if (this._mess(w, k, i, j)) neu = true; } else if (this.h[k] > -1e8) { this.h[k] = -1e9; neu = true; } }
    for (let n = 0; n < 8 && menge > 0; n++) { const k = this.k = (this.k + 1) % 1024; if (this._mess(w, k, this.i[k], this.j[k])) neu = true; } if (neu) this.t.needsUpdate = true; // langsam auffrischen: Häuser laden nach, Autos fahren weg
  }
}

export class Niederschlag {
  constructor(ctx, quality) {
    this.ctx = ctx; const n = this.n = [1200, 2800, 4200][quality], z = new Float32Array(n * 4); for (let i = 0; i < z.length; i++) z[i] = Math.random();
    const quad = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('zufall', new THREE.InstancedBufferAttribute(z, 4)); g.instanceCount = 0;
    const o = { transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false };
    this.uP = new THREE.Vector4(); this.farbe = new THREE.Color(); this.weg = new THREE.Vector3(); this.wind = new THREE.Vector3(0, -1, 0);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...o, name: 'regen', vertexShader: TROPFEN_V, fragmentShader: TROPFEN_F, uniforms: { uKam: { value: ctx.camera.position }, uWeg: { value: this.weg }, uP: { value: this.uP }, uWind: { value: this.wind }, uFarbe: { value: this.farbe }, uDach: { value: (this.karte = new Dachkarte()).t } } }));
    const h = new THREE.InstancedBufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute([...quad, ...quad.map((x, i) => i % 3 === 2 ? 1 : x)], 3)); h.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7]); this.ort = new THREE.InstancedBufferAttribute(new Float32Array(N_RING * 4).fill(-9), 4).setUsage(THREE.DynamicDrawUsage); h.setAttribute('ort', this.ort); h.instanceCount = 0;
    this.ringe = new THREE.Mesh(h, new THREE.ShaderMaterial({ ...o, name: 'aufschlag', vertexShader: RING_V, fragmentShader: RING_F, uniforms: { uZeit: U.time, uFarbe: { value: this.farbe } } }));
    // Blitz: Zickzackband
    this.bg = new THREE.BufferGeometry(); this.bp = new THREE.BufferAttribute(new Float32Array(64 * 6 * 3), 3).setUsage(THREE.DynamicDrawUsage); this.bg.setAttribute('position', this.bp);
    this.blitz = new THREE.Mesh(this.bg, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.5, 8), side: THREE.DoubleSide, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.blitzT = 0;
    for (const m of [this.m, this.ringe, this.blitz]) { m.frustumCulled = false; m.renderOrder = 6000; m.raycast = () => {}; m.matrixAutoUpdate = false; ctx.scene.add(m); } this.dach = 0; this.warm = 3;
  }
  /** ein Blitz bei (x,z), Wolkenhöhe h */
  zuck(x, y, z, h, kam) {
    const p = this.bp.array; let i = 0, ax = x, az = z, n = 0; const seite = v.set(z - kam.z, 0, kam.x - x).normalize(), D = Math.hypot(x - kam.x, z - kam.z), band = (x0, y0, z0, x1, y1, z1, b) => { if (n >= 64) return; n++; const sx = seite.x * b, sz = seite.z * b; p.set([x0 - sx, y0, z0 - sz, x0 + sx, y0, z0 + sz, x1 + sx, y1, z1 + sz, x0 - sx, y0, z0 - sz, x1 + sx, y1, z1 + sz, x1 - sx, y1, z1 - sz], i); i += 18; };
    const zweig = (x0, y0, z0, y1, st, b, tief) => { for (let s = 0; s < st; s++) { const yy = y0 + (y1 - y0) / (st - s) , w = (y0 - yy) * .55, nx = x0 + (Math.random() - .5) * w * 2, nz = z0 + (Math.random() - .5) * w * 2; band(x0, y0, z0, nx, yy, nz, b); if (tief && Math.random() < .3) zweig(nx, yy, nz, yy - (yy - y) * .45, 5, b * .45, 0); x0 = nx; y0 = yy; z0 = nz; } };
    zweig(ax, h, az, y, 20, .0011 * D, 1); p.fill(0, i); this.bp.needsUpdate = true; this.blitzT = .22;
  }
  /** regen, schnee 0..1; licht = Farbe des Umgebungslichts */
  update(real, dt, regen, schnee, wx, wz, licht) {
    const { ctx } = this, s = schnee > regen, st = Math.max(regen, schnee), kam = ctx.camera.position, an = st > .01 || this.warm > 0; if (this.warm > 0) this.warm--;
    this.m.visible = this.ringe.visible = an; this.blitz.visible = this.blitzT > 0 || this.warm > 0; if (this.blitzT > 0) { this.blitzT -= real; this.blitz.material.opacity = Math.random() < .3 ? .25 : 1; } if (!an) return;
    if (st > .01 && ctx.world?.ground) { this.karte.update(ctx.world, kam.x, kam.z, this.voll ? 96 : 1024); this.voll = true; } else this.voll = false;
    const f = ctx.player?.vehicle; this.dach = ctx.trains?.fahrt?.an?.art === 'innen' || f && ctx.cam?.mode === 'first' && /^(car|truck|bus|train|tram|plane|heli)$/.test(f.kind) && !/seifenkiste|golfcart|traktor/.test(f.type) ? 3 : 0; // im Fahrgastraum
    this.wind.set(wx * (s ? .8 : .55), s ? -1.3 : -10.5, wz * (s ? .8 : .55)); this.weg.addScaledVector(this.wind, dt); for (const a of ['x', 'y', 'z']) if (Math.abs(this.weg[a]) > 6240) this.weg[a] %= 6240; // Vielfaches aller Kastenmaße
    this.uP.set(s ? 1 : 0, st, this.dach, U.time.value % 1000); this.farbe.copy(licht).multiplyScalar(s ? 1.15 : .95); this.m.geometry.instanceCount = st > .01 ? this.n : 0;
    this.ringe.geometry.instanceCount = regen > .02 ? N_RING : 0; if (regen > .02 && dt) this._ringe(regen, kam, dt);
  }
  _ringe(regen, kam, dt) {
    this.soll = Math.min(9, (this.soll ?? 0) + regen * 420 * dt); const w = this.ctx.world, a = this.ort.array; let neu = false, d = v.set(0, 0, -1).applyQuaternion(this.ctx.camera.quaternion); const dx = d.x * 5, dz = d.z * 5;
    while (this.soll >= 1) { this.soll--; const r = 1 + 13 * Math.sqrt(Math.random()), f = Math.random() * 6.283, x = kam.x + dx + Math.cos(f) * r, z = kam.z + dz + Math.sin(f) * r, g = w.ground(x, z, 1e9), l = w.waterLevel?.(x, z), y = l != null && l > g.y ? l : g.y; if (Math.abs(y - kam.y) > 14 || innen.decke(x, z) > y + 1) continue; this.j = ((this.j ?? 0) + 1) % N_RING; a.set([x, y + .015, z, U.time.value + Math.random() * .1], this.j * 4); neu = true; }
    if (neu) this.ort.needsUpdate = true;
  }
}

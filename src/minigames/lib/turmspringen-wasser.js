// Beckenwasser: echte Wellen auf einem Raster (Einschlag, Ringe, Rückwurf an der Wand) und ein Shader, der das Becken durch die Oberfläche hindurch
// nachrechnet: Brechung, Fliesen, Lichtnetze, Tiefe, Taucher als Umriss, gespiegelter Turm. So braucht es kein Loch im Gelände.
import * as THREE from 'three';
import { U } from '../../gfx/welt.js';
import { clamp } from './rasen-werkzeug.js';

const BECKEN = /* glsl */`
uniform vec3 uB; uniform float uT, uTiefe; uniform sampler2D tW; uniform vec3 uSonne, uSonnenFarbe, uHimmel, uHorizont; uniform vec4 uK1, uK2; uniform vec3 uKF; uniform float uRund;
float bH( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * .1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float bN( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3. - 2. * f ); return mix( mix( bH( i ), bH( i + vec2( 1, 0 ) ), f.x ), mix( bH( i + vec2( 0, 1 ) ), bH( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float netz( vec2 p, float t ) { mat2 m = mat2( - .666, - .333, .333, - .666 ) * 1.6; float a = 1.; vec2 q = p; for ( int i = 0; i < 3; i ++ ) { q = m * q + vec2( t * .13, - t * .1 ); vec2 f = fract( q ) - .5; a = min( a, length( f + .12 * sin( q.yx * 4. + t ) ) ); } return pow( a * 1.55, 4. ) * 5.5; }
/** Farbe der Beckenwand am Punkt p (Beckenmaß, y unter der Oberfläche negativ) */
vec3 fliesen( vec3 p, vec3 n ) {
	vec2 q = abs( n.y ) > .5 ? p.xz : abs( n.x ) > .5 ? p.zy : p.xy; vec2 k = q / .25, f = fract( k ), i = floor( k ); float fu = smoothstep( .0, .05, min( min( f.x, 1. - f.x ), min( f.y, 1. - f.y ) ) ), h = bH( i );
	vec3 c = mix( vec3( .62, .84, .88 ), vec3( .50, .77, .84 ), h ); if ( abs( n.y ) > .5 ) { float kr = min( abs( p.z ), abs( p.x + 1. ) ); if ( kr < .25 && abs( p.x + 1. ) < 3. && abs( p.z ) < 3. ) c = vec3( .06, .20, .42 ); } else if ( p.y > - .28 ) c = vec3( .10, .32, .55 ); else if ( abs( p.y + 1.6 ) < .13 ) c = vec3( .16, .42, .62 );
	return c * mix( .72, 1., fu );
}
vec3 innen( vec3 o, vec3 d ) {
	vec3 b = vec3( uB.x, uTiefe * .5, uB.z ), m = vec3( 0., - uTiefe * .5, 0. ), q = ( sign( d ) * b - ( o - m ) ) / d; float t = min( q.x, min( q.y, q.z ) ); vec3 p = o + d * t, n = t == q.x ? vec3( - sign( d.x ), 0., 0. ) : t == q.y ? vec3( 0., - sign( d.y ), 0. ) : vec3( 0., 0., - sign( d.z ) );
	vec3 s = refract( - uSonne, vec3( 0., 1., 0. ), .75 ); float l = max( dot( n, - s ), 0. ); vec2 oben = p.xz - s.xz / s.y * p.y; vec2 e = vec2( .22, 0. ); vec2 w = oben / uB.xz * .5 + .5; float lap = texture2D( tW, w + e.xy / uB.xz * .5 ).r + texture2D( tW, w - e.xy / uB.xz * .5 ).r + texture2D( tW, w + e.yx / uB.xz * .5 ).r + texture2D( tW, w - e.yx / uB.xz * .5 ).r - 4. * texture2D( tW, w ).r;
	float ka = netz( oben * .42, uT ) * .8 + clamp( - lap * 14., - .5, 3. ); vec3 c = fliesen( p, n ) * ( vec3( .42, .50, .55 ) + uSonnenFarbe * ( .16 + .5 * l * ( .55 + ka ) ) * exp( p.y * .12 ) ); float weg = t;
	// Taucher: Kapsel von K1 nach K2
	if ( uK1.w > 0. ) { vec3 A = uK1.xyz, ba = uK2.xyz - A, oa = o - A; float baba = dot( ba, ba ), bard = dot( ba, d ), baoa = dot( ba, oa ), rdoa = dot( d, oa ), oaoa = dot( oa, oa ), a = baba - bard * bard, bb = baba * rdoa - baoa * bard, cc = baba * oaoa - baoa * baoa - uK1.w * uK1.w * baba, h = bb * bb - a * cc; if ( h > 0. ) { float tt = ( - bb - sqrt( h ) ) / a, y = baoa + tt * bard; if ( tt > 0. && y > 0. && y < baba && tt < t ) { float u = y / baba; c = ( u > .42 && u < .68 ? vec3( .12, .16, .3 ) : uKF ) * ( .5 + .3 * ka ); weg = tt; } } }
	vec3 ab = exp( - weg * vec3( .34, .072, .05 ) ); return c * ab + vec3( .012, .19, .27 ) * ( 1. - ab ) * ( .55 + .45 * exp( ( o.y + d.y * weg ) * .2 ) );
}
/** Himmel mit Baumkante, dazu der Turm als drei Kästen */
uniform vec4 uTurm[ 3 ]; uniform vec4 uTurmG[ 3 ];
vec3 spiegel( vec3 o, vec3 d ) {
	vec3 c = mix( uHorizont, uHimmel, smoothstep( 0., .55, d.y ) ); float r = atan( d.z, d.x ), k = .13 + .07 * bN( vec2( r * 7., 1. ) ) + .05 * bN( vec2( r * 23., 3. ) ); c = mix( vec3( .055, .10, .045 ) * ( .6 + .8 * bN( vec2( r * 40., d.y * 60. ) ) ), c, smoothstep( k - .012, k + .012, d.y ) );
	for ( int i = 0; i < 3; i ++ ) { vec3 m = uTurm[ i ].xyz, h = uTurmG[ i ].xyz, q = 1. / d, n = q * ( o - m ), kk = abs( q ) * h, a = - n - kk, b = - n + kk; float t0 = max( max( a.x, a.y ), a.z ), t1 = min( min( b.x, b.y ), b.z ); if ( t0 < t1 && t0 > 0. ) c = mix( vec3( .30, .31, .32 ), vec3( .62, .62, .60 ), step( a.x, max( a.y, a.z ) ) ); }
	return c;
}
`;
const NORMALE = /* glsl */`
vec3 wellen( vec2 p, out float schaum, out float hoehe ) { vec2 w = p / uB.xz * .5 + .5, e = vec2( uB.y, 0. ), f = e / uB.xz * .5; vec4 c = texture2D( tW, w ); float dx = texture2D( tW, w + f.xy ).r - texture2D( tW, w - f.xy ).r, dz = texture2D( tW, w + f.yx ).r - texture2D( tW, w - f.yx ).r; vec2 g = vec2( dx, dz ) / ( 2. * uB.y ); hoehe = c.r; schaum = c.g;
	vec2 a = p * 1.7 + vec2( uT * .5, uT * .28 ), b = p * 3.9 - vec2( uT * .42, - uT * .6 ); float q = .06; g += .030 * vec2( bN( a + vec2( q, 0. ) ) - bN( a - vec2( q, 0. ) ), bN( a + vec2( 0., q ) ) - bN( a - vec2( 0., q ) ) ) / q + .014 * vec2( bN( b + vec2( q, 0. ) ) - bN( b - vec2( q, 0. ) ), bN( b + vec2( 0., q ) ) - bN( b - vec2( 0., q ) ) ) / q; return normalize( vec3( - g.x, 1., - g.y ) ); }
`;

export class Becken {
  /** L, W: Länge (x) und Breite (z), tiefe; Gruppe liegt mit y = Wasserspiegel */
  constructor({ L, W, tiefe = 4.5, cell = .15, still = false, turm = [], rot = 0 }) {
    this.L = L; this.W = W; this.tiefe = tiefe; this.still = still; const nx = this.nx = still ? 4 : Math.round(L / cell), nz = this.nz = still ? 4 : Math.round(W / cell), n = nx * nz; this.cell = cell;
    this.h = new Float32Array(n); this.v = new Float32Array(n); this.f = new Float32Array(n); this.d = new Uint16Array(n * 2); this.tex = new THREE.DataTexture(this.d, nx, nz, THREE.RGFormat, THREE.HalfFloatType); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.needsUpdate = true; this.acc = 0; this.ruhe = true;
    const t = Array.from({ length: 3 }, (_, i) => turm[i] ?? [0, -99, 0, .01, .01, .01]); this.sonne = new THREE.Vector3(0, 1, 0); this.rot = rot;
    this.u = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uB: { value: new THREE.Vector3(L / 2, cell, W / 2) }, uT: U.time, uTiefe: { value: tiefe }, tW: { value: this.tex }, uSonne: { value: this.sonne }, uSonnenFarbe: U.sunColor, uHimmel: U.skyColor, uHorizont: U.horizonColor, uK1: { value: new THREE.Vector4(0, 0, 0, 0) }, uK2: { value: new THREE.Vector4() }, uKF: { value: new THREE.Color('#e0a27c') }, uRund: { value: 0 }, uTurm: { value: t.map((a) => new THREE.Vector4(a[0], a[1], a[2], 0)) }, uTurmG: { value: t.map((a) => new THREE.Vector4(a[3], a[4], a[5], 0)) }, uKamera: { value: new THREE.Vector3() }, uDreh: { value: new THREE.Vector2(Math.cos(rot), Math.sin(rot)) } };
    this.u.welt = THREE.UniformsLib.fog.welt ?? { value: new Float32Array(32) };
    const VS = /* glsl */`varying vec3 vP; uniform sampler2D tW; uniform vec3 uB; \n#include <common>\n#include <fog_pars_vertex>\nvoid main() { vec3 p = position; float wh = texture2D( tW, p.xz / uB.xz * .5 + .5 ).r; p.y += wh > 0. ? wh * .8 : .42 * ( exp( wh / .42 ) - 1. ); /* Täler flach: darunter liegt das Gelände */ vP = p; vec4 mvPosition = modelViewMatrix * vec4( p, 1. ); gl_Position = projectionMatrix * mvPosition; \n#include <fog_vertex>\n }`;
    const FS = /* glsl */`varying vec3 vP; uniform vec3 uKamera;\n#include <common>\n#include <fog_pars_fragment>\n${BECKEN}${NORMALE}
      void main() { vec3 V = normalize( vP - uKamera ), N; float s, h; N = wellen( vP.xz, s, h ); vec3 c;
        if ( uKamera.y > vP.y - .01 || V.y < 0. ) { float cw = clamp( dot( - V, N ), 0., 1. ), F = .02 + .98 * pow( 1. - cw, 5. ); vec3 R = reflect( V, N ); R.y = abs( R.y ) + .01; R = normalize( R ); vec3 T = refract( V, N, .7519 ); T.y = min( T.y, - .02 ); vec3 o = vec3( clamp( vP.x, - uB.x + .01, uB.x - .01 ), - .02, clamp( vP.z, - uB.z + .01, uB.z - .01 ) ); c = mix( innen( o, normalize( T ) ), spiegel( vP, R ), F ); float gl = max( dot( R, uSonne ), 0. ); c += uSonnenFarbe * ( pow( gl, 420. ) * 9. + pow( gl, 60. ) * .22 ) * ( .3 + F ); }
        else { vec3 n = - N, T = refract( V, n, 1.33 ); float cw = dot( - V, n ), F = T == vec3( 0. ) ? 1. : .03 + .97 * pow( 1. - clamp( cw, 0., 1. ), 4. ); vec3 r = reflect( V, n ); r.y = min( r.y, - .02 ); vec3 tief = innen( vec3( vP.x, - .02, vP.z ), normalize( r ) ), him = T == vec3( 0. ) ? vec3( 0. ) : spiegel( vP, normalize( T ) ) * 1.25 + uSonnenFarbe * pow( max( dot( normalize( T ), uSonne ), 0. ), 90. ) * 3.; c = mix( him, tief, F ); float w = length( vP - uKamera ); vec3 ab = exp( - w * vec3( .26, .055, .04 ) ); c = c * ab + vec3( .012, .19, .27 ) * ( 1. - ab ); }
        float sc = smoothstep( .28, .75, s * ( .55 + .9 * bN( vP.xz * 5. + uT * .4 ) ) + s * .25 ); c = mix( c, vec3( .86, .93, .95 ) * ( .55 + .45 * uSonnenFarbe ), sc * .9 ); float rand = min( uB.x - abs( vP.x ), uB.z - abs( vP.z ) ); c *= mix( .72, 1., smoothstep( 0., .16, rand ) );
        gl_FragColor = vec4( c, 1. );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n }`;
    const g = new THREE.PlaneGeometry(L, W, still ? 1 : nx >> 1, still ? 1 : nz >> 1).rotateX(-Math.PI / 2); this.mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: FS, fog: true, side: THREE.DoubleSide }); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.group = new THREE.Group(); this.group.add(this.mesh);
    if (!still) { // Beckenwände für die Kamera unter Wasser: nur von innen zu sehen
      this.wandM = new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.BackSide, fog: false, vertexShader: 'varying vec3 vP; varying vec3 vN; void main() { vP = position + vec3( 0., 0., 0. ); vN = - normal; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: `varying vec3 vP; varying vec3 vN; uniform vec3 uKamera;\n#include <common>\n${BECKEN}\n void main() { vec3 s = refract( - uSonne, vec3( 0., 1., 0. ), .75 ); vec2 oben = vP.xz - s.xz / s.y * vP.y; float ka = netz( oben * .42, uT ); vec3 c = fliesen( vP, vN ) * ( vec3( .34, .44, .5 ) + uSonnenFarbe * ( .16 + .55 * max( dot( vN, - s ), 0. ) * ( .5 + ka ) ) * exp( vP.y * .12 ) ); float w = length( vP - uKamera ); vec3 ab = exp( - w * vec3( .3, .062, .044 ) ); c = c * ab + vec3( .012, .19, .27 ) * ( 1. - ab ) * ( .7 + .3 * exp( vP.y * .3 ) ); gl_FragColor = vec4( c, 1. );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` });
      this.wand = new THREE.Mesh(new THREE.BoxGeometry(L, tiefe, W).translate(0, -tiefe / 2, 0), this.wandM); this.wand.visible = false; this.wand.frustumCulled = false; this.group.add(this.wand); }
  }
  /** Einschlag bei (x,z): druck < 0 Delle, > 0 Buckel; r Radius; schaum */
  stoss(x, z, r, druck, schaum = 0) { const { nx, nz, cell } = this, i0 = Math.max(0, (x + this.L / 2 - r * 2) / cell | 0), i1 = Math.min(nx - 1, (x + this.L / 2 + r * 2) / cell | 0), j0 = Math.max(0, (z + this.W / 2 - r * 2) / cell | 0), j1 = Math.min(nz - 1, (z + this.W / 2 + r * 2) / cell | 0); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const a = (i + .5) * cell - this.L / 2 - x, b = (j + .5) * cell - this.W / 2 - z, q = Math.exp(-(a * a + b * b) / (r * r)), k = j * nx + i; this.v[k] += druck * q; this.f[k] = Math.min(1.6, this.f[k] + schaum * q); } this.ruhe = false; }
  hoehe(x, z) { const i = clamp((x + this.L / 2) / this.cell | 0, 0, this.nx - 1), j = clamp((z + this.W / 2) / this.cell | 0, 0, this.nz - 1); return this.h[j * this.nx + i]; }
  taucher(a, b, r) { this.u.uK1.value.set(a.x, a.y, a.z, r); this.u.uK2.value.set(b.x, b.y, b.z, 0); }
  update(dt, camera) {
    this.sonne.copy(U.sunDir.value); if (this.sonne.y < .12) this.sonne.y = .12; { const c = Math.cos(-this.rot), s = Math.sin(-this.rot), x = this.sonne.x, z = this.sonne.z; this.sonne.x = x * c + z * s; this.sonne.z = -x * s + z * c; this.sonne.normalize(); }
    this.group.updateWorldMatrix(true, false); this.inv ??= new THREE.Matrix4(); const k = this.u.uKamera.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(this.inv.copy(this.group.matrixWorld).invert()); if (this.wand) this.wand.visible = k.y < 0; if (this.still || this.ruhe) return;
    const { nx, nz, h, v, f } = this, c2 = 2.6 * 2.6 / (this.cell * this.cell); this.acc = Math.min(.05, this.acc + dt); const st = 1 / 90;
    while (this.acc >= st) { this.acc -= st; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i, a = h[q], l = (i ? h[q - 1] : a) + (i < nx - 1 ? h[q + 1] : a) + (j ? h[q - nx] : a) + (j < nz - 1 ? h[q + nx] : a) - 4 * a; v[q] = (v[q] + l * c2 * st) * .9945 - a * .9 * st; } for (let q = 0; q < h.length; q++) h[q] += v[q] * st; }
    let e = 0; const H = THREE.DataUtils.toHalfFloat; for (let q = 0, o = 0; q < h.length; q++, o += 2) { f[q] *= 1 - .42 * dt; const a = h[q]; e += a * a; this.d[o] = H(a > 1.2 ? 1.2 : a < -1.2 ? -1.2 : a); this.d[o + 1] = H(f[q]); } this.tex.needsUpdate = true; if (e < 1e-3 && dt) { let m = 0; for (let q = 0; q < f.length; q += 7) m = Math.max(m, f[q]); if (m < .02) { h.fill(0); v.fill(0); f.fill(0); this.ruhe = true; } }
  }
  leeren() { this.h.fill(0); this.v.fill(0); this.f.fill(0); this.ruhe = false; }
  weg() { this.tex.dispose(); this.mat.dispose(); this.wandM?.dispose(); }
}

/** Gischt: weiche, wachsende Wolken. eins(x,y,z, vx,vy,vz, größe, leben) */
export class Gischt {
  constructor(n = 90) {
    this.n = n; this.i = 0; this.d = new Float32Array(n * 8); const g = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.a = new THREE.BufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('aS', new THREE.BufferAttribute(Float32Array.from({ length: n }, () => Math.random() * 40), 1)); g.setAttribute('position', this.p); g.setAttribute('aG', this.a); this.hh = { value: 720 };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: this.hh, uL: U.sunColor }, vertexShader: 'attribute vec2 aG; attribute float aS; varying float vA, vS; uniform float uH; void main() { vA = aG.y; vS = aS; vec4 q = modelViewMatrix * vec4( position, 1. ); gl_Position = projectionMatrix * q; gl_PointSize = aG.y > 0. ? aG.x * uH * projectionMatrix[ 1 ][ 1 ] / max( .3, - q.z ) : 0.; }', fragmentShader: 'varying float vA, vS; uniform vec3 uL; float h( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * .1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); } float n( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3. - 2. * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); } void main() { vec3 L = uL / max( 1., max( uL.r, max( uL.g, uL.b ) ) ); vec2 q = gl_PointCoord * 2. - 1.; float r = length( q ), b = n( q * 2.1 + vS * 7. ) * .6 + n( q * 5.3 + vS * 3. ) * .4; float a = smoothstep( .32, .78, b + ( 1. - r ) * .75 - .28 ) * smoothstep( 1., .6, r ) * vA; if ( a < .004 ) discard; gl_FragColor = vec4( mix( vec3( .36, .55, .66 ), vec3( .90, .97, 1. ), clamp( .5 - .5 * q.y + ( b - .5 ) * 1.5, 0., 1. ) ) * ( .5 + .42 * L ), a );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' })); this.m.frustumCulled = false; this.m.renderOrder = 6;
  }
  eins(x, y, z, vx, vy, vz, s, l, a = .5) { const o = (this.i = (this.i + 1) % this.n) * 8; this.d.set([vx, vy, vz, l, l, s, a, 0], o); this.p.array.set([x, y, z], this.i * 3); this.lebt = true; }
  update(dt, dpr = 1) { if (!this.lebt) return; this.hh.value = innerHeight * dpr * .5; const d = this.d, p = this.p.array, a = this.a.array; let l = false; for (let i = 0, o = 0; i < this.n; i++, o += 8) { if (d[o + 3] <= 0) { a[i * 2 + 1] = 0; continue; } l = true; d[o + 3] -= dt; const k = 1 - d[o + 3] / d[o + 4], f = Math.exp(-1.6 * dt); d[o] *= f; d[o + 1] = d[o + 1] * f - 3.4 * dt; d[o + 2] *= f; p[i * 3] += d[o] * dt; p[i * 3 + 1] = Math.max(.05, p[i * 3 + 1] + d[o + 1] * dt); p[i * 3 + 2] += d[o + 2] * dt; a[i * 2] = d[o + 5] * (.4 + 1.3 * k); a[i * 2 + 1] = d[o + 6] * Math.min(1, k * 9) * (1 - k) ** 1.4; } this.p.needsUpdate = this.a.needsUpdate = true; this.lebt = l; }
  weg() { this.m.geometry.dispose(); this.m.material.dispose(); }
}

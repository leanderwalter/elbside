// Himmelskuppel, Wolken und Spiegelkarte.
// Wolken: echte Strahlen durch eine 1,2 km dicke Schicht, aber in eine Himmelskarte (Scheibe = Halbkugel) gerechnet, eine Kachel je Bild. Die Kuppel überblendet zwei
// fertige Karten und schiebt sie mit dem Wind weiter. Gespeichert sind nur Anteile (Sonne, Himmelslicht, Deckung, Dunst), die Farbe entsteht erst in der Kuppel.
import * as THREE from 'three';
import { W, U, GLSL_WELT, pass, blit } from '../gfx/welt.js';

export const H = { // Uniforms der Kuppel (geteilt mit der Spiegelkarte)
  welt: { value: W }, hZen: { value: new THREE.Color() }, hMitte: { value: new THREE.Color() }, hWolkeL: { value: new THREE.Color() }, hWolkeA: { value: new THREE.Color() }, hSonne: { value: new THREE.Color() }, hBoden: { value: new THREE.Color() },
  hSonnenR: { value: new THREE.Vector3(0, 1, 0) }, hMondR: { value: new THREE.Vector3(0, 1, 0) }, hA: { value: new THREE.Vector4() }, hW0: { value: null }, hW1: { value: null }, hS: { value: new THREE.Vector4() }, hMix: { value: 0 }, hStadt: { value: 0 }, hN: { value: null }, hOff: { value: new THREE.Vector2() }, hDreh: { value: 0 },
};
const HIMMEL = GLSL_WELT + /* glsl */`
uniform vec3 hZen, hMitte, hWolkeL, hWolkeA, hSonne, hBoden, hSonnenR, hMondR; uniform vec4 hA; uniform sampler2D hW0, hW1; uniform highp sampler3D hN; uniform vec2 hOff; uniform vec4 hS; uniform float hMix, hDreh, hStadt;
vec2 wUv( vec3 d ) { float e = asin( clamp( d.y, 0., 1. ) ) * .63662; return d.xz / max( length( d.xz ), 1e-5 ) * ( 1. - pow( e, .65 ) ) * .49 + .5; }
vec4 wolken( vec3 d ) { vec2 p = d.xz / max( d.y, .002 ) * 1500.; return mix( textureLod( hW0, wUv( normalize( vec3( p.x + hS.x, 1500., p.y + hS.y ) ) ), 0. ), textureLod( hW1, wUv( normalize( vec3( p.x + hS.z, 1500., p.y + hS.w ) ) ), 0. ), hMix ); }
vec3 blau( vec3 d, vec3 rand ) { float y = max( d.y, 0. ); return mix( mix( hZen, hMitte, exp( - y * 2.6 ) ), rand, exp( - y * 7. ) ); }
/** Himmel mit Wolken, ohne Sonnenscheibe und Sterne */
vec3 himmel( vec3 d, vec3 grund, vec3 rand ) {
	if ( d.y < .002 ) return grund;
	vec4 w = wolken( d );
	#ifndef GROB
	vec2 k = d.xz / max( d.y, .05 ) * 1500. + hOff; // feine Struktur an den Rändern, die Karte ist dafür zu grob
	float fein = ( texture( hN, vec3( k.x / 1500., .4, k.y / 1500. ) ).g * .6 + texture( hN, vec3( k.x / 520., .7, k.y / 520. ) ).g * .4 - .52 ) * smoothstep( .08, .3, d.y ) * 4. * w.b * ( 1. - w.b );
	w.rgb *= clamp( 1. + fein * 1.5, 0., 1.35 ); w.b = min( w.b, 1. );
	#endif
	float c = max( dot( d, welt[ 0 ].xyz ), 0. ), c2 = c * c, c8 = c2 * c2 * c2 * c2;
	vec3 l = hWolkeL * w.r * ( .82 + .5 * c2 * c2 + 1.6 * c8 * c8 * c8 * ( 1. - w.b * .8 ) ) + hWolkeA * w.g * ( 1. + hA.w );
	return mix( grund, grund * ( 1. - w.b ) + l, w.a );
}
`;

// --- Raumrauschen 64³ auf der Karte gerechnet: R Quellform, G feine Zellen, B zweites, gröberes Feld, A mittleres Rauschen ---
const RAUSCH3 = /* glsl */`
varying vec2 vUv; uniform float z;
vec3 h3( vec3 p ) { p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ); }
float worley( vec3 p, float n ) { p *= n; vec3 i = floor( p ), f = p - i; float m = 9.; for ( int x = - 1; x <= 1; x ++ ) for ( int y = - 1; y <= 1; y ++ ) for ( int q = - 1; q <= 1; q ++ ) { vec3 g = vec3( x, y, q ), o = g + h3( mod( i + g, n ) + n * 3.1 ) - f; m = min( m, dot( o, o ) ); } return 1. - clamp( sqrt( m ), 0., 1. ); }
float gr( vec3 i, vec3 f, vec3 o, float n ) { return dot( h3( mod( i + o, n ) + 9.7 ) * 2. - 1., f - o ); }
float perlin( vec3 p, float n ) { p *= n; vec3 i = floor( p ), f = p - i, u = f * f * f * ( f * ( f * 6. - 15. ) + 10. ); vec2 e = vec2( 0, 1 ); return mix( mix( mix( gr( i, f, e.xxx, n ), gr( i, f, e.yxx, n ), u.x ), mix( gr( i, f, e.xyx, n ), gr( i, f, e.yyx, n ), u.x ), u.y ), mix( mix( gr( i, f, e.xxy, n ), gr( i, f, e.yxy, n ), u.x ), mix( gr( i, f, e.xyy, n ), gr( i, f, e.yyy, n ), u.x ), u.y ), u.z ); }
float pf( vec3 p, float n ) { return perlin( p, n ) * .5 + perlin( p + .3, n * 2. ) * .27 + perlin( p + .7, n * 4. ) * .15 + perlin( p, n * 8. ) * .08; }
void main() {
	vec3 p = vec3( vUv, z ); float a = clamp( pf( p, 4. ) * 1.15 + .5, 0., 1. ), w = worley( p, 4. ) * .6 + worley( p, 8. ) * .27 + worley( p, 16. ) * .13;
	gl_FragColor = vec4( clamp( mix( w, 1., a ) * 1.6 - .62, 0., 1. ), worley( p, 6. ) * .55 + worley( p, 12. ) * .3 + worley( p, 20. ) * .15, clamp( pf( p + .5, 2. ) * 1.4 + .5, 0., 1. ), a );
}`;

// --- Karte: eine Kachel Wolken ---
const KARTE = /* glsl */`
varying vec2 vUv; uniform highp sampler3D n3; uniform vec4 wW; uniform vec4 wO; uniform vec3 wL; uniform float wT, wN;
// wW: Bedeckung, Dichte, Schleierwolken, Höhe der Schicht | wO: Versatz x, z, Schleier x, z
#define SCHRITTE 34
float dichte( vec3 p, float h, bool fein ) {
	vec3 q = vec3( p.x + wO.x, p.y * 1.25 + wT * 4., p.z + wO.y );
	float grob = texture( n3, vec3( q.x, wT * .5, q.z ) / 31000. ).b, cov = wW.x * mix( .62 + .76 * grob, 1., clamp( wW.x - .85, 0., 1. ) * 4. );
	if ( cov < .02 ) return 0.;
	float b = texture( n3, q / 7200. ).r, form = smoothstep( 0., .1, h ) * smoothstep( 1., .3, h * mix( 1.25, .8, grob ) );
	float d = clamp( ( b * form - ( 1. - cov ) ) / max( cov, .1 ), 0., 1. );
	if ( fein && d > 0. ) { float e = texture( n3, q / 1350. + .21 ).g * .7 + texture( n3, q / 430. ).g * .3; d = clamp( d - ( 1. - e ) * .5 * ( 1. - d ) * ( .6 + .4 * h ), 0., 1. ); }
	return d;
}
float weg( float y, float h ) { const float R = 6371000.; return ( 2. * R * h + h * h ) / ( R * y + sqrt( R * R * y * y + 2. * R * h + h * h ) ); }
void main() {
	vec2 p = ( vUv - .5 ) / .49; float r = length( p ), e = pow( max( 1. - r, .0008 ), 1. / .65 ) * 1.5708; vec3 d = vec3( p / max( r, 1e-4 ) * cos( e ), sin( e ) ).xzy;
	const float h0 = 1050.; float h1 = h0 + wW.w, t0 = weg( d.y, h0 ), t1 = weg( d.y, h1 ), len = min( t1 - t0, 9000. ), ds = len / float( SCHRITTE );
	vec3 jh = fract( vec3( gl_FragCoord.xyx + wN * 7.31 ) * vec3( .1031, .1030, .0973 ) ); jh += dot( jh, jh.yzx + 33.33 ); float j = .2 + .6 * fract( ( jh.x + jh.y ) * jh.z ), T = 1., S = 0., A = 0., tm = 0., tw = 0.;
	for ( int i = 0; i < SCHRITTE; i ++ ) {
		float t = t0 + ( float( i ) + j ) * ds; vec3 q = d * t; float hh = ( q.y + t * t * ( 1. - d.y * d.y ) / 12742000. ), h = clamp( ( hh - h0 ) / wW.w, 0., 1. ); q.y = hh;
		float n = dichte( q, h, true );
		if ( n > .004 ) {
			float s = 0.; vec3 l = q + wL * 70.; s += dichte( l, clamp( ( l.y - h0 ) / wW.w, 0., 1. ), true ) * 110.; l = q + wL * 210.; s += dichte( l, clamp( ( l.y - h0 ) / wW.w, 0., 1. ), false ) * 190.; l = q + wL * 520.; s += dichte( l, clamp( ( l.y - h0 ) / wW.w, 0., 1. ), false ) * 380.;
			float k = wW.y * .012, o = exp( - n * ds * k ), g = T * ( 1. - o ), sl = exp( - s * k * .62 ) * .78 + exp( - s * k * .14 ) * .22;
			S += g * sl * ( .55 + .45 * min( n * 4., 1. ) ); A += g * ( .42 + .58 * h ) * mix( 1., .72, min( n * 1.4, 1. ) ); tm += g * t; tw += g; T *= o; if ( T < .02 ) break;
		}
	}
	float al = 1. - T, ferne = tw > 0. ? exp( - tm / tw / 26000. ) : 1.;
	if ( wW.z > .01 ) { // Schleierwolken in 7 km Höhe
		vec2 q = d.xz * weg( d.y, 7000. ) + wO.zw; vec2 v = vec2( q.x * .92 + q.y * .39, q.y * .92 - q.x * .39 ); float a = texture( n3, vec3( v.x / 46000., .37, v.y / 15000. ) ).a, b = texture( n3, vec3( v.x / 15000. + a * .22, .71, v.y / 3600. ) ).a, m = texture( n3, vec3( q / 60000., .13 ) ).b;
		float c = smoothstep( .44, .95, a * .55 + b * .5 + ( m - .5 ) * .55 ) * wW.z * smoothstep( .02, .16, d.y ); S += T * c * .62; A += T * c * .3; float al2 = al + T * c * .5; ferne = al2 > 0. ? ( ferne * al + ( al2 - al ) ) / al2 : 1.; al = al2;
	}
	gl_FragColor = clamp( vec4( S, A, al, ferne ) + ( j - .5 ) / 255., 0., 1. );
}`;

// --- Kuppel ---
const KUPPEL_V = 'varying vec3 vD; void main() { gl_Position = vec4( position.xy, 1., 1. );\n#ifdef USE_REVERSED_DEPTH_BUFFER\ngl_Position.z = 0.;\n#endif\nmat4 p = inverse( projectionMatrix ); vec4 a = p * vec4( position.xy, 1., 1. ); vD = ( vec4( a.xyz / a.w, 0. ) * viewMatrix ).xyz; }';
const KUPPEL_F = HIMMEL + /* glsl */`
varying vec3 vD;
void main() {
	vec3 d = normalize( vD ), rand = weltRand( d ), g = blau( d, rand ); float hoch = smoothstep( - .01, .12, d.y );
	if ( hA.x > .01 && d.y > - .02 ) { // Sterne, Milchstraße
		float c = cos( hDreh ), s = sin( hDreh ); vec3 q = d; q.xy = vec2( c * d.x - s * d.y, s * d.x + c * d.y ); float st = 0.;
		for ( int i = 0; i < 2; i ++ ) { vec3 p = q * ( i == 0 ? 62. : 118. ), n = floor( p ), f = p - n - .5; float h = weltHash( n.xy + n.z * 37.7 ), h2 = fract( h * 71.3 ); if ( h > ( i == 0 ? .974 : .955 ) ) { vec3 o = f - ( vec3( h2, fract( h2 * 13.7 ), fract( h2 * 51.1 ) ) - .5 ) * .55; st += smoothstep( i == 0 ? .11 : .15, .0, length( o ) ) * ( .3 + 1.5 * h2 * h2 * h2 ) * ( i == 0 ? 1. : .4 ) * ( .8 + .2 * sin( welt[ 5 ].w * ( 2. + 4. * h2 ) + h * 90. ) ); } }
		float b = dot( q, normalize( vec3( .45, .35, .82 ) ) ), mw = exp( - b * b * 22. ) * ( .4 + .8 * weltRausch( q.xy * 7. + q.z * 3. ) * weltRausch( q.zy * 17. ) );
		g += ( vec3( .85, .92, 1. ) * st * 2.2 + vec3( .16, .18, .27 ) * mw * .3 ) * hA.x * hoch;
	}
	float cs = dot( d, hSonnenR ); vec3 schein = vec3( 0. );
	if ( cs > 0. ) { float c2 = cs * cs, c4 = c2 * c2, c16 = c4 * c4 * c4 * c4, c64 = c16 * c16 * c16 * c16; schein = hSonne * ( c4 * .03 + c16 * .06 + c64 * .15 + pow( c64, 9. ) * .45 ) * smoothstep( - .06, .05, d.y ); g += schein; }
	float cm = dot( d, hMondR ); if ( hA.z > .01 && cm > .99 ) {
		vec3 x = normalize( cross( hMondR, vec3( 0, 1, 0 ) ) ), y = cross( x, hMondR ); vec2 p = vec2( dot( d, x ), dot( d, y ) ) / .0165; float r = length( p );
		float fl = weltRausch( p * 1.7 + 4. ) * .6 + weltRausch( p * 4.1 + 9. ) * .4, sch = smoothstep( 1.02, .97, r ) * ( .62 + .5 * smoothstep( .35, .65, fl ) ) * smoothstep( 1.15, .55, length( p - vec2( - .5, .22 ) ) * .72 );
		g = mix( g, g * .4 + vec3( 1., .97, .88 ) * sch * 1.5, smoothstep( 1.02, .97, r ) * hA.z * hoch ) + vec3( .5, .6, .85 ) * ( exp( - r * .55 ) * .1 + exp( - r * .16 ) * .03 ) * hA.z * hoch;
	}
	vec3 c = himmel( d, g, rand );
	if ( hA.y > .01 && cs > .9998 ) { float al = wolken( d ).b; c += hSonne * 14. * smoothstep( .99996, .999975, cs ) * pow( 1. - al, 3. ) * hA.y * smoothstep( - .012, .0, d.y ); }
	gl_FragColor = vec4( c, 1. );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;

// --- Spiegelkarte: sechs Seiten, fünf Rauheitsstufen, je Bild ein Stück ---
const SPIEGEL = '#define GROB\n' + HIMMEL + /* glsl */`
varying vec2 vUv; uniform int seite; uniform float rau;
vec3 sicht( vec3 d ) {
	vec3 r = weltRand( d ), c = d.y > 0. ? himmel( d, blau( d, r ), r ) : r; float a = atan( d.x, d.z ), s = mix( .03, .2, hStadt ) + mix( .05, .16, hStadt ) * weltRausch( vec2( a * 5., 3. ) ) + .04 * step( .6, weltRausch( vec2( a * 23., 8. ) ) );
	c = mix( mix( hBoden, r, .3 ) * .8, c, smoothstep( s - .025, s + .025, d.y ) ); return mix( hBoden, c, smoothstep( - .09, - .01, d.y ) );
}
void main() {
	vec2 p = vUv * 2. - 1.; vec3 n = seite == 0 ? vec3( 1., - p.y, - p.x ) : seite == 1 ? vec3( - 1., - p.y, p.x ) : seite == 2 ? vec3( p.x, 1., p.y ) : seite == 3 ? vec3( p.x, - 1., - p.y ) : seite == 4 ? vec3( p.x, - p.y, 1. ) : vec3( - p.x, - p.y, - 1. ); n = normalize( n );
	if ( rau < .01 ) { gl_FragColor = vec4( sicht( n ), 1. ); return; }
	float a2 = pow( rau, 4. ), gw = 0.; vec3 u = abs( n.y ) < .99 ? vec3( 0, 1, 0 ) : vec3( 1, 0, 0 ), t = normalize( cross( u, n ) ), b = cross( n, t ), s = vec3( 0. );
	for ( int i = 0; i < 64; i ++ ) { float x = ( float( i ) + .5 ) / 64., ph = float( i ) * 2.39996, ct2 = ( 1. - x ) / ( 1. + ( a2 - 1. ) * x ), ct = sqrt( ct2 ), sn = sqrt( 1. - ct2 ); vec3 h = ( t * cos( ph ) + b * sin( ph ) ) * sn + n * ct, l = 2. * dot( n, h ) * h - n; float w = dot( n, l ); if ( w > 0. ) { s += sicht( l ) * w; gw += w; } }
	gl_FragColor = vec4( s / gw, 1. );
}`;

export class Wolken {
  constructor(renderer, scene, quality) {
    this.r = renderer; this.scene = scene; const n = this.n = [1024, 1280, 1536][quality], K = this.K = 8;
    const alt = renderer.getRenderTarget(), v = this.vol = new THREE.WebGL3DRenderTarget(64, 64, 64, { depthBuffer: false, generateMipmaps: false }); Object.assign(v.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const m = pass(RAUSCH3, { z: { value: 0 } }); for (let i = 0; i < 64; i++) { m.uniforms.z.value = (i + .5) / 64; blit(renderer, m, v, i); } m.dispose();
    H.hN.value = v.texture; const karte = () => { const t = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false }); t.off = new THREE.Vector2(); return t; }; this.a = karte(); this.b = karte(); this.c = karte();
    this.m = pass(KARTE, { n3: { value: v.texture }, wW: { value: new THREE.Vector4(.4, 1, .4, 1200) }, wO: { value: new THREE.Vector4() }, wL: { value: new THREE.Vector3(0, 1, 0) }, wT: { value: 0 }, wN: { value: 0 } });
    // Reihenfolge der Kacheln: nur solche, die die Scheibe berühren
    this.kacheln = []; const s = n / K; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const x = Math.max(0, Math.max(i - K / 2, K / 2 - i - 1)), y = Math.max(0, Math.max(j - K / 2, K / 2 - j - 1)); if (Math.hypot(x, y) < K / 2) this.kacheln.push([i * s, j * s, s]); }
    this.i = 0; this.off = new THREE.Vector2(3000, -5000); this.cir = new THREE.Vector2(); this.t = 0;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'himmel', uniforms: H, vertexShader: KUPPEL_V, fragmentShader: KUPPEL_F, depthWrite: false, depthFunc: THREE.LessEqualDepth })); Object.assign(this.mesh, { frustumCulled: false, renderOrder: 5000, name: 'himmel' }); this.mesh.raycast = () => {}; this.mesh.matrixAutoUpdate = false; scene.add(this.mesh);
    // Spiegelkarte: Aufbau wie PMREMGenerator (Würfel, Stufen 128..8)
    const wuerfel = () => { const c = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, depthBuffer: false, colorSpace: THREE.LinearSRGBColorSpace }); for (let l = 0; l < 5; l++) c.texture.mipmaps.push({ width: 128 >> l, height: 128 >> l }); c.texture.isPMREMTexture = true; c.texture.name = 'spiegelkarte'; return c; };
    this.e0 = wuerfel(); this.e1 = wuerfel(); this.fest = {}; for (const k in H) { const x = H[k].value; if (k !== 'hS' && k !== 'hOff' && (x?.isColor || x?.isVector3 || x?.isVector4)) this.fest[k] = { value: x.clone() }; } this.fest.welt = { value: W.slice() }; // Licht für alle 30 Stücke aus demselben Augenblick und ohne Blitz
    this.em = pass(SPIEGEL, { ...H, ...this.fest, seite: { value: 0 }, rau: { value: 0 } }); this.ei = 0; this.pause = 0; renderer.setRenderTarget(alt);
  }
  /** Wetter und Licht für die nächste Karte */
  set(cov, dens, cirrus, dicke, light) { this.p = [cov, dens, cirrus, dicke]; this.light = light; }
  _start() { const u = this.m.uniforms; u.wW.value.set(...this.p); u.wO.value.set(this.off.x, this.off.y, this.cir.x, this.cir.y); u.wL.value.copy(this.light); u.wT.value = this.t; u.wN.value = (u.wN.value + 1) % 16; this.c.off.copy(this.off); }
  _kachel(i) { const [x, y, s] = this.kacheln[i], c = this.c; c.scissorTest = true; c.scissor.set(x, y, s, s); blit(this.r, this.m, c); }
  _tausch() { const c = this.a; this.a = this.b; this.b = this.c; this.c = c; this.i = 0; }
  /** alles sofort neu (nach Zeitsprung) */
  sofort() { const alt = this.r.getRenderTarget(); this._start(); this.c.scissorTest = false; blit(this.r, this.m, this.c); this._tausch(); this.a.off.copy(this.b.off); this.gleich = true; this._start(); this._uniforms(); this.spiegelSofort(); this.r.setRenderTarget(alt); }
  _uniforms() { const u = H, a = this.gleich ? this.b : this.a; u.hW0.value = a.texture; u.hW1.value = this.b.texture; u.hS.value.set(this.off.x - a.off.x, this.off.y - a.off.y, this.off.x - this.b.off.x, this.off.y - this.b.off.y); u.hOff.value.copy(this.off); u.hMix.value = Math.min(1, this.i / this.kacheln.length); }
  spiegelSofort() { this.ei = 0; while (!this._spiegel()); }
  _spiegel() { if (!this.ei) { for (const k in this.fest) if (k === 'welt') this.fest.welt.value.set(W); else this.fest[k].value.copy(H[k].value); this.fest.hA.value.w = 0; } const l = this.ei / 6 | 0, t = this.e1, w = 128 >> l; this.em.uniforms.seite.value = this.ei % 6; this.em.uniforms.rau.value = 1 - Math.sqrt(1 - l / 4); t.viewport.set(0, 0, w, w); t.scissor.set(0, 0, w, w); blit(this.r, this.em, t, this.ei % 6, l); if (++this.ei < 30) return false; this.ei = 0; this.e1 = this.e0; this.e0 = t; this.scene.environment = t.texture; return true; }
  update(dt, windX, windZ) {
    this.off.x += windX * dt; this.off.y += windZ * dt; this.cir.x += (windX * .8 + 6) * dt; this.cir.y += windZ * .8 * dt; this.t += dt; if (!this.bereit) { this.bereit = true; this.sofort(); }
    const alt = this.r.getRenderTarget(); if (this.i === 0) this._start(); this._kachel(this.i++); if (this.i >= this.kacheln.length) { this._tausch(); this.gleich = false; }
    this._uniforms(); if (this.pause > 0) this.pause -= dt; else if (this._spiegel()) this.pause = 2.5; this.r.setRenderTarget(alt);
  }
}

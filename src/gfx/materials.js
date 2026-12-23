// Gemeinsame Materialien. mat('asphalt'), mat('plaster', {color:'#e8d9b0'}). Gleiche Angaben = gleiches Objekt (nie verändern, sonst .clone()).
//
// Untexturierte Kästen bekommen ihr Muster (Ziegel, Putz, Quader, Bretter, Dachziegel, Pflaster …) im Shader: eine kleine Texturliste (auf der Karte erzeugt),
// auf Wände waagerecht/senkrecht, auf Dächer in Gefällerichtung, auf Böden von oben gelegt, in echten Metern. Es braucht keine UVs.
// Ein einziges Shader-Programm für alle gemusterten Materialien, eine Texturabfrage plus eine für grobe Flecken.
//
// Angaben: color, roughness, metalness, side, opacity, transparent, vertexColors, emissive, emissiveIntensity, flatShading … (wie MeshStandardMaterial), dazu
//   glow      Leuchtstärke bei 'glow'            scale     Muster größer/kleiner (1 = echte Größe)     strength  Relief (1 = normal, 0 = glatt)
//   pattern   Muster eines anderen Materials, z. B. mat('white', {pattern:'wood'}) = weiß gestrichene Bretter
//   joint     Fugenfarbe                         turn      true = Muster um 90° gedreht (Bretter waagerecht)
//   local     true = Muster klebt am Objekt (bewegte Dinge), false = an der Welt (Voreinstellung je Material: Bau = Welt; Holz, Stoff, Metall = Objekt)
//   lit       0..1: Anteil der 2 x 3 m großen Felder, die nachts warm leuchten (Fenster aus 'darkglass')
//   dry       true = wird nie nass oder verschneit (Innenräume)
// Nässe, Schnee, Nebel und Nacht kommen für alle Materialien zentral aus gfx/welt.js.
import * as THREE from 'three';
import { U, W, GLSL_WELT, pass, blit } from './welt.js';
const cache = new Map();
//        Farbe, Rauheit, Metall
const BASE = { asphalt: ['#5b5d5f', .95], cobble: ['#8b857b', .88], paving: ['#a8a196', .9], plaster: ['#e6dcc6', .93], brick: ['#985844', .92], sandstone: ['#cdb68f', .92], concrete: ['#b3b1ab', .92], rooftile: ['#9d5742', .85], slate: ['#4b5157', .68], copper: ['#6fa08c', .62, .15], wood: ['#8a6440', .85], darkwood: ['#4e3826', .85], metal: ['#9aa1a6', .4, .85], paint: ['#c8342b', .35, .1], rust: ['#7c4a30', .9, .3], glass: ['#9fc3d1', .06, .1], darkglass: ['#26343c', .1, .2], grass: ['#5d8a3c', 1], dirt: ['#7a6248', 1], sand: ['#d6c391', 1], water: ['#3f6f73', .1], gold: ['#d9ae4a', .3, 1], bronze: ['#6d5836', .45, .9], fabric: ['#b7423a', .95], rubber: ['#1d1e20', .9], skin: ['#e0ac86', .7], leaf: ['#4d7a35', .95], bark: ['#5c4836', 1], white: ['#f2f2ee', .7], black: ['#17181a', .7], stone: ['#a39c8f', .95], gravel: ['#96907f', 1], glow: ['#ffe2a6', .6] };

// --- Muster: Name -> [Ebene, Meter je Kachel u, v, Relief, Helligkeitsspiel, Fugenfarbe, Fugenanteil, ab welcher Neigung (n.y) von oben gelegt, Flecken, Glanzspiel, am Objekt?, Fließen] ---
const E = ['rauh', 'putz', 'ziegel', 'quader', 'bruchstein', 'biber', 'schiefer', 'kopfstein', 'platten', 'asphalt', 'beton', 'bretter', 'maser', 'blech', 'gewebe', 'kies', 'halme', 'wellen', 'borke'];
const M = {
  asphalt: ['asphalt', 2, 2, .5, 1, '#3c3d3f', .5, .5, .3, .3, 0], cobble: ['kopfstein', 1.7, 1.7, 1.3, 1, '#5d564b', .85, .5, .3, .35, 0], paving: ['platten', 2.4, 2.4, .7, 1, '#6b655a', .7, .5, .28, .25, 0],
  plaster: ['putz', 2.6, 2.6, .45, 1, '#8d8473', .0, .8, .26, .1, 0], brick: ['ziegel', 2, 2, .9, 1, '#b5a893', .85, .8, .3, .1, 0], sandstone: ['quader', 2.4, 2.4, .7, 1, '#9a8763', .7, .8, .3, .1, 0],
  concrete: ['beton', 3, 3, .4, 1, '#77756f', .4, .7, .3, .15, 0], rooftile: ['biber', 1.44, 1.12, 1.25, 1, '#4a2a20', .5, .985, .42, .15, 0], slate: ['schiefer', 1.6, 1.4, .8, 1, '#23272b', .5, .985, .34, .35, 0],
  copper: ['blech', 2.2, 3, .3, 1, '#4d4636', .55, .985, .42, .2, 0], wood: ['bretter', 1.6, 2.4, .8, 1, '#2b1e13', .6, .8, .26, .12, 1], darkwood: ['maser', 1.1, 2.2, .8, 1, '#20160e', .4, .8, .24, .12, 1],
  metal: ['blech', 1.6, 2.4, .2, .6, '#6b6d6e', .2, .8, .14, .3, 1], rust: ['rauh', 1.4, 1.4, .7, 1, '#46291b', .8, .8, .5, .25, 1], bronze: ['blech', 1, 1.4, .3, .8, '#4a5a48', .5, .8, .2, .3, 1],
  grass: ['halme', 1.6, 1.6, .8, 1, '#3f5a28', .5, .4, .45, 0, 0], dirt: ['kies', 2.6, 2.6, .5, .7, '#5f4c38', .4, .4, .45, .1, 0], sand: ['rauh', 1.8, 1.8, .5, .6, '#c0ab78', .3, .4, .22, 0, 0], gravel: ['kies', 1.3, 1.3, 1.2, 1, '#6a6455', .7, .4, .24, .1, 0],
  water: ['wellen', 3.5, 3.5, .5, 0, '#3f6f73', 0, .5, 0, 0, 0, .06], fabric: ['gewebe', .24, .24, .5, .7, '#000000', 0, .8, .1, 0, 1], leaf: ['halme', .9, .9, 1.1, 1.1, '#2f4d22', .6, .6, .5, 0, 0], bark: ['borke', 1.2, 1.8, 1.6, 1, '#352a20', .7, .8, .3, 0, 1],
  stone: ['bruchstein', 2.4, 2.4, 1.1, 1, '#857c6c', .8, .8, .34, .12, 0], white: ['putz', 1.6, 1.6, .16, .4, '#b8b4aa', 0, .8, .1, .1, 1], black: ['putz', 1.6, 1.6, .16, .5, '#17181a', 0, .8, .2, .15, 1],
};

const VERT_PARS = /* glsl */`
uniform vec4 wC; varying vec3 vWP; varying vec3 vWN;
`, VERT_MAIN = /* glsl */`
{
	vec3 wp = transformed, wn = objectNormal;
	#ifdef USE_BATCHING
		mat3 wb = mat3( batchingMatrix ); vec3 wbs = vec3( length( wb[ 0 ] ), length( wb[ 1 ] ), length( wb[ 2 ] ) );
	#elif defined( USE_INSTANCING )
		mat3 wb = mat3( instanceMatrix ); vec3 wbs = vec3( length( wb[ 0 ] ), length( wb[ 1 ] ), length( wb[ 2 ] ) );
	#else
		vec3 wbs = vec3( 1. );
	#endif
	if ( wC.x > .5 ) { mat3 m = mat3( modelMatrix ); vec3 s = wbs * vec3( length( m[ 0 ] ), length( m[ 1 ] ), length( m[ 2 ] ) ); vWP = wp * s; vWN = wn / s; }
	else {
		vec4 q = vec4( wp, 1. ); wn /= wbs;
		#ifdef USE_BATCHING
			q = batchingMatrix * q; wn = wb * ( wn / wbs );
		#elif defined( USE_INSTANCING )
			q = instanceMatrix * q; wn = wb * ( wn / wbs );
		#endif
		vWP = ( modelMatrix * q ).xyz; mat3 m = mat3( modelMatrix ); vWN = m * ( wn / vec3( dot( m[ 0 ], m[ 0 ] ), dot( m[ 1 ], m[ 1 ] ), dot( m[ 2 ], m[ 2 ] ) ) );
	}
}
`, FRAG_PARS = GLSL_WELT + /* glsl */`
uniform vec4 wA, wB, wC; uniform vec4 wJ; uniform highp sampler2DArray wDetail; uniform float wAn;
#ifdef WELT_LIT
	uniform float wLit;
#endif
varying vec3 vWP; varying vec3 vWN;
vec4 wTex = vec4( .5, .5, .5, 1. ); vec2 wDx, wDy;
`, FRAG_COLOR = /* glsl */`
if ( wAn > .5 ) {
	vec3 n = normalize( vWN ), px = dFdx( vWP ), py = dFdy( vWP ); vec2 uv;
	if ( abs( n.y ) > wB.z ) { uv = vWP.xz; wDx = px.xz; wDy = py.xz; }
	else { // Wand oder Dach: u waagerecht (Richtung auf 45° gerundet: höchstens 8 % gestaucht, runde Türme bekommen nur acht Nähte), v in Fallrichtung
		float a = floor( atan( n.x, n.z ) * 1.27324 + .5 ) / 1.27324; vec2 t = vec2( cos( a ), - sin( a ) ); float s = 1. / max( length( n.xz ), .2 );
		uv = vec2( dot( vWP.xz, t ), vWP.y * s ); wDx = vec2( dot( px.xz, t ), px.y * s ); wDy = vec2( dot( py.xz, t ), py.y * s );
	}
	if ( wC.y > .5 ) { uv = uv.yx; wDx = wDx.yx; wDy = wDy.yx; }
	vec2 k = wA.yz; wTex = textureGrad( wDetail, vec3( uv * k + wC.z * welt[ 5 ].w, wA.x ), wDx * k, wDy * k );
	if ( wC.z > 0. ) wTex = ( wTex + textureGrad( wDetail, vec3( uv.yx * k * .7 - wC.z * .8 * welt[ 5 ].w, wA.x ), wDx.yx * k, wDy.yx * k ) ) * .5;
	const mat3x2 F = mat3x2( .083, 0., .011, .008, 0., .083 ); vec4 g = textureGrad( wDetail, vec3( F * vWP + .37, 0. ), F * px, F * py ); // grobe Flecken: stetig über alle Kanten, an Wänden zu Laufspuren gestreckt
	vec3 c = mix( diffuseColor.rgb, wJ.rgb * mix( vec3( 1. ), diffuseColor.rgb / max( max( diffuse.r, max( diffuse.g, diffuse.b ) ), .02 ), .35 ), ( 1. - wTex.a ) * wJ.a );
	c *= mix( 1., wTex.r * 2., wB.y ); float f = ( g.r - .5 ) * 2. * wB.w; c *= 1. + f; c *= 1. + ( g.a - .5 ) * wB.w * vec3( .32, .02, - .3 );
	diffuseColor.rgb = c;
}
`, FRAG_ROUGH = /* glsl */`
roughnessFactor = clamp( roughnessFactor + ( .5 - wTex.r ) * wC.w * 2., .04, 1. );
`, FRAG_NORMAL = /* glsl */`
if ( wAn > .5 && wA.w > 0. ) {
	vec3 q0 = dFdx( - vViewPosition ), q1 = dFdy( - vViewPosition ), a = cross( q1, normal ), b = cross( normal, q0 ); vec3 T = a * wDx.x + b * wDy.x, B = a * wDx.y + b * wDy.y;
	float det = max( dot( T, T ), dot( B, B ) ); if ( det > 0. ) { vec2 s = ( wTex.gb - .5 ) * 2. * wA.w * faceDirection; normal = normalize( normal - ( T * s.x + B * s.y ) * inversesqrt( det ) ); }
}
`, FRAG_LIT = /* glsl */`
#ifdef WELT_LIT
if ( welt[ 7 ].x > .02 ) {
	vec3 z = floor( vWP / vec3( 2.1, 3., 2.1 ) + .13 ); float h = weltHash( z.xz + z.y * 17.3 ), an = step( h, wLit ) * smoothstep( .1 + .5 * fract( h * 91.7 ), .35 + .5 * fract( h * 91.7 ), welt[ 7 ].x );
	totalEmissiveRadiance += mix( vec3( 1., .47, .15 ), vec3( 1., .62, .3 ), fract( h * 37.1 ) ) * an * ( .4 + .45 * fract( h * 53.3 ) ) * ( .75 + .5 * wTex.r );
}
#endif
`;

const C1 = new THREE.Color(), V4 = () => new THREE.Vector4(0, 0, 0, 0); // w = 1 (Vorgabe) zeichnete ein Rautenmuster auf beleuchtetes Glas
/** Standardmaterial mit Muster. clone() behält das Muster. */
export class WeltMaterial extends THREE.MeshStandardMaterial {
  constructor(p) { super(); this.wA = V4(); this.wB = V4(); this.wC = V4(); this.wJ = V4(); this.wLit = 0; if (p) this.setValues(p); }
  copy(s) { super.copy(s); if (s.wA) { this.wA.copy(s.wA); this.wB.copy(s.wB); this.wC.copy(s.wC); this.wJ.copy(s.wJ); this.wLit = s.wLit; } return this; }
  /** Muster setzen, siehe M */
  pattern(m, o = {}) {
    const s = o.scale ?? 1; this.wA.set(E.indexOf(m[0]), 1 / (m[1] * s), 1 / (m[2] * s), m[3] * (o.strength ?? 1)); this.wB.set(0, m[4], m[7], m[8]);
    this.wC.set((o.local ?? !!m[10]) ? 1 : 0, o.turn ? 1 : 0, m[11] ?? 0, m[9]); C1.set(o.joint ?? m[5]); this.wJ.set(C1.r, C1.g, C1.b, o.joint ? Math.max(.7, m[6]) : m[6]); return this;
  }
  onBeforeCompile(sh) {
    Object.assign(sh.uniforms, { wA: { value: this.wA }, wB: { value: this.wB }, wC: { value: this.wC }, wJ: { value: this.wJ }, wDetail: U.detail, wAn: U.detailAn, wLit: { value: this.wLit }, welt: { value: W } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + VERT_PARS).replace('#include <project_vertex>', VERT_MAIN + '#include <project_vertex>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + FRAG_PARS).replace('#include <color_fragment>', '#include <color_fragment>' + FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + FRAG_ROUGH).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + FRAG_NORMAL).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + FRAG_LIT);
  }
  customProgramCacheKey() { return 'welt'; }
}

const OWN = new Set(['glow', 'scale', 'strength', 'pattern', 'joint', 'turn', 'local', 'lit', 'dry', 'color']);
/** Geteiltes Material nach Name; unbekannte Namen werden weiß. */
export function mat(name, o = {}) {
  const k = name + JSON.stringify(o); if (cache.has(k)) return cache.get(k);
  const [c, r, m = 0] = BASE[name] ?? BASE.white, muster = M[o.pattern ?? name], lit = o.lit > 0;
  const x = muster || lit ? new WeltMaterial() : new THREE.MeshStandardMaterial();
  x.color.set(o.color ?? c); x.roughness = r; x.metalness = m; x.name = name;
  if (muster) x.pattern(muster, o); else if (lit) x.wA.set(0, 1, 1, 0);
  if (lit) { x.defines = { ...x.defines, WELT_LIT: '' }; x.wLit = o.lit; }
  if (o.dry) x.defines = { ...x.defines, TROCKEN: '' };
  if (name === 'glass') { x.transparent = true; x.opacity = .42; x.depthWrite = false; }
  if (name === 'glow') { x.emissive.set(o.color ?? c); x.emissiveIntensity = o.glow ?? 1; }
  for (const p in o) if (!OWN.has(p) && p in x) { if (x[p]?.isColor) x[p].set(o[p]); else x[p] = o[p]; }
  cache.set(k, x); return x;
}

// --- Texturliste, einmal auf der Karte gerechnet -------------------------------------------------------------------------------------------
// Ausgabe R Helligkeit/2, GB Gefälle, A 1 = Stein, 0 = Fuge/Zweitfarbe
const MUSTER = /* glsl */`
varying vec2 vUv; uniform int k;
float h1( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * .1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float vn( vec2 p, vec2 per ) { vec2 i = floor( p ), f = p - i; f = f * f * f * ( f * ( f * 6. - 15. ) + 10. ); vec2 a = mod( i, per ), b = mod( i + 1., per ); return mix( mix( h1( a ), h1( vec2( b.x, a.y ) ), f.x ), mix( h1( vec2( a.x, b.y ) ), h1( b ), f.x ), f.y ); }
float fb( vec2 uv, vec2 n, int o ) { float s = 0., a = .5, t = 0.; for ( int i = 0; i < o; i ++ ) { s += a * vn( uv * n + 0., n ); t += a; n *= 2.; a *= .5; uv += .0; } return s / t; }
vec4 vo( vec2 uv, vec2 n, float j ) { vec2 p = uv * n, i = floor( p ), f = p - i; float a = 9., b = 9.; vec2 id = vec2( 0. ), m = vec2( 0. ); for ( int y = - 2; y <= 2; y ++ ) for ( int x = - 2; x <= 2; x ++ ) { vec2 g = vec2( x, y ), c = mod( i + g, n ), o = g + .5 + ( vec2( h1( c + 3.1 ), h1( c + 71.7 ) ) - .5 ) * j - f; float d = dot( o, o ); if ( d < a ) { b = a; a = d; id = c; m = o; } else if ( d < b ) b = d; } return vec4( sqrt( a ), sqrt( b ), h1( id + 11.3 ), h1( id + 47.9 ) ); }
/** Reihenverband: n Steine u, v; w Größe eines Steins in m; g Fuge in m -> Abstand zur Fuge (m), Nummer, Lage im Stein */
vec4 reihe( vec2 uv, vec2 n, vec2 w, float versatz, float zufall ) { float r = floor( uv.y * n.y ), o = versatz * mod( r, 2. ) + zufall * floor( h1( vec2( r, 5. ) ) * 4. ) * .25; vec2 p = vec2( uv.x * n.x + o, uv.y * n.y ), i = vec2( mod( floor( p.x ), n.x ), r ), f = fract( p ); vec2 e = min( f, 1. - f ) * w; return vec4( min( e.x, e.y ), h1( i + 9.7 ), f ); }
vec4 muster( vec2 uv ) { // -> Höhe, Helligkeit, Maske
	float fein = h1( floor( uv * 512. ) + 5.5 ), g = fb( uv, vec2( 48. ), 3 ), m = fb( uv + .13, vec2( 4. ), 5 );
	if ( k == 0 ) return vec4( fb( uv, vec2( 12. ), 5 ), clamp( .5 + ( fb( uv, vec2( 3. ), 5 ) - .5 ) * 1.25, 0., 1. ) * 2., clamp( .5 + ( fb( uv + .5, vec2( 2. ), 5 ) - .5 ) * 1.3, 0., 1. ), 0. );
	if ( k == 1 ) return vec4( g * .55 + fein * .12 + fb( uv, vec2( 9. ), 3 ) * .5, .93 + .1 * m + .07 * ( g - .5 ), 1., 0. );
	if ( k == 2 ) { vec4 r = reihe( uv, vec2( 8., 26. ), vec2( .25, .077 ), .5, 0. ); float d = r.x + ( g - .5 ) * .005, a = smoothstep( .003, .0075, d ); return vec4( a * ( .75 + .2 * r.y + .25 * g ) + fein * .06, mix( 1.02 + .1 * ( g - .5 ), .76 + .44 * r.y + .2 * ( g - .5 ) - .25 * step( .93, r.y ), a ), a, 0. ); }
	if ( k == 3 ) { vec4 r = reihe( uv, vec2( 4., 8. ), vec2( .6, .3 ), .5, 1. ); float d = r.x + ( g - .5 ) * .006, a = smoothstep( .003, .009, d ), s = fb( uv + vec2( 0., r.y ), vec2( 3., 26. ), 3 ); return vec4( a * ( .8 + .15 * r.y ) + g * .3 + s * .12, .86 + .2 * r.y + .14 * ( s - .5 ) + .12 * ( m - .5 ), a, 0. ); }
	if ( k == 4 ) { vec2 q = uv + ( vec2( vn( uv * 9., vec2( 9. ) ), vn( uv * 9. + 3., vec2( 9. ) ) ) - .5 ) * .03; vec4 v = vo( q, vec2( 7., 10. ), .85 ); float d = v.y - v.x, a = smoothstep( .05, .17, d ); return vec4( a * ( .7 + .35 * v.z ) + g * .35, mix( 1., .72 + .46 * v.z + .22 * ( g - .5 ), a ), a, 0. ); }
	if ( k == 5 || k == 6 ) { // Biberschwanz, Schiefer: untere Kante liegt oben auf
		vec2 n = k == 5 ? vec2( 8., 8. ) : vec2( 8., 10. ), p = uv * n; float r = floor( p.y ), o = .5 * mod( r, 2. ), x = p.x + o, fx = fract( x ), y = fract( p.y ), b = k == 5 ? .34 * ( 1. - sqrt( max( 1. - pow( 2. * fx - 1., 2. ), 0. ) ) ) : .03 + .05 * h1( vec2( mod( floor( x ), n.x ), r + 2. ) ), id, hh, l;
		if ( y > b ) { id = h1( vec2( mod( floor( x ), n.x ), r ) ); hh = 1. - .75 * ( y - b ); l = 1.; float e = min( fx, 1. - fx ); l *= .72 + .28 * smoothstep( 0., .05, e ); hh -= .4 * ( 1. - smoothstep( 0., .05, e ) ); }
		else { r -= 1.; o = .5 * mod( r + 2., 2. ); x = p.x + o; id = h1( vec2( mod( floor( x ), n.x ), mod( r, n.y ) ) ); hh = .22; l = .52 + .5 * ( b - y ); }
		return vec4( hh * .75 + g * .1, l * ( .78 + .42 * id + .16 * ( g - .5 ) ), smoothstep( .5, .85, l ), 0. ); }
	if ( k == 7 ) { vec2 q = uv; vec4 v = vo( q, vec2( 13., 15. ), .42 ); float d = v.y - v.x, a = smoothstep( .06, .24, d ); return vec4( a * ( .75 + .3 * v.z ) + .35 * smoothstep( 0., .8, d ) + g * .12, mix( .9, .74 + .5 * v.z + .16 * ( g - .5 ), a ), a, 0. ); }
	if ( k == 8 ) { vec4 r = reihe( uv, vec2( 6., 8. ), vec2( .4, .3 ), .5, 0. ); float a = smoothstep( .002, .008, r.x + ( g - .5 ) * .003 ); return vec4( a * ( .85 + .12 * r.y ) + g * .14, .86 + .24 * r.y + .1 * ( g - .5 ) + .1 * ( m - .5 ), a, 0. ); }
	if ( k == 9 ) { vec4 v = vo( uv, vec2( 90. ), .9 ); float a = smoothstep( .1, .4, v.y - v.x ); return vec4( a * ( .4 + .6 * v.z ), .82 + .4 * v.z * a + .1 * ( m - .5 ), .45 + .55 * a, 0. ); }
	if ( k == 10 ) { vec4 v = vo( uv, vec2( 26. ), 1. ); float p = smoothstep( .1, .16, v.x + v.z * .16 ); return vec4( p * .5 + g * .3, .9 + .16 * m + .06 * ( g - .5 ) - .12 * ( 1. - p ), .6 + .4 * m, 0. ); }
	if ( k == 11 ) { float n = 9., b = floor( uv.x * n ), f = fract( uv.x * n ), e = min( f, 1. - f ), id = h1( vec2( b, 3. ) ), s = fb( uv + vec2( 0., id ), vec2( 72., 3. ), 3 ), a = smoothstep( .015, .06, e ); return vec4( a * ( .8 + .15 * id ) + s * .3, mix( .45, .74 + .34 * id + .4 * ( s - .5 ), a ), a, 0. ); }
	if ( k == 12 ) { float s = fb( uv + vec2( .03 * sin( uv.y * 6.2832 ), 0. ), vec2( 56., 3. ), 4 ), q = fb( uv, vec2( 14., 1. ), 3 ); return vec4( s * .8, .72 + .38 * s + .2 * q, smoothstep( .28, .5, s ), 0. ); }
	if ( k == 13 ) { float s = fb( uv, vec2( 40., 2. ), 4 ), q = fb( uv, vec2( 6., 2. ), 5 ); return vec4( s * .4 + g * .1, .82 + .3 * q + .1 * ( s - .5 ), smoothstep( .3, .56, q * .7 + s * .3 ), 0. ); }
	if ( k == 14 ) { vec2 p = uv * 32.; float c = mod( floor( p.x ) + floor( p.y ), 2. ); vec2 f = fract( p ); float a = c > .5 ? sin( f.x * 3.1416 ) : sin( f.y * 3.1416 ); return vec4( a, .84 + .18 * a + .06 * fein, 1., 0. ); }
	if ( k == 15 ) { vec4 v = vo( uv, vec2( 30. ), .95 ); float a = smoothstep( .04, .3, v.y - v.x ); return vec4( a * ( .5 + .5 * v.z ) * ( 1. - .5 * v.x ), mix( .8, .74 + .5 * v.z, a ), a, 0. ); }
	if ( k == 16 ) { float s = fb( uv + .04 * vec2( vn( uv * 14., vec2( 14. ) ) ), vec2( 90., 26. ), 3 ), q = fb( uv, vec2( 26. ), 3 ); return vec4( s * .7 + q * .4, .62 + .5 * s + .34 * q, smoothstep( .3, .6, q * .5 + s * .5 ), 0. ); }
	if ( k == 17 ) { return vec4( fb( uv, vec2( 5. ), 4 ) * 1.5, 1., 1., 0. ); }
	float s = 1. - abs( fb( uv, vec2( 18., 5. ), 4 ) * 2. - 1.), q = fb( uv, vec2( 9., 3. ), 3 ); return vec4( s, .66 + .4 * s + .2 * q, smoothstep( .35, .75, s ), 0. );
}
void main() { gl_FragColor = muster( vUv ); }`;
const GEFAELLE = /* glsl */`
varying vec2 vUv; uniform sampler2D t; uniform float px, st;
float H( float x, float y ) { return texture2D( t, vUv + vec2( x, y ) * px ).r; }
void main() { vec4 c = texture2D( t, vUv ); vec2 s = vec2( H( 1., 0. ) - H( - 1., 0. ), H( 0., 1. ) - H( 0., - 1. ) ) * st; gl_FragColor = vec4( clamp( c.g * .5, 0., 1. ), clamp( s * .5 + .5, 0., 1. ), clamp( c.b, 0., 1. ) ); }`;
/** Texturliste rechnen (einmal, ruft das Himmelssystem beim Start). */
export function bakeDetail(renderer, size = 512) {
  const o = { type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: Math.min(6, renderer.capabilities.getMaxAnisotropy()) };
  const rt = new THREE.WebGLArrayRenderTarget(size, size, E.length, o), a = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const m1 = pass(MUSTER, { k: { value: 0 } }), m2 = pass(GEFAELLE, { t: { value: a.texture }, px: { value: 1 / size }, st: { value: size / 512 * 1.1 } }), old = renderer.getRenderTarget(); rt.texture.name = 'muster'; rt.texture.mipmapsAutoUpdate = false;
  for (let i = 0; i < E.length; i++) { m1.uniforms.k.value = i; blit(renderer, m1, a); if (i === E.length - 1) rt.texture.mipmapsAutoUpdate = true; blit(renderer, m2, rt, i); }
  renderer.setRenderTarget(old); m1.dispose(); m2.dispose(); a.dispose(); U.detail.value = rt.texture; U.detailAn.value = 1; return rt.texture;
}

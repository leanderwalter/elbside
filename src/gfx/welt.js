// Gemeinsame Atmosphäre für ALLE Materialien: Nebel, Nässe, Schnee, Schattenkaskade, Wolkenschatten, Tonwertkurve.
// Ändert die Shader-Bausteine von three.js einmal beim Laden (vor dem ersten Kompilieren). Eigene ShaderMaterials bekommen den Nebel
// über die üblichen Bausteine <fog_pars_vertex>, <fog_vertex>, <fog_pars_fragment>, <fog_fragment> (Material: fog: true, uniforms: UniformsLib.fog dazumischen).
import * as THREE from 'three';
const C = THREE.ShaderChunk;

/** Feld aus vec4, von allen Programmen geteilt (gleiche Referenz, deshalb Float32Array).
 *  0 Lichtrichtung.xyz, an | 1 Horizontfarbe, Dunstdichte | 2 Gegenlichtfarbe, Bündelung | 3 Bodennebelfarbe, Dichte
 *  4 Bodennebel: Höhe, Abfall, Winter (so viel Schnee liegt schon, 0 im Sommer), Lichtstärke | 5 Nässe, Schnee, Regen, Zeit | 6 Wolkenschatten: Stärke, x, z, Bedeckung | 7 Nacht, Blitz, Wind x, Wind z */
export const W = new Float32Array(32);
/** Räume und Dächer (füllt gfx/innen.js): 0 Anzahl, Kamera im Raum 0..1, Punktgröße (gfx/post.js), Fassung | je Kasten zwei vec4: Mitte x, z, cos, sin | halbe Länge (negativ: offenes Dach, weiche Kante), halbe Breite (0: Kreis), Boden, Decke */
export const I = new Float32Array(4 + 8 * 8);
/** Einzelwerte für eigene Shader anderer Systeme: material.uniforms.uZeit = U.time usw. (gleiche Objekte teilen, nicht kopieren) */
export const U = {
  time: { value: 0 }, night: { value: 0 }, wet: { value: 0 }, snow: { value: 0 }, winter: { value: 0 }, rain: { value: 0 }, wind: { value: new THREE.Vector2(1, 0) },
  sunDir: { value: new THREE.Vector3(.4, .8, .3).normalize() }, lightDir: { value: new THREE.Vector3(.4, .8, .3).normalize() }, sunColor: { value: new THREE.Color(1, 1, 1) },
  skyColor: { value: new THREE.Color(.3, .5, .8) }, horizonColor: { value: new THREE.Color(.7, .8, .9) }, welt: { value: W }, detail: { value: null }, detailAn: { value: 0 },
};

export const GLSL_WELT = /* glsl */`
#ifndef WELT
#define WELT
uniform vec4 welt[ 8 ]; uniform vec4 weltI[ 17 ];
float weltHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * .1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float weltRausch( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3. - 2. * f ); return mix( mix( weltHash( i ), weltHash( i + vec2( 1, 0 ) ), f.x ), mix( weltHash( i + vec2( 0, 1 ) ), weltHash( i + vec2( 1, 1 ) ), f.x ), f.y ); }
/** ein Kasten (a, b): wie weit steckt P darin */
float weltKasten( vec3 P, vec4 a, vec4 b ) {
  if ( P.y < b.z || P.y > b.w ) return 0.;
  vec2 q = P.xz - a.xy; float weg = abs( b.x ) + b.y + 1.2; if ( dot( q, q ) > weg * weg ) return 0.; /* weit daneben: spart fast immer alles Weitere */ float st = length( a.zw ); a.zw /= st; q = vec2( q.x * a.z - q.y * a.w, q.x * a.w + q.y * a.z ); float k = b.x < 0. ? ( b.y > 0. ? clamp( b.y * .25, .05, .6 ) : .6 ) : .12, d = b.y > 0. ? max( abs( q.x ) - abs( b.x ), abs( q.y ) - b.y ) : length( q ) - abs( b.x );
  return st - st * smoothstep( - k, k, d );
}
/** 1 = unter einem Dach oder in einem Raum (gfx/innen.js), am Rand weich. Ausgeschrieben statt als Schleife: Mit weltI[ i ] kopiert der Treiber das ganze Feld für jeden Bildpunkt, auch wenn die Stelle nie drankommt. Das war ein Drittel der Grafiklast. */
float weltInnen( vec3 P ) {
  float r = 0., n = weltI[ 0 ].x; if ( n < .5 ) return r; r = weltKasten( P, weltI[ 1 ], weltI[ 2 ] );
  if ( n > 1.5 ) { r = max( r, weltKasten( P, weltI[ 3 ], weltI[ 4 ] ) ); if ( n > 2.5 ) r = max( r, weltKasten( P, weltI[ 5 ], weltI[ 6 ] ) ); if ( n > 3.5 ) r = max( r, weltKasten( P, weltI[ 7 ], weltI[ 8 ] ) );
    if ( n > 4.5 ) { r = max( r, weltKasten( P, weltI[ 9 ], weltI[ 10 ] ) ); if ( n > 5.5 ) r = max( r, weltKasten( P, weltI[ 11 ], weltI[ 12 ] ) ); if ( n > 6.5 ) r = max( r, weltKasten( P, weltI[ 13 ], weltI[ 14 ] ) ); if ( n > 7.5 ) r = max( r, weltKasten( P, weltI[ 15 ], weltI[ 16 ] ) ); } }
  return r;
}
/** Himmelsfarbe am Horizont in Richtung d (normiert) */
vec3 weltRand( vec3 d ) { float c = max( dot( d, welt[ 0 ].xyz ) * .5 + .5, 0. ); return mix( welt[ 1 ].rgb, welt[ 2 ].rgb, pow( c, welt[ 2 ].w ) ); }
/** Dunst und Bodennebel: v = Strecke Kamera -> Punkt in Weltachsen */
vec3 weltNebel( vec3 col, vec3 v, vec3 cam ) {
  float L = length( v ); vec3 d = v / max( L, 1e-3 );
  float hm = max( cam.y + v.y * .5, 0. ) * .0011; vec3 a = pow( L * welt[ 1 ].w * exp( - hm ), 1.35 ) * vec3( .84, 1., 1.22 ); float m = 0.;
  if ( welt[ 3 ].w > 1e-5 ) {
    float b = welt[ 4 ].y, h0 = max( cam.y - welt[ 4 ].x, -3. ), h1 = max( h0 + v.y, -3. );
    float e = abs( h1 - h0 ) > .02 ? ( exp( - b * h0 ) - exp( - b * h1 ) ) / ( b * ( h1 - h0 ) ) : exp( - b * h0 );
    vec2 q = ( cam.xz + v.xz ) * .0045 + welt[ 7 ].zw * welt[ 5 ].w * .004;
    m = welt[ 3 ].w * e * L * ( .12 + 1.5 * smoothstep( .15, .85, weltRausch( q ) * .7 + weltRausch( q * 3.1 ) * .3 ) );
  }
  vec3 f = 1. - exp( - a - m ); if ( weltI[ 0 ].y > .01 ) f *= 1. - weltI[ 0 ].y * weltInnen( cam + v ); // im Raum steht kein Nebel
  return mix( col, mix( weltRand( d ), welt[ 3 ].rgb, m / ( a.y + m + 1e-4 ) * .75 ), f );
}
float weltWolkenschatten( vec3 P ) {
  if ( welt[ 6 ].x < .01 ) return 1.;
  vec2 q = ( P.xz + welt[ 0 ].xz / max( welt[ 0 ].y, .25 ) * ( 1200. - P.y ) + welt[ 6 ].yz ) * .00125;
  float n = weltRausch( q ) * .62 + weltRausch( q * 2.7 + 7.3 ) * .28 + weltRausch( q * 7.1 ) * .1;
  return 1. - welt[ 6 ].x * smoothstep( 1. - welt[ 6 ].w - .12, 1. - welt[ 6 ].w + .16, n );
}
/** Winter: Materialien, die es besser wissen (Fahrbahn, Gehweg, Boden), setzen vor weltWetter selbst, wie viel Schnee liegt (weltDecke 0..1, -1 = überall, wo es eben ist) und wie nass es ist (weltNass 0..1).
 *  defines BEWEGT: liegender Schnee bleibt darauf nicht liegen (Leute, Zweiräder, Tiere, Scheiben) */
float weltDecke = - 1., weltNass = 0.;
/** Nässe, Pfützen, Schnee. alb = Farbe, ro = Rauheit, N = Normale (Sichtraum), P = Weltpunkt */
void weltWetter( inout vec3 alb, inout float ro, inout vec3 N, vec3 P, mat4 vm ) {
  #ifndef TROCKEN
  float w = welt[ 5 ].x, s = welt[ 5 ].y, win = welt[ 4 ].z;
  if ( win > .01 ) w = max( w, weltNass * win );
  #ifdef BEWEGT
    s = max( 0., s - win );
  #endif
  float oben = dot( N, vm[ 1 ].xyz ); if ( oben < .15 ) s = 0.; // an Wänden bleibt kein Schnee liegen (alle Schwellen unten beginnen höher)
  if ( w + s > .003 ) {
    if ( weltI[ 0 ].x > .5 ) { float i = 1. - weltInnen( P ); w *= i; s *= i; }
    vec3 n = ( vec4( N, 0. ) * vm ).xyz; float g = oben < .15 ? .5 : weltRausch( P.xz * .37 ) * .62 + weltRausch( P.xz * 1.31 ) * .28 + weltRausch( P.xz * 5.7 ) * .1;
    if ( w > .003 ) {
      float up = smoothstep( .15, .9, n.y ), k = w * mix( .42, 1., up ), weich = smoothstep( .94, .995, ro );
      float pf = smoothstep( .66 - .16 * w, .72 - .1 * w, g ) * smoothstep( .965, .99, n.y ) * smoothstep( .35, .9, w ) * ( 1. - weich );
      alb *= mix( 1., mix( mix( .52, .72, weich ), .4, pf ), k ); ro = mix( ro, mix( ro * .42, .9, weich * .8 ), k ); ro = mix( ro, .05, pf );
      if ( pf > .01 ) {
        vec3 u = vm[ 1 ].xyz; vec2 r = vec2( 0. );
        if ( welt[ 5 ].z > .02 ) { vec2 c = P.xz * 3.1, i = floor( c ); float h = weltHash( i ), t = fract( welt[ 5 ].w * 1.7 + h * 7. ); vec2 o = c - i - .5 - ( vec2( h, fract( h * 17. ) ) - .5 ) * .5; float l = length( o ), q = ( l - t * .5 ) * 26.; r = o / max( l, .01 ) * exp( - q * q ) * ( 1. - t ) * welt[ 5 ].z * .5; }
        N = normalize( mix( N, normalize( u + ( vm * vec4( r.x, 0., r.y, 0. ) ).xyz ), pf ) );
      }
    }
    if ( s > .003 ) {
      float q = smoothstep( .42, .72, n.y + ( g - .5 ) * .5 ) * smoothstep( 0., .25 + .35 * g, s ); vec3 sn = vec3( .82, .86, .92 );
      if ( win > .01 ) { // liegt schon länger: Wehen, weiche Kanten, nah glitzert es
        q = max( q, smoothstep( .27, .5, n.y + ( g - .5 ) * .24 ) * smoothstep( 0., .3, s ) ); /* auch steile Dächer sind weiß, nicht fleckig */ if ( weltDecke >= 0. ) q = smoothstep( .3, .6, n.y ) * clamp( weltDecke, 0., 1. ) * min( 1., s * 1.1 );
        float nah = clamp( 1.3 - length( P - cameraPosition ) * .06, 0., 1. ), fl = nah > 0. ? step( .982, weltHash( floor( P.xz * 46. ) + floor( P.y * 23. ) ) ) * nah * q : 0.;
        sn *= .9 + .2 * g; N = normalize( mix( N, ( vm * vec4( 0., 1., 0., 0. ) ).xyz, q * .4 * smoothstep( .8, .98, n.y ) ) ); alb = mix( alb, sn, q * .97 ); ro = mix( ro, .86 - .6 * fl, q );
      } else { alb = mix( alb, sn, q * .96 ); ro = mix( ro, .82, q ); }
    }
  }
  #endif
}
#endif
`;

function patch(chunk, from, to) { const s = C[chunk], r = typeof from === 'string' ? s.replace(from, () => to) : s.replace(from, to); if (r === s) console.warn('[welt] Baustein passt nicht:', chunk); C[chunk] = r; }

// --- Nebel: vor der Tonwertkurve, damit Leinwand und Renderziel gleich aussehen ---
C.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying vec3 vWeltSicht;\n\t#define vFogDepth vWeltSicht.z\n#endif\n';
C.fog_vertex = '#ifdef USE_FOG\n\tvWeltSicht = mvPosition.xyz;\n#endif\n';
C.fog_pars_fragment = GLSL_WELT + `
#ifdef USE_FOG
	uniform vec3 fogColor; varying vec3 vWeltSicht;
	#define vFogDepth ( - vWeltSicht.z )
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear; uniform float fogFar;
	#endif
	void weltNebelAuf( inout vec4 c ) {
		if ( welt[ 0 ].w > .5 ) c.rgb = weltNebel( c.rgb, ( vec4( vWeltSicht, 0. ) * viewMatrix ).xyz, cameraPosition );
		#ifndef FOG_EXP2
		else c.rgb = mix( c.rgb, fogColor, smoothstep( fogNear, fogFar, - vWeltSicht.z ) );
		#endif
	}
#endif
`;
const NEBEL = '#if defined( USE_FOG ) && ! defined( NEBEL_FERTIG )\n#define NEBEL_FERTIG\n\tweltNebelAuf( gl_FragColor );\n#endif\n';
C.fog_fragment = NEBEL; C.tonemapping_fragment = NEBEL + C.tonemapping_fragment;

// --- Nässe und Schnee auf allen Standard- und Lambert-Materialien ---
const PUNKT = 'vec3 weltP = ( vec4( - vViewPosition, 0. ) * viewMatrix ).xyz + cameraPosition;\n';
C.lights_physical_fragment = '#ifdef WELT\n' + PUNKT + 'weltWetter( diffuseColor.rgb, roughnessFactor, normal, weltP, viewMatrix );\n#endif\n' + C.lights_physical_fragment;
for (const k of ['lights_lambert_fragment', 'lights_phong_fragment', 'lights_toon_fragment']) C[k] = '#ifdef WELT\n' + PUNKT + 'float weltRau = 1.; weltWetter( diffuseColor.rgb, weltRau, normal, weltP, viewMatrix );\n#endif\n' + C[k];

// --- Umgebungslicht: Halbkugel mit leichter Richtung zur Sonne; Spiegelung nur aus der Himmelskarte ---
patch('lights_pars_begin', 'vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );', `vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		#if defined( WELT ) && NUM_DIR_LIGHTS > 0
			irradiance *= 1. + .24 * dot( normal, directionalLights[ 0 ].direction );
		#endif`);
patch('lights_fragment_maps', 'irradiance += getIBLIrradiance( geometryNormal );', '#ifndef WELT\n irradiance += getIBLIrradiance( geometryNormal );\n#endif');
patch('lights_fragment_maps', 'radiance += iblRadiance;', '#ifdef WELT\n radiance = iblRadiance * mix( 1., .55, material.roughness );\n#else\n radiance += iblRadiance;\n#endif');

// --- Sonne mit zwei Schattenkarten: nah (jedes Bild), fern (selten). Licht 1 ist nur Träger der fernen Karte. ---
C.shadowmap_pars_fragment += /* glsl */`
#if defined( WELT ) && defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && defined( SHADOWMAP_TYPE_PCF )
#define WELT_KASKADE
#ifdef USE_REVERSED_DEPTH_BUFFER
	#define WELT_VOR( b ) vec3( 0., 0., - ( b ) )
	#define WELT_FERN( z ) ( z <= 0. )
#else
	#define WELT_VOR( b ) vec3( 0., 0., b )
	#define WELT_FERN( z ) ( z >= 1. )
#endif
float weltPcf5( sampler2DShadow m, float size, vec3 c ) {
	vec2 uv = c.xy * size, b = floor( uv + .5 ), f = uv + .5 - b; b = ( b - .5 ) / size; float i = 1. / size;
	vec3 uw = vec3( 4. - 3. * f.x, 7., 1. + 3. * f.x ), vw = vec3( 4. - 3. * f.y, 7., 1. + 3. * f.y );
	vec3 u = vec3( ( 3. - 2. * f.x ) / uw.x - 2., ( 3. + f.x ) / uw.y, f.x / uw.z + 2. ) * i, v = vec3( ( 3. - 2. * f.y ) / vw.x - 2., ( 3. + f.y ) / vw.y, f.y / vw.z + 2. ) * i;
	#define P5( a, d ) textureLod( m, vec3( b + vec2( a, d ), c.z ), 0. )
	return ( vw.x * ( uw.x * P5( u.x, v.x ) + uw.y * P5( u.y, v.x ) + uw.z * P5( u.z, v.x ) ) + vw.y * ( uw.x * P5( u.x, v.y ) + uw.y * P5( u.y, v.y ) + uw.z * P5( u.z, v.y ) ) + vw.z * ( uw.x * P5( u.x, v.z ) + uw.y * P5( u.y, v.z ) + uw.z * P5( u.z, v.z ) ) ) / 144.;
}
float weltPcf3( sampler2DShadow m, float size, vec3 c ) {
	vec2 uv = c.xy * size, b = floor( uv + .5 ), f = uv + .5 - b; b = ( b - .5 ) / size; float i = 1. / size;
	vec2 uw = vec2( 3. - 2. * f.x, 1. + 2. * f.x ), vw = vec2( 3. - 2. * f.y, 1. + 2. * f.y ), u = vec2( ( 2. - f.x ) / uw.x - 1., f.x / uw.y + 1. ) * i, v = vec2( ( 2. - f.y ) / vw.x - 1., f.y / vw.y + 1. ) * i;
	#define P3( a, d ) textureLod( m, vec3( b + vec2( a, d ), c.z ), 0. )
	return ( uw.x * vw.x * P3( u.x, v.x ) + uw.y * vw.x * P3( u.y, v.x ) + uw.x * vw.y * P3( u.x, v.y ) + uw.y * vw.y * P3( u.y, v.y ) ) / 16.;
}
float weltSonnenschatten() {
	vec3 a = vDirectionalShadowCoord[ 0 ].xyz; vec2 e = abs( a.xy - .5 ) * 2.; float r = smoothstep( .84, .98, max( e.x, e.y ) ), s = 1.;
	if ( r < 1. ) s = WELT_FERN( a.z ) ? 1. : weltPcf5( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize.x, a + WELT_VOR( directionalLightShadows[ 0 ].shadowBias ) );
	if ( r > 0. ) { vec3 b = vDirectionalShadowCoord[ 1 ].xyz; e = abs( b.xy - .5 ) * 2.; float q = smoothstep( .86, .99, max( e.x, e.y ) ); if ( directionalLightShadows[ 1 ].shadowIntensity < .5 || WELT_FERN( b.z ) ) q = 1.; s = mix( s, q < 1. ? mix( weltPcf3( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize.x, b + WELT_VOR( directionalLightShadows[ 1 ].shadowBias ) ), 1., q ) : 1., r ); }
	return mix( 1., s, directionalLightShadows[ 0 ].shadowIntensity );
}
#endif
`;
// Lichter, die an diesem Bildpunkt nichts beitragen (Laternen und Scheinwerfer am Tag, alles außer Reichweite, Sonne im Schatten), kosten nur die Abfrage: Das Glanzlicht dahinter ist das Teure. Das Bild bleibt dasselbe.
patch('lights_fragment_begin', /(for \( int i = 0; i < NUM_DIR_LIGHTS; i \+\+ \) \{)([\s\S]*?)(\n\t\})/, (_, a, b, c) => {
  const body = b.replace(/#if defined\( USE_SHADOWMAP \) && \( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS \)/, `#if defined( WELT_KASKADE ) && UNROLLED_LOOP_INDEX == 0
			#if defined( STANDARD ) && ! defined( USE_CLEARCOAT )
			if ( dot( geometryNormal, directLight.direction ) <= 0. ) directLight.color = vec3( 0. ); else // von der Sonne abgewandt: dunkel auch ohne die Schattenkarte zu lesen
			#endif
			directLight.color *= receiveShadow ? weltSonnenschatten() : 1.0;
		#elif defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )`).replace('RE_Direct( directLight', `#if defined( WELT ) && UNROLLED_LOOP_INDEX == 0
			if ( directLight.color.g > 0. ) directLight.color *= weltWolkenschatten( weltP );
		#endif
		if ( directLight.color.r + directLight.color.g + directLight.color.b > 0. ) RE_Direct( directLight`);
  return `${a}\n\t\t#if ! ( defined( WELT_KASKADE ) && UNROLLED_LOOP_INDEX == 1 )${body}\n\t\t#endif${c}`;
});
for (const [L, art] of [['pointLight', 'POINT'], ['spotLight', 'SPOT']]) patch('lights_fragment_begin', new RegExp(`(for \\( int i = 0; i < NUM_${art}_LIGHTS; i \\+\\+ \\) \\{\\s*${L} = ${L}s\\[ i \\];)([\\s\\S]*?RE_Direct\\([^;]*;)`), (_, a, b) => `${a}
		if ( ${L}.color.r + ${L}.color.g + ${L}.color.b > 0. && ( ${L}.distance <= 0. || distance( ${L}.position, geometryPosition ) < ${L}.distance ) ) {${b.replace('RE_Direct(', 'if ( directLight.visible ) RE_Direct(')} }`);

// --- Tonwertkurve: AgX mit etwas mehr Kontrast und Farbe, warmen Lichtern, kühlen Schatten. renderer.toneMapping = CustomToneMapping ---
patch('tonemapping_pars_fragment', 'vec3 CustomToneMapping( vec3 color ) { return color; }', /* glsl */`vec3 CustomToneMapping( vec3 color ) {
	vec3 g = pow( AgXToneMapping( color ), vec3( 1. / 2.2 ) ); float l = dot( g, vec3( .2126, .7152, .0722 ) );
	g = max( mix( vec3( l ), g, 1.2 ), 0. ); g = mix( g, g * g * ( 3. - 2. * g ), .46 );
	g *= mix( vec3( .97, .995, 1.045 ), vec3( 1.03, 1.005, .955 ), smoothstep( .1, .8, l ) );
	return pow( clamp( g, 0., 1. ), vec3( 2.2 ) );
}`);

// geteiltes Feld in alle eingebauten Materialien
Object.assign(THREE.UniformsLib.fog, { welt: { value: W }, weltI: { value: I } });
for (const k in THREE.ShaderLib) { const u = THREE.ShaderLib[k].uniforms; if (u?.fogColor || u?.fogNear) { u.welt = { value: W }; u.weltI = { value: I }; } }

// --- kleines Werkzeug: Vollbild-Durchgang ---
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 10);
const mesh = new THREE.Mesh(tri), kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), buehne = new THREE.Scene(); mesh.frustumCulled = false; buehne.add(mesh); buehne.matrixWorldAutoUpdate = false;
/** für gfx/programme.js: alle Durchgänge, damit ihre Programme fertig sind, bevor man sie braucht */
export const PAESSE = [], BUEHNE = { mesh, kam, buehne };
export const VERT = 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4( position.xy, 0., 1. ); }';
/** Material für einen Vollbild-Durchgang */
export function pass(fragmentShader, uniforms = {}, o = {}) { const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, ...o }); PAESSE.push(m); m.addEventListener('dispose', () => { const i = PAESSE.indexOf(m); if (i >= 0) PAESSE.splice(i, 1); }); return m; }
/** zeichnet material in target (null = Leinwand), Ebene/Würfelseite und Mip-Stufe freiwillig */
export function blit(r, material, target = null, layer = 0, mip = 0) { const ac = r.autoClear, sa = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; r.setRenderTarget(target, layer, mip); mesh.material = material; r.render(buehne, kam); r.autoClear = ac; r.shadowMap.autoUpdate = sa; }

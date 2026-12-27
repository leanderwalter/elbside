// Nachbearbeitung. Die Szene geht in ein HDR-Ziel mit Kantenglättung, dann der Reihe nach:
//   Leuchten (feste kleine Stufen, unabhängig vom Bildmaßstab), Sonnenstrahlen (im selben Durchgang), auf hoher Güte Umgebungsverdeckung
//   Ton       Tonwertkurve, Leuchten, Randabdunklung: ab hier Farben, wie man sie sieht (10 Bit), noch in Szenengröße
//   Kanten    Treppen glätten, die 2 oder 4 Punkte Kantenglättung an hellen Kanten übrig lassen (Lampe vor dunkler Wand), und an Kanten, die nur im Shader entstehen
//   Schärfe   nachschärfen, dazu die Kantenrichtung je Bildpunkt in ein zweites Ziel
//   Schluss   auf volle Bildschirmauflösung hochrechnen, an Kanten entlang der Kante; Rauschen gegen Farbstufen
// Güte 0 zeichnet direkt auf die Leinwand; die Tonwertkurve ist dieselbe (gfx/welt.js).
// Durchgänge sparen: Chrome teilt das Bild auf dem Mac nach etwa 16 Durchgängen in zwei Aufträge und zählt deren Zeit doppelt. Dann hielte _regeln das Bild für doppelt so teuer. Mit Schatten und Spiegelung sind es hier rund 12.
// Bildmaßstab: Alle Ziele haben von Anfang an ihre volle Größe, kleiner wird nur der benutzte Ausschnitt. Ein Wechsel legt also nichts neu an und kostet kein Bild (siehe _regeln). Im Test aus, mit ?skala an.
// Kantenglättung: ab Werk 2 Punkte (4 kosten rund 15 % mehr und sehen nach dem Durchgang „Kanten“ kaum besser aus). 4 nur auf Rechnern, die bei vollem Maßstab unter 5 ms bleiben: Der Wechsel legt das große Ziel einmal neu an (ein langes Bild) und wird gemerkt, der nächste Start beginnt gleich damit. Auf dem M1 kommt er nicht vor, beim Start wechselt also nichts außer dem Ausschnitt.
// Güte Hoch: gleicher Regler, höhere Obergrenze (NENN). Reicht es auch beim kleinsten Ausschnitt nicht, siehe _knapp.
import * as THREE from 'three';
import { W, I, GLSL_WELT, pass, blit } from './welt.js';

const HOLEN = /* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform vec4 f; 
vec3 k( vec2 o ) { vec3 c = texture2D( t, min( ( vUv + o * px ) * f.xy, f.zw ) ).rgb; return c.r + c.g + c.b < 1e9 ? clamp( c, 0., 40. ) : vec3( 0. ); } // ein ungültiger Punkt darf nicht ins Leuchten auslaufen
void main() { vec3 a = k( vec2( - 1. ) ), b = k( vec2( 1., - 1. ) ), c = k( vec2( - 1., 1. ) ), d = k( vec2( 1. ) ); vec4 w = 1. / ( 1. + vec4( max( a.r, max( a.g, a.b ) ), max( b.r, max( b.g, b.b ) ), max( c.r, max( c.g, c.b ) ), max( d.r, max( d.g, d.b ) ) ) ); gl_FragColor = vec4( ( a * w.x + b * w.y + c * w.z + d * w.w ) / dot( w, vec4( 1. ) ), 1. ); }`;
/** alle kleineren Stufen aus der ersten: Mittel über die Fläche eines Zielpunkts, n mal n Lesungen zu je vier Punkten */
const STUFEN = /* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec3 g; // Größe des Feldes, n
void main() { vec3 s = vec3( 0. ); int n = int( g.z ); for ( int i = 0; i < n * n; i ++ ) s += textureLod( t, vUv + ( ( vec2( i % n, i / n ) + .5 ) / g.z - .5 ) / g.xy, 0. ).rgb; gl_FragColor = vec4( s / float( n * n ), 1. ); }`;
const HOCH = /* glsl */`varying vec2 vUv; uniform sampler2D t, u, o; uniform vec4 rt, ru, ro; uniform vec2 pu, po, s; uniform float an; // je Bild: Feld darin (Ecke, Größe), Abstand der Punkte. s, an: Sonne im Bild, Strahlen an
vec3 zelt( sampler2D b, vec4 r, vec2 px ) { vec3 s = vec3( 0. ); for ( int i = 0; i < 9; i ++ ) { vec2 d = vec2( i % 3 - 1, i / 3 - 1 ), w = 2. - abs( d ); s += textureLod( b, clamp( r.xy + vUv * r.zw + d * px, r.xy + px * .5, r.xy + r.zw - px * .5 ), 0. ).rgb * w.x * w.y; } return s / 16.; }
/** Sonnenstrahlen: helle Stellen auf dem Weg zur Sonne (steht im Alpha des Leuchtens, spart einen Durchgang) */
float strahl() { vec2 d = ( s - vUv ) / 20.; float j = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ), g = 1., sum = 0.; vec2 p = vUv + d * j;
	for ( int i = 0; i < 18; i ++ ) { vec3 c = textureLod( t, p, 0. ).rgb; sum += smoothstep( .9, 2.2, dot( c, vec3( .3, .5, .2 ) ) ) * g; g *= .93; p += d; } vec2 e = ( vUv - s ) * vec2( 1.6, 1. ); return sum / 11. * exp( - dot( e, e ) * 1.8 ); }
void main() { gl_FragColor = vec4( mix( texture2D( t, rt.xy + vUv * rt.zw ).rgb, mix( zelt( u, ru, pu ), zelt( o, ro, po ), .62 ), .62 ), an > .5 ? strahl() : 0. ); }`;
const VERDECKUNG = /* glsl */`varying vec2 vUv; uniform highp sampler2D t; uniform vec4 p, f; uniform vec2 nf, px;
float z( vec2 u ) { float d = textureLod( t, min( u * f.xy, f.zw ), 0. ).r;
	#ifdef UMGEKEHRT
		return nf.x * nf.y / ( nf.x + ( nf.y - nf.x ) * d ); // 1 nah, 0 fern
	#else
		return nf.x * nf.y / ( nf.y - ( nf.y - nf.x ) * d );
	#endif
}
vec3 ort( vec2 u, float d ) { return vec3( ( u * 2. - 1. ) * p.xy * d, - d ); }
void main() { float d = z( vUv ); if ( d > 140. ) { gl_FragColor = vec4( 1. ); return; }
	vec3 o = ort( vUv, d ), a = ort( vUv + vec2( px.x, 0. ), z( vUv + vec2( px.x, 0. ) ) ) - o, b = o - ort( vUv - vec2( px.x, 0. ), z( vUv - vec2( px.x, 0. ) ) ), c = ort( vUv + vec2( 0., px.y ), z( vUv + vec2( 0., px.y ) ) ) - o, e = o - ort( vUv - vec2( 0., px.y ), z( vUv - vec2( 0., px.y ) ) );
	vec3 n = normalize( cross( abs( a.z ) < abs( b.z ) ? a : b, abs( c.z ) < abs( e.z ) ? c : e ) ); float r = clamp( .85 / ( p.y * d * 2. ), 6. * px.y, .16 ), R = r * p.y * d * 2., j = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) * 6.2832, s = 0.;
	for ( int i = 0; i < 9; i ++ ) { float l = sqrt( ( float( i ) + .5 ) / 9. ), w = float( i ) * 2.39996 + j; vec2 u = vUv + vec2( cos( w ) * p.y / p.x, sin( w ) ) * l * r; vec3 v = ort( u, z( u ) ) - o; float q = dot( v, v ); s += max( dot( v, n ) - .012 * d * .1 - .015, 0. ) / ( q + .02 * R ) * R * max( 1. - q / ( R * R * 1.6 ), 0. ); }
	gl_FragColor = vec4( mix( clamp( 1. - s * .13, .25, 1. ), 1., smoothstep( 60., 140., d ) ) ); }`;
/** f = Anteil des Ausschnitts am Ziel (xy) und letzter gültiger Punkt (zw), damit am Rand nichts Altes hereinläuft */
const TON = GLSL_WELT + /* glsl */`
#include <tonemapping_pars_fragment>
varying vec2 vUv; uniform sampler2D t, tB, tA; uniform vec2 pa; uniform vec4 f, fa; uniform vec3 o, fS; // Leuchten, Strahlen, Verdeckung; Farbe der Strahlen
void main() {
	vec3 c = texture2D( t, min( vUv * f.xy, f.zw ) ).rgb;
	if ( o.z > .01 ) { float v = 0.; for ( int i = 0; i < 4; i ++ ) v += texture2D( tA, min( ( vUv + vec2( i < 2 ? - 1. : 1., ( i & 1 ) == 0 ? - 1. : 1. ) * pa ) * fa.xy, fa.zw ) ).r; c *= mix( vec3( 1. ), mix( vec3( .06, .06, .1 ), vec3( 1. ), v * .25 ), o.z ); }
	vec4 b = texture2D( tB, vUv ); c = mix( c, b.rgb, o.x ) + b.a * fS * o.y;
	vec2 q = vUv - .5; c *= 1. - .3 * smoothstep( .12, .62, dot( q, q ) * 1.5 ); if ( ! ( c.r + c.g + c.b < 1e9 ) ) c = vec3( 0. );
	gl_FragColor = sRGBTransferOETF( vec4( CustomToneMapping( c ), 1. ) );
}`;
const HELL = 'float hell( vec3 c ) { return dot( c, vec3( .42, .52, .06 ) ); }'; // mehr Rot als fürs Auge: die häufigste Kante ohne Helligkeitsunterschied ist blauer Schatten an warmem Licht

/** Kanten: Verlauf der Kante nach beiden Seiten suchen, dann um den fehlenden Bruchteil eines Punktes quer dazu lesen */
const KANTEN = /* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform vec4 f; ${HELL}
vec3 k( vec2 u ) { return textureLod( t, clamp( u, px * .5, f.zw ), 0. ).rgb; }
void main() { vec2 u = vUv * f.xy; vec3 c = k( u ); float m = hell( c ), n = hell( k( u + vec2( 0., px.y ) ) ), s = hell( k( u - vec2( 0., px.y ) ) ), o = hell( k( u + vec2( px.x, 0. ) ) ), w = hell( k( u - vec2( px.x, 0. ) ) );
	float hi = max( m, max( max( n, s ), max( o, w ) ) ), lo = min( m, min( min( n, s ), min( o, w ) ) ), h = hi - lo; if ( h < max( .03, hi * .08 ) ) { gl_FragColor = vec4( c, 1. ); return; }
	float no = hell( k( u + px ) ), sw = hell( k( u - px ) ), so = hell( k( u + vec2( px.x, - px.y ) ) ), nw = hell( k( u + vec2( - px.x, px.y ) ) );
	bool q = abs( n + s - 2. * m ) * 2. + abs( no + so - 2. * o ) + abs( nw + sw - 2. * w ) >= abs( o + w - 2. * m ) * 2. + abs( no + nw - 2. * n ) + abs( so + sw - 2. * s ); // Kante liegt waagerecht
	float a = q ? n : o, b = q ? s : w, ga = abs( a - m ), gb = abs( b - m ), g = max( ga, gb ) * .25, mitte = ( ( ga >= gb ? a : b ) + m ) * .5; vec2 quer = ( q ? vec2( 0., px.y ) : vec2( px.x, 0. ) ) * ( ga >= gb ? 1. : - 1. ), lang = q ? vec2( px.x, 0. ) : vec2( 0., px.y );
	vec2 e = u + quer * .5; float d1 = 0., d2 = 0., h1 = 0., h2 = 0., schritt = 1.; bool z1 = false, z2 = false;
	for ( int i = 0; i < 8; i ++ ) { if ( ! z1 ) { d1 += schritt; h1 = hell( k( e - lang * d1 ) ) - mitte; z1 = abs( h1 ) >= g; } if ( ! z2 ) { d2 += schritt; h2 = hell( k( e + lang * d2 ) ) - mitte; z2 = abs( h2 ) >= g; } if ( z1 && z2 ) break; schritt = i < 2 ? 1.5 : i < 4 ? 2. : i < 5 ? 4. : 8.; }
	float kurz = min( d1, d2 ), weg = ( ( d1 < d2 ? h1 : h2 ) < 0. ) != ( m - mitte < 0. ) ? .5 - kurz / ( d1 + d2 ) : 0.; // nur auf der Seite, auf der die Stufe liegt
	float fein = clamp( abs( ( ( n + s + o + w ) * 2. + no + nw + so + sw ) / 12. - m ) / h, 0., 1. ); fein = fein * fein * ( 3. - 2. * fein ); weg = max( weg, fein * fein * .5 ); gl_FragColor = vec4( k( u + quer * weg ), 1. ); }`;
/** Schärfe und Kantenrichtung. r = (cos, sin) des doppelten Winkels mal Stärke: So lassen sich Richtungen mischen, gegenläufige heben sich auf (Pflaster, Ecken) */
const SCHAERFE = /* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec4 f; uniform ivec2 g; uniform float o; layout( location = 0 ) out vec4 farbe; layout( location = 1 ) out vec4 r; ${HELL}
#define K( x, y ) texelFetch( t, clamp( p + ivec2( x, y ), ivec2( 0 ), g ), 0 ).rgb
void main() { ivec2 p = ivec2( gl_FragCoord.xy ); vec3 c = K( 0, 0 ), n = K( 0, 1 ), s = K( 0, - 1 ), e = K( 1, 0 ), w = K( - 1, 0 ), lo = min( c, min( min( n, s ), min( e, w ) ) ), hi = max( c, max( max( n, s ), max( e, w ) ) );
	float no = hell( K( 1, 1 ) ), nw = hell( K( - 1, 1 ) ), so = hell( K( 1, - 1 ) ), sw = hell( K( - 1, - 1 ) ), hn = hell( n ), hs = hell( s ), he = hell( e ), hw = hell( w ), h = hell( hi - lo );
	vec2 a = vec2( ( he - hw ) * 2. + no + so - nw - sw, ( hn - hs ) * 2. + no + nw - so - sw ); float l = dot( a, a ); r = vec4( ( l > 1e-6 ? vec2( a.x * a.x - a.y * a.y, 2. * a.x * a.y ) / l * smoothstep( .08, .7, sqrt( l ) ) : vec2( 0. ) ) * .5 + .5, min( 1., h * 8. ), 1. );
	farbe = vec4( clamp( c + ( c - ( n + s + e + w ) * .25 ) * o * ( 1. - .55 * smoothstep( .15, .7, h ) ), lo, hi ), 1. ); }`; // an harten Kanten weniger, sonst säumen sie
/** Hochrechnen: zwölf Punkte, Gewicht nach Abstand, an Kanten entlang der Kante gestreckt und quer dazu gestaucht. Begrenzt auf die vier nächsten Punkte, damit nichts überschwingt */
const SCHLUSS = GLSL_WELT + /* glsl */`varying vec2 vUv; uniform sampler2D t, tR; uniform vec4 f; uniform ivec2 g; uniform vec2 gr;
#define K( x, y ) texelFetchOffset( t, p, 0, ivec2( x, y ) ).rgb
#define N( farbe, ox, oy ) { d = vec2( ox, oy ) - q; w = dot( d, d ) * m.x + d.x * d.y * m.y + d.x * d.x * m.z; w = ( 1. - w ) * hoch2( max( 0., 1. - w * fern ) ); s += farbe * w; sw += w; }
float hoch2( float x ) { return x * x; }
void main() { vec2 u = min( vUv * f.xy, f.zw ); vec3 r = textureLod( tR, u, 0. ).rgb, c;
	if ( r.b < .1 ) c = textureLod( t, u, 0. ).rgb; // Himmel, glatte Wand
	else { vec2 q = vUv * gr - .5; ivec2 p = clamp( ivec2( floor( q ) ), ivec2( 1 ), g - 2 ); q -= vec2( p ); r.xy = r.xy * 2. - 1.; float l = length( r.xy );
	if ( q != clamp( q, 0., 1. ) ) c = textureLod( t, u, 0. ).rgb; // äußerster Bildrand: für die Kurven fehlen dort Nachbarn
	else if ( l < .32 ) { // Muster ohne klare Kante (Pflaster, Putz, Laub): bikubisch in fünf Lesungen, halb so teuer
		vec2 z = f.xy / gr, a = q * ( q * ( 1. - .5 * q ) - .5 ), d = q * q * ( .5 * q - .5 ), b = 1. - a - d, m = ( vec2( p ) + .5 + q * ( .5 + q * ( 2. - 1.5 * q ) ) / b ) * z, m0 = ( vec2( p ) - .5 ) * z, m3 = ( vec2( p ) + 2.5 ) * z;
		c = max( vec3( 0. ), ( textureLod( t, m, 0. ).rgb * b.x * b.y + textureLod( t, vec2( m.x, m0.y ), 0. ).rgb * b.x * a.y + textureLod( t, vec2( m0.x, m.y ), 0. ).rgb * a.x * b.y + textureLod( t, vec2( m3.x, m.y ), 0. ).rgb * d.x * b.y + textureLod( t, vec2( m.x, m3.y ), 0. ).rgb * b.x * d.y ) / ( b.x * b.y + b.x * ( a.y + d.y ) + b.y * ( a.x + d.x ) ) ); }
	else { float k = min( 1., l * 1.15 ), quer = mix( 1., 1.25, k ), lang = mix( 1., .3, k ), fern = mix( .5, .29, k ), w, sw = 0.; vec2 e = r.xy / max( l, 1e-3 ), d; // quer, lang: Abstände zum Quadrat, gewichtet
		vec3 m = vec3( ( quer + lang - ( quer - lang ) * e.x ) * .5, ( quer - lang ) * e.y, ( quer - lang ) * e.x ), s = vec3( 0. ), k0 = K( 0, 0 ), k1 = K( 1, 0 ), k2 = K( 0, 1 ), k3 = K( 1, 1 ); // Drehung und Streckung als quadratische Form
		N( k0, 0., 0. ) N( k1, 1., 0. ) N( k2, 0., 1. ) N( k3, 1., 1. ) N( K( 0, - 1 ), 0., - 1. ) N( K( 1, - 1 ), 1., - 1. ) N( K( - 1, 0 ), - 1., 0. ) N( K( 2, 0 ), 2., 0. ) N( K( - 1, 1 ), - 1., 1. ) N( K( 2, 1 ), 2., 1. ) N( K( 0, 2 ), 0., 2. ) N( K( 1, 2 ), 1., 2. )
		c = clamp( s / sw, min( min( k0, k1 ), min( k2, k3 ) ), max( max( k0, k1 ), max( k2, k3 ) ) ); } }
	gl_FragColor = vec4( c + ( weltHash( gl_FragCoord.xy + fract( welt[ 5 ].w ) * 61. ) - .5 ) / 255., 1. );
}`;

// Punktwolken (Funken, Fontäne) rechnen ihre Größe in Bildpunkten der Leinwand, gezeichnet wird aber kleiner: weltI[0].z gleicht das aus (1 = direkt auf die Leinwand). Eigene Punkt-Shader nehmen renderer.bildHoehe
I[2] = 1; { const P = THREE.ShaderLib.points, alt = P.vertexShader; P.vertexShader = alt.replace('gl_PointSize = size;', 'gl_PointSize = size * weltI[ 0 ].z;').replace('uniform float size;', 'uniform vec4 weltI[ 17 ]; uniform float size;'); if (!P.vertexShader.includes('size * weltI')) console.warn('[post] Punktgröße passt nicht'); }

/** Bildpunkte je Seitenpunkt bei Maßstab 1, je Güte; die Leinwand selbst hat die volle Auflösung des Bildschirms (size in main.js) */
const NENN = [1, 1.25, 1.6], PUNKT = 1.4, ZIEL = 12.2, FEST = 6.5, GENUG = 8.2e5, TEUER = 5.5e5, BLIND = 1.25e6, FLOTT = 5.5; // Grafikzeit in ms: angestrebt, und was davon nicht an der Bildgröße hängt. GENUG: So viele Szenenpunkte reichen auf Mittel, danach bleibt die Karte lieber kühl; an teuren Orten (Weihnachtsmarkt am Abend) sind es TEUER, immer noch mehr als früher. Mehr gibt es nur, wenn sie dafür unter FLOTT ms braucht. BLIND: dasselbe für Browser ohne Grafikuhr (Firefox, Safari), dort weiß niemand, wie schnell die Karte ist
const v = new THREE.Vector2(), s3 = new THREE.Vector3(), klemm = (x, a, b) => Math.min(b, Math.max(a, x));
export class Nachbearbeitung {
  constructor(ctx, sky) {
    this.ctx = ctx; this.sky = sky; ctx.renderer.info.autoReset = false; this.regelt = !ctx.query.has('test') || ctx.query.has('skala'); this.uhr = this.regelt ? new Uhr(ctx.renderer.getContext()) : null;
    this.scale = 1; this.fein = false; this._merk(); this.warte = 0; this._leer(); this.gut = this.rechen = 0; this.suche = 6; ctx.renderer.bildHoehe = 987;
    const px = () => ({ value: new THREE.Vector2() }), f = () => ({ value: new THREE.Vector4(1, 1, 1, 1) }), T = () => ({ value: null }), iv = () => ({ value: new THREE.Vector2() });
    this.mH = pass(HOLEN, { t: T(), px: px(), f: f() }); this.mW = pass(STUFEN, { t: T(), g: { value: new THREE.Vector3() } }); this.mU = pass(HOCH, { t: T(), u: T(), o: T(), rt: f(), ru: f(), ro: f(), pu: px(), po: px(), s: px(), an: { value: 0 } });
    this.mA = pass(VERDECKUNG, { t: T(), p: { value: new THREE.Vector4() }, f: f(), nf: px(), px: px() }); if (ctx.renderer.capabilities.reversedDepthBuffer) this.mA.defines = { UMGEKEHRT: '' };
    this.mT = pass(TON, { welt: { value: W }, t: T(), tB: T(), tA: T(), fS: { value: new THREE.Color() }, pa: px(), f: f(), fa: f(), o: { value: new THREE.Vector3() }, toneMappingExposure: { value: 1 } });
    this.mK = pass(KANTEN, { t: T(), px: px(), f: f() }); this.mF = pass(SCHAERFE, { t: T(), f: f(), g: iv(), o: { value: .5 } }, { glslVersion: THREE.GLSL3 });
    this.mE = pass(SCHLUSS, { welt: { value: W }, t: T(), tR: T(), f: f(), g: iv(), gr: px() }); this.neu();
    const gl = ctx.renderer.getContext(), aufloesen = gl.blitFramebuffer; gl.blitFramebuffer = (a, b, c, d, e, f, g, h, ...m) => { if (this.malt && c === this.B && d === this.H) { c = g = this.b; d = h = this.h; } aufloesen.call(gl, a, b, c, d, e, f, g, h, ...m); }; // three.js mittelt die Mehrfachpunkte immer im ganzen Ziel, gebraucht wird nur der Ausschnitt (spart 0,5 ms)
    for (const n of ['play', 'player:teleport', 'minigame:start', 'resize']) ctx.bus.on(n, () => { this.suche = Math.max(this.suche, 5); this.sperre = 0; });
  }
  /** gemerkter Maßstab dieser Güte: der nächste Start fängt gleich passend an */
  _merk() { const m = this.regelt ? this.ctx.save?.get?.('bildmass.' + this.ctx.quality) : null; this.scale = !this.regelt ? 1 : m?.s >= .4 && m.s <= 1 ? m.s : .6; this.fein = !this.regelt || !!m?.f && m.s > .8; this._knapp(!!m?.k && this.ctx.quality > 1); }
  /** Güte Hoch auf einer Grafikkarte, der sie zu viel ist: Schattenkarten wie auf Mittel (ein Viertel der Punkte), keine Umgebungsverdeckung. Das Übrige (Sichtweiten, Gras, Leute, feinere Texturen) bleibt */
  _knapp(k) { if (!!this.knapp === k) return; this.knapp = k; if (this.ctx.quality > 1) this.sky._schatten(k ? 1 : 2); }
  neu() { for (const r of [this.rt, this.ao, this.ton, this.glatt, this.klar, this.l0, this.lk, this.l2, this.licht]) { r?.depthTexture?.dispose(); r?.dispose(); } this.rt = this.ao = this.ton = this.glatt = this.klar = this.l0 = this.lk = this.l2 = this.licht = null; this.B = this.b = 0; if (this.guete !== this.ctx.quality) { if (this.guete !== undefined) this._merk(); this.guete = this.ctx.quality; this.suche = 6; this.sperre = this.hub = this.last = this.nie = 0; this.dauer = this.geduld = undefined; this.hob = this.schwer = false; } }
  /** W, H: volle Größe der Ziele, w, h: benutzter Ausschnitt */
  _groesse(W, H, w, h) {
    const { renderer: r, quality: q } = this.ctx, je = (n) => [Math.max(2, Math.round(W / n)), Math.max(2, Math.round(H / n))];
    if (!this.rt || this.B !== W || this.H !== H) {
      this.B = W; this.H = H; this.b = 0; const hdr = { type: THREE.HalfFloatType, depthBuffer: false }, bild = { type: 'UNSIGNED_INT_2_10_10_10_REV', internalFormat: 'RGB10_A2', depthBuffer: false } /* three.js kennt keine Konstante für zehn Bit je Farbe, nimmt aber die Namen von WebGL */;
      if (!this.rt) {
        const ao = q > 1; this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: this.fein ? 4 : 2, depthBuffer: true, resolveDepthBuffer: ao && !this.knapp }); if (ao) { this.rt.depthTexture = new THREE.DepthTexture(W, H, THREE.FloatType); this.ao = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, format: THREE.RedFormat }); }
        for (const k of ['l0', 'lk', 'l2', 'licht']) this[k] = new THREE.WebGLRenderTarget(1, 1, hdr); this.ton = new THREE.WebGLRenderTarget(1, 1, bild); this.glatt = new THREE.WebGLRenderTarget(1, 1, bild); this.klar = new THREE.WebGLRenderTarget(1, 1, { ...bild, count: 2 });
      }
      for (const z of [this.rt, this.ton, this.glatt, this.klar]) z.setSize(W, H); this.ao?.setSize(...je(2)); for (const z of [this.l0, this.lk, this.licht]) z.setSize(...je(4)); this.l2.setSize(...je(16)); let x = 0; this.feld = [1, 2, 3, 4].map((i) => { const [w, h] = je(4 << i), a = x; x += w + 1; return [a, w, h]; }); // die vier kleineren Stufen liegen nebeneinander in einem Ziel (lk)
      for (const z of [this.rt, this.ton, this.glatt, this.klar]) r.initRenderTarget(z);
    }
    if (this.b === w && this.h === h) return; this.b = w; this.h = h; for (const z of [this.rt, this.ton, this.glatt, this.klar]) z.viewport.set(0, 0, w, h);
    const f = (u, B, H, b, h) => u.value.set(b / B, h / H, (b - .5) / B, (h - .5) / H), T = this.mT.uniforms; for (const m of [this.mA, this.mT, this.mK, this.mF, this.mE]) f(m.uniforms.f, W, H, w, h); if (this.ao) { const { width: B, height: K } = this.ao, a = Math.min(B, Math.ceil(w / 2)), b = Math.min(K, Math.ceil(h / 2)); this.ao.viewport.set(0, 0, a, b); f(T.fa, B, K, a, b); }
    T.pa.value.set(2 / w, 2 / h); this.mA.uniforms.px.value.set(2 / w, 2 / h); this.mK.uniforms.px.value.set(1 / W, 1 / H); this.mE.uniforms.gr.value.set(w, h); for (const m of [this.mF, this.mE]) m.uniforms.g.value.set(w - 1, h - 1);
  }
  render(real) {
    const { ctx, sky } = this, { renderer: r, scene, camera: c } = ctx; r.info.reset(); sky.vorBild(ctx); if (this.regelt) { this._regeln(real); this.uhr.an(); }
    if (ctx.quality === 0) { ctx.renderer.bildHoehe = r.domElement.height; r.setRenderTarget(null); this._szene(r, scene, c); this.uhr?.aus(); return; }
    r.getDrawingBufferSize(v); const nenn = Math.min(1, (NENN[ctx.quality] ?? 1.25) / r.getPixelRatio()) * (ctx.settings.renderScale ?? 1), W = Math.max(2, Math.round(v.x * nenn)), H = Math.max(2, Math.round(v.y * nenn)), w = Math.max(2, Math.round(W * this.scale)), h = Math.max(2, Math.round(H * this.scale)); this._groesse(W, H, w, h);
    ctx.renderer.bildHoehe = this.scale < 1 ? Math.min(H, h * PUNKT) : H; I[2] = ctx.renderer.bildHoehe / v.y; r.setRenderTarget(this.rt); this.malt = true; try { this._szene(r, scene, c); } finally { this.malt = false; I[2] = 1; }
    // Sonnenstrahlen, nur bei tiefer Sonne im oder nah am Bild
    const { l0, lk, l2, licht } = this, H0 = this.mH.uniforms, S = this.mW.uniforms, U = this.mU.uniforms, bw = lk.width, bh = lk.height, F = this.feld; let st = 0; const L = sky.sunDir;
    if (L.y > -.03 && L.y < .75 && sky.w.grau < .8) { s3.copy(L).transformDirection(c.matrixWorldInverse); const pe = c.projectionMatrix.elements, vorn = -s3.z, x = s3.x * pe[0] / vorn, y = s3.y * pe[5] / vorn /* unabhängig von der Tiefenrichtung */, weit = Math.max(Math.abs(x), Math.abs(y)); if (vorn > .01 && weit < 1.5) { st = (1 - Math.max(0, L.y) / .75) * (1 - Math.max(0, weit - 1) * 2) * (1 - sky.w.grau) * .34; U.s.value.set(x * .5 + .5, y * .5 + .5); } }
    // Leuchten: 1/4, daraus 1/8 bis 1/64 in einem Durchgang, dann in zweien wieder hinauf
    const feld = (r, p, i) => { r.value.set(F[i][0] / bw, 0, F[i][1] / bw, F[i][2] / bh); p?.value.set(1 / bw, 1 / bh); };
    H0.t.value = this.rt.texture; H0.f.value.copy(this.mT.uniforms.f.value); H0.px.value.set(.25 / l0.width, .25 / l0.height); blit(r, this.mH, l0); S.t.value = l0.texture; for (let i = 0; i < 4; i++) { const [x, w, h] = F[i]; lk.viewport.set(x, 0, w, h); S.g.value.set(w, h, 1 << i); blit(r, this.mW, lk); }
    U.an.value = 0; U.t.value = U.u.value = U.o.value = lk.texture; feld(U.rt, null, 1); feld(U.ru, U.pu, 2); feld(U.ro, U.po, 3); blit(r, this.mU, l2);
    U.an.value = st > .001 ? 1 : 0; U.t.value = l0.texture; U.rt.value.set(0, 0, 1, 1); feld(U.ru, U.pu, 0); U.o.value = l2.texture; U.ro.value.set(0, 0, 1, 1); U.po.value.set(1 / l2.width, 1 / l2.height); blit(r, this.mU, licht);
    const T = this.mT.uniforms, ao = this.ao && !this.knapp; if (ao) { const a = this.mA.uniforms, p = c.projectionMatrix.elements; a.t.value = this.rt.depthTexture; a.p.value.set(1 / p[0], 1 / p[5], 0, 0); a.nf.value.set(c.near, c.far); blit(r, this.mA, this.ao); T.tA.value = this.ao.texture; }
    T.t.value = this.rt.texture; T.tB.value = licht.texture; T.fS.value.copy(sky.k.gegen); T.o.value.set(.055 + .075 * sky.night, st, ao ? .85 : 0); T.toneMappingExposure.value = r.toneMappingExposure; blit(r, this.mT, this.ton);
    this.mK.uniforms.t.value = this.ton.texture; blit(r, this.mK, this.glatt); this.mF.uniforms.t.value = this.glatt.texture; this.mF.uniforms.o.value = w < v.x ? .3 : .2; /* mehr Schärfe flimmert in Bewegung: .6 ein Sechstel mehr als ohne diese Kette */ blit(r, this.mF, this.klar);
    const e = this.mE.uniforms; e.t.value = this.klar.textures[0]; e.tR.value = this.klar.textures[1]; blit(r, this.mE, null); r.setRenderTarget(null); this.uhr?.aus(); this.rechen = performance.now() - (document.timeline?.currentTime ?? 0); // so lange hat der Prozessor an diesem Bild gerechnet
  }
  /** Spielszene zeichnen, ohne das, was Häuser verdecken (gfx/sicht.js) */
  _szene(r, scene, c) { const s = this.ctx.sicht, weg = s.ruhe(scene); s.offen = true; try { r.render(scene, c); } finally { s.offen = false; for (const o of weg) o.visible = true; } }
  /** Bildmaßstab: der größte, bei dem die Grafikkarte sicher 60 Bilder/s schafft (Zeit je Bild um ZIEL). Zeit = FEST + Anteil mal Bildpunkte, daraus folgt der passende Maßstab in einem Schritt.
   *  Suche (Start hinter dem Ladebild, Losfahren, Ortswechsel, neues Spiel): alle Viertelsekunde ein Schritt, nach 1 bis 3 s steht er. Danach ruhig: hinunter über 14 ms oder wenn Bilder ausfallen, hinauf erst nach 2,5 s klarer Luft.
   *  Über 16 ms misst die Uhr zu viel (Aufträge überlappen), darum hinunter höchstens ein Fünftel je Schritt. Der Bildschirm braucht die Karte auch: Fallen Bilder aus, obwohl der Prozessor früh fertig war, geht es ein Stück hinunter, und der Maßstab davor bleibt
   *  15 s gesperrt, bei jedem Mal doppelt so lange. Lange Zeiten allein sagen nichts: Hat die Karte wenig zu tun, taktet sie herunter und braucht länger. Solange alle Bilder rechtzeitig kommen, bleibt der Maßstab. Liegt es am Prozessor, hilft ein kleineres Bild nicht: Der Maßstab bleibt. */
  _regeln(real) {
    const { ctx } = this, u = this.uhr; if (!ctx.quality) { u.oft = 4; if (!(++this.bilder % 30)) this.gpu = u.ms(); return; } if (document.hidden || ctx.paused || !ctx.booted && ctx.programme?.wartend) { this._leer(); u.leer(); return; }
    this.sperre = Math.max(0, (this.sperre ?? 0) - real); if ((this.warte -= real) > 0) { this._leer(); return; } this.zeit += real; this.bilder++; if (real > (ctx.time.lang ?? .0205) && this.rechen < 10) this.aus++; const such = this.suche > 0; if (such) this.suche -= real; u.oft = such ? 1 : 4; if (this.zeit < (such ? .2 : .7)) return;
    const halb = ctx.time.soll === 30 /* Strom sparen: 30 Bilder/s zählen als voll, die Karte hat doppelt so lange Zeit (und taktet herunter) */, fps = this.fps = this.bilder / this.zeit * (halb ? 2 : 1), t = this.zeit, s = this.scale; let g = u.ms(such ? 7 : 9); if (g === null && u.X && this.zeit < 2.5) return; if (halb && g !== null) g /= 2; if (g > 15.5 && fps > 59) g = 15.5; /* die Bilder kommen alle rechtzeitig, so lange kann keins gedauert haben */ this.gpu = halb && g !== null ? g * 2 : g; this.verfehlt = (this.verfehlt ?? 0) * .5 + this.aus; this._leer(); const min = klemm(450 / this.H, .35, .66);
    if (ctx.quality === 1 && !such && g !== null && !(this.nie > 1)) { // teurer Ort? Wie viel das Umschalten selbst ausmacht, wird gemessen (hub), sonst schaltet es auf Karten mit wenig Festanteil von allein wieder zurück. Dazu wächst die Wartezeit bei jedem Mal
      const klein = Math.max(min, Math.sqrt(TEUER / this.B / this.H)) + .01; if (this.schwer && !this.hub && s <= klein) { this.hub = klemm(this.vorher / g, 1, 1.5); if (this.hub > 1.17) { this.schwer = false; this.nie = (this.nie ?? 0) + 1; } /* hier hängt fast alles an den Punkten: Die Karte schafft das feinere Bild leicht, dann bleibt es dabei (zweimal gemessen, falls sich gerade der Blick gedreht hat) */ }
      const kippt = this.schwer ? this.hub && g * this.hub < 9 : g > 9.4 && s > klein; this.last = kippt ? (this.last ?? 0) + t : 0;
      if (this.last > (this.schwer ? this.geduld : 4)) { this.schwer = !this.schwer; this.last = 0; if (this.schwer) { this.vorher = g; this.hub = 0; this.geduld = Math.min(120, (this.geduld ?? 2.5) * 2); } }
    }
    const blind = g === null && this.verfehlt >= 2.5, fehlt = g !== null && g > 9.5 && this.verfehlt >= 2.5, reicht = klemm(Math.sqrt((g === null ? BLIND : this.schwer && ctx.quality < 2 ? TEUER : GENUG) / this.B / this.H), min, 1), genug = ctx.quality > 1 ? 1 : reicht, karg = ctx.quality > 1 && s < reicht - .01 && fps > 59 && this.verfehlt < .3 && !(this.sperre > 0) /* Hoch soll nicht gröber sein als Mittel, solange alle Bilder rechtzeitig kommen */, voll = g !== null && s > genug + .01 && g > FLOTT + 3, passt = g === null ? fps < 52 || blind ? s * .9 : fps > 58 ? s * 1.06 : s : s * Math.sqrt(klemm((ZIEL - FEST) / Math.max(1, g - FEST), .64, such ? 1.5 : 1.21)), zu = g === null ? fps < 52 || blind : g > (such ? 13.4 : 14) && (this.verfehlt >= .5 || fps < 58.5) || voll, luft = g === null ? fps > 58 && this.verfehlt < .3 : karg || g < (such ? 11.2 : 10.4) && this.verfehlt < .3;
    if ((zu || fehlt) && s > min + .01) { const hob = this.hob; this.hob = false; this.gut = this.verfehlt = 0; if (!zu || hob) { /* hob: Es war das eigene Anheben, das zu viel war. Dann erst nach einer Pause wieder, bei jedem Mal doppelt so lang */ this.decke = hob && voll ? genug : s * .97; this.sperre = this.dauer = Math.min(120, (this.dauer ?? 7.5) * 2); } this._mass(Math.max(min, zu ? g !== null && g < 13.4 ? genug : passt : s * .93)); }
    else if (zu && ctx.quality > 1 && !this.knapp && ctx.booted) { this._knapp(true); this.rt.resolveDepthBuffer = false; this.warte = .5; u.leer(); this._merke(); }
    else if (luft && s < 1) { this.gut += t; if (such && g !== null || this.gut > 2.5) { this.gut = 0; const n = Math.min(1, karg ? Math.max(passt, Math.min(reicht, s * 1.1)) : passt, ctx.booted ? 1 : .8, this.sperre > 0 ? this.decke : 1, g !== null && g < FLOTT && !halb ? 1 : Math.max(genug, s)); if (n > s + .01) { this.hob = karg || g === null || n > genug + .01; this._mass(n); } } }
    else { this.gut = luft ? this.gut + t : 0; if (!this.fein && !halb && s === 1 && !such && g !== null && g < 5 && this.gut > 6) { this.fein = true; this.neu(); this.warte = 1; u.leer(); this._merke(); } }
  }
  _leer() { this.zeit = this.bilder = this.aus = 0; }
  _mass(s) { s = Math.round(s * 64) / 64; if (s === this.scale) return; this.scale = s; this.warte = .05; this.uhr.leer(); this._merke(); }
  _merke() { this.ctx.save?.set?.('bildmass.' + this.ctx.quality, { s: this.scale, f: this.fein, k: !!this.knapp }); }
}
/** Rechenzeit der Grafikkarte je Bild (jedes, solange der Bildmaßstab gesucht wird, sonst jedes vierte), ohne darauf zu warten */
class Uhr {
  constructor(gl) { this.gl = gl; this.X = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.n = 0; this.oft = 1; this.alt = 0; this.frei = []; this.offen = []; this.l = []; this.q = null; }
  an() { if (this.q) this.aus(); if (!this.X || this.n++ % this.oft || this.offen.length > 8) return; this.q = this.frei.pop() ?? this.gl.createQuery(); this.gl.beginQuery(this.X.TIME_ELAPSED_EXT, this.q); }
  aus() {
    const { gl, l, offen } = this; if (this.q) { gl.endQuery(this.X.TIME_ELAPSED_EXT); offen.push(this.q); this.q = null; }
    while (offen.length && gl.getQueryParameter(offen[0], gl.QUERY_RESULT_AVAILABLE)) { const q = offen.shift(), ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; this.frei.push(q); if (this.alt > 0) this.alt--; else if (ms > .05 && ms < 400) { l.push(ms); if (l.length > 15) l.shift(); } }
  }
  /** Median der letzten n Messungen, null ohne genug davon */
  ms(n = 9) { if (this.l.length < Math.min(n, 5)) return null; const l = this.l.slice(-n).sort((a, b) => a - b); return l[l.length >> 1]; }
  leer() { this.l.length = 0; this.alt = this.offen.length + 2; }
}

// Nachbearbeitung: Bild in ein MSAA-Ziel (HDR), Leuchten (vier kleine Stufen), Sonnenstrahlen, auf hoher Güte Umgebungsverdeckung, dann ein Schlussdurchgang
// (Tonwertkurve, Randabdunklung, Schärfe beim Hochrechnen, Rauschen gegen Farbstufen). Güte 0 zeichnet direkt auf die Leinwand; die Tonwertkurve ist dieselbe (gfx/welt.js).
// Güte 'auto' und 'medium': Der Bildmaßstab folgt der Rechenzeit der Grafikkarte, damit 60 Bilder/s stehen (siehe _regeln). Im Test aus, mit ?skala an.
import * as THREE from 'three';
import { W, GLSL_WELT, pass, blit } from './welt.js';

const HOLEN = /* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float erst;
vec3 k( vec2 o ) { vec3 c = texture2D( t, vUv + o * px ).rgb; return c.r + c.g + c.b < 1e9 ? clamp( c, 0., 40. ) : vec3( 0. ); } // ein ungültiger Punkt darf nicht ins Leuchten auslaufen
void main() { vec3 a = k( vec2( - 1. ) ), b = k( vec2( 1., - 1. ) ), c = k( vec2( - 1., 1. ) ), d = k( vec2( 1. ) ); vec4 w = vec4( 1. ); if ( erst > .5 ) w = 1. / ( 1. + vec4( max( a.r, max( a.g, a.b ) ), max( b.r, max( b.g, b.b ) ), max( c.r, max( c.g, c.b ) ), max( d.r, max( d.g, d.b ) ) ) ); gl_FragColor = vec4( ( a * w.x + b * w.y + c * w.z + d * w.w ) / dot( w, vec4( 1. ) ), 1. ); }`;
const HOCH = /* glsl */`varying vec2 vUv; uniform sampler2D t, u; uniform vec2 px; uniform float m;
void main() { vec3 s = texture2D( t, vUv ).rgb * 4.; for ( int i = 0; i < 4; i ++ ) { vec2 o = vec2( i < 2 ? - 1. : 1., ( i & 1 ) == 0 ? - 1. : 1. ); s += texture2D( t, vUv + o * px ).rgb + texture2D( t, vUv + vec2( o.x * float( i & 1 ), o.y * float( 1 - ( i & 1 ) ) ) * px ).rgb * 2.; } gl_FragColor = vec4( mix( texture2D( u, vUv ).rgb, s / 16., m ), 1. ); }`;
const STRAHLEN = /* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 s; uniform vec3 f;
void main() { vec2 d = ( s - vUv ) / 20.; float j = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ), g = 1., sum = 0.; vec2 p = vUv + d * j;
	for ( int i = 0; i < 18; i ++ ) { vec3 c = texture2D( t, p ).rgb; sum += smoothstep( .9, 2.2, dot( c, vec3( .3, .5, .2 ) ) ) * g; g *= .93; p += d; } vec2 e = ( vUv - s ) * vec2( 1.6, 1. ); gl_FragColor = vec4( f * sum / 11. * exp( - dot( e, e ) * 1.8 ), 1. ); }`;
const VERDECKUNG = /* glsl */`varying vec2 vUv; uniform highp sampler2D t; uniform vec4 p; uniform vec2 nf, px;
float z( vec2 u ) { float d = textureLod( t, u, 0. ).r;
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
const SCHLUSS = GLSL_WELT + /* glsl */`
#include <tonemapping_pars_fragment>
varying vec2 vUv; uniform sampler2D t, tB, tS, tA; uniform vec2 px, pa; uniform vec4 o; // Leuchten, Strahlen, Schärfe, Verdeckung
void main() {
	vec3 c = texture2D( t, vUv ).rgb;
	if ( o.z > .01 ) { vec3 a = texture2D( t, vUv + vec2( px.x, 0. ) ).rgb, b = texture2D( t, vUv - vec2( px.x, 0. ) ).rgb, d = texture2D( t, vUv + vec2( 0., px.y ) ).rgb, e = texture2D( t, vUv - vec2( 0., px.y ) ).rgb, lo = min( c, min( min( a, b ), min( d, e ) ) ), hi = max( c, max( max( a, b ), max( d, e ) ) ); c = clamp( c + ( c - ( a + b + d + e ) * .25 ) * o.z, lo, hi ); }
	if ( o.w > .01 ) { float v = 0.; for ( int i = 0; i < 4; i ++ ) v += texture2D( tA, vUv + vec2( i < 2 ? - 1. : 1., ( i & 1 ) == 0 ? - 1. : 1. ) * pa ).r; c *= mix( vec3( 1. ), mix( vec3( .06, .06, .1 ), vec3( 1. ), v * .25 ), o.w ); }
	c = mix( c, texture2D( tB, vUv ).rgb, o.x ); if ( o.y > .001 ) c += texture2D( tS, vUv ).rgb * o.y;
	vec2 q = vUv - .5; c *= 1. - .3 * smoothstep( .12, .62, dot( q, q ) * 1.5 );
	gl_FragColor = vec4( CustomToneMapping( c ), 1. );
	#include <colorspace_fragment>
	gl_FragColor.rgb += ( weltHash( gl_FragCoord.xy + fract( welt[ 5 ].w ) * 61. ) - .5 ) / 255.;
}`;

const v = new THREE.Vector2(), s3 = new THREE.Vector3();
export class Nachbearbeitung {
  constructor(ctx, sky) {
    this.ctx = ctx; this.sky = sky; this.scale = 1; this.zeit = 0; this.bilder = 0; this.gut = 0; this.warte = 2.5; this.sperre = 10; ctx.renderer.info.autoReset = false; this.regelt = !ctx.query.has('test') || ctx.query.has('skala'); this.uhr = this.regelt ? new Uhr(ctx.renderer.getContext()) : null; const alt = this.regelt && ctx.save?.get?.('bildmass'); if (alt >= .5 && alt < 1) this.scale = alt;
    const px = () => ({ value: new THREE.Vector2() });
    this.mH = pass(HOLEN, { t: { value: null }, px: px(), erst: { value: 0 } }); this.mU = pass(HOCH, { t: { value: null }, u: { value: null }, px: px(), m: { value: .5 } });
    this.mS = pass(STRAHLEN, { t: { value: null }, s: { value: new THREE.Vector2() }, f: { value: new THREE.Color() } });
    this.mA = pass(VERDECKUNG, { t: { value: null }, p: { value: new THREE.Vector4() }, nf: { value: new THREE.Vector2() }, px: px() }); if (ctx.renderer.capabilities.reversedDepthBuffer) this.mA.defines = { UMGEKEHRT: '' };
    this.mE = pass(SCHLUSS, { welt: { value: W }, t: { value: null }, tB: { value: null }, tS: { value: null }, tA: { value: null }, px: px(), pa: px(), o: { value: new THREE.Vector4() }, toneMappingExposure: { value: 1 } }); this.neu();
  }
  neu() { for (const k of ['rt', 'ao', 'st', ...(this.stufen ?? []).map((_, i) => i)]) { const r = typeof k === 'number' ? this.stufen[k] : this[k]; r?.depthTexture?.dispose(); r?.dispose(); } this.rt = this.ao = this.st = null; this.stufen = []; this.b = 0; }
  _groesse(w, h) {
    const q = this.ctx.quality; if (this.rt && this.b === w && this.h === h) return; this.b = w; this.h = h; const hdr = { type: THREE.HalfFloatType, depthBuffer: false };
    if (!this.rt) { const ao = q > 1; this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.spar ? 2 : 4, depthBuffer: true, resolveDepthBuffer: ao }); if (ao) { this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType); this.ao = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, format: THREE.RedFormat }); } this.stufen = [0, 1, 2, 3, 4].map(() => new THREE.WebGLRenderTarget(1, 1, hdr)); this.auf = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(1, 1, hdr)); this.stufen.push(...this.auf); this.st = new THREE.WebGLRenderTarget(1, 1, hdr); }
    const g = (n) => [Math.max(2, Math.round(w / n)), Math.max(2, Math.round(h / n))]; this.rt.setSize(w, h); this.ao?.setSize(...g(2)); this.st.setSize(...g(4)); for (let i = 0; i < 5; i++) this.stufen[i].setSize(...g(4 << i)); for (let i = 0; i < 4; i++) this.auf[i].setSize(...g(4 << i));
  }
  render(real) {
    const { ctx, sky } = this, { renderer: r, scene, camera: c } = ctx; r.info.reset(); sky.vorBild(ctx); if (this.regelt) if (/auto|medium/.test(ctx.settings.quality)) { this._regeln(real); this.uhr.an(); } else this.scale = 1;
    if (ctx.quality === 0) { r.setRenderTarget(null); this._szene(r, scene, c); return; }
    r.getDrawingBufferSize(v); const w = Math.max(2, Math.round(v.x * this.scale)), h = Math.max(2, Math.round(v.y * this.scale)); this._groesse(w, h);
    r.setRenderTarget(this.rt); r.clear(); this._szene(r, scene, c); const e = this.mE.uniforms, S = this.stufen;
    // Leuchten: 1/4 .. 1/64 hinunter, wieder hinauf
    let u = this.mH.uniforms, q = this.rt; for (let i = 0; i < 5; i++) { u.t.value = q.texture; u.erst.value = i ? 0 : 1; u.px.value.set(1 / q.width, 1 / q.height).multiplyScalar(i ? .5 : 1); blit(r, this.mH, S[i]); q = S[i]; }
    u = this.mU.uniforms; for (let i = 3; i >= 0; i--) { u.t.value = q.texture; u.u.value = S[i].texture; u.px.value.set(1 / q.width, 1 / q.height); u.m.value = .62; blit(r, this.mU, this.auf[i]); q = this.auf[i]; }
    // Sonnenstrahlen, nur bei tiefer Sonne im oder nah am Bild
    let st = 0; const L = sky.sunDir; if (!(this.spar && this.scale < .7) && L.y > -.03 && L.y < .75 && sky.w.grau < .8) { s3.copy(L).transformDirection(c.matrixWorldInverse); const pe = c.projectionMatrix.elements, vorn = -s3.z; s3.set(s3.x * pe[0] / vorn, s3.y * pe[5] / vorn, 0); /* unabhängig von der Tiefenrichtung */ if (vorn > .01 && Math.abs(s3.x) < 1.5 && Math.abs(s3.y) < 1.5) { st = (1 - Math.max(0, L.y) / .75) * (1 - Math.max(0, Math.max(Math.abs(s3.x), Math.abs(s3.y)) - 1) * 2) * (1 - sky.w.grau) * .34; this.mS.uniforms.t.value = S[0].texture; this.mS.uniforms.s.value.set(s3.x * .5 + .5, s3.y * .5 + .5); this.mS.uniforms.f.value.copy(sky.k.gegen); blit(r, this.mS, this.st); } }
    if (this.ao) { const a = this.mA.uniforms, p = c.projectionMatrix.elements; a.t.value = this.rt.depthTexture; a.p.value.set(1 / p[0], 1 / p[5], 0, 0); a.nf.value.set(c.near, c.far); a.px.value.set(2 / w, 2 / h); blit(r, this.mA, this.ao); e.tA.value = this.ao.texture; e.pa.value.set(2 / w, 2 / h); }
    e.t.value = this.rt.texture; e.tB.value = q.texture; e.tS.value = this.st.texture; e.px.value.set(1 / w, 1 / h); e.o.value.set(.055 + .075 * sky.night, st, w < v.x ? .55 : .16, this.ao ? .85 : 0); e.toneMappingExposure.value = r.toneMappingExposure; blit(r, this.mE, null); r.setRenderTarget(null); this.uhr?.aus();
  }
  /** Spielszene zeichnen, ohne das, was Häuser verdecken (gfx/sicht.js) */
  _szene(r, scene, c) { const s = this.ctx.sicht; s.offen = true; try { r.render(scene, c); } finally { s.offen = false; } }
  /** Bildmaßstab: runter, wenn die Grafikkarte das Bild nicht in der Zeit schafft, wieder hoch, wenn Luft ist. Liegt es am Prozessor (Bildrate niedrig, Grafikkarte schnell), hilft ein kleineres Bild nicht: Er bleibt, und bei gemessener Luft der Grafikkarte wächst er trotzdem.
   *  Der erste Schritt nach unten halbiert nur die Kantenglättung (4 auf 2 Punkte, rund ein Sechstel der Zeit). Hoch ohne sichere Luft (die Karte taktet bei wenig Last herunter und wirkt dann langsamer) nur als Versuch; misslingt er, dauert es bis zum nächsten doppelt so lange. */
  _regeln(real) {
    if (document.hidden || this.warte > 0) { this.warte -= real; this.zeit = this.bilder = 0; return; } this.zeit += real; this.bilder++; if (this.zeit < .8) return;
    const fps = this.fps = this.bilder / this.zeit, t = this.zeit, g = this.uhr.ms(), s = this.scale, p = this.ctx.renderer.domElement.height, min = Math.min(.66, Math.max(.45, 450 / p)); this.gpu = g; this.zeit = this.bilder = 0;
    if (g !== null ? g > 16 || fps < 56 && g > 11 : fps < 52) {
      if (this.versuch > 0) this.sperre = Math.min(160, this.sperre * 2); this.versuch = this.gut = 0; if (!this.spar) { this.spar = true; this.neu(); this.warte = .5; this.uhr.leer(); } else if (s > min + .01) this._mass(Math.max(min, s * (g !== null ? Math.min(.95, Math.max(.8, Math.sqrt(13 / g))) : .92)));
    } else if (s < 1 && (g === null ? fps > 57.5 : fps > 57.5 && g < 15.5 || g * (Math.min(1, s + .06) / s) ** 2 < 10.8)) { const n = Math.min(1, s + .06), luft = g !== null && g * (n / s) ** 2 < (fps > 57.5 ? 12.4 : 10.8); this.gut += t; if (this.versuch > 0 && (this.versuch -= t) <= 0) this.sperre = 10; if (this.gut > (luft ? 2.4 : this.sperre)) { this.gut = 0; this.versuch = luft ? 0 : 6; this._mass(n); } }
    else { this.gut = 0; if (this.spar && s === 1 && g !== null && g < 9.5) { this.spar = false; this.neu(); this.warte = 1; this.uhr.leer(); } }
  }
  _mass(s) { this.scale = Math.round(s * 32) / 32; this.warte = .5; this.uhr.leer(); this.ctx.save?.set?.('bildmass', this.scale); }
}
/** Rechenzeit der Grafikkarte je Bild (jedes sechste wird gemessen), ohne darauf zu warten */
class Uhr {
  constructor(gl) { this.gl = gl; this.X = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.n = 0; this.frei = []; this.offen = []; this.l = []; this.q = null; }
  an() { if (this.q) this.aus(); if (!this.X || this.n++ % 6 || this.offen.length > 6) return; this.q = this.frei.pop() ?? this.gl.createQuery(); this.gl.beginQuery(this.X.TIME_ELAPSED_EXT, this.q); }
  aus() {
    const { gl, l, offen } = this; if (this.q) { gl.endQuery(this.X.TIME_ELAPSED_EXT); offen.push(this.q); this.q = null; }
    while (offen.length && gl.getQueryParameter(offen[0], gl.QUERY_RESULT_AVAILABLE)) { const q = offen.shift(), ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; this.frei.push(q); if (this.alt > 0) this.alt--; else if (ms > .05 && ms < 400) { l.push(ms); if (l.length > 9) l.shift(); } }
  }
  /** Median der letzten Messungen, null ohne genug davon */
  ms() { if (this.l.length < 5) return null; const l = [...this.l].sort((a, b) => a - b); return l[l.length >> 1]; }
  leer() { this.l.length = 0; this.alt = this.offen.length; }
}

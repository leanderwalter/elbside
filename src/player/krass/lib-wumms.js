// Große Explosionen für die groben Waffen (Ofenrohr, Martinsgans; wer mag, darf mitbenutzen): Feuerball und Rauchpilz aus knubbligen Ballen, Druckwelle und Brandfleck am Boden, Trümmer, Federn, Kettenreaktion, abstürzender Hubschrauber.
//   const W = wumms(ctx)                  einer für alle; anlegen, sobald man die Waffe besitzt (meldet seine Programme an)
//   W.update(dt), W.aktiv, W.leer()       wie bei einer Waffe; mehrere dürfen im selben Bild update rufen
//   W.bumm(p, g, { pilz, wasser, klang, fleck, qualm }) nur Bild, Ton, Wackeln. g = 1: Radius 9 m. -> Abstand des Spielers (passt als bild in flug.knall(p, r, { bild }))
//   W.sprengen(p, r, o)                   alles zusammen: Knall über waffe.flug (Schule, Kinder, Blut, Polizei), danach fliegen und brennen die Autos
//   W.ballen({...})                       ein Rauch- oder Feuerballen, siehe dort · W.federn(p, n, kraft) · W.absturz(v) Hubschrauber der Fahndung vom Himmel holen
// Vier Zeichenaufrufe für alles, feste Vorräte (Ringpuffer), keine Lichter.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { U } from '../../gfx/welt.js';
import { klotz, FARBE } from '../waffe-bild.js';
import { meins } from './lib-glut.js';
const { sin, cos, min, max, exp, abs, hypot, random, PI, sqrt, atan2 } = Math, TAU = PI * 2, rr = (a, b) => a + random() * (b - a), aus = (l) => l[random() * l.length | 0], ss = (a, b, v) => { v = min(1, max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const NB = 400, NT = 44, NF = 200, FL = 8, RI = [0, .12, .3, .5, .72, .95, 1.25, 1.6], SG = 34, FLECKT = 36;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Color();

// ---------- Baukasten für runde Teile, passend zum Material der Waffen (Alpha der Eckpunktfarbe = Rauheit). Maße in mm wie in waffe-bild.js ----------
export const farbe = (g, [f, r]) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const n = g.attributes.position.count, c = new Float32Array(n * 4); if (Array.isArray(f)) _c.setRGB(...f); else _c.set(f); for (let i = 0; i < n; i++) c.set([_c.r, _c.g, _c.b, r], i * 4); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g; };
/** Drehteil längs des Laufs: Punkte [v, Radius] von hinten nach vorn */
export const dreh = (p, f, { h = 0, x = 0, n = 24, qh = 1, qx = 1 } = {}) => farbe(new THREE.LatheGeometry(p.map(([v, r]) => new THREE.Vector2(max(r, .001), v)), n).rotateX(-PI / 2).scale(qx, qh, 1).translate(x, h, 0), f);
export const kugel = (v, h, x, rv, rh, rx, f, n = 14) => farbe(new THREE.SphereGeometry(1, n, max(6, n * .7 | 0)).scale(rx, rh, rv).translate(x, h, -v), f);
/** Rohr durch Punkte [v, h, x] */
export const rohr = (p, r, f, { n = 18, k = 8, zu = false } = {}) => farbe(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(([v, h, x = 0]) => new THREE.Vector3(x, h, -v)), zu), n, r, k, zu), f);

// ---------- Ballen ----------
const RAUSCH = `float h3( vec3 p ) { p = fract( p * .3183099 + .1 ); p *= 17.; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float ns( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3. - 2. * f ); return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`;
/** knubblige Kugeln wie Blumenkohl: In den Furchen glüht es, außen ist schon Rauch */
class Ballen {
  constructor(pu) {
    const k = new THREE.IcosahedronGeometry(1, 4); k.deleteAttribute('uv'); k.deleteAttribute('normal'); const e = mergeVertices(k, 1e-3), g = this.g = new THREE.InstancedBufferGeometry(); g.index = e.index; g.setAttribute('position', e.attributes.position); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); g.instanceCount = 0;
    this.A = ['iA', 'iB', 'iC', 'iD'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(NB * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; });
    const m = this.m = new THREE.ShaderMaterial({ uniforms: { uL: pu?.uL ?? { value: new THREE.Color(1, 1, 1) }, uS: U.lightDir }, vertexShader: `attribute vec4 iA, iB, iC, iD; varying vec3 vN, vP, vW, vC; varying vec4 vB; ${RAUSCH}
      float beul( vec3 p ) { return abs( 2. * ns( p * 1.55 + iB.x ) - 1. ) * .68 + abs( 2. * ns( p * 3.4 + iB.x * 1.7 ) - 1. ) * .32; }
      vec3 punkt( vec3 p, out float d ) { d = beul( p + vec3( 0., - iD.w * .22, 0. ) ); vec3 q = p * ( .7 + .62 * d ); return ( q + iD.xyz * dot( p, iD.xyz ) * iB.w ) * iA.w; }
      void main() { float d, e; vec3 p = normalize( position ), a = normalize( abs( p.y ) < .9 ? cross( p, vec3( 0, 1, 0 ) ) : cross( p, vec3( 1, 0, 0 ) ) ), b = cross( p, a ), q = punkt( p, d ), u = punkt( normalize( p + a * .1 ), e ) - q, v = punkt( normalize( p + b * .1 ), e ) - q;
        vN = normalize( cross( u, v ) ); if ( dot( vN, p ) < 0. ) vN = - vN; vP = p; vW = iA.xyz + q; vC = iC.rgb; vB = vec4( iB.xyz, d ); gl_Position = projectionMatrix * viewMatrix * vec4( vW, 1. ); }`,
    fragmentShader: `varying vec3 vN, vP, vW, vC; varying vec4 vB; uniform vec3 uL, uS; ${RAUSCH}
      void main() { vec3 N = normalize( vN ), V = cameraPosition - vW; float L = length( V ); V /= L; float vorn = max( dot( N, V ), 0. ), n = ns( vP * 3.1 + vB.x * 2.3 ), n2 = ns( vP * 8.3 + vB.x ), nah = smoothstep( 1., 4.6, L ); N = normalize( N + ( vec3( n2, ns( vP * 8.3 + 9. + vB.x ), ns( vP * 8.3 + 21. + vB.x ) ) - .5 ) * .55 );
        if ( vB.z > .001 && n * .5 + n2 * .24 + ( 1. - vorn ) * .28 < vB.z * 1.05 || nah < .999 && n2 * .7 + n * .3 > nah ) discard;
        float l = dot( N, uS ), ton = smoothstep( - .2, .05, l ) * .46 + smoothstep( .32, .52, l ) * .54; vec3 li = max( uL, vec3( .3, .31, .36 ) ), c = vC * li * mix( vec3( .34, .36, .42 ), vec3( 1.16, 1.12, 1.04 ), ton ) * mix( .5, 1.12, smoothstep( .02, .5, vB.w ) ) + vC * li * .22 * smoothstep( .45, .1, vorn ) * ( .5 + .5 * N.y );
        float T = vB.y * 1.85 - vB.w * .95 - n * .42 + ( .35 - .35 * N.y ) * vB.y; vec3 f = mix( vec3( .7, .035, .006 ), vec3( 1.9, .25, .015 ), smoothstep( .1, .4, T ) ); f = mix( f, vec3( 3., .95, .05 ), smoothstep( .42, .78, T ) ); f = mix( f, vec3( 5., 3.1, .75 ), smoothstep( .95, 1.6, T ) );
        gl_FragColor = vec4( mix( c, f, smoothstep( .03, .15, T ) ), 1. );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }); m.name = 'wumms:ballen';
    const o = this.netz = new THREE.Mesh(g, m); o.name = 'wumms:ballen'; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.raycast = () => {}; o.visible = false; this.l = Array.from({ length: NB }, (_, i) => ({ t: 0, i })); this.i = 0; this.n = 0;
  }
  /** x, y, z, vx, vy, vz, t Leben · r0 → r1 Halbmesser · heiss 1..0, kalt Sekunden bis abgekühlt · f [r, g, b] Rauch · zug Bremse, g Schwerkraft · weg ab diesem Anteil löst er sich auf, schrumpft: statt zu zerfallen wird er nur kleiner (alles Kleine) · dehn Streckung längs der Fahrt · bahn(o, a) statt Flug */
  neu(o) { let p = null; for (let n = 0; n < NB && !p; n++) { const q = this.l[(this.i + n) % NB]; if (q.t <= 0) p = q; } /* voll: ein loser Ballen weicht, der Pilz bleibt stehen */ for (let n = 0; n < NB && !p; n++) { const q = this.l[(this.i + n) % NB]; if (!q.bahn) p = q; } p ??= this.l[this.i]; this.i = (p.i + 1) % NB; Object.assign(p, { schrumpft: false, vx: 0, vy: 0, vz: 0, r0: .3, r1: 1, heiss: 0, kalt: 1, f: RAUCH, zug: 1.5, g: 0, weg: .45, dehn: 0, bahn: null, auf: .12, warte: 0, boden: -1e9 }, o); p.t0 = p.t; p.a = -p.warte; p.s = random() * 40; this.n = max(this.n, 1); this.netz.visible = true; return p; }
  update(dt) {
    if (!this.n) return; let k = 0; const [A, B, C, D] = this.A.map((q) => q.array);
    for (const p of this.l) { if (p.t <= 0) continue; p.a += dt; if (p.a < 0) { k++; const j = (k - 1) * 4; A[j + 3] = 0; continue; } if (p.a >= p.t0) { p.t = 0; continue; }
      const u = p.a / p.t0; if (p.bahn) p.bahn(p, p.a, dt); else { const b = exp(-p.zug * dt); p.vx *= b; p.vz *= b; p.vy = p.vy * b - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.boden) p.y = p.boden; }
      const j = k++ * 4, w = 1 - (1 - u) ** 3, z = ss(p.weg, 1, u), r = (p.r0 + (p.r1 - p.r0) * w) * min(1, .35 + p.a / p.auf) * (1 - z * z * (p.schrumpft ? 1 : .94)), h = p.heiss * max(0, 1 - p.a / p.kalt); A[j] = p.x; A[j + 1] = p.y; A[j + 2] = p.z; A[j + 3] = r; B[j] = p.s; B[j + 1] = h; B[j + 2] = p.schrumpft ? 0 : z * z * .5; C[j] = p.f[0]; C[j + 1] = p.f[1]; C[j + 2] = p.f[2]; D[j + 3] = p.a; if (p.dehn) { const l = hypot(p.vx, p.vy, p.vz) || 1; D[j] = p.vx / l; D[j + 1] = p.vy / l; D[j + 2] = p.vz / l; B[j + 3] = p.dehn; } else B[j + 3] = 0; }
    this.n = k; this.g.instanceCount = k; this.netz.visible = k > 0; if (k) for (const a of this.A) { a.clearUpdateRanges(); a.addUpdateRange(0, k * 4); a.needsUpdate = true; }
  }
  leer() { for (const p of this.l) p.t = 0; this.n = this.g.instanceCount = 0; this.netz.visible = false; }
}
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const RAUCH = lin('#655c55'), RUSS = lin('#453d39'), HELL = lin('#b9b2a8'), STAUB = lin('#c9b596'), WASSER = lin('#e6f2f4'), SCHNEE = lin('#eef3fa');

// ---------- Boden: Druckwelle, Aufblitzen, Brandfleck in einem Aufruf ----------
class Boden {
  constructor(pu) {
    const n = RI.length * SG * FL, g = this.g = new THREE.BufferGeometry(), I = []; for (let f = 0; f < FL; f++) for (let r = 0; r < RI.length - 1; r++) for (let s = 0; s < SG; s++) { const o = f * RI.length * SG, a = o + r * SG + s, b = o + r * SG + (s + 1) % SG; I.push(a, b, a + SG, b, b + SG, a + SG); } g.setIndex(I);
    this.P = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.Q = new THREE.BufferAttribute(new Float32Array(n * 4), 4); this.S = new THREE.BufferAttribute(new Float32Array(n * 2).fill(-1e3), 2); g.setAttribute('position', this.P); g.setAttribute('aQ', this.Q); g.setAttribute('aS', this.S); this.i = 0; this.bis = -1; this.t = { value: 0 };
    const m = this.m = new THREE.ShaderMaterial({ uniforms: { uT: this.t, uL: pu?.uL ?? { value: new THREE.Color(1, 1, 1) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
      vertexShader: `attribute vec4 aQ; attribute vec2 aS; varying vec4 vQ; varying vec2 vS; uniform float uT; void main() { vQ = aQ; vS = vec2( uT - aS.x, aS.y ); vec4 v = viewMatrix * vec4( position, 1. ); float l = length( v.xyz ); v.xyz *= 1. - clamp( l * .02, .1, .6 ) / max( l, .5 ); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec4 vQ; varying vec2 vS; uniform vec3 uL; ${RAUSCH}
      void main() { float t = vS.x; if ( t < 0. || t > ${FLECKT}. ) discard; float r = length( vQ.xy ), R = vS.y; vec2 d = vQ.xy / max( r, .01 ); r /= R; float n = ns( vec3( d * 3.2, R ) ), n2 = ns( vec3( vQ.xy * 1.9, 3. ) );
        float fl = ( 1. - smoothstep( .3, .62, r + ( n - .5 ) * .34 + ( n2 - .5 ) * .16 ) ) * min( 1., t * 9. ) * ( 1. - smoothstep( ${FLECKT - 8}., ${FLECKT}., t ) ) * vQ.w; vec3 c = mix( vec3( .035, .03, .028 ), vec3( .11, .095, .085 ), n2 ) * uL * fl * .9; float a = fl * .9;
        float ad = 1. - abs( 2. * ns( vec3( vQ.xy * .85 + ( n2 - .5 ) * .9, 11. ) ) - 1. ), gl = ( smoothstep( .84, .97, ad ) + .16 * smoothstep( .55, .9, ad ) ) * ( .55 + .45 * n2 ) * fl * exp( - t * .5 ) * ( 1. - smoothstep( .12, .52, r ) ); c += vec3( 3.8, .72, .06 ) * gl; /* Glutadern im verbrannten Boden */
        float q = 1.5 * ( 1. - exp( - t * 4.6 ) ), w = .05 + t * .22, k = ( 1. - smoothstep( 0., .035, r - q ) ) * smoothstep( q - w, q, r ) * ( 1. - smoothstep( .3, .72, t ) ) * step( .001, t ) * vQ.z; float rand = smoothstep( q - .045, q - .01, r ) * ( 1. - smoothstep( 0., .03, r - q ) ) * ( 1. - smoothstep( .22, .5, t ) ) * vQ.z;
        c = c * ( 1. - k * .8 ) + vec3( .95, .86, .72 ) * uL * k * .8; a = a + ( 1. - a ) * k * .8; c = c * ( 1. - rand ) + vec3( 2.6, 2.3, 1.7 ) * rand; a = a + ( 1. - a ) * rand;
        c += vec3( 5., 2.1, .5 ) * exp( - r * r * 5. ) * exp( - t * 7. ) * vQ.w * 1.2; if ( a + c.r < .004 ) discard; gl_FragColor = vec4( c, 1. );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.a = a; }` }); m.name = 'wumms:boden';
    const o = this.netz = new THREE.Mesh(g, m); o.name = 'wumms:boden'; o.frustumCulled = false; o.renderOrder = 2; o.raycast = () => {}; o.visible = false;
  }
  neu(p, R, hoehe, fleck = 1) {
    const f = this.i; this.i = (this.i + 1) % FL; const n = RI.length * SG, o = f * n, { P, Q, S } = this;
    for (let r = 0; r < RI.length; r++) for (let s = 0; s < SG; s++) { const j = o + r * SG + s, w = s / SG * TAU, a = cos(w) * RI[r] * R, b = sin(w) * RI[r] * R, y = hoehe(p.x + a, p.z + b), da = abs(y - p.y) < 2.6 ? 1 : 0; P.setXYZ(j, p.x + a, da ? y + .05 : p.y, p.z + b); Q.setXYZW(j, a, b, da, da * fleck); S.setXY(j, this.t.value, R); }
    for (const a of [P, Q, S]) { a.addUpdateRange(o * a.itemSize, n * a.itemSize); a.needsUpdate = true; } this.bis = this.t.value + FLECKT; this.netz.visible = true;
  }
  update(dt) { if (this.bis < 0) return; this.t.value += dt; if (this.t.value > this.bis) { this.bis = -1; this.netz.visible = false; } }
  leer() { this.bis = -1; this.netz.visible = false; this.S.array.fill(-1e3); this.S.clearUpdateRanges(); this.S.needsUpdate = true; }
}

// ---------- Trümmer und Federn (im Material der Waffe) ----------
const brocken = () => { const l = []; for (let i = 0; i < 3; i++) l.push(farbe(new THREE.DodecahedronGeometry(70 - i * 14, 0).scale(1.2, .55, .85).rotateY(i * 1.3).rotateZ(i * .8).translate(i * 34 - 30, i * 12, i * 20 - 10), ['#ffffff', .8])); const g = mergeGeometries(l).scale(.001, .001, .001); g.computeBoundingSphere(); return g; };
/** gewölbte Feder mit Kiel, beidseitig; flach in xz, 24 cm */
function feder() {
  const s = new THREE.Shape(); s.moveTo(0, -110); s.lineTo(5, -60); s.quadraticCurveTo(44, -30, 40, 30); s.quadraticCurveTo(34, 90, 0, 122); s.quadraticCurveTo(-30, 86, -34, 26); s.quadraticCurveTo(-36, -34, -5, -60); s.closePath(); const f = new THREE.ShapeGeometry(s, 5).rotateX(-PI / 2), P = f.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getX(i) ** 2 * -.012 + P.getZ(i) ** 2 * .0016);
  f.computeVertexNormals(); const u = f.clone(), I = u.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; u.computeVertexNormals(); const g = mergeGeometries([farbe(f, ['#ffffff', .9]), farbe(u, ['#e9e2d2', .9]), klotz(0, 3, 0, 220, 5, 5, FARBE.messing)]).scale(.001, .001, .001); g.computeBoundingSphere(); return g;
}
const TON = ['#3b3632', '#6e6257', '#2f6b4c' /* Ofenkachel */, '#8d4a2c', '#4b4f55', '#2f6b4c', '#a7977d'], WEISS = ['#ffffff', '#fffaf0', '#f2ede2', '#ffffff', '#e6e2da'];
const LEUTE = ['MEIN AUTO! Das war noch nicht mal abbezahlt!', 'Vierzehn Jahre drauf gewartet! VIERZEHN!', 'Da war noch der Kuchen von Mutti drin!', 'Der hatte frisch TÜV! FRISCH! TÜV!', 'Ich lauf dann. Ich lauf einfach. Für immer.', 'Raus, raus, raus! Handschuhfach ist jetzt auch egal!'];
const LIBELLE = ['Die Libelle landet. Nicht ganz freiwillig.', 'Hubschrauber unten. Die Piloten sind am Schirm raus und füllen schon das Formular aus.', 'Das war der einzige Hubschrauber. Sachsen-Anhalt ist jetzt sehr böse.'];

let eins = null;
export const wumms = (ctx) => eins?.ctx === ctx ? eins : eins = new Wumms(ctx);
class Wumms {
  constructor(ctx) {
    this.ctx = ctx; const pu = ctx.vehicles?.fx?.pu, w = this.wurzel = new THREE.Group(); w.name = 'wumms'; ctx.scene.add(w); this.b = new Ballen(pu); this.o = new Boden(pu); w.add(this.b.netz, this.o.netz); this.spaeter = []; this.heli = null; this.brand = new Map(); this.bildNr = -1;
    const mat = ctx.waffe?.bild?.mat ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), menge = (g, n, name) => { const o = new THREE.InstancedMesh(g, mat, n); o.name = 'wumms:' + name; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; o.raycast = () => {}; o.visible = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) { o.setMatrixAt(i, _m.makeScale(0, 0, 0)); o.setColorAt(i, _c.set('#fff')); } w.add(o); return o; };
    this.tn = menge(brocken(), NT, 'truemmer'); this.fn = menge(feder(), NF, 'federn'); const leer = () => ({ t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, c: 0, wa: 0, wb: 0, wc: 0, s: 1, b0: 0, liegt: false, rauch: 0 }); this.T = Array.from({ length: NT }, leer); this.F = Array.from({ length: NF }, leer); this.ti = this.fi = 0; this.tl = this.fl = false;
    ctx.programme?.vorrat?.(w, true); ctx.audio?.preload?.(['rakete_knall']); ctx.bus.on('auto:explodiert', (e) => this._weiter(e));
  }
  get aktiv() { return this.b.n > 0 || this.o.bis >= 0 || this.tl || this.fl || !!this.heli || this.spaeter.length > 0 || this.brand.size > 0; }
  leer() { this.b.leer(); this.o.leer(); for (const p of this.T) p.t = 0; for (const p of this.F) p.t = 0; this.tl = this.fl = true; this._dinge(0); this.spaeter.length = 0; for (const v of this.brand.keys()) if (!v.wrack) this._heil(v); this.brand.clear(); if (this.heli) { const v = this.heli.v; this._heliTon(); this.heli = null; if (!v.removed) this.ctx.vehicles.remove(v); } }
  ballen(o) { return this.b.neu(o); }
  /** Höhe, auf der etwas am Boden liegt: Gelände, Fahrbahn, Dach, Brücke */
  hoehe(x, z, y, nurBoden = false) { const { world: w, roads } = this.ctx, h = w.boden(x, z, y), g = nurBoden ? h : w.ground(x, z, y + .8, .8).y; if (abs(g - h) > .05) return g; const b = roads?.height?.(x, z, h) ?? 0; return g + (b > 0 && b < .5 ? b : 0); }

  // --- Bild ---
  bumm(p, g = 1, { pilz = true, wasser = false, klang = 'rakete_knall', fleck = 1, qualm = [RUSS, RAUCH] } = {}) {
    const { ctx } = this, fx = ctx.vehicles?.fx, P = ctx.player.vehicle?.pos ?? ctx.player.pos, winter = !!ctx.edition?.winter, y0 = this.hoehe(p.x, p.z, p.y), luft = p.y - y0 > 4, B = this.b, D = hypot(P.x - p.x, P.y - p.y, P.z - p.z);
    if (wasser) { for (let i = 0; i < 26; i++) { const a = rr(0, TAU), k = random(); B.neu({ x: p.x + cos(a) * k * 1.4 * g, y: p.y, z: p.z + sin(a) * k * 1.4 * g, vx: cos(a) * k * 5 * g, vy: rr(9, 19) * g * (1.1 - k * .7), vz: sin(a) * k * 5 * g, g: 11, zug: .35, t: rr(1.6, 2.6), r0: .5 * g, r1: rr(1.1, 2) * g, f: WASSER, weg: .35, dehn: .9 }); } for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; B.neu({ x: p.x, y: p.y + .1, z: p.z, vx: cos(a) * 11 * g, vz: sin(a) * 11 * g, zug: 2.2, t: rr(.9, 1.3), r0: .4 * g, r1: 1.1 * g, f: WASSER, weg: .2 }); } for (let i = 0; i < 4; i++) fx?.splash?.(p.x + rr(-2, 2), p.y, p.z + rr(-2, 2), 4); }
    else {
      // Blitz und Feuerball
      for (let i = 0; i < 4; i++) B.neu({ x: p.x + rr(-.5, .5) * g, y: p.y + rr(.4, 1.3) * g, z: p.z + rr(-.5, .5) * g, t: rr(.26, .36), r0: 1.4 * g, r1: rr(3.4, 4.4) * g, heiss: 1.7, kalt: 1.2, weg: .3, auf: .05 });
      for (let i = 0; i < 17; i++) { const a = i / 17 * TAU + rr(-.3, .3), h = luft ? rr(-.9, .9) : rr(.02, .95), q = sqrt(1 - h * h), v = rr(9, 19) * g; B.neu({ x: p.x + cos(a) * q * .6 * g, y: p.y + .4 * g + h * .5, z: p.z + sin(a) * q * .6 * g, vx: cos(a) * q * v, vy: h * v * .95 + 2, vz: sin(a) * q * v, zug: 3.6, g: -1.6, t: rr(1.5, 2.6), r0: .8 * g, r1: rr(2, 3.1) * g, heiss: rr(1, 1.3), kalt: rr(.9, 1.5), f: qualm[i % 3 ? 0 : 1], weg: .5, auf: .07 }); }
      if (!luft) { this.o.neu({ x: p.x, y: y0, z: p.z }, 9 * g, (x, z) => this.hoehe(x, z, y0, y0 - ctx.world.boden(p.x, p.z, y0) < .6), fleck); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + rr(-.1, .1), v = rr(15, 21) * g; B.neu({ x: p.x + cos(a) * 1.4 * g, y: y0 + .25 * g, z: p.z + sin(a) * 1.4 * g, vx: cos(a) * v, vy: rr(.4, 1.4), vz: sin(a) * v, zug: 2.5, schrumpft: true, t: rr(1.1, 1.8), r0: .4 * g, r1: rr(.9, 1.6) * g, f: winter ? SCHNEE : STAUB, weg: .25, warte: .03 }); } }
      if (pilz && !luft) this._pilz(p.x, y0, p.z, g);
      this.truemmer(p, luft ? 10 : 18, g); if (fx) for (let i = 0; i < 34; i++) { const a = rr(0, TAU), v = rr(7, 21) * g; fx.puff({ x: p.x, y: p.y + .4, z: p.z, vx: cos(a) * v, vy: rr(4, 18) * g, vz: sin(a) * v, life: rr(.7, 1.8), s0: rr(.1, .24), s1: .04, color: i % 3 ? '#ffb347' : '#fff0b8', a: 1, add: true, glow: 5, g: 11, drag: .7 }); }
    }
    if (klang) { ctx.audio?.play?.(klang, { pos: p, vol: wasser ? .7 : 1, rate: g < .9 ? 1.18 : 1 }); if (wasser) ctx.audio?.play?.('splash', { pos: p, vol: 1, rate: .6 }); } if (D < 150) ctx.cam?.shake?.(min(1, 1.5 * g * (1 - D / 150))); return D;
  }
  /** Stiel und Hut: steigen auf, rollen um den Rand und stehen einige Sekunden */
  _pilz(x, y, z, g) {
    const B = this.b, T = 6.8 * (.7 + .3 * g), wx = rr(-.5, .5), wz = rr(-.5, .5), H = (a) => (2.2 + 10.5 * (1 - exp(-a * .95)) + a * .22) * g, R = (a) => (1.3 + 2.5 * (1 - exp(-a * 1.1)) + a * .1) * g, n = g > .85 ? 13 : 9;
    for (let i = 0; i < n; i++) { const w = i / n * TAU, dreh0 = rr(0, 1.2), q = rr(1.15, 1.6) * g; B.neu({ x, y: y + 1, z, t: T * rr(.86, 1), r0: .9 * g, r1: rr(1.9, 2.5) * g, heiss: rr(.85, 1.05), kalt: rr(1.9, 2.7), f: i & 1 ? RAUCH : RUSS, weg: .6, auf: .3, bahn: (p, a) => { const s = dreh0 - 2.6 * (1 - exp(-a * .7)), r = R(a) + cos(s) * q * .7; p.x = x + cos(w) * r + wx * a; p.z = z + sin(w) * r + wz * a; p.y = y + H(a) + sin(s) * q * .55; } }); }
    B.neu({ x, y: y + 1, z, t: T, r0: 1.2 * g, r1: 3.5 * g, heiss: .95, kalt: 2.2, f: RAUCH, weg: .6, auf: .3, bahn: (p, a) => { p.x = x + wx * a; p.z = z + wz * a; p.y = y + H(a) + 1.1 * g; } });
    for (let i = 0; i < 9; i++) { const u = (i + .4) / 9, w = i * 2.4, q = (.55 - u * .3) * g; B.neu({ x, y: y + .5, z, t: T * (.62 + u * .3), r0: .8 * g, r1: (1.75 - abs(u - .45) * 1.1) * g, heiss: .95, kalt: 1.5 + u, f: i & 1 ? RUSS : RAUCH, weg: .5, auf: .3, bahn: (p, a) => { p.x = x + cos(w + a * .5) * q + wx * a * u; p.z = z + sin(w + a * .5) * q + wz * a * u; p.y = y + .5 * g + H(a) * u * .92; } }); }
  }
  truemmer(p, n, g = 1) { for (let i = 0; i < n; i++) { const q = this.T[this.ti], a = rr(0, TAU), v = rr(4, 15) * g; Object.assign(q, { t: rr(5, 8), x: p.x, y: p.y + .4, z: p.z, vx: cos(a) * v, vy: rr(7, 19) * g, vz: sin(a) * v, a: rr(0, 6), b: rr(0, 6), c: rr(0, 6), wa: rr(-14, 14), wb: rr(-9, 9), wc: rr(-14, 14), s: rr(.8, 2.6) * (.6 + .4 * g), b0: p.y, liegt: false, rauch: i < 6 ? rr(.7, 1.3) : 0, rt: 0 }); this.tn.setColorAt(this.ti, _c.set(aus(TON))); this.ti = (this.ti + 1) % NT; } this.tn.instanceColor.needsUpdate = true; this.tl = true; }
  federn(p, n, k = 1, gr = 1) { for (let i = 0; i < n; i++) { const q = this.F[this.fi], a = rr(0, TAU), v = rr(2, 13) * k; Object.assign(q, { t: rr(3.6, 7), x: p.x + rr(-.3, .3), y: p.y + rr(-.2, .5), z: p.z + rr(-.3, .3), vx: cos(a) * v, vy: rr(1, 11) * k, vz: sin(a) * v, a: rr(0, 6), b: rr(0, 6), c: rr(0, 6), wa: rr(-5, 5), wb: rr(-6, 6), wc: rr(-4, 4), s: rr(.9, 1.9) * gr, b0: p.y, liegt: false, ph: rr(0, 6) }); this.fn.setColorAt(this.fi, _c.set(aus(WEISS))); this.fi = (this.fi + 1) % NF; } this.fn.instanceColor.needsUpdate = true; this.fl = true; }
  _dinge(dt) {
    const boden = (q) => { if ((q.bt = (q.bt ?? 0) - dt) <= 0) { q.bt = .1; q.b0 = this.hoehe(q.x, q.z, min(q.y, q.b0 + 3)); } return q.b0; };
    if (this.tl) { let n = 0; for (let i = 0; i < NT; i++) { const q = this.T[i]; if (q.t <= 0 && !q.war) continue; q.t -= dt; if (q.t > 0) { n++; q.war = true; if (!q.liegt) { q.vy -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.wa * dt; q.b += q.wb * dt; q.c += q.wc * dt; const h = boden(q) + .04 * q.s; if (q.y < h) { q.y = h; if (abs(q.vy) < 2.2) q.liegt = true; q.vy = abs(q.vy) * .34; q.vx *= .55; q.vz *= .55; q.wa *= .5; q.wb *= .5; q.wc *= .5; } } if (q.rauch > 0) { q.rauch -= dt; if ((q.rt -= dt) <= 0) { q.rt = .07; this.b.neu({ x: q.x, y: q.y, z: q.z, vy: .6, t: rr(.6, 1), r0: .16, r1: .5, heiss: 1, kalt: .3, f: RUSS, weg: .3, schrumpft: true }); } } } else q.war = false; const s = q.t > 0 ? q.s * min(1, q.t * 1.5) : 0; this.tn.setMatrixAt(i, _m.compose(_a.set(q.x, q.y, q.z), _q.setFromEuler(_e.set(q.a, q.b, q.c)), _b.setScalar(s))); } this.tl = n > 0; this.tn.visible = this.tl; this.tn.instanceMatrix.needsUpdate = true; }
    if (this.fl) { let n = 0; const z = exp(-2.7 * dt); for (let i = 0; i < NF; i++) { const q = this.F[i]; if (q.t <= 0 && !q.war) continue; q.t -= dt; if (q.t > 0) { n++; q.war = true; if (!q.liegt) { q.ph += dt * 4.6; q.vx *= z; q.vz *= z; q.vy = q.vy * z - 2.9 * dt; q.x += (q.vx + sin(q.ph) * .9) * dt; q.y += (q.vy + abs(cos(q.ph)) * .25) * dt; q.z += (q.vz + cos(q.ph * .8) * .7) * dt; const ruhig = hypot(q.vx, q.vz) < 1.2; q.b += q.wb * dt * .4; if (ruhig) { q.a += (sin(q.ph) * .6 - q.a % TAU) * min(1, dt * 3); q.c += (cos(q.ph) * .7 - q.c % TAU) * min(1, dt * 3); } else { q.a += q.wa * dt; q.c += q.wc * dt; } const h = boden(q) + .03; if (q.y < h) { q.y = h; q.liegt = true; q.a = q.c = 0; q.t = min(q.t, 2.5); } } } else q.war = false; const s = q.t > 0 ? q.s * min(1, q.t * 2) : 0; this.fn.setMatrixAt(i, _m.compose(_a.set(q.x, q.y, q.z), _q.setFromEuler(_e.set(q.a, q.b, q.c)), _b.setScalar(s))); } this.fl = n > 0; this.fn.visible = this.fl; this.fn.instanceMatrix.needsUpdate = true; }
  }

  // --- Wirkung ---
  /** o: { bild(p, r) -> Abstand (statt bumm), wucht Autos hoch, brennt höchstens so viele Autos zünden, kette so viele insgesamt } */
  sprengen(p, r, { bild = null, wucht = 1, brennt = 3, kette = 7 } = {}) {
    const { ctx } = this, w = ctx.waffe, W = ctx.world.waterLevel(p.x, p.z), nass = W != null && p.y < W + .6 && ctx.world.height(p.x, p.z) < W - .3; let da = false; w.flug.knall(p, r, { bild: (q, R) => { da = true; return nass ? this.bumm({ x: p.x, y: W, z: p.z }, R / 9, { wasser: true }) : bild ? bild(q, R) : this.bumm(q, R / 9); } }); if (!da) return false; // rund um die Schule: Blindgänger
    /* Mitspieler hören über waffe:knall davon (net/zusammen.js) */ const K = { rest: kette }; let n = brennt; const L = []; for (const v of ctx.vehicles?.list ?? []) { if (v.removed || !v.dims || !v.pos || v.solid === false) continue; const d = hypot(v.pos.x - p.x, v.pos.z - p.z), R = r + v.dims.l * .4; if (d < R && abs(v.pos.y - p.y) < 6) L.push({ v, q: 1 - d / R }); } L.sort((a, b) => b.q - a.q);
    for (const { v, q } of L) { const m = min(1, 1500 / (v.mass || 1500)), mein = meins(ctx, v) || v === ctx.player.vehicle; if (mein && v.vel) v.vel.y = min(v.vel.y, 3.5); /* wird geschubst, fliegt aber nicht davon */ else if (v.vel && v.kinematic === false && v.mass > 0) { v.wake?.(); v.vel.y = min(max(v.vel.y, 12), v.vel.y + (2.6 + 6.4 * q) * wucht * m); if (v.w) { v.w.x += rr(-2.6, 2.6) * q * wucht * m; v.w.z += rr(-2.6, 2.6) * q * wucht * m; v.w.y += rr(-2, 2) * q; } } if (n > 0 && q > .12 && !nass && this.zuende(v, rr(.9, 2.4) - q * .5, K)) n--; } return true;
  }
  /** Ein Wagen fängt Feuer und geht nach s Sekunden hoch. Das eigene Auto nie */
  zuende(v, s, K) {
    const { ctx } = this, F = ctx.vehicles.feuer, P = ctx.player; if (!F || v.removed || v.brennt > 0 || v.wrack || v.kind !== 'car' && v.kind !== 'truck' || meins(ctx, v) || v === P.vehicle || v.gast || F._ruhe?.() /* Auftrag, Rennen: Autos werden noch gebraucht */ || ctx.waffe._schule(v.pos.x, v.pos.z) || K.rest <= 0) return false;
    K.rest--; F.zuende(v); if (!(v.brennt > 0)) return false; v.brennt = max(.35, s); this.brand.set(v, K); const T = ctx.traffic, c = T?.carOf?.(v);
    if (c && !c.off && c.kind !== 'polizei' && !c.fest && v.showDriver !== false) { c.stun = 999; c.warn = true; v.takeable = false; v.showDriver = false; const h = v.heading, k = -(v.dims.w / 2 + 1), x = v.pos.x + cos(h) * k, z = v.pos.z - sin(h) * k, a = atan2(x - P.pos.x, z - P.pos.z); if (!ctx.world.collideCircle(x, z, .3, v.pos.y).hit) T.leute.add({ x, z, y: v.pos.y, h: a + PI, outfit: aus(['alltag', 'anzug', 'opa', 'arbeiter', 'alltag']), text: aus(LEUTE), weg: 9, weicht: true, v: 4.6, ziel: { x: x + sin(a) * 26, z: z + cos(a) * 26 } }); } return true;
  }
  /** doch nicht hochgegangen (Mission beginnt, ins Wasser gerollt): Der Fahrer sitzt wieder drin, sonst stünde der Wagen für immer im Weg */
  _heil(v) { const c = this.ctx.traffic?.carOf?.(v); if (!c || c.off || c.stun < 100) return; c.stun = 1; c.warn = false; v.showDriver = undefined; }
  /** Der brennende Wagen ist hochgegangen: ordentlich rummsen und die Nachbarn anstecken */
  _weiter({ v, x, y, z }) {
    const K = this.brand.get(v); if (!K) return; this.brand.delete(v); const c = this.ctx.traffic?.carOf?.(v); if (c && c.stun > 100) c.stun = 0; /* ab jetzt zählt der Verkehr ihn als Totalschaden und räumt ihn weg */ if (this.ctx.waffe._schule(x, z)) return; const D = hypot(x - this.ctx.player.pos.x, z - this.ctx.player.pos.z); if (D < 400) this.bumm({ x, y, z }, .62, { pilz: K.rest > 3, klang: null, fleck: .8 }); if (v.vel) { v.wake?.(); v.vel.y = min(max(v.vel.y, 11), v.vel.y + rr(3.5, 5.5) * min(1, 1500 / (v.mass || 1500))); if (v.w) { v.w.x += rr(-2, 2); v.w.z += rr(-2, 2); } }
    let n = 2; for (const u of this.ctx.vehicles.list) if (n > 0 && u !== v && u.pos && hypot(u.pos.x - x, u.pos.z - z) < 7.5 && this.zuende(u, rr(.6, 1.8), K)) n--;
  }

  // --- Hubschrauber ---
  /** Ist v der Hubschrauber der Fahndung? Dann stürzt er ab. -> bool */
  absturz(v, vx = 0, vz = 0) {
    const f = this.ctx.traffic?.police?.f; if (!v || this.heli || f?.heli?.v !== v) return false; f.heli = null; f.strahl?.removeFromParent(); f.kreis?.removeFromParent(); f.hT = 75; this.heli = { v, vx: (v.vel?.x ?? 0) * .6 + vx * .12, vy: 2.5, vz: (v.vel?.z ?? 0) * .6 + vz * .12, w: rr(3, 4.4) * (random() < .5 ? -1 : 1), t: 0, r: 0, ton: this.ctx.audio?.play?.('knistern', { pos: v.pos, vol: 1, loop: true }) }; this.ctx.ui.toast?.({ de: aus(LIBELLE) }, { ms: 4200 }); this.ctx.traffic.police.f.tat?.(1); return true;
  }
  _heliTon() { this.heli?.ton?.stop?.(); }
  _heli(dt) {
    const H = this.heli, v = H.v; if (v.removed) { this._heliTon(); this.heli = null; return; } H.t += dt; H.vy = max(-24, H.vy - 9 * dt); H.w *= 1 + dt * .35; const p = v.pos; p.x += H.vx * dt; p.y += H.vy * dt; p.z += H.vz * dt; v.heading += H.w * dt; v.roll = sin(H.t * 5) * .35; v.pitch = -.25 + sin(H.t * 3.3) * .2; v.rpm = max(.3, 1 - H.t * .2); v.vel?.set(H.vx, H.vy, H.vz); H.ton?.setPos?.(p);
    if ((H.r -= dt) <= 0) { H.r = .045; const a = v.heading; this.b.neu({ x: p.x + sin(a) * 2.6 + rr(-.3, .3), y: p.y + 1.6, z: p.z + cos(a) * 2.6 + rr(-.3, .3), vx: rr(-.5, .5), vy: 1, vz: rr(-.5, .5), t: rr(1.4, 2.4), r0: .5, r1: rr(1.2, 1.9), heiss: 1.1, kalt: .5, f: RUSS, weg: .4, schrumpft: true }); }
    const y = this.ctx.world.ground(p.x, p.z, p.y + 1, 1).y; if (p.y > y + .4 && H.t < 14) return; const q = { x: p.x, y: y + .6, z: p.z }; this._heliTon(); this.heli = null; this.ctx.vehicles.remove(v); this.sprengen(q, 8, { kette: 3, brennt: 1 });
  }
  update(dt) {
    const n = this.ctx.time.frame; if (n === this.bildNr || !(dt > 0)) return; this.bildNr = n; dt = min(dt, .1); for (let i = this.spaeter.length - 1; i >= 0; i--) if ((this.spaeter[i].t -= dt) <= 0) this.spaeter.splice(i, 1)[0].f(); if (this.heli) this._heli(dt); for (const v of this.brand.keys()) if (v.removed || !(v.brennt > 0)) { this.brand.delete(v); if (!v.removed && !v.wrack) this._heil(v); } this._dinge(dt); this.b.update(dt); this.o.update(dt);
  }
}

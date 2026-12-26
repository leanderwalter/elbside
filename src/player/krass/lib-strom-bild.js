// Bilder für Kehrwoche und Blitzableiter. Feste Vorräte, keine Lichter, je Klasse ein bis zwei Zeichenaufrufe, nur solange etwas zu sehen ist.
//   Wirbel(ctx)     Luftwirbel vor dem Trichter mit Laub und Zetteln (im Winter Schneeflocken): update(dt, k 0..1, muendung, richtung, gehalten[]), stoss(muendung, richtung) bläst alles wieder hinaus, leer()
//   Blitze(ctx)     gezackte Blitze: strahl(a, b, { dick, aeste, dauer }), glanz(x, y, z, r, dauer), boden(x, y, z, r, dauer), knochen(figur, dauer) Röntgenbild; vor = () => {…} läuft kurz vor dem Zeichnen, dort kurz(a, b, dick) für Funken nur dieses Bildes. update(dt), lebt, leer()
//   Frisuren(ctx, mat)  zu Berge stehende Haare am Kopf einer Figur: setz(figur, gilt), update()
import * as THREE from 'three';
import { gelenk } from '../../life/blut-bild.js';
import { B } from '../../life/people-rig.js';
const { sin, cos, min, max, hypot, random, PI, exp, abs, sqrt } = Math, TAU = PI * 2, V = THREE.Vector3, rr = (a, b) => a + random() * (b - a), ss = (a, b, v) => { v = min(1, max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const X = new V(), Y = new V(), P = new V(), Q = new V(), OBEN = new V(0, 1, 0), QU = new THREE.Quaternion(), EU = new THREE.Euler(), MA = new THREE.Matrix4(), MB = new THREE.Matrix4(), SK = new V(), NULL = new THREE.Matrix4().makeScale(0, 0, 0), FA = new THREE.Color();

// ---------- Luftwirbel ----------
const LANG = 12, NB = 96, NG = 34;
const LAUB = { sommer: ['#4f8a3a', '#7ba644', '#c9b03e', '#a8702c', '#8a5226', '#f1ead8', '#f1ead8', '#d9c9a4'], winter: ['#ffffff', '#f2f7ff', '#e6eefb', '#ffffff', '#f7fbff', '#a8702c', '#8a5226', '#f1ead8'] };
export class Wirbel {
  constructor(ctx) {
    this.ctx = ctx; const g = new THREE.PlaneGeometry(1, 1, 40, 26), P0 = g.attributes.position; for (let i = 0; i < P0.count; i++) P0.setXYZ(i, P0.getX(i) + .5, P0.getY(i) + .5, 0); g.deleteAttribute('normal'); g.deleteAttribute('uv');
    this.u = { uM: { value: new V() }, uZ: { value: new V(0, 0, -1) }, uX: { value: new V(1, 0, 0) }, uY: { value: new V(0, 1, 0) }, uK: { value: 0 }, uT: { value: 0 }, uS: { value: 1 }, uL: ctx.vehicles?.fx?.pu?.uL ?? { value: new THREE.Color(.7, .7, .7) } };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `uniform vec3 uM, uZ, uX, uY; uniform float uT, uS; varying vec2 vP; varying float vR; void main() { float a = position.x * 6.28318, t = position.y, d = t * t * .55 + t * .45, r = ( .13 + 2.95 * pow( d, 1.12 ) ) * ( 1. + .07 * sin( a * 3. + uT * 9. - d * 14. ) + .05 * sin( a * 5. - uT * 13. ) ) * uS; vec3 n = uX * cos( a ) + uY * sin( a ), p = uM + uZ * ( d * ${LANG}. ) + n * r + ( uX * sin( uT * 3.1 + d * 5. ) + uY * cos( uT * 2.6 + d * 5. ) ) * d * .3;
        vP = vec2( position.x, d ); vR = abs( dot( normalize( cameraPosition - p ), n ) ); gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. ); }`,
      fragmentShader: `uniform float uK, uT; uniform vec3 uL; varying vec2 vP; varying float vR;
        float h( vec2 p, float n ) { p.x = mod( p.x, n ); return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); } float ra( vec2 p, float n ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h( i, n ), h( i + vec2( 1., 0. ), n ), f.x ), mix( h( i + vec2( 0., 1. ), n ), h( i + 1., n ), f.x ), f.y ); }
        void main() { float d = vP.y, tw = 1.9 / ( d + .22 ) - uT * 2.1, a = fract( vP.x + tw * .22 ), l = log( d + .06 ) * 2.6 + uT * 5.2; float s = ra( vec2( a * 9., l * .8 ), 9. ) * .6 + ra( vec2( a * 26., l * 1.3 ), 26. ) * .4, b = ra( vec2( a * 6. + 3., l * .55 + 9. ), 6. );
          float hell = smoothstep( .5, .7, s ), dreck = smoothstep( .52, .8, b ) * ( 1. - hell ), rand = smoothstep( .0, .006, d ) * ( 1. - smoothstep( .55, .98, d ) ), q = mix( .9, .5, smoothstep( .1, .9, vR ) ); float A = hell * .85 * q, C = dreck * .5 * q; float al = ( A + C ) * rand * uK; if ( al < .004 ) discard;
          vec3 f = uL * ( vec3( 1.25, 1.3, 1.36 ) * A + vec3( .55, .47, .36 ) * C ) / max( A + C, .001 ); gl_FragColor = vec4( f, 1. );
#include <tonemapping_fragment>
#include <colorspace_fragment>
          gl_FragColor = vec4( gl_FragColor.rgb * al, al ); }` }); m.name = 'sauger:wirbel';
    const w = this.w = new THREE.Group(); w.name = 'sauger:wind'; const n = this.netz = new THREE.Mesh(g, m); n.name = 'sauger:wirbel'; n.frustumCulled = false; n.renderOrder = 5; n.raycast = () => {}; n.visible = false;
    // Ein Blatt mit Knick in der Mitte; als Flocke oder Zettel tut es das auch
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.5, .26, .1, -.12, 0, 0, 0, .2, .08, .26, 0, 0, .5, -.2, .08, .26, -.26, .1, -.12], 3)); f.setIndex([0, 2, 1, 1, 2, 3, 3, 2, 4, 4, 2, 5, 5, 2, 6, 6, 2, 0]); f.computeVertexNormals();
    const L = this.laub = new THREE.InstancedMesh(f, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), NB); L.material.name = 'sauger:laub'; L.name = 'sauger:laub'; L.frustumCulled = false; L.castShadow = L.receiveShadow = false; L.raycast = () => {}; L.visible = false; L.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.winter = !!ctx.edition?.winter; const FL = LAUB[this.winter ? 'winter' : 'sommer'];
    this.b = Array.from({ length: NB }, (_, i) => { L.setColorAt(i, FA.set(FL[i % FL.length]).multiplyScalar(rr(.8, 1.1))); L.setMatrixAt(i, NULL); const papier = i % 8 > 4 && !this.winter; return { t: 0, a: 0, da: 0, r: 0, s: 0, gr: this.winter && i % 8 < 5 ? rr(.03, .075) : papier ? rr(.13, .22) : rr(.09, .19), x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, p: random() * TAU, w: rr(5, 13), frei: 0, an: false }; }); w.add(n, L); ctx.scene.add(w); ctx.programme?.vorrat?.(w); this.zeit = 0; this.druck = 0;
  }
  leer() { this.netz.visible = this.laub.visible = false; for (const b of this.b) { b.an = false; b.frei = 0; } }
  stoss(M, F) { this.druck = 1; for (const b of this.b) if (b.an) { const v = rr(6, 17); b.frei = rr(.7, 1.5); b.vx = F.x * v + rr(-3, 3); b.vy = F.y * v + rr(-1, 4); b.vz = F.z * v + rr(-3, 3); } }
  update(dt, k, M, Z, l) {
    this.zeit += dt; const U = this.u, L = this.laub; U.uK.value = min(1, k * 1.15); U.uT.value = this.zeit % 1000; U.uS.value = .55 + .45 * k; U.uM.value.copy(M); U.uZ.value.copy(Z); X.crossVectors(Z, OBEN).normalize(); Y.crossVectors(X, Z); U.uX.value.copy(X); U.uY.value.copy(Y); this.netz.visible = k > .02; let n = 0; const fest = l.filter ? l : []; let nf = 0; for (const D of fest) if (D.fest) nf++;
    for (let i = 0; i < NB; i++) {
      const b = this.b[i]; if (b.frei > 0) { b.frei -= dt; const z = exp(-1.6 * dt); b.vx *= z; b.vy = b.vy * z - 3 * dt; b.vz *= z; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.frei <= 0) b.an = false; }
      else {
        if (!b.an) { if (k > .35 && random() < dt * 5) { b.an = true; b.t = rr(.75, 1); b.a = random() * TAU; b.r = rr(.35, 1.05); b.s = rr(.55, 1.15); b.da = rr(4, 8); } else { if (b.war) { L.setMatrixAt(i, NULL); b.war = false; } continue; } }
        const D = nf && i % 3 === 0 ? fest[i / 3 % fest.length | 0] : null; if (D?.fest) { b.a += dt * b.da; const r = min(D.r, 3.2) + .3 + b.r * .5; b.x += (D.p.x + (X.x * cos(b.a) + Z.x * sin(b.a)) * r - b.x) * min(1, dt * 7); b.y += (D.p.y + sin(b.a * 1.7 + b.p) * (D.h + .4) - b.y) * min(1, dt * 7); b.z += (D.p.z + (X.z * cos(b.a) + Z.z * sin(b.a)) * r - b.z) * min(1, dt * 7); if (k < .3) b.an = false; }
        else { b.t -= dt * b.s * (.5 + .9 * (1 - b.t)); b.a += dt * b.da * (.6 + .9 / (b.t + .25)); if (b.t < .02 || k < .25) { b.an = false; b.t = 0; } const d = b.t, r = (.12 + 2.7 * d ** 1.25) * b.r; b.x = M.x + Z.x * d * LANG + (X.x * cos(b.a) + Y.x * sin(b.a)) * r; b.y = M.y + Z.y * d * LANG + (X.y * cos(b.a) + Y.y * sin(b.a)) * r; b.z = M.z + Z.z * d * LANG + (X.z * cos(b.a) + Y.z * sin(b.a)) * r; }
      }
      n++; b.war = true; b.p += dt * b.w; const g = b.gr * (b.frei > 0 ? min(1, b.frei * 4) : min(1, .25 + b.t * 3)); EU.set(b.p, b.p * .7, b.p * 1.3); L.setMatrixAt(i, MA.compose(P.set(b.x, b.y, b.z), QU.setFromEuler(EU), SK.setScalar(g)));
    }
    L.visible = n > 0; if (n) { L.instanceMatrix.needsUpdate = true; }
  }
}

// ---------- Blitze ----------
const NS = 760, NQ = 18, JE = 112, LINIE = 0, GLANZ = 1, BODEN = 2, KNOCHEN = 3, SCHAEDEL = 4, DUNKEL = 5;
const GERIPPE = [[B.hips, B.spine], [B.spine, B.chest], [B.chest, B.neck], [B.chest, B.uaR], [B.chest, B.uaL], [B.uaR, B.laR], [B.laR, B.haR], [B.uaL, B.laL], [B.laL, B.haL], [B.hips, B.thR], [B.hips, B.thL], [B.thR, B.shR], [B.shR, B.ftR], [B.thL, B.shL], [B.shL, B.ftL]], GE = [...new Set(GERIPPE.flat()), B.head];
export class Blitze {
  constructor(ctx) {
    this.ctx = ctx; const g = this.g = new THREE.InstancedBufferGeometry(), e = new THREE.PlaneGeometry(2, 2); g.index = e.index; g.setAttribute('position', e.attributes.position); g.boundingSphere = new THREE.Sphere(new V(), 1e6); g.instanceCount = 0; for (const n of ['iA', 'iB', 'iC']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(NS * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
    // iA Anfang (Ort), Breite · iB Ende, Art · iC Deckung, Alter 0..1, Zufall, Helligkeit
    const m = this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 iA, iB, iC; varying vec2 vQ; varying vec4 vC; varying float vK; void main() { vQ = position.xy; vC = iC; vK = iB.w; vec4 m;
        if ( vK > .5 && vK < 1.5 || vK > 3.5 && vK < 4.5 ) { m = viewMatrix * vec4( iA.xyz, 1. ); float w = vK > 3. ? 0. : iC.z * 6.28; m.xy += mat2( cos( w ), sin( w ), - sin( w ), cos( w ) ) * position.xy * iA.w; }
        else if ( vK > 1.5 && vK < 2.5 ) { m = viewMatrix * vec4( iA.xyz + vec3( position.x, 0., position.y ) * iA.w, 1. ); float l = length( m.xyz ); m.xyz *= 1. - clamp( .06 + l * .02, .08, .6 ) / max( l, 1. ); }
        else { vec4 a = viewMatrix * vec4( iA.xyz, 1. ), b = viewMatrix * vec4( iB.xyz, 1. ); vec3 d = b.xyz - a.xyz; float w = max( iA.w, - mix( a.z, b.z, .5 ) * ( vK < .5 ? .0052 : .001 ) ); d /= max( length( d ), 1e-4 ); vec3 s = normalize( cross( d, a.xyz ) + vec3( 1e-5, 0., 0. ) ); m = mix( a, b, position.x * .5 + .5 ); m.xyz += d * position.x * w * ( vK < .5 ? .16 : .55 ) + s * position.y * w; }
        if ( vK > 2.5 ) { float l = length( m.xyz ); m.xyz *= 1. - min( .5, .5 * l ) / l; } gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying vec2 vQ; varying vec4 vC; varying float vK; float kr( vec2 p, float r ) { return length( p ) - r; }
        void main() { float a = 0., q = vC.y; vec3 f = vec3( 0. ); vec3 blau = mix( vec3( .16, .5, 1.6 ), vec3( .55, .16, 1.35 ), q );
          if ( vK < .5 ) { float d = abs( vQ.y ), k = 1. - smoothstep( mix( .13, .05, q ), mix( .22, .12, q ), d ), h = pow( 1. - d, 2.2 ); a = max( k, h * .7 ) * vC.x; f = mix( blau * ( .55 + h ), vec3( 2.6, 2.9, 3.4 ), k ) * vC.w; }
          else if ( vK < 1.5 ) { float r = length( vQ ), w = atan( vQ.y, vQ.x ), z = .42 + .58 * pow( abs( sin( w * 3.5 + vC.z * 40. ) ), 6. ), st = ( 1. - smoothstep( 0., z, r ) ), h = pow( max( 0., 1. - r ), 2.4 ); a = max( st * st, h * .8 ) * vC.x; f = mix( blau * 1.1, vec3( 2.8, 3., 3.4 ), smoothstep( .15, .6, st * st + h * .35 ) ) * vC.w; }
          else if ( vK < 2.5 ) { float r = length( vQ ), h = pow( max( 0., 1. - r ), 2. ); a = h * vC.x * .75; f = blau * 1.3 * vC.w; gl_FragColor = vec4( f, 1. );
#include <tonemapping_fragment>
#include <colorspace_fragment>
            gl_FragColor = vec4( gl_FragColor.rgb * a, a * .25 ); return; }
          else if ( vK < 3.5 ) { float d = abs( vQ.y ), e = abs( vQ.x ), b = mix( .3, .62, smoothstep( .62, .92, e ) ); a = ( 1. - smoothstep( b, b + .12, d ) ) * ( 1. - smoothstep( .93, 1., e ) ) * vC.x; f = vec3( 1.9, 2., 2.05 ); }
          else if ( vK < 4.5 ) { vec2 p = vQ; float k = min( kr( p * vec2( 1., 1.08 ) - vec2( 0., .2 ), .68 ), max( abs( p.x ) - .36, abs( p.y + .52 ) - .3 ) ), o = min( kr( vec2( abs( p.x ) - .29, p.y - .1 ), .2 ), kr( ( p - vec2( 0., -.2 ) ) * vec2( 1.4, 1. ), .1 ) ), z = max( abs( p.y + .62 ) - .15, abs( abs( fract( p.x * 4.5 ) - .5 ) - .5 ) - .07 ); float rand = 1. - smoothstep( .06, .14, k ); a = rand * vC.x; f = mix( vec3( 1.9, 2., 2.05 ), vec3( .01, .015, .05 ), max( smoothstep( 0., .05, k ), max( 1. - smoothstep( 0., .05, o ), step( z, 0. ) * step( abs( p.x ), .36 ) ) ) ); }
          else { float d = abs( vQ.y ); a = ( 1. - smoothstep( .8, 1., d ) ) * ( 1. - smoothstep( .85, 1., abs( vQ.x ) ) ) * vC.x * .93; f = vec3( .012, .02, .09 ); }
          if ( a < .004 ) discard; gl_FragColor = vec4( f, 1. );
#include <tonemapping_fragment>
#include <colorspace_fragment>
          gl_FragColor = vec4( gl_FragColor.rgb * a, a ); }` }); m.name = 'blitz:strahl';
    const o = this.netz = new THREE.Mesh(g, m); o.name = 'blitz:strahl'; o.frustumCulled = false; o.renderOrder = 7; o.raycast = () => {}; o.visible = false; o.castShadow = o.receiveShadow = false; ctx.scene.add(o); ctx.programme?.vorrat?.(o);
    this.l = Array.from({ length: NQ }, () => ({ t: 1e9, dauer: 0, nach: 0, n: 0, d: new Float32Array(JE * 7), a: new V(), b: new V(), an: null, dick: 0, aeste: 0, neu: 0 })); this.i = 0; this.g1 = Array.from({ length: 26 }, () => ({ t: 1e9, d: 1, x: 0, y: 0, z: 0, r: 0, k: 1, s: 0 })); this.gi = 0; this.fig = []; this.vor = null; this.dauernd = false; this.n = 0; this.pt = new Float32Array(33 * 3); this.pu = new Float32Array(33 * 3);
    const ich = this, auf = o.updateMatrixWorld; o.updateMatrixWorld = function (f) { ich._malen(); auf.call(this, f); };
  }
  get lebt() { return this.l.some((q) => q.t < q.dauer + q.nach) || this.g1.some((q) => q.t < q.d) || this.fig.length > 0; }
  leer() { for (const q of this.l) q.t = 1e9; for (const q of this.g1) q.t = 1e9; this.fig.length = 0; this.netz.visible = false; }
  /** an: () -> Vector3 | null, wohin das Ende mitläuft */
  strahl(a, b, { dick = .16, aeste = 5, dauer = .2, nach = .42, an = null, von = null } = {}) { const q = this.l[this.i]; this.i = (this.i + 1) % NQ; q.a.copy(a); q.b.copy(b); q.dick = dick; q.aeste = aeste; q.dauer = dauer; q.nach = nach; q.an = an; q.von = von; q.t = 0; q.neu = 0; q.muss = true; return q; }
  /** folgt: (o) => Ort, dann hängt der Schein an der Mündung */
  glanz(x, y, z, r, d = .16, k = GLANZ, folgt = null) { const q = this.g1[this.gi]; this.gi = (this.gi + 1) % this.g1.length; q.t = 0; q.d = d; q.x = x; q.y = y; q.z = z; q.r = r; q.k = k; q.s = random(); q.folgt = folgt; }
  boden(x, y, z, r, d = .5) { this.glanz(x, y, z, r, d, BODEN); }
  knochen(f, dauer, gilt = () => true) { if (this.fig.length < 6 && f?.bones && f.body?.bind) this.fig.push({ f, t: 0, d: dauer, gilt }); }

  /** Zickzack durch Halbieren: grob weit draußen, fein nah dran */
  _weg(p, ax, ay, az, bx, by, bz, st, wild) {
    const N = 1 << st; p[0] = ax; p[1] = ay; p[2] = az; p[N * 3] = bx; p[N * 3 + 1] = by; p[N * 3 + 2] = bz; let w = wild; for (let s = N; s > 1; s >>= 1, w *= .54) for (let i = s >> 1; i < N; i += s) { const l = (i - (s >> 1)) * 3, r = (i + (s >> 1)) * 3, m = i * 3; p[m] = (p[l] + p[r]) / 2 + rr(-w, w); p[m + 1] = (p[l + 1] + p[r + 1]) / 2 + rr(-w, w) * .85; p[m + 2] = (p[l + 2] + p[r + 2]) / 2 + rr(-w, w); } return N;
  }
  _zacken(q) {
    const { a, b, d } = q, L = max(.05, a.distanceTo(b)), st = L > 14 ? 5 : L > 3 ? 4 : 3; let k = 0; const seg = (x, y, z, u, v, w, g) => { if (k >= JE) return; const o = k++ * 7; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = u; d[o + 4] = v; d[o + 5] = w; d[o + 6] = g; }, p = this.pt, r = this.pu, N = this._weg(p, a.x, a.y, a.z, b.x, b.y, b.z, st, min(1.5, .05 + L * .075)); for (let i = 0; i < N; i++) { const o = i * 3; seg(p[o], p[o + 1], p[o + 2], p[o + 3], p[o + 4], p[o + 5], 1); }
    for (let j = 0; j < q.aeste; j++) { const i = 1 + random() * (N - 2) | 0, o = i * 3, l = L * rr(.09, .24) + .25; Q.set(p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2]).normalize(); Q.x += rr(-.95, .95); Q.y += rr(-.8, .7); Q.z += rr(-.95, .95); Q.normalize().multiplyScalar(l); const x = p[o] + Q.x, y = max(p[o + 1] + Q.y, min(a.y, b.y) - 1), z = p[o + 2] + Q.z, M = this._weg(r, p[o], p[o + 1], p[o + 2], x, y, z, 3, l * .13); for (let e = 0; e < M; e++) { const c = e * 3; seg(r[c], r[c + 1], r[c + 2], r[c + 3], r[c + 4], r[c + 5], .55 * (1 - e / M) + .12); }
      if (random() < .6) { const c = (3 + random() * 3 | 0) * 3; seg(r[c], r[c + 1], r[c + 2], r[c] + Q.z * .3 + rr(-.2, .2), r[c + 1] + rr(-.3, .3) * l, r[c + 2] - Q.x * .3 + rr(-.2, .2), .2); } } q.n = k;
  }
  update(dt) {
    for (const q of this.l) if (q.t < q.dauer + q.nach) { q.t += dt; if (q.t < q.dauer && (q.neu -= dt) <= 0) { q.neu = .042; q.muss = true; } } for (const q of this.g1) if (q.t < q.d) q.t += dt; for (let i = this.fig.length - 1; i >= 0; i--) { const k = this.fig[i]; if ((k.t += dt) > k.d || !k.gilt()) this.fig.splice(i, 1); } this.netz.visible = this.dauernd || this.lebt; this.frisch = true;
  }
  _setz(ax, ay, az, w, bx, by, bz, art, al, alter, s = 0, hell = 1) { if (this.n >= NS) return; const A = this.g.attributes, o = this.n++ * 4; const a = A.iA.array, b = A.iB.array, c = A.iC.array; a[o] = ax; a[o + 1] = ay; a[o + 2] = az; a[o + 3] = w; b[o] = bx; b[o + 1] = by; b[o + 2] = bz; b[o + 3] = art; c[o] = al; c[o + 1] = alter; c[o + 2] = s; c[o + 3] = hell; }
  /** Funke, der nur in diesem Bild zu sehen ist (aus vor() gerufen) */
  kurz(a, b, dick = .012, st = 3) { const N = this._weg(this.pt, a.x, a.y, a.z, b.x, b.y, b.z, st, a.distanceTo(b) * .17), p = this.pt; for (let i = 0; i < N; i++) { const o = i * 3; this._setz(p[o], p[o + 1], p[o + 2], dick * 6.5, p[o + 3], p[o + 4], p[o + 5], LINIE, .95, .1); } }
  _malen() {
    if (!this.netz.visible || !this.frisch) return; this.frisch = false; this.n = 0; // erst jetzt steht die Figur dieses Bildes, also auch die Mündung
    for (const q of this.l) if (q.muss && q.t < q.dauer + q.nach) { q.muss = false; if (q.von) q.von(q.a); if (q.an) q.an(q.b); this._zacken(q); } for (const q of this.g1) if (q.folgt && q.t < q.d) { q.folgt(P); q.x = P.x; q.y = P.y; q.z = P.z; }
    for (const q of this.g1) if (q.t < q.d && q.k === BODEN) { const u = q.t / q.d; this._setz(q.x, q.y, q.z, q.r, 0, 0, 0, BODEN, (1 - u) ** 1.5, u, 0, 1); }
    for (const k of this.fig) { const an = (k.t * 9 | 0) % 2 === 0 || k.t > k.d - .12; if (!an) continue; const s = k.f.scale ?? 1; for (const i of GE) gelenk(k.f, i, (this.ge ??= {})[i] ??= new V()); const G = this.ge; for (const [a, b] of GERIPPE) { const u = G[a], v = G[b]; this._setz(u.x, u.y, u.z, (b === B.chest || b === B.spine ? .2 : .115) * s, v.x, v.y, v.z, DUNKEL, 1, 0); } const h = G[B.head]; Q.subVectors(h, G[B.neck]).normalize().multiplyScalar(.1 * s); this._setz(h.x + Q.x, h.y + Q.y, h.z + Q.z, .2 * s, 0, 0, 0, SCHAEDEL, 1, 0); for (const [a, b] of GERIPPE) { const u = G[a], v = G[b]; this._setz(u.x, u.y, u.z, .07 * s, v.x, v.y, v.z, KNOCHEN, 1, 0); }
      Q.subVectors(G[B.uaR], G[B.uaL]).multiplyScalar(.42); const c = G[B.chest], w = G[B.spine]; for (let i = 0; i < 4; i++) { const t = -.35 + i * .3, x = c.x + (w.x - c.x) * t, y = c.y + (w.y - c.y) * t, z = c.z + (w.z - c.z) * t, e = 1 - i * .12; this._setz(x - Q.x * e, y - Q.y * e, z - Q.z * e, .038 * s, x + Q.x * e, y + Q.y * e, z + Q.z * e, KNOCHEN, 1, 0); } }
    for (const q of this.l) { if (q.t >= q.dauer + q.nach) continue; const u = q.t < q.dauer ? 0 : (q.t - q.dauer) / q.nach, al = u ? (1 - u) ** 1.7 : 1, w = q.dick * (u ? .8 - .35 * u : 1) * 4.6; for (let i = 0, d = q.d; i < q.n; i++) { const o = i * 7, g = d[o + 6]; if (u && g < .3 && u > .4) continue; this._setz(d[o], d[o + 1], d[o + 2], w * (.3 + .7 * g), d[o + 3], d[o + 4], d[o + 5], LINIE, al * (.45 + .55 * g), u ? .25 + u * .75 : 0, 0, u ? 1 - u * .5 : 1.15); } }
    for (const q of this.g1) if (q.t < q.d && q.k === GLANZ) { const u = q.t / q.d; this._setz(q.x, q.y, q.z, q.r * (.75 + u * .5), 0, 0, 0, GLANZ, (1 - u) ** 1.4, u, q.s, 1.1); }
    if (this.vor) this.vor(this); const n = this.n; this.g.instanceCount = n; for (const k of ['iA', 'iB', 'iC']) { const a = this.g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, max(4, n * 4)); a.needsUpdate = true; }
  }
}

// ---------- Haare zu Berge ----------
const NF = 12;
export class Frisuren {
  constructor(ctx, mat) {
    const l = []; for (let i = 0; i < 46; i++) { const h = i / 46, y = 1 - h * 1.12, a = i * 2.39996, r = sqrt(max(0, 1 - y * y)), d = new V(cos(a) * r, y, sin(a) * r + .1); if (d.z < -.55 && y < .5) continue; const L = rr(.13, .25) * (.7 + .5 * max(0, y)), g = new THREE.ConeGeometry(.0155, L, 4, 1, true).translate(0, L / 2, 0); g.applyQuaternion(QU.setFromUnitVectors(OBEN, P.copy(d).add(Q.set(rr(-.2, .2), rr(0, .3), rr(-.2, .2))).normalize())); g.translate(d.x * .088, d.y * .1 + .1, d.z * .1 + .012); l.push(g); }
    let n = 0; for (const g of l) n += g.index.count; const p = new Float32Array(n * 3), no = new Float32Array(n * 3), c = new Float32Array(n * 4); let k = 0; for (const g0 of l) { const g = g0.toNonIndexed(), q = g.attributes.position; p.set(q.array, k * 3); no.set(g.attributes.normal.array, k * 3); for (let i = 0; i < q.count; i++) c.set([.018, .015, .014, .8], (k + i) * 4); k += q.count; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 4));
    const o = this.netz = new THREE.InstancedMesh(g, mat, NF); o.name = 'blitz:haare'; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; o.raycast = () => {}; o.visible = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < NF; i++) o.setMatrixAt(i, NULL); this.l = Array.from({ length: NF }, () => ({ f: null, gilt: null, t: 0 })); this.i = 0; ctx.scene.add(o); ctx.programme?.vorrat?.(o); this.ctx = ctx;
    const ich = this, auf = o.updateMatrixWorld; o.updateMatrixWorld = function (f) { ich._malen(); auf.call(this, f); };
  }
  setz(f, gilt) { if (!f?.bones || !f.body?.bind) return; const q = this.l[this.i]; this.i = (this.i + 1) % NF; q.f = f; q.gilt = gilt; q.t = 0; this.netz.visible = true; }
  get lebt() { return this.l.some((q) => q.f); }
  leer() { for (const q of this.l) q.f = null; this.netz.visible = false; }
  update(dt) { let n = 0; for (const q of this.l) if (q.f) { q.t += dt; if (!q.gilt()) q.f = null; else n++; } this.netz.visible = n > 0; }
  _malen() { if (!this.netz.visible) return; for (let i = 0; i < NF; i++) { const q = this.l[i], f = q.f; if (!f) { this.netz.setMatrixAt(i, NULL); continue; } const b = B.head, d = f.body.bind, s = min(1, q.t * 9) * (1 + .5 * exp(-q.t * 6) * sin(q.t * 40)) + .001; f.in.updateWorldMatrix(true, false); MA.fromArray(f.bones, b * 16).premultiply(f.in.matrixWorld).multiply(MB.makeTranslation(d[b * 3], d[b * 3 + 1], d[b * 3 + 2])); MA.multiply(MB.makeScale(1, s, 1)); this.netz.setMatrixAt(i, MA); } this.netz.instanceMatrix.needsUpdate = true; }
}

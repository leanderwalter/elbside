// Feuer, Rauch, Dampf, Funken und Mündungsblitze der groben Waffen: alles aus einem Vorrat in einem Zeichenaufruf, Form und Farbe rechnet die Grafikkarte aus Rauschen, ohne ein einziges neues Licht.
//   const G = new Glut(ctx, 'flammen', 420)    G.netz hängt schon in der Szene; G.vor = () => {…} läuft kurz vor dem Zeichnen, wenn die Figur dieses Bildes steht
//   G.neu({ art, x, y, z, vx, vy, vz, t Leben s, g0, g1 Größe m, zug Bremse, auf Auftrieb m/s², a Deckung, hell 0 Ruß … 1 Dampf, warm 0..1, boden Höhe, wand { x, y, z, nx, ny, nz } })
//   G.setz(art, x, y, z, gr, k, seed, a, ax, ay, az, w)   nur für dieses Bild, in vor() gerufen: unten = Böden und Scheine, oben = Zungen und Strahlen
//   G.schritt(dt), G.leer(), G.lebt
// brenne(ctx, v): zündet ein Fahrzeug an, wenn man das darf. meins(ctx, v): gehört dem Spieler, geht nicht kaputt
import * as THREE from 'three';
const { min, max, sqrt, exp, random, cos, sin, PI } = Math;
export const rr = (a, b) => a + random() * (b - a), aus = (l) => l[random() * l.length | 0];
export const RAUCH = 0, FEUER = 1, ZUNGE = 2, FUNKE = 3, BRAND = 4, SCHEIN = 5, BLITZ = 6, STRAHL = 7;

/** Rauschen, das an den Rändern aufgeht: vier Lagen, zwei Kanäle */
function rauschen() {
  const N = 128, d = new Uint8Array(N * N * 4); let s = 4711; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, F = [new Float32Array(N * N), new Float32Array(N * N)];
  for (const f of F) for (let o = 4, g = .5; o <= 64; o *= 2, g *= .52) { const q = Float32Array.from({ length: o * o }, r), ss = (t) => t * t * (3 - 2 * t); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * o / N, v = y * o / N, i = u | 0, j = v | 0, a = ss(u - i), b = ss(v - j), i1 = (i + 1) % o, j1 = (j + 1) % o; f[y * N + x] += g * ((q[j * o + i] * (1 - a) + q[j * o + i1] * a) * (1 - b) + (q[j1 * o + i] * (1 - a) + q[j1 * o + i1] * a) * b); } }
  F.forEach((f, k) => { let a = 9, b = -9; for (const v of f) { a = min(a, v); b = max(b, v); } for (let i = 0; i < f.length; i++) d[i * 4 + k] = (f[i] - a) / (b - a) * 255; }); const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
let stoff = null;
function material(ctx) {
  if (stoff) return stoff; const m = stoff = new THREE.ShaderMaterial({ uniforms: { uN: { value: rauschen() }, uT: { value: 0 }, uL: ctx.vehicles?.fx?.pu?.uL ?? { value: new THREE.Color(.6, .6, .6) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
    // iA Ort, Größe · iB Alter 0..1, Zufall, Art, Deckung · iC Achse oder Normale, Zusatz (hell, warm, Breite)
    vertexShader: `attribute vec4 iA, iB, iC; varying vec2 vQ; varying vec4 vB; varying float vW, vN;
      void main() { float art = iB.z; vec2 q = position.xy * 2.; vQ = q; vB = iB; vW = iC.w; vec4 m;
        if ( art > 3.5 && art < 5.5 ) { vec3 n = normalize( iC.xyz ), u = normalize( cross( n, abs( n.y ) > .8 ? vec3( 0., 0., 1. ) : vec3( 0., 1., 0. ) ) ), w = cross( n, u ); float a = iB.y * 6.28; vec2 p = mat2( cos( a ), - sin( a ), sin( a ), cos( a ) ) * q; m = viewMatrix * vec4( iA.xyz + ( u * p.x + w * p.y ) * iA.w, 1. ); float l = length( m.xyz ); m.xyz *= 1. - clamp( .06 + l * .022, .08, .7 ) / max( l, 1. ); }
        else if ( art > 1.5 && art < 2.5 ) { m = viewMatrix * vec4( iA.xyz, 1. ); vec3 o = ( viewMatrix * vec4( iC.xyz + vec3( 0., 1., 0. ), 0. ) ).xyz; m.xyz += normalize( cross( o, m.xyz ) ) * q.x * iA.w * .42 + o * ( q.y * .5 + .5 ) * iA.w; }
        else { vec3 ax = ( viewMatrix * vec4( iC.xyz, 0. ) ).xyz; m = viewMatrix * vec4( iA.xyz, 1. ); if ( dot( ax, ax ) > 1e-8 ) m.xyz += ax * position.x + normalize( cross( ax, m.xyz ) ) * position.y * max( iA.w, - m.z * .0018 ); else { float a = iB.y * 6.28 + iB.x * ( iB.y - .5 ) * 3.; m.xy += mat2( cos( a ), sin( a ), - sin( a ), cos( a ) ) * q * iA.w * .5; } }
        vN = smoothstep( .25, 1.1, - m.z ); gl_Position = projectionMatrix * m; }`,
    fragmentShader: `uniform sampler2D uN; uniform float uT; uniform vec3 uL; varying vec2 vQ; varying vec4 vB; varying float vW, vN;
      vec3 glut( float t ) { vec3 a = vec3( .42, .025, .0 ), b = vec3( 1.7, .2, .012 ), c = vec3( 3.3, 1.12, .07 ), d = vec3( 5.4, 3.6, 1.1 ); return t < .33 ? mix( a, b, t * 3. ) : t < .66 ? mix( b, c, t * 3. - 1. ) : mix( c, d, min( 1., t * 3. - 2. ) ); }
      float stufen( float t ) { float f = t * 4.; return mix( t, ( floor( f ) + smoothstep( .35, .65, fract( f ) ) ) / 4., .65 ); }
      void main() { float k = vB.x, s = vB.y, art = vB.z, al = vB.a * vN, r = dot( vQ, vQ ); vec4 c = vec4( 0. );
        if ( art < .5 ) { if ( r > 1. ) discard; vec2 p = vQ * .19 + vec2( s * 7.3, s * 3.7 - k * .16 ); vec2 w = texture2D( uN, p * 1.4 ).rg - .5; float n = texture2D( uN, p + w * .16 ).r, e = ( 1. - r ) * 1.25 + ( n - .5 ) * 1.35 - .22 - k * .3, a = smoothstep( 0., .5, e ) * al * smoothstep( 0., .1, k ) * ( 1. - k * k ); float h = max( vW, 0. ); vec3 f = uL * mix( vec3( .055, .05, .048 ), vec3( .95, .97, 1. ), h ) * ( .72 + .5 * n + .16 * vQ.y ); f += glut( .36 ) * .42 * max( 0., 1. - k * 4.5 ) * ( 1. - h ) * smoothstep( .5, .85, n - vQ.y * .22 ); c = vec4( f * a, a ); }
        else if ( art < 1.5 ) { if ( r > 1. ) discard; vec2 p = vQ * .17 + vec2( s * 5.1, s * 8.7 + k * .22 ); vec2 w = texture2D( uN, p * 1.5 + uT * .06 ).rg - .5; float n = texture2D( uN, p + w * .2 ).r, e = ( 1. - r ) * 1.2 + ( n - .5 ) * 1.75 - mix( .02, 1.05, k * k ), a = smoothstep( 0., .2, e ) * al, t = stufen( clamp( e * .95 * ( 1. - k * .62 ) + .06, 0., 1. ) ), q = smoothstep( .5, .95, k + ( .5 - n ) * .3 ); vec3 f = mix( glut( t ), uL * .05 + glut( t * .25 ) * .25, q ); c = vec4( f * a, a * mix( .58, .92, q ) ); }
        else if ( art < 2.5 ) { float y = vQ.y * .5 + .5, n = texture2D( uN, vec2( vQ.x * .14 + s * 9., y * .34 - uT * ( .85 + s * .3 ) ) ).r, m = texture2D( uN, vec2( vQ.x * .3 + s * 4., y * .6 - uT * 1.5 ) ).g, x = vQ.x + ( n - .5 ) * 1.25 * y, b = ( .82 - .72 * y ) * smoothstep( - .04, .16, y ), e = 1. - abs( x ) / max( .05, b ) + ( m - .5 ) * .7 * y - y * .22, a = smoothstep( 0., .26, e ) * al * smoothstep( 0., .06, y ), t = stufen( clamp( e * ( 1.12 - y * .62 ) + .1, 0., 1. ) ); vec3 f = vW < -.5 ? mix( vec3( .05, .22, 1.5 ), vec3( .7, 1.7, 3.4 ), t ) : glut( t ); c = vec4( f * a, a * .35 ); }
        else if ( art < 3.5 ) { float a = pow( max( 0., 1. - abs( vQ.y ) ), 1.6 ) * smoothstep( - 1., .55, vQ.x ) * smoothstep( 1., .8, vQ.x ) * al; c = vec4( mix( glut( .62 ), glut( 1. ), max( 0., vW ) ) * a, a * .2 ); }
        else if ( art < 4.5 ) { if ( r > 1. ) discard; float n = texture2D( uN, vQ * .23 + s * 6. ).r, m = texture2D( uN, vQ * .5 - s * 3. + uT * .02 ).g, e = 1. - sqrt( r ) + ( n - .5 ) * .75, a = smoothstep( .04, .4, e ) * al * .88, g = max( 0., vW ) * smoothstep( .5, .78, m + e * .3 ) * smoothstep( .1, .4, e ) * ( .75 + .25 * sin( uT * 6. + m * 30. ) ); c = vec4( uL * vec3( .02, .018, .017 ) * a + glut( .42 ) * g * al, a ); }
        else if ( art < 5.5 ) { if ( r > 1. ) discard; float a = pow( 1. - r, 2.2 ) * al; c = vec4( vec3( 1., .34, .06 ) * a, 0. ); }
        else if ( art < 6.5 ) { float w = atan( vQ.y, vQ.x ), l = length( vQ ), z = .34 + .66 * pow( abs( cos( w * 2.5 + s * 20. ) ), 5. ) * ( .6 + .4 * sin( w * 3. + s * 50. ) ), e = 1. - l / z, a = smoothstep( 0., .16, e ) * al, t = stufen( clamp( e * 1.35 + .28, 0., 1. ) ); c = vec4( glut( t ) * a * 1.25, a * .3 ); }
        else { float x = vQ.x * .5 + .5, n = texture2D( uN, vec2( x * .42 * max( .3, vW ) - uT * 2.6 + s, vQ.y * .16 + s * 3. ) ).r, m = texture2D( uN, vec2( x * .9 - uT * 4.4, vQ.y * .33 + s ) ).g, b = mix( .13, .92, pow( x, .8 ) ), e = 1. - abs( vQ.y + ( n - .5 ) * .7 * x ) / b + ( m - .5 ) * 1.1 * x, a = smoothstep( 0., .28, e ) * smoothstep( 1., .6, x ) * smoothstep( 0., .03, x ) * al, t = stufen( clamp( e * .9 + .24 - x * .22, 0., 1. ) ); vec3 f = mix( vec3( .5, 1.1, 3.2 ), glut( t ), smoothstep( .015, .1, x ) ); c = vec4( f * a, a * .4 ); }
        if ( c.a + c.r < .003 ) discard; gl_FragColor = vec4( c.rgb, 1. );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.a = c.a; }` }); m.name = 'krass:glut'; return m;
}

export class Glut {
  constructor(ctx, name, n) {
    this.ctx = ctx; this.n = n; this.l = Array.from({ length: n }, () => ({ t: 0 })); this.i = 0; this.lebt = false; this.MAX = n + 170; const g = this.g = new THREE.InstancedBufferGeometry(), e = new THREE.PlaneGeometry(1, 1); g.index = e.index; g.setAttribute('position', e.attributes.position); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); g.instanceCount = 0;
    this.F = ['iA', 'iB', 'iC'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(this.MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); const o = this.netz = new THREE.Mesh(g, material(ctx)); o.name = 'krass:' + name; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = 7; o.raycast = () => {}; o.visible = false; this.oben = []; this.nO = 0; ctx.scene.add(o); ctx.programme?.vorrat?.(o);
    const ich = this, auf = o.updateMatrixWorld; o.updateMatrixWorld = function (f) { ich.malen(); auf.call(this, f); }; this.vor = null; this.k = 0; this.bild = -1;
  }
  neu(o) { const p = this.l[this.i]; this.i = (this.i + 1) % this.n; p.ax = p.ay = p.az = p.vx = p.vy = p.vz = p.zug = p.auf = p.g = p.hell = p.warm = p.zieh = p.wirbel = 0; p.a = 1; p.boden = -1e9; p.wand = null; p.g0 = p.g1 = .3; p.art = FEUER; Object.assign(p, o); p.t0 = p.t; p.s = random(); this.lebt = true; return p; }
  schritt(dt) {
    let n = 0; if (this.lebt) for (const p of this.l) {
      if (p.t <= 0) continue; if ((p.t -= dt) <= 0) continue; n++; const k = 1 - p.t / p.t0, b = exp(-p.zug * dt); p.vx *= b; p.vy = p.vy * b + (p.auf * k - p.g) * dt; p.vz *= b; if (p.wirbel) { const q = p.wirbel * dt, h = p.s * 40 + p.t * 5; p.vx += sin(h) * q; p.vz += cos(h * 1.3) * q; p.vy += sin(h * 1.7) * q * .6; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const R = (p.g0 + (p.g1 - p.g0) * sqrt(k)) * (p.art === FUNKE ? 0 : .3), w = p.wand; if (w) { const d = (p.x - w.x) * w.nx + (p.y - w.y) * w.ny + (p.z - w.z) * w.nz - R; if (d < 0 && d > -3) { p.x -= w.nx * d; p.y -= w.ny * d; p.z -= w.nz * d; const v = p.vx * w.nx + p.vy * w.ny + p.vz * w.nz; if (v < 0) { const m = -v; p.vx -= w.nx * v * 1.3; p.vy -= w.ny * v * 1.3; p.vz -= w.nz * v * 1.3; const a = random() * PI * 2, c = m * (.25 + random() * .4), h = cos(a) * c; if (Math.abs(w.ny) > .7) { p.vx += h; p.vz += sin(a) * c; } else { p.vx -= w.nz * h; p.vz += w.nx * h; p.vy += Math.abs(sin(a)) * c; } p.zug += 1.2; } } }
      if (p.y < p.boden + R) { p.y = p.boden + R; if (p.vy < 0) { if (p.art === FUNKE) p.vy *= -.4; else { const m = -p.vy * .4, a = random() * PI * 2; p.vy = 0; p.vx += cos(a) * m; p.vz += sin(a) * m; } } }
    }
    this.lebt = n > 0;
  }
  setz(art, x, y, z, gr, k = 0, seed = 0, a = 1, ax = 0, ay = 0, az = 0, w = 0) { if (art !== BRAND && art !== SCHEIN && !this.oberst) { const q = this.oben[this.nO] ??= []; this.nO++; q[0] = art; q[1] = x; q[2] = y; q[3] = z; q[4] = gr; q[5] = k; q[6] = seed; q[7] = a; q[8] = ax; q[9] = ay; q[10] = az; q[11] = w; return; } if (this.k >= this.MAX) return; const i = this.k++ * 4, [A, B, C] = this.F.map((f) => f.array); A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = gr; B[i] = k; B[i + 1] = seed; B[i + 2] = art; B[i + 3] = a; C[i] = ax; C[i + 1] = ay; C[i + 2] = az; C[i + 3] = w; }
  _teil(p) { const k = 1 - p.t / p.t0, gr = p.g0 + (p.g1 - p.g0) * sqrt(k), z = p.zieh, f = p.art === FUNKE; this.setz(p.art, p.x, p.y, p.z, gr, k, p.s, p.a * (f ? min(1, (1 - k) * 3) : 1), z ? p.vx * z : p.ax, z ? p.vy * z : p.ay, z ? p.vz * z : p.az, f ? p.warm : p.hell); }
  /** Reihenfolge: Boden, Rauch, Feuer, was an der Mündung klebt */
  malen() {
    const f = this.ctx.time.frame; if (this.bild === f && f) return; this.bild = f; this.k = this.nO = 0; this.oberst = false; this.vor?.(); if (!this.lebt && !this.k && !this.nO) { if (this.netz.visible) this.netz.visible = false; return; }
    this.oberst = true; if (this.lebt) { for (const p of this.l) if (p.t > 0 && p.art === RAUCH) this._teil(p); for (const p of this.l) if (p.t > 0 && p.art !== RAUCH) this._teil(p); } for (let i = 0; i < this.nO; i++) this.setz(...this.oben[i]);
    stoff.uniforms.uT.value = this.ctx.time.now % 500; this.g.instanceCount = this.k; for (const a of this.F) { a.clearUpdateRanges(); a.addUpdateRange(0, max(4, this.k * 4)); a.needsUpdate = true; } this.netz.visible = this.k > 0;
  }
  leer() { for (const p of this.l) p.t = 0; this.lebt = false; this.netz.visible = false; }
}

export const meins = (ctx, v) => !!(v.owned || v.mine || v.garage || v === ctx.vehicles?.own || v === ctx.schwalbe?.mine || v === ctx.menu?.leih);
/** Feuer frei: Fahrer springt raus, der Wagen brennt (vehicles/feuer.js) und geht sechs Sekunden später hoch. -> brennt er jetzt? */
export function brenne(ctx, v) {
  const F = ctx.vehicles?.feuer, T = ctx.traffic, c = T?.carOf?.(v); if (!F || v.removed || v.gast || v.wrack || v.brennt > 0 || meins(ctx, v) || !['car', 'truck', 'moto', 'bus'].includes(v.kind) || c && (c.kind === 'bus' || c.fest) || v === T?.riding?.car?.v || F._ruhe?.() || ctx.waffe._schule(v.pos.x, v.pos.z)) return false;
  if (c) { if (c.kind === 'polizei') T.anhalten?.(v, 8); else T.uebernommen?.(v); } F.zuende(v); return v.brennt > 0;
}
/** schubst, was da steht, ohne es umzuwerfen */
export const schieb = (ctx, v, d, k, p) => ctx.waffe.flug.stoss(v, d.x * k * min(1, 1300 / (v.mass || 1300)), k * .12, d.z * k * min(1, 1300 / (v.mass || 1300)), p.x, p.y, p.z);

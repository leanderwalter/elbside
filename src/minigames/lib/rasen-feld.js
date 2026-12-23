// Der Rasen: ein Raster (Halmhöhe, Mährichtung, Nässe) ist Spielregel und Bild zugleich. Es wird als Textur hochgeladen;
// Halme, Blumen und Boden lesen dort ab, ob sie noch stehen und in welche Richtung sie liegen (Streifen wie im Stadion).
import * as THREE from 'three';
import '../../gfx/welt.js';
import { clamp } from './rasen-werkzeug.js';

export const CELL = .15, NX = 360, NZ = 256, FW = NX * CELL, FH = NZ * CELL; // 54 × 38,4 m
const KACHEL = 2, HOCH = 226, KURZ = 14;
const RAUSCHEN = /* glsl */`
float rH( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * .1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float rN( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3. - 2. * f ); return mix( mix( rH( i ), rH( i + vec2( 1, 0 ) ), f.x ), mix( rH( i + vec2( 0, 1 ) ), rH( i + vec2( 1, 1 ) ), f.x ), f.y ); }
uniform sampler2D tG, tM; uniform vec2 uF; uniform vec2 uRot; uniform vec3 uFern; uniform float uT;
/** Streifen: Halme, die vom Betrachter weg liegen, leuchten; die anderen zeigen ihre dunkle Seite */
float streifen( vec2 d, vec3 sicht ) { vec2 w = vec2( d.x * uRot.x + d.y * uRot.y, - d.x * uRot.y + d.y * uRot.x ); float L = length( sicht ); vec2 r = sicht.xz / L; float steil = abs( sicht.y ) / L; r = normalize( mix( r, vec2( uRot.x, - uRot.y ), steil * steil ) + 1e-4 ); return dot( w, r ) * min( 1., length( d ) * 1.3 ); }
`;

export class Feld {
  /** rot: Drehung der Gruppe um y; hoehe(u, v): Boden in Metern (Gruppenkoordinaten) */
  constructor({ rot, hoehe, motiv, quality = 1, zufall = Math.random }) {
    this.motiv = motiv; this.hoehe = hoehe; this.group = new THREE.Group(); this.q = quality; const n = NX * NZ;
    this.a = new Uint8Array(n * 4); this.maske = new Uint8Array(n); this.sd = new Float32Array(n); this.sper = null; this.soll = 0; this.blumen = 0; this.gemaeht = 0; this.verletzt = 0; this.ring = 0; this.ringGemaeht = 0;
    this.gerade = 0; this.hin = 0; this._maske();
    for (let i = 0; i < n; i++) { this.a[i * 4] = HOCH + (zufall() * 28 | 0); this.a[i * 4 + 1] = this.a[i * 4 + 2] = 128; if (this.maske[i]) this.blumen++; else { this.soll++; if (this.sd[i] < 2.4) this.ring++; } }
    const tex = (d, f, type = THREE.UnsignedByteType) => { const t = new THREE.DataTexture(d, NX, NZ, f, type); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    this.tG = tex(this.a, THREE.RGBAFormat); const m = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { m[i * 4] = clamp(this.sd[i] / 6 + .5) * 255; m[i * 4 + 1] = this.maske[i] * 255; m[i * 4 + 3] = 255; } this.tM = tex(m, THREE.RGBAFormat);
    const hx = 55, hz = 40, hd = new Uint16Array(hx * hz); for (let j = 0; j < hz; j++) for (let i = 0; i < hx; i++) hd[j * hx + i] = THREE.DataUtils.toHalfFloat(hoehe(((i + .5) / hx - .5) * FW, ((j + .5) / hz - .5) * FH)); this.tH = new THREE.DataTexture(hd, hx, hz, THREE.RedFormat, THREE.HalfFloatType); this.tH.minFilter = this.tH.magFilter = THREE.LinearFilter; this.tH.needsUpdate = true;
    this.u = { tG: { value: this.tG }, tM: { value: this.tM }, tH: { value: this.tH }, uF: { value: new THREE.Vector2(FW, FH) }, uRot: { value: new THREE.Vector2(Math.cos(rot), Math.sin(rot)) }, uFern: { value: new THREE.Color(motiv.fern) }, uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWind: { value: 1 }, uM: { value: new THREE.Vector4(0, 0, 0, 0) } };
    this._boden(); this._halme(zufall); this._bluten(zufall); this.dirty = false;
  }
  idx(u, v) { const i = Math.floor(u / CELL + NX / 2), j = Math.floor(v / CELL + NZ / 2); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; }
  steht(u, v) { const k = this.idx(u, v); return k >= 0 && this.a[k * 4] > 110; }
  blume(u, v) { const k = this.idx(u, v); return k >= 0 && this.maske[k] === 1; }
  /** Abstand zum Motiv in m (innen negativ); außerhalb des Feldes 99 */
  abstand(u, v) { const k = this.idx(u, v); return k < 0 ? 99 : this.sd[k]; }

  _maske() {
    const c = document.createElement('canvas'); c.width = NX; c.height = NZ; const x = c.getContext('2d', { willReadFrequently: true }); x.translate(NX / 2, NZ / 2); x.scale(1 / CELL, 1 / CELL); x.fillStyle = '#fff'; this.motiv.malen(x);
    const d = x.getImageData(0, 0, NX, NZ).data, n = NX * NZ; for (let i = 0; i < n; i++) this.maske[i] = d[i * 4 + 3] > 127 ? 1 : 0;
    const dist = (w) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = this.maske[i] === w ? 0 : 1e6; const A = CELL, B = CELL * 1.4142; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; let v = o[k]; if (i) v = Math.min(v, o[k - 1] + A); if (j) { v = Math.min(v, o[k - NX] + A); if (i) v = Math.min(v, o[k - NX - 1] + B); if (i < NX - 1) v = Math.min(v, o[k - NX + 1] + B); } o[k] = v; }
      for (let j = NZ - 1; j >= 0; j--) for (let i = NX - 1; i >= 0; i--) { const k = j * NX + i; let v = o[k]; if (i < NX - 1) v = Math.min(v, o[k + 1] + A); if (j < NZ - 1) { v = Math.min(v, o[k + NX] + A); if (i) v = Math.min(v, o[k + NX - 1] + B); if (i < NX - 1) v = Math.min(v, o[k + NX + 1] + B); } o[k] = v; } return o; };
    const a = dist(1), b = dist(0); for (let i = 0; i < n; i++) this.sd[i] = a[i] - b[i];
  }

  /** Mäht ein gedrehtes Rechteck (Mitte cx,cz, Richtung fx,fz, halbe Breite hw, halbe Tiefe hd). -> {neu, blumen} in Zellen */
  maehen(cx, cz, fx, fz, hw, hd, out) {
    const r = Math.hypot(hw, hd), i0 = Math.max(0, Math.floor((cx - r) / CELL + NX / 2)), i1 = Math.min(NX - 1, Math.ceil((cx + r) / CELL + NX / 2)), j0 = Math.max(0, Math.floor((cz - r) / CELL + NZ / 2)), j1 = Math.min(NZ - 1, Math.ceil((cz + r) / CELL + NZ / 2)), a = this.a;
    const B = 127.5 + fx * 120, C = 127.5 + fz * 120, ger = Math.abs(fx) > .966; let neu = 0, bl = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i + .5 - NX / 2) * CELL - cx, dz = (j + .5 - NZ / 2) * CELL - cz; if (Math.abs(dx * fx + dz * fz) > hd || Math.abs(dx * fz - dz * fx) > hw) continue;
      const k = j * NX + i, o = k * 4; if (a[o] > 110) { if (this.maske[k]) { bl++; this.verletzt++; } else { neu++; this.gemaeht++; if (this.sd[k] < 2.4) this.ringGemaeht++; } a[o] = KURZ + (k * 7919 % 17); }
      a[o + 1] = B; a[o + 2] = C; this.dirty = true;
    }
    out.neu += neu; out.blumen += bl; return out;
  }
  /** nasser Fleck; s = Zuwachs */
  nass(u, v, r, s) { const i0 = Math.max(0, (u - r) / CELL + NX / 2 | 0), i1 = Math.min(NX - 1, (u + r) / CELL + NX / 2 | 0), j0 = Math.max(0, (v - r) / CELL + NZ / 2 | 0), j1 = Math.min(NZ - 1, (v + r) / CELL + NZ / 2 | 0); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + .5 - NX / 2) * CELL - u, z = (j + .5 - NZ / 2) * CELL - v, q = 1 - (x * x + z * z) / (r * r); if (q > 0) { const o = (j * NX + i) * 4 + 3; this.a[o] = Math.min(255, this.a[o] + s * q); } } this.dirty = true; }
  naesse(u, v) { const k = this.idx(u, v); return k < 0 ? 0 : this.a[k * 4 + 3] / 255; }
  trocknen(s) { const a = this.a; this.tr = ((this.tr ?? 0) + 1) % 16; for (let i = this.tr * 4 + 3; i < a.length; i += 64) if (a[i]) a[i] = Math.max(0, a[i] - s); this.dirty = true; }
  /** Wertung am Ende: Fläche, Ähnlichkeit mit der Vorlage, Streifen (je 0..1) */
  wertung() {
    let ger = 0, auf = 0, ab = 0; const a = this.a; for (let i = 0, o = 0; i < NX * NZ; i++, o += 4) if (!this.maske[i] && a[o] <= 110) { const x = a[o + 1] - 127.5, z = a[o + 2] - 127.5; if (Math.abs(z) < Math.abs(x) * .2) { ger++; x > 0 ? auf++ : ab++; } }
    const f = this.gemaeht / this.soll, innen = 1 - this.verletzt / this.blumen, rand = this.ringGemaeht / this.ring; return { flaeche: f, bild: innen * innen * rand, innen, rand, streifen: ger / this.soll * Math.min(1, 2.6 * Math.min(auf, ab) / Math.max(1, ger)) };
  }

  _boden() {
    const g = new THREE.PlaneGeometry(FW + 1, FH + 1, 55, 40).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, this.hoehe(p.getX(i), p.getZ(i))); g.computeVertexNormals();
    const m = this.mBoden = new THREE.MeshLambertMaterial({ color: '#fff' }), U = this.u;
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = position.xz; vW = ( modelMatrix * vec4( position, 1. ) ).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vF; varying vec3 vW;' + RAUSCHEN).replace('#include <color_fragment>', /* glsl */`
      vec2 uv = vF / uF + .5; vec4 g = texture2D( tG, uv ); vec4 mo = texture2D( tM, uv ); vec3 sicht = vW - cameraPosition; float L = length( sicht ), hoch = smoothstep( .3, .6, g.r ), fern = smoothstep( 12., 48., L );
      float n1 = rN( vF * .35 ), n2 = rN( vF * 2.3 + 7. ), n3 = rN( vF * 11. ), n4 = rN( vF * 37. );
      vec3 kurz = mix( vec3( .088, .185, .040 ), vec3( .150, .285, .058 ), n3 * .55 + n4 * .45 ) * ( .92 + .2 * n1 ); kurz = mix( kurz, vec3( .24, .25, .085 ), smoothstep( .62, .95, n2 ) * .22 );
      vec2 d = ( g.gb - .5 ) * 2.; kurz *= 1. + .40 * streifen( d, sicht );
      vec3 lang = mix( vec3( .030, .066, .014 ), mix( vec3( .070, .150, .030 ), vec3( .125, .215, .045 ), n2 ), fern * .75 + .25 * n3 ) * ( .85 + .3 * n1 );
      float bl = mo.g * smoothstep( .42, .62, rN( vF * 5.3 ) * .6 + rN( vF * 13. + 3. ) * .4 + fern * .22 ); lang = mix( lang, uFern * .8, bl * fern );
      float rand = 1. - smoothstep( .0, .5, abs( g.r - .45 ) ); vec3 col = mix( kurz * mix( 1., .72, rand * .8 ), lang, hoch );
      col *= 1. - .35 * g.a; vec2 q = abs( vF ) - uF * .5; float aussen = max( q.x, q.y ), kr = smoothstep( .10, .14, aussen ) * ( 1. - smoothstep( .32, .38, aussen ) ); vec3 rest = kurz * .92; col = mix( col, rest, step( 0., aussen ) ); col = mix( col, vec3( .72, .74, .68 ) * ( .8 + .3 * n4 ), kr * .92 );
      diffuseColor.rgb = col;`); };
    m.customProgramCacheKey = () => 'rasen-boden'; const b = this.boden = new THREE.Mesh(g, m); b.receiveShadow = true; this.group.add(b);
  }

  _halme(R) {
    const stufen = this.q === 0 ? [[13, 620, 1], [30, 200, 0], [70, 70, 0]] : this.q === 1 ? [[15, 1150, 1], [34, 400, 0], [90, 130, 0]] : [[18, 1700, 1], [42, 640, 0], [110, 210, 0]], N = stufen[0][1]; this.stufen = stufen;
    const root = new Float32Array(N * 2), rnd = new Float32Array(N * 4); for (let i = 0; i < N; i++) { root[i * 2] = (R() - .5) * KACHEL; root[i * 2 + 1] = (R() - .5) * KACHEL; rnd[i * 4] = R(); rnd[i * 4 + 1] = R(); rnd[i * 4 + 2] = R(); rnd[i * 4 + 3] = (i + .5) / N; }
    const U = this.u; this.uD = { value: new THREE.Vector4(stufen[0][0], stufen[1][0], stufen[1][1] / N, stufen[2][1] / N) };
    const m = this.mHalm = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U, { uD: this.uD });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + RAUSCHEN + /* glsl */`attribute vec2 aR; attribute vec4 aZ; attribute vec3 aO; uniform sampler2D tH; uniform vec4 uD; uniform vec3 uCam; uniform vec4 uM; uniform float uWind; varying vec3 vC; varying float vK;`)
        .replace('#include <beginnormal_vertex>', /* glsl */`
        float dc = cos( aO.z ), ds = sin( aO.z ); vec2 P = aO.xy + vec2( dc * aR.x - ds * aR.y, ds * aR.x + dc * aR.y ), uvF = P / uF + .5; vec4 g = textureLod( tG, uvF, 0. ), mo = textureLod( tM, uvF, 0. ); float bh = textureLod( tH, uvF, 0. ).r;
        float hoch = smoothstep( .15, .8, g.r ), dist = distance( uCam, vec3( P.x, bh, P.y ) ), dichte = dist < uD.x ? mix( 1., uD.z, smoothstep( uD.x * .35, uD.x, dist ) ) : mix( uD.z, uD.w, smoothstep( uD.x, uD.y, dist ) );
        float an = 1. - smoothstep( dichte * .82, dichte, aZ.w ), y = position.y, drin = step( max( abs( P.x ) - uF.x * .5, abs( P.y ) - uF.y * .5 ), -.03 );
        float gross = .75 + .5 * aZ.x, h = mix( .042, .33 * ( .8 + .35 * rN( P * .6 ) ), hoch ) * gross * an * drin, breit = ( .010 + dist * .00125 ) * mix( 1., .85, hoch ) * an;
        float ang = aZ.y * 6.283; vec2 lehn = vec2( cos( ang ), sin( ang ) ), md = ( g.gb - .5 ) * 2.; vec2 zurCam = normalize( uCam.xz - P + 1e-3 ); vec2 seite = normalize( mix( vec2( - zurCam.y, zurCam.x ), vec2( - lehn.y, lehn.x ), .45 ) );
        float boe = rN( P * .22 + vec2( uT * .9, uT * .35 ) ) * uWind; vec2 kipp = mix( md * .75 + lehn * .28, lehn * ( .2 + .3 * aZ.z ) + vec2( .34, .12 ) * boe + .05 * sin( uT * 5. + ang * 3. + P.x ) * uWind, hoch );
        vec2 zuM = P - uM.xy; float nah = ( 1. - smoothstep( .8, 2.1, length( zuM ) ) ) * uM.w * hoch; kipp += normalize( zuM + 1e-3 ) * nah * 1.1;
        vec3 objectNormal = normalize( vec3( seite.x * position.x * .7 + kipp.x * .25, 1., seite.y * position.x * .7 + kipp.y * .25 ) );`)
        .replace('#include <begin_vertex>', /* glsl */`
        vec3 transformed = vec3( P.x + seite.x * position.x * breit + kipp.x * h * y * y, bh + h * y * ( 1. - .18 * dot( kipp, kipp ) ) - .01, P.y + seite.y * position.x * breit + kipp.y * h * y * y );
        vec3 wp = ( modelMatrix * vec4( transformed, 1. ) ).xyz; float s1 = streifen( md, wp - cameraPosition ), n1 = rN( P * .35 ), n2 = rN( P * 2.3 + 7. );
        vec3 kurz = mix( vec3( .080, .165, .034 ), vec3( .175, .320, .066 ), y * .7 + aZ.z * .3 ) * ( .92 + .2 * n1 ) * ( 1. + .40 * s1 ); kurz = mix( kurz, vec3( .26, .27, .09 ), step( .93, aZ.x ) * .5 );
        vec3 lang = mix( vec3( .022, .050, .010 ), mix( vec3( .105, .215, .036 ), vec3( .215, .305, .070 ), aZ.z * .7 + .3 * n2 ), y * ( .55 + .45 * y ) ) * ( .85 + .3 * n1 ); lang = mix( lang, vec3( .36, .33, .15 ), step( .9, aZ.x ) * y * .6 );
        lang = mix( lang, lang * vec3( .75, .95, .95 ), mo.g ); float sd = ( mo.r - .5 ) * 6.; lang = mix( lang, vec3( .80, .82, .78 ), ( 1. - smoothstep( .14, .3, abs( sd - .12 ) ) ) * smoothstep( .35, .9, y ) * .85 );
        vC = mix( kurz, lang, hoch ) * ( 1. - .3 * g.a ); vK = y;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC; varying float vK;').replace('#include <color_fragment>', 'diffuseColor.rgb = vC;').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'); };
    m.customProgramCacheKey = () => 'rasen-halm';
    this.kacheln = []; for (let j = 0; j * KACHEL < FH + .01; j++) for (let i = 0; i < FW / KACHEL; i++) this.kacheln.push({ u: (i + .5) * KACHEL - FW / 2, v: (j + .5) * KACHEL - FH / 2, r: (R() * 4 | 0) * Math.PI / 2 });
    this.lod = stufen.map(([, n, fein]) => { const vp = fein ? [[-1, 0], [1, 0], [-.72, .5], [.72, .5], [0, 1]] : [[-1, 0], [1, 0], [0, 1]], ix = fein ? [0, 1, 2, 2, 1, 3, 2, 3, 4] : [0, 1, 2], k = vp.length, pos = new Float32Array(n * k * 3), aR = new Float32Array(n * k * 2), aZ = new Float32Array(n * k * 4), id = new Uint32Array(n * ix.length);
      for (let i = 0; i < n; i++) { for (let q = 0; q < k; q++) { const o = i * k + q; pos[o * 3] = vp[q][0]; pos[o * 3 + 1] = vp[q][1]; aR.set([root[i * 2], root[i * 2 + 1]], o * 2); aZ.set([rnd[i * 4], rnd[i * 4 + 1], rnd[i * 4 + 2], rnd[i * 4 + 3]], o * 4); } for (let q = 0; q < ix.length; q++) id[i * ix.length + q] = i * k + ix[q]; }
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(n * k * 3), 3, true)); g.setAttribute('aR', new THREE.BufferAttribute(aR, 2)); g.setAttribute('aZ', new THREE.BufferAttribute(aZ, 4)); g.setIndex(new THREE.BufferAttribute(id, 1)); const o = new THREE.InstancedBufferAttribute(new Float32Array(this.kacheln.length * 3), 3); o.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aO', o); g.instanceCount = 0;
      const h = new THREE.Mesh(g, m); h.frustumCulled = false; h.receiveShadow = true; this.group.add(h); return { g, o, h }; });
    this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.ku = new THREE.Sphere(new THREE.Vector3(), 1.75); this.inv = new THREE.Matrix4();
  }

  _bluten(R) {
    const pl = []; for (let i = 0; i < 14000 && pl.length < (this.q ? 3600 : 1500); i++) { const u = (R() - .5) * FW, v = (R() - .5) * FH; if (this.abstand(u, v) < -.12) pl.push(u, v); }
    const n = pl.length / 2, p = [], c = [], id = [], BL = 6; for (let k = 0; k < BL; k++) { const a = k / BL * 6.283, b = .34; const o = p.length / 3; p.push(Math.cos(a) * .22, .0, Math.sin(a) * .22, Math.cos(a - b) * .8, .16, Math.sin(a - b) * .8, Math.cos(a) * 1.05, .1, Math.sin(a) * 1.05, Math.cos(a + b) * .8, .16, Math.sin(a + b) * .8); c.push(1, 1, 1, 1); id.push(o, o + 2, o + 1, o, o + 3, o + 2); }
    { const o = p.length / 3; p.push(0, .24, 0); c.push(0); for (let k = 0; k < 6; k++) { p.push(Math.cos(k * 1.047) * .3, .08, Math.sin(k * 1.047) * .3); c.push(0); } for (let k = 0; k < 6; k++) id.push(o, o + 1 + (k + 1) % 6, o + 1 + k); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(p.length), 3, true)); g.setAttribute('aB', new THREE.Float32BufferAttribute(c, 1)); g.setIndex(id); const o = new Float32Array(n * 4), f = new Float32Array(n * 3), F = this.motiv.blume.map((x) => new THREE.Color(x));
    for (let i = 0; i < n; i++) { o.set([pl[i * 2], pl[i * 2 + 1], R(), R()], i * 4); F[R() * F.length | 0].toArray(f, i * 3); } g.setAttribute('aP', new THREE.InstancedBufferAttribute(o, 4)); g.setAttribute('aF', new THREE.InstancedBufferAttribute(f, 3)); g.instanceCount = n;
    const m = this.mBlum = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), U = this.u, mi = { value: new THREE.Color(this.motiv.mitte) };
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U, { uMi: mi }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + RAUSCHEN + 'attribute float aB; attribute vec4 aP; attribute vec3 aF; uniform sampler2D tH; uniform vec3 uCam, uMi; uniform float uWind; varying vec3 vC;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3( 0., 1., 0. );').replace('#include <begin_vertex>', /* glsl */`
      vec2 uvF = aP.xy / uF + .5; float da = smoothstep( .5, .7, textureLod( tG, uvF, 0. ).r ), bh = textureLod( tH, uvF, 0. ).r, dist = distance( uCam, vec3( aP.x, bh, aP.y ) ), s = ( .055 + .035 * aP.z ) * ( 1. + dist * .022 ) * da, w = aP.w * 6.283;
      vec3 q = position; float k1 = .35 + .4 * aP.z; q = vec3( q.x, q.y * cos( k1 ) - q.z * sin( k1 ), q.y * sin( k1 ) + q.z * cos( k1 ) ); q.xz = mat2( cos( w ), sin( w ), - sin( w ), cos( w ) ) * q.xz; float boe = rN( aP.xy * .22 + vec2( uT * .9, uT * .35 ) ) * uWind;
      vec3 transformed = vec3( aP.x, bh + .30 + .11 * aP.z, aP.y ) + q * s + vec3( .1, 0., .04 ) * boe; vC = mix( uMi, aF, aB );`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <color_fragment>', 'diffuseColor.rgb = vC * .92;').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'); };
    m.customProgramCacheKey = () => 'rasen-blume'; const b = new THREE.Mesh(g, m); b.frustumCulled = false; b.receiveShadow = true; this.group.add(b); this.blueten = b;
  }

  /** je Bild: Textur hochladen, sichtbare Kacheln auf die drei Feinheitsstufen verteilen */
  update(dt, camera, wind = 1) {
    this.u.uT.value += dt; this.u.uWind.value = wind; if (this.dirty) { this.tG.needsUpdate = true; this.dirty = false; }
    const G = this.group; G.updateMatrixWorld(); this.inv.copy(G.matrixWorld).invert(); const c = this.u.uCam.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(this.inv); this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(G.matrixWorld); this.fr.setFromProjectionMatrix(this.pm);
    const n = [0, 0, 0], S = this.stufen, y = this.hoehe(0, 0);
    for (const k of this.kacheln) { this.ku.center.set(k.u, y + .2, k.v); if (!this.fr.intersectsSphere(this.ku)) continue; const d = Math.hypot(c.x - k.u, c.y - y, c.z - k.v) - 1.45, l = d < S[0][0] ? 0 : d < S[1][0] ? 1 : 2; if (d > S[2][0]) continue; const a = this.lod[l].o.array, o = n[l]++ * 3; a[o] = k.u; a[o + 1] = k.v; a[o + 2] = k.r; }
    this.lod.forEach((l, i) => { l.g.instanceCount = n[i]; l.h.visible = n[i] > 0; if (n[i]) { l.o.clearUpdateRanges(); l.o.addUpdateRange(0, n[i] * 3); l.o.needsUpdate = true; } });
  }
  weg() { this.tG.dispose(); this.tM.dispose(); this.tH.dispose(); this.mBoden.dispose(); this.mHalm.dispose(); this.mBlum.dispose(); }
}

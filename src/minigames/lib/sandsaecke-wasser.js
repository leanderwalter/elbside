// Wasser für „Sandsäcke am Deich": steigende Elbe mit anrollenden Wellen, Schwall über die Mauer, Lecks, Wasser im Hinterland, Spritzer.
import * as THREE from 'three';
import { C, HALB, KRONE, FUSS, kante, boden, stufe } from './sandsaecke-bau.js';
const zz = (i, j, n) => { i = (i % n + n) % n; j = (j % n + n) % n; const s = Math.sin(i * 127.1 + j * 311.7 + n * 7.3) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y, n) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (zz(i, j, n) * (1 - a) + zz(i + 1, j, n) * a) * (1 - b) + (zz(i, j + 1, n) * (1 - a) + zz(i + 1, j + 1, n) * a) * b; };
/** nahtlose Rauschkarte: RG Hang, B grobes Rauschen, A Schaumzellen */
function rauschKarte() {
  const N = 128, h = new Float32Array(N * N), d = new Uint8Array(N * N * 4), at = (i, j) => h[(j & 127) * N + (i & 127)];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N, y = j / N; let s = 0, a = .5; for (const n of [4, 8, 16, 32]) { s += a * vn(x * n, y * n, n); a *= .55; } h[j * N + i] = s; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 4, x = i / N * 10, y = j / N * 10; let m = 9, m2 = 9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const I = Math.floor(x) + a, J = Math.floor(y) + b, D = Math.hypot(I + zz(I, J, 10) - x, J + zz(J + 5, I + 3, 10) - y); if (D < m) { m2 = m; m = D; } else if (D < m2) m2 = D; } d[k] = 128 + (at(i - 1, j) - at(i + 1, j)) * 640; d[k + 1] = 128 + (at(i, j - 1) - at(i, j + 1)) * 640; d[k + 2] = Math.min(255, at(i, j) * 235); d[k + 3] = 255 * (1 - Math.min(1, (m2 - m) * 1.9)); }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const WELLE = /* glsl */`
uniform float uT, uPegel, uWucht, uFront, uSchau, uUnruhe; uniform vec4 uZiel, uZiel2;
float glocke( float u, float m, float b ) { float x = ( u - m ) / b; return exp( - x * x ); }
uniform float uSaum;
float form( float d, float u ) { float x = d - uFront - uSaum * ( sin( u * .31 + uT * .4 ) * 1.1 + sin( u * .83 - uT * .7 ) * .45 + sin( u * .12 + 2. ) * 1.6 ); return uWucht * exp( - x * x / ( x < 0. ? 5. : 90. ) ); }
float hoehe( float u, float d ) {
  float z = uZiel.x + uZiel.y * glocke( u, uZiel.z, uZiel.w ) + uZiel2.x * glocke( u, uZiel2.y, uZiel2.z ), au = abs( u ), w = form( d, u );
  z = mix( z, uPegel, smoothstep( ${HALB.toFixed(1)}, ${(HALB + 7).toFixed(1)} + d * .8, au ) );
  float r = .07 * sin( u * .37 + uT * 1.1 + d * .08 ) + .055 * sin( d * .52 + uT * 1.7 + u * .13 ) + .035 * sin( u * 1.13 - d * .71 + uT * 2.5 ) + .02 * sin( u * 2.3 + d * 1.9 - uT * 3.7 );
  return mix( uPegel, max( z, uPegel ), w ) + uSchau * w * smoothstep( 1., 11., d ) + r * uUnruhe * smoothstep( -1., 2.5, d ) * ( 1. - smoothstep( 90., 260., d ) ) - 1.25 * smoothstep( 52., 100., au );
}`;

/** Wasser gemeinsam für Elbe und Hinterland */
export class Wasser {
  constructor(gruppe, world, spalten, ctx) {
    this.ctx = ctx; this.karte = rauschKarte(); this.n = spalten; this.gruppe = gruppe; this.world = world;
    this.u = { uT: { value: 0 }, uPegel: { value: C - .6 }, uWucht: { value: 0 }, uFront: { value: 70 }, uSchau: { value: 0 }, uSaum: { value: 1 }, uUnruhe: { value: 1 }, uZiel: { value: new THREE.Vector4(C, 0, 0, 5) }, uZiel2: { value: new THREE.Vector4(0, 0, 5, 0) }, uRausch: { value: this.karte }, uHimmel: { value: new THREE.Color('#8c98a2') }, uBin: { value: 0 }, uFl: { value: new Float32Array(spalten + 4) }, uTop: { value: new Float32Array(spalten + 4).fill(C) } };
    this.elbe(); this.binnen(); this.schwall();
  }
  stoff(art) {
    const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: art === 'schwall' ? .35 : .16, transparent: art !== 'elbe', depthWrite: art === 'elbe', side: art === 'schwall' ? THREE.DoubleSide : THREE.FrontSide }); m.defines = { ...m.defines, TROCKEN: '' }; m.envMapIntensity = .8;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vL; varying vec3 vK;\n${art === 'elbe' ? 'attribute float aD;' + WELLE : art === 'schwall' ? `attribute vec3 aS; uniform float uFl[ ${this.n + 4} ], uTop[ ${this.n + 4} ];` : 'uniform float uT; attribute float aB;'}`);
      if (art === 'elbe') s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'float eh = hoehe( position.x, aD ), ex = hoehe( position.x + .4, aD ), ez = hoehe( position.x, aD + .4 ); vec3 objectNormal = normalize( vec3( ( eh - ex ) / .4, 1., ( ez - eh ) / .4 ) );').replace('#include <begin_vertex>', 'vec3 transformed = vec3( position.x, eh, position.z ); vL = vec3( position.x, aD, eh ); vK = vec3( form( aD, position.x ), aD - uFront - uSaum * ( sin( position.x * .31 + uT * .4 ) * 1.1 + sin( position.x * .83 - uT * .7 ) * .45 + sin( position.x * .12 + 2. ) * 1.6 ), 0. );');
      else if (art === 'schwall') s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'int si = int( aS.x + .5 ); vec3 transformed = position; transformed.y = mix( position.y, uTop[ si ] + .08, aS.z ); vL = vec3( position.x, aS.y, uv.x ); vK = vec3( uFl[ si ], aS.z, uv.y );');
      else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.y += .012 * sin( position.x * 1.3 + uT * 1.4 ) + .012 * sin( position.z * 1.7 - uT * 1.1 ); vL = position; vK = vec3( uv, aB );');
      const kopf = 'varying vec3 vL; varying vec3 vK; uniform sampler2D uRausch; uniform vec3 uHimmel; uniform float uT, uBin; float schaumK = 0.; vec2 hang = vec2( 0. );\n';
      const farbe = art === 'elbe' ? `
        vec2 p = vec2( vL.x, vL.y ); vec4 a = texture2D( uRausch, p * .052 + vec2( uT * .013, -uT * .021 ) ), b = texture2D( uRausch, p.yx * .17 + vec2( -uT * .034, uT * .027 ) ), c = texture2D( uRausch, p * .55 + vec2( uT * .11, uT * .16 ) );
        hang = ( a.rg - .5 ) * .5 + ( b.rg - .5 ) * .42 + ( c.rg - .5 ) * .3 * ( 1. - smoothstep( 20., 70., vL.y ) );
        float zelle = texture2D( uRausch, p * vec2( .21, .3 ) + vec2( 0., uT * .05 ) + hang * .09 ).a * .5 + b.a * .3 + texture2D( uRausch, p * .83 + hang * .12 - vec2( uT * .04, 0. ) ).a * .3;
        float kamm = smoothstep( .35, .95, vK.x ) * smoothstep( 1.6, -.4, vK.y ) * smoothstep( -4.2, -1.4, vK.y ), rand = smoothstep( 1.5, .1, vL.y ) * .75, lang = smoothstep( .57, .7, a.b ) * .32;
        schaumK = clamp( smoothstep( .95 - max( kamm, rand ) * 1.05 - lang, 1.12 - max( kamm, rand ) * .8, zelle + ( a.b - .5 ) * .35 ), 0., 1. );
        vec3 fa = mix( vec3( .115, .1, .058 ), vec3( .23, .2, .118 ), clamp( vK.x * .75 + ( a.b - .5 ) * .7, 0., 1. ) ); fa = mix( fa, vec3( .72, .7, .62 ), schaumK * .82 ); diffuseColor = vec4( fa, 1. );`
        : art === 'binnen' ? `
        vec4 a = texture2D( uRausch, vL.xz * .07 + vec2( uT * .012, uT * .008 ) ), b = texture2D( uRausch, vL.zx * .31 - vec2( uT * .03, uT * .021 ) ); hang = ( a.rg - .5 ) * .3 + ( b.rg - .5 ) * .34; float tief = uBin - vK.z + ( a.b - .5 ) * .03; schaumK = max( smoothstep( .62, .74, a.b ) * smoothstep( .55, .9, b.a ) * .3, smoothstep( .09, .02, tief ) * smoothstep( .25, .8, b.a + a.b * .4 ) * .7 );
        float r = length( ( vK.xy - .5 ) * 2. ); diffuseColor = vec4( mix( vec3( .03, .036, .034 ), vec3( .36, .39, .4 ), schaumK ), smoothstep( .0, .035, tief ) * mix( .72, .93, smoothstep( .03, .3, tief ) ) * ( 1. - smoothstep( .72, 1., r ) ) );`
        : `
        float s = vL.y, f = vK.x; vec4 a = texture2D( uRausch, vec2( vL.x * .62, s * .075 - uT * .5 ) ), b = texture2D( uRausch, vec2( vL.x * 1.7 + .3, s * .15 - uT * .85 ) ); hang = ( a.rg - .5 ) * .5 + ( b.rg - .5 ) * .5;
        float q = a.b * .65 + b.b * .5, kante = smoothstep( 0., .28, vL.z ) * smoothstep( 1., .72, vL.z ); schaumK = smoothstep( .58, .86, q + vK.y * .3 ); float al = smoothstep( .92 - f * .62, 1.2 - f * .5, q + .22 * kante ) * smoothstep( 0., .22, f ) * kante * ( 1. - vK.z );
        if ( al < .01 ) discard; diffuseColor = vec4( mix( vec3( .045, .055, .058 ), vec3( .40, .47, .52 ), schaumK * .9 ), min( .9, al * 1.1 ) );`;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + kopf).replace('#include <map_fragment>', farbe).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, .8, schaumK );')
        .replace('#include <normal_fragment_maps>', 'normal = normalize( normal + ( viewMatrix * vec4( hang.x, 0., hang.y, 0. ) ).xyz * ( 1. - schaumK * .5 ) );')
        .replace('#include <opaque_fragment>', `float fr = pow( 1. - clamp( dot( normal, normalize( vViewPosition ) ), 0., 1. ), 4. ); outgoingLight = mix( outgoingLight, uHimmel, ( ${art === 'binnen' ? '.13 + 1.1 * abs( hang.x + hang.y )' : '.03'} + .42 * fr ) * ( 1. - schaumK ) * ${art === 'schwall' ? '.4' : art === 'binnen' ? '1.5' : '1.'} );\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'sandsaecke-' + art; return m;
  }
  elbe() {
    const us = [], ds = []; for (let u = -40; u <= 40.01; u += 1) us.push(u); for (let k = 0, x = 40, s = 1.4; k < 17; k++) { s *= 1.42; x += s; us.push(x); us.unshift(-x); } for (let d = -.35; d < 32; d += .72) ds.push(d); for (let k = 0, x = ds.at(-1), s = .8; k < 18; k++) { s *= 1.42; x += s; ds.push(x); }
    const p = [], a = [], idx = [], n = us.length; for (const d of ds) for (const u of us) { p.push(u, C, kante(u) - d); a.push(d); } for (let j = 0; j + 1 < ds.length; j++) for (let i = 0; i + 1 < n; i++) { const k = j * n + i; idx.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(a, 1)); g.setIndex(idx);
    const m = this.mElbe = new THREE.Mesh(g, this.stoff('elbe')); m.frustumCulled = false; m.receiveShadow = true; this.gruppe.add(m);
  }
  binnen() { const g = new THREE.PlaneGeometry(130, 110, 26, 110).rotateX(-Math.PI / 2); g.translate(0, 0, 58); const q = g.attributes.position; g.setAttribute('aB', new THREE.Float32BufferAttribute(Float32Array.from({ length: q.count }, (_, i) => boden(this.world, q.getX(i), q.getZ(i))), 1)); const m = this.mBinnen = new THREE.Mesh(g, this.stoff('binnen')); m.renderOrder = 2; m.receiveShadow = true; m.frustumCulled = false; this.gruppe.add(m); }
  /** Bahnen über Mauer und Böschung (eine je Spalte) und vier frei setzbare für Lecks */
  schwall() {
    const B = 2 * HALB / this.n, w = this.world, p = [], s = [], uv = [], idx = [], weg = [-.5, -.2, .1, .3, .42, .55, 1.2, 2, 3, 3.8, KRONE + .1, 4.6, 5.1, 5.8, 6.6, 7.6, 8.8, 10, 11.2, 12.4, 13.4, FUSS + .3, 15.6, 17];
    this.reihen = weg.length;
    const bahn = (i, u, v0) => { const k0 = p.length / 3; weg.forEach((v, r) => { if (v0 != null) v = v0 + (17 - v0) * r / (weg.length - 1); for (const q of [0, .5, 1]) { const x = u + (q - .5) * (v0 != null ? 1.1 + 1.3 * r / weg.length : B * 1.7); p.push(x, boden(w, x, v) + .1, v); s.push(i, v, v0 == null && r < 4 ? 1 : 0); uv.push(q, stufe(weg.length - 4, weg.length - 1, r)); } }); return k0; };
    for (let i = 0; i < this.n; i++) bahn(i, -HALB + (i + .5) * B); this.leckAb = p.length / 3; for (let k = 0; k < 4; k++) bahn(this.n + k, 0, 8); this.bahn = bahn;
    for (let i = 0; i < this.n + 4; i++) for (let r = 0; r + 1 < weg.length; r++) for (let q = 0; q < 2; q++) { const k = i * weg.length * 3 + r * 3 + q; idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4); }
    const g = this.gSchwall = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => [0, .94, .34][i % 3]), 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = this.mSchwall = new THREE.Mesh(g, this.stoff('schwall')); m.frustumCulled = false; m.renderOrder = 3; this.gruppe.add(m);
  }
  /** Bahn des Lecks k auf (u,v) legen */
  leck(k, u, v) { const a = this.gSchwall.attributes.position, s = this.gSchwall.attributes.aS, n = this.reihen; for (let r = 0; r < n; r++) for (let q = 0; q < 3; q++) { const i = this.leckAb + (k * n + r) * 3 + q, z = v + (17 - v) * r / (n - 1), x = u + (q / 2 - .5) * (.7 + 1.6 * r / n) + Math.sin(r * .7 + u) * .16 * r / n * 3; a.setXYZ(i, x, boden(this.world, x, z) + .1, z); s.setY(i, z); } a.needsUpdate = s.needsUpdate = true; }
  /** Höhe der Wasserfläche, für Schwan, Treibgut und Spritzer (gleiche Rechnung wie im Shader) */
  hoehe(u, d) {
    const q = this.u, G = (x, m, b) => Math.exp(-(((x - m) / b) ** 2)), Z = q.uZiel.value, Y = q.uZiel2.value, x = d - q.uFront.value - q.uSaum.value * (Math.sin(u * .31 + q.uT.value * .4) * 1.1 + Math.sin(u * .83 - q.uT.value * .7) * .45 + Math.sin(u * .12 + 2) * 1.6), w = q.uWucht.value * Math.exp(-x * x / (x < 0 ? 5 : 90)), t = q.uT.value, P = q.uPegel.value, au = Math.abs(u);
    let z = Z.x + Z.y * G(u, Z.z, Z.w) + Y.x * G(u, Y.y, Y.z); z += (P - z) * stufe(HALB, HALB + 7 + d * .8, au);
    const r = .07 * Math.sin(u * .37 + t * 1.1 + d * .08) + .055 * Math.sin(d * .52 + t * 1.7 + u * .13) + .035 * Math.sin(u * 1.13 - d * .71 + t * 2.5);
    return P + (Math.max(z, P) - P) * w + q.uSchau.value * w * stufe(1, 11, d) + r * q.uUnruhe.value * stufe(-1, 2.5, d) - 1.25 * stufe(52, 100, au);
  }
  update(dt, pegel, binnenY) { this.u.uT.value += dt; this.u.uPegel.value = pegel; this.mBinnen.position.y = this.u.uBin.value = binnenY; const k = this.ctx.sky, h = k?.uniforms?.horizonColor?.value ?? this.ctx.scene.fog?.color; if (h) this.u.uHimmel.value.copy(h); }
  weg() { this.karte.dispose(); for (const m of [this.mElbe, this.mBinnen, this.mSchwall]) m.material.dispose(); }
}

/** Kleine runde Teilchen: Spritzer, Schlamm, Rauch, Funken. Ein Zeichenaufruf. */
export class Spritzer {
  constructor(gruppe, n = 900) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.a = new Float32Array(n * 4); // a: Größe, Alter, Dauer, Schwere
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aC', new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage)); this.s = new Float32Array(n); g.setAttribute('aG', new THREE.BufferAttribute(this.s, 1).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 700 }, uL: { value: new THREE.Color(1, 1, 1) } }, vertexShader: 'attribute vec4 aC; attribute float aG; varying vec4 vC; uniform float uH; void main(){ vC = aC; vec4 q = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*q; gl_PointSize = aG*uH/max(.3,-q.z); }', fragmentShader: 'varying vec4 vC; uniform vec3 uL; void main(){ float d = length(gl_PointCoord-.5)*2.; float a = vC.a*smoothstep(1.,.35,d); if (a<.01) discard; gl_FragColor = vec4(vC.rgb*uL, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const o = this.o = new THREE.Points(g, this.m); o.frustumCulled = false; o.renderOrder = 5; gruppe.add(o); this.col = new THREE.Color();
  }
  neu(x, y, z, vx, vy, vz, gr, dauer, farbe = '#d9d6c8', al = .8, schwer = 9.8) { const i = this.i = (this.i + 1) % this.n, k = i * 3, q = i * 4; this.p[k] = x; this.p[k + 1] = y; this.p[k + 2] = z; this.v[k] = vx; this.v[k + 1] = vy; this.v[k + 2] = vz; this.col.set(farbe); this.c[q] = this.col.r; this.c[q + 1] = this.col.g; this.c[q + 2] = this.col.b; this.c[q + 3] = al; this.a[q] = gr; this.a[q + 1] = 0; this.a[q + 2] = dauer; this.a[q + 3] = schwer; }
  stoss(n, x, y, z, kraft, gr, farbe, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.random() * kraft; this.neu(x + (Math.random() - .5) * (o.breit ?? .3), y, z + (Math.random() - .5) * .2, Math.cos(a) * r + (o.vx ?? 0), (o.hoch ?? kraft) * (.5 + Math.random() * .8), Math.sin(a) * r + (o.vz ?? 0), gr * (.6 + Math.random() * .8), (o.dauer ?? .8) * (.6 + Math.random() * .6), farbe, o.al ?? .8, o.schwer); } }
  update(dt, hell, H) {
    const { p, v, a, c, s, n } = this; for (let i = 0; i < n; i++) { const q = i * 4, k = i * 3; if (a[q + 2] <= 0) continue; a[q + 1] += dt; const t = a[q + 1] / a[q + 2]; if (t >= 1) { a[q + 2] = 0; s[i] = 0; continue; } v[k + 1] -= a[q + 3] * dt; p[k] += v[k] * dt; p[k + 1] += v[k + 1] * dt; p[k + 2] += v[k + 2] * dt; s[i] = a[q] * (1 + t * 1.2) * (t > .6 ? (1 - t) / .4 : 1); }
    this.g.attributes.position.needsUpdate = this.g.attributes.aC.needsUpdate = this.g.attributes.aG.needsUpdate = true; this.m.uniforms.uH.value = H; this.m.uniforms.uL.value.copy(hell);
  }
  weg() { this.m.dispose(); }
}

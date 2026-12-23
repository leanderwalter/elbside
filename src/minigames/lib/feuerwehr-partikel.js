// Partikel für das Minispiel „feuerwehr": Flammen, Rauch, Dampf, Wasserstrahl, Funken. Je Sorte ein Zeichenaufruf (instanzierte Flächen, Rauschen im Shader).
import * as THREE from 'three';

/** kachelbares Rauschen, vier unabhängige Kanäle */
export function noiseTexture(N = 128) {
  const out = new Uint8Array(N * N * 4), tmp = new Float32Array(N * N); let s = 7;
  const rnd = () => (s = s * 1664525 + 1013904223 >>> 0) / 4294967296, fade = (t) => t * t * (3 - 2 * t);
  for (let c = 0; c < 4; c++) {
    tmp.fill(0); let amp = 1, lo = 1e9, hi = -1e9;
    for (let p = c === 2 ? 8 : 4; p <= 64; p *= 2, amp *= .55) {
      const g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = rnd();
      for (let y = 0; y < N; y++) { const v = y / N * p, j = v | 0, b = fade(v - j), J = (j + 1) % p; for (let x = 0; x < N; x++) { const u = x / N * p, i = u | 0, a = fade(u - i), I = (i + 1) % p; tmp[y * N + x] += amp * ((g[j * p + i] * (1 - a) + g[j * p + I] * a) * (1 - b) + (g[J * p + i] * (1 - a) + g[J * p + I] * a) * b); } }
    }
    for (const v of tmp) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < tmp.length; i++) out[i * 4 + c] = (tmp[i] - lo) / (hi - lo) * 255;
  }
  const t = new THREE.DataTexture(out, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

const QUAD = { pos: new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), uv: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]) };
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'; // #include muss am Zeilenanfang stehen

/** Grundlage: dichter Vorrat (lebende vorn), stride Zahlen je Teilchen, dazu Instanz-Attribute */
class Pool {
  constructor(cap, stride, attrs, mat, order) {
    this.cap = cap; this.S = stride; this.n = 0; this.d = new Float32Array(cap * stride);
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(QUAD.pos.slice(), 3)); g.setAttribute('uv', new THREE.BufferAttribute(QUAD.uv.slice(), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = attrs.map(([name, size]) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(cap * size), size); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, b); return b; });
    g.instanceCount = 0; this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mat = mat;
  }
  /** neuer Platz oder -1 */
  slot() { return this.n < this.cap ? this.n++ * this.S : -1; }
  kill(i) { const a = i * this.S, b = --this.n * this.S; if (a !== b) this.d.copyWithin(a, b, b + this.S); }
  flush() { this.geo.instanceCount = this.n; for (const b of this.a) { b.clearUpdateRanges(); b.addUpdateRange(0, this.n * b.itemSize); b.needsUpdate = true; } this.mesh.visible = this.n > 0; }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

// ---------------------------------------------------------------- Flammen
// x y z vx vy vz alter leben groesse zufall hitze streckung
export class Flames extends Pool {
  constructor(cap, U) {
    super(cap, 12, [['iA', 4], ['iB', 4], ['iC', 2]], new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `attribute vec4 iA; attribute vec4 iB; attribute vec2 iC; varying vec2 vUv; varying vec3 vB;
        void main() { vUv = uv; vB = iB.xyz; vec4 c = modelViewMatrix * vec4(iA.xyz, 1.); vec3 up = normalize((modelViewMatrix * vec4(iC.x, 1., iC.y, 0.)).xyz), z = vec3(0., 0., 1.), r = normalize(cross(up, z)); up = cross(z, r);
          float grow = iA.w * (.55 + .45 * smoothstep(0., .25, iB.x)); c.xyz += r * position.x * grow + up * (position.y + .3) * grow * iB.w; gl_Position = projectionMatrix * c; }`,
      fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec2 vUv; varying vec3 vB;
        void main() {
          float age = vB.x, sd = vB.y, t = uTime;
          float n = texture2D(uNoise, vUv * vec2(.42, .3) + vec2(sd * 7.3, sd * 3.1 - t * .55)).r, m = texture2D(uNoise, vUv * vec2(.9, .55) + vec2(sd * 1.7 + n * .12, sd * 5.7 - t * 1.05)).g;
          vec2 q = vUv * 2. - 1.; q.x += (n - .5) * (.35 + vUv.y * 1.1); float w = mix(.86, .16, smoothstep(.05, 1., vUv.y));
          float body = 1. - length(vec2(q.x / w, (q.y + .38) * (q.y > -.38 ? .74 : 1.55)));
          float edge = smoothstep(0., .12, vUv.x) * smoothstep(1., .88, vUv.x) * smoothstep(0., .1, vUv.y) * smoothstep(1., .85, vUv.y);
          float d = body * 1.25 + (m - .5) * 1.05, th = mix(.10, 1.0, age * age * .9 + age * .1), a = smoothstep(th, th + .22, d) * edge;
          float h = clamp((d - th) * 1.15 * vB.z * (1. - age * .45), 0., 1.);
          vec3 col = mix(vec3(.5, .03, .002), vec3(1.5, .22, .008), smoothstep(.0, .3, h)); col = mix(col, vec3(2.5, .82, .05), smoothstep(.28, .66, h)); col = mix(col, vec3(3.5, 2.2, .62), smoothstep(.66, 1., h));
          if (a < .004) discard; gl_FragColor = vec4(col, 1.);
          ${END} gl_FragColor = vec4(gl_FragColor.rgb * a, a * .62);
        }`,
    }), 11);
  }
  add(x, y, z, vx, vy, vz, life, size, heat = 1, stretch = 1.5) { const k = this.slot(); if (k < 0) return; const d = this.d; d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = vx; d[k + 4] = vy; d[k + 5] = vz; d[k + 6] = 0; d[k + 7] = life; d[k + 8] = size; d[k + 9] = Math.random(); d[k + 10] = heat; d[k + 11] = stretch; }
  update(dt, wx, wz) {
    const d = this.d, S = this.S;
    for (let i = this.n - 1; i >= 0; i--) { const k = i * S; d[k + 6] += dt / d[k + 7]; if (d[k + 6] >= 1) { this.kill(i); continue; } const y = Math.min(1, dt * 1.6); d[k + 3] += (wx * .55 - d[k + 3]) * y; d[k + 5] += (wz * .3 + .15 - d[k + 5]) * y; d[k + 4] += 1.6 * dt; d[k] += d[k + 3] * dt; d[k + 1] += d[k + 4] * dt; d[k + 2] += d[k + 5] * dt; }
    const [A, B, C] = this.a.map((b) => b.array);
    for (let i = 0; i < this.n; i++) { const k = i * S; A[i * 4] = d[k]; A[i * 4 + 1] = d[k + 1]; A[i * 4 + 2] = d[k + 2]; A[i * 4 + 3] = d[k + 8]; B[i * 4] = d[k + 6]; B[i * 4 + 1] = d[k + 9]; B[i * 4 + 2] = d[k + 10]; B[i * 4 + 3] = d[k + 11]; const v = 1 / Math.max(1.5, d[k + 4]); C[i * 2] = d[k + 3] * v; C[i * 2 + 1] = d[k + 5] * v; }
    this.flush();
  }
}

// ---------------------------------------------------------------- Rauch und Dampf
// x y z vx vy vz alter leben s0 s1 zufall drehung drehtempo r g b a glut auftrieb
export class Smoke extends Pool {
  constructor(cap, U, order) {
    super(cap, 19, [['iA', 4], ['iB', 4], ['iC', 4]], new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, premultipliedAlpha: false,
      vertexShader: `attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; varying vec2 vUv; varying vec2 vR; varying vec4 vB; varying vec4 vC;
        void main() { vUv = uv; vB = iB; vC = iC; float s = sin(iB.z), k = cos(iB.z); vR = vec2(k, s); vec4 c = modelViewMatrix * vec4(iA.xyz, 1.); vec2 p = position.xy * iA.w; c.xy += vec2(p.x * k - p.y * s, p.x * s + p.y * k); gl_Position = projectionMatrix * c; }`,
      fragmentShader: `uniform sampler2D uNoise; uniform float uTime; uniform vec3 uSunV, uSunC, uAmb; varying vec2 vUv; varying vec2 vR; varying vec4 vB; varying vec4 vC;
        void main() {
          vec2 q = vUv * 2. - 1.; float r = length(q), sd = vB.y, age = vB.x; if (r > 1.) discard;
          vec2 o = vec2(sd * 9.1, sd * 4.7); float n = texture2D(uNoise, vUv * .34 + o + uTime * .012).r, m = texture2D(uNoise, vUv * .8 + o.yx - uTime * .02).g, f = n * .65 + m * .35;
          float dens = (1. - smoothstep(.1, 1., r)) * 1.25 + (f - .5) * .95, th = age * age * .75, a = smoothstep(th, th + .55, dens) * vC.a * smoothstep(1., .82, r);
          if (a < .004) discard;
          vec3 N = normalize(vec3(q * .9 + (vec2(n, m) - .5) * 1.5, .75)); N.xy = vec2(N.x * vR.x - N.y * vR.y, N.x * vR.y + N.y * vR.x);
          float l = clamp(dot(N, uSunV) * .6 + .45, 0., 1.), up = N.y * .5 + .5;
          vec3 col = vC.rgb * (uAmb * mix(.6, 1.15, up) + uSunC * l) + vec3(1.5, .42, .06) * vB.w * (1. - up * .75) * (.5 + f * .7);
          gl_FragColor = vec4(col, 1.); ${END} gl_FragColor.a = a;
        }`,
    }), order); this.keys = new Float32Array(cap); this.idx = new Uint16Array(cap); this.view = new THREE.Vector3(0, 0, 1);
  }
  add(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, glow = 0, buoy = .6) { const k = this.slot(); if (k < 0) return; const d = this.d; d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = vx; d[k + 4] = vy; d[k + 5] = vz; d[k + 6] = 0; d[k + 7] = life; d[k + 8] = s0; d[k + 9] = s1; d[k + 10] = Math.random(); d[k + 11] = Math.random() * 6.28; d[k + 12] = (Math.random() - .5) * .5; d[k + 13] = r; d[k + 14] = g; d[k + 15] = b; d[k + 16] = a; d[k + 17] = glow; d[k + 18] = buoy; }
  update(dt, wx, wz, cam) {
    const d = this.d, S = this.S;
    for (let i = this.n - 1; i >= 0; i--) { const k = i * S; d[k + 6] += dt / d[k + 7]; if (d[k + 6] >= 1) { this.kill(i); continue; } const y = Math.min(1, dt * .8), h = Math.min(1.6, .5 + Math.max(0, d[k + 1]) * .09); d[k + 3] += (wx * h - d[k + 3]) * y; d[k + 5] += (wz * h - d[k + 5]) * y; d[k + 4] += (d[k + 18] * 3 - d[k + 4]) * y; d[k] += d[k + 3] * dt; d[k + 1] = Math.max(.15, d[k + 1] + d[k + 4] * dt); d[k + 2] += d[k + 5] * dt; d[k + 11] += d[k + 12] * dt; }
    const n = this.n, K = this.keys, I = this.idx; for (let i = 0; i < n; i++) { const k = i * S; I[i] = i; K[i] = d[k] * cam.x + d[k + 1] * cam.y + d[k + 2] * cam.z; }
    I.subarray(0, n).sort((a, b) => K[a] - K[b]); // hinten zuerst (cam zeigt zur Kamera)
    const [A, B, C] = this.a.map((b) => b.array);
    for (let j = 0; j < n; j++) { const k = I[j] * S, t = d[k + 6], e = 1 - (1 - t) * (1 - t); A[j * 4] = d[k]; A[j * 4 + 1] = d[k + 1]; A[j * 4 + 2] = d[k + 2]; A[j * 4 + 3] = d[k + 8] + (d[k + 9] - d[k + 8]) * e; B[j * 4] = t; B[j * 4 + 1] = d[k + 10]; B[j * 4 + 2] = d[k + 11]; B[j * 4 + 3] = d[k + 17] * (1 - t) * (1 - t); C[j * 4] = d[k + 13]; C[j * 4 + 1] = d[k + 14]; C[j * 4 + 2] = d[k + 15]; C[j * 4 + 3] = d[k + 16] * Math.min(1, t * 9); }
    this.flush();
  }
}

// ---------------------------------------------------------------- Streifen: Wasser oder Funken
// x y z vx vy vz alter leben groesse masse art(0 Strahl, 1 Sprüh, 2 Spritzer, 3 Ronny, 4 Nebel) zufall
export class Streaks extends Pool {
  constructor(cap, U, spark) {
    super(cap, 12, [['iA', 4], ['iB', 4], ['iC', 2]], new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, ...(spark ? { blending: THREE.AdditiveBlending } : {}),
      vertexShader: `attribute vec4 iA; attribute vec4 iB; attribute vec2 iC; varying vec2 vUv; varying vec3 vC;
        void main() { vUv = uv; vC = vec3(iC, iB.w); vec4 c = modelViewMatrix * vec4(iA.xyz, 1.); vec3 v = (modelViewMatrix * vec4(iB.xyz, 0.)).xyz; float sp = length(v); vec3 u = sp > .01 ? v / sp : vec3(0., 1., 0.), e = normalize(c.xyz), s = cross(e, u); float sl = length(s); s = sl > .03 ? s / sl : vec3(1., 0., 0.);
          float len = iA.w * ${spark ? '1.2 + sp * .035' : '1.0 + sp * .034'}; c.xyz += s * position.x * iA.w + u * (position.y - .35) * len; gl_Position = projectionMatrix * c; }`,
      fragmentShader: spark ? `varying vec2 vUv; varying vec3 vC; void main() { float x = abs(vUv.x * 2. - 1.), y = abs(vUv.y * 2. - 1.), a = (1. - x * x) * (1. - y * y); gl_FragColor = vec4(mix(vec3(1.6, .28, .02), vec3(3.4, 1.7, .5), a * (1. - vC.x)) , 1.); ${END} gl_FragColor.a = a * vC.z; }`
        : `uniform sampler2D uNoise; uniform vec3 uSunC, uAmb; varying vec2 vUv; varying vec3 vC;
        void main() { float x = abs(vUv.x * 2. - 1.), y = vUv.y, age = vC.x; float n = texture2D(uNoise, vec2(vUv.x * .22 + vC.y * 3.7, y * .5 + vC.y * 8.3)).g; float a = (1. - x * x) * smoothstep(0., .22, y) * smoothstep(1., .72, y); a *= smoothstep(age * .75, age * .75 + .42, n + .22 * (1. - x)); if (a * vC.z < .004) discard;
          vec3 L = max(uAmb * 1.25 + uSunC * .7, vec3(.55, .6, .68)), col = mix(vec3(.42, .66, .82), vec3(1.25, 1.32, 1.36), pow(1. - x, 1.6) * .8 + n * .2) * L; gl_FragColor = vec4(col, 1.); ${END} gl_FragColor.a = a * vC.z; }`,
    }), spark ? 12 : 14); this.spark = spark;
  }
  add(x, y, z, vx, vy, vz, life, size, mass = 0, kind = 0) { const k = this.slot(); if (k < 0) return -1; const d = this.d; d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = vx; d[k + 4] = vy; d[k + 5] = vz; d[k + 6] = 0; d[k + 7] = life; d[k + 8] = size; d[k + 9] = mass; d[k + 10] = kind; d[k + 11] = Math.random(); return k; }
  /** hit(d, k, ox, oy, oz) -> true: Teilchen ist verbraucht */
  update(dt, wx, wz, hit) {
    const d = this.d, S = this.S, spark = this.spark;
    for (let i = this.n - 1; i >= 0; i--) {
      const k = i * S; d[k + 6] += dt / d[k + 7]; if (d[k + 6] >= 1) { this.kill(i); continue; } const kind = d[k + 10], ox = d[k], oy = d[k + 1], oz = d[k + 2];
      const c = spark ? 1.1 : kind === 4 ? 2.4 : kind === 1 ? .95 : kind === 2 ? .6 : .13, y = 1 - Math.exp(-c * dt), vy = d[k + 4]; d[k + 3] += (wx * (spark ? 1.2 : 1) - d[k + 3]) * y; d[k + 5] += (wz - d[k + 5]) * y; d[k + 4] += spark ? (2.2 + Math.sin(d[k + 6] * 30 + d[k + 11] * 40) * 5 - vy) * y : -(kind === 4 ? 2 : 9.81) * dt - vy * y;
      d[k] += d[k + 3] * dt; d[k + 1] += d[k + 4] * dt; d[k + 2] += d[k + 5] * dt; if (hit && hit(d, k, ox, oy, oz)) this.kill(i);
    }
    const [A, B, C] = this.a.map((b) => b.array);
    for (let i = 0; i < this.n; i++) { const k = i * S, t = d[k + 6], kind = d[k + 10]; const g = spark ? 1 : kind === 0 || kind === 3 ? 1 + t * 3.6 : kind === 1 ? 1 + t * 4.5 : kind === 4 ? 1 + t * 5 : 1; A[i * 4] = d[k]; A[i * 4 + 1] = d[k + 1]; A[i * 4 + 2] = d[k + 2]; A[i * 4 + 3] = d[k + 8] * g; B[i * 4] = d[k + 3]; B[i * 4 + 1] = d[k + 4]; B[i * 4 + 2] = d[k + 5]; B[i * 4 + 3] = spark ? 1 - t : kind === 4 ? .3 * (1 - t) : (kind === 1 ? .5 : .9) * (1 - t * t * .7); C[i * 2] = t; C[i * 2 + 1] = d[k + 11]; }
    this.flush();
  }
}

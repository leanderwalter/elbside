// Fahrzeug-Effekte in wenigen Zeichenaufrufen: Partikel (Rauch, Staub, Funken, Wasser), Reifenspuren, Schattenflecken, Lichtkegel am Boden, Lampenschein.
// Erreichbar für alle Fahrzeuge über ctx.vehicles.fx: fx.puff({...}), fx.smoke/dust/sparks/splash/bubbles(x,y,z,...), fx.skid(key, x,y,z, nx,ny,nz, breite, stärke)
import * as THREE from 'three';
const N = 900, SK = 2600, MAXB = 160, MAXG = 700, _c = new THREE.Color(), _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);

export class Effects {
  constructor(ctx) {
    this.ctx = ctx; this.t = 0; this.root = new THREE.Group(); this.root.name = 'fahrzeug-effekte'; ctx.scene.add(this.root); this.#particles(); this.#skids(); this.#decals(); this.#glow();
  }
  // --- Partikel: Bahn rechnet die Grafikkarte, nur neue Teilchen werden hochgeladen ---
  #particles() {
    const g = new THREE.BufferGeometry(), A = this.pa = {}; for (const [k, n] of [['position', 3], ['aV', 4], ['aT', 4], ['aC', 4], ['aP', 4]]) { A[k] = new THREE.BufferAttribute(new Float32Array(N * n), n).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, A[k]); } A.aT.array.fill(-1e3); this.pi = 0;
    this.pu = { uT: { value: 0 }, uH: { value: 720 }, uL: { value: new THREE.Color(1, 1, 1) } }; this.hell = this.frei = 1; this.hT = 0;
    const m = new THREE.ShaderMaterial({ uniforms: this.pu, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
      vertexShader: `attribute vec4 aV, aT, aC, aP; uniform float uT, uH; varying vec4 vC; varying float vA, vS, vR;
        void main() { float t = uT - aT.x, k = t / aT.y; if (k >= 1. || k < 0.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
          float d = max(.01, aV.w), e = (1. - exp(-d * t)) / d; vec3 p = position + aV.xyz * e + vec3(0., -.5 * aP.x * t * t, 0.);
          vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(mix(aT.z, aT.w, sqrt(k)) * uH * projectionMatrix[1][1] / max(.3, -v.z), 1., 320.);
          vC = aC; vA = aC.a * (1. - k) * smoothstep(0., .06, k + aP.z) * smoothstep(.2, 1.6, -v.z); vS = aP.y; vR = aP.w; }`,
      fragmentShader: `varying vec4 vC; varying float vA, vS, vR; uniform vec3 uL;
        void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; float a = 1. - d;
          if (vS < .5) { vec2 r = mat2(cos(vR), -sin(vR), sin(vR), cos(vR)) * q * 2.7 + vR; float n = sin(r.x + 1.7 * sin(r.y * 1.3)) * sin(r.y + 1.4 * sin(r.x * 1.1 + 2.)); a = clamp(1. - d * (1.2 + .55 * n), 0., 1.) * (1. - .22 * n) * (1. - d * .4) * smoothstep(1., .75, d); } // ausgefranst statt kreisrund, jedes Wölkchen anders gedreht
          a *= vA; vec3 c = vC.rgb * (vS > .5 ? vec3(1.) : uL * (1. - .22 * q.y)); gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, vS > .5 ? a * .1 : a); }` });
    const o = this.po = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; this.root.add(o);
  }
  /** {x,y,z, vx,vy,vz, life, s0, s1, color, a, g (Schwerkraft), drag, add (leuchtet)} */
  puff(o) {
    const i = this.pi, A = this.pa; this.pi = (i + 1) % N; _c.set(o.color ?? '#ccc'); A.position.setXYZ(i, o.x, o.y, o.z); A.aV.setXYZW(i, o.vx ?? 0, o.vy ?? 0, o.vz ?? 0, o.drag ?? 1.5); A.aT.setXYZW(i, this.t, o.life ?? 1, o.s0 ?? .2, o.s1 ?? 1); const b = o.add ? o.glow ?? 3 : 1; A.aC.setXYZW(i, _c.r * b, _c.g * b, _c.b * b, o.a ?? .5); A.aP.setXYZW(i, o.g ?? 0, o.add ? 1 : 0, o.add ? 1 : 0, rnd(6.28));
    this._lo = Math.min(this._lo ?? i, i); this._hi = Math.max(this._hi ?? i, i); this.last = this.t + (o.life ?? 1);
  }
  smoke(x, y, z, vx = 0, vz = 0, k = 1, color = '#e4e2de') { this.puff({ x: x + rnd(.1, -.1), y, z: z + rnd(.1, -.1), vx: vx * .3 + rnd(.6, -.6), vy: rnd(1.1, .5), vz: vz * .3 + rnd(.6, -.6), life: rnd(1.7, .9), s0: .3, s1: rnd(2.6, 1.6) * k, color, a: .34 * k, drag: 1.4 }); }
  dust(x, y, z, vx = 0, vz = 0, k = 1, color = '#b9a585') { this.puff({ x: x + rnd(.2, -.2), y, z: z + rnd(.2, -.2), vx: vx * .25 + rnd(1, -1), vy: rnd(1.3, .4), vz: vz * .25 + rnd(1, -1), life: rnd(1.5, .7), s0: .35, s1: rnd(2.8, 1.4) * k, color, a: .3 * k, drag: 1.8, g: .4 }); }
  sparks(x, y, z, nx = 0, nz = 0, n = 10, v = 5) { for (let i = 0; i < n; i++) this.puff({ x, y, z, vx: nx * v * rnd(1, .2) + rnd(v, -v) * .6, vy: rnd(v * .9, .3), vz: nz * v * rnd(1, .2) + rnd(v, -v) * .6, life: rnd(.55, .2), s0: .055, s1: .02, color: Math.random() < .5 ? '#ffd27a' : '#ffae42', a: 1, g: 9.8, drag: .8, add: true, glow: 5 }); }
  debris(x, y, z, n = 6, color = '#3a3d40', v = 4) { for (let i = 0; i < n; i++) this.puff({ x, y, z, vx: rnd(v, -v), vy: rnd(v, 1), vz: rnd(v, -v), life: rnd(1.1, .5), s0: .09, s1: .06, color, a: 1, g: 9.8, drag: .4 }); }
  splash(x, y, z, k = 1) { for (let i = 0, n = Math.min(26, 6 + k * 12 | 0); i < n; i++) { const a = rnd(6.28), v = rnd(3.4, 1) * Math.sqrt(k); this.puff({ x: x + Math.cos(a) * .6, y, z: z + Math.sin(a) * .6, vx: Math.cos(a) * v, vy: rnd(4.6, 1.6) * Math.sqrt(k), vz: Math.sin(a) * v, life: rnd(1.1, .6), s0: .14, s1: rnd(.9, .4), color: '#dfeaec', a: .6, g: 9, drag: .7 }); } }
  bubbles(x, y, z, r = 1) { const a = rnd(6.28), d = rnd(r); this.puff({ x: x + Math.cos(a) * d, y, z: z + Math.sin(a) * d, vy: rnd(.5, .1), life: rnd(1, .5), s0: .1, s1: rnd(.5, .25), color: '#eef6f6', a: .65, drag: 2 }); }

  // --- Reifenspuren: ein Netz, ringförmig überschrieben ---
  #skids() {
    const g = new THREE.BufferGeometry(), P = this.sp = new THREE.BufferAttribute(new Float32Array(SK * 12), 3).setUsage(THREE.DynamicDrawUsage), C = this.sc = new THREE.BufferAttribute(new Float32Array(SK * 16), 4).setUsage(THREE.DynamicDrawUsage), I = new Uint32Array(SK * 6);
    for (let i = 0; i < SK; i++) { const k = i * 4; I.set([k, k + 2, k + 1, k + 1, k + 2, k + 3], i * 6); } g.setAttribute('position', P); g.setAttribute('color', C); g.setIndex(new THREE.BufferAttribute(I, 1)); this.si = 0; this.trails = new Map();
    const o = this.so = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); o.frustumCulled = false; o.renderOrder = 2; o.visible = false; this.root.add(o);
  }
  /** Spur fortsetzen; key = Rad (Objekt), a = Stärke 0..1; Unterbrechung mit a = 0 */
  skid(key, x, y, z, a, w = .2, loose = false) {
    let t = this.trails.get(key); if (a <= .02) { if (t) t.on = false; return; } if (!t) this.trails.set(key, t = { on: false }); y += .025;
    if (!t.on || Math.hypot(x - t.x, z - t.z) > 3) { Object.assign(t, { on: true, x, y, z, a: 0, lx: null }); return; } const dx = x - t.x, dz = z - t.z, l = Math.hypot(dx, dz); if (l < .22) return; const nx = -dz / l * w / 2, nz = dx / l * w / 2, al = Math.min(.62, a * (loose === 2 ? .8 : loose ? .4 : .62)), i = this.si; this.si = (i + 1) % SK; const P = this.sp, C = this.sc, k = i * 4;
    if (t.lx == null) { t.lx = t.x + nx; t.ly = t.y; t.lz = t.z + nz; t.rx = t.x - nx; t.rz = t.z - nz; } P.setXYZ(k, t.lx, t.ly, t.lz); P.setXYZ(k + 1, t.rx, t.ly, t.rz); P.setXYZ(k + 2, x + nx, y, z + nz); P.setXYZ(k + 3, x - nx, y, z - nz); const r = loose === 2 ? .05 : loose ? .09 : .012, g = loose === 2 ? .054 : loose ? .06 : .012, b = loose === 2 ? .062 : loose ? .03 : .014; /* 2 = Spur im Schnee */ for (let j = 0; j < 4; j++) C.setXYZW(k + j, r, g, b, j < 2 ? t.a : al);
    P.addUpdateRange(k * 3, 12); C.addUpdateRange(k * 4, 16); P.needsUpdate = C.needsUpdate = true; Object.assign(t, { x, y, z, a: al, lx: x + nx, ly: y, lz: z + nz, rx: x - nx, rz: z - nz }); this.so.visible = true;
  }
  drop(key) { this.trails.delete(key); }

  // --- Schattenfleck und Lichtkegel am Boden ---
  #decals() {
    const pl = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), vs = 'varying vec2 vU; varying float vA; attribute float aA; void main() { vU = uv * 2. - 1.; vA = aA; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }';
    const make = (fs, o) => { const g = pl.clone(), a = new THREE.InstancedBufferAttribute(new Float32Array(MAXB), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aA', a); const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, ...o }), MAXB); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.renderOrder = 1; m.a = a; this.root.add(m); return m; };
    this.blob = make('varying vec2 vU; varying float vA; void main() { vec2 q = max(abs(vU) - vec2(.42, .62), 0.) / vec2(.58, .38); float d = clamp(1. - length(q), 0., 1.); gl_FragColor = vec4(0., 0., 0., vA * d * d * (3. - 2. * d)); }', {});
    this.pool = make('varying vec2 vU; varying float vA; void main() { float d = vU.y * .5 + .5, w = mix(.22, .95, d); float s = 1. - smoothstep(.15, 1., abs(vU.x) / w); float a = s * smoothstep(0., .12, d) * pow(1. - d, 1.4) * 1.5; gl_FragColor = vec4(vec3(1., .93, .78) * a * vA, 1.); }', { blending: THREE.AdditiveBlending });
  }
  #put(m, v, w, l, oz, a, lift) { const i = m.count; if (i >= MAXB) return; const N = v.N?.y > .3 ? v.N : _y.set(0, 1, 0), h = v.heading; _y.copy(N); _z.set(Math.sin(h), 0, Math.cos(h)); _z.addScaledVector(_y, -_z.dot(_y)).normalize(); _x.crossVectors(_y, _z); _m.makeBasis(_x, _y, _z); const e = _m.elements, p = v.pos; for (let k = 0; k < 3; k++) { e[k] *= w; e[8 + k] *= l; } const gy = v.gyo ?? 0; e[12] = p.x + _z.x * oz + _y.x * lift; e[13] = p.y - gy + _z.y * oz + lift; e[14] = p.z + _z.z * oz + _y.z * lift; m.setMatrixAt(i, _m); m.a.setX(i, a); m.count++; }
  begin() { this.blob.count = this.pool.count = this.gn = 0; }
  shadow(v, a = .5) { this.#put(this.blob, v, v.dims.w * 1.45, v.dims.l * 1.22, 0, a, .035); }
  beam(v, a) { this.#put(this.pool, v, 7, 15, -v.dims.l / 2 - 7.2, a, .06); }

  // --- Lampenschein ---
  #glow() {
    const g = new THREE.BufferGeometry(); this.gp = new THREE.BufferAttribute(new Float32Array(MAXG * 4), 4).setUsage(THREE.DynamicDrawUsage); this.gc = new THREE.BufferAttribute(new Float32Array(MAXG * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXG * 3), 3)); g.setAttribute('aP', this.gp); g.setAttribute('aC', this.gc); this.gn = 0;
    this.go = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.pu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 aP; attribute vec3 aC; varying vec3 vC; uniform float uH; void main() { vec4 v = viewMatrix * vec4(aP.xyz, 1.); vC = aC; v.xyz *= 1. - .35 / max(1., -v.z); gl_Position = projectionMatrix * v; gl_PointSize = clamp(aP.w * uH * projectionMatrix[1][1] / max(.3, -v.z), 2., 260.); }',
      fragmentShader: 'varying vec3 vC; void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = length(q); if (d > 1.) discard; float a = pow(1. - d, 2.6) + .5 * pow(max(0., 1. - d * 4.), 1.5); gl_FragColor = vec4(vC * a, 1.); }' })); this.go.frustumCulled = false; this.go.renderOrder = 7; this.root.add(this.go);
  }
  glow(x, y, z, size, r, g, b) { const i = this.gn; if (i >= MAXG) return; this.gp.setXYZW(i, x, y, z, size); this.gc.setXYZ(i, r, g, b); this.gn++; }

  update(dt) {
    this.t += dt; const u = this.pu, sky = this.ctx.sky; u.uT.value = this.t; u.uH.value = this.ctx.renderer.domElement.height * .5; this.po.visible = (this.last ?? -1) > this.t; if (this.po.visible || this.so.visible) this.#licht(sky, dt);
    if (this._hi != null) { const A = this.pa; for (const k in A) { const a = A[k], n = a.itemSize; a.addUpdateRange(this._lo * n, (this._hi - this._lo + 1) * n); a.needsUpdate = true; } this._lo = this._hi = null; }
    if (this.trails.size > 200) for (const [k, t] of this.trails) if (!t.on) this.trails.delete(k);
  }
  /** Licht auf Rauch, Staub, Gischt und Reifenspuren: Himmel und Sonne (oder Mond) von sky.js, 1 = klarer Nachmittag. Steht zwischen uns und der Sonne ein Haus, bleibt nur der Himmel */
  #licht(sky, dt) {
    const h = sky?.hemi, s = sky?.sunColor, u = this.pu.uL.value, sp = this.so.material.color; if (!h || !s) return sp.copy(u.setScalar(.16 + .84 * (1 - (sky?.night ?? 0)))); const F = this.ctx.vehicles?.focus ?? this.ctx.camera.position;
    if (this.po.visible && (this.hT -= dt) <= 0) { this.hT = .25; this.frei = sky.lightDir && this.ctx.world.raycast?.(_x.set(F.x, F.y + 1.6, F.z), sky.lightDir, 90) ? 0 : 1; } this.hell += (this.frei - this.hell) * Math.min(1, dt * 5);
    const tief = Math.min(1, .25 + (sky.lightDir?.y ?? 1) * 1.6) * .08, m = s.r * .21 + s.g * .72 + s.b * .07; // steht die Sonne tief, liegt fast alles im Schatten von Bäumen, die der Strahl nicht kennt; ihr Ton halb entsättigt, sonst glüht Staub abends orange
    for (const k of ['r', 'g', 'b']) { const hi = h.color[k] * .19 + h.groundColor[k] * .13, so = (s[k] + m) * tief; u[k] = Math.min(1.15, Math.max(.05, hi + so * this.hell)); sp[k] = Math.min(1, Math.max(.05, hi + so)); } // Spuren liegen weit verstreut: ohne den Schatten, in dem wir selbst gerade stehen
  }
  /** nach dem Einsammeln aller Flecken und Lichter */
  flush() { for (const m of [this.blob, this.pool]) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = m.a.needsUpdate = true; } } this.go.visible = this.gn > 0; this.go.geometry.setDrawRange(0, this.gn); if (this.gn) for (const [a, n] of [[this.gp, 4], [this.gc, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.gn * n); a.needsUpdate = true; } }
}

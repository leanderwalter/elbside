// Wasser-Effekte des Bootsrennens: Kielwasser (Bild und Rechnung), Gischt, Wellenkämme, Ringe, Pfeile auf dem Wasser, Konfetti.
import * as THREE from 'three';
const N = 38, SP = [-1.5, -1, -.6, 0, .6, 1, 1.5], K = SP.length, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/** Schaumbild: weiche, zerrissene Flecken, kachelbar */
function schaumbild() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); let a = 7; const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 620; i++) { const x = r() * n, y = r() * n, q = 2 + r() * r() * 15, al = .1 + r() * .32; for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { if (x + dx < -20 || x + dx > n + 20 || y + dy < -20 || y + dy > n + 20) continue; const w = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, q); w.addColorStop(0, `rgba(255,255,255,${al})`); w.addColorStop(.7, `rgba(255,255,255,${al * .7})`); w.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = w; g.fillRect(x + dx - q, y + dy - q, q * 2, q * 2); } }
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { const x = r() * n, y = r() * n, q = 2 + r() * 8; for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { if (x + dx < -10 || x + dx > n + 10 || y + dy < -10 || y + dy > n + 10) continue; const w = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, q); w.addColorStop(0, 'rgba(0,0,0,.95)'); w.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = w; g.fillRect(x + dx - q, y + dy - q, q * 2, q * 2); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class Effekte {
  /** g = Spiel, L = Wasserspiegel, n = Zahl der Boote */
  constructor(g, L, n) {
    this.g = g; this.L = L; this.tex = schaumbild(); this.weg = [this.tex]; this.zeit = 0;
    // Kielwasser: ein Netz für alle Boote
    const geo = this.kg = new THREE.BufferGeometry(), V = n * N * K; this.kp = new Float32Array(V * 3); this.kc = new Float32Array(V * 4).fill(1); const uv = new Float32Array(V * 2), idx = [];
    for (let b = 0; b < n; b++) for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const v = (b * N + i) * K + j; this.kc[v * 4 + 3] = 0; if (i < N - 1 && j < K - 1) idx.push(v, v + 1, v + K, v + 1, v + K + 1, v + K); } this.kuv = uv;
    geo.setAttribute('position', new THREE.BufferAttribute(this.kp, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(this.kc, 4).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(idx);
    const m = this.schaum = this.neu(new THREE.MeshBasicMaterial({ map: this.tex, opacity: .82, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })), mesh = g.add(new THREE.Mesh(geo, m)); mesh.frustumCulled = false; mesh.renderOrder = 4;
    this.spur = Array.from({ length: n }, () => ({ p: Array.from({ length: N }, () => ({ x: 0, z: 0, rx: 1, rz: 0, t: -99, v: 0, luft: 1, d: 0 })), i: 0, n: 0, d: 0, stark: 1 }));
    this.gischtAn(); this.ringeAn();
  }
  neu(m) { this.weg.push(m); return m; }

  // --- Kielwasser ---
  /** Spur verlängern; b: {x,z,h,v,luft}, Heckpunkt */
  spurPunkt(k, x, z, h, v, luft, stark = 1) {
    const s = this.spur[k], a = s.p[s.i]; s.stark = stark; const d = s.n ? Math.hypot(x - a.x, z - a.z) : 9; let q = a; if (d > 2.1) { s.i = (s.i + 1) % N; q = s.p[s.i]; if (s.n < N) s.n++; s.d += d; q.d = s.d; } else if (!s.n) return; else if (d < .02) { a.t = this.zeit; return; }
    if (d > 2.1) { q.x = x; q.z = z; q.t = this.zeit; q.v = v; q.luft = luft ? 0 : 1; q.rx = Math.cos(h); q.rz = -Math.sin(h); }
    s.kopf = { x, z, rx: Math.cos(h), rz: -Math.sin(h), v, luft: luft ? 0 : 1 };
  }
  spurLeer(k) { this.spur[k].n = 0; }
  spurZeichnen() {
    const { kp, kc, kuv, zeit, L } = this;
    for (let b = 0; b < this.spur.length; b++) { const s = this.spur[b]; for (let i = 0; i < N; i++) { const leer = i >= s.n, a = i === 0 && s.kopf ? s.kopf : s.p[((s.i - i + (s.kopf ? 1 : 0)) % N + N) % N], al = i === 0 ? 0 : zeit - a.t, ds = i === 0 ? s.d + 1 : a.d, w = (.75 + al * 3.5) * (.8 + .2 * s.stark), nah = Math.exp(-al * 2.1), za = clamp(al * 1.4, 0, 1) * w, kr = clamp((a.v - 4) / 14, 0, 1) * a.luft * s.stark, rand = Math.exp(-al * .85) * kr, mitte = Math.exp(-al * 1.5) * kr, ende = i > N - 5 ? (N - 1 - i) / 4 : 1;
      for (let j = 0; j < K; j++) { const v = (b * N + i) * K + j, q = SP[j], e = Math.abs(q), hoch = e > .9 && e < 1.1 ? .1 * rand + .05 : .045, br = q * w + (e > .3 ? Math.sign(q) * za * (.13 * Math.sin(ds * .83 + q * 2) + .09 * Math.sin(ds * 1.9 + q * 5)) : 0); kp[v * 3] = a.x + a.rx * br; kp[v * 3 + 1] = L + hoch; kp[v * 3 + 2] = a.z + a.rz * br; kuv[v * 2] = q * w * .36 + b * .3; kuv[v * 2 + 1] = ds * .27; kc[v * 4 + 3] = leer ? 0 : ende * (e > 1.1 ? 0 : e > .9 ? .72 * rand : e > .3 ? .08 * rand + .2 * nah * kr : .36 * mitte + .4 * nah * kr); } } }
    for (const k of ['position', 'color', 'uv']) this.kg.attributes[k].needsUpdate = true;
  }
  /** Kielwasser der anderen an (x,z): schreibt {h: Wellenhöhe, sog: 0..1 Windschatten, wer} nach o */
  kiel(k, x, z, h, o) {
    o.h = 0; o.sog = 0; o.wer = -1; const fx = -Math.sin(h), fz = -Math.cos(h);
    for (let b = 0; b < this.spur.length; b++) { if (b === k) continue; const s = this.spur[b]; let m = 90, best = null; for (let i = 0; i < s.n; i++) { const a = s.p[(s.i - i + N) % N], d = (a.x - x) ** 2 + (a.z - z) ** 2; if (d < m) { m = d; best = a; } } if (!best) continue;
      const al = this.zeit - best.t, l = Math.abs((x - best.x) * best.rx + (z - best.z) * best.rz), w = (.75 + al * 3.5) * (.8 + .2 * s.stark), kr = clamp((best.v - 4) / 14, 0, 1) * best.luft * s.stark, q = (l - w) / .85; if (al < .12) continue; o.h += .3 * kr * Math.exp(-al * .7) * Math.exp(-q * q);
      const vor = fx * best.rz * -1 + fz * best.rx; if (l < Math.max(1.5, w * .72) && al < 1.15 && best.v > 12 && vor * -1 > -2) { const u = kr * (1 - al / 1.15) * 1.25; if (u > o.sog) { o.sog = Math.min(1, u); o.wer = b; } } }
    return o;
  }

  // --- Gischt ---
  gischtAn() {
    const n = this.gn = 1500, geo = this.gg = new THREE.BufferGeometry(); this.gp = new Float32Array(n * 3).fill(-999); this.gf = new Float32Array(n * 4); this.gs = new Float32Array(n); this.gv = new Float32Array(n * 3); this.gl = new Float32Array(n); this.gm = new Float32Array(n); this.gw = new Float32Array(n); this.gi = 0;
    geo.setAttribute('position', new THREE.BufferAttribute(this.gp, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('farbe', new THREE.BufferAttribute(this.gf, 4).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('gross', new THREE.BufferAttribute(this.gs, 1).setUsage(THREE.DynamicDrawUsage)); this.ga = new Float32Array(n * 3); for (let i = 0; i < n; i++) { this.ga[i * 3] = Math.random(); this.ga[i * 3 + 1] = Math.random(); } geo.setAttribute('art', new THREE.BufferAttribute(this.ga, 3).setUsage(THREE.DynamicDrawUsage));
    const m = this.neu(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { hoch: { value: 720 }, karte: { value: this.tex } }, vertexShader: 'attribute vec4 farbe; attribute float gross; attribute vec3 art; varying vec4 f; varying vec3 z; uniform float hoch; void main(){ f = farbe; z = art; vec4 p = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * p; gl_PointSize = clamp(gross * hoch / max(.5,-p.z), 0., 140.); }', fragmentShader: 'varying vec4 f; varying vec3 z; uniform sampler2D karte; void main(){ vec2 d = gl_PointCoord - .5; float r = dot(d,d)*4., a = f.a; if (z.z > .5) { float c = cos(z.x*6.3), s = sin(z.x*6.3); vec2 e = abs(mat2(c,s,-s,c)*d); if (e.x > .32 || e.y > .2) discard; } else { if (r > 1.) discard; float t = texture2D(karte, gl_PointCoord*.3 + z.xy).a; a *= (1.-r)*smoothstep(.12+.3*r, .7+.25*r, t)*1.35; } gl_FragColor = vec4(f.rgb, min(a,1.)); #include <tonemapping_fragment>\n#include <colorspace_fragment>\n }'.replace('); #include', ');\n#include') }));
    const p = this.g.add(new THREE.Points(geo, m)); p.frustumCulled = false; p.renderOrder = 6; this.gmat = m;
  }
  /** ein Tropfen; farbe [r,g,b], art 0 Wasser, 1 Konfetti (fällt langsam) */
  tropfen(x, y, z, vx, vy, vz, gr, leb, f = [1, 1, 1], al = .8, art = 0) { const i = this.gi = (this.gi + 1) % this.gn; this.gp[i * 3] = x; this.gp[i * 3 + 1] = y; this.gp[i * 3 + 2] = z; this.gv[i * 3] = vx; this.gv[i * 3 + 1] = vy; this.gv[i * 3 + 2] = vz; this.gs[i] = gr; this.gl[i] = this.gm[i] = leb; this.gf[i * 4] = f[0]; this.gf[i * 4 + 1] = f[1]; this.gf[i * 4 + 2] = f[2]; this.gf[i * 4 + 3] = al; this.gw[i] = art ? -al : al; this.ga[i * 3 + 2] = art; }
  /** Schwall: n Tropfen rundum */
  platsch(x, z, n, kraft, f, y = this.L) { const r = Math.random; for (let i = 0; i < n; i++) { const a = r() * 6.283, q = kraft * (.3 + r() * .7); this.tropfen(x + Math.cos(a) * .6, y + .1, z + Math.sin(a) * .6, Math.cos(a) * q * .6, q * (.7 + r() * .7), Math.sin(a) * q * .6, .16 + r() * .34, .5 + r() * .6, f, .75); } }
  gischtZeichnen(dt) { const { gp, gv, gl, gm, gf, gw, gs, L } = this; for (let i = 0; i < this.gn; i++) { if (gl[i] <= 0) continue; gl[i] -= dt; const k = i * 3; if (gl[i] <= 0) { gp[k + 1] = -999; gf[i * 4 + 3] = 0; continue; } const ko = gw[i] < 0; gv[k + 1] -= (ko ? 3.2 : 12) * dt; if (ko) { const d = Math.exp(-dt * 1.6); gv[k] *= d; gv[k + 1] *= d; gv[k + 2] *= d; } gp[k] += gv[k] * dt; gp[k + 1] += gv[k + 1] * dt; gp[k + 2] += gv[k + 2] * dt; if (gp[k + 1] < L - .05 && !ko) gl[i] = Math.min(gl[i], .04); const u = gl[i] / gm[i]; gf[i * 4 + 3] = Math.abs(gw[i]) * Math.min(1, u * 2.2); if (!ko) gs[i] += dt * .75; } for (const k of ['position', 'farbe', 'gross', 'art']) this.gg.attributes[k].needsUpdate = true; this.gmat.uniforms.hoch.value = this.g.ctx.renderer.domElement.height * .9; }

  // --- Ringe auf dem Wasser ---
  ringeAn() { const n = this.rn = 16, geo = new THREE.RingGeometry(.8, 1, 44, 2).rotateX(-Math.PI / 2), fa = new Float32Array(geo.attributes.position.count * 3); for (let i = 0; i < geo.attributes.position.count; i++) { const q = Math.hypot(geo.attributes.position.getX(i), geo.attributes.position.getZ(i)), a = q > .86 && q < .95 ? 1 : 0; fa.fill(a, i * 3, i * 3 + 3); } geo.setAttribute('color', new THREE.BufferAttribute(fa, 3)); this.rm = this.neu(new THREE.MeshBasicMaterial({ color: '#fff', vertexColors: true, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, blending: THREE.AdditiveBlending })); this.ri = this.g.add(new THREE.InstancedMesh(geo, this.rm, n)); this.ri.frustumCulled = false; this.ri.renderOrder = 5; this.r = Array.from({ length: n }, () => ({ t: 9, x: 0, z: 0, g: 1, d: 1 })); this.rk = 0; this.o = new THREE.Object3D(); this.rc = new THREE.Color(); for (let i = 0; i < n; i++) this.ri.setColorAt(i, this.rc.setRGB(0, 0, 0)); }
  ring(x, z, g = 6, d = .9, f = [.8, .9, 1]) { const r = this.r[this.rk = (this.rk + 1) % this.rn]; r.x = x; r.z = z; r.g = g; r.d = d; r.f = f; r.t = 0; }
  ringeZeichnen(dt) { for (let i = 0; i < this.rn; i++) { const r = this.r[i]; r.t += dt; const u = r.t / r.d; this.o.position.set(r.x, this.L + .07, r.z); const s = u < 1 ? r.g * (1 - (1 - u) ** 2.2) + .2 : 0; this.o.scale.set(s, 1, s); this.o.updateMatrix(); this.ri.setMatrixAt(i, this.o.matrix); const a = u < 1 ? (1 - u) * .7 : 0; const f = r.f ?? [1, 1, 1]; this.ri.setColorAt(i, this.rc.setRGB(a * f[0], a * f[1], a * f[2])); } this.ri.instanceMatrix.needsUpdate = true; this.ri.instanceColor.needsUpdate = true; }

  // --- Wellenkämme als Wasserkörper ---
  /** hoehe(u, v) im eigenen Raum (u quer, v längs = -z vorwärts), Feld b x l Meter. Gibt eine Gruppe zurück. */
  wellenkoerper(felder) {
    const pos = [], col = [], sch = [], uv = [], idx = []; let base = 0;
    for (const { b, l, nb, nl, hoehe, lage } of felder) { for (let i = 0; i <= nl; i++) for (let j = 0; j <= nb; j++) { const u = (j / nb - .5) * b, v = (i / nl - .5) * l, h = hoehe(u, v), p = lage(u, v), kante = Math.min(1, (1 - Math.abs(j / nb * 2 - 1)) * 5, (1 - Math.abs(i / nl * 2 - 1)) * 5); pos.push(p[0], h - .012, p[1]); const a = clamp((h - .04) / .5, 0, 1) ** .7 * kante, k = clamp(h / 1.05, 0, 1); col.push(.075 + .08 * k, .088 + .11 * k, .07 + .09 * k, a * .92); sch.push(1, 1, 1, clamp((h - .34) * 1.7, 0, 1) * kante); uv.push(u * .17, v * .17); if (i < nl && j < nb) { const q = base + i * (nb + 1) + j; idx.push(q, q + 1, q + nb + 1, q + 1, q + nb + 2, q + nb + 1); } } base += (nb + 1) * (nl + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(pos.map((v, i) => i % 3 === 1 ? v + .03 : v), 3)); f.setAttribute('color', new THREE.Float32BufferAttribute(sch, 4)); f.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); f.setIndex(idx);
    this.wm ??= this.neu(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: .2, metalness: 0, envMapIntensity: .8, side: THREE.DoubleSide, depthWrite: false })); this.ft ??= (() => { const t = this.tex.clone(); t.needsUpdate = true; this.weg.push(t); return t; })(); this.fm ??= this.neu(new THREE.MeshBasicMaterial({ map: this.ft, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    const o = new THREE.Group(), a = new THREE.Mesh(g, this.wm), c = new THREE.Mesh(f, this.fm); a.renderOrder = 2; c.renderOrder = 3; a.receiveShadow = true; o.add(a, c); return o;
  }

  // --- Leitpfeile ---
  pfeileAn(n) { const s = new THREE.Shape(); s.moveTo(0, 1.1); s.lineTo(1.35, -.1); s.lineTo(1.35, -.85); s.lineTo(0, .3); s.lineTo(-1.35, -.85); s.lineTo(-1.35, -.1); s.closePath(); const geo = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2 + .55); this.pm = this.neu(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .78, depthWrite: false, side: THREE.DoubleSide })); this.pf = this.g.add(new THREE.InstancedMesh(geo, this.pm, n)); this.pf.frustumCulled = false; this.pf.renderOrder = 5; this.pn = n; for (let i = 0; i < n; i++) this.pf.setColorAt(i, this.rc.setRGB(0, 0, 0)); }
  pfeil(i, x, z, h, a, gr = 1, f = [1, .56, .06], y = .5) { const k = clamp(a * 2.4, 0, 1), l = .75 + .7 * a; this.o.position.set(x, this.L + y, z); this.o.rotation.set(0, h, 0); this.o.scale.setScalar(gr * k); this.o.updateMatrix(); this.o.rotation.set(0, 0, 0); this.pf.setMatrixAt(i, this.o.matrix); this.pf.setColorAt(i, this.rc.setRGB(f[0] * l, f[1] * l, f[2] * l)); this.pf.instanceMatrix.needsUpdate = true; this.pf.instanceColor.needsUpdate = true; }

  zeichne(dt) { this.zeit += dt; if (this.ft) { this.ft.offset.y = (this.ft.offset.y + dt * .11) % 1; this.ft.offset.x = Math.sin(this.zeit * .7) * .04; } this.spurZeichnen(); this.gischtZeichnen(dt); this.ringeZeichnen(dt); }
  weg_() { for (const m of this.weg) m.dispose(); }
}

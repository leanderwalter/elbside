// Effekte für "schwan" und "biber": hochspringende Zahlen, Tropfen/Federn/Späne, Ringe und Schaum auf dem Wasser, Zeitlupe, Wackeln, Randpfeil.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), K = new THREE.Color(), HOCH = new THREE.Vector3(0, 1, 0);
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
export const dampA = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt));
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };

/** Im Winter liegt Schnee auf allem, was eben ist. Wasser und Tropfen: 'TROCKEN' (nie), Bewegtes: 'BEWEGT' (bleibt nicht liegen), siehe gfx/welt.js */
export const ohneSchnee = (m, art = 'BEWEGT') => { m.defines = { ...m.defines, [art]: '' }; return m; };

/** Baukasten für ein zusammengefasstes, eingefärbtes Netz: b.add(geometrie, farbe, {p, r, s}); b.mesh() */
export class Bau {
  constructor() { this.l = []; }
  add(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = 1, fn } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); geo.dispose();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(M.compose(P.set(...p), Q.setFromEuler(E.set(...r)), Array.isArray(s) ? S.set(...s) : S.setScalar(s)));
    const n = g.attributes.position.count, c = new Float32Array(n * 3), pos = g.attributes.position; K.set(color);
    for (let i = 0; i < n; i++) { const f = fn ? fn(pos.getX(i), pos.getY(i), pos.getZ(i), K.clone()) : K; c[i * 3] = f.r; c[i * 3 + 1] = f.g; c[i * 3 + 2] = f.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.l.push(g); return this;
  }
  geo() { const g = mergeGeometries(this.l); for (const x of this.l) x.dispose(); this.l = []; return g; }
  mesh(mat, shadow = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
}
/** Kugel mit verschobenen Punkten: fn(v) ändert v (Einheitskugel) */
export function klumpen(fn, w = 18, h = 14) { const g = new THREE.SphereGeometry(1, w, h), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/** Schlauch entlang einer Bézierkurve, jedes Bild neu geformt (Hals, Schwanz). radii: Radius je Ring */
export class Schlauch {
  constructor(mat, radii, seg = 10, flach = 1) {
    this.radii = radii; this.seg = seg; this.flach = flach; const n = radii.length, idx = []; this.pos = new Float32Array(n * (seg + 1) * 3); this.nor = new Float32Array(n * (seg + 1) * 3);
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.end = new THREE.Vector3(); this.dir = new THREE.Vector3();
  }
  set(p0, p1, p2, p3) {
    const n = this.radii.length, seg = this.seg, side = P.set(1, 0, 0);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t, x = a * p0.x + b * p1.x + c * p2.x + d * p3.x, y = a * p0.y + b * p1.y + c * p2.y + d * p3.y, z = a * p0.z + b * p1.z + c * p2.z + d * p3.z;
      const A = 3 * u * u, B = 6 * u * t, C = 3 * t * t; let tx = A * (p1.x - p0.x) + B * (p2.x - p1.x) + C * (p3.x - p2.x), ty = A * (p1.y - p0.y) + B * (p2.y - p1.y) + C * (p3.y - p2.y), tz = A * (p1.z - p0.z) + B * (p2.z - p1.z) + C * (p3.z - p2.z);
      const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; let ux = side.y * tz - side.z * ty, uy = side.z * tx - side.x * tz, uz = side.x * ty - side.y * tx; const k = Math.hypot(ux, uy, uz) || 1; ux /= k; uy /= k; uz /= k;
      const sx = ty * uz - tz * uy, sy = tz * ux - tx * uz, sz = tx * uy - ty * ux;
      for (let j = 0; j <= seg; j++) { const w = j / seg * Math.PI * 2, cs = Math.cos(w), sn = Math.sin(w) * this.flach, o = (i * (seg + 1) + j) * 3, r = this.radii[i], nx = sx * cs + ux * sn, ny = sy * cs + uy * sn, nz = sz * cs + uz * sn; this.pos[o] = x + nx * r; this.pos[o + 1] = y + ny * r; this.pos[o + 2] = z + nz * r; this.nor[o] = nx; this.nor[o + 1] = ny; this.nor[o + 2] = nz; }
      if (i === n - 1) { this.end.set(x, y, z); this.dir.set(tx, ty, tz); }
    }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.normal.needsUpdate = true;
  }
}

const CSS = `position:absolute;left:0;top:0;font:800 22px/1 var(--schrift-plakat,"Helvetica Neue",Arial,sans-serif);color:#fff;text-shadow:0 2px 0 #0007,0 0 10px #0008;white-space:nowrap;will-change:transform,opacity;opacity:0`;
export class Fx {
  constructor(g, o = {}) {
    this.g = g; this.ctx = g.ctx; this.shakeV = 0; this.slowEnd = 0; this.t = 0;
    this.el = g.html(''); this.pops = Array.from({ length: 16 }, () => { const d = document.createElement('div'); d.style.cssText = CSS; this.el.append(d); return { d, t: 9, x: 0, y: 0, z: 0, life: 1 }; }); this.pi = 0;
    // Teilchen: Tropfen (Kugeln) und Blättchen (Federn, Späne, Blätter)
    const mk = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; m.setColorAt(0, K.set('#fff')); m.instanceColor.setUsage(THREE.DynamicDrawUsage); g.add(m); this.off(() => { mat.map?.dispose(); mat.dispose(); m.dispose(); }); return { m, l: [], n }; };
    this.drops = mk(new THREE.IcosahedronGeometry(1, 1), ohneSchnee(new THREE.MeshStandardMaterial({ roughness: .15, transparent: true, opacity: .4, emissive: '#8fa9ad', emissiveIntensity: .2 }), 'TROCKEN'), o.drops ?? 260);
    this.flakes = mk(new THREE.BoxGeometry(1, .12, .45), ohneSchnee(new THREE.MeshStandardMaterial({ roughness: .9 })), o.flakes ?? 160); this.flakes.m.castShadow = false;
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), wm = (tex) => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.rings = mk(flat, wm(canvasTex(128, 128, (c) => { const r = c.createRadialGradient(64, 64, 38, 64, 64, 63); r.addColorStop(0, '#0000'); r.addColorStop(.45, '#fff2'); r.addColorStop(.75, '#fffb'); r.addColorStop(1, '#0000'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); })), o.rings ?? 60);
    this.foam = mk(flat.clone(), wm(canvasTex(128, 128, (c) => { let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 90; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * 46, r = 3 + R() * 11, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); } })), o.foam ?? 200);
    this.rings.m.renderOrder = this.foam.m.renderOrder = 6;
  }
  off(f) { this.g.off.push(f); }
  /** Zahl oder Wort springt an der Weltstelle hoch */
  pop(text, x, y, z, { color = '#fff', size = 24, life = 1.1 } = {}) { const p = this.pops[this.pi++ % this.pops.length]; p.d.textContent = text; p.d.style.color = color; p.d.style.fontSize = size + 'px'; Object.assign(p, { t: 0, x, y, z, life }); }
  _add(pool, o) { if (pool.l.length >= pool.n) pool.l.shift(); if (o.c) { K.set(o.c); o.cr = K.r; o.cg = K.g; o.cb = K.b; } pool.l.push(o); return o; }
  /** Tropfen: n Stück um (x,y,z), Kraft v (m/s), nach oben up */
  splash(x, y, z, n = 14, v = 3, { up = 4, size = .09, color = '#dff2f2', spread = .4, vx = 0, vz = 0 } = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.random(); this._add(this.drops, { x: x + Math.cos(a) * r * spread, y, z: z + Math.sin(a) * r * spread, vx: vx + Math.cos(a) * v * (.3 + r), vy: up * (.4 + Math.random() * .8), vz: vz + Math.sin(a) * v * (.3 + r), s: size * .62 * (.35 + Math.random() ** 2 * 1.3), t: 0, life: 1.6, floor: y - .1, c: color }); } }
  /** Blättchen: Federn (leicht), Späne, Blätter */
  puff(x, y, z, n = 10, { v = 2, up = 2.5, size = .16, color = '#fff', drag = 2.2, grav = 2.5, life = 2.2, spread = .5, vx = 0, vz = 0 } = {}) { const cs = Array.isArray(color) ? color : [color]; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.random(); this._add(this.flakes, { x: x + Math.cos(a) * r * spread, y: y + Math.random() * spread, z: z + Math.sin(a) * r * spread, vx: vx + Math.cos(a) * v * r, vy: up * (.3 + Math.random()), vz: vz + Math.sin(a) * v * r, s: size * (.6 + Math.random() * .8), t: 0, life: life * (.6 + Math.random() * .6), drag, grav, rx: Math.random() * 6, ry: Math.random() * 6, w: 3 + Math.random() * 6, c: cs[i % cs.length] }); } }
  ring(x, y, z, r = 2, life = 1, a = .5) { this._add(this.rings, { x, y, z, r0: r * .2, r1: r, t: 0, life, a }); }
  schaum(x, y, z, r = 1, life = 1.4, a = .5) { this._add(this.foam, { x, y, z, r0: r * .55, r1: r * 1.5, t: 0, life, a, rot: Math.random() * 6 }); }
  shake(v) { this.shakeV = Math.max(this.shakeV, v); }
  /** kurze Zeitlupe: scale .3, ms (echte Zeit) */
  slow(scale = .3, ms = 220) { this.ctx.time.scale = scale; this.slowEnd = performance.now() + ms; }
  update(dt) {
    this.t += dt; if (this.slowEnd && performance.now() > this.slowEnd) { this.slowEnd = 0; this.ctx.time.scale = 1; }
    this.shakeV = Math.max(0, this.shakeV - dt * 1.9 * (.4 + this.shakeV));
    for (const pool of [this.drops, this.flakes]) { const l = pool.l, m = pool.m; let k = 0;
      for (let i = 0; i < l.length; i++) { const o = l[i]; o.t += dt; if (o.t > o.life || o.floor != null && o.y < o.floor && o.vy < 0) continue; l[k++] = o;
        if (o.drag) { const d = Math.exp(-o.drag * dt); o.vx *= d; o.vz *= d; o.vy = o.vy * d - o.grav * dt; } else o.vy -= 9.8 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; }
      // dicht vor der Kamera verschwinden Tropfen und Blättchen, sonst fliegen sie riesig durchs Bild
      l.length = k; const kx = this.kx ?? 1e6, ky = this.ky ?? 0, kz = this.kz ?? 0, nah = pool === this.drops ? 2.2 : 1.8; for (let i = 0; i < k; i++) { const o = l[i], f = Math.min(1, (o.life - o.t) * 3) * smooth(nah, nah + 1.4, Math.hypot(o.x - kx, o.y - ky, o.z - kz)); if (o.drag) { Q.setFromEuler(E.set(o.rx + o.t * o.w, o.ry, Math.sin(o.t * o.w) * .8)); S.setScalar(o.s * f); } else { const v = Math.hypot(o.vx, o.vy, o.vz) || 1, z = Math.min(2.2, v * .3); Q.setFromUnitVectors(HOCH, P.set(o.vx / v, o.vy / v, o.vz / v)); S.set(o.s * f / (1 + z * .25), o.s * f * (1 + z), o.s * f / (1 + z * .25)); } m.setMatrixAt(i, M.compose(P.set(o.x, o.y, o.z), Q, S)); m.setColorAt(i, K.setRGB(o.cr, o.cg, o.cb)); }
      m.count = k; m.visible = k > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    for (const pool of [this.rings, this.foam]) { const l = pool.l, m = pool.m; let k = 0; for (const o of l) { o.t += dt; if (o.t < o.life) l[k++] = o; } l.length = k;
      for (let i = 0; i < k; i++) { const o = l[i], f = o.t / o.life, a = o.a * (1 - f) * (1 - f), r = lerp(o.r0, o.r1, 1 - (1 - f) * (1 - f)); Q.setFromEuler(E.set(0, o.rot ?? 0, 0)); m.setMatrixAt(i, M.compose(P.set(o.x, o.y + .03 + i * .0004, o.z), Q, S.set(r * 2, 1, r * 2))); m.setColorAt(i, K.setRGB(a, a, a)); }
      m.count = k; m.visible = k > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  /** in der Kamerafunktion nach dem Setzen aufrufen */
  camera(cam) {
    const s = this.shakeV * this.shakeV * .7, t = performance.now() * .001; if (s > .0005) { cam.position.x += Math.sin(t * 61) * s; cam.position.y += Math.sin(t * 73 + 1) * s; cam.rotateZ(Math.sin(t * 47) * s * .06); }
    cam.updateMatrixWorld(); this.kx = cam.position.x; this.ky = cam.position.y; this.kz = cam.position.z; const w = this.ctx.canvas.clientWidth || innerWidth, h = this.ctx.canvas.clientHeight || innerHeight, real = this.ctx.time.real || .016, oben = Math.max(78, h * .14); // Worte bleiben unter der Punktetafel
    for (const p of this.pops) { if (p.t > p.life) { if (p.on) { p.on = false; p.d.style.opacity = 0; } continue; } p.on = true; p.t += real; P.set(p.x, p.y + 1.6 * (1 - Math.exp(-p.t * 3)), p.z).project(cam); const f = p.t / p.life, s2 = p.t < .12 ? .5 + p.t / .12 * .75 : 1 + .25 * Math.max(0, 1 - (p.t - .12) * 6); if (P.z > 1) { p.d.style.opacity = 0; continue; } const py = (-P.y * .5 + .5) * h; p.d.style.opacity = f > .65 ? (1 - f) / .35 : 1; p.d.style.transform = `translate(${((P.x * .5 + .5) * w).toFixed(1)}px,${(py < -40 ? py : Math.max(oben, py)).toFixed(1)}px) translate(-50%,-50%) scale(${s2.toFixed(2)})`; }
  }
  /** Pfeil am Bildrand auf eine Weltstelle (null blendet aus) */
  arrow(cam, id, pos, { color = '#ff5a3c', label = '' } = {}) {
    this.arr ??= new Map(); let a = this.arr.get(id); if (!a) { a = document.createElement('div'); a.style.cssText = 'position:absolute;left:0;top:0;display:none;will-change:transform;text-align:center'; a.innerHTML = '<svg width="46" height="46" viewBox="-23 -23 46 46" style="display:block;filter:drop-shadow(0 2px 3px #0008)"><path d="M16 0L-9 -13L-3 0L-9 13Z" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/></svg><b style="position:absolute;left:50%;top:48px;transform:translateX(-50%);font:800 14px var(--schrift-plakat,Arial,sans-serif);color:#fff;text-shadow:0 1px 3px #000"></b>'; this.el.append(a); this.arr.set(id, a); }
    if (!pos) { a.style.display = 'none'; return; }
    P.copy(pos).project(cam); const behind = P.z > 1, w = this.ctx.canvas.clientWidth || innerWidth, h = this.ctx.canvas.clientHeight || innerHeight; if (!behind && Math.abs(P.x) < .94 && Math.abs(P.y) < .94) { a.style.display = 'none'; return; }
    let x = behind ? -P.x : P.x, y = behind ? -1 : P.y; const m = Math.max(Math.abs(x) / .86, Math.abs(y) / .72, 1e-3); x /= m; y /= m; a.style.display = 'block'; a.firstChild.style.transform = `rotate(${Math.atan2(-y * h, x * w)}rad)`; a.querySelector('path').setAttribute('fill', color); const b = a.lastChild; if (b.textContent !== label) b.textContent = label;
    a.style.transform = `translate(${((x * .5 + .5) * w - 23).toFixed(0)}px,${(Math.min(.68, -y * .5 + .5) * h - 23).toFixed(0)}px)`; // unten Platz für Untertitel und Tafeln
  }
  stop() { this.ctx.time.scale = 1; this.slowEnd = 0; }
}

/** Abstandsfeld eines Gewässers: d(x,z) > 0 im Wasser (Meter bis zum Ufer), g(x,z) Richtung zur Wassermitte */
export class Ufer {
  constructor(x0, z0, x1, z1, wasser, cell = 1) {
    this.x0 = x0; this.z0 = z0; this.c = cell; const w = this.w = Math.round((x1 - x0) / cell), h = this.h = Math.round((z1 - z0) / cell), a = new Uint8Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) a[j * w + i] = wasser(x0 + (i + .5) * cell, z0 + (j + .5) * cell) ? 1 : 0;
    // nur die größte zusammenhängende Fläche behalten
    const id = new Int32Array(w * h), q = new Int32Array(w * h); let best = 0, bn = 0, n = 0; for (let s = 0; s < a.length; s++) if (a[s] && !id[s]) { n++; let e = 0, b = 0; q[e++] = s; id[s] = n; while (b < e) { const k = q[b++], i = k % w; for (const [m, ok] of [[k - 1, i > 0], [k + 1, i < w - 1], [k - w, k >= w], [k + w, k < w * h - w]]) if (ok && a[m] && !id[m]) { id[m] = n; q[e++] = m; } } if (e > bn) { bn = e; best = n; } }
    for (let s = 0; s < a.length; s++) a[s] = id[s] === best && best ? 1 : 0; this.area = bn * cell * cell;
    const dist = (v) => { const d = new Float32Array(w * h); for (let k = 0; k < d.length; k++) d[k] = a[k] === v ? 1e6 : 0; const r = (k, m, c) => { if (d[m] + c < d[k]) d[k] = d[m] + c; }, D = Math.SQRT2; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; if (i) r(k, k - 1, 1); if (j) { r(k, k - w, 1); if (i) r(k, k - w - 1, D); if (i < w - 1) r(k, k - w + 1, D); } } for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const k = j * w + i; if (i < w - 1) r(k, k + 1, 1); if (j < h - 1) { r(k, k + w, 1); if (i) r(k, k + w - 1, D); if (i < w - 1) r(k, k + w + 1, D); } } return d; };
    const A = dist(1), B = dist(0); this.f = new Float32Array(w * h); for (let k = 0; k < A.length; k++) this.f[k] = (a[k] ? A[k] - .5 : .5 - B[k]) * cell;
  }
  d(x, z) { const u = clamp((x - this.x0) / this.c - .5, 0, this.w - 1.001), v = clamp((z - this.z0) / this.c - .5, 0, this.h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * this.w + i, f = this.f; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + this.w] * (1 - a) + f[k + this.w + 1] * a) * b; }
  g(x, z, out = {}) { const e = this.c * 1.2, a = this.d(x + e, z) - this.d(x - e, z), b = this.d(x, z + e) - this.d(x, z - e), l = Math.hypot(a, b) || 1; out.x = a / l; out.z = b / l; return out; }
  /** nächster Uferpunkt mit Richtung ins Wasser */
  rand(x, z) { const n = {}; for (let i = 0; i < 60; i++) { const d = this.d(x, z); if (Math.abs(d) < .05) break; this.g(x, z, n); x -= n.x * d * .8; z -= n.z * d * .8; } this.g(x, z, n); return { x, z, nx: n.x, nz: n.z }; }
}

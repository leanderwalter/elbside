// Lasthaken des Hubschraubers: Seil aus Gliedern (Verlet), Last als schwerer Endpunkt, der den Hubschrauber mitzieht. Losgelassene Lasten fallen, rollen aus und bleiben liegen.
// v.hook.attach(object3d, masse, {r, h, hoch}) ; v.hook.release() -> {object3d, pos, vel} ; v.hook.out(bool) ; v.hook.length ; v.hook.pos (Hakenspitze) ; v.hook.load
import * as THREE from 'three';
const G = 9.81, N = 9, _b = new THREE.Box3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _u = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export class Haken {
  constructor(v, api) {
    this.v = v; this.ctx = v.ctx; this.api = api; this.length = 9; this.min = 2.5; this.max = 22; this.aus = 0; this.soll = 0; this.load = null; this.mass = 14; this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.top = new THREE.Vector3(); this.zug = 0; this.dreh = 0; this.drehV = 0; this.boden = false;
    this.p = Array.from({ length: N + 1 }, () => new THREE.Vector3()); this.o = Array.from({ length: N + 1 }, () => new THREE.Vector3()); this.node = v.def.haken ?? [0, .48, 0];
  }
  /** Seil ausfahren (true) oder einziehen. Mit Last bleibt es draußen */
  out(an = true) { this.soll = an || this.load ? 1 : 0; if (an) this.#bau(); return this; }
  setLength(l) { this.length = clamp(l, this.min, this.max); return this; }
  get attached() { return !!this.load; }
  /** Last anhängen. mass in kg (Hubschrauber 1500). Ursprung des Objekts = Unterkante */
  attach(object3d, mass = 200, o = {}) {
    if (this.load) this.release(); const alt = object3d.parent; if (alt !== this.ctx.scene) this.ctx.scene.attach(object3d); object3d.updateWorldMatrix(true, true); let { h, r } = o; if (h == null || r == null) { _b.setFromObject(object3d); h ??= Math.max(.2, _b.max.y - object3d.position.y); r ??= Math.max(.2, Math.min(_b.max.x - _b.min.x, _b.max.z - _b.min.z) / 2); }
    this.load = { object3d, mass, h, r, sling: o.sling ?? .5, alt, q: object3d.quaternion.clone(), id: o.id }; this.api?.fallen?.delete(object3d); if (!this.aus) { this.aus = .3; } this.out(true); const p = object3d.position; this.pos.set(p.x, p.y + h + this.load.sling, p.z); this.top.copy(this.#anker()); this.length = clamp(Math.max(this.length, Math.min(this.max, this.top.distanceTo(this.pos))), this.min, this.max); this.aus = 1; this.vel.set(0, 0, 0); this.dreh = 0;
    this.ctx.audio.play('clank', { pos: this.pos, vol: .7 }); this.ctx.bus.emit('heli:attach', { v: this.v, object3d, mass }); return this.load;
  }
  /** Last ausklinken; sie fällt mit ihrem Schwung weiter */
  release() {
    const l = this.load; if (!l) return null; this.load = null; this.vel.multiplyScalar(1); const f = { object3d: l.object3d, mass: l.mass, h: l.h, r: l.r, vel: this.vel.clone(), t: 0, sp: (Math.random() - .5) * .6, v: this.v }; this.api?.fallen?.set(l.object3d, f); this.ctx.audio.play('clank', { pos: this.pos, vol: .5, rate: 1.2 }); this.ctx.bus.emit('heli:release', { v: this.v, object3d: l.object3d, pos: l.object3d.position, vel: f.vel }); return { object3d: l.object3d, pos: l.object3d.position, vel: f.vel };
  }
  #anker() { const o = this.v, [x, y, z] = this.node, c = o.com, p = o.p; return _v.set(p.x + o.R.x * x + o.U.x * (y - c.y) + o.B.x * (z - c.z), p.y + o.R.y * x + o.U.y * (y - c.y) + o.B.y * (z - c.z), p.z + o.R.z * x + o.U.z * (y - c.y) + o.B.z * (z - c.z)); }
  /** ein Teilschritt; Zugkraft wirkt auf den Hubschrauber zurück */
  step(h) {
    if (!this.aus) return; const v = this.v, w = this.ctx.world, A = this.#anker(), L = this.length * this.aus, P = this.pos, V = this.vel, l = this.load, m = l ? l.mass : this.mass; this.zug = 0;
    V.y -= G * h; const k = l ? .1 + 12 / m : .5, dw = v.luft; V.x += (dw.x * .3 - V.x) * k * h; V.z += (dw.z * .3 - V.z) * k * h; V.y *= 1 - .05 * h; P.x += V.x * h; P.y += V.y * h; P.z += V.z * h;
    let dx = P.x - A.x, dy = P.y - A.y, dz = P.z - A.z; const d = Math.hypot(dx, dy, dz) || 1e-3; if (d > L) { dx /= d; dy /= d; dz /= d; const e = Math.min(d - L, 1.5), av = v.velAt(A.x, A.y, A.z, _d), r = (V.x - av.x) * dx + (V.y - av.y) * dy + (V.z - av.z) * dz, mm = 1 / (1 / m + 1 / v.mass), j = Math.max(0, (e * 14 + Math.max(0, r) + (r < 0 ? r * .12 : 0)) * mm * .55); V.x -= dx * j / m; V.y -= dy * j / m; V.z -= dz * j / m; P.x -= dx * e * .35; P.y -= dy * e * .35; P.z -= dz * e * .35; const f = Math.min(1, 1.1); v.impulse(dx * j * f, dy * j * f, dz * j * f, A.x + v.U.x * .7, A.y + v.U.y * .7, A.z + v.U.z * .7); this.zug = j / h; }
    // Boden und Wände: Last als stehender Zylinder
    const un = l ? l.h + l.sling : .12, rr = l ? l.r : .12, g = w.ground(P.x, P.z, P.y - un, .8).y, wl = w.waterLevel(P.x, P.z), bot = P.y - un; this.boden = false;
    if (bot < g) { P.y = g + un; if (V.y < -3 && l) { this.ctx.audio.play('thud', { pos: P, vol: Math.min(1, -V.y * .1) }); this.ctx.bus.emit('heli:bump', { v, object3d: l.object3d, force: -V.y }); } V.y = Math.max(0, -V.y * .15); const fr = Math.exp(-(l ? 5 : 3) * h); V.x *= fr; V.z *= fr; this.boden = true; } else if (wl != null && bot < wl) { const s = clamp((wl - bot) / (l ? l.h : .3), 0, 1); V.multiplyScalar(1 - 2.2 * s * h); V.y += G * s * .75 * h; }
    if (v.near.length || (this._n = (this._n ?? 0) + 1) % 4 === 0) { const c = w.collideCircle(P.x, P.z, rr, bot, un, .4); if (c.hit && Math.hypot(c.x - P.x, c.z - P.z) < 3) { P.x = c.x; P.z = c.z; const q = V.x * c.nx + V.z * c.nz; if (q < 0) { V.x -= 1.35 * q * c.nx; V.z -= 1.35 * q * c.nz; if (q < -2 && l) this.ctx.audio.play('thud', { pos: P, vol: .5 }); } } }
  }
  /** je Bild: Seil biegen, Last hinhängen */
  visual(dt) {
    const s = this.soll; if (this.aus !== s && dt) { this.aus = clamp(this.aus + Math.sign(s - this.aus) * dt * .8, 0, 1); if (s && this.aus < .15) { this.aus = .15; this.pos.copy(this.#anker()); this.pos.y -= .8; this.vel.copy(this.v.vel); } if (!this.aus) this.g.visible = false; } if (!this.aus) return; this.#bau(); this.g.visible = true;
    const A = this.v.local(...this.node, this.top), E = this.pos, L = this.length * this.aus, seg = L / N, p = this.p, o = this.o; if (!this.warm || p[0].distanceToSquared(A) > 400) { this.warm = true; for (let i = 0; i <= N; i++) { p[i].lerpVectors(A, E, i / N); o[i].copy(p[i]); } }
    const q = Math.min(.033, dt); for (let i = 1; i < N; i++) { _d.subVectors(p[i], o[i]).multiplyScalar(.97); o[i].copy(p[i]); p[i].add(_d); p[i].y -= G * q * q; } for (let k = 0; k < 14; k++) { p[0].copy(A); p[N].copy(E); for (let i = 0; i < N; i++) { _d.subVectors(p[i + 1], p[i]); const l = _d.length() || 1e-4; if (l <= seg) continue; _d.multiplyScalar((l - seg) / l * .5); if (i) p[i].add(_d); if (i + 1 < N) p[i + 1].sub(_d); if (!i) p[1].sub(_d); if (i + 1 === N) p[N - 1].add(_d); } } p[0].copy(A); p[N].copy(E);
    const a = this.seil.geometry.attributes.position; for (let i = 0; i <= N; i++) { const j = Math.min(N, i + 1), k = Math.max(0, i - 1); _d.subVectors(p[j], p[k]).normalize(); const nx = Math.abs(_d.y) > .95 ? 1 : -_d.z, nz = Math.abs(_d.y) > .95 ? 0 : _d.x, l = Math.hypot(nx, nz) || 1, r = .022; const sx = nx / l * r, sz = nz / l * r, tx = _d.y * sz, ty = _d.z * sx - _d.x * sz, tz = -_d.y * sx; for (let m = 0; m < 4; m++) { const c = m === 0 ? 1 : m === 2 ? -1 : 0, w = m === 1 ? 1 : m === 3 ? -1 : 0; a.setXYZ(i * 4 + m, p[i].x + sx * c + tx * w - E.x, p[i].y + ty * w - E.y, p[i].z + sz * c + tz * w - E.z); } } a.needsUpdate = true; this.seil.position.copy(E);
    _d.subVectors(p[N - 1], E).normalize(); _q.setFromUnitVectors(_u, _d); this.k.position.copy(E); this.k.quaternion.copy(_q);
    const l = this.load; if (l) { this.drehV += ((this.vel.x * .02 - this.vel.z * .013) - this.drehV * .5) * dt; this.dreh += this.drehV * dt * (this.boden ? 0 : 1); const t = this.boden ? 0 : 1; this.hq ??= new THREE.Quaternion(); this.hq.slerp(this.boden ? _q.identity() : _q, 1 - Math.exp(-(t ? 9 : 14) * dt)); l.object3d.quaternion.setFromAxisAngle(_u, this.dreh).multiply(l.q).premultiply(this.hq); _d.set(0, -(l.h + l.sling), 0).applyQuaternion(this.hq); l.object3d.position.copy(E).add(_d); this.#gurt(l); } this.gurte.visible = !!l;
  }
  #gurt(l) { const a = this.gurte.geometry.attributes.position; for (let i = 0; i < 4; i++) { const x = i & 1 ? 1 : -1, z = i & 2 ? 1 : -1; a.setXYZ(i * 2, 0, 0, 0); _d.set(x * l.r * .8, -l.sling, z * l.r * .8).applyQuaternion(this.hq); a.setXYZ(i * 2 + 1, _d.x, _d.y, _d.z); } a.needsUpdate = true; this.gurte.position.copy(this.pos); }
  #bau() {
    if (this.g) return; const g = this.g = new THREE.Group(); g.name = 'lasthaken'; const s = new THREE.BufferGeometry(), I = []; s.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 12), 3)); for (let i = 0; i < N; i++) for (let m = 0; m < 4; m++) { const a = i * 4 + m, b = i * 4 + (m + 1) % 4; I.push(a, b, a + 4, b, b + 4, a + 4); } s.setIndex(I); const M = new THREE.MeshBasicMaterial({ color: '#2a2c2e', side: THREE.DoubleSide });
    this.seil = new THREE.Mesh(s, M); this.seil.frustumCulled = false; const hk = new THREE.TorusGeometry(.13, .035, 6, 14, 4.6).rotateZ(-.6).translate(0, -.2, 0), kl = new THREE.SphereGeometry(.13, 10, 8), mm = new THREE.MeshStandardMaterial({ color: '#d9a030', roughness: .5 }); this.k = new THREE.Group(); const a = new THREE.Mesh(hk, mm), b = new THREE.Mesh(kl, mm); a.castShadow = b.castShadow = true; this.k.add(a, b);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24), 3)); this.gurte = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#3a352c' })); this.gurte.frustumCulled = false; g.add(this.seil, this.k, this.gurte); this.ctx.scene.add(g);
  }
  dispose() { this.load && this.release(); this.g?.removeFromParent(); this.g?.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); this.g = null; this.aus = this.soll = 0; }
}
/** losgelassene Lasten: fallen, federn kurz, bleiben liegen */
export function fallen(api, ctx, dt) {
  for (const [ob, f] of api.fallen) {
    const p = ob.position, v = f.vel, w = ctx.world; f.t += dt; v.y -= G * dt; v.multiplyScalar(1 - .08 * dt); p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt; ob.rotateY(f.sp * dt); _q.setFromAxisAngle(_u, Math.atan2(2 * (ob.quaternion.w * ob.quaternion.y), 1 - 2 * ob.quaternion.y ** 2)); ob.quaternion.slerp(_q, Math.min(1, dt * 3)); const g = w.ground(p.x, p.z, p.y + .5, .6).y, l = w.waterLevel(p.x, p.z), c = w.collideCircle(p.x, p.z, f.r, p.y + .1, f.h, .3); if (c.hit) { p.x = c.x; p.z = c.z; v.x *= -.2; v.z *= -.2; }
    if (l != null && p.y < l && l - g > .4) { if (!f.nass) { f.nass = true; ctx.vehicles?.fx?.splash?.(p.x, l, p.z, 1.6); ctx.audio.play('splash', { pos: p, vol: .8 }); ctx.bus.emit('heli:landed', { object3d: ob, pos: p, speed: -v.y, water: true, v: f.v }); } v.multiplyScalar(1 - 3 * dt); if (p.y < g) { p.y = g; api.fallen.delete(ob); } continue; }
    if (p.y <= g) { const s = -v.y; p.y = g; if (!f.auf) { f.auf = true; f.s = s; ctx.audio.play('thud', { pos: p, vol: Math.min(1, .2 + s * .08) }); ctx.vehicles?.fx?.dust?.(p.x, g + .1, p.z, 0, 0, .8); } v.y = s > 2.5 ? s * .22 : 0; const k = Math.exp(-6 * dt); v.x *= k; v.z *= k; f.sp *= k; if (v.lengthSq() < .05 || f.t > 20) { api.fallen.delete(ob); ctx.bus.emit('heli:landed', { object3d: ob, pos: p, speed: f.s, water: false, v: f.v }); } }
  }
}

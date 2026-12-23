// Freier Fall und Fallschirm. Modus 'fall': Lage und Richtung steuern, Leertaste über 25 m öffnet. Modus 'chute': A/D lenken, W schneller, S bremsen, Leertaste abfangen (Flare), F abwerfen.
import { waterAt } from './water.js';
const TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const OPEN_MIN = 25;
const RATE = [{ de: 'Butterweich. Der Storch nickt anerkennend.' }, { de: 'Saubere Landung. Fast wie geplant.' }, { de: 'Steht. Wackelt, aber steht.' }, { de: 'Landung nach Art des Kartoffelsacks.' }];

export class Chute {
  constructor(ctx, player) { this.ctx = ctx; this.pl = player; this.open = 0; this.bank = 0; this.tilt = 0; this.turn = 0; this.flare = 1; this.brake = 0; this.sink = 0; this.fwd = 0; this.top = 0; this.dead = []; this.above = 0; this.tick = 0; }

  /** Beginn des freien Falls */
  fall() { const p = this.pl; p.mode = 'fall'; this.open = 0; this.top = Math.max(this.top, p.pos.y); p.anim('skydive'); }
  /** Schirm auf. false, wenn zu tief */
  deploy(force) {
    const p = this.pl; if (p.mode === 'chute' || !force && this.height() < OPEN_MIN) return false;
    if (!this.mesh) this.#build(); p.mode = 'chute'; this.open = .001; this.flare = 1; this.brake = this.turn = 0; this.heading0 = p.heading; this.fwd = Math.max(0, -p.vel.x * Math.sin(p.heading) - p.vel.z * Math.cos(p.heading)); this.mesh.visible = true; this.mesh.scale.set(.05, .5, .3); p.anim('chute');
    const { audio, cam, bus } = this.ctx; audio.play('whoosh', { pos: p.pos, vol: .9, rate: .7 }); setTimeout(() => audio.play('sail', { pos: p.pos, vol: .7 }), 260); cam.shake?.(.35); bus.emit('player:chute', { x: p.pos.x, z: p.pos.z, h: this.above }); return true;
  }
  /** Schirm abwerfen (er segelt noch kurz davon) */
  cut() { if (!this.open) return; const m = this.mesh; if (m?.visible) { m.visible = false; const g = m.clone(); g.visible = true; this.ctx.scene.add(g); this.dead.push({ g, t: 2.6, vx: this.pl.vel.x * .5, vz: this.pl.vel.z * .5 }); } this.open = 0; }
  reset() { if (this.mesh) this.mesh.visible = false; this.open = 0; this.top = -1e9; this.bank = this.tilt = this.turn = 0; this.wind?.stop?.(); this.wind = null; }
  height() { const p = this.pl.pos; return p.y - this.#floor(p.x, p.z, p.y); }
  #floor(x, z, y) { const g = this.ctx.world.ground(x, z, y, .3).y, w = waterAt(this.ctx.world, x, z); return w != null && w > g ? w : g; }

  update(dt, free) {
    const { input, cam, world, sky, ui } = this.ctx, p = this.pl, v = p.vel; if (this.tick++ % 3 === 0) this.above = this.height();
    let ix = free ? input.axis('x') : 0, iy = free ? input.axis('y') : 0; const yaw = cam.yaw ?? 0;
    if (p.mode === 'fall') {
      const dive = free && input.down('sprint'), l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; } const s = Math.sin(yaw), c = Math.cos(yaw), dx = ix * c - iy * s, dz = -ix * s - iy * c;
      const vt = dive ? 78 : 52 + iy * 6, a = dive ? 7 : 15; v.x += dx * a * dt; v.z += dz * a * dt; const k = Math.exp(-(dive ? .28 : .62) * dt); if (l > .1 || Math.hypot(v.x, v.z) > 2) { v.x *= k; v.z *= k; } v.y += (-9.81 + (v.y < 0 ? 9.81 * (v.y / vt) ** 2 : 0)) * dt;
      p.heading += wrap(yaw - p.heading) * (1 - Math.exp(-3.2 * dt)); this.tilt = damp(this.tilt, dive ? .85 : iy * .35, 5, dt); this.bank = damp(this.bank, -ix * .45, 5, dt); this.#ctl(ix, 0, dt);
      const can = free && p.chuteAllowed && this.above > OPEN_MIN; p.prompt('chute', can ? { de: 'Fallschirm öffnen' } : null, 'jump'); if (can && input.pressed('jump')) { p.prompt('chute', null); this.deploy(); }
    } else {
      this.open = Math.min(1, this.open + dt / .85); const o = this.open * this.open, W = sky.wind;
      const want = free ? (input.down('jump') || iy < -.6 ? 1 : 0) : 0; this.brake = damp(this.brake, want, want ? 7 : 4, dt);
      if (want && o > .9) this.flare = Math.max(0, this.flare - dt / 2.4); else this.flare = Math.min(1, this.flare + dt / 3.5);
      this.turn = damp(this.turn, -ix * (1.05 + .5 * Math.max(0, iy)), 3, dt); p.heading = wrap(p.heading + this.turn * o * dt); this.bank = damp(this.bank, this.turn * .62, 4, dt);
      const hard = Math.abs(this.turn), energy = Math.min(1, this.flare * 2.2), fast = Math.max(0, iy);
      const fwd = (9 + fast * 5) * (1 - this.brake * .55), sink = 4.3 + fast * 2.6 + hard * hard * 2.1 + this.brake * (energy > 0 ? -3.7 * energy : 0) + (this.brake > .5 && this.flare <= 0 ? 1.9 : 0);
      this.fwd = damp(this.fwd, fwd, 1.3, dt); this.tilt = damp(this.tilt, -this.brake * .35 + fast * .22, 3.5, dt); this.#ctl(ix, this.brake, dt); const s = Math.sin(p.heading), c = Math.cos(p.heading), kk = 1 - Math.exp(-(.25 + 3.4 * o) * dt), wx = (W?.x ?? 0) * .4, wz = (W?.z ?? 0) * .4;
      v.x += (-s * this.fwd * o + wx - v.x) * kk; v.z += (-c * this.fwd * o + wz - v.z) * kk; v.y += (-sink - 14 * (1 - o) * (v.y < -14 ? 1 : 0) - v.y) * kk; if (o < .3) v.y -= 9.81 * (1 - o) * dt;
      p.prompt('chute', free && this.above < 5.5 && this.above > .8 && !want ? { de: 'Zum Abfangen halten' } : null, 'jump');
      if (free && input.pressed('use') && this.above > 6) { input.eat('use'); this.cut(); p.prompt('chute', null); this.fall(); return; }
    }
    // Bewegen und Anstoßen
    const oy = p.pos.y, n = Math.max(1, Math.ceil(Math.hypot(v.x, v.z) * dt / .3)); let hit = null; for (let i = 0; i < n; i++) { const nx = p.pos.x + v.x * dt / n, nz = p.pos.z + v.z * dt / n, q = world.collideCircle(nx, nz, .42, p.pos.y, 1.8, .25); if (q.hit && Math.hypot(q.x - nx, q.z - nz) < 2.5) { hit = q; p.pos.x = q.x; p.pos.z = q.z; } else { p.pos.x = nx; p.pos.z = nz; } }
    p.pos.y += v.y * dt;
    if (hit) { const k = v.x * hit.nx + v.z * hit.nz; if (k < 0) { v.x -= k * hit.nx * 1.25; v.z -= k * hit.nz * 1.25; this.fwd *= .5; if (k < -5.5 && p.mode === 'chute' && this.open > .4) { this.ctx.audio.play('thud', { pos: p.pos }); this.ctx.cam.shake?.(.5); p.say({ de: 'Uff. Hauswand.' }); if (this.above > 7) { this.cut(); this.fall(); } } } }
    const lv = waterAt(world, p.pos.x, p.pos.z), g = p.ground(p.pos.x, p.pos.z, oy, .3);
    if (lv != null && lv > g.y + .9 && p.pos.y < lv - .3) { const ch = p.mode === 'chute', sp = -v.y; this.cut(); this.#end(); p.land({ y: lv, kind: 'water' }, sp, { chute: ch, water: true }); return; }
    if (p.pos.y <= g.y) { const ch = p.mode === 'chute', sp = Math.max(0, -v.y), hs = Math.hypot(v.x, v.z); p.pos.y = g.y; this.cut(); this.#end(); p.land(g, sp, { chute: ch, hSpeed: hs, height: this.top - g.y }); if (ch && !this.ctx.minigames?.active && this.top - g.y > 50) ui.toast(RATE[sp < 1.6 ? 0 : sp < 3 ? 1 : sp < 5.2 ? 2 : 3]); this.top = -1e9; return; }
    this.#sound(dt);
  }
  #ctl(s, f, dt) { const c = this.pl.person.ctl; if (c) { c.steer = damp(c.steer ?? 0, s, 6, dt); c.flare = f; } }
  #end() { this.pl.prompt('chute', null); this.wind?.stop?.(); this.wind = null; if (this.mark) this.mark.visible = false; }
  #sound() { const v = this.pl.vel.length(); this.wind ??= this.ctx.audio.play('wind', { loop: true, vol: 0 }); this.wind?.setVolume?.(clamp((v - 4) / 42, 0, 1) * .9); this.wind?.setRate?.(.8 + v / 80); }

  /** Kappe und Landepunkt an die Figur setzen (nach allen Bewegungen) */
  late(dt) {
    for (const d of this.dead) { d.t -= dt; const g = d.g; g.position.x += d.vx * dt; g.position.z += d.vz * dt; g.position.y = Math.max(g.position.y - 2.4 * dt, this.ctx.world.height(g.position.x, g.position.z) + .1); g.rotation.x += .5 * dt; g.scale.y = Math.max(.12, g.scale.y - dt * .5); g.scale.x *= 1 - .25 * dt; if (d.t < 0) g.removeFromParent(); } if (this.dead.length && this.dead[0].t < 0) this.dead.shift();
    const p = this.pl; if (p.mode !== 'chute' || !this.mesh) { if (this.mark) this.mark.visible = false; return; }
    const m = this.mesh, o = this.open, e = o < 1 ? 1 - Math.pow(1 - o, 2.2) * Math.cos(o * 9) : 1, t = this.ctx.time.now; m.position.copy(p.pos); m.position.y += 1.35; m.rotation.set(-this.tilt * .7 - .05, p.heading, this.bank * 1.15 + Math.sin(t * 1.3) * .015, 'YXZ'); m.scale.set(Math.max(.05, e), .55 + .45 * o + Math.sin(t * 7) * .006, .4 + .6 * o);
    const k = this.mark, h = this.above; if (h < 45 && o > .5) { const s = Math.max(.8, p.pos.y - this.#floor(p.pos.x, p.pos.z, p.pos.y)) / Math.max(.8, -p.vel.y), x = p.pos.x + p.vel.x * s, z = p.pos.z + p.vel.z * s; k.visible = true; k.position.set(x, this.#floor(x, z, p.pos.y) + .08, z); k.material.opacity = clamp((45 - h) / 20, 0, .8); const w = 1 + h * .03; k.scale.set(w, 1, w); } else k.visible = false;
  }
  /** Gleitschirmkappe aus 9 Zellen mit Leinen, ein Netz plus Linien */
  #build() {
    const { THREE, scene } = this.ctx, C = 9, S = 4, span = 7.6, H = 5.6, pos = [], col = [], red = new THREE.Color('#c23b2c'), cream = new THREE.Color('#f1e8d4'), gold = new THREE.Color('#d9a441'), c = new THREE.Color();
    const P = (u, w, low) => { const a = u * .95, R = span / 1.9, puff = 1, th = .16 + .34 * Math.sin(Math.PI * Math.min(1, w * 1.15 + .08)); const r = R + (low ? 0 : th * puff), chord = 2.7 * (1 - .28 * u * u); return [Math.sin(a) * r, H - R + Math.cos(a) * r - w * w * .22, (w - .38) * chord]; };
    for (const low of [0, 1]) for (let i = 0; i < C; i++) for (let j = 0; j < S; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const sag = low ? 0 : .05, u = ((i + a) / C) * 2 - 1, q = P(u, (j + b) / S, low); q[1] -= sag; pos.push(...q); c.copy(i === 4 ? gold : i % 2 ? cream : red); if (low) c.multiplyScalar(.72); if (j === 0 && !low) c.lerp(cream, .25); col.push(c.r, c.g, c.b); }
    for (const u of [-1, 1]) for (let j = 0; j < S; j++) { const a = P(u, j / S, 0), b = P(u, (j + 1) / S, 0), d = P(u, j / S, 1), e = P(u, (j + 1) / S, 1); pos.push(...a, ...b, ...e, ...a, ...e, ...d); for (let k = 0; k < 6; k++) col.push(red.r * .8, red.g * .8, red.b * .8); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const k = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .85, emissive: '#fff', emissiveIntensity: .04 })); k.castShadow = true;
    const L = []; for (const s of [-1, 1]) for (let i = 0; i <= C; i += 1) { const u = i / C * 2 - 1; if (Math.sign(u) !== s) continue; for (const w of [.08, .7]) { const q = P(u, w, 1); L.push(...q, s * .2, .18, w < .3 ? -.06 : .08); } } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
    const m = this.mesh = new THREE.Group(); m.name = 'spieler:schirm'; m.add(k, new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#4a4338', transparent: true, opacity: .55 }))); m.visible = false; scene.add(m);
    this.mark = new THREE.Mesh(new THREE.RingGeometry(.55, .78, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe9b0', transparent: true, opacity: 0, depthWrite: false })); this.mark.visible = false; this.mark.name = 'spieler:landepunkt'; scene.add(this.mark);
  }
}

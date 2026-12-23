// Lose Kleinteile: Bälle auf Bolz- und Spielplätzen und alles, was andere mit add() anmelden. Man kann dagegenlaufen, schießen und mit dem Auto drüberbrettern.
import { Ball } from '../core/ball.js';
import { waterAt } from './water.js';
export class Props {
  constructor(ctx, player) { this.ctx = ctx; this.pl = player; this.list = []; this.kickables = new Set(); this.next = 1; this.auto = new Map(); }
  /** {x,y?,z, r, mesh?, bounce, roll, mass (1 = Ball, größer = träger), temp} -> {ball, mesh, remove()}; ohne mesh: Fußball */
  add(o) {
    const { world, scene } = this.ctx, r = o.r ?? .11, y = (o.y ?? world.ground(o.x, o.z, 1e9).y) + r, ball = new Ball(world, { bounce: .62, roll: .35, ...o, r, y }), mesh = o.mesh ?? football(this.ctx, r);
    const p = { ball, mesh, mass: o.mass ?? 1, spin: o.spin !== false, sleep: 0, quiet: 0, remove: () => { const i = this.list.indexOf(p); if (i >= 0) this.list.splice(i, 1); this.kickables.delete(ball); mesh.removeFromParent(); } };
    ball.prop = p; mesh.position.set(ball.x, ball.y, ball.z); if (!mesh.parent) scene.add(mesh); this.list.push(p); this.kickables.add(ball); return p;
  }
  /** nächster Ball vor den Füßen */
  target(x, y, z, fx, fz, max = 1.5) { let b = null, m = max; for (const k of this.kickables) { const dx = k.x - x, dz = k.z - z, d = Math.hypot(dx, dz); if (d < m && Math.abs(k.y - y - .3) < 1.1 && (d < .7 || (dx * fx + dz * fz) / d > .2)) { m = d; b = k; } } return b; }
  update(dt) {
    const { world, audio, vehicles } = this.ctx, P = this.pl, foot = P.mode === 'foot' && !P.tumble, pv = P.vehicle;
    if ((this.next -= dt) < 0) { this.next = 2.5; this.#balls(); }
    for (const p of this.list) {
      const b = p.ball, dx = b.x - P.pos.x, dz = b.z - P.pos.z, d2 = dx * dx + dz * dz; p.quiet -= dt; if (d2 > 160 * 160) continue;
      if (foot && d2 < (b.r + .34) ** 2 && b.y > P.pos.y - .1 && b.y - b.r < P.pos.y + 1.6) { const d = Math.sqrt(d2) || .01, nx = dx / d, nz = dz / d, k = Math.max(0, P.vel.x * nx + P.vel.z * nz), v = b.vx * nx + b.vz * nz, f = 1 / p.mass; if (k > .2 && v < k * 1.25) { b.vx += (k * 1.3 - v) * nx * f; b.vz += (k * 1.3 - v) * nz * f; b.vy += k * .12 * f; p.sleep = 0; if (k > 2 && p.quiet < 0) { p.quiet = .3; audio.play('ball', { pos: b, vol: Math.min(.5, k * .06) }); } } b.x = P.pos.x + nx * (b.r + .34); b.z = P.pos.z + nz * (b.r + .34); }
      if (pv && d2 < 90) hitBy(pv, b, p); else if (vehicles?.list && d2 < 60 * 60 && p.sleep < 9) for (const v of vehicles.list) if (v !== pv && Math.abs(v.speed) > 1 && Math.abs(v.pos.x - b.x) + Math.abs(v.pos.z - b.z) < 7) hitBy(v, b, p);
      if (p.sleep > .5) continue; const ox = b.x, oz = b.z, hit = b.step(dt), lv = waterAt(world, b.x, b.z);
      if (lv != null && b.y < lv + b.r * .3) { b.y = lv + b.r * .3; const k = Math.exp(-1.4 * dt); b.vx *= k; b.vz *= k; if (b.vy < -2) this.pl.fx.splash(b.x, lv, b.z, .15); b.vy = Math.max(0, b.vy * -.2); }
      if (hit && p.quiet < 0 && Math.abs(b.vy) + Math.hypot(b.vx, b.vz) * .15 > 1) { p.quiet = .12; audio.play('ball', { pos: b, vol: Math.min(.7, .1 + Math.abs(b.vy) * .1) }); }
      if (Math.hypot(b.vx, b.vz) < .12 && Math.abs(b.vy) < .3) p.sleep += dt; else p.sleep = 0;
      p.mesh.position.set(b.x, b.y, b.z); if (p.spin) { const mx = b.x - ox, mz = b.z - oz, l = Math.hypot(mx, mz); if (l > 1e-5) { AX ??= new this.ctx.THREE.Vector3(); p.mesh.rotateOnWorldAxis(AX.set(mz / l, 0, -mx / l), l / b.r); } }
    }
  }
  /** Bälle dort hinlegen, wo man sie erwartet */
  #balls() {
    const { world } = this.ctx, P = this.pl.pos, near = new Set(); if (this.ctx.minigames?.active) return;
    this.spots ??= [...world.pois('pitch'), ...world.pois('playground')]; for (const q of this.spots) { const d = Math.hypot(q.x - P.x, q.z - P.z); if (d < 110) near.add(q); }
    for (const q of near) if (!this.auto.has(q) && this.auto.size < 6 && Math.hypot(q.x - P.x, q.z - P.z) > 12) { const c = world.collideCircle(q.x + 1.5, q.z + 1, .4, world.height(q.x, q.z), 1, .2); this.auto.set(q, this.add({ x: c.x, z: c.z })); }
    for (const [q, p] of this.auto) if (Math.hypot(p.ball.x - P.x, p.ball.z - P.z) > 170) { p.remove(); this.auto.delete(q); }
  }
}
let AX;
function hitBy(v, b, p) { const s = Math.sin(v.heading), c = Math.cos(v.heading), dx = b.x - v.pos.x, dz = b.z - v.pos.z, u = dx * c - dz * s, w = -dx * s - dz * c, a = (v.dims?.w ?? 1.8) / 2 + b.r, e = (v.dims?.l ?? 4) / 2 + b.r; if (Math.abs(u) > a || Math.abs(w) > e || b.y > v.pos.y + (v.dims?.h ?? 1.5)) return; const px = a - Math.abs(u), pz = e - Math.abs(w); let nx, nz; if (px < pz) { const k = Math.sign(u) || 1; nx = c * k; nz = -s * k; b.x += nx * px; b.z += nz * px; } else { const k = Math.sign(w) || 1; nx = -s * k; nz = -c * k; b.x += nx * pz; b.z += nz * pz; } const V = v.vel, k = (V.x - b.vx) * nx + (V.z - b.vz) * nz; if (k > 0) { b.vx += k * 1.5 * nx / p.mass; b.vz += k * 1.5 * nz / p.mass; b.vy += Math.min(7, k * .35) / p.mass; } p.sleep = 0; }
let geo, matl;
/** schwarz-weißer Ball ohne Textur */
function football({ THREE }, r) {
  if (!geo) { geo = new THREE.IcosahedronGeometry(1, 4); const p = geo.attributes.position, c = new Float32Array(p.count * 3), base = new THREE.IcosahedronGeometry(1, 0).attributes.position, V = []; for (let i = 0; i < base.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(base, i).normalize(); if (!V.some((o) => o.distanceTo(v) < .1)) V.push(v); } const m = new THREE.Vector3(), t = new THREE.Vector3(); for (let i = 0; i < p.count; i += 3) { m.set(0, 0, 0); for (let j = 0; j < 3; j++) m.add(t.fromBufferAttribute(p, i + j)); m.normalize(); const k = V.some((v) => v.dot(m) > .93) ? .06 : .92; c.fill(k, i * 3, i * 3 + 9); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.userData.shared = true; matl = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 }); }
  const m = new THREE.Mesh(geo, matl); m.scale.setScalar(r); m.castShadow = true; m.name = 'ball'; return m;
}

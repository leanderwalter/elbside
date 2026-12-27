// Winter für die Leute (Winteredition, core/edition.js): Atemwolken, dampfende Becher, Abdrücke im Schnee, Schneeleute, Kinder mit Schneebällen. Im Sommer gibt es davon nichts, weder Netze noch Kollision.
//   ctx.peds.winter = { an, dunst, spuren, schneeleute, schnee(x, z, y) -> 0..1 }      dunst.neu() und spuren.neu() dürfen andere Systeme mitbenutzen (Tiere, Fahrzeuge); beide sind null, solange Sommer ist.
import { edition } from '../core/edition.js';
import { U } from '../gfx/welt.js';
import { Dunst, Spuren, himmelslicht } from './peds-winter-fx.js';
import { Schneeleute } from './peds-schneemann.js';
const { sin, cos, hypot, max, min, random } = Math;
/** wie tief drückt man sich ein? Geräumtes und Festgetretenes kaum */
const TIEF = { asphalt: .0, cobble: .22, paving: .3, gravel: .75, ballast: .5, sand: .95 };

export class Winter {
  constructor(peds) { this.p = peds; this.ctx = peds.ctx; this.an = false; this.schalte(true); this.ctx.bus.on('edition', () => this.schalte()); }
  schalte(erst) {
    if (edition.winter === this.an) return; this.an = edition.winter; const { p, ctx } = this;
    if (this.an) { const s = ctx.scene, q = ctx.quality; this.dunst = new Dunst(s, [90, 170, 240][q]); this.spuren = new Spuren(s, [260, 560, 800][q]); this.schneeleute = new Schneeleute(this); this.gang = new WeakMap(); this.du = { x: 1e9, z: 0, s: 0, f: 1 }; }
    else { this.dunst.weg(); this.spuren.weg(); this.schneeleute.weg(); this.dunst = this.spuren = this.schneeleute = null; }
    if (erst) return; for (const q of [...p.pool]) if (!q.aktiv) { q.entsorgen(); p.pool.splice(p.pool.indexOf(q), 1); } else if (!q.fremd && q.T.winter) q.fort = true; p.kandidaten = null; // andere Leute, andere Mitbringsel; umgezogen wird in people.js
  }
  /** Schneedecke an der Stelle (ohne Dächer, Räume, Wasser und geräumte Fahrbahn) */
  schnee(x, z, y) { const { ctx } = this, w = ctx.world; if (U.snow.value < .3 || w.inGrube?.(x, z) /* im Schulhaus, auch im Keller unter dem Gelände */ || w.waterDepth(x, z) > .02) return 0; const h = w.height(x, z); if (y != null && y - h > .6) return 0; const k = TIEF[w.surface(x, z)] ?? 1; return k && ctx.innen?.at?.(x, h + 1, z) ? 0 : k; }
  /** ein Fußabdruck; f = 1 rechts, -1 links */
  tritt(x, y, z, h, f, g = 1, art = 0) {
    const w = this.ctx.world, X = x + cos(h) * f * .1 * g, Z = z - sin(h) * f * .1 * g, a = this.schnee(X, Z, y); if (a < .1) return; const t = w.height(X, Z), b = this.p.belag(X, Z); this.spuren.neu(X, t + b, Z, h - f * .09, art, { l: .165 * g, b: .082 * g, a: a * (.8 + random() * .2), n: w.normal(X, Z, this.nv ??= new this.ctx.THREE.Vector3()) });
  }
  /** Schritte aus dem zurückgelegten Weg */
  gehen(m, x, y, z, h, v, g = 1) { if (m.x > 1e8 || Math.abs(x - m.x) + Math.abs(z - m.z) > 4) { m.x = x; m.z = z; m.s = 0; return; } m.s += hypot(x - m.x, z - m.z); m.x = x; m.z = z; const L = (v > 2.4 ? 1.05 : .62) * g; if (m.s > L) { m.s %= L; m.f = -m.f; this.tritt(x, y, z, h, m.f, g); } }
  /** Atemwolke vor dem Mund */
  atem(m, dt, x, y, z, h, v, vx, vz, laut = 1) { if ((m.a = (m.a ?? random() * 3) - dt) > 0) return; const r = v > 2.2; m.a = (r ? .85 : v > .3 ? 1.9 : 2.7) + random() * .7; const fx = -sin(h), fz = -cos(h); for (let i = 0; i < 3; i++) this.dunst.neu(x + fx * (.17 + i * .05), y + i * .012, z + fz * (.17 + i * .05), { vx: vx * .75 + fx * (.42 + i * .12), vz: vz * .75 + fz * (.42 + i * .12), vy: .03 + random() * .08, s: .04 + i * .014, s2: .16 + i * .06 + random() * .07, leben: 1.1 + i * .25 + random() * .4, a: .44 * laut }); }
  /** Reifen im Schnee: das Fahrzeug des Spielers */
  reifen(v) {
    const R = this.rad ??= { x: 1e9, z: 0, s: 0 }, P = v.pos; if (!v.wheelsOnGround || v.kind === 'boat' || v.kind === 'plane' || v.kind === 'heli') { R.x = 1e9; return; } if (Math.abs(P.x - R.x) + Math.abs(P.z - R.z) > 6) { R.x = P.x; R.z = P.z; return; } const dx = P.x - R.x, dz = P.z - R.z, d = hypot(dx, dz), L = .62; if (d < L) return; const h = Math.atan2(-dx, -dz), schmal = v.kind === 'moto' || v.kind === 'bike', q = schmal ? [0] : [-(v.dims?.w ?? 1.7) * .42, (v.dims?.w ?? 1.7) * .42], w = this.ctx.world;
    for (const o of q) { const X = (P.x + R.x) / 2 + cos(h) * o, Z = (P.z + R.z) / 2 - sin(h) * o, a = this.schnee(X, Z, P.y); if (a > .1) this.spuren.neu(X, w.height(X, Z) + this.p.belag(X, Z), Z, h, 1, { l: d / 2 + .03, b: schmal ? .062 : .11, a: a * .8, n: w.normal(X, Z, this.nv ??= new this.ctx.THREE.Vector3()) }); } R.x = P.x; R.z = P.z;
  }
  update(dt, s) {
    if (!this.an) return; const { ctx, p, gang, du } = this, P = ctx.player, k = ctx.camera.position, D = this.dunst; himmelslicht(ctx.time.now % 7200); const draussen = !(ctx.innen?.an > .5), jetzt = ctx.time.now;
    for (const q of p.list) { const dx = q.pos.x - k.x, dz = q.pos.z - k.z, d = dx * dx + dz * dz; if (d > 1600 || q.luft) continue; let m = gang.get(q); if (!m) gang.set(q, m = { x: 1e9, z: 0, s: 0, f: 1 }); const g = q.groesse / 1.75; if (!q.sitz && !q.dinge.rad) this.gehen(m, q.pos.x, q.pos.y, q.pos.z, q.h, q.v ?? 0, g); if (d < 440 && draussen) { this.atem(m, dt, q.pos.x, q.pos.y + q.groesse * (q.sitz ? .69 : .885), q.pos.z, q.h, q.v ?? 0, q.vx, q.vz); if (q.dinge.becher && d < 260 && (m.d = (m.d ?? 0) - dt) < 0) { m.d = .34 + random() * .2; const c = q.hand.getWorldPosition(this.cv ??= new ctx.THREE.Vector3()); D.neu(c.x, c.y + .07, c.z, { vx: q.vx * .6, vz: q.vz * .6, vy: .22, s: .03, s2: .15, leben: 1.2, a: .46 }); } } }
    // der Spieler
    if (P.object3d?.visible !== false && P.mode !== 'free') { const v = P.vehicle, y = v ? null : P.pos.y, h = v ? v.heading : P.heading ?? 0, vx = v ? v.vel.x : P.vel.x, vz = v ? v.vel.z : P.vel.z, sp = hypot(vx, vz); if (!v && P.mode === 'foot' && P.grounded && !P.locked) this.gehen(du, P.pos.x, y, P.pos.z, P.heading ?? 0, sp, 1.06); if (draussen && (!v || v.kind === 'moto' || v.kind === 'bike') && !(ctx.cam?.mode === 'first')) { const o = P.person?.object3d ?? P.object3d, c = (this.kv ??= new ctx.THREE.Vector3()).set(0, v ? 1.56 : 1.66, 0); if (o) { o.localToWorld(c); if (P.mode === 'foot' || v && sp < 4) this.atem(du, dt, c.x, c.y, c.z, h, v ? 1 : sp, vx, vz, 1.1); } } if (v) this.reifen(v); else if (this.rad) this.rad.x = 1e9; }
    this.dampf(dt, k); this.schneeleute.update(dt, s); D.update(dt, ctx.sky?.wind); this.spuren.update(); this.zeit = jetzt;
  }
  /** Frühnebel über Teich und Elbe: vor Sonnenaufgang bis in den Vormittag steigen Schwaden aus dem Wasser */
  dampf(dt, k) {
    const h = this.ctx.sky?.hour ?? 12, st = max(0, min(1, (h - 5.5) / 1.5)) * max(0, min(1, (11.2 - h) / 1.6)); if (st <= 0 || (this.td = (this.td ?? 0) - dt) > 0) return; this.td = .07; const w = this.ctx.world, W = this.wasserPkt ??= []; if (W.length < 60 || random() < .3) for (let i = 0; i < 4; i++) { const a = random() * 6.283, r = 8 + random() * 62, x = k.x + cos(a) * r, z = k.z + sin(a) * r, y = w.waterLevel(x, z); if (y != null && w.waterDepth(x, z) > .25) { W.push([x, y, z]); if (W.length > 60) W.shift(); } }
    if (!W.length) return; const q = W[random() * W.length | 0]; if (hypot(q[0] - k.x, q[2] - k.z) > 95) { W.splice(W.indexOf(q), 1); return; } this.dunst.neu(q[0], q[1] + .55, q[2], { flach: true, vy: .12 + random() * .1, vx: (random() - .5) * .2, vz: (random() - .5) * .2, s: 1.4, s2: 3 + random() * 2.2, leben: 6 + random() * 3.5, a: .26 * st, zaeh: .4 });
  }
}

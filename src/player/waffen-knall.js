// Was fliegt, statt sofort zu treffen: der Böller aus dem Dicken Heinrich und der Senf aus der Mittelscharf. waffe.js ruft wirf() und spritz(), update() läuft weiter, auch wenn die Waffe schon weggesteckt ist.
//   wirf(von, nach, art)     Böller im Bogen nach nach; zündet am ersten Hindernis, spätestens nach 4 s. Im Wasser zischt er nur
//   spritz(von, nach, art)   ein Klecks: Der Weg wird gleich ausgerechnet, der Treffer kommt, wenn er da ist
//   knall(p, r, {auto, bild})  bild(p, r) -> Abstand des Spielers: eigenes Bild statt bumm. Explosion: Leute, die man treffen darf, fallen um; alle anderen ducken sich; Autos und lose Dinge fliegen; wer selbst zu nah steht, auch
//   stoss(v, dx, dy, dz, x, y, z)   Fahrzeug um dv (m/s) anschubsen, auch eines, das gerade am Verkehrsnetz hängt
// Ereignisse: waffe:knall {x, y, z, r, auto}, waffe:senf {ped | v, x, y, z}. Rund um die Schule zündet nichts.
import * as THREE from 'three';
import { rolle, fertig, FARBE } from './waffe-bild.js';
const { hypot, min, max, random, sin, cos, PI, sqrt } = Math, rr = (a, b) => a + random() * (b - a), aus = (l) => l[random() * l.length | 0], G = 9.8;
const D = new THREE.Vector3(), O = new THREE.Vector3(), SENF = [.72, .36, .02], SENFHELL = [.95, .58, .06];
const IGITT = ['Ist das SENF?!', 'Das war mein gutes Wildleder!', 'Mittelscharf? Du Unmensch!', 'Ich hatte noch nicht mal eine Wurst!', 'Das geht nie wieder raus!', 'Mutti! Der spritzt mit Senf!', 'Ich rieche jetzt wie ein Imbiss!'], NASS = ['Der Böller geht baden. Ein Fisch guckt böse.', 'Zisch. Das war’s mit dem Bumm.'];
export class Flug {
  constructor(ctx, waffe) { this.ctx = ctx; this.w = waffe; this.l = []; this.s = []; this.netze = []; this.autoT = this.sagT = this.schulT = 0; ctx.bus.on('minigame:start', () => this.leer()); ctx.bus.on('story:start', () => this.leer()); ctx.bus.on('mission:start', () => this.leer()); }
  leer() { this.l.length = this.s.length = 0; for (const n of this.netze) n.visible = false; }
  get aktiv() { return this.l.length > 0 || this.s.length > 0; }
  _netz() { let n = this.netze.find((q) => !q.visible); if (!n && this.netze.length < 3) { const m = this.w.bild?.mat; if (!m) return null; this.geo ??= fertig([rolle(0, 0, 0, 38, 120, ['#b5392b', .48], 18), rolle(66, 0, 0, 30, 14, ['#f4c945', .4], 18), rolle(20, 0, 0, 39, 12, ['#efe4cb', .5], 18), rolle(-20, 0, 0, 39, 12, ['#efe4cb', .5], 18), rolle(-74, 0, 0, 4, 34, FARBE.dunkel, 8)]); n = new THREE.Mesh(this.geo, m); n.name = 'waffe:boeller'; n.castShadow = true; n.raycast = () => {}; this.ctx.scene.add(n); this.netze.push(n); } if (n) n.visible = true; return n; }
  /** Anfangsgeschwindigkeit, mit der ein Wurf bei nach landet */
  _bogen(von, nach, tempo) { const dx = nach.x - von.x, dy = nach.y - von.y, dz = nach.z - von.z, l = hypot(dx, dy, dz) || 1, t = l / tempo; return { x: dx / t, y: dy / t + G * t / 2, z: dz / t }; }
  wirf(von, nach, A) { const v = this._bogen(von, nach, A.tempo); this.l.push({ x: von.x, y: von.y, z: von.z, v, t: 0, r: A.radius, n: this._netz(), q: 0 }); }

  update(dt) {
    this.autoT -= dt; this.sagT -= dt; this.schulT -= dt; if (!(dt > 0)) return; const { ctx } = this, fx = ctx.vehicles?.fx;
    for (let i = this.l.length - 1; i >= 0; i--) {
      const b = this.l[i], eig = ctx.player.vehicle, x = b.x, y = b.y, z = b.z; b.t += dt; b.v.y -= G * dt; let ende = b.t > 4; const dx = b.v.x * dt, dy = b.v.y * dt, dz = b.v.z * dt, l = hypot(dx, dy, dz);
      let h = l > 1e-4 ? ctx.world.raycast(O.set(x, y, z), D.set(dx / l, dy / l, dz / l), l + .05) : null; if (h && eig && h.collider?.data === eig) h = null; const bis = h ? h.dist : l; if (h) ende = true;
      for (let s = min(.4, bis); ; s = min(bis, s + .4)) { const k = l > 1e-4 ? s / l : 0; b.x = x + dx * k; b.y = y + dy * k; b.z = z + dz * k; if (this._beruehrt(b)) { ende = true; break; } if (s >= bis) break; } // in kleinen Schritten, sonst fliegt er bei wenig Bildern durch Leute und Autos
      const w = ctx.world.waterLevel(b.x, b.z); if (w != null && b.y < w && ctx.world.height(b.x, b.z) < w) { fx?.splash?.(b.x, w, b.z, 3); ctx.audio?.play?.('splash', { pos: { x: b.x, y: w, z: b.z }, vol: .8 }); ctx.ui.toast?.({ de: aus(NASS) }); this._weg(i); continue; }
      if (ende) { const p = { x: b.x, y: b.y + .15, z: b.z }; this._weg(i); this.knall(p, b.r); continue; }
      if (b.n) { b.q += dt * 7; b.n.position.set(b.x, b.y, b.z); b.n.rotation.set(-b.q, Math.atan2(-b.v.x, -b.v.z), 0, 'YXZ'); } fx?.puff?.({ x: b.x, y: b.y, z: b.z, vx: rr(-.3, .3), vy: .4, vz: rr(-.3, .3), life: rr(.4, .8), s0: .1, s1: .55, color: '#cfc8bd', a: .4, drag: 2 }); fx?.sparks?.(b.x, b.y, b.z, 0, 0, 1, 1.5);
    }
    for (let i = this.s.length - 1; i >= 0; i--) { const s = this.s[i]; if ((s.t -= dt) > 0) continue; this.s[i] = this.s[this.s.length - 1]; this.s.pop(); this._klecks(s); }
  }
  _weg(i) { const b = this.l[i]; if (b.n) b.n.visible = false; this.l[i] = this.l[this.l.length - 1]; this.l.pop(); }
  /** fahrende Autos und Leute haben keine Wand, die der Strahl kennt */
  _beruehrt(b) {
    const { ctx } = this, eig = ctx.player.vehicle; for (const v of ctx.vehicles?.list ?? []) { if (v === eig || v.removed || !v.dims || !v.pos) continue; const dx = b.x - v.pos.x, dz = b.z - v.pos.z; if (dx * dx + dz * dz > 60 || b.y < v.pos.y - .2 || b.y > v.pos.y + v.dims.h) continue; const s = sin(v.heading), c = cos(v.heading); if (Math.abs(dx * c - dz * s) < v.dims.w / 2 + .1 && Math.abs(dx * s + dz * c) < v.dims.l / 2 + .1) return true; }
    for (const q of this.w._ziele()) if (hypot(q.pos.x - b.x, q.pos.z - b.z) < .55 && b.y > q.pos.y && b.y < q.pos.y + (q.groesse ?? 1.8) && this.w._trifft(q)) return true; return false;
  }

  // --- Bumm ---
  /** nur Bild, Ton und Wackeln. -> Abstand des Spielers */
  bumm(p, r, klang) {
    const { ctx } = this, P = ctx.player, fx = ctx.vehicles?.fx, g = r / 6.5;
    if (fx) {
      for (let i = 0; i < 9; i++) fx.puff({ x: p.x + rr(-.7, .7) * g, y: p.y + rr(.1, 1) * g, z: p.z + rr(-.7, .7) * g, vx: rr(-5, 5) * g, vy: rr(1, 6) * g, vz: rr(-5, 5) * g, life: rr(.3, .6), s0: 1.2 * g, s1: rr(2.6, 4.4) * g, color: i % 3 ? '#ff8a2a' : '#ffe09a', a: .95, add: true, glow: 3.2, drag: 3 });
      for (let i = 0; i < 12; i++) fx.puff({ x: p.x + rr(-1, 1) * g, y: p.y + rr(.4, 1.6) * g, z: p.z + rr(-1, 1) * g, vx: rr(-3, 3) * g, vy: rr(1.2, 4.4) * g, vz: rr(-3, 3) * g, life: rr(1.5, 3), s0: .8 * g, s1: rr(3.4, 6) * g, color: i % 2 ? '#3a3634' : '#6a645d', a: .55, drag: 1.4 });
      for (let i = 0; i < 26; i++) { const a = rr(0, 2 * PI), v = rr(5, 12) * g; fx.puff({ x: p.x, y: p.y + .3, z: p.z, vx: cos(a) * v, vy: rr(2, 9) * g, vz: sin(a) * v, life: rr(.6, 1.3), s0: .16, s1: .05, color: ['#ff5a48', '#ffd34d', '#5ad1ff', '#8dff8a'][i & 3], a: 1, add: true, glow: 4, g: 7, drag: 1.2 }); } fx.debris?.(p.x, p.y + .3, p.z, 12, '#5a5148', 8 * g);
    }
    ctx.audio?.play?.(klang, { pos: p, vol: 1 }); const D0 = hypot(P.pos.x - p.x, P.pos.y - p.y, P.pos.z - p.z); if (D0 < 90) ctx.cam?.shake?.(Math.min(1, 1.2 * (1 - D0 / 90))); return D0;
  }
  knall(p, r, { auto = false, bild = null } = {}) { // auto: ein Wagen ist explodiert (vehicles/feuer.js), das ist keine Straftat mit der Waffe
    const { ctx, w } = this, { player: P, bus, peds, traffic, animals } = ctx, fx = ctx.vehicles?.fx, g = r / 6.5, k = (d) => max(0, 1 - d / r);
    if (w._schule(p.x, p.z) || w._schule(p.x + r, p.z) || w._schule(p.x - r, p.z) || w._schule(p.x, p.z + r) || w._schule(p.x, p.z - r)) { for (let i = 0; i < 6; i++) fx?.smoke?.(p.x, p.y, p.z, 0, 0, .7); if (this.schulT <= 0) { this.schulT = 8; ctx.ui.toast?.({ de: 'Blindgänger. Rund um die Schule knallt nichts, und das ist gut so.' }); } return; }
    const D0 = bild ? bild(p, r) : this.bumm(p, r, auto ? 'boom' : 'boeller'); bus.emit('waffe:knall', { ...p, r, auto });
    for (const q of [...w._ziele()]) { const dx = q.pos.x - p.x, dz = q.pos.z - p.z, d = hypot(dx, dz) || .01; if (d > r || Math.abs(q.pos.y - p.y) > 5 || !w._trifft(q)) continue; if (q.gast) { if (!ctx.coup) w.gast(q, { x: dx / d, y: .4, z: dz / d }); continue; } /* Gäste des Weihnachtsmarkts */ if ((q.leute ? traffic.leute : peds).faellt(q, dx / d, dz / d)) bus.emit('waffe:treffer', { art: q.polizist ? 'polizist' : 'ped', ped: q, x: q.pos.x, y: q.pos.y + 1, z: q.pos.z }); }
    if (!auto) traffic?.police?.geschossen?.(1); peds?.alarm?.(p.x, p.z, 60); w._alle(p, r + 9); animals?.scare?.(p.x, p.z, 80, p.y); for (let i = 0; i < 6; i++) { const a = i * PI / 3; ctx.furniture?.knock?.(p.x + cos(a) * r * .38, p.z + sin(a) * r * .38, r * .36, cos(a) * 7, sin(a) * 7); }
    for (const c of traffic?.cars ?? []) if (!c.off && !c.fest && c.kind !== 'polizei' && c.kind !== 'bus' && hypot(c.F.x - p.x, c.F.z - p.z) < 60) c.panic = max(c.panic, 7);
    for (const v of [...ctx.vehicles?.list ?? []]) { if (v.removed || !v.dims || !v.pos) continue; const dx = v.pos.x - p.x, dz = v.pos.z - p.z, d = hypot(dx, dz) || .01, R = r + v.dims.l * .4, q = 1 - d / R; if (q <= 0 || Math.abs(v.pos.y - p.y) > 5) continue; const s = 9 * sqrt(q) * min(1, 1500 / (v.mass || 1500)); if (!this.stoss(v, dx / d * s, s * .75, dz / d * s, p.x + dx * .55, v.pos.y + .15, p.z + dz * .55)) continue; if (!v.owned && !v.mine && v !== ctx.schwalbe?.mine && Number.isFinite(v.health)) v.health = max(0, v.health - 60 * q); }
    if (D0 < r && P.mode === 'foot' && !P.locked && !P.vehicle) { const dx = P.pos.x - p.x, dz = P.pos.z - p.z, d = hypot(dx, dz) || .01, q = .35 + k(D0); P.vel.set(dx / d * 8 * q, 5.5 * q, dz / d * 8 * q); P.pos.y += .06; P.ragdoll?.(1.6); P.grounded = false; if (!auto && this.sagT <= 0) { this.sagT = 6; ctx.ui.toast?.({ de: aus(['Auf der Packung steht „Abstand halten“. In fünf Sprachen.', 'Flugstunde. Kostenlos.', 'Das war zu nah. Merk dir das Gefühl.']) }); } }
  }
  stoss(v, dx, dy, dz, x, y, z) {
    if (v.removed || v.gast || typeof v.impulse !== 'function' || !(v.mass > 0) || v.solid === false) return false; if (v.kinematic) { v.kinematic = false; v.knocked = 4; if (v._kv) v.vel.copy(v._kv); v._sync?.(); this.ctx.bus.emit('vehicle:knocked', { v }); } v.wake?.(); const m = v.mass; v.impulse(dx * m, dy * m, dz * m, x ?? v.pos.x, y ?? v.pos.y + .5, z ?? v.pos.z); return true;
  }

  // --- Senf ---
  spritz(von, nach, A) {
    const v = this._bogen(von, nach, A.tempo), W = this.ctx.world, T = this.w.bild?.teile, L = this.w._ziele().filter((q) => hypot(q.pos.x - von.x, q.pos.z - von.z) < A.weit + 3), n = 9, h = .12; let x = von.x, y = von.y, z = von.z, vy = v.y, t = 0, tr = null;
    for (let i = 0; i < n && !tr; i++) {
      const ny = vy - G * h, dx = v.x * h, dy = (vy + ny) / 2 * h, dz = v.z * h, l = hypot(dx, dy, dz), d = D.set(dx / l, dy / l, dz / l); let b = l; const r = W.raycast(O.set(x, y, z), d, l); if (r) { b = r.dist; tr = { v: r.kind === 'vehicle' ? r.collider?.data ?? null : null, nx: -d.x, ny: r.collider ? .1 : 1, nz: -d.z, boden: !r.collider }; }
      for (const q of L) { const px = q.pos.x - x, pz = q.pos.z - z, u = px * d.x + pz * d.z; if (u < 0 || u > b) continue; const q2 = hypot(px - d.x * u, pz - d.z * u), hy = y + d.y * u; if (q2 < .34 && hy > q.pos.y && hy < q.pos.y + (q.groesse ?? 1.8) && this.w._trifft(q)) { b = u; tr = { ped: q, nx: -d.x, ny: .2, nz: -d.z }; } }
      for (const c of this.ctx.vehicles?.list ?? []) { if (c === this.ctx.player.vehicle || !c.dims || c.removed || hypot(c.pos.x - x, c.pos.z - z) > 5 + l) continue; for (let u = .1; u < b; u += .4) { const X = x + d.x * u - c.pos.x, Z = z + d.z * u - c.pos.z, s = sin(c.heading), k = cos(c.heading), Y = y + d.y * u; if (Y > c.pos.y && Y < c.pos.y + c.dims.h && Math.abs(X * k - Z * s) < c.dims.w / 2 && Math.abs(X * s + Z * k) < c.dims.l / 2) { b = u; tr = { v: c, nx: -d.x, ny: .3, nz: -d.z }; break; } } }
      t += h * b / l; x += d.x * b; y += d.y * b; z += d.z * b; vy = ny;
    }
    if (T) { T.neu({ x: von.x, y: von.y, z: von.z, vx: v.x, vy: v.y, vz: v.z, g: G, t: t + .02, gr: rr(.05, .08), bild: 5, f: SENF, a: 1 }); T.neu({ x: von.x, y: von.y, z: von.z, vx: v.x * .97, vy: v.y, vz: v.z * .97, g: G, t: t + .02, gr: .045, zieh: .02, bild: 1, f: SENFHELL, a: .9 }); T.netz.visible = true; } if (tr) this.s.push({ ...tr, x, y, z, t });
  }
  _klecks(s) {
    const { ctx } = this, T = this.w.bild?.teile, pos = { x: s.x, y: s.y, z: s.z }; if (T) { T.neu({ x: s.x + s.nx * .03, y: s.y + s.ny * .03, z: s.z + s.nz * .03, t: s.ped || s.v ? 1.1 : rr(6, 9), gr: rr(.07, .13), bild: 5, f: SENF, a: 1 }); for (let i = 0; i < 2; i++) T.neu({ x: s.x, y: s.y + .02, z: s.z, vx: s.nx + rr(-1, 1), vy: rr(.5, 1.8), vz: s.nz + rr(-1, 1), g: G, t: .4, gr: .03, bild: 5, f: SENFHELL, a: 1 }); T.netz.visible = true; } if (random() < .5) ctx.audio?.play?.('senf_platsch', { pos, vol: .7 });
    const q = s.ped; if (q && this.w._trifft(q)) { this.w.treffT = .12; if (q.gast) return; /* Weihnachtsmarkt: keine Figur aus peds.js, kann weder rufen noch rennen */ const n = q.senf = (q.senf ?? 0) + 1; if (n === 1) { ctx.bus.emit('waffe:senf', { ped: q, ...pos }); if (q.polizist) ctx.traffic?.police?.report?.('polizei', .8); else if (q.leute) { ctx.traffic?.police?.report?.('fussgaenger', .25); q.p.say?.(aus(IGITT), 1.8); } else { ctx.traffic?.police?.report?.('fussgaenger', .25); q.sage?.(aus(IGITT)); ctx.peds.verhalten?.fliehen?.(q, ctx.player.pos.x, ctx.player.pos.z); } } return; }
    if (s.v && this.autoT <= 0) { this.autoT = 3; this.w.treffT = .12; ctx.bus.emit('waffe:senf', { v: s.v, ...pos }); this.w._auto?.(s.v); }
  }
}

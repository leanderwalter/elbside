// Boote auf Elbe und Schwanenteich: Auftrieb an 5 Punkten, Strömung, Gleiten, Ruderschläge, Stege, die MS Katharina mit Fahrplan und ein Güterschiff.
// Von außen: ctx.boats = {
//   list, stege: [{id, name, x, z, heading, end:{x,z}, y}], fluss: Fluss (near(x,z) -> {s, lat, w, dx, dz}, at(s), flow(x,z,out)),
//   berth(x, z) -> nächster Steg, moor(v) (festmachen), sites (Orte der Stege), swell(x,z) (Bugwellen großer Schiffe in m), wave(x,z) (alles zusammen),
//   cruise: { ship, stops:[{id,name,x,z,heading}], phase:'dock'|'sail', at, next, aboard, eta(), depart(), skipTo(i), hurry:bool, paused:bool, goto(i) },
//   barge: { ship, paused } }
// Tasten: W/S Schub, A/D lenken, Umschalt mehr Kraft, Leertaste Hüpfer (Jetski) oder Haken schlagen (Motorboot), H Hupe. Rudern: halten oder im Takt tippen (stärkerer Zug).
// v.driveTo(points, {speed m/s, loop, radius, onDone}) -> path {stop(), done, i} für Mitspieler (mit eigener Figur), v.setRider(figur|null), v.moor(), v.berthAt({x, z, h}), v.rescue().
// Vehicle-Zusätze: v.takt (0..1 Ruderrhythmus), v.schlag (Zähler), v.gleitet (0..1), v.wet, v.airborne (s), v.moorAt, v.home. Ereignisse: boat:jump {v, air, height}, boat:stroke {v, bonus}, cruise:dock {stop}, cruise:sail {from,to}, cruise:board, cruise:leave.
import * as THREE from 'three';
import { Vehicle, collidePair, H, G } from './physics.js';
import { takt } from '../core/takt.js';
import { build, vorbau, atZ, SHIP, BARGE, GATE, jettyGeo, mats, sign, gischt, gischtLauf } from './boats-modelle.js';

const PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), rnd = (a, b) => a + Math.random() * (b - a);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _f = { x: 0, z: 0 };

// ---------------------------------------------------------------- Arten
// acc m/s² Schub, vt Spitze m/s, lat Seitenreibung 1/s, grip größte Seitenkraft m/s², turn rad/s, turnU Tempo für volle Ruderwirkung, latmax Querbeschleunigung in Kurven, yawK Ansprechen, trim Aufbäumen, bank Kurvenneigung
const TYPES = {
  ruderboot: { name: 'Ruderboot', dims: { l: 4.3, w: 1.5, h: .55 }, mass: 230, seat: [0, .07, .12], seatHeading: PI, pose: 'row', po: { seat: .25 }, draft: .17, colors: ['#2f6b4f', '#2f5f8f', '#a8402f', '#d0a13a'], K: { drive: 'ruder', brk: 1.1, acc: .62, vt: 2.7, boost: 1.55, lat: 1.5, grip: 3, lev: .6, yawK: 1.15, trim: 0, bank: .02 } },
  kanu: { name: 'Kanu', dims: { l: 4.9, w: .9, h: .42 }, mass: 115, seat: [0, .06, .95], pose: 'paddle', po: { seat: .2 }, draft: .13, colors: ['#c23b2a', '#2d7a55', '#e0a02c'], K: { drive: 'paddel', brk: 1.2, acc: .75, vt: 3.1, boost: 1.5, lat: 1.3, grip: 2.6, lev: .85, yawK: 1.5, trim: 0, bank: .05 } },
  tretboot: { name: 'Schwanen-Tretboot', dims: { l: 4, w: 2.1, h: .7 }, mass: 330, seat: [-.36, .09, .42], pose: 'bike', po: { seat: .27, crankY: .17, crankZ: -.7, crank: .1, lean: -.12, barX: .15, barY: .57, barZ: -.38 }, draft: .24, colors: ['#f6f4ee', '#f6f4ee!', '#2a2b30', '#f3c4cc'], K: { drive: 'tret', brk: 1.2, acc: .85, vt: 2.3, boost: 1.35, lat: 1.4, grip: 3, turn: .62, turnU: 1.3, latmax: 2, yawK: 1.8, trim: 0, bank: -.03 } },
  motorboot: { name: 'Motorboot „Elbflitzer“', dims: { l: 5.8, w: 2.25, h: .95 }, mass: 880, seat: [-.42, .53, .46], pose: 'drive', draft: .34, colors: ['#1f5f8f', '#b8342c', '#2f7a5c', '#e0a02c'], motor: 'boat', K: { drive: 'motor', acc: 6.6, vt: 16, brk: 4.6, boost: 1.32, lat: 4.4, grip: 15, turn: 1.35, turnU: 4, latmax: 11.5, yawK: 7, trim: .13, bank: .36, plane: [4.5, 10], lift: .52, rev: .4 } },
  jetski: { name: 'Wassermotorrad', dims: { l: 3.2, w: 1.2, h: .85 }, mass: 340, seat: [0, .1, .25], pose: 'moped', po: { seat: .76, barX: .31, barY: .98, barZ: -.55, pegX: .32, pegY: .36, pegZ: -.22 }, draft: .21, colors: ['#e8b21e', '#d84a32', '#3a9b8f'], motor: 'moto', K: { drive: 'motor', acc: 8.8, vt: 19, brk: 5, boost: 1.28, lat: 5.2, grip: 18, turn: 2.1, turnU: 3.5, latmax: 15, yawK: 9, trim: .12, bank: .52, plane: [4, 9], lift: .5, rev: .3, hop: 3.4 } },
  floss: { name: 'Floß', dims: { l: 5.8, w: 3.5, h: .3 }, mass: 950, seat: [1.2, .3, -1.6], pose: 'idle', draft: .23, colors: [null], K: { drive: 'stake', brk: .6, acc: .42, vt: 1.45, boost: 1.4, lat: .8, grip: 2, turn: .34, turnU: .5, latmax: 1, yawK: .8, trim: 0, bank: 0 } },
  fahrgastschiff: { name: 'MS Katharina', dims: { l: 30, w: 6.2, h: 5.2 }, mass: 118000, seat: [0, 1.95, -7.5], pose: 'idle', draft: .95, colors: ['#1d4f66'], motor: 'ship', K: { drive: 'motor', acc: .34, brk: .22, vt: 6.2, boost: 1.25, lat: .5, grip: 1.6, turn: .115, turnU: 2.2, latmax: .5, yawK: .55, trim: .004, bank: -.03, rev: .6 } },
  frachtschiff: { name: 'Güterschiff „Elbtal 7“', dims: { l: 80, w: 9.2, h: 6 }, mass: 900000, seat: [0, 4.75, 28.8], pose: 'idle', draft: 1.5, colors: ['#23343c'], motor: 'ship', K: { drive: 'motor', acc: .12, brk: .06, vt: 4.6, boost: 1.1, lat: .3, grip: 1, turn: .03, turnU: 2, latmax: .2, yawK: .25, trim: 0, bank: 0, rev: .5 } },
};
const TIPS = {
  ruderboot: { de: 'W halten: rudern. Im Takt tippen zieht stärker. A und D: ein Riemen allein.' }, kanu: { de: 'W paddelt, A und D ziehen auf einer Seite. Shift: ranklotzen.' }, tretboot: { de: 'W treten, A und D lenken. H: Schwan spielen.' }, motorboot: { de: 'Shift: Vollgas. Leertaste: Haken schlagen. Wellen schräg nehmen heißt fliegen.' },
  jetski: { de: 'Leertaste: Hüpfer. Shift: noch schneller, noch nasser.' }, floss: { de: 'W stakt. Den Rest erledigt die Elbe, die hat Zeit.' }, fahrgastschiff: { de: '118 Tonnen. Bremsen bitte gestern anfangen.' },
};

// ---------------------------------------------------------------- Fluss
export class Fluss {
  constructor(world) {
    const r = world.water?.river, l = r?.line ?? []; this.n = l.length / 2; this.x = []; this.z = []; this.s = [0]; this.w = [];
    for (let i = 0; i < this.n; i++) { this.x.push(l[i * 2]); this.z.push(l[i * 2 + 1]); if (i) this.s.push(this.s[i - 1] + Math.hypot(l[i * 2] - l[i * 2 - 2], l[i * 2 + 1] - l[i * 2 - 1])); this.w.push(Math.max(95, r.width?.[i] ?? 120)); }
    this.len = this.s[this.n - 1] ?? 0; this.ok = this.n > 3; this.q = { s: 0, lat: 0, d: 1e9, w: 120, dx: -1, dz: 0, i: 1 };
  }
  /** nächster Punkt der Mittellinie. lat > 0 = rechts der Fließrichtung (Nordufer). hint: Nummer vom letzten Mal */
  near(x, z, hint, o = this.q) { let a = 1, b = this.n - 1, m = 1e18, k = 1; if (hint) { a = Math.max(1, hint - 5); b = Math.min(b, hint + 5); } for (let i = a; i <= b; i++) { const X = (this.x[i] + this.x[i - 1]) / 2 - x, Z = (this.z[i] + this.z[i - 1]) / 2 - z, d = X * X + Z * Z; if (d < m) { m = d; k = i; } } const ax = this.x[k - 1], az = this.z[k - 1], ex = this.x[k] - ax, ez = this.z[k] - az, L = Math.hypot(ex, ez) || 1, dx = ex / L, dz = ez / L, t = (x - ax) * dx + (z - az) * dz; o.i = k; o.s = this.s[k - 1] + clamp(t, 0, L); o.lat = (x - ax) * -dz + (z - az) * dx; o.dx = dx; o.dz = dz; o.w = this.w[k]; o.d = Math.abs(o.lat) + Math.max(0, t - L - 30, -t - 30); return o; }
  /** Punkt bei s Metern flussabwärts, lat m rechts davon. heading = flussabwärts */
  at(s, lat = 0, o = {}) { s = clamp(s, 0, this.len); let a = 1, b = this.n - 1; while (a < b) { const m = a + b >> 1; if (this.s[m] < s) a = m + 1; else b = m; } const L = this.s[a] - this.s[a - 1] || 1, t = (s - this.s[a - 1]) / L, dx = (this.x[a] - this.x[a - 1]) / L, dz = (this.z[a] - this.z[a - 1]) / L; o.x = lerp(this.x[a - 1], this.x[a], t) - dz * lat; o.z = lerp(this.z[a - 1], this.z[a], t) + dx * lat; o.dx = dx; o.dz = dz; o.heading = Math.atan2(-dx, -dz); o.w = this.w[a]; return o; }
  /** Strömung an (x,z) in m/s nach out {x,z}; am Ufer schwächer, im Hafen null */
  flow(x, z, out = {}, hint) { out.x = out.z = 0; if (!this.ok) return out; const q = this.near(x, z, hint); out.i = q.i; if (q.d > q.w * .62) return out; const k = q.d / (q.w * .55), v = 1.08 * Math.max(.14, 1 - k * k); out.x = q.dx * v; out.z = q.dz * v; return out; }
}

// ---------------------------------------------------------------- Boot
let S = null; // gemeinsamer Zustand (Betrieb, unten)
export class Boot extends Vehicle {
  constructor(ctx, type, def, o = {}) {
    super(ctx, type, def, o); const T = this.T = TYPES[type], { l, w } = this.dims; this.K = T.K; this.draft = T.draft; this.pose = T.pose; if (T.seatHeading) this.seatHeading = T.seatHeading;
    const cs = T.colors, c = o.color ?? cs[this.id % cs.length]; this.color = c; const m = this.model = build(type, c ?? undefined); this.object3d.add(m.object3d); this.parts = m.parts;
    // Auftriebspunkte: Bug, vorn links/rechts, hinten links/rechts. Gewichte so, dass der Schwerpunkt darüber liegt
    const d = -this.draft; this.pts = [[0, d * .75, -.44 * l, .7], [-.34 * w, d, -.14 * l, 1.05], [.34 * w, d, -.14 * l, 1.05], [-.36 * w, d, .36 * l, 1.1], [.36 * w, d, .36 * l, 1.1]].map(([x, y, z, k]) => ({ x, y, z, w: k / 5, on: 0 })); let zc = 0, zz = 0, xx = 0; for (const p of this.pts) zc += p.w * p.z; this.com.z = zc; this.com.y = type === 'kanu' || type === 'ruderboot' ? .12 : this.dims.h * .2; for (const p of this.pts) { zz += p.w * (p.z - zc) ** 2; xx += p.w * p.x * p.x; }
    this.kp = this.mass * G / this.draft * zz / this.I.x; this.kr = this.mass * G / this.draft * xx / this.I.z; this.cb = 2 * .42 * Math.sqrt(G / this.draft); // Rückstellung Nicken/Rollen (1/s²), Dämpfung
    Object.assign(this, { lvl: null, wet: 1, aft: 1, airborne: 0, airTop: 0, gleitet: 0, takt: 0, schlag: 0, rpm: 0, steerS: 0, thr: 0, cur: { x: 0, z: 0, i: 0 }, oars: [{ ph: 0, run: false, q: 1, k: 1, f: 0 }, { ph: 0, run: false, q: 1, k: 1, f: 0 }], side: 1, pedal: 0, moorAt: null, home: null, idleT: 0, dryT: 0, wetGood: null, wetT: 0, hopT: 0, phase: Math.random() * 9, _lt: 0, _drv: null, far: 0, landed: 0, grounded: 0, strand: 0, stand: 0, solid: true });
    this.eigeneHupe = true; // siehe _horn; den Motor macht der Fuhrpark (vehicles._sounds)
  }
  get boat() { return true; }
  place(x, z, heading = this.heading, y) {
    this.vel.set(0, 0, 0); this.w.set(0, 0, 0); this.wake(); this.moorAt = null; const l = this.world.waterLevel(x, z), g = this.world.height(x, z); this.lvl = this.level = l; this.lx = x; this.lz = z; this.cur.i = 0; this._set(x, y != null && y > (l ?? -99) + 1 ? y : Math.max(l ?? -99, g + this.draft * .9), z, heading, 0, 0); this._publish(1); this._broad(); this.still = 0; this.wetGood = null; return this;
  }
  /** festmachen: hier (oder an der angegebenen Lage) vertäut, bis jemand einsteigt */
  moor(at) { this.moorAt = at ?? { x: this.pos.x, z: this.pos.z, h: this.heading }; this.idleT = 0; return this; }
  berthAt(b) { this.place(b.x, b.z, b.h); this.moor({ x: b.x, z: b.z, h: b.h }); this.sleep(); return this; }

  prepare(dt) {
    const p = this.p; if (this.driver !== this._drv) { const was = this._drv; this._drv = this.driver; if (this.driver) { this.moorAt = null; this.idleT = 0; } else if (was) { for (const k of ['throttle', 'steer', 'handbrake', 'boost']) this.controls[k] = 0; } }
    // Wasserstand: am flachen Ufer endet das Wasserpolygon vor dem Gelände, dann gilt der letzte Stand noch ein Stück weiter
    if (this.level != null) { this.lvl = this.level; this.lx = p.x; this.lz = p.z; } else if (this.lvl != null && Math.hypot(p.x - this.lx, p.z - this.lz) > 7) this.lvl = null;
    const N = this.pairs ??= []; N.length = 0; for (const s of S.list) if (s !== this && !s.removed && (s.solid === false || this.solid === false) && Math.hypot(s.pos.x - p.x, s.pos.z - p.z) < s.rad + this.rad + 4) N.push(s);
    this.bed = this.world.height(p.x, p.z); this.depth = this.lvl == null ? 0 : Math.max(0, this.lvl - this.bed);
    const f = S.fluss.flow(p.x, p.z, _f, this.cur.i || undefined); this.cur.i = f.i ?? 0; let k = 1; if (!this.driver) { const P = this.ctx.player?.pos; if (P && Math.hypot(P.x - p.x, P.z - p.z) < 45) k = .45; } this.cur.x = this.moorAt ? 0 : f.x * k; this.cur.z = this.moorAt ? 0 : f.z * k;
    if (this.depth < this.draft + 1.2) this.world.normal(p.x, p.z, this.N); else this.N.set(0, 1, 0);
    const c = this.controls, on = !!this.driver; this.steerS = damp(this.steerS, on ? clamp(c.steer, -1, 1) : 0, this.K.drive === 'motor' ? 9 : 14, dt); this.thr = on ? clamp(c.throttle, -1, 1) : 0; this.brk = on ? c.brake ?? 0 : 0; this.bo = on && c.boost ? this.K.boost : 1;
    if (this.K.hop && on && c.handbrake && this.hopT <= 0 && this.wet > .3) { this.hopT = 1.1; this.vel.y += this.K.hop; this.w.addScaledVector(this.R, .9); S.spray(this, 1); this.ton('whoosh', .35, 1.3); } this.hopT -= dt;
    if (this.wet > .7 && this.depth > this.draft + .5 && (this.wetT -= dt) < 0) { this.wetT = 1; this.wetGood = { x: this.pos.x, z: this.pos.z, h: this.heading }; }
  }
  step(h) { super.step(h); for (const s of this.pairs ?? []) if (!s.removed && (s.asleep || s.solid === false && (this.solid !== false || s.rail || this.id < s.id))) collidePair(this, s); }
  snap() { const { x, z } = this.pos, l = this.world.waterLevel(x, z); this.lvl = l ?? this.lvl; this._set(x, Math.max(this.lvl ?? -99, this.world.height(x, z)), z, this.heading, 0, 0); this._publish(1); }
  /** Mitspieler: Punkte [{x, z}] abfahren. o: {speed m/s, loop, radius, onDone}. -> path {stop(), done, i} */
  driveTo(points, o = {}) {
    this.path?.stop?.(); const pts = points.map((q) => Array.isArray(q) ? { x: q[0], z: q[1] } : q), path = this.path = { pts, i: 0, speed: o.speed ?? this.K.vt, loop: !!o.loop, radius: o.radius ?? this.dims.l * .7 + 2.5, done: false, stop: () => { if (path.done) return; path.done = true; if (this.path === path) this.path = null; if (this.driver === 'npc') Object.assign(this.controls, { throttle: 0, steer: 0, boost: false }); }, finish: () => { path.done = true; if (this.path === path) this.path = null; Object.assign(this.controls, { throttle: 0, steer: 0, boost: false }); o.onDone?.(this); } }; if (this.driver !== 'player') this.driver = 'npc'; this.wake(); return path;
  }
  follow() {
    const P = this.path, c = this.controls; if (!P || P.done) return; const v = Math.max(0, this.uf ?? 0); let t = P.pts[P.i], g = 0; for (; g++ < 30;) { if (!t) return P.finish(); if (Math.hypot(t.x - this.pos.x, t.z - this.pos.z) > P.radius + v * .25) break; P.i++; if (P.i >= P.pts.length && P.loop) P.i = 0; t = P.pts[P.i]; }
    const dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz) || 1, vx = dx / d * Math.max(v, 1.5) - this.cur.x, vz = dz / d * Math.max(v, 1.5) - this.cur.z, e = wrap(Math.atan2(-vx, -vz) - this.heading), want = P.speed * (Math.abs(e) > .5 ? .55 : 1); c.steer = clamp(-e * 2.2 + this.w.y * .35, -1, 1); c.throttle = clamp((want - v) * .5 + (want / this.K.vt) ** 2, 0, 1); c.boost = want > this.K.vt * 1.02;
  }
  /** Riemen und Paddel: Phase 0..0,42 Zug, danach Vorrollen */
  _stroke(h) {
    const K = this.K, thr = this.thr, st = this.controls.steer && this.driver ? clamp(this.controls.steer, -1, 1) : 0, rate = (this.bo > 1 ? .82 : .58), press = Math.abs(thr) > .3 && Math.abs(this._lt) <= .3; this._lt = thr; const O = this.oars, pad = K.drive === 'paddel', D = .42;
    if (press && O.some((o) => o.run && o.ph > .66)) { this.takt = Math.min(1, this.takt + .22); this.bonus = 1.45 + this.takt * .35; for (const o of O) if (o.run) o.ph = .9999; }
    const want = pad ? [Math.abs(thr) > .15 ? thr : Math.abs(st) > .2 ? .8 : 0, 0] : [clamp(thr + (Math.abs(thr) > .15 ? st * 1.1 : st > 0 ? st : st * .4), -1, 1), clamp(thr - (Math.abs(thr) > .15 ? st * 1.1 : st < 0 ? st : st * .4), -1, 1)];
    for (let i = 0; i < 2; i++) { const o = O[i], W = want[i]; o.f = 0; if (Math.abs(W) > .15 && !o.run) { o.run = true; o.ph = 0; this._catch(o, W, st); } if (!o.run) continue;
      const other = O[1 - i], lag = !pad && other.run && Math.abs(wrap((other.ph - o.ph) * 2 * PI)) > .1 && ((other.ph - o.ph + 1) % 1) < .5 ? 1.35 : 1; o.ph += h * rate * lag * (o.ph < D ? 1 : 1.1); if (o.ph >= 1) { o.ph -= 1; if (Math.abs(W) > .15) this._catch(o, W, st); else { o.run = false; o.ph = 0; continue; } }
      if (o.ph < D) o.f = Math.sin(PI * o.ph / D) * o.k * o.q / (D * .6366); }
  }
  _catch(o, W, st) { o.k = clamp(W, -1, 1); o.q = this.bo * (this.bonus ?? 1); if (o === this.oars[0] || Math.abs(this.oars[0].ph - o.ph) > .2) { if (!this.bonus) this.takt = Math.max(0, this.takt - .2); else this.ctx.bus.emit('boat:stroke', { v: this, bonus: true }); this.schlag++; if (this.K.drive === 'paddel') this.side = Math.abs(st) > .2 ? -Math.sign(st) : -this.side; this.drop = true; } if (o === this.oars[1] || !this.oars[1].run) this.bonus = null; }

  forces(h) {
    const { p, R, U, B, vel, w, K, com, mass: m, world, lvl, N } = this, cb = this.cb; let wet = 0, aft = 0, gr = 0, slam = 0;
    for (const q of this.pts) {
      const lz = q.z - com.z, ly = q.y - com.y, x = p.x + R.x * q.x + U.x * ly + B.x * lz, y = p.y + R.y * q.x + U.y * ly + B.y * lz, z = p.z + R.z * q.x + U.z * ly + B.z * lz, bed = world.height(x, z); q.on = 0;
      if (lvl != null && bed < lvl) { const d = lvl + S.wave(x, z) - y; if (d > 0) { const s = Math.min(d / this.draft, 5), vy = this.velAt(x, y, z).y, on = Math.min(1, s); q.on = on; let a = G * (s < 1 ? s : 1 + (s - 1) * .8) - cb * vy * on; if (a < 0) a *= .4; if (a > 55) a = 55; if (vy < -2) slam = Math.max(slam, -vy); const j = a * m * q.w * h; this.impulse(0, j, 0, x, y, z); wet += q.w * on; if (q.z > 0) aft += on / 2; } }
      const pen = bed - y; if (pen > 0) { // Grund: Kiesbank, Buhne, Ufer
        gr++; const v = this.velAt(x, y, z), vn = v.x * N.x + v.y * N.y + v.z * N.z, tx = v.x - N.x * vn, ty = v.y - N.y * vn, tz = v.z - N.z * vn, t = Math.hypot(tx, ty, tz) || 1, M = m * q.w; let j = (vn < 0 ? -vn * 1.05 * M : 0) + Math.min(pen, .3) * 130 * M * h; const mu = lvl == null || bed > lvl + .1 ? .62 : this.driver && Math.abs(this.thr) > .1 ? .16 : .42, f = Math.min(t * M * .5, mu * j + mu * G * M * h) / t; if (vn < -3 && this.crashT <= 0) this._crash(-vn * .6, x, y, z, null, null); this.impulse(N.x * j - tx * f, N.y * j - ty * f, N.z * j - tz * f, x, y, z); if (pen > .12) p.y += (pen - .12) * .12;
      }
    }
    this.wet = wet; this.aft = aft; this.grounded = gr;
    // Lage der Achsen in der Ebene
    let fx = -B.x, fz = -B.z; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl; const rx = -fz, rz = fx, ux = vel.x - this.cur.x, uz = vel.z - this.cur.z, uf = ux * fx + uz * fz, ul = ux * rx + uz * rz, au = Math.abs(uf), wy = w.y, st = this.steerS; this.uf = uf; this.ul = ul;
    let T = 0, yaw = 0, thr = this.thr; const vt = K.vt, dw = Math.min(1, wet * 1.1);
    if (K.drive === 'motor') { const g = aft > .05 ? Math.min(1, aft * 1.6) : 0; T = K.acc * (thr < 0 ? thr * K.rev : thr) * (this.bo > 1 ? this.bo * this.bo : 1) * g; const dir = uf < -.6 ? -1 : uf > .6 ? 1 : thr < -.1 ? -1 : 1, rate = Math.min(K.turn * (clamp(au / K.turnU, 0, 1) + .4 * Math.abs(thr) * (1 - clamp(au / K.turnU, 0, 1))), K.latmax / Math.max(au, .5)) * (this.controls.handbrake && !K.hop && this.driver ? 1.45 : 1); yaw = (-st * dir * rate - wy) * K.yawK * Math.min(1, .15 + dw); }
    else if (K.drive === 'ruder' || K.drive === 'paddel') { this._stroke(h); const [a, b] = this.oars; if (K.drive === 'ruder') { T = K.acc * (a.f + b.f) / 2 * dw; yaw = -(a.f - b.f) * K.lev * .5 * dw - wy * K.yawK; } else { const sd = Math.abs(st) > .2 ? 1 : .22; T = K.acc * a.f * dw * (Math.abs(thr) > .15 ? 1 : .45); yaw = this.side * a.f * K.lev * .5 * sd * dw - wy * K.yawK; } yaw += -st * clamp(au / 2, 0, 1) * .5 * Math.sign(uf || 1) * dw; }
    else { const k = K.drive === 'stake' ? (this._pole(h), Math.max(0, Math.sin(this.pedal * 2 * PI)) * 3.1) : 1; T = K.acc * thr * this.bo * dw * k; yaw = (-st * K.turn * (clamp(au / K.turnU, 0, 1) + .35 * Math.abs(thr)) * (uf < -.3 ? -1 : 1) - wy) * K.yawK; }
    // Widerstand: Verdränger quadratisch, Gleiter mit Buckel bei der Rumpfgeschwindigkeit
    const r = au / vt, hump = K.plane ? .3 * Math.exp(-(((au - K.plane[0]) / 2) ** 2)) : 0, res = K.acc * ((K.plane ? .22 * r + .78 * r * r : .28 * r + .72 * r * r) + hump * Math.min(1, au) + (K.plane ? .62 * Math.abs(st) * r * r : 0)) * dw, drift = this.controls.handbrake && !K.hop && this.driver ? .4 : 1;
    let a = T - Math.sign(uf) * Math.min(res + this.brk * K.brk * dw, au / h); const lat = -clamp(ul * K.lat * (1 + Math.abs(ul) * .25), -K.grip * drift, K.grip * drift) * (K.plane ? Math.min(1, wet * 2.4) : dw); if (!this.driver && this.moorAt) { const M = this.moorAt, ex = M.x - p.x + B.x * com.z, ez = M.z - p.z + B.z * com.z; vel.x += clamp(ex * 3, -2, 2) * h; vel.z += clamp(ez * 3, -2, 2) * h; vel.x *= 1 - 1.6 * h; vel.z *= 1 - 1.6 * h; yaw += wrap(M.h - Math.atan2(-fx, -fz)) * 3 - wy * 2; }
    this.accel(fx * a + rx * lat, 0, fz * a + rz * lat); this.spin(0, yaw, 0);
    // Gleiten, Aufbäumen, Kurvenlage
    const pl = K.plane ? smooth(K.plane[0], K.plane[1], uf) : 0; this.gleitet = pl; if (pl > 0) { this.accel(0, G * K.lift * pl * Math.min(1, wet * 1.5), 0); const e = S.swell(p.x + fx, p.z + fz), up = clamp((e - (this.sw ?? e)) / h, 0, 6); this.sw = e; if (up > vel.y && wet > .05) vel.y += (up - vel.y) * Math.min(1, 22 * h) * pl; } else this.sw = null; // Bugwelle als Rampe
    if (wet > .02) { const ht = K.plane ? Math.exp(-(((uf - K.plane[0]) / 2.6) ** 2)) : 0, th = K.trim * ((T > 0 ? ht : 0) + pl * .42) + (K.plane ? T / K.acc * .035 : 0), bk = -K.bank * st * smooth(.5, K.plane ? 8 : 3, uf), kp = this.kp * th * dw, ro = Math.asin(clamp(R.y, -1, 1)), kr = K.plane ? this.kr * bk * dw * (1 - pl) + pl * ((bk - ro) * 34 - (w.x * B.x + w.y * B.y + w.z * B.z) * 5) : this.kr * bk * dw; w.x += (R.x * kp + B.x * kr) * h; w.y += (R.y * kp + B.y * kr) * h; w.z += (R.z * kp + B.z * kr) * h; }
    const wp = w.x * R.x + w.y * R.y + w.z * R.z, wr = w.x * B.x + w.y * B.y + w.z * B.z, dp = (wet > .05 ? 1.6 : .5) * h, dr = (wet > .05 ? 2.4 : .8) * h; w.x -= R.x * wp * dp + B.x * wr * dr; w.y -= R.y * wp * dp + B.y * wr * dr; w.z -= R.z * wp * dp + B.z * wr * dr;
    const up = U.y < .5 ? 26 : wet < .1 ? 3.4 : .6; w.x += -U.z * up * h; w.z += U.x * up * h; if (wet < .1) { const pi = B.y; w.x += R.x * pi * 1.2 * h; w.z += R.z * pi * 1.2 * h; } // in der Luft Nase leicht zurück zur Waage
    // Luft und Landung
    if (wet < .02 && !gr) { this.airborne += h; this.airTop = Math.max(this.airTop, p.y); } else { if (this.airborne > .12 && wet > .02) { this.landed = Math.max(this.landed, slam, 1); this.jump = { air: this.airborne, height: this.airTop - p.y }; } if (wet > .02 || gr) { this.airborne = 0; this.airTop = p.y; } }
    if (slam > 2.4) this.slam = Math.max(this.slam ?? 0, slam);
    // vom Ufer loskommen: Hilfe in Richtung tieferes Wasser
    if (gr && this.driver && Math.abs(this.thr) > .1 && uf * uf < 4) { const s = Math.sign(this.thr), L = this.dims.l * .8, dn = world.height(p.x + fx * s * L, p.z + fz * s * L) < this.bed + .12; if (dn) { vel.x += fx * s * 3.6 * h; vel.z += fz * s * 3.6 * h; } vel.x += N.x * 5 * h; vel.z += N.z * 5 * h; this.w.y += -this.controls.steer * 1.2 * h * Math.min(1, 5 / this.dims.l); }
  }
  _pole(h) { if (Math.abs(this.thr) > .1) { const a = this.pedal; this.pedal = (this.pedal + h * .42) % 1; if (this.pedal < a) this.drop = true; } }
  _ground() {} // Boden steckt schon in forces
  _stuck(dt) {
    if (this.U.y < .35 && this.vel.lengthSq() < 9) { this.flipT += dt; if (this.flipT > 1.2 && !this.righting) { this.righting = 1; this._rh = this.heading; } } else this.flipT = 0;
    if (this.driver && this.wet < .12 && !this.airborne) { this.dryT += dt; if (this.dryT > (Math.abs(this.thr) > .3 ? 5 : 30)) this.rescue(); } else this.dryT = 0;
  }
  _right(h) { super._right(h); if (this.lvl != null) this.p.y = Math.max(this.p.y, this.lvl + this.com.y); }
  rescue() { this.dryT = 0; const g = this.wetGood ?? S.water(this.pos.x, this.pos.z, this.draft + .6); if (g) { this.place(g.x, g.z, g.h ?? this.heading); if (this.driver === 'player') this.ctx.ui.toast({ de: 'Zurück ins Nasse geschoben.' }); } this.ctx.bus.emit('vehicle:rescue', { v: this }); }
  onWater() {}
  end(dt, a) {
    super.end(dt, a); if (this.asleep) return; const s = Math.hypot(this.vel.x, this.vel.z); this.idleT = this.driver ? 0 : this.idleT + dt; if (!this.driver && this.moorAt && s < .06 && this.idleT > 2.5 && this.landed <= 0) this.sleep();
    if (this.jump) { const j = this.jump; this.jump = null; if (j.air > .22) this.ctx.bus.emit('boat:jump', { v: this, ...j }); }
    if (this.slam) { const k = clamp(this.slam / 9, .1, 1); if (this.slam > 2.6) { S.splash(this, k); this.ton('splash', .25 + k * .6, 1.15 - k * .35); if (this.driver === 'player') this.ctx.cam?.shake?.(k * .35); } this.slam = 0; this.landed = 0; }
  }
  _body() { const { l, w } = this.dims, y = this.pos.y; this.world.removeCollider(this.collider); this.collider = this.world.addCollider({ type: 'box', x: this.pos.x, z: this.pos.z, w: w * .94, d: l * .96, rot: this.heading, y0: y - .6, y1: y + this.dims.h, walkable: true, kind: 'vehicle', surface: 'holz', data: this, ghost: this.solid === false }); }
  onCrash(f, x, y, z) { this.ton(this.mass > 5000 || /motor|jet/.test(this.type) ? 'thud' : 'wood', clamp(f * .12, .15, .9), f > 4 ? .8 : 1); if (this.driver === 'player') this.ctx.cam?.shake?.(clamp(f * .07, .05, .7)); if (this.wet > .1) S.splash(this, clamp(f * .06, .1, .6), x, z); void y; }
  get load() { return this.aft < .05 && !this.rail ? .1 : this.rail ? .4 : Math.abs(this.thr); } set load(v) { /* berechnet */ }
  ton(n, vol = 1, rate = 1) { if (this.far < 110) this.ctx.audio.play(n, { pos: this.pos, vol, rate }); }

  // --- Bild ---
  /** Figur am Platz: Haltung einstellen, Takt mitgeben. Mitspieler auf driveTo bekommen eine eigene Figur, setRider(p) setzt eine bestimmte; wer selbst jemanden hineinsetzt (Geschichte), bekommt keine zweite */
  setRider(p) { if (this.rider && this.rider !== p) { this.rider.object3d.removeFromParent(); this.rider.dispose?.(); } this.rider = p; if (p) { p.object3d.position.copy(this.seat); if (this.seatHeading) p.object3d.rotation.set(0, this.seatHeading, 0); this.object3d.add(p.object3d); } this.posed = null; return p; }
  _figur(dt) {
    const T = this.T, npc = this.driver === 'npc' && !this.rail && (this.rider || this.path) && T.dims.l < 12, p = this.driver === 'player' ? this.ctx.player.person : npc ? this.rider ?? this.setRider(this.ctx.people.make({ seed: this.id * 13 + 5, outfit: /ruder|paddel/.test(T.K.drive) ? 'ruderer' : 'sport' })) : null; if (!npc && this.rider) this.setRider(null); if (!p) { this.posed = null; return; }
    if (this.posed !== p) { this.posed = p; p.play?.(T.pose, T.po); if (npc && T.pose === 'drive') p.object3d.position.y = this.seat.y - .36; } const c = p.ctl; if (c) { c.steer = damp(c.steer ?? 0, this.steerS, 9, dt); let a = null; const [L, R] = this.oars, o = L.run ? L : R, D = .42; if (T.K.drive === 'ruder') { a = !o.run ? 4.79 : o.ph < D ? PI * o.ph / D : PI + PI * (o.ph - D) / (1 - D); } else if (T.K.drive === 'paddel') a = (this.side > 0 ? 0 : PI) + PI * this._zug(); else if (T.K.drive === 'tret') a = PI / 2 - this.pedal; if (a != null) { if (this.fa == null) this.fa = a; this.fa += wrap(a - this.fa) * (1 - Math.exp(-22 * dt)); c.phase = this.fa; } } if (npc) p.update?.(dt);
  }
  /** Paddelzug 0..1: erst schnell durchs Wasser, dann heben */
  _zug() { const o = this.oars[0], D = .42; return !o.run ? 0 : o.ph < D ? o.ph / D * .7 : .7 + .3 * (o.ph - D) / (1 - D); }
  visual(dt) {
    if (this.T.motor) { const K = this.K, dry = this.aft < .05; this.rpm = damp(this.rpm, this.driver ? clamp(.1 + Math.abs(this.uf ?? 0) / (K.vt * K.boost) * .62 + Math.abs(this.thr) * (dry ? .75 : .26), 0, 1) : 0, dry ? 9 : 4, dt); }
    const P = this.parts, st = this.steerS; if (this.far > 130) return; if (this.K.plane) this._gischt(dt); this._figur(dt);
    if (P.oarL) for (const [n, i, s] of [['oarL', 0, -1], ['oarR', 1, 1]]) { const o = this.oars[i], D = .42, g = P[n]; let f, d; if (!o.run) { f = damp(o.vf ?? 0, .1, 6, dt); d = damp(o.vd ?? .07, .07, 6, dt); } else if (o.ph < D) { const t = o.ph / D, e = t * t * (3 - 2 * t); f = lerp(.5, -.36, e) * Math.sign(o.k || 1); d = -.24 * Math.min(1, t * 9, (1 - t) * 9) + .03; } else { const t = (o.ph - D) / (1 - D), e = t * t * (3 - 2 * t); f = lerp(-.36, .5, e) * Math.sign(o.k || 1); d = .03 + .13 * Math.sin(PI * t); } o.vf = f; o.vd = d; g.rotation.y = f * s; g.rotation.z = d * s; }
    if (P.paddle) { const g = P.paddle, u = this._zug(), k = 1 - Math.exp(-(this.driver ? 16 : 5) * dt), on = !!this.driver, sd = this.side, to = (q, a, v) => { q[a] += (v - q[a]) * k; }; to(g.position, 'y', on ? .82 : .33); to(g.position, 'z', on ? .5 : .1); to(g.rotation, 'z', on ? -sd * .8 * Math.sin(PI * u) : 0); to(g.rotation, 'y', on ? sd * lerp(.5, -.5, u) : 1.45); }
    if (P.wheel) { this.pedal += (this.thr * (this.bo > 1 ? 1.4 : 1) * 5.2 + this.uf * .6) * dt; P.wheel.rotation.x = -this.pedal * 1.2; P.pedals.rotation.x = -this.pedal; if (this.driver && Math.abs(this.thr) > .1 && (this.dropT = (this.dropT ?? 0) - dt) < 0) { this.dropT = .55; this.ton('bubble', .25, 1.1); } }
    if (P.motor) P.motor.rotation.y = st * .5; if (P.lenkrad) P.lenkrad.rotation.z = -st * 1.7; if (P.lenker) P.lenker.rotation.y = -st * .42;
    if (P.stake) { const t = this.pedal, k = Math.abs(this.thr) > .1 ? 1 : 0; this.pk = damp(this.pk ?? 0, k, 4, dt); P.stake.rotation.x = lerp(.05, lerp(.5, -.5, (Math.cos(t * 2 * PI) * -.5 + .5)), this.pk); P.stake.position.y = 1.3 - .5 * this.pk + Math.max(0, -Math.sin(t * 2 * PI)) * .7 * this.pk; }
    if (this.drop) { this.drop = false; const pad = this.K.drive === 'paddel', y = (this.lvl ?? this.pos.y) + .03; this.ton('rowing', .4 + this.takt * .2, .95 + this.takt * .15); for (const s of pad ? [this.side] : this.K.drive === 'stake' ? [1] : [-1, 1]) { this.local(s * (pad ? .95 : this.K.drive === 'stake' ? 1.4 : 2.45), 0, pad ? 0 : this.K.drive === 'stake' ? -.9 : -.35, _v); S.drip(_v.x, y, _v.z, .5); } }
  }
  /** Schleier an Bug und Heck: bleiben waagrecht auf dem Wasser, wachsen mit dem Tempo */
  _gischt(dt) {
    const g = this.veil ??= (() => { const m = gischt(this.dims.l, this.dims.w); this.object3d.add(m); return m; })(), u = Math.max(0, this.uf ?? 0), k = this.vk = damp(this.vk ?? 0, this.wet > .08 && u > 4 ? smooth(4, 15, u) : 0, this.wet > .08 ? 6 : 14, dt); g.visible = k > .03 && this.far < 130; if (!g.visible) return;
    const o = this.object3d; _q.copy(o.quaternion).invert(); _v.set(0, (this.lvl ?? this.pos.y) - this.pos.y, 0).applyQuaternion(_q); g.position.copy(_v); g.quaternion.setFromAxisAngle(_w.set(0, 1, 0), this.heading).premultiply(_q); const j = 1 + Math.sin(this.ctx.time.now * 23 + this.phase) * .07; g.scale.set(.75 + k * .35, (.25 + k * .85) * j, .8 + k * .3);
  }
}

// ---------------------------------------------------------------- Schiffe auf der Schiene (Fahrplan) mit begehbarem Deck
/** Deck als Mitfahrgelegenheit: top(lx, lz) je nach Höhe der Figur, Wände lokal. */
const beam = (st) => { const z0 = st[0][0], z1 = st[st.length - 1][0], n = 120, b = Array.from({ length: n + 1 }, (_, i) => atZ(st, z0 + (z1 - z0) * i / n)[1]); return (z) => z < z0 || z > z1 ? 0 : b[Math.round((z - z0) / (z1 - z0) * n)]; };
const bShip = beam(SHIP), bBarge = beam(BARGE);
const DECKS = {
  fahrgastschiff: {
    levels(v, x, z, y) { let t = null; const up = (h) => { if (h <= y + .62 && (t == null || h > t)) t = h; }; if (Math.abs(x) < 2.75 && z > -6.65 && z < 8.55) up(3.65); if (x > .7 && x < 2 && z > 8.3 && z < 11.8) up(1.2 + clamp((11.75 - z) / 3.4, 0, 1) * 2.45); if (z > -14.9 && z < 14.95 && Math.abs(x) < bShip(z)) up(1.2); const g = v.gang; if (g && g.k > .6 && z > GATE[0] && z < GATE[1] && x * g.side > 2 && x * g.side < 4.15) up(1.2); return t; },
    walls: [[-2.2, -6.25, 2.2, 8.06, 1.2, 3.6], [-1.5, -9.2, 1.5, -6.9, 1.2, 3.95], [.72, 8.3, 1.98, 9.75, 1.2, 2.2], [.7, 8.75, .8, 11.75, 1.2, 4.6], [1.9, 8.75, 2, 11.75, 1.2, 4.6], [-1.8, 9.65, -.9, 10.55, 1.2, 1.95], [-.45, 13.3, .45, 14.2, 1.2, 1.95], [-.35, -13.5, .35, -12.9, 1.2, 1.9]].concat([0, 1, 2, 3, 4].flatMap((i) => [-1, 1].map((s) => [s * 1.55 - .75, -6.2 + 1.3 + i * 2.4, s * 1.55 + .75, -6.2 + 1.75 + i * 2.4, 3.65, 4.1]))),
    edge(v, p, y) { // Reling: drüberspringen geht, durchlaufen nicht
      if (y > 3.2) { if (y > 4.45) return; const X = 2.42; if (p.x > X) p.x = X; if (p.x < -X) p.x = -X; if (p.z < -6.3) p.z = -6.3; if (p.z > 8.28 && !(p.x > .7 && p.x < 2)) p.z = 8.28; return; }
      if (y > 2.02 && !(p.x > .7 && p.x < 2 && p.z > 8.2)) return; const g = v.gang, open = g && g.k > .6 && p.z > GATE[0] + .22 && p.z < GATE[1] - .22 && p.x * g.side > 0; if (open) return; if (g && g.k > .6 && Math.abs(p.x) > 3 && p.x * g.side > 0) { p.z = clamp(p.z, GATE[0] + .24, GATE[1] - .24); return; } if (p.z > 14.5) p.z = 14.5; if (p.z < -14.3) p.z = -14.3; const b = Math.max(.1, bShip(p.z) - .4); if (p.x > b) p.x = b; if (p.x < -b) p.x = -b; } },
  frachtschiff: { levels(v, x, z, y) { let t = null; const up = (h) => { if (h <= y + .62 && (t == null || h > t)) t = h; }; if (Math.abs(x) < 3.6 && z > -32 && z < 22) up(2.2); if (Math.abs(x) < 3.7 && z > 26.3 && z < 34.9) up(3.72); if (z > -39.8 && z < 39.8 && Math.abs(x) < bBarge(z)) up(1.1); return t; }, walls: [[-3.7, 26.3, 3.7, 34.9, 1, 3.6], [-3.68, -32.1, 3.68, 22.1, 1, 2.1], [-2.3, 26.8, 2.3, 30.4, 3.6, 5.9], [.3, 31.1, 2.1, 34.9, 3.6, 5.2]] },
  floss: { levels(v, x, z, y) { return Math.abs(x) < 1.72 && Math.abs(z) < 2.72 && .3 <= y + .62 ? .3 : null; }, walls: [[-1.45, .7, -1.05, 1.9, .3, .7], [1.05, .7, 1.45, 1.9, .3, .7], [-1.02, 1.83, -.48, 2.37, .3, 1], [.4, 1.95, 1, 2.35, .3, .68]] },
};
class Deck {
  constructor(v, def) { this.v = v; this.def = def; const { l, w } = v.dims; this.P = { object3d: v.object3d, velocity: v.vel, deck: this, vehicle: v, bounds: [-w / 2 - 1.2, -l / 2 - .5, w / 2 + 1.2, l / 2 + .5], top: (x, z) => def.levels(v, x, z, this.y()) }; }
  y() { return S.ctx.player.pos.y - this.v.object3d.position.y; }
  /** Welt -> Deck. Steht die Figur schon an Deck, gilt die Lage des letzten Bilds (player.late trägt sie erst danach weiter) */
  loc(p, o) { const v = this.v, pl = S.ctx.player; if (pl.pObj === v.object3d && p === pl.pos) { _v.copy(p).applyMatrix4(pl.pm); o.x = _v.x; o.z = _v.z; return o; } const c = Math.cos(v.heading), s = Math.sin(v.heading), dx = p.x - v.pos.x, dz = p.z - v.pos.z; o.x = dx * c - dz * s; o.z = dx * s + dz * c; return o; }
  /** Figur aufnehmen, an Wänden halten, Schwimmer vom Rumpf wegdrücken. Vor der Kamera, nach der Bewegung. */
  tick(pl) {
    const v = this.v, p = pl.pos, o = this.loc(p, this.o ??= { x: 0, z: 0 }), y = p.y - v.pos.y, { l, w } = v.dims; if (Math.abs(o.x) > w / 2 + 6 || Math.abs(o.z) > l / 2 + 6 || pl.mode === 'vehicle') { this.on = false; return; }
    if (pl.platform?.auto && pl.platform.vehicle === v) { pl.platform = this.P; pl.pObj = null; return; } // von oben gelandet
    const mine = pl.platform === this.P; if (!mine && pl.mode === 'foot' && !pl.climb && !pl.seat && !(pl.platform && pl.platform.deck)) { const t = this.def.levels(v, o.x, o.z, y); if (t != null && y - t < .75 && y - t > -.62 && pl.vel.y < 3) { pl.platform = this.P; pl.pObj = null; pl.deckY = v.pos.y + t; } }
    if (pl.mode === 'swim' || pl.mode === 'foot' && y < .2 && pl.platform !== this.P) { if (v.solid === false && y < .9 && this.v.type !== 'floss' && Math.abs(o.x) < w / 2 + .3 && Math.abs(o.z) < l / 2 + .3) { const a = w / 2 + .3 - Math.abs(o.x), b = l / 2 + .3 - Math.abs(o.z); if (a < b) o.x += Math.sign(o.x || 1) * a; else o.z += Math.sign(o.z || 1) * b; this.put(o, p); } return; }
    if (pl.platform !== this.P) return; const x0 = o.x, z0 = o.z, r = .28;
    for (let i = 0; i < 2; i++) for (const [ax, az, bx, bz, ya, yb] of this.def.walls) { if (y > yb - .4 && !(yb > 4) || y > yb || y + 1.7 < ya || y + .5 >= yb) continue; const qx = clamp(o.x, ax, bx), qz = clamp(o.z, az, bz), dx = o.x - qx, dz = o.z - qz, d = Math.hypot(dx, dz); if (d >= r) continue; if (d > 1e-4) { o.x = qx + dx / d * r; o.z = qz + dz / d * r; } else { const e = [o.x - ax, bx - o.x, o.z - az, bz - o.z], k = e.indexOf(Math.min(...e)); if (k < 2) o.x = k ? bx + r : ax - r; else o.z = k > 2 ? bz + r : az - r; } }
    this.def.edge?.(v, o, y); if (Math.abs(o.x - x0) + Math.abs(o.z - z0) > 1e-4) this.put(o, p);
  }
  put(o, p) { const v = this.v, pl = S.ctx.player; if (pl.pObj === v.object3d && p === pl.pos) { const y = p.y; p.applyMatrix4(pl.pm); p.x = o.x; p.z = o.z; p.applyMatrix4((this.im ??= new THREE.Matrix4()).copy(pl.pm).invert()); p.y = y; return; } const c = Math.cos(v.heading), s = Math.sin(v.heading); p.x = v.pos.x + o.x * c + o.z * s; p.z = v.pos.z - o.x * s + o.z * c; }
}
/** Schiff, das ein Fahrplan führt (rail) oder das der Spieler selbst fährt */
class Schiff extends Boot {
  constructor(...a) { super(...a); this.rail = false; this.solid = false; this.deck = new Deck(this, DECKS[this.type]); this.gang = this.parts.gangway ? { k: 0, side: 1 } : null; if (this.gang) this.parts.gangway.visible = false; this.m0 = this.mass; this.i0 = { ...this.I }; }
  railOn(v = true) { this.rail = v; this.canSleep = !v; this.driver = v ? 'npc' : null; this.wake(); const k = v ? 1e5 : 1; this.mass = this.m0 * k; for (const a of ['x', 'y', 'z']) this.I[a] = this.i0[a] * k; return this; }
  /** Lage vom Fahrplan: Ort, Richtung, Tempo über Grund */
  drive(x, z, h, v, dt) { const L = this.lvl ?? (this.lvl = this.world.waterLevel(x, z)) ?? 0, t = this.ctx.time.now + this.phase, big = this.dims.l > 40 ? .3 : 1, y = L + S.wave(x, z) * .25 + Math.sin(t * .7) * .012 * big, tr = clamp((v - (this.v0 ?? v)) / Math.max(dt, .001), -1, 1); this.v0 = v; this.turnS = damp(this.turnS ?? 0, wrap(h - this.heading) / Math.max(dt, .001), 2, dt); this._set(x, y, z, h, tr * .008 * big + Math.sin(t * .53) * .0016 * big, this.turnS * .12 * big + Math.sin(t * .61) * .004 * big); this._publish(1); this.vel.set(-Math.sin(h) * v, 0, -Math.cos(h) * v); this.w.set(0, 0, 0); this.speed = v; this.uf = v; this.thr = v > .3 ? .5 : 0; this.rpm = damp(this.rpm, .22 + Math.min(.5, v / 12), 1.5, dt); this.wet = this.aft = 1; this.p0.copy(this.p); }
  begin(dt) { if (!this.rail) super.begin(dt); } step(h) { if (!this.rail) super.step(h); } end(dt, a) { if (!this.rail) super.end(dt, a); }
  update(dt) { if (!this.rail) super.update(dt); }
}
class Floss extends Boot { constructor(...a) { super(...a); this.deck = new Deck(this, DECKS.floss); } get solid() { return false; } set solid(v) { /* begehbar */ } _body() {} }

/** glatte Bahn durch Punkte mit Bogenlänge */
class Bahn {
  constructor(pts) { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); c.arcLengthDivisions = pts.length * 24; const L = c.getLength(), n = Math.ceil(L / 2), q = c.getSpacedPoints(n); this.x = q.map((p) => p.x); this.z = q.map((p) => p.z); this.d = L / n; this.len = L; this.n = n; const h = []; for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 2), b = Math.min(n, i + 2); h.push(Math.atan2(-(this.x[b] - this.x[a]), -(this.z[b] - this.z[a]))); if (i) h[i] = h[i - 1] + wrap(h[i] - h[i - 1]); } this.h = h.map((_, i) => { let s = 0, k = 0; for (let j = -4; j <= 4; j++) { const g = h[i + j]; if (g != null) { s += g; k++; } } return s / k; }); this.k = this.h.map((_, i) => Math.abs((this.h[Math.min(n, i + 3)] - this.h[Math.max(0, i - 3)]) / (6 * this.d))); }
  at(s, o = {}) { const u = clamp(s / this.d, 0, this.n), i = Math.min(this.n - 1, u | 0), t = u - i; o.x = lerp(this.x[i], this.x[i + 1], t); o.z = lerp(this.z[i], this.z[i + 1], t); o.h = lerp(this.h[i], this.h[i + 1], t); o.k = this.k[i]; return o; }
  /** kleinste Kurvengrenze voraus */
  slow(s, ahead, a = .22, lat = .3) { let v = 99; for (let q = s; q < s + ahead; q += 6) { const k = this.k[clamp(Math.round(q / this.d), 0, this.n)]; if (k > .002) v = Math.min(v, Math.sqrt(lat / k + 2 * a * (q - s))); } return v; }
}

const ZEILEN = [ // Rike erzählt, wenn man mitfährt. [Anteil der Strecke, hin 0 / zurück 1, Text]
  [.06, 0, 'So. Schwimmwesten sind unter der Bank, Bier ist hinterm Tresen. Nur eins von beidem hilft.'], [.24, 0, 'Links die Altstadt. Der dicke Turm mit der Krone ist die Schlosskirche. Die zwei schlanken: Stadtkirche.'], [.5, 0, 'Bis 1954 fuhr bei Kleinwittenberg die Fähre „Juchtel“. Der letzte Fährmann hat nebenbei Bier verkauft. Vorbildlich.'], [.74, 0, 'Diese Steinhaufen am Ufer heißen Buhnen. Die sagen dem Wasser, wo es lang soll. Klappt meistens.'], [.9, 0, 'Vorn die Elbbrücke. Drunter passen wir durch, wir halten aber vorher. Kaffee ist leer.'],
  [.1, 1, 'Jetzt mit der Strömung. Merkt ihr? Merkt keiner. Ist aber so.'], [.35, 1, 'August 2002 stand der Pegel hier bei sieben Meter sechs. Da wär ich fast mit dem Schiff zum Bäcker.'], [.6, 1, 'Rechts die Türme, einmal bitte alle „Ah“ sagen. Danke.'], [.82, 1, 'Gleich Kleinwittenberg. Wir drehen noch schön, festhalten, wer Kuchen hat.'],
];

/** Linienfahrt der MS Katharina zwischen zwei Stegen */
class Linie {
  constructor(ctx, ship, stops) { Object.assign(this, { ctx, ship, stops, phase: 'dock', at: 0, next: 1, t: 25, s: 0, v: 0, off: 0, hurry: false, paused: false, aboard: false, said: new Set(), crew: null }); this.paths = [this._path(0), this._path(1)]; this._dock(0); }
  /** Bahn von Halt i zum anderen. Anlegen immer Bug flussauf */
  _path(i) {
    const F = S.fluss, A = this.stops[i], B = this.stops[1 - i], fa = [-Math.sin(A.heading), -Math.cos(A.heading)], fb = [-Math.sin(B.heading), -Math.cos(B.heading)], qa = { ...F.near(A.x, A.z, 0, {}) }, qb = { ...F.near(B.x, B.z, 0, {}) }, up = qb.s < qa.s, P = [[A.x, A.z], [A.x + fa[0] * 8, A.z + fa[1] * 8]], lane = up ? -13 : 14; const add = (s, lat) => { const q = F.at(s, lat); P.push([q.x, q.z]); };
    if (up) { // flussauf: ausscheren in die eigene Spur, am Ziel ans Ufer
      add(qa.s - 34, lerp(qa.lat, lane, .22)); add(qa.s - 75, lerp(qa.lat, lane, .7)); for (let s = qa.s - 130; s > qb.s + 125; s -= 55) add(s, lane); add(qb.s + 88, lerp(lane, qb.lat, .55)); P.push(this._off(B, 46, 3.4), this._off(B, 22, .5), [B.x - fb[0] * 8, B.z - fb[1] * 8]);
    } else { // flussab: erst wenden (nach links vom Ufer weg), am Ziel in der Strommitte wieder wenden
      const sg = Math.sign(qa.lat) || -1, r = Math.min(34, Math.abs(qa.lat - lane) / 2), c = [A.x + fa[0] * 26, A.z + fa[1] * 26], n = [F.at(qa.s).dz * sg, -F.at(qa.s).dx * sg]; P.push([A.x + fa[0] * 18, A.z + fa[1] * 18]); for (const a of [.3, .62, 1, 1.38, 1.7, 2]) { const t = a * PI / 2; P.push([c[0] + fa[0] * Math.sin(t) * r + n[0] * (r - Math.cos(t) * r), c[1] + fa[1] * Math.sin(t) * r + n[1] * (r - Math.cos(t) * r)]); }
      const q0 = F.near(P[P.length - 1][0], P[P.length - 1][1], 0, {}).s; const sb = Math.sign(qb.lat) || 1, R = 29, latT = qb.lat - sb * 2 * R, turn = qb.s + 36; for (let s = q0 + 45; s < turn - 90; s += 55) add(s, lane); add(turn - 52, lerp(lane, latT, .75)); add(turn - 14, latT); const m = F.at(turn, latT + sb * R), dx = m.dx, dz = m.dz, nx = -dz * sb, nz = dx * sb; for (const a of [.12, .45, .8, 1.2, 1.55, 1.88]) { const t = a * PI / 2; P.push([m.x + dx * Math.sin(t) * R - nx * Math.cos(t) * R, m.z + dz * Math.sin(t) * R - nz * Math.cos(t) * R]); } P.push(this._off(B, 24, .4), [B.x - fb[0] * 9, B.z - fb[1] * 9]);
    }
    P.push([B.x, B.z]); return new Bahn(P);
  }
  /** Punkt hinter dem Liegeplatz, etwas vom Ufer weg */
  _off(B, back, out) { return [B.x + Math.sin(B.heading) * back - B.nx * out, B.z + Math.cos(B.heading) * back - B.nz * out]; }
  get to() { return this.stops[this.next]; }
  _dock(i) { const b = this.stops[i]; this.at = i; this.next = 1 - i; this.phase = 'dock'; this.t = 45; this.s = 0; this.v = 0; this.off = 0; this.ship.gang.side = b.side; this.ship.gang.k = 0; this.ship.parts.gangway.visible = false; this.ship.drive(b.x, b.z, b.heading, 0, .016); this.ship.lvl = b.lvl; }
  /** Sekunden bis zur Abfahrt (am Steg) oder Ankunft */
  eta(i = this.next) { const rest = (p, s) => (p.len - s) / (this.hurry ? 9.5 : 5.4) + 25; if (this.phase === 'dock') return i === this.at ? 0 : this.t + rest(this.paths[this.at], 0); const a = rest(this.paths[this.at], this.s); return i === this.next ? a : a + 45 + rest(this.paths[this.next], 0); }
  depart() { if (this.phase === 'dock') this.t = Math.min(this.t, 0); }
  goto(i) { this._dock(i); }
  /** Zeitsprung: Ankunft an Halt i in etwa 40 m */
  async skipTo(i) { const { ui, player } = this.ctx; if (this.skip) return; this.skip = true; await ui.fade(true, 500); const pl = player.platform === this.ship.deck.P, l = pl ? this.ship.deck.loc(player.pos, {}) : null, y = player.pos.y - this.ship.pos.y; if (this.phase === 'dock' && this.at !== i || this.phase === 'sail' && this.next !== i) { this._dock(1 - i); } if (!(this.phase === 'dock' && this.at === i)) { this._sail(true); const p = this.paths[this.at]; this.s = Math.max(this.s, p.len - 70); this.v = 3; this._pose(.016); if (pl) { player.pObj = null; this.ship.deck.put(l, player.pos); player.pos.y = this.ship.pos.y + y; player.platform = this.ship.deck.P; player.last?.copy?.(player.pos); this.ctx.cam?.snap?.(); } } await ui.fade(false, 600); this.skip = false; }
  _sail(quiet) { this.phase = 'sail'; this.s = 0; this.v = 0; this.off = 0; this.said.clear(); if (!quiet) { this.ctx.bus.emit('cruise:sail', { from: this.stops[this.at], to: this.to }); this.horn(1); } }
  horn(n = 1) { const s = this.ship; if (s.far < 700) this.ctx.audio.play('schiffshorn', { pos: s.pos, vol: 1, n }); }
  _pose(dt) { const q = this.paths[this.at].at(this.s, this.q ??= {}); const p = this.paths[this.at], a = this.stops[this.at].heading, b = this.stops[this.next].heading, e = smooth(9, 0, this.s), f = smooth(p.len - 9, p.len, this.s), h = q.h + wrap(a - q.h) * e + wrap(b - q.h) * f; this.ship.drive(q.x + Math.cos(h) * this.off, q.z - Math.sin(h) * this.off, h, this.v, dt); }
  update(dt) {
    const { ship, ctx } = this, g = ship.gang, pl = ctx.player; if (this.paused || !ship.rail) return; const ab = pl?.platform === ship.deck.P; if (ab !== this.aboard) { this.aboard = ab; ctx.bus.emit(ab ? 'cruise:board' : 'cruise:leave', { cruise: this }); if (ab) { if (this.phase === 'dock') { this.t = Math.min(this.t, 14); ctx.ui.toast({ de: `An Bord der MS Katharina. Abfahrt nach ${this.to.name} in ${Math.ceil(this.t)} Sekunden.` }); } } }
    if (this.phase === 'dock') {
      const b = this.stops[this.at]; ship.drive(b.x, b.z, b.heading, 0, dt); this.t -= dt; const busy = S.barge && S.barge.near(b, 230); if (this.t < 1.6 && busy && this.t > -60) this.t = Math.max(this.t, 1.7); g.k = damp(g.k, this.t > 1.6 ? 1.02 : 0, 4, dt); if (this.t <= 0) { const o = this.o ??= {}; ship.deck.loc(pl.pos, o); if (ab && Math.abs(o.x) > 2.7) this.t = .6; else { g.k = 0; this._sail(); } }
    } else {
      const p = this.paths[this.at], rest = p.len - this.s, vm = this.hurry ? 10.5 : 6.2, vt = Math.min(vm, Math.sqrt(2 * .2 * Math.max(0, rest - .3)) + .12, p.slow(this.s, 60, .2, .34)); this.v += clamp(vt - this.v, -.5 * dt, .32 * dt); this.s += this.v * dt; g.k = 0;
      const bg = S.barge, over = bg && bg.ahead(this, 95) ? -13 : 0; this.off += clamp(over - this.off, -.9 * dt, .9 * dt); this._pose(dt);
      if (ab && !ctx.minigames?.active) { const f = this.s / p.len, d = this.at; for (const [i, z] of ZEILEN.entries()) if (z[1] === d && f > z[0] && f < z[0] + .06 && !this.said.has(i)) { this.said.add(i); ctx.ui.subtitle({ de: 'Rike Anker' }, { de: z[2] }, 6500); } }
      if (rest < .35 || rest < 1.2 && this.v < .14) { const i = this.next; this._dock(i); if (ab) ctx.ui.toast({ de: `Halt: ${this.stops[i].name}. Aussteigen, wer will.` }); ctx.bus.emit('cruise:dock', { stop: this.stops[i] }); this.hurry = false; if (ship.far < 200) ctx.audio.play('bell', { pos: ship.pos, vol: .5 }); }
    }
    const w = ship.parts.gangway; w.visible = g.k > .03; w.position.set(g.side * lerp(2.3, 3.55, clamp(g.k, 0, 1)), 1.18, (GATE[0] + GATE[1]) / 2);
  }
}

/** Güterschiff: pendelt auf der Elbe, hält sich rechts, bremst für andere */
class Fracht {
  constructor(ctx, ship) { const F = S.fluss; this.ctx = ctx; this.ship = ship; let a = null, b = null, best = 0, s0 = null; for (let s = 0; s <= F.len; s += 20) { const ok = [-20, 0, 20].every((l) => { const q = F.at(s, l); return S.world.waterDepth(q.x, q.z) > 1.7; }); if (ok) { s0 ??= s; if (s - s0 > best) { best = s - s0; a = s0; b = s; } } else s0 = null; } this.a = a + 60; this.b = b - 60; this.ok = best > 600; this.dir = 1; this.s = this.ok ? F.near(-900, 720, 0, {}).s : 0; if (this.ok) this.s = clamp(this.s, this.a, this.b); this.v = 4; this.h = null; this.hornT = 0; this.paused = false; ship.lvl = null; if (this.ok) this.update(.016); }
  /** Ist das Schiff in der Nähe eines Halts (Abstand entlang des Flusses)? */
  near(b, d) { return this.ok && Math.hypot(this.ship.pos.x - b.x, this.ship.pos.z - b.z) < d; }
  /** Liegt es vor der Linie in gleicher Richtung (zum Überholen)? */
  ahead(l, d) { if (!this.ok) return false; const a = l.ship, b = this.ship, c = Math.cos(wrap(a.heading - b.heading)); if (c < .7) return false; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, f = -Math.sin(a.heading) * dx - Math.cos(a.heading) * dz, r = Math.abs(Math.cos(a.heading) * dx - Math.sin(a.heading) * dz); return f > -62 && f < d && r < 30; }
  update(dt) {
    if (!this.ok || this.paused) return; const F = S.fluss, { ship, ctx } = this, up = this.dir < 0, P = ctx.player?.pos, end = up ? this.s - this.a : this.b - this.s; let vt = Math.min(up ? 3.1 : 4.6, Math.sqrt(2 * .06 * Math.max(0, end)) + .1);
    // Vorfahrt achten: Fahrgastschiff quer voraus, Spieler im Weg -> bremsen und hupen
    const h = ship.heading, look = (x, z, L, W) => { const dx = x - ship.pos.x, dz = z - ship.pos.z, f = -Math.sin(h) * dx - Math.cos(h) * dz, r = Math.abs(Math.cos(h) * dx - Math.sin(h) * dz); return f > 30 && f < L && r < W ? f : 0; }, c = S.cruise?.ship; if (c && Math.abs(Math.cos(wrap(c.heading - h))) < .9 | (c.speed < 2.5 && S.cruise.phase === 'sail')) { const f = look(c.pos.x, c.pos.z, 190, 17); if (f) vt = Math.min(vt, Math.max(0, (f - 75) * .06)); }
    this.hornT -= dt; const v = ctx.player?.vehicle ?? (ctx.player?.mode === 'swim' ? ctx.player : null); if (v && v.pos && this.hornT < 0 && look(v.pos.x, v.pos.z, 170, 9)) { this.hornT = 9; ctx.audio.play('schiffshorn', { pos: ship.pos, vol: 1, n: 2, tief: true }); }
    this.v += clamp(vt - this.v, -.16 * dt, .07 * dt); this.s += this.v * this.dir * dt; if (end < 1.5) { this.wait = (this.wait ?? 0) + dt; if (!P || Math.hypot(P.x - ship.pos.x, P.z - ship.pos.z) > 420 && this.wait > 8) { this.dir *= -1; this.h = null; this.wait = 0; } }
    const lat = up ? -17 : 18, q = F.at(this.s, lat, this.q ??= {}), n = F.at(this.s + this.dir * 34, lat, this.n ??= {}), m = F.at(this.s - this.dir * 34, lat, this.m ??= {}), H1 = Math.atan2(-(n.x - m.x), -(n.z - m.z)); this.h = this.h == null ? H1 : this.h + wrap(H1 - this.h) * Math.min(1, dt * .8); this.x = this.x == null || Math.abs(this.x - q.x) > 60 ? q.x : damp(this.x, q.x, 3, dt); this.z = this.z == null || Math.abs(this.z - q.z) > 60 ? q.z : damp(this.z, q.z, 3, dt); ship.drive(this.x, this.z, this.h, this.v, dt);
  }
}

// ---------------------------------------------------------------- Stege
// heading: Richtung vom Ufer aufs Wasser; Anfang und Länge passt der Steg selbst ans Gelände an (vom Trockenen bis Tiefe deep, mindestens len lang).
// boats: [Typ, Seite (-1 links, 1 rechts, 0 Kopf), Abstand der Bootsmitte vom Stegende | bei Kopf: Lage quer, Farbe, Abstand extra, Bug nach außen gedreht um]
const SITES = [
  { id: 'kleinwittenberg', name: 'Kleinwittenberg', x: -2023, z: 366, heading: PI, len: 13, deep: 1.95, w: 2.4, high: .95, head: { l: 3, w: 11 }, metal: true, stop: true, sign: 'Kleinwittenberg', boats: [] },
  { id: 'hafensteg', name: 'Steg am Hafen', x: -2193, z: 369, heading: PI, len: 15, w: 1.9, sign: 'Steg am Hafen', boats: [['motorboot', 1, 3.2, 0], ['jetski', -1, 1.9, 0], ['kanu', -1, 6.3, 1, 0, .5]] },
  { id: 'brueckenkopf', name: 'Brückenkopf', x: 176, z: 1107, heading: 0, len: 13, deep: 1.95, w: 2.4, high: .95, head: { l: 3, w: 11 }, metal: true, stop: true, sign: 'Brückenkopf', boats: [] },
  { id: 'elbwiesen', name: 'Steg Elbwiesen', x: 320, z: 979, heading: PI, len: 13, deep: 1.7, w: 1.8, sign: 'Steg Elbwiesen', boats: [['motorboot', -1, 2.6, 1], ['ruderboot', 1, 5.8, 0, 0, .5], ['jetski', 1, 1.5, 1]] },
  { id: 'bootsclub', name: 'Bootsclub Elbe', x: 1067, z: 566, heading: PI, len: 17, w: 1.9, sign: 'Bootsclub Elbe', boats: [['motorboot', 1, 3, 2], ['ruderboot', -1, 6.2, 1, 0, .5], ['jetski', -1, 1.9, 2], ['kanu', 1, 8.6, 0, 0, .5]] },
  { id: 'ruderclub', name: 'Ruderclub', x: 1631, z: 364, heading: PI, len: 13, w: 2, deep: 1.3, sign: 'Ruderclub', boats: [['ruderboot', 1, 2.6, 2], ['ruderboot', -1, 2.6, 0], ['kanu', 1, 7.6, 0, 0, .5], ['kanu', -1, 7.6, 1, 0, .5]] },
  { id: 'marina', name: 'Marina Brückenkopf', x: -118, z: 1127, heading: 0, len: 14, w: 1.8, sign: 'Marina Brückenkopf', boats: [['floss', 1, 2.9, 0], ['kanu', -1, 6.9, 2, 0, .5], ['motorboot', -1, 1.2, 3]] },
  { id: 'schwanenteich', name: 'Bootsverleih Schwanenteich', x: 194.6, z: -254.5, heading: -.62, len: 11, w: 1.8, deep: 1.2, head: { l: 2.2, w: 7.5 }, sign: 'Schwanenteich', boats: [['tretboot', -1, 6.6, 0, 0, 1.2], ['tretboot', 1, 6.6, 1, 0, 1.2], ['tretboot', 0, 1.9, 2], ['ruderboot', 0, -1.9, 3], ['ruderboot', -1, 1.6, 0, 2.9], ['tretboot', 1, 1.4, 3, 2.9]] },
];
class Steg {
  constructor(ctx, o) {
    o = { ...o }; const w = ctx.world, h = o.heading, fx = -Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h); Object.assign(this, { ctx, o, id: o.id, name: o.name, x: o.x, z: o.z, heading: h, fx, fz, rx, rz }); const at = (d, s = 0) => [o.x + fx * d + rx * s, o.z + fz * d + rz * s]; this.at = at; let l = null; for (let d = o.len + 4; d > 2 && l == null; d -= 2) l = w.waterLevel(...at(d)); if (l == null) { this.ok = false; return; } this.ok = true;
    const bed = (d) => w.height(...at(d)); let d0 = o.len, d1; while (d0 > -20 && bed(d0) < l + .22) d0 -= .4; d1 = d0 + o.len; while (d1 < d0 + 32 && bed(d1) > l - (o.deep ?? 1.6)) d1 += .4; [o.x, o.z] = at(d0); o.len = d1 - d0; this.x = o.x; this.z = o.z; this.len = o.len; this.lvl = l; const y = this.y = l + (o.high ?? .62), y0 = w.height(o.x, o.z) + .05, ramp = clamp(Math.abs(y0 - y) * 3.1, 0, o.len - 3.5) * (Math.abs(y0 - y) > .12 ? 1 : 0);
    const g = jettyGeo({ len: o.len, w: o.w, y0, y, ramp, head: o.head, metal: o.metal, sign: !!o.sign, bed: (d, s) => w.height(...at(d, s)) }), M = mats(), G0 = this.object3d = new THREE.Group(); G0.name = 'steg:' + o.id; for (const k of ['matt', 'paint']) if (g[k]) { const m = new THREE.Mesh(g[k], M[k]); m.castShadow = m.receiveShadow = true; G0.add(m); } G0.position.set(o.x, 0, o.z); G0.rotation.y = h; if (o.sign) { const q = sign([[o.sign, 58], [o.stop ? 'Anleger MS Katharina' : o.id === 'schwanenteich' ? 'Schwäne nicht wecken' : 'Boote für alle. Bitte zurückbringen.', 32]], 1.5, .62); q.position.set(-o.w / 2 - 1.2, y0 + 1.95, .36); G0.add(q); } ctx.scene.add(G0);
    const top = (x, z) => { const d = (x - o.x) * fx + (z - o.z) * fz; return ramp > 0 && d < ramp ? lerp(y0, y, clamp(d / ramp, 0, 1)) : y; }, box = (d0, d1, W, t) => { const [x, z] = at((d0 + d1) / 2); w.addCollider({ type: 'box', x, z, w: W, d: d1 - d0, rot: h, y0: l - 3.2, y1: Math.max(y, y0), top: t, walkable: true, kind: 'steg', surface: 'holz', data: this }); };
    if (ramp > 0) box(-.3, ramp, o.w, top); box(Math.max(ramp, -.3), o.len, o.w, () => y); if (o.head) box(o.len, o.len + o.head.l, o.head.w, () => y); const E = o.len + (o.head?.l ?? 0); this.end = { x: at(E - .8)[0], z: at(E - .8)[1] }; this.E = E;
  }
  /** Liegeplatz eines Boots -> {x, z, h}. Bug zum Wasser: W geht gleich los */
  berth([type, side, d, , extra = 0, turn = 0]) { const { l, w } = TYPES[type].dims, o = this.o, h = this.heading; if (side) { const s = side * (o.w / 2 + .28 + extra + l / 2 * Math.sin(turn) + w / 2 * Math.cos(turn)), [x, z] = this.at(this.E - d, s); return { x, z, h: h - side * turn }; } const [x, z] = this.at(this.E + w / 2 + .3, d); return { x, z, h: h + PI / 2 + (d > 0 ? PI : 0), l }; }
  /** Halt für die MS Katharina: Lücke im Geländer genau vor der Stegmitte, Bug flussauf */
  stop() { const q = S.fluss.near(...this.at(this.E), 0, {}), up = Math.atan2(q.dx, q.dz), [a, b] = [wrap(this.heading + PI / 2), wrap(this.heading - PI / 2)], h = Math.abs(wrap(a - up)) < Math.abs(wrap(b - up)) ? a : b, gz = (GATE[0] + GATE[1]) / 2, [x, z] = this.at(this.E + 3.1 + .42), rx = Math.cos(h), rz = -Math.sin(h); return { id: this.id, name: this.name, heading: h, x: x - Math.sin(h) * gz, z: z - Math.cos(h) * gz, side: Math.sign(-(rx * this.fx + rz * this.fz)), nx: -this.fx, nz: -this.fz, lvl: this.lvl, steg: this }; }
}

// ---------------------------------------------------------------- System: läuft vor den Fahrzeugen, damit Decks vor der Figur bewegt sind
const Betrieb = {
  id: 'boats', list: [], big: [], stege: [], sites: SITES,
  setup(ctx, vehicles) {
    this.ctx = ctx; this.vehicles = vehicles; this.world = ctx.world; this.fluss = new Fluss(ctx.world); S = this; ctx.boats = this; if (!ctx.systems.includes(this)) ctx.systems.push(this);
    ctx.audio.register?.('schiffshorn', horn); for (const s of SITES) { const g = new Steg(ctx, s); if (g.ok) this.stege.push(g); }
    ctx.bus.on('player:exit', ({ v }) => { if (!v?.boat) return; v.vel.x *= .3; v.vel.z *= .3; if (v.temp) return; const P = ctx.player.pos, st = this.berth(v.pos.x, v.pos.z, 5 + v.dims.l / 2); if (st || ctx.world.waterLevel(P.x, P.z) == null && v.depth < 1.6) v.moor(); }); ctx.bus.on('player:enter', ({ v }) => { if (!v?.boat || !TIPS[v.type]) return; const k = 'boot.tip.' + v.type; if (ctx.save.get(k)) return; ctx.save.set(k, 1); ctx.ui.toast(TIPS[v.type]); });
  },
  /** Boote an ihre Plätze (nach dem Registrieren der Typen) */
  populate() {
    // jedes Boot einzeln über ctx.spaeter, seine Geometrie in Scheiben, erst danach das Hinstellen. So passt jedes Stück in ein Bild
    const { ctx, vehicles, stege } = this, spaeter = ctx.spaeter ?? ((f) => f()), bau = (type, farbe, stell) => spaeter(() => { if (vorbau(type, farbe ?? undefined, ctx.booted ? 3 : 8)) stell(); else bau(type, farbe, stell); });
    for (const g of stege) for (const b of g.o.boats) { const T = TYPES[b[0]], color = T.colors[b[3] % T.colors.length]; bau(b[0], color, () => { const q = g.berth(b); if (ctx.world.waterDepth(q.x, q.z) < T.draft + .1) return console.warn('[boote] zu flach:', g.id, b[0]); const v = vehicles.spawn(b[0], q.x, q.z, q.h, { color }); if (!v) return; v.home = { x: q.x, z: q.z, h: q.h }; v.berthAt?.(v.home); }); }
    const st = stege.filter((g) => g.o.stop).map((g) => g.stop()); if (this.fluss.ok && st.length === 2) bau('fahrgastschiff', TYPES.fahrgastschiff.colors[0], () => { const v = vehicles.spawn('fahrgastschiff', st[0].x, st[0].z, st[0].heading, {}); if (v) { v.railOn(); v.enterable = false; v.persistent = true; v.npc = true; spaeter(() => { this.cruise = new Linie(ctx, v, st); this._service(); }); } });
    if (this.fluss.ok) bau('frachtschiff', TYPES.frachtschiff.colors[0], () => { const q = this.fluss.at(this.fluss.len / 2), v = vehicles.spawn('frachtschiff', q.x, q.z, q.heading, {}); if (v) { v.railOn(); v.enterable = false; v.persistent = true; v.npc = true; spaeter(() => { const f = new Fracht(ctx, v); if (f.ok) this.barge = f; else vehicles.remove(v); }); } });
  },
  /** Fahrpläne an den Stegen, Rike an Bord */
  _service() {
    const { ctx, cruise: C } = this, mm = (s) => s > 90 ? `${Math.round(s / 60)} Minuten` : `${Math.max(1, Math.ceil(s))} Sekunden`; for (const [i, b] of C.stops.entries()) { const [x, z] = b.steg.at(1.2, 0); ctx.interact.add({ x, z, r: 2.6, label: { de: 'Fahrplan lesen' }, action: async () => { if (C.phase === 'dock' && C.at === i) { ctx.ui.toast({ de: `Die MS Katharina liegt hier. Abfahrt nach ${C.to.name} in ${mm(Math.max(1, C.t))}.` }); return; } const e = C.eta(i), a = await ctx.ui.dialog({ name: { de: 'Fahrplan MS Katharina' }, text: { de: `Nächstes Schiff in etwa ${mm(e)}. Stimmt oft sogar.` }, options: [{ de: 'Hier warten (vorspulen)' }, { de: 'Später wiederkommen' }] }); if (a === 0) C.skipTo(i); } }); }
    const it = this.rikeItem = { x: 0, z: 0, y: 0, r: 3.4, key: 'talk', label: { de: 'Rike ansprechen' }, enabled: () => C.aboard || C.phase === 'dock' && ctx.player.platform === C.ship.deck.P, action: async () => { const d = C.phase === 'dock', a = await ctx.ui.dialog({ name: { de: 'Rike Anker' }, text: { de: d ? `Nächster Halt ist ${C.to.name}. Wir warten noch auf niemanden Bestimmten.` : `${C.to.name}, noch etwa ${mm(C.eta())}. Schneller geht, kostet aber Aussicht.` }, options: [{ de: d ? 'Ablegen, bitte' : C.hurry ? 'Wieder gemütlich' : 'Gib mal Gas' }, { de: 'Vorspulen bis zum Halt' }, { de: 'Hup mal!' }, { de: 'Nur gucken' }] }); if (a === 0) { if (d) C.depart(); else C.hurry = !C.hurry; } else if (a === 1) C.skipTo(C.next); else if (a === 2) C.horn(1); } }; ctx.interact.add(it);
  },
  berth(x, z, r = 1e9) { let b = null, m = r; for (const g of this.stege) { const d = clamp((x - g.x) * g.fx + (z - g.z) * g.fz, 0, g.E), D = Math.hypot(x - g.x - g.fx * d, z - g.z - g.fz * d); if (D < m) { m = D; b = g; } } return b; },
  moor(v) { return v.moor(); },
  /** nächste Stelle mit Tiefe d -> {x,z} */
  water(x, z, d = .8) { for (let r = 0; r < 90; r += 3) for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI + r, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (this.world.waterDepth(X, Z) > d) return { x: X, z: Z }; } return null; },
  /** Wellenhöhe über dem Wasserspiegel */
  wave(x, z) { const W = this.ctx.water, t = this.ctx.time.now; let h = typeof W?.wave === 'function' ? W.wave(x, z, t) : .02 * Math.sin(x * .42 + t * 1.1) + .018 * Math.sin(z * .55 - t * 1.4 + x * .2); return h + this.swell(x, z); },
  /** nur die Wellen der großen Schiffe */
  swell(x, z) { let h = 0; for (const s of this.big) h += this._kelvin(s, x, z); return h; },
  /** Bugwellen großer Schiffe: ein V aus zwei Kämmen, dazwischen kürzere Heckwellen. Darüber kann man springen. */
  _kelvin(s, x, z) {
    const v = s.wv, L = s.dims.l; if (!(v > 1.2)) return 0; const c = Math.cos(s.heading), q = Math.sin(s.heading), dx = x - s.pos.x, dz = z - s.pos.z, b = dx * q + dz * c + L * .46, a = Math.abs(dx * c - dz * q); if (b < 0 || b > 170 || a > 75) return 0;
    const k = Math.min(1, v / 5.5), arm = s.dims.w * .45 + b * .354, e = (a - arm) / (1.7 + b * .012), h = .62 * k * Math.exp(-b / 110) * (Math.exp(-e * e) - .4 * Math.exp(-((e + 1.9) ** 2))), m = b > L ? .2 * k * Math.exp(-(b - L) / 45) * Math.sin((b - L) * 9.81 / (v * v + 4)) * smooth(arm + 1, arm - 3, a) : 0; return h + m;
  },
  fx() { return this.vehicles?.fx; },
  splash(v, k, x = v.pos.x, z = v.pos.z) { const y = (v.lvl ?? v.pos.y) + .05; if (v.far > 160) return; if (this.ctx.water?.splash) this.ctx.water.splash(x, y - .05, z, .5 + k * 2.2); else this.fx()?.splash?.(x, y, z, .4 + k * 2.2); },
  drip(x, y, z, k) { const f = this.fx(); if (f?.puff) for (let i = 0; i < 4; i++) f.puff({ x: x + rnd(-.2, .2), y, z: z + rnd(-.2, .2), vx: rnd(-.6, .6), vy: rnd(.6, 1.6) * k * 2, vz: rnd(-.6, .6), life: rnd(.35, .6), s0: .07, s1: .22, color: '#e6f0f1', a: .6, g: 9, drag: .8 }); this.ctx.water?.ripple?.(x, z, k); },
  /** Gischt am Bug und Heck */
  spray(v, burst, dt = .016) {
    const f = this.fx(); if (!f?.puff || v.far > 130) return; const y = (v.lvl ?? v.pos.y) + .06, { l, w } = v.dims, u = Math.abs(v.uf ?? 0), k = burst ?? clamp(u / 14, 0, 1.3), g = v.gleitet, c = Math.cos(v.heading), q = Math.sin(v.heading), big = l > 12, turn = clamp(-(v.w?.y ?? 0) * u * .06, -1, 1);
    v.sn = Math.min(12, (v.sn ?? 0) + (burst ? 14 : dt * (big ? 14 : 10 + k * 42) * (v.far > 60 ? .5 : 1))); for (; v.sn >= 1; v.sn--) for (const s of [-1, 1]) { // die kurvenäußere Seite wirft mehr
      const t = 1 + Math.max(0, -s * turn) * 1.1, o = s * (1.1 + k * 3.4) * rnd(.6, 1.2) * t; v.local(s * w * (big ? .3 : .44), 0, big ? -l * .44 : l * (rnd(-.24, .02) - (1 - g) * .16), _v); f.puff({ x: _v.x, y, z: _v.z, vx: v.vel.x * .5 + c * o, vy: (.8 + k * 2.3) * rnd(.45, 1.1) * t, vz: v.vel.z * .5 - q * o, life: rnd(.4, .9), s0: .14, s1: rnd(.55, 1.2) * (.6 + k * .7), color: '#f1f7f7', a: .5 + k * .15, g: 7.5, drag: 1.1 }); }
    if (v.T.motor && !big && v.aft > .1) { const jet = v.type === 'jetski' ? 1.15 : .5, th = Math.abs(v.thr); v.hn = Math.min(6, (v.hn ?? 0) + dt * (12 + 34 * k)); for (; v.hn >= 1; v.hn--) { v.local(rnd(-.18, .18), 0, l * .52, _v); f.puff({ x: _v.x, y, z: _v.z, vx: v.vel.x * .35 + q * 2 + rnd(-.7, .7), vy: (1 + k * 3.3) * jet * rnd(.6, 1.1) * Math.max(.2, th), vz: v.vel.z * .35 + c * 2 + rnd(-.7, .7), life: rnd(.5, 1), s0: .22, s1: rnd(.8, 1.6), color: '#f4f9f9', a: .55, g: 6.5, drag: 1 }); } }
  },
  update(dt) {
    const { ctx, vehicles } = this, cam = ctx.camera.position, P = ctx.player?.pos; if (!vehicles) return; this.cruise?.update(dt); this.barge?.update(dt); const L = this.list; L.length = 0; this.big.length = 0; for (const v of vehicles.list) if (v.boat) { L.push(v); if (v.dims.l > 12) { if (v.rail) { const f = this.fluss.flow(v.pos.x, v.pos.z, _f, v.cur.i || undefined); v.cur.i = f.i ?? 0; v.wv = v.speed + Math.sin(v.heading) * f.x + Math.cos(v.heading) * f.z; } else v.wv = v.uf; this.big.push(v); } } const t = ctx.time.now; gischtLauf(t); const night = (ctx.sky.night ?? 0) > .35;
    for (const v of L) {
      const p = v.pos, d = v.far = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z), big = v.dims.l > 12, m = v.model, near = d < (big ? 320 : 85) || v.driver === 'player'; if (m.near.visible !== near) { m.near.visible = near; m.far.visible = !near; } const show = d < (big ? 4200 : 900); if (m.object3d.visible !== show) m.object3d.visible = show; if (m.lights) { const on = night || v.lightsOn; if (m.lights.visible !== on) m.lights.visible = on; }
      if (v.driver && v.asleep) v.wake(); if (v.asleep) { if (d < 160 && v.lvl != null) { const o = v.object3d, { l, w } = v.dims, s = Math.sin(v.heading), c = Math.cos(v.heading), a = this.wave(p.x - s * l * .4, p.z - c * l * .4), b = this.wave(p.x + s * l * .4, p.z + c * l * .4), e = this.wave(p.x + c * w * .5, p.z - s * w * .5), f = this.wave(p.x - c * w * .5, p.z + s * w * .5), k = t + v.phase; o.position.set(p.x + Math.sin(k * .5) * .03, v.lvl + (a + b + e + f) / 4 + Math.sin(k * 1.3) * .008, p.z + Math.cos(k * .43) * .03); o.rotation.set((a - b) / (l * .8) * .8 + Math.sin(k * .9) * .006, v.heading + Math.sin(k * .37) * .012, (e - f) / w * .7 + Math.sin(k * 1.15) * .014); } }
      else this._wake(v, dt, d); this._horn(v);
      if (!v.driver && v.home && !v.temp && !v.rail && !v.asleep && P) { const far = Math.hypot(P.x - p.x, P.z - p.z); if (v.idleT > 60 && far > 170 && Math.hypot(p.x - v.home.x, p.z - v.home.z) > 6) v.berthAt(v.home); }
      if (!v.driver && v.home && v.asleep && v.idleT != null && P && Math.hypot(p.x - v.home.x, p.z - v.home.z) > 6) { v.idleT += dt; if (v.idleT > 240 && Math.hypot(P.x - p.x, P.z - p.z) > 220) v.berthAt(v.home); }
    }
    for (const g of this.stege) { const d = Math.hypot(g.x - cam.x, g.z - cam.z); g.object3d.visible = d < 1100; }
    this._crew(dt); const C = this.cruise; if (C) { C.ship.local(0, 1.2, -9.6, _w); Object.assign(this.rikeItem, { x: _w.x, z: _w.z, y: _w.y }); }
  },
  /** Heckwelle und Gischt für fahrende Boote */
  _wake(v, dt, d) {
    const u = Math.hypot(v.vel.x - (v.rail ? 0 : v.cur.x), v.vel.z - (v.rail ? 0 : v.cur.z)), W = this.ctx.water; if (d > 330 || v.lvl == null) return; if (W?.wake && u > .5 && v.wet > .1) { const { l } = v.dims, s = v.uf < -.3 ? -1 : 1, h = v.heading; v.local(0, 0, l * .46 * s, _v); W.wake(_v.x, _v.z, h, (v.uf ?? u)); if (l > 12) { v.local(0, 0, -l * .44 * s, _v); W.wake(_v.x, _v.z, h, (v.uf ?? u) * .8); } }
    if (d < 130 && u > (v.K.plane ? 3 : 2.4) && v.wet > .1 && (v.K.plane || v.dims.l > 12)) this.spray(v, null, dt);
  },
  _horn(v) { const h = !!v.controls.horn; if (h && !v._h) { const a = this.ctx.audio; if (v.dims.l > 12) a.play('schiffshorn', { pos: v.pos, vol: 1 }); else if (v.type === 'tretboot') { a.play('quack', { pos: v.pos, vol: .9, rate: .7 }); this.ctx.bus.emit('boat:quack', { v }); } else if (v.T.motor) a.play('horn', { pos: v.pos, vol: .7, rate: 1.15 }); else a.play('whistle', { pos: v.pos, vol: .5 }); } v._h = h; },
  /** Besatzung und Gäste der MS Katharina, nur in der Nähe */
  _crew(dt) {
    const C = this.cruise; if (!C) return; const s = C.ship, near = s.far < 150; if (near && !C.crew) { const mk = (o, x, y, z, h, a) => { const p = this.ctx.people.make(o); p.object3d.position.set(x, y, z); p.object3d.rotation.y = h; s.object3d.add(p.object3d); p.play?.(a); return p; }; C.crew = [mk({ seed: 55, outfit: 'kapitaen', female: true }, 0, 1.95, -7.95, 0, 'idle'), mk({ seed: 312, outfit: 'tourist' }, -1.2, 3.65, -4.75, PI * 0, 'sit'), mk({ seed: 313, outfit: 'oma', female: true }, -1.9, 3.65, -4.75, 0, 'sit'), mk({ seed: 317, outfit: 'opa' }, 1.5, 3.65, .05, 0, 'sit'), mk({ seed: 321, outfit: 'tourist', female: true }, 2.2, 3.65, 5.6, -PI / 2, 'lean'), mk({ seed: 330, outfit: 'kellner' }, -.6, 1.2, 9.2, PI, 'idle')]; } else if (!near && C.crew && s.far > 190) { for (const p of C.crew) { p.object3d.removeFromParent(); p.dispose?.(); } C.crew = null; }
    if (C.crew && s.far < 95) for (const p of C.crew) p.update?.(dt);
  },
  /** Decks nach der Bewegung der Figur */
  late() { const pl = this.ctx.player; if (!pl?.pos || !this.list) return; for (const v of this.list) if (v.deck) v.deck.tick(pl); },
};

/** Schiffshorn: zwei tiefe, leicht verstimmte Töne */
function horn(ac, out, o = {}) { const t = ac.currentTime + .02, n = o.n ?? 1, g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620; f.Q.value = .8; g.gain.value = 0; f.connect(g).connect(out); const k = o.tief ? .8 : 1, os = [98, 98.7, 147, 196.4].map((q, i) => { const s = ac.createOscillator(), a = ac.createGain(); s.type = 'sawtooth'; s.frequency.value = q * k; a.gain.value = [.3, .3, .22, .08][i]; s.connect(a).connect(f); s.start(t); return s; }); let u = t; for (let i = 0; i < n; i++) { const d = n > 1 ? .8 : 1.9; g.gain.setValueAtTime(0, u); g.gain.linearRampToValueAtTime(.55, u + .12); g.gain.setValueAtTime(.55, u + d); g.gain.linearRampToValueAtTime(0, u + d + .35); u += d + .55; } for (const s of os) s.stop(u + .1); return { stop() { for (const s of os) try { s.stop(); } catch { /* schon aus */ } } }; }

/** Typen anmelden, Stege bauen, Boote verteilen */
export default function register(ctx, vehicles) {
  Betrieb.setup(ctx, vehicles);
  for (const [type, T] of Object.entries(TYPES)) { const C = type === 'fahrgastschiff' || type === 'frachtschiff' ? Schiff : type === 'floss' ? Floss : Boot, def = { kind: 'boat', name: { de: T.name }, dims: T.dims, seat: T.seat, mass: T.mass, colors: T.colors, tough: T.dims.l > 12, sound: T.motor, phys: { boost: 1 }, bounce: T.dims.l > 12 ? .1 : .35, inertia: [1.15, 1.1, 1.2], upright: 1, traffic: false, water: true }; def.create = (c, o = {}) => new C(c, type, def, o); def.make = def.create; def.class = C; def.model = (c, o = {}) => build(type, o.color ?? undefined).object3d; /* Schaufenster */ vehicles.register(type, def); }
  ctx.bus.once('ready', () => { try { Betrieb.populate(); } catch (e) { console.error('[boote]', e); } });
  return Betrieb;
}
export { TYPES, Betrieb };

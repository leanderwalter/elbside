// Szene „wasser“: Ronnys in Booten (Flitzer) und Krause im größten Boot (Krause). Beide sind Jaeger aus ronny.js, fahren aber frei auf dem Fluss statt auf einem Weg: Sie suchen sich ihren Platz neben Jetski und Schwan, also genau dort, wo der Schwan sie treffen kann.
import * as THREE from 'three';
import { Jaeger } from './ronny.js';
import { LEUTE } from './werk.js';
import { sign } from '../../vehicles/boats-modelle.js';
import { wasserKnall } from './wasser-schlepp.js';
const { sin, cos, atan2, hypot, min, max, abs, random, PI, exp } = Math, wk = (a) => atan2(sin(a), cos(a)), klemm = (v, a, b) => v < a ? a : v > b ? b : v, rr = (a, b) => a + random() * (b - a);
const V = new THREE.Vector3(), P = new THREE.Vector3(), Q = {};

/** o: { x, z, h, type, seite (−1 links, 1 rechts), art: 'schuetze' | 'haken' | 'koeder' (treibt nur), leben, panzer, crew } */
export class Flitzer extends Jaeger {
  constructor(K, R, o) {
    const ort = { x: o.x, z: o.z, heading: o.h }; super(K, { type: 'motorboot', panzer: 2.4, rempler: .5, wasser: true, ...o, s: 0, d: 0, weg: { len: 0, at: () => ort } }); this.R = R; this.art = o.art ?? 'schuetze'; this.seite = o.seite ?? 1; this.h = o.h; this.u = o.u ?? 0; this.gier = 0; this.sperre = 0; this.zt = rr(0, 1.5); this.lauer = o.u == null; this.px = this.pz = 0; this.wo = {}; this.mann = []; this.seil = null; this.nahT = 0; this.alter = 0; if (!this.v) return; const v = this.v; v.lvl = v.level = R.pegel; v.enterable = false; v.pos.y = R.pegel; R.boote.add(this); this.besetze();
  }
  besetze() {
    const { K, v } = this, t = () => v.vel, um = { auf: v, faellt: 'fliegt', traeger: t, eigen: v }; if (v.type === 'tretboot') { for (const x of [-.36, .36]) this.mann.push(K.ronny({ ...um, lokal: P.set(x, .02, .42).clone(), waffe: null, anim: 'sit', aktiv: false, leben: 1 })); return; }
    this.mann.push(K.ronny({ ...um, lokal: P.set(-.42, .17, .46).clone(), waffe: null, anim: 'drive', aktiv: false, leben: 3 })); this.mann.push(K.ronny({ ...um, lokal: P.set(.3, .17, 1.5).clone(), waffe: 'knarre', leben: 2, weit: 62, takt: 2.7, salve: 2, genau: .42, schaden: 5 }));
  }
  /** gewünschter Ort und Tempo → this.wo */
  soll(dt) {
    const { R, wo, seite: s } = this, F = R.rahmen; let l, q; this.zt += dt; if (this.art === 'haken') { l = -8.6; q = s * 5.4; } else { const t = this.zt % 7.4; if (t < 4.4) { l = -6.2; q = s * 6; } else { l = 4; q = s * 15; } } if (F.v < 5) { const a = this.zt * .7 + s; l = cos(a) * 12; q = sin(a) * 12; }
    wo.x = F.x + F.fx * l + F.rx * q; wo.z = F.z + F.fz * l + F.rz * q; wo.vx = F.vx; wo.vz = F.vz; if (F.v < 5) { const a = this.zt * .7 + s; wo.vx += (-sin(a) * F.fx + cos(a) * F.rx) * 8; wo.vz += (-sin(a) * F.fz + cos(a) * F.rz) * 8; } return wo;
  }
  update(dt) {
    const { v, R, K } = this; if (!v || this.fort || !(dt > 0)) return; this.alter += dt; if (this.tot) { super.update(dt); if (this.nach > 3.2 && !this.fort) { v.kinematic = true; v.pos.y -= dt * .55; v.pitch = klemm((v.pitch ?? 0) + dt * .22, -1, .9); v.roll = v.roll * (1 - dt); v.wet = 0; v.uf = 0; if (random() < dt * 14) K.ctx.vehicles.fx?.bubbles(v.pos.x, R.pegel + .04, v.pos.z, 1.6); } return; }
    if (this.frei > 0) { this.frei -= dt; this.h = v.heading; if (this.frei > 0) return; this.u = max(3, min(28, hypot(v.vel.x, v.vel.z))); v.kinematic = true; v.knocked = 0; }
    this.sperre -= dt; const F = R.rahmen, d = hypot(v.pos.x - F.x, v.pos.z - F.z), f0 = this.mann[0]; if (this.lauer && (d < (this.o.wach ?? 125) || this.leben < this.o.leben)) this.lauer = false; if (f0?.tot && !this.boss && this.art !== 'koeder' && !this.fahrt) { this.fahrt = .9; } if (this.fahrt > 0 && (this.fahrt -= dt) <= 0) return this.knall();
    if (this.art === 'koeder' || this.lauer) { this.u += (.9 - this.u) * min(1, dt); this.gier += (sin(this.alter * .5) * .12 - this.gier) * dt; } else {
      const w = this.soll(dt), ex = w.x - v.pos.x, ez = w.z - v.pos.z, l = hypot(ex, ez) || 1, g = min(l * .95, d > 60 ? 16 : 11) / l; let wx = w.vx + ex * g, wz = w.vz + ez * g; for (const b of R.boote) if (b !== this && !b.fort) { const bx = v.pos.x - b.pos.x, bz = v.pos.z - b.pos.z, e = hypot(bx, bz) || 1, r = b.boss || this.boss ? 9 : 6.5; if (e < r) { wx += bx / e * (r - e) * 3; wz += bz / e * (r - e) * 3; } }
      R.meide(v.pos, this, wx, wz, Q); wx = Q.x; wz = Q.z; const sp = min(hypot(wx, wz), this.o.tempo ?? 34), dh = wk(atan2(-wx, -wz) - this.h), soll = klemm(dh * 3, -1.9, 1.9) * min(1, .35 + this.u / 12); this.gier += (soll - this.gier) * min(1, dt * 7); const lang = max(3, cos(dh) * sp); this.u += klemm(lang - this.u, -17 * dt, 14 * dt);
    }
    this.h = wk(this.h + this.gier * dt); const k = exp(-2.6 * dt); this.px *= k; this.pz *= k; v.pos.x += (-sin(this.h) * this.u + this.px) * dt; v.pos.z += (-cos(this.h) * this.u + this.pz) * dt; v.heading = this.h; this.lage(dt); this.schwan(); if (this.art === 'haken') this.#haken(dt);
  }
  /** Schwimmlage: Wellen, Gleiten, Kurvenlage. Das Bild zieht sofort nach, damit die Leute an Bord nicht hinterherhinken */
  lage(dt) {
    const { v, R, K } = this, B = K.ctx.boats, s = sin(this.h), c = cos(this.h), l = v.dims.l * .42, a = B.wave(v.pos.x - s * l, v.pos.z - c * l), b = B.wave(v.pos.x + s * l, v.pos.z + c * l), pl = klemm((this.u - 4) / 8, 0, 1); this.beule = (this.beule ?? 0) * exp(-3 * dt); v.pos.y += (R.pegel + (a + b) / 2 + pl * .1 + abs(sin(this.alter * 5.1)) * .07 * pl - v.pos.y) * min(1, dt * 11); v.pitch = klemm((a - b) / (2 * l), -.35, .35) + .035 + pl * .045 + sin(this.alter * 5.1) * .018 * pl; v.roll = klemm(this.gier * .26, -.5, .5) + this.beule * sin(this.alter * 9);
    v.lvl = v.level = R.pegel; v.uf = this.u; v.wet = v.aft = 1; v.gleitet = pl; v.thr = .8; v.steerS = klemm(-this.gier, -1, 1); if (v.controls) v.controls.throttle = .8; const o = v.object3d; o.position.copy(v.pos); o.rotation.set(v.pitch, v.heading, v.roll); o.updateMatrixWorld(true);
  }
  /** Trifft mich der Schwan? */
  schwan() {
    const { v, R, K } = this, S = R.schlepp, c = cos(this.h), s = sin(this.h), dx = S.p.x - v.pos.x, dz = S.p.z - v.pos.z, x = dx * c - dz * s, z = dx * s + dz * c, a = v.dims.w / 2 + .75, b = v.dims.l / 2 + .95; if (abs(x) > a || abs(z) > b || S.p.y > v.pos.y + v.dims.h + 1.2) return; const quer = a - abs(x) < b - abs(z), nx0 = quer ? (x < 0 ? -1 : 1) : 0, nz0 = quer ? 0 : (z < 0 ? -1 : 1), nx = nx0 * c + nz0 * s, nz = -nx0 * s + nz0 * c, vx = -s * this.u + this.px, vz = -c * this.u + this.pz, rel = hypot(S.v.x - vx, S.v.z - vz), ein = -((S.v.x - vx) * nx + (S.v.z - vz) * nz);
    const pen = quer ? a - abs(x) : b - abs(z); S.p.x += nx * pen; S.p.z += nz * pen; S.stoss(nx, nz, vx, vz, .55); if (this.sperre > 0 || rel < 3.2 || ein < 1.2 && rel < 7) return; this.sperre = this.boss ? 1.5 : .5; const w = klemm(rel, 6, 20); this.px -= nx * w * .7; this.pz -= nz * w * .7; this.beule = .35; S.dreh = rr(5, 9) * (random() < .5 ? -1 : 1); S.v.y += 3; this.wurf = { x: -nx, z: -nz, w }; void K; R.gong(this, S.p, rel); this.getroffen(rel);
  }
  getroffen(rel) { this.schade(rel > 6 || this.art === 'koeder' ? 130 : 45); if (!this.tot) this.R.fastWeg?.(this); }
  /** Fass oder Rakete geht daneben hoch */
  sprengt(p) { this.wurf ??= { x: (this.pos.x - p.x) / 5, z: (this.pos.z - p.z) / 5, w: 9 }; this.R.kette?.(this); this.schade(130); }
  schade(n) { super.schade(n); }
  knall() {
    if (this.tot || !this.v) return; const { v, K, R } = this, w = this.wurf ?? { x: rr(-.5, .5), z: rr(-.5, .5), w: 6 }, vx = -sin(this.h) * this.u, vz = -cos(this.h) * this.u; super.knall(); this.loesen(); wasserKnall(K, v.pos, .9, true); v.vel.set(vx * .55 + w.x * w.w * .75, min(9.5, 5 + w.w * .24), vz * .55 + w.z * w.w * .75); v.w.set(rr(-3, 3), rr(-4, 4), rr(-3, 3)); v.w.addScaledVector(V.set(w.z, 0, -w.x), 5.5); for (const r of this.mann) if (!r.tot) { r.faelle(w.x * 2, w.z * 2); r.vel.y += rr(1.5, 4); } R.gefallen(this);
  }
  // --- Haken: will den Schwan klauen ---
  #haken(dt) {
    const { R, K, v } = this, S = R.schlepp, d = hypot(S.p.x - v.pos.x, S.p.z - v.pos.z); if (this.seil) { const a = v.local(0, 1, -.4, V), b = P.copy(S.p); b.y += 1.1; this.seil.setze(a, b, .15); if (abs(S.quer) > 8.5 || d > 15) { this.loesen(); this.nahT = -3.5; R.los(this); } return; } this.nahT = d < 9.5 && this.alter > 1 ? this.nahT + dt : min(0, this.nahT + dt); if (this.nahT > 1.7 && !K.ruht && !R.haelt) { this.seil = K.fx.seil(.03); K.ctx.audio?.play?.('chain', { pos: v.pos, vol: .8 }); R.haelt = this; R.gehakt(this); }
  }
  loesen() { this.seil?.weg(); this.seil = null; if (this.R.haelt === this) this.R.haelt = null; }
  weg() { if (this.fort) return; this.loesen(); this.R.boote.delete(this); for (const r of this.mann) if (!r.fort && !r.flug) r.weg(); super.weg(); }
}

/** Krause: Motorboot in XXL, obendrauf ein Vorführwagen. Drei Schwanentreffer: erst fliegt das Schild, dann der Wagen, dann Krause */
export class Krause extends Flitzer {
  constructor(K, R, o) { super(K, R, { leben: 100, panzer: 7.5, rempler: .25, farbe: '#b8342c', tempo: 36, ...o, art: 'boss' }); }
  get boss() { return true; }
  besetze() {
    const { K, v } = this, k = this.k = 1.72; v.object3d.scale.setScalar(k); v.dims = { l: 5.8 * k, w: 2.25 * k, h: 2.6 }; v.rad = hypot(v.dims.l, v.dims.w) / 2; const b = this.bau = new THREE.Group(); b.name = 'krause-aufbau'; v.object3d.add(b); b.scale.setScalar(1 / k); this.auto = K.ctx.vehicles.model('limousine', { color: '#e0b32e' }); if (this.auto) { this.auto.position.set(0, 1.5, .5); b.add(this.auto); }
    this.tafel = sign([['KRAUSE', 104], ['Fast wie neu.', 54]], 3.6, 1.35); this.tafel.position.set(0, 3.75, 2.1); this.tafel.rotation.y = PI; b.add(this.tafel); this.tafel2 = this.tafel.clone(); this.tafel2.rotation.set(0, 0, 0); this.tafel2.position.z = 2.3; b.add(this.tafel2);
    const um = { auf: { object3d: b }, faellt: 'fliegt', traeger: () => v.vel, eigen: v }; this.mann.push(K.ronny({ ...um, lokal: P.set(0, 1.32, -2.5).clone(), waffe: 'rakete', aktiv: false, anim: 'point', leben: 99, name: 'Krause', look: { ...LEUTE.krause, aussehen: null }, bruch: () => { this.schade(2.5); return false; } })); this.phase = 'komm'; this.pt = 0; this.treffer = 0; this.salve = 0;
  }
  soll(dt) {
    const { R, wo } = this, F = R.rahmen; this.pt += dt; this.zt += dt; let l, q; const naechste = (p) => { this.phase = p; this.pt = 0; };
    if (this.phase === 'komm') { l = 6; q = this.seite * 13; if (this.pt > 2) naechste('salve'); } else if (this.phase === 'salve') { l = 15; q = this.seite * 9; if (this.pt > .8 && (this.salve -= dt) <= 0) { this.salve = this.treffer > 1 ? .5 : .72; R.krauseSchiesst(this); } if (this.pt > 4.2) { naechste('ramm'); this.seite = abs(this.quer()) > 2 ? Math.sign(this.quer()) : this.seite; R.krauseKommt(this); } }
    else if (this.phase === 'ramm') { const t = this.pt; l = -4.5; q = this.seite * (t < 1.4 ? 10 : 7 - 1.4 * sin((t - 1.4) * 2.2)); if (t > 6.5) { naechste('salve'); this.seite *= -1; } } else { l = 24; q = this.seite * 16; if (this.pt > 2.6) naechste('salve'); }
    if (F.v < 5) { const a = this.zt * .6; l = cos(a) * 14; q = sin(a) * 14; wo.vx = F.vx + (-sin(a) * F.fx + cos(a) * F.rx) * 8; wo.vz = F.vz + (-sin(a) * F.fz + cos(a) * F.rz) * 8; } else { wo.vx = F.vx; wo.vz = F.vz; } wo.x = F.x + F.fx * l + F.rx * q; wo.z = F.z + F.fz * l + F.rz * q; return wo;
  }
  quer() { const F = this.R.rahmen; return (this.pos.x - F.x) * F.rx + (this.pos.z - F.z) * F.rz; }
  getroffen(rel) { const n = this.o.treffer ?? 3; this.treffer++; this.schade(rel > 5 ? 100 / n + .5 : 50 / n); if (this.tot) return; this.phase = 'weg'; this.pt = 0; this.u = max(8, this.u * .7); this.#verliert(); this.R.krauseGetroffen(this); }
  sprengt(p) { if (this.sperre > 0) return; this.sperre = .8; void p; this.schade(9); }
  schade(n) { super.schade(n); if (!this.tot && this.leben < 40 && !this.wagenLos) this.#wagen(); else if (!this.tot && this.leben < 70 && !this.schildLos) this.#schild(); }
  #verliert() { if (!this.schildLos) this.#schild(); else if (!this.wagenLos) this.#wagen(); }
  #ab(o, vx, vy, vz) { const { K } = this; o.updateWorldMatrix(true, false); K.wurzel.attach(o); this.R.teile.push({ o, v: new THREE.Vector3(this.v.vel.x * .7 + vx, vy, this.v.vel.z * .7 + vz), w: new THREE.Vector3(rr(-4, 4), rr(-3, 3), rr(-4, 4)), t: 0 }); }
  #schild() { this.schildLos = true; const w = this.wurf ?? { x: 0, z: 0 }; this.#ab(this.tafel, w.x * 7, 9, w.z * 7); this.tafel2.removeFromParent(); }
  #wagen() { this.wagenLos = true; if (!this.auto) return; const w = this.wurf ?? { x: 0, z: 1 }; this.#ab(this.auto, w.x * 6, 7.5, w.z * 6); this.R.teile.at(-1).gross = true; this.R.wagenWeg(this); }
  knall() { if (this.tot) return; if (!this.schildLos) this.#schild(); if (!this.wagenLos) this.#wagen(); super.knall(); }
}

// Gegner in den Coups: Ronnys (Schützen zu Fuß, auf dem Zugdach, auf Fahrzeugen) und Jaeger (Fahrzeuge mit Gummiband auf einem Weg). Erzeugt werden sie über K.ronny(…) und K.jaeger(…) (werk.js).
import * as THREE from 'three';
const { sin, cos, atan2, hypot, min, max, abs, random, PI, exp } = Math, wk = (a) => atan2(sin(a), cos(a)), klemm = (v, a, b) => v < a ? a : v > b ? b : v, rr = (a, b) => a + random() * (b - a);
const V = new THREE.Vector3(), W = new THREE.Vector3(), Z = new THREE.Vector3(), D = new THREE.Vector3(), MU = new THREE.Vector3();
/** Alle Neffen heißen Ronny und tragen denselben Trainingsanzug */
export const LOOK = [{ seed: 501, hat: 'cap', beard: false }, { seed: 512, hat: false, hair: 'stoppel', beard: 'stoppel', glasses: 'pilot' }, { seed: 523, hat: 'muetze', beard: 'schnauz' }, { seed: 534, hat: 'cap', fat: .55, beard: false }, { seed: 545, hat: false, hair: 'tolle', beard: 'spitz' }];
export const ANZUG = { top: { k: 'zip', c: '#6b36a3', zip: '#f3ead6', collar3: '#f3ead6', hem: .86 }, legs: { k: 'pants', c: '#5a2d8a' }, feet: { k: 'sneaker', c: '#f1efe8' } };
let gG = null, gM = null; const knarre = () => { if (!gG) { gG = new THREE.BoxGeometry(.035, .11, .2).translate(0, .06, -.07); gM = new THREE.MeshStandardMaterial({ color: '#1d1f21', metalness: .6, roughness: .4 }); } const m = new THREE.Mesh(gG, gM); m.name = 'knarre'; return m; };

/**
 * Ein Schütze. Wo er steht, sagt wo(): { x, y, z, h? } in der Welt (je Bild, für Fahrzeuge) ODER auf = { object3d } + lokal (Vector3, wird mitbewegt: Zugwagen, Ladefläche).
 * o: { wo | auf, lokal, h, leben = 2 Treffer, waffe: 'knarre'|'rakete'|null, weit = 55, takt = 2.2 s, salve = 2, genau = .5 (0..1), schaden = 7, aktiv = true, anim, name, look, faellt: 'liegt'|'fliegt' }
 * .an (schießt gerade)  .tot  .gehe(Vector3 lokal, m/s) -> true, wenn da  .faelle(dx, dz)  .weg()
 * bei(ronny): umgefallen
 */
export class Ronny {
  constructor(K, o) {
    this.K = K; this.o = { leben: 2, waffe: 'knarre', weit: 55, takt: 2.2, salve: 2, genau: .5, schaden: 7, aktiv: true, faellt: 'liegt', ...o }; const { ctx } = K, l = o.look ?? LOOK[K.ronnyNr++ % LOOK.length]; this.name = o.name ?? 'Ronny'; this.leben = this.o.leben; this.aktiv = this.o.aktiv; this.tot = false; this.t = rr(.4, 1) * this.o.takt; this.n = 0; this.ziele = 0; this.sicht = false; this.sT = random() * .3;
    this.person = ctx.people.make({ outfit: 'sport', color: '#7a3fb0', female: false, age: 27, winter: false, height: 1.8, aussehen: ANZUG, ...l }); this.o3 = this.person.object3d; this.o3.name = 'ronny'; K.wurzel.add(this.o3); if (this.o.waffe) this.person.hold(knarre(), 'right'); this.anim = o.anim ?? (this.o.waffe ? 'point' : 'idle'); this.person.play(this.anim);
    this.pos = new THREE.Vector3(); this.lokal = o.lokal?.clone?.() ?? null; this.h = o.h ?? 0; this.wp = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.gast = { gast: this, pos: this.pos, groesse: (this.person.height ?? 1.78), p: this.person }; ctx.waffe?.gaeste?.add(this.gast); this.setze();
  }
  treffbar() { return !this.tot; }
  setze() { const { o } = this; if (o.auf) { V.copy(this.lokal); o.auf.object3d.updateWorldMatrix(true, false); this.pos.copy(V.applyMatrix4(o.auf.object3d.matrixWorld)); } else { const q = o.wo(); this.pos.set(q.x, q.y ?? this.K.boden(q.x, q.z), q.z); if (q.h != null) this.hq = q.h; } this.o3.position.copy(this.pos); }
  /** Mündung in der Welt */
  mund(z = this.K.koerper()) { D.set(z.x - this.pos.x, 0, z.z - this.pos.z).normalize(); return MU.set(this.pos.x + D.x * .62 - D.z * -.12, this.pos.y + 1.36, this.pos.z + D.z * .62 + D.x * -.12); }
  /** ein Treffer; true = umgefallen */
  getroffen(d, wo) { if (this.tot) return false; this.leben--; this.K.lauf.treffer++; if (this.o.bruch?.(this, wo) === false) return false; if (this.leben > 0) { this.person.play('hit', { once: true }); this.t = max(this.t, .9); this.n = 0; return false; } this.K.lauf.ronnys++; this.faelle(d?.x ?? 0, d?.z ?? 0); return true; }
  faelle(dx = 0, dz = 0) {
    if (this.tot) return; this.tot = true; this.an = false; this.K.ctx.waffe?.gaeste?.delete(this.gast); this.person.hold(null, 'right'); this.K.ctx.audio?.play?.('gasp', { pos: this.pos, vol: .6 }); this.fT = 0;
    if (this.o.faellt === 'fliegt') { const t = this.o.traeger?.() ?? { x: 0, z: 0 }, s = random() < .5 ? -1 : 1, l = hypot(t.x, t.z) || 1; this.vel.set(t.x * .8 + (dx * 2.5 || 0) + -t.z / l * s * 5, 4.2, t.z * .8 + (dz * 2.5 || 0) + t.x / l * s * 5); this.person.play('fall'); this.flug = true; } else this.person.play('dead'); this.o.bei?.(this);
  }
  /** läuft in Trägermaßen zu p; true, sobald er da ist */
  gehe(p, v, dt) { const q = this.lokal, dx = p.x - q.x, dz = p.z - q.z, d = hypot(dx, dz), s = min(d, v * dt); if (d < .05) { this.person.setSpeed(0); return true; } q.x += dx / d * s; q.z += dz / d * s; this.laeuft = atan2(-dx, -dz); this.person.setSpeed(v); return false; }
  update(dt) {
    const { K, o, person: P } = this, { ctx } = K;
    if (this.tot) { this.fT += dt; if (this.flug) { this.vel.y -= 9.8 * dt; this.pos.addScaledVector(this.vel, dt); this.o3.position.copy(this.pos); this.o3.rotation.x += dt * 4; this.o3.rotation.z += dt * 2.6; const wl = ctx.world.waterLevel(this.pos.x, this.pos.z), b = max(ctx.world.height(this.pos.x, this.pos.z), wl ?? -99); if (this.pos.y < b) { this.flug = false; if (wl != null && wl >= b) { ctx.vehicles.fx?.splash(this.pos.x, b, this.pos.z, 2); ctx.audio?.play?.('splash', { pos: this.pos, vol: .8 }); } else for (let i = 0; i < 7; i++) ctx.vehicles.fx?.dust(this.pos.x, b + .3, this.pos.z, 0, 0, 1.4, i % 2 ? '#7f8a4e' : '#b9a585'); this.o3.visible = false; } } else if (!o.auf) { /* liegt */ } else this.setze(); P.update(dt); if (this.fT > 7) this.weg(); return; }
    this.setze(); const z = K.koerper(), dx = z.x - this.pos.x, dz = z.z - this.pos.z, d = hypot(dx, dz), zu = atan2(-dx, -dz), basis = o.auf ? (() => { const e = o.auf.object3d.matrixWorld.elements; return atan2(e[8], e[10]); })() : 0, soll = this.laeuft != null ? wk(this.laeuft + basis) : this.hq != null && !this.aktiv ? this.hq : zu; this.h = wk(this.h + wk(soll - this.h) * (1 - exp(-10 * dt))); this.o3.rotation.set(0, this.h, 0); this.laeuft = null;
    if (P.ctl) { P.ctl.aimYaw = klemm(wk(zu - this.h), -1.2, 1.2); P.ctl.aimPitch = klemm(atan2(z.y + 1.1 - this.pos.y - 1.4, d || 1), -1, 1); }
    if ((this.sT -= dt) <= 0) { this.sT = .25 + random() * .1; this.sicht = this.aktiv && d < o.weit && !!o.waffe && K.sicht(this.mund(z), Z.set(z.x, z.y + 1.05, z.z), o.eigen); } const bereit = this.aktiv && this.sicht && !K.ruht; this.an = bereit;
    if (!bereit) { this.t = max(this.t, .5); this.n = 0; P.update(dt); return; } this.t -= dt * K.eile;
    if (this.t < .45 && !this.gewarnt) { this.gewarnt = true; o.warnt?.(this); } if (this.t <= 0) { if (o.waffe === 'rakete') { this.rakete(); this.t = o.takt * rr(.85, 1.3); this.gewarnt = false; } else { this.schuss(z, d); if (++this.n >= o.salve) { this.n = 0; this.t = o.takt * rr(.8, 1.35); this.gewarnt = false; } else this.t = .16; } } P.update(dt);
  }
  schuss(z, d) { const { K, o } = this, v = hypot(z.vx ?? 0, z.vz ?? 0), p = klemm(o.genau * (1.15 - d / o.weit * .7) * (1 - min(.45, v * .012)), .04, .95) * K.milde, trifft = random() < p, a = this.mund(z).clone(), b = new THREE.Vector3(z.x, z.y + 1.05, z.z); if (!trifft) b.x += rr(.7, 2) * (random() < .5 ? -1 : 1), b.y += rr(-.4, 1.2), b.z += rr(-1.5, 1.5); D.subVectors(b, a); if (!trifft) b.addScaledVector(D, .4); K.fx.spur(a, b); K.ctx.audio?.play?.('schuss', { pos: a, vol: .75 }); if (trifft) K.treffer(o.schaden, this.pos); else if (random() < .5) K.ctx.audio?.play?.('swoosh', { pos: b, vol: .3, rate: 1.8 }); }
  rakete(opt = {}) { const { K, o } = this, a = this.mund().clone(); a.y += .3; return K.fx.rakete({ von: a, ziel: () => { const q = K.koerper(); return { x: q.x, y: q.y + 1, z: q.z }; }, streu: .16, wende: .75, v: 38, r: 3.4, ...o.rakete, ...opt, bei: (t, p) => { if (t) K.treffer(o.schaden * 2.2, p); opt.bei?.(t, p); } }); }
  weg() { if (this.fort) return; this.fort = true; this.tot = true; this.K.ctx.waffe?.gaeste?.delete(this.gast); this.K.leute.delete(this); this.o3.removeFromParent(); this.person.dispose?.(); }
}

/**
 * Fahrzeug, das auf einem Weg (story-jagd.js Weg: at(s), nah(x,z,ab,bis), len) neben, hinter oder vor dem Spieler herfährt. Geführt (kinematisch), hängt also nirgends fest; Rempler schieben ihn, Schüsse und Rempler kosten Leben, bei 0 fliegt er in die Luft.
 * o: { type, weg, s, d (quer, + = rechts), tempo m/s (höchstens), soll: () => { s: Vorsprung in m (− = dahinter), d: quer }, ziel: () => s des Spielers auf dem Weg, leben = 100, farbe, wasser (Boote), panzer = 1 (Schaden je Treffer: 17 / panzer), rempler = 1, bei(jaeger) }
 * .v (Fahrzeug)  .s .d .u (Tempo)  .leben  .tot  .schade(n)  .knall()  .weg()
 */
export class Jaeger {
  constructor(K, o) {
    this.K = K; this.o = { d: 0, tempo: 34, leben: 100, panzer: 1, rempler: 1, breite: 2.4, ...o }; const { ctx } = K, q = o.weg.at(o.s); this.s = o.s; this.d = this.o.d; this.u = o.u ?? 12; this.leben = this.o.leben; this.tot = false; this.dv = 0; this.dh = 0; this.frei = 0; const e = this.#ort(this.s, this.d);
    this.v = ctx.vehicles.spawn(o.type, e.x, e.z, e.h, { temp: true, driver: 'npc', color: o.farbe }); if (!this.v) { this.tot = this.fort = true; return; } const v = this.v; v.kinematic = true; v.canSleep = false; v.coup = this; this.los = [ctx.bus.on('waffe:treffer', (x) => { if (x.v === v) { K.lauf.treffer++; this.schade(17 / this.o.panzer); } }), ctx.bus.on('vehicle:crash', (x) => { const p = ctx.player.vehicle; if (this.tot || !p || !(x.v === v && x.other === p || x.v === p && x.other === v)) return; this.schade(min(30, x.force * 4.5) * this.o.rempler); this.dv += (this.d - (this.pd ?? this.d) > 0 ? 1 : -1) * min(5, x.force * 1.2); }), ctx.bus.on('vehicle:knocked', (x) => { if (x.v === v && !this.tot) this.frei = .5; })];
  }
  #ort(s, d) { const q = this.o.weg.at(s), a = this.o.weg.at(min(this.o.weg.len, s + 5)), h = s + 5 < this.o.weg.len ? atan2(-(a.x - q.x), -(a.z - q.z)) : q.heading; return { x: q.x + cos(h) * d, z: q.z - sin(h) * d, h }; }
  get pos() { return this.v.pos; }
  schade(n) { if (this.tot) return; this.leben -= n; if (this.leben < 45 && !this.raucht) this.raucht = true; if (this.leben <= 0) this.knall(); }
  knall() { if (this.tot || !this.v) return; this.tot = true; const { v, K } = this; K.lauf.wagen++; K.ctx.waffe?.anzeige?.treffer({ art: 'gegner', gast: { tot: true } }); K.fx.knall(v.pos, 1); v.kinematic = false; v.driver = null; v.knocked = 9; const c = -sin(v.heading) * this.u, e = -cos(v.heading) * this.u; v.vel?.set(c * .7, this.o.wasser ? 4 : 7.5, e * .7); v.w?.set?.(rr(-4, 4), rr(-3, 3), rr(-4, 4)); this.nach = 0; this.o.bei?.(this); }
  update(dt) {
    const { v, o, K } = this; if (!v || this.fort || !(dt > 0)) return; const fx = K.ctx.vehicles.fx;
    if (this.tot) { this.nach += dt; if (this.nach < 6 && (this.rT = (this.rT ?? 0) - dt) <= 0) { this.rT = .07; fx?.puff({ x: v.pos.x + rr(-.5, .5), y: v.pos.y + .8, z: v.pos.z + rr(-.5, .5), vy: rr(1.5, 3), life: rr(.8, 1.8), s0: .5, s1: 2.6, color: '#2b2826', a: .5 }); fx?.puff({ x: v.pos.x, y: v.pos.y + .7, z: v.pos.z, vy: 2.4, life: .4, s0: .7, s1: .2, color: '#ff8a2a', a: .8, add: true }); } if (this.nach > 9 || this.nach > 3 && K.s.weit(v.pos) > 180) this.weg(); return; }
    if (this.raucht && (this.rT = (this.rT ?? 0) - dt) <= 0) { this.rT = .09; fx?.smoke(v.pos.x, v.pos.y + .9, v.pos.z, v.vel?.x, v.vel?.z, 1, '#4b4744'); }
    if (this.frei > 0) { this.frei -= dt; if (this.frei > 0) return; const s = o.weg.nah(v.pos.x, v.pos.z, max(0, this.s - 25), this.s + 60), q = o.weg.at(s); this.s = s; this.d = klemm((v.pos.x - q.x) * cos(q.heading) - (v.pos.z - q.z) * sin(q.heading), -5, 5); this.u = max(4, hypot(v.vel.x, v.vel.z)); v.kinematic = true; v.knocked = 0; }
    const ps = o.ziel?.() ?? this.s, w = o.soll?.() ?? { s: 0, d: this.d }, fehl = ps + w.s - this.s, vp = hypot(K.koerper().vx ?? 0, K.koerper().vz ?? 0), wunsch = klemm(vp + klemm(fehl * .55, -14, 13), 0, o.tempo); this.u += klemm(wunsch - this.u, -14 * dt, 9 * dt); const alt = this.d; this.dv *= exp(-3 * dt); this.d += klemm((w.d ?? this.d) - this.d, -o.breite * dt, o.breite * dt) + this.dv * dt; this.s = min(o.weg.len, this.s + this.u * dt); this.pd = K.quer(o.weg, this.s);
    const e = this.#ort(this.s, this.d), qh = -atan2((this.d - alt) / dt, max(6, this.u)) * .8; this.dh += (qh - this.dh) * min(1, dt * 6); const h0 = v.heading, y = o.wasser ? (K.ctx.world.waterLevel(e.x, e.z) ?? v.pos.y) : K.ctx.world.ground(e.x, e.z, v.pos.y + .6, 1).y; v.pos.x = e.x; v.pos.z = e.z; v.pos.y += (y + (o.wasser ? K.ctx.boats?.wave?.(e.x, e.z) ?? 0 : 0) - v.pos.y) * min(1, dt * 12); v.heading = wk(e.h + this.dh); if (o.wasser) { v.lvl = v.level = y; v.uf = this.u; v.wet = v.aft = 1; v.gleitet = klemm((this.u - 4) / 8, 0, 1); v.pitch = .03 + v.gleitet * .05 + sin(this.s * .35) * .02 * v.gleitet; v.roll = klemm(-qh * .5, -.4, .4); } /* Boote: Gischt, Bug hoch, Kurvenlage */ if (v.controls) { v.controls.steer = klemm(-wk(v.heading - h0) / dt * .4, -1, 1); v.controls.throttle = wunsch > this.u ? 1 : .2; v.controls.brake = 0; } v.braking = wunsch < this.u - 2; if (this.s >= o.weg.len) o.amEnde?.(this);
  }
  weg() { if (this.fort) return; this.fort = true; this.tot = true; for (const f of this.los ?? []) f?.(); this.K.wagen_.delete(this); this.K.ctx.vehicles.remove(this.v); }
}

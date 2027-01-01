// Umfahren: Wer mit einem Fahrzeug ab AB (rund 25 km/h) in Erwachsene hineinfährt, wirft sie um. Sie fliegen in Stoßrichtung, überschlagen sich, rutschen und bleiben liegen (danach wie bei einem Schuss: peds.js tote).
// Immer nur der Spieler, nie in Geschichte, Mission oder Minispiel; dort und darunter gilt, was vorher galt (peds-verhalten.js umfallen). Wer nicht zu treffen ist (peds.treffbar) oder auf dem Weihnachtsmarkt steht, kommt immer noch weg.
import * as THREE from 'three';
import { clamp, wrap, PI } from './peds-netz.js';
const { sin, cos, hypot, abs, min, max, exp, random, atan2 } = Math, rr = (a, b) => a + random() * (b - a), V = THREE.Vector3, U = new V(), W = new V(), C = new V(), Q = new THREE.Quaternion(), Z = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), HART = 60 / 3.6, GLIEDER = ['armR', 'armL', 'beinR', 'beinL', 'kopf'];
export const AB = 25 / 3.6;
/** der Markt: Dort wird niemand überfahren (Hütten von x = -47 bis 27, z = -19 bis 21) */
const markt = (x, z) => x > -51 && x < 31 && z > -22 && z < 21.5;

export class Umfahren {
  constructor(peds) { this.p = peds; this.zahl = { tot: 0, weg: 0, glied: 0 }; }
  /** freies Spiel? */
  frei() { const { minigames: m, story: s, missionen: i, traffic: t, playing } = this.p.ctx; return playing && !m?.active && !s?.active && !i?.aktiv && !t?.riding; }
  darf(p) { return !(this.p.ctx.weihnachtsmarkt?.an && markt(p.pos.x, p.pos.z)) && this.p.treffbar(p) && !this.p.mitKind(p); }
  /** Sieht er das Auto kommen? Einmal je Anfahrt gewürfelt: bei 25 km/h fast immer, bei 100 kaum noch */
  pennt(p, a) { if (a.v < AB) return false; const t = this.p.zeit; if (t > (p.wachBis ?? 0)) { p.wachBis = t + 2.4; p.wach = random() < clamp(1.02 - (a.v - AB) * .04, .14, .95) || !this.frei() || !this.darf(p); if (!p.wach) p.figur.face?.('staunen', 1.5); } return !p.wach; }
  /** Fahrzeug a (Eintrag aus peds.autos) berührt p; (qx, qz) = zur nahen Seite weg. -> true: erledigt, false: alte Regeln */
  trifft(p, a, qx, qz) {
    if (!a.spieler || a.v < AB || !this.frei()) return false; const dx = p.pos.x - a.x, dz = p.pos.z - a.z, s = abs(dz * a.fx - dx * a.fz);
    if (!this.darf(p)) { const o = max(0, a.w / 2 + p.r - s) + .05; p.pos.x += qx * o; p.pos.z += qz * o; this.p.verhalten.springen(p, qx, qz, 1.7, a); this.zahl.weg++; return true; }
    return this.p.faellt(p, a.fx, a.fz, { a, qx, qz, s: s / (a.w / 2 + p.r) * (qx * -a.fz + qz * a.fx > 0 ? 1 : -1) });
  }
  /** zu spät gesprungen: Wer noch vor der Stoßstange in der Luft ist, wird trotzdem erwischt */
  imSprung(p, autos) { for (const a of autos) { if (!a.spieler || a.v < AB || p.pos.y - a.y > 1.1) continue; const dx = p.pos.x - a.x, dz = p.pos.z - a.z, f = dx * a.fx + dz * a.fz, q = dz * a.fx - dx * a.fz; if (f < 0 || f > a.l / 2 + p.r || abs(q) > a.w / 2 + .1 || !this.darf(p)) continue; const g = q >= 0 ? 1 : -1; if (this.trifft(p, a, -a.fz * g, a.fx * g)) return true; } return false; }

  /** aus peds.faellt: Abflug */
  los(p, { a, qx, qz, s }) {
    const L = p.liegen, X = this.p.ctx, v = a.v0, zwei = v.kind === 'moto' || v.kind === 'bike', k = min(a.v, 32), G = p.groesse / 1.75, drueber = !zwei && k > 11 && random() < .38, vor = drueber ? k * .45 : k * rr(.82, 1.02) + 1.2, hoch = drueber ? 5 + k * .12 : 2.3 + k * rr(.11, .17), dreh = min(13, 4.5 + k * .34) * rr(.8, 1.2);
    p.zustand = 'liegt'; p.schirm = false; p.hz = p.h; this.p.verhalten.ablegen(p); p.figur.setSpeed?.(0); p.spiel('fall', { once: false }); p.figur.face?.('staunen', 3); L.weit = 160 /* m: im Auto ist man schnell 70 m weiter, wer wendet, soll sie noch finden */; L.fx = a.fx; L.fz = a.fz; L.hx = qx; L.hz = qz; E.set(0, p.h, 0);
    L.flug = { x: p.pos.x, y: p.pos.y + .95 * G, z: p.pos.z, vx: a.fx * vor + qx * rr(.3, 2.6), vy: min(hoch, 8.4), vz: a.fz * vor + qz * rr(.3, 2.6), q: new THREE.Quaternion().setFromEuler(E), wx: -a.fz * dreh + rr(-2, 2), wy: rr(-3, 3), wz: a.fx * dreh + rr(-2, 2), art: 0, auf: 0, t: 0, G, h: 0, s: 0 };
    if (v.vel) v.vel.multiplyScalar(zwei ? .86 : (v.mass ?? 1200) > 4000 ? .985 : .945); this.zahl.tot++; const pos = { x: p.pos.x, y: p.pos.y + .9, z: p.pos.z };
    X.audio?.play?.('thud', { pos, vol: 1, rate: .82 }); X.audio?.play?.('hit', { pos, vol: .7, rate: .75 }); this.p.ton('peds-uff', p, .8, p.stimme); X.cam?.shake?.(min(.6, .2 + k * .016)); this.p.staub(p.pos, 6);
    const B = X.blut; if (B?.an) { B.spritz(pos.x, pos.y, pos.z, a.fx, .5, a.fz, 1.1 + min(1.3, k * .06)); B.haube(v, s); B.reifen(v, a.l * .6); const lebt = () => !!p.tot && p.liegen === L; B.lache(() => !L.flug && L.faellt > .6 && { x: p.mx, y: p.pos.y, z: p.mz }, lebt, 1.5);
      if (a.v > HART) { let c = clamp(.35 + (a.v - HART) * .05, 0, .92); const l = GLIEDER.slice(); W.set(L.flug.vx, L.flug.vy, L.flug.vz); while (l.length > 2 && random() < c) { const w = l.splice(random() * l.length | 0, 1)[0]; if (B.ab(p.figur, w, W, lebt)) this.zahl.glied++; c *= .5; } } }
    X.bus.emit('ped:hit', { ped: p, v, speed: a.v, player: true, tot: true }); this.p.alarm(p.pos.x, p.pos.z, 20);
  }
  /** statt verhalten.liegenBleiben, solange er unterwegs ist. art 0 Luft, 1 rutschen, 2 ablegen */
  fliegen(p, dt) {
    const L = p.liegen, F = L.flug, w = this.p.ctx.world, B = this.p.ctx.blut, G = F.G; F.t += dt; F.vy -= 13 * dt; F.x += F.vx * dt; F.y += F.vy * dt; F.z += F.vz * dt;
    const c = w.collideCircle(F.x, F.z, .32, F.y - .4, .8, .2); if (c.hit) { const n = F.vx * c.nx + F.vz * c.nz; F.x = c.x; F.z = c.z; if (n < 0) { F.vx -= 1.3 * n * c.nx; F.vz -= 1.3 * n * c.nz; if (n < -4) { F.wy += rr(-5, 5); this.p.ton('thud', p, .6, .9); B?.fleck({ x: F.x - c.nx * .3, y: F.y, z: F.z - c.nz * .3, nx: c.nx, ny: 0, nz: c.nz, feld: random() * 4 | 0, g: rr(.6, 1) }); B?.spritz(F.x, F.y, F.z, c.nx, .4, c.nz, .7); } } }
    const y = this.grund(F.x, F.z, F.y);
    if (F.art < 2) {
      const l = hypot(F.wx, F.wy, F.wz); if (l > .02) F.q.premultiply(Q.setFromAxisAngle(W.set(F.wx / l, F.wy / l, F.wz / l), l * dt)); U.set(0, 1, 0).applyQuaternion(F.q); const e = (abs(U.y) * .72 + .15) * G;
      if (F.y < y + e) { const hart = F.vy < -2.4 && F.auf < 3; if (hart) { F.auf++; this.p.ton('thud', p, min(.9, .3 - F.vy * .07), rr(.8, 1)); this.p.staub({ x: F.x, y, z: F.z }, 6); if (w.waterDepth(F.x, F.z) > .3) this.p.ctx.player.fx?.splash?.(F.x, y + .5, F.z, 1); else { B?.fleck({ x: F.x, y, z: F.z, feld: random() * 4 | 0, g: rr(.7, 1.2) }); B?.spritz(F.x, y + .2, F.z, F.vx, 3, F.vz, .5); } F.vy *= -.34; F.vx *= .7; F.vz *= .7; F.wx *= .6; F.wy *= .6; F.wz *= .6; F.y = y + e; } else { F.vy = max(0, F.vy); F.y += (y + e - F.y) * min(1, dt * 16); if (!F.art) this.ziel(p, F, U, y); } }
      if (F.art === 1) { // rutscht flach weiter und dreht sich dabei auf den Rücken
        const s = hypot(F.vx, F.vz), br = max(0, 1 - 8 * dt / max(.5, s)); F.vx *= br; F.vz *= br; const k = exp(-7 * dt); F.wx *= k; F.wy *= k; F.wz *= k; E.set(PI / 2, F.h, 0); F.q.slerp(Z.setFromEuler(E), 1 - exp(-8 * dt)); F.s += dt; if (s > 1.2 && (F.weg = (F.weg ?? 0) + s * dt) > .42) { F.weg = 0; C.set(F.vx, 0, F.vz); B?.fleck({ x: F.x, y, z: F.z, feld: 7, g: .42, l: .8, richtung: C, a: .85 }); } if (s < .7 && F.s > .35 && F.q.angleTo(Z) < .35) { F.art = 2; F.s = 0; F.q0 = F.q.clone(); p.spiel('dead', { once: true, speed: 60, fade: .3 }); } } }
    let k = 0; if (F.art === 2) { F.vx = F.vz = 0; F.s = min(1, F.s + dt / .3); k = F.s * F.s * (3 - 2 * F.s); E.set(PI / 2 * (1 - k), F.h, 0); F.q.setFromEuler(E); if (F.s < .5) F.q.copy(F.q0).slerp(Z.setFromEuler(E), F.s * 2); F.y += (y + .15 * G - F.y) * min(1, dt * 14); } // die Bewegung legt sich hin, während die Figur sich aufrichtet: zusammen bleibt sie flach
    const o = p.o3, q = o.quaternion.copy(F.q); C.set(0, .95 + (.13 - .95) * k, .75 * k).multiplyScalar(G).applyQuaternion(q); o.position.set(F.x - C.x, F.y - C.y, F.z - C.z); p.pos.x = p.mx = F.x; p.pos.z = p.mz = F.z; p.pos.y = y; p.figur.setSpeed?.(0); p.figur.update?.(dt);
    if (k >= 1 || F.t > 9) { L.flug = null; p.h = p.hz = F.h; p.pos.x = F.x - sin(F.h) * .75 * G; p.pos.z = F.z - cos(F.h) * .75 * G; p.boden = p.pos.y = this.grund(p.pos.x, p.pos.z, y + .3); p.vx = p.vz = p.vy = p.tiltX = 0; p.luft = false; L.faellt = .5; L.auf = true; L.lauf = 0; if (p.anim !== 'dead') p.spiel('dead', { once: true, speed: 60 }); }
  }
  grund(x, z, y) { const g = this.p.ctx.world.ground(x, z, y + .2, .6); return g.y + (g.kind === 'terrain' ? this.p.belag(x, z) : 0); }
  /** in welche Richtung er liegen wird: Kopf dorthin, wo er schon ist, sonst wo Platz ist */
  ziel(p, F, U, y) { F.art = 1; F.s = 0; const w = this.p.ctx.world, h = hypot(U.x, U.z) > .15 ? atan2(U.x, U.z) : atan2(F.vx, F.vz); F.h = h; for (const a of [0, .5, -.5, 1, -1, 1.6, -1.6]) { const s = sin(h + a) * .85, c = cos(h + a) * .85; if (!w.collideCircle(F.x + s, F.z + c, .2, y, 1, .3).hit && !w.collideCircle(F.x - s, F.z - c, .2, y, 1, .3).hit) { F.h = wrap(h + a); break; } } }
  /** Polizisten zu Fuß stehen nicht in peds.list: eigener, kurzer Vergleich */
  update() {
    const T = this.p.ctx.traffic, l = T?.leute?.l; if (!l?.length) return; const a = this.p.autos.find((q) => q.spieler); if (!a || a.v < AB || !this.frei()) return;
    for (const f of l) { if (!f.polizist || !T.leute.treffbar(f)) continue; const dx = f.x - a.x, dz = f.z - a.z, v = dx * a.fx + dz * a.fz, q = dz * a.fx - dx * a.fz; if (v < 0 || v > a.l / 2 + .4 || abs(q) > a.w / 2 + .3 || abs(f.y - a.y) > 1.5 || !T.leute.faellt(f, a.fx, a.fz)) continue; f.fx = a.fx * min(a.v, 16) * .9; f.fz = a.fz * min(a.v, 16) * .9; const B = this.p.ctx.blut, X = this.p.ctx; B?.spritz(f.x, f.y + .9, f.z, a.fx, .5, a.fz, 1.8); B?.haube(a.v0, 0); B?.reifen(a.v0, a.l * .6); B?.lache(() => f.liegt > 1.2 && { x: f.x + sin(f.h) * .75, y: f.y, z: f.z + cos(f.h) * .75 }, () => !f.tot); X.audio?.play?.('thud', { pos: f.pos, vol: 1, rate: .82 }); X.cam?.shake?.(.4); a.v0.vel?.multiplyScalar(.94); T.police?.umgefallen(f); }
  }
}

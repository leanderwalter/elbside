// Dinge, Leute und Fahrzeuge in der Luft halten und werfen: eine Hülle um drei ganz verschiedene Körper (Möbel aus furniture-tumble.js, liegende Leute aus peds-umfahren.js, Fahrzeuge aus vehicles/physics.js). Wände, Boden und Aufprall rechnen die drei selbst, hier wird nur geschoben. Darum kommt auch nichts durch eine Mauer.
//   nimm(art, q, dx, dz) -> D | null   art 'auto' | 'ped' (auch Polizisten und wer schon liegt) | 'ding' (stehendes Stück s) | 'lose' (Körper b aus umf.los)
//   D: { art, q, m Masse, r halbe Länge, h halbe Höhe, p Mitte, v Tempo, da() lebt es noch }   mess(D) holt p und v
//   setze(D, x, y, z, dt)  Tempo für dieses Bild, Schwerkraft ist schon herausgerechnet      taumel(D, x, y, z, k)  Drehung (Bogenmaß/s) weich angleichen, k = 0..1
//   halte(D, dt)  jedes Bild, solange es schwebt: Fahrer tut nichts, nichts richtet sich auf, nichts gilt als gelandet      los(D)  ab jetzt fällt es wieder von selbst
//   Zweiräder rechnen anders (bikes.js): sie fliegen in der Lage „umgefallen“, die kennt Schwerkraft, Boden und Wände
//   eigen(v)  Auto des Spielers: darf fliegen, geht aber nicht kaputt
import * as THREE from 'three';
const { sin, cos, hypot, min, max, random, PI, sqrt } = Math, V = THREE.Vector3, A = new V(), Y = new V(0, 1, 0), E = new THREE.Euler(0, 0, 0, 'YXZ'), rr = (a, b) => a + random() * (b - a);
const ARTEN = new Set(['car', 'truck', 'bus', 'moto', 'bike', 'other']);

export class Schwerelos {
  constructor(ctx, waffe) { this.ctx = ctx; this.w = waffe; }
  eigen(v) { const S = this.ctx.vehicles; return !!(v.owned || v.mine || v === S.own || v === this.ctx.schwalbe?.mine); }
  /** Fahrzeuge, die man anfassen darf: nichts, worin der Spieler sitzt, nichts aus Coups und Aufträgen, nichts von Mitspielern, keine Boote, Züge, Flieger */
  darfAuto(v) {
    const { ctx } = this, T = ctx.traffic; if (!v || v.removed || v.gast || v.coup || v.solid === false || !(v.mass > 0) || !v.w || !v.p || !ARTEN.has(v.kind) || v === ctx.player.vehicle || v.driver === 'player' || v.wrack && v.brennt > 0 || T?.riding?.car?.v === v) return false;
    const c = T?.carOf?.(v); if (c?.off || v.temp && !c && v !== ctx.menu?.leih) return false; return !this.w._schule(v.pos.x, v.pos.z);
  }
  nimm(art, q, dx = 0, dz = 1) { const D = art === 'auto' ? this._auto(q) : art === 'ped' ? q.leute ? this._polizist(q, dx, dz) : this._ped(q, dx, dz) : this._ding(art, q); if (D) { D.p = new V(); D.v = new V(); D.t = 0; this.mess(D); } return D; }

  _auto(v) {
    if (!this.w.flug.stoss(v, 0, .4, 0)) return null; const c = this.ctx.traffic?.carOf?.(v), D = { art: 'auto', q: v, c, m: v.mass, r: max(v.dims.l, v.dims.w) / 2, h: v.dims.h / 2, eigen: this.eigen(v), heil: v.health, da: () => !v.removed && !c?.off }; if (v._liegen) { v.liegt ||= .01; v.liegS ||= random() < .5 ? -1 : 1; D.rad = true; } if (c) c.stun = max(c.stun ?? 0, 3); return D;
  }
  _ding(art, q) {
    const U = this.ctx.furniture?.umf; if (!U) return null; const b = art === 'lose' ? q : U.los_(q, 0, 1.5, 0, 1); if (!b) return null; b.ruhig = 0; return { art: 'ding', q: b, m: b.masse ?? 8, r: max(b.r, b.h / 2), h: b.h / 2, da: () => U.los.includes(b) };
  }
  _flug(x, y, z, h, G, liegt) { E.set(liegt ? PI / 2 : 0, h, 0); return { x, y: y + (liegt ? .22 : .95 * G), z, vx: 0, vy: 1, vz: 0, q: new THREE.Quaternion().setFromEuler(E), wx: rr(-2, 2), wy: rr(-2, 2), wz: rr(-2, 2), art: 0, auf: 0, t: 0, G, h, s: 0 }; }
  _ped(p, dx, dz) {
    const { peds } = this.ctx, lag = !!p.tot; if (lag ? !p.liegen || p.liegen.flug : !peds.faellt(p, dx, dz)) return null; const L = p.liegen, G = p.groesse / 1.75; if (L.lauf > 0) peds.verhalten.ablegen(p); L.lauf = 0; L.ruht = false; L.weit = 160; p.zustand = 'liegt'; p.schirm = false; p.hz = p.h; p.tiltX = p.tiltZ = 0; p.figur.setSpeed?.(0); p.spiel('fall', { once: false }); p.figur.face?.('staunen', 6);
    L.flug = this._flug(p.pos.x, p.pos.y, p.pos.z, p.h, G, lag); return this._mensch(p, L.flug, p.figur, lag, () => !!p.tot && p.liegen === L && !!L.flug);
  }
  /** Polizisten zu Fuß gehören dem Verkehr, nicht den Passanten: für die Flugrechnung bekommen sie einen Vertreter, traffic-leute.js fragt f.schwebt */
  _polizist(f, dx, dz) {
    const { leute } = this.ctx.traffic, U = this.ctx.peds.umfahren, G = (f.groesse ?? 1.8) / 1.75; if (!leute.faellt(f, dx, dz)) return null;
    const g = { pos: { x: f.x, y: f.y, z: f.z }, mx: f.x, mz: f.z, h: f.h, hz: f.h, groesse: G * 1.75, stimme: .95, o3: f.p.object3d, anim: 'fall', figur: { setSpeed: (s) => f.p.setSpeed?.(s), update: (dt) => f.p.update?.(dt) }, spiel(n, o) { this.anim = n; f.p.play?.(n, o); }, liegen: { flug: this._flug(f.x, f.y, f.z, f.h, G) } }; f.p.play?.('fall', { once: false }); f.p.face?.('staunen', 6);
    f.schwebt = (dt) => { U.fliegen(g, dt); f.x = g.pos.x; f.y = g.pos.y; f.z = g.pos.z; if (g.liegen.flug) return; f.schwebt = null; f.h = f.h0 = g.h; f.fx = f.fz = 0; f.liegt = .56; }; return this._mensch(f, g.liegen.flug, f.p, false, () => !f.tot && !!f.schwebt);
  }
  _mensch(q, F, fig, lag, da) { return { art: 'ped', q, F, fig, lag, polizist: !!q.leute, m: 78, r: .85, h: .9, da }; }

  mess(D) {
    if (D.art === 'auto') { D.p.copy(D.q.p); D.v.copy(D.q.vel); } else if (D.art === 'ped') { const F = D.F; D.p.set(F.x, F.y, F.z); D.v.set(F.vx, F.vy, F.vz); } else { D.p.copy(D.q.p); D.v.copy(D.q.v); } return D;
  }
  setze(D, x, y, z, dt) {
    D.v.set(x, y, z); if (D.art === 'auto') { D.q.wake?.(); D.q.vel.set(x, y + 9.81 * dt * .5, z); if (D.rad && y > 0) { const v = D.q, s = v.s; s.y = max(s.y, v.groundY(s.x, s.z, s.y + .1, .5) + .04); s.nick += v.w.x * dt * 3; } } else if (D.art === 'ped') { const F = D.F; F.vx = x; F.vy = y + 13 * dt; F.vz = z; } else D.q.v.set(x, y + 9.8 * dt * .5, z);
  }
  taumel(D, x, y, z, k) {
    if (D.art === 'ped') { const F = D.F; F.wx += (x - F.wx) * k; F.wy += (y - F.wy) * k; F.wz += (z - F.wz) * k; } else { const w = D.q.w; w.x += (x - w.x) * k; w.y += (y - w.y) * k; w.z += (z - w.z) * k; }
  }
  /** wieder waagerecht (Busse: aufrecht passen sie sonst nicht unter die Bäume). -> Drehung in out */
  gerade(D, k, out) { return D.art === 'auto' && D.q.U ? out.crossVectors(D.q.U, Y).multiplyScalar(k) : out.set(0, 0, 0); }
  halte(D) {
    if (D.art === 'auto') { const v = D.q, c = D.c; v.righting = v.flipT = v.stuckT = v.sinking = 0; v.still = 0; v.knocked = max(v.knocked ?? 0, 2); if (c) { c.stun = max(c.stun ?? 0, 2.5); c.stuckT = 0; } const k = v.controls; if (k) { k.throttle = k.steer = 0; } if (D.rad) { v.liegt = min(v.liegt || .01, .3); } v.health = max(v.health, D.heil); } else if (D.art === 'ped') { const F = D.F; F.art = 0; F.auf = 0; F.t = 0; F.s = 0; } else { D.q.ruhig = 0; D.q.t = min(D.q.t, 1); }
  }
  los(D) { this.halte(D); }
  /** Wurf im Bogen: so schnell, dass D von seiner Mitte aus in t Sekunden bei z ankommt */
  bogen(D, z, t, out) { const g = D.art === 'ped' ? 13 : 9.81; return out.set((z.x - D.p.x) / t, (z.y - D.p.y) / t + g * t / 2, (z.z - D.p.z) / t); }
}

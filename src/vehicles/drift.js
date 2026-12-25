// Drift wie im Spielzeugrennen: Handbremse halten und lenken legt den Wagen quer, er bleibt auf Tempo und folgt der Lenkung. Hineinlenken zieht den Bogen enger, Gegenlenken macht ihn weit. Je länger, desto besser die Funken
// (blau, orange, lila), und beim Loslassen gibt es dafür Schub. Herausdrehen kann man sich nicht. Nur für den Spieler; Autos: physics.js (forces), Schwalbe: schwalbe.js (teil).
//   teil(h, e) -> aktiv?   e = {hb, lenk, gas, brems, V (m/s), boden, ist (Querstand jetzt), q (Seitenhalt m/s²), vor (fährt vorwärts)}; danach gelten dir (+1 rechts, -1 links, 0 = kein Drift), om (Drehung der Fahrtrichtung, rad/s, + = links), beta (Soll-Querstand, Nase gegen Fahrtrichtung), zieh (wie schnell er ihn einnimmt)
//   schub -> m/s² nach vorn, solange der Turbo läuft; bild(dt) Funken, Klang; aus() nach einem Aufprall
const klemm = (v, a, b) => v < a ? a : v > b ? b : v;
const AB = 6.5, HALT = 5, STUFE = [0, .65, 1.45, 2.6], DAUER = [0, .7, 1.15, 1.8], KRAFT = [0, 5.5, 7, 8.5], SANFT = .45 /* s, bis er ganz quer steht */, FARBE = ['#aeb8c0', '#0a7dff', '#ff6a00', '#a020ff'] /* satt: am hellen Tag bleiben sie sonst weiß */;
export class Drift {
  constructor(v) { this.v = v; this.dir = this.lade = this.stufe = this.turbo = this.art = this.nach = this.luft = this.om = this.beta = 0; this.zieh = 6.5; this.st = 0; this.warte = false; }
  get aktiv() { return this.dir !== 0 || this.nach > 0; }
  get schub() { return this.turbo > 0 ? KRAFT[this.art] : 0; }
  teil(h, e) {
    this.turbo = Math.max(0, this.turbo - h); this.st += klemm(e.lenk - this.st, -4.5 * h, 4.5 * h); this.luft = e.boden ? 0 : this.luft + h; if (!e.hb) this.warte = false;
    if (!this.dir) {
      if (e.hb && !this.warte && Math.abs(e.lenk) > .25 && e.V > AB && e.vor && e.boden && e.brems < .5) { this.dir = Math.sign(e.lenk); this.v0 = e.V; this.an = 0; this.lade = this.stufe = this.nach = 0; this.turbo = 0; this.hops = true; this.melde('an'); }
      else if (this.nach > 0) { this.nach -= h; this.om = -this.st * e.q * .8 / Math.max(9, e.V) + klemm(e.ist, -.7, .7) * 4; /* es geht dahin, wo die Nase hinzeigt */ this.beta = 0; this.zieh = 7; if (!e.boden && this.luft > .3) this.nach = 0; return this.nach > 0; } else return false;
    }
    if (!e.hb || e.V < HALT || this.luft > .55 || !e.vor) { this.los(e.V >= HALT && this.luft <= .55); return this.nach > 0; }
    this.an = Math.min(1, this.an + h / SANFT); const innen = this.st * this.dir, eng = klemm(.62 + .54 * innen, .06, 1.16) * (.6 + .4 * this.an); this.om = -this.dir * e.q * eng / Math.max(8.5, e.V); this.beta = -this.dir * (.27 + .16 * klemm(innen, -.8, 1)) * this.an; this.zieh = 5;
    if (e.boden) this.lade += h * (.6 + .6 * klemm(innen, 0, 1)) * klemm(e.V / 13, .55, 1.2); const s = this.lade > STUFE[3] ? 3 : this.lade > STUFE[2] ? 2 : this.lade > STUFE[1] ? 1 : 0; if (s > this.stufe) { this.stufe = s; this.melde('stufe'); } return true;
  }
  los(gut) { const s = gut ? this.stufe : 0; this.dir = 0; this.nach = .4; this.lade = this.stufe = 0; if (s) { this.art = s; this.turbo = DAUER[s]; this.melde('schub'); } else this.melde('aus'); }
  /** Aufprall: Drift und Ladung sind weg, und die Taste muss erst losgelassen werden */
  aus() { this.turbo = 0; if (!this.dir) return; this.dir = this.nach = this.lade = this.stufe = 0; this.warte = true; this.melde('aus'); }
  melde(was) {
    const { v } = this, { audio, bus, cam, save, ui } = v.ctx; if (was === 'stufe') audio?.play?.('pop', { pos: v.pos, vol: .45, rate: .8 + this.stufe * .28 }); else if (was === 'schub') { audio?.play?.('whoosh', { pos: v.pos, vol: .35 + this.art * .15, rate: 1.25 - this.art * .1 }); cam?.shake?.(.05 + this.art * .04); }
    if (was === 'schub' && !save?.get?.('drift.gesagt', 0)) { save?.set?.('drift.gesagt', 1); ui?.toast?.({ de: 'Sauberer Drift! Länger quer heißt mehr Schub: erst blaue, dann orange, dann lila Funken.' }, { icon: 'auto', ms: 6000 }); } bus?.emit?.('drift:' + was, { v, stufe: was === 'schub' ? this.art : this.stufe });
  }
  /** raeder: [[x, y, z], …] Aufstandspunkte hinten, heck: [x, y, z] Auspuff */
  bild(dt, raeder, heck) {
    const fx = this.v.ctx.vehicles?.fx, vel = this.v.vel; if (!fx || !(dt > 0)) return; if (this.dir && !this.luft) { this.fT = (this.fT ?? 0) + dt * (this.stufe ? 60 + this.stufe * 24 : 14); while (this.fT >= 1) { this.fT -= 1; const r = raeder[Math.random() * raeder.length | 0], a = Math.random() - .5, b = Math.random() - .5; fx.puff({ x: r[0], y: r[1] + .06, z: r[2], vx: vel.x * .45 + a * 5, vy: 1.4 + Math.random() * 2.6, vz: vel.z * .45 + b * 5, life: .24 + Math.random() * .28, s0: (.07 + this.stufe * .035) * (.7 + Math.random() * .6), s1: .03, color: FARBE[this.stufe], a: 1, g: 9.8, drag: .8, add: Math.random() < .35, glow: this.stufe ? 2 : 1 }); } }
    if (this.turbo > 0 && heck) { this.tT = (this.tT ?? 0) + dt * 60; while (this.tT >= 1) { this.tT -= 1; fx.puff({ x: heck[0] + (Math.random() - .5) * .3, y: heck[1], z: heck[2] + (Math.random() - .5) * .3, vx: vel.x * .55, vy: .3, vz: vel.z * .55, life: .18 + Math.random() * .14, s0: .26, s1: .06, color: Math.random() < .3 ? '#ffd27a' : FARBE[this.art], a: .9, drag: 1, add: Math.random() < .5, glow: 1.8 }); } }
  }
}

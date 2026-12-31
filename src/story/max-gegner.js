// Rocco im Duell: geführter Wagen auf der Rennlinie (s entlang, d quer). Er kann sich nicht festfahren: Wer ihn wegschubst, lässt ihn kurz frei rollen, dann findet er weich auf die Linie zurück.
// new Rivale(ctx, kurs, v)   stelle({ s, d })   update(dt, los, spieler)   prog = gefahrene Meter seit der Startlinie   patzt(): Rückruf bei einem Fahrfehler   mild: Faktor auf sein Tempo (max.js, nach Niederlagen des Spielers)   weg()
// Er driftet durch die Kehren, schneidet innen an, macht je Runde einen kleinen Fehler und lässt sich vom Abstand nur mild beeinflussen: Zurückliegen macht ihn etwas schneller, Führen etwas gemütlicher.
const { min, max, abs, PI, hypot, sin, cos, atan2, random } = Math, wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI)), klemm = (v, a, b) => v < a ? a : v > b ? b : v, Q = { x: 0, z: 0, h: 0 };
/** Grundtempo auf der Linie, Aufholen, Nachlassen, Meter je ganze Wirkung */
export const TAKT = { tempo: 1.0, auf: .21, ab: .22, je: 120 };

export class Rivale {
  constructor(ctx, kurs, v) { this.ctx = ctx; this.k = kurs; this.v = v; this.los = ctx.bus.on('vehicle:knocked', (e) => { if (e.v === v && !this.frei && !this.aus) { this.frei = 1; this.dran?.(); } }); }
  stelle({ s, d }) { const { k, v } = this; this.s = s; this.d = d; this.dh = this.kr = 0; this.t = this.frei = this.vor = 0; this.fertig = this.aus = false; this.prog = wrap((s - k.tore[0].s) / k.len * 2 * PI) / (2 * PI) * k.len; this.panne = 0; this.naechste = k.len * (.35 + random() * .4); this.nick = this.wank = 0; const o = k.ort(s, d, Q); v.kinematic = true; v.knocked = 0; v.health = 100; v.canSleep = false; v.place(o.x, o.z, o.h); this._setz(0); }
  _setz(dt) { const { k, v } = this, o = k.ort(this.s, this.d, Q), y = this.ctx.world.height(o.x, o.z); v.pos.x = o.x; v.pos.z = o.z; v.pos.y += (y - v.pos.y) * (dt ? min(1, dt * 12) : 1); v.heading = o.h + this.dh; const q = dt ? min(1, dt * 7) : 1; v.pitch += (this.nick - v.pitch) * q; v.roll += (this.wank - v.roll) * q; }
  _bogen(s) { const a = this.k.ort(s + 5, 0, Q).h, b = this.k.ort(s - 5, 0, Q).h; return wrap(a - b) / 10; }
  /** los: Rennen läuft. p: { prog, s, d, v (m/s) } des Spielers */
  update(dt, los, p) {
    const { k, v } = this; if (v.removed || !dt || this.aus) return; this.t += dt;
    if (this.frei > 0) { if ((this.frei -= dt) > 0) return; this.frei = 0; const q = k.nah(v.pos.x, v.pos.z, this.s), ds = wrap((q.s - this.s) / k.len * 2 * PI) / (2 * PI) * k.len; this.s = q.s; this.d = q.d; this.prog += ds; this.dh = wrap(v.heading - k.ort(q.s, 0, Q).h); this.vor = min(6, hypot(v.vel.x, v.vel.z)); v.kinematic = true; v.knocked = 0; v.pitch = wrap(v.pitch); v.roll = wrap(v.roll); }
    const kr = this._bogen(this.s + this.vor * .22); this.kr += (kr - this.kr) * min(1, dt * 6); if (los && !this.fertig && this.prog > this.naechste && abs(kr) > .035) { this.panne = 1.15; this.seite = kr > 0 ? 1 : -1; this.naechste += k.len * (.75 + random() * .5); this.patzt?.(); } const patzer = this.panne > 0; if (patzer) this.panne -= dt;
    let ziel = 0; if (los) { const ab = p.prog - this.prog, T = TAKT, rest = k.len * 3 - this.prog, ehrlich = rest < 50 ? .3 : 1, gum = this.fertig ? .55 : 1 + klemm(ab / T.je, -T.ab, T.auf) * ehrlich; ziel = k.tempo(this.s + 2) * T.tempo * (this.mild ?? 1) * gum * (patzer ? .66 : 1); }
    // Spur: innen anschneiden, um den Wagen des Spielers herum, bei einem Patzer hinaus
    let bahn = klemm(-this.kr * 34, -2.4, 2.4) + sin(this.t * .6) * .4; if (patzer) bahn = this.seite * 3.2; const vorn = wrap((p.s - this.s) / k.len * 2 * PI) / (2 * PI) * k.len, dd = p.d - this.d; if (vorn > 0 && vorn < 14 && abs(p.d - bahn) < 2.6) bahn = p.d > 0 ? p.d - 3 : p.d + 3; if (vorn > 0 && vorn < 6.8 && abs(dd) < 2.15) ziel = min(ziel, max(2.5, p.v - .5)); /* nie ganz stehen, sonst kommt er an einem parkenden Spieler nicht vorbei */ if (vorn > -5.5 && vorn < 3 && abs(dd) < 2.6) bahn = this.d; bahn = klemm(bahn, -3.8, 3.8);
    const alt = this.vor; this.vor += klemm(ziel - this.vor, -10 * dt, (this.vor < 8 ? 9 : 5) * dt); const a = (this.vor - alt) / dt, q = klemm(this.vor / 5, .35, 1) * 2.6 * dt * (los ? 1 : 0), e = klemm(bahn - this.d, -q, q); this.d += e;
    // Drift: Heck hinaus, je enger und schneller, desto mehr
    const dr = los ? klemm(this.kr * this.vor * this.vor * .05, -.46, .46) + (patzer ? sin(this.panne * 11) * .22 : 0) - atan2(e / dt, max(6, this.vor)) * .6 : 0; this.dh += (dr - this.dh) * min(1, dt * 4.5); this.nick = klemm(a * .004, -.03, .022); this.wank = klemm(-this.kr * this.vor * this.vor * .006, -.05, .05);
    const w = this.vor * dt; this.s = (this.s + w) % k.len; this.prog += w; const h = v.heading; this._setz(dt); const g = wrap(v.heading - h) / dt; v.controls.steer = klemm(-g * .45 + this.dh * 1.5, -1, 1); v.controls.throttle = los && a > .5 ? 1 : 0; v.controls.brake = 0; v.braking = ziel < this.vor - .5;
    this._qualm(dt); }
  /** Rauch, Gummispur, Quietschen an den Hinterrädern */
  _qualm(dt) {
    const { v, ctx } = this, fx = ctx.vehicles.fx, s = this.vor > 5 ? abs(this.dh) : 0, an = s > .13; if (!fx) return; this.spur ??= [{ x: -.8 }, { x: .8 }]; this.qT = (this.qT ?? 0) - dt; const puff = an && this.qT <= 0; if (puff) this.qT = .06;
    const c = cos(v.heading), n = sin(v.heading), z = v.dims.l * .3; for (const R of this.spur) { const X = v.pos.x + c * R.x + n * z, Z = v.pos.z - n * R.x + c * z; fx.skid?.(R, X, v.pos.y, Z, an ? min(1, s * 2.4) : 0, .24); if (puff) fx.smoke?.(X, v.pos.y + .15, Z, v.vel.x * .3, v.vel.z * .3, .5 + s); }
    if (an && s > .2 && (this.tT = (this.tT ?? 0) - dt) <= 0) { this.tT = .28; ctx.audio?.play?.('zweirad:quietsch', { pos: v.pos, vol: min(.4, s), rate: .72 + random() * .1 }); }
  }
  weg() { this.los?.(); this.los = null; this.aus = true; const { v } = this; if (!v.removed) { v.braking = false; v.controls.throttle = v.controls.steer = 0; } }
}


// Motorenklang je Abtastwert: Zündimpulse -> Auspuffrohr -> Schalldämpfer, dazu Ansauggeräusch, Mechanik, Getriebe, Rotor/Schiene. Läuft im AudioWorklet (Quelltext wird eingebettet, darum keine Importe) und im Worker.
// n Zylinder, takt 1 = Zweitakter (jede Umdrehung), 2 = Viertakter; u0/u1 Drehzahl leer/voll; rohr Meter; dampf Schalldämpfer-Grenze Hz leer/voll; rau Rauschanteil; klack Mechanik; ansaug; unrund; heul [[Vielfaches, Stärke], ...]; laut
// scharf 0..1: mit der Drehzahl kürzerer Zündstoß und weniger Rohrresonanz (sonst schluckt der Grundton bei etwa 100 Zündungen je Sekunde die Obertöne und der Zweitakter brummt nur noch); leerHoch/hoch: Pegelzuschlag im Leerlauf / oben unter Last
export const MOTOREN = {
  car: { n: 4, takt: 2, u0: 820, u1: 5600, rohr: 2.1, refl: .5, dampf: [260, 1500], rau: .22, klack: .05, ansaug: .2, unrund: .1, heul: [[11.3, .012]], laut: .9 },
  sport: { n: 6, takt: 2, u0: 950, u1: 7600, rohr: 1.5, refl: .62, dampf: [420, 3200], rau: .3, klack: .04, ansaug: .42, unrund: .12, heul: [[13.7, .014]], schub: .8, laut: 1 },
  hyper: { scharf: .45, leerHoch: .2, n: 8, takt: 2, u0: 1050, u1: 8600, rohr: 1.2, refl: .68, dampf: [560, 4400], rau: .36, klack: .03, ansaug: .55, unrund: .2, heul: [[13.1, .012], [27.3, .01]], schub: 1.1, turbo: .03, laut: 1.08 },
  v8: { scharf: .25, leerHoch: .35, n: 8, takt: 2, u0: 640, u1: 7000, rohr: 2.2, refl: .7, dampf: [420, 3300], rau: .34, klack: .04, ansaug: .4, unrund: .46, heul: [[12.4, .01]], schub: 1.2, turbo: .03, laut: 1.08 }, // Sportlimousine: grummelt im Stand, brüllt oben
  trabant: { n: 2, takt: 1, u0: 780, u1: 4300, rohr: 1.25, refl: .66, dampf: [900, 2600], rau: .42, klack: .16, ansaug: .3, unrund: .34, stotter: .42, heul: [[9.1, .02]], blech: .5, laut: .95 },
  moped: { scharf: 1, leerHoch: .6, hoch: .12, n: 1, takt: 1, u0: 1250, u1: 7400, rohr: .92, refl: .72, dampf: [1200, 4200], rau: .4, klack: .1, ansaug: .34, unrund: .2, stotter: .36, heul: [[7.3, .016]], blech: .35, laut: .85 },
  moto: { n: 2, takt: 2, u0: 1050, u1: 8200, rohr: 1.1, refl: .64, dampf: [600, 3300], rau: .3, klack: .06, ansaug: .36, unrund: .18, heul: [[9.7, .012]], schub: .5, laut: .95 },
  truck: { n: 6, takt: 2, u0: 560, u1: 2150, rohr: 3.3, refl: .5, dampf: [240, 900], rau: .3, klack: .3, ansaug: .16, unrund: .16, heul: [[42, .02]], turbo: .05, laut: 1 },
  bus: { n: 6, takt: 2, u0: 600, u1: 2300, rohr: 3, refl: .42, dampf: [220, 700], rau: .22, klack: .2, ansaug: .22, unrund: .12, heul: [[31, .016]], turbo: .035, laut: .9 },
  tractor: { n: 3, takt: 2, u0: 620, u1: 2200, rohr: 1.4, refl: .6, dampf: [420, 1200], rau: .3, klack: .34, ansaug: .14, unrund: .26, heul: [[17, .02]], laut: 1 },
  boat: { n: 3, takt: 2, u0: 760, u1: 5400, rohr: .8, refl: .5, dampf: [360, 1500], rau: .3, klack: .05, ansaug: .12, unrund: .16, blubb: .8, heul: [[13, .012]], laut: .9 },
  ship: { n: 6, takt: 2, u0: 330, u1: 980, rohr: 5, refl: .45, dampf: [170, 420], rau: .22, klack: .16, ansaug: .06, unrund: .14, blubb: .5, heul: [[23, .012]], laut: .95 },
  plane: { n: 5, takt: 2, u0: 620, u1: 2650, rohr: .7, refl: .4, dampf: [700, 2600], rau: .4, klack: .1, ansaug: .16, unrund: .2, prop: 2, propL: .9, heul: [], laut: 1 },
  jet: { n: 0, takt: 1, u0: 3400, u1: 11800, rohr: 1, refl: 0, dampf: [420, 2300], rau: .1, klack: 0, ansaug: 0, unrund: .05, heul: [[11.3, .03], [17.9, .014]], strahl: 1, laut: 1.05 }, // Triebwerk: Verdichterpfeifen, darunter Strahlgrollen, das mit der Last aufreißt (Nachbrenner = Last 1)
  heli: { n: 4, takt: 2, u0: 1500, u1: 2900, rohr: .9, refl: .4, dampf: [500, 1300], rau: .3, klack: .06, ansaug: .1, unrund: .08, rotor: 2, rotorF: .15, heul: [[21, .03], [33.7, .014]], turbine: .05, laut: 1 },
  electric: { n: 0, takt: 1, u0: 60, u1: 7000, rohr: 1, refl: 0, dampf: [900, 4200], rau: .1, klack: 0, ansaug: 0, unrund: 0, heul: [[4, .1], [12, .05], [24, .022]], wind: .12, laut: .55 },
  train: { n: 0, takt: 1, u0: 40, u1: 2600, rohr: 1, refl: 0, dampf: [500, 2600], rau: .1, klack: 0, ansaug: 0, unrund: 0, heul: [[8, .05], [19, .035], [38, .012]], wind: .26, schiene: 1, laut: 1 },
};
export class MotorKern {
  constructor(sr, art = 'car', seed = 1) { this.sr = sr; this.s = seed * 7919 + 1 | 0; this.set(art, seed); }
  rnd() { this.s = Math.imul(this.s, 1664525) + 1013904223 | 0; return (this.s >>> 0) / 4294967296; }
  set(art, seed = 1) {
    const m = this.m = MOTOREN[art] ?? MOTOREN.car, sr = this.sr; this.s = seed * 7919 + 1 | 0; this.rpm = 0; this.load = 0; this.ph = 0; this.fire = 0; this.e = 0; this.eN = 0; this.eK = 0; this.w1 = 0; this.w2 = 0; this.w3 = 0; this.lp1 = 0; this.lp2 = 0; this.bp1 = 0; this.bp2 = 0; this.h1 = 0; this.h2 = 0; this.hx = 0; this.hy = 0; this.gx = 0; this.gy = 0; this.t = 0; this.wob = 0; this.wt = 0; this.drop = 1; this.bub = 0; this.bf = 200; this.bp = 0; this.be = 0; this.kl = 0; this.klp = 0; this.klf = 900; this.rail = 0; this.pop = 0; this.b1 = 0; this.b2 = 0; this.sh = 0; this.shk = 1 - Math.exp(-6.283 * 260 / sr);
    this.L = Math.max(8, Math.round(m.rohr * 2 / 380 * sr)); this.D = new Float32Array(this.L); this.L2 = Math.max(6, Math.round(this.L * .37)); this.D2 = new Float32Array(this.L2); this.i = 0; this.i2 = 0; this.dl = 0;
    this.off = []; this.amp = []; for (let k = 0; k < m.n; k++) { this.off.push((k + (this.rnd() - .5) * m.unrund * .5) / m.n); this.amp.push(1 - this.rnd() * m.unrund * .9); } this.heul = m.heul.map(() => 0); this.k = 0; this.tph = 0; this.pph = 0;
  }
  /** füllt o mit n Werten; rpm, load 0..1; dop Tonhöhenfaktor (Doppler) */
  run(o, n, rpm, load, dop = 1) {
    const m = this.m, sr = this.sr, gk = 1 - 72 / sr, ar = 1 - Math.exp(-1 / (sr * .07)), al = 1 - Math.exp(-1 / (sr * .045)), TAU = 6.283185307;
    for (let i = 0; i < n; i++) {
      this.rpm += (rpm - this.rpm) * ar; this.load += (load - this.load) * al; const R = this.rpm, W = this.load;
      if (--this.wt <= 0) { this.wt = sr * (.05 + this.rnd() * .12) | 0; this.wob = (this.rnd() - .5) * (m.unrund ?? 0) * .16 * (1 - R); }
      const U = (m.u0 + (m.u1 - m.u0) * R) * (1 + this.wob) * dop, rot = U / 60 / sr; // Umdrehungen je Abtastwert
      let x = 0, w = this.rnd() * 2 - 1;
      if (m.n) {
        const old = this.ph; this.ph += rot / m.takt; let wrap = 0; if (this.ph >= 1) { this.ph -= 1; wrap = 1; }
        for (let k = 0; k < m.n; k++) { const f = this.off[k] < 0 ? this.off[k] + 1 : this.off[k]; if (wrap ? f >= old || f < this.ph : f >= old && f < this.ph) {
          let a = (.34 + .66 * W) * this.amp[k] * (1 - this.rnd() * .18); if (m.stotter && this.rnd() < m.stotter * (1 - W) * (1 - R * .7)) a *= .22; // Zweitakter setzt ohne Last aus
          if (m.schub && W < .12 && R > .35 && this.rnd() < .05 * m.schub) this.pop = 1; // Schubknallen
          this.e = a; this.eN = a; this.kl = m.klack * (.5 + .5 * this.rnd()) * (.6 + .5 * W); this.klf = 1500 + this.rnd() * 1700; this.fire++; } }
        const T = 60 / U / m.n * m.takt; // Abstand der Zündungen in s
        const Z = 1 - (m.scharf ?? 0) * Math.min(1, R); this.e -= this.e * Math.min(.5, 1 / (sr * Math.min(.0042, T * .3) * (.28 + .72 * Z))); this.eN -= this.eN * Math.min(.5, 1 / (sr * Math.min(.009, T * .45))); this.pop -= this.pop / (sr * .012);
        x = this.e * 1.5 + w * this.eN * m.rau * 1.4 + w * this.pop * .7;
        const d = this.D[this.i], d2 = this.D2[this.i2]; this.dl += (d - this.dl) * .45; const y = x - this.dl * m.refl * (.5 + .5 * Z); this.D[this.i] = y; if (++this.i >= this.L) this.i = 0; const y2 = y * .7 + d2 * .42; this.D2[this.i2] = y2; if (++this.i2 >= this.L2) this.i2 = 0; x = y + y2 * .5; // Rohr und Topf
        const fc = m.dampf[0] * 1.5 + (m.dampf[1] - m.dampf[0]) * (.55 * W + .45 * R), c = 1 - Math.exp(-TAU * fc / sr); this.lp1 += (x - this.lp1) * c; this.lp2 += (this.lp1 - this.lp2) * c; let s = this.lp2 * 1.25 + this.lp1 * (.12 + .3 * W);
        if (m.blech) { const f = 2 * Math.sin(3.14159 * 640 / sr); this.b1 += f * (x - this.b2 - this.b1 * .22); this.b2 += f * this.b1; s += this.b1 * m.blech * (.25 + .4 * W); } // blechernes Rasseln
        if (m.ansaug) { const f = 2 * Math.sin(3.14159 * Math.min(sr * .16, 320 + 1100 * R) / sr), z = w * (.3 + .7 * Math.abs(Math.sin(this.ph * TAU * m.n * .5))); this.bp1 += f * (z - this.bp2 - this.bp1 * .5); this.bp2 += f * this.bp1; s += this.bp1 * m.ansaug * (.12 + .88 * W) * (.25 + .75 * R); }
        if (m.klack) { this.kl -= this.kl / (sr * .0026); this.klp += this.klf / sr; s += Math.sin(this.klp * TAU) * this.kl * 1.1 + w * this.kl * .8; }
        x = s;
      }
      this.tph += rot; if (this.tph > 1e6) this.tph -= 1e6;
      for (let k = 0; k < m.heul.length; k++) { this.heul[k] += rot * m.heul[k][0]; if (this.heul[k] > 1) this.heul[k] -= 1; x += Math.sin(this.heul[k] * TAU) * m.heul[k][1] * (.25 + .75 * W) * (.3 + R) * (m.n ? 1 : 2.4); }
      if (m.turbo) { this.pph += (2200 + 5200 * R * (.5 + .5 * W)) * dop / sr; x += Math.sin(this.pph * TAU) * m.turbo * W * R * .8; }
      if (m.turbine) { this.pph += (2600 + 1500 * R) * dop / sr; x += (Math.sin(this.pph * TAU) + .5 * Math.sin(this.pph * TAU * 1.503)) * m.turbine * (.4 + .6 * R); }
      if (m.prop) { const p = this.tph * m.prop % 1, b = p < .16 ? Math.sin(p / .16 * 3.14159) : 0; x += (b - .1) * m.propL * (.25 + .85 * R) + w * b * .35 * R * m.propL; } // Blattdurchgang
      if (m.rotor) { this.rail += rot * m.rotorF * m.rotor; const p = this.rail % 1, b = Math.exp(-p * 9) * (p < .02 ? p / .02 : 1), h = p > .42 ? Math.exp(-(p - .42) * 14) * .4 : 0; this.h1 += (w - this.h1) * .12; x += ((b * (.5 + .8 * W) + h) * (this.h1 * 2.6 + .55 * Math.sin(p * 62)) + this.h1 * .22) * (.35 + .75 * R); }
      if (m.blubb) { if (this.be < .02 && this.rnd() < (6 + 40 * R) / sr * 2) { this.be = .5 + this.rnd() * .5; this.bf = 160 + this.rnd() * 420; this.bub = 0; } this.be -= this.be / (sr * .03); this.bf += this.bf * 3.5 / sr; this.bub += this.bf / sr; this.h2 += (w - this.h2) * .3; x = x * (1 - .25 * m.blubb * (1 - R)) + (Math.sin(this.bub * TAU) * this.be * .32 + (w - this.h2) * .1 * R * (.4 + W)) * m.blubb; }
      if (m.wind) { const c = 1 - Math.exp(-TAU * (m.dampf[0] + (m.dampf[1] - m.dampf[0]) * R) / sr); this.w1 += (w - this.w1) * c; this.w2 += (this.w1 - this.w2) * .02; x += (this.w1 - this.w2) * m.wind * R * (.6 + .5 * R) * 1.5; }
      if (m.strahl) { const c = 1 - Math.exp(-TAU * (m.dampf[0] + (m.dampf[1] - m.dampf[0]) * (.35 * R + .65 * W * W)) / sr), n3 = Math.max(0, W - .72) * 3.6; this.w1 += (w - this.w1) * c; this.w2 += (this.w1 - this.w2) * .006; this.h1 += (w - this.h1) * .011; if (this.pop < .02 && this.rnd() < 46 / sr) this.pop = .4 + this.rnd() * .6; this.pop -= this.pop / (sr * .011); x += ((this.w1 - this.w2) * (.5 + .75 * R) + this.h1 * (2.2 + 5.5 * n3) * (.3 + .7 * R) + this.w1 * this.pop * n3 * 2.4) * m.strahl * (.35 + .65 * R + .5 * n3); }
      if (m.schiene) { this.rail += R * 34 / 21 * dop / sr; const p = this.rail % 1, q = p < .5 ? p * 21 : (p - .5) * 21, near = p * 21 % 21, a = near < 2.6 ? 1 : 0; // Schienenstoß alle 21 m, zwei Achsen je Drehgestell
        const z = a ? (near < 1.3 ? near : near - 1.3) : 9, h = Math.exp(-z * 7) * Math.min(1, R * 5); this.b1 += (w - this.b1) * .09; this.b2 += (this.b1 - this.b2) * .004; x += h * (this.b1 * 1.6 + Math.sin(z * 26) * .4) * m.schiene + (this.b1 - this.b2) * R * 1.1 + q * 0; }
      this.sh += (x - this.sh) * this.shk; x = this.sh * .62 + (x - this.sh) * 1.7; // Mitten anheben, damit es auch auf Laptops nach Motor klingt
      const y = x - this.hx + .994 * this.hy; this.hx = x; this.hy = y; // Gleichanteil weg
      const z = Math.tanh(y * (2.1 - .75 * W - .35 * R)) * m.laut * (.5 + .12 * R + .1 * W + (m.hoch ?? 0) * R * W + (m.leerHoch ?? 0) * (1 - Math.min(1, R)) ** 4 * (1 - W));
      this.gy = z - this.gx + gk * this.gy; this.gx = z; o[i] = this.gy; // die Kennlinie macht aus schiefen Stößen wieder Gleichanteil: noch einmal weg, sonst rumst es beim Ein- und Ausblenden
    }
    return o;
  }
}

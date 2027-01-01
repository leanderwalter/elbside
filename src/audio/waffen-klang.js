// Klänge der gekauften Waffen (player/waffen-arten.js). Reine Rechnung wie fx.js; render.js lädt diese Datei, damit auch der Worker sie kennt. Die Pistole steht in fx.js.
import { FX } from './fx.js';
import { line } from './dsp.js';
const exp = Math.exp, S = Math.sin;
const seq = (k, sec, ...parts) => { const o = k.buf(sec); for (const [t, x, g = 1] of parts) k.add(o, x, t, g); return o; };
const klack = (k, f, t = .05, tief = 190) => seq(k, .18, [0, k.modes(.15, [[f, .7, t], [f * 1.62, .5, t * .8], [f * 2.7, .35, t * .5], [tief, .8, .04]])], [0, k.hit(.025, 'hp', 2400, .7, .0003, .012), .8]);
/** Häuserwände werfen den Knall zurück */
const echo = (k, o, l, br, i) => { for (const [t, g, f] of l) k.add(o, k.drive(k.hit(.16, 'lp', f * k.rr(.85, 1.15), .7, .002, .1), 1.6), t * k.rr(.94, 1.06) + i * .003, g); k.add(o, k.env(k.bp(k.noise(br, 'p'), line(0, 1100, br * .5, 420), .5), (t) => .5 * Math.min(1, t * 40) * exp(-t * (6 / br))), .03, 1); return o; };
const ritsch = (k, a, b, t = .1) => k.env(k.bp(k.noise(t), line(0, a, t * .9, b), 1), line(0, 0, t * .5, .7, t, 0));

Object.assign(FX, {
  // Schrotflinte: dick und tief, danach der Vorderschaft
  schrot: { v: 3, db: -6, var: .03, ref: 18, max: 900, poly: 3, send: .4, render: (k, i) => { const o = k.buf(1.5), h = k.rr(.94, 1.06); k.add(o, k.drive(k.hit(.3, 'lp', line(0, 5200, .05, 1500, .28, 380), .7, .0004, .19), 4), 0, 1.5); k.add(o, k.perc(k.osc(.4, line(0, 130 * h, .05, 58, .35, 38)), .001, .3), 0, 1.6); k.add(o, k.drive(k.hit(.05, 'hp', 1100, .7, .0002, .02), 2), 0, .8); return echo(k, o, [[.07, .4, 1800], [.14, .3, 1300], [.24, .2, 900], [.38, .12, 700]], 1.3, i); } },
  schrot_pumpe: { v: 2, db: -17, ref: 5, max: 45, render: (k) => seq(k, .5, [0, ritsch(k, 900, 1900, .09), .7], [.075, klack(k, 1250, .04, 150), 1.2], [.2, ritsch(k, 1900, 800, .09), .7], [.28, klack(k, 1600, .05, 180), 1.4]) },
  schrot_laden: { v: 3, db: -19, var: .05, ref: 5, max: 40, render: (k) => seq(k, .45, [.05, ritsch(k, 700, 1500, .1), .5], [.2, klack(k, 900, .035, 130), 1.1], [.26, ritsch(k, 1300, 2400, .08), .5]) },
  // Maschinenpistole: kurz, trocken, mit dem Rattern einer Nähmaschine
  mp: { v: 5, db: -13, var: .05, ref: 12, max: 600, poly: 7, send: .22, render: (k, i) => { const o = k.buf(.55), h = k.rr(.92, 1.08); k.add(o, k.drive(k.hit(.04, 'hp', 1900 * h, .7, .00015, .016), 2.6), 0, 1); k.add(o, k.drive(k.hit(.09, 'lp', line(0, 6000, .02, 2200, .08, 800), .8, .0003, .055), 3), .0003, 1.2); k.add(o, k.perc(k.osc(.1, line(0, 260 * h, .03, 120, .1, 80)), .0008, .07), 0, .9); k.add(o, k.modes(.07, [[1750 * h, .5, .03], [3120, .35, .02]]), .028, .7); return echo(k, o, [[.05, .22, 2400], [.1, .13, 1700]], .4, i); } },
  mp_laden: { db: -17, ref: 5, max: 45, render: (k) => seq(k, 1.7, [.12, klack(k, 2100, .03, 240), .8], [.2, ritsch(k, 2200, 900, .13), .6], [.85, ritsch(k, 1100, 2500, .1), .7], [.96, klack(k, 1300, .05, 150), 1.3], [1.36, ritsch(k, 1500, 3000, .08), .8], [1.45, klack(k, 1900, .05, 200), 1.4]) },
  // Zielfernrohrgewehr: Peitsche, dann rollt es lange über die Elbe
  fern: { v: 3, db: -6, var: .02, ref: 24, max: 1600, poly: 3, send: .5, far: true, render: (k, i) => { const o = k.buf(2.6), h = k.rr(.96, 1.04); k.add(o, k.drive(k.hit(.03, 'hp', 2600 * h, .7, .0001, .012), 4), 0, 1.4); k.add(o, k.drive(k.hit(.22, 'lp', line(0, 9000, .02, 3000, .2, 500), .8, .0003, .14), 3.6), .0006, 1.35); k.add(o, k.perc(k.osc(.3, line(0, 170 * h, .04, 74, .25, 46)), .0008, .22), 0, 1.4); return echo(k, o, [[.12, .4, 2200], [.27, .34, 1500], [.46, .26, 1050], [.75, .18, 760], [1.1, .1, 560]], 2.4, i); } },
  fern_riegel: { v: 2, db: -18, ref: 5, max: 45, render: (k) => seq(k, .95, [.1, klack(k, 1900, .03, 210), .9], [.2, ritsch(k, 1600, 700, .13), .6], [.33, klack(k, 1200, .04, 150), 1], [.52, ritsch(k, 800, 1900, .13), .6], [.66, klack(k, 1700, .05, 190), 1.3]) },
  // Böllerwerfer: hohles Plopp, die Lunte zischt
  werfer: { v: 2, db: -11, var: .04, ref: 14, max: 400, send: .25, render: (k) => { const o = k.buf(.9); k.add(o, k.perc(k.osc(.28, line(0, 95, .03, 240, .24, 70)), .002, .2), 0, 1.6); k.add(o, k.perc(k.lp(k.noise(.3), line(0, 1800, .1, 400)), .002, .16), 0, 1); k.add(o, k.modes(.2, [[310, .6, .12], [505, .35, .08]]), 0, .8); k.add(o, k.env(k.bp(k.noise(.8), (t) => 3800 + 700 * S(t * 47), .8), line(0, 0, .06, .5, .8, 0)), .05, .28); return o; } },
  werfer_laden: { db: -18, ref: 5, max: 40, render: (k) => seq(k, 1.5, [.1, klack(k, 760, .06, 110), 1], [.55, ritsch(k, 500, 1200, .2), .8], [.78, k.perc(k.osc(.12, line(0, 150, .1, 90)), .002, .09), 1.2], [1.2, klack(k, 900, .07, 120), 1.4]) },
  boeller: { v: 3, db: -5, var: .05, ref: 32, max: 1300, send: .5, far: true, render: (k, i) => { const o = k.buf(2.4); k.add(o, k.drive(k.perc(k.lp(k.noise(1.4), line(0, 7500, .06, 1700, .7, 260)), .001, .7), 4), 0, 1.2); k.add(o, k.perc(k.osc(1, line(0, 105, .1, 48, .9, 30)), .002, .7), 0, 1.6); for (let n = 0; n < 34; n++) k.add(o, k.hit(.02, 'bp', k.rr(1800, 6000), 1, .0004, .012), .25 + k.r() * 1.3, k.rr(.05, .3)); return echo(k, o, [[.15, .35, 1300], [.33, .25, 900], [.6, .15, 650]], 2.1, i); } },
});

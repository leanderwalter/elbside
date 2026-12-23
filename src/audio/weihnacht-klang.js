// Klänge der Winter-Edition: neue Instrumente (INSTR) und Geräusche (FX) als Rezepte. Reine Rechnung wie fx.js; render.js lädt diese Datei, damit auch der Worker sie kennt.
import { FX, VOKAL, lachen } from './fx.js';
import { INSTR, pad } from './instruments.js';
import { TAU, clamp, level, line, mtof } from './dsp.js';
const S = Math.sin, exp = Math.exp, span = (a, b, s) => { const o = []; for (let m = a; m <= b; m += s) o.push(m); return o; };
const ton = (f, n, amp, bw, det) => { const l = []; for (let h = 1; h <= n; h++) for (const d of det) l.push([f * h * 2 ** (d / 1200), amp(h, f * h) / det.length, bw * (.6 + h * .4)]); return l; };

// ---------- Instrumente. weit = links und rechts versetzt, wie Chor und Orgel in music.js ----------
/** kleiner Chor: je Vokal ein eigener Klang, so singt er erkennbar Silben. Frauenstimmen haben höher liegende Formanten */
for (const v of 'aeiou') INSTR['chor_' + v] = { z: span(40, 76, 6), a: .11, r: .24, db: -21, loop: true, weit: true, sr: 24000, vib: [4.9, 9, .5], render: (k, m) => {
  const f = mtof(m), q = 1 + clamp((m - 52) / 24) * .16, [f1, f2, f3] = VOKAL[v].map((x) => x * q), F1 = Math.max(f1, f * .98), g = (x, c, w) => exp(-(((x - c) / w) ** 2)); // der erste Formant wandert mit hohen Tönen mit, wie beim Singen
  return pad(k.sr, 16, ton(f, 26, (h, x) => .035 / h + g(x, F1, 150 + F1 * .16) + .5 * g(x, f2, 190) + .22 * g(x, f3, 330) + .1 * g(x, 3500 * q, 420), .35 + f * .0045, [-12, -4, 5, 11]), m * 5 + v.charCodeAt(0)); } };
Object.assign(INSTR, {
  /** Turmbläser: Trompete und Posaune, weicher als das Blech der Rennmusik, mehrere Spieler leicht verstimmt */
  trompete: { z: span(57, 86, 4), a: .04, r: .13, db: -19, loop: true, weit: true, vib: [4.7, 5, .5], filt: [650, 5200, .7, .6], render: (k, m) => pad(k.sr, 16, ton(mtof(m), 22, (h, x) => (h === 1 ? .8 : 1) / h ** .72 / (1 + (x / 3600) ** 3), .8, [-6, 0, 5]), m + 3) },
  posaune: { z: span(33, 69, 4), a: .05, r: .15, db: -19, loop: true, weit: true, vib: [4.4, 4, .5], filt: [420, 2900, .8, .6], render: (k, m) => pad(k.sr, 16, ton(mtof(m), 22, (h, x) => 1 / h ** .62 / (1 + (x / 1700) ** 2.4), .7, [-6, 1, 6]), m + 9) },
  /** Spieluhr: gezupfte Stahlzunge, kurzer heller Biegeton (6,27-fach), leises Klicken der Walze */
  spieluhr: { z: span(67, 107, 4), a: .001, r: .5, db: -21, render: (k, m) => { const f = mtof(m), t = clamp(2.3 - (m - 67) * .034, .7, 2.3), x = k.modes(t * 1.05, [[f, 1, t], [f * 1.0014, .45, t * .85], [f * 2.003, .13, t * .5], [f * 3.01, .05, t * .2], [f * 6.27, .42, .16], [f * 9.1, .12, .07]]); k.add(x, k.hit(.012, 'bp', 4200, 1.4, .0003, .006), 0, .34); k.add(x, k.modes(.05, [[930, .1, .03]]), 0, .5); return k.fade(x, .0004, t * .25); } },
  /** Drehorgel: gedackte und offene Holzpfeifen, etwas Wind, leichtes Beben vom Kurbeln */
  drehorgel: { z: span(43, 98, 5), a: .014, r: .045, db: -20, loop: true, weit: true, vib: [5.4, 6, .1], render: (k, m) => { const f = mtof(m), x = pad(k.sr, 16, [...ton(f, 9, (h) => [1, .2, .42, .07, .17, .03, .07, .015, .03][h - 1], .3, [-5, 4]), ...ton(f * 2, 4, (h) => [.34, .05, .1, .02][h - 1], .4, [3])], m + 21), n = k.bp(k.noise(x.length / k.sr), Math.min(f * 2, 5200), 2.5); let a = 0, b = 0; for (let i = 0; i < x.length; i += 7) { a += x[i] * x[i]; b += n[i] * n[i]; } const g = Math.sqrt(a / b) * .035; for (let i = 0; i < x.length; i++) x[i] += n[i] * g * Math.min(1, i / 900, (x.length - i) / 900); return x; } },
});

// ---------- Schellen ----------
/** eine Messingschelle: Kugel klappert zwei-, dreimal in der Schale */
const schelle = (k, o, t, g, f0 = 1) => { const f = k.rr(2150, 3500) * f0; for (let i = 0, d = 0; i < 3; i++) { k.add(o, k.modes(.3, [[f, .7, k.rr(.1, .2)], [f * 1.52, .5, .11], [f * 2.31, .35, .07], [f * 3.05, .16, .04]]), t + d, g * [1, .45, .2][i]); d += k.rr(.014, .034); } };
/** ein Ruck am Schellenband: viele Schellen, fast gleichzeitig */
const ruck = (k, o, t, g, n = 9) => { for (let i = 0; i < n; i++) schelle(k, o, t + k.r() ** 1.6 * .07, g * k.rr(.35, 1) * .5); };

// ---------- Bewegung im Schnee ----------
/** Knirschen: Körner, die unter Druck nacheinander brechen; f um 1 bis 4 kHz, zum Ende dichter */
const knirsch = (k, o, t0, d, n, g, lo = 900, hi = 4200) => { for (let i = 0; i < n; i++) { const q = k.r() ** .8; k.add(o, k.hit(.026, 'bp', k.rr(lo, hi), 2.2, .0008, k.rr(.004, .016)), t0 + q * d, g * k.rr(.25, 1) * (.4 + .6 * S(q * Math.PI))); } };
const bett = (k, n, f, xf = .6) => k.loop(f(n + xf), xf);
Object.assign(FX, {
  step_tiefschnee: { v: 6, db: -21, var: .06, poly: 4, ref: 2.5, max: 32, render: (k) => { const o = k.buf(.36), d = k.rr(.17, .22), f = k.rr(500, 640); k.add(o, k.env(k.bp(k.noise(.3, 'p'), (t) => f + 700 * t / d, .8), line(0, 0, .03, .8, d, .45, d + .06, 0)), 0, .62); knirsch(k, o, .008, d, 48, 1.25); k.add(o, k.perc(k.osc(.12, line(0, 96, .08, 62)), .012, .08), .004, .35); if (k.r() < .5) k.add(o, k.env(k.bp(k.noise(.1), k.rr(1250, 1700), 9), (t) => S(clamp(t / .1) * Math.PI)), d * .45, .5); return o; } }, // manchmal quietscht kalter Schnee
  step_schneestein: { v: 6, db: -21, var: .06, poly: 4, ref: 2.5, max: 32, render: (k) => { const o = k.buf(.3), roll = k.rr(.05, .07); for (const [t, g] of [[0, 1], [roll, .6]]) { k.add(o, k.hit(.09, 'lp', k.rr(700, 1000), .8, .004, .05), t, g * 1.1); k.add(o, k.perc(k.osc(.09, line(0, 112, .06, 78)), .004, .06), t, .3 * g); } knirsch(k, o, 0, .13, 30, .42, 1300, 5200); return o; } }, // festgetretener Schnee und Splitt auf Pflaster
  rollen_schnee: { db: -23, ref: 6, max: 90, loop: true, one: 2, sr: 24000, render: (k) => { const n = 4.4, o = bett(k, n, (s) => k.add(k.bp(k.noise(s, 'p'), 430, .6), k.bp(k.noise(s), 1500, .7), 0, .1)); k.gain(o, .8); for (let i = 0; i < 420; i++) k.wrap(o, k.hit(.022, 'bp', k.rr(900, 3600), 2, .0009, k.rr(.005, .013)), k.r() * n, k.rr(.06, .42)); for (let i = 0; i < 5; i++) k.wrap(o, k.env(k.bp(k.noise(.3), k.rr(1100, 1500), 7), (t) => S(clamp(t / .3) * Math.PI) ** 2), k.r() * n, .22); return o; } },
  rollen_kopfschnee: { db: -21, ref: 6, max: 90, loop: true, one: 2, sr: 24000, render: (k) => { const n = 4, o = bett(k, n, (s) => k.bp(k.noise(s, 'p'), 360, .5)); k.gain(o, .5); for (let i = 0; i < 112; i++) k.wrap(o, k.add(k.hit(.05, 'bp', k.rr(190, 520), 1, .004, .034), k.perc(k.osc(.05, 82), .003, .04), 0, .6), i * n / 112 + k.r() * .02, k.rr(.35, 1)); for (let i = 0; i < 230; i++) k.wrap(o, k.hit(.02, 'bp', k.rr(1000, 3800), 2, .0009, .01), k.r() * n, k.rr(.05, .32)); return o; } },
  schneeball: { v: 4, db: -18, var: .08, poly: 5, ref: 5, max: 60, render: (k) => { const o = k.buf(.4); k.add(o, k.hit(.14, 'lp', line(0, 1900, .1, 420), .8, .0015, .08), 0, 1.5); k.add(o, k.perc(k.osc(.1, line(0, 150, .06, 70)), .002, .07), 0, .6); knirsch(k, o, .01, .2, 34, .4, 1200, 5000); return o; } },
  schneedach: { v: 2, db: -19, ref: 8, max: 110, render: (k) => { const o = k.buf(1.7); k.add(o, k.env(k.bp(k.noise(1, 'p'), line(0, 380, .8, 900), .7), line(0, 0, .5, .5, .85, .9, .95, 0)), 0, 1); k.add(o, k.hit(.5, 'lp', 620, .7, .006, .34), .93, 1.7); k.add(o, k.perc(k.osc(.3, line(0, 92, .12, 48)), .004, .2), .93, 1); knirsch(k, o, .95, .5, 40, .3); return o; } }, // Schnee rutscht vom Dach

  // ---------- Schellen, Tassen, Feuer ----------
  schellenband: { v: 3, db: -19, var: .03, ref: 7, max: 130, send: .2, render: (k) => { const o = k.buf(1.1); ruck(k, o, 0, 1, 12); ruck(k, o, .17, .6, 8); ruck(k, o, .36, .3, 5); return o; } },
  schlittenglocken: { db: -21, ref: 9, max: 240, loop: true, one: 3, send: .2, render: (k) => { const n = 2.56, o = k.buf(n), T = n / 8; for (let i = 0; i < 8; i++) { const x = k.buf(.5); ruck(k, x, 0, i % 2 ? .62 : 1, 9); k.wrap(o, x, i * T + k.r() * .012 - .006 + .01, 1); } return o; } }, // Trab: acht Rucke, jeder zweite leichter
  tassen: { v: 5, db: -21, var: .05, ref: 3.5, max: 40, render: (k) => { const f = k.rr(1350, 1900), o = k.modes(.34, [[f, .8, .09], [f * 1.63, .6, .07], [f * 2.41, .4, .045], [f * 3.5, .2, .03], [310, .5, .05]]); if (k.r() < .6) k.add(o, k.modes(.2, [[f * 1.07, .5, .07], [f * 1.7, .4, .05]]), k.rr(.03, .08), .5); return o; } }, // zwei Glühweintassen, Steingut und voll
  feuerkorb: { db: -21, ref: 3.5, max: 46, loop: true, one: 3, sr: 32000, render: (k) => { const n = 8.2, o = bett(k, n, (s) => k.env(k.lp(k.noise(s, 'b'), 300), (t) => .7 + .3 * S(TAU * 3 * t / n) * S(TAU * 7 * t / n + 1))); k.gain(o, .13); k.add(o, bett(k, n, (s) => k.bp(k.noise(s, 'p'), 2300, .5)), 0, .03); for (let i = 0; i < 26; i++) { const t0 = k.r() * n, m = 2 + (k.r() * 9 | 0), g = k.r() ** 2 * 1.5 + .25; for (let j = 0; j < m; j++) k.wrap(o, k.hit(.02, 'bp', k.rr(1300, 6200), 1.8, .0003, k.rr(.0025, .009)), t0 + k.r() ** 1.5 * .3, g * k.rr(.2, 1)); } for (let i = 0; i < 5; i++) { const t0 = k.r() * n; k.wrap(o, k.hit(.09, 'bp', k.rr(700, 1200), 1.1, .0005, .05), t0, 1); k.wrap(o, k.hit(.03, 'hp', 3000, .7, .0003, .012), t0, .65); } return o; } }, // Glut mit Knistern in Schüben, dazu wenige dicke Knacker
  karussell: { db: -26, ref: 5, max: 45, loop: true, one: 4, sr: 24000, render: (k) => { const n = 6, o = bett(k, n, (s) => k.lp(k.noise(s, 'b'), 170)); k.gain(o, .7); for (const [f, a] of [[50, .16], [100, .1], [150, .035]]) k.add(o, k.osc(n, f), 0, a); for (let i = 0; i < 4; i++) { const f = k.rr(330, 460); k.wrap(o, k.env(k.bp(k.osc(.5, (t) => f * (1 + .12 * S(t * 7)), 'saw'), 950, 2), (t) => S(clamp(t / .5) * Math.PI) ** 2 * (.6 + .4 * S(t * 150))), i * 1.5 + k.r() * .4, .1); } return o; } }, // Holz ächzt, Motor brummt

  // ---------- Betten ----------
  markt_winter: { db: -20, ref: 14, max: 130, loop: true, one: 5, sr: 24000, render: (k) => {
    const a = level(FX.crowd.render(k), k.sr, -20), n = a.length, o = a.slice(); for (let i = 0; i < n; i++) o[i] = a[i] * .8 + a[n - 1 - i] * .55; /* dieselbe Menge rückwärts darunter: doppelt so viele Leute, halbe Rechenzeit */ const d = n / k.sr, w = (x, db) => k.wrap(o, level(x, k.sr, db), k.r() * d);
    for (let i = 0; i < 5; i++) w(k.room(lachen(k, k.pick([150, 235, 290, 330]), 3 + (k.r() * 3 | 0), k.rr(1, 1.3), k.pick([VOKAL.a, VOKAL.ä, VOKAL.o])), { t60: .5, mix: .5 }), k.rr(-25, -18));
    for (let i = 0; i < 11; i++) w(FX.tassen.render(k), k.rr(-31, -23)); for (let i = 0; i < 6; i++) { const f = k.rr(330, 470), V = VOKAL[k.pick(['a', 'i', 'e'])].map((q) => q * 1.32), D = k.rr(.25, .5); w(k.room(k.voice(D, { f0: (t) => f * (1.15 - .4 * t), F: () => V, amp: line(0, 0, .04, 1, D * .6, .8, D, 0), breath: .12 }), { t60: .6, mix: .6 }), k.rr(-29, -22)); } // Kinder rufen
    for (let i = 0; i < 3; i++) w(k.env(k.bp(k.noise(1.6), 3400, .6), (t) => S(clamp(t / 1.6) * Math.PI) ** 2), -34); return k.lp(o, 5200); } }, // Mandelpfanne zischt
  schneestille: { db: -37, loop: true, one: 4, sr: 24000, render: (k) => { const n = 7, o = bett(k, n, (s) => k.lp(k.noise(s, 'p'), 520)); for (let i = 0; i < 260; i++) k.wrap(o, k.hit(.008, 'bp', k.rr(3500, 8500), 1.5, .0008, .004), k.r() * n, k.r() ** 2 * .3); return o; } }, // Luft und feines Rieseln
});
for (const n of ['step_tiefschnee', 'step_schneestein', 'schneeball', 'schneedach', 'schellenband', 'tassen']) FX[n].winter = true; // im Sommer nicht auf Vorrat rechnen

// Instrumente der Musik als einzelne Töne (Rezepte wie in fx.js). Jedes Instrument hat Stützlagen z (MIDI), dazwischen wird leicht gestimmt. Dauertöne sind nahtlose Schleifen nach dem PADsynth-Verfahren.
import { Kit, TAU, mtof, level, hash, clamp, line, rng } from './dsp.js';
const span = (a, b, s) => { const o = []; for (let m = a; m <= b; m += s) o.push(m); return o; }, S = Math.sin, exp = Math.exp;
/** Umkehrtransformation eines Spektrums mit Zufallsphasen: Teiltöne [[f, stärke, breite Hz], ...] -> nahtlose Schleife mit 2^bits Werten */
export function pad(sr, bits, list, seed) {
  const N = 1 << bits, re = new Float64Array(N), im = new Float64Array(N), r = rng(seed), mag = new Float64Array(N / 2);
  for (const [f, a, bw] of list) { if (f > sr * .45) continue; const c = f / sr * N, w = Math.max(.6, bw / sr * N), x0 = Math.max(1, Math.floor(c - w * 3)), x1 = Math.min(N / 2 - 1, Math.ceil(c + w * 3)); for (let i = x0; i <= x1; i++) { const d = (i - c) / w; mag[i] += a * exp(-d * d) / Math.sqrt(w); } }
  for (let i = 1; i < N / 2; i++) if (mag[i] > 1e-9) { const p = r() * TAU; re[i] = mag[i] * Math.cos(p); im[i] = mag[i] * S(p); }
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let l = 2; l <= N; l <<= 1) { const a = TAU / l, h = l >> 1; const wr = new Float64Array(h), wi = new Float64Array(h); for (let k = 0; k < h; k++) { wr[k] = Math.cos(a * k); wi[k] = S(a * k); } for (let i = 0; i < N; i += l) for (let k = 0; k < h; k++) { const p = i + k, q = p + h, tr = re[q] * wr[k] - im[q] * wi[k], ti = re[q] * wi[k] + im[q] * wr[k]; re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti; } }
  const o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = re[i]; return o;
}
const harm = (f, n, amp, bw, det = [0]) => { const l = []; for (let h = 1; h <= n; h++) for (const d of det) l.push([f * h * 2 ** (d / 1200), amp(h, f * h) / det.length, bw * (.6 + h * .4)]); return l; };
const form = (F) => (f) => F.reduce((s, [c, w, a]) => s + a * exp(-(((f - c) / w) ** 2)), 0);
const hz = (k, list, sec) => k.modes(sec, list), sr0 = 32000;
/** a Anschlag s, r Ausklang s, db Lautheit, vib [Hz, Cent, Verzögerung], filt [f leise, f laut, Abfall s, Güte] */
export const INSTR = {
  laute: { z: span(43, 85, 3), a: .001, r: .16, db: -17, render: (k, m) => { const f = mtof(m), n = clamp(3.1 - (m - 43) * .035, 1.4, 3.1), h = clamp(.62 + (m - 60) * .006, .5, .8), x = k.pluck(n, f, { hell: h, pos: .13, t60: n * .85, weich: .35 }); k.add(x, k.pluck(n, f * 1.0016, { hell: h, pos: .16, t60: n * .8, weich: .4 }), .004, .7); const b = k.body(x, [[112, .012, .09], [208, .016, .08], [405, .01, .05]], 1); k.add(x, b, 0, .6); return k.fade(x, .0005, n * .3); } },
  gitarre: { z: span(40, 79, 3), a: .001, r: .12, db: -17, render: (k, m) => { const f = mtof(m), n = 2.4, x = k.pluck(n, f, { hell: .5, pos: .22, t60: 2.1, weich: .6 }); k.add(x, k.body(x, [[98, .02, .1], [201, .016, .08]], 1), 0, .7); return k.fade(x, .0008, .8); } },
  bass: { z: span(26, 55, 4), a: .002, r: .09, db: -15, sr: 24000, render: (k, m) => { const f = mtof(m), x = k.pluck(1.9, f, { hell: .22, pos: .28, t60: 1.5, weich: .82 }); k.lp(x, 1500); k.add(x, k.body(x, [[74, .03, .12], [118, .02, .1]], 1), 0, .5); k.add(x, k.hit(.03, 'bp', 900, 1, .001, .02), 0, .5); k.drive(x, 1.3); return k.fade(x, .001, .5); } },
  pizz: { z: span(43, 84, 4), a: .001, r: .08, db: -18, render: (k, m) => { const f = mtof(m), x = k.pluck(.7, f, { hell: .35, pos: .3, t60: .42, weich: .6 }); k.add(x, k.body(x, [[280, .02, .05], [460, .012, .04]], 1), 0, .5); return k.fade(x, .001, .2); } },
  tasten: { z: span(38, 86, 4), a: .002, r: .22, db: -18, render: (k, m) => { const f = mtof(m), n = 3, d = clamp(2.8 - (m - 50) * .035, 1, 3), x = k.buf(n); for (let i = 0; i < x.length; i++) { const t = i / k.sr, e = exp(-t * 6.9 / d / 1.3), a = S(TAU * f * t + .9 * exp(-t * 5) * S(TAU * f * t) + .14 * exp(-t * 14) * S(TAU * f * 14.02 * t)); x[i] = (a + .22 * e * a * a - .1) * e; } k.drive(x, 1.15); k.add(x, k.hit(.02, 'bp', 1600, 1, .0008, .012), 0, .05); return k.fade(x, .002, .6); } },
  glock: { z: span(67, 103, 4), a: .001, r: .3, db: -21, render: (k, m) => hz(k, [[mtof(m), 1, 1.6], [mtof(m) * 2.76, .35, .6], [mtof(m) * 5.4, .16, .22]], 1.9) },
  marimba: { z: span(48, 88, 4), a: .001, r: .1, db: -17, render: (k, m) => hz(k, [[mtof(m), 1, .55], [mtof(m) * 3.93, .3, .14], [mtof(m) * 9.2, .1, .05]], .8) },
  flöte: { z: span(61, 97, 3), a: .045, r: .09, db: -20, loop: true, vib: [4.7, 11, .35], chiff: true, render: (k, m) => { const f = mtof(m), x = pad(k.sr, 16, harm(f, 7, (h) => [1, .1, .16, .03, .035, .01, .008][h - 1], .35), m), n = k.noise(x.length / k.sr); k.bp(n, f * 1.02, 6); const p = level(x, k.sr, -20), q = level(n, k.sr, -42); for (let i = 0; i < x.length; i++) p[i] += q[i] * Math.min(1, i / 2000, (x.length - i) / 2000); return p; } },
  akkordeon: { z: span(48, 86, 4), a: .05, r: .09, db: -20, loop: true, vib: [5.2, 5, .4], render: (k, m) => { const f = mtof(m), F = form([[700, 700, 1], [1700, 900, .55], [3000, 1200, .22]]); return pad(k.sr, 16, harm(f, 26, (h, q) => (h % 2 ? 1 : .62) / h ** .72 * (.28 + F(q)), .22, [-7, 0, 9]), m); } },
  schalmei: { z: span(55, 94, 3), a: .03, r: .07, db: -20, loop: true, vib: [5.6, 13, .25], render: (k, m) => { const f = mtof(m), F = form([[1150, 520, 1], [2700, 800, .7], [4200, 900, .2]]); return pad(k.sr, 16, harm(f, 22, (h, q) => (.12 + F(q)) / h ** .3, .3), m); } },
  geige: { z: span(55, 91, 4), a: .06, r: .12, db: -20, loop: true, vib: [5.8, 16, .2], render: (k, m) => { const f = mtof(m), F = form([[480, 260, .7], [1100, 500, .6], [2600, 900, .8]]); return pad(k.sr, 16, harm(f, 24, (h, q) => (.35 + F(q)) / h ** .95, .7, [-3, 3]), m); } },
  streicher: { z: span(36, 84, 6), a: .35, r: .7, db: -21, loop: true, render: (k, m) => pad(k.sr, 17, harm(mtof(m), 22, (h, q) => 1 / h ** 1.1 / (1 + (q / 3200) ** 2), 1.6, [-6, 5]), m) },
  staccato: { z: span(36, 76, 5), a: .008, r: .06, db: -18, render: (k, m) => { const f = mtof(m), x = k.buf(.42); for (const c of [-6, 0, 7]) k.add(x, k.osc(.42, f * 2 ** (c / 1200), 'saw', { phase: k.r() }), 0, .33); k.add(x, k.noise(.42), 0, .06); k.lp(x, (t) => 500 + 2700 * exp(-t * 11), .8); return k.env(x, line(0, 0, .012, 1, .12, .6, .3, .15, .42, 0)); } },
  fläche: { z: span(41, 83, 6), a: .8, r: 1.3, db: -22, loop: true, render: (k, m) => pad(k.sr, 17, harm(mtof(m), 9, (h) => 1 / h ** 1.7, 1.9, [-8, 0, 7]), m) },
  chor: { z: span(48, 80, 5), a: .4, r: .8, db: -21, loop: true, render: (k, m) => { const f = mtof(m), F = form([[640, 210, 1], [1100, 230, .55], [2600, 500, .16]]); return pad(k.sr, 17, harm(f, 20, (h, q) => .06 / h + F(q), 2.4, [-6, 6]), m); } },
  orgel: { z: span(36, 84, 6), a: .03, r: .2, db: -21, loop: true, render: (k, m) => pad(k.sr, 16, [[1, 1], [2, .6], [3, .22], [4, .35], [6, .1], [8, .14]].flatMap(([h, a]) => [[mtof(m) * h * .9993, a, .15], [mtof(m) * h * 1.0009, a * .8, .15]]), m) },
  blech: { z: span(46, 90, 4), a: .03, r: .1, db: -18, loop: true, vib: [5, 7, .35], filt: [600, 5200, .5, .7], render: (k, m) => pad(k.sr, 16, harm(mtof(m), 24, (h, q) => 1 / h ** .75 / (1 + (q / 4200) ** 3), .5, [-4, 4]), m) },
  tuba: { z: span(26, 55, 5), a: .02, r: .07, db: -16, loop: true, filt: [300, 1300, .25, .7], sr: 24000, render: (k, m) => pad(k.sr, 15, harm(mtof(m), 12, (h) => 1 / h ** .95, .3, [-3, 3]), m) },
  synthbass: { z: span(26, 50, 4), a: .003, r: .05, db: -15, filt: [170, 2300, .16, 3], render: (k, m) => { const f = mtof(m), n = 1.2, x = k.osc(n, f, 'saw'); k.add(x, k.osc(n, f * 1.004, 'sq'), 0, .5); k.add(x, k.osc(n, f * .5), 0, .5); return k.fade(x, .001, .1); } },
  sub: { z: span(26, 48, 4), a: .002, r: .12, db: -14, sr: 24000, render: (k, m) => { const f = mtof(m), x = k.osc(2, (t) => f * (1 + 1.4 * exp(-t * 55))); k.env(x, (t) => exp(-t * 1.6)); return k.fade(k.drive(x, 2.2), .001, .5); } },
  synth: { z: span(52, 92, 4), a: .002, r: .12, db: -20, filt: [500, 5200, .2, 2], render: (k, m) => { const f = mtof(m), n = 1.1, x = k.osc(n, f, 'saw'); k.add(x, k.osc(n, f * 1.006, 'saw', { phase: .4 }), 0, .8); k.env(x, (t) => exp(-t * 3)); return k.fade(x, .001, .2); } },
  lead: { z: span(55, 91, 4), a: .01, r: .1, db: -19, loop: true, vib: [5.5, 10, .2], filt: [1400, 4200, .3, 1.2], render: (k, m) => pad(k.sr, 16, harm(mtof(m), 26, (h) => (h % 2 ? 1 : .35) / h ** .85, .4, [-5, 6]), m) },
};
/** Schlagzeug: ohne Tonhöhe */
export const DRUMS = {
  kick: [-13, (k) => { const x = k.perc(k.osc(.34, line(0, 160, .035, 58, .3, 44)), .001, .26); k.add(x, k.hit(.02, 'bp', 2600, .8, .0004, .01), 0, .4); return k.drive(x, 1.6); }],
  kickweich: [-16, (k) => k.add(k.perc(k.osc(.3, line(0, 105, .04, 56)), .003, .22), k.hit(.06, 'lp', 900, .7, .002, .03), 0, .3)],
  besen: [-21, (k) => { const x = k.hit(.24, 'bp', 2700, .4, .003, .17); k.add(x, k.modes(.12, [[205, .5, .07], [340, .3, .05]]), 0, .6); return x; }],
  wisch: [-29, (k) => k.env(k.bp(k.noise(.5), line(0, 2600, .25, 4200, .5, 2800), .5), (t) => S(clamp(t / .5) * Math.PI))],
  snare: [-16, (k) => k.add(k.modes(.2, [[190, 1, .1], [331, .6, .08]]), k.hit(.24, 'hp', 1400, .6, .0006, .17), 0, .9)],
  clap: [-17, (k) => { const x = k.buf(.3); for (const t of [0, .011, .023, .034]) k.add(x, k.hit(.2, 'bp', 1500, .9, .0005, t > .03 ? .14 : .012), t, t > .03 ? 1 : .8); return x; }],
  rim: [-20, (k) => k.modes(.09, [[1720, 1, .025], [2680, .5, .018], [480, .8, .035]])],
  hat: [-27, (k) => k.hit(.07, 'hp', 7200, .8, .0005, .045)],
  hatauf: [-26, (k) => k.hit(.34, 'hp', 6800, .8, .0005, .3)],
  becken: [-22, (k) => { const x = k.hit(1.9, 'hp', 4200, .5, .001, 1.7); k.add(x, k.modes(1.8, [[3170, .1, 1.1], [4480, .1, .9], [5630, .1, .8], [7310, .07, .6]])); return x; }],
  ride: [-25, (k) => { const x = k.modes(1.1, [[2930, .3, .5], [3970, .3, .45], [5210, .28, .4], [6870, .24, .35], [8450, .16, .3]]); return k.add(x, k.hit(.9, 'hp', 6500, .6, .0006, .6), 0, .2); }],
  shaker: [-28, (k) => k.env(k.bp(k.noise(.1), 6400, .8), line(0, 0, .03, 1, .1, 0))],
  schellen: [-24, (k) => { const x = k.buf(.26); for (let i = 0; i < 9; i++) k.add(x, k.modes(.22, [[k.rr(5200, 9800), .4, k.rr(.05, .16)]]), k.r() * .022); return k.add(x, k.hit(.06, 'hp', 5200, .7, .0008, .04), 0, .5); }],
  tom: [-15, (k) => k.add(k.perc(k.osc(.5, line(0, 150, .05, 98, .4, 84)), .001, .4), k.hit(.05, 'lp', 1800, .7, .0008, .03), 0, .5)],
  davul: [-14, (k) => { const x = k.perc(k.osc(.6, line(0, 118, .06, 72, .5, 62)), .001, .46); k.add(x, k.hit(.1, 'bp', 700, .7, .0008, .05), 0, .9); return k.drive(x, 1.4); }],
  rute: [-22, (k) => k.add(k.hit(.05, 'bp', 2500, .8, .0004, .025), k.modes(.09, [[360, .8, .05]]), 0, 1)],
  pauke: [-14, (k) => { const x = k.modes(1.9, [[73.4, 1, 1.5], [110, .6, 1.1], [146, .4, .9], [187, .22, .6]]); return k.add(x, k.hit(.05, 'lp', 700, .8, .002, .03), 0, .9); }],
  uhr: [-27, (k) => k.modes(.05, [[2650, 1, .016], [4300, .4, .01], [1150, .5, .02]])],
  quak: [-17, (k) => k.voice(.17, { f0: (t) => 240 * (1.1 - t), F: (t) => [900 - 1000 * t, 1950, 3000], amp: line(0, 0, .012, 1, .1, .8, .17, 0), breath: .2, jitter: .08, bw: [120, 160, 260, 400], g: [.7, 1, .5, .2], open: .4, tilt: .1 })],
};
/** Ton rechnen -> {data, sr, loop} */
export function renderNote(ins, m) {
  const D = DRUMS[ins]; if (D) { const k = new Kit(36000, hash(ins)); return { data: level(k.fade(k.dc(D[1](k)), .0004, .01), 36000, D[0]), sr: 36000 }; }
  const d = INSTR[ins], sr = d.sr ?? sr0, k = new Kit(sr, hash(ins) + m); let x = d.render(k, m); k.dc(x, d.loop); return { data: level(x, sr, d.db, .9), sr, loop: !!d.loop };
}
/** nächste Stützlage */
export const zone = (ins, m) => { const z = INSTR[ins].z; let b = z[0]; for (const v of z) if (Math.abs(v - m) < Math.abs(b - m)) b = v; return b; };

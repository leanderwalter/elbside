// Klang der Schul-Big-Band, ganz gerechnet: liest die Noten aus bigband-noten.js und spielt sie auf drei Spuren (Holz, Blech, Rhythmus), einkanalig, damit jede an ihrem Ort im Raum stehen kann. Läuft im eigenen Worker (bigband-worker.js), in Node und im Hauptfaden.
//   *rechne(id, sr) -> { spuren: { holz, blech, rhythmus: Float32Array }, sr, dauer }   yield nach jeder Stimme
// Bläser: bandbegrenzter Sägezahn oder Puls, Filter folgt dem Atem, dazu Formanten des Instruments, Anblasgeräusch, spätes Vibrato. Jeder ist um ein paar Cent verstimmt: Es ist eine Schülerband, und Zeit zum Einstimmen war keine.
import { Kit, mtof, clamp, peak, loudness } from '../../audio/dsp.js';
import { DRUMS } from '../../audio/instruments.js';
import { STUECKE } from './bigband-noten.js';

const { sin, exp, PI, max, min, abs, tan } = Math, TAU = PI * 2;
/** art: saw | puls (Weite) · hell: Teiltöne bei vollem Atem · F: Formanten [Hz, Güte, Anteil] · an: Anstieg s · luft: Rauschen · vib [Hz, Cent] · cent: Verstimmung · g: Pegel */
const BLASER = {
  alt: { w: .32, saw: .7, hell: 8, F: [[820, 1.3, .8], [1750, 1.6, .5]], an: .022, luft: .035, vib: [5.3, 17], cent: -6, g: .5, spur: 'holz' },
  tenor: { w: .3, saw: .75, hell: 9, F: [[560, 1.2, .85], [1300, 1.5, .5], [2500, 2, .16]], an: .024, luft: .05, vib: [5, 20], cent: 4, g: .62, spur: 'holz' },
  bari: { w: .27, saw: .8, hell: 13, F: [[380, 1.1, .8], [920, 1.4, .5]], an: .03, luft: .045, vib: [4.6, 10], cent: 7, g: .58, spur: 'holz' },
  klar: { w: .5, saw: .06, hell: 7, F: [[1500, 1.2, .3], [3100, 2, .12]], an: .028, luft: .022, vib: [5.6, 7], cent: 10, g: .42, spur: 'holz' },
  tr1: { w: .2, saw: 1, hell: 11, F: [[1250, 1.1, .75], [2500, 1.5, .4]], an: .016, luft: .02, vib: [5.5, 15], cent: 3, g: .5, spur: 'blech' },
  tr2: { w: .2, saw: 1, hell: 9, F: [[1180, 1.1, .75], [2300, 1.5, .34]], an: .02, luft: .024, vib: [5.1, 11], cent: 13, g: .43, spur: 'blech' },
  po1: { w: .2, saw: 1, hell: 12, F: [[540, 1, .7], [1550, 1.5, .3]], an: .028, luft: .02, vib: [4.8, 12], cent: -5, g: .52, spur: 'blech' },
  po2: { w: .2, saw: 1, hell: 11, F: [[500, 1, .7], [1450, 1.5, .28]], an: .034, luft: .024, vib: [4.5, 9], cent: -14, g: .5, spur: 'blech' },
  tuba: { w: .2, saw: 1, hell: 7, F: [[230, .9, .8], [420, 1.2, .3]], an: .04, luft: .02, vib: [4, 0], cent: 5, g: .85, spur: 'blech' },
};
const blep = (t, d) => { if (t < d) { t /= d; return t + t - t * t - 1; } if (t > 1 - d) { t = (t - 1) / d; return t * t + t + t + 1; } return 0; };
/** ein Bläserton, addiert sich in o */
function blase(k, o, I, e, bund) {
  const sr = k.sr, r = k.r, aus = .055 + (e.k === "'" ? .05 : 0), n = Math.round((e.d + aus) * sr), i0 = Math.round(e.t * sr), f0 = mtof(e.m + (I.cent + (r() - .5) * 9) / 100), kurz = e.k === '.', v = clamp(e.v), an = I.an * (1.35 - v * .5) * (bund ? .6 : 1), scoop = e.k === '^' ? -1.7 : bund ? -.12 : -.35, ts = e.k === '^' ? .055 : .018, vd = .24 + r() * .08, vp = r() * TAU;
  let p = r(), w1 = 0, w2 = 0, b = 0, z = 0, dc = 0, dx = 0, g = 0, a1 = 0, a2 = 0, a3 = 0, f = f0, A = 0, dr = 0; const kq = 1 / .85, F = I.F.map(([hz, q, amt]) => { const G = tan(PI * min(hz, sr * .44) / sr), K = 1 / q, A1 = 1 / (1 + G * (G + K)); return { G, K, A1, A2: G * A1, A3: G * G * A1, amt, s1: 0, s2: 0 }; });
  for (let i = 0; i < n; i++) {
    const t = i / sr; if (!(i & 7)) {
      let st = scoop * exp(-t / ts); if (e.k === "'" && t > e.d * .45) st -= 5 * ((t - e.d * .45) / (e.d * .55 + aus)) ** 1.6; if (t > vd && !kurz) st += I.vib[1] / 100 * min(1, (t - vd) * 4) * sin(TAU * I.vib[0] * t + vp); dr += (r() - .5) * .02 - dr * .05; st += dr; if (e.k === '?' && t > .11 && t < .2) st += 7.2; f = f0 * 2 ** (st / 12);
      const auf = 1 - exp(-t / an * 2.2), hoch = 1 + .28 * exp(-((t - an * 1.6) ** 2) / (an * an * 3)), ab = t > e.d ? max(0, 1 - (t - e.d) / aus) ** 1.4 : 1, halt = kurz ? 1 : .8 + .2 * exp(-t * 3.2) + (e.d > .7 ? .12 * min(1, t / e.d) : 0); A = auf * hoch * ab * halt; if (e.k === "'" && t > e.d * .5) A *= 1 - .55 * min(1, (t - e.d * .5) / (e.d * .5 + aus)); if (e.k === '?' && t > .105 && t < .205) A *= .6;
      const fc = clamp(f * (1.3 + I.hell * (.35 + .65 * v) * min(1.15, A)), 60, sr * .44); g = tan(PI * fc / sr); a1 = 1 / (1 + g * (g + kq)); a2 = g * a1; a3 = g * a2;
    }
    const d = f / sr; p += d; if (p >= 1) p -= 1; const saw = 2 * p - 1 - blep(p, d), pu = (p < I.w ? 1 : -1) + blep(p, d) - blep((p + 1 - I.w) % 1, d) - (2 * I.w - 1); const ra = r() * 2 - 1; z += (ra - z) * .55; // Luft
    const x = (saw * I.saw + pu * (1 - I.saw) * .8) * A + z * I.luft * (.35 * A + 2.2 * exp(-t / .022)) * (1 + v);
    const v3 = x - w2, y1 = a1 * w1 + a2 * v3, y2 = w2 + a2 * w1 + a3 * v3; w1 = 2 * y1 - w1; w2 = 2 * y2 - w2; let y = y2 * .62; for (const q of F) { const q3 = y2 - q.s2, u1 = q.A1 * q.s1 + q.A2 * q3, u2 = q.s2 + q.A2 * q.s1 + q.A3 * q3; q.s1 = 2 * u1 - q.s1; q.s2 = 2 * u2 - q.s2; y += u1 * q.K * q.amt; }
    dc = y - dx + .9985 * dc; dx = y; b = dc; const j = i0 + i; if (j < o.length) o[j] += Math.tanh(b * 1.1) * I.g * (.42 + .58 * v);
  }
}
/** Klavierton: leicht verstimmte Teiltöne, Hammer */
function taste(k, m) { const f = mtof(m), L = []; for (let h = 1; h < 11; h++) { const F = f * h * Math.sqrt(1 + .0006 * h * h), a = .5 / h ** 1.25 * (h % 7 ? 1 : .3), t = 2.6 / (1 + h * .35) * (60 / m); L.push([F * .9994, a, t], [F * 1.0007, a * .8, t * .7]); } const x = k.modes(1.3, L); k.add(x, k.hit(.03, 'bp', 1400, .8, .0008, .02), 0, .22); for (let i = 0; i < 40; i++) x[i] *= i / 40; return x; }
/** Kontrabass, gezupft */
function zupfe(k, m) { const f = mtof(m), x = k.pluck(1.1, f, { hell: .3, pos: .24, t60: 1.25, weich: .72 }); k.lp(x, 1900); k.add(x, k.body(x, [[98, .035, .1], [176, .018, .08]], 1), 0, .6); k.add(x, k.osc(1.1, f), 0, 0); k.add(x, k.hit(.03, 'bp', 760, 1, .001, .018), 0, .55); return k.drive(x, 1.5); }
const RAND = {
  schnips: (k) => { const x = k.hit(.09, 'bp', 1850, 2.6, .0006, .035); k.add(x, k.hit(.05, 'bp', 3300, 1.6, .0005, .015), 0, .5); return k.gain(x, 2.4); }, crash: (k) => { const x = k.hit(2, 'hp', 3000, .5, .001, 1.6); k.add(x, k.modes(1.9, Array.from({ length: 16 }, () => [k.rr(1800, 9000), .05, k.rr(.5, 1.6)])), 0, 1); return k.gain(x, .8); },
  ride: (k) => { const x = k.modes(1.2, [[2740, .24, .7], [3410, .2, .6], [4180, .22, .55], [5320, .2, .5], [6610, .16, .4], [8050, .12, .35], [410, .03, .3]]); k.add(x, k.hit(1, 'hp', 5600, .6, .0008, .75), 0, .16); return x; }, tom2: (k) => k.gain(DRUMS.tom[1](k), 1), schellen: (k) => DRUMS.schellen[1](k),
};
const DB = { ride: .3, hat: .4, kick: 1.15, snare: .62, tom: .8, tom2: .8, crash: .42, schnips: .7, schellen: .34 };

export function* rechne(id, sr = 24000) {
  const S = STUECKE[id], N = Math.ceil(S.dauer * sr), O = { holz: new Float32Array(N), blech: new Float32Array(N), rhythmus: new Float32Array(N) }, k = new Kit(sr, 5); for (const q in O) for (let i = 0; i < N; i++) O[q][i] = (k.r() - .5) * 2e-6; yield; // ein Hauch Rauschen: sonst rechnen die Filter in der Stille mit winzigsten Zahlen und werden zwanzigmal so langsam
  for (const [w, I] of Object.entries(BLASER)) { const L = S.stimmen[w]; for (let i = 0; i < L.length; i++) blase(k, O[I.spur], I, L[i], i && L[i].t - L[i - 1].t - L[i - 1].d < .03); yield; }
  const R = O.rhythmus, vor = new Map(), hol = (n, f) => { let x = vor.get(n); if (!x) vor.set(n, x = f()); return x; }, spiel = (x, e, g, aus) => { const i0 = Math.round(e.t * sr), n = min(x.length, Math.round((e.d + aus) * sr), N - i0), A = e.d * sr, B = aus * sr; for (let i = 0; i < n; i++) R[i0 + i] += x[i] * g * (i < A ? 1 : 1 - (i - A) / B); };
  for (const e of S.stimmen.bass) spiel(hol('b' + e.m, () => zupfe(k, e.m)), e, .8 * e.v, .06); yield; for (const e of S.stimmen.klavier) spiel(hol('k' + e.m, () => taste(k, e.m)), e, .34 * e.v, .09); yield;
  for (const e of S.drums) { const x = hol('d' + e.art, () => { const f = RAND[e.art] ?? DRUMS[e.art === 'kick' ? 'kickweich' : e.art][1], y = f(k), p = peak(y); for (let i = 0; i < y.length; i++) y[i] /= p; return e.art === 'tom2' ? k.lp(y, 900) : y; }); k.add(R, x, e.t, DB[e.art] * e.v ** 1.3); } yield;
  // kleiner Raum, damit die Sätze zusammenrücken, dann gemeinsam auf Pegel
  k.room(O.holz, { size: 1.1, t60: .75, mix: .2, lp: 4200 }); k.room(O.blech, { size: 1.25, t60: .85, mix: .24, lp: 4200 }); k.room(R, { size: .9, t60: .5, mix: .1, lp: 5000 }); yield;
  for (const q of ['holz', 'blech']) k.hp(O[q], q === 'holz' ? 60 : 36, .7); k.hp(R, 32, .7); yield;
  const M = new Float32Array(N); for (const q in O) for (let i = 0; i < N; i++) M[i] += O[q][i]; const g = min(10 ** ((-13.5 - loudness(M, sr)) / 20), 1.5 / peak(M)); let sp = 0; for (let i = 0; i < N; i++) sp = max(sp, abs(M[i] * g)); // einzelne Spitzen fängt die weiche Kante unten
  for (const q in O) { const x = O[q]; for (let i = 0; i < N; i++) { const y = x[i] * g; x[i] = abs(y) < .55 ? y : Math.sign(y) * (.55 + .35 * Math.tanh((abs(y) - .55) / .35)); } k.fade(x, .002, .3); }
  return { spuren: O, sr, dauer: S.dauer, spitze: sp };
}

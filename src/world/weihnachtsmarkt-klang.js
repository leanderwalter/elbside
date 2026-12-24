// Der Chor zum Mitsingen, live aus Oszillatoren: „Vom Himmel hoch, da komm ich her“ (Text von Luther 1535, Melodie Leipzig 1539, vierstimmiger Satz gemeinfrei). Jede Zeile beginnt auf die Sekunde genau, danach richtet sich das Mitsingen in -spiel.
// Alles andere, was auf dem Markt klingt (Drehorgel, Chor zwischendurch, Spieluhr, Feuerkörbe, Stimmengewirr), macht src/audio/weihnacht.js.
import { VOKAL } from '../audio/fx.js';
const TON = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
/** 'c5' Viertel, 'c5-' Achtel, 'c5+' punktiert, '#' erhöht */
const lies = (s) => s.trim().split(/\s+/).map((n) => { const [, t, k, o, d] = /^([a-g])(#?)(\d)([-+]?)$/.exec(n); return [12 * (+o + 1) + TON[t] + (k ? 1 : 0), { '-': .5, '+': 1.5 }[d] ?? 1]; }), hz = (m) => 440 * 2 ** ((m - 69) / 12);
// je Stimme vier Zeilen zu acht Vierteln
const SATZ = [
  ['c5 b4 a4 b4- a4- g4 a4 b4 c5', 'c5 c5 g4 g4 e4- f4- g4 f4 e4', 'e4 a4 a4 g4- a4- b4 c5- b4- a4 g4', 'c5 b4 a4 g4 a4- g4- f4- e4- d4 c4'],
  ['g4 g4- f#4- e4 d4 e4- d4- c4 d4 e4', 'e4- f4- g4- f4- e4 d4 c4 c4 d4 c4', 'c4- d4- e4 d4 d4- f#4- g4 g4 g4- f#4- g4', 'e4- d4- d4- e4- e4- d4- d4- c4- c4 c4- a3- b3 c4'],
  ['e4 d4 c4 b3 c4- b3- a3- g3- f3 g3', 'g3 c4 c4 b3 a#3- a3- g3 g3 g3', 'g3 g3 f#3 g3- c4- b3- a3- g3- b3- e4- d4- b3', 'a3 g3- e3- g3- f3- f3- e3- a3- b3- c4 g3- f3- e3'],
  ['c3 g3+ f#3- g3- f3- e3 f3- e3- d3 c3', 'c3- d3- e3 e3- f3- g3 g3- f3- e3- d3- c3- b2- c3', 'c3 c#3 d3- c3- b2- a2- g2 d3- c3- c3- d3- g3', 'g3- f#3- g3- e3- c3- d3- b2- c3- f3- g3- a3- f3- g3- g2- c3'],
].map((v) => v.map(lies));
export const STROPHEN = [['Vom Him-mel hoch, da komm ich her.', 'Ich bring euch gu-te neu-e Mär,', 'der gu-ten Mär bring ich so viel,', 'da-von ich singn und sa-gen will.'], ['Euch ist ein Kind-lein heut ge-born', 'von ei-ner Jung-frau aus-er-korn,', 'ein Kin-de-lein so zart und fein,', 'das soll eur Freud und Won-ne sein.']];
/** Vokale je Zeile, einer pro Schlag */
export const LAUTE = [['oieoaoie', 'iiouoeeä', 'eueäiioi', 'aoiiuaei'], ['oieiaoeo', 'oaeouaeo', 'aieeoaua', 'aooouoea']];
export const SCHLAG = .78, ATEM = 1.15;
/** Beginn (s) und Länge einer Zeile z (0..7, zwei Strophen) */
export const zeile = (z) => { const v = z >> 2, i = z % 4; return { t: v * (4 * (8 + ATEM) * SCHLAG + 1.6) + i * (8 + ATEM) * SCHLAG, d: 8 * SCHLAG }; };
export const LIEDLAENGE = zeile(7).t + zeile(7).d + 1.6;

function chor(ac, out, o) {
  const t0 = o.t ?? ac.currentTime, Q = [], raus = ac.createGain(), F = []; raus.gain.value = .5; raus.connect(out);
  const lfo = ac.createOscillator(), tief = ac.createGain(); lfo.frequency.value = 5.1; tief.gain.value = 5; lfo.connect(tief); lfo.start(t0); Q.push(lfo);
  SATZ.forEach((S, s) => {
    const ein = ac.createGain(), aus = ac.createGain(), hell = [1.12, 1.06, .97, .92][s], pegel = [.9, .62, .6, .85][s], fil = [0, 1, 2].map((k) => { const b = ac.createBiquadFilter(), g = ac.createGain(); b.type = 'bandpass'; b.Q.value = [4.5, 7, 7][k]; g.gain.value = [1.5, .85, .4][k]; ein.connect(b); b.connect(g); g.connect(aus); return b; }), lp = ac.createBiquadFilter(), lg = ac.createGain(); lp.type = 'lowpass'; lp.frequency.value = s > 1 ? 420 : 560; lg.gain.value = .3; ein.connect(lp); lp.connect(lg); lg.connect(aus); ein.gain.value = .3; aus.gain.setValueAtTime(0, t0); aus.connect(raus); F.push(fil);
    const os = [-8, 1, 7].slice(0, 3).map((c, i) => { const q = ac.createOscillator(); q.type = 'sawtooth'; q.detune.value = c + (i - 1) * s; tief.connect(q.detune); q.connect(ein); q.start(t0 + i * .003); Q.push(q); return q; });
    for (let z = 0; z < 8; z++) { const { t } = zeile(z), L = LAUTE[z >> 2][z % 4]; let b = 0; S[z % 4].forEach(([m, d], n, l) => { const T = t0 + t + b * SCHLAG, ende = n === l.length - 1, D = (d + (ende ? .55 : 0)) * SCHLAG; if (T >= t0 - .01) { for (const q of os) q.frequency.setTargetAtTime(hz(m), Math.max(t0, T - .02), .028); const v = VOKAL[L[Math.min(7, Math.floor(b + .01))]] ?? VOKAL.a; fil.forEach((f, k) => f.frequency.setTargetAtTime(v[k] * hell, Math.max(t0, T - .01), .04)); const g = aus.gain, voll = pegel * (n === 0 ? .85 : 1) * (.86 + .14 * Math.sin(b / 8 * Math.PI)); if (Math.abs(b % 1) < .01) { g.setTargetAtTime(voll * .68, Math.max(t0, T - .05), .02); g.setTargetAtTime(voll, T + .03, .06); } if (ende) g.setTargetAtTime(0, T + D - .16, .13); } b += d; }); }
  });
  const D = LIEDLAENGE; for (const q of Q) q.stop(t0 + D); return { dur: D, stop(s = .4) { const t = ac.currentTime; raus.gain.cancelScheduledValues(t); raus.gain.setTargetAtTime(0, t, s / 3); for (const q of Q) try { q.stop(t + s * 2); } catch { /* schon still */ } } };
}
let da = false;
export function klaenge(audio) { if (da || !audio?.register) return; da = true; audio.register('markt-chor', chor, { ref: 9, max: 95, ch: 'music' }); audio.register('markt-ring', (ac, out, o) => { const t = o.t ?? ac.currentTime, g = ac.createGain(); g.connect(out); g.gain.setValueAtTime(.4, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.4); for (const f of [1568, 2093, 3136, 4699]) { const q = ac.createOscillator(); q.frequency.value = f; q.connect(g); q.start(t); q.stop(t + 1.5); } return { dur: 1.5 }; }); }

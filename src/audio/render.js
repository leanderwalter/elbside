// Ein Einstieg für alles, was als Puffer vorberechnet wird (Worker, Rückfall im Hauptfaden, Tests).
import { renderFx, FX } from './fx.js';
import { renderNote } from './instruments.js';
import { renderVoice } from './voice.js';
import { Kit, level } from './dsp.js';
import { MotorKern } from './engine-core.js';
import './weihnacht-klang.js'; // Winterklänge tragen sich in FX und INSTR ein
import './waffen-klang.js'; // gekaufte Waffen, trägt sich in FX ein
import './waffen-klang-rakete.js'; import './waffen-klang-feuer.js'; import './waffen-klang-strom.js'; import './waffen-klang-luft.js'; // die groben Sachen
export function render(art, a) {
  if (art === 'fx' || art === 'hold') { const r = renderFx(a[0], a[1], art === 'hold'); return r && { ...r, loop: art === 'hold' || !!FX[a[0]].loop }; }
  if (art === 'note') return renderNote(a[0], a[1]);
  if (art === 'voice') return renderVoice(a[0], a[1], a[2]);
  if (art === 'ir') return hall(a[0], a[1]);
  if (art === 'motor') { const sr = 32000, k = new Kit(sr, 3), m = new MotorKern(sr, a[0], a[1] ?? 3), v = new Float32Array(sr / 2), x = new Float32Array(sr * 2.4); m.rpm = .35; m.load = .5; m.run(v, v.length, .35, .5); m.run(x, x.length, .35, .5); return { data: k.loop(x, .4, .2), sr, loop: true }; }
  return null;
}
/** Raumantwort, stereo: strasse (kurz, helle Häuserreflexe), kirche (lang, dunkel ausklingend), platte (Musik). sr muss die Rate der Tonausgabe sein, sonst nimmt der Faltungsknoten sie nicht an */
export function hall(art, sr = 44100) {
  const [t60, f0, f1, pre] = { strasse: [.6, 5200, 1500, .004], kirche: [3.4, 5200, 900, .02], platte: [1.9, 7200, 2200, .014] }[art] ?? [1, 5000, 1500, .01], n = t60 * 1.15, out = [];
  for (let c = 0; c < 2; c++) { const k = new Kit(sr, 11 + c * 7), x = k.noise(n); k.lp(x, (t) => f1 + (f0 - f1) * Math.exp(-t * 5 / t60), .7); k.env(x, (t) => t < pre ? 0 : Math.min(1, (t - pre) * 90 / t60) * Math.exp(-6.9 * (t - pre) / t60)); if (art !== 'platte') { const L = art === 'strasse' ? [.009, .017, .026, .038, .055, .081] : [.024, .041, .067, .09, .13]; for (const [i, t] of L.entries()) { const j = Math.round((t * (1 + (k.r() - .5) * .25)) * sr); x[j] += (i % 2 ? -1 : 1) * (2.6 - i * .35) * (.6 + k.r() * .5); } } k.hp(x, 130); k.fade(x, .0005, n * .2); out.push(x); }
  return { data: out[0], r: out[1], sr };
}

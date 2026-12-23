// Eigene Töne von armbrust und kaercher, live aus WebAudio-Bausteinen. anmelden(ctx) darf beliebig oft gerufen werden.
let R = null, AC = null;
const rausch = (ac) => { if (R && AC === ac) return R; const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; AC = ac; return R = b; };
/** Baukasten: jeder Aufruf hängt einen Klang an out, beginnt nach t Sekunden */
function kasten(ac, out, rate = 1) {
  const T = ac.currentTime + .004, teile = [];
  const huelle = (v, t, an, ab) => { const g = ac.createGain(); g.gain.setValueAtTime(0, T + t); g.gain.linearRampToValueAtTime(v, T + t + an); g.gain.exponentialRampToValueAtTime(.0004, T + t + an + ab); g.connect(out); return g; };
  return {
    ton(f0, f1, v, ab, { t = 0, an = .002, art = 'sine', gleit = ab * .5 } = {}) { const o = ac.createOscillator(); o.type = art; o.frequency.setValueAtTime(f0 * rate, T + t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * rate), T + t + gleit); o.connect(huelle(v, t, an, ab)); o.start(T + t); o.stop(T + t + an + ab + .05); teile.push(o); return this; },
    zisch(art, f0, f1, q, v, ab, { t = 0, an = .001 } = {}) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = rausch(ac); f.type = art; f.Q.value = q; f.frequency.setValueAtTime(f0, T + t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), T + t + ab); s.connect(f).connect(huelle(v, t, an, ab)); s.start(T + t, Math.random() * 1.2); s.stop(T + t + an + ab + .05); teile.push(s); return this; },
    /** nachschwingender Bolzen: Brummen, dessen Lautstärke flattert */
    zitter(f, v, ab, { t = 0, takt = 27 } = {}) { const o = ac.createOscillator(), a = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(), tp = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, T + t); o.frequency.linearRampToValueAtTime(f * .86, T + t + ab); l.frequency.setValueAtTime(takt, T + t); l.frequency.linearRampToValueAtTime(takt * .72, T + t + ab); a.gain.value = .5; lg.gain.value = .5; l.connect(lg).connect(a.gain); tp.type = 'lowpass'; tp.frequency.value = 900; o.connect(tp).connect(a).connect(huelle(v, t, .003, ab)); for (const x of [o, l]) { x.start(T + t); x.stop(T + t + ab + .06); teile.push(x); } return this; },
    ende: () => ({ stop() { for (const x of teile) try { x.stop(); } catch { /* schon aus */ } } }),
  };
}
const KLANG = {
  'ab-schuss': (k) => k.ton(170, 58, .9, .16).ton(92, 60, .5, .22, { art: 'triangle' }).zisch('bandpass', 2600, 500, .9, .75, .07).zitter(118, .22, .22, { takt: 41 }).zisch('highpass', 3200, 5200, .7, .16, .22, { t: .02, an: .03 }),
  'ab-leer': (k) => k.zisch('bandpass', 1500, 1200, 5, .35, .03).ton(900, 700, .12, .03),
  'ab-ratsche': (k) => { for (let i = 0; i < 6; i++) k.zisch('bandpass', 1900 + i * 90, 1500, 6, .4, .028, { t: i * .085 }).ton(420 + i * 18, 300, .13, .03, { t: i * .085 }); return k.zisch('bandpass', 1100, 700, 3, .8, .05, { t: .56 }).ton(240, 130, .3, .07, { t: .56 }); },
  'ab-stroh': (k) => k.zisch('lowpass', 900, 220, .7, 1, .13).ton(120, 55, .75, .13).zisch('highpass', 3500, 2600, .7, .13, .16, { t: .01 }).zitter(105, .1, .22, { t: .02 }),
  'ab-holz': (k) => k.ton(330, 250, .55, .07, { art: 'triangle' }).ton(780, 640, .22, .04).zisch('bandpass', 1700, 900, 1.2, .8, .045).ton(105, 62, .5, .1).zitter(150, .34, .5, { t: .02 }),
  'ab-apfel': (k) => k.zisch('bandpass', 2400, 900, 1.1, .9, .07).zisch('bandpass', 1300, 500, 2, .8, .13, { t: .03 }).ton(300, 90, .35, .1).zisch('highpass', 4200, 2500, .7, .3, .1, { t: .05 }),
  'ab-ring': (k) => k.ton(1318, 1316, .4, .7).ton(1976, 1974, .22, .5, { t: .05 }).ton(2637, 2635, .2, .6, { t: .1 }).zisch('bandpass', 3500, 6500, 1, .1, .15),
  'ab-knacks': (k) => { k.zisch('bandpass', 900, 380, 1.5, 1.1, .12).ton(210, 90, .6, .12, { art: 'triangle' }); for (let i = 0; i < 5; i++) k.zisch('bandpass', 1400 + Math.random() * 1800, 900, 5, .5, .025, { t: .02 + Math.random() * .16 }); return k; },
  'ab-herz': (k) => k.ton(62, 40, 1, .13).ton(54, 36, .7, .15, { t: .17 }),
  'ab-atem': (k) => k.zisch('bandpass', 700, 1500, 1.3, .3, .3, { an: .14 }),
  'ab-aus': (k) => k.zisch('bandpass', 1300, 520, 1.1, .34, .45, { an: .05 }),
  'ab-trommel': (k) => k.ton(118, 72, 1, .22).zisch('lowpass', 700, 200, .8, .5, .1).zisch('bandpass', 2300, 1800, .8, .12, .07),
};
export { KLANG, kasten, rausch };
export function anmelden(ctx, liste = KLANG) { for (const [n, f] of Object.entries(liste)) ctx.audio.register?.(n, (ac, out, o) => f(kasten(ac, out, o?.rate ?? 1), ac, out)?.ende?.() ?? {}); }

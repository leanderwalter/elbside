// Klänge für "laternen": Spieluhrton je Laterne, singender Nachtwächter (Formantsynthese), Puste, Glut. Meldet sich über ctx.audio.register an.
const VOK = { a: [730, 1090, 2440], e: [480, 1840, 2480], i: [290, 2200, 2950], o: [500, 840, 2410], u: [320, 800, 2240], ä: [600, 1700, 2450], n: [280, 1200, 2300] };
const huelle = (p, t, spitze, an, ab) => { p.setValueAtTime(0, t); p.linearRampToValueAtTime(spitze, t + an); p.exponentialRampToValueAtTime(.0001, t + ab); };
let rausch; const noise = (ac) => { if (!rausch || rausch.sampleRate !== ac.sampleRate) { rausch = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = rausch.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(); s.buffer = rausch; s.loop = true; return s; };
const wahl = (o, k, v) => o?.[k] ?? o?.opt?.[k] ?? v;
export function klaenge(ctx) {
  if (ctx.audio.__laternen) return; try { ctx.audio.__laternen = true; } catch { /* egal */ }
  const R = (n, f) => ctx.audio.register?.(n, (ac, out, o) => { try { return f(ac, out, o ?? {}); } catch (e) { console.warn('[laternen] Ton', n, e); } });
  // Spieluhr: zwei Sinusse mit kurzem Anschlag. rate = Tonhöhe relativ zu C5
  R('laternenton', (ac, out, o) => { const t = ac.currentTime + .001, f = 523.25 * wahl(o, 'ton', wahl(o, 'rate', 1)); for (const [m, v, d] of [[1, .22, 1.1], [2.005, .09, .55], [4.02, .035, .16]]) { const s = ac.createOscillator(), g = ac.createGain(); s.frequency.value = f * m; huelle(g.gain, t, v, .004, d); s.connect(g).connect(out); s.start(t); s.stop(t + d + .05); } });
  // warmer Akkord, wenn eine Gasse leuchtet
  R('laternenakkord', (ac, out, o) => { const t = ac.currentTime, b = wahl(o, 'ton', 1), l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(300, t); l.frequency.linearRampToValueAtTime(1800, t + .5); l.frequency.linearRampToValueAtTime(400, t + 2.6); l.connect(out); for (const m of [.5, 1, 1.26, 1.5, 2]) for (const d of [-4, 4]) { const s = ac.createOscillator(), g = ac.createGain(); s.type = 'sawtooth'; s.frequency.value = 261.63 * b * m; s.detune.value = d; huelle(g.gain, t, .035, .18, 2.7); s.connect(g).connect(l); s.start(t); s.stop(t + 2.8); } });
  // Nachtwächterstimme. o.f Hz, o.d Dauer, o.v Vokal, o.schief 0..1
  R('waechterstimme', (ac, out, o) => {
    const t = ac.currentTime + .005, f = wahl(o, 'f', 196), d = wahl(o, 'd', .34), v = VOK[wahl(o, 'v', 'a')] ?? VOK.a, sch = wahl(o, 'schief', 0), q = ac.createOscillator(), vib = ac.createOscillator(), vg = ac.createGain(), sum = ac.createGain(), h = noise(ac), hg = ac.createGain();
    q.type = 'sawtooth'; q.frequency.setValueAtTime(f * (sch ? 1.02 : .94), t); q.frequency.exponentialRampToValueAtTime(f, t + .05); if (sch) { q.frequency.setValueAtTime(f, t + .08); q.frequency.exponentialRampToValueAtTime(f * (sch > .6 ? 1.62 : .84), t + d * .7); } vib.frequency.value = sch ? 9 : 5.6; vg.gain.value = f * (sch ? .05 : .013); vib.connect(vg).connect(q.frequency); hg.gain.value = .05; h.connect(hg).connect(sum);
    v.forEach((c, i) => { const b = ac.createBiquadFilter(), g = ac.createGain(); b.type = 'bandpass'; b.frequency.value = c; b.Q.value = [7, 10, 12][i]; g.gain.value = [1.5, .85, .35][i]; q.connect(b); h.connect(hg); b.connect(g).connect(sum); });
    const lp = ac.createGain(); lp.gain.setValueAtTime(0, t); lp.gain.linearRampToValueAtTime(.55, t + .035); lp.gain.setValueAtTime(.55, t + d * .72); lp.gain.linearRampToValueAtTime(.0001, t + d); sum.connect(lp).connect(out); for (const s of [q, vib, h]) { s.start(t); s.stop(t + d + .03); }
  });
  // Foomp: Gas zündet
  R('gaszuendung', (ac, out, o) => { const t = ac.currentTime, k = wahl(o, 'wucht', 1), s = noise(ac), b = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createOscillator(), pg = ac.createGain(); b.type = 'lowpass'; b.frequency.setValueAtTime(2600, t); b.frequency.exponentialRampToValueAtTime(260, t + .3 * k); huelle(g.gain, t, .5 * k, .012, .38 * k); s.connect(b).connect(g).connect(out); s.start(t); s.stop(t + .5 * k); p.frequency.setValueAtTime(170, t); p.frequency.exponentialRampToValueAtTime(46, t + .22 * k); huelle(pg.gain, t, .5 * k, .006, .3 * k); p.connect(pg).connect(out); p.start(t); p.stop(t + .4 * k); });
  // Gas strömt (Schleife)
  R('gaszischen', (ac, out) => { const s = noise(ac), b = ac.createBiquadFilter(), g = ac.createGain(); b.type = 'bandpass'; b.frequency.value = 3600; b.Q.value = .8; g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(.12, ac.currentTime + .7); s.connect(b).connect(g).connect(out); s.start(); return { stop: () => { try { s.stop(); } catch { /* schon aus */ } } }; });
  R('auspusten', (ac, out) => { const t = ac.currentTime, s = noise(ac), b = ac.createBiquadFilter(), g = ac.createGain(); b.type = 'bandpass'; b.Q.value = 1.1; b.frequency.setValueAtTime(900, t); b.frequency.exponentialRampToValueAtTime(300, t + .35); huelle(g.gain, t, .5, .04, .42); s.connect(b).connect(g).connect(out); s.start(t); s.stop(t + .5); });
  R('kichern', (ac, out, o) => { const t = ac.currentTime, n = 5; for (let i = 0; i < n; i++) { const a = t + i * .095, q = ac.createOscillator(), b = ac.createBiquadFilter(), g = ac.createGain(); q.type = 'sawtooth'; const f = (430 + (i % 2) * 60 - i * 14) * wahl(o, 'hoch', 1); q.frequency.setValueAtTime(f, a); q.frequency.exponentialRampToValueAtTime(f * 1.25, a + .05); b.type = 'bandpass'; b.frequency.value = 2300; b.Q.value = 3; huelle(g.gain, a, .3, .012, .085); q.connect(b).connect(g).connect(out); q.start(a); q.stop(a + .1); } });
}
/** Tonhöhe: Halbtöne über C5 */
export const ht = (n) => 2 ** (n / 12);
export const MELODIE = [0, 4, 7, 12, 9, 7, 4, 7, 5, 9, 12, 9, 7, 4, 2, -5];
/** Rufe zur vollen Stunde: [Silbe, Vokal, Halbton über G3, Zeitpunkt in Schlägen, Länge] */
export const RUFE = [
  { titel: 'Neun Uhr', schlag: .5, text: [['Hört,', 'o', 0, 0, 1], ['ihr', 'i', 5, 1, 1], ['Leut,', 'o', 5, 2, 1], ['und', 'u', 9, 3, 1], ['lasst', 'a', 7, 4, 1], ['euch', 'o', 5, 5, 1], ['sa', 'a', 7, 6, 1], ['gen!', 'e', 9, 7, 1.8]] },
  { titel: 'Zehn Uhr', schlag: .46, text: [['Uns', 'u', 5, 0, .5], ['re', 'e', 5, .5, .5], ['Glock', 'o', 9, 1, 1], ['hat', 'a', 7, 2.5, .5], ['zehn', 'e', 5, 3, 1], ['ge', 'e', 4, 4, .5], ['schla', 'a', 7, 4.5, 1], ['gen!', 'e', 5, 6, 1.8]] },
  { titel: 'Elf Uhr', schlag: .42, text: [['Elf', 'e', 9, 0, .5], ['Uhr!', 'u', 9, .5, 1], ['Legt', 'e', 7, 2, .5], ['weg', 'e', 5, 2.5, .5], ['das', 'a', 7, 3, .5], ['Han', 'ä', 9, 3.5, 1], ['dy', 'i', 5, 4.5, .5], ['jetzt!', 'e', 12, 5.5, 2]] },
];

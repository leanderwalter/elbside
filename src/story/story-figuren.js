// Besetzung der Geschichte (docs/GESCHICHTE.md) und die gemurmelten Stimmen. Unbekannte Namen gehen auch: s.npc('Frau Winkler', { outfit: 'magd', seed: 7 }).
export const FIGUREN = {
  kaethe: { name: 'Käthe', voll: 'Käthe Bornemann', outfit: 'oma', female: true, seed: 11, age: 78, height: 1.6, ton: 1.12, tempo: .95 },
  jona: { name: 'Jona', voll: 'Jona Krüger', outfit: 'alltag', seed: 22, age: 24, ton: 1.02, tempo: 1.35 },
  philine: { name: 'Philine', voll: 'Philine Schwarzer', outfit: 'anzug', female: true, seed: 33, age: 36, ton: 1.3, tempo: 1.12 },
  tetzlaff: { name: 'Tetzlaff', voll: 'Dr. Gernot Tetzlaff', outfit: 'anzug', seed: 44, age: 52, ton: .86, tempo: 1 },
  rike: { name: 'Rike', voll: 'Rike Anker', outfit: 'kapitaen', female: true, seed: 55, age: 41, ton: 1.08, tempo: .9 },
  bolle: { name: 'Bolle', voll: 'Polizeihauptmeister Bolle', outfit: 'polizei', seed: 66, age: 58, height: 1.78, ton: .7, tempo: .78 },
  martin: { name: 'Martin', voll: 'Martin, Schwan', tier: true, ton: .6, tempo: 1 },
  du: { name: 'Du', voll: 'Du', outfit: 'alltag', seed: 1, ton: 1, tempo: 1.1 },
  navi: { name: 'Käthe (Telefon)', outfit: 'oma', female: true, seed: 11, ton: 1.12, tempo: .95, telefon: true, bild: 'kaethe' },
};

/** Beschreibung zu einer Kennung oder einem freien Namen */
export function figur(id) {
  if (id && FIGUREN[id]) return FIGUREN[id];
  let h = 7; for (const c of String(id ?? '')) h = h * 31 + c.charCodeAt(0) >>> 0;
  return { name: id ?? '', outfit: 'alltag', seed: h % 997, ton: .8 + h % 60 / 100, tempo: .9 + h % 40 / 100 };
}

/** „Blabla": kurze, weiche Silben statt echter Sprache. Läuft über audio.register, fehlt der Ton, passiert nichts. */
export function stimmen(audio) {
  audio?.register?.('blabla', (ac, out, opt = {}) => {
    const n = Math.min(26, Math.max(2, opt.silben ?? 8)), ton = opt.ton ?? 1, dt = .115 / (opt.tempo ?? 1), t0 = ac.currentTime + .02;
    const osc = ac.createOscillator(), f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), g = ac.createGain(), mix = ac.createGain(); let q = (opt.seed ?? 1) * 7919 + n;
    const rnd = () => (q = (q * 1664525 + 1013904223) >>> 0) / 4294967296;
    osc.type = 'sawtooth'; f1.type = 'bandpass'; f2.type = 'lowpass'; f1.Q.value = 2.2; f2.frequency.value = opt.telefon ? 1500 : 2300; g.gain.value = 0; mix.gain.value = opt.telefon ? .26 : .34;
    osc.connect(f1).connect(f2).connect(g).connect(mix).connect(out);
    for (let i = 0; i < n; i++) { // jede Silbe: kleine Tonhöhe, eigener Vokal, Pause zwischen „Wörtern"
      const t = t0 + i * dt, base = 165 * ton * (1 + .16 * Math.sin(i * .9) - .12 * i / n + (rnd() - .5) * .12 + (i === n - 1 && opt.frage ? .3 : 0));
      osc.frequency.setTargetAtTime(base, t, .012); f1.frequency.setTargetAtTime([420, 620, 900, 1250, 1650][rnd() * 5 | 0], t, .015);
      if (rnd() < .16 && i && i < n - 1) continue; g.gain.setTargetAtTime(.8 + rnd() * .2, t, .01); g.gain.setTargetAtTime(0, t + dt * .55, .018);
    }
    osc.start(t0); osc.stop(t0 + n * dt + .25); return { stop() { try { g.gain.setTargetAtTime(0, ac.currentTime, .02); osc.stop(ac.currentTime + .12); } catch { /* schon aus */ } } };
  });
}

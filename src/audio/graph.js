// Mischpult: Kanäle, Welt-Filter, Hall, Summe mit Kompressor und weicher Begrenzung. Läuft mit AudioContext und OfflineAudioContext.
const DB = (v) => 10 ** (v / 20);
export const lauf = (v) => Math.max(0, Math.min(1.2, v)) ** 1.6;
/** Musikregler: flacher als die anderen, damit die Voreinstellung 0,5 im Menü trägt */
export const musikPegel = (v) => Math.max(0, Math.min(1.2, v)) ** 1.1 * 2.2;
export function buildGraph(ac) {
  const G = (v = 1, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, LP = (f, to) => { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = .3; b.connect(to); return b; };
  // Summe: Kompressor (Chrome gleicht selbst nach, darum vorher leiser), danach Kennlinie, die nie über 0,985 kommt
  const clip = ac.createWaveShaper(), n = 2049, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x) * 1.6; c[i] = Math.sign(x) * (a < .7 ? a : .7 + .285 * Math.tanh((a - .7) / .285)); } clip.curve = c; clip.connect(ac.destination);
  const pre = G(1 / 1.6, clip), comp = ac.createDynamicsCompressor(); comp.threshold.value = -15; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .18; comp.connect(pre);
  const master = G(DB(-3.5), comp), gate = G(1, master), ch = {}; for (const k of ['music', 'effects', 'ambience', 'voices']) ch[k] = G(1, gate); const rede = G(1, ch.voices); // alles Gesprochene, damit die Pause es anhalten kann
  const world = G(1), worldLP = LP(20000, ch.effects); world.connect(worldLP); const amb = G(1), ambLP = LP(20000, ch.ambience); amb.connect(ambLP);
  const duck = G(1, ch.music), music = G(.8, duck), radioLP = LP(7800, duck), radioHP = ac.createBiquadFilter(); radioHP.type = 'highpass'; radioHP.frequency.value = 95; radioHP.connect(radioLP); const radio = G(.8, radioHP);
  const conv = (to, g) => { const v = ac.createConvolver(), o = G(g, to); v.connect(o); return { in: v, out: o }; }, street = conv(worldLP, .55), church = conv(worldLP, 0), plate = conv(music, .5);
  return { ac, clip, comp, master, gate, ch, rede, world, worldLP, amb, ambLP, duck, music, radio, street, church, plate, G, LP };
}
/** weich auf einen Wert ziehen */
export const ease = (p, v, ac, tc = .05) => p.setTargetAtTime(v, ac.currentTime, tc);

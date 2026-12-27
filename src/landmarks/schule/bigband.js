// Die Probe der Schul-Big-Band als Ablauf: Wann wird gespielt, wo ist man im Stück, wie laut hört man es von hier. Der Raum (raum-bigband.js) liest das nur ab. Läuft auch, wenn der Raum nicht gebaut ist, damit man die Band im Treppenhaus und leise draußen am Turm hört.
//   raeume.js lädt probe(ctx, b, schule) und ruft update(dt); ctx.schule.band = { offen, an, t, s, S, stelle, laut, rede, los(ab), reden(text) }
//   Der Ton ist gerechnet (bigband-klang.js im Worker, einmal je Besuch) und liegt auf drei Spuren an drei Orten. Die Uhr des Stücks ist die Uhr der Tonausgabe; ohne Ton läuft es stumm nach der Spielzeit.
import { STUECKE, schlag } from './bigband-noten.js';

export const SPUREN = { holz: [25.6, 29.0, -27.7], blech: [27.3, 29.3, -27.6], rhythmus: [26.9, 28.8, -30.0] }, LEITERIN = 'Frau Quint';
const TURM = [26.3, -27.6], SR = 24000, wahl = (a) => a[Math.random() * a.length | 0];
const SPRUCH = {
  pause: ['Das war sehr gut. Also, der Anfang vom Schluss.', 'Tuba, das letzte Bumm bitte mit uns. Nicht für uns.', 'Zweite Posaune, du bist nicht zu tief. Der Rest ist zu hoch. Trotzdem: Zug rein.', 'Swing heißt: hinten entspannt, vorn wach. Nicht umgekehrt.', 'Trompeten, das war laut. Jetzt noch die richtigen Töne in laut.', 'Wer sich verspielt, spielt es beim nächsten Mal genauso. Dann ist es ein Arrangement.', 'Pianissimo ist kein Nachtisch. Das steht da wirklich.', 'Klarinette, wunderbar. Man hat dich fast gehört.', 'Schlagzeug, du darfst auch mal nicht. Nur so als Idee.', 'Kurz durchatmen, Wasser aus den Klappen, dann noch mal von vorn.'],
  sommer: ['Noch mal „Linoleum in B“. Diesmal alle in B.'], winter: ['Noch mal „Streusalz“. Knirschen soll nur der Titel.', 'Beim Adventskonzert klatschen alle auf eins und drei. Da müssen wir durch.'],
};

class Probe {
  constructor(ctx, b, S) {
    this.ctx = ctx; this.b = b; this.S0 = S; this.art = 'aus'; this.an = false; this.t = 0; this.s = 0; this.S = null; this.rede = 0; this.redeT = 0; this.pause = 3; this.laut = .5; this.stelle = ''; this.puffer = null; this.griffe = []; this.knoten = new Map(); this.takt = 0; this.pegel = 0; this.leise = 0;
    const [x, z] = b.w(...TURM); this.X = x; this.Z = z; this.orte = Object.fromEntries(Object.entries(SPUREN).map(([k, [u, y, v]]) => { const [X, Z] = b.w(u, v); return [k, { x: X, y, z: Z }]; })); const A = ctx.audio;
    for (const k in SPUREN) A?.register?.('bigband_' + k, (ac, out, o) => { // jede Spur steigt an der Stelle ein, an der das Stück gerade ist, auch wenn sie unterwegs aus- und wieder aufwacht
      const P = this.puffer?.[k], ab = o.t - this.t0; if (!P || !this.an || ab > P.duration - .05) return { stop() {} }; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), z = this.dumpf(); f.type = 'lowpass'; f.Q.value = .4; f.frequency.value = z[1]; g.gain.value = z[0]; s.buffer = P; s.connect(f); f.connect(g); g.connect(out); s.start(ab < 0 ? this.t0 : o.t, Math.max(0, ab)); const n = { f, g, ac }; this.knoten.set(k, n); s.onended = () => { f.disconnect(); g.disconnect(); if (this.knoten.get(k) === n) this.knoten.delete(k); }; return { stop: (q = .05) => { try { s.stop(ac.currentTime + q * 1.6); } catch { /* schon aus */ } } };
    });
  }
  get titel() { return this.ctx.edition?.winter ? 'streusalz' : 'linoleum'; }
  get offen() { const h = this.ctx.sky?.hour ?? 12; return h >= 9 && h < 20; }
  /** Andere haben die Bühne: Mission, Spiel, Film, Geschichte */
  get ruhe() { const c = this.ctx; return !!(c.missionen?.lauf || c.story?.active || c.minigames?.active || c.ui.imFilm?.()); }
  // ---------------------------------------------------------------- Ton
  rechnen() {
    const id = this.titel, A = this.ctx.audio; if (this.will === id || !A?.ac) return; this.will = id; this.puffer = null; const fertig = (d) => { if (this.will !== id) return; if (d.err) { console.warn('[bigband]', d.err); return; } const P = {}; for (const k in SPUREN) { P[k] = new AudioBuffer({ length: d[k].length, sampleRate: d.sr, numberOfChannels: 1 }); P[k].copyToChannel(d[k], 0); } P.id = id; this.puffer = P; };
    try { const w = this.arbeiter = new Worker(new URL('./bigband-worker.js', import.meta.url), { type: 'module', name: 'bigband' }); w.onmessage = ({ data }) => { w.terminate(); if (this.arbeiter === w) this.arbeiter = null; fertig(data); }; w.onerror = () => { w.terminate(); if (this.arbeiter === w) this.arbeiter = null; console.warn('[bigband] kein Rechner, die Band spielt stumm'); this.stumm = true; }; w.postMessage({ id, sr: SR }); } catch { this.stumm = true; }
  }
  vergessen() { this.halt(); this.arbeiter?.terminate(); this.arbeiter = null; this.will = null; this.puffer = null; this.stumm = false; }
  /** [Lautstärke, Grenze in Hz] je nachdem, was zwischen Ohr und Band steht */
  dumpf() {
    const S = this.S0, id = S.raum?.id, tür = S.tueren?.liste?.find((t) => t.R?.id === 'N5F')?.offen ?? 0; if (id === 'N5F') return [1, 18000]; if (id === 'FN5') return [.3 + .4 * tür, 850 + 5200 * tür]; if (id === 'NT3') return [.42 + .22 * tür, 700 + 2200 * tür]; if (S.drinnen) return [S.etage >= 4 ? .3 : .12, 480]; return [.42, 620];
  }
  start() {
    const { ctx } = this, A = ctx.audio, id = this.titel; this.S = STUECKE[id]; this.an = true; this.art = 'spielt'; this.t = 0; this.s = 0; this.rede = 0; this.toene = !!(this.puffer?.id === id && A?.live && A.ac?.state === 'running'); if (!this.toene) return; this.t0 = A.ac.currentTime + .12;
    for (const k in SPUREN) this.griffe.push(A.play('bigband_' + k, { pos: this.orte[k], vol: .8, loop: true, ref: 6, max: 62, send: 0 }));
  }
  halt(s = .15) { for (const g of this.griffe) g.stop(s); this.griffe.length = 0; this.an = false; this.toene = false; this.knoten.clear(); }
  /** gleich losspielen (Einsteigen am Triangelpult) */
  los() { if (this.an) return true; if (!this.offen || this.ruhe || !(this.puffer || this.stumm || !this.ctx.audio?.live)) return false; this.start(); return true; }
  sagen(text, sek = 4.4) { this.redeT = sek; this.sprach = true; this.ctx.ui.subtitle?.({ de: LEITERIN }, { de: text }, sek * 1000, { voice: false }); }

  update(dt) {
    const { ctx, S0: S } = this, p = ctx.player?.pos, A = ctx.audio; if (!p) return; const weit = Math.hypot(p.x - this.X, p.z - this.Z); if (this.redeT > 0) this.redeT -= dt; this.rede += ((this.redeT > 0 ? 1 : 0) - this.rede) * Math.min(1, dt * 6);
    if (weit > 85) { if (this.will || this.an) this.vergessen(); this.art = 'aus'; return; } if (weit > 58 && !this.an) return;
    if (!this.offen || this.ruhe) { if (this.an) this.halt(.5); this.art = 'aus'; this.pause = 2.5; return; } if (this.will && this.will !== this.titel) { this.vergessen(); } if (A?.live && !this.stumm) this.rechnen();
    if (this.an) {
      if (this.toene) { const T = A.ac.currentTime - this.t0 - Math.min(.12, A.ac.outputLatency || A.ac.baseLatency || 0); this.t = A.ac.state === 'running' ? Math.max(0, T) : this.t; } else this.t += dt; this.s = schlag(this.S, this.t); let st = ''; for (const q of this.S.stellen) if (q.t <= this.t + .01) st = q.name; this.stelle = st; const l = st === 'Alle' ? 1 : st === 'Solo' || st === 'B' ? .35 : st ? .6 : .3; this.laut += (l - this.laut) * Math.min(1, dt * 1.5);
      if ((this.takt -= dt) < 0) { this.takt = .1; const [v, f] = this.dumpf(); for (const n of this.knoten.values()) { const t = n.ac.currentTime; n.g.gain.setTargetAtTime(v, t, .12); n.f.frequency.setTargetAtTime(f, t, .12); } if (this.toene) { const L = A.L, d = Math.hypot(this.orte.holz.x - L.x, this.orte.holz.y - L.y, this.orte.holz.z - L.z), h = v * 6 / (6 + Math.max(0, d - 6)); this.pegel = h; if (h > .16) A.duck?.(.45, h > .5 ? .06 : .35); } } // Musik und Radio treten zurück, solange die Band wirklich zu hören ist
      if (this.t > this.S.dauer + .3) { this.halt(); this.art = 'pause'; this.pause = 15; this.zahl = 0; } return;
    }
    // Pause: ein, zwei Sätze der Leitung, dann von vorn. Wartet, bis der Ton gerechnet ist
    this.art = 'pause'; this.pause -= dt; const hier = S.raum?.id === 'N5F' || S.raum?.id === 'FN5'; if (hier && this.redeT <= 0 && !ctx.ui._sub && (this.zahl ?? 1) < 2 && this.pause < [12.6, 6.6][this.zahl]) { const L = SPRUCH.pause.concat(ctx.edition?.winter ? SPRUCH.winter : SPRUCH.sommer); let q = wahl(L); while (q === this.letzt) q = wahl(L); this.letzt = q; this.zahl++; this.sagen(q); }
    if (this.pause < 0 && this.redeT <= 0 && (this.puffer || this.stumm || !A?.live)) this.start();
  }
}
export const probe = (ctx, b, S) => S.band = new Probe(ctx, b, S);

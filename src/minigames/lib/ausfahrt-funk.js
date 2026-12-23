// Ausfahrt: Käthe über Funk. Eine Schlange, nie zwei Stimmen zugleich; was zu spät käme, fällt weg. Davor knackt es kurz, danach auch.
const klang = (audio) => {
  if (audio.has?.('ausfahrt:funk')) return; const bau = (lang, laut) => (ac, out) => {
    const n = ac.sampleRate * lang | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) { const t = i / n; d[i] = (Math.random() * 2 - 1) * (t < .08 ? t / .08 : Math.pow(1 - t, 1.4)) * (Math.random() < .5 + .5 * Math.sin(i * .013) ? 1 : .3); }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), k = ac.createOscillator(), g = ac.createGain(), h = ac.createGain(), t = ac.currentTime; s.buffer = b; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = .9; h.gain.value = laut; k.type = 'square'; k.frequency.value = 140; g.gain.setValueAtTime(.2 * laut, t); g.gain.exponentialRampToValueAtTime(.001, t + .02); s.connect(f).connect(h).connect(out); k.connect(g).connect(out); s.start(); k.start(); k.stop(t + .03); return { dur: lang, stop() { try { s.stop(); } catch { /* aus */ } } };
  }; audio.register?.('ausfahrt:funk', bau(.16, .5)); audio.register?.('ausfahrt:aus', bau(.09, .32));
};
export class Funk {
  constructor(ctx) { this.ctx = ctx; this.q = []; this.an = null; this.ruhe = .6; this.zahl = 0; klang(ctx.audio); }
  /** o: vorn (drängelt vor), bis (Streckenlänge, danach verfällt der Satz) */
  sag(wer, text, o = {}) { if (!text) return; const e = { wer, text, bis: o.bis ?? Infinity }; o.vorn ? this.q.unshift(e) : this.q.push(e); }
  update(dt, s) {
    if (this.an) return; if ((this.ruhe -= dt) > 0) return; while (this.q.length && s > this.q[0].bis) this.q.shift(); const e = this.q.shift(); if (!e) return; const { ui, audio } = this.ctx; this.an = e; this.zahl++; this.letzte = e;
    audio.play('ausfahrt:funk', { vol: .5 }); audio.duck?.(1.2, .75); const ms = Math.max(2100, 1150 + e.text.length * 55); Promise.resolve(ui.subtitle(e.wer, e.text, ms, { telefon: true })).then(() => { if (this.an !== e) return; this.an = null; this.ruhe = .55; if (!this.tot) audio.play('ausfahrt:aus', { vol: .4 }); });
  }
  leer() { this.q.length = 0; }
  ende() { this.tot = true; this.leer(); if (this.an) this.ctx.ui.subtitle(null, ''); this.an = null; }
}

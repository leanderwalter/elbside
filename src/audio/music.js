// Spielt die Stücke aus tracks.js: komponiert zwei Takte voraus, holt fehlende Töne aus dem Lager, plant taktweise und blendet nahtlos.
import { Song } from './compose.js';
import { TRACKS } from './tracks.js';
import { INSTR, DRUMS, zone } from './instruments.js';
const VORAUS = 3, WEIT = new Set(['fläche', 'streicher', 'chor', 'orgel']), MITTE = new Set(['bass', 'synthbass', 'sub', 'tuba', 'kick', 'kickweich', 'davul', 'pauke']); // Flächen laufen links und rechts versetzt, Tiefes bleibt in der Mitte
export class Stück {
  constructor(M, def, seed, to) {
    this.M = M; this.def = def; this.song = new Song(def, seed); const { ac, g } = M; this.gain = ac.createGain(); this.gain.gain.value = 0; this.lp = ac.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.lp.Q.value = .4; this.gain.connect(this.lp); this.lp.connect(to); this.bus = {}; this.q = []; this.src = new Set(); this.next = null; this.bars = 0;
    const weg = this.weg = [this.gain, this.lp]; for (const [n, o] of Object.entries(def.mix)) { const b = ac.createGain(), p = ac.createStereoPanner(); weg.push(b, p); b.gain.value = o.g ?? .6; p.pan.value = MITTE.has(n) ? 0 : Math.max(-.85, Math.min(.85, (o.p ?? 0) * 1.9)); b.connect(p); p.connect(this.gain); if (o.r) { const s = ac.createGain(); s.gain.value = o.r; p.connect(s); s.connect(M.send); weg.push(s); } const e = { in: b }; const V = INSTR[n]?.vib; if (V) { e.lfo = ac.createOscillator(); e.lfo.frequency.value = V[0]; e.vib = ac.createGain(); e.vib.gain.value = V[1]; e.lfo.connect(e.vib); e.lfo.start(); } this.bus[n] = e; }
    this.fill();
  }
  /** Takte voraus komponieren und Töne anfordern */
  fill() { while (this.q.length < VORAUS) { const heat = this.M.heat; this.song.heat = heat; const ev = this.song.next(); if (!ev) { this.over = true; break; } this.q.push(ev); for (const e of ev) this.key(e, true); } }
  key(e, ask) { const D = DRUMS[e.ins]; e.z ??= D ? 0 : zone(e.ins, e.m); const k = `n:${e.ins}:${e.z}`; if (ask && !this.M.bank.has(k)) this.M.bank.get(k, 'note', [e.ins, e.z]); return k; }
  get ready() { return this.q.every((ev) => ev.every((e) => this.M.bank.has(this.key(e)))); }
  start(t, fade) { this.next = t; this.gain.gain.setValueAtTime(0, t); this.gain.gain.linearRampToValueAtTime(this.def.g ?? 1, t + fade); const b = this.def.bed; if (b) this.M.bank.load('f:' + b.name + ':0', 'fx', [b.name, 0]).then((e) => { if (this.dead) return; const s = this.M.ac.createBufferSource(), g = this.M.ac.createGain(); s.buffer = e.buf; s.loop = true; g.gain.value = b.g; s.connect(g); g.connect(this.gain); s.start(Math.max(t, this.M.ac.currentTime)); this.src.add(s); }).catch(() => {}); }
  /** plant alles bis zum Zeitpunkt bis */
  tick(now, bis) {
    if (this.next == null || this.finished) return; if (this.q.length && this.next < now - .25) this.next = now + .06; // Aussetzer: im Takt neu ansetzen
    while (this.next < bis) { const ev = this.q.shift(); if (!ev) { this.finished = this.over; break; } for (const e of ev) this.note(e, this.next); this.next += this.song.dur; this.bars++; this.fill(); }
  }
  note(e, t0) {
    const { ac, bank } = this.M, b = bank.get(this.key(e), 'note', [e.ins, e.z]), bus = this.bus[e.ins]; if (!b || !bus) return; const D = DRUMS[e.ins], I = D ? null : INSTR[e.ins], beat = 60 / this.def.bpm, t = t0 + e.b * beat, s = ac.createBufferSource(), g = ac.createGain(), kette = [s]; s.buffer = b.buf; const weit = WEIT.has(e.ins) || !!I?.weit, v = (e.v * e.v * 1.25 + e.v * .12) * (weit && b.loop ? .71 : 1); // Stereo geht ungeschwächt durch den Panner
    if (D) { g.gain.value = v; s.playbackRate.value = 1; s.connect(g); g.connect(bus.in); s.start(t); }
    else { const len = e.l * beat, a = I.a, r = I.r, end = t + Math.max(len, a + .02); s.playbackRate.value = 2 ** ((e.m - e.z) / 12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(a, len * .6)); g.gain.setTargetAtTime(0, end, r * .42); let kopf = s; if (b.loop) { s.loop = true; if (weit) { const z = ac.createBufferSource(); kopf = ac.createChannelMerger(2); z.buffer = b.buf; z.loop = true; z.playbackRate.value = s.playbackRate.value * 1.0012; s.connect(kopf, 0, 0); z.connect(kopf, 0, 1); z.start(t, ((e.m * .37 + .5) % 1) * b.buf.duration * .9); z.stop(end + r * 2.6); this.src.add(z); kette.push(kopf); z.onended = () => { this.src.delete(z); z.disconnect(); }; } } bus.vib?.connect(s.detune);
      if (I.filt) { const f = ac.createBiquadFilter(), [lo, hi, d, q] = I.filt, c = (e.o?.cut ?? 1) * (.45 + e.v * .7); kette.push(f); f.type = 'lowpass'; f.Q.value = q; f.frequency.setValueAtTime(lo + (hi - lo) * c * (I.a > .015 ? .4 : 1), t); if (I.a > .015) f.frequency.linearRampToValueAtTime(lo + (hi - lo) * c, t + .05); f.frequency.setTargetAtTime(lo + (hi - lo) * c * (I.loop ? .5 : .04), t + .05, d); kopf.connect(f); f.connect(g); } else kopf.connect(g);
      g.connect(bus.in); s.start(t, b.loop ? (e.m * .37 % 1) * b.buf.duration * .9 : 0); s.stop(end + r * 2.6); }
    this.src.add(s); s.onended = () => { this.src.delete(s); for (const q of kette) q.disconnect(); bus.vib && !D && (() => { try { bus.vib.disconnect(s.detune); } catch { /* schon weg */ } })(); g.disconnect(); };
  }
  fade(sec) { if (this.dead) return; this.dead = true; const { ac } = this.M, t = ac.currentTime, p = this.gain.gain; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(0, t + sec); this.lp.frequency.setValueAtTime(this.lp.frequency.value, t); this.lp.frequency.exponentialRampToValueAtTime(700, t + sec); this.end = t + sec + .05; }
  kill() { for (const s of [...this.src]) try { s.stop(); } catch { /* nie gestartet */ } this.src.clear(); for (const b of Object.values(this.bus)) { b.lfo?.stop(); b.vib?.disconnect(); } for (const k of this.weg) k.disconnect(); }
}
export class Musik {
  constructor(ac, g, bank, to = g.music) { Object.assign(this, { ac, g, bank, to, send: g.plate.in, heat: .7, cur: null, old: [], n: 0 }); this.since = 0; }
  /** wechselt das Stück; null = Stille */
  play(id, { fade = 1.8, seed } = {}) { const now = this.ac.currentTime; if (this.cur?.def.id === id && (this.cur.def.once || !this.cur.finished)) return; if (this.cur) { this.cur.fade(this.cur.next == null ? .05 : fade); this.old.push(this.cur); this.cur = null; } const d = TRACKS[id]; if (!d) return; const s = this.cur = new Stück(this, d, seed ?? ++this.n, this.to); s.wann = now + (this.old.length ? fade * .55 : .05); s.fadeIn = this.old.length ? fade * .6 : .4; s.not = now + 9; this.since = now; }
  get id() { return this.cur?.def.id ?? null; }
  tick() {
    const now = this.ac.currentTime, c = this.cur; if (c) { if (c.next == null) { if (now >= c.wann && (c.ready || now > c.not)) { c.start(now + .08, d3(c.fadeIn)); this.since = now; } } else c.tick(now, now + .9); if (c.finished && now > c.next + 1.8) { const id = c.def.id; c.fade(1.2); this.old.push(c); this.cur = null; this.onend?.(id); } }
    for (let i = this.old.length - 1; i >= 0; i--) { const o = this.old[i]; if (now < o.end) o.tick(now, Math.min(o.end, now + .9)); else { o.kill(); this.old.splice(i, 1); } }
  }
}
const d3 = (v) => Math.max(.02, v);

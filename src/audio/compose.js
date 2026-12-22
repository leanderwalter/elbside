// Komponieren in Takten: Akkorde, Melodien, Begleitmuster, Improvisation. Reine Rechnung (kein WebAudio), damit man Stücke auch in Node prüfen kann.
// Ein Stück: { id, bpm (Schläge/min), beats (je Takt), sw8/sw16 Swing 0..0.3, mix {instrument: {g, p, r, lp}}, bed {name, g}, form(loop, r) -> [[abschnitt, takte], ...], bar(m) }
import { rng, hash, clamp } from './dsp.js';
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 };
export function midi(s) { if (typeof s === 'number') return s; const m = /^([A-H])([#b]?)(-?\d)$/.exec(s); if (!m) throw new Error('Ton? ' + s); return PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; }
const Q = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], 9: [0, 4, 7, 10, 14], 13: [0, 4, 10, 14, 21], sus4: [0, 5, 7], sus2: [0, 2, 7], '7sus': [0, 5, 7, 10], '9sus': [0, 5, 7, 10, 14], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 69: [0, 4, 7, 9, 14], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], dim: [0, 3, 6], m7b5: [0, 3, 6, 10], '7b9': [0, 4, 7, 10, 13], '7#9': [0, 4, 7, 10, 15], mmaj7: [0, 3, 7, 11], 'maj7#11': [0, 4, 7, 11, 18] };
const CH = new Map();
/** 'F#m7/C#' -> {root (0..11), bass (0..11), iv, pcs} */
export function chord(s) { if (CH.has(s)) return CH.get(s); const m = /^([A-H][#b]?)([^/]*)(?:\/([A-H][#b]?))?$/.exec(s), iv = Q[m?.[2]]; if (!iv) throw new Error('Akkord? ' + s); const pc = (n) => (midi(n + '4') % 12 + 12) % 12, root = pc(m[1]), c = { name: s, root, bass: m[3] ? pc(m[3]) : root, iv, pcs: iv.map((i) => (root + i) % 12) }; CH.set(s, c); return c; }
const ML = new Map();
/** 'D5/1 C#5/.5 -/.5' -> [{b, m, l}] ; Länge gilt weiter, bis eine neue kommt */
export function melody(s) { if (ML.has(s)) return ML.get(s); let b = 0, l = 1; const o = []; for (const t of s.trim().split(/\s+/)) { if (t === '|') continue; const [n, d] = t.split('/'); if (d) l = +d; if (n !== '-') for (const q of n.split('+')) o.push({ b, m: midi(q), l }); b += l; } o.len = b; ML.set(s, o); return o; }
export const SCALE = { dur: [0, 2, 4, 5, 7, 9, 11], moll: [0, 2, 3, 5, 7, 8, 10], dor: [0, 2, 3, 5, 7, 9, 10], mix: [0, 2, 4, 5, 7, 9, 10], penta: [0, 2, 4, 7, 9], pentam: [0, 3, 5, 7, 10], lyd: [0, 2, 4, 6, 7, 9, 11], harm: [0, 2, 3, 5, 7, 8, 11] };
const VEL = { x: 1, X: 1.15, o: .62, g: .32 };

/** ein laufendes Stück: next() liefert die Ereignisse des nächsten Takts */
export class Song {
  constructor(def, seed = 1) { this.def = def; this.r = rng(hash(def.id) + seed * 31); this.beats = def.beats ?? 4; this.loop = 0; this.n = 0; this.heat = .7; this.s = {}; this.plan(); }
  plan() { this.form = this.def.form(this.loop, this.r); this.fi = 0; this.i = 0; }
  /** Dauer eines Takts in s */
  get dur() { return this.beats * 60 / this.def.bpm; }
  next() {
    if (this.over) return null; const [sec, len] = this.form[this.fi]; this.sec = sec; this.len = len; this.ev = []; this.last = this.i === len - 1; this.nextSec = this.last ? this.form[this.fi + 1]?.[0] ?? (this.def.once ? null : this.form[0][0]) : sec;
    this.def.bar(this); const ev = this.ev; this.i++; this.n++; if (this.i >= len) { this.i = 0; this.fi++; if (this.fi >= this.form.length) { if (this.def.once) this.over = true; else { this.loop++; this.plan(); } } } return ev;
  }
  rnd(a = 0, b = 1) { return a + this.r() * (b - a); }
  chance(p) { return this.r() < p; }
  pick(a) { return a[this.r() * a.length | 0]; }
  /** Schlag mit Swing */
  at(b) { const s8 = this.def.sw8, s16 = this.def.sw16, w = (p, s) => p < .5 ? p * (1 + s) : .5 + s / 2 + (p - .5) * (1 - s); if (s8) { const i = Math.floor(b); return i + w(b - i, s8); } if (s16) { const i = Math.floor(b * 2); return (i + w(b * 2 - i, s16)) / 2; } return b; }
  /** ein Ton. o: {p Stereolage, a Anschlag s, cut Filterfaktor} */
  note(ins, b, m, l = 1, v = .7, o) { if (b < 0 || v <= 0) return; const hum = this.def.hum ?? .006; this.ev.push({ ins, b: Math.max(0, this.at(b) + (this.r() - .5) * hum * 2 * this.def.bpm / 60), m: midi(m), l: Math.max(.08, l), v: v * (.93 + this.r() * .14), o }); }
  mel(ins, s, v = .7, o = {}) { for (const e of melody(s)) this.note(ins, e.b + (o.at ?? 0), e.m + (o.up ?? 0), e.l * (o.leg ?? .96), v * (e.b % 1 === 0 ? 1 : .9), o); }
  /** zweite Stimme: nächster Akkordton unter der Melodie, mindestens iv Halbtöne tiefer */
  second(ins, s, ch, v = .5, iv = 3) { for (const e of melody(s)) { const c = typeof ch === 'function' ? ch(e.b) : ch; let m = e.m - iv; while (!c.pcs.includes((m % 12 + 12) % 12)) m--; this.note(ins, e.b, m, e.l * .95, v); } }
  drum(d, b, v = .8) { if (v > 0) this.note(d, b, 60, .1, v); }
  /** Schlagmuster, gleichmäßig über den Takt verteilt: 'x..o..x.' */
  pat(d, s, v = .8) { const q = s.replace(/[\s|]/g, ''), st = this.beats / q.length; for (let i = 0; i < q.length; i++) if (VEL[q[i]]) this.drum(d, i * st, v * VEL[q[i]]); }
  /** Akkord in enger Lage um c (MIDI), n Töne, ohne Grundton falls voll genug */
  voic(ch, c = 60, n = 4) { let p = [...ch.pcs]; if (p.length > n) p = p.filter((x, i) => i !== 0); if (p.length > n) p = p.filter((x) => x !== (ch.root + 7) % 12); return p.slice(0, n).map((x) => { let m = Math.round((c - x) / 12) * 12 + x; if (m > c + 6) m -= 12; return m; }).sort((a, b) => a - b); }
  /** Akkord anschlagen; strum = Sekunden zwischen den Tönen */
  chd(ins, b, ch, l = 1, v = .5, { c = 60, n = 4, strum = 0, o } = {}) { const s = strum * this.def.bpm / 60; this.voic(ch, c, n).forEach((m, i) => this.note(ins, b + i * s, m, l, v * (i ? .9 : 1), o)); }
  /** Basston einer Tonklasse ab lo */
  bn(pc, lo = 28) { let m = lo - lo % 12 + pc; while (m < lo) m += 12; return m; }
  /** Zerlegung nach Muster, z. B. '0 2 1 3' = Akkordtöne von unten, '3+' = Oktave höher, '.' Pause */
  arp(ins, ch, pat, step, { b = 0, c = 60, n = 4, v = .5, l = 1.4 } = {}) { const V = this.voic(ch, c, n); pat.trim().split(/\s+/).forEach((q, i) => { if (q === '.') return; const up = q.endsWith('+') ? 12 : q.endsWith('-') ? -12 : 0, k = parseInt(q); this.note(ins, b + i * step, V[k % V.length] + up + 12 * Math.floor(k / V.length), step * l, v * (i % 2 ? .86 : 1)); }); }
  /** improvisierter Takt: schrittweise Linie, betonte Zeiten auf Akkordtönen, Motive kehren wieder. ch(b) -> Akkord */
  solo(ins, ch, { key = 0, scale = 'dur', lo = 67, hi = 86, dens = .6, v = .6, rhy, leg = .92, o } = {}) {
    const S = this.s['solo' + ins] ??= { m: (lo + hi) >> 1, dir: 1 }, sc = SCALE[scale], ok = (m) => sc.includes(((m - key) % 12 + 12) % 12), cf = typeof ch === 'function' ? ch : () => ch;
    if (!S.motif || this.i % 2 === 0 && this.chance(.6)) { const R = rhy ?? (this.beats === 6 ? ['2 1 2 1', '3 1 1 1', '3 3', '1 1 1 3', '4 1 1', '2 1 3'] : ['1 .5 .5 1 1', '1.5 .5 2', '.5 .5 1 2', '1 1 .5 .5 1', '1.5 .5 1 1', '3 .5 .5', '.5 .5 .5 .5 2', '2 1.5 .5']); S.motif = this.pick(R).split(' ').map((d) => ({ d: +d, st: this.pick([-2, -1, -1, 1, 1, 2, 0]), rest: !this.chance(.55 + dens * .45) })); }
    let b = 0; const end = this.i % 4 === 3; for (const [j, q] of S.motif.entries()) { const strong = b % (this.beats === 6 ? 3 : 2) === 0, c = cf(b); let m = S.m, st = q.st; if (m > hi - 3) st = -Math.abs(st || 1); if (m < lo + 3) st = Math.abs(st || 1); for (let k = Math.abs(st); k > 0;) { m += Math.sign(st); if (ok(m)) k--; }
      if (strong || q.d >= 1.5) { let best = m, bd = 99; for (let t = m - 5; t <= m + 5; t++) if (c.pcs.includes((t % 12 + 12) % 12)) { const d = Math.abs(t - m) + (t === S.m ? .8 : 0); if (d < bd) { bd = d; best = t; } } m = best; } else if (!ok(m)) m += c.pcs.includes(((m + 1) % 12 + 12) % 12) ? 1 : -1;
      m = clamp(m, lo - 2, hi + 2); if (end && j === S.motif.length - 1 && this.chance(.7)) { b += q.d; S.m = m; continue; } if (!q.rest) this.note(ins, b, m, q.d * leg, v * (strong ? 1 : .86), o); S.m = m; b += q.d; }
  }
}

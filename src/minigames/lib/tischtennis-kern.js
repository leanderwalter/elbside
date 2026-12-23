// Spielregeln, Gegner und Rundlauf für Tischtennis. Reine Logik ohne three.js, damit sie auch in Node läuft (Eichung der Medaillen mit einem Bot).
// Kern.update(dt, eingabe) rechnet weiter und legt Ereignisse in kern.ev ab, die Ansicht (games/tischtennis.js) macht daraus Bild und Ton.
import { HL, HW, TY, H, R, flight, shoot, serve, contact } from './tischtennis-physik.js';
const { min, max, abs, hypot, sign, PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
export const ZIEL = 7;
/** Zeitfenster in Sekunden (echt): zu früh / zu spät je Güte 3 perfekt, 2 gut, 1 geht so, 0 Notschlag */
export const FENSTER = { früh: [.05, .11, .18, .28], spät: [.05, .1, .15, .21] };

/** Gegner. t0 Anfangstempo, run Laufweg m/s, err Fehlerquote, pop hohe Bälle, slice/smash Neigung, eck Platzierung, lies liest Muster */
export const GEGNER = [
  { id: 'ole', name: 'Ole', info: '5b, spielt gern hoch', t0: .64, run: 1.45, err: .085, pop: .32, slice: .08, smash: .2, eck: .35, lies: 0, punkte: 2 },
  { id: 'frieda', name: 'Frieda', info: '9a, schneidet alles an', t0: .71, run: 1.9, err: .032, pop: .14, slice: .68, smash: .55, eck: .7, lies: .35, punkte: 2 },
  { id: 'notnagel', name: 'Herr Notnagel', info: 'Sport und Geo, haut drauf', t0: .78, run: 2.15, err: .02, pop: .12, slice: .1, smash: .95, eck: .8, lies: .5, punkte: 2 },
  { id: 'martin', name: 'Martin', info: 'Stadtführer in der Mittagspause', t0: .84, run: 2.5, err: .014, pop: .12, slice: .38, smash: .95, eck: .95, lies: .85, punkte: 1 },
];
/** Mitläufer im Rundlauf */
const KINDER = [{ id: 'emil', name: 'Emil' }, { id: 'mia', name: 'Mia' }, { id: 'kalle', name: 'Kalle' }, { id: 'jule', name: 'Jule' }];

// --- Laufbahn um die Platte: s = 0 Mitte Südende, gegen den Uhrzeigersinn (Ost, Nord, West) ---
const ZE = HL + .56, XE = HW + .74, CR = .85, ga = XE - CR, gb = 2 * (ZE - CR), qa = PI / 2 * CR; export const LEN = 4 * ga + 2 * gb + 4 * qa;
export function bahn(s, off = 0, o = {}) {
  s = ((s % LEN) + LEN) % LEN; let x, z, h; const S = [ga, qa, gb, qa, 2 * ga, qa, gb, qa, ga]; let k = 0; while (k < 8 && s > S[k]) s -= S[k++]; const a = s / CR, c = CR + off, sn = Math.sin(a), cs = Math.cos(a), X = XE + off, Z = ZE + off, gx = ga, gz = ZE - CR;
  if (k === 0) { x = s; z = Z; h = -PI / 2; } else if (k === 1) { x = gx + sn * c; z = gz + cs * c; h = -PI / 2 + a; } else if (k === 2) { x = X; z = gz - s; h = 0; } else if (k === 3) { x = gx + cs * c; z = -gz - sn * c; h = a; }
  else if (k === 4) { x = gx - s; z = -Z; h = PI / 2; } else if (k === 5) { x = -gx - sn * c; z = -gz - cs * c; h = PI / 2 + a; } else if (k === 6) { x = -X; z = -gz + s; h = PI; } else if (k === 7) { x = -gx - cs * c; z = gz + sn * c; h = PI + a; } else { x = -gx + s; z = Z; h = -PI / 2; }
  o.x = x; o.z = z; o.h = h; return o;
}
const endS = (side) => side > 0 ? 0 : LEN / 2, B = {};
/** Plätze für Ranzen auf der Bahn */
const RANZEN = [LEN * .25, LEN * .75, LEN * .19, LEN * .69, LEN * .31];

export class Kern {
  constructor(o = {}) {
    this.rnd = o.rnd ?? Math.random; this.ev = []; this.t = 0; this.points = 0; this.phase = 'duell'; this.sub = 'warten'; this.wait = 1.2; this.score = [0, 0]; this.gi = 0; this.gp = 0; this.total = 0; this.rally = 0; this.tempo = .6; this.stat = { schlag: 0, perfekt: 0, smash: 0, längste: 0, raus: 0, abschuss: 0 };
    const f = (id, name, side, x, z, pr) => ({ id, name, side, x, z, h: side > 0 ? 0 : PI, v: 0, vx: 0, vz: 0, y: 0, vy: 0, pr, swing: null, mood: '', plan: null, out: false });
    this.me = f('du', 'Du', 1, 0, ZE); this.opp = GEGNER.map((p) => f(p.id, p.name, -1, 0, -ZE, p)); this.kids = KINDER.map((p) => f(p.id, p.name, -1, 0, -ZE, null)); this.figs = [this.me, ...this.opp, ...this.kids];
    this.ball = { on: false, x: 0, y: 1, z: 0, s: 0, t: 0, fl: null, by: null, to: null, c: null, tc: 0, k: 0, legal: false, serve: false, stroke: '', q: 2 }; this.aim = { x: 0, y: 0 }; this.lern = { top: [.6, 1], slice: [.6, 1], l: [.6, 1], r: [.6, 1] }; this.gew = 0; this.hab = 0; this.press = 0; this.leben = 3; this.hektik = 0; this.mono = 0; this.art1 = ''; this.finte = false; this.doppelt = false; this.bags = []; this.ends = { 1: [], '-1': [] };
    this.platz(); this.gegner(0, true); this.aufschlag(this.me);
  }
  emit(t, o = {}) { this.ev.push({ t, ...o }); }
  plus(n, text, f) { this.points += n; this.emit('plus', { n, text, x: f?.x ?? this.ball.x, y: 1.5, z: f?.z ?? this.ball.z }); }
  get foe() { return this.phase === 'duell' ? this.opp[this.gi] : this.phase === 'finale' ? this.fin : null; }
  /** Zuschauerplätze */
  platz() { const p = [[2.9, -2.2], [3.2, -1.1], [3.1, .1], [-3.1, -1.6], [-3.3, -.4], [-3.75, -2.75], [2.75, -3.4], [1.65, -4.25]]; let i = 0; for (const f of this.figs) if (f !== this.me) { const [x, z] = p[i++]; f.home = { x, z, h: Math.atan2(x, z) }; f.x = x; f.z = z; f.h = f.home.h; f.role = 'zuschauer'; } }
  gegner(i, first) { const o = this.opp[this.gi]; if (!first) { o.role = 'zuschauer'; o.swing = null; } this.gi = i; this.gp = 0; const n = this.opp[i]; n.role = 'spieler'; n.side = -1; n.müde = 0; this.mono = 0; this.finte = false; this.emit('gegner', { f: n, i }); }

  // --- Ballwechsel ---
  aufschlag(f) { const b = this.ball; this.sub = 'aufschlag'; this.server = f; this.toss = -1; b.on = true; b.fl = null; b.by = f; b.to = null; b.c = null; b.stroke = ''; b.tot = false; this.rally = 0; this.gew += (this.hab - this.gew) * .5; this.wait = f === this.me ? (this.phase === 'rundlauf' ? 3 : 9) : (this.rnd() * .25 + .55); this.press = 0; this.hektik = 0; this.trödel = false; this.ready = null; for (const g of this.figs) g.plan = null; this.emit('aufschlag', { f }); }
  tempoFür() { const h = this.rally; return this.phase === 'duell' ? min(1.12, this.opp[this.gi].pr.t0 + h * .026) : this.phase === 'finale' ? min(1.04, .74 + h * .02) : min(1.02, .62 + this.stat.raus * .045 + h * .012); }
  hand(f, o) { const s = f.side; o.x = f.x + s * .24; o.y = 1.02; o.z = f.z - s * .4; }
  /** Schlag von f. art top|slice|smash, q Güte 0..3, tx/tz Ziel (tz positiv = Tiefe auf der anderen Seite), fehl: '' | netz | aus | hoch */
  schlag(f, art, q, tx, tz, fehl = '') {
    const b = this.ball, d = -f.side, heat = min(1, this.rally / 14), rn = (a) => (this.rnd() * 2 - 1) * a, ser = b.serve = this.sub === 'aufschlag', o = { x: b.x, y: b.y, z: b.z, q: 0 }; let r;
    const err = [.2, .14, .07, .03][q]; o.tx = clamp(tx + rn(err), -HW + .07, HW - .07); o.tz = d * clamp(tz + rn(err), .42, HL - .1);
    if (ser) { o.s = art === 'slice' ? -170 : art === 'smash' ? 210 : 180; o.tz = d * (art === 'slice' ? .8 : 1); r = serve(o) ?? shoot({ ...o, tf: .5 }); }
    else {
      if (art === 'top') { o.s = q > 1 ? 290 : 170; o.tf = mix(.46, .385, heat) * [1.3, 1.16, 1, .95][q]; } else if (art === 'slice') { o.s = q > 1 ? -230 : -130; o.tf = [.62, .57, .52, .5][q]; o.clear = q === 3 ? .03 : .05; } else { o.s = 70; o.tf = o.tfMax = .225; o.clear = -9; o.tz = d * (HL - .24 + rn(.05)); }
      if (fehl === 'hoch') { o.s = art === 'slice' ? -60 : 10; o.tf = .7 + this.rnd() * .06; o.tz = d * mix(.7, 1.02, this.rnd()); o.tx *= .5; }
      if (fehl === 'aus') { if (this.rnd() < .6) o.tz = d * (HL + .16 + this.rnd() * .5); else o.tx = (sign(o.tx) || 1) * (HW + .1 + this.rnd() * .2); }
      r = shoot(o); if (fehl === 'netz') for (let k = 0; k < 30; k++) { if (flight(r.b, .8, 1).ev[0]?.k === 'netz') break; r.b.vy -= .16; }
    }
    b.vor = b.by; b.vorQ = b.stroke === 'smash' ? 4 : b.q; b.fl = flight(r.b, 3.2); b.t = 0; b.k = 0; b.by = f; b.stroke = art; b.q = q; b.legal = false; b.own = 0; b.s = o.s; this.rally++; f.schläge = (f.schläge ?? 0) + 1; this.tempo = this.tempoFür(); if (art === 'slice') this.tempo *= .97; this.stat.längste = max(this.stat.längste, this.rally); this.sub = 'spiel'; this.lost = 0; this.ready = null;
    f.swing = { art, k: 0, back: f.rh === false, x: b.x, y: b.y, z: b.z, hit: true }; this.emit('schlag', { f, art, q, x: b.x, y: b.y, z: b.z, fehl, serve: ser });
    this.wechsel(f); const n = b.to; b.c = n ? contact(b.fl, n.side) : null; b.tc = b.c ? b.c.i * H : 9; if (n) this.plan(n);
    this.press = f === this.me ? [-.03, -.01, .015, .05][q] + (art === 'smash' ? [.2, .35, .5, .62][q] : art === 'top' && q === 3 ? .03 : 0) : 0;
    const land = b.fl.ev.find((e) => (e.k === 'tisch' || e.k === 'kante') && sign(e.z) === d); b.land = land ? { x: land.x, z: land.z, t: land.i * H } : null;
  }
  /** wer ist als Nächster dran? Im Rundlauf wandert der Schläger ans andere Ende. */
  wechsel(f) {
    const b = this.ball; if (this.phase === 'rundlauf') { const a = this.ends[f.side]; a.splice(a.indexOf(f), 1); f.side = -f.side; this.ends[f.side].push(f); f.rennt = true; f.sG = null; b.to = this.ends[f.side][0]; }
    else b.to = f === this.me ? this.foe : this.me;
  }
  /** Laufziel und Absicht für den Empfänger */
  plan(f) {
    const b = this.ball, c = b.c; if (!c) { f.plan = null; return; } const s = f.side, rx = (c.x - f.x) * s; let rh = rx > -.1; if (f !== this.me && f.pr == null) rh = true; f.rh = rh; const off = rh ? .44 : -.26;
    f.plan = { x: c.x - s * off, z: s * max(HL + .3, abs(c.z) + .34), rh, at: this.t, react: f === this.me ? .06 : .24 - .1 * (f.pr?.lies ?? .4) + (this.finte ? .14 : 0) }; if (f !== this.me && this.phase !== 'rundlauf') f.plan.need0 = abs(f.plan.x - f.x); f.warn = false;
    if (f !== this.me) { const pr = f.pr ?? this.kindPr(f); let art = this.rnd() < pr.slice ? 'slice' : 'top'; if (c.high > .33 && this.rnd() < pr.smash) art = 'smash'; else if (pr.lies > .3 && this.rnd() < pr.lies * .5) { const L = this.lern, a = L.slice[0] / L.slice[1], q = L.top[0] / L.top[1]; if (abs(a - q) > .12) art = a < q ? 'slice' : 'top'; } f.plan.art = art; f.plan.jit = (this.rnd() - .5) * .03; if (art === 'smash') this.emit('droht', { f }); }
  }
  kindPr(f) { const n = this.stat.raus; return f.kpr ??= { t0: .6, run: 4, err: .05 + this.rnd() * .04, pop: .12, slice: .2, smash: .2 + this.rnd() * .3, eck: .35, lies: 0, n }; }
  punktFür(f, grund) { // f hat den Ballwechsel gewonnen
    if (this.sub !== 'spiel') return; const b = this.ball; this.sub = 'punkt'; this.wait = .85; b.tot = true; const mine = f === this.me; this.ready = null;
    if (this.phase === 'duell') {
      this.total++; this.score[mine ? 0 : 1]++; const o = this.foe; let n = 0; const text = GRUND[grund] ?? '';
      if (mine) { const sm = b.by === this.me ? b.stroke === 'smash' : b.vor === this.me && b.vorQ === 4; this.gp++; n = 40 + 8 * min(12, this.rally); if (sm) { n += 30; this.stat.smash++; } if (this.doppelt) n *= 2; this.plus(n, sm ? 'Schmetterball!' : this.rally > 9 ? `${this.rally} Schläge!` : text, this.me); }
      const ende = max(...this.score) >= ZIEL; this.emit('punkt', { f, mine, grund, rally: this.rally, score: [...this.score], ende, matchball: !ende && max(...this.score) === ZIEL - 1 }); o.mood = mine ? 'sauer' : 'froh'; this.me.mood = mine ? 'froh' : 'sauer'; this.moodT = 1.1;
      if (!ende && !this.doppelt && max(...this.score) >= 5) { this.doppelt = true; this.emit('vorklingel'); } this.next = ende ? () => this.nachDuell() : () => { if (mine && this.gp >= o.pr.punkte && this.gi < 3) { this.gegner(this.gi + 1); this.sub = 'warten'; this.wait = 1.15; this.next = () => this.aufschlag(this.total % 2 ? this.foe : this.me); } else this.aufschlag(this.total % 2 ? this.foe : this.me); };
      if (ende) this.wait = 1.7;
    } else {
      const l = this.verlierer = this.phase === 'finale' ? (mine ? this.fin : this.me) : f; this.next = null; // im Rundlauf ist f der, der den Fehler gemacht hat
      if (l === this.me) { this.leben--; this.me.mood = 'sauer'; this.moodT = 1; this.emit('leben', { n: this.leben, grund }); if (this.leben <= 0) { this.wait = 1.6; this.next = () => this.schluss(false); } else { this.wait = 1.35; if (this.phase === 'rundlauf' && !b.legal) { /* Fehlschlag: steht schon in der anderen Schlange */ } else if (this.phase === 'rundlauf') this.hinüber(l); this.next = () => this.anwurf(); } }
      else {
        l.lb = (l.lb ?? 1) - 1; const dein = b.legal && b.by === this.me || b.by === l && b.vor === this.me && b.vorQ > 2; if (l.lb > 0) { this.plus(dein ? 100 : 50, 'Treffer!', this.me); this.emit('rest', { f: l, n: l.lb }); l.mood = 'sauer'; this.moodT = 1; this.next = () => this.anwurf(); this.wait = 1.35; }
        else { this.stat.raus++; if (dein) this.stat.abschuss++; this.plus(dein ? 120 : 60, dein ? `${l.name} abgeschossen!` : `${l.name} ist raus`, this.me); this.hinaus(l, grund, dein); const n = this.ends[1].length + this.ends[-1].length; if (n < 2) { this.wait = 2.6; this.next = () => this.schluss(true); this.sieger = true; this.emit('sieg'); this.me.mood = 'froh'; this.moodT = 9; } else if (n === 2) { this.wait = 2.6; this.next = () => this.anwurf(); this.finale(); } else { this.wait = 1.45; this.next = () => this.anwurf(); } }
      }
    }
  }
  hinüber(f) { const a = this.ends[f.side]; a.splice(a.indexOf(f), 1); f.side = -f.side; this.ends[f.side].push(f); f.rennt = true; f.sG = null; }
  hinaus(f, grund, dein) {
    for (const s of [1, -1]) { const a = this.ends[s], i = a.indexOf(f); if (i >= 0) a.splice(i, 1); } f.out = true; f.role = 'raus'; f.mood = 'sauer'; f.swing = null; this.moodT = 1.3; let bag = null;
    if (this.bags.length < RANZEN.length && this.ends[1].length + this.ends[-1].length > 2) { const s = RANZEN[this.bags.length], p = bahn(s, .02 + this.rnd() * .16); bag = { x: p.x, z: p.z, s, live: true, by: f.id, vx: 0, vz: 0, fx: f.x, fz: f.z, fly: 0 }; this.bags.push(bag); }
    this.emit('raus', { f, grund, dein, bag, rest: this.ends[1].length + this.ends[-1].length });
  }
  nachDuell() {
    const win = this.score[0] >= ZIEL; if (win) this.plus(150 + 20 * (ZIEL - this.score[1]), 'Duell gewonnen!', this.me); this.duell = win; this.phase = 'rundlauf'; this.sub = 'warten'; this.wait = 3; this.ball.on = false; this.ball.fl = null; this.me.mood = '';
    const n = this.opp.find((o) => o.id === 'notnagel'); n.role = 'schiri'; n.home = { x: 2.75, z: .1, h: PI / 2 }; const k = [this.opp[0], this.opp[1], this.kids[0], this.kids[1], this.kids[2], this.opp[3]]; this.kids[3].role = 'zuschauer';
    this.ends = { 1: [this.me, k[1], k[3], k[5]], '-1': [k[0], k[2], k[4]] }; for (const s of [1, -1]) this.ends[s].forEach((f, i) => { f.side = s; f.role = 'rundlauf'; f.lb = 1; f.out = false; f.kpr = null; f.sG = null; f.anlauf = true; f.schläge = 0; });
    this.emit('phase', { name: 'rundlauf', win, score: [...this.score] }); this.next = () => this.anwurf();
  }
  anwurf() { // nächster Ball: das längere Ende schlägt auf
    const e = this.ends, s = this.phase === 'finale' ? (this.verlierer === this.me ? this.me.side : this.fin.side) : e[1].length > e[-1].length ? 1 : e[-1].length > e[1].length ? -1 : e[1][0] === this.me ? -1 : 1; this.aufschlag(e[s][0]);
  }
  finale() { this.phase = 'finale'; const f = this.fin = [...this.ends[1], ...this.ends[-1]].find((x) => x !== this.me); f.side = -this.me.side; this.ends = { [this.me.side]: [this.me], [f.side]: [f] }; f.lb = 2; f.sG = null; f.role = 'spieler'; const b = f.pr ?? this.kindPr(f); f.kpr = { ...b, run: 2.2, err: max(.035, b.err * .7), pop: max(.1, b.pop * .8), eck: max(.75, b.eck), smash: max(.7, b.smash), lies: .5 }; this.me.rennt = false; this.emit('phase', { name: 'finale', f }); }
  schluss(win) { this.phase = 'ende'; this.sub = 'ende'; this.win = win; this.rang = win ? 1 : this.ends[1].length + this.ends[-1].length; if (win) this.plus(500 + 150 * (this.leben - 1), '', this.me); this.ball.on = false; this.me.mood = win ? 'froh' : 'sauer'; this.moodT = 9; { const rest = this.figs.filter((f) => f !== this.me && f.role === 'rundlauf'), L = rest.filter((f) => sign(f.z) === sign(this.me.z) && hypot(f.x - this.me.x, f.z - this.me.z) < 2.6), a0 = Math.atan2(this.me.x, this.me.z), q = min(3.95, hypot(this.me.x, this.me.z) + 1.35); for (const f of rest) { f.role = 'zuschauer'; f.swing = f.plan = null; f.home = { x: f.x, z: f.z, h: f.h }; } L.forEach((f, i) => { const a = a0 + (i % 2 ? -1 : 1) * (.34 + .3 * (i >> 1)); f.role = 'zuschauer'; f.swing = f.plan = null; f.home = { x: Math.sin(a) * q, z: Math.cos(a) * q, h: a }; }); } this.emit('ende', { win }); this.done = win ? 1.7 : 2.4; }
  /** in wie vielen Schlägen bin ich dran? (0 = jetzt) */
  bisDu() { if (this.phase !== 'rundlauf') return 0; const q = { 1: [...this.ends[1]], '-1': [...this.ends[-1]] }; let s = this.sub === 'spiel' && this.ball.to ? this.ball.to.side : this.sub === 'aufschlag' ? this.server.side : 0; if (!s) { const e = this.ends; s = e[1].length > e[-1].length ? 1 : e[-1].length > e[1].length ? -1 : e[1][0] === this.me ? -1 : 1; } for (let i = 0; i < 20; i++) { const f = q[s].shift(); if (f === this.me) return i; if (!f) return i; q[-s].push(f); s = -s; } return 9; }
  /** ist der Ball gerade für mich? */
  get dran() { return this.sub === 'spiel' && this.ball.to === this.me && !!this.ball.c && !this.ball.tot; }
  get rest() { return (this.ball.tc - this.ball.t) / this.tempo; }

  // --- Eingabe des Spielers ---
  drück(art) {
    const b = this.ball, m = this.me; if (this.sub === 'aufschlag' && this.server === m) { if (this.toss < 0) { this.toss = 0; this.art = art; this.emit('wurf', { f: m }); } return true; }
    if (!this.dran || this.ready || this.cool > 0) { if (!this.ready && this.sub === 'spiel') this.hektik++; if (!(this.cool > 0) && this.sub === 'spiel') { m.swing = { art, k: 0, luft: true, x: m.x + m.side * .4, y: 1.05, z: m.z - m.side * .5 }; this.cool = .25; this.emit('luft', { still: true, hektik: this.hektik }); } return false; }
    const d = -this.rest; // < 0 zu früh
    if (d < -FENSTER.früh[3]) { this.hektik++; this.cool = .3; m.swing = { art, k: 0, luft: true, x: b.c.x, y: b.c.y, z: b.c.z }; this.emit('luft', { früh: true, hektik: this.hektik }); return false; }
    if (d > FENSTER.spät[3]) return false; const w = d < 0 ? FENSTER.früh : FENSTER.spät, eng = art === 'top' && b.fl.s[b.c.i] < -60 ? .8 : 1; let q = abs(d) <= w[0] * eng ? 3 : abs(d) <= w[1] * eng ? 2 : abs(d) <= w[2] ? 1 : 0;
    this.ready = { art, q, d, ax: this.aim.x, ay: this.aim.y }; return true;
  }
  meinSchlag() {
    const b = this.ball, m = this.me, r = this.ready, c = b.c, p = m.plan, dist = p ? hypot(p.x - m.x, p.z - m.z) : 0; let q = r.q, fehl = '', art = r.art; r.ax = abs(this.aim.x) > .3 ? this.aim.x : r.ax; r.ay = this.aim.y || r.ay;
    if (this.phase === 'rundlauf' && (dist > 1.05 || sign(m.z) !== m.side && abs(m.z) > .4)) { this.ready = null; this.cool = .4; m.swing = { art, k: 0, luft: true, x: b.x, y: b.y, z: b.z }; this.emit('luft', { weit: true }); return; }
    if (dist > .75) q = min(q, 1); else if (dist > .5) q = min(q, 2); const hast = this.hektik; this.hektik = 0; if (hast > 1) q = min(q, hast > 3 ? 0 : 1);
    const s = b.fl.s[c.i], inS = s < -60, inT = s > 170 && b.stroke !== 'smash', hoch = b.y - TY; if (q === 0) { const u = this.rnd(); fehl = hast > 3 || r.q ? u < .3 ? 'aus' : 'hoch' : u < .16 ? 'aus' : u < .6 ? 'hoch' : ''; }
    if (art === 'top') { if (inS && q === 1 && this.rnd() < .5 || inS && q === 0) fehl = 'netz'; else if (b.stroke === 'smash' && q < 2) fehl = 'hoch'; }
    if (art === 'slice' && inT) { if (q === 1) fehl = 'hoch'; else if (q === 0 && this.rnd() < .5) fehl = 'aus'; } if (art === 'smash') fehl = q === 0 ? 'aus' : q === 1 && this.rnd() < .35 ? 'aus' : '';
    const seite = m.side * r.ax, tx = clamp(seite * .56 - m.side * clamp(r.d, -.2, .2) * .5, -.62, .62), tz = art === 'slice' ? (r.ay < -.3 ? .52 : r.ay > .3 ? 1.12 : .95) : r.ay < -.3 ? .82 : 1.05;
    const L = this.lern, g = q / 3, w = (k) => { L[k][0] = L[k][0] * .9 + g; L[k][1] = L[k][1] * .9 + 1; }; w(b.stroke === 'slice' ? 'slice' : 'top'); w(c.x * m.side > 0 ? 'r' : 'l'); this.hab = clamp(this.hab * .75 + tx * .5, -.5, .5);
    this.stat.schlag++; if (q === 3) this.stat.perfekt++; this.serie = q === 3 ? (this.serie ?? 0) + 1 : q === 2 ? this.serie ?? 0 : 0; this.stat.serie = max(this.stat.serie ?? 0, this.serie); let finte = false; if (this.phase !== 'rundlauf' && art !== 'smash') { if (art === this.art1) this.mono++; else { finte = this.mono > 2 && q > 1 && !fehl; this.mono = 1; this.art1 = art; } } this.finte = finte; const lies = this.mono > 3 && this.foe?.pr?.lies > 0 && !fehl; const pts = lies ? 0 : q === 3 ? 5 + 5 * min(3, this.serie) : q === 2 ? 5 : 0; if (this.phase === 'duell') { if (pts) this.points += pts; } else this.points += 15 + pts;
    this.emit('güte', { serie: q === 3 ? this.serie : 0, pts, q: r.q, d: r.d, art, gestreckt: q < r.q && hast < 2, hast: hast > 1, hoch: hoch > .27, x: b.x, y: b.y, z: b.z }); this.schlag(m, art, q, tx, tz, fehl); if (finte) { this.points += 40; this.emit('finte', { f: this.foe }); } else if (lies) this.emit('gelesen', { f: this.foe, n: this.mono, art });
  }
  kiSchlag(f) {
    const b = this.ball, pr = f.kpr ?? f.pr ?? this.kindPr(f), c = b.c, p = f.plan, need = hypot(p.x - f.x, (p.z - f.z) * .6), rl = this.phase === 'rundlauf', reach = rl ? 1.1 : .2;
    if (need > reach) { f.swing = { art: p.art, k: 0, luft: true, x: b.x, y: b.y, z: b.z }; f.plan.weg = true; this.emit('daneben', { f }); return; }
    const s = b.fl.s[c.i]; let e = pr.err + max(0, need - .03) * (rl ? .12 : .8) + this.press, pop = pr.pop + max(0, need - .1) * .3; if (rl) e += this.rally * .012 + (this.ends[1].length + this.ends[-1].length < 5 ? .03 : 0); else e += max(0, this.rally - 5) * .02;
    if (f.id === 'frieda' && b.stroke === 'top' && b.q >= 2) pop += .16; if (f.id === 'notnagel') { const m = max(0, this.rally - 5); e += m * .022; pop += m * .03; f.müde = min(1, m / 6); } if (f.id === 'martin' && abs(b.land?.z ?? 1) < .72) { pop += .4; e += .12; } if (b.stroke === 'slice' && b.q === 3) pop += .1; if (b.serve) e *= .35; else if (!rl && b.by === this.me && b.stroke !== 'smash') { if (this.finte) { e += .24; pop += .3; } else if (this.mono > 3 && pr.lies > 0) { e *= .5; pop *= .3; } } if (this.phase === 'duell') { const v = this.score[1] - this.score[0]; if (v > 1) { e += min(.2, .06 * (v - 1)); pop += min(.14, .04 * (v - 1)); } else if (v < -1) { const w = 1 - min(.6, .2 * (-1 - v)); e *= w; pop *= w; } }
    const o = b.by === this.me || this.phase !== 'rundlauf' ? this.me : f; let fehl = ''; const r = this.rnd(); if (r < e) fehl = this.rnd() < .5 ? 'netz' : 'aus'; else if (r < e + pop) fehl = 'hoch'; let art = p.art; if (fehl === 'hoch' && art === 'smash') art = 'top'; if (art === 'smash' && b.y - TY < .3) art = 'top';
    let tx = (this.rnd() * 2 - 1) * .26; if (this.rnd() < pr.eck) { const L = this.lern, l = L.l[0] / L.l[1], q = L.r[0] / L.r[1], ow = this.phase === 'rundlauf' ? this.ends[-f.side][0] ?? o : o; let sd = abs(ow.x) > .12 ? -sign(ow.x) : this.rnd() < .5 ? 1 : -1; if (pr.lies > 0 && this.rnd() < pr.lies * .5 && abs(l - q) > .1) sd = (l < q ? -1 : 1) * ow.side; tx = sd * mix(.34, .6, pr.eck); } if (rl) tx *= .7;
    const gelesen = !rl && b.by === this.me && this.mono > 3 && pr.lies > 0; if (gelesen) tx = (sign(tx) || 1) * .6; // wer immer gleich schlägt, wird in die Ecke gejagt
    if (art === 'smash') tx = sign(tx || 1) * max(.2, abs(tx)); this.schlag(f, art, fehl ? 1 : gelesen || this.rnd() < pr.eck * .5 ? 3 : 2, tx, art === 'slice' ? .95 : 1.02, fehl);
  }

  // --- Ablauf ---
  update(dt, inp = {}) {
    this.t += dt; const b = this.ball, m = this.me; this.cool = max(0, (this.cool ?? 0) - dt); if (this.moodT > 0 && (this.moodT -= dt) <= 0) for (const f of this.figs) f.mood = '';
    this.aim.x += clamp((inp.x ?? 0) - this.aim.x, -dt * 14, dt * 14); this.aim.y = inp.y ?? 0; for (const a of inp.art ?? []) this.drück(a);
    if (this.done != null) { this.done -= dt; if (this.done <= 0) { this.fertig = true; } }
    if (this.sub === 'warten' || this.sub === 'punkt') { this.wait -= dt; if (this.wait <= 0) { const n = this.next; this.next = null; n?.(); } }
    if (this.sub === 'aufschlag') this.aufs(dt); else if (b.fl) this.flug(dt); this.laufen(dt, inp);
    for (const f of this.figs) { if (f.swing && (f.swing.k += dt / .42) >= 1) f.swing = null; if (f.y > 0 || f.vy) { f.vy -= 9.81 * dt; f.y += f.vy * dt; if (f.y <= 0) { f.y = 0; f.vy = 0; } } if (f.stolper > 0) f.stolper -= dt; }
    for (const g of this.bags) { g.fly = min(1, g.fly + dt * 1.6); g.x += g.vx * dt; g.z += g.vz * dt; const k = Math.exp(-dt * 4); g.vx *= k; g.vz *= k; }
  }
  aufs(dt) {
    const f = this.server, b = this.ball, h = this.hand(f, B); this.wait -= dt; b.x = B.x; b.y = B.y; b.z = B.z; b.s = 0;
    if (this.toss < 0) { if (f === this.me && this.phase === 'duell' && !this.trödel && this.wait < 4.6) { this.trödel = true; this.emit('trödel', { f: this.foe }); } b.on = true; const da = abs(f.x) < .6 && sign(f.z) === f.side && abs(f.z) > HL; if (this.wait <= 0 && da) { this.toss = 0; if (f !== this.me) { const pr = f.kpr ?? f.pr ?? this.kindPr(f); this.art = this.rnd() < pr.slice ? 'slice' : 'top'; } else this.art = 'top'; this.emit('wurf', { f }); } else if (this.wait < -4) { f.x = 0; f.z = f.side * ZE; } return; }
    this.toss += dt; const T = .44, u = min(1, this.toss / T); b.y = B.y + 4 * .24 * u * (1 - u) - .03 * u; b.x = B.x + f.side * .1 * u; b.z = B.z; if (u < 1) return;
    let tx; if (f === this.me) tx = f.side * (abs(this.aim.x) > .3 ? this.aim.x * .55 : 0); else tx = (this.rnd() * 2 - 1) * .5 * (f.kpr ?? f.pr ?? this.kindPr(f)).eck; f.rh = true; b.legal = false; this.schlag(f, this.art, 2, tx, 1); if (f === this.me && this.phase === 'rundlauf') this.points += 15;
  }
  flug(dt) {
    const b = this.ball, F = b.fl, m = this.me; b.t += dt * this.tempo; let i = min(F.n - 1, b.t / H | 0);
    while (b.k < F.ev.length && F.ev[b.k].i <= i) { this.ereignis(F.ev[b.k++]); if (b.fl !== F) return; }
    const u = clamp(b.t / H - i, 0, 1), j = min(F.n - 1, i + 1), p = F.p; b.x = mix(p[i * 3], p[j * 3], u); b.y = mix(p[i * 3 + 1], p[j * 3 + 1], u); b.z = mix(p[i * 3 + 2], p[j * 3 + 2], u); b.s = F.s[i]; b.on = true;
    if (b.tot || !b.c || !b.to) return; const f = b.to;
    if (f === m) { if (this.ready && b.t >= b.tc - .085 * this.tempo) { const a = this.ready.d; if (a > 0 || b.t >= b.tc + min(0, a) * this.tempo) this.meinSchlag(); } }
    else if (f.plan && !f.plan.weg && b.t >= b.tc + f.plan.jit) this.kiSchlag(f);
  }
  ereignis(e) {
    const b = this.ball, by = b.by, to = b.to, sd = sign(e.z); this.emit(e.k, { x: e.x, z: e.z, v: e.vy, s: b.s, side: sd, tot: b.tot }); if (this.sub !== 'spiel') return; const other = (f) => this.phase === 'duell' ? (f === this.me ? this.foe : this.me) : this.phase === 'finale' ? (f === this.me ? this.fin : this.me) : f;
    const fehler = (f, g) => this.punktFür(this.phase === 'rundlauf' ? f : other(f), g); // im Rundlauf zählt nur, wer den Fehler macht
    if (e.k === 'netz') { this.lost = 1; return; } if (e.k === 'netzroller') return;
    if (this.lost) { fehler(by, 'netz'); return; }
    if (e.k === 'boden') { if (b.legal) fehler(to, this.rally === 1 ? 'ass' : 'verpasst'); else fehler(by, 'aus'); return; }
    if (sd === by_side(by, this)) { if (b.serve && !b.own) { b.own = 1; return; } fehler(by, b.legal ? 'verpasst' : 'netz'); return; }
    if (b.legal) fehler(to, this.rally === 1 ? 'ass' : 'verpasst'); else b.legal = true;
  }

  // --- Laufen ---
  zu(f, x, z, v, dt) { const dx = x - f.x, dz = z - f.z, d = hypot(dx, dz), s = min(d, v * dt); if (d > 1e-4) { f.x += dx / d * s; f.z += dz / d * s; } f.v = dt > 0 ? s / dt : 0; f.vx = d > .01 ? dx / d * f.v : 0; f.vz = d > .01 ? dz / d * f.v : 0; return d - s; }
  /** wie zu(), aber außen um die Platte herum */
  weg(f, x, z, v, dt) { const X = HW + .66, Z = HL + .5, a = abs(f.x) > X - .08, innen = abs(f.z) < HL + .3; if (innen ? a || abs(x) < X : sign(f.z) !== sign(z)) { const s = f.x < 0 ? -1 : 1; if (innen || a) { if (abs(z - f.z) > .02 && (abs(z) > HL || sign(x) !== s)) return this.zu(f, s * X, (sign(z) || 1) * Z, v, dt) + 1; } else return this.zu(f, s * X, sign(f.z) * Z, v, dt) + 1; } return this.zu(f, x, z, v, dt); }
  dreh(f, h, dt, k = 12) { f.h += Math.atan2(Math.sin(h - f.h), Math.cos(h - f.h)) * (1 - Math.exp(-k * dt)); }
  laufen(dt, inp) {
    const duel = this.phase === 'duell' || this.phase === 'finale', b = this.ball;
    for (const f of this.figs) {
      if (f === this.me) { if (this.phase === 'ende' || this.sieger) { f.v = f.vx = f.vz = 0; this.dreh(f, Math.atan2(f.x, f.z), dt, 9); } else if (duel) this.ichDuell(f, dt); else this.ichRund(f, dt, inp); continue; }
      if (f.role === 'spieler') {
        const p = f.plan, pr = f.kpr ?? f.pr, face = f.side > 0 ? 0 : PI, rest = f.müde ?? 0; if (abs(f.z) < HL + .1 || sign(f.z) !== f.side) { this.weg(f, 0, f.side * ZE, 3.6, dt); this.dreh(f, Math.atan2(-f.vx, -f.vz), dt); continue; } // erst um die Ecke
        if (p && b.to === f && !p.weg && !b.tot) { if (this.t - p.at > p.react) this.zu(f, p.x, p.z, pr.run * (1 - rest * .35) * max(.75, this.tempo), dt); else f.v = 0; } else this.zu(f, this.sub === 'spiel' ? this.gew * pr.lies * .8 : 0, f.side * ZE, b.tot || this.sub !== 'spiel' ? 1.8 : pr.run * .6 * max(.75, this.tempo), dt); this.dreh(f, face, dt);
      } else if (f.role === 'rundlauf') this.rundläufer(f, dt);
      else { const q = f.home; this.weg(f, q.x, q.z, 2.2, dt); this.dreh(f, f.v > .4 ? Math.atan2(-f.vx, -f.vz) : q.h, dt, 8); }
    }
  }
  ichDuell(f, dt) {
    const p = f.plan, b = this.ball, sp = this.sub === 'spiel'; if (sp && b.to === f && p && !b.tot) { if (this.t - p.at > p.react) this.zu(f, p.x, p.z, 2.45, dt); } else this.weg(f, sp ? clamp(this.aim.x * f.side, -1, 1) * .34 : 0, f.side * ZE, sp ? 1.9 : 2.6, dt); this.dreh(f, f.side > 0 ? 0 : PI, dt);
  }
  rundläufer(f, dt) {
    const a = this.ends[f.side], k = a.indexOf(f), E = endS(f.side), b = this.ball, tp = max(.62, this.tempo), pr = f.pr ?? this.kindPr(f); if (f.anlauf) { const p = bahn(E - k * .72, .1, B); if (this.zu(f, p.x, p.z, 3, dt) < .05) { f.anlauf = false; f.s = E - k * .72; } this.dreh(f, f.v > .5 ? Math.atan2(-f.vx, -f.vz) : f.side > 0 ? 0 : PI, dt); return; }
    if (f.sG == null) { f.s = ((f.s % LEN) + LEN) % LEN; let g = E; while (g < f.s + (f.rennt ? .3 : -LEN * .3)) g += LEN; f.sE = g; f.sG = 1; }
    const goal = f.sE - k * .7, v = f.rennt ? 4.3 * tp + .3 : 1.7, left = goal - f.s, st = clamp(left, -.9 * dt, v * dt); f.s += st; if (left < .05) f.rennt = false; const p = bahn(f.s, .06 + (f.id.charCodeAt(0) % 5) * .05, B), hop = f.y > 0;
    for (const g of this.bags) if (g.live && !hop && g.fly >= 1 && f.v > 1.5 && hypot(g.x - p.x, g.z - p.z) < .62 && ((g.s - f.s) % LEN + LEN) % LEN < 1) { f.vy = 2.5; f.y = .001; }
    f.w ??= 0; const mine = k === 0 && b.to === f && f.plan && !b.tot && this.sub === 'spiel'; let tx = p.x, tz = p.z; if (mine && f.sE - f.s < 1.4) { f.w = min(1, f.w + dt * 4 * tp); } else f.w = max(0, f.w - dt * 3); if (f.plan && f.w > 0) { tx = mix(p.x, f.plan.x, f.w); tz = mix(p.z, f.plan.z, f.w); }
    const dx = tx - f.x, dz = tz - f.z, d = hypot(dx, dz), lim = (v + 1.6) * dt, q = d > lim ? lim / d : 1; f.x += dx * q; f.z += dz * q; f.vx = dt ? dx * q / dt : 0; f.vz = dt ? dz * q / dt : 0; f.v = hypot(f.vx, f.vz); this.dreh(f, k === 0 && f.sE - f.s < .7 || f.v < .5 ? (f.side > 0 ? 0 : PI) : Math.atan2(-f.vx, -f.vz), dt, 11);
  }
  /** Spieler im Rundlauf: frei laufen (inp.wx, inp.wz = Wunschrichtung im Tischraum), springen, am Ende sanft zum Ball ziehen */
  ichRund(f, dt, inp) {
    const b = this.ball; let wx = inp.wx ?? 0, wz = inp.wz ?? 0; const l = hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; } const st = f.stolper > 0 ? .3 : 1, v = 4.15 * st, ac = 1 - Math.exp(-dt * (f.y > 0 ? 2.5 : 11)); f.ux = mix(f.ux ?? 0, wx * v, ac); f.uz = mix(f.uz ?? 0, wz * v, ac); let vx = f.ux, vz = f.uz;
    const p = b.to === f && !b.tot && this.sub === 'spiel' ? f.plan : null, amEnde = sign(f.z) === f.side && abs(f.z) > HL - .25 && abs(f.x) < 1.75; f.hier = amEnde; let tx = null, tz; if (p && amEnde) { tx = p.x; tz = p.z; } else if (this.sub === 'aufschlag' && this.server === f && amEnde) { tx = 0; tz = f.side * ZE; }
    if (tx != null) { const dx = tx - f.x, dz = tz - f.z, d = hypot(dx, dz) || 1e-5, near = p ? clamp(1 - (this.rest - .1) / .5, 0, 1) : 1, w = max(1 - min(1, l), near), a = min(3.6, d / max(dt, .001)); vx = mix(vx, dx / d * a, w); vz = mix(vz, dz / d * a, w); if (w > .8) { f.ux *= .8; f.uz *= .8; } }
    if (this.sub === 'warten' && this.phase === 'rundlauf') { const dx = -f.x, dz = f.side * ZE - f.z; vx += dx * 3 * (1 - min(1, l)); vz += dz * 3 * (1 - min(1, l)); }
    if (inp.jump && f.y === 0 && !this.dran && !(this.sub === 'aufschlag' && this.server === f)) { f.vy = 3; f.y = .001; this.emit('sprung'); }
    let x = f.x + vx * dt, z = f.z + vz * dt; const ex = HW + .3, ez = HL + .26; if (abs(x) < ex && abs(z) < ez) { if (abs(f.x) >= ex - .001) x = sign(f.x) * ex; else if (abs(f.z) >= ez - .001) z = sign(f.z) * ez; else if (ex - abs(x) < ez - abs(z)) x = (sign(x) || 1) * ex; else z = (sign(z) || 1) * ez; } // Platte
    const rr = hypot(x, z); if (rr > 4) { x *= 4 / rr; z *= 4 / rr; }
    for (const g of this.figs) if (g !== f && !g.out && g.role !== 'schiri') { const dx = x - g.x, dz = z - g.z, d = hypot(dx, dz); if (d < .42 && d > .001) { const k = (.42 - d) * min(1, dt * 9); x += dx / d * k; z += dz / d * k; } }
    for (const g of this.bags) if (g.live && g.fly >= 1 && f.y < .16 && hypot(g.x - x, g.z - z) < .4) { g.live = false; const n = hypot(vx, vz); if (n > 1.2) { f.stolper = .5; const s = sign(g.x) || 1; g.vx = s * 3.2 + vx * .3; g.vz = vz * .6; this.emit('stolper', { x: g.x, z: g.z }); } else { g.live = true; const dx = x - g.x, dz = z - g.z, d = hypot(dx, dz) || 1; x = g.x + dx / d * .4; z = g.z + dz / d * .4; } }
    f.vx = dt ? (x - f.x) / dt : 0; f.vz = dt ? (z - f.z) / dt : 0; f.v = hypot(f.vx, f.vz); f.x = x; f.z = z; const ball = p && amEnde && this.rest < .7 || this.sub === 'aufschlag' && this.server === f && amEnde; this.dreh(f, ball || f.v < .4 ? (amEnde ? (f.side > 0 ? 0 : PI) : Math.atan2(f.x, f.z)) : Math.atan2(-f.vx, -f.vz), dt, 13);
  }
}
const by_side = (f, k) => k.phase === 'rundlauf' ? -f.side : f.side; // im Rundlauf ist der Schläger schon ans andere Ende gewandert
export const GRUND = { netz: 'Netz!', aus: 'Aus!', verpasst: 'Punkt!', ass: 'Ass!' };
export { HL, HW, TY, R, ZE, XE, H };

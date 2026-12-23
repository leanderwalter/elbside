// Was auf der Elbe los ist, ohne Grafik (läuft auch in node): Enten, Taucherente, Lastkahn mit Heckwellen, Tonne, Rettungsring, Brett mit Yoga.
// Örtliches System des Werfers: x rechts, -z hinaus aufs Wasser, y über dem Spiegel. Wasser() und koerper() gehen direkt an den Flug.
import { Flug } from './steine-physik.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, TAU = Math.PI * 2, wi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const KAHN = { l: 58, b: 8.6, deck: .62, haus: [17, 25.5, 2.9, 4.2] }; // Haus: z von, z bis, halbe Breite, Höhe
const FRONT = [[0, .25], [3.3, .21], [6.4, .15]];
/** Wellen im Bezug zum Kahn (Bug -z): lx quer, lz längs -> {h, sx, sz} */
export function welle(lx, lz, o) { const q = Math.abs(lx), b = lz + KAHN.l / 2; o.h = o.sx = o.sz = 0; if (b < 0 || b > 120 || q < KAHN.b / 2) return o; const sg = Math.sign(lx); for (const [d, A] of FRONT) { const D = 3.4 + b * .52 - d, u = (q - D) / .95; if (u * u > 9 || D < 4.3) continue; const h = A * Math.exp(-u * u) * Math.exp(-(D - 4.3) / 42) * clamp((D - 4.3) / 2.5, 0, 1), s = -2 * u / .95 * h; o.h += h; o.sx += s * sg; o.sz += -s * .52; } return o; }
/** halbe Rumpfbreite bei lz */
export const rumpf = (lz) => { const H = KAHN.l / 2, w = KAHN.b / 2, e = -lz - (H - 7); return Math.abs(lz) > H ? 0 : e <= 0 ? w : w * Math.sqrt(Math.max(0, 1 - (e / 7) ** 2)); };
export const WURF = [
  { id: 'ruhig', titel: 'Einwerfen', text: 'Kein Wind, keine Ente, keine Ausrede.' },
  { id: 'enten', titel: 'Entenwechsel', text: 'Familie Stockente quert. Haarscharf vorbei gibt Punkte, Treffer gibt Schimpfe.' },
  { id: 'kahn', titel: 'Die Kartoffel kommt', text: 'Lastkahn quer vor deiner Nase. Steil drüber gibt 60 extra, warten kostet nur Horsts Nerven.' },
  { id: 'parcours', titel: 'Hindernisparcours', text: 'Tonne, Rettungsring und Frau Krause im herabschauenden Hund.' },
  { id: 'finale', titel: 'Der letzte Stein', text: 'Zählt doppelt. Jedes „Hopp!“ in Folge macht ihn schneller, bis ans andere Ufer.' },
];
export const BONI = { knapp: [10, 'Haarscharf'], ueber: [20, 'Drübergehüpft'], gewichen: [15, 'Ausgewichen'], rampe: [10, 'Rampe'], tonne: [30, 'Pling'], ring: [40, 'Im Ring'], deck: [30, 'An Deck'], drueber: [60, 'Über den Kahn'], brett: [25, 'Brettsprung'], ufer: [80, 'Drüben!'], fracht: [40, 'Blinder Passagier'], marke: [25, 'Horst überboten'], kette: [2, 'Hopp-Kette'] };
/** Horsts Antworten in m. Überbietest du ihn, steht er auf und wirft selbst: die nächste Marke, die deutlich über deinem besten Wurf liegt */
export const REKORD = 61, ANTWORT = [68, 76, 84, 92, 100, 110], TURBO = [1, 1, 1, 1, 2.2]; // TURBO je Wurf: im Finale trägt die Hopp-Kette bis ans andere Ufer
export class Fluss {
  /** kurs: Fahrtrichtung des Kahns im örtlichen System (heading) */
  constructor(kurs = Math.PI / 2, rnd = Math.random) { this.kurs = kurs; this.R = rnd; this.neu(0); }
  neu(nr) {
    const R = this.R, id = WURF[nr].id, s = R() < .5 ? -1 : 1; this.nr = nr; this.id = id; this.t = 0; this.ev = []; this.enten = []; this.kahn = this.ring = this.sup = this.taucher = null; this.tonnen = []; this.chop = [.006, .009, .009, .011, .012][nr]; this.wind = nr ? (R() * 2 - 1) * [0, .5, .3, .8, .7][nr] : 0; this.ph = R() * 9; this.tauchen = id === 'enten' || id === 'finale' ? 1 : 0; this.F = null; this.mit = false; this.ziel = false;
    const zug = (n, v, A, w, arten, s) => { const ph = R() * TAU; for (let i = 0; i < n; i++) this.enten.push({ v, A, w: w * s, ph, i, art: arten[i % arten.length], x: 0, z: -v, h: 0, da: true, flug: 0, min: 9 }); };
    if (id === 'ruhig') zug(3, 27, 3, .05, ['ente', 'kueken', 'kueken'], s), this.enten.forEach((e) => { e.seit = 12 * s; });
    if (id === 'enten') { zug(5, 19, 6.5, .1, ['ente', 'kueken', 'kueken', 'kueken', 'kueken'], s); zug(2, 34, 6, .13, ['erpel', 'ente'], -s); zug(2, 48, 5, .1, ['erpel', 'erpel'], s); }
    if (id === 'finale') { zug(4, 17, 6, .1, ['erpel', 'kueken', 'kueken', 'kueken'], s); this.ring = { x: s * 2.2, z: -52, r: .75, t: 0 }; }
    if (id === 'kahn' || id === 'finale') this.kahn = this.neuKahn(s, id === 'kahn' ? -22 : -36); // beim ersten Mal liegt er schon quer in der Bahn, im Finale kommt der Bug gerade an
    if (id === 'parcours') { this.tonnen.push({ x: -s * 2.1, z: -24, r: .6, h: 1.35, dt: 9, kipp: 0 }); this.ring = { x: s * 1.5, z: -21.5, r: .75, t: 0 }; this.sup = { x: 0, z: -37, h: Math.PI / 2, d: s, da: true, wackel: 0, min: 9 }; this.tonnen.push({ x: s * 3.2, z: -50, r: .6, h: 1.35, dt: 9, kipp: 0 }); }
    this.step(0); return this;
  }
  neuKahn(s, p) { const h = this.kurs + (s > 0 ? 0 : Math.PI); return { s, h, p, fx: -Math.sin(h), fz: -Math.cos(h), rx: Math.cos(h), rz: -Math.sin(h), x: 0, z: 0, v: 3.1, ab: 30.5 + KAHN.b / 2 }; }
  step(dt) {
    this.t += dt; const t = this.t, K = this.kahn; if (K) { K.p += dt * (this.ziel || this.F ? K.v : .5); if (K.p > 78 && !this.F) this.kahn = this.neuKahn(-K.s, -73); K.x = K.fx * K.p; K.z = -K.ab + K.fz * K.p; }
    for (const e of this.enten) { if (!e.da) { e.flug += dt; continue; } const q = t - e.i * 1.25 / (e.A * Math.abs(e.w) / .62), a = e.ph + e.w * q, x = e.A * Math.sin(a), z = -e.v - 1.1 * Math.sin(2 * a), dx = e.A * Math.cos(a) * e.w, dz = -2.2 * Math.cos(2 * a) * e.w; e.x = x + (e.seit ?? 0); e.z = z; e.h = Math.atan2(-dx, -dz); }
    if (this.sup?.da) { const S = this.sup; S.x = 3.2 * Math.sin(t * .22) * S.d; S.wackel = Math.max(0, S.wackel - dt * .5); } for (const o of this.tonnen) { o.dt += dt; o.kipp *= Math.exp(-dt * .9); } if (this.ring) this.ring.t = Math.max(0, this.ring.t - dt);
    const T = this.taucher; if (T) { T.t += dt; if (T.t > .55 && !T.da && !T.weg) { T.da = true; this.ev.push({ k: 'auf', x: T.x, z: T.z }); } if (T.t > 5 && T.da) { T.da = false; T.weg = true; } }
    else if (this.tauchen && this.F && !this.F.aus && this.F.hopser > 2 && this.F.v > 8.5 && -this.F.z > 24 && (!this.kahn || -this.F.z > 38)) { const F = this.F, v = 1.25, s = this.R() < .5 ? -1 : 1; this.tauchen = 0; if (this.enten.some((e) => e.da && Math.hypot(e.x - F.x - F.vx * v, e.z - F.z - F.vz * v) < 2.6)) { this.tauchen = 1; return; } this.taucher = { x: F.x + F.vx * v + s * .14, z: F.z + F.vz * v, t: 0, da: false, h: this.R() * 6, min: 9, art: 'erpel' }; this.ev.push({ k: 'blasen', x: this.taucher.x, z: this.taucher.z }); }
  }
  /** Punkt im Bezug zum Kahn */
  #imKahn(x, z, o) { const K = this.kahn, dx = x - K.x, dz = z - K.z; o.lx = dx * K.rx + dz * K.rz; o.lz = -(dx * K.fx + dz * K.fz); return o; }
  wasser = (x, z, t, o) => { const A = this.chop, a = x * 2.1 + z * 3.3 - t * 3 + this.ph, b = -x * 3.7 + z * 2.2 - t * 4.1; o.h = A * (Math.sin(a) + .7 * Math.sin(b)); o.sx = A * (2.1 * Math.cos(a) - 2.59 * Math.cos(b)); o.sz = A * (3.3 * Math.cos(a) + 1.54 * Math.cos(b)); const K = this.kahn; if (K) { const l = this.#imKahn(x, z, this.L ??= {}), w = welle(l.lx, l.lz, this.W ??= {}); if (w.h > .002) { o.h += w.h; o.sx += w.sx * K.rx - w.sz * K.fx; o.sz += w.sx * K.rz - w.sz * K.fz; } } return o; };
  bonus(k, f, x = f.x, z = f.z) { this.ev.push({ k, bonus: BONI[k][0], text: BONI[k][1], x, z, y: f.y }); }
  /** Stein gegen Körper; true: in diesem Schritt kein Wasserkontakt */
  koerper = (f, h) => {
    const r = f.st.r; for (const e of this.taucher?.da ? [...this.enten, this.taucher] : this.enten) { if (!e.da) continue; const dx = f.x - e.x, dz = f.z - e.z, d = Math.hypot(dx, dz); if (d > 2.4) { if (e.min < 1.05 && !e.lob) { e.lob = true; const T = e === this.taucher; this.bonus(e.hoch ? 'ueber' : T ? 'gewichen' : 'knapp', f, e.x, e.z); } continue; } const g = e.art === 'kueken' ? .55 : 1; if (d < .2 * g + r && f.y < .36 * g) { f.aus = 'ente'; e.da = false; e.flug = 0; e.fh = Math.atan2(-f.vx, -f.vz) + (this.R() - .5); this.ev.push({ k: 'ente', x: e.x, z: e.z, e }); f.ev.push({ k: 'aus', art: 'ente', v: f.v }); return true; } if (d < e.min) { e.min = d; e.hoch = d < .3; } }
    for (const o of this.tonnen) { const dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx, dz); if (d < o.r + r && f.y < o.h) { const j = f.prall(dx / d, .12, dz / d, .62, .92); if (j > .4) { o.kipp = Math.min(.5, j * .04); o.kx = f.vx; o.kz = f.vz; if (o.dt > .3) { o.dt = 0; if (!o.war) { o.war = true; this.bonus('tonne', f); } else this.ev.push({ k: 'klong', x: f.x, z: f.z, y: f.y }); } } } }
    const S = this.sup; if (S?.da) { const dx = Math.abs(f.x - S.x), dz = Math.abs(f.z - S.z); if (dx < 1.6 && dz < .4) { if (f.y < .16 && f.vy < 0) { f.y = .17; f.prall(0, 1, 0, .8, .97); f.vy = Math.max(f.vy, 1.7); this.#zaehl(f); S.da = false; S.fall = 0; this.bonus('brett', f); return true; } if (f.y < 1.5) { S.wackel = 1; if (!S.erschreckt) { S.erschreckt = true; this.ev.push({ k: 'huch', x: S.x, z: S.z }); } } } }
    const K = this.kahn; if (K) { const l = this.#imKahn(f.x, f.z, this.L ??= {}), w = rumpf(l.lz), in_ = Math.abs(l.lx) < w; if (in_) { const [a, b, hw, hh] = KAHN.haus, D = KAHN.deck; if (!this.mit) { if (f.y < D - .06) { const sg = Math.sign(l.lx) || 1, j = f.prall(K.rx * sg, .1, K.rz * sg, .45, .85); f.x += K.rx * sg * (w - Math.abs(l.lx) + .02); f.z += K.rz * sg * (w - Math.abs(l.lx) + .02); if (j > .3) this.ev.push({ k: 'rumpf', x: f.x, z: f.z, y: f.y, j }); return true; } this.mit = true; this.seite = Math.sign(l.lx); }
      if (l.lz > a - r && l.lz < b + r && Math.abs(l.lx) < hw + r && f.y < D + hh) { const sg = Math.abs(l.lx) / hw > .8 || f.y < D + hh - .3 ? Math.sign(l.lx) || 1 : 0, j = sg ? f.prall(K.rx * sg, .1, K.rz * sg, .5, .85) : f.prall(0, 1, 0, .5, .8); if (sg) { f.x += K.rx * sg * Math.max(0, hw + r - Math.abs(l.lx)); f.z += K.rz * sg * Math.max(0, hw + r - Math.abs(l.lx)); } if (j > .3) this.ev.push({ k: 'haus', x: f.x, z: f.z, y: f.y, j }); }
      const boden = D + (Math.abs(l.lx) < 3.4 && l.lz > -23 && l.lz < 13 ? .1 : .01); if (f.y < boden && f.vy < 0) { f.y = boden; const j = f.prall(0, 1, 0, .66, .94); if (j > .5) { this.#zaehl(f); if (!this.deck) { this.deck = true; this.bonus('deck', f); } else this.ev.push({ k: 'klong', x: f.x, z: f.z, y: f.y }); } else if (f.v < 1.6 || f.vy < .25) { f.vx *= Math.exp(-h * 5); f.vz *= Math.exp(-h * 5); f.vy = 0; if (f.v < .7) { f.aus = 'fracht'; this.bonus('fracht', f); f.ev.push({ k: 'aus', art: 'fracht', v: 0 }); } } } return true; }
      if (this.mit) { this.mit = false; if (Math.sign(l.lx) !== this.seite && !this.drueber) { this.drueber = true; this.bonus('drueber', f); } } }
    if (this.ufer?.(f.x, f.z)) { f.aus = 'ufer'; if (f.z < -60) this.bonus('ufer', f); f.ev.push({ k: 'aus', art: 'ufer', v: f.v }); return true; } return false;
  };
  #zaehl(f) { f.hopser++; f.gerufen = f.hopser; /* an Deck ruft niemand: Kette hält */ f.stelle.push(f.x, f.z); const seit = f.t - f.letzt; f.letzt = f.t; f.ev.push({ k: 'hopser', n: f.hopser, J: 1, fest: true, x: f.x, z: f.z, v: f.v, seit }); }
  /** nach einem Wasserhopser: Ring, Rampe */
  aufsetzer(f, e) { const g = this.ring; if (g) { const d = Math.hypot(e.x - g.x, e.z - g.z); if (d < .62) { g.t = 1; if (!g.war) { g.war = true; this.bonus('ring', f); } } else if (d < .95) { f.vy = Math.max(f.vy, 1.9); this.ev.push({ k: 'boing', x: e.x, z: e.z }); g.t = .6; } } if (e.rampe && (this.rz ?? -9) < f.t - .5) { this.rz = f.t; this.bonus('rampe', f); } }
  /** Kommt dieser Wurf über den Kahn? 0 = Rumpf im Weg, 1 = mit Hopser an Deck, 2 = frei (oder kein Kahn in der Bahn). Rechnet auf glattem Wasser mit guter Hand. */
  probe(S, winkel, aim, y0) {
    const K = this.kahn; if (!K) return 2; let mit = false, deck = false, hit = false; const o = {}, f = new Flug(S, { x: 0, y: y0, z: 0, v: S.tempo * .93, hoch: winkel * Math.PI / 180, h: aim, drall: .9 }, (x, z, t, w) => { w.h = w.sx = w.sz = 0; return w; }, (q) => {
      const l = this.#imKahn(q.x, q.z, o); if (Math.abs(l.lx) >= rumpf(l.lz)) { mit = false; return false; } if (!mit && q.y < KAHN.deck - .06) { hit = true; q.aus = 'rumpf'; return true; } mit = true; if (q.y < KAHN.deck + .1 && q.vy < 0) { q.y = KAHN.deck + .1; q.prall(0, 1, 0, .66, .94); deck = true; } return true; });
    for (let i = 0; i < 130 && !f.aus && -f.z < K.ab + KAHN.b; i++) f.step(.03); return hit || -f.z < K.ab ? 0 : deck ? 1 : 2;
  }
  /** Flug beginnen */
  los(f) { this.F = f; this.mit = this.deck = this.drueber = false; this.rz = -9; for (const e of this.enten) { e.min = 9; e.lob = false; } return f; }
}
/** Punkte eines Wurfs */
export const wertung = (f, boni, doppelt) => { const w = Math.max(0, -f.z) < 1 ? 0 : f.weite, b = boni.reduce((a, x) => a + x, 0), r = (Math.round(w) + f.hopser * 3 + b) * f.st.mal * (doppelt ? 2 : 1); return Math.round(r); };

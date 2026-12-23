// Rennphysik der Seifenkisten in Streckenkoordinaten (s längs, d quer). Reines JS: läuft auch in node, damit Bots die Zeiten eichen.
import { START, ZIEL, HEU, GRABEN, SEIFE, DINGE, HUEHNER, GEBLAESE, GEBL_B } from './seifenkiste-strecke.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, DT = 1 / 120, GS = 30, G = 11.5, HILFE = .8; // HILFE: so viel der Kurve fährt die Kiste des Spielers von selbst mit
export const GEGNER = [
  { id: 'fass', name: 'Kuckucksbräu', tempo: .97, mut: .5, schub: .8, vorn: 9 }, { id: 'wanne', name: 'Wanne 7', tempo: .94, mut: .3, schub: .95, vorn: -6 }, { id: 'turm', name: 'St. Marien mobil', tempo: .985, mut: .75, schub: .7, vorn: 26 },
  { id: 'schwan', name: 'Martins Rache', tempo: .985, mut: .9, schub: .85, vorn: 17 }, { id: 'presse', name: 'Druckerei Krüger', tempo: .925, mut: .2, schub: .75, vorn: -16 },
];
/** Takt der Schritte beim Anschieben: Pendel -1..1, Tritt bei ±1 */
export const takt = (n) => Math.max(.205, .43 - n * .022);

export class Rennen {
  constructor(T, rnd = Math.random) {
    this.T = T; this.t = 0; this.los = false; this.ev = []; this.rnd = rnd; this.rest = 0; const reihe = [[4.2, -1.55], [4.2, -4.6], [4.2, 1.55], [4.2, 4.6], [.5, -4.4], [.5, 4.4]];
    this.k = [{ id: 'tuer', name: 'Du', ich: true, tempo: 1, mut: 0 }, ...GEGNER].map((c, i) => ({ ...c, i, s: reihe[i][0], d: reihe[i][1], v: 0, psi: 0, y: 0, vy: 0, h: 0, luft: false, luftT: 0, luftMax: 0, lehn: 0, phase: 'schub', schubT: 0, seife: false, sog: 0, ziel: null, rad: 0, dreck: 0, wackel: 0, hopT: 0, huhn: 0, sperr: 0, lenk: 0, duck: 0, brems: 0, bord: 0, flatter: 0, puste: 0, gum: 0, phi: rnd() * 6, best: reihe[i][1] }));
    for (const c of this.k) c.y = T.hoehe(c.s, c.d); this.ich = this.k[0]; Object.assign(this.ich, { tritt: 0, seite: 0, pendel: -.2, richt: 1, stolper: 0, guete: 1, serie: 0 });
    this.huehner = HUEHNER.flatMap(([s, n], g) => Array.from({ length: n }, (_, i) => ({ g, s: s + (rnd() - .5) * 5, d: (i - (n - 1) / 2) * 2.3 + rnd() - .5, r: rnd() < .5 ? -1 : 1, v: .5 + rnd() * .6, f: rnd() * 9, angst: 0, h: 0, vh: 0, weg: false, an: null, nah: false })));
  }
  emit(n, c, d) { this.ev.push({ n, c, ...d }); }
  start() { this.los = true; }
  /** Tastendrücke warten, bis wirklich gerechnet wird: bei 144 Bildern je Sekunde oder in Zeitlupe gibt es Bilder ohne Rechenschritt */
  step(dt, e) { const m = this.taste ??= {}; for (const k of ['links', 'rechts', 'hopp', 'huhn']) m[k] ||= !!e[k]; this.rest = Math.min(.1, this.rest + dt); let f = true; while (this.rest >= DT) { this.rest -= DT; this.sub(DT, f ? { ...e, ...m } : e, f); if (f) this.taste = {}; f = false; } }
  get platz() { return 1 + this.k.filter((c) => !c.ich && (c.ziel != null && (this.ich.ziel == null || c.ziel < this.ich.ziel) || c.ziel == null && this.ich.ziel == null && c.s > this.ich.s)).length; }
  sub(h, e, f) {
    if (!this.los) return; this.t += h; for (const c of this.k) { if (c.phase === 'schub') c.ich ? this.schieben(c, h, e, f) : this.schubKi(c, h); else this.rollen(c, h, c.ich ? e : this.ki(c, h), f || !c.ich); } this.kontakt(h); this.huhn(h);
  }
  // --- Anschieben ---
  /** Pendel schwingt im Takt; Tritt gilt, wenn die Taste zur Seite passt und das Pendel nahe am Ausschlag ist */
  schieben(c, h, e, f) {
    const p = takt(c.tritt); c.schubT += h; c.stolper = Math.max(0, c.stolper - h); c.pendel += c.richt * h * 2 / p; if (c.pendel * c.richt > 1.32) { c.richt *= -1; c.pendel = clamp(c.pendel, -1.32, 1.32); if (c.offen) { c.serie = 0; } c.offen = true; }
    const l = f && e.links ? -1 : f && e.rechts ? 1 : 0; if (l && !c.stolper) {
      const q = 1 - Math.abs(Math.abs(c.pendel) - 1) / .75, passt = Math.sign(c.pendel) === l && c.seite !== l; if (passt && q > 0) { c.seite = l; c.tritt++; c.offen = false; c.guete = q; c.serie = q > .6 ? c.serie + 1 : 0; c.v = Math.min(9.6, c.v + .42 + q * .85); this.emit('tritt', c, { q }); } else { c.stolper = .22; c.serie = 0; c.v *= .9; this.emit('stolper', c); } }
    c.v = Math.max(0, c.v - (.75 + c.v * .05) * h); c.s += c.v * h; c.d += clamp(-c.d, -1, 1) * h * .3; c.rad += c.v * h; c.y = this.T.hoehe(c.s, c.d); c.h = 0;
    if (c.v < 1.2 && c.schubT > 5) c.v = Math.max(c.v, 1.2); // niemand bleibt oben stehen
    if (f && e.hopp && c.s > 9) { const q = clamp((c.s - 14) / (START - 1.5 - 14), 0, 1); c.phase = 'rennen'; c.v += .3 + q * 1.5; this.emit('aufsprung', c, { q }); } else if (c.s > START + 1) { c.phase = 'rennen'; c.v *= .82; c.wackel = .8; this.emit('hechtsprung', c); }
  }
  schubKi(c, h) { c.schubT += h; if (c.schubT < .15 + (1 - c.schub) * .6) return; c.v = Math.min(5.6 + c.schub * 2.6, c.v + (2.1 + c.schub * 1.1) * h * (1 - c.v / 14)); c.s += c.v * h; c.rad += c.v * h; c.y = this.T.hoehe(c.s, c.d); if (c.s > START - 2.5) { c.phase = 'rennen'; c.v += .8; this.emit('aufsprung', c, { q: .6 }); } }
  // --- Fahren ---
  rollen(c, h, e, f) {
    const { T } = this, s = c.s, K = T.at(T.k, s), B = T.at(T.b, s), bank = Math.sin(T.at(T.bank, s)); c.wackel = Math.max(0, c.wackel - h * 1.4); c.hopT = Math.max(0, c.hopT - h); c.dreck = Math.max(0, c.dreck - h); c.lenk += clamp(e.lenk - c.lenk, -h * 7, h * 7); c.duck += clamp((e.duck ? 1 : 0) - c.duck, -h * 5, h * 5); c.brems = e.brems;
    const ziel = s > ZIEL; if (ziel && c.ziel == null) { c.ziel = this.t; this.emit('ziel', c); }
    c.seife = false; if (!c.luft) for (const z of SEIFE) if (s > z[0] && s < z[1] && Math.abs(c.d - T.seifeD(z, s)) < 1.05) c.seife = true;
    // Windschatten
    let sog = 0; for (const o of this.k) if (o !== c && o.s > s + 1.8 && o.s < s + 13 && Math.abs(o.d - c.d) < 1.35) sog = Math.max(sog, 1 - (o.s - s - 1.8) / 14); c.sog += clamp(sog - c.sog, -h * 3, h * 1.6);
    let a = GS * T.gefaelle(s) * (c.luft ? .6 : 1); const rand = B - .75 - Math.abs(c.d); a -= .15 + (c.seife ? -1.7 : 0) + (!c.luft && rand < .5 ? 1.5 : 0) + (c.brems ? 7.5 * c.brems * (c.seife ? .4 : 1) * clamp((c.v - 4) / 4, 0, 1) : 0); /* der Fuß schleift, hält aber nie ganz an */ if (f && e.huhn && c.bord > 0 && c.flatter <= 0) this.flattern(c); c.flatter = Math.max(0, c.flatter - h); if (c.flatter > 0) a += 3.4; c.puste = Math.max(0, c.puste - h); if (!c.luft) for (const z of GEBLAESE) if (s > z[0] && s < z[1] && Math.abs(c.d - z[2]) < GEBL_B) { if (c.puste <= 0) this.emit('puste', c); c.puste = .3; } if (c.puste > 0 && c.v < 37) a += c.ich ? 13 : c.gum > .25 ? 3 : 9; const vor = c.ich || this.ich.ziel != null ? 0 : s - this.ich.s - c.vorn + 24 * clamp((s - 780) / 150, 0, 1); c.gum += clamp((c.ich ? 0 : clamp(vor / 45, -1, 1)) - c.gum, -h * 1.2, h * 1.2); if (c.gum > 0) a -= c.gum * Math.max(0, c.v - 10) * .3; else a -= c.gum * 1.5; const te = c.tempo; /* wer weit vor dir fährt, winkt ins Publikum und lässt rollen; wer hinten liegt, legt sich ins Zeug */ a -= c.v * c.v * .00134 / (te * te) * (1 - .24 * c.duck) * (1 - .38 * c.sog); if (ziel) a = c.s > HEU - 26 ? (c.v > 13 ? -5 : (12 - c.v) * 2) : (17 - c.v) * .5; else if (!c.brems || c.v < 5) a = Math.max(a, (15 - c.v) * .3); // Schwung kommt nach Pannen schnell zurück
    // Lenken: Haftung begrenzt, Neigung hilft
    const griff = (c.seife ? 7.2 : 12.4) * (c.wackel > .4 ? .75 : 1), l = c.lenk * (1 - .38 * c.duck) * (c.brems ? 1.2 : 1), will = l * Math.min(.1, (c.ich ? 11.5 : 17) / Math.max(30, c.v * c.v)) * c.v * c.v, hang = -9 * bank * 0 + G * bank; let aq = c.luft ? will * .16 : will; const max = griff + hang * Math.sign(aq || 1), rutsch = c.luft ? 0 : Math.max(0, Math.abs(aq) - Math.max(3, max)); if (rutsch) { aq = Math.sign(aq) * Math.max(3, max); a -= rutsch * .42; } c.rutsch = rutsch + (c.brems && c.v > 6 ? 2 : 0);
    const hilf = c.luft ? 0 : (c.ich ? HILFE : .5) * K * c.v; c.psi += (aq / Math.max(4, c.v) + hilf) * h - K * c.v * Math.cos(c.psi) * h; if (Math.abs(c.lenk) < .15 && !c.luft) c.psi *= Math.exp(-(c.ich ? 5 : 1.3) * h); if (c.luft) c.psi += K * c.v * h * .7; c.psi = clamp(c.psi, -.75, .75); c.v = Math.max(0, c.v + a * h);
    const ds = c.v * Math.cos(c.psi) / Math.max(.5, 1 - c.d * K) * h; c.s += ds; c.d += c.v * Math.sin(c.psi) * h; c.rad += c.v * h; c.lehn += clamp((aq / 13) - c.lehn, -h * 6, h * 6);
    // Höhe: fliegt, wenn die Bahn schneller fällt als die Kiste
    const Y = T.hoehe(c.s, c.d), graben = c.s > GRABEN[0] && c.s < GRABEN[1]; if (f && e.hopp && !c.luft && c.hopT <= 0) { c.vy = Math.max(c.vy, 0) + 3.9; c.luft = true; c.luftT = 0; c.hopT = .95; c.luftMax = 0; c.y += .02; this.emit('hopp', c); }
    if (c.luft) { c.vy -= G * h; c.y += c.vy * h; c.luftT += h; c.luftMax = Math.max(c.luftMax, c.y - Y); if (c.y <= Y) { const auf = -(c.vy - (Y - (c.yAlt ?? Y)) / h); c.luft = false; c.y = Y; c.vy = 0; const sch = Math.abs(c.psi); c.v *= 1 - clamp(auf - 3, 0, 9) * .006 - clamp(sch - .12, 0, .5) * .35; if (sch > .22) c.wackel = .8; if (c.luftT > .22) this.emit('landung', c, { auf, zeit: c.luftT, schief: sch }); if (graben && !ziel) this.guelle(c); } }
    else { const vy = (Y - c.y) / h; if (vy < c.vy - G * h * 1.6 - .25 && c.v > 5) { c.luft = true; c.luftT = 0; c.luftMax = 0; c.vy = Math.min(c.vy, 7.5); c.y += c.vy * h; if (c.vy > 1.4) this.emit('flug', c, { vy: c.vy }); } else { c.vy = clamp(vy, -14, 8); c.y = Y; if (graben) this.guelle(c); } } c.yAlt = Y; c.h = c.y - Y;
    // Rand
    const m = B - .72; if (Math.abs(c.d) > m) { const q = Math.sign(c.d), vq = c.v * Math.sin(c.psi) * q; c.d = q * m; if (vq > 0) { const k = clamp(vq / 7, 0, 1); c.v *= 1 - .03 - .24 * k; c.psi = -c.psi * .3; c.wackel = Math.max(c.wackel, k); if (vq > .7) this.emit('wand', c, { k, q }); } }
    if (c.s > HEU - 1.6 && c.phase !== 'heu') { c.phase = 'heu'; this.emit('heu', c, { v: c.v }); c.v = 0; } if (c.phase === 'heu') { c.s = Math.min(c.s, HEU - 1.2); c.v = 0; }
    if (!c.luft || c.h < .55) for (let i = 0; i < DINGE.length; i++) { const o = DINGE[i], x = c.s - o.s, y = c.d - o.d; if (Math.abs(x) > 4) continue; if (o.art === 'pfuetze') { if (!c.luft && x * x / (o.l * o.l) + y * y / (o.b * o.b) < 1 && c.letzt !== i) { c.letzt = i; c.v *= .84; c.dreck = 1.6; this.emit('pfuetze', c, { o }); } } else { const r = o.art === 'kuh' ? 1.75 : 1.5; if (x * x * .8 + y * y < r * r && c.letzt !== i && c.h < 1) { c.letzt = i; const q = Math.sign(y) || 1; c.v *= o.art === 'kuh' ? .55 : .7; c.d += q * .5; c.psi = q * .22; c.wackel = 1; this.emit(o.art, c, { o, idx: i }); } } }
  }
  guelle(c) { c.v = Math.max(5.5, c.v * .42); c.s = GRABEN[1] + .1; c.y = this.T.hoehe(c.s, c.d) + .2; c.vy = 4.2; c.luft = true; c.luftT = 0; c.psi = 0; c.dreck = 3; c.wackel = 1; this.emit('guelle', c); }
  /** Rempler zwischen Kisten */
  kontakt() { const K = this.k; for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) { const a = K[i], b = K[j], x = b.s - a.s, y = b.d - a.d; if (a.ziel != null && b.ziel != null || Math.abs(x) > 2.35 || Math.abs(y) > 1.55 || Math.abs(a.h - b.h) > .9 || a.phase === 'heu' || b.phase === 'heu') continue; const py = 1.55 - Math.abs(y), px = 2.35 - Math.abs(x), q = Math.sign(y) || 1; if (py < px * .9) { const w = a.ich ? .3 : b.ich ? .7 : .5; a.d -= q * py * w; b.d += q * py * (1 - w); const da = a.v * Math.sin(a.psi), db = b.v * Math.sin(b.psi), r = (da - db) * q; if (r > 0) { const st = (r * .7 + .5) * q; a.psi = clamp(a.psi - st * (a.ich ? .45 : 1) / Math.max(5, a.v), -.5, .5); b.psi = clamp(b.psi + st * (b.ich ? .45 : 1) / Math.max(5, b.v), -.5, .5); } if (this.t - (this.rT ?? 0) > .35) { this.rT = this.t; this.emit('rempler', a.ich ? a : b, { a, b, k: clamp(Math.abs(r) / 4, .2, 1) }); } } else { const [h, v] = x > 0 ? [a, b] : [b, a], dv = h.v - v.v; if (dv > 0) { h.v -= dv * (h.ich ? .45 : .62); v.v += dv * .5; if (this.t - (this.rT ?? 0) > .35) { this.rT = this.t; this.emit('rempler', a.ich ? a : b, { a, b, k: clamp(dv / 5, .2, 1) }); } } h.s -= px * .3; } } }
  huhn(h) {
    for (const u of this.huehner) { u.f += h; if (u.an) continue; if (u.weg) { if (u.weg > 0) { u.weg -= h; u.s += u.vs * h; u.d += u.r * 3.4 * h; u.vh -= 1.6 * h; u.h += u.vh * h; if (u.weg <= 0) { u.weg = -1; u.h = -40; } } continue; } const B = this.T.at(this.T.b, u.s) - .5; let nah = 99, wer = null; for (const c of this.k) { const x = u.s - c.s; if (x > -1.2 && x < nah) { nah = x; wer = c; } } if (nah < 15 && !u.angst) { u.angst = 1; u.r = wer && Math.abs(wer.d - u.d) < 1.8 ? Math.sign(u.d - wer.d) || 1 : u.r; u.vh = 2.4 + this.rnd() * 1.4; if (this.ich.s < u.s + 20) this.emit('gacker', wer, { u }); }
      if (!u.angst) { if (Math.sin(u.f * 1.7) > -.35) u.d += u.r * u.v * h; } else u.d += u.r * (2.3 + u.v) * h; if (Math.abs(u.d) > B) { u.d = Math.sign(u.d) * B; if (!u.angst) u.r *= -1; else u.r = 0; } u.vh -= 9 * h; u.h += u.vh * h; if (u.h < 0) { u.h = 0; u.vh = u.angst && u.r ? 1.8 : 0; }
      const c = this.ich, x = u.s - c.s, y = Math.abs(u.d - c.d); if (Math.abs(x) < 1.35 && y < 1.02 && c.h < .75) { u.an = c; c.huhn++; c.bord++; c.v *= .9; c.wackel = Math.max(c.wackel, .5); this.emit('huhn', c, { u }); } else if (Math.abs(x) < .7 && y < 2 && !u.nah) { u.nah = true; this.emit('knapp', c, { u, h: c.h }); } }
  }
  /** ein mitfahrendes Huhn flattert los: kurzer Schub, dann ist es weg */
  flattern(c) { const u = this.huehner.findLast((q) => q.an === c); if (!u) return; c.bord--; c.flatter = 1.25; Object.assign(u, { an: null, weg: 2.6, s: c.s, d: c.d, h: c.h + 1, vh: 4.5, vs: c.v * .8, r: this.rnd() < .5 ? -1 : 1 }); this.emit('flattern', c, { u }); }
  // --- Gegner ---
  /** Linie suchen, dann Linie halten; anderen Kisten ausweichen */
  ki(c, h) {
    const { T } = this, v = c.v, B = T.at(T.b, c.s + 8) - 1.1, W = 4.5 + v * .33; c.linie ??= linie(T, c.mut, c.phi); c.denk = (c.denk ?? 0) - h; const at = (s) => { const x = Math.max(0, Math.min(c.linie.length - 1.001, s / 4)), i = x | 0; return c.linie[i] + (c.linie[i + 1] - c.linie[i]) * (x - i); };
    if (c.denk <= 0) { c.denk = .12 + this.rnd() * .1; let u = 0; for (const o of this.k) if (o !== c && o.ziel == null && o.s > c.s - 1.5 && o.s < c.s + 10 && o.v < v + .3) { const y = c.d - o.d; if (Math.abs(y) < 1.9) u = (Math.abs(o.d) > B - 1.6 ? -Math.sign(o.d) : Math.sign(y) || 1) * 1.7; } c.aus = u; } c.ausw = (c.ausw ?? 0) + clamp((c.aus ?? 0) - (c.ausw ?? 0), -h * 3, h * 3);
    const z = c.ziel != null ? (c.i - 2.5) * 2 : clamp(at(c.s + W) + c.ausw, -B, B); c.best = z; const soll = Math.atan2(z - c.d, W), eng = Math.abs(T.at(T.k, c.s + v * .7)) > .021, gegen = T.at(T.k, c.s + 2) * v * (1 - (c.ich ? HILFE : .5)), max = Math.min(.1, (c.ich ? 11.5 : 17) / Math.max(30, v * v)) * v; return { lenk: clamp(((soll - c.psi) * 3.6 + gegen) / max / (1 - .38 * c.duck), -1, 1), duck: !eng && c.mut > .25, brems: 0, hopp: false };
  }
}
/** beste Linie über die Strecke (dynamische Planung): mut = wie gern über Seife; je 4 m ein d-Wert */
export function linie(T, mut, laune = 0) {
  const N = Math.ceil(T.L / 4) + 1, M = 25, D = (j) => (j - 12) * .45, C = [], von = []; let alt = new Float64Array(M);
  const kosten = (i, d) => { const s = i * 4, B = T.at(T.b, s) - 1.05; if (Math.abs(d) > B) return 400 + Math.abs(d) * 30; let c = Math.max(0, Math.abs(d) - B + .9) * .7 - T.at(T.k, s) * d * 2.2 + Math.abs(d - Math.sin(s * .021 + laune) * 1.6) * .1 * (1.2 - mut); for (const o of DINGE) { const x = Math.abs(o.s - s), y = Math.abs(d - o.d), r = o.art === 'pfuetze' ? o.b + .75 : o.art === 'kuh' ? 2.35 : 2.1; if (x < (o.art === 'pfuetze' ? o.l + 2 : 4.2) && y < r) c += o.art === 'pfuetze' ? 5 : 30; } for (const z of SEIFE) if (s >= z[0] && s <= z[1] && Math.abs(d - T.seifeD(z, s)) < .8) c -= 1.5 * mut; for (const z of GEBLAESE) if (s >= z[0] - 3 && s <= z[1] && Math.abs(d - z[2]) < GEBL_B - .3) c -= 1 + 3 * mut; return c; };
  for (let i = 0; i < N; i++) { const neu = new Float64Array(M), w = new Int8Array(M); for (let j = 0; j < M; j++) { let b = 1e9, bj = j; for (let q = -2; q <= 2; q++) { const k = j + q; if (k < 0 || k >= M) continue; const c = alt[k] + q * q * .16; if (c < b) { b = c; bj = k; } } neu[j] = b + kosten(i, D(j)); w[j] = bj; } alt = neu; C.push(neu); von.push(w); }
  let j = 0; for (let k = 1; k < M; k++) if (alt[k] < alt[j]) j = k; const L = new Float64Array(N); for (let i = N - 1; i >= 0; i--) { L[i] = D(j); j = von[i][j]; } for (let k = 0; k < 2; k++) { const o = L.slice(); for (let i = 1; i < N - 1; i++) L[i] = (o[i - 1] + o[i] * 2 + o[i + 1]) / 4; } return L;
}

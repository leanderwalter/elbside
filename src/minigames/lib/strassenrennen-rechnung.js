// Rennrechnung ohne Grafik: Fahrgefühl des Spielers (Gas, Drift, Schub, Windschatten), fünf Gegner auf der Ideallinie, Rempler, Rangfolge.
import { wrap } from './strassenrennen-strecke.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;

/** Drei Wagen zur Wahl. v Spitze m/s, a Antritt m/s², q Haftung m/s², drift Ladetempo, m Masse */
export const WAGEN = [
  { id: 'flitzer', name: 'Der Flitzer', typ: 'kleinwagen', farbe: '#d43a2c', v: 57.5, a: 15.5, q: 25.5, drift: 1, m: 1, text: 'Geht um jede Ecke. Verzeiht fast alles, außer Mauern.', werte: [3, 4, 5, 3] },
  { id: 'dienstwagen', name: 'Der Dienstwagen', typ: 'limousine', farbe: '#24405f', v: 60.5, a: 13, q: 23.5, drift: .85, m: 1.7, text: 'Schwer, schnell, unbeeindruckt. Bremst wie eine Behörde.', werte: [5, 2, 3, 2] },
  { id: 'zweitakter', name: 'Die Zweitakt-Rakete', typ: 'wartburg', farbe: '#3f9aa6', v: 56, a: 16.5, q: 22, drift: 1.5, m: .85, text: 'Heck lebt, Auspuff auch. Wer driftet, fliegt.', werte: [2, 5, 2, 5] },
];
/** Käthes Trabant: fährt nur in der Geschichte und steht deshalb nicht in der Auswahl */
export const GERDA = { id: 'gerda', name: 'Gerda', typ: 'trabant', farbe: '#9fc3c0', v: 57, a: 16.5, q: 24, drift: 1.3, m: .85, text: 'Sechsundzwanzig PS und eine Seele.', werte: [3, 5, 3, 4] };
export const WERTE = ['Tempo', 'Antritt', 'Haftung', 'Drift'];

/** Gegner. q/b/v = Kurventempo, Bremse, Spitze; ziel = Meter, um die er gern vor dir läge; hoch = wie viel schneller er höchstens wird, wenn du davonfährst; start = Reaktionszeit */
export const FAHRER = [
  { id: 'tetzlaff', name: 'Dr. Tetzlaff', kurz: 'TET', typ: 'sportwagen', farbe: '#cfa531', karte: '#e2b93b', q: 21.4, b: 27, v: 60, m: 1.15, ziel: 26, hoch: .2, start: .12, outfit: 'anzug', seed: 44, spruch: 'Strafzettel? Das ist bei mir Trinkgeld.' },
  { id: 'ronny', name: 'Taxi-Ronny', kurz: 'RON', typ: 'taxi', farbe: '#e8dcae', karte: '#e9d9a0', q: 20.3, b: 25, v: 58, m: 1.25, ziel: 6, hoch: .16, start: .2, outfit: 'alltag', seed: 71, spruch: 'Ich kenn da eine Abkürzung. Gibt keine? Schade.' },
  { id: 'mandy', name: 'Liefer-Mandy', kurz: 'MAN', typ: 'kleinwagen', farbe: '#e8662c', karte: '#f07a3c', q: 21.6, b: 29, v: 57, m: .95, ziel: 12, hoch: .18, start: .05, outfit: 'sport', female: true, seed: 72, spruch: 'Dreißig Minuten, sonst kalt. Aus dem Weg.' },
  { id: 'herbert', name: 'Herbert, 81', kurz: 'HER', typ: 'trabant', farbe: '#a9c4b4', karte: '#a9d0bb', q: 22.6, b: 24, v: 56.5, m: .7, ziel: 18, hoch: .16, start: .75, outfit: 'opa', seed: 73, spruch: 'Um vier gibt es Kaffee. Bis dahin hab ich Zeit.' },
  { id: 'kevin', name: 'Fahrschüler Kevin', kurz: 'KEV', typ: 'kombi', farbe: '#f3f3ee', karte: '#f4f4f0', q: 18.8, b: 22, v: 56, m: 1.1, ziel: -22, hoch: .12, start: 1.5, outfit: 'student', seed: 74, spruch: 'Spiegel, Schulterblick, Vollgas. Oder?' },
];
export const PLATZ = [[7, -2.1], [13, 2.1], [19, -2.1], [25, 2.1], [31, -2.1], [37, 2.1]]; // Startplätze: Meter hinter der Linie, Seite
const LANG = 4.2, BREIT = 1.86;

export class Rennen {
  constructor(strecke, { wagen = WAGEN[0], runden = 2, zufall = Math.random, leicht = 0 } = {}) {
    Object.assign(this, { S: strecke, runden, zufall, t: 0, los: false, ev: [], letzte: false }); this.ziel = runden * strecke.len;
    const P = this.p = { ich: true, name: 'Du', kurz: 'DU', karte: '#4fc3ff', w: wagen, m: wagen.m, x: 0, z: 0, h: 0, vx: 0, vz: 0, v: 0, st: 0, w0: 0, i: 0, s: 0, d: 0, prog: 0, drift: 0, lade: 0, stufe: 0, kick: 0, kickMax: 1, schub: .25, brennt: false, sog: 0, sogT: 0, hop: 0, nick: 0, wank: 0, wand: 0, wandT: 0, dreh: 0, fest: 0, gas: 0, brems: 0, fertig: null, falsch: 0, beta: 0, streif: 0 };
    this.g = FAHRER.map((f, i) => ({ f, i, name: f.name, kurz: f.kurz, karte: f.karte, m: f.m, V: strecke.tempo(f.q, f.b, f.v), s: 0, d: 0, v: 0, vd: 0, zd: 0, dreh: 0, drehV: 0, h: 0, x: 0, z: 0, vx: 0, vz: 0, prog: 0, schub: 0, art: 0, beta: 0, knall: 0, wach: f.start, denk: i * .02, gas: 0, brems: 0, fertig: null, nah: 0, laune: 1, fehler: 6 + zufall() * 10, wank: 0, ablass: 2, seite: 0 }));
    this.alle = [...this.g, P]; this.leicht = leicht; this.hindernisse = []; this.stell();
  }
  melde(t, o = {}) { this.ev.push({ t, ...o }); }
  stell() {
    this.alle.forEach((c, i) => { const [zur, d] = PLATZ[i], s = this.S.len - zur, q = this.S.punkt(s, d); c.s = s; c.d = c.zd = d; c.prog = -zur; c.x = q.x; c.z = q.z; c.h = q.h; c.i = this.S.idx(s); c.v = c.vx = c.vz = 0; });
  }
  /** Start frei; art: 'traum' | 'gut' | 'normal' | 'verheizt' */
  start(art) { this.los = true; this.t = 0; const p = this.p; this.startart = art; if (art === 'traum') { p.kick = p.kickMax = 1.5; } else if (art === 'gut') { p.kick = p.kickMax = .6; } else if (art === 'verheizt') p.fest = 1.1; }
  schritt(dt, e) { const n = Math.max(1, Math.ceil(dt * 120 - .01)), h = dt / n; for (let i = 0; i < n; i++) this._s(h, e); if (this.los) this._rang(); }
  _s(h, e) {
    if (this.los) this.t += h; const p = this.p; if (!this.los) return;
    if (p.fertig == null) this._spieler(p, h, e); else this._auto(p, h);
    for (const g of this.g) this._gegner(g, h);
    this._abstand(h); if (p.fertig == null) this._rempeln(h);
    for (const c of this.alle) if (c.fertig == null && c.prog >= this.ziel) { c.fertig = this.t - (c.prog - this.ziel) / Math.max(5, c.v); this.melde('ziel', { c }); if (c === p) { p.zv = p.v; p.vd = 0; p.beta = 0; } }
    if (!this.letzte && p.prog > this.ziel - this.S.len) { this.letzte = true; this.melde('letzte'); }
  }
  // --- Spieler ---
  _spieler(p, h, e) {
    const S = this.S, w = p.w, L = S.lage(p.x, p.z, p.i, this._l ??= {}); let sh = Math.sin(p.h), ch = Math.cos(p.h), vf = -p.vx * sh - p.vz * ch, vr = p.vx * ch - p.vz * sh, V = Math.hypot(p.vx, p.vz);
    // Lenkung: Tastatur weich, bei Tempo ruhiger
    const ziel = clamp(e.lenk, -1, 1), rate = (Math.abs(ziel) < Math.abs(p.st) || ziel * p.st < 0 ? 8.5 : 5.2) * (p.drift ? 1.25 : 1); p.st += clamp(ziel - p.st, -rate * h, rate * h);
    p.gas = e.gas; p.brems = e.brems; p.kick = Math.max(0, p.kick - h); p.fest = Math.max(0, p.fest - h); p.wandT = Math.max(0, p.wandT - h); p.hop = Math.max(0, p.hop - h * 4.2);
    // Schub aus der Leiste
    p.brennt = e.schub && p.schub > 0 && vf > 6 && (p.brennt || p.schub > .06); if (p.brennt) { p.schub = Math.max(0, p.schub - h / 3.2); if (p.schub <= 0) p.brennt = false; }
    const rand = Math.abs(L.d) > S.bahn[L.i] + 1.5 ? .975 : 1, vm = w.v * rand * (1 + (p.kick > 0 ? .19 : 0) + (p.brennt ? .15 : 0) + p.sog * .06) * (p.drift ? .955 : 1), schieb = (p.kick > 0 ? 17 : 0) + (p.brennt ? 12 : 0);
    let a = 0; if (p.fest > 0) a = e.gas * w.a * .22; else if (e.gas > 0 || schieb) { const r = clamp(vf / vm, 0, 1.4); a = (e.gas * w.a * (1.08 - .3 * r) + schieb) * (r < 1 ? Math.min(1, (1 - r) * 7 + .04) : 0); if (vf < 0) a = 26; } if (vf > vm) a -= (vf - vm) * 1.5 + 1; if (!e.gas && !schieb && vf > 0) a -= 2.2 + vf * .035;
    if (e.brems > 0) { if (vf > .6) a -= e.brems * (p.drift ? 13 : 30); else if (vf > -11) a -= e.brems * 11; } else if (vf < 0 && !e.gas) a += Math.min(12, -vf / h);
    a -= Math.abs(p.st) * vf * .035; vf += a * h; p.nick = lerp(p.nick, clamp(-a * .0022, -.05, .045), 1 - Math.exp(-9 * h));
    // Drift beginnen / halten / loslassen
    if (e.drift && !p.drift && vf > 13 && Math.abs(p.st) > .22 && Math.abs(e.lenk) > .2 && p.wandT <= 0) { p.drift = -Math.sign(p.st); p.lade = 0; p.stufe = 0; p.hop = 1; p.richt = Math.atan2(-p.vx, -p.vz); this.melde('drift', { an: true }); } // drift = +1 links
    if (p.drift) {
      const innen = -p.st * p.drift, f = clamp(.66 + .64 * innen, .1, 1.3), q = w.q * 1.16; V = Math.max(1, Math.hypot(vf, vr)); V += (a > 0 ? 0 : 0); const om = p.drift * q * f / Math.max(12, V); let phi = Math.atan2(-(vf * -sh + vr * ch), -(vf * -ch - vr * sh)); phi += om * h; const bz = p.drift * (.34 + .24 * clamp(innen, -.6, 1)); p.beta += (bz - p.beta) * (1 - Math.exp(-6.5 * h)); p.h = wrap(phi + p.beta); p.vx = -Math.sin(phi) * V; p.vz = -Math.cos(phi) * V; p.w0 = om;
      const eng = .55 + .75 * clamp(innen, 0, 1); p.lade += h * eng * w.drift * clamp(V / 34, .5, 1.15); p.schub = Math.min(1, p.schub + h * .05 * eng * w.drift); const st = p.lade > 2.35 ? 3 : p.lade > 1.35 ? 2 : p.lade > .6 ? 1 : 0; if (st > p.stufe) { p.stufe = st; this.melde('stufe', { st }); }
      if (!e.drift || V < 9 || e.brems > .6 && V < 14) { if (p.stufe && !(V < 9)) { p.kick = p.kickMax = [0, .65, 1.15, 1.75][p.stufe]; this.melde('kick', { st: p.stufe }); } else this.melde('drift', { an: false }); p.drift = 0; p.stufe = 0; p.lade = 0; }
      V = Math.hypot(p.vx, p.vz);
    } else {
      p.beta *= Math.exp(-7 * h); const tief = Math.sign(vf) * Math.min(Math.abs(vf) / 5.6, w.q / Math.max(4, Math.abs(vf))), wz = -p.st * tief * (e.brems > .4 && vf > 8 ? 1.12 : 1); p.w0 += (wz - p.w0) * (1 - Math.exp(-14 * h)); p.h = wrap(p.h + p.w0 * h);
      // Hilfslenkung: ohne Lenkbefehl sanft zur Straße ausrichten
      if (Math.abs(e.lenk) < .1 && vf > 12) { const q = wrap(S.kurs(L.s + vf * .12) - p.h); if (Math.abs(q) < .5) p.h += q * h * 1.15; }
      sh = Math.sin(p.h); ch = Math.cos(p.h); const nv = vr * Math.exp(-9.5 * h); vf = Math.sign(vf || 1) * Math.sqrt(vf * vf + (vr * vr - nv * nv) * .9); p.vx = -sh * vf + ch * nv; p.vz = -ch * vf - sh * nv; p.quer = nv;
    }
    p.x += p.vx * h; p.z += p.vz * h; p.v = Math.hypot(p.vx, p.vz) * (p.vx * -Math.sin(p.h) + p.vz * -Math.cos(p.h) < 0 ? -1 : 1);
    p.wank = lerp(p.wank, clamp(p.w0 * p.v * .0021, -.07, .07), 1 - Math.exp(-7 * h));
    // Bande
    const Q = S.lage(p.x, p.z, p.i, this._q ??= {}), i = Q.i; let rel = wrap(p.h - Q.h); const halb = .92 + Math.abs(Math.sin(rel)) * 1.15, lim = (Q.d > 0 ? S.wert(S.r, Q.s) : S.wert(S.l, Q.s)) - halb; p.wand = lim - Math.abs(Q.d);
    if (p.wand < 0) {
      const sg = Math.sign(Q.d), nx = Math.cos(Q.h) * sg, nz = -Math.sin(Q.h) * sg, vn = p.vx * nx + p.vz * nz; p.x += nx * p.wand; p.z += nz * p.wand; p.streif = .12;
      if (vn > 0) { const tx = -Math.sin(Q.h), tz = -Math.cos(Q.h); let vt = p.vx * tx + p.vz * tz; vt *= 1 - clamp(vn * .013, 0, .34); const zur = -vn * (vn > 6 ? .26 : 0); p.vx = tx * vt + nx * zur; p.vz = tz * vt + nz * zur;
        if (vn > 2.5) this.melde('wand', { k: vn, sg, x: p.x + nx * .95, z: p.z + nz * .95 }); if (vn > 6.5) { p.drift && this.melde('drift', { an: false }); p.drift = p.lade = p.stufe = 0; p.wandT = .35; p.kick = Math.min(p.kick, .2); }
        if (Math.abs(rel) < 1.75) p.h = wrap(p.h - rel * clamp(.05 + vn * .016, 0, .42)); }
      const br = Math.exp(-.55 * h); p.vx *= br; p.vz *= br; Q.d = sg * lim; if (Math.abs(rel) < 1.75) p.h = wrap(p.h - rel * 2.2 * h);
    } else p.streif = Math.max(0, p.streif - h);
    // Bandenkuss: knapp und schnell vorbei
    if (p.wand > .02 && p.wand < .5 && p.v > 32) { p.kuss = (p.kuss ?? 0) + h; if (p.kuss > .45 && !(p.kussT > 0)) { p.kussT = 3; this.plus(.08); this.melde('nah', { art: 'bande' }); } } else p.kuss = 0; p.kussT = Math.max(0, (p.kussT ?? 0) - h);
    let ds = Q.s - p.s; if (ds > S.len / 2) ds -= S.len; if (ds < -S.len / 2) ds += S.len; p.prog += ds; p.s = Q.s; p.d = Q.d; p.i = i;
    p.falsch = Math.abs(rel) > 1.9 && p.v > 3 ? p.falsch + h : 0; p.steh = e.gas > .3 && Math.abs(p.v) < 2.5 && !p.fest ? (p.steh ?? 0) + h : 0; if (p.steh > 2) this.zurueck();
    // Windschatten
    let sog = 0; for (const g of this.g) { const a1 = g.prog - p.prog; if (a1 > 3.5 && a1 < 24 && Math.abs(g.d - p.d) < 1.5 && p.v > 24) sog = Math.max(sog, 1 - Math.max(0, a1 - 14) / 14); } p.sog += (sog - p.sog) * (1 - Math.exp(-(sog > p.sog ? 2.2 : 3.2) * h)); if (p.sog > .55) { p.sogT += h; this.plus(h * .11); if (p.sogT > .7 && !p.sogM) { p.sogM = true; this.melde('sog'); } } else if (p.sog < .2) { p.sogT = 0; p.sogM = false; }
  }
  plus(n) { this.p.schub = Math.min(1, this.p.schub + n); }
  /** zurück auf die Strecke, Blick nach vorn */
  zurueck() { const p = this.p, d = clamp(this.S.linie[p.i], -this.S.l[p.i] + 1.6, this.S.r[p.i] - 1.6), q = this.S.punkt(p.s, d); Object.assign(p, { x: q.x, z: q.z, h: q.h, vx: -Math.sin(q.h) * 9, vz: -Math.cos(q.h) * 9, w0: 0, st: 0, drift: 0, lade: 0, stufe: 0, steh: 0, falsch: 0, kick: 0, beta: 0 }); this.melde('zurueck'); }
  // --- Gegner: Streckenkoordinaten, damit niemand hängen bleibt ---
  _gegner(g, h) {
    const S = this.S, f = g.f, p = this.p; if (g.wach > 0) { g.wach -= h; g.gas = f.id === 'kevin' ? .2 : .6; this._ort(g, h); return; }
    g.nah = Math.max(0, g.nah - h); g.knall = Math.max(0, g.knall - h); g.schub = Math.max(0, g.schub - h); g.denk -= h; if (g.denk <= 0) { g.denk += .1; this._denk(g); }
    const vor = S.wert(g.V, g.s + g.v * .12); const ab = p.prog - g.prog + f.ziel - this.leicht * 600 - 42 * (1 - clamp((this.ziel - p.prog - 60) / 700, 0, 1)); /* auf den letzten 700 m entscheidest du: das Feld zieht sich zurück bis an deine Stoßstange */ let gum = 1 + clamp(ab / (ab > 0 ? 300 : 420), (f.id === 'tetzlaff' ? -.07 : -.1) - this.leicht * 1.5, f.hoch) - this.leicht * .5; if (p.fertig != null) gum = 1; if (this.t < 6) gum = Math.max(gum, 1);
    let vz = vor * gum * g.laune * (g.schub > 0 ? 1.12 : 1); if (g.fertig != null) vz *= .62; vz = Math.min(vz, g.folge ?? 1e9); { const a = p.prog - g.prog; if (a > 0 && a < 11 && Math.abs(p.d - g.d) < 1.8 && p.fertig == null && this.t > 4) vz = Math.min(vz, Math.max(7, Math.abs(p.v)) + (a - 5.6) * 1.4); } // hinter dir wird gedrängelt, nicht geschoben if (g.dreh) vz = Math.min(vz, 9);
    const r = clamp(g.v / f.v, 0, 1), beschl = (15.5 * (1.05 - .55 * r) * Math.max(1, gum) ** 2 + (g.schub > 0 ? 8 : 0)) * (this.t < 3 ? 1.02 : 1); const alt = g.v; if (g.v < vz) { g.v = Math.min(vz, g.v + beschl * h); g.gas = 1; g.brems = 0; } else { const b = g.dreh ? 16 : f.b + 4; g.v = Math.max(vz, g.v - b * h); const hart = (alt - g.v) / h > 5; g.gas = hart ? 0 : .5; g.brems = hart ? 1 : 0; }
    // Querbewegung: gedämpfte Feder zum gewünschten Abstand
    const mv = clamp(g.v * .13 + .4, 0, 6.5), w = clamp((g.zd - g.d) * 2.6, -mv, mv); g.vd += clamp(w - g.vd, -17 * h, 17 * h); g.d += g.vd * h; const L = S.wert(S.l, g.s) - 1.05, R = S.wert(S.r, g.s) - 1.05; if (g.d < -L) { g.d = -L; if (g.vd < -2.5) { this.melde('gwand', { c: g }); g.v *= .93; } g.vd = Math.max(0, g.vd) * .3; } if (g.d > R) { g.d = R; if (g.vd > 2.5) { this.melde('gwand', { c: g }); g.v *= .93; } g.vd = Math.min(0, g.vd) * .3; }
    // auf der Innenbahn ist der Weg kürzer
    const k = S.wert(S.k, g.s), ds = g.v * h / clamp(1 + k * g.d, .72, 1.35); g.s = (g.s + ds) % S.len; g.prog += ds; g.i = S.idx(g.s); this._ort(g, h);
  }
  _ort(g, h) {
    const S = this.S, q = S.punkt(g.s, g.d, g._o ??= {}), kl = S.wert(S.kl, g.s), quer = kl * g.v * g.v, bz = clamp(quer * .0062 * (g.f.id === 'herbert' ? .35 : g.f.id === 'mandy' ? 1.5 : 1), -.3, .3); g.beta += (bz - g.beta) * (1 - Math.exp(-6 * h));
    if (g.dreh) { // Dreher: austrudeln, dann auf dem kürzesten Weg wieder nach vorn
      if (!g.fang) { g.drehW = (g.drehW ?? 0) + g.dreh * h; g.dreh *= Math.exp(-1.25 * h); if (Math.abs(g.dreh) < 2.4) { g.fang = true; g.drehW = wrap(g.drehW); } } else { g.drehW *= Math.exp(-5 * h); if (Math.abs(g.drehW) < .05) { g.dreh = 0; g.drehW = 0; g.fang = false; } }
    }
    const ph = q.h - Math.atan2(g.vd, Math.max(6, g.v)); g.vx = -Math.sin(ph) * g.v; g.vz = -Math.cos(ph) * g.v; g.h = wrap(ph + g.beta + (g.drehW ?? 0)); g.x = q.x; g.z = q.z; g.wank = lerp(g.wank, clamp(quer * .0021, -.06, .06), 1 - Math.exp(-6 * h));
  }
  /** zehnmal je Sekunde: Linie wählen, überholen, blocken, Launen */
  _denk(g) {
    const S = this.S, f = g.f, p = this.p, i = (g.i + Math.round(g.v * .3 / S.ds)) % S.n, L = S.l[i] - 1.35, R = S.r[i] - 1.35; let z = S.linie[i], folge = 1e9; const eng = Math.abs(S.kl[i]) > .012;
    if (f.id === 'ronny') z += Math.sin(g.prog * .021) * .9; if (f.id === 'mandy') z *= 1.04; if (f.id === 'kevin') z = lerp(z, 1.6, eng ? .1 : .6); if (f.id === 'herbert') z *= .96;
    // Launen: Mandy bremst mal zu spät, Kevin erschrickt
    g.fehler -= .1; if (g.fehler < 0 && this.t > 8 && g.fertig == null) { if (f.id === 'mandy') { g.fehler = 11 + this.zufall() * 9; g.laune = 1.05; g.launeT = 2.2; } else if (f.id === 'kevin') { g.fehler = 8 + this.zufall() * 8; g.laune = .86; g.launeT = 1.3; if (Math.abs(p.prog - g.prog) < 60) this.melde('spruch', { c: g, art: 'schreck' }); } else g.fehler = 99; } if (g.launeT > 0) { g.launeT -= .1; if (f.id === 'mandy') z += -Math.sign(S.kl[i]) * -1.2 * (eng ? -1 : 0); if (g.launeT <= 0) g.laune = 1; }
    // Tetzlaff kauft sich frei
    if (f.id === 'tetzlaff' && this.letzte && g.ablass > 0 && g.fertig == null && p.prog - g.prog > 6 && p.prog - g.prog < 140 && g.schub <= 0 && p.prog < this.ziel - 250 && Math.abs(S.kl[i]) < .008 && (g.abT = (g.abT ?? 2) - .1) < 0) { g.ablass--; g.abT = 14; g.schub = 2.6; this.melde('ablass', { c: g }); }
    // Vordermann oder Hindernis?
    const blick = clamp(g.v * .85, 9, 38); let vorn = null, vs = 1e9; for (const o of this.alle) { if (o === g || o.wach > 0 && o.prog < g.prog) continue; const a = o.prog - g.prog; if (a > 0 && a < blick && a < vs && Math.abs(o.d - z) < 2.35 && g.v - Math.abs(o.v) * (o.dreh ? 0 : 1) > -2.5) { vorn = o; vs = a; } }
    for (const o of this.hindernisse) { if (!o.aktiv) continue; let a = o.s - g.s; if (a < 0) a += S.len; if (a < blick * 1.3 && a < vs && Math.abs(o.d - z) < 2 + o.r) { vorn = o; vs = a; } }
    if (vorn) { const br = vorn.r ? 1.4 + vorn.r : f.id === 'mandy' ? 2.15 : 2.45, a = vorn.d - br, b = vorn.d + br, ga = a > -L, gb = b < R; let n = null; if (ga && gb) { n = g.seite < 0 && Math.abs(a - g.d) < 4 ? a : g.seite > 0 && Math.abs(b - g.d) < 4 ? b : Math.abs(a - z) + Math.abs(a - g.d) < Math.abs(b - z) + Math.abs(b - g.d) ? a : b; } else if (ga) n = a; else if (gb) n = b; if (n != null) { g.seite = Math.sign(n - vorn.d); z = n; if (vs < 7 && Math.abs(vorn.d - g.d) < 1.8) folge = Math.abs(vorn.v ?? 0) + 1.5; } else if (vs < 12) folge = Math.abs(vorn.v ?? 0) + (vs - 5.5) * .8; } else g.seite = 0;
    // blocken: nur Tetzlaff, und nur anständig
    if (f.id === 'tetzlaff' && !vorn && !eng && p.fertig == null) { const a = g.prog - p.prog; if (a > 5 && a < 17 && p.v > g.v - 2) z = lerp(z, clamp(p.d, -L, R), .55); }
    // Nachbarn neben mir nicht wegdrücken
    for (const o of this.alle) { if (o === g) continue; const a = Math.abs(o.prog - g.prog); if (a < 5.4) { const q = o.d - g.d; if (q > 0 && z > o.d - 2.1) z = Math.min(z, o.d - 2.1); if (q < 0 && z < o.d + 2.1) z = Math.max(z, o.d + 2.1); } }
    if (g.fertig != null) z = 2.4; g.zd = clamp(z, -L, R); g.folge = folge;
  }
  /** nach dem Ziel rollt der Spieler von selbst aus */
  _auto(p, h) { const S = this.S; p.zv = Math.max(13, p.zv - 9 * h); p.v = p.zv; const zd = clamp(S.linie[(p.i + 12) % S.n] - 1, -2.6, 2.6); p.d += clamp(zd - p.d, -2.4 * h, 2.4 * h); p.s = (p.s + p.v * h) % S.len; p.prog += p.v * h; p.i = S.idx(p.s); const q = S.punkt(p.s, p.d, this._l); p.x += (q.x - p.x) * (1 - Math.exp(-6 * h)) + 0; p.z += (q.z - p.z) * (1 - Math.exp(-6 * h)); const a = wrap(q.h - p.h); p.h = wrap(p.h + a * (1 - Math.exp(-5 * h))); p.vx = -Math.sin(q.h) * p.v; p.vz = -Math.cos(q.h) * p.v; p.x += p.vx * h * .0; p.st *= .95; p.drift = 0; p.kick = 0; p.brennt = false; p.sog = 0; p.gas = .2; p.brems = 0; p.wank *= .95; p.nick *= .95; p.beta = 0; p.streif = 0; }
  /** Gegner untereinander auseinanderhalten */
  _abstand(h) { const G = this.g; for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) { let a = G[i], b = G[j], ds = b.prog - a.prog; if (Math.abs(ds) > LANG) continue; const dd = b.d - a.d, pd = BREIT + .08 - Math.abs(dd), pl = LANG - Math.abs(ds); if (pd <= 0) continue; if (pl < pd * 1.3) { const [vo, hi] = ds > 0 ? [b, a] : [a, b]; if (hi.v > vo.v) { hi.v = Math.max(vo.v - .5, 0); } hi.s = (hi.s - pl * .3 + this.S.len) % this.S.len; hi.prog -= pl * .3; } else { const k = Math.min(pd / 2, 3.2 * h) * (dd >= 0 ? 1 : -1); a.d -= k; b.d += k; } } }
  /** Spieler gegen Gegner */
  _rempeln(h) {
    const p = this.p; p.stossT = Math.max(0, (p.stossT ?? 0) - h);
    for (const g of this.g) {
      const dx = p.x - g.x, dz = p.z - g.z; if (dx * dx + dz * dz > 40) { g.vorbei = 0; continue; } const s = Math.sin(g.h), c = Math.cos(g.h), a = -dx * s - dz * c, l = dx * c - dz * s, rel = Math.abs(Math.sin(p.h - g.h)), hl = LANG / 2 + LANG / 2 * (1 - rel) + .9 * rel, hb = BREIT / 2 + BREIT / 2 * (1 - rel) + 1.7 * rel, pa = hl - Math.abs(a), pl = hb - Math.abs(l), rvx = p.vx - g.vx, rvz = p.vz - g.vz;
      if (pa > 0 && pl > 0) {
        const laengs = pa < pl * 1.15, sg = Math.sign(laengs ? a : l) || 1, nx = laengs ? -s * sg : c * sg, nz = laengs ? -c * sg : -s * sg, tief = laengs ? pa : pl, mp = p.m, mg = g.m, M = mp + mg; const wp = mg / M, vn = rvx * nx + rvz * nz; p.x += nx * tief * wp; p.z += nz * tief * wp; const tx = -Math.sin(this.S.kurs(g.s)), tz = -Math.cos(this.S.kurs(g.s)), rx = -tz, rz = tx, gs = -tief * mp / M; g.d += (nx * rx + nz * rz) * gs; const sv = (nx * tx + nz * tz) * gs; g.s = (g.s + sv + this.S.len) % this.S.len; g.prog += sv; g.knall = 1; g.nah = 2.5;
        if (vn < 0) { const J = -1.28 * vn / (1 / mp + 1 / mg); p.vx += nx * J / mp; p.vz += nz * J / mp; const gx = -nx * J / mg, gz = -nz * J / mg; g.v = Math.max(0, g.v + gx * tx + gz * tz); g.vd += gx * rx + gz * rz; const k = -vn;
          if (k > 1.6 && p.stossT <= 0) { p.stossT = .25; this.melde('stoss', { k, c: g, x: (p.x + g.x) / 2, z: (p.z + g.z) / 2 }); }
          if (!laengs && k > 5.2 && a < -.6 && !g.dreh) { g.dreh = -sg * (7 + k * .4); g.drehW = 0; g.fang = false; this.plus(.15); this.melde('dreher', { c: g }); } }
      } else if (pl < 0 && pl > -.95 && pa > .6 && Math.abs(rvx * -s + rvz * -c) > 4.5 && g.nah <= 0 && p.v > 18) { g.nah = 3; this.plus(.12); this.melde('nah', { art: 'wagen', c: g }); }
    }
    for (const o of this.hindernisse) if (o.aktiv && !o.getroffen) { const dx = p.x - o.x, dz = p.z - o.z, D = Math.hypot(dx, dz); if (D < o.r + 1.25) { o.getroffen = true; p.vx *= .72; p.vz *= .72; this.melde('hindernis', { o }); } else if (D < o.r + 2.9 && !o.nah && p.v > 16) { o.nah = true; this.plus(.2); this.melde('nah', { art: 'schwan', o }); } }
  }
  _rang() { const L = this.rang = [...this.alle].sort((a, b) => (a.fertig != null || b.fertig != null) ? (a.fertig ?? 1e9) - (b.fertig ?? 1e9) || b.prog - a.prog : b.prog - a.prog); L.forEach((c, i) => { c.platz = i + 1; }); }
  /** geschätzte Zielzeit eines Fahrers, der noch unterwegs ist */
  schaetz(c) { if (c.fertig != null) return c.fertig; const rest = this.ziel - c.prog, m = c.prog / Math.max(20, this.t); return this.t + rest / clamp(m * 1.02, 25, 58); }
}

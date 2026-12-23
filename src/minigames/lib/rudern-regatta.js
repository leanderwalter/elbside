// Rechenkern der Regatta, ohne Grafik (läuft auch in node zum Eichen): Strecke auf der Elbe, Schlagrhythmus, Puste, Strömung, Wellenritt, Gegner.
// Längs der Strecke: s in Metern flussabwärts, d quer (+ = rechts in Fahrtrichtung, hier das Nordufer mit dem Ruderclub).
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (u) => u * u * (3 - 2 * u);
export const LEN = 17.6, BLATT = 3.9; // Achter: Länge, halbe Breite mit Blättern
/** Mitte des Fahrwassers, von oberhalb des Starts bis hinter das Ziel */
export const KURS = [[2452, 706], [2395, 676], [2330, 642], [2262, 600], [2195, 558], [2090, 504], [1985, 466], [1895, 442], [1800, 432], [1695, 432], [1595, 443], [1490, 464], [1390, 497], [1290, 540]];
export const START = 212, ZIEL = 905, RINNE = 12; // RINNE: halbe Breite des Stromstrichs in m

export class Strecke {
  constructor(pts = KURS, step = 2) {
    const P = []; const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; for (let k = 0; k < 24; k++) P.push([cr(a[0], b[0], c[0], d[0], k / 24), cr(a[1], b[1], c[1], d[1], k / 24)]); }
    P.push(pts[pts.length - 1]); this.step = step; this.X = []; this.Z = []; let rest = 0;
    for (let i = 1; i < P.length; i++) { const [x, z] = P[i - 1], dx = P[i][0] - x, dz = P[i][1] - z, l = Math.hypot(dx, dz); let q = rest; for (; q < l; q += step) { this.X.push(x + dx * q / l); this.Z.push(z + dz * q / l); } rest = q - l; }
    this.n = this.X.length; this.len = (this.n - 1) * step; this.L = new Float32Array(this.n).fill(-38); this.R = new Float32Array(this.n).fill(38);
  }
  /** Punkt bei s, quer d: {x, z, tx, tz, h} */
  at(s, d = 0, o = {}) { const u = clamp(s / this.step, 0, this.n - 1.001), i = u | 0, f = u - i, i0 = Math.max(0, i - 1), i2 = Math.min(this.n - 1, i + 2); let tx = (this.X[i + 1] - this.X[i0]) * (1 - f) + (this.X[i2] - this.X[i]) * f, tz = (this.Z[i + 1] - this.Z[i0]) * (1 - f) + (this.Z[i2] - this.Z[i]) * f; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; o.tx = tx; o.tz = tz; o.x = this.X[i] + (this.X[i + 1] - this.X[i]) * f - tz * d; o.z = this.Z[i] + (this.Z[i + 1] - this.Z[i]) * f + tx * d; o.h = Math.atan2(-tx, -tz); return o; }
  /** Weltpunkt -> {s, d}; hint = letztes s */
  project(x, z, hint, o = {}) { let a = 0, b = this.n - 1; if (hint != null) { a = Math.max(0, Math.floor(hint / this.step) - 20); b = Math.min(this.n - 1, a + 40); } let m = 1e18, k = a; for (let i = a; i <= b; i++) { const q = (this.X[i] - x) ** 2 + (this.Z[i] - z) ** 2; if (q < m) { m = q; k = i; } } const p = this.at(k * this.step, 0, TMP), dx = x - p.x, dz = z - p.z, e = dx * p.tx + dz * p.tz; o.s = k * this.step + e; const q = this.at(o.s, 0, TMP); o.d = -(x - q.x) * q.tz + (z - q.z) * q.tx; return o; }
  /** befahrbare Breite aus der Wassertiefe: depth(x,z) -> m */
  ufer(depth, min = .75, max = 60) { const p = {}; for (let i = 0; i < this.n; i++) for (const [arr, dir] of [[this.L, -1], [this.R, 1]]) { let d = 0; for (; d < max; d += 2) { this.at(i * this.step, dir * (d + 2), p); if (depth(p.x, p.z) < min) break; } arr[i] = dir * d; } for (const arr of [this.L, this.R]) { const c = arr.slice(); for (let i = 0; i < this.n; i++) { let m = 1e9; for (let k = -5; k <= 5; k++) m = Math.min(m, Math.abs(c[clamp(i + k, 0, this.n - 1)])); arr[i] = Math.sign(c[i] || (arr === this.L ? -1 : 1)) * m; } } }
  rand(s) { const i = clamp(Math.round(s / this.step), 0, this.n - 1); return [this.L[i], this.R[i]]; }
  /** Stromstrich: Querlage der schnellsten Strömung. Er pendelt zwischen den Ufern (erst links, dann rechts, am Ziel wieder links).
   *  Nicht einfach außen im Bogen: Dorthin treibt das Boot von allein, dann wäre Steuern überflüssig. */
  strich(s) { const [l, r] = this.rand(s); return clamp(-2 + 15 * Math.sin(s / 88 + .9), l * .7, r * .72); }
  /** Strömung in m/s längs: in der Rinne zieht es kräftig, daneben kaum. Wer sie hält, spart auf der Strecke rund fünf Sekunden */
  strom(s, d) { const e = (d - this.strich(s)) / RINNE; return .4 + 1.45 * Math.exp(-e * e); }
}
const TMP = {};

export const URTEIL = { perfekt: 3, gut: 2, frueh: 1, spaet: 1, krebs: 0 };
/** Der Schlagrhythmus einer Mannschaft. a: 0 = Auslage (Wasserfassen), 1 = Rücklage (Ausheben). */
export class Schlag {
  constructor() { this.R = 32; this.a = .02; this.phase = 'warten'; this.t = 0; this.u = 1; this.dauer = 1; this.puste = 1; this.schwung = 0; this.n = 0; this.zehner = 0; this.cq = 1; this.a0 = 0; this.krebs = 0; this.leer = 0; this.sprint = false; this.kabbel = 0; this.ev = []; this.wartet = 0; }
  get T() { return 60 / this.R; } get D() { return .8 * Math.pow(32 / this.R, .62); } get Rueck() { return this.T - this.D; }
  /** Zeitfenster in s für „perfekt" */
  get fenster() { return .062 * Math.sqrt(32 / this.R) * (this.puste < .2 ? .78 : 1) * (this.kabbel > .3 ? .8 : 1); }
  rate(n) { this.R = clamp(this.R + n, 24, this.sprint ? 46 : 42); }
  startZehner() { if (this.zehner || this.schwung < 5 || this.puste < .12) return false; this.zehner = 10; this.ev.push({ k: 'zehner' }); return true; }
  /** -> Kraft (Beschleunigung m/s²) */
  step(dt, held, pressed, released) {
    let F = 0; const w = this.fenster; this.leer = Math.max(0, this.leer - dt);
    if (this.phase === 'krebs') { this.krebs -= dt; this.a = 1.12 - .5 * Math.sin(Math.min(1, (1 - this.krebs / 1.05)) * Math.PI) * .3; if (this.krebs <= 0) { this.phase = 'rueck'; this.u = .35; this.a = this.#rueckA(.35); this.ausSatz = true; } return 0; }
    if (this.phase === 'rueck' || this.phase === 'warten') {
      if (this.phase === 'rueck') { this.u += dt / this.Rueck; if (this.u >= 1) { this.wartet = (this.u - 1) * this.Rueck; } else this.wartet = 0; this.a = this.#rueckA(Math.min(1, this.u)); } else this.wartet = 0;
      if (pressed && this.a < .72) {
        const e = this.phase === 'warten' ? 0 : (this.u - 1) * this.Rueck, x = Math.abs(e); this.cU = this.phase === 'warten' || x <= w ? 'perfekt' : x <= w * 2.2 ? 'gut' : e < 0 ? 'frueh' : 'spaet'; this.cq = this.phase === 'warten' ? 1 : clamp(1.06 - Math.max(0, x - w) * (e < 0 ? .9 : 1.5), .45, 1); this.a0 = this.a; this.phase = 'zug'; this.ev.push({ k: 'fassen', u: this.cU, e });
      }
    } else if (this.phase === 'zug') {
      this.a += dt / this.D * (this.a > 1 ? .8 : 1); const p = clamp(this.a, 0, 1), kraft = this.puste < .02 && !this.sprint ? .72 : this.puste < .2 ? .88 : 1;
      if (this.a <= 1) F = 2.62 * Math.pow(Math.sin(Math.PI * (.1 + p * .84)), .8) * this.cq * kraft * (1 + .011 * this.schwung) * (this.zehner ? 1.2 : 1) * Math.pow(this.R / 32, .52);
      else F = -1.2;
      const e = (this.a - 1) * this.D;
      if (e > Math.max(.15, w * 2.6)) { this.phase = 'krebs'; this.krebs = 1.05; this.schwung = 0; this.zehner = 0; this.n++; this.ev.push({ k: 'krebs' }); return -4; }
      if (!held || released) { const x = Math.abs(e), u = x <= w ? 'perfekt' : x <= w * 2.2 ? 'gut' : e < 0 ? 'frueh' : 'spaet'; F = 0; this.#ende(u, e); }
    }
    return F;
  }
  #rueckA(u) { return Math.pow(1 - u, 1.55) * (1 - .12 * Math.sin(u * Math.PI)); }
  #ende(u, e) {
    this.n++; const perf = u === 'perfekt' && this.cU === 'perfekt', gut = URTEIL[u] >= 2 && URTEIL[this.cU] >= 2, alt = this.schwung; this.schwung = clamp(this.schwung + (perf ? 1 : gut ? .5 : -2.5), 0, 10); this.serie = perf ? (this.serie ?? 0) + 1 : 0;
    const kurz = clamp(1 - this.a0 - Math.max(0, 1 - this.a), .15, 1); this.puste = clamp(this.puste - this.kosten() * (.4 + .6 * kurz) , 0, 1); if (this.zehner) { this.zehner--; if (!this.zehner) this.ev.push({ k: 'zehnerAus' }); }
    this.ev.push({ k: 'heben', u, e, perf, gut, schub: u === 'perfekt' ? .16 : u === 'gut' ? .08 : 0, voll: alt < 5 && this.schwung >= 5 }); this.phase = 'rueck'; this.u = u === 'frueh' ? Math.max(0, (1 - this.a) * .5) : 0; if (u === 'frueh') this.a = Math.max(.3, this.a);
    if (this.puste <= 0 && !this.sprint && !this.leer) { this.leer = 6; this.R = Math.min(this.R, 26); this.ev.push({ k: 'leer' }); }
  }
  /** Puste je Schlag: bei Schlagzahl ~31 ausgeglichen, darüber teuer */
  kosten() { return (.0225 * Math.pow(this.R / 32, 3.4) - .0215) * 1 + (this.R > 31 ? .0068 * (this.R - 31) / 4 : 0) + (this.zehner ? .017 : 0) - this.schwung * .00045; }
}

/** Gegner mit Charakter. tempo(q) = Faktor je nach Streckenanteil q 0..1.
 *  Gummiband mit Rollen, je [höchstens, ab m, voll bei m]: vorn = so viel lassen sie nach, wenn sie dir davonfahren, hinten = so viel legen sie zu, wenn sie zurückliegen.
 *  Ablass Acht geht nach der Hälfte die Puste aus: Liegt er vor dir, wird er langsamer als dein eigenes Reisetempo (platt = Anteil davon), so holt ihn auch ein Anfänger. Die Alten Herren hängen immer am Führenden. wen = Name im Dativ. */
export const GEGNER = [
  { id: 'melan', name: 'Die Philologen', wen: 'den Philologen', vorn: [.26, 6, 48], hinten: [.13, 8, 36], d: -21, rate: 33, tempo: () => 1.0, farbe: '#2f6fb0', blatt: '#e9eef2' },
  { id: 'ablass', name: 'Ablass Acht', wen: 'Tetzlaffs Achter', vorn: [.32, 4, 34], platt: .88, hinten: [.1, 6, 34], d: 9, rate: 38, tempo: (q) => q < .36 ? 1.085 : q < .52 ? 1.085 - (q - .36) / .16 * .165 : q < .86 ? .92 : .985, farbe: '#23242a', blatt: '#d9ae4a' },
  { id: 'herren', name: 'Alte Herren 1908', wen: 'den Alten Herren', vorn: [.26, 6, 48], hinten: [.3, 2, 14], d: 23, rate: 27, tempo: (q) => q < .3 ? .93 : q < .7 ? .93 + (q - .3) / .4 * .085 : 1.055, farbe: '#a5322c', blatt: '#f2efe6' },
];
const ANGRIFF = 1.01; // Anteil deines Reisetempos, den die Alten Herren im Schlussangriff neben dir halten
export const BASIS = 6.95; // m/s durchs Wasser: Reisetempo eines Gegners bei Faktor 1

export class Regatta {
  /** strecke, rnd() 0..1, hindernisse [{s,d,r,art,vd?,vs?}] */
  constructor(strecke, rnd = Math.random, hindernisse = []) {
    this.st = strecke; this.rnd = rnd; this.hind = hindernisse; this.t = 0; this.los = false; this.ev = []; const d0 = -6, p = strecke.at(START - LEN / 2, d0);
    this.ich = { ich: true, name: 'Du', s: START - LEN / 2, d: d0, x: p.x, z: p.z, h: p.h, v: 0, ruder: 0, schlag: new Schlag(), roll: 0, vRoll: 0, quer: 0, welle: 0, kabbel: 0, grund: 0, ziel: null, w: 0 };
    this.boote = [this.ich, ...GEGNER.map((g, i) => { const q = strecke.at(START - LEN / 2, g.d); return { ...g, i: i + 1, s: START - LEN / 2, x: q.x, z: q.z, h: q.h, v: 0, a: 0, zug: false, ph: 0, R: g.rate, ziel: null, zd: g.d, dv: 0, roll: 0, form: 1 + (rnd() - .5) * .012, denk: rnd() * 2, vs: 0 }; })];
    this.salat = 0;
  }
  bug(b) { return b.s + LEN / 2; }
  heck(b) { return b.s - LEN / 2; }
  platz(b) { return this.boote.filter((o) => o !== b && (b.ziel != null ? o.ziel != null && o.ziel < b.ziel : o.ziel != null || o.s > b.s)).length + 1; }
  /** ein = {held, pressed, released, x (-1..1)} */
  step(dt, ein) {
    if (this.los) this.t += dt; const I = this.ich, S = I.schlag, st = this.st; S.sprint = this.bug(I) > ZIEL - 170;
    // --- eigenes Boot
    const F = this.los ? S.step(dt, ein.held, ein.pressed, ein.released) : 0; for (const e of S.ev) { if (e.k === 'heben') I.v += e.schub; if (e.k === 'krebs') { I.v *= .74; I.vRoll += 1.6; } this.ev.push(e); } S.ev.length = 0;
    I.ruder += clamp(ein.x - I.ruder, -dt * 3.2, dt * 3.2); this.#wellen(dt); S.kabbel = I.kabbel;
    const [l, r] = st.rand(I.s), ueber = Math.max(0, l + 3 - I.d, I.d - r + 3); I.grund = clamp(ueber / 5, 0, 1);
    let c = .0232 * (1 - .012 * S.schwung) * (1 + .2 * Math.abs(I.ruder) ** 1.5) * (1 - .22 * I.welle) * (1 + .1 * I.kabbel) + I.grund * .06; if (S.wartet > .1) c += .008; if (S.phase === 'krebs') c += .03;
    I.v = Math.max(0, I.v + (F - c * I.v * I.v) * dt); I.F = F;
    const p = st.at(I.s, 0, this._p ??= {}), dh = angle(p.h - I.h), soll = -I.ruder * .15 * clamp(I.v / 5, .25, 1.15) + dh * .1; I.w += (soll - I.w) * Math.min(1, dt * 2.2);
    if (I.grund) I.w += clamp(angle(p.h + (I.d > 0 ? .25 : -.25) - I.h), -.5, .5) * dt * 2 * I.grund; // Ufer schiebt zurück
    const a = st.strom(I.s + 6, I.d), b = st.strom(I.s - 6, I.d); I.w += (a - b) * dt * .05; I.h = angle(I.h + I.w * dt); const u = st.strom(I.s, I.d); I.strom = u; I.rinne = st.strich(I.s + 14) - I.d;
    I.quer *= Math.exp(-dt * 1.6); I.x += (-Math.sin(I.h) * I.v + p.tx * u - p.tz * I.quer) * dt; I.z += (-Math.cos(I.h) * I.v + p.tz * u + p.tx * I.quer) * dt; if (I.grund) { const q = (I.d > 0 ? -1 : 1) * ueber * dt * .9; I.x += -p.tz * q; I.z += p.tx * q; }
    const s0 = I.s; st.project(I.x, I.z, I.s, I); I.vs = (I.s - s0) / Math.max(dt, 1e-4); I.vm = I.vm == null ? I.vs : I.vm + (I.vs - I.vm) * Math.min(1, dt / 5); // vm: dein Reisetempo der letzten Sekunden
    I.vRoll += (-I.roll * 16 - I.vRoll * 2.6) * dt; I.roll += I.vRoll * dt;
    for (const o of this.boote) if (!o.ich) this.#gegner(o, dt);
    this.#kontakt(dt); this.#hindernisse(dt);
    for (const o of this.boote) if (o.ziel == null && this.bug(o) >= ZIEL && this.los) { o.ziel = this.t - (this.bug(o) - ZIEL) / Math.max(1, o.vs); this.ev.push({ k: 'ziel', b: o }); }
    this.salat = Math.max(0, this.salat - dt);
  }
  #gegner(o, dt) {
    const I = this.ich, st = this.st, q = (this.bug(o) - START) / (ZIEL - START), sprint = q > .8; if (!this.los) { o.vs = 0; return; }
    let ziel = BASIS * o.tempo(clamp(q, 0, 1)) * o.form; const vor = o.s - I.s, zug = ([m, a, b], x) => m * clamp((x - a) / (b - a), 0, 1); ziel *= vor > 0 ? 1 - zug(o.vorn, vor) : 1 + zug(o.hinten, -vor); // Gummiband: es soll eng bleiben
    if (o.platt && q > .48 && vor > -7 && I.ziel == null) ziel = Math.min(ziel, Math.max(3, I.vm * (o.platt - .1 * clamp((vor - 8) / 24, 0, 1)) - .55 - .5 * st.strom(o.s, o.d)));
    // Schlussangriff der Alten Herren: Sie ziehen neben dich und halten dort dein Reisetempo plus etwas. Wer noch Puste für einen Zehner hat, ist schneller.
    if (o.id === 'herren' && !o.angriff && I.ziel == null && this.bug(I) > ZIEL - 175 && vor < 2 && vor > -30) { o.angriff = Math.max(6, I.vm) * ANGRIFF; this.ev.push({ k: 'angriff', b: o }); }
    if (o.angriff && I.ziel == null) ziel = Math.min(BASIS * 1.42, (vor < -2 ? o.angriff + clamp(-vor * .14, 0, 1.5) : o.angriff) - .55 - .5 * st.strom(o.s, o.d)) * (vor > 2 ? .95 : 1);
    if (o.ziel != null) ziel *= Math.max(.35, 1 - (this.t - o.ziel) * .12); // nach dem Strich auslaufen
    o.R = o.rate * (sprint ? 1.12 : 1) * (this.t < 9 ? 1.18 : 1) * (o.id === 'ablass' && q > .5 && q < .86 ? .74 : 1);
    const T = 60 / o.R, D = .8 * Math.pow(32 / o.R, .62); o.ph += dt; if (o.ph > T) { o.ph -= T; o.n = (o.n ?? 0) + 1; } o.zug = o.ph < D; o.a = o.zug ? o.ph / D : Math.pow(1 - (o.ph - D) / (T - D), 1.55);
    const F = .0232 * ziel * ziel * (T / D) * (o.zug ? Math.pow(Math.sin(Math.PI * (.1 + o.a * .84)), .8) * 1.22 : 0) * (o.bremse > 0 ? .3 : 1); o.v = Math.max(0, o.v + (F - .0232 * o.v * o.v) * dt); o.bremse = Math.max(0, (o.bremse ?? 0) - dt); if (this.t < 6) o.v = Math.min(o.v, 1 + this.t * 1.15);
    // Spur wählen
    o.denk -= dt; if (o.denk <= 0) { o.denk = (Math.abs(vor) < LEN + 8 ? .45 : 1.2) + this.rnd() * .9; const [l, r] = st.rand(o.s + 25); let z = o.d;
      if (o.id === 'melan') z = lerp(o.zd, -14, .5); else if (o.id === 'ablass') z = q > .48 && vor > -7 && vor < 45 ? I.d + (o.d > I.d ? 15 : -15) : vor > 8 && vor < 45 && q > .12 ? lerp(o.d, I.d, .75) : st.strich(o.s + 30); // erst schneidet er dir den Weg ab, platt macht er Platz else if (o.angriff) z = I.d + (o.d > I.d ? 1 : -1) * (BLATT * 2 + 5); /* Angriff: ganz nah neben dich */ else z = vor < -4 && vor > -45 ? I.d + (o.d > I.d ? 11 : -11) : vor >= -4 && vor < 24 ? o.d : st.strich(o.s + 30) + 3;
      for (const b of this.boote) if (b !== o && Math.abs(b.s - o.s) < LEN + 6 && Math.abs(b.d - z) < BLATT * 2 + 5) z = b.d + (o.d >= b.d ? 1 : -1) * (BLATT * 2 + 7);
      for (const h of this.hind) if (h.s > o.s && h.s - o.s < 75 && Math.abs(h.d - z) < h.r + 6) z = h.d + (z >= h.d ? 1 : -1) * (h.r + 7);
      o.zd = clamp(z, l + 6, r - 6); }
    const eng = Math.abs(vor) < LEN + 2 && Math.abs(o.d - I.d) < BLATT * 2 + 3; if (eng) { const [l, r] = st.rand(o.s); o.zd = clamp(I.d + (o.d > I.d ? 1 : -1) * (BLATT * 2 + 6), l + 6, r - 6); } // wird es eng, weicht der Gegner: Blattsalat gibt es nur, wenn du hineinsteuerst
    const vd = clamp((o.zd - o.d) * (eng ? .7 : .35), eng ? -2.1 : -1.15, eng ? 2.1 : 1.15); o.dv += (vd - o.dv) * Math.min(1, dt * (eng ? 3 : 1.2)); o.quer = (o.quer ?? 0) * Math.exp(-dt * 1.6); o.vs = o.v + .5 * st.strom(o.s, o.d) + .55; o.s += o.vs * dt; o.d += (o.dv + o.quer) * dt * clamp(o.v / 4, 0, 1);
    const p = st.at(o.s, o.d, this._g ??= {}); o.x = p.x; o.z = p.z; o.h = p.h - Math.atan2(o.dv, Math.max(2, o.vs)); o.roll *= Math.exp(-dt * 2);
  }
  /** Wellenritt auf den Heckwellen und Kabbelwasser direkt dahinter */
  #wellen(dt) {
    const I = this.ich; let w = 0, k = 0, von = null; for (const o of this.boote) { if (o.ich || o.v < 3) continue; const g = this.heck(o) - this.bug(I); if (g < -9 || g > 40) continue; const c = kamm(g + 9), q = Math.abs(Math.abs(I.d - o.d) - c), f = clamp(1 - (g - 26) / 14, 0, 1); const x = clamp(1.7 - q / 1.5, 0, 1) * f; if (x > w) { w = x; von = o; } if (g > 0 && Math.abs(I.d - o.d) < c - 2.2) k = Math.max(k, f); }
    if (w > .4 && I.welle < .4 && !this._ritt) { this._ritt = 1; this.ev.push({ k: 'welle', b: von }); } if (w < .1 && I.welle < .1) this._ritt = 0; I.wellenBoot = von; I.welle += (w - I.welle) * Math.min(1, dt * 2.5); I.kabbel += ((w > .4 ? 0 : k) - I.kabbel) * Math.min(1, dt * 2.5); if (this.los) I.schlag.puste = clamp(I.schlag.puste + I.welle * dt * .014, 0, 1);
  }
  #kontakt(dt) { const B = this.boote; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j], ds = Math.abs(a.s - b.s), dd = b.d - a.d, m = BLATT * 2 - .3; if (ds > LEN - 1 || Math.abs(dd) > m) continue; const t = (m - Math.abs(dd)) * (dd >= 0 ? 1 : -1), hart = Math.abs(dd) < 2.2; a.quer = (a.quer ?? 0) - t * dt * 5; b.quer = (b.quer ?? 0) + t * dt * 5; for (const o of [a, b]) { o.v *= Math.exp(-dt * (hart ? .3 : .12)); if (!o.ich) { const [l, r] = this.st.rand(o.s), s = o === a ? -1 : 1; o.zd = clamp(o.d + s * Math.sign(t) * 6, l + 6, r - 6); o.denk = 2; } } if ((a.ich || b.ich) && this.los && !this.salat) { this.salat = 8; const o = a.ich ? b : a; this.ich.vRoll += .8 * Math.sign(t || 1); this.ich.schlag.schwung = Math.max(0, this.ich.schlag.schwung - 2); o.bremse = .35; this.ev.push({ k: 'salat', b: o }); } } }
  #hindernisse(dt) { for (const h of this.hind) { if (h.vd) { h.d += h.vd * dt; const [l, r] = this.st.rand(h.s); if (h.d > r - 6 && h.vd > 0 || h.d < l + 6 && h.vd < 0) h.vd *= -1; } if (h.vs) h.s += h.vs * dt; if (h.cd > 0) { h.cd -= dt; continue; } if (h.weg) continue; const I = this.ich, ds = h.s - I.s, w = Math.abs(h.d - I.d); if (Math.abs(ds) > LEN / 2 + h.r) continue; if (w < h.r + .7 || h.breit && w < h.r + BLATT - .6) { h.cd = 3; const voll = w < h.r + .7; if (h.art === 'enten') h.weg = true; else { I.v *= voll ? h.hart ?? .75 : .93; I.vRoll += (h.d > I.d ? -1 : 1) * (voll ? 1.4 : .7); I.quer += (h.d > I.d ? -1 : 1) * 1.1; I.schlag.schwung = Math.max(0, I.schlag.schwung - (voll ? 3 : 1)); } this.ev.push({ k: 'rumms', h, voll }); } } }
}
/** Abstand des Wellenkamms von der Mittellinie, x m hinter der Bootsmitte-Hecklinie */
export const kamm = (x) => 1.6 + Math.max(0, x) * .205;
export function angle(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
const lerp = (a, b, t) => a + (b - a) * t;

/** Haltung aus a: Beine zuerst, dann Rücken, dann Arme (Rückweg umgekehrt). rutsche 1 = ganz vorn, lehne in rad (+ = zu den Füßen), arm 0 gestreckt .. 1 gebeugt */
export function haltung(a, o = {}) { const f = (x, y) => ease(clamp((a - x) / (y - x), 0, 1)); o.rutsche = 1 - f(0, .66); o.lehne = .5 - .92 * f(.22, .9); o.arm = f(.58, 1); return o; }
/** Ruderwinkel (rad): Auslage -1.0, Rücklage +.62 */
export const winkel = (a) => -1.0 + 1.62 * clamp(a, 0, 1.12);

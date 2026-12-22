// Regeln für "glocken": Urteil, Stimmung auf dem Platz (0..1, bestimmt ×1 bis ×4), Serie, Halten, Auguste. Kein Bild, kein Ton, alle Zeiten in Liedsekunden. Ereignisse landen in `ereignisse`, das Spiel holt sie ab.
export const FENSTER = [.05, .095, .145], WERT = [100, 70, 40], STUFEN = [0, .25, .5, .75], ZUGFENSTER = .17, TAUBE = 400;
export const neuerStand = () => ({ punkte: 0, kombo: 0, max: 0, urteil: [0, 0, 0], fehl: 0, reihe: 0, tauben: 0, zuege: 0, stimmung: .1, mal: 1 });
export class Partie {
  constructor(lied, stand = neuerStand()) {
    this.lied = lied; this.stand = stand; this.ereignisse = []; this.t = -9; this.vorn = 0; this.leer = 0; this.leerT = -9;
    this.noten = lied.noten.map((n) => ({ ...n, urteil: null })); this.haelt = Array(lied.spuren).fill(null); this.takte = lied.takte.map((t) => ({ t, zug: false }));
    stand.stimmung = Math.min(stand.stimmung, .55); this.#laune(0); this.ereignisse.length = 0;
    this.auguste = { an: false, zuege: 0, ab: 0, sperre: -1 };
  }
  get mal() { return this.stand.mal; }
  get faktor() { return this.mal + (this.auguste.an ? 2 : 0); }
  #sag(typ, o) { this.ereignisse.push({ typ, ...o }); }
  #laune(d) { const s = this.stand, a = s.mal, v = s.stimmung = Math.max(0, Math.min(1, s.stimmung + d)); while (s.mal < 4 && v >= STUFEN[s.mal]) s.mal++; while (s.mal > 1 && v < STUFEN[s.mal - 1] - .06) s.mal--; if (s.mal !== a) this.#sag('stufe', { mal: s.mal, hoch: s.mal > a }); }
  #serie(n) { const s = this.stand; s.kombo = n; s.max = Math.max(s.max, n); if (n && n % 25 === 0) this.#sag('serie', { n, punkte: this.#fix(n * 20) }); }
  #fix(p) { this.stand.punkte += p; return p; }
  #gib(p) { const g = Math.round(p * this.faktor); this.stand.punkte += g; return g; }
  /** Seil gezogen, t = Liedzeit des Tastendrucks */
  zieh(spur, t) {
    let best = null, m = FENSTER[2]; for (let i = this.vorn; i < this.noten.length; i++) { const n = this.noten[i]; if (n.t > t + FENSTER[2]) break; if (n.urteil !== null || n.spur !== spur) continue; const d = Math.abs(n.t - t); if (d <= m) { m = d; best = n; } }
    if (!best) return this.#daneben(spur, t);
    const q = this.leer > 3 && t - this.leerT < 1 ? 2 : m <= FENSTER[0] ? 0 : m <= FENSTER[1] ? 1 : 2, s = this.stand; best.urteil = q; best.dt = t - best.t; s.urteil[q]++; s.reihe = 0; this.#serie(s.kombo + 1); this.#laune([.024, .017, .006][q]);
    let p = this.#gib(WERT[q]); if (best.taube) { s.tauben++; p += this.#gib(TAUBE); } if (best.hold) { this.haelt[spur] = best; best.gut = best.t; best.rest = 0; }
    this.#sag('treffer', { note: best, q, dt: best.dt, punkte: p }); return best;
  }
  #daneben(spur, t) {
    const da = this.noten.some((n) => n.urteil === null && n.t > t - .3 && n.t < t + 1.2); this.leer = t - this.leerT < 1.6 ? this.leer + 1 : 1; this.leerT = t; // ein Ausrutscher ist frei, Klimpern verdirbt die Laune
    if (da && this.leer >= 2) { const war = this.stand.kombo; this.#serie(0); this.#laune(-.05); this.#sag('klimper', { spur, war }); } else this.#sag('leer', { spur }); return null;
  }
  lass(spur, t) { const n = this.haelt[spur]; if (!n) return; this.#halte(n, Math.min(t, n.t + n.d)); this.haelt[spur] = null; const voll = t >= n.t + n.d - .2; if (voll) this.#halte(n, n.t + n.d); this.#sag('haltEnde', { note: n, voll }); }
  #halte(n, t) { if (t <= n.gut) return; n.rest += (t - n.gut) / this.lied.s * 60 * this.faktor; n.gut = t; const g = Math.floor(n.rest); n.rest -= g; this.stand.punkte += g; }
  /** Leertaste: die dicke Auguste */
  zug(t) {
    const a = this.auguste; let k = -1, m = ZUGFENSTER; this.takte.forEach((b, i) => { const d = Math.abs(b.t - t); if (d <= m) { m = d; k = i; } });
    if (k < 0) return this.#sag('knarz', {}); const b = this.takte[k]; if (b.zug) return;
    if (!a.an) { if (k < a.sperre) return this.#sag('schmollt', { noch: a.sperre - k }); a.an = true; a.zuege = 0; a.ab = k; }
    b.zug = true; a.zuege++; this.stand.zuege++; const p = this.#gib(100); this.#laune(.02); this.#sag('zug', { k, n: a.zuege, punkte: p, dt: t - b.t });
  }
  /** bis Liedzeit t: Verpasstes ansagen, Gehaltenes gutschreiben */
  weiter(t) {
    this.t = t; const s = this.stand;
    while (this.vorn < this.noten.length) { const n = this.noten[this.vorn]; if (n.urteil === null) { if (n.t + FENSTER[2] >= t) break; n.urteil = -1; s.fehl++; s.reihe++; const war = s.kombo; this.#serie(0); this.#laune(-.13); this.#sag('fehl', { note: n, war }); } this.vorn++; }
    for (let i = this.vorn; i < this.noten.length && this.noten[i].t + FENSTER[2] < t; i++) { const n = this.noten[i]; if (n.urteil === null) { n.urteil = -1; s.fehl++; s.reihe++; this.#serie(0); this.#laune(-.13); this.#sag('fehl', { note: n, war: 0 }); } }
    this.haelt.forEach((n, i) => { if (!n) return; this.#halte(n, Math.min(t, n.t + n.d)); if (t >= n.t + n.d) { this.haelt[i] = null; this.#sag('haltEnde', { note: n, voll: true }); } });
    const a = this.auguste; if (a.an) for (let k = a.ab; k < this.takte.length; k++) { const b = this.takte[k]; if (b.t + ZUGFENSTER >= t) break; if (!b.zug) { a.an = false; a.sperre = k + 4; const war = s.kombo; this.#serie(0); this.#laune(-.3); this.#sag('augusteAus', { n: a.zuege, war }); break; } }
  }
  /** Liedende: läutet Auguste noch, gibt es Prämie */
  schluss() { this.weiter(1e6); const a = this.auguste, n = a.an ? a.zuege : 0, p = n * n * 10; this.stand.punkte += p; a.an = false; return { zuege: n, praemie: p }; }
}
/** Übungsspieler für die Eichung: streut um den Takt, vergisst Noten, läutet Auguste ab Takt `ab`. */
export function bot(lieder, { streu = .035, vergiss = .03, auguste = 1, zugfehler = .03, klimper = 0, rnd = Math.random } = {}) {
  const g = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd()); let st = neuerStand(); const teile = [];
  lieder.forEach((L, li) => { const P = new Partie(L, st), T = [], schwer = [1, 1.15, 1.3][li] ?? 1, v0 = st.punkte;
    for (const n of P.noten) if (rnd() > vergiss * schwer * (n.akkord ? 1.5 : 1)) { const t = n.t + g() * streu * schwer; T.push([t, 'zieh', n.spur]); if (n.hold) T.push([n.t + n.d + (rnd() < .1 ? -.4 : .05), 'lass', n.spur]); }
    if (auguste) P.takte.forEach((b, k) => { if (k >= auguste && rnd() > zugfehler) T.push([b.t + g() * streu, 'zug']); });
    if (klimper) for (let t = 0; t < L.len; t += klimper) for (let k = 0; k < L.spuren; k++) T.push([t, 'zieh', k]);
    T.sort((a, b) => a[0] - b[0]); for (const [t, f, k] of T) { P.weiter(t); f === 'zug' ? P.zug(t) : P[f](k, t); } P.schluss(); teile.push(st.punkte - v0); });
  return { ...st, teile };
}

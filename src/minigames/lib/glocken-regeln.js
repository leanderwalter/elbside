// Regeln für "glocken": Urteil, Stimmung auf dem Platz (0..1, bestimmt ×1 bis ×4), Serie, Halten, Refrain, Finale und Auguste mit ihrem Topf. Kein Bild, kein Ton, alle Zeiten in Liedsekunden. Ereignisse landen in `ereignisse`, das Spiel holt sie ab.
export const FENSTER = [.05, .095, .145], WERT = [100, 70, 40], STUFEN = [0, .25, .5, .75], ZUGFENSTER = .17, TAUBE = 400;
/** Auguste: ab dem VOLL-ten Zug schlägt sie auf beiden Seiten an (zweimal je Takt), dann zählt alles +2 statt +1. Der Topf wächst je Zug um TOPF × Zugnummer (höchstens × 12), dafür wird das Zeitfenster ab dann immer enger. BREMSE: so lange muss man halten */
export const VOLL = 8, TOPF = 140, BREMSE = .5, fenster = (n) => n < VOLL ? ZUGFENSTER : Math.max(.05, ZUGFENSTER - (n - VOLL + 1) * .007);
const LAUNE = [.026, .018, .008], FEHL = -.075, FEHL_WEITER = -.035; // eine Fehlerkette kostet nur einmal voll
export const neuerStand = () => ({ punkte: 0, kombo: 0, max: 0, urteil: [0, 0, 0], fehl: 0, reihe: 0, tauben: 0, zuege: 0, gesichert: 0, verloren: 0, stimmung: .1, mal: 1 });
export class Partie {
  /** nr: wievieltes Lied (0..2), finale: das letzte Stück zählt doppelt */
  constructor(lied, stand = neuerStand(), { nr = 0, finale = false } = {}) {
    this.lied = lied; this.stand = stand; this.ereignisse = []; this.t = -9; this.vorn = 0; this.leer = 0; this.leerT = -9; this.kette = 0; this.sockel = nr * .1; this.finaleAb = finale ? lied.finaleT : Infinity;
    this.noten = lied.noten.map((n) => ({ ...n, urteil: null })); this.haelt = Array(lied.spuren).fill(null);
    // Taktstriche, dazwischen die halben: die gelten erst, wenn Auguste in voller Fahrt ist
    const letzter = Math.max(...lied.noten.map((n) => n.t)) + .05, T = lied.takte.filter((t) => t <= letzter); // nach dem letzten Schlag ist auch Auguste fertig, der Topf ist dann sicher
    this.takte = T.flatMap((t, k) => [{ t, k, zug: false, halb: false }, ...T[k + 1] == null ? [] : [{ t: (t + T[k + 1]) / 2, k, zug: false, halb: true, an: false }]]);
    stand.stimmung = Math.min(Math.max(stand.stimmung, this.sockel), .55); this.#laune(0); this.ereignisse.length = 0;
    this.auguste = { an: false, zuege: 0, ab: 0, sperreT: -9, topf: 0, haltT: null };
  }
  get mal() { return this.stand.mal; }
  get plus() { const a = this.auguste; return a.an ? a.zuege >= VOLL ? 2 : 1 : 0; }
  get faktor() { return (this.mal + this.plus) * this.doppelt; }
  get doppelt() { return this.t >= this.finaleAb ? 2 : 1; }
  #sag(typ, o) { this.ereignisse.push({ typ, ...o }); }
  #laune(d) { const s = this.stand, a = s.mal, v = s.stimmung = Math.max(s.reihe < 8 ? this.sockel : 0, Math.min(1, s.stimmung + d)); while (s.mal < 4 && v >= STUFEN[s.mal]) s.mal++; while (s.mal > 1 && v < STUFEN[s.mal - 1] - .06) s.mal--; if (s.mal !== a) this.#sag('stufe', { mal: s.mal, hoch: s.mal > a }); }
  #serie(n) { const s = this.stand; s.kombo = n; s.max = Math.max(s.max, n); if (n && n % 25 === 0) this.#sag('serie', { n, punkte: this.#fix(n * 20) }); }
  #fix(p) { this.stand.punkte += p; return p; }
  #gib(p) { const g = Math.round(p * this.faktor); this.stand.punkte += g; return g; }
  /** Seil gezogen, t = Liedzeit des Tastendrucks */
  zieh(spur, t) {
    let best = null, m = FENSTER[2]; for (let i = this.vorn; i < this.noten.length; i++) { const n = this.noten[i]; if (n.t > t + FENSTER[2]) break; if (n.urteil !== null || n.spur !== spur) continue; const d = Math.abs(n.t - t); if (d <= m) { m = d; best = n; } }
    if (!best) return this.#daneben(spur, t);
    const wild = this.leer > 3 && t - this.leerT < 1, q = wild ? 2 : m <= FENSTER[0] ? 0 : m <= FENSTER[1] ? 1 : 2, s = this.stand; best.urteil = q; best.dt = t - best.t; s.urteil[q]++; s.reihe = 0; this.kette = 0;
    if (wild) { this.#serie(0); this.#sag('treffer', { note: best, q, dt: best.dt, punkte: 0, wild }); return best; } // wer auf allem herumhaut, trifft zwar, bekommt aber nichts
    this.leer = Math.max(0, this.leer - 1); this.#serie(s.kombo + 1); this.#laune(LAUNE[q] * (best.refrain ? 2 : 1));
    let p = this.#gib(WERT[q]); if (best.taube) { s.tauben++; p += this.#gib(TAUBE); } if (best.hold) { this.haelt[spur] = best; best.gut = best.t; best.rest = 0; }
    this.#sag('treffer', { note: best, q, dt: best.dt, punkte: p }); return best;
  }
  #daneben(spur, t) {
    const da = this.noten.some((n) => n.urteil === null && n.t > t - .3 && n.t < t + 1.2); this.leer = t - this.leerT < 1.6 ? this.leer + 1 : 1; this.leerT = t; // ein Ausrutscher ist frei, Klimpern verdirbt die Laune
    if (da && this.leer >= 2) { const war = this.stand.kombo; this.#serie(0); this.#laune(this.leer > 3 ? -.05 : -.02); this.#sag('klimper', { spur, war }); } else this.#sag('leer', { spur }); return null;
  }
  lass(spur, t) { const n = this.haelt[spur]; if (!n) return; this.#halte(n, Math.min(t, n.t + n.d)); this.haelt[spur] = null; const voll = t >= n.t + n.d - .2; if (voll) this.#halte(n, n.t + n.d); this.#sag('haltEnde', { note: n, voll }); }
  #halte(n, t) { if (t <= n.gut) return; n.rest += (t - n.gut) / this.lied.s * 60 * this.faktor; n.gut = t; const g = Math.floor(n.rest); n.rest -= g; this.stand.punkte += g; }
  // --- Auguste ---
  gilt(b) { return !b.halb || b.an; }
  /** Leertaste gedrückt */
  zug(t) {
    const a = this.auguste; let b = null, m = a.an ? fenster(a.zuege) : ZUGFENSTER; for (const x of this.takte) { if (!this.gilt(x)) continue; const d = Math.abs(x.t - t); if (d <= m) { m = d; b = x; } } a.haltT = a.an || b ? t : null;
    if (!b) return this.#sag('knarz', {}); if (b.zug) return;
    if (!a.an) { if (b.t < a.sperreT) return this.#sag('schmollt', { sauer: a.sauer, noch: this.takte.filter((x) => !x.halb && x.t >= b.t && x.t < a.sperreT).length }); a.an = true; a.zuege = a.topf = 0; a.ab = this.takte.indexOf(b); a.haltT = null; /* der Weckzug bremst nicht */ }
    b.zug = true; a.zuege++; this.stand.zuege++; if (a.zuege === VOLL) for (const x of this.takte) if (x.halb && x.t > b.t) x.an = true;
    const p = this.#gib(100), rein = TOPF * Math.min(12, a.zuege) * this.doppelt; a.topf += rein; this.#laune(.02); this.#sag('zug', { k: b.k, halb: b.halb, t: b.t, n: a.zuege, punkte: p, dt: t - b.t, topf: a.topf });
  }
  /** Leertaste losgelassen: kein Bremsen */
  zugLos() { this.auguste.haltT = null; }
  /** 0..1: wie weit ist gebremst? */
  bremst(t) { const h = this.auguste; return h.an && h.haltT != null ? Math.min(1, Math.max(0, (t - h.haltT) / BREMSE)) : 0; }
  #augusteEnde() { const a = this.auguste; a.an = false; a.haltT = null; for (const x of this.takte) x.an = false; }
  /** Topf sichern, sie pendelt zwei Takte aus */
  #sichern(t, schluss) { const a = this.auguste, p = a.topf, n = a.zuege; this.#augusteEnde(); a.topf = 0; a.sauer = false; a.sperreT = t + this.lied.takt * this.lied.s * 1.6; this.stand.punkte += p; this.stand.gesichert += p; if (p && !schluss) this.#laune(.04); this.#sag('gesichert', { punkte: p, n, schluss }); return p; }
  /** bis Liedzeit t: Verpasstes ansagen, Gehaltenes gutschreiben */
  weiter(t) {
    if (this.t < this.finaleAb && t >= this.finaleAb) this.#sag('finale', {}); this.t = t; const s = this.stand, fehl = (n) => { n.urteil = -1; s.fehl++; s.reihe++; const war = s.kombo; this.#serie(0); this.#laune(this.kette++ ? FEHL_WEITER : FEHL); this.#sag('fehl', { note: n, war }); };
    while (this.vorn < this.noten.length) { const n = this.noten[this.vorn]; if (n.urteil === null) { if (n.t + FENSTER[2] >= t) break; fehl(n); } this.vorn++; }
    for (let i = this.vorn; i < this.noten.length && this.noten[i].t + FENSTER[2] < t; i++) if (this.noten[i].urteil === null) fehl(this.noten[i]);
    this.haelt.forEach((n, i) => { if (!n) return; this.#halte(n, Math.min(t, n.t + n.d)); if (t >= n.t + n.d) { this.haelt[i] = null; this.#sag('haltEnde', { note: n, voll: true }); } });
    const a = this.auguste; if (!a.an) return; if (a.haltT != null) { if (t - a.haltT >= BREMSE) this.#sichern(t); return; } // beim Bremsen verliert man sie nicht
    for (let k = a.ab; k < this.takte.length; k++) { const b = this.takte[k]; if (b.t + fenster(a.zuege) >= t) break; if (this.gilt(b) && !b.zug) { const topf = a.topf, n = a.zuege; this.#augusteEnde(); a.topf = 0; a.sauer = true; a.sperreT = b.t + this.lied.takt * this.lied.s * 3.5; s.verloren += topf; this.#laune(-.12); this.#sag('augusteAus', { n, topf }); break; } }
  }
  /** Liedende: läutet Auguste noch, ist der Topf sicher */
  schluss() { this.weiter(Math.max(this.t, this.lied.len + 1e-6)); const n = this.auguste.an ? this.auguste.zuege : 0; return { zuege: n, praemie: n ? this.#sichern(this.t, true) : 0 }; }
}
/** Übungsspieler für die Eichung. streu und versatz in s, vergiss und falsch als Anteil (schnelle Läufe und Akkorde sind schwerer), auguste: Zugnummer, bei der gebremst wird (0 = nie wecken, 99 = nie bremsen), zugfehler je Zug */
export function bot(lieder, { streu = .035, versatz = 0, vergiss = .03, falsch = .5, auguste = 0, zugfehler = .03, augAb = 2, klimper = 0, nurLieder = 3, rnd = Math.random } = {}) {
  const g = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd()), st = neuerStand(), teile = [], laune = [], hoch = []; lieder = lieder.slice(0, nurLieder);
  lieder.forEach((L, li) => { const P = new Partie(L, st, { nr: li, finale: li === lieder.length - 1 }), T = [], v0 = st.punkte; let alt = -9, top = 1, sum = 0, z = 0;
    for (const n of P.noten) { const ab = n.t - alt; if (ab > .001) alt = n.t; const eng = ab < .001 ? 1.4 : ab < .25 ? 1.7 : ab < .32 ? 1.4 : ab < .5 ? 1.15 : 1, v = Math.min(.85, vergiss * eng * [1, 1.15, 1.35][li] * (n.akkord ? 1.5 : 1)), t = n.t + versatz + g() * streu * Math.sqrt(eng); if (rnd() < v) { if (rnd() < falsch) T.push([t, 'zieh', (n.spur + 1) % L.spuren]); continue; } T.push([t, 'zieh', n.spur]); if (n.hold) T.push([n.t + n.d * (rnd() < .2 ? .6 : 1) + .03, 'lass', n.spur]); }
    if (auguste) P.takte.forEach((b) => { if (b.k >= augAb && rnd() > zugfehler * (b.halb ? 1.5 : 1)) T.push([b.t + g() * streu * 1.1, 'aug', b]); });
    if (klimper) for (let t = 0; t < L.len; t += klimper) for (let k = 0; k < L.spuren; k++) T.push([t + k * .001, 'zieh', k]);
    T.sort((a, b) => a[0] - b[0]); for (const [t, f, k] of T) { P.weiter(t); if (f === 'aug') { const A = P.auguste; if (!P.gilt(k)) continue; P.zug(t); if (A.an && A.zuege >= auguste && k.t < L.len - 8) A.haltT = t; /* weiter() sichert nach BREMSE von selbst */ else P.zugLos(); } else P[f](k, t); top = Math.max(top, st.mal); sum += st.mal; z++; if (st.reihe >= 36) break; }
    P.schluss(); teile.push(st.punkte - v0); hoch.push(top); laune.push(+(sum / z).toFixed(1)); });
  const n = st.urteil[0] + st.urteil[1] + st.urteil[2]; return { ...st, teile, hoch, laune, quote: n / (n + st.fehl) };
}

// Wichteltour: Spielregeln ohne Grafik (läuft auch in node, dort eichen Bots die Medaillen).
//
// Wurf: Das Päckchen fliegt quer zur Fahrt und nimmt das Tempo der Schwalbe mit. Es landet also v × T Meter weiter vorn. Diesen Punkt zeigt der Stern.
// Liegt der Stern beim Drücken im Ring, sitzt der Wurf. Schneller fahren heißt früher werfen, dafür gibt es Eilpost.
//
// new Regeln({ L, an(s, seit) -> {x, y, z, h}, ziele, maenner, martin: s, dauer }, melde)     melde(art, daten) für Bild und Ton, Arten siehe unten bei "sag("
//   tick(dt, R, wurf)      R = {x, y, z, h, v, s}: Fahrer, s = Meter auf der Strecke; wurf = Taste in diesem Bild gedrückt
//   stil(punkte, text)     Kunststück der Schwalbe (knapp vorbei, Drift, Schräglage)     sturz()
//   stern {x, y, z, e, gut, voll, z: Ziel | null}, kette, mal, ketteT, punkte, rest, zahl {…}, pakete [ … ] im Flug, martin {zust, x, y, z, h}
const { sin, cos, abs, min, max, hypot, floor, round, PI } = Math, klemm = (v, a, b) => v < a ? a : v > b ? b : v;
export const DAUER = 120, KETTE = 7, WERT = { tuer: 100, balkon: 150, schlot: 200, bolle: 300 }, EILIG = 12.5, HAND = 1.35, G = 11;
/** Flugzeit in s bei q Metern Abstand zur Fahrspur */
export const flug = (art, q) => (art === 'schlot' ? .62 : art === 'balkon' ? .46 : .3) + q * .034;
/** halbe Fenster in m entlang der Hauswand: gut, voll. Ein bisschen Nachsicht bei Tempo, sonst fährt niemand schnell */
export const fenster = (v) => [1.3 + max(0, v) * .055, .5 + max(0, v) * .036];

export class Regeln {
  constructor({ L, an, ziele, maenner = [], martin = 1e9, dauer = DAUER }, melde = () => {}) {
    Object.assign(this, { L, an, ziele, maenner, dauer, sag: melde, t: 0, punkte: 0, kette: 0, ketteT: 0, mal: 1, beste: 0, bereit: 0, seite: 1, pakete: [], ende: null, martinS: martin });
    this.stern = { x: 0, y: 0, z: 0, e: 99, gut: false, voll: false, ziel: null, T: .5 }; this.zahl = { treffer: 0, voll: 0, daneben: 0, maenner: 0, strike: 0, stil: 0, verpasst: 0 };
    this.martin = { zust: 'wartet', x: 0, y: 0, z: 0, h: 0, s: 0, v: 0, t: 0, seit: 0 };
    for (const z of ziele) Object.assign(z, { fertig: false, unterwegs: false, vorbei: false }); for (const g of maenner) { g.um = 0; for (const m of g.pins) { m.um = false; m.weg = 0; m.stoss = null; m.springt = false; } }
  }
  get rest() { return max(0, this.dauer - this.t); }
  /** Kette weiter: n Glieder, sek Sekunden Nachschub */
  _weiter(n = 1, sek = KETTE) { const alt = this.mal; this.kette += n; this.beste = max(this.beste, this.kette); this.mal = min(6, 1 + floor(this.kette / 3)); this.ketteT = min(KETTE, max(this.ketteT, 0) + sek); if (this.mal > alt) this.sag('mal', { mal: this.mal }); }
  _riss(grund) { if (this.kette >= 3) this.sag('riss', { kette: this.kette, grund }); this.kette = 0; this.mal = 1; this.ketteT = 0; }
  _plus(p, ort, text) { const n = round(p * this.mal); this.punkte += n; return n; }

  tick(dt, R, wurf) {
    if (this.ende) { this._fliegt(dt); return; } this.t += dt; this.bereit -= dt; if (this.kette && (this.ketteT -= dt) <= 0) this._riss('zeit');
    const fx = -sin(R.h), fz = -cos(R.h), rx = -fz, rz = fx, v = max(0, R.v), S = this.stern, [wGut, wVoll] = fenster(v); let best = null, m = 1e9, bq = 0, bT = 0;
    for (const z of this.ziele) {
      if (z.fertig || z.unterwegs || z.vorbei || z.aus || abs(z.s - R.s) > 60) continue; const dx = z.x - R.x, dz = z.z - R.z, a = dx * fx + dz * fz, q = dx * rx + dz * rz, d = abs(q), T = flug(z.art, d), e = a - v * T;
      if (e < -wGut) { if (a < 1 && z.s < R.s + 4) { z.vorbei = true; this.zahl.verpasst++; this.sag('vorbei', { ziel: z }); } continue; } if (a > 46 || d < 1.1 || d > 15) continue;
      if (e < m) { m = e; best = z; bq = q; bT = T; }
    }
    if (best !== S.ziel) { S.ziel = best; if (best) this.sag('ziel', { ziel: best }); }
    if (best) { this.seite = Math.sign(bq); const a = v * bT; S.T = bT; S.x = R.x + fx * a + rx * bq; S.z = R.z + fz * a + rz * bq; S.y = best.y; S.e = m; const gut = abs(m) < wGut; if (gut && !S.gut) this.sag('gruen', { ziel: best }); S.gut = gut; S.voll = abs(m) < wVoll; }
    else { const q = this.seite * 5, T = flug('tuer', 5), a = v * T; S.T = T; S.x = R.x + fx * a + rx * q; S.z = R.z + fz * a + rz * q; S.y = R.y + .1; S.e = 99; S.gut = S.voll = false; }
    if (wurf && this.bereit <= 0) this._wirf(R, S, fx, fz, rx, rz, v);
    this._fliegt(dt); this._maenner(R, fx, fz, v, dt); this._martin(dt, R);
    if (R.s >= this.L - 9 && this.t > 5) this._schluss('ziel'); else if (this.t >= this.dauer) this._schluss('zeit');
  }
  _wirf(R, S, fx, fz, rx, rz, v) {
    const z = S.ziel, art = !z || S.e > 14 ? 'leer' : S.voll ? 'voll' : S.gut ? 'gut' : S.e > 0 ? 'frueh' : 'spaet', trifft = art === 'voll' || art === 'gut', hx = R.x + rx * this.seite * .45, hz = R.z + rz * this.seite * .45; this.bereit = trifft ? .26 : .7; // wer danebenwirft, muss sich erst wieder umdrehen: Dauerdrücken lohnt nicht
    // Treffer landen am Ziel (ein Hauch Streuung bleibt), sonst dort, wo der Stern war, unten im Schnee
    const k = trifft ? .3 : 1, p = { ziel: z, art, t: 0, T: S.T, v, x0: hx, y0: R.y + HAND, z0: hz, x1: trifft ? z.x + (S.x - z.x) * k : S.x, y1: trifft ? z.y : z && art !== 'leer' ? (z.boden ?? R.y) + .12 : R.y + .12, z1: trifft ? z.z + (S.z - z.z) * k : S.z, seite: this.seite, da: false };
    p.vy = (p.y1 - p.y0) / p.T + G * p.T / 2; this.pakete.push(p); if (trifft) z.unterwegs = true; this.sag('wurf', p);
  }
  _fliegt(dt) {
    for (let i = this.pakete.length - 1; i >= 0; i--) { const p = this.pakete[i]; p.t += dt; if (p.t < p.T) continue; this.pakete.splice(i, 1); p.da = true; if (p.art === 'voll' || p.art === 'gut') this._treffer(p); else { this.zahl.daneben++; this.sag('daneben', p); this._riss('wurf'); } }
  }
  /** Ort eines Päckchens im Flug */
  ort(p, o) { const u = min(1, p.t / p.T); o.x = p.x0 + (p.x1 - p.x0) * u; o.z = p.z0 + (p.z1 - p.z0) * u; o.y = p.y0 + p.vy * p.t - G * p.t * p.t / 2; return o; }
  _treffer(p) {
    const z = p.ziel, voll = p.art === 'voll', eil = p.v > EILIG; z.fertig = true; z.unterwegs = false; this.zahl.treffer++; if (voll) this.zahl.voll++; this._weiter(voll ? 2 : 1);
    const n = this._plus(WERT[z.art] * (voll ? 2 : 1) + (eil ? 50 : 0)); this.sag('treffer', { ziel: z, voll, eil, punkte: n, mal: this.mal, p });
  }
  _maenner(R, fx, fz, v, dt) {
    for (const g of this.maenner) { if (abs(g.s - R.s) > 30) continue;
      for (const m of g.pins) {
        if (m.um) continue; const dx = m.x - R.x, dz = m.z - R.z, a = dx * fx + dz * fz;
        if (m.echt) { if (!m.springt && a < 3 + v * .55 && a > 0) { m.springt = true; this.sag('echt', { mann: m }); } if (m.springt && m.weg < 1) { m.weg = min(1, m.weg + dt / .38); } }
        const wx = m.echt ? m.x + m.nx * m.weg * 2 : m.x, wz = m.echt ? m.z + m.nz * m.weg * 2 : m.z, d = hypot(wx - R.x - fx * klemm(a, -.6, .8), wz - R.z - fz * klemm(a, -.6, .8)); if (m.echt) continue; let kraft = 0; if (d < .72 && v > 1.5) kraft = v; else if (m.stoss && (m.stoss.t -= dt) <= 0) kraft = m.stoss.k; if (!kraft) continue;
        // wie beim Kegeln: Wer fällt, reißt die Nachbarn mit. Mit Schwung geht die Kette durch bis hinten
        if (kraft > 8.4) for (const n of g.pins) if (!n.um && n !== m && !n.echt && !n.stoss && hypot(n.x - m.x, n.z - m.z) < 1.35) n.stoss = { t: .09, k: kraft * .9 };
        m.um = true; g.um++; this.zahl.maenner++; this._weiter(0, 1.2); const n = this._plus(25), alle = g.um === g.pins.length - (g.echte ?? 0); this.sag('mann', { mann: m, punkte: n, v, gruppe: g });
        if (alle) { this.zahl.strike++; this._weiter(2); this.sag('strike', { gruppe: g, punkte: this._plus(300), mann: m }); }
      }
    }
  }
  stil(p, text) { if (this.ende || !(p > 0)) return 0; this.zahl.stil++; if (this.kette) this.ketteT = min(KETTE, this.ketteT + 1.4); const n = this._plus(p); this.sag('stil', { punkte: n, text }); return n; }
  sturz() { this._riss('sturz'); }

  // Martin greift sich das goldene Päckchen vom Schlitten und fliegt auf der Strecke voraus. Wer ihn einholt, hat es wieder.
  _martin(dt, R) {
    const M = this.martin; M.t += dt; if (M.zust === 'wartet') { if (R.s > this.martinS && this.rest > 14) { M.zust = 'stoesst'; M.t = 0; this.sag('martin', { was: 'stoesst' }); } return; }
    if (M.zust === 'stoesst') { if (M.t > 1.15) { M.zust = 'flieht'; M.t = 0; M.s = R.s + 5; M.v = max(13, R.v + 7); this.sag('martin', { was: 'klaut' }); } return; }
    if (M.zust !== 'flieht') return; const vor = M.s - R.s, soll = vor < 8 ? 13.6 : vor > 36 ? 8.5 : 11.8; M.v += (soll - M.v) * min(1, dt * (M.t < 1.6 ? .8 : 1.6)); M.s = min(this.L - 4, M.s + M.v * dt); M.seit = sin(M.t * 1.1) * 1.3; const q = this.an(M.s, M.seit); M.x = q.x; M.y = q.y + 2.1 + sin(M.t * 2.3) * .3; M.z = q.z; M.h = q.h;
    if (M.t > 1.4 && hypot(M.x - R.x, M.z - R.z) < 3.1) { M.zust = 'weg'; this._weiter(3); this.sag('martin', { was: 'gefangen', punkte: this._plus(500) }); this.zahl.martin = 1; } else if (M.t > 19 || M.s >= this.L - 5) { M.zust = 'weg'; this.sag('martin', { was: 'entwischt' }); }
  }
  /** Zeit zählt nur, wenn auch zugestellt wurde: vollen Bonus gibt es ab zwei von fünf Päckchen */
  _schluss(wie) { const rest = wie === 'ziel' ? this.rest : 0, bonus = round(rest * 150 * min(1, this.zahl.treffer / (this.ziele.length * .4))); this.punkte += bonus; this.ende = { wie, rest, bonus }; for (const z of this.ziele) z.vorbei ||= !z.unterwegs; this.sag('ende', this.ende); }
}

/** Kegelaufstellung: n Reihen, Spitze zum Fahrer. q = Punkt der Strecke {x, z, h} */
export function kegel(q, reihen, echt = false) {
  const fx = -sin(q.h), fz = -cos(q.h), rx = cos(q.h), rz = -sin(q.h), pins = []; for (let i = 0; i < reihen; i++) for (let j = 0; j <= i; j++) { const a = i * 1.02, b = (j - i / 2) * 1.12; pins.push({ x: q.x + fx * a + rx * b, z: q.z + fz * a + rz * b, dreh: q.h + PI + sin(i * 7 + j * 3) * .4, gr: .92 + (i * 5 + j * 3) % 4 * .06 }); }
  if (echt) { const m = pins[pins.length - 1]; Object.assign(m, { echt: true, nx: rx, nz: rz }); } return { pins, echte: echt ? 1 : 0 };
}

// Ausfahrt: Mitfahrer der großen Runde. Sie warten am Straßenrand, hupen und reihen sich ein, folgen derselben Linie, halten Abstand, warten auf dich.
const klemm = (v, a, b) => v < a ? a : v > b ? b : v, { abs, sqrt, min, max, sign, round } = Math;
const AN = 3.6, BREMS = 5.5, K = .42, A0 = 2.7, WEICH = A0 / K / K, LUECKE = 8.5; // Beschleunigung, Bremsen, Folgeregler; bis WEICH m Abstand linear, darüber so, dass AN reicht
/** Tempo gegenüber dem Vorbild, um einen Abstand von f Metern aufzuholen (f < 0: einholen lassen) */
const aufholen = (f) => { const a = abs(f); return sign(f) * (a < WEICH ? K * a : sqrt(2 * A0 * (a - WEICH / 2))); };
export class Konvoi {
  constructor(g, S, liste, funk) {
    this.g = g; this.S = S; this.funk = funk; this.L = []; const typ = g.ctx.vehicles.types.schwalbe ? 'schwalbe' : 'moped';
    liste.forEach((d, i) => { const s = max(12, S.anker(d.bei)), rand = klemm(S.b[round(s / 2)] + .3, 1.8, 2.4), q = S.an(s, rand), v = g.vehicle(typ, q.x, q.z, q.h - .25, { driver: 'npc', color: d.farbe, seed: 41 + i * 13, y: q.y }); if (!v) return; v.kinematic = true; v.solid = false; v.exitable = false; this.L.push({ d, v, s, seit: rand, rand, u: 0, an: false, hupe: 0, y: q.y, h: q.h - .25, soll: d.platz }); });
  }
  get dabei() { return this.L.filter((m) => m.an).length; }
  /** ist jemand aus der Kolonne näher als r? (dann war es kein knappes Vorbeifahren, sondern Gesellschaft) */
  nah(p, r = 4) { return this.L.some((m) => (m.v.pos.x - p.x) ** 2 + (m.v.pos.z - p.z) ** 2 < r * r); }
  /** Plätze nach der wirklichen Reihenfolge verteilen, damit niemand auf jemanden wartet, der hinter ihm bleiben will */
  _plaetze(sP) { for (const vorn of [true, false]) { const L = this.L.filter((m) => m.an && m.d.platz > 0 === vorn), P = L.map((m) => abs(m.d.platz)).sort((a, b) => a - b); L.sort((a, b) => vorn ? a.s - b.s : b.s - a.s).forEach((m, i) => { m.soll = vorn ? P[i] : -P[i]; }); } void sP; }
  /** sP, vP, seitP: Stelle, Tempo und Seitenversatz des Spielers auf der Linie; daneben: er ist gerade woanders */
  update(dt, sP, vP, daneben, melde, seitP = 0) {
    const { S } = this; if (dt <= 0) return; let neu = false;
    for (const m of this.L) if (!m.an) { const l = m.s - sP, frueh = m.d.platz > 0 ? m.d.platz + vP * vP / 2 / A0 + WEICH / 2 : 5; if (l < frueh && l > -80 && vP > 1) { m.an = neu = true; m.hupe = .9; if (m.d.gruss) this.funk.sag(m.d.name, m.d.gruss, { bis: sP + 260 }); melde?.(m.d); } }
    if (neu || (this.takt = (this.takt ?? 0) - dt) < 0) { this.takt = 1; this._plaetze(sP); }
    for (const m of this.L) {
      const { d, v } = m; if (m.an) {
        const e = klemm(m.s / 2, 0, S.n - 1), vorn = d.platz > 0, frei = S.v[round(e)] * (1.16 + .18 * klemm((sP + m.soll - m.s - 6) / 30, 0, 1)); let w = klemm((daneben ? 0 : vP) + aufholen(sP + m.soll - m.s) * (daneben ? .6 : 1), 0, max(frei, 5));
        if (!vorn && m.s > sP - 5.5) w = min(w, max(0, vP - 1.5)); if (m.s > S.L + (vorn ? 16 : 4)) w = 0;
        for (const o of this.L) if (o !== m && o.an && o.s > m.s && o.s - m.s < LUECKE) w = min(w, max(0, o.u - (LUECKE - o.s + m.s) * .6)); // Abstand in der Kette
        m.u += klemm(w - m.u, -BREMS * dt, AN * dt); m.s += m.u * dt; const eng = max(0, S.b[round(e)] - .55), l = abs(m.s - sP); let q = d.seite ?? 0; if (l < 8) { const r = m.seit === seitP ? sign(q) || 1 : sign(m.seit - seitP); q = seitP + r * 1.7; if (abs(q) > eng) q = seitP - r * 1.7; } // neben dir: Platz lassen
        m.seit += (klemm(q, -eng, eng) - m.seit) * min(1, dt * (m.u > .5 ? l < 8 ? 2.2 : .9 : 0));
      }
      const q = S.an(m.s, m.seit), y = q.y, x = q.x, z = q.z, h = q.h, st = (S.an(m.s + 1.2).y - S.an(m.s - 1.2).y) / 2.4; m.y += (y - m.y) * min(1, dt * 14); if (m.an) { let dh = h - m.h; dh -= Math.PI * 2 * round(dh / Math.PI / 2); m.h += dh * min(1, dt * 7); } v.pos.set(x, m.y, z); v.heading = m.h; v.pitch = Math.atan(klemm(st, -.3, .3)); m.hupe -= dt; if (v.controls) v.controls.horn = m.hupe > .55 || m.hupe > .05 && m.hupe < .35; v.braking = m.an && m.u < 1;
    }
  }
  hupen() { for (const m of this.L) if (m.an) m.hupe = .5 + Math.random() * .5; }
}

// Ausfahrt: Mitfahrer der großen Runde. Sie warten am Straßenrand, hupen und reihen sich ein, folgen derselben Linie, halten Abstand, warten auf dich.
const klemm = (v, a, b) => v < a ? a : v > b ? b : v;
export class Konvoi {
  constructor(g, S, liste, funk) {
    this.g = g; this.S = S; this.funk = funk; this.L = []; const typ = g.ctx.vehicles.types.schwalbe ? 'schwalbe' : 'moped';
    liste.forEach((d, i) => { const s = Math.max(12, S.anker(d.bei)), rand = Math.min(2.4, S.b[Math.round(s / 2)] + .3), q = S.an(s, rand), v = g.vehicle(typ, q.x, q.z, q.h - .25, { driver: 'npc', color: d.farbe, seed: 41 + i * 13, y: q.y }); if (!v) return; v.kinematic = true; v.solid = false; v.exitable = false; this.L.push({ d, v, s, seit: rand, rand, u: 0, an: false, hupe: 0, y: q.y, h: q.h - .25 }); });
  }
  get dabei() { return this.L.filter((m) => m.an).length; }
  update(dt, sP, vP, daneben, melde) {
    const { S } = this; if (dt <= 0) return;
    for (const m of this.L) {
      const { d, v } = m; if (!m.an) { const l = m.s - sP; if (l < (d.platz > 0 ? 34 : 6) && l > -80 && vP > 1) { m.an = true; m.hupe = .9; if (d.gruss) this.funk.sag(d.name, d.gruss, { bis: sP + 260 }); melde?.(d); } }
      if (m.an) {
        const soll = sP + d.platz, frei = S.v[Math.round(klemm(m.s / 2, 0, S.n - 1))] * 1.12, fehl = soll - m.s; let w = klemm(vP * (daneben ? 0 : 1) + fehl * .42, 0, Math.max(frei, 5)); if (daneben) w = klemm(fehl * .3, 0, 4); if (d.platz < 0 && m.s > sP - 5.5) w = Math.min(w, Math.max(0, vP - 1.5)); if (m.s > S.L + 6) w = 0;
        for (const o of this.L) if (o !== m && o.an && o.s > m.s && o.s - m.s < 7) w = Math.min(w, Math.max(0, o.u - (7 - o.s + m.s) * .5)); // Abstand in der Kette
        m.u += klemm(w - m.u, -5.5 * dt, 3.4 * dt); m.s += m.u * dt; const eng = Math.max(0, S.b[Math.round(klemm(m.s / 2, 0, S.n - 1))] - .6), dicht = Math.abs(m.s - sP) < 6 ? 1 : 0; m.seit += ((klemm((d.seite ?? 0) * (1 + dicht), -eng, eng)) - m.seit) * Math.min(1, dt * (m.u > .5 ? .9 : 0));
      }
      const q = S.an(m.s, m.seit), y = q.y, x = q.x, z = q.z, h = q.h, st = (S.an(m.s + 1.2).y - S.an(m.s - 1.2).y) / 2.4; m.y += (y - m.y) * Math.min(1, dt * 14); if (m.an) { let dh = h - m.h; dh -= Math.PI * 2 * Math.round(dh / Math.PI / 2); m.h += dh * Math.min(1, dt * 7); } v.pos.set(x, m.y, z); v.heading = m.h; v.pitch = Math.atan(klemm(st, -.3, .3)); m.hupe -= dt; if (v.controls) v.controls.horn = m.hupe > .55 || m.hupe > .05 && m.hupe < .35; v.braking = m.an && m.u < 1;
    }
  }
  hupen() { for (const m of this.L) if (m.an) m.hupe = .5 + Math.random() * .5; }
}

// Ausfahrt: Probefahrer. Fährt die Linie mit echtem Gas, Bremse und Lenker (v.controls) und eicht damit die Medaillen. Auch zum Zuschauen: ?bot in der Adresse.
const klemm = (v, a, b) => v < a ? a : v > b ? b : v, wrap = (a) => a - Math.PI * 2 * Math.round(a / Math.PI / 2);
export class Bot {
  /** mut: Anteil am Richttempo (1 = Richtfahrt) */
  constructor(v, S, { mut = .92 } = {}) { this.v = v; this.S = S; this.mut = mut; this.st = 0; this.klemmt = 0; this.zurueck = 0; v.auto = true; }
  update(dt, s, seit) {
    const { v, S } = this, u = Math.abs(v.speed), c = v.controls, vor = 3.2 + u * .5, z = S.an(s + vor), dx = z.x - v.pos.x, dz = z.z - v.pos.z, ziel = Math.atan2(-dx, -dz), e = wrap(ziel - v.heading), soll = S.v[Math.round(klemm((s + 2 + u * .12) / 2, 0, S.n - 1))] * this.mut + .4; // e > 0: Ziel links
    const d = -e * klemm(3.4 - u * .06, 2, 3.4) - (this.e != null ? wrap(e - this.e) / Math.max(dt, .001) * .09 : 0); this.e = e; this.st += (klemm(d, -1, 1) - this.st) * Math.min(1, dt * 16); c.steer = this.st; const f = Math.min(soll, this.vorn(dt, u)) - u; c.throttle = f > -.2 ? klemm(.35 + f * .7, 0, 1) : f < -.9 ? klemm(f * .3, -1, 0) : 0; c.brake = 0; c.handbrake = 0; c.boost = 0; c.horn = false;
    for (const q of v.ctx?.trains?.crossings ?? []) if (q.closed && Math.hypot(q.x - v.pos.x, q.z - v.pos.z) < 60) { const l = (v.pos.x - q.x) * Math.sin(v.heading) + (v.pos.z - q.z) * Math.cos(v.heading) - 17; if (l > -9 && l < u * u / 6 + 3) { c.throttle = 0; c.brake = l < .5 ? 1 : klemm(u * u / 2 / l / 5, .15, 1); this.klemmt = 0; } } // geschlossene Schranke
    // hängt fest: ein Stück zurück, dann mit Bogen vorbei
    this.klemmt = u < .6 && !v.liegt ? this.klemmt + dt : 0; if (this.klemmt > 2.5) { this.zurueck = 1.6; this.klemmt = 0; } if ((this.zurueck -= dt) > 0) { c.throttle = -1; c.steer = seit > 0 ? .6 : -.6; } else if (this.zurueck > -1.4) c.steer = klemm(c.steer + (seit > 0 ? -.45 : .45), -1, 1);
  }
  /** Tempo, mit dem man hinter dem nächsten Fahrzeug auf der eigenen Spur bleibt */
  vorn(dt, u) {
    if ((this.vT = (this.vT ?? 0) - dt) > 0) return this.vG; this.vT = .1; const { v } = this, a = -Math.sin(v.heading), b = -Math.cos(v.heading); let g = 99; for (const o of v.ctx?.vehicles?.list ?? []) { if (o === v || o.removed || o.solid === false || o.geist) continue; const x = o.pos.x - v.pos.x, z = o.pos.z - v.pos.z, l = x * a + z * b; if (l < 0 || l > 9 + u * 1.9 || Math.abs(x * b - z * a) > .5 + (o.dims?.w ?? 1.8) / 2) continue; const k = o.dims?.l ?? 4, w = Math.abs(wrap(o.heading - v.heading)) < 1.3 ? Math.abs(o.speed ?? 0) : 0; g = Math.min(g, Math.sqrt(Math.max(0, w * w + 2 * 4 * (l - k / 2 - 2.6)))); } return this.vG = g;
  }
}

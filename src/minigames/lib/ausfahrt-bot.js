// Ausfahrt: Probefahrer. Fährt die Linie mit echtem Gas, Bremse und Lenker (v.controls) und eicht damit die Medaillen. Auch zum Zuschauen: ?bot in der Adresse.
const klemm = (v, a, b) => v < a ? a : v > b ? b : v, wrap = (a) => a - Math.PI * 2 * Math.round(a / Math.PI / 2);
export class Bot {
  /** mut: Anteil am Richttempo (1 = Richtfahrt) */
  constructor(v, S, { mut = .92 } = {}) { this.v = v; this.S = S; this.mut = mut; this.st = 0; v.auto = true; }
  update(dt, s, seit) {
    const { v, S } = this, u = Math.abs(v.speed), c = v.controls, vor = 3.2 + u * .5, z = S.an(s + vor), dx = z.x - v.pos.x, dz = z.z - v.pos.z, ziel = Math.atan2(-dx, -dz), e = wrap(ziel - v.heading), soll = S.v[Math.round(klemm((s + 2 + u * .12) / 2, 0, S.n - 1))] * this.mut + .4; // e > 0: Ziel links
    const d = -e * klemm(3.4 - u * .06, 2, 3.4) - (this.e != null ? wrap(e - this.e) / Math.max(dt, .001) * .09 : 0); this.e = e; this.st += (klemm(d, -1, 1) - this.st) * Math.min(1, dt * 16); c.steer = this.st; const f = soll - u; c.throttle = f > -.2 ? klemm(.35 + f * .7, 0, 1) : f < -.9 ? klemm(f * .3, -1, 0) : 0; c.brake = 0; c.handbrake = 0; c.boost = 0; c.horn = false;
    for (const q of v.ctx?.trains?.crossings ?? []) if (q.closed && Math.hypot(q.x - v.pos.x, q.z - v.pos.z) < 60) { const l = (v.pos.x - q.x) * Math.sin(v.heading) + (v.pos.z - q.z) * Math.cos(v.heading) - 17; if (l > -9 && l < u * u / 6 + 3) { c.throttle = 0; c.brake = l < .5 ? 1 : klemm(u * u / 2 / l / 5, .15, 1); } } // geschlossene Schranke
    this.klemmt = u < .6 ? (this.klemmt ?? 0) + dt : 0; void seit;
  }
}

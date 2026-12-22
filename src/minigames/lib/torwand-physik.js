// Ballphysik der Torwand, ohne three.js. Eigenes Koordinatensystem: Ball liegt bei (0, r, 0), die Wand steht bei z = -D, x nach rechts, y hoch.
export const TW = { D: 7, B: 3, H: 2.06, R: .315, r: .115, dick: .05, V: 13.4, kz: -4.7, unten: { x: .74, y: .52 }, oben: { x: -.74, y: 1.48 } };
const G = 9.81, LUFT = .0125, EFFET = 15, WIND = .72;
/** Umrisse des Pappkeepers als Kapseln (x1,y1,x2,y2,r), Ursprung unter den Füßen */
export const PAPPE = [[-.13, .12, -.1, .85, .11], [.13, .12, .1, .85, .11], [0, .9, 0, 1.28, .21], [0, 1.6, 0, 1.63, .15], [-.17, 1.32, -.62, 1.55, .085], [.17, 1.32, .62, 1.55, .085]];

export class Flug {
  /** v: {x,y,z} Startgeschwindigkeit, c: Effet -1..1 (positiv = Bogen rechts herum), wind: m/s seitlich (positiv = nach rechts) */
  constructor(v, c = 0, wind = 0) { this.p = { x: 0, y: TW.r, z: 0 }; this.v = { ...v }; this.c = c; this.wind = wind; this.t = 0; this.drin = null; this.ev = []; this.rand = 0; this.beruehrt = false; this.ruht = false; this.vorbei = false; this.spin = -c * 9; }
  /** umfeld: {wand(t) -> {x, v}, keeper(t) -> {x, v, weg?} | null} */
  schritt(dt, u) { const n = Math.max(1, Math.ceil(dt * 540)), h = dt / n; for (let i = 0; i < n; i++) this.#h(h, u); }
  #h(h, u) {
    const { p, v } = this; this.t += h; const s = Math.hypot(v.x, v.y, v.z), hz = Math.hypot(v.x, v.z) || 1, k = LUFT * s;
    const frei = !this.beruehrt, m = this.c * EFFET * (frei ? 1 : .15) * Math.min(1, hz / 11); // Magnus: quer zur Flugrichtung
    v.x += (v.z / hz * m + (frei || p.y > .4 ? this.wind * WIND : 0) - v.x * k) * h; v.z += (-v.x / hz * m - v.z * k) * h; v.y += (-G - v.y * k) * h;
    p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
    if (p.y < TW.r) { p.y = TW.r; if (v.y < 0) { const a = -v.y; v.y = a > .6 ? a * .56 : 0; const f = a > .6 ? .88 : Math.exp(-1.5 * h); v.x *= f; v.z *= f; if (a > .6) this.#e('boden', a); if (a > 1.2 && !this.drin) this.c *= .5; } if (Math.hypot(v.x, v.y, v.z) < .12) this.ruht = true; }
    const K = u.keeper?.(this.t); if (K && !K.weg && Math.abs(p.z - TW.kz) < .3) this.#karton(K);
    const W = u.wand(this.t), z0 = -TW.D;
    if (Math.abs(p.z - z0) < .4) this.#platte(W, z0);
    if (this.drin) { // Fangnetz hinter dem Loch
      const L = TW[this.drin], q = p.z - z0; if (q < -.2 && this.netz !== 2) { const f = Math.exp(-11 * h); v.x = (v.x - W.v) * f + W.v; v.y *= f; v.z *= f; if (!this.netz) { this.netz = 1; this.#e('netz', s); } this.nt = (this.nt ?? 0) + h; if (q < -.62) { p.z = z0 - .62; v.z = Math.abs(v.z) * .2; } const dx = p.x - W.x - L.x; if (Math.abs(dx) > .22) { p.x = W.x + L.x + Math.sign(dx) * .22; v.x = W.v; } if (this.nt > .45) this.netz = 2; }
      if (this.netz === 2 && q > -.3) { p.z = z0 - .3; v.z = -Math.abs(v.z); } }
    else if (!this.vorbei && p.z < z0 - .5) { this.vorbei = true; this.#e('vorbei', s); }
  }
  #e(art, kraft, mehr) { this.ev.push({ art, kraft, ...mehr }); }
  /** Kugel gegen Platte mit zwei Löchern: nächster Punkt der Platte entscheidet */
  #platte(W, z0) {
    const { p, v } = this, r = TW.r, x = p.x - W.x, y = p.y; let qx = Math.max(-TW.B / 2, Math.min(TW.B / 2, x)), qy = Math.max(.1, Math.min(TW.H, y)), loch = null; const kante = qx !== x || qy !== y;
    if (!kante) for (const L of ['unten', 'oben']) { const dx = x - TW[L].x, dy = y - TW[L].y, d = Math.hypot(dx, dy); if (d < TW.R) { loch = L; const f = TW.R / (d || .001); qx = TW[L].x + dx * f; qy = TW[L].y + dy * f; } }
    const qz = Math.max(z0 - TW.dick / 2, Math.min(z0 + TW.dick / 2, p.z)); let nx = x - qx, ny = y - qy, nz = p.z - qz, d = Math.hypot(nx, ny, nz);
    if (loch && !this.drin && p.z < z0 - TW.dick / 2 - .02) { this.drin = loch; this.#e('loch', 0, { loch, sauber: this.rand === 0 }); }
    if (d >= r) return; if (d < 1e-5) { nz = v.z < 0 ? 1 : -1; d = 1; } nx /= d; ny /= d; nz /= d; if (d !== 1) { p.x += nx * (r - d); p.y += ny * (r - d); p.z += nz * (r - d); }
    const vx = v.x - W.v, k = vx * nx + v.y * ny + v.z * nz; if (k >= 0) return; const e = loch ? .42 : .5; v.x -= (1 + e) * k * nx; v.y -= (1 + e) * k * ny; v.z -= (1 + e) * k * nz; this.beruehrt = true;
    if (loch) { this.rand++; if (-k > .5) this.#e('rand', -k, { loch, x: qx + W.x, y: qy }); } else this.#e(kante ? 'kante' : 'wand', -k, { x: qx + W.x, y: qy });
  }
  #karton(K) {
    const { p, v } = this, r = TW.r, x = p.x - K.x, y = p.y; let b = 1e9, nx = 0, ny = 0; for (const [x1, y1, x2, y2, w] of PAPPE) { const ex = x2 - x1, ey = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * ex + (y - y1) * ey) / (ex * ex + ey * ey || 1))), dx = x - x1 - ex * t, dy = y - y1 - ey * t, d = Math.hypot(dx, dy) - w; if (d < b) { b = d; const l = Math.hypot(dx, dy) || 1; nx = dx / l; ny = dy / l; } }
    const seit = Math.max(0, b), z = p.z - TW.kz, d = Math.hypot(seit, z); if (d >= r) return; const l = d || 1; let NX = nx * seit / l, NY = ny * seit / l, NZ = z / l; if (d < 1e-5) { NX = NY = 0; NZ = v.z < 0 ? 1 : -1; } const k = (v.x - K.v) * NX + v.y * NY + v.z * NZ; p.x += NX * (r - d); p.y += NY * (r - d); p.z += NZ * (r - d); if (k >= 0) return;
    v.x -= 1.35 * k * NX; v.y -= 1.35 * k * NY; v.z -= 1.35 * k * NZ; this.beruehrt = true; this.#e('karton', -k, { x: p.x, y });
  }
}
const LEER = { wand: () => ({ x: 99, v: 0 }) };
/** Startgeschwindigkeit, mit der der Ball (Effet, Wind eingerechnet) bei z = -D genau durch (tx, ty) geht -> {v, t} */
export function loese(tx, ty, tempo, c = 0, wind = 0) {
  const T = TW.D / tempo * 1.08; let ax = tx + c * EFFET * T * T * .5, ay = ty + G * T * T * .5, v, t = T;
  for (let i = 0; i < 14; i++) { const L = Math.hypot(ax, ay - TW.r, TW.D); v = { x: ax / L * tempo, y: (ay - TW.r) / L * tempo, z: -TW.D / L * tempo }; const z = ziel(v, c, wind); if (!z) { ax *= .8; ay = ay * .8 + .4; continue; } t = z.t; const ex = tx - z.x, ey = ty - z.y; if (Math.abs(ex) + Math.abs(ey) < 1e-4) break; ax += ex * .85; ay += ey * .85; } return { v, t };
}
/** Wo und wann kreuzt der Ball die Wandebene (ohne Hindernisse, Boden zählt nicht)? */
export function ziel(v, c, wind, punkte) {
  const p = { x: 0, y: TW.r, z: 0 }, w = { ...v }, h = 1 / 240; for (let t = 0, i = 0; t < 2; t += h, i++) { const s = Math.hypot(w.x, w.y, w.z), hz = Math.hypot(w.x, w.z), k = LUFT * s, m = c * EFFET * Math.min(1, hz / 11); w.x += (w.z / hz * m + wind * WIND - w.x * k) * h; w.z += (-w.x / hz * m - w.z * k) * h; w.y += (-G - w.y * k) * h; const z = p.z; p.x += w.x * h; p.y += w.y * h; p.z += w.z * h; punkte?.push(p.x, p.y, p.z); if (p.z <= -TW.D) { const f = (z + TW.D) / (z - p.z); return { x: p.x - w.x * h * (1 - f), y: p.y - w.y * h * (1 - f), t: t + h * f }; } if (hz < 2) return null; } return null;
}
export { LEER };

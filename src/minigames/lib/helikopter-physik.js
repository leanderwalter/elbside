// Flugmodell und Seilpendel für „helikopter". Reine Rechnung ohne three.js, damit man sie auch ohne Bild prüfen kann.
// Kran: Hubschrauber mit Geschwindigkeitsvorgabe (Tasten = Wunschtempo), Last als Massepunkt am Seil (Seil hält nur auf Zug), dazu Drehung, Wind, Boden, Mauern.
export const G = 11; // etwas kräftiger als echt, damit das Pendel im Spieltempo schwingt
const cl = (v, a, b) => v < a ? a : v > b ? b : v, st = (v, a, b) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };

export class Kran {
  /** ev(name, daten): 'boden' {last, v}, 'wand' {last, v, nx, nz}, 'beule' {v, nx, nz}, 'platsch' {last, v}, 'straff' */
  constructor(world, x, y, z, h, ev = () => {}) {
    Object.assign(this, { w: world, ev, x, y, z, vx: 0, vy: 0, vz: 0, h, yr: 0, pitch: 0, roll: 0, ix: 0, iy: 0, iu: 0, ax: 0, az: 0, L: 10, Lz: 10, last: null, lose: [], ruhe: 0, t: 0 });
    this.haken = { x, y: y - 11, z, vx: 0, vy: 0, vz: 0, H: .5, r: .3, body: .5, m: 0, sail: .002, daempf: .8, yaw: h, yr: 0, ux: 0, uy: 1, uz: 0, haken: true };
    this.wind = { x: 0, z: 0, bx: 0, bz: 0 }; // Wind jetzt, davon Böe
  }
  /** was gerade am Seil hängt: Last oder leerer Haken */
  get p() { return this.last ?? this.haken; }
  get ay() { return this.y - 1.3; }
  /** Pendelwinkel (rad) und Auslenkung im Hubschrauberbild: sx nach rechts, sf nach vorn (Anteil der Seillänge) */
  pendel(o = {}) { const p = this.p, dx = p.x - this.x, dz = p.z - this.z, L = Math.max(this.L, .1), s = Math.sin(this.h), c = Math.cos(this.h); o.sx = (dx * c - dz * s) / L; o.sf = (-dx * s - dz * c) / L; o.w = Math.asin(Math.min(1, Math.hypot(dx, dz) / L)); return o; }
  anhaken(l) {
    const d = Math.hypot(l.x - this.x, l.y - this.ay, l.z - this.z); this.lose = this.lose.filter((q) => q !== l); this.last = l; l.ruht = false; l.fallV = 0;
    this.L = Math.max(d, .5); this.Lz = l.L; l.off = wrap(l.yaw - this.h);
  }
  loesen() {
    const l = this.last; if (!l) return null; this.last = null; this.lose.push(l); const k = this.haken; Object.assign(k, { x: l.x, y: l.y, z: l.z, vx: l.vx * .5, vy: 1, vz: l.vz * .5 }); this.Lz = 10; return l;
  }
  step(dt, e) {
    this.t += dt; const n = Math.max(1, Math.ceil(dt * 120 - 1e-6)), h = dt / n; for (let i = 0; i < n; i++) this.#heli(h, e), this.#last(h, this.p, true), this.lose.length && this.lose.forEach((l) => l.ruht || this.#last(h, l, false));
    this.#waende(this.p, dt); for (const l of this.lose) if (!l.ruht) this.#waende(l, dt); this.#rumpf(dt);
    const a = Math.max(-.42, Math.min(.42, (-this.ax * Math.sin(this.h) - this.az * Math.cos(this.h)) / 16 + this.vf * .007)), b = cl((this.ax * Math.cos(this.h) - this.az * Math.sin(this.h)) / 15, -.5, .5), k = Math.min(1, dt * 5); this.pitch += (-a - this.pitch) * k; this.roll += (-b - this.roll) * k;
  }
  #heli(h, e) {
    const frei = Math.abs(e.x) + Math.abs(e.y) < .1; this.ruhe += ((frei ? 1 : 0) - this.ruhe) * Math.min(1, h * (frei ? 1.6 : 8)); // Finger weg: der Stabilisator nimmt langsam Schwung heraus, Gegenlenken geht schneller
    const m = this.last && !this.last.boden ? this.last.m : 0, k = Math.min(1, h * (m ? 4.2 : 6)); this.ix += (e.x - this.ix) * k; this.iy += (e.y - this.iy) * k; this.iu += (e.up - this.iu) * Math.min(1, h * 7);
    const s = Math.sin(this.h), c = Math.cos(this.h), vf = -this.vx * s - this.vz * c, vr = this.vx * c - this.vz * s, fahrt = st(vf, 7, 17), wende = Math.max(fahrt, .75 * (e.weit ?? 0) * cl(1 + vf / 4, 0, 1)), A = 9.5 - 7.1 * m, Q = A + 3 * fahrt, vm = 36 - 9 * m; this.vf = vf; this.vr = vr;
    let tf = this.iy > 0 ? this.iy * vm : this.iy * 11, tr = this.ix * 10 * (1 - .8 * wende);
    if (this.hilf && this.last && this.ruhe > .2) { const dx = this.hilf.x - this.x, dz = this.hilf.z - this.z, d = Math.hypot(dx, dz); if (d < 6 && d > .05) { const t = Math.min(.9, d * .5) * this.ruhe / d; tf += (-dx * s - dz * c) * t; tr += (dx * c - dz * s) * t; } } // Finger weg über der Marke: der Einweiser winkt langsam in die Mitte
    const a1 = cl((tf - vf) * 1.3, -A, A), a2 = cl((tr - vr) * 1.7, -Q, Q), q = Math.min(1, Q / (Math.hypot(a1, a2) || 1)), af = a1 * q, ar = a2 * q; // Schub zusammen begrenzt
    const ty = -e.yaw * (1.15 - .5 * fahrt) - this.ix * wende * Math.min(.85, (3 + A) / Math.max(6, vf)); this.yr += (ty - this.yr) * Math.min(1, h * 4.5); this.h = wrap(this.h + this.yr * h);
    this.ax = -af * s + ar * c + this.wind.bx * .22; this.az = -af * c - ar * s + this.wind.bz * .22; this.vx += this.ax * h; this.vz += this.az * h;
    let tv = this.iu > 0 ? this.iu * (10 - 2.5 * m) : this.iu * 7.5; const q0 = this.last; // Bodennähe bremst das Sinken, am Boden hebt die Last langsam an
    if (q0) { if (q0.boden) tv = Math.min(tv, 3.2); tv = Math.max(tv, -(1.35 + .55 * Math.max(0, q0.y - q0.H - (q0.unter ?? 0)))); }
    this.vy += cl((tv - this.vy) * 3.5, m ? -5.5 : -10, m ? 7 : 12) * h;
    this.x += this.vx * h; this.y += this.vy * h; this.z += this.vz * h;
    if (this.L !== this.Lz) { const d = 2.6 * h; this.L += cl(this.Lz - this.L, -d, d); }
  }
  #last(h, p, seil) {
    const D = p.daempf ?? .16 + (seil ? .34 * this.ruhe : 0), rx = p.vx - this.wind.x, rz = p.vz - this.wind.z, v = Math.hypot(rx, p.vy, rz), f = p.sail * v; p.luft = v;
    p.vx += (-rx * f - (p.vx - (seil ? this.vx : 0)) * D) * h; p.vz += (-rz * f - (p.vz - (seil ? this.vz : 0)) * D) * h; p.vy += (-G - p.vy * f) * h;
    p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h;
    let ux = 0, uy = 1, uz = 0; p.straff = false;
    if (seil) {
      const dx = p.x - this.x, dy = p.y - this.ay, dz = p.z - this.z, d = Math.hypot(dx, dy, dz) || 1e-3;
      if (d > this.L) {
        const nx = dx / d, ny = dy / d, nz = dz / d, w = p.boden ? .0 : .07 * p.m, o = d - this.L, q = (p.vx - this.vx) * nx + (p.vy - this.vy) * ny + (p.vz - this.vz) * nz; p.straff = true;
        p.x -= nx * o * (1 - w); p.y -= ny * o; p.z -= nz * o * (1 - w); this.x += nx * o * w; this.z += nz * o * w;
        if (q > 0) { if (q > 3 && !p.haken) this.ev('straff', { last: p, v: q }); p.vx -= nx * q * (1 - w); p.vy -= ny * q; p.vz -= nz * q * (1 - w); this.vx += nx * q * w; this.vz += nz * q * w; }
        ux = -nx; uy = -ny; uz = -nz;
      } else if (!p.boden) { ux = -dx / d; uy = Math.max(.4, -dy / d); uz = -dz / d; }
    }
    // Boden, Dächer, Podeste; Wasser trägt (alles schwimmt, irgendwie)
    const b = p.y - p.H, wl = p.haken ? null : this.w.waterLevel(p.x, p.z), g0 = this.w.ground(p.x, p.z, b, .7), nass = wl != null && wl - .5 > g0.y, g = nass ? wl - .5 : g0.y; p.unter = g; p.auf = nass ? 'wasser' : g0.collider?.data?.podest ?? g0.kind; const war = p.boden; p.boden = false;
    if (b <= g) {
      const v0 = -p.vy; if (!war || v0 > 1.4) this.ev(nass ? 'platsch' : 'boden', { last: p, v: v0 }); p.y = g + p.H; if (p.vy < 0) p.vy = v0 > 3 && !p.haken ? v0 * .12 : 0; const r = Math.exp(-(p.haken ? 5 : 11) * h); p.vx *= r; p.vz *= r; p.boden = true; ux *= .15; uz *= .15; uy = 1;
    } else if (war && b - g < .05) p.boden = true;
    if (!seil) p.ruhe = p.boden && Math.hypot(p.vx, p.vz) < .15 ? (p.ruhe ?? 0) + h : 0;
    const k = Math.min(1, h * (p.boden ? 9 : 6)); p.ux += (ux - p.ux) * k; p.uy += (uy - p.uy) * k; p.uz += (uz - p.uz) * k;
    // Drehung: Seil und Traggeschirr ziehen die Last träge in Flugrichtung
    if (p.boden) p.yr *= Math.exp(-12 * h); else { const tz = seil && !p.haken ? wrap(this.h + p.off - p.yaw) * (p.dreh ?? 1.6) : 0; p.yr += (tz - p.yr * (p.brems ?? 1.3) + (this.wind.bx * .6 - this.wind.bz * .5) * p.sail * 6) * h; } p.yaw = wrap(p.yaw + p.yr * h);
  }
  #waende(p, dt) {
    if (p.haken) return; const b = p.y - p.H, q = this.w.collideCircle(p.x, p.z, p.r, b, p.body, .7); if (!q.hit) return;
    const vn = p.vx * q.nx + p.vz * q.nz, px = q.x - p.x, pz = q.z - p.z, l = Math.hypot(px, pz); if (l > 3) { p.x += px / l * 3 * Math.min(1, dt * 20); p.z += pz / l * 3 * Math.min(1, dt * 20); } else { p.x = q.x; p.z = q.z; }
    if (vn < 0) { if (vn < -.8) this.ev('wand', { last: p, v: -vn, nx: q.nx, nz: q.nz }); p.vx -= 1.4 * vn * q.nx; p.vz -= 1.4 * vn * q.nz; }
  }
  #rumpf(dt) {
    const g = this.w.ground(this.x, this.z, this.y - 2.1, 1.5).y, wl = this.w.waterLevel(this.x, this.z) ?? -99, u = Math.max(g, wl) + 2.1; if (this.y < u) { if (this.vy < -4) this.ev('beule', { v: -this.vy, nx: 0, nz: 0 }); this.y = u; this.vy = Math.max(0, this.vy); this.unten = true; } else this.unten = this.y < u + .15;
    const o = this.w.height(this.x, this.z) + 130; if (this.y > o) { this.y = o; this.vy = Math.min(0, this.vy); }
    const q = this.w.collideCircle(this.x, this.z, 4.2, this.y - 1.8, 4.2, .6); if (q.hit) { const vn = this.vx * q.nx + this.vz * q.nz, px = cl(q.x - this.x, -1, 1), pz = cl(q.z - this.z, -1, 1); this.x += px; this.z += pz; if (vn < 0) { if (vn < -1.5) this.ev('beule', { v: -vn, nx: q.nx, nz: q.nz }); this.vx -= 1.5 * vn * q.nx; this.vz -= 1.5 * vn * q.nz; } }
  }
  /** Wo landet die Last, wenn man jetzt löst? Füllt pts (Flugbahn, [x,y,z]*n) und gibt {x, y, z, t, v} zurück */
  bahn(p, pts, n) {
    let x = p.x, y = p.y - p.H, z = p.z, vx = p.vx, vy = p.vy, vz = p.vz, t = 0, k = 0; const y0 = p.unter ?? this.w.height(x, z), T = Math.max(.05, (vy + Math.sqrt(Math.max(0, vy * vy + 2 * G * Math.max(0, y - y0)))) / G), h = T / (n - 1);
    for (; k < n; k++) { pts[k * 3] = x; pts[k * 3 + 1] = y; pts[k * 3 + 2] = z; x += vx * h; z += vz * h; y += vy * h - G * h * h / 2; vy -= G * h; vx *= 1 - .16 * h; vz *= 1 - .16 * h; t += h; }
    return { x: pts[n * 3 - 3], z: pts[n * 3 - 1], y: y0, t: T, v: -vy };
  }
}

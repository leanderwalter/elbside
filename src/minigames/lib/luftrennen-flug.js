// Luftrennen: Flugmodell (Arcade), Zusammenstöße, Tore, Gegner. Ohne three.js und ohne Bild, damit es auch in node läuft.
import { pip } from '../../world/world.js';
import { beiS, naechste, dreh } from './luftrennen-kurs.js';
export const klemm = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, naeher = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), stufe = (a, b, x) => { x = klemm((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const V = { grund: 152, lach: 60, boden: 24, sog: 16, brems: -58, start: 44, abheben: 62 };

/** Wind in m/s an Zeit t; Böen an festen Stellen der Strecke, damit Rekorde vergleichbar bleiben. out {x,z,boe,seite} */
export const BOEN = [[4250, 4620, 1], [5650, 6050, -1], [7000, 7350, 1], [9000, 9400, -1], [11200, 11480, 1], [13900, 14250, -1]];
export function wind(B, s, t, out) {
  const a = .35 + .25 * Math.sin(t * .11), f = 6.5 + 2 * Math.sin(t * .37 + 1); out.x = Math.cos(a) * f; out.z = -Math.sin(a) * f; out.boe = 0; out.seite = 0;
  for (const [u, v, q] of BOEN) if (s > u && s < v) { const k = Math.sin((s - u) / (v - u) * Math.PI) ** .7; beiS(B, s, T); out.boe = k; out.seite = q; out.x += Math.cos(T.h) * q * 24 * k; out.z -= Math.sin(T.h) * q * 24 * k; }
  return out;
}
const T = { x: 0, y: 0, z: 0, h: 0, k: 0 }, HIT = { art: '', nx: 0, ny: 0, nz: 0, tief: 0, c: null };

/** Boden unter dem Flugzeug (Gelände oder Wasser), Brückendecks zählen nicht */
export function grund(w, x, z) { const g = w.height(x, z), l = w.waterLevel(x, z); return l != null && l > g ? l : g; }
/** Körper an der Stelle? Ausdehnung hängt von der Querlage ab: im Messerflug schmal und hoch. Schreibt in HIT. */
export function stoss(w, x, y, z, b, frei) {
  const c = Math.abs(Math.cos(b)), s = Math.abs(Math.sin(b)), r = 1.2 + 2.3 * c, hy = 1 + 2.5 * s; HIT.knapp = 99;
  for (const k of w.near(x, z, 9)) {
    if (k.ghost || k.kind === 'platform' || frei?.(k, x, y, z)) continue;
    let o, u = k.y0; if (k.kind === 'bridge') { o = k.top ? k.top(x, z) : k.y1; if (o == null) continue; u = Math.max(u, o - 3); } else o = k.top ? k.top(x, z) ?? k.y1 : k.y1;
    if (y - hy > o || y + hy < u) continue; let px, pz, d, in_ = false;
    if (k.type === 'circle') { px = x - k.x; pz = z - k.z; const l = Math.hypot(px, pz) || .01; d = l - k.r; px /= l; pz /= l; } else { in_ = pip(k.pts, x, z); d = 1e9; const p = k.pts; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], l = ex * ex + ez * ez || 1, t = klemm(((x - p[j]) * ex + (z - p[j + 1]) * ez) / l, 0, 1), X = x - p[j] - ex * t, Z = z - p[j + 1] - ez * t, q = Math.hypot(X, Z); if (q < d) { d = q; px = X / (q || 1); pz = Z / (q || 1); } } if (in_) { d = -d; px = -px; pz = -pz; } }
    if (d < r) { HIT.c = k; HIT.tief = r - d; HIT.art = 'wand'; HIT.nx = px; HIT.ny = 0; HIT.nz = pz; if (y - hy * .4 > o - 1.6) { HIT.art = 'dach'; HIT.nx = HIT.nz = 0; HIT.ny = 1; HIT.tief = o - y + hy; } return HIT; }
    HIT.knapp = Math.min(HIT.knapp, d - r);
  }
  return null;
}

export class Flieger {
  constructor(w, B) { this.w = w; this.B = B; this.W = { x: 0, z: 0, boe: 0, seite: 0 }; this.reset(0); }
  reset(s, v = 0) { beiS(this.B, s, T); Object.assign(this, { x: T.x, y: T.y, z: T.z, h: T.h, p: 0, b: 0, v, s, messer: 0, seite: 1, sink: 0, gas: .35, lach: false, lachT: 0, omega: 0, pr: 0, boden: s < 1, sturz: 0, schutz: 0, agl: 5, vy: 0, vx: 0, vz: 0, sogT: 0, ix: 0, iy: 0, knapp: 99, g: 1 }); if (this.boden) this.y = grund(this.w, this.x, this.z) + 1.55; }
  /** nach Absturz: zurück auf die Ideallinie bei s */
  zurueck(s) { const g = this.gas; this.reset(Math.max(1, s), 118); this.gas = Math.max(g, .25); this.schutz = 2.2; }
  /** st: {x: -1..1 rechts +, y: -1..1 ziehen +, messer: -1|0|1, lach, brems}, u: {t, tor, sog, frei}. Gibt Ereignis oder null zurück: {art:'wand'|'dach'|'boden'|'wasser', hart} */
  update(dt, st, u) {
    if (this.schutz > 0) this.schutz -= dt; if (this.sturz > 0) return this.#trudeln(dt);
    let ev = null; const n = Math.max(1, Math.ceil(dt * this.v / 1.6)); this.#lage(dt, st, u); for (let i = 0; i < n && !ev; i++) ev = this.#schritt(dt / n, u); return ev;
  }
  #lage(dt, st, u) {
    this.ix = naeher(this.ix, st.x, 14, dt); this.iy = naeher(this.iy, st.y, 12, dt); const { ix, iy } = this;
    if (this.boden) { this.v += V.start * dt; this.b = naeher(this.b, 0, 6, dt); this.h -= ix * .35 * dt; if (this.v > V.abheben * (iy > .3 ? .85 : 1.05)) { this.boden = false; this.ab = 1; } this.omega = 0; this.p = naeher(this.p, stufe(30, 60, this.v) * .05, 6, dt); return; }
    const m = st.messer; if (m) this.seite = m; this.messer = naeher(this.messer, m ? 1 : 0, m ? 9 : 7, dt); const K = this.messer;
    const zb = lerp(ix * 1.08, this.seite * Math.PI / 2, m ? 1 : 0); this.b = naeher(this.b, zb, m ? 9.5 : 6.2, dt);
    const sv = (150 / Math.max(90, this.v)) ** .55, nurm = Math.sin(klemm(this.b, -1.2, 1.2)) / Math.sin(1.08) * 1.0 * sv, steil = Math.max(0, ix * this.seite) * this.seite * 1.75 * sv + Math.min(0, ix * this.seite) * this.seite * .22;
    this.omega = lerp(nurm, steil, K); this.h -= this.omega * dt;
    const p0 = this.p, pz = (iy > 0 ? .42 : .34) * iy * (1 - .4 * K); this.p = naeher(this.p, pz, Math.abs(st.y) > .1 ? 3.4 : 3, dt); this.pr = (this.p - p0) / dt; // Eingabe = Steigwinkel, losgelassen fliegt er waagerecht
    this.sink = m ? this.sink + (5 + this.sink * .6) * dt : naeher(this.sink, 0, 6, dt); this.g = naeher(this.g, 1 + Math.abs(this.omega) * 3.2 + this.pr * 2, 6, dt);
    // sanfter Zug zum nächsten Tor, damit man nicht an Zentimetern scheitert
    const t = u.tor; if (t) { const dx = t.x - this.x, dz = t.z - this.z, l = Math.hypot(dx, dz); if (l < 330 && l > 14) { const e = dreh(Math.atan2(-dx, -dz) - this.h), eh = Math.atan2(t.y - this.y, l) - this.p, zug = stufe(330, 90, l), g1 = Math.atan2(t.b * .95, l), g2 = Math.atan2(t.hoch * .8, l); if (Math.abs(e) < g1 * 1.5 + .03) this.h += klemm(e * 3, -.24, .24) * zug * dt * (t.art === 'r' ? 1.5 : .8); if (Math.abs(eh) < g2 * 1.5) this.y += klemm(eh * l * .8, -7, 7) * zug * dt * (t.art === 'r' ? 1.4 : .5); } }
    // Tempo
    if (st.lach && this.gas > (this.lach ? 0 : .06)) { this.lach = true; this.gas = Math.max(0, this.gas - .27 * dt); this.lachT += dt; if (this.gas <= 0) this.lach = false; } else { this.lach = false; this.lachT = 0; }
    this.tiefK = 1 - stufe(5, 19, this.agl); if (this.agl < 9) this.gas = Math.min(1, this.gas + .05 * dt); this.sogT = naeher(this.sogT, u.sog ? 1 : 0, 2.5, dt);
    const ziel = V.grund + (this.lach ? V.lach : 0) + V.boden * this.tiefK + V.sog * this.sogT + (st.brems ? V.brems : 0) - 13 * Math.abs(Math.sin(this.b)) * (1 - K) - 6 * K - 62 * K * Math.max(0, ix * this.seite) - 70 * Math.sin(this.p);
    this.v = naeher(this.v, ziel, ziel > this.v ? this.lach ? 1.7 : .62 : st.brems ? 1.5 : .8, dt);
  }
  #schritt(dt, u) {
    const c = Math.cos(this.p), W = u.wind ?? this.W, k = this.boden ? 0 : .8, gr = grund(this.w, this.x, this.z); this.agl = this.y - gr;
    this.vx = -Math.sin(this.h) * c * this.v + W.x * k; this.vz = -Math.cos(this.h) * c * this.v + W.z * k; this.vy = Math.sin(this.p) * this.v - this.sink;
    if (this.boden) { this.x += this.vx * dt; this.z += this.vz * dt; this.y = grund(this.w, this.x, this.z) + 1.55; return null; }
    if (this.ab > 0) { this.ab -= dt; this.vy += 11 * Math.min(1, this.ab * 2); }
    { const vor = this.y - Math.max(gr, grund(this.w, this.x + this.vx * .22, this.z + this.vz * .22), grund(this.w, this.x + this.vx * .4, this.z + this.vz * .4)) - 1.7 - 1.7 * Math.abs(Math.sin(this.b)); if (vor < 32) this.vy = Math.max(this.vy, vor < 0 ? -vor * 5 : -.4 - vor * 1.5); } // Luftpolster: folgt dem Gelände, sinkt nie ungebremst
    if (this.y > 150) { this.vy = Math.min(this.vy, (165 - this.y) * 1.2); this.hoch = true; } else this.hoch = false;
    this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; const g2 = grund(this.w, this.x, this.z), un = 1.35 + 2.1 * Math.abs(Math.sin(this.b));
    if (this.y - un < g2) { const nass = this.w.waterLevel(this.x, this.z) != null, steig = (g2 - gr) / Math.max(.05, Math.hypot(this.vx, this.vz) * dt), hart = this.p < -.24 || this.vy < -46 || Math.abs(this.b) > 1.25 && !nass && this.vy < -14 || steig > .7 && !nass; this.y = g2 + un; this.agl = un; this.p = Math.max(this.p, .05); this.sink = 0; if (hart && this.schutz <= 0) this.sturz = 1.5; this.v *= hart ? 1 : 1 - 1.3 * dt; return { art: nass ? 'wasser' : 'boden', hart }; }
    const h = stoss(this.w, this.x, this.y, this.z, this.b, u.frei); this.knapp = HIT.knapp;
    if (h) { if (this.schutz > 0) return null; if (h.art === 'dach') { this.y += h.tief + .05; const hart = this.p < -.3; this.p = Math.max(this.p, .06); this.v *= .97; if (hart) this.sturz = 1.5; return { art: 'dach', hart, c: h.c }; }
      const auf = -(this.vx * h.nx + this.vz * h.nz) / this.v, hart = auf > .42; this.x += h.nx * (h.tief + .1); this.z += h.nz * (h.tief + .1); if (hart) { this.sturz = 1.5; this.nx = h.nx; this.nz = h.nz; } else { const tx = h.nz, tz = -h.nx, sg = Math.sign(this.vx * tx + this.vz * tz) || 1; this.h += klemm(dreh(Math.atan2(-tx * sg - h.nx * .16, -tz * sg - h.nz * .16) - this.h), -.35, .35); this.v *= .86; } return { art: 'wand', hart, nx: h.nx, nz: h.nz, c: h.c }; }
    return null;
  }
  #trudeln(dt) { this.sturz -= dt; this.v = naeher(this.v, 22, 3, dt); this.b += 9 * dt; this.p = naeher(this.p, .5, 2, dt); const g = grund(this.w, this.x, this.z) + 1; this.y = Math.max(g, this.y + (this.sturz > 1 ? 14 : -16) * dt); if (this.nx != null) { this.x += this.nx * 14 * dt; this.z += this.nz * 14 * dt; } if (this.sturz <= 0) { this.nx = null; return { art: 'zurueck' }; } return null; }
}

/** Durchflug prüfen: alt/neu {x,y,z}. -> null (noch davor) | {drin, u (quer, -1..1), w (hoch, -1..1), q} */
export function durchflug(t, ax, ay, az, x, y, z) {
  const s = Math.sin(t.h), c = Math.cos(t.h), a = -(ax - t.x) * s - (az - t.z) * c, b = -(x - t.x) * s - (z - t.z) * c; if (!(a < 0 && b >= 0)) return null; const f = a / (a - b), X = lerp(ax, x, f), Y = lerp(ay, y, f), Z = lerp(az, z, f), u = ((X - t.x) * c - (Z - t.z) * s) / (t.b / 2), w = (Y - t.y) / (t.hoch / 2); if (Math.abs(u) > 12) return null; return { drin: Math.abs(u) < 1 && w > -1.4 && w < 1, u, w, q: Math.hypot(u, w * (t.art === 'z' ? .1 : 1)) };
}

/** Gegner: folgt der Ideallinie mit eigenem Tempo und eigener Handschrift */
export class Gegner {
  constructor(B, o) { this.B = B; Object.assign(this, { name: '', soll: 1, tief: 0, q0: 0, ziel: 100, start: 0 }, o); this.reset(); }
  reset() { this.s = 0; this.v = 0; this.q = this.q0; this.t = 0; this.fertig = null; this.b = 0; this.p = 0; this.m = 0; this.patzer = 0; this.o = { x: 0, y: 0, z: 0, h: 0, k: 0 }; this.#setze(0); }
  update(dt, t, sp, w) {
    this.t = t; const B = this.B; beiS(B, Math.min(B.L - 1, this.s + this.v * .5), T); const kr = Math.abs(T.k), ab = sp - this.s;
    let v = V.grund + 16 + 26 * (1 - stufe(8, 22, T.y - 1)) - 44 * stufe(.0025, .011, kr) + 26 * Math.max(0, Math.sin(this.s * .0021 + this.q0)); v *= this.soll * (this.fertig ? 1 : 1 + this.band(ab)); if (this.patzer > 0) { this.patzer -= dt; v *= this.aus ? .45 : .72; } else this.aus = false;
    this.v = this.v < 90 && this.s < 420 ? this.v + V.start * (this.antritt ?? .95) * dt : naeher(this.v, v, .9, dt); this.s = Math.min(B.L - 2, this.s + this.v * dt); this.#setze(dt, w);
  }
  /** Gummiband: vorn warten sie auf Langsame (sonst fliegt man allein), auf den letzten vier Kilometern rücken alle zusammen, damit das Ziel ein Rennen ist. ab = Vorsprung des Spielers in m */
  band(ab) { const e = stufe(10800, 12800, this.s); return ab < 0 ? klemm(ab / lerp(800, 520, e), -.34, 0) : klemm(ab / lerp(1400, 1700, e), 0, lerp(.1, .05, e)) - .035 * e; }
  #setze(dt, w) {
    const B = this.B, s = this.s; let rot = 0, nah = 1e9; for (const t of B.tore) { const d = t.s - s; if (t.art === 'r' && d > -this.v * .12 && d < this.v * .5) rot = 1; nah = Math.min(nah, Math.abs(d)); }
    const eng = stufe(260, 60, nah), auf = stufe(0, 300, s), qz = s < 5 ? this.q0 : lerp(this.q0 * (1 - .4 * auf) + Math.sin(s * .004 + this.q0) * 7 * auf, this.q0 * .12, eng * auf); this.q = dt ? naeher(this.q, qz, 1.6, dt) : qz; const o = beiS(B, s, this.o, this.q); this.m = dt ? naeher(this.m, rot, 8, dt) : 0;
    const kurve = klemm(-o.k * this.v * this.v / 95, -1.25, 1.25), zb = lerp(kurve, (this.q0 > 0 ? 1 : -1) * Math.PI / 2, this.m); this.b = dt ? naeher(this.b, zb, 7, dt) : 0; beiS(B, Math.min(B.L - 1, s + 12), T); this.p = Math.atan2(T.y - o.y, 12); o.y += Math.sin(this.t * 1.7 + this.q0) * .9 * auf + Math.abs(this.q0) * .07 * auf; if (w && s < 160) { const g = grund(w, o.x, o.z) + 1.55; o.y = s < 70 ? g : Math.max(g, lerp(g, o.y, stufe(70, 160, s))); if (s < 70) this.p = 0; }
    this.x = o.x; this.y = o.y; this.z = o.z; this.h = o.h;
  }
}

/** Probeflieger für Tests und Vorführung. k: Können 0..1 */
export function lotse(f, B, u, k = 1, z = { n: 0, x: 0 }) {
  const st = { x: 0, y: 0, messer: 0, lach: false, brems: false }; if (f.sturz > 0) return st; if (f.boden) return st;
  const n = naechste(B, f.x, f.z, f.s, 80, 20); f.s = n.s; z.n -= u.dt; if (z.n <= 0) { z.n = .5; z.x = (Math.random() - .5) * (1 - k) * .5; z.y = (Math.random() - .5) * (1 - k) * .3; }
  beiS(B, Math.min(B.L - 1, f.s + f.v * .62), T); const t = u.tor; let X = T.x, Y = T.y, Z = T.z; if (t && t.s - f.s > 10 && t.s - f.s < f.v * .8) { X = t.x; Y = t.y; Z = t.z; }
  const l = Math.hypot(X - f.x, Z - f.z), e = dreh(Math.atan2(f.x - X, f.z - Z) - f.h) + z.x + f.omega * (z.vor ?? 0), eh = Math.atan2(Y - f.y, l) - f.p * (z.vor ? .55 : .2) + (z.y ?? 0); st.x = klemm(-e * 3.4, -1, 1); st.y = klemm(eh * 5, -1, 1); beiS(B, Math.min(B.L - 1, f.s + f.v * .45), T); const eng = Math.abs(T.k) > .0062;
  if (t?.art === 'r' && t.s - f.s < f.v * .42 && t.s - f.s > -8) { st.messer = z.sd ||= st.x < -.1 ? -1 : 1; st.x = klemm(st.x, -.6, .6); } else if (eng && Math.abs(e) > .3 && k > .5) { st.messer = -Math.sign(e); st.x = -Math.sign(e); }
  if (!st.messer) z.sd = 0; st.lach = !eng && Math.abs(e) < .25 && f.gas > (f.lach ? .02 : 1.05 - .75 * k); if (f.agl < 4 && f.vy < 4) st.y = Math.max(st.y, .3); return st;
}
/** Mensch am Steuer (Prüfung): Tasten nur an/aus, verspätet, ungenau. k: Können 0..1 */
export function mensch(f, B, u, k, z) {
  z.q ??= []; z.vor = .1 + .22 * k; const st = lotse(f, B, u, .35 + .5 * k, z), t = u.t, sw = .3 + .15 * (1 - k); st.x = Math.abs(st.x) > sw ? Math.sign(st.x) : 0; st.y = Math.abs(st.y) > sw ? Math.sign(st.y) : 0; if (st.messer && k < .5 && ((u.tor?.i ?? 0) * 7 % 10) / 10 > .3 + k) st.messer = 0; if (k < .7 && f.gas < .5 && !f.lach) st.lach = false; z.q.push([t + .24 - .1 * k, st]); while (z.q.length > 1 && z.q[1][0] <= t) z.q.shift(); return z.q[0][0] <= t ? z.q[0][1] : { x: 0, y: 0, messer: 0, lach: false, brems: false };
}

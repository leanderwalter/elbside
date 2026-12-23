// Bewegung: Haltung (gedämpfte Zielwerte), Gangarten mit Beinen, die am Boden bleiben (Zwei-Knochen-IK), Flügelschlag; dazu Material (Skinning aus einer Textur) und Sammelzeichner je Art.
import * as THREE from 'three';
import { art as holArt, fell } from './animals-arten.js';
import { rgb, stufen } from './animals-bau.js';

export const BREITE = 50, ZAHLEN = BREITE * 4; // 16 Knochen x 3 Texel + 2 Texel Fellfarbe
const { sin, cos, PI, abs, min, max, hypot, atan2, acos, exp, floor, random } = Math, TAU = PI * 2, klemm = (v, a, b) => v < a ? a : v > b ? b : v, glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const M = new Float64Array(16 * 12), Q = new Float64Array(9);
/** Weltmatrix eines Knochens i: Eltern e, Drehpunkt p, Bindepunkt des Elternteils q, Drehung y-x-z, Versatz, Maßstab */
function setz(i, e, p, q, rx, ry, rz, tx, ty, tz, sx, sy, sz) {
  const a = cos(ry), b = sin(ry), c = cos(rx), d = sin(rx), g = cos(rz), h = sin(rz), o = i * 12;
  Q[0] = (a * g + b * d * h) * sx; Q[1] = (b * d * g - a * h) * sy; Q[2] = b * c * sz; Q[3] = c * h * sx; Q[4] = c * g * sy; Q[5] = -d * sz; Q[6] = (a * d * h - b * g) * sx; Q[7] = (b * h + a * d * g) * sy; Q[8] = a * c * sz;
  if (e < 0) { M[o] = Q[0]; M[o + 1] = Q[1]; M[o + 2] = Q[2]; M[o + 3] = p[1] + tx; M[o + 4] = Q[3]; M[o + 5] = Q[4]; M[o + 6] = Q[5]; M[o + 7] = p[2] + ty; M[o + 8] = Q[6]; M[o + 9] = Q[7]; M[o + 10] = Q[8]; M[o + 11] = p[3] + tz; return; }
  const E = e * 12, x = p[1] - q[1] + tx, y = p[2] - q[2] + ty, z = p[3] - q[3] + tz;
  for (let r = 0; r < 3; r++) { const u = M[E + r * 4], v = M[E + r * 4 + 1], w = M[E + r * 4 + 2]; M[o + r * 4] = u * Q[0] + v * Q[3] + w * Q[6]; M[o + r * 4 + 1] = u * Q[1] + v * Q[4] + w * Q[7]; M[o + r * 4 + 2] = u * Q[2] + v * Q[5] + w * Q[8]; M[o + r * 4 + 3] = u * x + v * y + w * z + M[E + r * 4 + 3]; }
}
const KEYS = ['y', 'z', 'p', 'r', 'w', 'cp', 'cw', 'n1', 'n2', 'nw', 'h', 'hw', 'hr', 'hz', 'j', 's1', 's2', 'sw', 'ol', 'or', 'fo', 'fl', 'fa', 'fb', 'lu', 'l0', 'l1', 'l2', 'l3', 'm0', 'm1', 'm2', 'm3', 'av', 'ah', 'atm'];
const leer = () => { const o = {}; for (const k of KEYS) o[k] = 0; o.fo = 1; return o; }, TEMPO = { h: 15, hw: 16, hr: 12, n1: 11, n2: 11, nw: 13, j: 30, fo: 9, fl: 7, fa: 9, fb: 8, sw: 12, ol: 14, or: 14, y: 11, p: 9, lu: 7 };
// ausgerollte Schleifen über alle Haltungswerte (rund 5-mal schneller als über Namen)
const RATEN = [...new Set(KEYS.map((k) => TEMPO[k] ?? 9))], NULLEN = new Function('T', KEYS.map((k) => `T.${k}=${k === 'fo' ? 1 : 0};`).join('')), DAEMPF = new Function('P', 'T', 'dt', RATEN.map((r, i) => `const e${i}=1-Math.exp(-${r}*dt);`).join('') + KEYS.map((k) => `P.${k}+=(T.${k}-P.${k})*e${RATEN.indexOf(TEMPO[k] ?? 9)};`).join('')), DAEMPF1 = new Function('P', 'T', 'e', KEYS.map((k) => `P.${k}+=(T.${k}-P.${k})*e;`).join(''));
const LZ = new Float64Array(4), LY = new Float64Array(4), PAAR = [0, .5], EINS = [0, 0], GAL = [.5, .62, 0, .12], GALB = [.5, .56, 0, .06], TRAB = [0, .5, .5, 0], GEH = [.25, .75, 0, .5];

/** Winkel für „Schnabel/Maul an den Boden": kleinste Quadrate, einmal je Art */
function loese(a, zy, zz, w) {
  const k = a.knochen, s = [0, a.spitze[0], a.spitze[1]], vogel = a.typ === 'vogel', kette = vogel ? [0, 1, 2, 3] : [1, 2, 3], x = kette.map(() => 0);
  const f = () => { let n = 0; x.forEach((v, i) => { n += w[i] * v * v; }); const r = vogel ? x : [0, ...x]; let W = 0, y = k[0][2], z = k[0][3]; for (let i = 0; i < 4; i++) { W += r[i]; const b = i < 3 ? k[i + 1] : [0, 0, s[1], s[2]], dy = b[2] - k[i][2], dz = b[3] - k[i][3]; y += dy * cos(W) - dz * sin(W); z += dy * sin(W) + dz * cos(W); } const L = abs(a.spitze[1]) + a.spitze[0]; return n * .02 + ((y - zy) ** 2 + ((z - zz) * .3) ** 2) / L / L * 60 + (W + (vogel ? 1.15 : 1.0)) ** 2 * .03; };
  let best = f(); for (let st = .4; st > .002; st *= .72) for (let it = 0; it < 12; it++) { let besser = false; for (let i = 0; i < x.length; i++) for (const d of [st, -st]) { x[i] += d; const v = f(); if (v < best) { best = v; besser = true; } else x[i] -= d; } if (!besser) break; }
  return vogel ? { p: x[0], n1: x[1], n2: x[2], h: x[3] } : { p: 0, cp: x[0], n1: x[1], h: x[2] };
}
function mass(a) {
  if (a.fertig) return a; a.fertig = true; const m = a.mass, k = a.knochen; for (const b of a.bein) { b.l1 = hypot(b.k[0] - b.h[0], b.k[1] - b.h[1]); b.l2 = hypot(b.f[0] - b.k[0], b.f[1] - b.k[1]); b.t1 = atan2(b.k[1] - b.h[1], b.h[0] - b.k[0]); b.t2 = atan2(b.f[1] - b.k[1], b.k[0] - b.f[0]); }
  m.bein = a.bein[0]?.h[0] ?? .1; m.schritt ??= m.bein * 1.35; if (a.spitze) { a.unten = loese(a, m.bein * .02, a.spitze[1] * (a.typ === 'vogel' ? 1.02 : .97), a.typ === 'vogel' ? [3.2, .4, .4, .3] : [60, .3, .4]); a.wasser = a.typ === 'vogel' && m.tief ? loese(a, m.tief - .02, a.spitze[1] * 1.05, [2.5, .4, .4, .3]) : a.unten; }
  if (a.bein.length === 4) { const h = a.bein[2], v = a.bein[0], r = a.geo.attributes.position, q = a.geo.attributes.aBone; let tief = 9; for (let i = 0; i < r.count; i++) if (q.getX(i) < 2 && q.getY(i) < 2 && r.getZ(i) > v.h[1] && r.getZ(i) < h.h[1] - .1 * (h.h[1] - v.h[1]) && abs(r.getX(i)) < abs(v.x)) tief = min(tief, r.getY(i)); a.bauch = tief; const D = h.h[1] - v.h[1], ab = max(.004, tief * .9), p = Math.asin(min(.9, ab / D)); a.sitz = { y: -ab, p, vz: (1 - cos(p)) * D, hz: -m.bein * .46 }; }
  return a;
}

/** Ein Tier: Ort, Tempo, Haltung. Zeichnet nicht selbst (siehe Herde und einzel). */
export class Tier {
  constructor(id, o = {}) {
    this.hocke = 1; this.art = mass(holArt(id)); this.id = id; this.x = 0; this.y = 0; this.zz = 0; this.heading = 0; this.pitch = 0; this.roll = 0; this.s = (o.scale ?? 1) * this.art.mass.g; this.v = 0; this.phase = random(); this.lage = 'boden'; this.anim = 'idle'; this.at = 0; this.dauer = 0; this.danach = 'idle'; this.tempo = 1; this.uhr = random() * 50; this.P = leer(); this.T = leer(); this.blick = null; this.kopf = { w: 0, h: 0, t: 0 }; this.out = new Float32Array(ZAHLEN); this.gang = 0; this.schlag = random() * 6; this.ohr = [0, 0]; this.steig = 0; this.kurve = 0; this.hart = 0; this.landet = false; this.maul = [0, 0, 0];
    this.faerbe(o.fell ?? fell(id, o.farbe ?? random() * 9)); this.schritt(0);
  }
  faerbe([a, b, m, k]) { const A = rgb(a), B = rgb(b); this.out.set([...A, k, ...B, m], 192); }
  /** Anim starten: idle, picken/grasen, putzen, rufen, sitzen, liegen, schlafen, froh, wachsam, angriff, drohen, fluegeln, gruendeln, nagen, schuetteln, scharren, sprung */
  spiel(n, o = {}) { if (this.anim !== n || o.neu) { this.at = 0; this.anim = n; } this.dauer = o.dauer ?? (o.once ? 1.2 : 0); this.danach = o.danach ?? 'idle'; this.tempo = o.speed ?? 1; }
  schritt(dt) {
    const a = this.art, m = a.mass, T = this.T, P = this.P, vogel = a.typ === 'vogel'; this.uhr += dt; this.at += dt * this.tempo; if (this.dauer && this.at > this.dauer) { this.dauer = 0; this.anim = this.danach; this.at = 0; }
    NULLEN(T); const luft = this.lage === 'luft', nass = this.lage === 'wasser', v = this.v / this.s * 1;
    // Kopf: Vögel ruckweise, andere ruhig
    this.hocke += ((this.anim === 'sitzen' ? -1 : 1) - this.hocke) * (dt ? 1 - exp(-11 * dt) : 1); // im Sitzen zeigen die Knie nach vorn
    this.lang = (this.anim === 'liegen' || this.anim === 'schlafen') && (this.id === 'hund' || this.id === 'katze'); const K = this.kopf; if ((K.t -= dt) < 0) { K.t = vogel ? .3 + random() * 1.4 : 1 + random() * 3; K.w = (random() - .5) * (vogel ? 1.9 : 1.1); K.h = (random() - .4) * .35; if (random() < .4) this.ohr[random() < .5 ? 0 : 1] = 1; }
    let kw = K.w, kh = K.h; if (this.blick) { const dx = this.blick.x - this.x, dz = this.blick.z - this.zz, d = hypot(dx, dz) || .01; let w = atan2(-dx, -dz) - this.heading; w = atan2(sin(w), cos(w)); kw = klemm(w, -1.7, 1.7); kh = klemm(atan2((this.blick.y ?? this.y + 1) - this.y - a.knochen[3][2] * this.s, d), -.6, .7); }
    if (this.anim === 'idle' || this.anim === 'wachsam' || this.anim === 'sitzen' || this.anim === 'liegen') { const f = v > .8 ? .4 : 1; T.hw = kw * .55 * f; T.nw = kw * .45 * f; T.h = kh * .6 * f; T.n2 += vogel ? kh * .3 : 0; }
    if (a.typ === 'fisch') this.#fisch(T, v); else (vogel ? VOGEL : VIER)[this.anim]?.(T, this, this.at, a);
    // Fliegen
    if (luft && vogel) { const st = this.steig, gl = m.gleit && st < .6 && !this.landet; T.fo = 0; T.lu = 1; T.fa = this.landet ? 1.05 : gl ? .06 : klemm(.62 + st * .09, .35, 1.05); T.fb = gl ? .12 : .12; T.p += this.landet ? .75 : klemm(st * .06, -.3, .45); const lang = a.bein[0].h[0] > .4 || a.id === 'schwan'; T.n1 += this.landet ? -.4 : lang ? -.95 : -.25; T.n2 += lang ? (a.id === 'schwan' ? -.35 : .1) : 0; T.h += this.landet ? -.4 : a.id === 'schwan' ? 1.2 : lang ? .75 : .1; T.s1 += this.landet ? -.4 : 0; T.r = klemm(this.kurve * .55, -.8, .8); }
    if (nass) { T.lu = .6; T.y += sin(this.uhr * 1.7) * .012; T.r += sin(this.uhr * 1.3) * .03; if (!vogel && a.typ !== 'fisch') { T.p += .12; T.n1 += .1; } }
    // dämpfen
    if (!dt) DAEMPF1(P, T, 1); else if (this.hart) DAEMPF1(P, T, 1 - exp(-this.hart * dt)); else DAEMPF(P, T, dt); this.hart = 0;
    // Gangart
    const L = a.bein.length, z = LZ, y = LY; z[0] = P.l0; z[1] = P.l1; z[2] = P.l2; z[3] = P.l3; y[0] = P.m0; y[1] = P.m1; y[2] = P.m2; y[3] = P.m3; let by = P.y, bp = P.p, br = P.r, bw = P.w, cp = P.cp, n1 = P.n1, h = P.h, hz = P.hz, s2 = P.s2, sw = P.sw; const g0 = this.gang; this.gang += ((luft ? 0 : min(1, v / (m.gang * .45))) - g0) * (1 - exp(-12 * dt));
    if (this.gang > .01 && L) {
      const g = this.gang, gal = L === 4 && v > m.lauf * .55, trab = L === 4 && !gal && v > (m.trab + m.gang) * .5, S = m.huepf && !nass ? m.schritt * 1.6 : m.schritt * klemm(.7 + .5 * v / m.gang, .5, gal ? 2.5 : 1.9), D = m.huepf ? .5 : gal ? .32 : trab ? .46 : .63; this.phase = (this.phase + v * dt / S) % 1; const f = this.phase, hub = m.bein * (gal ? .34 : trab ? .24 : .17) * (vogel ? 1.5 : 1);
      const off = L === 2 ? (m.huepf ? EINS : PAAR) : gal ? (m.bogen ? GALB : GAL) : trab ? TRAB : GEH;
      for (let i = 0; i < L; i++) { const u = (f + off[i]) % 1; if (u < D) z[i] += S * D * (u / D - .5) * g; else { const w = (u - D) / (1 - D), e = w * w * (3 - 2 * w); z[i] += S * D * (.5 - e) * g; y[i] += sin(w * PI) * hub * g; } }
      if (L === 2) { if (m.huepf && !nass) { const u = f % 1, w = u > .5 ? sin((u - .5) * TAU) : 0; by += w * m.bein * .9 * g; bp += (w * .25) * g; } else { by += abs(sin(f * TAU)) * m.bein * .05 * g; br += sin(f * TAU) * (a.bein[0].h[0] > .4 ? .02 : a.mass.tief ? .13 : .05) * g; if (!nass && !m.tief) { const u = f * 2 % 1, q = u < .62 ? u / .62 * 2 - 1 : 1 - (u - .62) / .38 * 2; hz += q * m.bein * (a.bein[0].h[0] > .4 ? .07 : .17) * g; } } }
      else if (gal) { const A = m.bogen ? .16 : .1; bp += sin(f * TAU + .6) * A * g; cp -= sin(f * TAU + .2) * A * 1.1 * g; by += (sin(f * TAU - .8) * .5 + .5) * m.bein * (m.bogen ?? .13) * g; n1 += sin(f * TAU + .2) * A * .8 * g; s2 += .5 * g; }
      else { by += abs(sin(f * TAU)) * m.bein * (trab ? .05 : .018) * g; h += sin(f * TAU * 2) * (trab ? .02 : .05) * g; n1 += sin(f * TAU * 2 + 1) * .03 * g; bw += sin(f * TAU) * .025 * g; sw += sin(f * TAU) * .12 * g; }
    }
    // Atmen
    by += sin(this.uhr * (2.2 / this.s ** .4)) * m.bein * .004;
    const k = a.knochen, atem = 1 + sin(this.uhr * 2.4) * .012 + P.atm;
    setz(0, -1, k[0], null, bp, bw, br, 0, by, P.z, atem, atem, 1);
    if (vogel) {
      setz(1, 0, k[1], k[0], n1, P.nw * .5, 0, 0, 0, hz * .5, 1, 1, 1); setz(2, 1, k[2], k[1], P.n2, P.nw * .5, 0, 0, 0, hz * .5, 1, 1, 1); setz(3, 2, k[3], k[2], h, P.hw, P.hr, 0, 0, 0, 1, 1, 1); setz(4, 3, k[4], k[3], -P.j, 0, 0, 0, 0, 0, 1, 1, 1); setz(5, 0, k[5], k[0], P.s1, sw, 0, 0, 0, 0, 1 + (1 - P.fo) * .7, 1, 1);
      const o = glatt(.25, .8, P.fo), w = 1 - glatt(.3, .95, P.fo), fl = P.fl; this.schlag += dt * (m.schlag ?? 5) * TAU * (this.landet ? 1.25 : 1) * (.75 + .35 * min(1, P.fa));
      const A = P.fa * 1.05, u = P.fb + A * sin(this.schlag), q = -.1 + A * .75 * sin(this.schlag - 1.0) * (1 - .2 * cos(this.schlag)), pfeil = (1 - cos(this.schlag)) * .1 * P.fa + (1 - w) * 1.1;
      for (let s = -1, f = 6, e = 8; s < 2; s += 2, f++, e += 2) { const O = o * (1 + fl * .08) + .0001, W = w + .0001; setz(f, 0, k[f], k[0], -.36 * fl, s * .3 * fl, s * .42 * fl, 0, fl * .02, 0, O, O, O); setz(e, 0, k[e], k[0], 0, -s * pfeil, s * u, 0, 0, 0, W, W, W); setz(e + 1, e, k[e + 1], k[e], 0, -s * pfeil * .5, s * q, 0, 0, 0, 1, 1, 1); }
    } else if (a.typ === 'fisch') { setz(1, 0, k[1], k[0], 0, P.nw, 0, 0, 0, 0, 1, 1, 1); setz(2, 0, k[2], k[0], 0, P.sw, 0, 0, 0, 0, 1, 1, 1); for (let i = 3; i < 16; i++) M.copyWithin(i * 12, 0, 12); }
    else {
      this.ohr[0] *= exp(-6 * dt); this.ohr[1] *= exp(-6 * dt); setz(1, 0, k[1], k[0], cp, P.cw, 0, 0, 0, 0, 1, 1, 1); setz(2, 1, k[2], k[1], n1, P.nw, 0, 0, 0, 0, 1, 1, 1); setz(3, 2, k[3], k[2], h, P.hw, P.hr, 0, 0, 0, 1, 1, 1); setz(4, 0, k[4], k[0], P.s1, sw * .6, 0, 0, 0, 0, 1, 1, 1); setz(5, 4, k[5], k[4], s2, sw, 0, 0, 0, 0, 1, 1, 1);
      setz(6, 3, k[6], k[3], P.ol + sin(this.uhr * 40) * this.ohr[0] * .3, 0, 0, 0, 0, 0, 1, 1, 1); setz(7, 3, k[7], k[3], P.or + sin(this.uhr * 40) * this.ohr[1] * .3, 0, 0, 0, 0, 0, 1, 1, 1);
    }
    // Beine: Fuß auf Ziel, Ziel im Raum des Tiers (Boden) oder des Rumpfs (Luft, Wasser)
    for (let i = 0; i < L; i++) {
      const b = a.bein[i], o = b.von * 12, p = k[b.von], hx = b.x, dy = b.h[0] - p[2], dz = b.h[1] - p[3], X = M[o] * (hx - p[1]) + M[o + 1] * dy + M[o + 2] * dz + M[o + 3], Y = M[o + 4] * (hx - p[1]) + M[o + 5] * dy + M[o + 6] * dz + M[o + 7], Z = M[o + 8] * (hx - p[1]) + M[o + 9] * dy + M[o + 10] * dz + M[o + 11], lu = P.lu; let fy = y[i], fz = b.f[1] + z[i];
      if (lu > .01) { const lang = b.h[0] > .4, gy = lang ? b.h[0] * .93 : b.h[0] * .62, gz = lang ? b.h[1] + b.h[0] * .93 : b.f[1] + b.h[0] * .5, ry = nass ? b.h[0] * .15 : this.landet ? b.h[0] * .1 : gy, rz = nass ? b.f[1] + sin(this.uhr * 9 + i * PI) * .3 * b.h[0] * min(1, v) : this.landet ? b.f[1] - b.h[0] * .3 : gz, ly = ry - p[2], lz = rz - p[3], wy = M[o + 5] * ly + M[o + 6] * lz + M[o + 7], wz = M[o + 9] * ly + M[o + 10] * lz + M[o + 11]; fy += (wy - fy) * lu; fz += (wz - fz) * lu; }
      const roll = (b.von ? P.av : P.ah) * (hx < 0 ? -1 : 1); const ey = fy - Y, ez = fz - Z, d = klemm(hypot(ey, ez), abs(b.l1 - b.l2) + .002, b.l1 + b.l2 - .0005), f = atan2(ez, -ey), al = acos(klemm((b.l1 * b.l1 + d * d - b.l2 * b.l2) / (2 * b.l1 * d), -1, 1)), kn = b.von ? this.lang ? 1 : b.knick : a.sitz ? b.knick * this.hocke : b.knick; let t1 = f + kn * al, ky = -b.l1 * cos(t1), kz = b.l1 * sin(t1), t2 = atan2(d * sin(f) - kz, d * cos(f) + ky); const rr = m.bein * .07;
      if (lu < .1 && L === 4 && Y + ky < rr) { t1 = kn * acos(klemm((Y - rr) / b.l1, -1, 1)); ky = -b.l1 * cos(t1); kz = b.l1 * sin(t1); t2 = -kn * acos(klemm((Y + ky - fy) / b.l2, -.2, 1)); } // Gelenk liegt auf: Unterschenkel flach
      const r1 = -(t1 - b.t1), r2 = -(t2 - b.t2), cr = cos(roll), sr = sin(roll);
      for (let n = 0; n < 2; n++) { const q = (n ? b.b : b.a) * 12, r = n ? r2 : r1, oy = n ? ky : 0, oz = n ? kz : 0, c = cos(r), s = sin(r); M[q] = cr; M[q + 1] = -sr * c; M[q + 2] = sr * s; M[q + 3] = X - sr * oy; M[q + 4] = sr; M[q + 5] = cr * c; M[q + 6] = -cr * s; M[q + 7] = Y + cr * oy; M[q + 8] = 0; M[q + 9] = s; M[q + 10] = c; M[q + 11] = Z + oz; }
    }
    const O = this.out; for (let i = 0; i < 16; i++) { const o = i * 12, b = k[i]; for (let r = 0; r < 3; r++) { const e = o + r * 4; O[e] = M[e]; O[e + 1] = M[e + 1]; O[e + 2] = M[e + 2]; O[e + 3] = M[e + 3] - M[e] * b[1] - M[e + 1] * b[2] - M[e + 2] * b[3]; } }
    const kp = 36; const mu = this.maul; mu[0] = M[kp + 3]; mu[1] = M[kp + 7]; mu[2] = M[kp + 11]; // Kopfgelenk im Raum des Tiers, z. B. für Herzen und Papier
  }
  #fisch(T, v) { const f = this.uhr * (5 + v * 6), A = .12 + min(.45, v * .16) + (this.anim === 'zappeln' ? .7 : 0); T.nw = sin(f) * A * .6; T.sw = -sin(f - 1.1) * A * 1.5; T.w = sin(f + .6) * A * .25; this.hart = 40; }
  /** Ort des Kopfes in der Welt */
  kopfOrt(v, dy = 0) { const [x, y, z] = this.maul, c = cos(this.heading), s = sin(this.heading), k = this.s; return v.set(this.x + (x * c + z * s) * k, this.y + y * k + dy, this.zz + (-x * s + z * c) * k); }
}

// ---------------------------------------------------------------- Haltungen
const puls = (t, f, b = .5) => { const u = t * f % 1; return u < b ? sin(u / b * PI) : 0; };
const VOGEL = {
  picken(T, a, t, k) { const r = k.unten, u = t % 1.9, oben = u > 1.35 ? 0 : 1, s = oben * (.62 + .38 * puls(u, 3.1, .6)); T.p = r.p * (.45 * oben + .55 * s); T.n1 = r.n1 * s; T.n2 = r.n2 * s; T.h = r.h * s + (1 - s) * oben * .2; T.hw = oben ? 0 : sin(t) * .8; T.j = oben * puls(u, 3.1, .3) * .3; a.hart = 24; },
  trinken(T, a, t, k) { const r = k.lage === 'wasser' ? k.wasser : k.unten, u = t % 2.4, s = u < 1.2 ? 1 : 0; T.p = r.p * s; T.n1 = r.n1 * s; T.n2 = r.n2 * s; T.h = s ? r.h : .7; },
  putzen(T, a, t) { const s = floor(t / 1.7) % 2 ? 1 : -1; T.nw = s * 1.5; T.hw = s * 1.25; T.n1 = .1; T.n2 = -.35; T.h = -.75 + sin(t * 17) * .13; T.r = s * .08; T.fl = .18; },
  fluegeln(T, a, t) { T.fo = 0; T.fa = .75; T.fb = .35; T.p = a.lage === 'wasser' ? .85 : .5; T.y = a.art.mass.tief ? .06 : 0; T.n1 = -.35; T.h = -.3; T.s1 = -.3; },
  rufen(T, a, t, k) { if (k.id === 'storch') { const u = glatt(0, .5, t) * (1 - glatt(1.9, 2.4, t)), w = sin(t * 2.6 - .7); T.n1 = u * (.75 + w * .25); T.n2 = u * (.95 + w * .4); T.h = u * 1.25; T.j = u * (.12 + .16 * abs(sin(t * 34))); T.p = u * .12; T.fl = u * .35; a.hart = 13; } else if (k.id === 'taube') { T.y = -.012; T.n1 = -.2 + puls(t, 1.6, .7) * -.35; T.h = .1 - puls(t, 1.6, .7) * .5; T.hw = 0; T.atm = .1 * puls(t, 1.6, .7); T.s1 = -.3; } else { const u = puls(t, 2.6, .6); T.n1 = u * -.18; T.h = .12 + u * .22; T.j = u * .55; T.p = u * .05; T.s1 = u * .2; a.hart = 26; } },
  schlafen(T, a, t, k) { T.n1 = .5; T.n2 = .3; T.nw = 1.35; T.hw = 1.5; T.h = -.55; T.atm = sin(t * 1.5) * .02; if (k.bein[0].h[0] > .4) { T.m0 = k.mass.bein * .62; T.l0 = k.mass.bein * .2; T.r = .03; } else T.y = -k.mass.bein * .5; },
  sitzen(T, a, t, k) { T.y = -k.mass.bein * .82; T.s1 = .1; },
  wachsam(T, a) { T.n1 = .18; T.n2 = .06; T.p = .1; T.h = -.12; },
  drohen(T, a, t) { T.fl = 1; T.n1 = .5; T.n2 = .75; T.h = -1.05; T.p = .06; T.j = .12 + .1 * sin(t * 9); T.hw = sin(t * 3) * .12; T.s1 = .35; },
  angriff(T, a, t) { const u = puls(t, 2.4, .55); T.fo = 0; T.fa = .7; T.fb = .55; T.n1 = -.95 - u * .25; T.n2 = -.35 - u * .3; T.h = 1.0 + u * .3; T.j = .35; T.p = .12; T.y = .03; a.hart = 18; },
  froh(T, a, t) { T.s1 = .15; T.sw = sin(t * 24) * .5; T.n1 = sin(t * 7) * .12; T.h = -sin(t * 7) * .15; T.fl = .25; T.j = puls(t, 3, .4) * .3; },
  schuetteln(T, a, t) { const s = sin(t * 34) * (1 - glatt(.5, .9, t)); T.r = s * .16; T.hr = -s * .6; T.sw = s * .5; T.fl = .4; T.atm = .08; a.hart = 40; },
  gruendeln(T, a, t) { const u = glatt(0, .35, t); T.p = -1.42 * u; T.y = .02; T.n1 = -.35; T.n2 = -.2; T.h = -.1; T.sw = sin(t * 11) * .35; T.w = sin(t * 2.3) * .2; T.z = -.02; a.hart = 8; },
  scharren(T, a, t, k) { const u = t % 2.2; if (u < 1) { const s = floor(u * 4) % 2; T[s ? 'l0' : 'l1'] = sin(u * 4 % 1 * PI) * k.mass.bein * .8; T[s ? 'm0' : 'm1'] = k.mass.bein * .12; T.p = -.25; T.n1 = -.1; T.h = -.3; } else VOGEL.picken(T, a, u - 1, k); a.hart = 22; },
  tragen(T, a) { T.n1 = .12; T.h = .06; T.j = .16; T.hw = 0; T.nw = 0; },
};
VOGEL.grasen = VOGEL.picken; VOGEL.idle = (T, a, t, k) => { if (k.id === 'storch' && a.uhr % 40 > 24 && a.v < .1 && a.lage === 'boden') { T.m0 = k.mass.bein * .6; T.l0 = k.mass.bein * .15; T.r = .035; } };
const VIER = {
  idle(T, a, t, k) { T.s1 = k.id === 'hund' ? .25 : 0; T.sw = k.id === 'hund' ? sin(t * 5) * .3 : sin(a.uhr * .9) * .22 + (k.id === 'pferd' || k.id === 'kuh' ? max(0, sin(a.uhr * .7)) ** 8 * sin(a.uhr * 7) * .9 : 0); if (k.id === 'katze') { T.s1 = a.v > .1 ? .2 : -.5; T.s2 = sin(a.uhr * 1.4) * .35; } },
  grasen(T, a, t, k) { const r = k.unten, z = .93 + .07 * sin(t * .8); T.cp = r.cp * z; T.n1 = r.n1 * z; T.h = r.h * z + sin(t * 7.5) * .045; T.hw = sin(t * .55) * .3; T.nw = sin(t * .37) * .2; T.sw = sin(t * 1.1) * .25; T.l0 = -k.mass.bein * .1; T.l1 = k.mass.bein * .12; },
  rufen(T, a, t, k) { const w = k.id === 'hund', u = w ? puls(t, 2.7, .5) : glatt(0, .25, t) * (1 - glatt(.9, 1.3, t)); T.n1 = (w ? .1 : .3) * u; T.h = (w ? .35 : .45) * u; T.y = w ? u * .03 : 0; T.p = w ? u * .05 : 0; T.m0 = T.m1 = w ? u * .04 : 0; T.ol = T.or = -.3 * u; T.s1 = w ? .3 : 0; T.sw = w ? sin(t * 14) * .5 : 0; if (w) a.hart = 26; },
  wachsam(T, a, t, k) { T.n1 = .22; T.h = -.12; T.cp = .03; T.ol = T.or = -.25; T.s1 = k.id === 'reh' ? .9 : .15; },
  sitzen(T, a, t, k) { const s = k.sitz; T.y = s.y; T.p = s.p; T.cp = -s.p * .22; T.n1 = -s.p * .38; T.h += -s.p * .32; T.l0 = T.l1 = s.vz * .75; T.l2 = T.l3 = s.hz; T.ah = .28; T.s1 = -s.p - .1; T.s2 = k.id === 'katze' ? 1.15 : .5; T.sw = k.id === 'hund' ? sin(t * 9) * .6 * (.5 + .5 * sin(t * .7)) : .7 + sin(t * 1.5) * .25; },
  liegen(T, a, t, k) { const b = k.mass.bein; T.y = -(k.bauch - .012); T.l0 = -b * .5; T.l1 = -b * .42; T.l2 = -b * .3; T.l3 = -b * .22; T.ah = .35; T.av = .1; T.n1 = .12; T.s1 = 0; T.s2 = k.id === 'katze' ? 1.2 : k.id === 'hund' ? .7 : 0; T.sw = k.id === 'katze' ? .9 : k.id === 'hund' ? .5 : .1; T.h += sin(t * 2.2) * (k.id === 'kuh' || k.id === 'schaf' ? .05 : .01); },
  schlafen(T, a, t, k) { VIER.liegen(T, a, t, k); T.n1 = k.unten.n1 * .35; T.h = k.unten.h * .2; T.nw = k.id === 'katze' ? .8 : .35; T.hw = .5; T.cw = k.id === 'katze' ? .5 : .15; T.w = k.id === 'katze' ? .3 : 0; T.sw = k.id === 'katze' ? 1.4 : T.sw; T.atm = sin(t * 1.6) * .025; },
  froh(T, a, t, k) { if (k.id === 'katze') { T.p = -.12; T.cp = .1; T.s1 = 1.1; T.s2 = .4; T.sw = sin(t * 3) * .2; T.r = sin(t * 2.6) * .14; T.hr = sin(t * 2.6) * .45; T.n1 = .15; T.y = .012; } else if (k.id === 'hund') { const u = abs(sin(t * 7)); T.sw = sin(t * 21) * 1.1; T.w = sin(t * 10.5) * .13; T.s1 = .45; T.y = u * .035; T.n1 = .15; T.h = .1; T.ol = T.or = .35; T.cp = -.12 * (sin(t * 2) > 0 ? 1 : 0); } else { T.n1 = sin(t * 6) * .16; T.h = -sin(t * 6) * .2 + .1; T.hr = sin(t * 3) * .2; T.ol = .4; T.or = .4; T.sw = sin(t * 8) * .5; } },
  angriff(T, a, t) { T.n1 = -.4; T.h = .2 + puls(t, 2, .5) * .3; T.ol = T.or = .6; },
  drohen(T, a, t, k) { if (k.id === 'katze') { T.y = .03; T.cp = -.35; T.p = .2; T.s1 = 1.3; T.n1 = .1; T.h = -.1; T.ol = T.or = .7; T.atm = .12; T.l0 = T.l1 = .02; T.l2 = T.l3 = -.03; } else { T.n1 = -.3; T.h = .15; T.y = -.04; T.ol = T.or = .5; } },
  schuetteln(T, a, t) { const s = sin(t * 38) * (1 - glatt(.6, 1, t)); T.r = s * .12; T.hr = -s * .5; T.cw = s * .1; T.sw = -s * .9; a.hart = 40; },
  nagen(T, a, t, k) { const u = sin(t * 23) * .06; T.p = .62; T.y = -k.mass.bein * .3; T.cp = .1; T.n1 = -.3; T.h = -.35 + u; T.m0 = T.m1 = k.mass.bein * .95; T.l0 = -.05; T.l1 = -.05; T.s1 = -.68; T.s2 = .05; },
  klatsch(T, a, t) { const u = t < .18 ? 1.3 : -.5; T.s1 = u; T.s2 = u * .5; T.p = -.35; T.y = -.05; a.hart = 28; },
  sprung(T, a, t, k) { const b = k.mass.bein; T.p = klemm(a.steig * .16, -.5, .6); T.l0 = T.l1 = -b * .6; T.l2 = T.l3 = b * 1.2; T.m0 = T.m1 = b * .45; T.m2 = T.m3 = b * .1; a.hart = 20; },
  picken(T, a, t, k) { VIER.grasen(T, a, t, k); },
};
const ALIAS = { peck: 'picken', eat: 'grasen', graze: 'grasen', preen: 'putzen', call: 'rufen', sit: 'sitzen', lie: 'liegen', sleep: 'schlafen', happy: 'froh', alert: 'wachsam', attack: 'angriff', threat: 'drohen', flap: 'fluegeln', shake: 'schuetteln', gnaw: 'nagen', dive: 'gruendeln', jump: 'sprung', bark: 'rufen', quack: 'rufen', clatter: 'rufen', meow: 'rufen', drink: 'trinken', carry: 'tragen', scratch: 'scharren', walk: 'idle', run: 'idle', fly: 'idle', swim: 'idle' };
export const animName = (n) => ALIAS[n] ?? n;

// ---------------------------------------------------------------- Material und Zeichnen
const PARS = `attribute vec4 aBone; uniform highp sampler2D tBones; varying vec4 vTA; varying vec4 vTB; varying vec4 vRuh;
mat4 knochen(float i){ int r = gl_InstanceID, c = int(i + .5) * 3; vec4 a = texelFetch(tBones, ivec2(c, r), 0), b = texelFetch(tBones, ivec2(c + 1, r), 0), d = texelFetch(tBones, ivec2(c + 2, r), 0); return mat4(a.x, b.x, d.x, 0., a.y, b.y, d.y, 0., a.z, b.z, d.z, 0., a.w, b.w, d.w, 1.); }`;
const NORMAL = `mat4 tierM = knochen(aBone.x); if (aBone.z > .5) { float w = aBone.z / 255.; tierM = tierM * (1. - w) + knochen(aBone.y) * w; } vTA = texelFetch(tBones, ivec2(48, gl_InstanceID), 0); vTB = texelFetch(tBones, ivec2(49, gl_InstanceID), 0); vRuh = vec4(position, aBone.w / 255.);`;
const FRAG = `varying vec4 vTA; varying vec4 vTB; varying vec4 vRuh;
float tH(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float tN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(tH(i), tH(i + vec3(1,0,0)), f.x), mix(tH(i + vec3(0,1,0)), tH(i + vec3(1,1,0)), f.x), f.y), mix(mix(tH(i + vec3(0,0,1)), tH(i + vec3(1,0,1)), f.x), mix(tH(i + vec3(0,1,1)), tH(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const FARBE = `{ vec3 q = vRuh.xyz * vTA.w, A = vTA.rgb; float m = vTB.w, n = 0.;
 if (m > 2.5) n = tN(q) * .9; else if (m > 1.5) n = smoothstep(.1, .6, sin(q.z * 3.4 + tN(q * 1.3) * 3. + abs(q.x) * 1.2) * .8 + tN(q * .7) * .5) * smoothstep(-.1, .35, vRuh.y * vTA.w * .14 - .55 + .25); else if (m > .5) n = smoothstep(.5, .54, tN(q + 3.7) * .72 + tN(q * 2.3) * .28);
 diffuseColor.rgb *= mix(vec3(1.), mix(A, vTB.rgb, clamp(n, 0., 1.)), vRuh.w); diffuseColor.rgb *= .9 + .2 * tN(vRuh.xyz * vec3(160., 160., 90.)); }`;
function flicken(m, tex, farbe) {
  m.onBeforeCompile = (s) => {
    s.uniforms.tBones = tex; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + PARS);
    // im Schattenmaterial steht beginnormal_vertex in einem #ifdef, deshalb dort vor begin_vertex
    s.vertexShader = farbe ? s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + NORMAL + '\nobjectNormal = mat3(tierM) * objectNormal;') : s.vertexShader.replace('#include <begin_vertex>', NORMAL + '\n#include <begin_vertex>');
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = (tierM * vec4(transformed, 1.)).xyz;');
    if (farbe) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG).replace('#include <color_fragment>', '#include <color_fragment>\n' + FARBE);
  };
  m.customProgramCacheKey = () => 'tier' + (farbe ? 'F' : 'S'); return m;
}
function stoff(zeilen) {
  const daten = new Float32Array(ZAHLEN * zeilen), t = new THREE.DataTexture(daten, BREITE, zeilen, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; const u = { value: t };
  const bm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, metalness: 0 }); bm.defines = { ...bm.defines, BEWEGT: '' };
  return { daten, t, mat: flicken(bm, u, true), tiefe: flicken(new THREE.MeshDepthMaterial(), u, false) };
}
const E = new THREE.Euler(0, 0, 0, 'YXZ'), QU = new THREE.Quaternion(), PO = new THREE.Vector3(), SK = new THREE.Vector3(), MA = new THREE.Matrix4();
/** Sammelzeichner: alle Tiere einer Art in einem Aufruf */
export class Herde {
  constructor(id, platz, scene) { const a = mass(holArt(id)); Object.assign(this, stoff(platz)); this.platz = platz; this.n = 0; const m = this.mesh = new THREE.InstancedMesh(a.geo, this.mat, platz); m.name = 'tiere:' + id; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = this.tiefe; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; stufen(m); this.fern = 14 + 30 * a.mass.r; scene.add(m); }
  start() { this.n = 0; this.nah = 1e9; }
  /** d = Entfernung zur Kamera: ist kein Tier der Art näher als „fern“, nimmt die ganze Herde die grobe Stufe */
  dazu(t, d = 0) { if (this.n >= this.platz) return; if (d < this.nah) this.nah = d; this.daten.set(t.out, this.n * ZAHLEN); E.set(t.pitch, t.heading, t.roll); this.mesh.setMatrixAt(this.n++, MA.compose(PO.set(t.x, t.y, t.zz), QU.setFromEuler(E), SK.setScalar(t.s))); }
  ende() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; m.userData.grob = this.nah > this.fern; if (this.n) { m.instanceMatrix.needsUpdate = true; this.t.needsUpdate = true; } }
}
/** einzelnes Netz für ein Tier (Geschichte, Minispiele). aktuell() überträgt die Haltung; mesh.userData.grob = true nimmt die grobe Stufe. */
export function einzel(t) { const s = stoff(1), m = stufen(new THREE.Mesh(t.art.geo, s.mat)); m.customDepthMaterial = s.tiefe; m.castShadow = m.receiveShadow = true; m.scale.setScalar(t.s); const akt = () => { s.daten.set(t.out); s.t.needsUpdate = true; m.scale.setScalar(t.s); }; akt(); return { mesh: m, aktuell: akt, weg() { m.removeFromParent(); s.t.dispose(); s.mat.dispose(); s.tiefe.dispose(); } }; }
/** weicher Fleck unter kleinen Tieren am Boden: die Schattenkarte ist für Tauben zu grob, ohne Fleck schweben sie. Ein Aufruf für alle. */
export class Flecken {
  constructor(platz, scene) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(.45, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); this.platz = platz; this.n = 0; this.mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: '#0c0a08', transparent: true, depthWrite: false, opacity: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); const m = this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), this.mat, platz); m.name = 'tiere:flecken'; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.renderOrder = 1; m.count = 0; m.visible = false; scene.add(m); }
  start() { this.n = 0; }
  dazu(t) { if (this.n >= this.platz) return; const l = t.art.mass.r * t.s / t.art.mass.g; E.set(t.pitch, t.heading, 0); this.mesh.setMatrixAt(this.n++, MA.compose(PO.set(t.x, t.y + .012, t.zz), QU.setFromEuler(E), SK.set(l * 1.5, 1, l * 2.3))); }
  ende(nacht) { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (this.n) { m.instanceMatrix.needsUpdate = true; this.mat.opacity = .5 - .3 * nacht; } }
}

// Figuren am Tisch: eigene Ganzkörper-Bewegung (Lauern, Seitschritte, Laufen, Schwünge mit Vor- und Rückhand), die den Schläger per IK genau zum Ball führt.
// Baut auf dem Skelett aus life/people-rig.js auf; fehlt es, laufen einfache Ersatzbewegungen.
const { sin, cos, abs, min, max, PI, hypot } = Math, sat = (v) => v < 0 ? 0 : v > 1 ? 1 : v, ss = (a, b, v) => { v = sat((v - a) / (b - a)); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a + (b - a) * t;
// Schwünge: Lage des Schlägerblatts gegenüber dem Treffpunkt [ausholen, durchziehen], Richtung des Blatts d und Handflächenseite n je Phase [ausholen, Treffer, durchziehen]
const V = { // Vorhand
  top: { p: [[.1, -.27, .4], [-.42, .46, -.3]], d: [[.8, -.35, .45], [.92, .1, -.35], [.05, .8, -.55]], n: [[.3, -.45, -.8], [0, -.3, -1], [-.75, -.5, -.45]], tw: [-.55, .1, .5] },
  slice: { p: [[.04, .3, .24], [-.12, -.22, -.42]], d: [[.7, .5, .3], [.92, .12, -.35], [.6, -.1, -.8]], n: [[.2, .5, -.8], [0, .5, -.86], [-.2, .75, -.6]], tw: [-.4, 0, .25] },
  smash: { p: [[.06, .42, .46], [-.5, -.5, -.3]], d: [[.5, .75, .4], [.75, .5, -.4], [-.2, -.35, -.9]], n: [[.3, .1, -.95], [0, -.35, -.94], [-.6, -.7, -.3]], tw: [-.75, .1, .7] },
};
const BH = { // Rückhand: Handrücken zeigt nach vorn
  top: { p: [[.16, -.2, .22], [.16, .4, -.26]], d: [[-.75, -.35, .1], [-.88, .15, -.4], [-.1, .75, -.6]], n: [[.2, .4, .85], [0, .3, .95], [.6, .4, .65]], tw: [.4, .1, -.25] },
  slice: { p: [[.1, .24, .2], [.1, -.18, -.36]], d: [[-.6, .5, -.2], [-.88, .15, -.4], [-.55, 0, -.85]], n: [[.2, -.4, .85], [0, -.5, .86], [.1, -.7, .65]], tw: [.35, .1, -.15] },
};
BH.smash = BH.top;
const READY = { p: [.16, 1.06, -.46], d: [-.18, .45, -.87], n: [-.96, 0, .2] };
const D0 = [0, -.834, -.552], N0 = [-1, 0, 0], REACH = .155, PALM = [-.024, -.072, -.004];

function quat(o, d, n) { // Drehung der Hand, sodass D0 -> d und N0 -> n
  let l = 1 / (hypot(...d) || 1); const dx = d[0] * l, dy = d[1] * l, dz = d[2] * l, k = n[0] * dx + n[1] * dy + n[2] * dz; let nx = n[0] - k * dx, ny = n[1] - k * dy, nz = n[2] - k * dz; l = 1 / (hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
  const cx = dy * nz - dz * ny, cy = dz * nx - dx * nz, cz = dx * ny - dy * nx; // d × n ; in der Hand: D0 × N0 = (0, .552, -.834)
  // Spalten der Matrix M = [d n c] · [D0 N0 C0]^T
  const C0 = [0, .552, -.834], m = (a, b, c, j) => a * D0[j] + b * N0[j] + c * C0[j]; const xx = m(dx, nx, cx, 0), yx = m(dx, nx, cx, 1), zx = m(dx, nx, cx, 2), xy = m(dy, ny, cy, 0), yy = m(dy, ny, cy, 1), zy = m(dy, ny, cy, 2), xz = m(dz, nz, cz, 0), yz = m(dz, nz, cz, 1), zz = m(dz, nz, cz, 2), t = xx + yy + zz; let s;
  if (t > 0) { s = .5 / Math.sqrt(t + 1); o[3] = .25 / s; o[0] = (yz - zy) * s; o[1] = (zx - xz) * s; o[2] = (xy - yx) * s; } else if (xx > yy && xx > zz) { s = 2 * Math.sqrt(1 + xx - yy - zz); o[3] = (yz - zy) / s; o[0] = .25 * s; o[1] = (yx + xy) / s; o[2] = (zx + xz) / s; } else if (yy > zz) { s = 2 * Math.sqrt(1 + yy - xx - zz); o[3] = (zx - xz) / s; o[0] = (yx + xy) / s; o[1] = .25 * s; o[2] = (zy + yz) / s; } else { s = 2 * Math.sqrt(1 + zz - xx - yy); o[3] = (xy - yx) / s; o[0] = (zx + xz) / s; o[1] = (zy + yz) / s; o[2] = .25 * s; } return o;
}
const rotV = (q, v, o) => { const [a, b, c, w] = q, [x, y, z] = v, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[0] = x + w * tx + b * tz - c * ty; o[1] = y + w * ty + c * tx - a * tz; o[2] = z + w * tz + a * ty - b * tx; return o; };
const Q = [0, 0, 0, 1], O = [0, 0, 0], P = [0, 0, 0], D = [0, 0, 0], N = [0, 0, 0], lerp3 = (o, a, b, t) => { o[0] = mix(a[0], b[0], t); o[1] = mix(a[1], b[1], t); o[2] = mix(a[2], b[2], t); return o; };

/** meldet die Bewegung an. m: people-anim.js, r: people-rig.js */
export function anmelden(m, r) {
  const { ANIM, gait, gaitOf } = m, { B } = r;
  ANIM.tischtennis = { loop: 4, f(R, t, c) {
    const s = c.o.tt; if (!s) { m.idle(R, t, c); return; } const v = s.v, lauf = ss(1.5, 2.3, v) * s.vor; // Laufen oder Lauern
    if (lauf > .5) { c.v = v / s.skala; c.ph = s.ph; gait(R, c); }
    else { // Lauern mit Seitschritten
      const k = 1 - s.locker * .75, a = s.ph * PI * 2, st = ss(.15, .8, v), up = (q) => max(0, sin(a + q)) * .07 * st, sh = (q) => cos(a + q) * .1 * st, w = .19 * mix(.55, 1, k), bob = sin(t * 5.2) * .012 * k; R.hips(s.lehn * .06, -.095 * k + bob - .01, .05 * k, -.16 * k, 0, 0); R.foot(1, w + sh(0) * s.dx, up(0), -.05 * k + sh(0) * s.dz, 0, .25, .2); R.foot(-1, w - sh(PI) * s.dx, up(PI), .02 + sh(PI) * s.dz, 0, .25, .2);
      R.rot(B.spine, -.16 * k); R.rot(B.chest, -.1 * k); R.rot(B.neck, .14 * k); R.rot(B.head, .16 * k); R.arm(-1, .3, 1.06 + .05 * k, -.24, .9, -.8, .3, .2); R.hand(-1, .35); R.face(.25, 0, -.15 * k, .15 * k);
    }
    if (lauf > .5 && s.u == null) return;
    // Schläger: u = null lauern, -1 ausgeholt, 0 Treffer, 1 durchgezogen
    let tw = 0; const g = s.u == null ? null : (s.vh ? V : BH)[s.art] ?? V.top, kl = s.locker;
    if (!g) { lerp3(P, READY.p, [.24, .82, -.2], kl); lerp3(D, READY.d, [-.05, -.3, -.95], kl); lerp3(N, READY.n, READY.n, 0); P[1] += sin(t * 5.2 + .6) * .012; }
    else { const u = s.u, C = s.c, neg = u < 0, e = neg ? ss(0, 1, -u) : 1 - (1 - u) * (1 - u); for (let i = 0; i < 3; i++) { P[i] = C[i] + g.p[neg ? 0 : 1][i] * e * (s.weit ?? 1); D[i] = mix(g.d[1][i], g.d[neg ? 0 : 2][i], e); N[i] = mix(g.n[1][i], g.n[neg ? 0 : 2][i], e); } tw = mix(g.tw[1], g.tw[neg ? 0 : 2], e);
      if (s.ein < 1) { const w = ss(0, 1, s.ein); lerp3(P, READY.p, P, w); lerp3(D, READY.d, D, w); lerp3(N, READY.n, N, w); tw *= w; } if (s.aus > 0) { const w = ss(0, 1, s.aus); lerp3(P, P, READY.p, w); lerp3(D, D, READY.d, w); lerp3(N, N, READY.n, w); tw *= 1 - w; } }
    if (tw) { R.add(B.spine, 0, tw * .4, 0); R.add(B.chest, 0, tw * .6, 0); R.add(B.head, 0, -tw * .7, 0); if (s.art === 'smash' && g) R.arm(-1, .22, mix(1.1, 1.62, sat(-s.u * 2)), -.42, 1, -.6, .3, .2); }
    const cx = .12, cy = 1.36, L = .86, dx = P[0] - cx, dy = P[1] - cy, dz = P[2], l = hypot(dx, dy, dz); if (l > L + (s.reich ? s.reich - REACH : 0)) { const L = .86 + (s.reich ? s.reich - REACH : 0); P[0] = cx + dx / l * L; P[1] = cy + dy / l * L; P[2] = dz / l * L; } if (hypot(P[0], P[2]) < .3) { const q = .3 / (hypot(P[0], P[2]) || 1); P[0] *= q; P[2] *= q; } // nicht durch den Bauch
    quat(Q, D, N); const re = s.reich ?? REACH; rotV(Q, [PALM[0] + D0[0] * re, PALM[1] + D0[1] * re, PALM[2] + D0[2] * re], O); R.arm(1, P[0] - O[0], P[1] - O[1], P[2] - O[2], .7, -1, .45, 0, -1); R.hand(1, .85);
    // Hand frei ausrichten: Verdrehung in den Unterarm, Rest ins Handgelenk
    const M = R.mq, j = B.laR * 4, ax = -M[j], ay = -M[j + 1], az = -M[j + 2], aw = M[j + 3], [bx, by, bz, bw] = Q; let qx = ax * bw + aw * bx + ay * bz - az * by, qy = ay * bw + aw * by + az * bx - ax * bz, qz = az * bw + aw * bz + ax * by - ay * bx, qw = aw * bw - ax * bx - ay * by - az * bz; if (qw < 0) { qx = -qx; qy = -qy; qz = -qz; qw = -qw; }
    let ty = qy, tq = qw; const n = hypot(ty, tq) || 1; ty /= n; tq /= n; const wx = qx * tq - qz * ty, wz = qz * tq + qx * ty, ww = qw * tq + qy * ty, wy = qy * tq - qw * ty; // q = twist * rest  ->  rest = twist^-1 * q
    const half = Math.atan2(ty, tq); R.add(B.laR, 0, half * 2, 0); const pq = R.P.q, h = B.haR * 4; const lim = hypot(wx, wy, wz), mx = .62; const f = lim > mx ? mx / lim : 1; pq[h] = wx * f; pq[h + 1] = wy * f; pq[h + 2] = wz * f; pq[h + 3] = lim > mx ? Math.sqrt(1 - mx * mx) : ww;
  } };
  return { gaitOf };
}

/** Ansicht einer Figur aus dem Kern */
export class Figur {
  constructor(g, wurzel, f, opt, schläger, G) {
    this.f = f; this.G = G; const p = this.p = g.person({ lod: false, ...opt }); wurzel.add(p.object3d); this.bat = schläger; this.hält = false; this.scale = p.scale ?? 1; this.modus = ''; this.tt = { skala: p.scale ?? 1, v: 0, vor: 0, ph: 0, dx: 1, dz: 0, locker: 1, lehn: 0, u: null, art: 'top', vh: true, c: [.5, 1, -.4], ein: 1, aus: 0 }; this.roll = 0;
  }
  kelle(b) { if (this.hält === b || !this.bat) return; this.hält = b; if (b) this.p.hold?.(this.bat, 'right'); else { this.p.hold?.(null, 'right'); this.bat.removeFromParent(); } }
  spiel(name, o) { if (this.modus === name && !o?.once) return; this.modus = name; if (name === 'tischtennis') this.p.setSpeed?.(0); this.p.play?.(name, o ?? {}); }
  /** Treffpunkt im Figurenraum */
  punkt(x, y, z) { const f = this.f, dx = x - f.x, dz = z - f.z, c = cos(f.h), s = sin(f.h), C = this.tt.c, k = 1 / this.scale; C[0] = (dx * c - dz * s) * k; C[1] = y * k; C[2] = (dx * s + dz * c) * k; return C; }
  /** k: Kern, rest: Sekunden bis zum Treffpunkt (nur wenn diese Figur dran ist) */
  update(dt, k, rest) {
    const { f, p, tt } = this, o = p.object3d; o.position.set(f.x, f.y, f.z); o.rotation.y = f.h; const am = f.role === 'spieler' || f.role === 'rundlauf' || f === k.me; this.kelle(am && !f.out);
    if (!am || f.out) { // Zuschauer
      const w = this.stimmung ?? 'idle'; if (f.v > .25) { this.modus = 'geh'; p.play?.('idle'); p.setSpeed?.(f.v); } else { if (this.modus === 'geh') { p.setSpeed?.(0); this.modus = ''; } this.spiel(w); } p.update?.(dt); return;
    }
    const m = f.mood, b = k.ball; if (m && !f.swing && f.v < .6 && this.G) { p.face?.(m === 'froh' ? 'froh' : 'wuetend', .4); if (m === 'froh') { this.spiel('cheer'); p.update?.(dt); return; } }
    const c = cos(f.h), s = sin(f.h), lx = f.vx * c - f.vz * s, lz = f.vx * s + f.vz * c; tt.v = mix(tt.v, f.v, 1 - Math.exp(-dt * 14)); const v = max(.001, hypot(lx, lz)); tt.dx = v > .05 ? lx / v : tt.dx; tt.dz = v > .05 ? lz / v : tt.dz; tt.vor = sat(-tt.dz * 1.6); tt.lehn = mix(tt.lehn, max(-1, min(1, lx * .5)), 1 - Math.exp(-dt * 9)); tt.ph += (tt.vor * tt.v > 1.4 && this.G ? this.G.gaitOf(tt.v / this.scale, p.style).f : 1.4 + tt.v * .8) * dt; tt.ph -= Math.floor(tt.ph);
    const aktiv = k.sub === 'spiel' && !b.tot || k.sub === 'aufschlag' && k.server === f, nah = k.phase !== 'rundlauf' || f === b.to || f.side === b.to?.side && abs(f.z) > 1.2; tt.locker = mix(tt.locker, aktiv && nah || k.sub === 'spiel' && k.phase !== 'rundlauf' ? 0 : m === 'sauer' ? 1 : .55, 1 - Math.exp(-dt * 6));
    const w = f.swing, S = tt; let u = null;
    if (w) { if (this.sw !== w) { this.sw = w; S.art = w.art; S.vh = !w.back; this.punkt(w.x, w.y, w.z); S.ein = 1; } u = sat(w.k * 2.1); S.aus = sat((w.k - .55) / .45); if (w.luft && w.k < .12) u = w.k / .12 - 1; }
    else if (k.sub === 'spiel' && b.to === f && f.plan && rest != null && rest < .5 && rest > -.3 && !b.tot) { // ausholen, kurz vor dem Treffer nach vorn
      S.art = f === k.me ? k.ready?.art ?? 'top' : f.plan.art ?? 'top'; S.vh = f.plan.rh !== false; this.punkt(b.c.x, b.c.y, b.c.z); S.ein = ss(.5, .22, rest); S.aus = 0; const vorn = f === k.me ? !!k.ready : true; u = vorn && rest < .09 ? -max(0, rest) / .09 : -1; if (f === k.me && rest < 0) u = -1; }
    else if (k.sub === 'aufschlag' && k.server === f && k.toss >= 0) { S.art = 'top'; S.vh = true; this.punkt(b.x + f.side * .06, 1, b.z); S.ein = sat(k.toss * 5); S.aus = 0; u = -sat((.44 - k.toss) / .1); }
    S.u = u; if (this.G) this.spiel('tischtennis', { tt }); else { if (w && this.w0 !== w) { this.w0 = w; p.play?.('throw', { once: true, speed: 2 }); } p.setSpeed?.(f.v); }
    p.update?.(dt);
  }
}

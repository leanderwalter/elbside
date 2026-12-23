// Physik des Moped-Trials: 2,5D, eigener Löser, 1000 Schritte je Sekunde, ohne Grafik (läuft auch in Node zum Eichen).
// x nach vorn, y hoch, a = Nase hoch (rad). Rahmen (Moped + Fahrer) und zwei Räder sind eigene Körper, dazwischen Federn. Untergrund: Linienzug, Kreise (Reifen, Stämme), Wippen, Hängebrücken.
export const H = 1 / 1000, RAD = .3, G = 10.6;
const M = 112, I = 23, MR = 7.5, IR = .52, HI = [-.6, -.43], VO = [.66, -.43]; // Masse, Trägheit; Aufhängungen hinten/vorn relativ zum Schwerpunkt
const KF = 9800, DF = 900, KS = 62000, DS = 950, WEG = .17; // Feder, Dämpfer, starre Führung, Federweg
export const FEIN = { zug: 600, steil: 1.8, ruck: 60, ruckSteil: 2, hocke: .9 }; // Zurücklehnen: Drehmoment, Abnahme mit der Steigung; Schwung der Bewegung
const klemm = (v, a, b) => v < a ? a : v > b ? b : v;
export const BELAG = { gras: [.95, .022], erde: [1, .02], holz: [.9, .008], reifen: [1.15, .03], modder: [.62, .2], stroh: [1.05, .05], blech: [.72, .008], stein: [1, .008], wasser: [.3, .3] }; // Haftung, Rollwiderstand
/** Körperpunkte des Rahmens: [u, v, r, art]; kopf und bauch bedeuten Sturz */
const PUNKTE = [[.02, -.3, .13, 'motor'], [.3, -.26, .1, 'motor'], [-.74, .02, .1, 'heck'], [.6, .34, .09, 'lenker'], [-.1, 1.02, .17, 'kopf'], [-.16, .56, .19, 'bauch']];

export class Moped {
  constructor(kurs) { this.k = kurs; this.gas = 0; this.neig = 0; this.hupf = false; this.ereignis = []; this.setze(0); }
  setze(x) {
    const y = this.k.hoehe(x) + RAD + .43; Object.assign(this, { x, y, a: 0, vx: 0, vy: 0, w: 0, lean: 0, hang: 0, gasIst: 0, hock: 0, sturz: null, luft: 0, seitBoden: 0, bodenH: false, bodenV: false, schlupf: 0, belag: 'gras', rad: [{ x: x + HI[0], y: y + HI[1], vx: 0, vy: 0, w: 0, dreh: 0, last: 0, c: 0 }, { x: x + VO[0], y: y + VO[1], vx: 0, vy: 0, w: 0, dreh: 0, last: 0, c: 0 }], t: 0 });
    this.rad[0].y = this.k.hoehe(this.rad[0].x) + RAD; this.rad[1].y = this.k.hoehe(this.rad[1].x) + RAD; const st = Math.atan2(this.rad[1].y - this.rad[0].y, this.rad[1].x - this.rad[0].x); this.a = st; const c = Math.cos(st), s = Math.sin(st); this.x = this.rad[0].x - (HI[0] * c - HI[1] * s); this.y = this.rad[0].y - (HI[0] * s + HI[1] * c); this.acc = 0; return this;
  }
  get tempo() { return this.vx * Math.cos(this.a) + this.vy * Math.sin(this.a); }
  /** eine Bildlänge rechnen; gas -1..1, neig -1 (zurück) .. 1 (vor), hupf gehalten */
  lauf(dt) { this.acc = Math.min(.06, this.acc + dt); while (this.acc >= H) { this.schritt(H); this.acc -= H; } }
  schritt(h) {
    const { k, rad: [r, v] } = this, tot = !!this.sturz; this.t += h; const ruck = klemm(((tot ? 0 : this.neig) - this.lean) * 14, -7.5, 7.5); this.lean += ruck * h; this.gasIst += ((tot ? 0 : this.gas) - this.gasIst) * 14 * h;
    const c = Math.cos(this.a), s = Math.sin(this.a); let fx = 0, fy = -G * M, tq = 0;
    // Federn
    for (const [q, an] of [[r, HI], [v, VO]]) { const ax = an[0] * c - an[1] * s, ay = an[0] * s + an[1] * c, dx = q.x - this.x - ax, dy = q.y - this.y - ay, e = dx * c + dy * s, u = -dx * s + dy * c, rvx = q.vx - (this.vx - this.w * (q.y - this.y)), rvy = q.vy - (this.vy + this.w * (q.x - this.x)), re = rvx * c + rvy * s, ru = -rvx * s + rvy * c, fest = 1 + this.hock * .0;
      let Fu = -(KF * fest * (u - this.hock * .1) + DF * ru) - 260; if (u > WEG) Fu -= 90000 * (u - WEG); if (u < -.015) Fu = -60000 * (u + .015) - DF * ru; const Fe = -KS * e - DS * re, X = Fe * c - Fu * s, Y = Fe * s + Fu * c; q.c = u;
      q.fx = X; q.fy = Y - G * MR; fx -= X; fy -= Y; tq -= (q.x - this.x) * Y - (q.y - this.y) * X; }
    // Motor, Bremse, Gewicht des Fahrers
    const vor = this.tempo, rs = r.w * RAD, amBoden = this.seitBoden < .06; let T = 0;
    if (this.gasIst > .02) T = this.gasIst * 262 * klemm(1.12 - rs / 13.5, 0, 1); else if (this.gasIst < -.02) { if (rs > .5 || vor > .6) for (const [q, m] of [[r, 190], [v, 230]]) { const b = klemm(q.w * IR / h, -m * -this.gasIst, m * -this.gasIst); q.w -= b / IR * h; tq -= b; } else T = this.gasIst * 95 * klemm(1 + rs / 1.7, 0, 1); }
    // Fahrhilfe: je steiler das Vorderrad über dem Boden steht, desto mehr nimmt der Fahrer von selbst Gas weg und dämpft
    const steig = this.a - this.hang, rad1 = this.bodenH && !this.bodenV; if (T > 0 && amBoden) T *= klemm(1 - (steig - .62) / .5, .12, 1); r.w += T / IR * h; tq += T * (amBoden ? .5 : .3); const L = -this.lean; tq += L * (amBoden ? (rad1 && L < 0 ? 420 : L > 0 ? FEIN.zug * klemm(1.25 - steig * FEIN.steil, .1, 1) : 300) : 215 * (1 + FEIN.hocke * this.hock)); /* in der Luft angehockt dreht er schneller, wie jeder Turner */ if (amBoden) tq -= ruck * (ruck < 0 ? FEIN.ruck * klemm(1.2 - steig * FEIN.ruckSteil, 0, 1) : FEIN.ruck * .5); /* Gewicht mit Schwung nach hinten zieht die Nase hoch */ this.w *= Math.exp(-(amBoden ? (rad1 ? 3 : 1) : 1.6) * h);
    // Hüpfer: halten = in die Knie, loslassen = hoch
    if (!tot && this.hupf) this.hock = Math.min(1, this.hock + h * 4.2); else if (this.hock > 0) { if (amBoden && !tot && this.hock > .25) { const q = this.hock; this.vy += (1.1 + 1.75 * q) * c; this.vx -= (1.1 + 1.75 * q) * s * .6; this.w += -this.lean * 1.5 * q; for (const z of [r, v]) { z.vy += 1.9 * q; } this.ereignis.push(['hupf', q]); } this.hock = 0; }
    this.vx += fx / M * h; this.vy += fy / M * h; this.w += tq / I * h; const luft = Math.exp(-.012 * Math.abs(this.vx) * h); this.vx *= luft; for (const q of [r, v]) { q.vx += q.fx / MR * h; q.vy += q.fy / MR * h; }
    k.beweg(h);
    // Räder gegen den Untergrund
    let hi = false, vo = false; this.schlupf *= Math.exp(-12 * h); for (const q of [r, v]) { q.last *= Math.exp(-30 * h); const n = k.kontakte(q.x, q.y, RAD); for (let i = 0; i < n; i++) { const p = k.treffer[i]; this.radStoss(q, p, h, q === r); if (q === r) hi = true; else vo = true; } q.x += q.vx * h; q.y += q.vy * h; q.dreh += q.w * h; }
    this.bodenH = hi || (this.bodenH && (this.tH = (this.tH ?? 0) + h) < .05); if (hi) this.tH = 0; this.bodenV = vo || (this.bodenV && (this.tV = (this.tV ?? 0) + h) < .05); if (vo) this.tV = 0;
    if (hi || vo) { if (this.luft > .28) this.ereignis.push(['landung', this.luft, Math.hypot(this.vx, this.vy), this.a]); this.luft = 0; this.seitBoden = 0; } else { this.luft += h; this.seitBoden += h; }
    // Rahmen und Fahrer gegen den Untergrund
    for (const p of PUNKTE) { const leib = p[3] === 'kopf' || p[3] === 'bauch', u = p[0] + (leib ? this.lean * (p[3] === 'kopf' ? .3 : .2) : 0), w = p[1] - (leib ? this.hock * .22 + Math.abs(this.lean) * .08 : 0), rx = u * c - w * s, ry = u * s + w * c, n = k.kontakte(this.x + rx, this.y + ry, p[2]); for (let i = 0; i < n; i++) { const q = k.treffer[i], jn = this.rahmenStoss(rx - q.nx * p[2], ry - q.ny * p[2], q, leib ? .5 : .12); if (leib && !tot && !this.sturz) { this.sturz = p[3]; this.ereignis.push(['sturz', p[3]]); } else if (jn > 90) this.ereignis.push(['schlag', jn, p[3]]); } }
    this.x += this.vx * h; this.y += this.vy * h; this.a += this.w * h; const m = k.nass(this.x, this.y - .5); if (m && !this.sturz) { this.sturz = 'nass'; this.ereignis.push(['sturz', 'nass']); }
    if (this.y < -30) this.sturz ??= 'weg';
  }
  radStoss(q, p, h, hinten) {
    if (p.ny < .97 && !p.koerper) { const y = p.ny + .34, l = Math.hypot(p.nx, y); p.nx /= l; p.ny = y / l; } // weicher Ballonreifen: Kanten fühlen sich runder an, als sie sind
    const rvx = q.vx - p.vx, rvy = q.vy - p.vy, vn = rvx * p.nx + rvy * p.ny, ms = p.inv ?? 0; q.x += p.nx * p.t; q.y += p.ny * p.t; if (vn >= 0) return; const jn = -vn * (vn < -1.2 ? 1.06 : 1) / (1 / MR + ms); q.vx += p.nx * jn / MR; q.vy += p.ny * jn / MR; gegen(p, -p.nx * jn, -p.ny * jn);
    const tx = p.ny, ty = -p.nx, vt = (q.vx - p.vx) * tx + (q.vy - p.vy) * ty - q.w * RAD, mt = 1 / (1 / MR + RAD * RAD / IR + ms), [mu, roll] = BELAG[p.belag] ?? BELAG.gras, jt = klemm(-vt * mt, -mu * jn, mu * jn); q.vx += tx * jt / MR; q.vy += ty * jt / MR; q.w -= jt * RAD / IR; gegen(p, -tx * jt, -ty * jt);
    const jr = Math.min(Math.abs(q.w) * IR, roll * jn * RAD * 1.4); q.w -= Math.sign(q.w) * jr / IR; if (roll > .1) { const f = Math.exp(-2.4 * roll * h * 10); q.vx *= f; } q.last += jn; if (hinten) { this.hang += (klemm(Math.atan2(-p.nx, p.ny), -.8, .8) - this.hang) * Math.min(1, h * 7); this.belag = p.belag; this.schlupf = Math.max(this.schlupf, klemm(Math.abs(vt) / 6, 0, 1)); } if (jn > 14) this.ereignis.push(['stoss', jn, hinten ? 0 : 1, p.belag]);
  }
  rahmenStoss(rx, ry, p, mu) {
    const vx = this.vx - this.w * ry - p.vx, vy = this.vy + this.w * rx - p.vy, vn = vx * p.nx + vy * p.ny, kn = rx * p.ny - ry * p.nx; this.x += p.nx * p.t * .4; this.y += p.ny * p.t * .4; if (vn >= 0) return 0; const jn = -vn * 1.12 / (1 / M + kn * kn / I + (p.inv ?? 0)); this.stossAn(rx, ry, p.nx * jn, p.ny * jn); gegen(p, -p.nx * jn, -p.ny * jn);
    const tx = p.ny, ty = -p.nx, vt = (this.vx - this.w * ry - p.vx) * tx + (this.vy + this.w * rx - p.vy) * ty, kt = rx * ty - ry * tx, jt = klemm(-vt / (1 / M + kt * kt / I), -mu * jn, mu * jn); this.stossAn(rx, ry, tx * jt, ty * jt); return jn;
  }
  stossAn(rx, ry, jx, jy) { this.vx += jx / M; this.vy += jy / M; this.w += (rx * jy - ry * jx) / I; }
  /** Punkt des Rahmens (u vorn, v oben) in Kurskoordinaten */
  punkt(u, v) { const c = Math.cos(this.a), s = Math.sin(this.a); return [this.x + u * c - v * s, this.y + u * s + v * c]; }
}

/** Untergrund. Linienzug als [x, y, belag] (belag gilt bis zum nächsten Punkt), x nie fallend. */
export class Kurs {
  constructor({ punkte, kreise = [], wippen = [], bruecken = [], wasser = [], ...rest }) {
    Object.assign(this, rest); this.p = punkte; this.kreise = kreise; this.wippen = wippen.map((w) => ({ a: -w.max, w: 0, I: 95, d: .03, ...w })); this.bruecken = bruecken.map((b) => ({ ...b, Y: new Float64Array(b.n + 1), V: new Float64Array(b.n + 1), F: new Float64Array(b.n + 1) })); this.wasser = wasser; this.treffer = Array.from({ length: 12 }, () => ({})); this.n = 0; this.x0 = punkte[0][0]; this.x1 = punkte.at(-1)[0];
    this.fach = new Map(); punkte.forEach((q, i) => { if (!i) return; for (let f = Math.floor(punkte[i - 1][0]) - 1; f <= Math.floor(q[0]) + 1; f++) this.lege(f, { i }); }); kreise.forEach((q) => { for (let f = Math.floor(q.x - q.r) - 1; f <= Math.floor(q.x + q.r) + 1; f++) this.lege(f, q); });
    for (const b of this.bruecken) for (let i = 0; i <= b.n; i++) b.Y[i] = this.ruhe(b, i);
  }
  lege(f, d) { if (!this.fach.has(f)) this.fach.set(f, []); this.fach.get(f).push(d); }
  ruhe(b, i) { const t = i / b.n; return b.y0 + (b.y1 - b.y0) * t - Math.sin(t * Math.PI) * (b.hang ?? .35); }
  /** Bodenhöhe des Linienzugs (ohne Kreise, Wippen) */
  hoehe(x) { const p = this.p; if (x <= p[0][0]) return p[0][1]; let a = 0, b = p.length - 1; while (b - a > 1) { const m = a + b >> 1; if (p[m][0] <= x) a = m; else b = m; } const q = p[a], r = p[b], d = r[0] - q[0]; return d < 1e-6 ? r[1] : q[1] + (r[1] - q[1]) * klemm((x - q[0]) / d, 0, 1); }
  belagBei(x) { const p = this.p; let a = 0, b = p.length - 1; while (b - a > 1) { const m = a + b >> 1; if (p[m][0] <= x) a = m; else b = m; } return p[a][2] ?? 'gras'; }
  nass(x, y) { for (const w of this.wasser) if (x > w.x0 && x < w.x1 && y < w.y + .05) return true; return false; }
  beweg(h) {
    for (const w of this.wippen) { w.w += (-w.a * 6 / w.I * 4 - w.w * .9) * h; w.a += w.w * h; if (w.a > w.max) { w.a = w.max; if (w.w > .6) w.knall = w.w; w.w *= -.12; } if (w.a < -w.max) { w.a = -w.max; if (w.w < -.6) w.knall = -w.w; w.w *= -.12; } }
    for (const b of this.bruecken) { const { Y, V, n } = b; for (let i = 1; i < n; i++) { const r = this.ruhe(b, i); b.F[i] = (Y[i - 1] - 2 * Y[i] + Y[i + 1] - (this.ruhe(b, i - 1) - 2 * r + this.ruhe(b, i + 1))) * 11000 - (Y[i] - r) * 260 - V[i] * 26; } for (let i = 1; i < n; i++) { V[i] += b.F[i] / 10 * h; Y[i] += V[i] * h; } }
  }
  /** Kontakte eines Kreises; Ergebnis in this.treffer[0..n-1]: {nx, ny, t (Eindringtiefe), vx, vy, inv, stoss, belag} */
  kontakte(x, y, r) {
    this.n = 0; const f = this.fach.get(Math.floor(x)), P = this.p;
    if (f) for (let i = 0; i < f.length; i++) { const q = f[i];
      if (q.r) { const dx = x - q.x, dy = y - q.y, R = r + q.r, dd = dx * dx + dy * dy; if (dd < R * R && dd > 1e-4) { const d = Math.sqrt(dd); this.neu(dx / d, dy / d, R - d, q.belag); } continue; }
      const a = P[q.i - 1], b = P[q.i], ex = b[0] - a[0], ey = b[1] - a[1], l = ex * ex + ey * ey; if (l < 1e-9) continue; const wx = x - a[0], wy = y - a[1], L = Math.sqrt(l), sx = -ey / L, sy = ex / L, seite = wx * sx + wy * sy; if (seite > r || seite < (ey < -3 * ex ? -.1 : -.5)) continue; /* Abrisskante: wer steil von unten kommt, darf nicht von hinten hindurchgeschoben werden */ const u = klemm((wx * ex + wy * ey) / l, 0, 1);
      if (seite < 0) { if (u > 0 && u < 1) this.neu(sx, sy, r - seite, a[2]); continue; } const dx = wx - ex * u, dy = wy - ey * u, d = Math.sqrt(dx * dx + dy * dy); if (d >= r) continue; if (d < 1e-6) this.neu(sx, sy, r, a[2]); else this.neu(dx / d, dy / d, r - d, a[2]);
    }
    for (const w of this.wippen) { if (Math.abs(x - w.x) > w.l + r) continue; const c = Math.cos(w.a), s = Math.sin(w.a), u = klemm((x - w.x) * c + (y - w.y) * s, -w.l, w.l), v = -(x - w.x) * s + (y - w.y) * c - w.d; if (v < -.25 || v > r) continue; const rx = u * c - s * w.d, ry = u * s + c * w.d; let nx = x - w.x - rx, ny = y - w.y - ry, d = Math.hypot(nx, ny); if (v < 0 || d < 1e-5) { nx = -s; ny = c; d = v; } else { nx /= d; ny /= d; } if (d >= r) continue; const q = this.neu(nx, ny, r - d, 'holz'), kn = rx * ny - ry * nx; q.vx = -w.w * ry; q.vy = w.w * rx; q.inv = kn * kn / w.I; q.koerper = w; q.rx = rx; q.ry = ry; }
    for (const b of this.bruecken) { if (x < b.x0 - r || x > b.x1 + r) continue; const d = (b.x1 - b.x0) / b.n, i0 = klemm(Math.floor((x - r - b.x0) / d), 0, b.n - 1), i1 = klemm(Math.floor((x + r - b.x0) / d), 0, b.n - 1); let bd = 1e9, bi = -1, bu = 0, nx = 0, ny = 1;
      for (let i = i0; i <= i1; i++) { const ax = b.x0 + i * d, ay = b.Y[i], ey = b.Y[i + 1] - ay, l = d * d + ey * ey, L = Math.sqrt(l), u = klemm(((x - ax) * d + (y - ay) * ey) / l, 0, 1), dx = x - ax - d * u, dy = y - ay - ey * u, v = (-(x - ax) * ey + (y - ay) * d) / L; if (v < -.35) continue; const e = Math.sqrt(dx * dx + dy * dy), dd = v < 0 ? -e : e; if (dd < bd) { bd = dd; bi = i; bu = u; if (v < 0 || e < 1e-6) { nx = -ey / L; ny = d / L; } else { nx = dx / e; ny = dy / e; } } }
      if (bi >= 0 && bd < r) { const q = this.neu(nx, ny, r - bd, 'holz'); q.vy = b.V[bi] * (1 - bu) + b.V[bi + 1] * bu; q.inv = ((1 - bu) ** 2 + bu ** 2) / 10 * Math.abs(ny); q.koerper = b; q.i = bi; q.u = bu; } }
    return this.n;
  }
  neu(nx, ny, t, belag) { const q = this.treffer[this.n < 11 ? this.n++ : 11]; q.nx = nx; q.ny = ny; q.t = t; q.vx = q.vy = q.inv = 0; q.koerper = null; q.belag = belag; return q; }
}
/** Gegenstoß auf Wippe oder Brücke */
function gegen(q, jx, jy) { const k = q.koerper; if (!k) return; if (k.V) { if (q.i > 0) k.V[q.i] += jy * (1 - q.u) / 10; if (q.i + 1 < k.n) k.V[q.i + 1] += jy * q.u / 10; } else k.w += (q.rx * jy - q.ry * jx) / k.I; }

// Gleise: Schotterbett, Schienen, Schwellen, Fahrdraht, Prellböcke, Bahnsteige, Übergänge. Läuft im Worker; uebergaenge() auch im Hauptfaden.
import { B, X0, Z0, TILE, NTX, NTZ, zufall } from './roads-bau.js';
import { HUB, unterirdisch } from './roads-net.js';
const SCHIENE = .17, BETT = 1.72;
const id = (x, z) => { const i = Math.floor((x - X0) / TILE), j = Math.floor((z - Z0) / TILE); return i < 0 || j < 0 || i >= NTX || j >= NTZ ? -1 : j * NTX + i; };

/** Streifen quer zum Gleis, in denen Schotter auf höheres Gelände gelegt wird */
const AUFLAGE = [BETT, 1.27, .84, -.84, -1.27, -BETT];

export class Gleise {
  constructor(rail) {
    this.rail = rail; this.kreise = []; this.l = (rail.lines ?? []).filter((l) => l.p.length > 5).map((l) => {
      const p = l.p, n = p.length / 3, f = { n, x: new Float64Array(n), y: new Float64Array(n), z: new Float64Array(n), s: new Float64Array(n), nx: new Float64Array(n), nz: new Float64Array(n), e: l.e, br: l.br, k: l.k, halle: l.halle, name: l.n };
      for (let i = 0; i < n; i++) { f.x[i] = p[i * 3]; f.y[i] = p[i * 3 + 1]; f.z[i] = p[i * 3 + 2]; if (i) f.s[i] = f.s[i - 1] + Math.hypot(f.x[i] - f.x[i - 1], f.z[i] - f.z[i - 1]); }
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = f.x[b] - f.x[a], dz = f.z[b] - f.z[a], q = Math.hypot(dx, dz) || 1; f.nx[i] = -dz / q; f.nz[i] = dx / q; } f.len = f.s[n - 1]; return f;
    });
    this.gr = new Map(); this.l.forEach((f, i) => { for (let k = 1; k < f.n; k++) { const m = Math.ceil((f.s[k] - f.s[k - 1]) / 8) || 1; for (let q = 0; q <= m; q++) { const x = f.x[k - 1] + (f.x[k] - f.x[k - 1]) * q / m, z = f.z[k - 1] + (f.z[k] - f.z[k - 1]) * q / m, w = Math.floor(x / 16) * 65536 + Math.floor(z / 16); let l = this.gr.get(w); if (!l) this.gr.set(w, l = []); if (!l.some((o) => o[0] === i && o[1] === k)) l.push([i, k]); } } });
    this.kach = Array.from({ length: NTX * NTZ }, () => new Set()); this.l.forEach((f, i) => { for (let s = 0; s <= f.len; s += 40) { const p = this.at(f, s), t = id(p[0], p[2]); if (t >= 0) this.kach[t].add(i); } const p = this.at(f, f.len), t = id(p[0], p[2]); if (t >= 0) this.kach[t].add(i); });
  }
  at(f, s, u = 0) { let a = 0, b = f.n - 1; if (s <= 0) b = 1; else if (s >= f.len) a = b - 1; else while (b - a > 1) { const m = a + b >> 1; if (f.s[m] <= s) a = m; else b = m; } const t = Math.max(0, Math.min(1, (s - f.s[a]) / (f.s[b] - f.s[a] || 1))), r = 1 - t, nx = f.nx[a] * r + f.nx[b] * t, nz = f.nz[a] * r + f.nz[b] * t; return [f.x[a] * r + f.x[b] * t + nx * u, f.y[a] * r + f.y[b] * t, f.z[a] * r + f.z[b] * t + nz * u, nx, nz]; }
  /** nächstes Gleis: {f, i, d, u, s, y} */
  nah(x, z, max = 12, ohne = -1) {
    let best = null; const r = Math.ceil(max / 16), cx = Math.floor(x / 16), cz = Math.floor(z / 16);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const [i, k] of this.gr.get((cx + a) * 65536 + cz + b) ?? []) { if (i === ohne) continue; const f = this.l[i], ex = f.x[k] - f.x[k - 1], ez = f.z[k] - f.z[k - 1], l2 = ex * ex + ez * ez || 1e-9, t = Math.max(0, Math.min(1, ((x - f.x[k - 1]) * ex + (z - f.z[k - 1]) * ez) / l2)), dx = x - f.x[k - 1] - ex * t, dz = z - f.z[k - 1] - ez * t, d = Math.hypot(dx, dz); if (d < max && (!best || d < best.d)) best = { f, i, d, u: -ez * dx + ex * dz > 0 ? d : -d, s: f.s[k - 1] + Math.sqrt(l2) * t, y: f.y[k - 1] + (f.y[k] - f.y[k - 1]) * t, dx: ex / Math.sqrt(l2), dz: ez / Math.sqrt(l2) }; }
    return best;
  }
  stationen(f, max, winkel = .9995) { const r = [0]; let l = 0; for (let k = 1; k < f.n; k++) { const last = k === f.n - 1; if (!last && f.s[k + 1] - f.s[l] < max && f.nx[k] * f.nx[l] + f.nz[k] * f.nz[l] > winkel) continue; const a = r[r.length - 1], n = Math.max(1, Math.ceil((f.s[k] - a) / max)); for (let q = 1; q <= n; q++) r.push(a + (f.s[k] - a) * q / n); l = k; } return r; }

  /** Schotterbett (M: Fläche), Schienen (S: Bau), Schwellen (Liste), eine Kachel */
  kachel(T, bau, M, S, schw, draht) {
    for (const i of this.kach[T] ?? []) {
      const f = this.l[i], g = bau.g, alt = f.k === 'main' ? 0 : f.k === 'siding' ? .45 : 1, St = this.stationen(f, 9), ton = 132 - alt * 26 + (zufall(i, 5) - .5) * 14; let v = null;
      for (const s of St) {
        const p = this.at(f, s), yb = p[1] - SCHIENE - .03, q = { s, p, yb, r: [], hoch: [0, 0, 0, 0, 0] };
        for (const g0 of [1, -1]) { const nb = f.br ? null : this.nah(p[0] + p[3] * g0 * 3, p[2] + p[4] * g0 * 3, 1.6, i), gy = g.y(p[0] + p[3] * g0 * 2.3, p[2] + p[4] * g0 * 2.3), h = Math.max(.12, yb - gy); q.r.push(f.br ? null : [BETT, nb ? BETT + .7 : BETT + Math.min(3.5, h * 1.5 + .15), nb ? yb - .12 : Math.min(gy, yb) - .06]); }
        if (!f.br) { const y = AUFLAGE.map((u) => g.y(p[0] + p[3] * u, p[2] + p[4] * u)); for (let j = 0; j < 5; j++) { const o = Math.max(y[j], y[j + 1]); q.hoch[j] = o > yb - .012 && Math.min(y[j], y[j + 1]) < p[1] - .03; } } // Gelände höher als das Bett (Bahnsteigkante, Hof): dort Schotter auflegen
        if (v && id((v.p[0] + p[0]) / 2, (v.p[2] + p[2]) / 2) === T) {
          const P = (o, u, y) => [o.p[0] + o.p[3] * u, o.p[2] + o.p[4] * u, u, o.s, y], w = Math.atan2(p[2] - v.p[2], p[0] - v.p[0]);
          M.art(B.SCHOTTER, f.halle ? 0 : 1, BETT, ton, 0, 0, alt * 255, w); bau.platte(M, [P(v, BETT, v.yb), P(v, -BETT, v.yb), P(q, -BETT, q.yb), P(q, BETT, q.yb)]);
          if (!f.br) { const R = AUFLAGE; M.art(B.SCHOTTER, 0, 0, ton - 4, 0, 0, alt * 255, w); for (let j = 0; j < 5; j++) if (v.hoch[j] || q.hoch[j]) bau.decke(M, [P(v, R[j], .02), P(v, R[j + 1], .02), P(q, R[j + 1], .02), P(q, R[j], .02)]); }
          if (!f.br) { M.art(B.SCHOTTER, 0, 0, ton - 8, 0, 0, alt * 255, w); for (const [k, g0] of [[0, 1], [1, -1]]) { const a = v.r[k], b = q.r[k]; if (a && b) schraeg(M, P(v, a[0] * g0, v.yb), P(v, a[1] * g0, a[2]), P(q, b[1] * g0, b[2]), P(q, b[0] * g0, q.yb), g0); } }
        } v = q;
      }
      // Schienen: Kopf blank (Hauptgleis) bis rostig (Anschlussgleis)
      const R = this.stationen(f, 14, .99985), kopf = alt === 0 ? ['#a9a7a2', .95] : alt < 1 ? ['#8f8578', .7] : ['#6f5240', .25]; let a = null;
      for (const s of R) { const c = this.at(f, s); if (a && id((a[0] + c[0]) / 2, (a[2] + c[2]) / 2) === T) for (const u of [-.7525, .7525]) schiene(S, a, c, u, kopf); a = c; }
      if (!f.halle) for (let s = .3; s < f.len; s += .6) { const p = this.at(f, s); if (id(p[0], p[2]) === T) schw.push(p[0], p[1] - SCHIENE, p[2], Math.atan2(p[3], p[4]) + Math.PI / 2); }
      // Prellbock am stumpfen Ende
      for (const s of [0, f.len]) { const p = this.at(f, s); if (id(p[0], p[2]) !== T || f.br || Math.abs(p[0]) > 5105 || p[2] < -4080 || p[2] > 3570) continue; const nb = this.nah(p[0], p[2], 2.2, i); if (nb) continue; prellbock(S, p, s ? 1 : -1); }
    }
    if (draht) for (const m of this.masten()) if (id(m.x, m.z) === T) { mast(S, m, draht); if (m.art === 'mast') this.kreise.push(m.x, m.z, .2, m.y - 2, m.y + 7); }
  }
  /** Fahrleitung: Maste, Ausleger, Joche; einmal für das ganze Netz geplant */
  masten() {
    if (this.ma) return this.ma; const out = this.ma = [], joch = [], frei = (x, z, i) => !this.nah(x, z, 2.6, i) && !this.sperre?.(x, z), seiten = (p, i) => [1, -1].some((g) => frei(p[0] + p[3] * 3.35 * g, p[2] + p[4] * 3.35 * g, i));
    this.l.forEach((f, i) => { if (!f.e) return; let s = Math.min(8, f.len / 2) + zufall(i) * 10; const n = Math.max(1, Math.round((f.len - 6) / 58)), d = (f.len - 2 * Math.min(8, f.len / 2)) / n; let vor = null, seite = 0;
      for (let k = 0; k <= n; k++) { s = Math.min(8, f.len / 2) + d * k; let p = this.at(f, s); if (!f.br && this.sperre && [1, -1].some((g) => this.sperre(p[0] + p[3] * 3.35 * g, p[2] + p[4] * 3.35 * g)) && !seiten(p, i)) for (const u of [4, -4, 8, -8, 12, -12]) { if (s + u < 1 || s + u > f.len - 1) continue; const q = this.at(f, s + u); if (seiten(q, i)) { p = q; break; } } const y = p[1]; let halt = null; if (f.br) halt = { x: 0 }; const zz = (k & 1 ? .28 : -.28), kopf = { x: p[0] + p[3] * zz, y: y + 5.5, z: p[2] + p[4] * zz };
        if (joch.some((j) => Math.hypot(j.x - p[0], j.z - p[2]) < 24)) { const j = joch.find((q) => Math.hypot(q.x - p[0], q.z - p[2]) < 24), dx = j.bx - j.ax, dz = j.bz - j.az, l = Math.hypot(dx, dz), px = (p[0] - j.ax) * dx / l + (p[2] - j.az) * dz / l; if (px > 1 && px < l - 1 && Math.abs((p[0] - j.ax) * -dz / l + (p[2] - j.az) * dx / l) < 24) { const qx = j.ax + dx / l * px, qz = j.az + dz / l * px, q = this.nah(qx, qz, 6); if (q && q.i === i) { kopf.x = qx; kopf.z = qz; kopf.y = q.y + 5.5; out.push({ art: 'haenger', x: qx, z: qz, y: j.y, tief: q.y + 6.9 }); halt = j; } } }
        if (!halt) for (const g of seite ? [seite, -seite] : [1, -1]) { const u = 3.35 * g, x = p[0] + p[3] * u, z = p[2] + p[4] * u; if (!frei(x, z, i)) continue; out.push({ art: 'mast', x, z, y: y - .5, kopf, g, nx: p[3], nz: p[4], gy: y }); halt = 1; seite = g; break; }
        if (!halt) { const e = [1, -1].map((g) => { for (let u = 4; u < 34; u += .6) { const x = p[0] + p[3] * u * g, z = p[2] + p[4] * u * g; if (!this.nah(x, z, 2.7) && !this.sperre?.(x, z)) return [x, z]; } return null; }); if (e[0] && e[1]) { const j = { art: 'joch', x: p[0], z: p[2], ax: e[1][0], az: e[1][1], bx: e[0][0], bz: e[0][1], y: y + 8.2, u: y - .5 }; joch.push(j); out.push(j, { art: 'haenger', x: kopf.x, z: kopf.z, y: j.y, tief: y + 6.9 }); halt = j; } }
        if (vor && halt !== undefined) out.push({ art: 'draht', x: (vor.x + kopf.x) / 2, z: (vor.z + kopf.z) / 2, a: vor, b: kopf }); vor = kopf; } }); return out;
  }
  /** Fernbild: nur Bett mit gemalten Schienen */
  fern(bau, zu) { for (const f of this.l) { const St = this.stationen(f, 30, .998); let v = null; for (const s of St) { const p = this.at(f, s); if (v) { const M = zu((v[0] + p[0]) / 2, (v[2] + p[2]) / 2); M.art(B.SCHOTTER, 1, 2.1, 122, 0, 0, 0, Math.atan2(p[2] - v[2], p[0] - v[0])); const P = (o, u, s0) => [o[0] + o[3] * u, o[2] + o[4] * u, u, s0, o[1] - .12]; bau.platte(M, [P(v, 2.1, v.s), P(v, -2.1, v.s), P(p, -2.1, s), P(p, 2.1, s)]); } v = p; v.s = s; } } }

  /** Bahnsteige einer Kachel */
  bahnsteige(T, bau, M, S, Ta, atlas, moebel) {
    (this.rail.platforms ?? []).forEach((b, nr) => {
      const p = b.p, n = p.length / 2; let cx = 0, cz = 0, A = 0; for (let i = 0; i < n; i++) { cx += p[i * 2] / n; cz += p[i * 2 + 1] / n; const j = (i + 1) % n; A += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } if (id(cx, cz) !== T) return;
      const P = []; for (let i = 0; i < n; i++) P.push([p[i * 2], p[i * 2 + 1]]); if (A < 0) P.reverse(); const y = b.y + (b.h ?? .55); // jetzt im (x,z)-Bild positiv umlaufend: innen liegt rechts der Laufrichtung (-dz, dx)
      let L = 0, ex = 1, ez = 0; for (let i = 0; i < n; i++) { const q = P[(i + 1) % n], d = Math.hypot(q[0] - P[i][0], q[1] - P[i][1]); if (d > L) { L = d; ex = (q[0] - P[i][0]) / d; ez = (q[1] - P[i][1]) / d; } } const w = Math.atan2(ez, ex), uv = (x, z) => [(x - cx) * -ez + (z - cz) * ex, (x - cx) * ex + (z - cz) * ez];
      M.art(B.PLATTE, 0, 0, 134, 0, 0, 0, w); const I = ohren(P); for (const t of I) bau.platte(M, t.map((k) => [P[k][0], P[k][1], ...uv(P[k][0], P[k][1]), y]));
      for (let i = 0; i < n; i++) { const a = P[i], c = P[(i + 1) % n], d = Math.hypot(c[0] - a[0], c[1] - a[1]); if (d < .05) continue; const dx = (c[0] - a[0]) / d, dz = (c[1] - a[1]) / d, ix = -dz, iz = dx, gleis = this.nah((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, 2.4), g0 = Math.min(bau.g.y(a[0], a[1]), bau.g.y(c[0], c[1]), b.y - .6) - .3;
        M.art(B.BORD, 0, 0, 118, 0, 0, 0, w); bau.wand(M, [c[0], c[1], d, y, g0], [a[0], a[1], 0, y, g0], true);
        if (gleis && d > 6) { const st = (u0, u1, belag, stil, ton, h, x = 0) => { M.art(belag, stil, 0, ton, 0, x, 0, Math.atan2(dz, dx)); const q = (o, u, s) => [o[0] + ix * u, o[1] + iz * u, u, s, y + h]; bau.platte(M, [q(a, u0, 0), q(a, u1, 0), q(c, u1, d), q(c, u0, d)]); }; st(0, .34, B.BORD, 0, 142, .004); st(.72, .84, B.FARBE, 0, 128, .006); st(.9, 1.2, B.KLEIN, 0, 176, .004); } }
      moebel?.({ b, nr, cx, cz, ex, ez, L, y, P });
    });
  }
}
function schraeg(M, a, b, c, d, g) { const P = g > 0 ? [a, d, c, b] : [a, b, c, d], n = [0, 0, 0], u = [P[1][0] - P[0][0], P[1][4] - P[0][4], P[1][1] - P[0][1]], v = [P[3][0] - P[0][0], P[3][4] - P[0][4], P[3][1] - P[0][1]]; n[0] = u[1] * v[2] - u[2] * v[1]; n[1] = u[2] * v[0] - u[0] * v[2]; n[2] = u[0] * v[1] - u[1] * v[0]; let l = Math.hypot(...n) || 1; if (n[1] < 0) { P.reverse(); l = -l; } const i = P.map((p) => M.v(p[0], p[4], p[1], n[0] / l, n[1] / l, n[2] / l, p[2], p[3])); M.t(i[0], i[1], i[2]); M.t(i[0], i[2], i[3]); }
function schiene(S, a, c, u, kopf) {
  const P = (p, q, h) => [p[0] + p[3] * q, p[1] + h, p[2] + p[4] * q], w = .036, i = (p, q, h, n) => S.v(...P(p, q, h), ...n), O = [0, 1, 0], R = [a[3], 0, a[4]], L = [-a[3], 0, -a[4]]; let q;
  S.farbe(...kopf); q = [i(a, u + w, 0, O), i(c, u + w, 0, O), i(c, u - w, 0, O), i(a, u - w, 0, O)]; S.t(q[0], q[1], q[2]); S.t(q[0], q[2], q[3]);
  S.farbe('#6a4a38', .12); for (const g of [1, -1]) { const n = g > 0 ? R : L; q = [i(a, u + w * g, 0, n), i(c, u + w * g, 0, n), i(c, u + .06 * g, -SCHIENE, n), i(a, u + .06 * g, -SCHIENE, n)]; if (g > 0) { S.t(q[0], q[2], q[1]); S.t(q[0], q[3], q[2]); } else { S.t(q[0], q[1], q[2]); S.t(q[0], q[2], q[3]); } }
}
function prellbock(S, p, r) { const dx = p[4] * r, dz = -p[3] * r, w = Math.atan2(-dz, dx) - Math.PI / 2, at = (t, u, h) => [p[0] - dx * t + p[3] * u, p[1] + h, p[2] - dz * t + p[4] * u]; S.farbe('#7a3b2b', .2); for (const u of [-.75, .75]) { S.balken(at(.4, u, -.1), at(.4, u, 1.05), .14, .14); S.balken(at(2.4, u, -.05), at(.45, u, 1), .1, .12); } S.farbe('#b8322a', .2).balken(at(.3, -1.25, .98), at(.3, 1.25, .98), .16, .34, ''); S.farbe('#e9e6dc', .2); for (const u of [-.8, 0, .8]) S.balken(at(.38, u - .14, .98), at(.38, u + .14, .98), .05, .35, ''); return w; }
function mast(S, m, draht) {
  const seg = (a, b) => draht.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  if (m.art === 'draht') { const { a, b } = m, L = Math.hypot(b.x - a.x, b.z - a.z), N = Math.max(4, Math.min(8, Math.round(L / 8))), P = (t, h) => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + h, a.z + (b.z - a.z) * t], sag = (t) => 1.4 - 4 * .95 * Math.min(1, L / 58) ** 2 * t * (1 - t); seg(P(0, 0), P(1, 0)); for (let k = 0; k < N; k++) { seg(P(k / N, sag(k / N)), P((k + 1) / N, sag((k + 1) / N))); if (k) seg(P(k / N, 0), P(k / N, sag(k / N))); } return; }
  if (m.art === 'haenger') { S.farbe('#7d868a', .5).stab([m.x, m.tief - .15, m.z], [m.x, m.y, m.z], .045, .045, 4); return; }
  if (m.art === 'joch') { S.farbe('#8b9294', .45); const dx = m.bx - m.ax, dz = m.bz - m.az, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l; for (const [x, z] of [[m.ax, m.az], [m.bx, m.bz]]) S.stab([x, m.u - .8, z], [x, m.y + .6, z], .19, .13, 7, true); for (const h of [-.35, .35]) S.balken([m.ax, m.y + h, m.az], [m.bx, m.y + h, m.bz], .09, .09); const n = Math.round(l / 1.4); for (let k = 0; k < n; k++) { const a = l * k / n, b = l * (k + 1) / n, h = k & 1 ? .35 : -.35; S.balken([m.ax + ux * a, m.y + h, m.az + uz * a], [m.ax + ux * b, m.y - h, m.az + uz * b], .05, .05); } return; }
  const k = m.kopf; S.farbe('#a7a59c', .08).stab([m.x, m.y - .8, m.z], [m.x, m.gy + 7.9, m.z], .2, .13, 7, true); S.farbe('#7d868a', .5); const at = (t, h) => [m.x + (k.x - m.x) * t, m.gy + h, m.z + (k.z - m.z) * t]; S.stab(at(0, 6.1), at(.97, 6.95), .035, .035, 4); S.stab(at(0, 7.3), at(.97, 6.95), .025, .025, 4); S.stab(at(.36, 6.4), at(1.02, 5.62), .025, .025, 4); S.farbe('#7a4a34', .3).stab(at(.05, 6.14), at(.16, 6.24), .07, .07, 6);
}
/** einfache Ohrenzerlegung; P positiv umlaufend im (x,z)-Bild */
export function ohren(P) { const I = P.map((_, i) => i), out = [], kr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let w = 0; while (I.length > 3 && w < 2 * I.length + 5) { let ok = false; for (let i = 0; i < I.length; i++) { const a = I[(i + I.length - 1) % I.length], b = I[i], c = I[(i + 1) % I.length], k = kr(P[a], P[b], P[c]); if (k < -1e-9) continue; if (k > 1e-6 && I.some((q) => q !== a && q !== b && q !== c && kr(P[a], P[b], P[q]) >= -1e-9 && kr(P[b], P[c], P[q]) >= -1e-9 && kr(P[c], P[a], P[q]) >= -1e-9)) continue; if (k > 1e-6) out.push([a, b, c]); I.splice(i, 1); ok = true; break; } if (!ok) { I.splice(0, 1); w += 3; } } if (I.length === 3) out.push([I[0], I[1], I[2]]); return out; }

/** Kreuzungen von Wegen mit Gleisen auf gleicher Höhe. Setzt net.huebe[i] = [{s, y, p}] (Fahrbahn auf Schienenhöhe) und liefert die Übergänge. */
export function uebergaenge(net, gl) {
  const treffer = []; net.edges.forEach((e, i) => { if (e.br || unterirdisch(e)) return; const p = e.p; let s0 = 0; for (let k = 2; k < p.length; k += 2) { const ax = p[k - 2], az = p[k - 1], bx = p[k], bz = p[k + 1], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 12) || 1, seen = new Set(); for (let q = 0; q <= n; q++) { const x = ax + (bx - ax) * q / n, z = az + (bz - az) * q / n, cx = Math.floor(x / 16), cz = Math.floor(z / 16); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of gl.gr.get((cx + a) * 65536 + cz + b) ?? []) { const key = t[0] * 10000 + t[1]; if (seen.has(key)) continue; seen.add(key); const f = gl.l[t[0]]; if (f.br) continue; const o = schnitt(ax, az, bx, bz, f.x[t[1] - 1], f.z[t[1] - 1], f.x[t[1]], f.z[t[1]]); if (o) treffer.push({ i, e, s: s0 + L * o[0], x: ax + (bx - ax) * o[0], z: az + (bz - az) * o[0], y: f.y[t[1] - 1] + (f.y[t[1]] - f.y[t[1] - 1]) * o[1], f, gi: t[0], dx: f.x[t[1]] - f.x[t[1] - 1], dz: f.z[t[1]] - f.z[t[1] - 1], sin: 0 }); } } s0 += L; } });
  net.huebe = {}; const gruppen = []; treffer.sort((a, b) => a.i - b.i || a.s - b.s);
  for (const t of treffer) { const l = Math.hypot(t.dx, t.dz) || 1; t.dx /= l; t.dz /= l; const g = gruppen[gruppen.length - 1]; if (g && g.i === t.i && t.s - g.s1 < 14) { g.s1 = t.s; g.t.push(t); } else gruppen.push({ i: t.i, e: t.e, s0: t.s, s1: t.s, t: [t] }); }
  for (const g of gruppen) { const f = net.frame(g.i), k = f.len / (net.edges[g.i].len || f.len); g.s = (g.s0 + g.s1) / 2 * k; g.x = g.t.reduce((a, t) => a + t.x, 0) / g.t.length; g.z = g.t.reduce((a, t) => a + t.z, 0) / g.t.length; g.dx = g.t[0].dx; g.dz = g.t[0].dz; const p = net.punkt(f, g.s, 0), q = net.punkt(f, Math.min(f.len, g.s + 1), 0), r = net.punkt(f, Math.max(0, g.s - 1), 0), ex = q[0] - r[0], ez = q[1] - r[1], el = Math.hypot(ex, ez) || 1; g.sin = Math.max(.35, Math.abs((ex * g.dz - ez * g.dx) / el)); g.p = (g.s1 - g.s0) / 2 + (1.6 + g.e.w * .5 * Math.sqrt(1 - Math.min(1, g.sin) ** 2)) / g.sin; g.pt = g.t.map((t) => ({ s: t.s * k, y: t.y })); g.wx = ex / el; g.wz = ez / el; g.f0 = p; (net.huebe[g.i] ??= []).push(g); }
  return gruppen;
}
function schnitt(ax, az, bx, bz, cx, cz, dx, dz) { const rx = bx - ax, rz = bz - az, sx = dx - cx, sz = dz - cz, d = rx * sz - rz * sx; if (Math.abs(d) < 1e-9) return null; const t = ((cx - ax) * sz - (cz - az) * sx) / d, u = ((cx - ax) * rz - (cz - az) * rx) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null; }
/** Zusatzhöhe der Fahrbahn über dem Gelände an einem Übergang (sonst 0). grund = Geländehöhe dort */
export function hub(net, i, s, grund) { let h = 0; for (const g of net.huebe?.[i] ?? []) { const d = Math.abs(s - g.s) - g.p; if (d > 9) continue; let a = g.pt[0], b = a; for (const q of g.pt) { if (q.s <= s) a = q; b = q; if (q.s >= s) break; } const y = a === b || b.s === a.s ? a.y : a.y + (b.y - a.y) * Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s))), t = d <= 0 ? 1 : 1 - d / 9; h = Math.max(h, (y - .015 - grund - HUB) * (t * t * (3 - 2 * t))); } return h; }
/** Fußwege, die auf Bahnsteigen oder längs im Gleisbett verlaufen, nicht zeichnen (e.aus): der Bahnsteig ist schon der Weg, und auf dem tieferen Gelände schienen sie neben den Schienen durch. */
export function bahnsteigWege(roads, g) {
  const P = (g.rail.platforms ?? []).map((b) => { const p = b.p, x = p.filter((_, k) => !(k & 1)), z = p.filter((_, k) => k & 1); return [p, Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)]; });
  const drauf = (x, z) => P.some(([p, x0, x1, z0, z1]) => { if (x < x0 || x > x1 || z < z0 || z > z1) return false; let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; });
  return { ...roads, edges: roads.edges.map((e) => { if (e.c < 8 || e.br || e.tu) return e; const p = e.p; let n = 0, m = 0;
    for (let k = 2; k < p.length; k += 2) { const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1], L = Math.hypot(dx, dz), q = Math.max(1, Math.round(L)); for (let j = 0; j < q; j++) { const x = p[k - 2] + dx * (j + .5) / q, z = p[k - 1] + dz * (j + .5) / q; n++; if (drauf(x, z)) { m++; continue; } const t = g.nah(x, z, 2 + e.w / 2); if (t && Math.abs(dx * t.dx + dz * t.dz) > .9 * L) m++; } }
    return m > n * .6 ? { ...e, aus: 1 } : e; }) };
}

// Straßennetz als Fläche, ohne three.js: geglättete Bänder, Kreuzungsecken, Bordsteine. Läuft im Worker (Netzbau) und im Hauptfaden (ctx.roads.height).
// Blick "nach außen" = vom Knoten weg. rechts von (dx,dz) ist (-dz,dx), weil z nach Süden zeigt.
import { AMPEL, SCHRANKE } from './roads-osm.js';
export const HUB = .04, BORD = .12, AUSSEN = .055, TIEF = .03, RAMPE = 1.1, AUFFAHRT = 7;
const D = Math.PI / 180;
export const gehbreite = (c) => c <= 2 ? 2 : 1.7;

/** Ecken einer Linie ausrunden; gibt [x,z,y|0,...] zurück. Lange Geraden bleiben gerade. */
function runden(p, y) {
  const n = p.length / 2, out = [p[0], p[1], y ? y[0] : 0];
  for (let i = 1; i < n - 1; i++) {
    const x = p[i * 2], z = p[i * 2 + 1], ax = p[i * 2 - 2] - x, az = p[i * 2 - 1] - z, bx = p[i * 2 + 2] - x, bz = p[i * 2 + 3] - z, la = Math.hypot(ax, az), lb = Math.hypot(bx, bz), yy = y ? y[i] : 0;
    if (la < .01 || lb < .01) continue;
    const w = Math.PI - Math.acos(Math.max(-1, Math.min(1, (ax * bx + az * bz) / la / lb)));
    if (w < 1.5 * D) { out.push(x, z, yy); continue; }
    const t = Math.min(5, la * .46, lb * .46), k = Math.min(7, Math.ceil(w / (5 * D)) + 1), ya = y ? y[i - 1] : 0, yb = y ? y[i + 1] : 0;
    const Ax = x + ax / la * t, Az = z + az / la * t, Bx = x + bx / lb * t, Bz = z + bz / lb * t, Ya = yy + (ya - yy) * t / la, Yb = yy + (yb - yy) * t / lb;
    for (let j = 0; j <= k; j++) { const q = j / k, a = (1 - q) * (1 - q), b = 2 * q * (1 - q), c = q * q; out.push(a * Ax + b * x + c * Bx, a * Az + b * z + c * Bz, a * Ya + b * yy + c * Yb); }
  }
  out.push(p[p.length - 2], p[p.length - 1], y ? y[n - 1] : 0); return out;
}

export class Netz {
  /** roads = Inhalt von roads.json (names, nodes, edges) */
  constructor(roads) {
    this.edges = richten(roads); this.nodes = roads.nodes; this.names = roads.names; this.fr = []; this.kn = []; this.ar = []; this.bg = new Map(); this.af = new Map();
    this.adj = Array.from({ length: roads.nodes.length / 2 }, () => []);
    this.edges.forEach((e, i) => { if (unterirdisch(e)) return; this.adj[e.a].push([i, 1]); this.adj[e.b].push([i, 0]); }); this.ringe = this._ringe();
  }
  /** Kanten in Kreisverkehren: kurze, runde Einbahnschleifen gegen den Uhrzeigersinn */
  _ringe() {
    const R = new Map(), E = this.edges, aus = (n) => this.adj[n].filter(([i, vor]) => vor && E[i].ow && E[i].c <= 5).map((q) => q[0]);
    E.forEach((e, i) => { if (!e.ow || e.c > 5 || R.has(i)) return; let weg = [i], n = e.b, ok = false; while (weg.length < 14) { const l = aus(n); if (!l.length) break; let k = l[0]; if (l.length > 1) { const p = E[weg[weg.length - 1]].p, m = p.length, dx = p[m - 2] - p[m - 4], dz = p[m - 1] - p[m - 3]; k = l.reduce((b, q) => { const o = E[q].p, w = Math.atan2(dx * (o[3] - o[1]) - dz * (o[2] - o[0]), dx * (o[2] - o[0]) + dz * (o[3] - o[1])); return !b || w < b[1] ? [q, w] : b; }, null)[0]; } if (k === i) { ok = true; break; } if (weg.includes(k)) break; weg.push(k); n = E[k].b; if (n === e.a) { ok = true; break; } }
      if (!ok) return; let A = 0, U = 0, x = 0, z = 0, m = 0; for (const k of weg) { const p = E[k].p; for (let q = 2; q < p.length; q += 2) { A += p[q - 2] * p[q + 1] - p[q] * p[q - 1]; U += Math.hypot(p[q] - p[q - 2], p[q + 1] - p[q - 1]); x += p[q]; z += p[q + 1]; m++; } } A /= -2; if (U < 28 || U > 230 || 4 * Math.PI * A < .8 * U * U) return; const o = { x: x / m, z: z / m, r: U / 2 / Math.PI, rund: true };
      for (let q = 0; q < 40; q++) { let gx = 0, gz = 0, r = 0, n = 0; for (const k of weg) for (let j = 0; j < E[k].p.length; j += 2) { r += Math.hypot(E[k].p[j] - o.x, E[k].p[j + 1] - o.z); n++; } r /= n; for (const k of weg) for (let j = 0; j < E[k].p.length; j += 2) { const dx = E[k].p[j] - o.x, dz = E[k].p[j + 1] - o.z, d = Math.hypot(dx, dz) || 1; gx += dx / d * (d - r); gz += dz / d * (d - r); } o.x += gx / n * 1.6; o.z += gz / n * 1.6; o.r = r; }
      for (const k of weg) for (let j = 0; j < E[k].p.length; j += 2) if (Math.abs(Math.hypot(E[k].p[j] - o.x, E[k].p[j + 1] - o.z) - o.r) > 1.8) o.rund = false; for (const k of weg) R.set(k, o); }); return R;
  }
  /** Stützpunkte einer Kante; in runden Kreisverkehren auf dem Bogen verdichtet */
  linie(i) {
    const e = this.edges[i], R = this.ringe.get(i); if (!R?.rund || e.y) return e.p; if (this.bg.has(i)) return this.bg.get(i); const p = e.p, o = [p[0], p[1]];
    for (let k = 2; k < p.length; k += 2) { const a = Math.atan2(p[k - 1] - R.z, p[k - 2] - R.x), ra = Math.hypot(p[k - 1] - R.z, p[k - 2] - R.x), rb = Math.hypot(p[k + 1] - R.z, p[k] - R.x); let d = Math.atan2(p[k + 1] - R.z, p[k] - R.x) - a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; const n = Math.max(1, Math.ceil(Math.abs(d) / (8 * D))); for (let q = 1; q < n; q++) { const w = a + d * q / n, r = ra + (rb - ra) * q / n; o.push(R.x + Math.cos(w) * r, R.z + Math.sin(w) * r); } o.push(p[k], p[k + 1]); }
    this.bg.set(i, o); return o;
  }
  /** Äste eines Knotens, nach Winkel sortiert (im Bild rechtsherum). Feld part = geradeste Fortsetzung. */
  arms(n) {
    if (this.ar[n]) return this.ar[n];
    const l = this.adj[n].map(([i, vor]) => {
      const e = this.edges[i], p = this.linie(i), m = p.length, g = (k) => vor ? [p[k * 2], p[k * 2 + 1]] : [p[m - 2 - k * 2], p[m - 1 - k * 2]], [x, z] = g(0);
      let k = 1, d = 0; while (k < m / 2 && (d = Math.hypot(g(k)[0] - x, g(k)[1] - z)) < .05) k++; k = Math.min(k, m / 2 - 1);
      const [x1, z1] = g(k); d = Math.hypot(x1 - x, z1 - z) || 1; let j = k; while (j < m / 2 - 1 && Math.hypot(g(j)[0] - x, g(j)[1] - z) < 4) j++; const [x2, z2] = g(j), r = !!(e.sw & 1), li = !!(e.sw & 2), w = gehbreite(e.c);
      return { i, e, vor, n, dx: (x1 - x) / d, dz: (z1 - z) / d, phi: Math.atan2(z2 - z, x2 - x), hw: e.w / 2, c: e.c, fahr: e.c <= 7, wr: (vor ? r : li) ? w : 0, wl: (vor ? li : r) ? w : 0, part: null };
    }).sort((a, b) => a.phi - b.phi);
    const c = []; for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) { const A = l[a], B = l[b]; if (A.fahr !== B.fahr || A.i === B.i) continue; const w = Math.PI - Math.acos(Math.max(-1, Math.min(1, A.dx * B.dx + A.dz * B.dz))); if (w < 48 * D) c.push([w + .13 * Math.abs(A.c - B.c) + (A.e.n !== B.e.n ? .25 : 0), A, B]); }
    for (const [, A, B] of c.sort((a, b) => a[0] - b[0])) if (!A.part && !B.part) { A.part = B; B.part = A; }
    const haupt = l.filter((a) => a.c <= 5); // Zufahrten kreuzen den Gehweg, statt ihn zu unterbrechen
    for (const a of l) a.zufahrt = a.fahr && a.c >= 6 && a.hw <= 2.9 && haupt.length >= 2;
    return this.ar[n] = l;
  }
  /** Band einer Kante: Stützpunkte mit Rechtsnormale (auf Gehrung), s, y. */
  frame(i) {
    if (this.fr[i]) return this.fr[i];
    const e = this.edges[i], q = runden(this.linie(i), e.y), n = q.length / 3, x = new Float64Array(n), z = new Float64Array(n), y = e.y ? new Float64Array(n) : null, s = new Float64Array(n), nx = new Float64Array(n), nz = new Float64Array(n);
    let m = 0; for (let k = 0; k < n; k++) { const X = q[k * 3], Z = q[k * 3 + 1]; if (m && Math.hypot(X - x[m - 1], Z - z[m - 1]) < .03) { if (k === n - 1) { x[m - 1] = X; z[m - 1] = Z; } continue; } x[m] = X; z[m] = Z; if (y) y[m] = q[k * 3 + 2]; m++; }
    for (let k = 1; k < m; k++) s[k] = s[k - 1] + Math.hypot(x[k] - x[k - 1], z[k] - z[k - 1]);
    for (let k = 0; k < m; k++) {
      let ax, az, bx, bz; if (k) { const l = s[k] - s[k - 1] || 1; ax = (x[k] - x[k - 1]) / l; az = (z[k] - z[k - 1]) / l; } if (k < m - 1) { const l = s[k + 1] - s[k] || 1; bx = (x[k + 1] - x[k]) / l; bz = (z[k + 1] - z[k]) / l; }
      if (!k) { const p = this.arms(e.a).find((a) => a.i === i && a.vor)?.part; ax = p ? -p.dx : bx; az = p ? -p.dz : bz; } if (k === m - 1) { const p = this.arms(e.b).find((a) => a.i === i && !a.vor)?.part; bx = p ? p.dx : ax; bz = p ? p.dz : az; }
      let tx = ax + bx, tz = az + bz; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const g = Math.min(1.5, 1 / Math.max(.5, tx * (k ? ax : bx) + tz * (k ? az : bz))); nx[k] = -tz * g; nz[k] = tx * g;
    }
    // Breitenwechsel ohne Kreuzung: das breitere Band läuft auf die Breite des schmaleren zu
    const h = e.w / 2, len = s[m - 1], enge = (n, vor) => { const F = this.arms(n).filter((a) => a.fahr), a = F.find((q) => q.i === i && q.vor === vor); return a && a.part && F.length === 2 && a.part.hw < h - .08 ? [a.part.hw, Math.min(len * .45, 3 + 8 * (h - a.part.hw))] : null; };
    return this.fr[i] = { i, e, n: m, x, z, y, s, nx, nz, len, h, enge0: e.za ? [e.za[0], Math.min(len * .45, e.za[1])] : e.c <= 7 ? enge(e.a, 1) : null, enge1: e.zb ? [e.zb[0], Math.min(len * .45, e.zb[1])] : e.c <= 7 ? enge(e.b, 0) : null };
  }
  /** halbe Fahrbahnbreite bei s */
  halb(f, s) { let h = f.h; const a = f.enge0, b = f.enge1; if (a && s < a[1]) h = a[0] + (h - a[0]) * Math.max(0, s) / a[1]; if (b && f.len - s < b[1]) h = Math.min(h, b[0] + (f.h - b[0]) * Math.max(0, f.len - s) / b[1]); return h; }
  /** Punkt auf dem Band: s Meter ab Anfang, u Meter rechts der Mitte. out: [x,z,y] */
  punkt(f, s, u, out = [0, 0, 0]) {
    if (f.enge0 || f.enge1) { const h = this.halb(f, s); if (h !== f.h) u = Math.abs(u) <= f.h ? u * h / f.h : u - Math.sign(u) * (f.h - h); }
    let a = 0, b = f.n - 1; if (s <= 0) b = 1; else if (s >= f.len) a = b - 1; else while (b - a > 1) { const m = a + b >> 1; if (f.s[m] <= s) a = m; else b = m; }
    const t = Math.max(0, Math.min(1, (s - f.s[a]) / (f.s[b] - f.s[a] || 1))), r = 1 - t; out[0] = f.x[a] * r + f.x[b] * t + (f.nx[a] * r + f.nx[b] * t) * u; out[1] = f.z[a] * r + f.z[b] * t + (f.nz[a] * r + f.nz[b] * t) * u; out[2] = f.y ? f.y[a] * r + f.y[b] * t : 0; return out;
  }
  /** Lage zu einem Band: d Abstand zur Mitte, u seitlich (rechts +), s */
  lage(f, x, z) {
    let b = 1e18, u = 0, s = 0, k = 0; for (let i = 1; i < f.n; i++) { const ex = f.x[i] - f.x[i - 1], ez = f.z[i] - f.z[i - 1], l2 = ex * ex + ez * ez || 1e-9, px = x - f.x[i - 1], pz = z - f.z[i - 1], t = Math.max(0, Math.min(1, (px * ex + pz * ez) / l2)), dx = px - ex * t, dz = pz - ez * t, d = dx * dx + dz * dz; if (d < b) { b = d; k = i; s = f.s[i - 1] + Math.sqrt(l2) * t; u = -ez * px + ex * pz; } }
    b = Math.sqrt(b); return { d: b, u: u < 0 ? -b : b, s, k };
  }
  aussen(a, t, lat, out) { const f = this.frame(a.i); return this.punkt(f, a.vor ? t : f.len - t, a.vor ? lat : -lat, out); }
  /** Ab welcher Entfernung vom Knoten liegt A's Rand (seitlich lat) außerhalb von B (halbe Breite hb)? */
  _frei(A, lat, B, hb) {
    const f = this.frame(B.i), max = Math.min(this.frame(A.i).len, 45), p = [0, 0, 0], drin = (t) => { this.aussen(A, t, lat, p); return this.lage(f, p[0], p[1]).d < hb - .02; };
    if (!drin(0)) return 0; let t = 0; while (t < max && drin(t)) t += .7; if (t >= max) return max; let a = t - .7, b = t; for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (drin(m)) a = m; else b = m; } return b;
  }
  _halbEnde(a) { const f = this.frame(a.i); return this.halb(f, a.vor ? 0 : f.len); }
  /** Ecke zwischen A (rechte Seite) und dem nächsten Ast B (linke Seite). I = Bordsteinlinie, O = Außenkante des Gehwegs. */
  ecke(A, B, geh) {
    const wa = geh ? A.wr : 0, wb = geh ? B.wl : 0, la = this.frame(A.i).len, lb = this.frame(B.i).len; const ha = this._halbEnde(A), hb = this._halbEnde(B); let ta = this._frei(A, A.hw, B, hb), tb = this._frei(B, -B.hw, A, ha);
    const P = [0, 0, 0], Q = [0, 0, 0], p0 = [0, 0, 0], p1 = [0, 0, 0]; let th = (B.phi - A.phi) / D; while (th <= 0) th += 360; const I = [], O = [], min = Math.min(A.c, B.c), max = Math.max(A.c, B.c);
    let r = max <= 2 ? 7 : max <= 3 ? (min <= 2 ? 6 : 4.5) : max <= 5 ? 3.5 : 2.5; if (A.hw < 2.4 && B.hw < 2.4) r = Math.min(r, 2.5);
    if (th < 178 && (ta > 0 || tb > 0 || th < 150)) {
      const zu = ta >= Math.min(la, 45) || tb >= Math.min(lb, 45); let tr = Math.min(r * Math.tan((180 - th) / 2 * D), r * 1.6); if (A.part === B) tr = Math.max(tr, 1.5, 3 * Math.abs(ha - hb));
      let to = 0, tp = 0; if (wa || wb) { to = this._frei(A, A.hw + wa, B, B.hw + wb); tp = this._frei(B, -B.hw - wb, A, A.hw + wa); }
      const ga = this.arms(A.n).length > 1 ? .48 : 1, ea = Math.min(Math.max(ta + tr, to), Math.max(ta, la * ga)), eb = Math.min(Math.max(tb + tr, tp), Math.max(tb, lb * ga)), n = A.part === B && th > 165 ? 2 : th > 120 ? 4 : 7;
      this.aussen(A, ta, A.hw, P); this.aussen(B, tb, -B.hw, Q); const kx = (P[0] + Q[0]) / 2, kz = (P[1] + Q[1]) / 2; this.aussen(A, to, A.hw + wa, P); this.aussen(B, tp, -B.hw - wb, Q); const ox = (P[0] + Q[0]) / 2, oz = (P[1] + Q[1]) / 2, bez = (L, a, x, z, b) => { for (let k = 0; k <= n; k++) { const q = k / n, u = (1 - q) * (1 - q), v = 2 * q * (1 - q), w = q * q; L.push(u * a[0] + v * x + w * b[0], u * a[1] + v * z + w * b[1]); } };
      bez(I, this.aussen(A, ea, A.hw, p0), kx, kz, this.aussen(B, eb, -B.hw, p1)); if (wa || wb) bez(O, this.aussen(A, ea, A.hw + wa, p0), ox, oz, this.aussen(B, eb, -B.hw - wb, p1));
      return { A, B, ea, eb, ta, tb, I, O, wa, wb, th, zu, aussen: false };
    }
    // Außenseite einer Biegung: Bogen um den Knoten
    const x = this.nodes[A.n * 2], z = this.nodes[A.n * 2 + 1]; this.aussen(A, 0, A.hw, P); this.aussen(B, 0, -B.hw, Q); const a0 = Math.atan2(P[1] - z, P[0] - x); let da = Math.atan2(Q[1] - z, Q[0] - x) - a0; while (da < -.05) da += 2 * Math.PI; if (da > 5.8) da = 0; const n = Math.max(1, Math.ceil(da / (14 * D))), ra = Math.hypot(P[0] - x, P[1] - z), rb = Math.hypot(Q[0] - x, Q[1] - z);
    for (let k = 0; k <= n; k++) { const q = k / n, w = a0 + da * q, r0 = ra + (rb - ra) * q, r1 = r0 + wa * ra / ha + (wb * rb / hb - wa * ra / ha) * q; I.push(x + Math.cos(w) * r0, z + Math.sin(w) * r0); if (wa || wb) O.push(x + Math.cos(w) * r1, z + Math.sin(w) * r1); }
    return { A, B, ea: 0, eb: 0, ta: 0, tb: 0, I, O, wa, wb, th, aussen: true };
  }
  /** Alles zu einem Knoten: Fahrbahnecken, Gehwegecken, Beschnitt der Äste, abgesenkte Borde. */
  node(n) {
    if (this.kn[n]) return this.kn[n];
    const alle = this.arms(n), f = alle.filter((a) => a.fahr), g = f.filter((a) => !a.zufahrt), fuss = alle.filter((a) => !a.fahr), x = this.nodes[n * 2], z = this.nodes[n * 2 + 1], r = { n, x, z, arms: alle, f, fuss, ecken: [], geh: [], y: null };
    if (alle.length && alle.every((a) => a.e.br && a.e.y)) { const a = alle[0]; r.y = a.vor ? a.e.y[0] : a.e.y[a.e.y.length - 1]; }
    const ring = (l, geh) => l.length < 2 ? [] : l.map((A, k) => this.ecke(A, l[(k + 1) % l.length], geh)); for (const a of alle) a.trimR = a.trimL = a.trim = a.kante = 0;
    r.ecken = ring(f, false); r.geh = f.some((a) => a.wr || a.wl) ? ring(g, true) : [];
    const echt = f.filter((a) => a.c <= 5).length >= 3 || f.length >= 3 && !f.some((a) => a.part); r.echt = echt;
    for (const e of r.ecken) { e.A.kante = Math.max(e.A.kante, e.ta); e.B.kante = Math.max(e.B.kante, e.tb); if (e.A.zufahrt || e.B.zufahrt) { if (e.A.zufahrt) e.A.trim = Math.max(e.A.trim, e.ea); if (e.B.zufahrt) e.B.trim = Math.max(e.B.trim, e.eb); continue; } e.A.trim = Math.max(e.A.trim, e.ea); e.B.trim = Math.max(e.B.trim, e.eb); }
    for (const e of r.geh) { e.A.trimR = e.ea; e.B.trimL = e.eb; let w = 0; // Absenkung, wo Zufahrt oder Fußweg quert
      for (const q of [...f.filter((a) => a.zufahrt), ...fuss]) { let d = q.phi - e.A.phi, t = e.B.phi - e.A.phi; while (d <= 0) d += 2 * Math.PI; while (t <= 0) t += 2 * Math.PI; if (d < t) w = Math.max(w, q.hw + .5); }
      e.tief = w; if (w && e.ea < w) e.A.tiefR = w; if (w && e.eb < w) e.B.tiefL = w; }
    // Vorfahrt: durchgehende wichtigere Straße behält ihre Markierung
    const rk = f.filter((a) => this.ringe.has(a.i)); r.kreis = rk.length === 2 && f.length > 2; for (const a of f) a.kreis = r.kreis && rk.includes(a);
    const lo = Math.min(...f.map((a) => a.c), 99); for (const a of f) a.vorrang = !!a.part && a.c === lo && a.part.c === lo && f.every((b) => b === a || b === a.part || b.c > lo);
    return this.kn[n] = r;
  }
  /** Beschnitt einer Kante: Gehweganfang/-ende je Seite, Absenkungen, Markierungsgrenzen. Seiten: r = rechts von a->b */
  enden(i) {
    const e = this.edges[i], a = this.node(e.a).arms.find((q) => q.i === i && q.vor), b = this.node(e.b).arms.find((q) => q.i === i && !q.vor);
    return { a, b, r0: a?.trimR ?? 0, l0: a?.trimL ?? 0, r1: b?.trimL ?? 0, l1: b?.trimR ?? 0, tr0: a?.tiefR ?? 0, tl0: a?.tiefL ?? 0, tr1: b?.tiefL ?? 0, tl1: b?.tiefR ?? 0 };
  }
  /** Brückendecks liegen an den Enden einige Zentimeter (bis 44) über dem Gelände. Schließt hier eins an: [Deckhöhe am Anfang | null, am Ende | null], sonst null */
  auf(i) {
    if (this.af.has(i)) return this.af.get(i); const e = this.edges[i], d = (n) => { for (const a of this.arms(n)) if (a.i !== i && a.e.br && a.e.y && a.fahr === (e.c <= 7)) return a.vor ? a.e.y[0] : a.e.y[a.e.y.length - 1]; return null; };
    const r = e.br || e.tu || e.c > 9 ? null : [d(e.a), d(e.b)], o = r && (r[0] != null || r[1] != null) ? r : null; this.af.set(i, o); return o;
  }
  /** Wie viel die Fahrbahn bei s vor einem Brückendeck über dem Gelände (grund) liegt: läuft auf den letzten Metern bündig hinauf */
  steig(i, s, grund) { const A = this.auf(i); if (!A) return 0; const len = this.frame(i).len, L = Math.min(AUFFAHRT, len * .5), t0 = 1 - s / L, t1 = 1 - (len - s) / L; return Math.max(0, A[0] != null && t0 > 0 ? (A[0] - grund) * t0 : 0, A[1] != null && t1 > 0 ? (A[1] - grund) * t1 : 0); }
  /** Höhe der Bordsteinoberkante über dem Gelände bei s auf einer Seite */
  bord(en, len, s, rechts) { const a = rechts ? en.tr0 : en.tl0, b = rechts ? en.tr1 : en.tl1; let k = 1; if (a) k = Math.min(k, Math.max(0, (s - a) / RAMPE)); if (b) k = Math.min(k, Math.max(0, (len - s - b) / RAMPE)); return HUB + TIEF + (BORD - TIEF) * k; }

  /** Sichtbare Fahrbahn-/Gehweghöhe über dem Gelände: 0 .. 0.17 (kein Weg: 0). kanten = Kandidaten nahe (x,z) */
  hoehe(x, z, kanten) {
    let geh = 0, rand = 0; const nah = new Set();
    for (const i of kanten) { const e = this.edges[i]; if (unterirdisch(e)) continue; const f = this.frame(i), q = this.lage(f, x, z), hw = this.halb(f, q.s); if (q.d > hw + 2.4 && q.s > 0 && q.s < f.len) { if (Math.min(q.s, f.len - q.s) > 16) continue; } if (q.d < 22) { if (q.s < 16) nah.add(e.a); if (q.s > f.len - 16) nah.add(e.b); }
      if (q.d <= hw) { if (e.br && e.y && (q.s <= 0 || q.s >= f.len)) { rand = Math.max(rand, HUB); continue; } const g = this.huebe?.[i] || this.auf(i) ? this.grund(x, z) : 0, h = HUB + Math.max(this.huebe?.[i] ? this.hub(i, q.s, g) : 0, q.s > 0 && q.s < f.len ? this.steig(i, q.s, g) : 0); if (e.c <= 5) return h; rand = Math.max(rand, h); continue; }
      const re = q.u > 0, w = e.sw & (re ? 1 : 2) ? gehbreite(e.c) : 0; if (w && q.d < hw + w && q.s > 0 && q.s < f.len) { const en = this.enden(i); if (q.s >= (re ? en.r0 : en.l0) && q.s <= f.len - (re ? en.r1 : en.l1)) { const t = (q.d - hw) / w; geh = Math.max(geh, this.bord(en, f.len, q.s, re) * (1 - t) + (AUSSEN) * t + (this.auf(i) ? this.steig(i, q.s, this.grund(x, z)) : 0)); } } }
    for (const n of nah) { const k = this.node(n); if (Math.hypot(k.x - x, k.z - z) > 24) continue;
      for (const e of k.ecken) if (!e.A.zufahrt && !e.B.zufahrt && imFaecher(k.x, k.z, e.I, x, z)) return HUB;
      for (const e of k.geh) if (e.O.length && imBand(e.I, e.O, x, z)) geh = Math.max(geh, HUB + (e.tief ? TIEF : BORD) * .8); }
    return geh || rand;
  }
}
/** Kurze Stege, die praktisch auf Straßenhöhe liegen (Bachquerungen in der Altstadt), werden zu gewöhnlichen Wegen: kein Überbau, kein Geländer quer über die Straße. Liegt ein Ende 20 cm über dem Gelände, bleibt der Steg (dort setzt vehicles/physics.js eine Auffahrt an). */
export function ebneStege(roads, g) {
  return { ...roads, edges: roads.edges.map((e) => {
    if (!e.br || !e.y) return e; const p = e.p, n = e.y.length; let len = 0; for (let k = 2; k < p.length; k += 2) len += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); if (len > (e.c < 7 ? 3 : 10)) return e;
    for (let k = 0; k < n; k++) { const d = e.y[k] - g.y(p[k * 2], p[k * 2 + 1]); if (Math.abs(d) > .7 || (k === 0 || k === n - 1) && d >= .2) return e; if (k) { const x = (p[k * 2] + p[k * 2 - 2]) / 2, z = (p[k * 2 + 1] + p[k * 2 - 1]) / 2; if (Math.abs((e.y[k] + e.y[k - 1]) / 2 - g.y(x, z)) > .7) return e; } }
    const o = { ...e, steg: 1 }; delete o.br; delete o.y; return o;
  }) };
}
/** Kurze Zwischenstücke vor einer Kreuzung (Bachquerung am Markt, Breitenwechsel) gehen im Nachbarn auf, sonst haben Bogen und Gehweg der Ecke keinen Platz und falten sich. Nummern bleiben, die aufgegangene Kante bekommt aus = 1. za/zb = [halbe Breite, Länge] am schmaleren Ende. */
export function richten({ edges, nodes }) {
  const E = edges.slice(), adj = Array.from({ length: nodes.length / 2 }, () => []), fahr = (e) => e.c <= 7 && !unterirdisch(e), lang = (e) => { let l = 0; for (let k = 2; k < e.p.length; k += 2) l += Math.hypot(e.p[k] - e.p[k - 2], e.p[k + 1] - e.p[k - 1]); return l; }, nah = (L, d, n) => { for (let k = 0; k < L.length; k += d) if (Math.hypot(L[k] - nodes[n * 2], L[k + 1] - nodes[n * 2 + 1]) < 32) return true; return false; }, fest = (n) => nah(AMPEL, 2, n) || nah(SCHRANKE, 3, n); // Ampeln und Schranken nennen dem Verkehr ihre Kantennummern
  E.forEach((e, i) => { if (fahr(e)) { adj[e.a].push(i); adj[e.b].push(i); } });
  for (let n = 0; n < adj.length; n++) { if (adj[n].length < 3 || adj[n].filter((i) => E[i].c <= 5).length < 2) continue; for (const i0 of [...adj[n]]) for (let i = i0, runde = 0; runde < 4; runde++) {
    const e = E[i], le = lang(e); if (e.c > 5 || e.br || e.tu || e.a === e.b || le > 9) break; const m = e.a === n ? e.b : e.a; if (adj[m].length !== 2) break; const j = adj[m][0] === i ? adj[m][1] : adj[m][0], f = E[j]; if (j === i || f.c !== e.c || f.s !== e.s || f.br || f.tu || f.a === f.b || (f.a === m ? f.b : f.a) === n || e.ow || f.ow || fest(n) || fest(m)) break;
    const lf = lang(f), weg = lf >= le ? i : j, bleibt = lf >= le ? j : i, o = { ...E[bleibt] }, w = E[weg], amA = o.a === m, q = (amA ? w.b === m : w.a === m) ? w.p : w.p.reduce((r, _, k) => (k % 2 ? r : [w.p[k], w.p[k + 1], ...r]), []); // q läuft in Richtung von o
    { const u = amA ? [q[q.length - 4], q[q.length - 3], o.p[2], o.p[3]] : [o.p[o.p.length - 4], o.p[o.p.length - 3], q[2], q[3]], x = nodes[m * 2], z = nodes[m * 2 + 1], ax = x - u[0], az = z - u[1], bx = u[2] - x, bz = u[3] - z; if (ax * bx + az * bz < .8 * Math.hypot(ax, az) * Math.hypot(bx, bz)) break; } // geknickt: Knoten bleibt
    o.p = amA ? [...q, ...o.p.slice(2)] : [...o.p, ...q.slice(2)]; const fern = w.a === m ? w.b : w.a; if (amA) o.a = fern; else o.b = fern; const l = le + lf; if (o.len != null) o.len = l;
    const alt = (amA ? w.za : w.zb) ?? (amA ? w.zb : w.za), hw = Math.min(w.steg ? 99 : w.w / 2, alt?.[0] ?? 99), vor = amA ? o.za : o.zb, h = Math.min(hw, vor?.[0] ?? 99); if (h < o.w / 2 - .08) o[amA ? 'za' : 'zb'] = [h, lang(w) + (vor?.[1] ?? 3)];
    E[bleibt] = o; E[weg] = { ...w, aus: 1 }; adj[m] = []; adj[fern] = adj[fern].map((k) => k === weg ? bleibt : k); i = bleibt;
  } }
  return E;
}
/** Tunnel mit eigener Sohle liegen unter dem Gelände und werden nicht gezeichnet */
export const unterirdisch = (e) => !!(e.tu && e.y || e.aus);
function imDreieck(ax, az, bx, bz, cx, cz, x, z) { const a = (bx - ax) * (z - az) - (bz - az) * (x - ax), b = (cx - bx) * (z - bz) - (cz - bz) * (x - bx), c = (ax - cx) * (z - cz) - (az - cz) * (x - cx); return a >= 0 && b >= 0 && c >= 0 || a <= 0 && b <= 0 && c <= 0; }
function imFaecher(x0, z0, I, x, z) { for (let k = 2; k < I.length; k += 2) if (imDreieck(x0, z0, I[k - 2], I[k - 1], I[k], I[k + 1], x, z)) return true; return false; }
function imBand(I, O, x, z) { for (let k = 2; k < I.length; k += 2) if (imDreieck(I[k - 2], I[k - 1], I[k], I[k + 1], O[k], O[k + 1], x, z) || imDreieck(I[k - 2], I[k - 1], O[k], O[k + 1], O[k - 2], O[k - 1], x, z)) return true; return false; }

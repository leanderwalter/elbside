// Strecke des Straßenrennens: Rundkurs auf echten Straßen, geglättete Mittellinie, freie Breite je Seite, Ideallinie. Reine Rechnung, keine Grafik.
// Streckenkoordinaten: s = Meter ab Startlinie, d = seitlicher Abstand zur Mittellinie (+ = rechts). Krümmung k > 0 = Linkskurve.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/** Wegpunkte gegen den Uhrzeigersinn um die Altstadt, der erste liegt vor der Startgeraden */
export const WEG = [[-560, -55], [-80, 300], [140, 375], [800, 330], [790, 262], [640, 120], [470, -20], [320, -90], [80, -290], [-85, -300], [-170, -450], [-270, -400], [-500, -205]];
/** Startlinie: nächster Punkt der Strecke hierzu liegt bei s = 0 */
export const START = [-296, 214];
// Notlösung, falls das Straßennetz den Kurs nicht mehr hergibt
const NOT = [-560, -55, -574, 0, -556, 80, -520, 125, -450, 160, -300, 212, -180, 258, -88, 298, 28, 304, 92, 352, 140, 374, 220, 402, 420, 464, 480, 458, 640, 396, 780, 344, 804, 315, 812, 278, 800, 262, 700, 215, 620, 190, 636, 145, 652, 112, 560, 52, 480, -4, 462, -24, 380, -58, 335, -78, 325, -100, 250, -165, 160, -240, 90, -292, 75, -304, 0, -306, -85, -300, -110, -345, -168, -450, -200, -438, -262, -408, -285, -370, -310, -300, -335, -262, -400, -232, -500, -205, -535, -172, -552, -100];

/** Dinge, die fürs Rennen weggeräumt werden oder nur zufällig da sind: engen die Bahn nicht ein */
export const BEWEGLICH = new Set(['tree', 'pole', 'furniture', 'vehicle', 'hedge', 'fence', 'bach', 'train', 'barrier', 'stand', 'hut']);
/** Weg über das Netz ohne Rücksicht auf Einbahnstraßen (die Strecke ist gesperrt) */
function linie(R) {
  const ok = (e) => e.c <= 6, node = ([x, z]) => { let b = -1, m = 1e9; R.adj.forEach((l, i) => { if (!l.some((q) => ok(q.e))) return; const n = R.node(i), d = Math.hypot(n.x - x, n.z - z); if (d < m) { m = d; b = i; } }); return m < 90 ? b : -1; };
  const N = WEG.map(node), out = []; if (N.includes(-1)) return null;
  for (let i = 0; i < N.length; i++) {
    const A = N[i], B = N[(i + 1) % N.length], g = new Map([[A, 0]]), from = new Map(), open = [[0, A]]; let da = A === B;
    while (open.length && !da) { let k = 0; for (let j = 1; j < open.length; j++) if (open[j][0] < open[k][0]) k = j; const [c, u] = open.splice(k, 1)[0]; if (u === B) { da = true; break; } if (c > g.get(u) || c > 2500) continue; for (const l of R.adj[u]) { if (!ok(l.e)) continue; const n = c + l.e.len * (l.e.c === 6 ? 2 : 1); if (n < (g.get(l.to) ?? 1e9)) { g.set(l.to, n); from.set(l.to, { l, u }); open.push([n, l.to]); } } }
    if (!da) return null; const seg = []; for (let k = B; k !== A;) { const { l, u } = from.get(k); seg.unshift(l); k = u; }
    for (const { e, dir } of seg) for (let k = 0; k < e.p.length; k += 2) { const j = dir > 0 ? k : e.p.length - 2 - k, x = e.p[j], z = e.p[j + 1], n = out.length; if (!n || Math.hypot(out[n - 2] - x, out[n - 1] - z) > .3) out.push(x, z); }
  }
  return out;
}
function ab(p, step) { // gleichmäßig neu abtasten (geschlossen)
  const n = p.length / 2, L = []; let len = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; L.push(len); len += Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]); }
  const m = Math.round(len / step), X = new Float64Array(m), Z = new Float64Array(m); for (let k = 0, i = 0; k < m; k++) { const s = k * len / m; while (i < n - 1 && L[i + 1] <= s) i++; const j = (i + 1) % n, l = (i < n - 1 ? L[i + 1] : len) - L[i] || 1, t = (s - L[i]) / l; X[k] = p[i * 2] + (p[j * 2] - p[i * 2]) * t; Z[k] = p[i * 2 + 1] + (p[j * 2 + 1] - p[i * 2 + 1]) * t; }
  return { X, Z, m, len };
}
function weich(A, sigma) { const n = A.length, r = Math.ceil(sigma * 3), w = []; let sum = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / 2 / sigma / sigma); w.push(v); sum += v; } const B = new Float64Array(n); for (let i = 0; i < n; i++) { let v = 0; for (let j = -r; j <= r; j++) v += A[(i + j + n * 9) % n] * w[j + r]; B[i] = v / sum; } return B; }

export class Strecke {
  /** hindernis(x, z, r) -> Liste {x, z, r} kleiner Dinge (Bäume, Laternen), denen die Bahn ausweichen soll */
  constructor(world, { breite = 5.2, mindest = 3.5, sigma = 4.5, hindernis = null, schritt = 2 } = {}) {
    this.world = world; let roh = null; try { roh = linie(world.roads); } catch (e) { console.warn('[strassenrennen] Straßennetz', e); }
    if (roh) { const L = ab(roh, 2).len; if (L < 3200 || L > 4100) roh = null; } this.notfall = !roh; roh ??= NOT;
    let { X, Z } = ab(roh, schritt); X = weich(X, sigma); Z = weich(Z, sigma); const q = []; for (let i = 0; i < X.length; i++) q.push(X[i], Z[i]);
    let a = ab(q, schritt), b = 0, m = 1e9; for (let i = 0; i < a.m; i++) { const d = Math.hypot(a.X[i] - START[0], a.Z[i] - START[1]); if (d < m) { m = d; b = i; } }
    const n = this.n = a.m; this.len = a.len; this.ds = a.len / n; const f = () => new Float32Array(n);
    this.x = f(); this.z = f(); this.y = f(); this.tx = f(); this.tz = f(); this.h = f(); this.k = f(); this.l = f(); this.r = f(); this.bahn = f(); this.linie = f(); this.kl = f(); this.steig = f();
    for (let i = 0; i < n; i++) { this.x[i] = a.X[(i + b) % n]; this.z[i] = a.Z[(i + b) % n]; }
    for (let i = 0; i < n; i++) { const p = (i + n - 1) % n, o = (i + 1) % n, dx = this.x[o] - this.x[p], dz = this.z[o] - this.z[p], l = Math.hypot(dx, dz) || 1; this.tx[i] = dx / l; this.tz[i] = dz / l; this.h[i] = Math.atan2(-dx, -dz); }
    let K = new Float64Array(n); for (let i = 0; i < n; i++) K[i] = wrap(this.h[(i + 2) % n] - this.h[(i + n - 2) % n]) / 4 / this.ds; K = weich(K, 1.5); this.k.set(K);
    this._breite(breite, mindest, hindernis); this._hoehe(); this._linie();
  }
  /** freie Breite je Seite: Häuser, Mauern, Bäume, Laternen; Straße selbst ist immer frei */
  _breite(max, min, hindernis) {
    const { n, world: W } = this, L = new Float64Array(n).fill(max), R = new Float64Array(n).fill(max), o = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < n; i++) {
      const x = this.x[i], z = this.z[i], y = W.height(x, z), rx = -this.tz[i], rz = this.tx[i], rd = W.roads.nearest(x, z, 14, (e) => e.c <= 6); this.bahn[i] = rd ? Math.max(5.5, rd.edge.w) / 2 : 2.75;
      if (i % 2 === 0) for (const s of [1, -1]) for (const v of [-.4, 0, .4]) { let ax = rx * s + this.tx[i] * v, az = rz * s + this.tz[i] * v; const l = Math.hypot(ax, az); d.x = ax / l; d.z = az / l; o.x = x; o.z = z; o.y = y + .7; let t = 0, h = null; for (let q = 0; q < 5 && t < max + 3; q++) { h = W.raycast(o, d, max + 3.5 - t, { noTerrain: true }); if (!h || !BEWEGLICH.has(h.kind)) break; t += h.dist + .06; o.x = x + d.x * t; o.z = z + d.z * t; h = null; } if (h && h.kind !== 'bridge') { const w = (h.dist + t) / l - .7; if (s > 0) R[i] = Math.min(R[i], w); else L[i] = Math.min(L[i], w); } }
      const lvl = W.waterLevel?.(x + rx * max, z + rz * max), lv2 = W.waterLevel?.(x - rx * max, z - rz * max); if (lvl != null) R[i] = Math.min(R[i], min); if (lv2 != null) L[i] = Math.min(L[i], min);
      if (hindernis) for (const q of hindernis(x, z, max + 1.5) ?? []) { const ex = q.x - x, ez = q.z - z, a = ex * this.tx[i] + ez * this.tz[i], e = ex * rx + ez * rz; if (Math.abs(a) > 2.2) continue; if (e > 1.2) R[i] = Math.min(R[i], e - q.r - .5); else if (e < -1.2) L[i] = Math.min(L[i], -e - q.r - .5); }
    }
    for (let i = 1; i < n; i += 2) { const a = i - 1, b = (i + 1) % n; L[i] = Math.min(L[i], L[a], L[b]); R[i] = Math.min(R[i], R[a], R[b]); }
    // Engstellen weich einleiten: gleitendes Minimum, dann glätten
    for (const [A, out] of [[L, this.l], [R, this.r]]) { const M = new Float64Array(n), w = 6; for (let i = 0; i < n; i++) { let m = 1e9; for (let j = -w; j <= w; j++) m = Math.min(m, A[(i + j + n) % n] + Math.max(0, Math.abs(j) - 2) * .22); M[i] = Math.max(min, m); } const S = weich(M, 3); for (let i = 0; i < n; i++) out[i] = Math.min(S[i], Math.max(min, A[i] + .2)); }
    // enge Innenkurven: Rand darf nicht hinter den Krümmungsmittelpunkt laufen
    for (let i = 0; i < n; i++) { const r = Math.abs(this.k[i]) > 1e-3 ? 1 / Math.abs(this.k[i]) - 1.2 : 99; if (this.k[i] > 0) this.l[i] = Math.min(this.l[i], Math.max(1.5, r)); else this.r[i] = Math.min(this.r[i], Math.max(1.5, r)); }
  }
  _hoehe() { const { n, world: W } = this, Y = new Float64Array(n); for (let i = 0; i < n; i++) Y[i] = W.ground(this.x[i], this.z[i], W.height(this.x[i], this.z[i]) + 1).y; this.y.set(weich(Y, 1)); const S = weich(Y, 4); for (let i = 0; i < n; i++) this.steig[i] = (S[(i + 1) % n] - S[(i + n - 1) % n]) / 2 / this.ds; }
  /** Ideallinie: kleinste Krümmung innerhalb der Bahn, grob nach fein gerechnet */
  _linie() {
    const { n } = this, D = new Float64Array(n), rand = 1.45;
    for (const st of [16, 8, 4, 2]) { const m = Math.floor(n / st), P = Array.from({ length: m }, (_, i) => Math.round(i * n / m) % n), d = new Float64Array(m), px = (j) => this.x[P[j]] - this.tz[P[j]] * d[j], pz = (j) => this.z[P[j]] + this.tx[P[j]] * d[j]; for (let j = 0; j < m; j++) d[j] = D[P[j]];
      const it = st === 16 ? 900 : st === 8 ? 500 : 220;
      for (let t = 0; t < it; t++) for (let j = 0; j < m; j++) { const a = (j + m - 2) % m, b = (j + m - 1) % m, c = (j + 1) % m, e = (j + 2) % m, i = P[j]; // vierte Differenz = 0, dazu ein wenig kürzester Weg
        const gx = (4 * (px(b) + px(c)) - px(a) - px(e)) / 6, gz = (4 * (pz(b) + pz(c)) - pz(a) - pz(e)) / 6, kx = (px(b) + px(c)) / 2, kz = (pz(b) + pz(c)) / 2, w = .12, tx = gx * (1 - w) + kx * w, tz = gz * (1 - w) + kz * w, v = (tx - this.x[i]) * -this.tz[i] + (tz - this.z[i]) * this.tx[i]; d[j] = clamp(d[j] + (v - d[j]) * .9, -Math.max(0, this.l[i] - rand), Math.max(0, this.r[i] - rand)); }
      for (let j = 0; j < m; j++) { const a = P[j], b = P[(j + 1) % m], g = (b - a + n) % n || n; for (let k = 0; k < g; k++) D[(a + k) % n] = d[j] + (d[(j + 1) % m] - d[j]) * k / g; } }
    this.linie.set(weich(D, 2)); const X = new Float64Array(n), Z = new Float64Array(n); for (let i = 0; i < n; i++) { X[i] = this.x[i] - this.tz[i] * this.linie[i]; Z[i] = this.z[i] + this.tx[i] * this.linie[i]; }
    let K = new Float64Array(n); for (let i = 0; i < n; i++) { const a = (i + n - 3) % n, b = (i + 3) % n, h0 = Math.atan2(-(X[i] - X[a]), -(Z[i] - Z[a])), h1 = Math.atan2(-(X[b] - X[i]), -(Z[b] - Z[i])), l = (Math.hypot(X[i] - X[a], Z[i] - Z[a]) + Math.hypot(X[b] - X[i], Z[b] - Z[i])) / 2; K[i] = wrap(h1 - h0) / l; } this.kl.set(weich(K, 1.5));
  }
  /** Höchsttempo je Stelle auf der Ideallinie für Querbeschleunigung q, Bremse b, Spitze v (m/s) */
  tempo(q, b, v) { const { n, ds } = this, V = new Float32Array(n); for (let i = 0; i < n; i++) V[i] = Math.min(v, Math.sqrt(q / Math.max(1e-4, Math.abs(this.kl[i])))); for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[(i + 1) % n] ** 2 + 2 * b * ds)); return V; }
  idx(s) { const { n } = this; return ((Math.floor(s / this.ds) % n) + n) % n; }
  wert(A, s) { const { n, ds } = this, u = s / ds, f = Math.floor(u), i = ((f % n) + n) % n; return A[i] + (A[(i + 1) % n] - A[i]) * (u - f); }
  kurs(s) { const { n, ds } = this, u = s / ds, f = Math.floor(u), i = ((f % n) + n) % n; return this.h[i] + wrap(this.h[(i + 1) % n] - this.h[i]) * (u - f); }
  /** Weltpunkt zu (s, d) */
  punkt(s, d, o = {}) { const { n, ds } = this, u = s / ds, f = Math.floor(u), i = ((f % n) + n) % n, j = (i + 1) % n, t = u - f, h = this.h[i] + wrap(this.h[j] - this.h[i]) * t; o.h = h; o.x = this.x[i] + (this.x[j] - this.x[i]) * t + Math.cos(h) * d; o.z = this.z[i] + (this.z[j] - this.z[i]) * t - Math.sin(h) * d; return o; }
  /** (s, d) zu einem Weltpunkt, Suche ab Stelle i (alle, wenn i fehlt) */
  lage(x, z, i, o = {}) {
    const { n, ds } = this; let b = 0, m = 1e18; if (i == null) { for (let j = 0; j < n; j += 1) { const e = (this.x[j] - x) ** 2 + (this.z[j] - z) ** 2; if (e < m) { m = e; b = j; } } } else for (let j = -8; j <= 14; j++) { const q = (i + j + n) % n, e = (this.x[q] - x) ** 2 + (this.z[q] - z) ** 2; if (e < m) { m = e; b = q; } }
    let a = (x - this.x[b]) * this.tx[b] + (z - this.z[b]) * this.tz[b]; const s = (b + clamp(a / ds, -1, 1)) * ds, h = this.kurs(s), P = this.punkt(s, 0, _p); o.i = b; o.s = (s + this.len) % this.len; o.d = (x - P.x) * Math.cos(h) - (z - P.z) * Math.sin(h); o.h = h; o.dist = Math.sqrt(m); return o;
  }
}
const _p = {};
export function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }

// Fahrspurnetz aus world.roads: gerichtete Spuren, Abbiegekurven, Vorfahrt, Wegsuche, Bahnübergänge. Ohne three.js, damit es in Node prüfbar ist.
// Gerichtete Kante d = Kante*2 + (gegen a->b ? 1 : 0). Abschnitt (Seg): { turn, d, x,y,z,v: Float32Array, ds, n, len, occ: [Autos] }.
import { X0, X1, Z0, Z1 } from '../core/geo.js';
const PI = Math.PI, TAU = PI * 2, STEP = 1.5, ALAT = 2.7, BRAKE = 2.1;
export const wrap = (a) => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI; };
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/** Vorrang nach Straßenklasse, höher = wichtiger */
const RANK = [4, 4, 3, 2, 0, 0, 0];

export class Net {
  /** @param world  world-System (roads, height, rail) */
  constructor(world) {
    this.w = world; /** sichtbare Fahrbahnhöhe; der Verkehr setzt hier den Straßenaufbau dazu */ this.hoehe = (x, z) => world.height(x, z); this.r = world.roads; const E = this.E = this.r.edges, n = E.length; this.lanes = new Map(); this.turns = new Map(); this.ctl = new Map(); this.trims = new Map(); this.conf = new Map();
    this.ok = new Uint8Array(n * 2); this.ring = new Uint8Array(n); this.crossings = []; this.gates = new Map();
    this._rings(); this._connect(); this._rails();
  }
  // --- gerichtete Kanten ---
  edge(d) { return this.E[d >> 1]; }
  from(d) { const e = this.E[d >> 1]; return d & 1 ? e.b : e.a; }
  to(d) { const e = this.E[d >> 1]; return d & 1 ? e.a : e.b; }
  /** Fahrbahnen je Richtung */
  count(d) { const e = this.E[d >> 1]; return e.ow ? Math.max(1, e.ln | 0) : Math.max(1, e.ln >> 1); }
  /** Versatz der Spur k (0 = rechts) nach rechts von der Mitte */
  offset(d, k = 0) { const e = this.E[d >> 1]; if (e.ow) return e.w / 2 - e.w / Math.max(1, e.ln) * (k + .5); return e.ln <= 2 ? Math.min(Math.max(.95, e.w / 4, Math.min(1.16, e.w / 2 - .5)), Math.max(.5, e.w / 2 - .9)) : e.w / 2 - e.w / e.ln * (k + .5); } // auf schmalen Straßen mehr zur Mitte, damit die Räder auf der Fahrbahn bleiben; bei Gegenverkehr rückt man zur Seite (Sim.passers)
  /** Richtung (Blickwinkel) am Anfang/Ende der gerichteten Kante */
  headStart(d) { return this._head(d, 0); }
  headEnd(d) { return this._head(d, 1); }
  _head(d, end) { // über die ersten/letzten ~6 m gemittelt
    const p = this.E[d >> 1].p, n = p.length, fwd = !(d & 1), atA = fwd !== !!end; let i = atA ? 0 : n - 2, j = i, l = 0; const st = atA ? 2 : -2;
    while (l < 6 && (atA ? j < n - 2 : j > 0)) { l += Math.hypot(p[j + st] - p[j], p[j + st + 1] - p[j + 1]); j += st; }
    const s = end ? -1 : 1, dx = (p[j] - p[i]) * s, dz = (p[j + 1] - p[i + 1]) * s; return Math.atan2(-dx, -dz);
  }
  usable(e) { return e.a !== e.b && e.c <= 4 && !(e.c === 4 && e.w < 4); }
  /** erlaubte Folgekanten (ohne Wenden) */
  next(d) { const c = this._next ??= new Map(); let l = c.get(d); if (l) return l; l = []; const h = this.headEnd(d); for (const a of this.r.adj[this.to(d)]) { const q = a.e.i * 2 + (a.dir < 0 ? 1 : 0); if (q === (d ^ 1) || !this.ok[q] || Math.abs(wrap(this.headStart(q) - h)) > 2.75) continue; l.push(q); } c.set(d, l); return l; }
  /** Welche Spuren der Kante a führen auf die Folgekante d? -> [von, bis]. Geradeaus dürfen alle, für die es weitergeht, rechts herum nur die rechte, links herum nur die linke; gabelt es sich ohne Geradeaus, teilen sich die Spuren auf. So kreuzt an keinem Knoten jemand den Weg des Nachbarn. */
  spuren(a, d) {
    const c = this._spuren ??= new Map(), id = a * 65536 + d; let r = c.get(id); if (r) return r; const n = this.count(a), h = this.headEnd(a), w = (q) => wrap(this.headStart(q) - h), l = this.next(a).slice().sort((p, q) => w(p) - w(q)), i = l.indexOf(d); let g = -1; l.forEach((q, k) => { if (Math.abs(w(q)) <= .5 && (g < 0 || Math.abs(w(q)) < Math.abs(w(l[g])))) g = k; }); if (g < 0) { const f = l.filter((q) => Math.abs(w(q)) < 1.9); if (f.length === 1) g = l.indexOf(f[0]); } /* daneben nur noch Kehren: Dann ist das der Hauptweg */
    if (n < 2 || i < 0) r = [0, n - 1]; else if (g < 0) r = [Math.floor(i * n / l.length), Math.ceil((i + 1) * n / l.length) - 1]; else if (i === g) { const m = Math.min(n, this.count(d)), x = i > 0 ? Math.min(n - m, i < l.length - 1 ? 1 : n - m) : 0; r = [x, x + m - 1]; } /* mehr Spuren als geradeaus weitergehen: die rechte ist zum Abbiegen da */ else r = i < g ? [0, 0] : [n - 1, n - 1]; c.set(id, r); return r;
  }
  /** Spur auf der Folgekante d, wenn man auf Spur k der Kante a ankommt; ziel = gewünschte Spur, falls es breiter wird. Die Reihenfolge der Spuren bleibt immer erhalten, wird es schmaler, läuft die linke aus. */
  folge(a, k, d, ziel = 0) { const m = this.count(d), [u, o] = this.next(a).length > 1 ? this.spuren(a, d) : [0, this.count(a) - 1], n = o - u + 1, q = clamp(k - u, 0, n - 1); return m > n ? clamp(ziel, Math.floor(q * m / n), Math.floor((q + 1) * m / n) - 1) : Math.min(q + (k > o ? k - o : 0), m - 1); }
  border(i) { const { x, z } = this.r.node(i); return x < X0 + 45 || x > X1 - 45 || z < Z0 + 45 || z > Z1 - 45; }

  /** Größter Teil des Netzes, in dem man von überall überallhin kommt (Sackgassen fallen heraus, Kartenrand zählt als verbunden) */
  _connect() {
    const { E, ok } = this, m = E.length * 2; let seed = -1, best = 0; for (const e of E) { if (!this.usable(e)) continue; ok[e.i * 2] = 1; if (!e.ow) ok[e.i * 2 + 1] = 1; if (e.c <= 1 && e.len > best && e.c === 0) { best = e.len; seed = e.i * 2; } }
    if (seed < 0) return; const outs = [], ins = []; for (let d = 0; d < m; d++) if (ok[d]) { if (this.border(this.from(d)) && this.r.adj[this.from(d)].length === 1) outs.push(d); if (this.border(this.to(d)) && this.r.adj[this.to(d)].length === 1) ins.push(d); }
    const F = new Uint8Array(m), B = new Uint8Array(m), prev = Array.from({ length: m }, () => []), isOut = new Set(ins); for (let d = 0; d < m; d++) if (ok[d]) for (const q of this.next(d)) prev[q].push(d);
    const isIn = new Set(outs), run = (M, step) => { const st = [seed]; M[seed] = 1; while (st.length) for (const q of step(st.pop())) if (!M[q]) { M[q] = 1; st.push(q); } };
    run(F, (d) => isOut.has(d) ? outs : this.next(d)); run(B, (d) => isIn.has(d) ? ins : prev[d]);
    let n = 0; for (let d = 0; d < m; d++) { ok[d] = F[d] && B[d] ? 1 : 0; n += ok[d]; } this._next = null; this.size = n; this.exits = isOut;
  }
  /** Kreisverkehre: kurze Einbahnkanten, die linksherum einen Kreis schließen */
  _rings() {
    for (const e of this.E) { if (!e.ow || e.c > 4 || e.len > 90 || this.ring[e.i]) continue; let d = e.i * 2, sum = 0, len = 0; const list = [];
      for (let k = 0; k < 20; k++) { list.push(d); len += this.edge(d).len; const p = this.edge(d).p; for (let i = 4; i < p.length; i += 2) sum += wrap(Math.atan2(-(p[i] - p[i - 2]), -(p[i + 1] - p[i - 1])) - Math.atan2(-(p[i - 2] - p[i - 4]), -(p[i - 1] - p[i - 3])));
        const h = this.headEnd(d); let b = -1, m = 9; for (const a of this.r.adj[this.to(d)]) if (a.e.ow && a.dir > 0 && a.e.c <= 4) { const q = Math.abs(wrap(this.headStart(a.e.i * 2) - h - .35)); if (q < m) { m = q; b = a.e.i * 2; } }
        if (b < 0 || len > 260) break; sum += wrap(this.headStart(b) - h); if (b === e.i * 2) { if (sum > 5.2 && sum < 7.4) for (const q of list) this.ring[q >> 1] = 1; break; } d = b; } }
  }

  // --- Spuren und Kurven ---
  /** Rückschnitt der Kante am Knoten (Platz für die Abbiegekurve). Kurze Kanten teilen sich den Platz zwischen beiden Enden. */
  trim(node, e) { const t = this._need(node, e), o = e.a === e.b ? t : this._need(e.a === node ? e.b : e.a, e), m = Math.max(.3, e.len * .92); return t + o <= m ? t : Math.max(m * t / (t + o), Math.min(t, m - o)); }
  _need(node, e) {
    const k = node * 32768 + e.i; let t = this.trims.get(k); if (t != null) return t; const dirAt = (f) => f.a === node ? this.headStart(f.i * 2) : wrap(this.headEnd(f.i * 2) + PI), adj = this.r.adj[node].filter((a) => a.e.c <= 4), h = dirAt(e); t = 0;
    for (const { e: f } of adj) { if (f === e) continue; const q = Math.abs(wrap(dirAt(f) - h)), bend = PI - q; if (bend < .7) t = Math.max(t, Math.abs(this.offset(e.i * 2) - this.offset(f.i * 2)) * 4 + .6); /* Breitenwechsel weich */ if (adj.length <= 2) { t = Math.max(t, Math.min(7, 9 * Math.tan(Math.min(1.3, bend / 2))) + .4); continue; } if (bend < .3) { t = Math.max(t, 1); continue; } const r = e.c <= 2 && f.c <= 2 ? 5 : 3.6; t = Math.max(t, Math.max(0, (f.w / 2 + e.w / 2 * Math.cos(q)) / Math.max(.35, Math.sin(q))) + r * Math.min(1.5, Math.tan(bend / 2))); }
    t = Math.min(t, 17); this.trims.set(k, t); return t;
  }
  /** Spur k der gerichteten Kante */
  lane(d, k = 0) {
    k = Math.min(k, this.count(d) - 1); const id = d * 8 + k; let L = this.lanes.get(id); if (L) return L;
    const e = this.E[d >> 1], rev = d & 1, off = this.offset(d, k), P = e.p, m = P.length / 2, X = [], Z = [], Y = [];
    for (let i = 0; i < m; i++) { const j = rev ? m - 1 - i : i, x = P[j * 2], z = P[j * 2 + 1]; if (i && Math.hypot(x - X.at(-1), z - Z.at(-1)) < .05) continue; X.push(x); Z.push(z); Y.push(e.y ? e.y[j] : null); }
    // auf die Spur versetzen (Gehrung)
    const n = X.length, ox = [], oz = [], cu = [0]; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let ux = X[i] - X[a], uz = Z[i] - Z[a], vx = X[b] - X[i], vz = Z[b] - Z[i]; let l = Math.hypot(ux, uz), q = Math.hypot(vx, vz); if (!l) { ux = vx; uz = vz; l = q; } if (!q) { vx = ux; vz = uz; q = l; } ux /= l; uz /= l; vx /= q; vz /= q; let nx = -(uz + vz), nz = ux + vx; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl; const c = Math.max(.6, nx * -uz + nz * ux); ox.push(X[i] + nx * off / c); oz.push(Z[i] + nz * off / c); if (i) cu.push(cu[i - 1] + Math.hypot(ox[i] - ox[i - 1], oz[i] - oz[i - 1])); }
    const T = cu[n - 1], q0 = this.trim(this.from(d), e), q1 = this.trim(this.to(d), e), qk = Math.min(1, T * .94 / (q0 + q1 || 1)), s0 = q0 * qk, s1 = T - q1 * qk, len = Math.max(.5, s1 - s0), N = Math.max(2, Math.ceil(len / STEP) + 1);
    L = this._seg(N); L.d = d; L.k = k; L.turn = false; L.edge = e; { const x = this.degree(this.to(d)) > 2 ? Math.min(9, this._need(this.to(d), e) - q1 * qk) : 0; L.fehl = x > 1.5 ? x : 0; } /* so viel fehlt der kurzen Kante bis zur richtigen Haltlinie */ for (let i = 0, j = 1; i < N; i++) { const s = s0 + len * i / (N - 1); while (j < n - 1 && cu[j] < s) j++; const t = clamp((s - cu[j - 1]) / (cu[j] - cu[j - 1] || 1), 0, 1); L.x[i] = ox[j - 1] + (ox[j] - ox[j - 1]) * t; L.z[i] = oz[j - 1] + (oz[j] - oz[j - 1]) * t; L.y[i] = e.y ? Y[j - 1] + (Y[j] - Y[j - 1]) * t : NaN; }
    this._smooth(L, 5); this._finish(L, this.limit(e)); /* s: gehalten wird 5 m davor, also 1 m vor dem Schrankenbaum; z: letztes Gleis */ L.gates = (this.gates.get(e.i) ?? []).map((g) => { const f = T / (e.len || 1), a = (rev ? e.len - g.s1 : g.s0) * f - s0, b = (rev ? e.len - g.s0 : g.s1) * f - s0; return { g, s: a - g.m + 2.4, z: b }; }).sort((a, b) => a.s - b.s); this.lanes.set(id, L); return L;
  }
  /** zulässige Geschwindigkeit m/s */
  limit(e) { const v = Math.min(e.v || 50, 100) / 3.6; return e.c === 4 ? 3.2 : e.s === 1 || e.s === 2 ? Math.min(v, 8.3) : e.s === 3 ? Math.min(v, 6) : e.c === 3 && e.w < 5 ? Math.min(v, 8.3) : v; }
  /** Abbiegekurve von Spur A auf Spur B (eindeutig, zwischengespeichert) */
  turn(A, B) {
    const id = A.d * 8 + A.k + ':' + (B.d * 8 + B.k); let T = this.turns.get(id); if (T) return T;
    const a = A.n - 1, x1 = A.x[a], z1 = A.z[a], x2 = B.x[0], z2 = B.z[0], h1 = this.angle(A, A.len), h2 = this.angle(B, 0), dist = Math.hypot(x2 - x1, z2 - z1), ax = -Math.sin(h1), az = -Math.cos(h1), bx = -Math.sin(h2), bz = -Math.cos(h2), q = ax * bz - az * bx;
    let ka = dist * .35, kb = ka; if (Math.abs(q) > .12) { const u = ((x2 - x1) * bz - (z2 - z1) * bx) / q, v = ((x2 - x1) * az - (z2 - z1) * ax) / q; if (u > .2 && v < -.2 && u < dist * 2 && -v < dist * 2) { const f = q > .4 ? .74 : .56; /* rechts herum später einlenken, sonst rollt das Hinterrad über die Ecke */ ka = u * f; kb = -v * f; } }
    const p = [x1, z1, x1 + ax * ka, z1 + az * ka, x2 - bx * kb, z2 - bz * kb, x2, z2], M = 24, qx = [], qz = [], cu = [0]; for (let i = 0; i <= M; i++) { const t = i / M, r = 1 - t, c0 = r * r * r, c1 = 3 * r * r * t, c2 = 3 * r * t * t, c3 = t * t * t; qx.push(p[0] * c0 + p[2] * c1 + p[4] * c2 + p[6] * c3); qz.push(p[1] * c0 + p[3] * c1 + p[5] * c2 + p[7] * c3); if (i) cu.push(cu[i - 1] + Math.hypot(qx[i] - qx[i - 1], qz[i] - qz[i - 1])); }
    const len = Math.max(.3, cu[M]), N = Math.max(2, Math.ceil(len / 1) + 1), br = A.edge.y || B.edge.y; T = this._seg(N); T.turn = true; T.d = B.d; T.k = B.k; T.a = A; T.b = B; T.node = this.to(A.d); T.edge = B.edge; T.gates = [];
    for (let i = 0, j = 1; i < N; i++) { const s = len * i / (N - 1); while (j < M && cu[j] < s) j++; const t = clamp((s - cu[j - 1]) / (cu[j] - cu[j - 1] || 1), 0, 1); T.x[i] = qx[j - 1] + (qx[j] - qx[j - 1]) * t; T.z[i] = qz[j - 1] + (qz[j] - qz[j - 1]) * t; T.y[i] = br ? A.y[a] + (B.y[0] - A.y[a]) * i / (N - 1) : NaN; }
    this._finish(T, Math.max(Math.min(this.limit(A.edge), this.limit(B.edge)), 5)); T.angle = wrap(h2 - h1); { const k0 = Math.abs(wrap(this.angle(T, 0) - h1)), k1 = Math.abs(wrap(this.angle(T, T.len) - h2)), f = (k) => k > .08 ? Math.max(2.2, Math.sqrt(ALAT * 1.6 / k)) : 99; T.v[0] = Math.min(T.v[0], f(k0)); T.v[N - 1] = Math.min(T.v[N - 1], f(k1)); for (let i = N - 2; i >= 0; i--) T.v[i] = Math.min(T.v[i], Math.sqrt(T.v[i + 1] ** 2 + 2 * BRAKE * T.ds)); } const deg = this.degree(T.node); T.free = deg <= 2; // Blinker: +1 links, -1 rechts
    T.blink = deg > 2 && !this.ring[B.d >> 1] ? (this.ring[A.d >> 1] ? -1 : Math.abs(T.angle) > .5 ? Math.sign(T.angle) : 0) : 0; (B.von ??= []).push(T); (A.nach ??= []).push(T); this.turns.set(id, T); if (T.free && !A.edge.ow && !B.edge.ow && this.count(A.d) === 1 && this.count(B.d) === 1) { const G = this.turn(this.lane(B.d ^ 1), this.lane(A.d ^ 1)); let eng = false; for (let i = 0; i < T.n && !eng; i++) for (let j = 0; j < G.n; j++) if ((T.x[i] - G.x[j]) ** 2 + (T.z[i] - G.z[j]) ** 2 < 2.2) { eng = true; break; } if (eng) T.free = G.free = false; } /* enger Knick, in dem sich die Wege der Gegenrichtungen kreuzen: einer nach dem anderen */ return T;
  }
  degree(i) { let n = 0; for (const a of this.r.adj[i]) if (a.e.c <= 4 && (this.ok[a.e.i * 2] || this.ok[a.e.i * 2 + 1])) n++; return n; }
  _seg(n) { return { n, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), v: new Float32Array(n), occ: [], len: 0, ds: 1 }; }
  _smooth(L, it) { const { x, z, n } = L; for (let k = 0; k < it; k++) { let px = x[0], pz = z[0]; for (let i = 1; i < n - 1; i++) { const cx = x[i], cz = z[i]; x[i] = cx * .5 + (px + x[i + 1]) * .25; z[i] = cz * .5 + (pz + z[i + 1]) * .25; px = cx; pz = cz; } } }
  /** Höhen, Länge, Kurvengeschwindigkeit */
  _finish(L, vmax) {
    const { x, y, z, v, n } = L; let len = 0; for (let i = 1; i < n; i++) len += Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]); L.len = len; L.ds = len / (n - 1); for (let i = 0; i < n; i++) if (y[i] !== y[i]) y[i] = this.hoehe(x[i], z[i]);
    for (let k = 0; k < 2; k++) { let p = y[0]; for (let i = 1; i < n - 1; i++) { const c = y[i]; y[i] = c * .5 + (p + y[i + 1]) * .25; p = c; } }
    const q = Math.max(1, Math.round(2.6 / L.ds)), hd = (i) => { const j = clamp(i, 0, n - 2); return Math.atan2(x[j] - x[j + 1], z[j] - z[j + 1]); }; // Krümmung über ~5 m gemittelt, damit kein Knick durchrutscht
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - q), b = Math.min(n - 1, i + q), c = b - a > 1 ? Math.abs(wrap(hd(b - 1) - hd(a))) / ((b - a) * L.ds) : 0; v[i] = Math.min(vmax, Math.max(2.2, Math.sqrt(ALAT / Math.max(c, 1e-4)))); }
    L.vmax = vmax; for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * BRAKE * L.ds)); // rückwärts: rechtzeitig bremsen
  }
  /** Lage bei s: schreibt x, y, z in out */
  at(L, s, out) { let u = s / L.ds; const n = L.n; u = u < 0 ? 0 : u > n - 1.0001 ? n - 1.0001 : u; const i = u | 0, t = u - i; out.x = L.x[i] + (L.x[i + 1] - L.x[i]) * t; out.y = L.y[i] + (L.y[i + 1] - L.y[i]) * t; out.z = L.z[i] + (L.z[i + 1] - L.z[i]) * t; return out; }
  speedAt(L, s) { let u = s / L.ds; const n = L.n; u = u < 0 ? 0 : u > n - 1.0001 ? n - 1.0001 : u; const i = u | 0; return L.v[i] + (L.v[i + 1] - L.v[i]) * (u - i); }
  /** Fahrtrichtung bei s (weich zwischen den Stützpunkten) */
  angle(L, s) { const n = L.n, u = clamp(s / L.ds - .5, 0, Math.max(0, n - 2)), i = Math.min(u | 0, n - 2), j = Math.min(i + 1, n - 2), a = Math.atan2(L.x[i] - L.x[i + 1], L.z[i] - L.z[i + 1]); return i === j ? a : a + wrap(Math.atan2(L.x[j] - L.x[j + 1], L.z[j] - L.z[j + 1]) - a) * (u - i); }
  /** Stelle auf L, die (x,z) am nächsten ist: {s, dist} */
  project(L, x, z) { let b = 0, m = 1e9; for (let i = 1; i < L.n; i++) { const ax = L.x[i - 1], az = L.z[i - 1], ex = L.x[i] - ax, ez = L.z[i] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1), d = (ax + ex * t - x) ** 2 + (az + ez * t - z) ** 2; if (d < m) { m = d; b = (i - 1 + t) * L.ds; } } return { s: b, dist: Math.sqrt(m) }; }

  // --- Vorfahrt ---
  /** Rang jeder Zufahrt eines Knotens (gerichtete Kante -> Zahl) */
  ranks(node) {
    let m = this.ctl.get(node); if (m) return m; m = new Map(); const l = []; for (const a of this.r.adj[node]) { if (a.e.c > 4) continue; const d = a.e.i * 2 + (a.dir > 0 ? 1 : 0); if (a.e.ow && d & 1) continue; l.push(d); m.set(d, this.ring[a.e.i] ? 6 : a.e.v <= 30 && a.e.c === 2 ? 2.8 : RANK[a.e.c]); }
    const top = Math.max(...m.values()), T = l.filter((d) => m.get(d) === top); // abknickende oder durchgehende Hauptstraße: das geradeste Paar gewinnt
    if (top >= 2.8 && top < 6 && T.length >= 3) { let b = null, q = 9; for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = Math.abs(PI - Math.abs(wrap(this.headEnd(T[i]) - this.headEnd(T[j])))); if (a < q) { q = a; b = [T[i], T[j]]; } } for (const d of b) m.set(d, top + .5); }
    this.ctl.set(node, m); return m;
  }
  /** Muss, wer Kurve A fährt, dem auf Kurve B Vorfahrt gewähren? */
  yields(A, B, signal) {
    if (!signal) { const r = this.ranks(A.node), a = r.get(A.a.d) ?? 0, b = r.get(B.a.d) ?? 0; if (a !== b) return a < b; }
    const q = wrap(this.headEnd(B.a.d) - this.headEnd(A.a.d)); if (Math.abs(q) > 2.2) return A.angle > .5 && B.angle < .5; // Gegenverkehr: Linksabbieger wartet
    return signal ? false : q > .3; // rechts vor links
  }
  /** Schneiden sich zwei Kurven desselben Knotens? */
  conflict(A, B) {
    if (A === B || A.a === B.a) return false; if (A.b === B.b) return true; if (A.a.d === B.a.d && A.b.d === B.b.d) return (A.a.k - B.a.k) * (A.b.k - B.b.k) < 0; /* nebeneinander abbiegen geht, solange sich die Spuren nicht kreuzen */ const lim = A.a.d === (B.b.d ^ 1) && B.a.d === (A.b.d ^ 1) ? 4 : 6.8, k = A.a.d < B.a.d ? A : B, l = k === A ? B : A; let m = this.conf.get(k); if (!m) this.conf.set(k, m = new Map()); let r = m.get(l); if (r != null) return r; r = false;
    for (let i = 0; i < k.n && !r; i++) for (let j = 0; j < l.n; j++) if ((k.x[i] - l.x[j]) ** 2 + (k.z[i] - l.z[j]) ** 2 < lim) { r = true; break; } m.set(l, r); return r;
  }

  // --- Wegsuche (gerichtete Kanten, kein Wenden) ---
  /** @returns {number[]|null} Liste gerichteter Kanten von a bis b einschließlich */
  route(a, b, o = {}) {
    const g = new Map([[a, 0]]), from = new Map(), done = new Set(), H = [[0, a]], G = this.r.node(this.from(b)), big = o.big; if (a === b) return [a];
    const push = (v) => { let i = H.push(v) - 1; while (i) { const p = i - 1 >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, pop = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; for (let i = 0; ;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } } return r; };
    while (H.length) { const [, u] = pop(); if (u === b) { const r = [b]; for (let k = b; from.has(k);) { k = from.get(k); r.push(k); if (r.length > 2 && k === a) break; } return r.reverse(); } if (done.has(u)) continue; done.add(u);
      const h = this.headEnd(u); for (const q of this.next(u)) { if (done.has(q)) continue; const e = this.edge(q), turn = Math.abs(wrap(this.headStart(q) - h)); let c = e.len / this.limit(e) + (turn > .6 ? turn > 1.9 && big ? 60 : 4 : 0); if (big) c *= e.w < 5 ? 6 : e.c >= 4 ? 8 : e.c === 3 ? 1.7 : 1; c += g.get(u); if (c < (g.get(q) ?? 1e9)) { g.set(q, c); from.set(q, u); const n = this.r.node(this.to(q)); push([c + Math.hypot(n.x - G.x, n.z - G.z) / 28, q]); } } }
    return null;
  }
  /** nächste befahrbare gerichtete Kante: {d, s, dist, x, z}; heading (optional) wählt die Richtung */
  nearest(x, z, max = 200, heading, filter) {
    const q = this.r.nearest(x, z, max, (e) => (this.ok[e.i * 2] || this.ok[e.i * 2 + 1]) && (!filter || filter(e))); if (!q) return null; const f = q.edge.i * 2; let d;
    if (heading != null && this.ok[f] && this.ok[f + 1]) d = Math.abs(wrap(q.heading - heading)) < PI / 2 ? f : f + 1; else if (this.ok[f] && this.ok[f + 1]) { const X = -(-Math.cos(q.heading)) * (x - q.x) - Math.sin(q.heading) * (z - q.z); d = X > 0 ? f : f + 1; } else d = this.ok[f] ? f : f + 1; // sonst die Seite, auf der man steht
    return { d, dist: q.dist, x: q.x, z: q.z, s: d & 1 ? q.edge.len - q.s : q.s, edge: q.edge };
  }

  // --- Bahnübergänge: Straße und Gleis auf gleicher Höhe ---
  _rails() {
    const cell = new Map(), C = 64; for (const e of this.E) { if (e.br || e.tu || !(this.ok[e.i * 2] || this.ok[e.i * 2 + 1])) continue; for (let k = 2; k < e.p.length; k += 2) { const i0 = Math.floor(Math.min(e.p[k], e.p[k - 2]) / C), i1 = Math.floor(Math.max(e.p[k], e.p[k - 2]) / C), j0 = Math.floor(Math.min(e.p[k + 1], e.p[k - 1]) / C), j1 = Math.floor(Math.max(e.p[k + 1], e.p[k - 1]) / C); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const q = i * 4096 + j; if (!cell.has(q)) cell.set(q, []); cell.get(q).push(e, k); } } }
    const hits = new Map();
    for (const l of this.w.rail?.lines ?? []) { if (l.br) continue; const p = l.p; for (let k = 3; k < p.length; k += 3) { const ax = p[k - 3], az = p[k - 1], bx = p[k], bz = p[k + 2], n = Math.ceil(Math.hypot(bx - ax, bz - az) / C), seen = new Set(); for (let s = 0; s <= n; s++) { const X = Math.floor((ax + (bx - ax) * s / Math.max(1, n)) / C), Z = Math.floor((az + (bz - az) * s / Math.max(1, n)) / C); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const c = cell.get((X + u) * 4096 + Z + v); if (!c) continue; for (let i = 0; i < c.length; i += 2) { const e = c[i], j = c[i + 1], id = e.i * 1000 + j; if (seen.has(id)) continue; seen.add(id); const cx = e.p[j - 2], cz = e.p[j - 1], dx = e.p[j], dz = e.p[j + 1], den = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx); if (Math.abs(den) < 1e-6) continue; const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / den, w = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / den; if (t < 0 || t > 1 || w < 0 || w > 1) continue; const x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = p[k - 2] + (p[k + 1] - p[k - 2]) * t; if (Math.abs(y - this.w.height(x, z)) > 1.6) continue; if (!hits.has(e.i)) hits.set(e.i, []); let S = 0; for (let q = 2; q < j; q += 2) S += Math.hypot(e.p[q] - e.p[q - 2], e.p[q + 1] - e.p[q - 1]); const el = Math.hypot(dx - cx, dz - cz), sin = Math.max(.35, Math.abs(den) / (el * Math.hypot(bx - ax, bz - az) || 1)); hits.get(e.i).push({ x, z, y, s: S + el * w, m: (1.6 + e.w * .5 * Math.sqrt(1 - Math.min(1, sin * sin))) / sin, kind: l.k, heading: Math.atan2(-(bx - ax), -(bz - az)) }); } } } } }
    // Gleise mit weniger als 14 m Abstand sind ein Übergang mit einem Schrankenpaar (wie in roads-schiene.js): Gehalten wird vor dem ersten, geräumt hinter dem letzten.
    for (const [i, l] of hits) { const g = []; l.sort((a, b) => a.s - b.s); for (const h of l) { const q = g[g.length - 1]; if (q && h.s - q.s1 < 14) { q.tracks.push(h); q.s1 = h.s; q.m = Math.max(q.m, h.m); if (h.kind === 'main' && !q.main) { q.main = true; q.x = h.x; q.z = h.z; q.y = h.y; } } else g.push({ x: h.x, z: h.z, y: h.y, edge: i, tracks: [h], s0: h.s, s1: h.s, m: h.m, main: h.kind === 'main', closed: false, dist: 1e9 }); } this.gates.set(i, g); this.crossings.push(...g); }
  }
}

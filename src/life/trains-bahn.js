// Fahrwege der Züge: gleichmäßig abgetastete Strecken, Bahnhofsgleise neben der Durchfahrt, Halte, Bahnübergänge. Ohne Grafik.
const STEP = 2;
const BAHNHOEFE = [['Lutherstadt Wittenberg Hbf', 1230, -110, 'Hbf'], ['Wittenberg Altstadt', -200, 280, 'Altstadt'], ['Wittenberg-Piesteritz', -3200, -610, 'Piesteritz'], ['Pratau', -570, 2610, 'Pratau'], ['Wittenberg-Labetz', 3480, -570, 'Labetz']];

/** Linie im Raum, alle 2 m ein Punkt. s in m ab Anfang; davor und dahinter geht es gerade weiter. */
export class Strecke {
  constructor(p) {
    const n = p.length / 3, dense = []; // Catmull-Rom zwischen den Stützpunkten, dann gleichmäßig neu verteilt
    const g = (i, k) => p[Math.max(0, Math.min(n - 1, i)) * 3 + k];
    for (let i = 0; i < n - 1; i++) { const m = Math.max(1, Math.ceil(Math.hypot(g(i + 1, 0) - g(i, 0), g(i + 1, 2) - g(i, 2)) / 1.5)); for (let j = 0; j < m; j++) { const t = j / m; for (let k = 0; k < 3; k++) { const a = g(i - 1, k), b = g(i, k), c = g(i + 1, k), d = g(i + 2, k); dense.push(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)); } } }
    dense.push(g(n - 1, 0), g(n - 1, 1), g(n - 1, 2));
    const N = dense.length / 3, S = new Float64Array(N); for (let i = 1; i < N; i++) S[i] = S[i - 1] + Math.hypot(dense[i * 3] - dense[i * 3 - 3], dense[i * 3 + 1] - dense[i * 3 - 2], dense[i * 3 + 2] - dense[i * 3 - 1]);
    this.n = Math.max(2, Math.floor(S[N - 1] / STEP) + 1); this.len = (this.n - 1) * STEP; this.p = new Float32Array(this.n * 3);
    for (let i = 0, j = 0; i < this.n; i++) { const s = i * STEP; while (j < N - 2 && S[j + 1] < s) j++; const t = Math.min(1, (s - S[j]) / (S[j + 1] - S[j] || 1)); for (let k = 0; k < 3; k++) this.p[i * 3 + k] = dense[j * 3 + k] + (dense[j * 3 + 3 + k] - dense[j * 3 + k]) * t; }
  }
  /** Punkt bei s -> out {x,y,z} */
  at(s, out) { const i = Math.max(0, Math.min(this.n - 2, Math.floor(s / STEP))), t = s / STEP - i, k = i * 3, p = this.p; out.x = p[k] + (p[k + 3] - p[k]) * t; out.y = p[k + 1] + (p[k + 4] - p[k + 1]) * Math.max(-20, Math.min(20, t)); out.z = p[k + 2] + (p[k + 5] - p[k + 2]) * t; return out; }
  /** Fahrtrichtung bei s als heading (0 = Nord, + = links) */
  heading(s) { const i = Math.max(0, Math.min(this.n - 3, Math.round(s / STEP) - 1)), k = i * 3, p = this.p; return Math.atan2(p[k] - p[k + 6], p[k + 2] - p[k + 8]); }
  /** nächster Punkt zu (x,z): {s, d, side} (side + = rechts der Fahrtrichtung). from/to begrenzen die Suche. */
  project(x, z, from = 0, to = this.len, out = {}) {
    const p = this.p; let b = 1e18, bi = 0; const i0 = Math.max(0, Math.floor(from / STEP)), i1 = Math.min(this.n - 1, Math.ceil(to / STEP));
    for (let i = i0; i <= i1; i += 12) { const d = (p[i * 3] - x) ** 2 + (p[i * 3 + 2] - z) ** 2; if (d < b) { b = d; bi = i; } }
    for (let i = Math.max(i0, bi - 12), e = Math.min(i1, bi + 12); i <= e; i++) { const d = (p[i * 3] - x) ** 2 + (p[i * 3 + 2] - z) ** 2; if (d < b) { b = d; bi = i; } }
    const i = Math.min(this.n - 2, bi), k = i * 3; let ex = p[k + 3] - p[k], ez = p[k + 5] - p[k + 2]; const l = Math.hypot(ex, ez) || 1; ex /= l; ez /= l; const u = (x - p[k]) * ex + (z - p[k + 2]) * ez;
    out.s = i * STEP + u * STEP / l; out.side = ex * (z - p[k + 2]) - ez * (x - p[k]); out.d = Math.hypot(out.side, Math.max(0, Math.max(-u, u - l) - STEP * 1.5)); return out;
  }
}

const lineNear = (L, x, z) => { const p = L.p; let b = { d: 1e9 }, s = 0; for (let i = 3; i < p.length; i += 3) { const ex = p[i] - p[i - 3], ez = p[i + 2] - p[i - 1], l = Math.hypot(ex, ez) || 1e-6, t = Math.max(0, Math.min(1, ((x - p[i - 3]) * ex + (z - p[i - 1]) * ez) / l / l)), d = Math.hypot(x - p[i - 3] - ex * t, z - p[i - 1] - ez * t); if (d < b.d) b = { d, i: i / 3 - 1, t, s: s + l * t, hx: ex / l, hz: ez / l }; s += l; } return b; };
const boxNear = (L, x, z, r) => x > L.bb[0] - r && x < L.bb[2] + r && z > L.bb[1] - r && z < L.bb[3] + r;

/** Folgt einem Nebengleis ab (Linie, Stelle) in Richtung (hx,hz), bis es in die Strecke main mündet; probiert an Weichen alle Wege. -> {p: [x,y,z,...], s: Stelle auf main} oder null */
function folge(lines, L, at, hx, hz, main, vor, used = [], len = 0, tail = null) {
  const out = [], p = L.p, n = p.length / 3, dir = at.hx * hx + at.hz * hz > 0 ? 1 : -1, q = {}; let last = tail; used = [...used, L];
  for (let i = dir > 0 ? at.i + 1 : at.i; i >= 0 && i < n && len < 2200; i += dir) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    if (last) { const dx = x - last[0], dz = z - last[2], l = Math.hypot(dx, dz); if (l < .02) continue; len += l; hx = dx / l; hz = dz / l; }
    main.project(x, z, 0, main.len, q); if (q.d < .22 && len > 20) return { p: out, s: q.s }; out.push(x, y, z); last = [x, y, z];
  }
  if (!last || len >= 2200 || used.length > 9) return null; const [x, , z] = last, next = [];
  main.project(x, z, 0, main.len, q); if (q.d < .8 && len > 20) return { p: out.slice(0, -3), s: q.s + (vor ? 6 : -6) };
  for (const K of lines) { if (used.includes(K) || !boxNear(K, x, z, 1)) continue; const r = lineNear(K, x, z); if (r.d > .6) continue; const c = Math.abs(r.hx * hx + r.hz * hz); if (c > .95) next.push([c, K, r]); }
  let best = null; for (const [, K, r] of next.sort((a, b) => b[0] - a[0])) { const w = folge(lines, K, r, hx, hz, main, vor, used, len, last); if (w && (!best || w.p.length < best.p.length)) best = w; }
  return best && { p: [...out, ...best.p], s: best.s };
}
/** glättet die Punkte zwischen s0 und s1 seitlich und in der Höhe (Weichen) */
function weich(p, a, b, w) { const n = p.length / 3, q = p.slice(); for (let i = Math.max(1, a); i <= Math.min(n - 2, b); i++) for (let k = 0; k < 3; k++) { let s = 0, c = 0; for (let j = -w; j <= w; j++) { const m = i + j; if (m < 0 || m >= n || i - w < 0 || i + w >= n) continue; const f = w + 1 - Math.abs(j); s += q[m * 3 + k] * f; c += f; } if (c) p[i * 3 + k] = s / c; } }

/** Baut aus world.rail alle Fahrwege: [{ i, name, main: Strecke, halt: Strecke, stops: [...], toMain(s), fromMain(u), loops }] */
export function netz(rail, height) {
  const lines = rail.lines ?? []; for (const L of lines) { const b = L.bb = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < L.p.length; i += 3) { b[0] = Math.min(b[0], L.p[i]); b[2] = Math.max(b[2], L.p[i]); b[1] = Math.min(b[1], L.p[i + 2]); b[3] = Math.max(b[3], L.p[i + 2]); } }
  const plats = (rail.platforms ?? []).map((P, i) => { let x = 0, z = 0; const n = P.p.length / 2; for (let k = 0; k < P.p.length; k += 2) { x += P.p[k] / n; z += P.p[k + 1] / n; } const b = BAHNHOEFE.map((s) => [Math.hypot(s[1] - x, s[2] - z), s]).sort((a, b) => a[0] - b[0])[0]; return { i, pts: P.p, x, z, y: P.y + (P.h ?? .55), rail: P.y, ref: P.ref || '', name: b[0] < 500 ? b[1][0] : P.n || 'Bahnhof', kurz: b[0] < 500 ? b[1][3] : P.n || 'Bahnhof' }; });
  return (rail.main ?? []).map((raw, i) => {
    const main = new Strecke(raw), stops = [], loops = [], q = {};
    for (const P of plats) {
      let d = 1e9, side = 0, a = 1e9, b = -1e9; for (let k = 0; k < P.pts.length; k += 2) { main.project(P.pts[k], P.pts[k + 1], 0, main.len, q); if (q.d < d) { d = q.d; side = Math.sign(q.side); } }
      if (d > 14) continue;
      if (d < 2.6) { for (let k = 0; k < P.pts.length; k += 2) { main.project(P.pts[k], P.pts[k + 1], 0, main.len, q); if (q.d < 3.2) { a = Math.min(a, q.s); b = Math.max(b, q.s); } } if (b - a > 40) stops.push({ platform: P, name: P.name, kurz: P.kurz, u0: a, u1: b, side }); continue; }
      if (side < 0 || stops.some((s) => s.platform.kurz === P.kurz)) continue;
      // Bahnsteig an einem Nebengleis: Gleis am Bahnsteig suchen und in beide Richtungen bis zur Strecke verfolgen
      main.project(P.x, P.z, 0, main.len, q); const h = main.heading(q.s), hx = -Math.sin(h), hz = -Math.cos(h); let G = null, gd = 2.6, gr = null;
      for (const L of lines) for (let k = 0; k < P.pts.length; k += 2) { const x = P.pts[k], z = P.pts[k + 1]; if (!boxNear(L, x, z, 4)) continue; const r = lineNear(L, x, z); main.project(L.p[r.i * 3], L.p[r.i * 3 + 2], 0, main.len, q); if (r.d < gd && r.d > 1 && Math.abs(r.hx * hx + r.hz * hz) > .97 && q.d > 1 && q.d < 14) { gd = r.d; G = L; gr = r; } }
      if (!G) continue; const v = folge(lines, G, gr, hx, hz, main, true), r = folge(lines, G, gr, -hx, -hz, main, false); if (!v || !r || v.s <= r.s) continue;
      const pts = []; for (let k = r.p.length - 3; k >= 0; k -= 3) pts.push(r.p[k], r.p[k + 1], r.p[k + 2]); pts.push(...v.p); loops.push({ u0: r.s, u1: v.s, p: pts, platform: P }); stops.push({ platform: P, name: P.name, kurz: P.kurz, loop: loops.at(-1), side: 1 });
    }
    loops.sort((a, b) => a.u0 - b.u0);
    const T = { i, name: rail.mainInfo?.[i]?.n ?? 'Strecke ' + (i + 1), main, halt: main, stops, loops };
    if (loops.length) { // Fahrweg für haltende Züge: Strecke, Bahnhofsgleis, Strecke
      const P = [], o = {}, seams = []; let u = 0;
      for (const L of loops) { for (; u < L.u0 - 4; u += 4) { main.at(u, o); P.push(o.x, o.y, o.z); } seams.push(P.length / 3); const fein = new Strecke(L.p); for (let s = 0; s <= fein.len; s += 4) { fein.at(s, o); P.push(o.x, o.y, o.z); } seams.push(P.length / 3); u = L.u1 + 4; }
      for (; u <= main.len; u += 4) { main.at(u, o); P.push(o.x, o.y, o.z); } for (const s of seams) for (let r = 0; r < 2; r++) weich(P, s - 12, s + 12, 5);
      const H = T.halt = new Strecke(P); for (const L of loops) { main.at(L.u0, o); L.s0 = H.project(o.x, o.z, L.u0 - 60, L.u0 + 60).s; main.at(L.u1, o); L.s1 = H.project(o.x, o.z, L.s0 + 100, H.len).s; }
    }
    for (const S of stops) { let a = 1e9, b = -1e9; const P = S.platform; for (let k = 0; k < P.pts.length; k += 2) { T.halt.project(P.pts[k], P.pts[k + 1], 0, T.halt.len, q); if (q.d < 3.4) { a = Math.min(a, q.s); b = Math.max(b, q.s); S.side = Math.sign(q.side); } } S.s0 = a; S.s1 = b; }
    T.stops = stops.filter((s) => s.s1 - s.s0 > 40).sort((a, b) => a.s0 - b.s0);
    /** Fahrweg der Halte <-> durchgehende Strecke */
    T.toMain = (s) => { let d = 0; for (const L of loops) { if (s < L.s0) break; if (s < L.s1) return L.u0 + (s - L.s0) * (L.u1 - L.u0) / (L.s1 - L.s0); d = L.s1 - L.u1; } return s - d; };
    T.fromMain = (u) => { let d = 0; for (const L of loops) { if (u < L.u0) break; if (u < L.u1) return L.s0 + (u - L.u0) * (L.s1 - L.s0) / (L.u1 - L.u0); d = L.s1 - L.u1; } return u + d; };
    T.plats = plats; return T;
  });
}

/** Bahnübergänge: Straßen und Wege, die ein Gleis auf gleicher Höhe kreuzen. -> [{x, z, closed, on:[{line, u}], cls}] */
export function uebergaenge(tracks, roads, height) {
  const out = [], a = {}, b = {};
  for (const T of tracks) for (let u = 0; u < T.main.len; u += 16) {
    T.main.at(u, a); T.main.at(u + 16, b); const cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, seen = new Set();
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const e of roads.grid?.get((Math.floor(cx / 32) + i) * 73856093 ^ (Math.floor(cz / 32) + j) * 19349663) ?? []) {
      if (seen.has(e) || e.br || e.tu || e.c > 9) continue; seen.add(e); const p = e.p;
      for (let k = 2; k < p.length; k += 2) { const dx = b.x - a.x, dz = b.z - a.z, ex = p[k] - p[k - 2], ez = p[k + 1] - p[k - 1], D = dx * ez - dz * ex; if (Math.abs(D) < 1e-6) continue; const t = ((p[k - 2] - a.x) * ez - (p[k - 1] - a.z) * ex) / D, w = ((p[k - 2] - a.x) * dz - (p[k - 1] - a.z) * dx) / D; if (t < 0 || t >= 1 || w < 0 || w > 1) continue;
        const x = a.x + dx * t, z = a.z + dz * t; if (Math.abs(a.y + (b.y - a.y) * t - height(x, z)) > 1.4) continue; /* führt darunter oder darüber hinweg */ let c = out.find((c) => Math.hypot(c.x - x, c.z - z) < 28); if (!c) out.push(c = { x, z, y: a.y, on: [], cls: e.c, edge: e, closed: false, n: 0 }); if (e.c < c.cls) { c.cls = e.c; c.edge = e; } if (!c.on.some((o) => o.line === T.i && Math.abs(o.u - u - 16 * t) < 40)) c.on.push({ line: T.i, u: u + 16 * t }); }
    }
  }
  return out;
}

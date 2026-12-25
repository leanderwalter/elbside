// Rennstrecken für das Wettrennen (rennen.js): Wegpunkte auf echten Straßen, daraus eine Mittellinie. Reine Rechnung, ohne Grafik.
// Strecke: n Punkte im Abstand ds, x/z/h je Punkt, len Meter je Runde, rund (Rundkurs?), ganz = Meter bis ins Ziel. s = Meter ab Start, bei Rundkursen über alle Runden weitergezählt.
const { hypot, atan2, sin, cos, round, max, min, PI, floor, ceil, exp } = Math, wrap = (a) => a - 2 * PI * round(a / (2 * PI));
/** weg: Wegpunkte [x, z]; rund: Rundkurs mit so vielen Runden, sonst von A nach B; wagen: Typ, den alle fahren */
export const STRECKEN = {
  wall: { name: 'Wallring', text: 'Eine Runde um die ganze Altstadt, gut 3,5 Kilometer. Enge Kurven, lange Gerade.', wagen: 'sportwagen', runden: 1, start: [-296, 214], weg: [[-560, -55], [-80, 300], [140, 375], [800, 330], [790, 262], [640, 120], [470, -20], [320, -90], [80, -290], [-85, -300], [-170, -450], [-270, -400], [-500, -205]] },
};
export const NAMEN = Object.keys(STRECKEN);
const DS = 4;

/** kürzester Weg über das Straßennetz durch alle Wegpunkte, ohne Rücksicht auf Einbahnstraßen */
function linie(R, D) {
  const ok = (e) => e.c <= (D.klasse ?? 6) && !e.tu, knoten = ([x, z]) => { let b = -1, m = 1e9; for (let i = 0; i < R.adj.length; i++) { if (!R.adj[i].some((q) => ok(q.e))) continue; const n = R.node(i), d = hypot(n.x - x, n.z - z); if (d < m) { m = d; b = i; } } return m < 120 ? b : -1; };
  const N = D.weg.map(knoten), out = []; if (N.includes(-1)) return null;
  for (let i = 0; i < N.length - (D.runden ? 0 : 1); i++) {
    const A = N[i], B = N[(i + 1) % N.length], g = new Map([[A, 0]]), von = new Map(), offen = [[0, A]]; let da = A === B;
    while (offen.length && !da) { let k = 0; for (let j = 1; j < offen.length; j++) if (offen[j][0] < offen[k][0]) k = j; const [c, u] = offen.splice(k, 1)[0]; if (u === B) { da = true; break; } if (c > g.get(u) || c > 6000) continue; for (const l of R.adj[u]) { if (!ok(l.e)) continue; const n = c + l.e.len * (l.e.c >= 6 ? 2 : 1); if (n < (g.get(l.to) ?? 1e9)) { g.set(l.to, n); von.set(l.to, { l, u }); offen.push([n, l.to]); } } }
    if (!da) return null; const seg = []; for (let k = B; k !== A;) { const { l, u } = von.get(k); seg.unshift(l); k = u; }
    for (const { e, dir } of seg) for (let k = 0; k < e.p.length; k += 2) { const j = dir > 0 ? k : e.p.length - 2 - k, x = e.p[j], z = e.p[j + 1], q = out.at(-1); if (!q || hypot(q[0] - x, q[1] - z) > .3) out.push([x, z]); }
  }
  return out;
}
/** gleichmäßig im Abstand von etwa DS abtasten */
function takt(p, rund) {
  const L = [0], P = rund ? [...p, p[0]] : p; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = L.at(-1), m = round(len / DS), n = rund ? m : m + 1, o = [];
  for (let k = 0, i = 0; k < n; k++) { const s = min(len, k * len / m); while (i < P.length - 2 && L[i + 1] <= s) i++; const t = (s - L[i]) / (L[i + 1] - L[i] || 1); o.push([P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t]); } return { o, len };
}
function weich(p, rund, sigma) { const r = ceil(sigma * 3), n = p.length, w = Array.from({ length: r * 2 + 1 }, (_, i) => exp(-((i - r) ** 2) / 2 / sigma / sigma)); return p.map((_, i) => { let x = 0, z = 0, g = 0; for (let j = -r; j <= r; j++) { const k = rund ? (i + j + n * 9) % n : max(0, min(n - 1, i + j)), v = w[j + r]; x += p[k][0] * v; z += p[k][1] * v; g += v; } return [x / g, z / g]; }); }

export class Strecke {
  constructor(world, id) {
    const D = this.D = STRECKEN[id]; this.id = id; const rund = this.rund = !!D.runden, roh = linie(world.roads, D); if (!roh) throw new Error('Strecke ' + id + ': kein Weg'); let { o } = takt(roh, rund); o = weich(o, rund, 1.4); const q = takt(o, rund); let p = q.o;
    if (rund && D.start) { let b = 0, m = 1e9; p.forEach(([x, z], i) => { const d = hypot(x - D.start[0], z - D.start[1]); if (d < m) { m = d; b = i; } }); p = [...p.slice(b), ...p.slice(0, b)]; }
    const n = this.n = p.length; this.len = q.len; this.ds = rund ? q.len / n : q.len / (n - 1); this.x = Float32Array.from(p, (a) => a[0]); this.z = Float32Array.from(p, (a) => a[1]);
    this.h = Float32Array.from(p, (_, i) => { const a = rund ? p[(i + n - 1) % n] : p[max(0, i - 1)], b = rund ? p[(i + 1) % n] : p[min(n - 1, i + 1)]; return atan2(-(b[0] - a[0]), -(b[1] - a[1])); }); this.runden = D.runden ?? 1; this.auslauf = rund ? 0 : 60; this.anlauf = rund ? 0 : 24; this.ganz = rund ? q.len * D.runden : q.len - this.auslauf - this.anlauf;
  }
  /** Weltpunkt bei s Metern, d Meter nach rechts */
  punkt(s, d = 0) { const { n, ds } = this, u = (s + this.anlauf) / ds, f = floor(u), t = u - f, i = this.rund ? ((f % n) + n) % n : max(0, min(n - 2, f)), j = this.rund ? (i + 1) % n : i + 1, h = this.h[i] + wrap(this.h[j] - this.h[i]) * t; return { x: this.x[i] + (this.x[j] - this.x[i]) * t + cos(h) * d, z: this.z[i] + (this.z[j] - this.z[i]) * t - sin(h) * d, h }; }
  /** nächste Stelle zu (x, z), gesucht nur zwischen s − zurück und s + vor: Abkürzen bringt nichts. -> { s, ab } */
  nah(x, z, s, zurueck = 60, vor = 70) { let b = s, m = 1e9; for (let q = s - zurueck; q <= s + vor; q += this.ds) { const p = this.punkt(q), d = hypot(p.x - x, p.z - z); if (d < m) { m = d; b = q; } } const p = this.punkt(b); return { s: b + -sin(p.h) * (x - p.x) + -cos(p.h) * (z - p.z), ab: m }; }
  /** Kurven: [{ s, wie (rad, + = links) }] für die Pfeiltafeln */
  kurven() { const L = [], N = this.rund ? this.n : this.n - 1; for (let i = 0; i < N; i += 2) { const s = i * this.ds - this.anlauf, w = wrap(this.punkt(s + 16).h - this.punkt(s - 16).h); if (Math.abs(w) < .55) continue; const a = L.at(-1); if (a && s - a.e < 14 && Math.sign(a.wie) === Math.sign(w)) { a.e = s; if (Math.abs(w) > Math.abs(a.wie)) { a.wie = w; a.s = s; } } else L.push({ s, e: s, wie: w }); } return L; }
}

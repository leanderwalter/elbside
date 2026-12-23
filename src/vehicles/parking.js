// Geparkte Autos: feste Stellplätze an Wohnstraßen und auf Parkplätzen rund um den Spieler, je Platz immer dasselbe Auto.
import { takt } from '../core/takt.js';
const R_IN = 150, R_OUT = 185, MAX = 64;
const hash = (a, b, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** Mischung am Straßenrand: Typ, Anteil */
const MIX = [['kleinwagen', 28], ['kombi', 20], ['limousine', 19], ['transporter', 7], ['trabant', 5], ['wartburg', 3], ['pickup', 3], ['sportwagen', 2]], SUM = MIX.reduce((s, q) => s + q[1], 0);
const pick = (r) => { r *= SUM; for (const [t, n] of MIX) if ((r -= n) < 0) return t; return MIX[0][0]; };

export class Parking {
  constructor(ctx, fleet) { this.ctx = ctx; this.fleet = fleet; this.slots = new Map(); this.edges = new Map(); this.lots = new Map(); this.t = 0; this.queue = []; this.on = !ctx.query.has('nopark'); this.density = 1; }
  /** Stellplätze einer Straßenkante, einmal berechnet: [{x,z,heading,key,r}] */
  edge(e) {
    let l = this.edges.get(e.i); if (l) return l; this.edges.set(e.i, l = []); const { world } = this.ctx, c = e.c; if (c < 2 || c > 6 || c === 5 || e.br || e.tu || e.len < 26 || e.w < 4.4 || c === 6 && e.w < 5 || (e.v ?? 50) > 60) return l;
    const deg = (n) => (world.roads.adj[n] ?? []).filter((q) => q.e.c <= 6).length, a0 = deg(e.a) > 2 ? 11 : 3, b0 = deg(e.b) > 2 ? 11 : 3, dens = [0, 0, .16, .4, .34, 0, .22][c] * (e.s === 1 ? .8 : 1); if (hash(e.i, 5) < (c === 2 ? .45 : .12)) return l; // manche Straßen bleiben frei
    const sides = e.w >= 6.6 ? [1, -1] : [hash(e.i, 9) < .75 || e.ow ? 1 : -1]; for (const s of sides) for (let d = a0 + 3, k = 0; d < e.len - b0 - 3; d += 6.1, k++) { const r = hash(e.i, k, s + 3); if (r > dens) continue; const p = world.roads.at(e, d + (hash(e.i, k, 20) - .5) * .7), kerb = e.w < 5 ? .75 : e.w < 6 ? .6 : -.05, off = e.w / 2 - .98 + kerb, h = p.heading, rx = Math.cos(h) * s, rz = -Math.sin(h) * s; l.push({ x: p.x + rx * off, z: p.z + rz * off, heading: (s > 0 || e.ow ? h : h + Math.PI) + (hash(e.i, k, 7) - .5) * .05, key: `e${e.i}:${k}:${s}`, r: hash(e.i, k, 77), seed: e.i * 31 + k * 7 + s }); } return l;
  }
  /** Parkplatz (POI) mit Reihen auf der Asphaltfläche */
  lot(p) {
    let l = this.lots.get(p); if (l) return l; this.lots.set(p, l = []); const { world } = this.ctx, q = world.roads.nearest(p.x, p.z, 60, (e) => e.c <= 6), h = q?.heading ?? 0, s = Math.sin(h), c = Math.cos(h), ok = (x, z) => { const k = world.classAt(x, z); return k === 7 || k === 4; }, id = Math.round(p.x) * 131 + Math.round(p.z);
    for (let i = -14; i <= 14; i++) for (let j = -3; j <= 3; j++) { if (hash(id, i, j + 50) > .42) continue; const row = j * 8 + (j & 1 ? -.6 : .6), col = i * 2.65, x = p.x + c * row + s * col, z = p.z - s * row + c * col; if (!ok(x, z)) continue; const hh = h + Math.PI / 2 + (j & 1 ? Math.PI : 0) + (hash(id, i, j + 9) - .5) * .06, f = [-Math.sin(hh) * 2.1, -Math.cos(hh) * 2.1]; if (!ok(x + f[0], z + f[1]) || !ok(x - f[0], z - f[1])) continue; const r = world.roads.nearest(x, z, 8, (e) => e.c <= 6); if (r && r.dist < r.edge.w / 2 + 2.2) continue; l.push({ x, z, heading: hh, key: `p${id}:${i}:${j}`, r: hash(id, i, j + 77), seed: id + i * 17 + j }); } return l;
  }
  /** Querneigung und Längsneigung des Stellplatzes (Steigung, 0 = eben) */
  steil(x, z, h) { const w = this.ctx.world, s = Math.sin(h), c = Math.cos(h), H = (u, v) => w.height(x + c * u + s * v, z - s * u + c * v); return [Math.abs(H(.8, 0) - H(-.8, 0)) / 1.6, Math.abs(H(0, 1.4) - H(0, -1.4)) / 2.8]; }
  clear(x, z, h, len = 4.6) { const { world } = this.ctx, s = Math.sin(h), c = Math.cos(h), y = world.height(x, z); if (world.waterLevel(x, z) != null) return false; const [q, l] = this.steil(x, z, h); if (q > .16 || l > .2) return false; // an der Böschung parkt niemand
     const own = this.fleet.own; if (own && Math.abs(own.pos.x - x) < 8 && Math.abs(own.pos.z - z) < 8) return false; for (const d of [-len * .36, 0, len * .36]) if (world.collideCircle(x + s * d, z + c * d, .95, y, 1.4, .3).hit) return false; for (const v of this.fleet.list) if (Math.abs(v.pos.x - x) < 7 && Math.abs(v.pos.z - z) < 7 && Math.hypot(v.pos.x - x, v.pos.z - z) < 1.2 + (v.dims?.l ?? 4) * .5 + (Math.abs(Math.sin(v.heading - h)) > .5 ? 1.2 : 0) && this.fleet.gap(v, x, z) < (Math.abs((v.pos.x - x) * c - (v.pos.z - z) * s) < 1.9 ? len * .52 : 1)) return false; return true; }
  /** freier Stellplatz in der Nähe, für das eigene Auto */
  spotNear(x, z, r = 120) { const { roads } = this.ctx.world; let b = null, m = r * r; for (const e of roads.edges) { if (e.c < 2 || e.c > 4 || e.br || e.tu || e.len < 14 || e.w < 4) continue; const dx = e.p[0] - x, dz = e.p[1] - z; if (dx * dx + dz * dz > (r + e.len) ** 2) continue; for (let d = 7; d < e.len - 5; d += 5) { const p = roads.at(e, d), h = p.heading, o = e.w / 2 - .7, X = p.x + Math.cos(h) * o, Z = p.z - Math.sin(h) * o, q = (X - x) ** 2 + (Z - z) ** 2; if (q < m && q > 16 && this.clear(X, Z, h)) { m = q; b = { x: X, z: Z, heading: h }; } } } return b; }
  taken(v) { if (v.slot) { v.slot.v = null; v.slot.gone = true; v.slot = null; v.parked = false; v.loose = true; } }
  setDensity(d) { this.density = d; }
  update(dt, F) {
    if (!this.on) return; this.t -= dt; const { world, minigames } = this.ctx, fleet = this.fleet;
    if (this.t <= 0) {
      this.t = .8; const want = this.want = new Map(), R = world.roads, seen = new Set(), n = Math.ceil(R_IN / 32), cx = Math.floor(F.x / 32), cz = Math.floor(F.z / 32), max = [30, 46, MAX][this.ctx.quality]; let l = [];
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const e of R.grid.get((cx + i) * 73856093 ^ (cz + j) * 19349663) ?? []) { if (seen.has(e)) continue; seen.add(e); for (const s of this.edge(e)) l.push(s); } for (const p of world.pois('parking')) if (Math.abs(p.x - F.x) < R_IN + 40 && Math.abs(p.z - F.z) < R_IN + 40) for (const s of this.lot(p)) l.push(s);
      l = l.map((s) => [Math.hypot(s.x - F.x, s.z - F.z), s]).filter((q) => q[0] < R_IN && (this.density >= 1 || q[1].r < this.density)).sort((a, b) => a[0] - b[0]).slice(0, max); for (const [, s] of l) want.set(s.key, s);
      for (const [k, s] of this.slots) { const d = Math.hypot(s.x - F.x, s.z - F.z); if (d > R_OUT || !want.has(k) && d > R_IN * .7) { if (s.v && !s.v.driver && s.v !== this.ctx.player.vehicle) { if (Math.hypot(s.v.pos.x - F.x, s.v.pos.z - F.z) > 90) { fleet.remove(s.v); s.v = null; } else continue; } if (d > 320 || !s.gone) this.slots.delete(k); } }
      this.queue = l.filter(([, s]) => !this.slots.has(s.key)).map((q) => q[1]);
      for (const v of [...fleet.list]) if (v.loose && !v.driver && !v.mine && !v.temp && v !== this.ctx.player.vehicle && Math.hypot(v.pos.x - F.x, v.pos.z - F.z) > 260) fleet.remove(v); // stehen gelassene Autos verschwinden erst weit weg
    }
    for (let i = 0, t0 = performance.now(); i < 2 && this.queue.length && takt.darf(this.ctx, 'autos', .5); i++, takt.nimm(this.ctx, performance.now() - t0), t0 = performance.now()) { const s = this.queue.shift(); if (this.slots.has(s.key)) continue; const d = Math.hypot(s.x - F.x, s.z - F.z); if (d < 26 && this.warm > 3 && this.ctx.time.now - (this.jump ?? -9) > 3) { this.slots.set(s.key, s); continue; } // nichts direkt vor der Nase auftauchen lassen
      if (minigames?.active && d < 70) continue; const t = s.type ??= pick(s.r); if (!fleet.types[t]) continue; if (!this.clear(s.x, s.z, s.heading)) { s.bad = true; this.slots.set(s.key, s); continue; } const v = fleet.spawn(t, s.x, s.z, s.heading, { seed: Math.abs(s.seed) }); if (!v) continue; v.parked = true; v.slot = s; s.v = v; s.gone = false; this.slots.set(s.key, s); v.sleep(); }
    if (Math.hypot(F.x - (this.lx ?? 1e9), F.z - (this.lz ?? 1e9)) > 60) this.jump = this.ctx.time.now; this.lx = F.x; this.lz = F.z; this.warm = (this.warm ?? 0) + dt;
  }
}

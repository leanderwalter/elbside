// Geparkte Autos: feste Stellplätze an Wohnstraßen und auf Parkplätzen rund um den Spieler, je Platz immer dasselbe Auto.
import { takt } from '../core/takt.js';
import { KAUFLAND, stellplaetze } from '../world/plaetze.js';
import { rand, ragt, tuerNah, halteNah, stammNah, streckeBox } from '../world/furniture-frei.js';
const R_IN = 150, R_OUT = 185, WENIG = .6 /* Anteil der Stellplätze, die besetzt sind: die Straßen sollen nicht zugeparkt wirken */, MAX = 38;
/** Luft zu fremden Fahrbahnen, zu Wegen und zur Fußgängerzone */
const FREMD = rand(.3, .2, .3);
/** Einfahrten, die immer frei bleiben, samt der Fahrbahn davor zum Herausfahren: [x, z, Radius] */
const EINFAHRTEN = [[18, -917.3, 6.6] /* Garage an der Lünette (src/landmarks/garage.js) */, [-65.2, -972.4, 7] /* fremde Garage, Gustav-Adolf-Straße (src/landmarks/amg.js) */];
/** stecken zwei Stellplätze ineinander? */
const eng = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z; if (Math.abs(dx) > 5.2 || Math.abs(dz) > 5.2) return false; const C = Math.cos(a.heading), S = Math.sin(a.heading), u = -Math.sin(b.heading) * 1.4, v = -Math.cos(b.heading) * 1.4, p = [[dx - u, dz - v], [dx + u, dz + v]].map(([x, z]) => [C * x - S * z, S * x + C * z]); return streckeBox(...p[0], ...p[1], .92, 2.3) < .92; };
const hash = (a, b, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** Mischung am Straßenrand: Typ, Anteil */
const MIX = [['kleinwagen', 28], ['kombi', 20], ['limousine', 19], ['transporter', 7], ['trabant', 5], ['wartburg', 3], ['pickup', 3], ['sportwagen', 2]], SUM = MIX.reduce((s, q) => s + q[1], 0);
/** Feste Plätze: rund um jeden Startplatz (ORTE in ui/menu.js, START in story/schwalbe.js) stehen immer mindestens zwei Autos zum Mitnehmen, auch wo sonst keins parkt. [x, z, Blick, Typ, Farbe?]
 *  Sie hängen an der nächsten Straßenkante (edge), Parkverbote der Fahrten und Geschichten gelten also auch hier. In Minispielen, Kapiteln und Aufträgen bleiben sie weg */
const FEST = [
  [-32.4, 24.6, -1.756, 'trabant', '#8fb8c9'], [-56.6, -11, 3.064, 'kehrmaschine'], [12, 33.3, -1.762, 'sportwagen'], [42.8, 38.3, -1.78, 'wartburg'], // Markt: am Rand der Fahrbahn, nicht zwischen den Buden
  [1257.4, -111.8, -2.935, 'taxi'], [1273.7, -114.8, -.516, 'kleinwagen'], // Hauptbahnhof, Wendeschleife
  [-415.1, -30.3, 1.389, 'wartburg'], [-361.5, -21.9, 1.723, 'pickup'], // Schlosskirche
  [317.5, 978.5, -.055, 'trabant', '#d9cfa8'], [320.3, 968.6, -.055, 'pickup'], // Steg an den Elbwiesen, Ende des Feldwegs
  [580.3, 686.2, 2.984, 'sportwagen'], [578.8, 696.1, 2.984, 'traktor'], // Elbbrücke, neben der Fahrbahn
  [-545.5, 1857, -1.2, 'golfcart'], [-547, 1866, -.3, 'pickup'], // Flugplatz, neben der Bahn
  [-457.2, 532.1, -2.633, 'traktor'], [-449.9, 545.2, -2.633, 'transporter'], // Koppel
  [919.1, -1046.1, -2.833, 'wartburg'], // Hundertwasserschule: ein paar parken dort ohnehin
  [192.7, -246.9, .898, 'golfcart'], [181.2, -238.6, 2.349, 'kehrmaschine'], // Schwanenteich, Parkweg
];
const pick = (r) => { r *= SUM; for (const [t, n] of MIX) if ((r -= n) < 0) return t; return MIX[0][0]; };

export class Parking {
  constructor(ctx, fleet) { this.ctx = ctx; this.fleet = fleet; this.slots = new Map(); this.edges = new Map(); this.lots = new Map(); this.t = this.vor = this.rx = this.rz = 0; this.queue = []; this.on = !ctx.query.has('nopark'); this.density = 1; }
  /** Darf hier auf Dauer ein Auto stehen? Nicht auf fremden Fahrbahnen, Rad- und Fußwegen, nicht vor Haustüren (1,2 m), nicht 15 m vor und hinter einer Haltestelle. eigen: Kanten, an denen es parkt */
  taugt(x, z, h, eigen) {
    const w = this.ctx.world, C = Math.cos(h), S = Math.sin(h); if (tuerNah(x, z, 1.2, h, 1.8, 4.5) || EINFAHRTEN.some((e) => Math.hypot(e[0] - x, e[1] - z) < e[2])) return false; for (const p of halteNah(w, x, z, 17)) { const dx = p.x - x, dz = p.z - z; if (Math.abs(C * dx - S * dz) < 10.5 && Math.abs(S * dx + C * dz) < 15) return false; }
    return !ragt(w, x, z, h, 1.8, 4.5, eigen ? (e) => eigen.has(e) ? 0 : FREMD(e) : FREMD);
  }
  /** feste Plätze dieser Kante */
  fest(e) { if (!this.festen) { this.festen = new Map([[-1, []]]); FEST.forEach(([x, z, heading, type, color], i) => { const q = this.ctx.world.roads.nearest(x, z, 90, (k) => !k.br && !k.tu), n = q?.edge.i ?? -1; /* weit ab von jeder Straße: unter -1 */ if (!this.festen.has(n)) this.festen.set(n, []); this.festen.get(n).push({ x, z, heading, type, color, key: 'f' + i, r: 0, seed: i * 53 + 7, fest: true }); }); } return this.festen.get(e.i) ?? []; }
  /** Stellplätze einer Straßenkante, einmal berechnet: [{x,z,heading,key,r}], feste zuerst */
  edge(e) {
    let l = this.edges.get(e.i); if (l) return l; this.edges.set(e.i, l = [...this.fest(e)]); const { world } = this.ctx, c = e.c; if (c < 2 || c > 6 || c === 5 || e.br || e.tu || e.len < 26 || e.w < 4.4 || c === 6 && e.w < 5 || (e.v ?? 50) > 60) return l;
    const deg = (n) => (world.roads.adj[n] ?? []).filter((q) => q.e.c <= 6).length, a0 = deg(e.a) > 2 ? 11 : 3, b0 = deg(e.b) > 2 ? 11 : 3, dens = [0, 0, .16, .4, .34, 0, .22][c] * WENIG * (e.s === 1 ? .8 : 1) * (e.w >= 6.6 && e.w < 7.4 ? 1.5 : 1); if (hash(e.i, 5) < (c === 2 ? .45 : .12)) return l; // manche Straßen bleiben frei
    const eigen = new Set([e]); for (const n of [e.a, e.b]) if (deg(n) < 3) for (const q of world.roads.adj[n] ?? []) if (q.e.c <= 6) eigen.add(q.e); // gerade Fortsetzung derselben Straße
    const sides = e.w >= 7.4 ? [1, -1] : /* darunter bliebe zwischen zwei Reihen keine 3 m Fahrbahn: eine Seite, dafür dichter */ [hash(e.i, 9) < .75 || e.ow ? 1 : -1]; for (const s of sides) for (let d = a0 + 3, k = 0; d < e.len - b0 - 3; d += 6.1, k++) { const r = hash(e.i, k, s + 3); if (r > dens) continue; const p = world.roads.at(e, d + (hash(e.i, k, 20) - .5) * .7), kerb = e.w < 5 ? .75 : e.w < 6 ? .6 : -.05, h = p.heading, rx = Math.cos(h) * s, rz = -Math.sin(h) * s, H = (s > 0 || e.ow ? h : h + Math.PI) + (hash(e.i, k, 7) - .5) * .05, off = [e.w / 2 - .98 + kerb, ...(kerb > 0 && e.w >= 5.4 ? [e.w / 2 - 1.03] : [])].find((o) => this.taugt(p.x + rx * o, p.z + rz * o, H, eigen)); /* halb auf dem Bord; läuft dort ein Weg, ganz auf der Fahrbahn */ if (off === undefined || l.some((o) => o.fest && eng(o, { x: p.x + rx * off, z: p.z + rz * off, heading: H }))) continue; l.push({ x: p.x + rx * off, z: p.z + rz * off, heading: H, key: `e${e.i}:${k}:${s}`, r: hash(e.i, k, 77), seed: e.i * 31 + k * 7 + s }); } return l;
  }
  /** Parkplatz (POI) mit Reihen auf der Asphaltfläche */
  lot(p) {
    let l = this.lots.get(p); if (l) return l; this.lots.set(p, l = []); if (Math.hypot(p.x - 1494.6, p.z + 1435.5) < 5) { /* Kaufland: auf den gemalten Plätzen */ stellplaetze(this.ctx.world).forEach((s, i) => { if (s.voll) { const [x, z] = KAUFLAND.welt(s.b, s.l + (hash(i, 3) - .5) * .3); l.push({ x, z, heading: KAUFLAND.h + ((s.s > 0) !== hash(i, 5) < .25 ? Math.PI : 0) + (hash(i, 9) - .5) * .05, key: 'k' + i, r: hash(i, 77), seed: i * 17 + 5 }); } }); return l; } const { world } = this.ctx, q = world.roads.nearest(p.x, p.z, 60, (e) => e.c <= 6), h = q?.heading ?? 0, s = Math.sin(h), c = Math.cos(h), ok = (x, z) => { const k = world.classAt(x, z); return k === 7 || k === 4; }, id = Math.round(p.x) * 131 + Math.round(p.z), da = [];
    for (const o of this.orte ??= world.pois('parking')) { if (o === p) break; if (Math.abs(o.x - p.x) < 90 && Math.abs(o.z - p.z) < 90) da.push(...this.lot(o)); } world.roads.nearest(p.x, p.z, 60, (e) => { if (e.c <= 6) da.push(...this.edge(e)); return false; }); // Plätze früherer Parkplätze und am Straßenrand gehen vor
    for (let i = -14; i <= 14; i++) for (let j = -3; j <= 3; j++) { if (hash(id, i, j + 50) > .42 * WENIG) continue; const row = j * 8 + (j & 1 ? -.6 : .6), col = i * 2.65, x = p.x + c * row + s * col, z = p.z - s * row + c * col; if (!ok(x, z)) continue; const hh = h + Math.PI / 2 + (j & 1 ? Math.PI : 0) + (hash(id, i, j + 9) - .5) * .06, f = [-Math.sin(hh) * 2.1, -Math.cos(hh) * 2.1]; if (!ok(x + f[0], z + f[1]) || !ok(x - f[0], z - f[1])) continue; const r = world.roads.nearest(x, z, 8, (e) => e.c <= 6); if (r && r.dist < r.edge.w / 2 + 2.2 || !this.taugt(x, z, hh) || da.some((o) => eng(o, { x, z, heading: hh }))) continue; l.push({ x, z, heading: hh, key: `p${id}:${i}:${j}`, r: hash(id, i, j + 77), seed: id + i * 17 + j }); } return l;
  }
  /** Querneigung und Längsneigung des Stellplatzes (Steigung, 0 = eben) */
  steil(x, z, h) { const w = this.ctx.world, s = Math.sin(h), c = Math.cos(h), H = (u, v) => w.height(x + c * u + s * v, z - s * u + c * v); return [Math.abs(H(.8, 0) - H(-.8, 0)) / 1.6, Math.abs(H(0, 1.4) - H(0, -1.4)) / 2.8]; }
  clear(x, z, h, len = 4.6) { const { world, vegetation: V, furniture: M } = this.ctx, s = Math.sin(h), c = Math.cos(h), y = world.height(x, z); if (world.waterLevel(x, z) != null) return false; const [q, l] = this.steil(x, z, h); if (q > .16 || l > .2) return false; // an der Böschung parkt niemand
     const own = this.fleet.own; if (own && Math.abs(own.pos.x - x) < 8 && Math.abs(own.pos.z - z) < 8) return false; for (const d of [-len * .36, 0, len * .36]) if (world.collideCircle(x + s * d, z + c * d, .95, y, 1.4, .3).hit) return false; for (const v of this.fleet.list) if (Math.abs(v.pos.x - x) < 7 && Math.abs(v.pos.z - z) < 7 && Math.hypot(v.pos.x - x, v.pos.z - z) < 1.2 + (v.dims?.l ?? 4) * .5 + (Math.abs(Math.sin(v.heading - h)) > .5 ? 1.2 : 0) && this.fleet.gap(v, x, z) < (Math.abs((v.pos.x - x) * c - (v.pos.z - z) * s) < 1.9 ? len * .52 : 1)) return false;
     return !stammNah(V, x, z, h, 1.8, len, .12) && !M?.steht?.(x, z, h, 1.8, len) && !V?.ground?.heckeNah?.(x, z, h, 1.8, len); } // Laternen, Kästen, Stämme und Hecken haben erst nah am Spieler einen Körper, Autos kommen früher
  /** freier Stellplatz in der Nähe, für das eigene Auto */
  spotNear(x, z, r = 120) { const { roads } = this.ctx.world; let b = null, m = r * r; for (const e of roads.edges) { if (e.c < 2 || e.c > 4 || e.br || e.tu || e.len < 14 || e.w < 4) continue; const dx = e.p[0] - x, dz = e.p[1] - z; if (dx * dx + dz * dz > (r + e.len) ** 2) continue; for (let d = 7; d < e.len - 5; d += 5) { const p = roads.at(e, d), h = p.heading, o = e.w / 2 - .7, X = p.x + Math.cos(h) * o, Z = p.z - Math.sin(h) * o, q = (X - x) ** 2 + (Z - z) ** 2; if (q < m && q > 16 && this.clear(X, Z, h)) { m = q; b = { x: X, z: Z, heading: h }; } } } return b; }
  taken(v) { if (v.slot) { v.slot.v = null; v.slot.gone = true; v.slot.um = this.ctx.time.now + 45; v.slot = null; v.parked = false; v.loose = true; } }
  /** darf jetzt etwas auf den festen Plätzen stehen? */
  frei() { const { minigames: M, story: S, missionen: A } = this.ctx; return !M?.active && !S?.active && !A?.lauf; }
  /** liegt der Platz im Blickfeld (Wände zählen nicht)? */
  imBild(s) { const c = this.ctx.camera, e = c.matrixWorld.elements, dx = s.x - c.position.x, dz = s.z - c.position.z, d = Math.hypot(dx, dz) || 1, l = Math.hypot(e[8], e[10]) || 1; return d < 130 && -(dx * e[8] + dz * e[10]) / d / l > .45; }
  /** Feste Plätze: beginnt ein Spiel oder Kapitel, fahren die unberührten Autos weg; was nicht hinpasste oder mitgenommen wurde, bekommt außer Sicht einen neuen Versuch */
  _festen(F) {
    const T = this.ctx.time.now, frei = this.frei(); for (const [k, s] of this.slots) { if (!s.fest) continue; const v = s.v; if (v) { if (!frei && !v.driver && v !== this.ctx.player.vehicle) { this.fleet.remove(v); s.v = null; this.slots.delete(k); } continue; } const d = Math.hypot(s.x - F.x, s.z - F.z); if (T > (s.um ?? 0) && (s.bad ? d > 26 || !this.imBild(s) : d > 40 && !this.imBild(s))) { s.gone = s.bad = false; this.slots.delete(k); } }
  }
  setDensity(d) { this.density = d; }
  update(dt, F) {
    if (!this.on) return; this.t -= dt; const { world, minigames } = this.ctx, fleet = this.fleet;
    // In Fahrt liegt der Kreis bis zu 70 m voraus: gleich viele Autos, aber sie stehen schon, bevor man sie sieht. Beim Anhalten wandert er langsam zurück
    if (dt > 0) { const sx = F.x - (this.lx ?? F.x), sz = F.z - (this.lz ?? F.z), s = Math.hypot(sx, sz), k = Math.min(1, dt * 3); if (s > 60) this.vor = 0; else { const v = s / dt; if (v > 2) { this.rx += (sx / s - this.rx) * k; this.rz += (sz / s - this.rz) * k; } const z = Math.min(70, Math.max(0, v - 5) * 4); this.vor += (z - this.vor) * Math.min(1, dt * (z > this.vor ? 1 : .15)); } }
    const { rx, rz } = this, C = { x: F.x + rx * this.vor, z: F.z + rz * this.vor };
    if (this.t <= 0) {
      this.t = .8; const want = this.want = new Map(), R = world.roads, seen = new Set(), n = Math.ceil(R_IN / 32), cx = Math.floor(C.x / 32), cz = Math.floor(C.z / 32), max = [18, 28, MAX][this.ctx.quality], bis = performance.now() + (this.warm > 3 ? 2 : 40); let l = [], spaeter = false; // neue Straßen kosten: höchstens 2 ms je Runde, der Rest gleich danach
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const e of R.grid.get((cx + i) * 73856093 ^ (cz + j) * 19349663) ?? []) { if (seen.has(e)) continue; seen.add(e); if (!this.edges.has(e.i) && performance.now() > bis) { spaeter = true; continue; } for (const s of this.edge(e)) l.push(s); } for (const s of this.fest({ i: -1 })) l.push(s); for (const p of world.pois('parking')) if (Math.abs(p.x - C.x) < R_IN + 40 && Math.abs(p.z - C.z) < R_IN + 40) { if (!this.lots.has(p) && performance.now() > bis) { spaeter = true; continue; } for (const s of this.lot(p)) l.push(s); }
      l = l.map((s) => [Math.hypot(s.x - C.x, s.z - C.z), s]).filter((q) => q[0] < R_IN && (q[1].fest ? this.frei() : this.density >= 1 || q[1].r < this.density)).sort((a, b) => !!b[1].fest - !!a[1].fest || a[0] - b[0]).slice(0, max); for (const [, s] of l) want.set(s.key, s);
      for (const [k, s] of this.slots) { const d = Math.hypot(s.x - C.x, s.z - C.z); if (d > R_OUT || !want.has(k) && d > R_IN * .7) { if (s.v && !s.v.driver && s.v !== this.ctx.player.vehicle) { if (Math.hypot(s.v.pos.x - F.x, s.v.pos.z - F.z) > ((s.x - F.x) * rx + (s.z - F.z) * rz > 0 ? 150 : 90)) { fleet.remove(s.v); s.v = null; } else continue; } if (d > 320 || !s.gone) this.slots.delete(k); } }
      if (spaeter) this.t = .1; this._festen(F); this.queue = l.filter(([, s]) => !this.slots.has(s.key)).map((q) => q[1]);
      for (const v of [...fleet.list]) if (v.loose && !v.driver && !v.mine && !v.temp && v !== this.ctx.player.vehicle && Math.hypot(v.pos.x - F.x, v.pos.z - F.z) > 260 && (this.ctx.traffic?.verdeckt?.(v.pos.x, v.pos.y + 1, v.pos.z, 60) ?? true)) fleet.remove(v); // stehen gelassene Autos verschwinden erst weit weg und nie vor den Augen
    }
    for (let i = 0, t0 = performance.now(); i < 2 && this.queue.length && takt.darf(this.ctx, 'autos', .5); i++, takt.nimm(this.ctx, performance.now() - t0), t0 = performance.now()) { const s = this.queue.shift(); if (this.slots.has(s.key)) continue; const d = Math.hypot(s.x - F.x, s.z - F.z); if (d < 26 && this.warm > 3 && this.ctx.time.now - (this.jump ?? -9) > (s.fest ? 6 : 3) && (!s.fest || this.imBild(s))) { if (!s.fest) this.slots.set(s.key, s); continue; } // nichts direkt vor der Nase auftauchen lassen
      if (minigames?.active && d < 70 || this.ctx.furniture?.zellen && !this.ctx.furniture.ready(s.x, s.z, 5)) continue; const t = s.type ??= pick(s.r); if (!fleet.types[t]) continue; if (!this.clear(s.x, s.z, s.heading, s.fest ? fleet.types[t].dims?.l : undefined)) { s.bad = true; s.um = this.ctx.time.now + 5; this.slots.set(s.key, s); continue; } const v = fleet.spawn(t, s.x, s.z, s.heading, { seed: Math.abs(s.seed), ...s.color && { color: s.color } }); if (!v) continue; v.parked = true; v.slot = s; s.v = v; s.gone = false; this.slots.set(s.key, s); v.sleep(); }
    if (Math.hypot(F.x - (this.lx ?? 1e9), F.z - (this.lz ?? 1e9)) > 60) this.jump = this.ctx.time.now; this.lx = F.x; this.lz = F.z; this.warm = (this.warm ?? 0) + dt;
  }
}

// Weltwissen ohne Grafik: Höhen, Boden, Wasser, Kollision, Straßennetz, Orte. Alle anderen Systeme fragen hier.
import { X0, X1, Z0, Z1, TILE, NTX, NTZ, tileOf } from '../core/geo.js';
import { waterAt } from '../player/water.js';
import { oderSelbst } from '../core/oder-selbst.js';
import { takt } from '../core/takt.js';
import { HANDY } from '../core/handy.js';
import { ebnen } from './planum.js';
import { feinboden } from '../landmarks/schule/hof-boden-form.js';
const W = 2561, H = 1921, STEP = 4, CELL = 16, GW = 5120, GH = 3840;
export const SURFACES = ['grass', 'field', 'forest', 'garden', 'gravel', 'sand', 'paving', 'asphalt', 'water', 'pitch', 'park', 'cobble', 'ballast', 'meadow'];
const url = (p) => new URL('data/' + p, document.baseURI).href;
async function get(p, kind) { try { const r = await fetch(url(p)); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) throw new Error(r.status); return await r[kind](); } catch (e) { console.warn('[welt] fehlt:', p, e.message); return null; } }
const key = (i, j) => i * 73856093 ^ j * 19349663, LEER = [], STRASSE = ['asphalt', 'cobble', 'paving', 'gravel'];

export default {
  id: 'world',
  async init(ctx) {
    this.ctx = ctx; this.colliders = new Map(); this.tiles = new Map(); this.stamp = 0; this.gruben = []; this.gb = [1e9, 1e9, -1e9, -1e9];
    const [ter, roads, water, poi, rail, meta, ground] = await Promise.all([get('terrain.bin', 'arrayBuffer'), get('roads.json', 'json'), get('water.json', 'json'), get('poi.json', 'json'), get('rail.json', 'json'), get('meta.json', 'json'), this._classes()]);
    this.h = ter && ter.byteLength >= W * H * 2 ? new Int16Array(ter, 0, W * H) : new Int16Array(W * H).fill(900);
    this.classes = ground; this.meta = meta ?? {}; this.rail = rail ?? { lines: [], platforms: [], main: [] }; this.poi = poi?.poi ?? [];
    ebnen(this); // Startbahn auf dem Düsenhof: eben, bevor Gelände, Bewuchs und Straßen daraus gerechnet werden
    this._water(water ?? { bodies: [] }); this._roads(roads ?? { names: [], nodes: [], edges: [] });
    this.fein = feinboden(this); // Schulhof: Höhen alle 1 m, Bodenklassen alle 0,5 m
    for (const p of this.rail.platforms ?? []) this.addCollider({ type: 'poly', pts: p.p, y0: p.y - 1, y1: p.y + (p.h ?? .55), walkable: true, kind: 'platform' });
    await this.loadAround(0, 0, 900);
  },
  update() { const p = this.ctx.player?.pos; if (p && this.ctx.time.frame % 30 === 0) this.loadAround(p.x, p.z, 800); },

  // --- Gelände ---
  /** Geländehöhe (y in m) */
  height(x, z) {
    const F = this.fein; if (F && x >= F.x0 && x < F.x1 && z >= F.z0 && z < F.z1) { const p = x - F.x0, q = z - F.z0, i = p | 0, j = q | 0, a = p - i, b = q - j, h = F.h, w = F.nx + 1, k = j * w + i; return a + b < 1 ? h[k] + (h[k + 1] - h[k]) * a + (h[k + w] - h[k]) * b : h[k + w + 1] + (h[k + w] - h[k + w + 1]) * (1 - a) + (h[k + 1] - h[k + w + 1]) * (1 - b); }
    let u = (x - X0) / STEP, v = (z - Z0) / STEP; u = u < 0 ? 0 : u > W - 1.001 ? W - 1.001 : u; v = v < 0 ? 0 : v > H - 1.001 ? H - 1.001 : v;
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i, h = this.h;
    // gleiche Dreiecksteilung wie das Geländenetz: Diagonale von (i+1,j) nach (i,j+1)
    return (a + b < 1 ? h[k] + (h[k + 1] - h[k]) * a + (h[k + W] - h[k]) * b : h[k + W + 1] + (h[k + W] - h[k + W + 1]) * (1 - a) + (h[k + 1] - h[k + W + 1]) * (1 - b)) / 100;
  },
  normal(x, z, out) { const e = 2, a = this.height(x - e, z), b = this.height(x + e, z), c = this.height(x, z - e), d = this.height(x, z + e); return (out ?? new this.ctx.THREE.Vector3()).set(a - b, 2 * e, c - d).normalize(); },
  /** Begehbare Oberfläche an (x,z), höchstens yHint + step hoch: Gelände, Brücken, begehbare Körper. -> {y, kind, collider} */
  ground(x, z, yHint = 1e9, step = .55) {
    let y = this.height(x, z), kind = 'terrain', col = null; const G = this.gb; if (x > G[0] && x < G[2] && z > G[1] && z < G[3]) { const g = this.inGrube(x, z, yHint); if (g) { y = g.y0; kind = 'grube'; } }
    for (const c of this._at(x, z)) if (c.walkable) { const t = c.top ? c.top(x, z) : c.y1; if (t != null && t > y && t <= yHint + step && inside(c, x, z)) { y = t; kind = c.kind ?? 'solid'; col = c; } }
    return { y, kind, collider: col };
  },
  // --- Gruben ---
  /** Untergeschoss: Innerhalb des Umrisses pts ([[x, z], ...] oder flach) gibt es unterhalb von y1 (Oberkante, meist der Erdgeschossboden) kein Gelände, der Grund liegt auf y0. height() bleibt überall, wie es ist;
   *  wer drinnen einen Mindestboden braucht, fragt boden(x, z, y). ground(), raycast(), Geländenetz und Kamera kennen Gruben von selbst. vor: [{x, z, h}, ...] = freie Stellen draußen vor den Türen (dorthin setzen Teleport und Karte). -> entfernen() */
  grube({ pts, y0, y1, vor = [], name }) {
    const p = Array.isArray(pts[0]) ? pts.flat() : [...pts], g = { pts: p, y0, y1, vor, name, bb: [1e9, 1e9, -1e9, -1e9] }; for (let i = 0; i < p.length; i += 2) { g.bb[0] = Math.min(g.bb[0], p[i]); g.bb[1] = Math.min(g.bb[1], p[i + 1]); g.bb[2] = Math.max(g.bb[2], p[i]); g.bb[3] = Math.max(g.bb[3], p[i + 1]); }
    const kasten = () => { this.gb = this.gruben.reduce((b, q) => [Math.min(b[0], q.bb[0]), Math.min(b[1], q.bb[1]), Math.max(b[2], q.bb[2]), Math.max(b[3], q.bb[3])], [1e9, 1e9, -1e9, -1e9]); }; this.gruben.push(g); kasten(); this.ctx?.bus?.emit('world:grube', { g });
    return () => { const i = this.gruben.indexOf(g); if (i < 0) return; this.gruben.splice(i, 1); kasten(); this.ctx?.bus?.emit('world:grube', { g, weg: true }); };
  },
  /** Grube, in der (x, z) liegt und deren Oberkante über y liegt, sonst null. Ohne y zählt nur der Umriss. */
  inGrube(x, z, y = -1e9) { const G = this.gb; if (!(x > G[0] && x < G[2] && z > G[1] && z < G[3])) return null; for (const g of this.gruben) if (y < g.y1 && x > g.bb[0] && x < g.bb[2] && z > g.bb[1] && z < g.bb[3] && pip(g.pts, x, z)) return g; return null; },
  /** Schritt von draußen über den Umriss einer Grube? Für alle, die draußen bleiben: Passanten, Bolle */
  schwelle(x0, z0, x1, z1) { return !!this.gruben.length && !!this.inGrube(x1, z1) && !this.inGrube(x0, z0); },
  /** freie Stelle draußen vor der nächsten Tür, wenn (x, z) in einem begehbaren Haus mit Grube liegt: {x, z, h (Blick zur Tür)}, sonst null. von {x, z}: die Tür, die von dort aus am nächsten liegt */
  vorTuer(x, z, von = { x, z }) { let b = null, m = 1e9; for (const v of this.inGrube(x, z)?.vor ?? []) { const d = Math.hypot(v.x - von.x, v.z - von.z); if (d < m) { m = d; b = v; } } return b; },
  /** tiefster Grund für etwas, das sich auf Höhe y befindet: Gelände, in einem Untergeschoss dessen Sohle */
  boden(x, z, y) { return this.inGrube(x, z, y)?.y0 ?? this.height(x, z); },
  /** Unterkante des nächsten Körpers über der Höhe y (Decke, Treppenlauf, Dach), sonst Infinity */
  decke(x, z, y) { let u = Infinity; for (const c of this._at(x, z)) if (c.y0 > y && c.y0 < u && !c.ghost && c.kind !== 'vehicle' && inside(c, x, z)) u = c.y0; return u; },
  classAt(x, z) { if (!this.classes) return 0; const F = this.fein; if (F && x >= F.x0 && x < F.x1 && z >= F.z0 && z < F.z1) return F.k[((z - F.z0) * 2 | 0) * F.kx + ((x - F.x0) * 2 | 0)]; const i = (x - X0) / 2 | 0, j = (z - Z0) / 2 | 0; return i < 0 || j < 0 || i >= GW || j >= GH ? 0 : this.classes[j * GW + i]; },
  /** Belag: Name aus SURFACES, Straßen gehen vor */
  surface(x, z) { const r = this.roads.nearest(x, z, 12); if (r && r.dist < r.edge.w / 2 + .2) return ['asphalt', 'cobble', 'paving', 'gravel'][r.edge.s ?? 0]; return SURFACES[this.classAt(x, z)] ?? 'grass'; },
  /** Wasserspiegel (y) an der Stelle oder null */
  waterLevel(x, z) { return waterAt(this, x, z); },
  waterDepth(x, z) { const l = this.waterLevel(x, z); return l == null ? 0 : Math.max(0, l - this.height(x, z)); },

  // --- Kollision ---
  /** {type:'poly', pts:[x,z,...]} | {type:'box', x,z,w,d,rot} | {type:'circle', x,z,r}; dazu y0,y1, walkable?, top?(x,z), kind?, data?. Gibt den Körper zurück (für removeCollider). */
  addCollider(c) {
    if (c.type === 'box') { const s = Math.sin(c.rot ?? 0), k = Math.cos(c.rot ?? 0), a = c.w / 2, b = c.d / 2; c.pts = [[-a, -b], [a, -b], [a, b], [-a, b]].flatMap(([u, v]) => [c.x + u * k + v * s, c.z - u * s + v * k]); }
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    if (c.type === 'circle') { x0 = c.x - c.r; x1 = c.x + c.r; z0 = c.z - c.r; z1 = c.z + c.r; } else for (let i = 0; i < c.pts.length; i += 2) { x0 = Math.min(x0, c.pts[i]); x1 = Math.max(x1, c.pts[i]); z0 = Math.min(z0, c.pts[i + 1]); z1 = Math.max(z1, c.pts[i + 1]); }
    c.bb = [x0, z0, x1, z1]; c.y0 ??= -100; c.y1 ??= 1000; c.cells = [];
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = key(i, j); if (!this.colliders.has(k)) this.colliders.set(k, []); this.colliders.get(k).push(c); c.cells.push(k); }
    return c;
  },
  removeCollider(c) { for (const q of c?.mit ?? []) this.removeCollider(q); for (const k of c?.cells ?? []) { const l = this.colliders.get(k), i = l?.indexOf(c) ?? -1; if (i >= 0) l.splice(i, 1); } if (c) c.cells = []; },
  _at(x, z) { return this.colliders.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []; },
  /** Körper in der Nähe (ohne Doppelte) */
  near(x, z, r) { const s = new Set(); for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (const c of this.colliders.get(key(i, j)) ?? []) if (c.bb[0] <= x + r && c.bb[2] >= x - r && c.bb[1] <= z + r && c.bb[3] >= z - r) s.add(c); return s; },
  /** Schiebt einen stehenden Zylinder (Fuß y, Höhe h, Radius r) aus Wänden. -> {x, z, hit, nx, nz, collider} */
  collideCircle(x, z, r, y, h = 1.8, step = .5) {
    let hit = false, nx = 0, nz = 0, col = null;
    for (let it = 0; it < 3; it++) { let any = false;
      for (const c of this.near(x, z, r)) {
        if (c.ghost || y + h <= c.y0) continue; const top = c.top ? c.top(x, z) ?? c.y1 : c.y1; if (y + step >= top || c.top && c.kind === 'bridge' && y + h <= top - 1.2) continue; // unter schrägen Brücken zählt die Deckhöhe an dieser Stelle
        let px = 0, pz = 0, d;
        if (c.type === 'circle') { const dx = x - c.x, dz = z - c.z; d = Math.hypot(dx, dz) || .001; const o = r + c.r - d; if (o <= 0) continue; px = dx / d; pz = dz / d; x += px * o; z += pz * o; }
        else { const q = edge(c.pts, x, z), ins = pip(c.pts, x, z); if (!ins && q.d >= r) continue; let dx = x - q.x, dz = z - q.z; d = Math.hypot(dx, dz); if (d < 1e-4) { dx = q.nx; dz = q.nz; d = 1; } px = dx / d; pz = dz / d; if (ins) { px = -px; pz = -pz; } x = q.x + px * (r + .001); z = q.z + pz * (r + .001); }
        any = hit = true; nx = px; nz = pz; col = c;
      } if (!any) break; }
    return { x, z, hit, nx, nz, collider: col };
  },
  /** Strahl gegen Gelände und Körper. o, d: Vector3 (d normiert). -> {dist, x,y,z, kind, collider} | null */
  raycast(o, d, max = 200, opt = {}) {
    let best = max, res = null; const L = Math.hypot(d.x, d.z);
    const G = this.gb, tief = this.gruben.length && Math.min(o.x, o.x + d.x * max) < G[2] && Math.max(o.x, o.x + d.x * max) > G[0] && Math.min(o.z, o.z + d.z * max) < G[3] && Math.max(o.z, o.z + d.z * max) > G[1], h = tief ? (s) => this.boden(o.x + d.x * s, o.z + d.z * s, o.y + d.y * s) : (s) => this.height(o.x + d.x * s, o.z + d.z * s); // nur Strahlen durch eine Grube fragen nach ihrem Umriss
    if (!opt.noTerrain) for (let s = 0, p = 0; s <= max; p = s, s += Math.max(.5, Math.min(8, (o.y + d.y * s - h(s)) * .5))) if (o.y + d.y * s < h(s)) { let a = p, b = s; for (let i = 0; i < 10; i++) { const m = (a + b) / 2; if (o.y + d.y * m < h(m)) b = m; else a = m; } best = b; res = { dist: b, kind: 'terrain' }; break; }
    const seen = new Set(), test = (c) => { if (seen.has(c) || c.ghost || opt.skip === c) return; seen.add(c);
      const chk = (s) => { if (s > 0 && s < best) { const y = o.y + d.y * s; if (y >= c.y0 && y <= c.y1) { best = s; res = { dist: s, kind: c.kind ?? 'solid', collider: c }; } } };
      if (c.type === 'circle') { const fx = o.x - c.x, fz = o.z - c.z, A = L * L, B = 2 * (fx * d.x + fz * d.z), D = B * B - 4 * A * (fx * fx + fz * fz - c.r * c.r); if (D >= 0 && A > 0) chk((-B - Math.sqrt(D)) / 2 / A); }
      else { const p = c.pts; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], q = d.x * ez - d.z * ex; if (Math.abs(q) < 1e-9) continue; const s = ((p[j] - o.x) * ez - (p[j + 1] - o.z) * ex) / q, u = ((p[j] - o.x) * d.z - (p[j + 1] - o.z) * d.x) / q; if (u >= 0 && u <= 1) chk(s); }
        if (d.y < -1e-6 && o.y > c.y1) { const s = (c.y1 - o.y) / d.y; if (s < best && pip(p, o.x + d.x * s, o.z + d.z * s)) { best = s; res = { dist: s, kind: c.kind ?? 'solid', collider: c, top: true }; } } } };
    for (let s = 0; s <= best + CELL; s += CELL * .5) { const x = o.x + d.x * s, z = o.z + d.z * s; for (const c of this._at(x, z)) test(c); if (L < .01) break; }
    return res && Object.assign(res, { x: o.x + d.x * best, y: o.y + d.y * best, z: o.z + d.z * best });
  },

  // --- Gebäude ---
  /** Gebäude einer Kachel in Weltmetern: {i, pts, holes, g, h, r, t, a, k, wall, roof, l, n, s, f, x, u (Durchfahrt)}. Einmal geladen, von allen geteilt. */
  tileBuildings(tx, tz) {
    if (tx < 0 || tz < 0 || tx >= NTX || tz >= NTZ) return Promise.resolve([]); const id = tz * NTX + tx;
    if (!this.tiles.has(id)) { const p = get(`buildings/${tx}_${tz}.json`, 'text').then((s) => { const r = (this.reihe ?? Promise.resolve()).then(() => this._haeuser(s, tx, tz)); this.reihe = r.catch(() => {}); return r; }); this.tiles.set(id, p); }
    return this.tiles.get(id);
  },
  /** Häuser einer Kachel in Weltmeter umrechnen und als Körper eintragen: eine Kachel nach der anderen, während des Spiels in Scheiben von 1,5 ms (eine ganze Altstadtkachel kostet 6 bis 9 ms) */
  async _haeuser(text, tx, tz) {
    let t0 = performance.now(), d = null, n = 0; const luft = () => (++n & 15) === 1 && performance.now() - t0 > 1.5 && !takt.frei(this.ctx), pause = () => new Promise((r) => setTimeout(r, 5)).then(() => { t0 = performance.now(); }); try { d = text && JSON.parse(text); } catch (e) { console.warn('[welt] fehlt:', tx, tz, e.message); } if (luft()) await pause();
    const ox = X0 + tx * TILE, oz = Z0 + tz * TILE, ring = (p) => p.map((v, i) => v / 10 + (i % 2 ? oz : ox));
    const list = []; for (const b of d?.b ?? []) { if (luft()) await pause(); list.push({ i: b.i, pts: ring(b.p), holes: b.q?.map(ring), g: b.g / 10, h: b.h / 10, r: b.r / 10, t: b.t, a: b.a, k: b.k, wall: b.w, roof: b.d, l: b.l, n: b.n, s: b.s, o: b.o, x: b.x, u: b.u && { y: b.u.y / 10, r: b.u.r.map(ring), c: b.u.c.map(ring) }, f: b.f?.map((q) => [q[0], ...q.slice(1).map((v, i) => i % 3 === 0 ? v / 10 + ox : i % 3 === 2 ? v / 10 + oz : v / 10)]) }); }
    const wand = (b, pts, y0) => this.addCollider({ type: 'poly', pts, y0, y1: b.t === 0 ? b.h : (b.h + b.r) / 2, walkable: true, kind: 'building', data: b });
    for (const b of list) if (!b.x) { if (luft()) await pause(); const u = b.u; b.collider = wand(b, u?.c[0] ?? b.pts, u && !u.c.length ? u.y : b.g - 3); if (u) b.collider.mit = [...u.c.slice(1).map((p) => wand(b, p, b.g - 3)), ...(u.c.length ? u.r.map((p) => wand(b, p, u.y)) : [])]; } // Haus mit Durchfahrt (u): Wände daneben, darüber der Rest des Hauses
    n = 0; if (luft()) await pause(); this.ctx.bus.emit('tile:buildings', { tx, tz, list }); return list;
  },
  loadAround(x, z, r) { const [a, b] = tileOf(x - r, z - r), [c, d] = tileOf(x + r, z + r), l = []; for (let i = a; i <= c; i++) for (let j = b; j <= d; j++) l.push(this.tileBuildings(i, j)); return Promise.all(l); },
  /** Gebäude, in dem oder an dem (x,z) liegt */
  buildingAt(x, z) { for (const c of this._at(x, z)) if (c.kind === 'building' && pip(c.pts, x, z)) return c.data; return null; },
  pois(kind) { return kind ? this.poi.filter((p) => p.k === kind) : this.poi; },
  nearestPoi(x, z, kind, max = 1e9) { let b = null, m = max * max; for (const p of this.poi) if (!kind || p.k === kind) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; b = p; } } return b; },

  async _classes() { try { const r = await fetch(url('ground.png')); if (!r.ok || /html/.test(r.headers.get('content-type'))) return null; const blob = await r.blob();
    const selbst = async () => { const b = await createImageBitmap(blob, { colorSpaceConversion: 'none' }), out = new Uint8Array(GW * GH), n = 480, c = new OffscreenCanvas(GW, n), g = c.getContext('2d', { willReadFrequently: true }); for (let y = 0; y < GH; y += n) { g.drawImage(b, 0, -y); const d = g.getImageData(0, 0, GW, n).data; for (let i = 0, k = y * GW; i < d.length; i += 4) out[k++] = d[i]; } b.close(); return out; };
    return await oderSelbst(new Promise((ok, no) => { const w = new Worker(new URL('./world-worker.js', import.meta.url), { type: 'module', name: 'boden' }); w.onmessage = ({ data }) => { w.terminate(); ok(data); }; w.onerror = (e) => { w.terminate(); no(new Error(e.message ?? 'Worker')); }; w.postMessage({ blob, W: GW, H: GH, sparsam: HANDY }); }), 900, selbst); } catch (e) { console.warn('[welt] ground.png', e); return null; } },
  _water(w) { this.water = w; this.wgrid = new Map(); for (const b of w.bodies) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < b.o.length; i += 2) { x0 = Math.min(x0, b.o[i]); x1 = Math.max(x1, b.o[i]); z0 = Math.min(z0, b.o[i + 1]); z1 = Math.max(z1, b.o[i + 1]); } b.bb = [x0, z0, x1, z1]; for (let i = Math.floor(x0 / 64); i <= Math.floor(x1 / 64); i++) for (let j = Math.floor(z0 / 64); j <= Math.floor(z1 / 64); j++) { const k = key(i, j); if (!this.wgrid.has(k)) this.wgrid.set(k, []); this.wgrid.get(k).push(b); } } },
  _roads(r) { this.roads = new Roads(r); /** führt die gerade Linie über mehr als 16 m Wasser? */ this.roads.nass = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 8); let m = 0; for (let k = 1; k < n; k++) { if (this.waterLevel(ax + (bx - ax) * k / n, az + (bz - az) * k / n) == null) m = 0; else if (++m > 2) return true; } return false; }; for (const e of this.roads.edges) if (e.br && e.y) this.addCollider({ type: 'poly', pts: ribbon(e.p, e.w / 2 + 1.2), y0: Math.min(...e.y) - 1.2, y1: Math.max(...e.y), top: (x, z) => { const q = along(e, x, z); return q.d < e.w / 2 + 1.2 ? q.y : null; }, walkable: true, kind: 'bridge', data: e }); },
};

/** Straßennetz. Kante: {a, b, p:[x,z,...], w, c, n, ln, ow, v, s, br, y, tu, sw, len, i} */
class Roads {
  constructor({ names, nodes, edges }) {
    const kein = new Set(names.flatMap((n, i) => /^(Notfalltreppe|Garagenein- und Ausfahrt|Kiesgrube Fa\. Lehmann|Single Trail)$/.test(n) ? [i] : [])); for (const e of edges) if (kein.has(e.n)) e.n = -1; // Beschreibungen aus OpenStreetMap, keine Straßennamen
    this.names = names; this.nodes = nodes; this.edges = edges; this.grid = new Map(); this.adj = Array.from({ length: nodes.length / 2 }, () => []);
    edges.forEach((e, i) => { e.i = i; e.len = 0; for (let k = 2; k < e.p.length; k += 2) { const x = e.p[k - 2], z = e.p[k - 1], X = e.p[k], Z = e.p[k + 1]; e.len += Math.hypot(X - x, Z - z); for (let a = Math.floor(Math.min(x, X) / 32); a <= Math.floor(Math.max(x, X) / 32); a++) for (let b = Math.floor(Math.min(z, Z) / 32); b <= Math.floor(Math.max(z, Z) / 32); b++) { const q = key(a, b); if (!this.grid.has(q)) this.grid.set(q, new Set()); this.grid.get(q).add(e); } } this.adj[e.a]?.push({ e, to: e.b, dir: 1 }); this.adj[e.b]?.push({ e, to: e.a, dir: -1 }); });
  }
  node(i) { return { x: this.nodes[i * 2], z: this.nodes[i * 2 + 1] }; }
  /** nächste Kante: {edge, dist, x, z, s (m ab Anfang), heading (rad, Fahrtrichtung a->b)}; filter(edge) optional */
  nearest(x, z, max = 80, filter) {
    let best = null, m = max; const n = Math.ceil(max / 32), cx = Math.floor(x / 32), cz = Math.floor(z / 32), seen = new Set();
    for (let r = 0; r <= n && !(best && m < (r - 1) * 32); r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; for (const e of this.grid.get(key(cx + i, cz + j)) ?? []) { if (seen.has(e) || filter && !filter(e)) continue; seen.add(e); const q = along(e, x, z); if (q.d < m) { m = q.d; best = { edge: e, dist: q.d, x: q.x, z: q.z, s: q.s, y: q.y, heading: q.heading }; } } }
    return best;
  }
  name(e) { return e?.n >= 0 ? this.names[e.n] : ''; }
  streetName(x, z) { return this.name(this.nearest(x, z, 60, (e) => e.n >= 0)?.edge); }
  /** Punkt auf Kante bei s Metern: {x, z, y?, heading}; heading = Winkel um y, 0 = nach Norden (-z), positiv = nach links (Westen), wie Object3D.rotation.y eines nach -z schauenden Modells */
  at(e, s) { let k = 2, l; for (; k < e.p.length; k += 2) { l = Math.hypot(e.p[k] - e.p[k - 2], e.p[k + 1] - e.p[k - 1]); if (s <= l || k === e.p.length - 2) break; s -= l; } const t = l ? Math.max(0, Math.min(1, s / l)) : 0, dx = e.p[k] - e.p[k - 2], dz = e.p[k + 1] - e.p[k - 1]; return { x: e.p[k - 2] + dx * t, z: e.p[k - 1] + dz * t, y: e.y ? e.y[k / 2 - 1] + (e.y[k / 2] - e.y[k / 2 - 1]) * t : undefined, heading: Math.atan2(-dx, -dz) }; }
  /** Weg über das Netz: [{x,z}, ...] oder null. mode 'car' (Klasse <= 6, Einbahn beachtet) oder 'foot' */
  route(ax, az, bx, bz, mode = 'car') {
    const p = this.path(ax, az, bx, bz, mode); if (!p) return null; const out = [{ x: ax, z: az }], { A, B } = p;
    p.forEach(({ e, dir }, i) => { // Geht es über die Kante, an der man steht, beginnt der Weg dort und nicht erst am Knoten im Rücken; am Ziel ebenso
      const n = e.p.length, von = !i && e === A.edge ? A : null, bis = i === p.length - 1 && e === B.edge ? B : null; let s = dir > 0 ? 0 : e.len; if (von?.dist > 6) out.push({ x: von.x, z: von.z });
      for (let k = 0; k < n; k += 2) { const j = dir > 0 ? k : n - 2 - k, q = j - 2 * dir; if (k) s += dir * Math.hypot(e.p[j] - e.p[q], e.p[j + 1] - e.p[q + 1]); if (von && (s - von.s) * dir <= 0 || bis && (s - bis.s) * dir >= 0) continue; out.push({ x: e.p[j], z: e.p[j + 1] }); }
      if (bis?.dist > 6) out.push({ x: bis.x, z: bis.z });
    });
    out.push({ x: bx, z: bz }); return out;
  }
  /** Kanten des Wegs als [{e, dir}, ...] mit A, B = nächste Punkte am Netz. Erste und letzte Kante sind die, auf denen Start und Ziel liegen (route() schneidet sie zu) */
  path(ax, az, bx, bz, mode = 'car') {
    const auto = mode === 'car', geht = auto ? (e) => e.c <= 6 : (e) => e.c > 0 || e.sw, T = this._teile(mode, geht), A0 = this.nearest(ax, az, 400, geht), B0 = this.nearest(bx, bz, 400, geht); if (!A0 || !B0) return null;
    const teil = T.nr[A0.edge.a] === T.nr[B0.edge.a] ? T.nr[A0.edge.a] : T.haupt, ok = (e) => geht(e) && T.nr[e.a] === teil, A = ok(A0.edge) ? A0 : this.nearest(ax, az, 800, ok); if (!A) return null;
    // Bis zu vier Wege in Zielnähe: Es zählt Weg plus Rest querfeldein, über Wasser geht es nicht
    const Z = [], weite = Math.min(800, B0.dist * 1.8 + 60); for (let k = 0; k < 4; k++) { const B = this.nearest(bx, bz, Z.length ? weite : 800, (e) => ok(e) && !Z.some((q) => q.B.edge === e)); if (!B) break; Z.push({ B, rest: B.dist * (auto ? 1.5 : 2.5) + (B.dist > 20 && this.nass?.(B.x, B.z, bx, bz) ? 4000 : 0) }); if (B.dist < 25) break; } if (!Z.length) return null;
    const F = (e) => auto ? 50 / (e.v || 30) : 1, g = new Map(), from = new Map(), heap = [], done = new Set(), an = new Map(); Z.forEach((q, i) => { const e = q.B.edge; for (const [n, c] of [[e.a, q.B.s], [e.b, auto && e.ow ? Infinity : e.len - q.B.s]]) if (c < Infinity) { if (!an.has(n)) an.set(n, []); an.get(n).push([c * F(e) + q.rest, i]); } });
    const push = (v) => { heap.push(v); let i = heap.length - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
    const zu = (n, c, l) => { if (c >= (g.get(n) ?? Infinity)) return; g.set(n, c); from.set(n, l); const q = this.node(n); push([c + Math.hypot(q.x - bx, q.z - bz) * .5, n]); }, a = A.edge;
    Z.forEach((q, i) => { const d = q.B.s - A.s; if (q.B.edge === a && !(auto && a.ow && d < 0)) push([Math.abs(d) * F(a) + q.rest, -1 - i, { e: a, dir: d < 0 ? -1 : 1 }]); });
    zu(a.b, (a.len - A.s) * F(a), { e: a, dir: 1, los: 1 }); if (!(auto && a.ow)) zu(a.a, A.s * F(a), { e: a, dir: -1, los: 1 });
    while (heap.length) { const [, u, l0] = pop();
      if (u < 0) { const B = Z[-1 - u].B, r = [l0]; if (l0.von != null) for (let k = l0.von; ;) { const f = from.get(k); r.push(f); if (f.los) break; k = f.dir > 0 ? f.e.a : f.e.b; } r.reverse(); return Object.assign(r, { A, B }); }
      if (done.has(u)) continue; done.add(u); const c0 = g.get(u);
      for (const [c, i] of an.get(u) ?? []) push([c0 + c, -1 - i, { e: Z[i].B.edge, dir: u === Z[i].B.edge.a ? 1 : -1, von: u }]);
      for (const l of this.adj[u]) if (ok(l.e) && !(auto && l.e.ow && l.dir < 0) && !done.has(l.to)) zu(l.to, c0 + l.e.len * F(l.e), l); }
    return null;
  }
  /** zusammenhängende Netzteile je Fortbewegung: nr je Knoten, haupt = der größte */
  _teile(mode, geht) {
    const alt = (this.teile ??= {})[mode]; if (alt) return alt; const n = this.adj.length, nr = new Int32Array(n).fill(-1); let haupt = 0, best = 0, k = 0;
    for (let i = 0; i < n; i++) { if (nr[i] >= 0) continue; const l = [i]; nr[i] = k; for (let q = 0; q < l.length; q++) for (const { e, to } of this.adj[l[q]]) if (nr[to] < 0 && geht(e)) { nr[to] = k; l.push(to); } if (l.length > best) { best = l.length; haupt = k; } k++; }
    return this.teile[mode] = { nr, haupt };
  }
}
export function pip(p, x, z) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }
export function inside(c, x, z) { return c.type === 'circle' ? (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r : pip(c.pts, x, z); }
function edge(p, x, z) { let b = { d: 1e9 }; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], l = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - p[j]) * ex + (z - p[j + 1]) * ez) / l)), X = p[j] + ex * t, Z = p[j + 1] + ez * t, d = Math.hypot(x - X, z - Z); if (d < b.d) { const L = Math.sqrt(l); b = { d, x: X, z: Z, nx: ez / L, nz: -ex / L }; } } return b; }
export function along(e, x, z) { const p = e.p; let b = { d: 1e9 }, s = 0; for (let k = 2; k < p.length; k += 2) { const ex = p[k] - p[k - 2], ez = p[k + 1] - p[k - 1], l = Math.hypot(ex, ez) || 1e-6, t = Math.max(0, Math.min(1, ((x - p[k - 2]) * ex + (z - p[k - 1]) * ez) / l / l)), X = p[k - 2] + ex * t, Z = p[k - 1] + ez * t, d = Math.hypot(x - X, z - Z); if (d < b.d) b = { d, x: X, z: Z, s: s + l * t, heading: Math.atan2(-ex, -ez), y: e.y ? e.y[k / 2 - 1] + (e.y[k / 2] - e.y[k / 2 - 1]) * t : undefined }; s += l; } return b; }
/** Band um eine Linie als Polygon [x,z,...] */
export function ribbon(p, r) { const L = [], R = []; for (let k = 0; k < p.length; k += 2) { const a = Math.max(0, k - 2), b = Math.min(p.length - 2, k + 2), dx = p[b] - p[a], dz = p[b + 1] - p[a + 1], l = Math.hypot(dx, dz) || 1; L.push(p[k] - dz / l * r, p[k + 1] + dx / l * r); R.unshift(p[k] + dz / l * r, p[k + 1] - dx / l * r); } return [...L, ...R]; }
export { X0, X1, Z0, Z1, TILE };

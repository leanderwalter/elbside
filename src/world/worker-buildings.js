// Worker: lädt Gebäudekacheln, baut Geometrie (buildings-build.js) und schickt fertige Felder zurück.
import { X0, Z0, TILE, NTX, NTZ } from '../core/geo.js';
import { Buf, Edges, Streets, build, decode, extras } from './buildings-build.js';
let base = '', streets = new Streets(null), poi = [], poisOf = new Map(), stray = [], hidden = new Set(), hv = 0, ready, walls = [], canopies = []; const cache = new Map(), where = new Map();
const get = async (p) => { try { const r = await fetch(base + p); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) return null; return await r.json(); } catch { return null; } };

function tile(tx, tz) {
  if (tx < 0 || tz < 0 || tx >= NTX || tz >= NTZ) return Promise.resolve([]); const k = tz * NTX + tx; let t = cache.get(k); if (t) { cache.delete(k); cache.set(k, t); return t; }
  t = get(`buildings/${tx}_${tz}.json`).then((d) => { const l = decode(d, X0 + tx * TILE, Z0 + tz * TILE); for (const b of l) where.set(b.i, k); return l; }); cache.set(k, t);
  if (cache.size > 60) cache.delete(cache.keys().next().value); return t;
}
/** Höhenabfrage auf dem mitgeschickten Ausschnitt: x0,z0 Ecke, n Spalten, 4 m, cm */
const heights = (h) => (x, z) => { const u = Math.min(h.n - 1.001, Math.max(0, (x - h.x0) / 4)), v = Math.min(h.m - 1.001, Math.max(0, (z - h.z0) / 4)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * h.n + i, d = h.d; return (d[k] * (1 - a) * (1 - b) + d[k + 1] * a * (1 - b) + d[k + h.n] * (1 - a) * b + d[k + h.n + 1] * a * b) / 100; };

async function job(m) {
  await ready; const t0 = performance.now(), n = m.t === 'far' ? 2 : 1, tx = m.tx, tz = m.tz, own = [], all = [];
  for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) { const l = await tile(tx + i, tz + j); all.push(l); if (i >= 0 && j >= 0 && i < n && j < n) own.push(...l); }
  // Nachbarkacheln nur für Brandwände; Kanten-Gitter je Auftrag (klein, schnell)
  const edges = new Edges(), ax = X0 + tx * TILE - 30, az = Z0 + tz * TILE - 30, bx = ax + n * TILE + 60, bz = az + n * TILE + 60;
  for (const l of all) for (const b of l) { b.edges = null; b.hid = hidden.has(b.i); } const ver = hv; for (const l of all) edges.add(l.filter((b) => b.pts[0] > ax && b.pts[0] < bx && b.pts[1] > az && b.pts[1] < bz));
  const ox = X0 + (tx + n / 2) * TILE, oz = Z0 + (tz + n / 2) * TILE, near = m.t === 'near', S = near ? 100 : 50, B = new Buf(S, ox, oz), det = [];
  if (near && stray.length) assign(own, tx, tz);
  const o = { list: own, edges, streets, H: heights(m.H), pois: poisOf, poi, hidden, near, ox, oz, base: B, det: !m.det ? null : (x, z) => { const k = (x > ox ? 1 : 0) + (z > oz ? 2 : 0); return det[k] ??= new Buf(S, ox, oz); }, err: (b, e) => { if (!job.e) { job.e = 1; postMessage({ t: 'err', i: b.i, m: String(e.stack ?? e) }); } } }, r = build(o), in_ = (q) => q.p[0] >= ax + 30 && q.p[0] < bx - 30 && q.p[1] >= az + 30 && q.p[1] < bz - 30; extras(o, walls.filter(in_), canopies.filter(in_));
  const out = { t: m.t, tx, tz, full: !!m.det, hv: ver, base: B.out(), det: near ? [0, 1, 2, 3].map((k) => det[k]?.out() ?? null) : null, signs: r.signs, doors: r.doors, count: own.length, ms: performance.now() - t0 };
  const tr = []; for (const g of [out.base, ...(out.det ?? [])]) if (g) tr.push(g.pos.buffer, g.nor.buffer, g.uv.buffer, g.m.buffer, g.c.buffer, g.idx.buffer); postMessage(out, tr);
}
/** Orte ohne Gebäudenummer dem nächsten Haus geben */
function assign(list, tx, tz) { const x0 = X0 + tx * TILE, z0 = Z0 + tz * TILE; stray = stray.filter((i) => { const q = poi[i]; if (q.x < x0 || q.z < z0 || q.x >= x0 + TILE || q.z >= z0 + TILE) return true; let bb = null, bd = 7; for (const b of list) { if (b.k === 7 || q.x < b.bb[0] - 7 || q.x > b.bb[2] + 7 || q.z < b.bb[1] - 7 || q.z > b.bb[3] + 7) continue; for (const e of b.edges) { const u = Math.max(0, Math.min(e.L, (q.x - e.x0) * e.dx + (q.z - e.z0) * e.dz)), d = Math.hypot(e.x0 + e.dx * u - q.x, e.z0 + e.dz * u - q.z); if (d < bd) { bd = d; bb = b; } } } if (bb) put(bb.i, i); return false; }); }
const put = (b, i) => { if (!poisOf.has(b)) poisOf.set(b, []); poisOf.get(b).push(i); };

let chain = Promise.resolve();
onmessage = ({ data: m }) => {
  if (m.t === 'init') { base = m.base; poi = m.poi; const K = new Set(['shop', 'food', 'pub', 'pharmacy', 'bakery', 'hotel', 'museum']); poi.forEach((q, i) => { if (!q.n || !K.has(q.k)) return; if (q.b != null) put(q.b, i); else stray.push(i); }); walls = m.walls ?? []; canopies = m.canopies ?? []; ready = get('roads.json').then((r) => { streets = new Streets(r); }); }
  else if (m.t === 'hide') { for (const [i, v] of m.list) if (v) hidden.add(i); else hidden.delete(i); const s = new Set(m.list.map(([i]) => where.get(i)).filter((k) => k != null)); postMessage({ t: 'dirty', hv: ++hv, tiles: [...s].map((k) => [k % NTX, k / NTX | 0]) }); }
  else chain = chain.then(() => job(m)).catch((e) => postMessage({ t: 'fail', kind: m.t, tx: m.tx, tz: m.tz, m: String(e.stack ?? e) }));
};

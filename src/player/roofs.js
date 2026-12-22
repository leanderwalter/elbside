// Begehbare Dächer: gibt den Gebäudekörpern der Welt eine Dachhöhe top(x,z) statt der halben Firsthöhe. Echte Dachflächen (f) wo vorhanden, sonst aus Dachform, Firstrichtung, Traufe und First.
import { pip } from '../world/world.js';

export function roofs(ctx) {
  const patch = (list) => { for (const b of list ?? []) if (b.collider && b.t !== 0 && !b.collider.top) b.collider.top = lazy(b); };
  for (const p of ctx.world.tiles?.values?.() ?? []) Promise.resolve(p).then(patch);
  ctx.bus.on('tile:buildings', ({ list }) => patch(list));
}
function lazy(b) { let f = null; return (x, z) => { const q = b.collider.bb; if (x < q[0] || x > q[2] || z < q[1] || z > q[3]) return null; return (f ??= make(b))(x, z); }; }
/** Dachhöhe eines Gebäudes als Funktion (x, z) -> y */
export function make(b) {
  const planes = [];
  for (const q of b.f ?? []) {
    if (q[0] !== 1 || q.length < 10) continue; const n = (q.length - 1) / 3; let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0; const p = [];
    for (let i = 0; i < n; i++) { const a = 1 + i * 3, c = 1 + (i + 1) % n * 3; nx += (q[a + 1] - q[c + 1]) * (q[a + 2] + q[c + 2]); ny += (q[a + 2] - q[c + 2]) * (q[a] + q[c]); nz += (q[a] - q[c]) * (q[a + 1] + q[c + 1]); cx += q[a] / n; cy += q[a + 1] / n; cz += q[a + 2] / n; p.push(q[a], q[a + 2]); }
    if (Math.abs(ny) > 1e-3) planes.push({ p, a: -nx / ny, b: -nz / ny, c: cy + (nx * cx + nz * cz) / ny });
  }
  const f = shape(b); if (!planes.length) return f;
  return (x, z) => { let y = -1e9; for (const q of planes) if (pip(q.p, x, z)) y = Math.max(y, q.a * x + q.b * z + q.c); return y > -1e8 ? Math.min(b.r + .5, Math.max(b.g, y)) : f(x, z); };
}
function shape(b) {
  const a = (b.a ?? 0) * Math.PI / 180, dx = Math.cos(a), dz = -Math.sin(a), ex = -dz, ez = dx, up = b.r - b.h; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (let i = 0; i < b.pts.length; i += 2) { const u = b.pts[i] * dx + b.pts[i + 1] * dz, v = b.pts[i] * ex + b.pts[i + 1] * ez; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const W = Math.max(.5, (v1 - v0) / 2), L = Math.max(.5, (u1 - u0) / 2), U = (u0 + u1) / 2, V = (v0 + v1) / 2;
  return (x, z) => {
    const u = Math.abs(x * dx + z * dz - U), s = x * ex + z * ez - V, v = Math.abs(s), k = Math.max(0, 1 - v / W);
    switch (b.t) {
      case 1: return b.h + up * k;
      case 2: return b.h + up * Math.min(k, Math.max(0, (L - u) / W));
      case 3: return b.h + up * Math.max(0, Math.min(1, .5 + s / W / 2));
      case 4: return b.h + up * Math.min(1, Math.min(k, Math.max(0, (L - u) / W)) * 2.6);
      case 5: return b.h + up * Math.min(k, Math.max(0, 1 - u / L));
      case 6: return b.h + up * Math.sqrt(Math.max(0, 1 - v * v / W / W));
      default: return b.h;
    }
  };
}

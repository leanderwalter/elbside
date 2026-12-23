// Schnelle Wasserabfrage: gleiche Antwort wie world.waterLevel, aber je 32-m-Feld vorsortiert. (Der Umriss der Elbe hat sehr viele Punkte, und ihr Rahmen deckt die halbe Karte ab.)
import { pip } from '../world/world.js';
const C = 32, cells = new Map(), NONE = []; let zahl = -1;
/** Wasserspiegel (y) an (x,z) oder null */
export function waterAt(world, x, z) {
  const n = world.water?.bodies?.length ?? 0; if (n !== zahl) { cells.clear(); zahl = n; } // neue Gewässer (Freibad) kommen erst später dazu
  const i = Math.floor(x / C), j = Math.floor(z / C), k = i * 4096 + j; let l = cells.get(k); if (l === undefined) cells.set(k, l = build(world, i * C, j * C));
  for (const b of l) if ((b.full || pip(b.b.o, x, z)) && !b.b.h?.some((h) => pip(h, x, z))) return b.b.y; return null;
}
function build(world, x0, z0) {
  const x1 = x0 + C, z1 = z0 + C, out = []; if (!world.water?.bodies) return NONE;
  for (const b of world.water.bodies) { const q = b.bb; if (!q || q[0] > x1 || q[2] < x0 || q[1] > z1 || q[3] < z0) continue; const p = b.o; let edge = false; for (let i = 0, j = p.length - 2; i < p.length && !edge; j = i, i += 2) edge = !(Math.max(p[i], p[j]) < x0 || Math.min(p[i], p[j]) > x1 || Math.max(p[i + 1], p[j + 1]) < z0 || Math.min(p[i + 1], p[j + 1]) > z1); if (edge) out.push({ b, full: false }); else if (pip(p, x0 + C / 2, z0 + C / 2)) out.push({ b, full: true }); }
  return out.length ? out : NONE;
}

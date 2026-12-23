// Schnelle Wasserabfrage: gleiche Antwort wie der Umriss selbst, aber je 32-m-Feld vorsortiert. Der Umriss der Elbe hat sehr viele Punkte, und ihr Rahmen deckt die halbe Karte ab;
// am Ufer kostete jede Frage früher einen Gang um den ganzen Fluss. Jetzt zählen nur die Kanten, die ein Strahl nach rechts von diesem Feld aus treffen kann.
const C = 32, cells = new Map(), reihen = new Map(), NONE = []; let zahl = -1;
/** Wasserspiegel (y) an (x,z) oder null */
export function waterAt(world, x, z) {
  const n = world.water?.bodies?.length ?? 0; if (n !== zahl) { cells.clear(); reihen.clear(); zahl = n; } // neue Gewässer (Freibad) kommen erst später dazu
  const i = Math.floor(x / C), j = Math.floor(z / C), k = i * 4096 + j; let l = cells.get(k); if (l === undefined) cells.set(k, l = build(world, i * C, j * C, j));
  for (const b of l) if ((b.o === null || drin(b.o, x, z)) && !(b.h !== null && b.h.some((h) => drin(h, x, z)))) return b.b.y; return null;
}
/** wie pip() in world.js, aber über eine Kantenliste [x, z, x', z', ...] */
function drin(e, x, z) { let c = false; for (let k = 0; k < e.length; k += 4) if ((e[k + 1] > z) !== (e[k + 3] > z) && x < (e[k + 2] - e[k]) * (z - e[k + 1]) / (e[k + 3] - e[k + 1]) + e[k]) c = !c; return c; }
/** Kanten eines Rings, die den Streifen z0..z1 berühren */
function streifen(p, z0, z1) { const l = []; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const a = p[i + 1], b = p[j + 1]; if (!(a < z0 && b < z0 || a > z1 && b > z1)) l.push(p[i], a, p[j], b); } return l; }
/** alles, was in einer 32 m hohen Reihe liegt */
function reihe(world, j, z0, z1) { let r = reihen.get(j); if (!r) { r = []; for (const b of world.water.bodies) { const q = b.bb; if (q && q[1] <= z1 && q[3] >= z0) r.push({ q, b, o: streifen(b.o, z0, z1), h: (b.h ?? []).map((h) => streifen(h, z0, z1)).filter((h) => h.length) }); } reihen.set(j, r); } return r; }
/** Kanten ganz links vom Feld fallen weg, ein Strahl nach rechts trifft sie nie */
function rechts(e, x0) { const l = []; for (let k = 0; k < e.length; k += 4) if (e[k] >= x0 - .01 || e[k + 2] >= x0 - .01) l.push(e[k], e[k + 1], e[k + 2], e[k + 3]); return Float64Array.from(l); }
function build(world, x0, z0, j) {
  const x1 = x0 + C, z1 = z0 + C, out = []; if (!world.water?.bodies) return NONE;
  for (const { q, b, o, h } of reihe(world, j, z0, z1)) {
    if (q[0] > x1 || q[2] < x0) continue; let rand = false; for (let k = 0; k < o.length && !rand; k += 4) rand = !(Math.max(o[k], o[k + 2]) < x0 || Math.min(o[k], o[k + 2]) > x1); // Ufer im Feld?
    if (!rand && !drin(o, x0 + C / 2, z0 + C / 2)) continue; const H = h.map((e) => rechts(e, x0)).filter((e) => e.length); out.push({ b, o: rand ? rechts(o, x0) : null, h: H.length ? H : null });
  }
  return out.length ? out : NONE;
}

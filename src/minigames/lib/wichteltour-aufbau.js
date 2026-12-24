// Wichteltour: setzt Ziele, Schneemänner und Martins Auftritt an die echte Stadt. Ohne Grafik (auch für die Bots in node).
//   stelle(world, S) -> { ziele, maenner, martin (Meter) }
//   Ziel: {art, x, y, z (hier landet das Päckchen), bx, bz, by (Wandpunkt am Boden), nx, nz (zur Straße), s, boden, i, b? (Haus)}; bolle zusätzlich auto {x, z, h}, huette zählt als 'schlot'
import { ZIELE, MAENNER, MARTIN_BEI } from './wichteltour-daten.js';
import { kegel } from './wichteltour-regeln.js';
const { sin, cos, hypot, sign, max } = Math;
export const HOCH = 3.1, SCHLOT_DACH = 1.15; // Balkonboden, Schornstein auf dem flachen Dach
const HUTTE = [.72, 3.5, -.9]; // Schornsteinkopf der Bretterhütte im Wandrahmen (wichteltour-bau.js)

/** Hauswand bei (x, z), von der Strecke aus gesehen: {x, z, nx, nz, b} */
function wand(world, S, x, z) {
  const q = S.suche(x, z), p = { ...S.an(q.s) }, dx = x - p.x, dz = z - p.z, l = hypot(dx, dz) || 1, d = { x: dx / l, y: 0, z: dz / l }, o = { x: p.x, y: p.y + 2.4, z: p.z }; let h = null, bau = null; for (let k = 0, m = 0; k < 28 && m < l + 5; k++) { h = world.raycast(o, d, l + 5 - m, { noTerrain: true }); if (!h || h.kind === 'building') break; if (h.kind === 'solid' && h.collider?.type === 'poly' && Math.abs(m + h.dist - l) < 1) { bau = { ...h }; break; } /* Wahrzeichen: feste Mauer statt Haus */ o.x = h.x + d.x * .35; o.z = h.z + d.z * .35; m += h.dist + .35; }
  h = bau ?? h; if (!bau && h?.kind !== 'building') return null; const c = world.collideCircle(h.x - d.x * .12, h.z - d.z * .12, .35, p.y + 1, 1.2), n = hypot(c.nx, c.nz) > .5 ? c : { nx: -d.x, nz: -d.z }; return { x: h.x, z: h.z, nx: n.nx, nz: n.nz, b: h.collider?.data };
}
export function stelle(world, S) {
  const ziele = []; let bolle = 0;
  for (const [a, x0, z0, h] of ZIELE) {
    let z = null; const boden = (x, zz) => world.ground(x, zz, world.height(x, zz) + .6, .5).y;
    if (a === 'bolle') { const q = S.suche(x0, z0), p = S.an(q.s), rx = cos(h), rz = -sin(h), seit = sign((p.x - x0) * rx + (p.z - z0) * rz), y = world.height(x0, z0); z = { art: 'bolle', nr: bolle++, x: x0 + rx * seit * .9 - sin(h) * .3, z: z0 + rz * seit * .9 - cos(h) * .3, y: y + 1.2, boden: y, nx: rx * seit, nz: rz * seit, auto: { x: x0, z: z0, h, seit } }; }
    else if (a === 'huette') { const nx = -sin(h), nz = -cos(h), y = boden(x0, z0), [u, v, w] = HUTTE; z = { art: 'schlot', huette: true, bx: x0, bz: z0, by: y, boden: y, nx, nz, x: x0 + nz * u + nx * w, z: z0 - nx * u + nz * w, y: y + v }; }
    else { const w = wand(world, S, x0, z0); if (!w) { console.warn('[wichteltour] keine Wand bei', x0, z0); continue; } const y = boden(w.x + w.nx * .9, w.z + w.nz * .9), aus = a === 'schlot' ? -1.1 : a === 'balkon' ? .7 : .75; z = { art: a, bx: w.x, bz: w.z, by: y, boden: y, nx: w.nx, nz: w.nz, b: w.b, x: w.x + w.nx * aus, z: w.z + w.nz * aus, y: a === 'tuer' ? y + .3 : a === 'balkon' ? y + HOCH + .9 : (w.b?.h ?? y + 3.3) + SCHLOT_DACH }; }
    z.s = S.suche(z.x, z.z).s; ziele.push(z);
  }
  ziele.sort((p, q) => p.s - q.s); ziele.forEach((z, i) => { z.i = i; });
  const maenner = MAENNER.map(([x, z, n, echt]) => { const s = S.suche(x, z).s, g = kegel({ ...S.an(s) }, n, echt); g.s = s + n * .5; for (const p of g.pins) p.y = max(world.height(p.x, p.z), world.ground(p.x, p.z, world.height(p.x, p.z) + .5, .4).y); return g; });
  return { ziele, maenner, martin: S.suche(...MARTIN_BEI).s };
}

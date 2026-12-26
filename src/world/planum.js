// Der Düsenhof: Lage der Startbahn und das eingeebnete Gelände darunter. Nur Daten und Rechnen, darum darf world.js es vor allen anderen laden.
// Lage geprüft (alle Straßen, Gleise, Gewässer, Häuser, Bäume): Acker südlich der Elbe, 3,7 km östlich der Altstadt, von Natur aus nur 2,2 m Höhenunterschied. Startrichtung zeigt auf die Altstadt, dahinter sind es 9 km bis zum Kartenrand.
// a läuft in Startrichtung (0 = Mitte der Bahn), s nach rechts. Das Vorfeld liegt links der Bahn (s negativ), zur Bahn führen zwei Rollwege.
import { X0, Z0 } from '../core/geo.js';
import { planieren, boeden } from './plaetze.js';

const H = 62 * Math.PI / 180, FX = -Math.sin(H), FZ = -Math.cos(H);
export const HORST = { x: 3425, z: 1500, heading: H, length: 1000, width: 34, y: 3.7, vorfeld: { a0: -95, a1: 95, s0: -142, s1: -66 }, rollweg: [-78, 78] };
/** Punkt auf dem Düsenhof: a Meter in Startrichtung, s Meter nach rechts */
export const punkt = (a, s = 0) => ({ x: HORST.x + FX * a - FZ * s, z: HORST.z + FZ * a + FX * s });
/** umgekehrt: Weltpunkt -> { a, s } */
export const lage = (x, z) => { const dx = x - HORST.x, dz = z - HORST.z; return { a: dx * FX + dz * FZ, s: -dx * FZ + dz * FX }; };
/** Der Jet am Rand des Vorfelds, Nase zur Bahn, und wo man zu Fuß danebensteht */
export const JETPLATZ = { ...punkt(0, -92), h: H - Math.PI / 2 };
export const JETFUSS = (() => { const p = punkt(3.5, -86.5), z = punkt(-3.5, -90.5); return { ...p, h: Math.atan2(p.x - z.x, p.z - z.z) }; })();
export const STARTPUNKT = { ...punkt(-462), h: H };

const EBEN = [[-590, 590, -46, 46], [-172, 172, -199, -46]], BETON = [[-543, 543, -16, 16], [-93, 93, -140, -68], [-86, -70, -70, -14], [70, 86, -70, -14]] /* zwei Meter schmaler als die Platten, sonst schaut die graue Bodenfarbe neben ihnen aus dem Gras */, RAND = 44;
const weg = (R, a, s) => { let d = 1e9; for (const [a0, a1, s0, s1] of R) d = Math.min(d, Math.hypot(Math.max(a0 - a, 0, a - a1), Math.max(s0 - s, 0, s - s1))); return d; };
/** Gelände glattziehen, Böschung ringsum, Bodenart Beton und kurzes Gras. Läuft einmal, bevor Netz, Bewuchs und Straßen daraus gerechnet werden */
export function ebnen(world) {
  if (world.planiert || !world.h) return; world.planiert = true; const h = world.h, k = world.classes, R = 700, W = 2561, y = HORST.y * 100;
  for (let j = Math.floor((HORST.z - R - Z0) / 4); j <= (HORST.z + R - Z0) / 4; j++) for (let i = Math.floor((HORST.x - R - X0) / 4); i <= (HORST.x + R - X0) / 4; i++) { const p = lage(X0 + i * 4, Z0 + j * 4), d = weg(EBEN, p.a, p.s); if (d >= RAND) continue; const t = d / RAND, u = 1 - t * t * (3 - 2 * t), q = j * W + i; h[q] = Math.round(h[q] + (y - h[q]) * u); }
  if (k) for (let j = Math.floor((HORST.z - R - Z0) / 2); j <= (HORST.z + R - Z0) / 2; j++) for (let i = Math.floor((HORST.x - R - X0) / 2); i <= (HORST.x + R - X0) / 2; i++) { const p = lage(X0 + i * 2 + 1, Z0 + j * 2 + 1); if (weg(EBEN, p.a, p.s) < 12) k[j * 5120 + i] = weg(BETON, p.a, p.s) <= 0 ? 7 : 9; }
  planieren(h); if (k) boeden(k); // Stadion im Volkspark, Reinsdorf, Kaufland
}

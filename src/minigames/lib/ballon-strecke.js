// Strecke der Ballonfahrt: Start, Ziele, Türme, Stromleitung, Postballons. Weltkoordinaten, siehe docs/DATEN.md.
export const START = { x: -44, z: -378 };
export const WIESE = { x: -290, z: 690, r: [9, 22, 42] };
/** Ziele in der Reihenfolge, in der der Wind sie anbietet. r: Mitte, Ring, Rand (m) */
export const ZIELE = [
  { id: 'schwan', name: 'Schwan', x: -116, z: -216, r: [4, 9, 17], hoch: 32 },
  { id: 'markt', name: 'Markt', x: -12, z: 5, r: [6, 13, 23] },
  { id: 'stadion', name: 'Anstoßkreis', x: 122, z: 228, r: [7, 15, 28] },
  { id: 'kahn', name: 'Lastkahn', x: 120, z: 1010, r: [6, 14, 26], faehrt: true },
];
/** Der Kahn fährt flussabwärts am Nordufer entlang */
export function kahn(t, out = {}) { const x = 330 - t * 1.35; out.x = x; out.z = 1021 + Math.min(0, x - 170) * .1; out.kurs = Math.PI / 2 - (x < 170 ? .1 : 0); return out; }
/** Türme und Schlote, an denen man hängen bleibt: Fuß egal, Spitze y */
export const TUERME = [
  { id: 'stadtkirche', x: 65.9, z: -25.8, r: 5.5, y: 68 }, { id: 'stadtkirche', x: 66.7, z: -10.4, r: 5.5, y: 68 },
  { id: 'schlosskirche', x: -407.9, z: -10.8, r: 7.2, y: 88 }, { id: 'schlosskirche', x: -368.2, z: 8.6, r: 2.4, y: 61 },
];
/** Hochspannung quer vor der Wiese: Mastfüße, Seile zwischen y+22 und y+31 */
export const MASTEN = [[-470, 432], [-300, 448], [-130, 452], [25, 470], [150, 520]].map(([x, z]) => ({ x, z }));
export const LEITUNG = { unten: 21, oben: 32 };

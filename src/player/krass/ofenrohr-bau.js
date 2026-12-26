// Ofenrohr: Opas Kachelofen auf der Schulter. Rauchrohr aus schwarzem Blech, in der Mitte noch ein Stück Ofen mit grünen Kacheln und Feuertür, hinten der Trichter, vorn schaut die Rakete heraus. Maße in mm wie in waffen-modelle.js.
import { Matrix4 } from 'three';
import { profil, klotz, rolle, FARBE as F } from '../waffe-bild.js';
import { dreh, farbe, kugel, rohr } from './lib-wumms.js';
const { PI, sin, cos } = Math, X = 34 /* rechts neben dem Kopf */, H = 104, R = 52;
const B = { blech: ['#2b2c2f', .46], blechHell: ['#4b4d52', .4], naht: ['#1b1c1f', .5], guss: ['#1d1d1f', .62], kachel: ['#1f6a49', .16], kachelHell: ['#3f9a6d', .14], fuge: ['#c9bda2', .85], messing: ['#d9a441', .22], holz: ['#7d4a24', .5], holzDunkel: ['#54311a', .6], glut: [[3.4, .85, .08], .9], glutHell: [[5, 2.4, .4], .9], rot: ['#c23422', .4], creme: ['#f1e4c8', .5], gelb: ['#f2b91d', .4], leder: ['#54331d', .62] }; // F erst in den Funktionen: waffe-bild.js lädt diese Datei, bevor es selbst fertig ist
const ring = (v, r, l, f) => rolle(v, H, X, r, l, f, 26);
/** Rakete, Mitte bei 0, Spitze vorn. Auch das, was nachher fliegt */
export function rakete(h = 0, x = 0, v = 0) {
  const p = (l) => l.map(([a, r]) => [a + v, r]), l = [dreh(p([[-150, 0], [-150, 30], [-138, 38], [70, 38], [74, 40], [84, 40], [88, 37]]), B.creme, { h, x }), dreh(p([[88, 37], [120, 35], [160, 26], [190, 13], [204, 0]]), B.rot, { h, x }), dreh(p([[-146, 39.4], [-96, 39.4]]), B.rot, { h, x }), dreh(p([[-172, 0], [-172, 27], [-150, 18], [-150, 0]]), B.guss, { h, x }), dreh(p([[-60, 39], [-46, 39]]), B.rot, { h, x }), dreh(p([[-36, 39], [-30, 39]]), B.gelb, { h, x }), rolle(208 + v, h, x, 4, 14, B.messing, 10)];
  // gemaltes Haifischmaul mit Brille: guckt links und rechts
  for (const s of [1, -1]) { l.push(kugel(104 + v, h + 14, x + s * 31, 13, 12, 8, B.creme, 12), kugel(109 + v, h + 14, x + s * 37, 6, 6, 4, F.dunkel, 10), profil([[62 + v, h - 20], [124 + v, h - 8], [118 + v, h - 22], [66 + v, h - 30]], 3, F.dunkel, { fase: .4, x: x + s * 33 })); for (let i = 0; i < 5; i++) l.push(profil([[70 + i * 10 + v, h - 18.6 + i * 1.9], [79 + i * 10 + v, h - 17 + i * 1.9], [74.5 + i * 10 + v, h - 26 + i * 1.5]], 2, B.creme, { fase: .2, x: x + s * 35 })); }
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, g = profil([[-158, 30], [-172, 78], [-140, 74], [-84, 34]], 5, i & 1 ? B.rot : B.gelb, { fase: 1 }); g.translate(0, 0, -v).applyMatrix4(MAT(a)).translate(x, h, 0); l.push(g); }
  return l;
}
const MAT = (a) => new Matrix4().makeRotationZ(a);
/** gewölbte Kachel auf dem Rohr: Winkel a, von v0 bis v1 */
function kachel(v0, v1, a, w, r, f, hell) { const m = (v0 + v1) / 2, l = v1 - v0, q = (rad, b, L, d, c) => { const g = klotz(0, 0, 0, L, d, b, c); g.translate(0, rad, -m).applyMatrix4(MAT(a)).translate(X, H, 0); return g; }; return [q(r, w, l, 9, f), q(r + 4.4, w * .72, l * .72, 5, hell), q(r + 6.6, w * .34, l * .34, 4, f)]; }

export default () => {
  const fest = [
    // Rohr: vorn und hinten dünneres Blech, dazwischen der Ofen
    dreh([[-420, R - 5], [-420, R], [-120, R]], B.blech, { h: H, x: X, n: 28 }), dreh([[120, R], [388, R], [392, R + 6], [404, R + 8], [410, R + 6], [410, R - 5], [380, R - 6], [330, R - 6]], B.blech, { h: H, x: X, n: 28 }), dreh([[330, 0], [330, R - 6]], F.dunkel, { h: H, x: X, n: 20 }),
    // Trichter hinten
    dreh([[-560, 0], [-430, 30], [-420, R - 6]].reverse(), F.dunkel, { h: H, x: X, n: 24 }), dreh([[-586, 84], [-592, 90], [-584, 93], [-520, 72], [-452, R + 5], [-416, R + 3]], B.blechHell, { h: H, x: X, n: 28 }), dreh([[-416, R - 6], [-452, R - 2], [-520, 66], [-586, 84]], B.naht, { h: H, x: X, n: 28 }),
    // Ofen: Gussrahmen
    dreh([[-124, R], [-124, R + 17], [-112, R + 20], [-100, R + 17], [-100, R]], B.guss, { h: H, x: X, n: 28 }), dreh([[100, R], [100, R + 17], [112, R + 20], [124, R + 17], [124, R]], B.guss, { h: H, x: X, n: 28 }), ring(0, R + 7, 202, B.fuge)];
  const NK = 9, da = 2 * PI / NK, wb = 2 * (R + 10) * Math.tan(da / 2) - 4; for (let i = 0; i < NK; i++) for (const [a, b] of [[-97, -35], [-31, 31], [35, 97]]) { const w = (i + .5) * da; if (Math.abs(((w - PI / 2 + PI * 3) % (2 * PI)) - PI) < .5 && b > -20) continue; /* links sitzt die Feuertür */ fest.push(...kachel(a, b, w, wb, R + 7, i + (a > 0 ? 1 : 0) & 1 ? B.kachel : ['#1a5c3f', .16], B.kachelHell)); }
  // Feuertür links, man sieht hinein: Glut hinter Gitter
  const x0 = X - R - 13; fest.push(profil([[-32, H - 36], [-32, H + 28], [-20, H + 40], [82, H + 40], [94, H + 28], [94, H - 36], [84, H - 42], [-22, H - 42]], 14, B.guss, { fase: 3, x: x0 + 2 }), farbe(profil([[-14, H - 24], [-14, H + 18], [-4, H + 28], [66, H + 28], [76, H + 18], [76, H - 24]], 4, F.rot, { fase: .5, x: x0 - 5 }), B.glut), farbe(profil([[0, H - 22], [6, H + 2], [14, H - 10], [26, H + 18], [36, H - 6], [46, H + 10], [55, H - 8], [64, H - 22]], 2.4, F.rot, { fase: .3, x: x0 - 7.4 }), B.glutHell));
  for (let i = 0; i < 5; i++) fest.push(klotz(-2 + i * 16.5, H + 2, x0 - 10, 3.4, 54, 3, B.guss)); fest.push(klotz(31, H + 6, x0 - 10.6, 92, 3.4, 3, B.guss), rolle(-26, H + 24, x0 - 8, 4, 18, B.messing, 10, 'h'), rolle(-26, H - 24, x0 - 8, 4, 18, B.messing, 10, 'h'), kugel(86, H + 2, x0 - 12, 7, 7, 7, B.messing, 12), rolle(86, H + 2, x0 - 6, 3, 10, B.messing, 8, 'x'));
  // Falze, Schellen, Drosselklappe
  for (const v of [-400, -300, -206, 168, 262, 356]) fest.push(ring(v, R + 3, 7, B.blechHell)); for (const v of [-150, 146]) fest.push(ring(v, R + 4, 16, F.kante), klotz(v, H + R + 8, X, 14, 12, 22, F.kante), rolle(v, H + R + 10, X, 3.6, 30, B.messing, 10, 'x')); fest.push(klotz(-255, H - 0, X + R + 1, 320, 3, 3, B.naht), klotz(262, H, X + R + 1, 240, 3, 3, B.naht));
  fest.push(rolle(230, H, X + R + 10, 4, 24, F.blank, 10, 'x'), ...[rohr([[230, H, X + R + 20], [236, H + 16, X + R + 24], [230, H + 34, X + R + 24], [218, H + 46, X + R + 22]], 4.4, F.blank, { n: 10 })], kugel(216, H + 50, X + R + 22, 8, 8, 8, B.holz, 10)); // Hebel der Klappe
  // Schulterpolster aus dem Topflappen, rot kariert
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const a = PI + (j - 1.5) * .34, g = klotz(0, 0, 0, 23, 13, 21, (i + j) & 1 ? B.rot : B.creme); g.translate(0, R + 7, 232 - i * 22.6).applyMatrix4(MAT(a)).translate(X, H, 0); fest.push(g); }
  // Griffe, Abzug
  fest.push(profil([[-26, 44], [-22, 14], [-38, -50], [-34, -58], [2, -58], [8, -52], [22, 0], [26, 44]], 30, B.holz, { fase: 5 }), klotz(20, 46, 6, 96, 12, 34, F.stahl), profil([[28, 42], [30, 6], [38, -1], [72, -1], [82, 7], [88, 42]], 9, F.stahl, { fase: 1.2, loch: [[34, 39], [36, 9], [41, 4], [69, 4], [76, 10], [81, 39]] }), profil([[58, 40], [53, 22], [50, 7], [54, 7], [60, 20], [65, 40]], 6, B.messing, { fase: .8 }));
  for (const s of [1, -1]) for (let r = 0; r < 5; r++) fest.push(klotz(-24 - r * 2.4, -34 + r * 10, s * 15, 22, 2, 1.4, B.holzDunkel, .2));
  fest.push(klotz(170, H - R - 12, X - 8, 30, 30, 26, F.stahl), rolle(170, H - R - 66, X - 12, 15, 76, B.holz, 16, 'h'), rolle(170, H - R - 106, X - 12, 17, 6, B.holzDunkel, 16, 'h'), rolle(170, H - R - 27, X - 12, 17, 6, B.holzDunkel, 16, 'h'));
  // Visier: ein Schürhaken, daneben das Ofenschild
  fest.push(rohr([[60, H + R + 22, X - 30], [150, H + R + 30, X - 34], [262, H + R + 30, X - 34], [282, H + R + 34, X - 34], [286, H + R + 52, X - 34], [272, H + R + 58, X - 34], [264, H + R + 46, X - 34]], 3.6, F.kante, { n: 34 }), klotz(150, H + R + 14, X - 32, 8, 34, 6, F.kante), kugel(50, H + R + 21, X - 30, 12, 7, 7, B.messing, 12));
  fest.push(profil([[-360, H - 16], [-360, H + 16], [-316, H + 16], [-316, H - 16]], 2.4, B.messing, { fase: .5, x: X - R - 2 })); for (let i = 0; i < 4; i++) fest.push(klotz(-352 + i * 9, H + 3, X - R - 3.8, i === 1 ? 3 : 5.4, 14, .8, F.tinte)); // Baujahr 1517
  // Lederriemen
  fest.push(rohr([[-300, H - R - 2, X], [-240, H - R - 60, X - 8], [-90, H - R - 96, X - 10], [60, H - R - 74, X - 6], [150, H - R - 4, X]], 6, B.leder, { n: 26, k: 6 }));
  return { fest, mag: rakete(H, X, 332), lauf: [X / 1000, H / 1000, -.43], auswurf: [X / 1000, H / 1000, .6], hub: 0 };
};

// Kehrwoche: ein Bodenstaubsauger aus dem Kulturhaus, dem jemand einen Schalltrichter der Blaskapelle vorn und einen Kissenbezug hinten angeschraubt hat. Der Stecker hängt lose herunter. Er läuft trotzdem.
import { profil, klotz, rolle, FARBE as F } from '../waffe-bild.js';
import { dreh, ring, kugel, kabel, wellschlauch, kranz } from './lib-strom-form.js';
const M = { mint: ['#4f9d8b', .34], mintHell: ['#86c9b4', .36], creme: ['#efe3c6', .42], orange: ['#e2672a', .4], orangeHell: ['#f58b3c', .42], chrom: ['#c8d0d6', .16], gummi: ['#1c1d20', .75], rillen: ['#34373b', .6], rot: ['#b92f27', .8], weiss: ['#f3ecdc', .82], borste: ['#2a2019', .85], borsteHell: ['#8a5a2a', .85], schlund: ['#0a0b0d', .9], holz: ['#9a6230', .55], stroh: ['#d9ae52', .8] };
const H = 80, { PI, cos, sin } = Math;
export default () => {
  const fest = [
    // Griff, Abzug
    profil([[-26, 34], [-24, 8], [-40, -56], [-36, -62], [2, -62], [8, -55], [24, 0], [30, 34]], 30, M.gummi, { fase: 5 }), profil([[28, 30], [30, 4], [38, -2], [72, -2], [82, 6], [88, 30]], 10, M.mint, { fase: 1.6, loch: [[34, 27], [36, 8], [41, 3], [69, 3], [76, 9], [81, 27]] }), profil([[58, 29], [54, 18], [51, 6], [55, 6], [60, 17], [65, 29]], 8, M.orange, { fase: 1 }), klotz(20, 28, 0, 150, 14, 24, M.gummi),
    // Kessel: stromlinienförmig wie ein Vorkriegs-Omnibus
    dreh([[-70, 0], [-70, 34], [-58, 48], [-20, 62], [40, 71], [120, 74], [190, 70], [226, 58], [240, 42], [240, 0]], (v, h) => v < -56 || v > 224 ? M.chrom : h < H - 34 ? M.creme : M.mint, { h: H, n: 34 }), ring(-24, H, 0, 62, 4.4, M.chrom, 34), ring(90, H, 0, 73.6, 3.4, M.chrom, 36), ring(196, H, 0, 69.4, 4.4, M.chrom, 34),
    // Tragebügel obenauf
    kabel([[-10, H + 58], [0, H + 96], [40, H + 108], [120, H + 108], [160, H + 96], [170, H + 62]], 8.5, M.gummi, 26, 9), kugel(-10, H + 60, 0, 13, M.chrom), kugel(170, H + 64, 0, 13, M.chrom),
    // Trichter: außen Chrom mit orangem Rand, innen orange, tief hinten schwarz
    dreh([[232, 30], [262, 27], [300, 29], [345, 36], [390, 49], [430, 69], [456, 92], [466, 108], [472, 109], [474, 104], [466, 98], [440, 72], [400, 47], [350, 31], [300, 23], [292, 0]], (v, h, x) => { const r = Math.hypot(h - H, x), innen = v < 466 && r < (v < 300 ? 25 : 29 + (v - 300) ** 2 * .0024); return v > 458 ? M.orangeHell : innen ? v < 352 ? M.schlund : M.orange : M.chrom; }, { h: H, n: 40 }), ring(250, H, 0, 31, 6, M.gummi, 24), ring(276, H, 0, 29, 3, M.orange, 24),
    // Manometer: steht auf „Hausmeister“
    rolle(60, H + 50, -44, 19, 14, M.chrom, 24, 'x'), rolle(60, H + 50, -51.6, 16.4, 1.4, M.creme, 24, 'x'), klotz(63, H + 53, -52.8, 17, 2.4, 1, F.rot, -.75), rolle(60, H + 50, -53, 3, 1.6, F.dunkel, 10, 'x'), ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = -.6 + i * .72; return klotz(60 + cos(a) * 12.6, H + 50 + sin(a) * 12.6, -52.6, 3.4, 1.6, .6, i > 4 ? F.rot : F.dunkel, a); }),
    // Kippschalter
    klotz(120, H + 60, -38, 26, 10, 16, M.gummi), klotz(124, H + 67, -40, 9, 11, 7, M.orange, .5),
    // Wellschlauch vom Kessel in den Beutel
    ...wellschlauch([[30, H + 40, 46], [0, H + 74, 70], [-60, H + 86, 66], [-112, H + 50, 34], [-124, H + 14, 8]], 14, M.rillen, M.gummi, 24), rolle(34, H + 36, 46, 19, 14, M.chrom, 20, 'x'),
    // Halsring, an dem der Beutel hängt
    rolle(-78, H, 0, 27, 24, M.chrom, 24), ring(-92, H, 0, 29, 6, M.orange, 24),
    // Kabel mit Stecker, der nirgends steckt
    kabel([[-36, 36, 34], [-62, -6, 44], [-40, -66, 46], [-2, -96, 40], [26, -66, 38], [20, -122, 36], [10, -156, 36]], 3.6, M.weiss, 40, 7), rolle(8, -168, 36, 11, 24, M.weiss, 14, 'h'), klotz(8, -160, 36, 26, 5, 14, M.creme), rolle(2, -188, 36, 2.5, 18, F.messing, 8, 'h'), rolle(14, -188, 36, 2.5, 18, F.messing, 8, 'h'),
  ];
  for (let i = 0; i < 9; i++) for (const s of [1, -1]) fest.push(klotz(150 + (i % 3) * 14, H + 14 - (i / 3 | 0) * 14, s * 71.4, 8, 5, 6, M.gummi)); // Lüftungsschlitze
  for (const s of [1, -1]) { fest.push(rolle(92, H - 2, s * 72.6, 25, 4, M.creme, 28, 'x'), ring(92, H - 2, s * 74.6, 25, 2, F.messing, 28, 'x')); // Wappen: Besen und Kehrblech über Kreuz
    fest.push(klotz(92, H - 2, s * 75.4, 40, 3.4, 1.6, M.holz, .78), profil([[72, H - 24], [84, H - 12], [79, H - 7], [66, H - 14]], 1.8, M.stroh, { fase: .3, x: s * 75.6 }), klotz(92, H - 2, s * 76, 34, 3, 1.2, F.dunkel, -.78), profil([[101, H - 12], [113, H - 24], [118, H - 13], [108, H - 5]], 1.8, F.rot, { fase: .3, x: s * 76 })); }
  fest.push(...kranz(44, H, (a, i) => klotz(478 + (i % 3) * 2, 102 + (i & 1 ? 1.6 : -1.4), 0, 26 + (i * 7) % 9, 5, 11, i % 4 ? M.borste : M.borsteHell, .16))); // Borsten rund um den Mund: gegen Kratzer im Parkett
  const zug = [rolle(338, H, 0, 9, 22, M.chrom, 16), dreh([[346, 9], [358, 4], [362, 0]], M.orangeHell, { h: H, n: 16 }), ...kranz(7, H, () => klotz(0, 18, 0, 3, 26, 13, M.creme).rotateY(.6).translate(0, 0, -338))];
  // Der Beutel ist Omas Bettbezug, prall gefüllt
  const karo = (v, h, x) => { const a = Math.atan2(x, h - H), q = ((a / PI * 16 + 64) / 2 | 0) + ((v + 330) / 20.8 | 0); return q & 1 ? M.weiss : M.rot; }, falte = (g) => { const P = g.attributes.position, N = 11; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i) - H, v = -P.getZ(i), r = Math.hypot(x, y); if (r < 6) continue; const a = Math.atan2(x, y), k = 1 + .05 * sin(a * N + v * .02) * (v > -130 || v < -270 ? 2.2 : 1); P.setXYZ(i, x * k, H + y * k - (v < -120 ? (-120 - v) * .07 : 0), -v); } g.computeVertexNormals(); return g; };
  const mag = [falte(dreh([[-318, 0], [-315, 18], [-303, 40], [-285, 53], [-265, 61], [-244, 65], [-223, 66.5], [-202, 65.5], [-181, 62], [-160, 56], [-141, 47], [-122, 36], [-104, 27], [-94, 28]], karo, { h: H, n: 32 })), ring(-106, H, 0, 28, 4, M.gummi, 24), kugel(-322, H - 16, 0, 9, M.rot)];
  return { fest, zug, mag, lauf: [0, H / 1000, -.5], auswurf: [.05, .12, .05], hub: 0 };
};
export const ACHSE = H / 1000;

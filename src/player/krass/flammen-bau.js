// Grillmeister: Gasbrenner mit Grillrost als Handschutz, roter Gasflasche als Magazin und einer Bratwurst als Visier. Achsen und Bausteine: ../waffen-modelle.js, lib-form.js
import { profil, klotz, rolle, FARBE as F } from '../waffe-bild.js';
import { dreh, rohr, ring } from './lib-form.js';
const { sin, cos, PI, sqrt } = Math, ROT = ['#c22a1c', .34], ROTD = ['#8d1c13', .45], CREME = ['#efe4cb', .5], HOLZ = ['#8a5228', .5], WURST = ['#a4532a', .42], KRUSTE = ['#4a1f10', .6], ZINK = ['#98a3a8', .3], GLUT = ['#ff7a1e', .6], GELB = ['#f0b323', .42];
export default () => {
  const fest = [
    profil([[-26, 34], [-24, 8], [-40, -56], [-38, -62], [0, -62], [6, -56], [20, -2], [26, 30]], 29, HOLZ, { fase: 4 }), rolle(-6, -20, 15, 4, 2, F.messing, 10, 'x'), rolle(-6, -20, -15, 4, 2, F.messing, 10, 'x'),
    // Gehäuse: rot emailliert wie der Kugelgrill, oben der Deckelgriff
    profil([[-96, 34], [-104, 58], [-96, 88], [-70, 104], [120, 104], [158, 92], [168, 72], [160, 40], [140, 30], [-84, 28]], 46, ROT, { fase: 9 }), profil([[-98, 60], [-98, 66], [164, 66], [164, 60]], 48, F.dunkel, { fase: 1 }), klotz(20, 124, 0, 74, 9, 13, HOLZ), klotz(-10, 113, 0, 7, 16, 9, F.blank), klotz(50, 113, 0, 7, 16, 9, F.blank),
    profil([[28, 32], [30, 4], [38, -2], [72, -2], [82, 6], [88, 32]], 9, F.stahl, { fase: 1.2, loch: [[34, 29], [36, 8], [41, 3], [69, 3], [76, 9], [81, 29]] }), profil([[58, 31], [54, 18], [51, 6], [55, 6], [60, 17], [65, 31]], 6, F.messing, { fase: .8 }),
    // Brennrohr mit gelochtem Hitzeblech, vorn die Tulpe
    rolle(320, 70, 0, 15, 330, F.stahl, 18), rolle(300, 70, 0, 24, 170, ZINK, 22), rolle(212, 70, 0, 27, 12, F.kante, 22), rolle(388, 70, 0, 27, 12, F.kante, 22), dreh([[430, 15], [446, 19], [462, 20], [520, 38], [534, 40], [536, 36], [520, 33], [470, 15], [468, 0]], 70, 0, F.kante, 26), ring(531, 70, 0, 38, 3.6, F.messing), dreh([[474, 0], [474, 13], [506, 27]], 70, 0, GLUT, 20), rolle(478, 70, 0, 9, 3, GELB, 12),
    // Zündflamme an einem eigenen Röhrchen
    rohr([[150, 40, -14], [220, 34, -30], [400, 30, -26], [500, 26, -10], [545, 34, -4]], 4.2, F.messing, 26), dreh([[540, 5], [548, 8], [560, 6.5], [560, 3]], 34, -4, F.messing, 12),
    // vorderer Griff
    klotz(230, 38, 0, 34, 22, 26, F.stahl), dreh([[-66, 13], [-60, 17], [-20, 14.5], [10, 16.5], [28, 17]], 230, 0, HOLZ, 16, 'h'), rolle(230, -64, 0, 14, 5, F.messing, 16, 'h'),
    // Schulterstütze aus zwei Grillzangen
    ...[-14, 14].flatMap((x) => [rolle(-178, 66, x, 4.4, 170, F.blank, 10)]), profil([[-276, 92], [-266, 96], [-258, 84], [-262, -8], [-274, -12], [-282, -2]], 40, HOLZ, { fase: 5 }), klotz(-190, 66, 0, 10, 10, 34, F.kante),
    // Druckmesser hinten, Zeiger im roten Bereich
    rolle(-104, 78, 0, 17, 14, F.messing, 24), rolle(-111.5, 78, 0, 14, 1, CREME, 22), klotz(-112.6, 82, 4, 1, 15, 2.4, ROT, 0), rolle(-112.4, 78, 0, 2.6, 1.4, F.dunkel, 10),
    // Schlauch von der Flasche ins Gehäuse
    rohr([[150, 34, 0], [176, 20, 24], [160, -4, 46], [120, 20, 50], [104, 52, 34], [100, 60, 20]], 6.4, F.dunkel, 26), rolle(100, 60, 26, 9, 9, F.messing, 12, 'x'),
  ];
  for (let i = 0; i < 6; i++) for (let a = 0; a < 7; a++) { const w = a * PI * 2 / 7 + i * .45; fest.push(rolle(236 + i * 25, 70 + sin(w) * 23.2, cos(w) * 23.2, 4.4, 3.4, F.dunkel, 7, Math.abs(cos(w)) > .7 ? 'x' : 'h')); }
  // Grillrost: Reif mit Stäben, schützt die Hand
  const V = 412, H = 70, R = 84; fest.push(ring(V, H, 0, R, 4.6, F.blank, 34)); for (let i = -4; i <= 4; i++) { const x = i * 17.5, l = sqrt(R * R - x * x); if (Math.abs(x) < 24) { const q = sqrt(28 * 28 - x * x); for (const s of [1, -1]) fest.push(rolle(V, H + s * (q + l) / 2, x, 2.5, l - q, F.blank, 7, 'h')); } else fest.push(rolle(V, H, x, 2.5, l * 2, F.blank, 7, 'h')); } fest.push(rolle(V, H, 56, 3, 56, F.blank, 7, 'x'), rolle(V, H, -56, 3, 56, F.blank, 7, 'x'));
  // Visier: eine Bratwurst auf der Gabel, ordentlich gegrillt
  fest.push(dreh([[232, 0], [234, 5], [242, 11.5], [256, 14], [300, 14.6], [344, 14], [358, 11.5], [366, 5], [368, 0]], 116, 0, WURST, 16), rolle(231, 116, 0, 3, 5, KRUSTE, 8), rolle(369, 116, 0, 3, 5, KRUSTE, 8)); for (let i = 0; i < 5; i++) fest.push(ring(256 + i * 22, 116, 0, 13.9, 1.7, KRUSTE, 16, 5)); for (const v of [270, 330]) fest.push(rolle(v, 104, 0, 2.2, 28, F.blank, 7, 'h'));
  for (const s of [1, -1]) fest.push(profil([[10, 46], [2, 54], [6, 66], [14, 74], [12, 84], [22, 96], [24, 84], [32, 78], [38, 64], [34, 52], [26, 46]], 1.6, GELB, { fase: .3, x: s * 23.4 }), profil([[15, 47], [11, 54], [16, 62], [19, 72], [25, 62], [29, 55], [24, 47]], 1.6, GLUT, { fase: .3, x: s * 24.6 }), ...[[-70, 46], [-70, 84], [132, 46], [132, 88]].map(([v, h]) => rolle(v, h, s * 23.4, 4, 2, F.blank, 10, 'x'))); // Flamme als Wappen
  const mag = [dreh([[-172, 0], [-172, 34], [-168, 40], [-160, 44], [-42, 44], [-28, 42], [-12, 30], [-4, 15], [2, 13]], 150, 0, ROT, 26, 'h'), rolle(150, -166, 0, 41, 10, ROTD, 24, 'h'), rolle(150, -96, 0, 44.8, 34, CREME, 26, 'h'), rolle(150, 8, 0, 9, 18, F.messing, 14, 'h'), rolle(150, 8, 16, 7, 14, F.messing, 12, 'x'), rolle(150, 18, 0, 15, 5, F.dunkel, 8, 'h')];
  for (const s of [1, -1]) mag.push(profil([[142, -110], [138, -102], [141, -94], [147, -90], [149, -81], [156, -90], [161, -98], [159, -106], [154, -111]], 1.6, ROT, { fase: .3, x: s * 45 })); for (const a of [.6, 1.8, 3.7, 4.9]) mag.push(klotz(150 + cos(a) * 25, -4, sin(a) * 25, 6, 26, 6, ROTD)); mag.push(rolle(150, 9, 0, 27, 4, ROTD, 20, 'h')); // Kragen um das Ventil
  return { fest, mag, lauf: [0, .07, -.536], auswurf: [.03, .06, -.1], hub: 0 };
};
/** Mündung der Zündflamme in Modellmetern */
export const ZUENDER = [-.004, .036, -.562];

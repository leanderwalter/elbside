// Dreschflegel: sechs Läufe aus dem Mähdrescher, mit Keilriemen, Korntank voller Patronen, Warntafel und Auspuff. zug = das Laufbündel, dreht sich um ACHSE (minigun.js). Bausteine: ../waffen-modelle.js, lib-form.js
import { profil, klotz, rolle, FARBE as F } from '../waffe-bild.js';
import { dreh, rohr, ring } from './lib-form.js';
const { sin, cos, PI } = Math, GRUEN = ['#2f6b34', .4], GRUEND = ['#1f4a25', .5], GELB = ['#f2b81e', .4], ROT = ['#c22a1c', .45], WEISS = ['#efe9da', .5], ROST = ['#7a452a', .75], KORN = ['#e0ac3e', .5], GUMMI = ['#17181a', .8];
export const ACHSE = .062, REIF = .0245;
export default () => {
  const h = ACHSE * 1000, fest = [
    profil([[-26, 30], [-24, 6], [-42, -56], [-40, -62], [0, -62], [6, -56], [20, -2], [26, 28]], 30, GUMMI, { fase: 4 }), profil([[28, 28], [30, 2], [38, -4], [72, -4], [82, 4], [88, 28]], 10, F.stahl, { fase: 1.2, loch: [[34, 25], [36, 6], [41, 1], [69, 1], [76, 7], [81, 25]] }), profil([[58, 27], [54, 16], [51, 4], [55, 4], [60, 15], [65, 27]], 6, ROT, { fase: .8 }),
    // Motorgehäuse und Getriebe
    profil([[-92, 24], [-104, 44], [-104, 84], [-88, 104], [40, 108], [60, 98], [60, 26], [40, 18], [-80, 18]], 66, GRUEN, { fase: 9 }), rolle(100, h, 0, 49, 84, GRUEN, 30), rolle(60, h, 0, 53, 10, GELB, 30), rolle(146, h, 0, 53, 12, GELB, 30), dreh([[150, 50], [166, 44], [174, 30], [176, 14], [176, 0]], h, 0, F.stahl, 28),
    // Tragegriff oben
    rohr([[-60, 104, 0], [-56, 150, 0], [-30, 164, 0], [60, 164, 0], [96, 156, 0], [104, 112, 0]], 6.5, F.stahl, 30), rolle(16, 164, 0, 11, 84, GUMMI, 16),
    // vorderer Griff
    klotz(176, 10, 0, 84, 14, 26, F.stahl), klotz(140, 12, 0, 16, 26, 40, F.stahl), dreh([[-78, 14], [-72, 18], [-30, 15], [0, 17], [8, 18]], 208, 0, GUMMI, 16, 'h'), klotz(208, -36, 0, 34, 3, 34, GELB),
    // Auspuff mit Klappe, rechts
    rohr([[-40, 90, 30], [-46, 104, 44], [-60, 134, 48], [-62, 176, 48]], 8.5, ROST, 20, 10), rolle(-62, 176, 48, 10.5, 6, F.kante, 14, 'h'), profil([[-74, 184], [-50, 180], [-50, 183], [-75, 188]], 20, F.kante, { fase: .8, x: 48 }),
    // Zuführung: Gurt aus dem Korntank
    klotz(98, 26, 40, 54, 34, 34, F.stahl), klotz(98, 44, 52, 40, 4, 16, F.kante),
    // Rückwand: Warntafel und Rückstrahler
    klotz(-107, 64, 0, 4, 66, 58, WEISS), rolle(-111, 40, 20, 7, 3, ROT, 14), rolle(-111, 40, -20, 7, 3, ROT, 14),
  ];
  for (let i = 0; i < 3; i++) { const x = -19 + i * 19; fest.push(profil([[-110.4, 50 + 0], [-109, 50], [-109, 94], [-110.4, 94]], 9, ROT, { fase: .2, x })); }
  for (let i = 0; i < 9; i++) fest.push(klotz(70 + i * 8, h, 0, 3, 101, 30, GRUEND), klotz(70 + i * 8, h, 0, 3, 30, 101, GRUEND)); // Kühlrippen
  // links der Keilriemen: großes und kleines Rad
  const x = -39; for (const [v, y, r] of [[-54, 58, 30], [24, 78, 16]]) { fest.push(rolle(v, y, x, r, 9, GELB, 26, 'x'), rolle(v, y, x - 5, r * .72, 2, GRUEND, 22, 'x'), rolle(v, y, x - 6, r * .26, 5, F.blank, 12, 'x')); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .5; fest.push(rolle(v + cos(a) * r * .5, y + sin(a) * r * .5, x - 5.6, r * .13, 2, F.dunkel, 8, 'x')); } }
  { const w = Math.atan2(20, 78), n = [-sin(w), cos(w)], A = [-54, 58], B = [24, 78], p = [], q = []; for (const [R1, R2, L] of [[33, 19, p], [28, 14, q]]) { const e = Math.asin((R1 - R2) / 80.5); for (let i = 0; i <= 12; i++) { const a = w + PI / 2 - e + (PI + 2 * e) * i / 12; L.push([A[0] + cos(a) * R1, A[1] + sin(a) * R1]); } for (let i = 0; i <= 10; i++) { const a = w - PI / 2 + e + (PI - 2 * e) * i / 10; L.push([B[0] + cos(a) * R2, B[1] + sin(a) * R2]); } } void n; fest.push(profil(p, 6.5, GUMMI, { fase: .5, loch: q, x })); }
  // Ähre am Gehäuse, von der letzten Ernte
  fest.push(rohr([[-70, 30, 37], [-20, 60, 41], [30, 92, 41], [44, 100, 40]], 1.8, KORN, 14, 5)); for (let i = 0; i < 8; i++) for (const s of [1, -1]) { const v = -6 + i * 7, y = 69 + i * 4.6; fest.push(dreh([[-6, 0], [-2, 3], [3, 3], [9, .4]], v + s * 3, 0, KORN, 6, 'h').translate(0, y + s * -3.4, 42)); }
  for (const s of [1, -1]) for (const [v, y] of [[-86, 34], [-86, 92], [44, 34], [44, 96]]) fest.push(rolle(v, y, s * 33.4, 4, 2, F.blank, 8, 'x'));
  // Laufbündel. Ein Lauf trägt gelbe Farbe, sonst sieht man das Drehen nicht
  const zug = [rolle(360, h, 0, 9, 370, F.dunkel, 12), rolle(182, h, 0, 40, 12, F.stahl, 28), rolle(300, h, 0, 37, 9, F.kante, 28), rolle(430, h, 0, 37, 9, F.kante, 28), rolle(548, h, 0, 38, 12, F.stahl, 28), ring(555, h, 0, 36, 3, F.blank, 28)];
  for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 2, y = h + sin(a) * REIF * 1000, q = cos(a) * REIF * 1000; zug.push(rolle(382, y, q, 8.2, 400, F.stahl, 12), rolle(584, y, q, 10.4, 24, F.kante, 12), rolle(596.6, y, q, 5.6, 1, F.dunkel, 10)); if (i % 3 === 0) zug.push(rolle(490, y, q, 9.2, 46, GELB, 12), rolle(365, y, q, 9.2, 30, ROT, 12)); }
  // Korntank mit Patronen, darüber die Gurtschlaufe
  const mag = [profil([[56, -20], [142, -20], [134, -150], [120, -162], [78, -162], [64, -150]], 88, GELB, { fase: 7, x: 18 }), profil([[52, -14], [146, -14], [146, -26], [52, -26]], 94, GRUEND, { fase: 2, x: 18 }), klotz(99, -14, 18, 74, 6, 72, F.dunkel), klotz(99, -92, 63, 58, 40, 2, GRUEND), klotz(99, -92, -27, 58, 40, 2, GRUEND)];
  for (let i = 0; i < 3; i++) for (const s of [64.6, -28.6]) mag.push(klotz(80 + i * 19, -92, s, 6, 30, 2, KORN, .5));
  for (let i = 0; i < 9; i++) { const t = i / 8, y = -14 + t * 40, q = 40 + sin(t * PI) * 26; mag.push(rolle(92, y, q, 4.6, 40, F.messing, 8), dreh([[112, 4.4], [120, 3], [126, .4]], y, q, ['#b5672e', .3], 8), klotz(90, y, q, 8, 7, 11, F.stahl)); } for (let i = 0; i < 14; i++) mag.push(rolle(74 + (i % 7) * 8.4, -9 + (i * 5 % 3) * 2, 2 + (i * 11 % 34), 4.2, 34, F.messing, 7, i & 1 ? 'x' : 'v'));
  return { fest, zug, mag, lauf: [0, ACHSE + REIF, -.6], auswurf: [.052, .02, -.11], hub: 0 };
};

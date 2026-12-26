// Gruß vom Flugplatz: dicke Kipplauf-Signalpistole. Rechts die Wählscheibe für „1 Anruf“, links hängt der Windsack vom Düsenhof, auf den Griffschalen fliegt eine kleine F-17.
import { profil, klotz, rolle, FARBE as F } from '../waffe-bild.js';
const { PI, cos, sin } = Math, G = { rot: ['#c8341f', .4], rotHell: ['#e8563a', .38], weiss: ['#efe9db', .5], schwarz: ['#1b1c1f', .6], bakelit: ['#17120f', .3], gelb: ['#f4c945', .4], holz: ['#6b3a1c', .55], holzHell: ['#8a4f29', .5] };
export default () => {
  const fest = [
    profil([[-32, 40], [-24, 10], [-46, -58], [-44, -68], [2, -70], [8, -62], [22, -2], [30, 38]], 26, F.stahl, { fase: 3 }), klotz(-21, -72, 0, 54, 8, 32, F.messing), rolle(-34, -82, 0, 8, 5, F.messing, 14, 'x'), // Rahmen, Kolbenkappe mit Ring
    profil([[-40, 36], [-46, 58], [-40, 78], [-18, 92], [24, 92], [34, 78], [34, 36]], 34, F.stahl, { fase: 5 }), profil([[24, 38], [30, 22], [58, 24], [64, 36]], 28, F.kante, { fase: 3 }), rolle(48, 32, 0, 8, 38, F.messing, 16, 'x'), rolle(48, 32, 0, 4, 41, F.stahl, 10, 'x'), // Kasten, Kippgelenk
    rolle(130, 62, 0, 31, 200, G.rot, 30), rolle(40, 62, 0, 34.5, 16, F.messing, 30), rolle(226, 62, 0, 35, 16, F.messing, 30), rolle(234.6, 62, 0, 27, 1, F.dunkel, 26), rolle(172, 62, 0, 31.6, 24, G.weiss, 30), rolle(156, 62, 0, 31.8, 3, F.stahl, 30), rolle(188, 62, 0, 31.8, 3, F.stahl, 30), klotz(130, 94, 0, 176, 4, 9, F.stahl), klotz(222, 98, 0, 8, 5, 4, G.gelb), // Lauf
    profil([[28, 31], [29, 4], [36, -3], [74, -3], [84, 6], [88, 30]], 11, F.stahl, { fase: 1.6, loch: [[34, 28], [35, 8], [40, 3], [71, 3], [78, 10], [82, 28]] }), profil([[58, 30], [54, 18], [51, 7], [55, 7], [60, 17], [66, 30]], 7, F.blank, { fase: .9 }),
  ];
  for (const s of [1, -1]) { // Griffschalen: Holz mit fliegendem Düsenjäger
    const x = s * 14.6; fest.push(profil([[-20, 28], [-26, 6], [-42, -54], [-38, -62], [0, -64], [4, -58], [17, -2], [22, 26]], 6, G.holz, { fase: 2, x })); for (let r = 0; r < 6; r++) fest.push(klotz(-24 - r * 2.2 + 4, -20 - r * 6.4, x + s * 3.2, 26, 2, 1.2, G.holzHell, .12));
    fest.push(profil([[18, 9], [10, 11.5], [4, 12], [-4, 22], [-9, 22], [-6, 12], [-10, 12], [-15, 17], [-18, 17], [-15, 9], [-18, 1], [-15, 1], [-10, 6], [-6, 6], [-9, -4], [-4, -4], [4, 6], [10, 6.5]], 1.4, F.messing, { fase: .2, x: x + s * 3.6 }), rolle(-24, -57, x + s * 3.2, 3, 1.6, F.blank, 10, 'x'));
  }
  // Wählscheibe
  const X = 32; fest.push(rolle(98, 60, X, 27, 5, G.bakelit, 30, 'x'), rolle(98, 60, X + 4, 24, 5, F.messing, 30, 'x'), rolle(98, 60, X + 7, 9, 3, G.weiss, 18, 'x'), rolle(98, 60, X + 9, 3.4, 2.4, G.rot, 12, 'x'), klotz(98 + 18, 60 - 16, X + 8.4, 13, 3, 2, F.blank, .7)); for (let i = 0; i < 10; i++) { const a = .3 + i * .52; fest.push(rolle(98 + cos(a) * 16.6, 60 + sin(a) * 16.6, X + 6.4, 4, 1.2, G.bakelit, 12, 'x')); }
  // Hörerkabel: Kringel vom Griff zum Lauf
  for (let i = 0; i < 26; i++) { const t = i / 25, v = -16 + t * 176, h = -74 + t * 104 - sin(t * PI) * 34, a = i * 1.9; fest.push(rolle(v, h + sin(a) * 2.4, -6 + cos(a) * 2.4, 5.4, 4, G.bakelit, 8, i % 2 ? 'v' : 'x')); }
  // Windsack an einem Ausleger links: rot-weiß, hängt nach hinten durch
  fest.push(rolle(206, 72, -46, 3, 34, F.blank, 10, 'x'), rolle(206, 72, -64, 4.6, 8, F.messing, 12, 'x')); let v = 200, h = 72, kipp = 0; for (let i = 0; i < 5; i++) { const r = 17 - i * 2.2; fest.push(rolle(v - 11, h, -66, r, 23, i & 1 ? G.weiss : G.rotHell, 20), rolle(v - .4, h, -66, r + .9, 2.4, i ? (i & 1 ? G.weiss : G.rotHell) : F.blank, 20)); v -= 22; kipp += 1.6; h -= kipp; } fest.push(rolle(v + .2, h + kipp, -66, 6.4, .8, F.dunkel, 14));
  // drei Reservepatronen am Kasten
  for (let i = 0; i < 3; i++) { const q = -26 + i * 17; fest.push(rolle(q, 66, -23, 7.4, 34, [G.rot, G.gelb, G.rot][i], 14, 'h'), rolle(q, 85, -23, 7.8, 5, F.messing, 14, 'h'), rolle(q, 47, -23, 6.4, 4, G.weiss, 14, 'h')); } fest.push(klotz(-9, 62, -27, 56, 10, 11, F.leder), klotz(-9, 62, -33, 52, 1.4, 1, F.naht));
  return { fest, zug: [profil([[-40, 66], [-62, 82], [-66, 94], [-56, 97], [-46, 86], [-32, 78]], 10, F.blank, { fase: 1.4 }), rolle(-44, 68, 0, 5, 14, F.messing, 12, 'x')], mag: [rolle(214, 62, 0, 25, 46, G.rotHell, 26), rolle(238, 62, 0, 25.6, 5, F.messing, 26), rolle(241, 62, 0, 15, 4, G.weiss, 20), rolle(243.4, 62, 0, 7, 2, G.rot, 14)], lauf: [0, .062, -.25], auswurf: [.02, .09, 0], hub: .018 };
};

// Modelle der gekauften Waffen, gebaut mit dem Baukasten der Pistole (waffe-bild.js) und in deren Material: kein neues Programm auf der Grafikkarte, höchstens drei Zeichenaufrufe je Waffe.
// Maße in mm: v nach vorn, h nach oben, x zur Seite. Ursprung = Mitte des Griffs, wo die rechte Faust sitzt.
//   baue(id) -> { fest, zug?, mag?, lauf [x, y, z] m, auswurf, hub m }   fest = steht still, zug = läuft beim Schuss zurück (Vorderschaft, Verschluss, Riegel), mag = verschwindet beim Nachladen
import { profil, klotz, rolle, fertig, FARBE as F } from './waffe-bild.js';
const { PI, cos, sin } = Math;
const G = { gelb: ['#e0a417', .42], gelbHell: ['#f4c945', .4], rot: ['#b5392b', .48], zink: ['#98a3a8', .3], zinkDunkel: ['#6b757a', .42], oliv: ['#4d553f', .6], creme: ['#efe4cb', .5], glas: ['#16324a', .12], holz: ['#7d4a24', .52], holzDunkel: ['#54311a', .6], band: ['#2a2d30', .7] };
/** Schraubenkopf links und rechts */
const schrauben = (l, r = 3.4, f = F.blank) => l.flatMap(([v, h, x]) => [-1, 1].map((s) => rolle(v, h, s * x, r, 1.6, f, 10, 'x')));
const buegel = (v = 0) => profil([[28 + v, 30], [30 + v, 4], [38 + v, -2], [72 + v, -2], [82 + v, 6], [88 + v, 30]], 9, F.stahl, { fase: 1.2, loch: [[34 + v, 27], [36 + v, 8], [41 + v, 3], [69 + v, 3], [76 + v, 9], [81 + v, 27]] }), abzug = (v = 0) => profil([[58 + v, 29], [54 + v, 18], [51 + v, 6], [55 + v, 6], [60 + v, 17], [65 + v, 29]], 6, F.blank, { fase: .8 });

const BAU = {
  /** Karnickelschreck: Nussholz, dicker Lauf, geriffelter Vorderschaft */
  schrot() {
    const fest = [profil([[-44, 62], [-70, 60], [-318, 44], [-322, -62], [-300, -66], [-78, 2], [-50, -46], [-14, -50], [6, 8], [26, 26], [34, 60]], 34, G.holz, { fase: 5 }), profil([[-326, 47], [-318, 47], [-318, -66], [-326, -66]], 36, F.dunkel, { fase: 3 }), profil([[-48, 34], [-40, 82], [150, 84], [164, 72], [164, 32], [96, 28], [20, 28]], 36, F.stahl, { fase: 4 }), klotz(66, 66, 17.4, 62, 20, 2, F.dunkel), klotz(66, 58, 18, 54, 3, 1.6, F.kante),
      rolle(360, 68, 0, 13, 410, F.stahl, 18), rolle(566, 68, 0, 15, 14, F.kante, 18), rolle(573.5, 68, 0, 10, 1, F.dunkel, 14), rolle(318, 40, 0, 12, 320, F.stahl, 16), rolle(480, 40, 0, 14, 14, F.kante, 14), klotz(462, 54, 0, 14, 30, 12, F.kante), rolle(560, 85, 0, 3.6, 7, F.messing, 10), buegel(), abzug(), ...schrauben([[-20, 50, 18.4], [130, 44, 18.4]])];
    for (const s of [1, -1]) for (let r = 0; r < 5; r++) fest.push(klotz(-26 - r * 2.4, -36 + r * 9, s * 17.2, 22, 2, 1.4, G.holzDunkel, .2)); // Griffrillen
    fest.push(profil([[-250, 20], [-230, 34], [-206, 24], [-214, 4], [-238, 0]], 35.6, F.messing, { fase: .4 }), profil([[-243, 14], [-230, 25], [-222, 14], [-230, 6]], 37, F.tinte, { fase: .2 })); // Blech mit Karnickelloch
    const zug = [profil([[196, 24], [200, 20], [330, 20], [336, 26], [336, 52], [330, 58], [200, 58], [196, 54]], 40, G.holz, { fase: 7 })]; for (let i = 0; i < 9; i++) zug.push(klotz(212 + i * 13.4, 38, 0, 4, 30, 41.6, G.holzDunkel)); return { fest, zug, lauf: [0, .068, -.578], auswurf: [.02, .066, -.066], hub: .075 };
  },
  /** Nähmaschine: schwarzer Lack, Goldranken, seitlich das Handrad */
  mp() {
    const fest = [profil([[-26, 30], [-24, 8], [-40, -56], [-38, -62], [0, -62], [6, -56], [20, -2], [26, 24]], 27, F.rahmen, { fase: 3 }), profil([[-90, 34], [-94, 78], [-84, 84], [176, 84], [190, 74], [190, 38], [180, 30], [-80, 28]], 34, F.stahl, { fase: 5 }), rolle(262, 60, 0, 17, 146, F.kante, 18), rolle(352, 60, 0, 9, 40, F.stahl, 14), rolle(374, 60, 0, 11, 10, F.blank, 14), rolle(379.4, 60, 0, 6.5, .8, F.dunkel, 12), klotz(330, 82, 0, 8, 16, 4, F.stahl), klotz(-70, 88, 0, 10, 8, 14, F.stahl), klotz(118, 24, 0, 40, 22, 24, F.rahmen), buegel(), abzug(), ...schrauben([[-70, 40, 17.6], [160, 42, 17.6]])];
    for (let i = 0; i < 5; i++) for (let a = 0; a < 6; a++) fest.push(rolle(206 + i * 27, 60 + sin(a * PI / 3 + i * .5) * 16.4, cos(a * PI / 3 + i * .5) * 16.4, 3.6, 3, F.dunkel, 6, a % 3 ? 'x' : 'h'));
    for (const s of [1, -1]) { fest.push(klotz(48, 76, s * 17.3, 230, 1.8, .8, F.messing), klotz(48, 38, s * 17.3, 230, 1.8, .8, F.messing)); for (let i = 0; i < 6; i++) fest.push(rolle(-20 + i * 30, 57 + (i & 1 ? 5 : -5), s * 17.2, 6.2, .8, F.messing, 14, 'x'), rolle(-20 + i * 30, 57 + (i & 1 ? 5 : -5), s * 17.5, 4.4, .8, F.stahl, 12, 'x')); }
    for (const x of [-11, 11]) fest.push(rolle(-190, 66, x, 4.2, 200, F.kante, 10)); fest.push(profil([[-290, 76], [-282, 80], [-276, 70], [-280, -20], [-290, -24], [-296, -16]], 34, F.dunkel, { fase: 3 })); // Bügelstütze
    fest.push(rolle(-62, 58, 24, 25, 5, F.stahl, 26, 'x'), rolle(-62, 58, 27, 25.6, 2.4, F.blank, 26, 'x'), rolle(-62, 58, 29, 17, 1.6, F.stahl, 20, 'x'), rolle(-62, 58, 30, 6, 3, F.messing, 12, 'x'), rolle(-62, 77, 35, 4, 14, G.holz, 10, 'x')); // Handrad
    return { fest, zug: [klotz(96, 66, 20, 14, 9, 14, F.kante), rolle(96, 66, 30, 5, 8, F.blank, 12, 'x')], mag: [profil([[104, 26], [134, 26], [128, -128], [98, -128]], 20, F.kante, { fase: 2 }), klotz(113, -128, 0, 36, 8, 24, F.dunkel), ...[0, 1, 2, 3, 4].map((i) => klotz(118 - i * 1.2, 0 - i * 26, 10.4, 22, 2, 1, F.stahl))], lauf: [0, .06, -.384], auswurf: [.02, .06, -.06], hub: .03 };
  },
  /** Fernweh: langer Lauf, Fernrohr mit Messingringen, Riegel mit Kugel */
  fern() {
    const fest = [profil([[-44, 50], [-90, 58], [-150, 72], [-250, 70], [-352, 48], [-356, -56], [-334, -60], [-110, -2], [-60, -44], [-20, -50], [2, 4], [24, 22], [300, 26], [430, 34], [436, 44], [430, 52], [-30, 54]], 36, G.holz, { fase: 6 }), profil([[-362, 50], [-352, 50], [-352, -60], [-362, -60]], 37, F.leder, { fase: 3 }), profil([[-48, 50], [-44, 74], [150, 76], [158, 66], [158, 48]], 32, F.stahl, { fase: 4 }), rolle(430, 62, 0, 9.6, 560, F.stahl, 18), rolle(704, 62, 0, 13, 34, F.kante, 16), rolle(721.5, 62, 0, 6, .8, F.dunkel, 12), klotz(66, 64, 16.4, 60, 14, 1.6, F.dunkel), buegel(), abzug(), klotz(430, 43, 0, 16, 22, 38, F.messing), ...schrauben([[30, 40, 18.4], [180, 38, 18.4]])];
    fest.push(rolle(60, 112, 0, 13.5, 210, F.stahl, 20), rolle(178, 112, 0, 22, 62, F.stahl, 24), rolle(152, 112, 0, 18, 12, F.stahl, 22), rolle(-54, 112, 0, 18.5, 46, F.stahl, 24), rolle(209.4, 112, 0, 19, 1, G.glas, 22), rolle(-77.4, 112, 0, 15, 1, G.glas, 20), rolle(204, 112, 0, 23, 5, F.messing, 24), rolle(-72, 112, 0, 19.4, 5, F.messing, 24), rolle(56, 130, 0, 9, 14, F.kante, 16, 'h'), rolle(56, 112, 17, 8, 12, F.kante, 16, 'x')); for (const v of [6, 116]) fest.push(klotz(v, 86, 0, 14, 26, 14, F.stahl), rolle(v, 112, 0, 16.5, 12, F.kante, 20));
    for (const s of [1, -1]) for (let r = 0; r < 5; r++) fest.push(klotz(300 + r * 20, 36, s * 18.4, 10, 1.8, 1.2, G.holzDunkel, .8)); fest.push(profil([[-240, 20], [-214, 40], [-190, 20], [-214, 0]], 37.4, F.messing, { fase: .4 }), profil([[-232, 20], [-214, 34], [-210, 20], [-214, 6]], 38.6, F.tinte, { fase: .2 })); // Kompassnadel
    return { fest, zug: [rolle(-22, 63, 0, 7.5, 46, F.blank, 14), rolle(-12, 60, 22, 4, 26, F.blank, 10, 'x'), rolle(-12, 56, 37, 8.6, 13, F.blank, 14, 'x')], lauf: [0, .062, -.725], auswurf: [.02, .064, -.066], hub: .062 };
  },
  /** Dicker Heinrich: Dachrinnenrohr mit Schellen, vorn schaut der Böller heraus */
  boeller() {
    const fest = [profil([[-28, 40], [-24, 12], [-42, -54], [-38, -62], [0, -62], [6, -56], [22, 0], [28, 40]], 30, G.holz, { fase: 5 }), rolle(112, 86, 0, 43, 470, G.zink, 28), rolle(-128, 86, 0, 48, 22, G.zinkDunkel, 28), rolle(350, 86, 0, 48, 14, G.zinkDunkel, 28), rolle(357.6, 86, 0, 39, 1, F.dunkel, 24), rolle(-139.6, 86, 0, 40, 1, F.dunkel, 24), buegel(4), abzug(4), klotz(58, 38, 0, 110, 14, 20, F.stahl), profil([[-130, 46], [-84, 46], [-92, 30], [-250, 18], [-256, -46], [-272, -48], [-278, 28], [-262, 44]], 30, G.holz, { fase: 5 }), klotz(200, 34, 0, 26, 40, 26, G.holz), rolle(200, 8, 0, 16, 70, G.holz, 16, 'h')];
    for (const v of [-60, 60, 180, 290]) fest.push(rolle(v, 86, 0, 45.6, 15, F.kante, 28), klotz(v, 86 + 47, 0, 13, 9, 20, F.kante), rolle(v, 86 + 50, 0, 3.4, 26, F.messing, 10, 'x')); // Rohrschellen
    for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const a = PI / 2 + i * 1.2566, b = a + .6283; fest.push(profil([[120, 86], [120 + cos(b - 1.2566) * 9, 86 + sin(b - 1.2566) * 9], [120 + cos(a) * 25, 86 + sin(a) * 25], [120 + cos(b) * 9, 86 + sin(b) * 9]], 1.6, G.rot, { fase: .2, x: s * 43.2 })); } // roter Stern
    fest.push(rolle(98, 146, 0, 3, 34, F.stahl, 8, 'h'), klotz(98, 164, 0, 5, 10, 22, F.stahl)); // Visier aus Draht
    return { fest, mag: [rolle(356, 86, 0, 33, 60, G.rot, 22), rolle(392, 86, 0, 26, 16, G.gelbHell, 22), rolle(404, 86, 0, 14, 12, G.gelb, 18), rolle(366, 86, 0, 33.8, 8, G.creme, 22)], lauf: [0, .086, -.4], auswurf: [0, .086, .14], hub: 0 };
  },
  /** Mittelscharf: Senfeimer auf einer Gartenspritze */
  senf() {
    const fest = [profil([[-26, 34], [-24, 8], [-38, -54], [-36, -60], [2, -60], [8, -54], [22, 0], [28, 34]], 28, G.rot, { fase: 4 }), profil([[-60, 30], [-62, 58], [-54, 64], [150, 64], [160, 56], [160, 38], [150, 28], [-50, 26]], 34, G.rot, { fase: 6 }), rolle(200, 46, 0, 12, 90, F.blank, 18), rolle(254, 46, 0, 9, 30, G.gelb, 16), rolle(276, 46, 0, 6, 20, G.gelbHell, 14), rolle(286.6, 46, 0, 3.6, .8, F.dunkel, 10), buegel(), abzug(),
      rolle(40, 118, 0, 50, 104, G.gelb, 30, 'h'), rolle(40, 172, 0, 53, 8, G.creme, 30, 'h'), rolle(40, 67, 0, 52, 6, G.gelbHell, 30, 'h'), rolle(40, 182, 0, 13, 14, G.rot, 18, 'h'), rolle(40, 146, 0, 50.8, 3, G.gelbHell, 30, 'h')]; // Eimer
    for (const s of [1, -1]) fest.push(profil([[14, 98], [14, 140], [66, 140], [66, 98]], 2, G.creme, { fase: .4, x: s * 49.4 }), profil([[22, 106], [40, 134], [58, 106]], 1.6, G.rot, { fase: .3, x: s * 50.8 }), klotz(40, 112, s * 51.8, 5, 5, .8, G.creme), klotz(40, 122, s * 51.8, 4, 9, .8, G.creme)); // Warnschild: scharf
    fest.push(rolle(-82, 46, 0, 4, 60, F.blank, 10)); return { fest, zug: [rolle(-114, 46, 0, 15, 12, G.gelb, 18), rolle(-84, 46, 0, 3, 50, F.kante, 8)], lauf: [0, .046, -.29], auswurf: [0, .1, 0], hub: .02 };
  },
};
/** die groben Sachen bringen ihr Modell selbst mit: krass/<id>-bau.js, export default () => ({ fest, zug?, mag?, lauf, auswurf, hub }) */
const KRASS = import.meta.glob('./krass/*-bau.js', { eager: true, import: 'default' });
export function baue(id) { const b = (BAU[id] ?? KRASS[`./krass/${id}-bau.js`])?.(); if (!b) return null; return { ...b, fest: fertig(b.fest), zug: b.zug && fertig(b.zug), mag: b.mag && fertig(b.mag) }; }

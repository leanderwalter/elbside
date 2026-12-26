// Blitzableiter: vorn die Fangstangen vom Kirchendach, dahinter Kupferspule und Isolatoren aus dem Umspannwerk, unten eine Autobatterie, seitlich ein Stromzähler (läuft rückwärts), obendrauf als Korn der Wetterhahn.
import { profil, klotz, rolle, FARBE as F } from '../waffe-bild.js';
import { dreh, ring, kugel, kabel } from './lib-strom-form.js';
const M = { holz: ['#7a4522', .5], holzDunkel: ['#4c2a16', .6], kupfer: ['#d9763a', .2], kupferTief: ['#7d3517', .34], keramik: ['#7a3420', .22], keramikHell: ['#a34b2c', .2], porzellan: ['#e9e6dc', .24], chrom: ['#c8d0d6', .15], bakelit: ['#191716', .34], creme: ['#efe4cb', .5], gelb: ['#f2b81c', .42], schwarz: ['#141414', .6], rot: ['#c4291e', .45], batterie: ['#23262b', .5], orange: ['#e2672a', .42], glas: ['#7fd4ff', .12], patina: ['#5fa58c', .5] };
const H = 66, { PI, cos, sin } = Math;
export default () => {
  const fest = [
    profil([[-44, 58], [-72, 58], [-150, 66], [-304, 52], [-312, -58], [-290, -62], [-120, -8], [-78, 0], [-50, -48], [-14, -52], [8, 6], [28, 26], [36, 58]], 36, M.holz, { fase: 6 }), profil([[-322, 54], [-310, 54], [-312, -60], [-324, -60]], 38, M.bakelit, { fase: 3 }),
    profil([[-52, 36], [-44, 88], [-20, 96], [136, 96], [150, 84], [150, 36], [96, 28], [20, 28]], 42, F.stahl, { fase: 5 }), profil([[28, 30], [30, 4], [38, -2], [72, -2], [82, 6], [88, 30]], 9, F.stahl, { fase: 1.2, loch: [[34, 27], [36, 8], [41, 3], [69, 3], [76, 9], [81, 27]] }), profil([[58, 29], [54, 18], [51, 6], [55, 6], [60, 17], [65, 29]], 7, M.rot, { fase: .8 }),
    // Isolatoren: braune Keramik, Teller an Teller
    dreh([[146, 0], [146, 24], ...[0, 1, 2, 3].flatMap((i) => [[154 + i * 21, 20], [156 + i * 21, 41], [162 + i * 21, 42], [170 + i * 21, 21]]), [238, 22], [238, 0]], (v) => ((v - 146) % 21) < 12 ? M.keramikHell : M.keramik, { h: H, n: 30 }), rolle(243, H, 0, 27, 10, M.chrom, 24),
    // Vorderschaft für die linke Hand
    profil([[150, 6], [158, -2], [322, -2], [334, 8], [334, 26], [322, 34], [158, 34], [150, 26]], 38, M.holz, { fase: 7 }), klotz(330, 40, 0, 14, 26, 14, F.stahl), klotz(156, 34, 0, 14, 18, 14, F.stahl),
    // Spule
    rolle(338, H, 0, 26, 184, M.kupferTief, 24), rolle(431, H, 0, 34, 8, M.porzellan, 26), rolle(250, H, 0, 34, 6, M.porzellan, 26),
    // Haube: der blanke Ring, an dem es knistert
    ring(452, H, 0, 40, 15, M.chrom, 32, 'v', 12), rolle(452, H, 0, 30, 8, M.chrom, 24), rolle(444, H, 0, 12, 24, M.porzellan, 16),
  ];
  for (let i = 0; i < 23; i++) fest.push(ring(258 + i * 7.4, H, 0, 27.4 + (i & 1 ? .8 : 0), 3.5, i % 6 === 5 ? M.kupferTief : M.kupfer, 24, 'v', 6));
  for (let r = 0; r < 7; r++) for (const s of [1, -1]) fest.push(klotz(180 + r * 22, 14, s * 19.4, 9, 24, 1.6, M.holzDunkel, .3), r < 5 ? klotz(-26 - r * 2.4, -36 + r * 9, s * 18.4, 22, 2, 1.4, M.holzDunkel, .2) : klotz(-200 - (r - 5) * 50, 10, s * 18.4, 26, 3, 1, M.holzDunkel, .1));
  // Fangstangen: drei Zinken, Spitzen aus Messing, einer hat schon was abbekommen
  for (const [a, R] of [[PI / 2, 1], [PI / 2 + PI * 2 / 3, 1], [PI / 2 - PI * 2 / 3, 1]]) { const c = cos(a), s = sin(a), k = (v, r) => [v, H + s * r, c * r]; fest.push(kabel([k(456, 40), k(492, 58), k(530, 56), k(570, 34), k(588, 22)], 5.4, M.chrom, 18, 9), kugel(...k(592, 20), 10.5, F.messing, 16), ring(498, H + s * 58, c * 58, 7, 2.6, M.rot, 14)); }
  // Stromzähler links, mit Rädchen und Ziffern
  fest.push(profil([[-28, 46], [-28, 90], [-20, 98], [48, 98], [56, 90], [56, 46], [48, 38], [-20, 38]], 26, M.bakelit, { fase: 4, x: -34 }), klotz(14, 78, -47.6, 62, 24, 1, M.creme), klotz(14, 83, -48.4, 50, 9, .8, M.schwarz), klotz(14, 53, -47.6, 56, 13, 1, M.schwarz)); for (let i = 0; i < 5; i++) fest.push(klotz(-6 + i * 10, 83, -49, 6, 6.4, .8, i === 4 ? M.rot : M.creme), klotz(-6 + i * 10, 83 + (i % 3 - 1) * 1.4, -49.6, 1.6, 4, .4, M.schwarz)); fest.push(klotz(14, 71, -48.4, 30, 2, .6, M.schwarz));
  // Warnschild rechts
  fest.push(profil([[4, 40], [96, 40], [50, 96 + 22]], 3, M.schwarz, { fase: .8, x: 22 }), profil([[14, 45], [86, 45], [50, 108]], 3, M.gelb, { fase: .6, x: 24 }), profil([[56, 96], [38, 68], [50, 70], [42, 49], [64, 76], [51, 74]], 2, M.schwarz, { fase: .3, x: 26.2 }));
  // Wetterhahn, Grünspan inklusive
  fest.push(rolle(108, 112, 0, 3, 40, F.messing, 8, 'h'), klotz(108, 120, 0, 60, 3, 3, F.messing), rolle(108, 118, 0, 5, 6, M.patina, 10, 'h'), profil([[92, 134], [78, 142], [66, 158], [70, 168], [80, 160], [78, 174], [90, 166], [98, 156], [112, 154], [122, 164], [124, 176], [121, 183], [127, 181], [130, 187], [134, 180], [139, 183], [138, 176], [147, 171], [138, 169], [137, 160], [130, 144], [116, 134]], 4.4, M.patina, { fase: .8 }), profil([[121, 180], [127, 180], [130, 188], [134, 180], [139, 184], [137, 177], [124, 175]], 5.4, M.rot, { fase: .4 }), rolle(133, 172, 0, 1.6, 6.4, M.schwarz, 8, 'x'));
  // Kabel von der Batterie an die Spule
  fest.push(kabel([[104, 26, 16], [120, 40, 34], [170, 8, 34], [230, 18, 34], [262, 50, 30]], 4.4, M.rot, 30, 8), kabel([[140, 26, -16], [150, 34, -34], [190, 4, -32], [240, 20, -34], [262, 50, -28]], 4.4, M.schwarz, 30, 8), kugel(262, 50, 30, 7, F.messing, 10), kugel(262, 50, -28, 7, F.messing, 10), rolle(-6, 98, 12, 6, 8, M.rot, 12, 'h'), rolle(12, 98, 12, 6, 8, M.gelb, 12, 'h'));
  // Zählerscheibe: dreht sich nicht, sie zuckt
  const zug = [klotz(14, 53, -48.6, 50, 3.4, 1.4, M.chrom), klotz(20, 53, -49.6, 7, 3.6, .8, M.rot)];
  // Batterie „Trabi, sechs Volt, einmal gelitten“
  const mag = [profil([[94, 24], [152, 24], [152, -62], [94, -62]], 52, M.batterie, { fase: 3 }), klotz(123, -2, 0, 60, 16, 53.4, M.orange), klotz(123, 26, 0, 54, 6, 48, M.schwarz), ...[0, 1, 2].map((i) => rolle(105 + i * 18, 30, 0, 6, 6, M.orange, 12, 'h')), rolle(104, 31, 16, 5, 12, M.chrom, 10, 'h'), rolle(140, 31, -16, 5, 12, M.chrom, 10, 'h'), ...[1, -1].flatMap((s) => [klotz(106, -34, s * 26.6, 14, 4, 1, M.creme), klotz(140, -34, s * 26.6, 14, 4, 1, M.creme), klotz(140, -34, s * 26.8, 4, 14, 1, M.creme)])];
  return { fest, zug, mag, lauf: [0, H / 1000, -.6], auswurf: [.03, .1, 0], hub: .012 };
};

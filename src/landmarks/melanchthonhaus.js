// Melanchthonhaus, Collegienstraße 60 (1536): schmales Renaissancehaus mit weißen Rundbogen-Staffelgiebeln zur Straße und zum Garten, daneben der kleine Torbau.
// Durch das Tor kommt man in Melanchthons Garten mit dem Steintisch.
import { Bau, Flucht, umriss, versatz, reihe } from './lib-lutherhaus.js';

const G = 8.1, T = 19.2, FI = 24.8, PUTZ = '#cdbda6', WEISS = '#efece4', STEIN = '#dfd2b8', DACH = '#b0543a', SPROSSE = '#6b4a35';
const NO = [518.12, 178.92], NW = [510.16, 176.7], SW = [504.02, 196.69], SO = [512.1, 199.26], TW = [506.61, 175.71], TSW = [504.55, 182.74], TSO = [508.01, 183.71];
const fl = (a, b) => new Flucht(a[0], a[1], b[0], b[1]), mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Giebel mit drei Reihen Rundbögen, wie am echten Haus: 5, 3 und 1 Feld, Kugeln auf den freien Bögen */
function giebel(b, F) {
  const w = F.l / 5, r = w * .5, K = [21.3, 22.3, 23.2, 24.25], y0 = T + .25, n = .02, an = (i) => i === 0 ? .2 : i === 5 ? F.l - .2 : w * i;
  // Rückwand als Umriss
  const bogen = (i, s) => reihe(0, 1, 9).map((k) => { const a = Math.PI * k / 8; return [w * i + r + Math.cos(a) * r, s + Math.sin(a) * r]; });
  const U = [[0, y0], [F.l, y0], ...bogen(4, K[0]), ...bogen(3, K[2]), ...bogen(2, K[3]), ...bogen(1, K[2]), ...bogen(0, K[0])];
  b.platte('putz', F, U, -.42, n, '#dedad0', { hinten: true });
  const kap = (u, y, br = .2) => { for (const [h, d, p] of [[-.2, .05, .23], [-.13, .1, .28], [-.06, .17, .34]]) b.kasten('stein', F, u - br - d, u + br + d, y + h, y + h + .07, -.1, p, '#e6e2d8', 'h'); b.kasten('metall', F, u - br - .19, u + br + .19, y + .01, y + .03, -.1, .36, '#5b5148', 'hu'); };
  const pil = (i, a, c, br) => b.kasten('putz', F, an(i) - br, an(i) + br, a, c - .2, 0, .2, '#f7f4ec', 'hou');
  for (let i = 0; i <= 5; i++) { const br = i % 5 ? .17 : .2; pil(i, y0, K[0], br); kap(an(i), K[0], br); if (i > 0 && i < 5) { pil(i, K[0], K[1], .16); kap(an(i), K[1], .15); pil(i, K[1], K[2], .16); kap(an(i), K[2], .15); } if (i === 2 || i === 3) { pil(i, K[2], K[3], .16); kap(an(i), K[3], .15); } }
  // Bogenleisten
  const leiste = (i, s, frei) => { const A = [], I = []; for (let k = 0; k <= 12; k++) { const a = Math.PI * k / 12; A.push([w * i + r + Math.cos(a) * (r + .03), s + Math.sin(a) * (r + .03)]); I.push([w * i + r + Math.cos(a) * (r - .17), s + Math.sin(a) * (r - .17)]); } for (let k = 0; k < 12; k++) { b.flaeche('putz', [F.p(...A[k], .2), F.p(...A[k + 1], .2), F.p(...I[k + 1], .2), F.p(...I[k], .2)], '#f7f4ec'); b.flaeche('putz', [F.p(...I[k], .2), F.p(...I[k + 1], .2), F.p(...I[k + 1], .02), F.p(...I[k], .02)], WEISS); b.flaeche(frei ? 'metall' : 'putz', [F.p(...A[k], frei ? -.42 : .02), F.p(...A[k + 1], frei ? -.42 : .02), F.p(...A[k + 1], .21), F.p(...A[k], .21)], frei ? '#a9a59b' : WEISS); } b.kasten('stein', F, w * i + .2, w * i + w - .2, s - .17, s - .05, .02, .08, '#e6e2d8'); if (frei) { const q = F.p(w * i + r, s + r + .2, -.12); b.kugel('stein', ...q, .19, '#b5a892', 9); } };
  for (let i = 0; i < 5; i++) leiste(i, K[0], i % 4 === 0); leiste(1, K[2], true); leiste(3, K[2], true); leiste(2, K[3], true);
  b.gesims('stein', F, -.05, F.l + .05, T - .12, [[0, 0], [.06, .06], [.12, .1], [.2, .24], [.24, .3], [.02, .38]], '#dcd2bf');
}

export default {
  id: 'melanchthonhaus', x: 510.6, z: 187, radius: 16, spots: { front: { x: 512.6, z: 168, heading: Math.PI, y: 8.07 }, tor: { x: 508.7, z: 174.2, heading: 2.9, y: 8.07 }, garten: { x: 501.5, z: 201, heading: -.535, y: 8.14 } },
  *build(ctx) {
    ctx.innen?.daecher([[507.2, 179.66, 9.2, 2.9, 1.292, 7.4, 11.1]]); // Durchgang
    const b = new Bau(ctx, 'melanchthonhaus'), N = fl(NO, NW), W = fl(NW, SW), S = fl(SW, SO), O = fl(SO, NO); b.flut = .5;
    const fe = (u, y, w = 1.12, h = 1.75, o = {}) => ({ u, y, w, h, g: .2, p: .035, t: .3, gf: STEIN, sf: SPROSSE, sp: 2, re: 2, kreuz: .5, glas: '#2f4038', licht: .45, ...o });
    // Straßenseite
    b.wand(N, [0, N.l, G - 2.4, T], [fe(1.75, G + 1.55), fe(4.4, G + 1.55), ...[1.95, 4.5, 6.6].flatMap((u) => [fe(u, G + 5.25, 1.12, 1.9), fe(u, G + 8.8)]), { u: 6.62, y: G + .3, w: 1.02, h: 2.3, art: 'b', tuer: 'holz', tf: '#8f7d6c', g: 0, t: .62, gf: STEIN }], PUTZ, 'rau');
    b.kasten('quader', N, 0, 5.72, G - 2.4, G + 1, -.1, .05, '#c9bda3'); b.kasten('quader', N, 7.5, N.l, G - 2.4, G + 1, -.1, .05, '#c9bda3'); b.kasten('stein', N, 5.72, 7.52, G - 2.4, G + .3, -.1, .03, '#b3a78f'); b.kasten('stein', N, 5.8, 7.44, G - .2, G + .15, 0, .55, '#a89c86', 'hu'); b.kasten('stein', N, 6.0, 7.25, G + .15, G + .3, 0, .22, '#a89c86', 'hu');
    { // Sitznischenportal: tiefe Hohlkehle, zwei Muschelsitze, Astwerk im Bogen
      const f = STEIN, tb = { u: 6.62, y: G + .3, w: 1.02, h: 2.3, art: 'b' }, I = umriss(tb, 14), A = versatz(I, .42), M = versatz(I, .3); for (const P of [A, M]) { P[0][1] = P[1][1] = G + .3; }
      for (let i = 1; i < I.length; i++) { const j = (i + 1) % I.length; b.flaeche('stein', [N.p(...A[i], .1), N.p(...A[j], .1), N.p(...M[j], .1), N.p(...M[i], .1)], f); b.flaeche('stein', [N.p(...M[i], .1), N.p(...M[j], .1), N.p(...I[j], .015), N.p(...I[i], .015)], '#eee3cb'); } b.mantel('stein', N, A, 0, .1, f, { offen: true });
      for (const s of [-1, 1]) { const q = N.p(6.62 + s * .72, G + .3, .12); b.dreh('stein', q[0], q[1], q[2], [[.02, 0], [.12, .15], [.2, .38], [.26, .48], [.27, .55], [0, .55]], 9, '#e2d6bd'); const t = N.p(6.62 + s * .7, G + 1.95, .08); b.dreh('stein', t[0], t[1], t[2], [[.05, -.1], [.2, 0], [.22, .1], [.1, .3], [.02, .42]], 8, '#e2d6bd'); }
      b.fein(() => { for (const s of [-1, 1]) for (const R of [.62, .72]) { const p = reihe(0, 1, 9).map((k) => { const a = .1 + k * .19, c = 6.62 - s * .18; return N.p(c + s * Math.cos(a) * (R + .12), G + 2.1 + Math.sin(a) * R, .11); }); for (let k = 0; k < 8; k++) b.stab('stein', p[k], p[k + 1], .025, '#f0e6d0', 4); } for (const y of [.55, 1.15, 1.75]) b.kasten('metall', N, 6.15, 6.95, G + .3 + y, G + .37 + y, -.58, -.54, '#2e2b28', 'hou'); });
    } yield;
    b.fein(() => { b.kasten('metall', N, 3.75, 5.0, G + 7.42, G + 8.35, 0, .06, '#2f2b26'); }); b.text(N, 4.375, G + 7.5, .07, 1.14, .76, ['Hier wohnte, lehrte', 'und starb Philipp', 'Melanchthon'], { fg: '#d8b45c', bg: '#26231f' }); yield;
    giebel(b, N); yield; giebel(b, S); yield;
    // Garten- und Seitenwände
    b.wand(S, [0, S.l, G - 2.5, T], [...[1.9, 4.3, 6.7].flatMap((u) => [fe(u, G + 5.25, 1.1, 1.7), fe(u, G + 8.8, 1.1, 1.6)]), fe(1.7, G + 1.5, 1.1, 1.5), fe(6.7, G + 1.5, 1.1, 1.5), { u: 4.2, y: G, w: 1.15, h: 2.3, tuer: 'holz', tf: '#6e5a48', g: .18, t: .3, gf: STEIN }], PUTZ, 'rau');
    b.wand(W, [0, W.l, G - 2.5, T], [fe(9.8, G + 1.5, .95, 1.3), fe(13.5, G + 1.5, .95, 1.3), fe(17.5, G + 1.5, .95, 1.3), ...[9.6, 13.4, 17.6].flatMap((u) => [fe(u, G + 5.3, .95, 1.5), fe(u, G + 8.9, .95, 1.4)])], '#d8c9b2', 'rau');
    b.wand(O, [0, O.l, G - 2.5, T], [fe(3.2, G + 5.3, .95, 1.5), fe(7, G + 5.3, .95, 1.5), fe(3.2, G + 8.9, .95, 1.4), fe(7, G + 8.9, .95, 1.4), fe(15, G + 9.2, .9, 1.3), fe(4.5, G + 1.6, .95, 1.3)], '#d8c9b2', 'rau');
    // Dach zwischen den Giebeln
    const tr = .02, a = mix(NO, SO, tr), c = mix(NW, SW, tr), d = mix(SW, NW, tr), e = mix(SO, NO, tr), m1 = mix(a, c, .5), m2 = mix(d, e, .5), P = (q, y) => [q[0], y, q[1]], dO = b.dach([P(e, T + .05), P(a, T + .05), P(m1, FI), P(m2, FI)], { f: DACH, ov: .32, fang: true }), dW = b.dach([P(c, T + .05), P(d, T + .05), P(m2, FI), P(m1, FI)], { f: DACH, ov: .32 }); b.first(P(m1, FI), P(m2, FI));
    b.schornstein(...mix(m1, m2, .55), 23.6, 26.2, .8, .6, -.28); b.massiv([...NO, ...NW, ...SW, ...SO], G - 3, FI, (x, z) => Math.min(dO(x, z), dW(x, z))); yield;
    b.fein(() => { for (const [F, u] of [[N, .1], [N, N.l - .12]]) { const p = F.p(u, G + .2, .1), q = F.p(u, T - .1, .1); b.stab('metall', p, q, .055, '#4c4038', 6); } });

    // Torbau: weiß, Korbbogentor offen
    const TN = fl(NW, TW), TS = fl(TSW, TSO), TWw = fl(TW, TSW), h1 = 15.8, tor = { u: 2.02, y: G - .05, w: 2.3, h: 3.35, art: 'k', b: 1.05, offen: true, g: 0 }, tor2 = { ...tor, u: TS.l - 2.02 + .1 };
    b.wand(TN, [0, TN.l, G - 2.5, h1], [tor, fe(2.0, G + 5.1, .85, 1.45, { re: 3, kreuz: .6 })], '#ebe9e4'); b.wand(TS, [0, TS.l, G - 2.5, h1], [tor2, fe(1.6, G + 5.1, .85, 1.35, { re: 3, kreuz: .6 })], '#ebe9e4'); b.wand(TWw, [0, TWw.l, G - 2.5, h1], [], '#ebe9e4');
    { const A = umriss(tor), B = umriss(tor2); for (let i = 1; i < A.length; i++) { const j = (i + 1) % A.length, i2 = i === 1 ? 0 : A.length + 1 - i, j2 = j === 0 ? 1 : A.length + 1 - j; b.flaeche('innenputz', [TN.p(...A[i]), TN.p(...A[j]), TS.p(...B[j2]), TS.p(...B[i2])].reverse(), '#e3e0d8'); } }
    for (const s of [0, 1]) { const u = 2.02 + (s ? 1.12 : -1.12), F = new Flucht(...[TN.p(u, 0, -.5), TN.p(u, 0, -1.65)].flatMap((q) => [q[0], q[2]])); b.kasten('holz', F, 0, 1.12, G, G + 2.25, s ? -.02 : -.02, s ? .05 : .05, '#a5917d', ''); }
    b.dach([P(NW, h1 + .07), P(TW, h1 + .07), [505.58, 19.55, 179.22], [509.08, 19.55, 180.2]], { f: DACH, ov: .3 }); b.dach([P(TSW, h1 + .07), P(TSO, h1 + .07), [509.08, 19.55, 180.2], [505.58, 19.55, 179.22]], { f: DACH, ov: .3 }); b.first([505.58, 19.55, 179.22], [509.08, 19.55, 180.2]);
    b.tafel('putz', TWw, [[0, h1], [TWw.l, h1], [TWw.l / 2, 19.5]], [], 0, '#ebe9e4');
    b.mauer(TN, 0, .87, -7.3, 0, G - 3, h1); b.mauer(TN, 3.17, TN.l, -7.3, 0, G - 3, h1); b.fest({ type: 'poly', pts: [...NW, ...TW, ...TSW, ...TSO], y0: G + 3, y1: 19.5, walkable: true, top: (x, z) => { const [, n] = TN.uv(x, z); return h1 + 3.7 * (1 - Math.min(1, Math.abs(-n - 3.65) / 3.65)); } });

    // Garten: Wege, Kräuterbeete, Steintisch von 1551
    const y = (x, z) => ctx.world.height(x, z);
    b.boden('platten', [504.2, 183.2, 507.2, 184.0, 503.4, 196.9, 500.6, 196.0], '#b5a995'); b.boden('platten', [500.6, 196.0, 512.2, 199.6, 511.0, 204, 499.3, 200.4], '#b5a995');
    const kf = ['#6f8f4a', '#87a05b', '#5d7d45', '#9aa36a', '#7f8d5e'], S1 = (u, v) => { const p = S.p(u, 0, v); return [p[0], p[2]]; };
    b.fein(() => { for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const [x, z] = S1(-1.5 + i * 3.1, 7.2 + j * 3.2), r = Math.atan2(-S.dz, S.dx); b.box('holz', x, y(x, z) - .4, z, 2.4, .62, 2.2, '#6e5238', r); b.box('erde', x, y(x, z) + .2, z, 2.2, .05, 2, '#5b4532', r); for (let k = 0; k < 6; k++) { const q = S1(-1.5 + i * 3.1 - .7 + (k % 3) * .7, 7.2 + j * 3.2 - .5 + (k > 2) * 1); b.busch(q[0], y(...q) + .2, q[1], .3, .35 + (i * 7 + k) % 3 * .12, kf[(i + j + k) % 5], i * 31 + j * 7 + k, 6); } } }); yield;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const [x, z] = S1(-1.5 + i * 3.1, 7.2 + j * 3.2); b.fest({ type: 'box', x, z, w: 2.4, d: 2.2, rot: Math.atan2(-S.dz, S.dx), y0: 0, y1: y(x, z) + .3, walkable: true, kind: 'garden' }); }
    { const [x, z] = S1(8.4, 4), h = y(x, z), r = Math.atan2(-S.dz, S.dx); b.dreh('stein', x, h - .3, z, [[.34, 0], [.3, .35], [.22, .5], [.28, .95]], 10, '#a79c88'); b.box('stein', x, h + .66, z, 2.1, .14, 1.05, '#b8ad98', r, ''); b.fest({ type: 'box', x, z, w: 2.1, d: 1.05, rot: r, y0: h - 1, y1: h + .8, walkable: true }); for (const s of [-1, 1]) { const q = S1(8.4, 4 + s * 1.15); b.box('stein', q[0], y(...q) - .3, q[1], 1.8, .72, .36, '#a79c88', r); b.fest({ type: 'box', x: q[0], z: q[1], w: 1.8, d: .36, rot: r, y0: 0, y1: y(...q) + .42, walkable: true }); } }
    b.efeu(W, 16.6, W.l - .1, G - .3, G + 9, '#46632f', .5, 5); yield;
    b.fluter(N, .1, N.l - .1, G + .2, 26, .3, '#ffc98a', .17);
    return yield* b.fertigS(this.x, this.z);
  },
};

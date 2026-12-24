// Lutherstadt Wittenberg Hbf (Empfangsgebäude von 2016), Bahnsteige mit Dächern und Unterführung, Zeltdach mit Fahrrädern, Busbahnhof.
// Örtlicher Rahmen aller drei Teile: x = s (am Gleis entlang nach Nordosten), z = v (zum Gleis hin, Südosten), Ursprung = Westecke des Gebäudes.
import { Bau, lerp } from './lib-osten.js';
import { stoffe, nachtLicht, Uhren, sitzbank, eimer, tafelBox, gelaender, ersetze, lichtflecken, THREE, RY, A, R, stoffeS } from './lib-osten-stoff.js';
import bahnsteige from './lib-osten-bahnsteig.js';
import zelt from './lib-osten-zelt.js';

const L = 42.6, T = 15.9, F = 9.13, SO = 13.42, WEISS = '#e9ecee', DUNKEL = '#33363a', RAHMEN = '#3b4146', INNEN = '#ece7dc';

function* bau(ctx) {
  const { world } = ctx, M = yield* stoffeS(), f = M.feld, b = new Bau(...A, RY), uhren = new Uhren(), K = [], tueren = [];
  const H = (s, v) => world.height(...R.w(s, v)), wand = (a, c, d, e, y0 = 7, y1 = SO, kind = 'wall') => K.push({ type: 'poly', pts: R.box(a, c, d, e), y0, y1, kind });
  const nw = (fn) => b.kante(L, 0, 0, 0, fn), so = (fn) => b.kante(0, T, L, T, fn), no = (fn) => b.kante(L, T, L, 0, fn), sw = (fn) => b.kante(0, 0, 0, T, fn);

  ctx.innen?.add({ pts: R.box(.15, .15, L - .15, T - .15), y0: F - 1, y1: SO + .1, hall: .35, dumpf: .75, hell: 1.12 }); ctx.innen?.add({ pts: R.box(-2.6, -3.9, 45, 19.4), y0: F - 2.5, y1: SO, offen: true }); // Halle und Vordach

  // --- Sockel, Bahnsteigpflaster am Haus, Stufen, Rampe ---
  const platte = [[-2.6, -2.4], [47, -2.4], [47, 20.42], [-5.8, 20.42], [-5.8, 15.9], [-2.6, 15.9]];
  b.use('beton', '#b9b6ae').prisma(platte, 6.9, F - .06, { deckel: false }); b.use('boden', '#b7b1a6').prisma(platte, F - .06, F, { loecher: [[[.2, .2], [L - .2, .2], [L - .2, T - .2], [.2, T - .2]]] });
  b.use('boden', '#8d8880').box(-2.6, F - .02, 16.9, 47, F + .006, 17.2, 'xXyzZ').box(-2.6, F - .02, -1.5, 47, F + .006, -1.2, 'xXyzZ');
  K.push({ type: 'poly', pts: R.poly(platte), y0: 6.9, y1: F, walkable: true, kind: 'floor' });
  b.use('beton', '#aaa79f'); for (let k = 0; k < 2; k++) { const v0 = -2.4 - k * .36, y = F - .14 * (k + 1); b.box(8, 7.4, v0 - .36, 47, y, v0, 'yZ'); K.push({ type: 'poly', pts: R.box(8, v0 - .36, 47, v0), y0: 7, y1: y, walkable: true, kind: 'floor' }); }
  for (const s of [8, 19.5, 31.4, 37.6, 46.8]) { b.use('beton', '#bdbab2').box(s - .2, 7.4, -3.4, s + .2, F + .06, -2.3); gelaender(b, [[s, -2.45], [s, -3.3]], (x, z) => lerp(F, F - .34, (-2.45 - z) / .85), { h: .95, q: 1 }); wand(s - .2, -3.4, s + .2, -2.3, 7, F + .9, 'rail'); }
  { // Rampe am Südwestende
    const y = (s) => lerp(H(-10.2, -1.4) + .02, F, Math.max(0, Math.min(1, (s + 10.2) / 7.6))), p = [[-10.2, -2.5], [-2.6, -2.5], [-2.6, -.5], [-10.2, -.5]]; b.use('boden', '#b3ada2').prisma(p, 7.2, (s) => y(s)); K.push({ type: 'poly', pts: R.poly(p), y0: 7, y1: F, walkable: true, kind: 'floor', top: (x, z) => y(R.l(x, z)[0]) });
    for (const v of [-2.42, -.58]) { gelaender(b, [[-10, v], [-2.7, v]], (s) => y(s), { h: .95, q: 1 }); wand(-10, v - .05, -2.7, v + .05, 7, F + .7, 'rail'); } gelaender(b, [[-2.6, -2.35], [7.8, -2.35]], F, { h: .95, q: 1 }); wand(-2.6, -2.42, 7.8, -2.3, 7, F + .95, 'rail'); } yield;
  { // Übergang zum Platz unter dem Zeltdach
    const p = [[47, -2.4], [52.5, -2.4], [52.5, 17.1], [47, 17.1]], y = (s, v) => lerp(F, H(52.5, v) + .05, Math.max(0, Math.min(1, (s - 47) / 5.5))); for (let v = -2.4; v < 17; v += 3.9) b.use('boden', '#b7b1a6').prisma([[47, v], [52.5, v], [52.5, v + 3.9], [47, v + 3.9]], 7.4, y, { waende: v < -2 || v > 13 }); K.push({ type: 'poly', pts: R.poly(p), y0: 7, y1: F, walkable: true, kind: 'floor', top: (x, z) => y(...R.l(x, z)) }); }
  b.use('klein', '#a39e95').decke([[-10, -4.75], [47, -4.75], [47, -3.12], [8, -3.12], [8, -2.4], [-10, -2.4]], (x, z) => world.height(x, z), .05); b.use('beton', '#c2beb5'); for (let s = -10; s < 47; s += 3) { const y = Math.max(H(s, -4.8), H(s + 3, -4.8)); b.box(s, y - .5, -4.9, Math.min(47, s + 2.98), y + .07, -4.75); }

  // --- Mauerwerk ---
  b.use('ziegel');
  nw((_, w) => b.wand(w, F - .3, SO, [[4.6, F, w - 10, SO]], .32)); so((_, w) => b.wand(w, F - .3, SO, [[1.6, F, 2.65, F + 2.2], [5.6, F, 6.65, F + 2.2], [10, F, 37, SO]], .32));
  no((_, w) => b.wand(w, F - .3, SO, [[1.9, F, w - 2, SO]], .32)); sw((_, w) => b.wand(w, F - .3, SO, [[3.2, F, 4.3, F + 2.2]], .32));
  // graue Türen, Lüftungsgitter
  so(() => { for (const x of [1.6, 5.6]) { b.use('lack', '#565b5f').box(x, F, -.3, x + 1.05, F + 2.2, -.24, 'z').rahmen(x, F, x + 1.05, F + 2.2, -.24, { r: .07, t: .05 }); b.use('lack', '#c8cbcc').box(x + .84, F + .98, -.2, x + .96, F + 1.02, -.12); } b.use('lack', '#4a4e52').box(3.4, F + 3, 0, 4.3, F + 3.9, .03, 'z'); for (let k = 0; k < 8; k++) b.box(3.44, F + 3.05 + k * .105, .03, 4.26, F + 3.1 + k * .105, .06, 'z'); });
  sw(() => { b.use('lack', '#565b5f').box(3.2, F, -.3, 4.3, F + 2.2, -.24, 'z').rahmen(3.2, F, 4.3, F + 2.2, -.24, { r: .07, t: .05 }); });

  // --- Glasfronten: schmale Pfosten, Riegel in Türhöhe, Sockelblech ---
  const glas = (x0, x1, n, { y0 = F, y1 = SO, riegel = [.36, 2.62], z = -.2 } = {}) => {
    b.use('lack', RAHMEN).box(x0, y0, z - .08, x1, y0 + .1, z + .08, 'y').box(x0, y1 - .12, z - .08, x1, y1, z + .08, 'Y'); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); b.box(x - .032, y0, z - .09, x + .032, y1, z + .09, 'yY'); } for (const r of riegel) b.box(x0, y0 + r, z - .06, x1, y0 + r + .055, z + .07, 'xX');
    b.use('glas').scheibe(x0, y0 + .1, x1, y1 - .1, z); };
  const tor = (x0, x1, seite) => { // Schiebetür: Rahmen, Oberlicht, zwei Flügel (gehen auf, wenn jemand kommt)
    const m = (x0 + x1) / 2, z = -.2; b.use('lack', RAHMEN).box(x0 - .05, F, z - .16, x0 + .07, SO, z + .12, 'yY').box(x1 - .07, F, z - .16, x1 + .05, SO, z + .12, 'yY').box(x0 + .07, F + 2.4, z - .2, x1 - .07, F + 2.66, z + .16).box(x0 + .07, F + 3.45, z - .07, x1 - .07, F + 3.52, z + .07); b.use('glas').scheibe(x0 + .07, F + 2.66, x1 - .07, SO - .05, z); b.use('innen', '#ffffff').box(m - .5, F + 2.49, z + .16, m + .5, F + 2.57, z + .175, 'z');
    b.use('kies', '#4a4744').quad([x0, F + .012, .9], [x1, F + .012, .9], [x1, F + .012, -1.2], [x0, F + .012, -1.2]); const p = b.welt(m, F, z); tueren.push({ p, w: b.winkel(), b: (x1 - x0 - .14) / 4, auf: 0, seite }); };
  nw((_, w) => { glas(4.6, 5.8, 1); tor(5.8, 8.8); glas(8.8, w - 10, 12); }); yield; so(() => { glas(10, 33.9, 12); tor(33.9, 36.9); }); no((_, w) => glas(1.9, w - 2, 6));
  wand(38.1, 0, L, .35); wand(36.8, 0, 38.1, .3); wand(10, 0, 33.8, .3); wand(0, 0, 10, .35); // Nordwest, Tür bei s 33,8..36,8
  wand(0, T - .35, 10, T); wand(10, T - .3, 33.9, T); wand(36.9, T - .35, L, T); wand(L - .35, 0, L, T); wand(0, 0, .35, T); wand(0, 0, 10.2, T); // Technikteil bleibt zu

  // --- Dach: Lattenuntersicht, weißes Band, dunkle Attika, Dachfläche ---
  const D = [-2.6, -3.9, 45, 19.4], [a, c, d, e] = D;
  b.use('holz', '#d9a566').flaeche([[a + .1, c + .1], [d - .1, c + .1], [d - .1, e - .1], [a + .1, e - .1]], SO, true, [[[.2, .2], [L - .2, .2], [L - .2, T - .2], [.2, T - .2]]]);
  const ring = (y0, y1, k) => { const p = [[a + k, c + k], [d - k, c + k], [d - k, e - k], [a + k, e - k]]; b.prisma(p, y0, y1, { deckel: false }); return p; };
  b.use('lack', WEISS); ring(SO - .04, SO + .56, 0); b.flaeche([[a, c], [d, c], [d, e], [a, e]], SO - .04, true, [[[a + .12, c + .12], [d - .12, c + .12], [d - .12, e - .12], [a + .12, e - .12]]]).flaeche([[a, c], [d, c], [d, e], [a, e]], SO + .56, false, [[[a + .15, c + .15], [d - .15, c + .15], [d - .15, e - .15], [a + .15, e - .15]]]);
  b.use('lack', DUNKEL); ring(SO + .5, SO + .98, .13); b.use('lack', '#7f868a'); b.prisma([[a + .08, c + .08], [d - .08, c + .08], [d - .08, e - .08], [a + .08, e - .08]], SO + .98, SO + 1.04, { boden: true, loecher: [[[a + .5, c + .5], [d - .5, c + .5], [d - .5, e - .5], [a + .5, e - .5]]] });
  // Fugen im weißen Band
  b.use('lack', '#aeb4b7'); for (let s = a + 3.2; s < d; s += 3.4) b.box(s, SO - .03, c - .004, s + .02, SO + .55, c + .1, 'yYZ').box(s, SO - .03, e - .1, s + .02, SO + .55, e + .004, 'yYz'); for (let v = c + 3.3; v < e; v += 3.33) b.box(a - .004, SO - .03, v, a + .1, SO + .55, v + .02, 'yYX').box(d - .1, SO - .03, v, d + .004, SO + .55, v + .02, 'yYx');
  const DY = SO + .82; b.use('beton', '#5f6765').flaeche([[a + .5, c + .5], [d - .5, c + .5], [d - .5, e - .5], [a + .5, e - .5]], DY); K.push({ type: 'poly', pts: R.box(a, c, d, e), y0: SO, y1: DY, walkable: true, kind: 'roof' });
  b.use('lack', '#4a5255'); for (const s of [2, 14, 20, 27, 34, 41]) b.box(s, DY, c + .5, s + .05, DY + .012, e - .5, 'y');
  // Gründach mit Kiesstreifen
  b.use('kies', '#cfc8b8').box(11.2, DY, .6, 26, DY + .06, 1.4, 'y').box(11.2, DY, 14.6, 26, DY + .06, 15.4, 'y').box(25.2, DY, 1.4, 26, DY + .06, 14.6, 'y'); b.use('kies', '#a08f3f').box(11.2, DY, 1.4, 25.2, DY + .1, 14.6, 'y'); for (let i = 0; i < 60; i++) { const s = 11.6 + (i * 7.31) % 13.2, v = 1.8 + (i * 4.77) % 12.4; b.use('kies', i % 3 ? '#93873c' : '#a7653a').kiste(s, DY + .08, v, .7, .07, .55, i); } yield;
  // Solarfelder
  const pv = (s, v) => b.in(s, DY + .12, v, Math.PI / 2, () => { b.use('schild'); const [u0, v0, u1, v1] = f.pv, y1 = .42, w = .84, t = 1.02; b.quad([-w, 0, t / 2], [w, 0, t / 2], [w, y1, -t / 2], [-w, y1, -t / 2], null, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); b.use('lack', '#8c9396').quad([w, 0, -t / 2], [-w, 0, -t / 2], [-w, y1, -t / 2], [w, y1, -t / 2]).tri([w, 0, t / 2], [w, 0, -t / 2], [w, y1, -t / 2]).tri([-w, 0, -t / 2], [-w, 0, t / 2], [-w, y1, -t / 2]); });
  for (let i = 0; i < 9; i++) for (let k = 0; k < 8; k++) { const s = 27.6 + i * 1.78, v = 1.2 + k * 1.72 + (k > 3 ? 1.1 : 0); if (!(i > 6 && k < 1)) pv(s, v); } for (let i = 0; i < 4; i++) for (let k = 0; k < 7; k++) if (!(i > 1 && k > 4)) pv(.2 + i * 1.75, 1 + k * 1.74 + (k > 3 ? .8 : 0)); yield;
  // Lüfter, Rohre, Blitzableiter
  b.use('lack', '#7c8386'); for (const [s, v, r, h] of [[2.2, -1.6, .13, .9], [4.4, -1.8, .1, .7], [6.4, -1.7, .16, .6], [31, 17.4, .12, .8], [20, 17.2, .14, .6], [40, -1.9, .12, .7]]) { b.dreh(s, v, [[r, DY], [r, DY + h], [r * 1.5, DY + h + .03], [r * 1.5, DY + h + .12], [0, DY + h + .17]], 9); } b.use('lack', '#c9cdce'); for (const [s, v] of [[a + .3, c + .3], [d - .3, c + .3], [d - .3, e - .3], [a + .3, e - .3], [12, c + .3], [30, e - .3]]) b.stab([s, DY, v], [s, DY + 1.9, v], .012, .008, 4, false);
  // Strahler in der Untersicht
  const spot = (s, v) => { b.use('lack', '#d8d6cf').box(s - .17, SO - .03, v - .17, s + .17, SO + .01, v + .17, 'Y'); b.use('lampe').box(s - .1, SO - .036, v - .1, s + .1, SO - .02, v + .1, 'Y'); }; for (let s = 1; s < 44; s += 4.1) { spot(s, -2); spot(s, 17.7); } for (const v of [3, 8, 13]) { spot(43.8, v); spot(-1.3, v); }

  // --- Turmriegel ---
  { const x0 = 7.3, x1 = 10.8, z0 = .3, z1 = 15.5, y1 = 19.35; b.use('ziegel'); b.kante(x1, z0, x0, z0, (_, w) => b.wand(w, DY - .1, y1, [], 0)); b.kante(x0, z1, x1, z1, (_, w) => b.wand(w, DY - .1, y1, [], 0)); b.kante(x0, z0, x0, z1, (_, w) => b.wand(w, DY - .1, y1, [], 0));
    b.kante(x1, z1, x1, z0, (_, w) => { b.use('ziegel').wand(w, DY - .1, y1, [[.7, DY + .55, w - 1.2, y1 - .5]], .3); const g0 = .7, g1 = w - 1.2; b.use('dunkel').scheibe(g0, DY + .55, g1, y1 - .5, -.24); b.use('lack', RAHMEN); for (let i = 0; i <= 8; i++) { const x = lerp(g0, g1, i / 8); b.box(x - .035, DY + .55, -.26, x + .035, y1 - .5, -.12, 'zyY'); } for (const h of [1.2, 3]) b.box(g0, DY + .55 + h, -.25, g1, DY + .62 + h, -.13, 'zxX'); });
    b.use('lack', '#70777b').prisma([[x0 - .07, z0 - .07], [x1 + .07, z0 - .07], [x1 + .07, z1 + .07], [x0 - .07, z1 + .07]], y1, y1 + .3, { boden: true, loecher: [[[x0 + .3, z0 + .3], [x1 - .3, z0 + .3], [x1 - .3, z1 - .3], [x0 + .3, z1 - .3]]] }); b.use('kies', '#d8cfbd').flaeche([[x0 + .3, z0 + .3], [x1 - .3, z0 + .3], [x1 - .3, z1 - .3], [x0 + .3, z1 - .3]], y1 + .12);
    b.use('lack', '#2c2f32').box(x0 - .75, DY, 12.4, x0, DY + 1.35, 13.5, 'yX').box(x0 - .75, DY, 13.9, x0, DY + 1.55, 15, 'yX'); wand(x0, z0, x1, z1, DY - .2, y1 + .3); K.push({ type: 'poly', pts: R.box(x0, z0, x1, z1), y0: y1 - 1, y1: y1 + .3, walkable: true, kind: 'roof' });
    for (const [q, z] of [[b.kante.bind(b, x1, z0, x0, z0), 0], [b.kante.bind(b, x0, z1, x1, z1), 1]]) q((_, w) => { const m = w / 2 + (z ? .45 : -.45); tafelBox(b, f.logo, m, 17.05, .16, 1.55, 1.12, .16, '#8d1a22', true); b.use('schild').bild(f.auge, m, 16.05, .12, 1.15, .8); b.use('lack', '#44484c').box(m - .3, 16.2, 0, m + .3, 16.65, .1, 'z'); });
    b.use('lack', '#b8bdbf').stab([9, y1, 14.6], [9, y1 + 2.1, 14.6], .03, .02, 6).stab([8.4, y1 + 1.7, 14.6], [9.6, y1 + 1.7, 14.6], .012, .012, 4); b.use('lack', '#4b93b8').dreh(9, 14.6, [[0, y1 + 1.92], [.11, y1 + 2.02], [.11, y1 + 2.12], [0, y1 + 2.22]], 8); }

  // --- Leuchtschrift auf der Dachkante ---
  const schriftzug = (x, z, sBahn) => { const y = SO + 1.12; b.use('lack', '#3a3e42').box(x - 5.1, y - .02, z - .3, x + (sBahn ? 4.9 : 3.7), y + .05, z - .22).box(x - 5.1, y + .5, z - .3, x + (sBahn ? 4.9 : 3.7), y + .56, z - .22); for (let k = -5; k <= (sBahn ? 4.8 : 3.6); k += 1.2) b.box(x + k - .025, y - .4, z - .29, x + k + .025, y + .6, z - .23).stab([x + k, y + .5, z - .26], [x + k, y - .35, z - 1], .02, .02, 4, false);
    tafelBox(b, f.logo, x - 4.2, y - .08, z - .1, 1.62, 1.16, .18, '#8d1a22', true); b.use('schild'); for (const h of [-.13, -.07, 0]) b.bild(f.hbf, x + .55, y - .1, z + h, 6.1, 1.15); if (sBahn) { b.bild(f.s, x + 4.3, y - .02, z, 1.12, 1.12); b.use('lack', '#e6e8e6'); b.in(x + 4.3, y + .54, z - .07, 0, () => b.stab([0, 0, -.06], [0, 0, .06], .555, .555, 20)); } };
  b.kante(L, c, 0, c, () => schriftzug(7, -.5, true)); b.kante(0, e, L, e, () => schriftzug(34.6, -.5, false)); yield;

  // --- Uhr auf dem Ziegelfeld: nur Striche ---
  nw(() => { const x = 2.3, y = F + 2.75; b.use('lack', '#d9dad5'); for (let i = 0; i < 12; i++) { const w = i / 12 * Math.PI * 2; b.in(x, y, .02, 0, () => { const c0 = Math.cos(w), s0 = Math.sin(w), r0 = i % 3 ? .53 : .46, r1 = .68, h = i % 3 ? .025 : .04; const P = (r, k, z) => [s0 * r + c0 * k, c0 * r - s0 * k, z]; b.quad(P(r0, h, .03), P(r0, -h, .03), P(r1, -h, .03), P(r1, h, .03)).quad(P(r0, h, .03), P(r1, h, .03), P(r1, h, -.02), P(r0, h, -.02)).quad(P(r1, -h, .03), P(r0, -h, .03), P(r0, -h, -.02), P(r1, -h, -.02)); }); } b.in(x, y, .05, 0, () => b.stab([0, 0, -.05], [0, 0, .01], .05, .05, 10)); uhren.neu(b, x, y, .05, .66, true); b.use('lack', '#b8923f').box(5, F + 1.45, .0, 5.02, F + 1.46, .01); b.box(3.7, F + 1.5, 0, 4.2, F + 1.8, .02, 'z'); });

  // --- vor dem Haus: Bänke am Bahnsteig, Eimer, Schilder ---
  for (const s of [14, 27.5, 39.5]) { sitzbank(b, s, F, 17.6, 0, 5); wand(s - 1.4, 17.3, s + 1.4, 17.95, 7, F + .45, 'bench'); } yield; for (const [s, v] of [[33, 16.6], [37.8, 16.6], [33.2, -.75], [38.4, -.75], [20, -.75]]) eimer(b, s, F, v);
  for (const s of [22, 45.5]) { b.use('lack', '#9aa1a4').stab([s, F - .3, 18.3], [s, F + 3, 18.3], .05, .05, 8, false); tafelBox(b, f.name, s, F + 2.5, 18.3, 3.4, .42, .1, '#10205f'); }
  for (const s of [8.6, 31.8]) { b.use('lack', '#c9cbc8').box(s - .45, F + .6, 18.2, s + .45, F + 2, 18.3).box(s - .42, F - .1, 18.22, s - .36, F + .6, 18.28).box(s + .36, F - .1, 18.22, s + .42, F + .6, 18.28); b.use('schild').bild(f.gelb, s - .21, F + .68, 18.31, .38, 1.24).bild(f.weiss, s + .21, F + .68, 18.31, .38, 1.24); wand(s - .45, 18.15, s + .45, 18.35, 7, F + 2, 'sign'); }
  b.in(47.6, F, 5.2, Math.PI / 2, () => { b.use('lack', '#3e4448'); for (const x of [-.55, .55]) b.box(x - .05, -.3, -.05, x + .05, 2.6, .05); tafelBox(b, f.gleise, 0, 2.05, 0, 2.2, .42, .1, '#10205f', false, f.ausgang); });
  // Werkhof im Südwesten: Lattenzaun, gelbes Schalthaus, Tonnen
  { const zaun = (x0, z0, x1, z1) => b.kante(x0, z0, x1, z1, (_, w) => { const n = Math.max(1, Math.round(w / 1.9)); b.use('lack', '#4b5054'); for (let i = 0; i <= n; i++) b.box(w * i / n - .04, 8.2, -.1, w * i / n + .04, 11, -.02); b.use('balken', '#a77447'); for (let k = 0; k < 17; k++) b.box(.02, 9.02 + k * .115, -.02, w - .02, 9.1 + k * .115, .02, 'xX'); });
    zaun(-.4, 1.9, -9, 1.9); zaun(-9, 1.9, -9, 6.4); wand(-9, 1.85, -.4, 2, 7, 11); wand(-9.05, 1.9, -8.9, 6.4, 7, 11);
    b.use('beton', '#f0e2ab').prisma([[-8.1, 6.4], [-2.8, 6.4], [-2.8, 13.5], [-8.1, 13.5]], 7.2, 11.75, { deckel: false }); b.use('lack', '#b9b9b1').prisma([[-8.3, 6.2], [-2.62, 6.2], [-2.62, 13.7], [-8.3, 13.7]], 11.75, 11.98, { boden: true, loecher: [[[-8.05, 6.45], [-2.9, 6.45], [-2.9, 13.45], [-8.05, 13.45]]] }); b.use('kies', '#b08d5e').flaeche([[-8.05, 6.45], [-2.9, 6.45], [-2.9, 13.45], [-8.05, 13.45]], 11.9); wand(-8.2, 6.3, -2.7, 13.6, 7, 11.95); K.push({ type: 'poly', pts: R.box(-8.3, 6.2, -2.6, 13.7), y0: 11, y1: 11.95, walkable: true, kind: 'roof' });
    b.kante(-8.1, 13.5, -2.8, 13.5, () => { for (const x of [.5, 2.1, 3.7]) { b.use('lack', '#a4a9a8').box(x, 9, 0, x + 1.15, 11.15, .05, 'z').rahmen(x, 9, x + 1.15, 11.15, .05, { r: .06, t: .03 }); b.use('schild').bild(f.warn, x + .57, 10.3, .09, .26, .26); } });
    b.use('beton', '#a19d94').decke([[-9, 2], [-.1, 2], [-.1, 6.4], [-9, 6.4]], (x, z) => world.height(x, z), .05); for (const [s, v, k] of [[-6.9, 3, '#2f7fb8'], [-5.6, 3, '#3a3f43'], [-4.3, 3.1, '#2f7fb8'], [-7.6, 4.8, '#c9a227']]) { b.use('lack', k).kiste(s, H(s, v), v, .62, 1, .75); b.kiste(s, H(s, v) + 1, v, .68, .1, .8); } } yield;

  yield* innen(b, f, uhren, K, wand); yield; ersetze(ctx, [[...R.w(-5.2, 10), 2.5]]); yield; // das Schalthaus steht hier genauer
  for (const v of [3.6, 12]) { const [x, z] = R.w(15.5, v); ctx.interact?.add({ x, z, y: F, r: 1.7, key: 'use', label: 'Am Schalter fragen', action: async () => {
    const k = await ctx.ui.dialog({ name: 'Reisezentrum', text: 'Bitte ziehen Sie eine Nummer. Ach, außer Ihnen ist keiner da. Trotzdem. Wohin soll es gehen?', options: ['„Einmal Wittenberg, bitte.“', '„Wann kommt der nächste Zug?“', '„Nur gucken.“'] });
    if (k >= 0) ctx.ui.toast(['Macht null Euro. Sie sind schon da. Das ist unsere pünktlichste Verbindung.', 'Pünktlich. Welcher, sehen wir dann. Der Fahrplan hängt an jedem Gleis.', 'Gucken kostet nichts. Sitzen auch nicht: 24 Plätze, alle nachgezählt.'][k]); } }); }

  // --- Meshes, Türen, Zeiger ---
  const g = yield* b.fertigS(M, { innen: { maxDist: 260, far: false }, fliesen: { maxDist: 260, far: false }, schild: { flood: .8 }, lampe: { flood: 1, noShadow: true }, dunkel: { flood: .25 } }); g.name = 'hauptbahnhof'; uhren.fertig(g); yield; g.add(lichtflecken([[-1.5, -4.4, 46, 1, (s, v) => v < -2.4 ? H(s, v) + .1 : F + .03, 2], [-1.5, 15, 46, 20.3, F + .03, 2], [42.5, 1, 49, 16, F + .03, 2]]));
  const blatt = new Bau(); blatt.use('lack', RAHMEN).rahmen(-.7, .02, .7, 2.38, -.025, { r: .055, t: .05 }).box(-.645, 1, -.02, .645, 1.05, .02, 'xX'); blatt.use('glas').scheibe(-.66, .05, .66, 2.33, 0); const bg = yield* blatt.fertigS(M), fl = bg.children.map((m) => { const i = new THREE.InstancedMesh(m.geometry, m.material, tueren.length * 2); i.name = 'tuer-' + m.name; i.userData.maxDist = 200; i.userData.far = false; i.frustumCulled = false; g.add(i); return i; });
  const X = new THREE.Matrix4(), stelle = () => { tueren.forEach((t, k) => { for (const j of [-1, 1]) { const o = j * (t.b + t.auf * (t.b * 1.86)); X.makeRotationY(t.w).setPosition(t.p[0] + Math.cos(t.w) * o, t.p[1], t.p[2] - Math.sin(t.w) * o); for (const i of fl) i.setMatrixAt(k * 2 + (j > 0 ? 1 : 0), X); } }); for (const i of fl) i.instanceMatrix.needsUpdate = true; }; stelle();
  const W = tueren.map((t) => R.w(t.p[0], t.p[2])); let ton = 0;
  const update = (dt, ctx, abstand) => { nachtLicht(ctx.sky.night); if (abstand > 170) return; uhren.stell(ctx.sky.hour); const p = ctx.player.pos; let neu = false; tueren.forEach((t, k) => { const nah = Math.hypot(p.x - W[k][0], p.z - W[k][1]) < 3.4 && Math.abs(p.y - F) < 3, z = nah ? 1 : 0; if (nah && t.auf < .02 && ctx.time.now - ton > .8) { ton = ctx.time.now; ctx.audio?.play?.('door', { pos: { x: W[k][0], y: F + 1, z: W[k][1] }, vol: .3 }); } if (t.auf !== z) { t.auf = z > t.auf ? Math.min(z, t.auf + dt * 1.7) : Math.max(z, t.auf - dt * 1.1); neu = true; } }); if (neu) stelle(); };
  return { object3d: g, colliders: K, update, maxDist: 5000, spots };
}

/** Halle (24 Sitzplätze, stimmt wirklich), Bäckerei, Buchladen, Reisezentrum hinter Glas */
function* innen(b, f, uhren, K, wand) {
  const y = F + .012, HO = SO - .06, HELL = '#e9e5da', g = .3; b.use('fliesen', '#b9b5ac').flaeche([[.2, .2], [L - .2, .2], [L - .2, T - .2], [.2, T - .2]], y);
  b.use('innen', '#dcd8cd').flaeche([[.2, .2], [L - .2, .2], [L - .2, T - .2], [.2, T - .2]], HO, true); b.use('innen', '#fffaf0'); for (const [s0, s1] of [[11.2, 19], [21, 27.4], [29, 41.6]]) for (const v of [2.4, 5.6, 10.3, 13.5]) b.box(s0, HO - .05, v - .09, s1, HO - .005, v + .09, 'Y');
  // Innenseiten der Ziegelwände
  b.use('innen', INNEN).box(37.6, y, g, L - g, HO, g + .06, 'yYz').box(37, y, T - g - .06, L - g, HO, T - g, 'yYZ').box(L - g - .06, y, g, L - g, HO, 2, 'yYX').box(L - g - .06, y, 14, L - g, HO, T - g, 'yYX').box(10, y, g, 10.25, HO, T - g, 'yYx');
  // schräge Stützen
  for (const [s, v, q] of [[31, 3.2, 1.3], [31, 12.7, 1.3], [40.6, 4.2, -1.2], [40.6, 11.8, -1.2]]) { b.use('innen', '#f3f2ec').stab([s, y, v], [s + q, HO, v], .14, .14, 14, false); K.push({ type: 'circle', x: R.w(s + q * .15, v)[0], z: R.w(s + q * .15, v)[1], r: .3, y0: 7, y1: SO }); }
  // Zwischenwände: Laden vorn/hinten am Gang v 7,2..8,9
  b.use('innen', '#d8cbb4').box(20, y, 7.05, 28, HO, 7.25, 'yY'); b.use('innen', '#cfd6cb').box(20, y, 8.85, 28, HO, 9.05, 'yY'); wand(20, 7, 28, 7.3); wand(20, 8.8, 28, 9.1); b.use('innen', HELL).box(27.8, y + 2.75, g, 28, HO, T - g, 'yY');
  // Bäckerei
  b.use('innen', '#8a5a34').box(26.7, y, 1.9, 27.5, y + .95, 6.9).box(26.6, y + .95, 1.8, 27.6, y + 1.02, 7); b.use('innen', '#e7d3ac').box(26.9, y + 1.02, 2.4, 27.45, y + 1.04, 6.3); b.use('glas').scheibe(0, 0, 0, 0, 0); b.kante(27.5, 6.4, 27.5, 2.4, () => { b.use('schild').bild(f.brot, 2, y + .2, .012, 3.9, .7).bild(f.brot, 2, y + 1.04, -.1, 3.9, .5); }); b.kante(20.35, 7, 20.35, .4, () => { b.use('innen', '#6f4a2c').box(0, y, -.3, 6.6, HO, 0, 'yYz'); b.use('schild').bild(f.brot, 1.9, y + 1.1, .02, 3.3, 1.7).bild(f.brot, 5, y + 1.1, .02, 2.6, 1.7).bild(f.w3, 6.2, y + 3, .02, .8, 1.1); });
  wand(26.6, 1.8, 27.6, 7, 7, F + 1.1); wand(20, .3, 20.4, 7.1); b.kante(28.02, 7, 28.02, .5, () => b.use('schild').bild(f.lbaecker, 3.2, y + 2.95, .02, 4.6, .83));
  // Buchladen
  b.kante(20.35, T - .4, 20.35, 9.1, () => { b.use('innen', '#5a5148').box(0, y, -.3, 6.4, y + 2.6, 0, 'yz'); b.use('schild').bild(f.buch, 1.7, y + .1, .02, 3, 2.3).bild(f.buch, 4.8, y + .1, .02, 3, 2.3); }); b.kante(20.6, 9.1, 27.6, 9.1, () => { b.use('innen', '#5a5148').box(0, y, 0, 6.8, y + 2.2, .3, 'yz'); b.use('schild').bild(f.buch, 1.75, y + .1, .32, 3.3, 2).bild(f.buch, 5.1, y + .1, .32, 3.3, 2); });
  for (const v of [11.4, 13.4]) { b.use('innen', '#8c7f6c').box(22.4, y, v - .4, 25.6, y + .8, v + .4, 'y'); for (let i = 0; i < 9; i++) b.use('innen', ['#a23b2f', '#2f5f86', '#d8b44a', '#4c7a53', '#e7e0cf'][i % 5]).kiste(22.7 + i * .33, y + .8, v + (i % 2 ? .16 : -.16), .24, .05 + (i * 7 % 4) * .05, .3, i * .4); wand(22.4, v - .4, 25.6, v + .4, 7, F + .8); } b.use('innen', '#3f5a4c').box(26.4, y, 13.6, 27.6, y + 1.05, 15.2, 'y'); wand(26.4, 13.6, 27.6, 15.2, 7, F + 1); wand(20, 9, 20.4, 15.6); wand(20.4, 9, 27.6, 9.45); b.kante(28.02, 15.4, 28.02, 9.1, () => b.use('schild').bild(f.lbuch, 3.15, y + 2.95, .02, 4.6, .83));
  // Reisezentrum hinter der Glaswand, Tür am Gang
  b.kante(20.1, .4, 20.1, 15.5, (_, w) => { b.use('lack', RAHMEN); for (const x of [6.75, 8.4]) b.box(x - .04, y, -.05, x + .04, HO, .05, 'yY'); b.box(6.75, y + 2.4, -.05, 8.4, y + 2.5, .05); void w; }); b.kante(20, 8.6, 20, 7.3, () => b.use('schild').bild(f.lreise, .65, y + 2.52, .06, 1.9, .34));
  for (const v of [3.6, 12]) { b.use('innen', '#b9b3a6').box(13.6, y, v - 1.6, 14.5, y + 1, v + 1.6, 'y'); b.use('innen', '#c8202c').box(14.5, y + .1, v - 1.6, 14.53, y + .9, v + 1.6, 'yYx'); b.use('innen', '#22262a').box(13.9, y + 1.05, v - .3, 13.95, y + 1.45, v + .3); wand(13.6, v - 1.6, 14.5, v + 1.6, 7, F + 1); } b.kante(10.27, T - .5, 10.27, .5, (_, w) => { b.use('schild').bild(f.w1, 3, y + 1, .02, 1.3, 1.9).bild(f.bild1, 7.4, y + 1.1, .02, 2.6, 1.8).bild(f.w2, 11.8, y + 1, .02, 1.3, 1.9); void w; });
  sitzbank(b, 17.4, y, 2, 0, 3, '#3f5f86'); yield; sitzbank(b, 17.4, y, 14, Math.PI, 3, '#3f5f86');
  // Halle: vier Bänke zu sechst = 24 Plätze
  for (const [s, v, w] of [[34.2, 5.2, 0], [38, 5.2, 0], [34.2, 11, Math.PI], [38, 11, Math.PI]]) { sitzbank(b, s, y, v, w, 6); wand(s - 1.7, v - .3, s + 1.7, v + .4, 7, F + .45, 'bench'); } yield;
  b.kante(28.03, 9.05, 28.03, 7.05, () => { tafelBox(b, f.abfahrt, 1, y + 2.9, .1, 2.4, 1.28, .12, '#0b153f', true); }); b.in(30.2, 0, 7.95, Math.PI / 2, () => { tafelBox(b, f.abfahrt, 0, y + 2.75, 0, 2.7, 1.42, .16, '#0b153f'); b.use('lack', '#666c70').stab([-1, y + 4.15, 0], [-1, HO, 0], .02, .02, 5, false).stab([1, y + 4.15, 0], [1, HO, 0], .02, .02, 5, false); });
  b.in(41.9, y + 3.05, 8, -Math.PI / 2, () => { b.use('lack', '#33383c').box(-.05, .3, -.05, .05, 1.2, .05).stab([0, 0, -.09], [0, 0, .09], .47, .47, 24); b.use('schild').bild(f.uhr, 0, -.44, .096, .88, .88); uhren.neu(b, 0, 0, .1, .44); });
  b.kante(37.7, .36, L - .36, .36, () => { b.use('schild'); b.use('lack', '#33383c').box(.5, y, .02, 1.35, y + 2, .6).box(1.7, y, .02, 2.55, y + 2, .6); b.use('schild').bild(f.automat, .925, y + .06, .61, .8, 1.88).bild(f.automat, 2.125, y + .06, .61, .8, 1.88); b.use('lack', '#2b6b73').box(3.1, y, .02, 3.9, y + 1.7, .5); b.use('schild').bild(f.w2, 3.5, y + .5, .51, .6, .87); }); wand(38, .3, 42, 1.1, 7, F + 2);
  b.kante(37.1, T - .37, L - .4, T - .37, () => { b.in(5.1, 0, 0, Math.PI, () => { b.use('lack', '#6d757a').box(.2, y, 0, 3.5, y + 2.05, .5); b.use('schild').bild(f.faecher, 1.85, y + .05, .51, 3.2, 1.95); }); }); wand(38.6, 14.9, 42.1, 15.6, 7, F + 2.05);
  b.in(37.2, 0, T - .5, Math.PI, () => { b.use('lack', '#23282e').box(-.45, y, 0, .45, y + 1.9, .7); b.use('schild').bild(f.snack, 0, y + .04, .71, .84, 1.82); }); wand(36.8, 14.6, 37.7, 15.6, 7, F + 1.9);
}

const P = (s, v, h, y = F) => { const [x, z] = R.w(s, v); return { x, z, y, heading: h }; }, ZUM_GLEIS = RY + Math.PI, ZUR_STADT = RY, NACH_SW = RY + Math.PI / 2;
/** Feste Punkte für Geschichte und Minispiele: {x, z, y, heading} */
const spots = {
  gleis1: P(35, 22.3, ZUR_STADT, 9.1), halle: P(35.4, 8, ZUR_STADT), hallentuer: P(35.3, 13.4, ZUR_STADT), eingang: P(35.3, -1.2, ZUM_GLEIS), stufen: P(35.3, -3.9, ZUM_GLEIS, 8.75), vorplatz: P(34, -13, ZUM_GLEIS, 8.45), aussicht: P(58, -26, ZUM_GLEIS - .55, 8.7), kiosk: P(28.6, 4.6, NACH_SW), dach: P(40, 8, NACH_SW, SO + .82), turm: P(9, 8, ZUR_STADT, 19.65),
};
const [mx, mz] = R.w(21, 8);
export default [{ id: 'hauptbahnhof', x: mx, z: mz, radius: 34, spots, build: bau }, bahnsteige, zelt].filter(Boolean);

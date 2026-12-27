// Luther-Melanchthon-Gymnasium („Hundertwasserschule"), Schillerstraße 22 a. DDR-Typenbau, 1997 bis 1999 nach Entwürfen von Friedensreich Hundertwasser umgebaut.
// Örtliches System: Mitte des H-Grundrisses, x entlang der Flügel nach Osten, z nach Süden (um 5,14° gedreht). Maße aus Kataster (LoD2) und Oberflächenmodell, Fensterlage nach Fotos der Süd-, Nord- und Ostseiten;
// Westseiten und Innenhöfe sind im gleichen Stil frei ergänzt. Dächer begehbar: Aufgang (F) an beiden Eingängen, oben verbinden Treppen alle Ebenen.
import * as THREE from 'three';
import { mat } from '../gfx/materials.js';
import { Bau, M, welle, bild, zufall, ton } from './lib-hundert.js';
import { Haus, lauschen, KUPPEL, WESTAUS, WENDEL } from './schule/haus.js';
import { innenleben } from './schule/raeume.js';
import { Y, EINGANG } from './schule/plan.js';
import { grabe } from './schule/grube.js';

const W = '#f3f0e7', B = '#4a5fb0', G = '#e8ae35', R = '#c43c34', K = '#8d3140', N = '#2d3277'; // Mosaikfarben: weiß, blau, gelb, rot, weinrot, nachtblau
const GRAU = '#b9bab7', HELL = '#d2d2cd', WEISS = '#ecebe5', ROT = '#b3402c', ROSA = '#cc8f88', ORANGE = '#c9762c', DUNKEL = '#7d2422';
const SCH = ['#7c3425', '#b4553a', '#8b3b29', '#c4694a', '#5f2a1f', '#a9482f', '#c9ae8d', '#93503a'], SG = '#a04a33';
const Y0 = 9.8, w = (s, y, b, h, o = {}) => ({ s, y, w: b, h, ...o });
const PI = Math.PI;

export default {
  id: 'hundertwasserschule', name: { de: 'Hundertwasserschule' }, x: 949.8, z: -1117.4, radius: 46,
  *build(ctx) {
    ctx.innen?.daecher([[953.75, -1084.5, 5.5, 4, 0, 11.6, 15.1], [947.5, -1150.5, 5, 4, 0, 11.4, 15.2]]); // Vordächer an den Eingängen
    const b = new Bau(ctx, { x: 949.76, z: -1117.43, rot: 5.14 * PI / 180, seed: 19 }), glut = mat('glow', { color: '#ffe7b8' }).clone(); glut.name = 'schullampen';
    b.def('metall', M.metall(), { far: false }); b.def('kariert', yield* karo()); yield; b.def('lampe', glut, { noShadow: true, far: false }); b.def('laub', M.laub());
    const fassade = lauschen(b); // ab hier merkt sich b.wand() jede Fassade samt Fenstern für die Innenschale und öffnet die Türen

    // ================= Südflügel, Südseite (z = 31.35) =================
    const S = (x0, x1, o) => b.wand({ a: [x0, 31.35], b: [x1, 31.35], y0: Y0, ...o });
    S(-28.42, -21.39, { col: HELL, innen: 34.63, top: welle([[0, 35.5], [1.6, 35.0], [3.4, 34.85], [5.4, 35.1], [7.03, 35.9]]), fenster: [
      w(1.75, 31.35, 2.3, 2.5, { k: 'arch', loggia: '#8f8b84', tief: 1.5 }), w(4.95, 31.55, 2.9, 2.2, { k: 'seg', loggia: '#8f8b84', tief: 1.5 }),
      w(1.4, 28.2, 1, 1.5), w(3.3, 28.1, 1.05, 1.7, { k: 'arch', band: W }), w(5.4, 28.2, 1.2, 1.6, { k: 'arch' }), w(2.5, 25, 2.7, 1.6), w(5.5, 24.9, 1.1, 1.7, { k: 'arch', band: K }),
      w(1.3, 21.8, .9, 1.3, { band: G }), w(3.3, 21.7, 1.3, 1.5), w(5.4, 21.6, 1.4, 1.6), w(1.4, 18.5, 1.1, 1.5, { k: 'rr' }), w(4.4, 18.4, 2.4, 1.5, { k: 'seg', band: [W, B], bw: [.12, .3] }),
      w(1.5, 15.4, 1.25, 1.25, { k: 'round', band: W }), w(4.7, 15.2, 2.1, 1.7, { k: 'arch', band: B }), w(2, 12.3, 2, 1.45, { k: 'half', band: R }), w(5.2, 12.2, 1.9, 1.6, { k: 'seg' })] }); yield;
    // Terrasse im Südwesten
    S(-17.87, -11.1, { col: GRAU, innen: 25, top: welle([[0, 25.5], [2.4, 25.25], [4.8, 25.3], [6.77, 25.9]]), fenster: [w(3.4, 22, 2, 1.6, { k: 'seg', band: B }), w(1.2, 18.7, .8, 1.3, { band: G }), w(2.75, 18.7, 1.15, 1.4), w(4.4, 18.7, 1.15, 1.4), w(5.95, 18.5, .9, 1.7, { k: 'arch', band: W }), w(1.4, 15.4, 1.3, 1.5), w(3.9, 15.3, 2.3, 1.6, { k: 'rr', band: W }), w(6, 15.4, .8, 1.3), w(1.5, 12.2, 1.2, 1.5), w(4.2, 12.2, 1.9, 1.6, { k: 'arch', band: W })] });
    b.wand({ a: [-17.85, 26.6], b: [-11.1, 26.6], y0: 24.9, innen: 28.09, col: GRAU, top: welle([[0, 29.3], [2.5, 28.7], [6.75, 28.9]]), fenster: [w(1.7, 25.3, 1.1, 2.2, { k: 'arch', band: W, voll: '#6b4a2e', vk: 'holz' }), w(4.6, 25.9, 2, 1.5, { k: 'seg', band: B })] });
    b.wand({ a: [-11.1, 26.6], b: [-11.1, 31.35], y0: 24.9, innen: 28.09, col: GRAU, top: welle([[0, 28.9], [2.4, 29.2], [4.75, 30.4]]), fenster: [w(2.4, 26, 1.1, 1.1, { k: 'round', band: R })] }); yield;
    // Mitte links vom Eingang
    S(-11.1, -.5, { col: GRAU, innen: 28.09, top: welle([[0, 30.4], [1.7, 29.95], [4.2, 29.05], [6.8, 28.75], [9, 29.2], [10.6, 30.3]]), fenster: [
      w(1.5, 25.9, 1.4, 1.5, { k: 'round', band: R }), w(5.1, 25.4, 3.1, 1.6, { k: 'seg', band: W }), w(8.5, 25.5, 1.4, 1.15),
      w(1, 22.2, 1.3, 1.6), w(3.75, 22.1, 2.7, 1.7, { k: 'rr', band: W, bw: .3 }), w(6.2, 22.35, 1, 1.35, { band: W, bw: .3 }), w(8.7, 22.3, 1.25, 1.15, { band: [W, B], bw: [.1, .3] }),
      w(1.9, 18.9, 1.8, 1.6, { k: 'arch', band: W }), w(4.6, 18.9, 1.9, 1.5, { k: 'arch' }), w(8.5, 18.9, 1.35, 1.15, { band: G }),
      w(2.4, 15.3, 3.6, 1.75), w(5.9, 15.4, 1.6, 1.7, { blende: DUNKEL, bh: .45 }), w(8.7, 15.4, 1.3, 1.6, { k: 'arch', band: [W, R], bw: [.1, .32] }),
      w(1.1, 12.3, 1.7, 1.5), w(3.6, 12.2, 1.6, 1.6, { band: G }), w(6.1, 12.2, 1.5, 1.6, { band: W }), w(8.8, 12.6, 1.05, 1.1, { k: 'round', band: R })] });
    // Mitte rechts, geht schräg in die alte Plattenfassade über
    const dia = (y) => { const q = [[9, 10.5], [13, 11.2], [16, 12.4], [20, 14], [23, 15.3], [26.4, 16.9]]; for (let i = 1; i < q.length; i++) if (y <= q[i][0]) { const [a, c] = q[i - 1], [d, e] = q[i], t = (y - a) / (d - a); return c + (e - c) * (t * t * (3 - 2 * t) * .3 + t * .7); } return 16.9; };
    const band = (k) => ({ pfad: [[dia(12.35 + 3.25 * k) + .4, 12.35 + 3.25 * k], [16.7, 12.35 + 3.25 * k], [16.7, 14.2 + 3.25 * k], [dia(14.2 + 3.25 * k) + .4, 14.2 + 3.25 * k]], m: [Math.max(2, 5 - k), 2], leibung: WEISS });
    const me = S(2.48, 19.43, { col: GRAU, innen: 28.09, top: welle([[0, 30.3], [1.8, 29.25], [5, 28.6], [9, 28.55], [12.5, 28.95], [15, 29.75], [16.1, 29.95], [16.95, 31]]), fenster: [
      w(1.7, 25.6, .9, 1, { band: [W, B], bw: [.1, .28] }), w(5.4, 25.3, 3.2, 1.6, { k: 'seg', band: R, bw: .36, blende: ORANGE, bh: .7 }), w(9, 25.6, 1.3, 1.35, { blende: ORANGE, bh: .75 }), w(13, 25.5, 4, 1.35, { band: [W, B], bw: [.14, .3] }),
      w(1.8, 22.2, .85, 1.25, { band: W }), w(4.7, 22.4, 1.2, 1.2), w(6, 22.25, 1.3, .95), w(8.3, 21.8, 1.3, 1.5, { k: 'arch', band: W, blende: ORANGE, bh: .5 }), w(11, 21.9, .75, 1.3, { band: [W, R], bw: [.1, .28] }), w(12.7, 21.9, .8, 1.3),
      w(1.8, 18.9, .75, 1.15, { band: [W, R], bw: [.1, .2] }), w(5.8, 18.7, 3, 1.45, { k: 'rr', band: W }), w(10.1, 18.3, 1.15, 1.75, { k: 'arch', band: [W, G], bw: [.12, .32] }),
      w(1.9, 15.7, 1.15, 1.15, { k: 'round', band: [W, B], bw: [.08, .26] }), w(3.7, 15.6, 1.1, 1.25, { k: 'round', band: W }), w(6.2, 15.4, 2.2, 1.6), w(8.6, 15.4, 1, 1.4, { band: [W, G], bw: [.1, .3] }),
      w(2.1, 12.4, .6, 1.3, { band: W }), w(5.9, 12.1, 2.6, 1.9, { k: 'arch', band: [W, B], bw: [.1, .32] }), band(0), band(1), band(2), { ...band(3), m: [2, 2] }] }); yield;
    { const li = []; for (let y = 9; y <= 26.4; y += .6) li.push([dia(y), y]); li.push([16.95, 26.4], [16.95, 9]); b.poly('putz', li, me.loch.slice(-4), (s, y) => me.P(s, y, .02), me.N, WEISS);
      for (let k = 0; k < 3; k++) { const y0 = 14.28 + 3.25 * k, y1 = 15.52 + 3.25 * k; b.poly('putz', [[dia(y0), y0], [16.95, y0], [16.95, y1], [dia(y1), y1]], null, (s, y) => me.P(s, y, .035), me.N, ROT); } }
    // Ostende: Terrasse über der alten Plattenfassade
    const alt = (W2, s0, s1, c) => { for (let k = 0; k < 3; k++) b.quad('putz', W2.P(s0, 14.28 + 3.25 * k, .03), W2.P(s1, 14.28 + 3.25 * k, .03), W2.P(s1, 15.52 + 3.25 * k, .03), W2.P(s0, 15.52 + 3.25 * k, .03), c); };
    const lang = (s0, s1, o = {}) => [0, 1, 2, 3].map((k) => w((s0 + s1) / 2, 12.35 + 3.25 * k, s1 - s0, 1.85, { m: [6, 2], tief: .2, ...o }));
    alt(S(22.73, 30.12, { col: WEISS, innen: 24.9, top: 25.3, fenster: lang(.65, 6.75) }), .6, 6.8, ROT);

    // Ziegeltürme und Pfeiler (Scherben)
    turm(b, -21.39, -17.87, 31.35, 28.13, 36.3, { S: Y0, W: 34.6, N: 34.6, O: 24.9 }, [w(1.76, 32.3, .8, 1.5, { k: 'arch', band: G, bw: .2 }), w(1.76, 28.7, .75, 1.4, { k: 'arch', band: G, bw: .2 }), w(1.2, 25.2, .5, .8, { rahmen: ROSA, m: [3, 3] }), w(2.3, 25, .5, .8, { rahmen: ROSA, m: [3, 3] }), w(1.2, 21.8, .55, .8, { rahmen: ROSA, m: [3, 3] }), w(2.3, 21.6, .55, .8, { rahmen: ROSA, m: [3, 3] }), w(1.7, 18.2, .9, .9, { rahmen: ROSA, m: [4, 4] }), w(1.76, 14.6, .8, 1.5, { k: 'arch' })], 90); yield;
    const pf = b.wand({ a: [-.5, 31.35], b: [2.48, 31.35], y0: Y0, top: 30.75, vor: .16, k: 'scherben', col: SG, kappe: null, fenster: [w(1.5, 28.4, 1.15, 1.1, { kl: 'scherben', leibung: SG }), ...[[25.1, .55], [21.7, .6], [18.2, .85]].flatMap(([y, q]) => [w(.85, y, q, q + .1, { rahmen: ROSA, m: [3, 3], kl: 'scherben', leibung: SG }), w(2.15, y - .1, q, q + .1, { rahmen: ROSA, m: [3, 3], kl: 'scherben', leibung: SG })]), w(1.5, 12.95, 1.9, 2.5, { k: 'seg', tief: .5, m: [4, 3] })] });
    b.streu(pf, 15.6, 30.6, 95, SCH, pf.loch); yield;
    treppenturm(b, 19.43, 22.73, 31.35, 28, 1, 30.6, 24.9, 28.09); yield;
    // Kuppelturm Süd: achteckiger Ziegelsockel, blaue Zwiebel mit Goldrippen
    const OK = [[3.98, 29.83], [3.96, 27.35], [2.19, 25.62], [-.28, 25.64], [-2.01, 27.4], [-2, 29.88], [-.5, 31.34]]; [[2.48, 31.35], ...OK].slice(0, -1).forEach((p, i, l) => { const q = i < l.length - 1 ? l[i + 1] : OK.at(-1), o = b.wand({ a: p, b: q, y0: 28, top: 30.75, k: 'scherben', col: SG, kappe: null, fenster: i % 2 ? [w(1.25, 29, .7, 1, { k: 'arch' })] : [] }); b.streu(o, 28.2, 30.6, 9, SCH, o.loch); });
    b.dreh('metall', .99, 28.49, [[3.15, 30.7], [3.45, 30.82], [3.45, 30.95], [2.5, 31.35], [0, 31.4]], 8, '#33373b', { a0: PI / 8, a1: PI / 8 + 2 * PI, hart: true });
    zwiebel(b, .99, 28.49, [[2.3, 31.25], [2.78, 31.75], [3.02, 32.45], [2.95, 33.15], [2.6, 33.85], [1.95, 34.45], [1.1, 34.9], [.45, 35.12], [.2, 35.2]], 12); b.zyl('keramik', .99, 28.49, 35.15, 35.4, .16, '#2b2523', 8); b.kugel('keramik', .99, 35.68, 28.49, .33, '#2b2523', 12); yield;

    // ================= Südflügel, Stirnseiten und Hofseite =================
    b.wand({ a: [30.12, 31.35], b: [30.06, 23.53], y0: Y0, innen: 24.9, col: WEISS, top: 25.3, fenster: [w(2.9, 21.9, .75, 1.7, { band: [W, B], bw: [.1, .26] }), w(4.4, 18.2, .7, 1.6, { band: G, bw: .2 }), w(1.6, 15.3, .9, 1.3, { k: 'round', band: W, bw: .2 }), w(5.9, 15.2, .8, 1.6, { k: 'arch', band: R, bw: .24 })] });
    strebe(b, 30.7, 24.6, 11.4, 21.4, 1.5, .55); yield;
    b.wand({ a: [-28.42, 23.55], b: [-28.42, 31.35], y0: Y0, innen: 34.63, col: HELL, top: welle([[0, 35.2], [2, 35.0], [4.2, 34.85], [6.3, 35.0], [7.8, 35.5]]), fenster: [w(2.6, 31.2, 4.4, 2.6, { k: 'seg', loggia: '#8f8b84', tief: 1.6 }), w(6.4, 31.4, 1.5, 2.2, { k: 'arch', loggia: '#8f8b84', tief: 1.6 }), w(1.4, 28.4, 1.1, 1.1, { k: 'round', band: K, bw: .26 }), w(3.9, 28.1, 1.3, 1.4), w(6.2, 28.1, 1.1, 1.4, { k: 'arch', band: W }), w(1.5, 25, 1.3, 1.3), w(3.9, 25, 1.15, 1.3, { k: 'arch', band: W, bw: .26 }), w(6.2, 25.1, 1, 1.1), w(2, 21.7, 1.4, 1.5, { band: W, bw: .28 }), w(4.4, 22, .7, .7), w(6.1, 21.9, 2.3, .9, { k: 'seg', band: G, bw: .26, blende: ORANGE, bh: .9 }), w(2.4, 18.4, 2, 1.6, { k: 'rr', band: B }), w(6, 18.5, 1.3, 1.5, { band: W }), w(2, 15.2, 1.6, 1.7, { k: 'arch', band: R }), w(5.4, 15.3, 2.8, 1.5), w(3.4, 12.2, 2.4, 1.6, { k: 'half', band: [W, G], bw: [.1, .3] })] });
    b.saeule(-28.7, 23.4, 30.9, [[.34, .5, '#1f3f8c'], [.42, .7, '#d8452f', 1], [.3, .55, '#e98a2b'], [.4, .5, '#2f9bb5', 1], [.3, .7, '#d8452f'], [.36, .35, 'gold', 1]]); yield; b.saeule(-28.75, 28.7, 30.9, [[.3, .6, '#e98a2b'], [.38, .7, '#1f3f8c', 1], [.28, .6, '#e2e0d6'], [.36, .5, '#c43c34', 1], [.28, .55, '#1f8b7a']]); b.saeule(-26.35, 31.65, 31.2, [[.26, .7, '#c43c34'], [.36, .6, '#1f3f8c', 1], [.26, .8, '#e98a2b'], [.3, .3, 'gold', 1]]);
    // Hofseite (Norden)
    const SN = (x0, x1, o) => b.wand({ a: [x0, 23.54], b: [x1, 23.54], y0: Y0, col: HELL, ...o });
    SN(30.06, 22.78, { innen: 24.9, top: welle([[0, 25.3], [3.4, 25.7], [7.28, 25.3]]), fenster: reihe(b.r, 7.2, [15.3, 18.5, 21.8], 3) }); yield;
    SN(22.78, -17.8, { innen: 28.09, top: welle([[0, 29.6], [3, 28.7], [8, 29.3, 0], [12, 28.6], [16.5, 28.7], [19, 29.3], [24, 28.9], [28, 29.2], [33, 28.6], [37, 29], [40.58, 30]]), fenster: reihe(b.r, 40.4, [15.3, 18.5, 21.8, 25.3], 14, [19.6, 27.2]) }); yield;
    SN(-17.8, -28.4, { innen: 34.63, top: welle([[0, 35.6], [3, 34.9], [6.5, 35.0], [10.6, 35.4]]), fenster: [w(8.4, 31.2, 3.2, 2.5, { k: 'seg', loggia: '#8f8b84', tief: 1.5 }), ...reihe(b.r, 6.6, [31.5], 3), ...reihe(b.r, 10.4, [15.3, 18.5, 21.8, 25.1, 28.3], 4)] }); yield;
    for (const [x, z, y0, y1, dx] of [[-17.8, 28.13, 28, 35.7, 1]]) b.wand({ a: [x, z], b: [x, 23.54], y0, top: y1, innen: 34.63, col: HELL, fenster: [w(1.3, 28.15, 1.1, 2.2, { k: 'arch', band: W, voll: '#6b4a2e' }), w(3.2, 31.4, 1.2, 1.6, { k: 'arch', band: B })] });
    b.wand({ a: [22.76, 28], b: [22.76, 23.54], y0: 24.8, top: 29.3, innen: 28.09, col: HELL, fenster: [w(3.1, 25.2, 1.1, 1.8, { k: 'arch', band: G })] });

    // ================= Nordflügel, Nordseite (z = -31.49), von Osten nach Westen =================
    const O = (x0, x1, o) => b.wand({ a: [x0, -31.49], b: [x1, -31.49], y0: Y0, ...o });
    O(27.88, 19.51, { col: WEISS, innen: 31.29, top: welle([[0, 31.9], [2.2, 31.6], [5, 31.5], [8.37, 32.3]]), fenster: [w(1.6, 28.5, 1.2, 1.4, { k: 'arch', band: G }), w(4.5, 28.4, 1.6, 1.5, { band: W }), w(7, 28.6, .9, 1.1), w(1.9, 25.2, 2, 1.5, { band: K }), w(4.8, 25.1, 1.2, 1.7, { k: 'arch' }), w(6.9, 25.2, 1.3, 1.3, { k: 'round', band: B }), w(1.4, 21.9, 1, 1.5), w(4.3, 21.9, 3, 1.4, { k: 'seg', band: W }), w(7.2, 22.1, 1, 1, { band: R, bw: .24 }), w(2.4, 18.6, 2.4, 1.5, { k: 'rr', band: B }), w(6, 18.6, 1.7, 1.6), w(1.6, 15.4, 1.2, 1.5, { band: G }), w(4.8, 15.3, 2.8, 1.6), w(7.3, 15.5, .9, 1.4, { k: 'arch', band: W }), w(2.2, 12.3, 1.9, 1.6, { k: 'arch', band: R }), w(5.6, 12.4, 1.6, 1.4)] }); yield;
    const T = 6.32, no = [w(1.2, 22, 1.1, 1.9, { k: 'arch' }), w(3.1, 22, 2, 1.7, { k: 'seg', m: [3, 2] }), w(5.4, 22, 1.15, 1.9, { k: 'arch' }), w(1.4, 18.6, 1.6, 1.9, { k: 'arch', band: W }), w(3.4, 18.7, 1.2, 1.8, { k: 'arch' }), w(5.4, 18.75, 1.4, 1.9, { k: 'arch', band: G }), w(1.8, 15.5, 2, 1.7), w(4.7, 15.5, 1.6, 1.9, { k: 'rr' }), w(1.7, 12.25, 1.8, 1.7, { k: 'arch', band: B }), w(4.5, 12.3, 2.3, 1.7)];
    const fd = [w(2.25, 25.3, 1.1, 1.75, { k: 'arch' }), w(3.75, 25.3, 1.1, 1.75, { k: 'arch' }), w(5.2, 25.3, 1.15, 1.75, { k: 'arch' }), w(6.7, 25.3, 1.15, 1.75, { k: 'arch', band: K, bw: .36 }), w(8.35, 25.5, 1.2, 1.35),
      w(2.2, 21.95, 1.75, 1.85, { k: 'rr' }), w(3.95, 21.95, 1.05, 1.8, { k: 'arch' }), w(5.85, 21.95, 2.2, 1.95, { k: 'rr', m: [4, 2] }), w(8.2, 22.1, 1.75, 1.85, { k: 'seg' }), w(2.3, 18.75, 2.6, 1.95, { k: 'rr', m: [3, 2] }), w(5.4, 18.75, 2.7, 1.95, { k: 'rr', m: [4, 2] }), w(8.3, 18.9, 1.35, 1.6, { k: 'rr', band: R, bw: .36, leer: 1, tief: .7, baum: 1 }),
      w(2.9, 15.45, 4.3, 1.95, { m: [6, 2] }), w(5.95, 15.45, 1, 1.95, { k: 'rr' }), w(8.1, 15.6, 1.2, 1.7, { k: 'arch' }), w(.9, 12.2, 1.25, 1.75, { band: [R, N], bw: [.14, .26], wackel: .02 }), w(3.1, 12.2, 1.35, 1.75), w(5.3, 12.2, 1.4, 1.75), w(8.05, 12.9, .95, .95, { k: 'round' })];
    const wc = O(19.51, 13.19, { col: HELL, innen: 24.98, top: welle([[0, 25.6], [2.6, 25.3], [6.32, 26.2]]), fenster: no });
    const wd = O(13.19, 4.03, { col: GRAU, innen: 28.09, top: welle([[0, 29.1], [1, 28.75], [3.2, 28.9], [5.6, 29.5], [7.4, 30.5], [8.7, 31.6], [9.16, 31.7]]), fenster: fd }); yield;
    { // schwarz-weißes Mosaik
      const sh = fd.map((f) => f.p.map(([s, y]) => [s + T, y])), li = [[6.7, 24.7], [7.6, 25.1], [9, 25.05], [11, 25.12], [13.2, 25.02], [15.48, 25.14], [15.48, 23], [15.48, 21.4], [14.4, 21.25], [13.4, 21.35], [13.55, 20], [13.5, 18.4], [13.7, 17], [13.5, 15.6], [13.62, 14.7], [15.1, 14.2], [16.1, 13.2], [16.25, 11.6], [13.9, 11.6], [10.9, 11.6], [10.78, 14.1], [10.2, 14.62], [8.6, 14.5], [6, 14.66], [3.9, 14.55], [3.5, 14.9], [3.55, 16.2], [3.62, 18.05], [5.2, 18.2], [6.35, 18.4], [6.5, 20.2], [6.45, 22]].reverse(), h = [...no.map((f) => f.p), ...sh].filter((p) => { const m = [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length]; return drin(li, m[0], m[1]) && p.every((q) => drin(li, q[0], q[1])); }); yield;
      b.poly('kariert', glatt(li), h, (s, y) => wc.P(s, y, .03), wc.N, '#ffffff', (s, y) => [(s - 3) / 14, (y - 11.5) / 14]); } yield;
    // Mitte unter der Sternwarte
    O(4.03, 2.6, { col: GRAU, innen: 30.33, top: 31.75, fenster: [] }); O(-.9, -2.2, { col: GRAU, innen: 30.33, top: welle([[0, 31.9], [1.3, 31.3]]), fenster: [] });
    const pn = b.wand({ a: [2.6, -31.49], b: [-.9, -31.49], y0: Y0, vor: .18, top: [[0, 31.9], [1.8, 32.05], [3.5, 31.85]], k: 'scherben', col: SG, kappe: null, fenster: [w(1, 28.7, .8, 1.3, { k: 'arch' }), w(2.5, 28.8, .8, 1.3, { k: 'arch' }), ...[[24.9, .7], [21.4, .75], [18, 1.1]].flatMap(([y, q]) => [w(1.1, y, q, q, { rahmen: ROSA, m: [3, 3] }), w(2.45, y - .1, q * .8, q, { rahmen: ROSA, m: [3, 3] })]), w(1.75, 12.5, 2.3, 2.7, { k: 'seg', tief: .5, m: [4, 3], band: DUNKEL, bw: .16 })] }); yield; b.streu(pn, 15.8, 31.7, 110, SCH, pn.loch);
    const fw = [w(1.3, 25.7, 1, 1, { band: W, bw: .3 }), w(3.3, 25.2, 1.9, 1.8, { k: 'seg', m: [3, 2] }), w(5.6, 25.2, 1.8, 1.8, { k: 'seg', band: [W, B], bw: [.1, .3] }), w(7.8, 25.2, 2, 1.85, { k: 'seg', m: [4, 2] }), w(10, 25.4, 1.2, 1.7, { k: 'arch' }), w(11.5, 25.4, 1.2, 1.75, { k: 'arch' }), w(13.1, 25.5, 1.05, 1.8, { k: 'arch', band: W, bw: .28 }), w(14.6, 25.6, 1.05, 1.9, { k: 'arch', band: W, bw: .28 }),
      w(1.3, 21.9, 1.8, 1.9, { k: 'rr' }), w(3.3, 22, 1.25, 1.8, { k: 'arch', band: W }), w(5.8, 22, 3, 1.9, { k: 'rr', m: [5, 2] }), w(8.4, 22.1, 1.3, 1.8, { k: 'arch' }), w(11.1, 22.1, 1.9, 1.7, { k: 'seg', band: G, bw: .38 }), w(13.7, 22.2, 1.5, 1.7, { k: 'arch' }),
      w(1.35, 18.8, 1.7, 1.75, { k: 'rr', band: B, bw: .32, leer: 1, tief: .7, baum: 1 }), w(4.3, 18.75, 3.1, 1.9, { k: 'seg', band: R, bw: .32, m: [4, 2] }), w(7.95, 18.75, 3, 1.95, { k: 'seg', band: R, bw: .32, m: [4, 2] }), w(1.5, 15.5, 1.75, 1.75, { k: 'round', band: W, bw: .38 }), w(4.1, 15.4, 2.6, 2.1, { m: [3, 2] }), w(6.7, 15.4, 1.5, 2.1), w(8.7, 15.4, 1.6, 2.1, { k: 'rr' }), w(2, 12.4, .65, 1.5, { band: W, bw: .22 }), w(3.8, 12.2, 1.3, 1.4), w(7.3, 12.1, 3.2, 2, { k: 'half', band: G, bw: .36 })];
    const dn = (y) => Math.max(9.7, Math.min(15.5, 15.5 - (25.8 - y) * .45 + Math.sin(y * .7) * .25)), bn = (k) => { const y0 = 12.3 + 3.25 * k, y1 = y0 + 1.85, e = 15.4; return { pfad: [[dn(y0) + .35, y0], [e, y0], [e, y1], [Math.min(e - .3, dn(y1) + .35), y1]], m: [Math.max(2, 5 - k), 2], rahmen: '#eceae4', leibung: WEISS }; };
    const ob = [bn(0), bn(1), bn(2)], wf = O(-2.2, -17.83, { col: GRAU, innen: 28.09, top: welle([[0, 31.3], [1.4, 30.2], [3.4, 29.2], [6, 28.8], [10, 28.9], [13.6, 29.4], [15.63, 30.2]]), fenster: [...fw.filter((f) => !(f.s > 12.5 && f.y < 20)), ...ob] }); yield;
    { const li = []; for (let y = 9; y <= 21; y += .6) li.push([dn(y), y]); li.push([15.63, 21.4], [15.63, 9]); b.poly('putz', li, wf.loch.slice(-3), (s, y) => wf.P(s, y, .02), wf.N, WEISS); for (let k = 0; k < 3; k++) { const y0 = 14.23 + 3.25 * k, y1 = k === 2 ? 21.2 : 15.47 + 3.25 * k; if (dn(y1) < 15.3) b.poly('putz', [[dn(y0), y0], [15.63, y0], [15.63, y1], [dn(y1), y1]], null, (s, y) => wf.P(s, y, .035), wf.N, DUNKEL); } }
    alt(O(-21.25, -28.41, { col: WEISS, innen: 24.98, top: 25.35, fenster: lang(.55, 6.5, { rahmen: '#eceae4' }) }), .5, 6.6, DUNKEL);
    treppenturm(b, -21.25, -17.83, -31.49, -25.7, -1, 30.44, 24.98, 28.09); yield; // bis z -25,7: Dahinter kommt die Treppe wirklich heraus
    b.wand({ a: [-21.23, -25.7], b: [-21.23, -23.69], y0: 24.9, innen: 28.09, col: WEISS, top: [[0, 28.95], [1, 29.2], [2.01, 29.5]], fenster: [] });
    // Terrasse Nord: Rückwand und Seiten
    b.wand({ a: [19.51, -26.5], b: [13.17, -26.5], y0: 24.9, innen: 28.09, col: HELL, top: welle([[0, 29.4], [3, 28.7], [6.34, 29.1]]), fenster: [w(1.6, 25.2, 1.1, 2.2, { k: 'arch', band: B, voll: '#6b4a2e' }), w(4.4, 25.8, 1.8, 1.5, { k: 'seg', band: W })] });
    b.wand({ a: [13.17, -26.5], b: [13.17, -31.49], y0: 24.9, innen: 28.09, col: HELL, top: welle([[0, 29.1], [2.6, 28.7], [4.99, 29.1]]), fenster: [w(2.4, 25.9, 1, 1, { k: 'round', band: G })] });
    b.wand({ a: [19.5, -31.49], b: [19.5, -23.7], y0: 24.9, innen: 31.29, col: WEISS, top: welle([[0, 32.3], [3, 31.6], [7.79, 32]]), fenster: [w(1.7, 26.2, 1.1, 1.5, { k: 'arch', band: R }), w(1.9, 29, .9, .9, { k: 'round', band: B, bw: .22 }), w(4.4, 29, 1.2, 1.3), w(6.4, 28.2, 1.0, 2.1, { k: 'arch', band: W, voll: '#6b4a2e' })] });
    // Turm Nordost: Schrägen, Ostseite, Ziegelkranz, blaue Tulpe
    b.wand({ a: [30.15, -29.18], b: [27.88, -31.49], y0: Y0, col: WEISS, top: [[0, 31.6], [3.24, 31.9]], innen: 31.29, fenster: [14.6, 18.2, 21.8, 25.2, 28.5].map((y, i) => w(1.6, y, .85, 1.5, { k: ['arch', 'rect', 'arch', 'round', 'rect'][i], band: [W, B, G, R, W][i], bw: .24 })) }); yield;
    b.wand({ a: [30.13, -25.98], b: [30.15, -29.18], y0: Y0, col: WEISS, top: 31.6, innen: 31.29, fenster: [12.7, 15.6, 18.8, 22, 25.3, 28.5].map((y, i) => w(1.6, y, [.7, 1.4, .8, 1.5, .8, 1.3][i], 1.4, { k: ['rect', 'seg', 'arch', 'rect', 'rect', 'arch'][i], band: [G, null, B, W, null, K][i], bw: .24 })) });
    b.wand({ a: [27.81, -23.7], b: [30.13, -25.98], y0: Y0, col: WEISS, top: [[0, 31.9], [3.25, 31.6]], innen: 31.29, fenster: [15.2, 18.6, 22.2, 25.4, 28.4].map((y, i) => w(1.6, y, .8, [1.5, 1.2, 1.5, 1, 1.4][i], { band: [G, null, null, W, null][i], bw: .24, k: ['rect', 'rect', 'arch', 'rect', 'rect'][i] })) });
    const okt = []; for (let i = 0; i < 8; i++) { const a = PI / 8 + i * PI / 4; okt.push([26.24 + Math.cos(a) * 3.95, -27.61 + Math.sin(a) * 3.95]); }
    okt.forEach((p, i) => { const q = okt[(i + 7) % 8], o = b.wand({ a: p, b: q, y0: 31.2, top: 32.6, k: 'scherben', col: SG, kappe: null, fenster: i % 2 ? [] : [w(1.5, 31.5, 1, .85, { rahmen: '#3a2a22' })] }); b.streu(o, 31.3, 32.5, 10, SCH, o.loch); });
    b.dreh('metall', 26.24, -27.61, [[3.95, 32.55], [4.25, 32.62], [4.25, 32.75], [2.2, 33.3], [0, 33.35]], 8, '#33373b', { a0: PI / 8, a1: PI / 8 + 2 * PI, hart: true });
    zwiebel(b, 26.24, -27.61, [[1.75, 33.1], [2.15, 33.7], [2.5, 34.6], [2.55, 35.4], [2.3, 36.3], [1.95, 37.1], [1.86, 37.7], [2.05, 38.3]], 10); b.boden('metall', kreis(26.24, -27.61, 1.95, 20), 38.05, '#6d5a35'); for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * 2 * PI; b.kugel('gold', 26.24 + Math.cos(a) * 2.05, 38.55, -27.61 + Math.sin(a) * 2.05, .3, '#fff', 10); } yield;
    b.kugel('kachel', 26.24, 35.6, -27.61, 1.75, '#5b9dc9', 12, 1.35);
    // Sternwarte
    b.dreh('putz', .85, -27.44, [[2.2, 30.3], [2.2, 31.1], [2.28, 31.12], [2.28, 31.2]], 24, '#e9e9e6'); b.dreh('keramik', .85, -27.44, [[2.16, 31.2], [2.1, 31.75], [1.85, 32.25], [1.4, 32.62], [.8, 32.84], [0, 32.92]], 24, (j, i) => i === 5 || i === 6 ? '#4a4f55' : '#f4f5f4');

    // ================= Nordflügel, Südseite (z = -23.69) und Stirnseiten =================
    const NS = (x0, x1, o) => b.wand({ a: [x0, -23.69], b: [x1, -23.69], y0: Y0, col: WEISS, ...o });
    NS(-28.42, -21.2, { innen: 24.98, top: welle([[0, 25.4], [3.6, 25.8], [7.22, 25.4]]), fenster: reihe(b.r, 7.1, [15.3, 18.5, 21.8], 3) });
    NS(-21.2, -2.34, { innen: 28.09, top: welle([[0, 29.6], [3, 28.7], [7, 28.6], [10.5, 29.2], [14.5, 28.6], [18.86, 30.6]]), fenster: reihe(b.r, 18.7, [15.3, 18.5, 21.8, 25.3], 7, [17.4, 19]) }); yield;
    NS(-2.34, 3.99, { innen: 30.33, top: welle([[0, 31.3], [3.1, 30.9], [6.33, 31.4]]), fenster: [w(1.6, 25.4, 1.1, 2.1, { k: 'arch', band: B }), w(3.9, 26.3, 1.4, 1.4, { k: 'round', band: G }), w(5.6, 21.8, .9, 1.5, { k: 'arch', band: W }), w(5.6, 18.6, .8, 1.4), w(5.6, 15.4, .8, 1.4, { band: R, bw: .2 }), w(3.1, 28.7, 2.6, 1.3, { k: 'seg', band: W })] });
    const wz = NS(3.99, 19.42, { innen: 28.09, top: welle([[0, 30.9], [1.6, 29.5], [4.5, 28.7], [7.5, 28.9], [9.4, 29.5], [11.8, 29.2], [13.6, 29.35], [15.43, 29.3]]), fenster: [w(1.6, 25.3, 1.7, 1.6), w(4.1, 25.3, 2.4, 1.6), w(7.4, 25.3, 2.5, 1.6), w(9.65, 25.35, .9, 1.5, { band: W, bw: .26 }), w(1.6, 22, 1.3, 1.6, { band: G }), w(3.9, 22, 1.2, 1.7, { k: 'arch', band: K }), w(6.8, 22.1, 2.6, 1.4), w(1.5, 18.6, 1.3, 1.6, { k: 'arch', band: W }), w(4.3, 18.6, 2.9, 1.5, { k: 'rr', band: R }), w(8, 18.6, 1.6, 1.6), w(10.6, 18.7, 2.4, 1.4), w(13.6, 18.7, 1.9, 1.5), w(1.8, 15.3, 1.5, 1.6), w(4.6, 15.3, 2, 1.7, { k: 'arch', band: B }), w(7.8, 15.3, 1.9, 1.6, { band: G, blende: ORANGE, bh: .5 }), w(11, 15.3, 1.9, 1.6), w(13.8, 15.3, 1.4, 1.7, { k: 'arch', band: W }),
      w(12, 25.35, 1.6, 1.55), w(13.45, 25.5, .7, 1.4), w(12.1, 22, 2, .95), w(14.1, 21.6, 1.1, 1.8, { k: 'arch', blende: ORANGE, bh: .8 }), ...[1.2, 3, 4.8, 6.6, 8.4, 10.2, 12, 13.8].map((s) => w(s, 13.75, .75, .5, { m: [2, 1] }))] }); yield;
    { const li = [[10.95, 22], [11, 24.2], [10.95, 26.2], [11.6, 27.35], [12.6, 27.7], [13.9, 28.1], [14.5, 27.7], [14.45, 25.6], [14.6, 24.4], [15.3, 24.1], [15.35, 22.4], [15.2, 20.7], [14.3, 20.9], [12.8, 20.75], [11.7, 21.1]].reverse(), h = wz.loch.filter((p) => p.every((q) => drin(li, q[0], q[1]))); b.poly('kariert', glatt(li), h, (s, y) => wz.P(s, y, .03), wz.N, '#ffffff', (s, y) => [(s - 10.6) / 14 + .22, (y - 20.4) / 14 + .3]); }
    const wt = NS(19.42, 27.81, { innen: 31.29, top: welle([[0, 32.5], [1.2, 32.05], [3.2, 31.9], [5.6, 32.6], [8.39, 32.4]]), fenster: [w(1.2, 28.5, 1.35, 1.6), w(4.5, 28.7, 1.1, 1.3, { band: [W, N], bw: [.12, .3], blende: ORANGE, bh: .8 }), w(7, 29.1, 1.1, 1.1), w(1.2, 25.3, 1.35, 1.55, { band: W, bw: .3 }), w(3, 25.75, .8, .85, { band: R, bw: .28 }), w(5.7, 25.9, 3.1, .95, { k: 'seg' }), w(1.2, 22, 1.4, 1.65), w(3.6, 22.2, 1.4, 1.25, { band: [W, K], bw: [.1, .3] }), w(6.3, 22.2, 1.9, 1.15, { band: [W, K], bw: [.1, .3] }), w(1.2, 18.65, 1.4, 1.75, { band: W, bw: .32 }), w(4.4, 19.4, 2.8, .85), w(6.8, 19.5, .8, .75), w(1.2, 14.4, 1.4, 2.6, { band: W, bw: .3, tief: .4, m: [2, 3] }), w(5.4, 15.8, 1.7, 1.6, { band: W, bw: .5, wackel: .16 }), ...[2.7, 3.8, 4.9].map((s) => w(s, 13.6, .7, .45, { m: [2, 1] })), w(6.6, 13.5, .9, .5, { band: G, bw: .3 })] });
    b.poly('scherben', [[6.1, 28.7], [6.35, 30.1], [6.2, 31.4], [6.5, 32.4], [8.39, 32.25], [8.39, 28.4], [7.4, 28.8]], [wt.loch[2]], (s, y) => wt.P(s, y, .03), wt.N, SG); b.streu(wt, 28.9, 32, 22, SCH, wt.loch, 6.6, 8.3);
    b.wand({ a: [-28.41, -31.49], b: [-28.42, -23.66], y0: Y0, innen: 24.98, col: WEISS, top: 25.35, fenster: [w(3, 21.6, .85, 1.7, { band: [W, G], bw: [.1, .2] }), w(3.4, 18.2, .7, 1.2, { k: 'round', band: W, bw: .2 }), w(5.6, 15.4, .9, 1.5, { k: 'arch', band: B, bw: .26 }), w(1.8, 15.4, .8, 1.3)] }); yield; strebe(b, -29, -25.2, 11.6, 21.2, 1.45, .55);

    // ================= Halle in der Mitte =================
    const pr = welle([[0, 25.4], [2.6, 25.8], [5, 26.7, 1], [5.6, 26], [7.2, 25.7], [9.4, 26.3], [10.3, 26.6, 1], [10.5, 26.2, 1], [13, 26.4], [16.4, 27.4, 1], [17.2, 26.9], [19.5, 26.6], [24, 27], [26.8, 27.8], [29.17, 28.7]]);
    b.wand({ a: [13.43, 14.49], b: [13.42, -14.68], y0: Y0, innen: 24.89, col: HELL, top: pr, fenster: [w(1.6, 21.5, .8, 1.6, { k: 'arch', band: W }), w(3.9, 21.5, 1, 1.6, { k: 'arch', band: R, blende: ORANGE, bh: .7 }), w(5.65, 21.6, 1.1, 1.7, { k: 'arch', band: W }), w(7.3, 21.6, 1.25, 1.75, { k: 'arch' }), w(9, 21.6, 1.25, 1.9, { k: 'arch', band: B }), w(12.15, 21.7, 3.6, 2.1, { m: [5, 2] }), w(15.4, 21.9, 1, 2.1, { m: [2, 3] }), w(18.2, 21.7, 1.3, 2.1, { k: 'arch', band: W }), w(20.5, 21.8, 1.45, 2.2, { k: 'arch' }), w(22.8, 21.9, 1.5, 2.2, { k: 'arch' }), w(25.6, 22, 1.65, 2.3, { k: 'arch', band: K, blende: ORANGE, bh: .55 }),
      w(2.4, 18.6, 4, .85, { m: [6, 1] }), w(7.1, 18.3, 4.3, 1.7, { m: [6, 2] }), w(13, 18.3, 5.2, 1.8, { band: W, m: [7, 2] }), w(18.5, 19, 1.9, 1, { k: 'seg', band: W }), w(21.6, 19.1, 1.9, 1.1, { k: 'seg', band: W }), w(25.2, 19.1, 2.4, 1.1, { k: 'rr' }),
      w(5.3, 15.2, 1.4, 1.75, { band: N, blende: DUNKEL, bh: .45 }), w(8.1, 15.5, 2.4, 1.6, { band: G }), w(13.1, 15.1, 5.4, 2, { m: [7, 2] }), w(22.3, 15.6, 7.2, .95, { band: [W, N], bw: [.12, .4], m: [9, 1] }), w(6.6, 12.9, 1.7, 1.45, { k: 'half', band: W }), w(10.5, 12.9, 1.3, 1.6, { band: R }), w(14.2, 12.9, 1.15, 1.6, { band: N }), w(20.8, 13.6, .5, .4, { m: [1, 1] }), w(22.4, 13.6, .5, .4, { m: [1, 1] })] }); yield;
    b.quad('mosaik', [13.47, 20.4, -.35], [13.47, 20.4, -1.5], [13.47, 21.75, -1.45], [13.47, 21.75, -.35], G); for (const [z0, z1, y0, y1] of [[-.3, -.42, 21.7, 24.3], [-1.42, -1.66, 21.7, 24.3], [-.3, -1.66, 24.05, 24.5]]) b.quad('mosaik', [13.47, y0, z0], [13.47, y0, z1], [13.47, y1, z1], [13.47, y1, z0], G);
    strebe(b, 13.75, -14.1, 11.2, 21.6, 1.25, .55);
    b.wand({ a: [-14.76, -14.67], b: [-14.76, 14.52], y0: Y0, innen: 24.89, col: HELL, top: pr.map(([s, y]) => [29.19 * s / 29.17, y]), fenster: reihe(b.r, 29, [15.2, 18.4, 21.7], 10) }); yield; strebe(b, -15.1, 13.6, 11.2, 21.4, 1.2, .5);
    for (const [a0, b0, f] of [[[-14.77, 14.52], [-3.63, 14.52], 1], [[2.32, 14.5], [13.43, 14.5], 0], [[13.41, -14.68], [2.23, -14.68], 1], [[-3.63, -14.67], [-14.75, -14.67], 0]]) { const L = Math.abs(a0[0] - b0[0]), hi = welle([[0, 28.6], [1.4, 27.2], [2.6, 26.4], [4.4, 26.9], [6.6, 27.7], [8.6, 26.9], [L, 25.6]]), t = f ? hi : hi.map(([s, y]) => [L - s, y]).reverse(); b.wand({ a: a0, b: b0, y0: Y0, innen: 24.79, col: HELL, top: t, fenster: reihe(b.r, L - .4, [15.4, 18.5, 21.7], 4) }); yield; } yield;
    // Verbinder
    for (const [z0, z1] of [[23.54, 14.5], [-14.67, -23.69]]) for (const s of [0, 1]) { const x = s ? 2.33 : -3.63; b.wand({ a: s ? [x, z0] : [x, z1], b: s ? [x, z1] : [x, z0], y0: Y0, innen: 24.79, col: GRAU, top: welle([[0, 25.6], [2.6, 25.2], [6.2, 25.5], [z0 - z1, 25.25]]), fenster: [w(2.3, 21.5, 1.9, 2, { k: 'seg', band: s ? B : G }), w(6.4, 21.5, 1.9, 2, { k: 'seg', band: s ? W : R }), w(4.4, 18.2, 5.6, 1.7, { m: [8, 2] }), w(2.5, 15, 2, 1.9, { k: 'arch' }), w(6.3, 15, 2, 1.9, { k: 'arch', band: W })] }); } yield;

    yield* daecher(b); yield; yield* eingaenge(b); yield; yield* schmuck(b); yield; yield* garten(b); yield; fassade.fertig(); koerper(b); grabe(b); yield;
    const haus = new Haus(ctx, b, fassade); yield* haus.bauen(); haus.tore.aussen(); yield;
    const lampen = b.t('lampe').m, g = yield* b.fertigS('hundertwasserschule'); yield; yield* haus.tore.fertig(g); const innen = yield* innenleben(ctx, b, haus, g); yield; g.traverse((m) => { if (m.name.endsWith(':putz') || m.name.endsWith(':mosaik')) m.userData.flood = .16; if (m.name.endsWith(':kachel') || m.name.endsWith(':gold')) m.userData.flood = .5; });
    let nacht = -1; return { object3d: g, lodDist: 700, update(dt) { innen.update(dt); const n = ctx.sky?.night ?? 0; if (Math.abs(n - nacht) > .02) { nacht = n; lampen.emissiveIntensity = .15 + n * 2.4; } } };
  },
};

// ---------------------------------------------------------------- Bauteile
function drin(p, x, y) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
function kreis(x, z, r, n = 16) { const p = []; for (let i = 0; i < n; i++) p.push([x + Math.cos(i / n * 6.2832) * r, z + Math.sin(i / n * 6.2832) * r]); return p; }
/** Umriss leicht gerundet (Chaikin, ein Durchgang) */
function glatt(p) { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; o.push([a[0] * .78 + b[0] * .22, a[1] * .78 + b[1] * .22], [a[0] * .22 + b[0] * .78, a[1] * .22 + b[1] * .78]); } return o; }
/** freie, bunte Fensterreihen: Breite L, Unterkanten ys, n je Reihe; frei: [s0,s1] ausgespart (Verbinder) unter y 24.8 */
function reihe(r, L, ys, n, frei) {
  const o = [], F = [W, W, B, G, R, K, null, null, null, null], A = ['rect', 'rect', 'arch', 'arch', 'seg', 'rr', 'round'];
  for (const y of ys) { let s = .5 + r() * .5; const z = L / n; while (s < L - 1.1) { let k = A[r() * A.length | 0], b = k === 'round' ? 1.25 : k === 'arch' ? 1 + r() * .5 : r() < .35 ? Math.min(3.4, z * .85) : 1 + r() * .9; if (s + b > L - .55) b = L - .55 - s; if (b < .7) break; const h = k === 'round' ? b : 1.25 + r() * .55; if (!(frei && y < 24.7 && s + b > frei[0] && s < frei[1])) { const c = F[r() * F.length | 0]; o.push(w(s + b / 2, y + r() * .25, b, h, { k, band: c && r() < .35 && c !== W ? [W, c] : c, bw: c && r() < .5 ? [.1, .28] : [.3], blende: r() < .1 ? ORANGE : r() < .06 ? DUNKEL : null })); } s += Math.max(b + .85, z * (.75 + r() * .5)); } }
  for (const f of o) if (Array.isArray(f.band) === false && Array.isArray(f.bw)) f.bw = f.bw.at(-1); return o;
}
/** Ziegelturm mit vier Seiten; y: Unterkanten je Seite */
function turm(b, x0, x1, z1, z0, h, y, fenster, n) {
  const t = (L) => [[0, h + .1], [L * .3, h + .45], [L * .65, h + .05], [L, h + .5]], o = { k: 'scherben', col: SG, kappe: '#3c3a38', innen: h - .2 };
  const s = b.wand({ a: [x0, z1], b: [x1, z1], y0: y.S, vor: .15, top: t(x1 - x0), fenster, ...o }); b.streu(s, 12, h - .1, n, SCH, s.loch);
  const q = b.wand({ a: [x1, z1], b: [x1, z0], y0: y.O, top: t(z1 - z0), fenster: [w(1.6, h - 3.6, .8, 1.4, { k: 'arch' })], ...o }); b.streu(q, y.O, h - .1, 40, SCH, q.loch);
  const e = b.wand({ a: [x1, z0], b: [x0, z0], y0: y.N, top: t(x1 - x0), fenster: [], ...o }), f = b.wand({ a: [x0, z0], b: [x0, z1], y0: y.W, top: t(z1 - z0), fenster: [], ...o }); b.streu(e, y.N, h, 8, SCH); b.streu(f, y.W, h, 8, SCH);
  b.boden('kies', [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], h - .17, '#8d8a83');
}
/** Treppenturm: unten rosa Betongitter, oben Ziegelscherben mit Rundfenster, Mast mit Goldkugel. d = +1 Süden, -1 Norden */
function treppenturm(b, x0, x1, za, zi, d, h, hT, hR) {
  const L = x1 - x0, A = d > 0 ? [x0, za] : [x1, za], Z = d > 0 ? [x1, za] : [x0, za], yb = 25.4, wn = b.wand({ a: A, b: Z, y0: yb, top: h + .35, vor: .12, k: 'scherben', col: SG, kappe: '#3c3a38', innen: h, fenster: [d > 0 ? w(L * .5, 28.2, 1.5, 1.5, { k: 'round', kl: 'putz', band: null, m: [2, 2] }) : w(L * .5, 28, 1, 1.7, { k: 'arch' }), ...(d < 0 ? [w(.6, 28.7, .45, .45, { m: [1, 1] }), w(L - .6, 28.9, .45, .45, { m: [1, 1] })] : [])] }); b.streu(wn, yb, h + .2, 60, SCH, wn.loch);
  // Gitter
  const P = (s, y, o) => { const q = d > 0 ? x0 + s : x1 - s; return [q, y, za + d * o]; }; b.quad('keramik', P(0, Y0, -.22), P(L, Y0, -.22), P(L, yb + .1, -.22), P(0, yb + .1, -.22), '#4b302e'); const rs = '#c98d86', nv = 8, mh = 1.62;
  const lat = (s0, s1, y0, y1) => b.quad('putz', P(s0, y0, .02), P(s1, y0, .02), P(s1, y1, .02), P(s0, y1, .02), rs), leibS = (s, y0, y1) => { b.quad('putz', P(s, y0, .02), P(s, y0, -.2), P(s, y1, -.2), P(s, y1, .02), ton(rs, .8)); }, leibH = (s0, s1, y) => b.quad('putz', P(s0, y, .02), P(s1, y, .02), P(s1, y, -.2), P(s0, y, -.2), ton(rs, .85));
  lat(0, .22, Y0, yb + .05); lat(L - .22, L, Y0, yb + .05); lat(.22, L - .22, Y0, 12.35); leibS(.22, 12.2, yb); const g0 = 12.35, nx = 6, gw = (L - .44) / nx, ny = 4, gh = (mh - .32) / ny;
  for (let m = 0; m < nv; m++) { const y = g0 + m * mh; for (let i = 1; i < nx; i++) { const s = .22 + i * gw; lat(s - .055, s + .055, y, y + mh - .32); leibS(s + .055, y, y + mh - .32); } for (let j = 1; j < ny; j++) { lat(.22, L - .22, y + j * gh - .05, y + j * gh + .05); leibH(.22, L - .22, y + j * gh + .05); } lat(.22, L - .22, y + mh - .32, m === nv - 1 ? yb + .06 : y + mh); leibH(.22, L - .22, y); }
  // Seiten über den Dächern: außen (Terrasse) und innen
  const aus = d > 0 ? x1 : x0, inn = d > 0 ? x0 : x1, o = { k: 'scherben', col: SG, kappe: '#3c3a38', innen: h };
  const s1 = b.wand({ a: [aus, d > 0 ? za : za], b: [aus, zi], y0: hT, top: h + .35, fenster: [w(Math.abs(za - zi) * .5, 27.6, .8, 1.4, { k: d > 0 ? 'rect' : 'arch' })], ...o }); b.streu(s1, hT, h + .2, 36, SCH, s1.loch);
  const s2 = b.wand({ a: [inn, zi], b: [inn, za], y0: hR - .1, top: h + .35, fenster: [], ...o }); b.streu(s2, hR, h + .2, 14, SCH); const s3 = b.wand({ a: d > 0 ? [x1, zi] : [x0, zi], b: d > 0 ? [x0, zi] : [x1, zi], y0: hR - .1, top: h + .35, fenster: [w(L * .5, hR + .02, 1.05, 2.05, { k: 'rect', voll: '#6b4a2e', m: [1, 1] })], ...o }); b.streu(s3, hR, h + .2, 14, SCH, s3.loch);
  b.boden('kies', [[x0, zi], [x1, zi], [x1, za], [x0, za]], h + .02, '#8d8a83');
  const mx = (x0 + x1) / 2, mz = (za + zi) / 2, y = b.saeule(mx, mz, h, [[.34, .3, '#2a2422'], [.24, 1.3, '#35a3b5'], [.3, .22, '#e98a2b', 1], [.2, .5, '#35a3b5']]); b.kugel('gold', mx, y + .36, mz, .46, '#fff', 14);
}
/** Ziegelkegel als Stütze */
function strebe(b, x, z, y0, y1, r0, r1) {
  const p = [[r0 * 1.05, y0 - 1.6], [r0, y0], [(r0 + r1) * .5, (y0 + y1) / 2], [r1, y1], [0, y1 + .15]], s = Math.sign(x), ab = Math.abs(x) - (Math.abs(x) > 20 ? 29.95 : 13.3) + (x < -20 ? 1.6 : x < 0 ? -1.3 : 0); // ab: Mitte bis Wandmitte; was dahinter läge, ragte ins Zimmer
  b.dreh('scherben', x, z, p, 12, (j, i) => -s * Math.cos((i + .5) / 12 * 2 * PI) * Math.min(p[j][0], p[j + 1][0] || .1) * .97 > ab ? null : SCH[(i * 7 + j * 3) % 6], { flach: true }); b.kreis(x + s * .35, z, r0 * .6, y0 - 2, y1);
}
/** Kuppel: blaue Kacheln, Goldrippen */
function zwiebel(b, x, z, p, n) { const T = 2 * PI / n, g = T * .17; for (let i = 0; i < n; i++) { const a = i * T; b.dreh('kachel', x, z, p, 3, (j, k) => ['#5aa6da', '#4b98d2', '#68b2e2'][(j * 5 + k * 2 + i) % 3], { a0: a + g, a1: a + T }); b.dreh('gold', x, z, p, 1, '#ffffff', { a0: a, a1: a + g }); } }

/** Schwarz-weißes Mosaik als Zeichnung: verbogene Felder, darin Fugen */
function* karo() {
  const n = 1024; let g; const t = bild(n, n, (q) => { g = q; });
  const r = zufall(5), px = n / 14, X = [], Y = []; for (let x = -1; x < 16;) { X.push(x); x += .5 + r() * .62; } for (let y = -1; y < 16;) { Y.push(y); y += .42 + r() * .5; }
  const wx = (x, y) => (x + Math.sin(y * .9 + x * .5) * .17 + Math.sin(y * 2.1 + 1.7 * x) * .06) * px, wy = (x, y) => (y + Math.sin(x * .8 + y * .3) * .2 + Math.sin(x * 1.9) * .06) * px;
  const farbe = (h, d) => { const v = d ? 40 + h * 12 : 228 + h * 16; return `rgb(${v + (d ? 1 : 2)},${v + 1},${v - (d ? -3 : 8)})`; }; g.fillStyle = '#2f3033'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) { const d = r() < .1 ? r() < .6 : (i + j) % 2 === 0, x0 = X[i], x1 = X[i + 1], y0 = Y[j], y1 = Y[j + 1], rand = () => { g.beginPath(); for (let k = 0; k <= 4; k++) g.lineTo(wx(x0 + (x1 - x0) * k / 4, y0), wy(x0 + (x1 - x0) * k / 4, y0)); for (let k = 1; k <= 4; k++) g.lineTo(wx(x1, y0 + (y1 - y0) * k / 4), wy(x1, y0 + (y1 - y0) * k / 4)); for (let k = 3; k >= 0; k--) g.lineTo(wx(x0 + (x1 - x0) * k / 4, y1), wy(x0 + (x1 - x0) * k / 4, y1)); for (let k = 3; k > 0; k--) g.lineTo(wx(x0, y0 + (y1 - y0) * k / 4), wy(x0, y0 + (y1 - y0) * k / 4)); g.closePath(); };
    g.save(); rand(); g.clip(); g.fillStyle = farbe(r(), d); g.fillRect(0, 0, n, n); // Scherben
    for (let k = 0; k < 7; k++) { g.fillStyle = farbe(r() * 1.6 - .3, d); const cx = x0 + r() * (x1 - x0), cy = y0 + r() * (y1 - y0), s = .1 + r() * .2; g.beginPath(); for (let q = 0; q < 5; q++) { const a = q * 1.257 + r() * .7; g.lineTo(wx(cx + Math.cos(a) * s, cy + Math.sin(a) * s), wy(cx + Math.cos(a) * s, cy + Math.sin(a) * s)); } g.closePath(); g.fill(); g.strokeStyle = d ? '#1c1d20' : '#a8a498'; g.lineWidth = 1.1; g.stroke(); }
    g.strokeStyle = d ? '#1d1e21' : '#aeaaa0'; g.lineWidth = 1.2; for (let k = 0; k < 4; k++) { const h = r() < .5, u = r(); g.beginPath(); if (h) { g.moveTo(wx(x0, y0 + (y1 - y0) * u), wy(x0, y0 + (y1 - y0) * u)); g.lineTo(wx(x1, y0 + (y1 - y0) * (u + r() * .3 - .15)), wy(x1, y0 + (y1 - y0) * u)); } else { g.moveTo(wx(x0 + (x1 - x0) * u, y0), wy(x0 + (x1 - x0) * u, y0)); g.lineTo(wx(x0 + (x1 - x0) * (u + r() * .3 - .15), y1), wy(x0 + (x1 - x0) * u, y1)); } g.stroke(); } g.restore(); rand(); g.strokeStyle = 'rgba(90,88,82,.8)'; g.lineWidth = 1.6; g.stroke(); if (j % 8 === 7) yield; }
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: .36, name: 'schachmosaik' });
}

// ---------------------------------------------------------------- Dächer, Eingänge, Schmuck
const D = 28.09, RE = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
function* daecher(b) {
  const moos = '#8f8a5c', kies = '#a39c8b', wiese = '#7f9a4c';
  for (const q of [RE(-17.85, 23.54, -11.1, 26.6), RE(-11.1, 23.54, 19.43, 31.35), RE(19.43, 23.54, 22.76, 28)]) b.boden('kies', q, D, kies);
  b.boden('kies', RE(-28.42, 23.54, -17.85, 31.35), 34.63, kies); b.boden('gruen', RE(-17.86, 26.6, -11.1, 31.35), 25, wiese); b.boden('gruen', RE(22.74, 23.54, 30.1, 31.35), 24.9, wiese);
  b.boden('kies', RE(-21.22, -31.49, -2.3, -23.69), D, kies); b.boden('kies', RE(4, -31.49, 13.17, -23.69), D, kies); b.boden('kies', RE(13.17, -26.5, 19.5, -23.69), D, kies); b.boden('kies', RE(-2.3, -31.49, 4.02, -23.69), 30.33, kies); b.boden('gruen', RE(-28.42, -31.49, -21.23, -23.69), 24.98, wiese); b.boden('gruen', RE(13.17, -31.49, 19.5, -26.5), 25, wiese);
  b.boden('kies', [[19.5, -31.49], [27.88, -31.49], [30.14, -29.2], [30.13, -26], [27.8, -23.7], [19.5, -23.7]], 31.29, kies);
  // Mitte höher: Wände des Sternwartensockels über dem Flügeldach
  for (const [a, c] of [[[-2.34, -31.49], [-2.34, -23.69]], [[4.02, -23.69], [4.02, -31.49]]]) b.wand({ a, b: c, y0: D - .1, top: 31.1, innen: 30.33, col: HELL, fenster: [w(5.2, D + .3, 1, 1.4, { k: 'arch', band: a[0] < 0 ? G : B })] });
  // Halle: Mittelstreifen, zwei Pultdächer, Terrassenstreifen mit Oberlichtband
  b.boden('gruen', RE(-3.62, -23.69, 2.33, 23.54), 24.79, '#8c8f52'); const p1 = (x) => 24.79 + (x - 2.29) / 6.26 * 2.16, p2 = (x) => 24.79 + (-3.62 - x) / 6.1 * 2.16; b.boden('gruen', RE(2.29, -14.6, 8.55, 14.45), (x) => p1(x), moos); b.boden('gruen', RE(-9.72, -14.6, -3.62, 14.45), (x) => p2(x), '#8b8656'); b.boden('gruen', RE(8.55, -14.6, 13.4, 14.45), 24.89, '#6f8f45'); b.boden('gruen', RE(-14.74, -14.6, -9.72, 14.45), 24.89, '#6f8f45');
  for (const [a, c] of [[[8.55, 14.45], [8.55, -14.6]], [[-9.72, -14.6], [-9.72, 14.45]]]) b.wand({ a, b: c, y0: 24.8, top: 27.0, col: HELL, dick: .2, fenster: [3.4, 8.4, 13.4, 18.4, 23.4].map((s) => w(s + 1, 25.3, 4.2, 1.2, { m: [6, 1] })) });
  for (const z of [-14.6, 14.45]) { b.tri('putz', [2.29, 24.7, z], [8.55, 24.7, z], [8.55, 26.95, z], HELL); b.tri('putz', [8.55, 24.7, z], [2.29, 24.7, z], [8.55, 26.95, z], HELL); b.tri('putz', [-3.62, 24.7, z], [-9.72, 24.7, z], [-9.72, 26.95, z], HELL); b.tri('putz', [-9.72, 24.7, z], [-3.62, 24.7, z], [-9.72, 26.95, z], HELL); }
  // Dachluken und Lüfter
  for (const [x, z, y] of [[6, -9, p1(6)], [6, 7, p1(6)], [-6.5, 0, p2(-6.5)]]) { b.kugel('keramik', x, y + .25, z, .38, '#e8e8e4', 10, .8); b.zyl('keramik', x, z, y - .2, y + .15, .3, '#9b9b98', 10); }
  // Treppen zwischen den Ebenen
  const st = { wange: '#5a5652', gelaender: 2 }; b.treppe('holz', -2.75, 17.4, 24.79, -2.75, 23.2, D, 1.35, '#b08a5c', st); yield; b.treppe('holz', -2.95, -17.6, 24.79, -2.95, -23.4, D, 1.15, '#b08a5c', st);
  b.treppe('holz', 28.3, 24.75, 24.9, 22.9, 24.75, D, 1.3, '#b08a5c', st); b.treppe('holz', -16.7, 27.5, 25, -11.3, 27.5, D, 1.3, '#b08a5c', st); b.treppe('holz', -26.9, -24.9, 24.98, -21.4, -24.9, D, 1.3, '#b08a5c', st); yield; b.treppe('holz', 13.9, -24.7, D, 19.2, -24.7, 31.29, 1.3, '#b08a5c', st); b.treppe('holz', -6.4, -24.9, D, -2.5, -24.9, 30.33, 1.3, '#b08a5c', st);
}
function* eingaenge(b) {
  // Süden: geschwungene Stufen, Vordach auf zwei Säulen, Gras obenauf
  const g = b.h(1, 33.5), y = EINGANG; for (let i = 0; i < 6; i++) { const r = 4.1 - i * .42, yy = g + (y - g) * (i + 1) / 6; b.dreh('platten', 1, 31.4, [[r, 11.2], [r, yy], [0, yy]], 18, i % 2 ? '#a8614c' : '#9d5743', { a0: 0, a1: PI }); }
  b.poly3([[-3.1, 31.3], ...kreis(1, 31.4, 4.1, 18).filter((p) => p[1] >= 31.4), [5.1, 31.3]].sort((p, q) => Math.atan2(p[1] - 31.4, p[0] - 1) - Math.atan2(q[1] - 31.4, q[0] - 1)), 10, y, { walkable: true, kind: 'treppe', top: (X, Z) => { const [x, z] = b.l(X, Z), r = Math.hypot(x - 1, z - 31.4); return Math.min(y, g + (y - g) * Math.max(0, (4.2 - r) / 2.1)); } });
  vordach(b, 1, 31.5, 1, 15.6, 5.2, 3.3); yield; const s1 = [[.2, .4, '#1f1d1e'], [.24, .5, '#2f9ba8', 1], [.2, .5, '#e3d9c4'], [.27, .5, '#1f8b7a', 1], [.19, .5, '#2b56a6']], s2 = [[.22, .3, '#c43c34'], [.24, .35, '#e2e0d6', 1], [.19, 1.0, '#e8ae35'], [.26, .4, '#d8862b', 1], [.18, .35, '#c43c34']];
  b.saeule(-1.1, 34.4, b.h(-1.1, 34.4) - .3, fuell(s1, 15.05 - b.h(-1.1, 34.4) + .3)); b.saeule(3.1, 34.4, b.h(3.1, 34.4) - .3, fuell(s2, 15.05 - b.h(3.1, 34.4) + .3)); b.kreis(-1.1, 34.4, .3, 11, 15.4); b.kreis(3.1, 34.4, .3, 11, 15.4);
  // Norden
  const gn = b.h(.8, -33.5); b.box('platten', .85, gn - 1.5, -32.75, 3.2, EINGANG - gn + 1.5, 2.5, '#97836e'); b.kasten(.85, -32.75, 3.2, 2.5, gn - 2, EINGANG, { walkable: true }); b.treppe('platten', .85, -34.96, gn - .02, .85, -34, EINGANG, 3.2, '#8f7b67', { massiv: true, unter: .8 }); // Podest auf Höhe des Eingangs, drei Stufen davor
  vordach(b, .85, -31.65, -1, 15.7, 4.9, 3.4, true); yield;
  const s3 = [[.2, .5, '#5fb3d6'], [.22, .35, '#1f1d1e'], [.26, .6, '#5fb3d6', 1], [.32, .5, '#d99a24', 1], [.22, .6, '#5fb3d6']], s4 = [[.24, .7, '#7c3425'], [.2, .4, '#1f1d1e'], [.2, .4, '#e2e0d6'], [.34, .6, '#58b7bd', 1], [.18, .4, '#7c3425']]; for (const [x, s] of [[2.75, s3], [-1.05, s4]]) { const h = b.h(x, -34.6); b.saeule(x, -34.6, h - .3, fuell(s, 15.1 - h + .3)); b.kreis(x, -34.6, .33, h - 1, 15.4); }
  b.gelaender([[2.35, -34], [2.35, -32]], EINGANG, { stab: true, sperre: false });
  // Tür mit Ziegelstufen am Nordostturm
  const gs = b.h(20.6, -20.5), yt = Y[1]; b.treppe('platten', 20.6, -19.9, gs, 20.6, -22.5, yt, 2.1, '#a8614c', { massiv: true, unter: 1.5, gelaender: 2 }); b.box('platten', 20.6, gs - 1.5, -23.1, 2.3, yt - gs + 1.5, 1.2, '#a8614c'); b.kasten(20.6, -23.1, 2.3, 1.3, gs - 2, yt, { walkable: true });
  // Hofeingang im Südosten: drei Stufen auf ein kleines Podest
  const go = b.h(4.5, 19.2); b.box('platten', 3.05, go - 1.5, 19.2, 1.5, Y[1] - go + 1.5, 2.6, '#a8614c'); b.kasten(3.05, 19.2, 1.5, 2.6, go - 2, Y[1], { walkable: true }); b.treppe('platten', 4.75, 19.2, go - .02, 3.8, 19.2, Y[1], 2.6, '#a8614c', { massiv: true, unter: .8 });
}
/** Säulenglieder auf Höhe strecken */
function fuell(s, h) { const l = s.reduce((a, q) => a + q[1], 0); return s.map(([r, a, ...q]) => [r, a * h / l, ...q]); }
/** Vordach: gebogener Ziegelbalken, Gras darauf */
function vordach(b, x, z, d, y, B2, T, lampen) {
  const n = 14, u = (s) => y - .75 + .5 * Math.sin(PI * s) ** .7, o = (s) => y + .1 * Math.sin(s * 9) + .12, X = (s) => x + (s - .5) * B2, fr = z + d * T;
  for (let i = 0; i < n; i++) { const s = i / n, t = (i + 1) / n, c = SCH[(i * 5) % 6], v = (a, h, q) => [X(a), h, q], Q = (A, C, E, F, c2, k = 'scherben') => d > 0 ? b.quad(k, A, C, E, F, c2) : b.quad(k, C, A, F, E, c2); Q(v(s, u(s), fr), v(t, u(t), fr), v(t, o(t), fr), v(s, o(s), fr), c); Q(v(s, o(s), fr), v(t, o(t), fr), v(t, y + .02, fr - d * .4), v(s, y + .02, fr - d * .4), ton(c, .8)); Q(v(s, y + .06, fr - d * .4), v(t, y + .06, fr - d * .4), v(t, y + .25, z), v(s, y + .25, z), lampen ? '#8a4a36' : '#7c9a4a', lampen ? 'scherben' : 'gruen'); Q(v(t, u(t), fr), v(s, u(s), fr), v(s, u(s), z), v(t, u(t), z), '#c9c4b8', 'putz'); }
  for (const e of [0, 1]) { const A = [X(e), u(e), fr], C = [X(e), u(e), z], E = [X(e), y + .3, z], F = [X(e), o(e), fr]; (e ? 1 : -1) * d > 0 ? b.quad('scherben', A, C, E, F, SCH[1]) : b.quad('scherben', C, A, F, E, SCH[1]); }
  if (!lampen) for (let i = 0; i < 26; i++) b.halme(x + (b.r() - .5) * (B2 - .5), y + .12, z + d * (.3 + b.r() * (T - 1)), .5, ['#9db35c', '#b9b36a', '#86a04c'][i % 3], 4);
  for (const e of [.09, .91]) { b.zyl('keramik', X(e), fr - d * .3, y + .1, y + .28, .09, '#2b2523', 8); b.kugel('lampe', X(e), y + .5, fr - d * .3, .25, '#ffffff', 12); } b.zyl('metall', x, z + d * T * .6, y - .5, y - .25, .14, '#2b2523', 8); b.kugel('lampe', x, y - .55, z + d * T * .6, .13, '#fff', 8);
  b.poly3(RE(X(0), Math.min(z, fr), X(1), Math.max(z, fr)), y - .7, y + .2, { walkable: true });
}
function* schmuck(b) {
  // Kugeln und Kegel auf den Giebelspitzen
  const du = '#4a3a30'; for (const [x, z, y] of [[-10.9, 31.2, 30.55], [18.5, 31.2, 30.2], [4.4, -31.3, 31.95], [13.2, 9.5, 26.95], [13.2, 4.2, 26.85], [13.2, -1.9, 27.65], [13.2, -14.5, 28.95], [-14.6, 9.5, 27.2], [-14.6, -2, 27.65], [-14.6, 14.3, 28.95], [-14.6, 4, 26.7], [27.8, 31.2, 25.55]]) { b.zyl('keramik', x, z, y - .25, y - .1, .09, du, 6); b.kugel('keramik', x, y, z, .19, du, 10); }
  for (const [x, z, y] of [[4.8, -31.3, 31.95], [-17.9, -23.9, 29.9]]) b.kugel('gold', x, y + .1, z, .2, '#fff', 10);
  const kegel = (x, z, y, c, d) => b.saeule(x, z, y, [[.16, .12, '#1f2f5c'], [.26, .6, c, 1], [.17, .1, '#58b7bd'], [.17, .55, d], [.13, .35, d], [.17, .25, '#5a5233', 1]], 10);
  kegel(13.05, -31.25, 28.95, '#c43c34', '#e07a35'); yield; kegel(19.7, -31.25, 32.1, '#7c2c34', '#8d3140'); kegel(19.7, -23.95, 32.3, '#7c2c34', '#8d3140'); kegel(-11.0, 26.8, 28.8, '#e2e0d6', '#e8ae35'); kegel(-3.5, 14.3, 25.6, '#1f8b7a', '#2b56a6'); kegel(2.2, -14.5, 25.6, '#c43c34', '#e8ae35'); kegel(29.9, 23.8, 25.3, '#e2e0d6', '#c9c4b8');
  // Säulengang an der Südostecke: Ziegelbalken auf Keramiksäulen
  const s = [[30.95, 31.9], [33.3, 33.0], [38.2, 36.0]], hb = 15.9, gl = [[[.3, .7, '#7c3425'], [.3, .15, '#e2e0d6'], [.28, 1.5, '#8a4d94'], [.24, .5, '#e2e0d6'], [.28, .5, '#1f1d1e', 1]], [[.4, 1.2, '#1c2420'], [.32, .25, '#e98a2b'], [.3, 1, '#2f8f86'], [.42, .8, '#2f8f86', 1], [.26, .3, '#e98a2b']], [[.46, .8, '#5c5f63'], [.36, .5, '#7c3425'], [.34, 1.1, '#1d2247'], [.32, .3, '#e2e0d6'], [.5, 1.1, '#c43c34', 1], [.3, .4, '#1d2247']]];
  s.forEach(([x, z], i) => { const g = b.h(x, z); b.saeule(x, z, g - .4, fuell(gl[i], hb - .5 + i * .22 - g + .4), 12); b.kreis(x, z, .45, g - 1, hb); }); yield;
  const n = 18, bl = (t) => { const i = t < .32 ? 0 : 1, q = i ? (t - .32) / .68 : t / .32, a = s[i], c = s[i + 1]; return [a[0] + (c[0] - a[0]) * q, a[1] + (c[1] - a[1]) * q]; }, unt = (t) => hb - .5 + t * .45 + (t < .32 ? .28 * Math.sin(PI * t / .32) : .55 * Math.sin(PI * (t - .32) / .68)), obn = (t) => hb + .2 + t * .75 + Math.sin(t * 7) * .1;
  for (let i = 0; i < n; i++) { const t0 = -.05 + i / n * 1.12, t1 = -.05 + (i + 1) / n * 1.12, A = bl(t0), C = bl(t1), l = Math.hypot(C[0] - A[0], C[1] - A[1]), nx = -(C[1] - A[1]) / l * .32, nz = (C[0] - A[0]) / l * .32, P = (p, q, y) => [p[0] + nx * q, y, p[1] + nz * q], c = SCH[(i * 5) % 6], u0 = unt(Math.max(0, Math.min(1, t0))), u1 = unt(Math.max(0, Math.min(1, t1))), o0 = obn(t0), o1 = obn(t1); b.quad('scherben', P(A, 1, u0), P(C, 1, u1), P(C, 1, o1), P(A, 1, o0), c); b.quad('scherben', P(C, -1, u1), P(A, -1, u0), P(A, -1, o0), P(C, -1, o1), c); b.quad('scherben', P(A, 1, o0), P(C, 1, o1), P(C, -1, o1), P(A, -1, o0), ton(c, .9)); b.quad('scherben', P(C, 1, u1), P(A, 1, u0), P(A, -1, u0), P(C, -1, u1), ton(c, .7)); if (i === n - 1) b.quad('scherben', P(C, 1, u1), P(C, -1, u1), P(C, -1, o1), P(C, 1, o1), c); }
  b.saeule(30.95, 31.9, hb + .15, [[.22, .3, '#1f2f5c'], [.38, .75, '#c43c34', 1], [.24, .3, '#1f1d1e'], [.24, .6, '#c43c34'], [.21, .9, '#a5302c'], [.26, .15, '#1f2f5c']]); b.zyl('keramik', 38.4, 36.1, hb + .9, hb + 1.15, .12, '#2b2523', 8); b.kugel('lampe', 38.4, hb + 1.42, 36.1, .3, '#fff', 12);
  // Brunnen auf dem Vorplatz: drei Keramikpilze
  const fx = .5, fz = 49.5, g = b.h(fx, fz), pilz = (y, r, c, h) => { b.dreh('mosaik', fx, fz, [[.3, y - h], [r * .55, y - h * .5], [r, y - .06]], 20, '#d9d6cb'); b.dreh('keramik', fx, fz, [[r, y - .08], [r + .06, y + .02], [r * .86, y + .1]], 28, (j, i) => c[i % c.length]); b.dreh('kachel', fx, fz, [[r * .86, y + .1], [.2, y + .16]], 20, '#3b7f94'); };
  b.dreh('keramik', fx, fz, [[.75, g - .5], [.72, g + .25], [.5, g + .5]], 18, '#1c1a1b'); pilz(g + 1.15, 1.45, ['#4fa7ac', '#3b8a95', '#7cc3c0', '#2f7682', '#4fa7ac', '#9bd0c9'], .55); b.saeule(fx, fz, g + 1.2, [[.42, .12, '#1c1a1b'], [.5, .5, '#d9d6cb', 1], [.36, .12, '#1c1a1b']]); pilz(g + 2.2, .95, ['#2f7682', '#4fa7ac', '#1f2f5c', '#7cc3c0'], .32); yield; b.saeule(fx, fz, g + 2.24, [[.32, .5, '#1c1a1b', 1]]); pilz(g + 2.95, .62, ['#f3f0e7', '#1c1a1b', '#c43c34', '#f3f0e7', '#3b8a95'], .25);
  b.dreh('platten', fx, fz, [[2.3, g - .6], [2.3, g + .14], [2.05, g + .18], [2, g + .02], [0, g + .02]], 24, (j, i) => ['#a8614c', '#9b8c78', '#b37a5a', '#7f8a86'][(i * 3) % 4]); b.kreis(fx, fz, 1.45, g - 1, g + 3, {});
  // Drahtspiralen als Fahrradständer im Norden
  for (const [x, z, a, l] of [[-9, -40.5, .1, 7], [-10, -43.6, .1, 9], [9, -41, -.08, 6]]) { const y = b.h(x, z), p = [], m = Math.round(l / .36) * 4; for (let i = 0; i <= m; i++) { const t = i / m, q = i * PI / 2; p.push([x + Math.cos(a) * (t - .5) * l + Math.sin(a) * Math.cos(q) * .3, y + .42 + Math.sin(q) * .3, z - Math.sin(a) * (t - .5) * l + Math.cos(a) * Math.cos(q) * .3]); } b.rohr('metall', p, .028, '#232325', 3); for (let i = 0; i < 4; i++) { const t = (i + .5) / 4 - .5; b.stab('metall', [x + Math.cos(a) * t * l, y - .1, z - Math.sin(a) * t * l], [x + Math.cos(a) * t * l, y + .15, z - Math.sin(a) * t * l], .035, '#232325', 4); } b.kasten(x, z, l, .6, y - .5, y + .72, { rot: a, walkable: true }); yield; } yield;
  // bunte Pfosten am Schulweg
  for (let i = 0; i < 7; i++) { const x = -14 + i * 3.4, z = 41 + Math.sin(i * 1.3) * .8, y = b.h(x, z); if (Math.abs(x - fx) < 2) continue; b.saeule(x, z, y - .2, [[.12, .35, '#1f1d1e'], [.13, .4, [R, B, G, '#1f8b7a'][i % 4]], [.18, .28, [G, R, '#e2e0d6', B][i % 4], 1]], 8); b.kreis(x, z, .16, y - .5, y + .9); }
}
/** Dachgärten, Baummieter, Geländer, Bänke */
function* garten(b) {
  const r = b.r, gr = ['#ffffff', '#f4ffd8', '#e2f0c0', '#fff0c0'], f = () => gr[r() * 4 | 0];
  // Baummieter in den Fenstern: örtliche Lage der leeren Öffnungen auf der Nordseite, dazu zwei im Süden
  for (const [x, y, z, d] of [[4.9, 18.9, -31.5, -1], [-3.55, 18.8, -31.5, -1], [-11.9, 18.55, 31.35, 1], [10.78, 21.8, 31.35, 1]]) { b.box('holz', x, y - .02, z - d * .32, 1.1, .3, .5, '#5a4433'); b.stab('holz', [x, y + .1, z - d * .25], [x + .1, y + .9, z + d * .35], .05, '#77604a', 5, .035); b.stab('holz', [x + .1, y + .9, z + d * .35], [x + .05, y + 2.1, z + d * .6], .035, '#77604a', 4, .02); for (let i = 0; i < 4; i++) b.ballen(x + (r() - .5) * 1.1, y + 1.7 + r() * 1.3, z + d * (.55 + r() * .3), .55, .45, 13, .24, f()); yield; } yield;
  // Halle: Birken und Büsche auf den Terrassenstreifen
  for (let i = 0; i < 8; i++) { const z = -12.6 + i * 3.5 + r() * .8; b.baum(11.4 + r() * 1, 24.85, z, 2.2 + r() * 2.4, 1.6 + r() * .8, f(), 34); if (i % 2) b.baum(-12.4 - r() * 1, 24.85, z + 1, 2 + r() * 2.6, 1.6 + r() * .9, f(), 34); b.busch(-11.4 - r() * 2.6, 24.85, z - .8, 1.2 + r(), .8 + r() * .5, f(), 14); b.busch(9.9 + r() * 3, 24.85, z + 1.4, 1 + r(), .7 + r() * .4, f(), 12); } yield;
  // Südostterrasse
  for (const [x, z, h] of [[28.6, 29.9, 2.4], [25.2, 30.1, 1.8], [24, 27.2, 1.4]]) b.baum(x, 24.85, z, h, h * .75, f(), 34); for (let i = 0; i < 8; i++) b.busch(23.6 + r() * 5.8, 24.85, 26.8 + r() * 4, .9 + r() * .8, .6 + r() * .6, f(), 11);
  b.gelaender([[22.9, 31.1], [26.5, 31.1], [29.85, 31.1], [29.85, 27.4], [29.85, 23.8]], 25.25, { welle: .16, feld: 1.8, sperre: false }); b.gelaender([[29.85, 23.8], [22.95, 23.8]], 25.25, { welle: .12, feld: 1.8, sperre: false }); yield;
  // Südwestterrasse
  for (const [x, z, h] of [[-16.6, 30.2, 2.2], [-12.4, 30.4, 1.9]]) b.baum(x, 24.95, z, h, h * .8, f(), 32); for (let i = 0; i < 5; i++) b.busch(-17.2 + r() * 5, 24.95, 29.4 + r() * 1.4, .9 + r() * .5, .6 + r() * .4, f(), 11); b.gelaender([[-17.7, 31.15], [-14.5, 31.15], [-11.2, 31.15]], 25.4, { welle: .14, kreuz: true, sperre: false });
  // Nordterrassen
  for (const [x, z, h] of [[17.6, -30.4, 1.9], [-23, -30.2, 2.2], [-27.4, -29, 1.7]]) b.baum(x, 24.95, z, h, h * .8, f(), 32); for (let i = 0; i < 6; i++) { b.busch(-28 + r() * 6, 24.95, -30.6 + r() * 3, 1 + r() * .7, .7 + r() * .5, f(), 11); } b.busch(15, 24.95, -30.6, 1.2, .8, f(), 12);
  b.gelaender([[-28.2, -23.95], [-28.2, -27.6], [-28.2, -31.25], [-24.8, -31.25], [-21.4, -31.25]], 25.3, { welle: .16, feld: 1.8, sperre: false }); b.gelaender([[13.4, -31.25], [16.4, -31.25], [19.3, -31.25]], 25.5, { welle: .18, sperre: false });
  // Büschel und kleine Bäume auf den Hauptdächern
  for (let i = 0; i < 34; i++) { const n = r() < .5, x = n ? -16 + r() * 12 : 5 + r() * 13, z = r() < .5 ? 24.4 + r() * 6 : -30.6 + r() * 6; if (z > 0 && x < -11 && z > 26.4 || z < 0 && x > 12.8) continue; b.halme(x, D, z, .5 + r() * .3, ['#a9b56a', '#c2bd7c', '#8fa04f'][i % 3], 4); } yield;
  for (const [x, z, h] of [[-8, 25, 2.6], [15.5, 25.2, 2.2], [8.5, -30, 1.9], [-14, -30, 2.4], [-24, 25.4, 0]]) if (h) b.baum(x, D, z, h, h * .7, f(), 32); b.baum(-26.4, 34.6, 25.4, 2.1, 1.7, f(), 30); b.busch(-22.6, 34.6, 24.8, 1.6, 1, f(), 14);
  // Bänke, Liegewiese, Teleskop
  for (const [x, z, y, a] of [[8, 25, D, 0], [-6, -30.4, D, PI], [26.4, 25.9, 24.9, 0], [-1.6, 5, 24.79, PI / 2], [-13.8, 28.9, 25, 0]]) { const c = Math.cos(a), s = Math.sin(a); for (const q of [-.16, 0, .16]) b.box('holz', x + s * q, y + .42, z + c * q, 1.7, .05, .13, [R, G, B][(q + .16) * 6.3 | 0] ?? '#b08a5c', { rot: a, unten: true }); for (const q of [-.65, .65]) b.box('keramik', x + c * q, y, z - s * q, .1, .42, .42, '#3a3836', { rot: a }); b.kasten(x, z, 1.7, .5, y - .5, y + .45, { rot: a, walkable: true }); } yield;
  const tx = 3.3, tz = -24.6, ty = 30.33; b.stab('metall', [tx, ty, tz], [tx, ty + 1.25, tz], .06, '#3a3836', 8); b.stab('keramik', [tx - .1, ty + 1.2, tz - .35], [tx + .12, ty + 1.5, tz + .5], .11, '#e8e8e4', 10); b.stab('gold', [tx + .12, ty + 1.5, tz + .5], [tx + .14, ty + 1.53, tz + .58], .13, '#fff', 10); b.kreis(tx, tz, .2, ty - .3, ty + 1.4);
}

/** Kollision: Baukörper mit begehbaren Dächern, Brüstungen, Aufgänge */
function koerper(b) {
  // Seit das Haus hohl ist, sind Dächer Platten: y1 bzw. top wie immer, u = Unterseite. Außenwände, Decken und Treppen trägt schule/haus.js ein.
  const k = (p, u, y, o) => b.poly3(p, u, y, { walkable: true, kind: 'dach', ...o }), rampe = (f) => ({ top: (X, Z) => { const [x, z] = b.l(X, Z); return f(x, z); } }), w = WENDEL, wr = w.r + .06;
  /** Platte mit rechteckigem Loch */
  const mit = (x0, z0, x1, z1, [a, c, d, e], u, y) => { for (const q of [RE(x0, z0, x1, c), RE(x0, c, a, e), RE(d, c, x1, e), RE(x0, e, x1, z1)]) if (q[1][0] - q[0][0] > .02 && q[2][1] - q[1][1] > .02) k(q, u, y); };
  k(RE(-17.86, 23.54, -11.1, 26.6), 27.5, D); mit(-11.1, 23.54, 19.43, 31.35, [-2.01, 25.62, 3.98, 31.35], 27.5, D); { const q = KUPPEL; for (const p of [[[-2.01, 25.62], q[3], q[4]], [q[2], [3.98, 25.62], q[1]], [q[0], [3.98, 31.35], q[7]], [[-2.01, 31.35], q[5], q[6]]]) k(p, 27.5, D); } // Zwickel ums Achteck der Kuppel
  k(RE(19.43, 23.54, 22.76, 28), 27.5, D); mit(-28.42, 23.54, -17.86, 28.13, [WESTAUS.x0, WESTAUS.z0, WESTAUS.x1, 28.13], 34, 34.63); k(RE(-28.42, 28.13, -21.39, 31.35), 34, 34.63); k(RE(-21.39, 28.13, -17.87, 31.35), 36.1, 36.6); k(RE(-17.87, 26.6, -11.1, 31.35), 24.2, 25); k(RE(19.43, 28, 22.73, 31.35), 27.5, 30.95); k(RE(22.73, 23.54, 30.1, 31.35), 24.2, 24.9);
  mit(-21.25, -31.49, -2.34, -23.69, [-21.25, -31.49, -17.83, -25.7], 27.5, D); k(RE(-21.25, -31.49, -17.83, -25.7), 30.15, 30.8); mit(-2.46, -31.49, 4.02, -23.69, [w.x - wr, w.z - wr, w.x + wr, w.z + wr], 29.98, 30.33); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k([[w.x + i * wr, w.z + j * wr], [w.x + i * wr * .41, w.z + j * wr], [w.x + i * wr, w.z + j * wr * .41]], 29.98, 30.33);
  k(RE(4.02, -31.49, 13.17, -23.69), 27.5, D); k(RE(13.17, -26.5, 19.5, -23.69), 27.5, D); k(RE(13.17, -31.49, 19.5, -26.5), 24.2, 25); k(RE(-28.42, -31.49, -21.25, -23.69), 24.2, 24.98); k([[19.5, -31.49], [27.88, -31.49], [30.14, -29.2], [30.13, -26], [27.8, -23.7], [19.5, -23.7]], 30.8, 31.29);
  k(RE(-3.63, -23.69, 2.33, 23.54), 24.2, 24.79); k(RE(2.33, -14.67, 8.55, 14.5), 24.5, 26.95, rampe((x) => 24.79 + (x - 2.29) / 6.26 * 2.16)); k(RE(-9.72, -14.67, -3.63, 14.5), 24.5, 26.95, rampe((x) => 24.79 + (-3.62 - x) / 6.1 * 2.16)); k(RE(8.55, -14.67, 13.42, 14.5), 24.2, 24.89); k(RE(-14.76, -14.67, -9.72, 14.5), 24.2, 24.89);
  b.kreis(.99, 28.49, 3.1, 31, 35.5); b.kreis(26.24, -27.61, 3.9, 31.2, 38.6);
  // Brüstungen
  const br = (p, y, h = 1) => { for (let i = 1; i < p.length; i++) b.mauer(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], .34, y - .2, y + h); };
  br([[-11.1, 26.8], [-11.1, 31.2], [19.43, 31.2]], D, 1.1); br([[-17.7, 26.6], [-12, 26.6]], D); br([[-17.8, 23.7], [-3.6, 23.7]], D); br([[-1.9, 23.7], [22.6, 23.7]], D); br([[22.6, 25.6], [22.6, 28]], D); br([[-28.25, 31.2], [-28.25, 23.7], [-17.95, 23.7], [-17.95, 28]], 34.63); br([[-28.25, 31.2], [-21.4, 31.2]], 34.63);
  br([[-17.75, 31.2], [-11.1, 31.2]], 25, 1.4); br([[22.8, 31.2], [29.95, 31.2], [29.95, 23.7], [22.8, 23.7]], 24.9, 1.4);
  br([[-17.8, -31.3], [-2.4, -31.3]], D); br([[-21.1, -23.85], [-3.6, -23.85]], D); br([[4.1, -31.3], [13.05, -31.3], [13.05, -26.6], [19.4, -26.6]], D); br([[4.1, -23.85], [19.4, -23.85]], D); br([[-2.2, -31.3], [3.9, -31.3], [3.9, -23.85], [-2.2, -23.85]], 30.33, .8); br([[-2.2, -25.7], [-2.2, -31.3]], 30.33, .8);
  br([[-21.4, -31.3], [-28.25, -31.3], [-28.25, -23.85], [-21.4, -23.85]], 24.98, 1.4); br([[13.3, -31.3], [19.4, -31.3]], 25, 1.5); br([[19.65, -31.3], [27.8, -31.3], [29.95, -29.1], [29.95, -26.1], [27.7, -23.85], [19.65, -23.85]], 31.29, .8); br([[19.65, -31.3], [19.65, -25.5]], 31.29, .8);
  br([[13.25, 14.3], [13.25, -14.5]], 24.89, 1.3); br([[-14.6, -14.5], [-14.6, 14.3]], 24.89, 1.3); br([[2.33, 14.3], [13.25, 14.3]], 24.79, 2.6); br([[-14.6, 14.3], [-3.63, 14.3]], 24.79, 2.6); br([[2.33, -14.5], [13.25, -14.5]], 24.79, 2.6); br([[-14.6, -14.5], [-3.63, -14.5]], 24.79, 2.6); for (const x of [-3.5, 2.2]) { br([[x, 14.5], [x, 23.5]], 24.79, .6); br([[x, -14.6], [x, -23.6]], 24.79, .6); }
  // Aufgänge
  const auf = (x, z, y) => () => b.setze(x, z, 0, y); b.tu(1, 33.2, 13, 'Aufs Dach der Schule', auf(6.5, 27, D)); b.tu(.85, -33.6, b.h(.8, -33.5) + .3, 'Aufs Dach der Schule', () => b.setze(-6.5, -27, PI, D));
  b.tu(3.3, -24.6, 30.33, 'Durchs Schulteleskop schauen', () => b.ctx.ui?.subtitle?.('Teleskop', { de: ['Mond: noch da.', 'Man sieht die Schlosskirche. Und jemanden, der beim Bäcker drängelt.', 'Saturn hat Ringe. Die Schule hat Kuppeln. Unentschieden.', 'Alles blau. Ach so, das ist die Kuppel.'][Math.random() * 4 | 0] }, 3800), { r: 1.4 });
}

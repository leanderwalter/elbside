// Bahnsteige am Hauptbahnhof: Schwingendächer, Treppen zur Unterführung, Aufzüge, Bänke, Anzeiger, Uhren. Die Bahnsteigplatten selbst kommen aus rail.json (roads/world).
import { Bau, lerp } from './lib-osten.js';
import { stoffe, nachtLicht, Uhren, sitzbank, eimer, tafelBox, gelaender, lichtflecken, THREE, RY, A, R, TIEFE, stoffeS } from './lib-osten-stoff.js';

const NORM = { 1: 9.1, '2;3': 9.91, 4: 9.8, '5;6': 9.08 };
/** Oberkante eines Bahnsteigs aus den Gleisdaten (folgt also späteren Korrekturen) */
export const kante = (world, ref) => { const p = (world.rail?.platforms ?? []).find((q) => q.ref === ref && /Wittenberg Hbf/.test(q.n ?? '')); return p ? p.y + (p.h ?? .55) : NORM[ref]; };

/** Treppenloch (Blick in die Tiefe per Shader) mit Kragen, Geländer, Körper. Abstieg in Richtung +x des Rahmens: s0 Kopf, s1 Ende */
export function treppenloch(b, K, loecher, s0, s1, v0, v1, y, { rand = '#b9b6ad', gel = true, w = 0, zu = true } = {}) {
  const c = Math.cos(w), s = Math.sin(w), o = b.welt(s0, y + .02, v0), P = (x, z) => [s0 + x * c - z * s, v0 + x * s + z * c], L = s1 - s0, B = v1 - v0;
  loecher.push({ e: [[0, 0], [L, 0], [L, B], [0, B]].map(([x, z]) => { const p = P(x, z); return b.welt(p[0], y + .02, p[1]); }), o, m: [c, s, L, B] });
  const kiste = (x0, z0, x1, z1, y0, y1) => { const q = P(x0, z0); b.in(q[0], 0, q[1], -w, () => b.box(0, y0, 0, x1 - x0, y1, z1 - z0, 'y')); }; b.use('beton', rand); kiste(-.02, -.22, L + .22, 0, y - .3, y + .16); kiste(-.02, B, L + .22, B + .22, y - .3, y + .16); kiste(L, 0, L + .22, B, y - .3, y + .16);
  b.use('boden', '#e9e6da'); kiste(-.42, 0, -.02, B, y - .1, y + .006);
  if (gel) gelaender(b, [P(-.05, -.11), P(L + .11, -.11), P(L + .11, B + .11), P(-.05, B + .11)], y + .1, { h: .98, q: 3 });
  if (zu) { const q = [[-.02, -.24], [L + .24, -.24], [L + .24, B + .24], [-.02, B + .24]].flatMap(([x, z]) => R.w(...P(x, z))); K.push({ type: 'poly', pts: [...q], y0: y - 2, y1: y + 1.1, kind: 'rail' }); }
}
/** Mesh aller Treppenlöcher eines Wahrzeichens */
export function lochMesh(loecher, M) {
  const p = [], n = [], o = [], m = []; for (const l of loecher) for (const i of [0, 2, 1, 0, 3, 2]) { p.push(...l.e[i]); n.push(0, 1, 0); o.push(...l.o); m.push(...l.m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('o', new THREE.Float32BufferAttribute(o, 3)); g.setAttribute('m', new THREE.Float32BufferAttribute(m, 4)); const q = new THREE.Mesh(g, M.tunnel); q.name = 'tunnel'; q.userData.far = false; q.userData.maxDist = 400; q.castShadow = false; q.receiveShadow = true; return q;
}

const ZIELE = [['Gleis 1', 60.2, 18.8, '1'], ['Gleis 2 und 3', 60, 37.8, '2;3'], ['Gleis 4', 60, 55.3, '4'], ['Gleis 5 und 6', 60, 88, '5;6'], ['Vorplatz und Busse', 62.6, 9.2, null]];
/** Durch die Unterführung: fragt nach dem Ziel, blendet ab, setzt die Figur an den anderen Treppenkopf. von = Nummer in ZIELE */
async function hindurch(ctx, von) {
  const { ui, player, world, audio } = ctx, z = ZIELE.map((q, i) => [q, i]).filter(([, i]) => i !== von); if (hindurch.an) return; hindurch.an = true;
  try { const k = await ui.dialog({ name: { de: 'Unterführung' }, text: { de: 'Kühl, gefliest, mit Echo. Wo willst du wieder hoch?' }, options: [...z.map(([q]) => ({ de: q[0] })), { de: 'Doch nicht' }] }); if (!(k >= 0) || k >= z.length) return;
    const [[, s, v, ref]] = z[k]; await ui.fade(true, 350); audio?.play?.('step', { vol: .5 }); const [x, zz] = R.w(s, v), y = ref ? kante(world, ref) : world.height(x, zz) + .1; player.teleport(x, zz, RY + Math.PI / 2, Math.max(y, world.height(x, zz)) + .02); await new Promise((r) => setTimeout(r, 450)); await ui.fade(false, 450); ctx.bus.emit('hbf:unterfuehrung', { ziel: ref ?? 'vorplatz' }); } finally { hindurch.an = false; }
}
export function treppenKopf(ctx, von, s, v, y) { const [x, z] = R.w(s, v); ctx.interact?.add({ x, z, y, r: 2.1, key: 'use', label: { de: 'Runter in die Unterführung' }, action: () => hindurch(ctx, von) }); }

/** Schwingendach: Mitte v, von s0 bis s1, Bahnsteigoberkante top. frei(s, v) = hier darf eine Stütze stehen */
function dach(b, K, v, s0, s1, top, { halb = 4.5, spur = 1.45, frei = () => true } = {}) {
  const T = top + 3.55, n = 7, bogen = (g) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [g * lerp(spur + .17, halb, t), T + .58 * Math.sin(t * 1.9) - .05 * t]; }), R1 = bogen(1), L1 = bogen(-1).reverse(), T1 = Array.from({ length: 9 }, (_, i) => { const w = Math.PI * (1 - i / 8); return [Math.cos(w) * (spur - .16), T + .03 + Math.sin(w) * .34]; }), runter = (p, d) => p.map(([z, y]) => [z, y - d]).reverse();
  b.in(0, 0, v, 0, () => {
    b.use('blech', '#9aa3a7'); for (const p of [R1, L1, T1]) b.zug(p, s0, s1, { rund: true }); b.use('unten', '#5b6368'); for (const p of [R1, L1, T1]) b.zug(runter(p, .05), s0 + .02, s1 - .02, { rund: true });
    b.use('lack', '#3b4247'); for (const g of [-1, 1]) { const z = g * halb, y = R1[n][1]; b.box(s0, y - .13, Math.min(z, z + g * .05), s1, y + .03, Math.max(z, z + g * .05)); } // Traufkante
    b.use('glas').quad([s0, T + .02, spur + .17], [s1, T + .02, spur + .17], [s1, T + .03, spur - .16], [s0, T + .03, spur - .16]).quad([s0, T + .03, -spur + .16], [s1, T + .03, -spur + .16], [s1, T + .02, -spur - .17], [s0, T + .02, -spur - .17]);
    // Rippen
    const rippe = (s, p, h) => { for (let i = 1; i < p.length; i++) { const [za, ya] = p[i - 1], [zb, yb] = p[i], a = .045, k0 = ya - .05, k1 = yb - .05; b.quad([s + a, k0 - h, za], [s + a, k1 - h, zb], [s + a, k1, zb], [s + a, k0, za]).quad([s - a, k1 - h, zb], [s - a, k0 - h, za], [s - a, k0, za], [s - a, k1, zb]).quad([s - a, k0 - h, za], [s - a, k1 - h, zb], [s + a, k1 - h, zb], [s + a, k0 - h, za]); } };
    const N = Math.round((s1 - s0 - .3) / 2.95), W = (p) => [p[0], p[2], p[4], p[7]]; b.use('lack', '#454d52'); for (let i = 0; i <= N; i++) { const s = s0 + .15 + (s1 - s0 - .3) * i / N; rippe(s, W(R1), .17); rippe(s, W(L1.slice().reverse()).reverse(), .17); rippe(s, [T1[0], T1[2], T1[4], T1[6], T1[8]], .1); }
    // Längsträger mit Flansch, Stützen aus zwei Profilen
    for (const z of [-spur, spur]) { b.use('lack', '#434b50').box(s0, T - .36, z - .05, s1, T + .02, z + .05).box(s0, T - .4, z - .12, s1, T - .36, z + .12).box(s0, T - .02, z - .12, s1, T + .02, z + .12, 'Y'); }
    const Z = Math.round((s1 - s0 - 3) / 5.9); for (let i = 0; i <= Z; i++) { const s = s0 + 1.5 + (s1 - s0 - 3) * i / Z; for (const z of [-spur, spur]) { if (!frei(s, v + z)) continue; b.use('lack', '#454d52').box(s - .15, top - .3, z - .09, s - .06, T - .4, z + .09, 'yY').box(s + .06, top - .3, z - .09, s + .15, T - .4, z + .09, 'yY').box(s - .2, top - .1, z - .17, s + .2, top + .03, z + .17, 'y'); const g = Math.sign(z); b.stab([s, T - .75, z + g * .09], [s, T + .22, z + g * 1.5], .035, .035, 5, false); const [x, zz] = R.w(s, v + z); K.push({ type: 'circle', x, z: zz, r: .2, y0: top - 1, y1: T, kind: 'post' }); } if (frei(s, v)) b.use('lack', '#454d52').box(s - .05, T - .34, -spur, s + .05, T - .22, spur, 'zZ'); }
    // Leuchtbänder
    for (let s = s0 + 1.2; s < s1 - 2; s += 2.95) for (const g of [-1, 1]) { b.use('lack', '#c9cdce').box(s, T - .36, g * (spur + .3) - .07, s + 1.55, T - .27, g * (spur + .3) + .07, 'y'); b.use('lampe').quad([s + .03, T - .365, g * (spur + .3) - .055], [s + 1.52, T - .365, g * (spur + .3) - .055], [s + 1.52, T - .365, g * (spur + .3) + .055], [s + .03, T - .365, g * (spur + .3) + .055]); }
    for (const s of [s0, s1]) { b.use('lack', '#3b4247').box(s - .04, T - .06, -spur - .15, s + .04, T + .06, spur + .15); }
  });
  K.push({ type: 'poly', pts: R.box(s0, v - halb, s1, v + halb), y0: T - .1, y1: T + .45, walkable: true, kind: 'roof', top: (x, z) => { const d = Math.abs(R.l(x, z)[1] - v); return d < spur ? T + .3 : T + .58 * Math.sin(Math.min(1, (d - spur) / (halb - spur)) * 1.9); } });
}
/** Gläserner Aufzug */
function aufzug(b, f, K, s0, s1, v0, v1, y, h = 3.35) {
  b.use('lack', '#5a6267'); for (const [s, v] of [[s0, v0], [s1, v0], [s0, v1], [s1, v1]]) b.box(s - .07, y - .3, v - .07, s + .07, y + h, v + .07, 'yY'); for (const q of [.02, 1.15, 2.3, h - .14]) for (const [a, c, d, e] of [[s0, v0, s1, v0], [s0, v1, s1, v1], [s0, v0, s0, v1], [s1, v0, s1, v1]]) b.box(Math.min(a, d) - .045, y + q, Math.min(c, e) - .045, Math.max(a, d) + .045, y + q + .1, Math.max(c, e) + .045); b.use('lack', '#474e52').box(s0 - .15, y + h, v0 - .15, s1 + .15, y + h + .16, v1 + .15);
  b.use('glas').scheibe(0, 0, 0, 0, 0); for (const [a, c, d, e] of [[s0, v1, s1, v1], [s1, v0, s0, v0], [s1, v1, s1, v0]]) b.kante(a, c, d, e, (_, w) => b.scheibe(.07, y + .1, w - .07, y + h - .1, 0));
  b.kante(s0, v0, s0, v1, (_, w) => { b.use('lack', '#a7aeb0').box(.1, y, -.03, w - .1, y + 2.3, .03, 'yz'); b.use('lack', '#6b7276').box(w / 2 - .01, y, .03, w / 2 + .01, y + 2.3, .035, 'z').box(w - .32, y + 1, .03, w - .2, y + 1.25, .06, 'z'); b.use('schild').bild(f.aufzug, w / 2, y + 2.55, .06, .55, .55); }); K.push({ type: 'poly', pts: R.box(s0 - .1, v0 - .1, s1 + .1, v1 + .1), y0: y - 1, y1: y + h, kind: 'wall' });
}

export default {
  id: 'hbf_bahnsteige', x: R.w(70, 48)[0], z: R.w(70, 48)[1], radius: 60,
  *build(ctx) {
    const M = yield* stoffeS(), f = M.feld, { world } = ctx, b = new Bau(...A, RY), K = [], uhren = new Uhren(), loch = [], y1 = kante(world, '1'), y2 = kante(world, '2;3'), y4 = kante(world, '4'), y5 = kante(world, '5;6');
    // [s0, s1, v0, v1, y, Dachmitte, Nummer in ZIELE]
    const S = [[61.4, 71.9, 17.45, 20.15, y1, 0, 0], [61.3, 69.8, 36.45, 39.15, y2, 0, 1], [61.3, 69.8, 53.95, 56.65, y4, 0, 2], [61.3, 69.9, 86.6, 89.4, y5, 0, 3]];
    for (const [s0, s1, v0, v1, y, , nr] of S) { treppenloch(b, K, loch, s0, s1, v0, v1, y); treppenKopf(ctx, nr, s0 - .7, (v0 + v1) / 2, y); b.in(s0 - .05, 0, (v0 + v1) / 2, -Math.PI / 2, () => { tafelBox(b, f.treppe, 0, y + 2.55, 0, .95, .48, .1, '#10205f'); b.use('lack', '#5a6267'); for (const x of [-.35, .35]) b.box(x - .02, y + 3.03, -.02, x + .02, y + 3.3, .02, 'yY'); }); } yield;
    const belegt = (s, v) => S.some(([a, c, d, e]) => s > a - .6 && s < c + .5 && v > d - .5 && v < e + .5) || s > 77.6 && s < 81.4 && [[17.3, 20.2], [36.3, 39.2], [53.9, 56.9]].some(([d, e]) => v > d - .4 && v < e + .4), frei = (s, v) => !belegt(s, v);
    dach(b, K, 20.95, 48.5, 114.9, y1, { halb: 3.45, spur: 1.35, frei }); yield; dach(b, K, 38.4, 3.4, 132.7, y2, { frei }); yield; dach(b, K, 55.2, 36.8, 103, y4, { halb: 4.3, frei }); yield;
    aufzug(b, f, K, 78.1, 81, 17.35, 20.15, y1, 3.1); aufzug(b, f, K, 78, 80.9, 36.4, 39.1, y2, 3.1); aufzug(b, f, K, 78, 80.9, 54, 56.8, y4, 3.1); yield; aufzug(b, f, K, 78.2, 81, 86.7, 89.4, y5, 3.5);
    // Flachdach an Gleis 5/6 und Blechdach zum Parkplatz
    { const y = y5; b.use('lack', '#e7e9e8').box(50, y + 3.05, 85.7, 78, y + 3.45, 90.4); b.use('lack', '#5a6267'); for (let s = 51.5; s < 78; s += 5) for (const v of [86.15, 90]) { b.box(s - .08, y - .3, v - .08, s + .08, y + 3.05, v + .08, 'yY'); const [x, z] = R.w(s, v); K.push({ type: 'circle', x, z, r: .16, y0: y - 1, y1: y + 3.4, kind: 'post' }); } b.use('lampe'); for (let s = 52; s < 77; s += 4) b.box(s, y + 3.035, 88, s + 1.5, y + 3.06, 88.14, 'Y'); K.push({ type: 'poly', pts: R.box(50, 85.7, 78, 90.4), y0: y + 3, y1: y + 3.45, walkable: true, kind: 'roof' });
      const g = (s, v) => world.height(...R.w(s, v)); b.use('blech', '#a5adaf').box(68, 12.35, 59.9, 78.3, 12.5, 75); b.use('lack', '#454d52').box(68, 12.1, 59.9, 78.3, 12.35, 60.05).box(68, 12.1, 74.85, 78.3, 12.35, 75); for (const s of [68.5, 73.1, 77.8]) for (const v of [60.4, 67.4, 74.4]) b.box(s - .07, g(s, v) - .3, v - .07, s + .07, 12.35, v + .07, 'yY'); K.push({ type: 'poly', pts: R.box(68, 59.9, 78.3, 75), y0: 12.1, y1: 12.5, walkable: true, kind: 'roof' }); }
    // --- Ausstattung je Bahnsteig: Dachbereich, Mitte v, Oberkante, Gleise an der Nordwest- und Südostseite ---
    const bank = (s, v, y, w) => { if (belegt(s - 1.4, v) || belegt(s + 1.4, v)) return; sitzbank(b, s, y, v, w, 5); K.push({ type: 'poly', pts: R.box(s - 1.4, v - .35, s + 1.4, v + .4), y0: y - 1, y1: y + .45, walkable: true, kind: 'bench' }); };
    const ausstatten = function* (s0, s1, v, y, gl, spur, wand) {
      let i = 0; for (let s = s0 + 7; s < s1 - 4; s += 11.8, i++) { if (wand) bank(s, v - spur + .55, y, 0); else { bank(s, v - .28, y, Math.PI); bank(s, v + .28, y, 0); } if (i % 2 && frei(s + 2.6, v)) eimer(b, s + 2.6, y, v); yield; } yield;
      const T = y + 3.55, haengt = (x, h) => { b.use('lack', '#5a6267'); for (const q of [-x, x]) b.box(q - .018, h, -.018, q + .018, T - .1, .018, 'yY'); };
      for (let s = s0 + 13; s < s1 - 6; s += 23.5) for (const g of [-1, 1]) b.in(s, 0, v + g * (spur + .9), 0, () => { haengt(1.3, y + 3.02); tafelBox(b, f.name, 0, y + 2.6, 0, 3.4, .42, .1, '#10205f'); });
      for (const t of [.2, .62]) { const s = lerp(s0, s1, t); for (const g of [-1, 1]) b.in(s, 0, v + g * (spur + 1), -Math.PI / 2, () => { const k = gl[g < 0 ? 0 : 1]; if (!k) return; haengt(.7, y + 3.05); tafelBox(b, f['zug' + k], 0, y + 2.5, 0, 1.75, .55, .16, '#0b153f'); }); }
      for (const t of [.33, .8]) { const s = lerp(s0, s1, t); if (!frei(s, v)) continue; b.in(s, 0, v, -Math.PI / 2, () => { haengt(.02, y + 3.2); b.use('lack', '#33383c').in(0, y + 2.85, 0, 0, () => b.stab([0, 0, -.1], [0, 0, .1], .38, .38, 20)); b.use('schild').bild(f.uhr, 0, y + 2.49, .106, .72, .72); uhren.neu(b, 0, y + 2.85, .11, .36); b.in(0, y, 0, Math.PI, () => { b.use('schild').bild(f.uhr, 0, 2.49, .106, .72, .72); uhren.neu(b, 0, 2.85, .11, .36); }); }); }
      for (const [t, bild] of [[.12, 'gelb'], [.5, 'weiss'], [.74, 'gelb']]) { const s = lerp(s0, s1, t); if (!frei(s, v)) continue; b.in(s, 0, v, -Math.PI / 2, () => { b.use('lack', '#c9cbc8').box(-.52, y + .65, -.06, .52, y + 2.05, .06); for (const x of [-.46, .46]) b.box(x - .03, y - .1, -.03, x + .03, y + .65, .03, 'yY'); for (const w of [0, Math.PI]) b.in(0, 0, 0, w, () => b.use('schild').bild(f[bild], -.24, y + .74, .07, .42, 1.22).bild(f[bild === 'gelb' ? 'weiss' : 'gelb'], .24, y + .74, .07, .42, 1.22)); }); const p = R.box(s - .1, v - .55, s + .1, v + .55); K.push({ type: 'poly', pts: p, y0: y - 1, y1: y + 2, kind: 'sign' }); } yield;
      let w = 0; for (const t of [.28, .56, .9]) { const s = lerp(s0, s1, t); if (!frei(s, v) || !frei(s, v + .7)) continue; const n = ['w1', 'w2', 'w3'][w++ % 3], n2 = ['w3', 'w1', 'w2'][w % 3]; b.in(s, 0, v, 0, () => { tafelBox(b, f[n], 0, y + .35, 0, 1.25, 1.8, .16, '#8d2a22', false, f[n2]); b.use('lack', '#8d2a22').box(-.5, y - .1, -.05, -.4, y + .35, .05, 'yY').box(.4, y - .1, -.05, .5, y + .35, .05, 'yY'); }); K.push({ type: 'poly', pts: R.box(s - .65, v - .12, s + .65, v + .12), y0: y - 1, y1: y + 2.1, kind: 'sign' }); }
      'ABCDEF'.split('').forEach((q, i) => { const s = lerp(s0 + 3, s1 - 3, i / 5); for (const g of [-1, 1]) b.in(s, 0, v + g * (spur + 2.2), -Math.PI / 2, () => { b.use('lack', '#5a6267').box(-.018, y + 3.35, -.018, .018, T + .3, .018, 'yY'); tafelBox(b, f['ab' + q], 0, y + 2.85, 0, .5, .5, .08, '#10205f'); }); });
      if (gl) for (const t of [.05, .95]) { const s = lerp(s0, s1, t); [-1, 1].forEach((g, i) => { if (gl[i]) b.in(s, 0, v + g * (spur + .9), -Math.PI / 2, () => { haengt(.02, y + 3.2); tafelBox(b, f['gl' + gl[i]], 0, y + 2.6, 0, .6, .6, .1, '#10205f'); }); }); }
      // Windschutz aus Glas
      for (const t of wand ? [.72] : [.16, .86]) { const s = lerp(s0, s1, t); if (!frei(s, v) || !frei(s + 3, v)) continue; const q = wand ? v - spur - .5 : v; b.use('lack', '#5a6267'); for (const [x, z] of [[-2, 0], [0, 0], [2, 0], [-2, 1.1], [2, 1.1]]) b.box(s + x - .035, y - .1, q + z - .035, s + x + .035, y + 2.3, q + z + .035, 'yY'); b.box(s - 2, y + 2.25, q - .035, s + 2, y + 2.32, q + .035).box(s - 2.035, y + 2.25, q, s - 1.965, y + 2.32, q + 1.1).box(s + 1.965, y + 2.25, q, s + 2.035, y + 2.32, q + 1.1); b.use('glas').quad([s - 2, y + .12, q], [s + 2, y + .12, q], [s + 2, y + 2.25, q], [s - 2, y + 2.25, q]).quad([s - 2, y + .12, q + 1.1], [s - 2, y + .12, q], [s - 2, y + 2.25, q], [s - 2, y + 2.25, q + 1.1]).quad([s + 2, y + .12, q], [s + 2, y + .12, q + 1.1], [s + 2, y + 2.25, q + 1.1], [s + 2, y + 2.25, q]); K.push({ type: 'poly', pts: R.box(s - 2, q - .05, s + 2, q + .05), y0: y - 1, y1: y + 2.3, kind: 'wall' }); }
    };
    yield* ausstatten(48.5, 114.9, 20.95, y1, [null, '1'], 1.35, true); yield; yield* ausstatten(3.4, 132.7, 38.4, y2, ['2', '3'], 1.45); yield; yield* ausstatten(36.8, 103, 55.2, y4, ['4', '4'], 1.45); yield;
    { const y = y5; sitzbank(b, 56, y, 87.6, Math.PI, 5); sitzbank(b, 56, y, 88.2, 0, 5); sitzbank(b, 74.5, y, 88.2, 0, 4); eimer(b, 59, y, 88); b.in(53, 0, 88, 0, () => tafelBox(b, f.name, 0, y + 2.5, 0, 3.4, .42, .1, '#10205f')); b.in(58.6, 0, 86.4, -Math.PI / 2, () => tafelBox(b, f.zug5, 0, y + 2.45, 0, 1.75, .55, .16, '#0b153f')); } yield;
    // Warnschilder an den Dachenden
    for (const [s, v, y] of [[114.9, 23.2, y1], [3.4, 41.6, y2], [132.7, 41.6, y2], [36.8, 58.2, y4], [103, 58.2, y4]]) b.in(s, 0, v, (s < 60 ? -1 : 1) * Math.PI / 2, () => b.use('schild').bild(f.warn, 0, y + 3.25, .08, .62, .58));
    const g = yield* b.fertigS(M, { schild: { flood: .7, maxDist: 420 }, lampe: { flood: 1, noShadow: true, maxDist: 500 }, balken: { maxDist: 260, far: false }, glas: { far: false }, boden: { maxDist: 200, far: false } }); yield; g.name = 'hbf_bahnsteige'; g.add(lochMesh(loch, M)); yield; g.add(lichtflecken([[48, 17.4, 115.5, 24.6, y1 + .03, 1.6], [2.5, 34.3, 133.5, 42.4, y2 + .03, 1.6], [36, 52.3, 104, 57.8, y4 + .03, 1.6], [49, 85.6, 79, 92.6, y5 + .03, 1.6]])); yield; uhren.fertig(g); yield;
    return { object3d: g, colliders: K, update: (dt, c, d) => { nachtLicht(c.sky.night); if (d < 200) uhren.stell(c.sky.hour); }, spots: { gleis2: { x: R.w(50, 36)[0], z: R.w(50, 36)[1], y: y2, heading: RY }, gleis4: { x: R.w(48, 53.8)[0], z: R.w(48, 53.8)[1], y: y4, heading: RY }, gleis5: { x: R.w(54, 91.6)[0], z: R.w(54, 91.6)[1], y: y5, heading: RY + Math.PI } } };
  },
};

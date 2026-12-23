// Alle Tierarten: Knochen, Form, Maße, Tempo. Knochen Vögel: 0 Rumpf 1 Hals 2 Hals oben 3 Kopf 4 Unterschnabel 5 Schwanz 6/7 Flügel angelegt L/R 8/9 Flügel L (Arm, Hand) 10/11 R 12/13 Bein L 14/15 Bein R.
// Vierbeiner: 0 Becken 1 Brust 2 Hals 3 Kopf 4/5 Schwanz 6/7 Ohren 8/9 vorn L 10/11 vorn R 12/13 hinten L 14/15 hinten R.
import { Bau, rgb, misch, stufe, weich, rausch } from './animals-bau.js';

const SCHWARZ = '#14110f', auge = (B, x, y, z, r, c = SCHWARZ, glanz = true) => B.paar((s) => { B.kugel([s * x, y, z], r, { b: 3, c, w: 6, h: 5 }); if (glanz) B.kugel([s * (x + r * .62), y + r * .45, z - r * .45], r * .34, { b: 3, c: '#ffffff', w: 4, h: 3 }); });
const mk = (c, m) => { const f = [...rgb(c)]; f.m = m; return f; };

// ---------------------------------------------------------------- Vögel
/** o: {koerper:[Stützpunkte], schnabel:{o:[...],u:[...]}, kiefer:[y,z], hals:[[y,z],[y,z]], kopf:[y,z], schwanz:{...}, falt:{...}, fl:{...}, bein:{...}} */
function vogel(o) {
  const B = new Bau(), f = o.fl, l = o.bein;
  B.rohr(o.koerper, { seg: o.seg ?? 12, sub: o.sub ?? 3, farbe: o.farbe, bauch: o.bauch });
  B.rohr(o.schnabel.o.map((q) => ({ b: 3, ...q })), { seg: 6, sub: 2 }); if (o.schnabel.u) B.rohr(o.schnabel.u.map((q) => ({ b: 4, ...q })), { seg: 6, sub: 1 });
  if (o.schwanz) B.rohr(o.schwanz.map((q) => ({ b: 5, ...q })), { seg: 8, sub: 2, farbe: o.schwanzfarbe });
  B.paar((s) => {
    if (o.falt) B.rohr(o.falt.p.map((q) => ({ m: o.falt.p[0].m ?? 0, ...q, b: s < 0 ? 6 : 7, p: [q.p[0] * s, q.p[1], q.p[2]] })), { seg: 8, sub: 3, farbe: o.falt.farbe });
    // ausgebreiteter Flügel: Vorderkante fast gerade, Hinterkante aus Schwungfedern
    const a = s < 0 ? 8 : 10, h = a + 1, n = f.n ?? 5, P = [], dick = f.dick ?? .012; const st = (x, kante, tiefe, b, d = dick) => P.push({ p: [s * (f.x + x), f.y + (f.hoch ?? 0) * x, f.z + kante + tiefe / 2], r: [tiefe / 2, d, d * .5], b, m: f.m ?? 0, c: f.c, u: f.u ?? f.c });
    st(-.01, 0, f.t1 * .9, a); st(f.arm * .5, -f.t1 * .08, f.t1, a); st(f.arm, -f.t1 * .16, f.t1 * .96, a, dick * .8); st(f.arm + f.hand * .35, -f.t1 * .1, f.t1 * .82, h, dick * .6); st(f.arm + f.hand * .68, f.t1 * .06, f.t1 * .56, h, dick * .4); st(f.arm + f.hand * (n ? .82 : 1), f.t1 * .16, f.t1 * (n ? .3 : .12), h, dick * .3);
    B.rohr(P, { seg: 8, sub: 2, seite: [0, 0, 1], bauch: [.2, -.2], farbe: (x, y, z, w, v, c) => { const hinten = Math.cos(w); return hinten > (f.grenze ?? .3) || v > .93 ? mk(f.feder ?? f.c, f.fm ?? 0) : null; } });
    for (let i = 0; i < n; i++) { const t = i / (n - 1), x0 = f.arm + f.hand * (.5 + .22 * (1 - t)), z0 = f.z + f.t1 * (.12 + .3 * t), L = f.hand * (.52 - .2 * t), w = .12 + t * .75, e = [s * (f.x + x0 + Math.cos(w) * L), f.y + (f.hoch ?? 0) * x0, z0 + Math.sin(w) * L], d = f.t1 * .075; B.rohr([{ p: [s * (f.x + x0), f.y + (f.hoch ?? 0) * x0, z0], r: [d, .003], b: h, c: f.feder ?? f.c, m: f.fm ?? 0 }, { p: [(s * (f.x + x0) + e[0]) / 2, e[1], (z0 + e[2]) / 2], r: [d, .003] }, { p: e, r: [d * .3, .002] }], { seg: 4, sub: 1, seite: [0, 0, 1] }); }
    // Beine
    const u = s < 0 ? 12 : 14, v = u + 1, q = (p) => [p[0] * s, p[1], p[2]]; B.rohr([{ p: q([l.x, l.h[0] + l.r[0], l.h[1]]), r: l.r[0], b: u, c: l.hose ?? l.c, m: l.hm ?? 0 }, { p: q([l.x, (l.h[0] * .55 + l.k[0] * .45), (l.h[1] * .55 + l.k[1] * .45)]), r: l.r[1] }, { p: q([l.x, l.k[0], l.k[1]]), r: l.r[2], c: l.c, m: 0 }], { seg: 6, sub: 2 });
    B.rohr([{ p: q([l.x, l.k[0], l.k[1]]), r: l.r[2] * 1.15, b: v, c: l.c }, { p: q([l.x, l.r[2], l.f]), r: l.r[2] * .85 }], { seg: 5, sub: 1 });
    const z = l.zeh; if (l.haut) B.rohr([{ p: q([l.x, l.r[2] * .8, l.f + z * .15]), r: [z * .1, l.r[2] * .7], b: v, c: l.c }, { p: q([l.x, l.r[2] * .5, l.f - z * .75]), r: [z * .48, l.r[2] * .4] }, { p: q([l.x, l.r[2] * .4, l.f - z]), r: [z * .4, .002] }], { seg: 6, sub: 1 });
    else for (const w of [-.55, 0, .55, Math.PI]) { const L = w > 2 ? z * .55 : z; B.rohr([{ p: q([l.x, l.r[2] * .7, l.f]), r: l.r[2] * .75, b: v, c: l.c }, { p: q([l.x + Math.sin(w) * L, l.r[2] * .35, l.f - Math.cos(w) * L]), r: l.r[2] * .4 }], { seg: 4, sub: 1 }); }
  });
  o.extra?.(B);
  const knochen = [[-1, 0, o.dreh ?? l.h[0] + .02, l.h[1]], [0, 0, ...o.hals[0]], [1, 0, ...o.hals[1]], [2, 0, ...o.kopf], [3, 0, ...(o.kiefer ?? o.kopf)], [0, 0, ...o.schwanzp]];
  for (const s of [-1, 1]) knochen.push([0, s * (o.falt?.p[0].p[0] ?? .01) * .6, (o.falt?.p[0].p[1] ?? f.y), (o.falt?.p[0].p[2] ?? f.z)]);
  for (const [s, a] of [[-1, 8], [1, 10]]) knochen.push([0, s * f.x, f.y, f.z + f.t1 * .3], [a, s * (f.x + f.arm), f.y + (f.hoch ?? 0) * f.arm, f.z + f.t1 * .2]);
  for (const [s, a] of [[-1, 12], [1, 14]]) knochen.push([0, s * l.x, l.h[0], l.h[1]], [a, s * l.x, l.k[0], l.k[1]]);
  return { typ: 'vogel', geo: B.geometrie(), knochen, bein: [{ a: 12, b: 13, von: 0, knick: 1 }, { a: 14, b: 15, von: 0, knick: 1 }].map((q, i) => ({ ...q, x: (i ? 1 : -1) * l.x, h: l.h, k: l.k, f: [0, l.f] })), spitze: o.spitze };
}

function taube() {
  const G = '#8d99a6', H = '#5f6b79', L = '#b9c1c9';
  return { ...vogel({ seg: 10, sub: 2,
    koerper: [{ p: [0, .128, .125], r: .008, c: G, m: 1 }, { p: [0, .124, .08], r: [.034, .03], c: L }, { p: [0, .12, .01], r: [.056, .052, .05], c: L, u: '#9aa5b0' }, { p: [0, .13, -.05], r: [.054, .052, .056], c: H, u: '#8b8398' }, { p: [0, .16, -.08], r: [.035, .036], b: 1, c: '#4f7a70', u: '#7b5c86', m: .15 }, { p: [0, .19, -.092], r: [.024, .025], b: 2, c: '#51677a' }, { p: [0, .214, -.1], r: [.0245, .024], b: 3, c: '#5a6675', m: .8 }, { p: [0, .216, -.119], r: [.018, .0165] }, { p: [0, .212, -.131], r: .007 }],
    schnabel: { o: [{ p: [0, .213, -.127], r: .0065, c: '#4c4a4b' }, { p: [0, .208, -.149], r: [.0035, .0035] }, { p: [0, .204, -.153], r: .0015 }] },
    falt: { p: [{ p: [.04, .14, -.055], r: [.01, .022], c: G, m: 1 }, { p: [.054, .138, -.01], r: [.012, .036, .03] }, { p: [.048, .134, .06], r: [.011, .028, .02] }, { p: [.026, .13, .118], r: [.006, .012] }, { p: [.016, .128, .145], r: .003 }], farbe: (x, y, z) => z > .098 ? mk('#3d454f', .6) : (z > .022 && z < .036 || z > .058 && z < .073) && y < .16 ? mk('#2f363f', .5) : null },
    schwanz: [{ p: [0, .13, .09], r: [.024, .01], c: G, m: 1 }, { p: [0, .124, .15], r: [.03, .006] }, { p: [0, .12, .19], r: [.034, .003], c: '#39424d' }, { p: [0, .119, .196], r: [.03, .002] }],
    fl: { x: .035, y: .15, z: -.06, arm: .13, hand: .2, t1: .11, c: G, u: '#d5dade', feder: '#4b5561', m: 1, fm: .7, n: 5, dick: .008 },
    bein: { x: .02, h: [.09, .005], k: [.045, .018], f: .002, r: [.018, .011, .005], c: '#c4564a', hose: L, hm: 1, zeh: .026 },
    hals: [[.14, -.065], [.176, -.09]], kopf: [.2, -.096], schwanzp: [.128, .09], spitze: [.204, -.153], extra: (B) => auge(B, .0215, .218, -.112, .0052, '#c8581f'),
  }), mass: { g: 1.25, gang: .55, lauf: 1.1, flug: 8.5, schlag: 7.5, tief: 0, r: .14 }, toene: { ruf: 'tier_gurren', schreck: 'tier_fluegel' }, name: 'Taube', geste: 'füttern' };
}
function spatz(o = {}) { // o: andere Farben (Rotkehlchen): r Rücken, b Bauch, k Kehle und Gesicht
  const R = o.r ?? '#7d5a3c', B1 = o.b ?? '#b9ab97', K = o.k;
  return { ...vogel({ seg: 10, sub: 2,
    koerper: [{ p: [0, .066, .055], r: .005, c: R, u: B1 }, { p: [0, .062, .03], r: [.024, .022], c: R, u: B1 }, { p: [0, .06, -.005], r: [.036, .034], c: R, u: o.b ?? '#c9bda9' }, { p: [0, .068, -.03], r: [.034, .033], c: K ? R : '#6b4a30', u: K ?? '#c9bda9' }, { p: [0, .083, -.042], r: [.026, .026], b: 1, c: K ? R : '#6e4a2e', u: K ?? '#3a302a' }, { p: [0, .096, -.047], r: [.024, .023], b: 3, c: K ? R : '#6f6a64', u: K ?? '#2c2520' }, { p: [0, .1, -.06], r: [.018, .016], c: K ?? '#77726b', u: K ?? '#2c2520' }, { p: [0, .097, -.069], r: .008 }], bauch: K ? [.35, -.15] : undefined,
    schnabel: { o: [{ p: [0, .097, -.066], r: .007, c: '#38302a' }, { p: [0, .094, -.079], r: .002 }] },
    falt: { p: [{ p: [.026, .072, -.03], r: [.006, .013], c: R }, { p: [.034, .069, -.005], r: [.008, .019] }, { p: [.026, .068, .03], r: [.006, .012] }, { p: [.012, .068, .06], r: .003 }], farbe: (x, y, z) => z > -.014 && z < -.007 ? '#e7ddca' : !K && rausch(Math.round(z * 260), 1, 1) > .55 ? '#4d3524' : null },
    schwanz: [{ p: [0, .068, .045], r: [.01, .006], c: '#5b412c' }, { p: [0, .066, .09], r: [.014, .003] }, { p: [0, .065, .1], r: [.011, .002] }],
    fl: { x: .02, y: .076, z: -.032, arm: .05, hand: .075, t1: .055, c: R, u: B1, feder: '#4d3524', n: 4, dick: .005 },
    bein: { x: .011, h: [.044, .002], k: [.022, .01], f: 0, r: [.009, .006, .0028], c: '#b58a70', hose: B1, zeh: .014 },
    hals: [[.07, -.03], [.082, -.04]], kopf: [.088, -.044], schwanzp: [.067, .045], spitze: [.094, -.079], extra: (B) => auge(B, .0205, .101, -.055, .0042, SCHWARZ, false),
  }), mass: { g: 1.5, gang: .5, lauf: 1, flug: 7.5, schlag: 13, huepf: true, tief: 0, r: .08 }, toene: { ruf: K ? 'tier_perlen' : 'tier_tschilp', schreck: 'tier_tschilp' }, name: K ? 'Rotkehlchen' : 'Spatz', geste: 'füttern' };
}
function stelz(o) { // Storch und Kranich
  const W = o.grund, S = o.schwung;
  return vogel({
    koerper: [{ p: [0, .735, .3], r: .02, c: W }, { p: [0, .72, .2], r: [.08, .07], c: W }, { p: [0, .7, .05], r: [.125, .12, .125], c: W }, { p: [0, .71, -.1], r: [.11, .11, .115], c: W }, { p: [0, .775, -.19], r: [.066, .07], b: 1, c: W }, { p: [0, .87, -.22], r: [.043, .045], b: 1, c: o.hals ?? W }, { p: [0, .97, -.215], r: .034, b: 2, c: o.hals ?? W }, { p: [0, 1.06, -.225], r: .032, b: 3, c: o.kopf ?? W }, { p: [0, 1.09, -.262], r: [.036, .034], c: o.kopf ?? W, m: 0 }, { p: [0, 1.082, -.3], r: .024, c: o.gesicht ?? W }, { p: [0, 1.075, -.318], r: .012 }],
    farbe: o.farbe,
    schnabel: { o: [{ p: [0, 1.08, -.3], r: [.014, .013], c: o.schnabel }, { p: [0, 1.066, -.3 - o.sl * .6], r: [.009, .009] }, { p: [0, 1.055, -.3 - o.sl], r: .002 }], u: [{ p: [0, 1.071, -.3], r: [.011, .008], c: misch(o.schnabel, '#000000', .15) }, { p: [0, 1.055, -.3 - o.sl * .96], r: .002 }] },
    falt: { p: [{ p: [.085, .75, -.1], r: [.03, .05], c: W }, { p: [.12, .73, .02], r: [.03, .085, .07] }, { p: [.095, .72, .17], r: [.028, .07, .055], c: S }, { p: [.045, .72, .33], r: [.018, .035], c: S }, { p: [.02, .715, .4], r: .008 }], farbe: (x, y, z) => z > .06 - (y - .73) * .8 ? S : null },
    schwanz: [{ p: [0, .735, .22], r: [.05, .025], c: o.schwanz ?? W }, { p: [0, .72, .36], r: [.065, .01] }, { p: [0, .715, .39], r: [.05, .005] }],
    fl: { x: .08, y: .765, z: -.13, arm: .42, hand: .5, t1: .32, c: W, u: W, feder: S, n: 6, grenze: -.1, dick: .022 },
    bein: { x: .05, h: [.63, .02], k: [.33, .055], f: .02, r: [.05, .022, .012], c: o.bein, hose: W, zeh: .085 },
    hals: [[.745, -.15], [.92, -.22]], kopf: [1.05, -.22], kiefer: [1.074, -.3], schwanzp: [.735, .22], spitze: [1.055, -.3 - o.sl], extra: (B) => auge(B, .03, 1.095, -.272, .0085),
  });
}
const storch = () => ({ ...stelz({ grund: '#f1efe8', schwung: '#1b1b1f', schnabel: '#d2432c', bein: '#cf4a34', sl: .24 }), mass: { g: 1, gang: .5, lauf: 1.6, flug: 9, schlag: 2.6, gleit: true, tief: 0, r: .6 }, toene: { ruf: 'tier_klappern', schreck: 'tier_fluegel' }, name: 'Storch', geste: 'grüßen' });
const kranich = () => ({ ...stelz({ grund: '#a8adb0', schwung: '#3a3d42', hals: '#33363b', kopf: '#33363b', gesicht: '#b9483a', schnabel: '#7d7a6a', bein: '#35352f', schwanz: '#4c5055', sl: .12 }), mass: { g: 1.05, gang: .6, lauf: 1.6, flug: 14, schlag: 2.3, gleit: true, tief: 0, r: .6 }, toene: { ruf: 'tier_trompete' }, name: 'Kranich', geste: 'grüßen' });
function schwan() {
  const W = '#f4f2ec', D = '#e4e0d6';
  return { ...vogel({ seg: 14,
    koerper: [{ p: [0, .5, .66], r: .02, c: W }, { p: [0, .46, .54], r: [.1, .07], c: W, u: D }, { p: [0, .42, .33], r: [.19, .14, .15], c: W, u: D }, { p: [0, .4, .06], r: [.235, .18, .19], c: W, u: D }, { p: [0, .41, -.2], r: [.21, .17, .18], c: W, u: D }, { p: [0, .46, -.37], r: [.135, .14, .14], c: W }, { p: [0, .57, -.455], r: [.078, .085], b: 1, c: W }, { p: [0, .7, -.455], r: [.054, .056], b: 1 }, { p: [0, .84, -.41], r: .046, b: 2, c: '#f3eee2' }, { p: [0, .97, -.4], r: .043, b: 2 }, { p: [0, 1.075, -.445], r: .046, b: 3, c: '#f1ead9' }, { p: [0, 1.1, -.52], r: [.05, .046] }, { p: [0, 1.08, -.59], r: [.036, .034] }, { p: [0, 1.065, -.63], r: .02 }],
    farbe: (x, y, z, w, v) => z < -.565 && y > 1.03 && Math.abs(x) > .008 ? '#1a1817' : null,
    schnabel: { o: [{ p: [0, 1.072, -.6], r: [.03, .026], c: '#1a1817' }, { p: [0, 1.06, -.64], r: [.027, .021], c: '#e2762c' }, { p: [0, 1.04, -.72], r: [.026, .012] }, { p: [0, 1.032, -.755], r: [.015, .008], c: '#2a2320' }], u: [{ p: [0, 1.045, -.61], r: [.022, .01], c: '#c9641f' }, { p: [0, 1.026, -.735], r: [.018, .005] }] },
    falt: { p: [{ p: [.13, .5, -.27], r: [.04, .07], c: W }, { p: [.2, .49, -.08], r: [.05, .13, .11] }, { p: [.19, .5, .2], r: [.05, .13, .1], c: '#efece4' }, { p: [.11, .52, .46], r: [.035, .075, .06] }, { p: [.04, .54, .66], r: [.015, .025] }, { p: [.02, .55, .7], r: .006 }], farbe: (x, y, z) => rausch(Math.round(z * 17), Math.round(y * 26), 3) > .62 ? D : null },
    schwanz: [{ p: [0, .47, .52], r: [.07, .035], c: W }, { p: [0, .5, .68], r: [.07, .016] }, { p: [0, .52, .76], r: [.03, .006] }],
    fl: { x: .13, y: .53, z: -.3, arm: .52, hand: .55, t1: .38, c: W, u: '#ebe7dc', feder: '#fbfaf6', n: 6, dick: .03 },
    bein: { x: .1, h: [.27, .08], k: [.13, .12], f: .06, r: [.055, .028, .017], c: '#2b2a2b', hose: W, zeh: .15, haut: true },
    hals: [[.5, -.4], [.77, -.43]], kopf: [1.04, -.42], kiefer: [1.05, -.6], schwanzp: [.48, .5], spitze: [1.032, -.755],
    extra: (B) => { auge(B, .04, 1.105, -.535, .0085); B.kugel([0, 1.094, -.612], [.017, .017, .02], { b: 3, c: '#1a1817', w: 6, h: 4 }); },
  }), mass: { g: 1, gang: .55, lauf: 2.4, flug: 12, schlag: 2.9, tief: .3, schwimm: .7, r: .7 }, toene: { ruf: 'tier_fauchen', schreck: 'tier_fauchen' }, name: 'Schwan', geste: 'streicheln' };
}
function entenform(o) {
  return { ...vogel({ seg: 12, farbe: o.farbe, bauch: [.25, -.35],
    koerper: [{ p: [0, .215, .2], r: .01, c: o.heck, m: o.m }, { p: [0, .19, .145], r: [.055, .045], c: o.heck }, { p: [0, .17, .05], r: [.088, .072, .075], c: o.ruecken, u: o.bauch }, { p: [0, .168, -.06], r: [.084, .07, .076], c: o.ruecken, u: o.bauch }, { p: [0, .195, -.13], r: [.056, .058], c: o.brust }, { p: [0, .245, -.158], r: [.036, .038], b: 1, c: o.brust }, { p: [0, .29, -.162], r: .031, b: 2, c: o.kopf }, { p: [0, .325, -.17], r: [.036, .036], b: 3 }, { p: [0, .33, -.198], r: [.033, .032] }, { p: [0, .32, -.222], r: [.022, .02] }, { p: [0, .314, -.234], r: .012 }],
    schnabel: { o: [{ p: [0, .317, -.222], r: [.017, .014], c: o.schnabel }, { p: [0, .306, -.258], r: [.018, .007] }, { p: [0, .303, -.283], r: [.014, .005] }], u: [{ p: [0, .306, -.225], r: [.014, .006], c: misch(o.schnabel, '#000000', .25) }, { p: [0, .298, -.276], r: [.013, .003] }] },
    falt: { p: [{ p: [.052, .2, -.09], r: [.016, .032], c: o.fluegel, m: o.m }, { p: [.082, .195, -.02], r: [.018, .05, .042] }, { p: [.074, .198, .08], r: [.018, .044, .034] }, { p: [.034, .208, .17], r: [.012, .02] }, { p: [.014, .214, .205], r: .004 }], farbe: (x, y, z, w, v, c) => z > .066 && z < .1 && y < .2 ? '#3a5fa8' : z > .055 && z < .11 && y < .2 ? '#e9e6df' : o.fl2?.(x, y, z, c) },
    schwanz: [{ p: [0, .2, .15], r: [.034, .018], c: o.heck, m: o.m }, { p: [0, .222, .215], r: [.032, .008], c: o.schwanz }, { p: [0, .232, .24], r: [.016, .004] }],
    fl: { x: .05, y: .21, z: -.1, arm: .15, hand: .22, t1: .13, c: o.fluegel, u: '#d8d3c8', feder: misch(o.fluegel, '#2c2a2a', .5), m: o.m, fm: o.m, n: 5, dick: .012 },
    bein: { x: .04, h: [.12, .04], k: [.055, .055], f: .03, r: [.026, .013, .008], c: '#d9762f', hose: o.bauch, hm: o.m, zeh: .065, haut: true },
    hals: [[.2, -.13], [.27, -.16]], kopf: [.305, -.165], kiefer: [.309, -.222], schwanzp: [.2, .15], spitze: [.303, -.283], extra: (B) => auge(B, .029, .335, -.202, .0062),
  }), mass: { g: 1.15, gang: .5, lauf: 1.5, flug: 11, schlag: 8, tief: .125, schwimm: .5, r: .3 }, toene: { ruf: 'quack', schreck: 'quack' }, name: 'Ente', geste: 'füttern' };
}
/** Graugans: Wintergast auf den Elbwiesen */
function gans() {
  const R = '#83776a', B = '#b3a796', F = '#776c60', W = '#efece4', S = '#de8a3e';
  return { ...vogel({ seg: 12, bauch: [.25, -.35],
    koerper: [{ p: [0, .405, .4], r: .016, c: W }, { p: [0, .365, .3], r: [.09, .072], c: W }, { p: [0, .335, .1], r: [.15, .125, .13], c: R, u: B }, { p: [0, .33, -.1], r: [.145, .12, .13], c: R, u: B }, { p: [0, .375, -.24], r: [.095, .1], c: '#9b8f7f' }, { p: [0, .465, -.3], r: [.056, .06], b: 1, c: '#8b7e6d' }, { p: [0, .575, -.31], r: [.043, .045], b: 2, c: '#7f7262' }, { p: [0, .67, -.315], r: [.04, .042], b: 2 }, { p: [0, .715, -.33], r: [.047, .046], b: 3, c: '#7a6c5b' }, { p: [0, .72, -.372], r: [.042, .04] }, { p: [0, .706, -.408], r: [.03, .028] }, { p: [0, .7, -.424], r: .016 }],
    schnabel: { o: [{ p: [0, .705, -.404], r: [.026, .024], c: S }, { p: [0, .691, -.448], r: [.02, .013] }, { p: [0, .684, -.474], r: [.012, .007], c: '#efe0cf' }], u: [{ p: [0, .689, -.404], r: [.02, .01], c: misch(S, '#000000', .2) }, { p: [0, .681, -.464], r: [.012, .004] }] },
    falt: { p: [{ p: [.09, .385, -.16], r: [.028, .055], c: F }, { p: [.14, .375, -.03], r: [.032, .09, .075] }, { p: [.13, .38, .15], r: [.032, .08, .06] }, { p: [.06, .396, .31], r: [.02, .036] }, { p: [.022, .406, .39], r: .007 }], farbe: (x, y, z) => z > .25 ? '#38342f' : Math.sin(z * 88 + y * 30) > .72 ? '#b7ab99' : null },
    schwanz: [{ p: [0, .38, .28], r: [.06, .032], c: W }, { p: [0, .41, .4], r: [.055, .014], c: '#544b43' }, { p: [0, .42, .44], r: [.028, .006], c: W }],
    fl: { x: .09, y: .4, z: -.18, arm: .34, hand: .42, t1: .26, c: F, u: '#b7ada0', feder: '#38342f', n: 6, dick: .02 },
    bein: { x: .065, h: [.24, .06], k: [.12, .095], f: .05, r: [.042, .02, .012], c: '#dd8a5a', hose: B, zeh: .1, haut: true },
    hals: [[.365, -.25], [.55, -.305]], kopf: [.69, -.32], kiefer: [.69, -.404], schwanzp: [.38, .28], spitze: [.684, -.474], extra: (B2) => auge(B2, .038, .728, -.372, .007),
  }), mass: { g: 1, gang: .5, lauf: 1.8, flug: 14, schlag: 3.8, tief: .2, schwimm: .5, r: .45 }, toene: { ruf: 'honk', schreck: 'honk' }, name: 'Gans', geste: 'grüßen' };
}
const rotkehlchen = () => spatz({ r: '#75664c', b: '#e9e3d6', k: '#b5501f' });
const ente = () => entenform({ m: 0, heck: '#25282b', ruecken: '#9a968e', bauch: '#c9c5bc', brust: '#5d3a2c', kopf: '#1f5b41', schnabel: '#d8b53a', fluegel: '#8f8a80', schwanz: '#eceae4', farbe: (x, y, z) => y > .255 && y < .268 && z < -.12 ? '#f0eee8' : null });
const entin = () => entenform({ m: 1, heck: '#d8d8d8', ruecken: '#d6d6d6', bauch: '#ffffff', brust: '#e4e4e4', kopf: '#efefef', schnabel: '#b9793a', fluegel: '#c8c8c8', schwanz: '#eeeeee', farbe: (x, y, z, w, v, c) => { const k = weich(x * 70, y * 70, z * 60); const f = misch(c, '#5a5048', k > .55 ? .7 : 0); f.m = 1; return f; }, fl2: (x, y, z, c) => { const f = misch(c, '#4f463f', weich(x * 60, y * 90, z * 40) > .5 ? .75 : 0); f.m = 1; return f; } });
function huhn() {
  const W = '#ffffff';
  return { ...vogel({ seg: 12,
    koerper: [{ p: [0, .3, .13], r: .012, c: W, m: 1 }, { p: [0, .27, .1], r: [.05, .05] }, { p: [0, .235, .04], r: [.088, .08, .085] }, { p: [0, .23, -.05], r: [.085, .078, .085] }, { p: [0, .275, -.105], r: [.054, .056], b: 1 }, { p: [0, .33, -.12], r: [.036, .038], b: 2 }, { p: [0, .375, -.125], r: [.031, .03], b: 3 }, { p: [0, .384, -.148], r: [.026, .025], c: '#d98f7c', m: .2 }, { p: [0, .378, -.166], r: .012 }],
    schnabel: { o: [{ p: [0, .379, -.16], r: [.01, .01], c: '#d9a23d' }, { p: [0, .37, -.19], r: .002 }] },
    falt: { p: [{ p: [.055, .26, -.07], r: [.015, .03], c: '#e6e6e6', m: 1 }, { p: [.085, .245, -.01], r: [.018, .05, .045] }, { p: [.07, .25, .07], r: [.016, .036, .03] }, { p: [.03, .265, .125], r: .008 }] },
    schwanz: [{ p: [0, .28, .09], r: [.035, .04], c: '#dcdcdc', m: 1 }, { p: [0, .345, .15], r: [.02, .055] }, { p: [0, .39, .18], r: [.012, .04] }, { p: [0, .41, .19], r: .006 }],
    fl: { x: .05, y: .27, z: -.08, arm: .1, hand: .12, t1: .12, c: '#e6e6e6', m: 1, fm: 1, feder: '#c9c9c9', n: 4, dick: .012 },
    bein: { x: .035, h: [.17, .01], k: [.08, .03], f: .005, r: [.036, .02, .007], c: '#d9a23d', hose: W, hm: 1, zeh: .045 },
    hals: [[.265, -.09], [.31, -.115]], kopf: [.355, -.12], schwanzp: [.27, .1], spitze: [.37, -.19],
    extra: (B) => { auge(B, .024, .388, -.142, .0052); for (let i = 0; i < 4; i++) B.kugel([0, .412 + Math.sin(i * .9 + .5) * .008, -.158 + i * .016], [.0045, .013, .009], { b: 3, c: '#c7352b', w: 5, h: 4 }); B.paar((s) => B.kugel([s * .006, .355, -.158], [.005, .013, .006], { b: 3, c: '#c7352b', w: 5, h: 4 })); },
  }), mass: { g: 1, gang: .5, lauf: 2.4, flug: 5, schlag: 9, tief: 0, r: .22 }, toene: { ruf: 'tier_gack', schreck: 'tier_gack' }, name: 'Huhn', geste: 'streicheln' };
}

// ---------------------------------------------------------------- Vierbeiner
/** o: {koerper, brust:[y,z], hals:[y,z], kopf:[y,z], becken:[y,z], ohr:{p:[x,y,z], q:[x,y,z], r, c}, schwanz:[...], schwanzp:[[y,z],[y,z]], vorn/hinten:{x,h,k,f,r:[a,b,c,d],c,fuss}} */
function vier(o) {
  if (o.dick) { const [y, z, f] = o.dick, q = (p, r) => [p[0] * f, y + (p[1] - y) * f, z + (p[2] - z) * f], g = (r) => Array.isArray(r) ? r.map((v) => v * f) : r * f; o.koerper = o.koerper.map((k) => k.p[2] < z ? { ...k, p: q(k.p), r: k.r && g(k.r) } : k); o.spitze = q([0, ...o.spitze]).slice(1); o.ohr = { ...o.ohr, p: q(o.ohr.p), q: q(o.ohr.q), r: o.ohr.r * f }; const ex = o.extra; o.extra = (B) => { const n = B.pos.length; ex(B); for (let i = n; i < B.pos.length; i += 3) if (B.pos[i + 2] < z) { B.pos[i] *= f; B.pos[i + 1] = y + (B.pos[i + 1] - y) * f; B.pos[i + 2] = z + (B.pos[i + 2] - z) * f; } }; }
  const B = new Bau(); B.rohr(o.koerper, { seg: o.seg ?? 14, sub: 3, farbe: o.farbe, bauch: o.bauch, beule: o.beule });
  if (o.schwanz) B.rohr(o.schwanz, { seg: 7, sub: 3 });
  const bein = [];
  [[o.vorn, 1, 8, o.knickV ?? -1], [o.hinten, 0, 12, 1]].forEach(([l, von, n, knick]) => B.paar((s) => {
    const a = n + (s > 0 ? 2 : 0), b = a + 1, q = (y, z, x = l.x) => [s * x, y, z], [r0, r1, r2, r3] = l.r, m = l.m ?? 0;
    B.rohr([{ p: q(l.h[0] + r0 * .5, l.h[1], l.x * .86), r: [r0 * .62, r0], b: a, c: l.c, m }, { p: q(l.h[0] * .6 + l.k[0] * .4, l.h[1] * .6 + l.k[1] * .4), r: [r1 * .85, r1 * 1.1] }, { p: q(l.k[0], l.k[1]), r: r2, b: b }, { p: q(l.k[0] * .45 + l.f[0] * .55, l.k[1] * .45 + l.f[1] * .55), r: r3, c: l.c2 ?? l.c, m: l.m2 ?? m }, { p: q(l.f[0] + (l.fuss?.[1] ?? r3) * .9, l.f[1]), r: r3 * 1.12 }], { seg: 8, sub: 2 });
    const f = l.fuss ?? [r3 * 1.5, r3 * 1.4, r3 * 2.2]; B.kugel(q(f[1] * .62, l.f[1] - f[2] * .25), [f[0], f[1] * .72, f[2] * .75], { b, c: l.huf ?? l.c2 ?? l.c, m: l.huf ? 0 : l.m2 ?? m, w: 7, h: 4 });
    bein.push({ a, b, von, knick, x: s * l.x, h: l.h, k: l.k, f: [0, l.f[1]] });
  }));
  if (o.ohr) B.paar((s) => { const e = o.ohr, b = s < 0 ? 6 : 7; B.rohr([{ p: [s * e.p[0], e.p[1], e.p[2]], r: [e.r * .75, e.r * .4], b, c: e.c, m: e.m ?? 0 }, { p: [s * (e.p[0] + e.q[0]) / 2, (e.p[1] + e.q[1]) / 2, (e.p[2] + e.q[2]) / 2], r: [e.r, e.r * .38] }, { p: [s * e.q[0], e.q[1], e.q[2]], r: [e.r * .18, .002] }], { seg: 6, sub: 2, farbe: e.innen && ((x, y, z, w) => Math.sin(w) * (e.vorn ?? 1) > .35 ? e.innen : null) }); });
  o.extra?.(B);
  const P = (i, a) => [i, 0, a[0], a[1]], e = o.ohr, k = [P(-1, o.becken), P(0, o.brust), P(1, o.hals), P(2, o.kopf), P(0, o.schwanzp[0]), P(4, o.schwanzp[1])]; for (const s of [-1, 1]) k.push(e ? [3, s * e.p[0], e.p[1], e.p[2]] : [3, 0, ...o.kopf]);
  for (const l of [o.vorn, o.hinten]) for (const s of [-1, 1]) k.push([l === o.vorn ? 1 : 0, s * l.x, l.h[0], l.h[1]], [k.length, s * l.x, l.k[0], l.k[1]]);
  return { typ: 'vier', geo: B.geometrie(), knochen: k, bein, spitze: o.spitze };
}
const HELL = '#ffffff';
function katze() {
  return { ...vier({ seg: 12, dick: [.27, -.19, 1.22],
    koerper: [{ p: [0, .235, .2], r: .02, c: HELL, m: 1 }, { p: [0, .232, .17], r: [.048, .05] }, { p: [0, .228, .08], r: [.055, .052, .058] }, { p: [0, .222, -.02], r: [.053, .05, .056], b: 0 }, { p: [0, .222, -.11], r: [.05, .055, .058], b: 1 }, { p: [0, .243, -.165], r: [.043, .047], b: 1 }, { p: [0, .275, -.2], r: [.036, .04], b: 2 }, { p: [0, .305, -.222], r: [.047, .042], b: 3 }, { p: [0, .312, -.255], r: [.049, .042, .04] }, { p: [0, .3, -.285], r: [.034, .027] }, { p: [0, .293, -.303], r: [.02, .015], m: .4 }, { p: [0, .292, -.309], r: .008 }],
    schwanz: [{ p: [0, .25, .185], r: .018, b: 4, c: HELL, m: 1 }, { p: [0, .275, .25], r: .016 }, { p: [0, .32, .3], r: .0155, b: 5 }, { p: [0, .39, .32], r: .015 }, { p: [0, .45, .3], r: .012 }, { p: [0, .465, .29], r: .005 }], schwanzp: [[.248, .185], [.305, .285]],
    becken: [.24, .13], brust: [.23, -.03], hals: [.25, -.165], kopf: [.29, -.205], spitze: [.29, -.31],
    vorn: { x: .034, h: [.2, -.125], k: [.11, -.112], f: [0, -.135], r: [.034, .022, .016, .013], c: HELL, m: 1, m2: .55, fuss: [.018, .016, .028] }, hinten: { x: .036, h: [.215, .13], k: [.095, .185], f: [0, .15], r: [.05, .034, .016, .0135], c: HELL, m: 1, m2: .55, fuss: [.018, .016, .03] },
    ohr: { p: [.026, .342, -.236], q: [.036, .392, -.236], r: .02, c: HELL, m: 1, innen: '#d99a90' },
    extra: (B) => { B.paar((s) => { B.kugel([s * .021, .316, -.288], [.0095, .0095, .007], { b: 3, c: '#b9c14a', w: 7, h: 5 }); B.kugel([s * .0215, .316, -.294], [.0035, .0075, .003], { b: 3, c: SCHWARZ, w: 5, h: 4 }); for (const i of [-1, 0, 1]) B.rohr([{ p: [s * .014, .296 + i * .003, -.302], r: .0008, b: 3, c: '#f4f1ea' }, { p: [s * .062, .298 + i * .012, -.296], r: .0004 }], { seg: 3, sub: 1 }); }); B.kugel([0, .299, -.311], [.006, .0045, .004], { b: 3, c: '#c9786c', w: 5, h: 4 }); },
  }), mass: { g: 1.15, gang: .55, trab: 1.6, lauf: 5, schritt: .34, r: .3, sprung: true }, toene: { ruf: 'tier_miau', froh: 'tier_schnurren', schreck: 'tier_fauch2' }, name: 'Katze', geste: 'streicheln' };
}
function hund() {
  return { ...vier({ dick: [.68, -.34, 1.2],
    koerper: [{ p: [0, .52, .325], r: .03, c: HELL, m: 1 }, { p: [0, .515, .285], r: [.09, .09] }, { p: [0, .51, .16], r: [.108, .1, .105] }, { p: [0, .5, .0], r: [.115, .105, .125], b: 0 }, { p: [0, .495, -.17], r: [.13, .125, .165], b: 1 }, { p: [0, .53, -.29], r: [.115, .125, .14], b: 1 }, { p: [0, .6, -.335], r: [.092, .105], b: 2 }, { p: [0, .665, -.37], r: [.088, .09], b: 2 }, { p: [0, .715, -.415], r: [.098, .088], b: 3 }, { p: [0, .72, -.485], r: [.087, .075, .07] }, { p: [0, .69, -.55], r: [.053, .044] }, { p: [0, .678, -.615], r: [.044, .037], m: .7 }, { p: [0, .676, -.65], r: .025, m: .6 }],
    schwanz: [{ p: [0, .545, .3], r: .034, b: 4, c: HELL, m: 1 }, { p: [0, .575, .385], r: .04 }, { p: [0, .63, .465], r: .048, b: 5 }, { p: [0, .72, .505], r: .04 }, { p: [0, .79, .495], r: .01, m: .3 }], schwanzp: [[.54, .3], [.6, .425]],
    becken: [.52, .22], brust: [.51, -.05], hals: [.55, -.29], kopf: [.685, -.365], spitze: [.67, -.665],
    vorn: { x: .08, h: [.43, -.22], k: [.23, -.21], f: [0, -.235], r: [.088, .054, .037, .03], c: HELL, m: 1, m2: .6, fuss: [.042, .036, .062] }, hinten: { x: .082, h: [.47, .225], k: [.2, .32], f: [0, .255], r: [.11, .07, .034, .029], c: HELL, m: 1, m2: .6, fuss: [.042, .036, .062] },
    ohr: { p: [.07, .778, -.41], q: [.135, .69, -.42], r: .054, c: '#8a8078', m: 1 },
    extra: (B) => { auge(B, .054, .745, -.517, .0145); B.kugel([0, .693, -.655], [.024, .019, .016], { b: 3, c: SCHWARZ, w: 7, h: 5 }); B.rohr([{ p: [0, .652, -.57], r: [.018, .005], b: 3, c: '#c9625c' }, { p: [0, .64, -.64], r: [.018, .005] }, { p: [0, .612, -.66], r: [.013, .003] }], { seg: 5, sub: 1 }); B.kugel([0, .59, -.325], [.112, .024, .115], { b: 2, c: '#b23a2e', w: 12, h: 4 }); },
  }), mass: { g: .95, gang: 1.1, trab: 2.6, lauf: 8, schritt: .75, r: .55 }, toene: { ruf: 'bark', froh: 'bark', schreck: 'bark' }, name: 'Hund', geste: 'streicheln' };
}
function schaf() {
  const G = '#4b413b', wolle = (x, y, z) => 1 + (weich(x * 17, y * 17, z * 17) - .45) * .2;
  return { ...vier({ seg: 18, beule: (x, y, z, v) => v > .62 ? 1 : wolle(x, y, z),
    koerper: [{ p: [0, .66, .47], r: .05, c: HELL, m: 1 }, { p: [0, .655, .4], r: [.17, .17] }, { p: [0, .63, .2], r: [.225, .2, .22] }, { p: [0, .62, -.05], r: [.23, .205, .23], b: 0 }, { p: [0, .64, -.28], r: [.2, .19, .21], b: 1 }, { p: [0, .72, -.4], r: [.135, .14], b: 1 }, { p: [0, .83, -.465], r: [.095, .1], b: 2 }, { p: [0, .895, -.505], r: [.078, .078], b: 3, c: G, m: 0 }, { p: [0, .885, -.57], r: [.066, .068], c: G }, { p: [0, .85, -.635], r: [.048, .046], c: G }, { p: [0, .825, -.69], r: [.039, .033], c: '#3f3631' }, { p: [0, .817, -.71], r: .02 }],
    schwanz: [{ p: [0, .7, .44], r: .05, b: 4, c: HELL, m: 1 }, { p: [0, .62, .5], r: .045 }, { p: [0, .52, .5], r: .03, b: 5 }, { p: [0, .5, .5], r: .01 }], schwanzp: [[.7, .44], [.6, .5]],
    becken: [.62, .27], brust: [.63, -.1], hals: [.7, -.38], kopf: [.87, -.48], spitze: [.81, -.715],
    vorn: { x: .11, h: [.5, -.27], k: [.26, -.26], f: [0, -.28], r: [.09, .045, .03, .024], c: HELL, m: 1, c2: G, m2: 0, fuss: [.032, .032, .045], huf: '#2a2421' }, hinten: { x: .115, h: [.52, .3], k: [.27, .37], f: [0, .32], r: [.12, .055, .03, .024], c: HELL, m: 1, c2: G, m2: 0, fuss: [.032, .032, .045], huf: '#2a2421' },
    ohr: { p: [.06, .905, -.5], q: [.155, .875, -.5], r: .03, c: G, innen: '#7d6257' },
    extra: (B) => { auge(B, .056, .9, -.572, .0125); B.kugel([0, .965, -.49], [.08, .05, .07], { b: 3, c: HELL, m: 1, w: 9, h: 6, beule: wolle }); },
  }), mass: { g: 1, gang: .7, trab: 1.8, lauf: 4.6, schritt: .6, r: .6 }, toene: { ruf: 'tier_maeh', froh: 'tier_maeh', schreck: 'tier_maeh' }, name: 'Schaf', geste: 'streicheln' };
}
function pferd() {
  const M = '#241a15';
  return { ...vier({ seg: 16,
    koerper: [{ p: [0, 1.34, .82], r: .06, c: HELL, m: 1 }, { p: [0, 1.33, .74], r: [.22, .22] }, { p: [0, 1.31, .5], r: [.275, .245, .27] }, { p: [0, 1.26, .1], r: [.27, .235, .3], b: 0 }, { p: [0, 1.27, -.3], r: [.26, .25, .32], b: 1 }, { p: [0, 1.33, -.56], r: [.21, .25, .29], b: 1 }, { p: [0, 1.52, -.74], r: [.14, .22], b: 2 }, { p: [0, 1.74, -.88], r: [.112, .175], b: 2 }, { p: [0, 1.91, -1.0], r: [.1, .115], b: 3 }, { p: [0, 1.9, -1.12], r: [.1, .115] }, { p: [0, 1.79, -1.27], r: [.075, .085] }, { p: [0, 1.68, -1.42], r: [.062, .062] }, { p: [0, 1.63, -1.49], r: [.06, .055], c: '#6b5a50', m: .6 }, { p: [0, 1.61, -1.53], r: .025 }],
    schwanz: [{ p: [0, 1.42, .78], r: .05, b: 4, c: M }, { p: [0, 1.34, .9], r: .07 }, { p: [0, 1.05, .97], r: .085, b: 5 }, { p: [0, .75, .97], r: .07 }, { p: [0, .56, .95], r: .015 }], schwanzp: [[1.42, .78], [1.2, .94]],
    becken: [1.3, .5], brust: [1.28, -.15], hals: [1.38, -.56], kopf: [1.86, -.95], spitze: [1.6, -1.54],
    vorn: { x: .16, h: [1.05, -.5], k: [.55, -.52], f: [0, -.52], r: [.18, .1, .07, .05], c: HELL, m: 1, c2: '#8a7a70', m2: .7, fuss: [.072, .085, .088], huf: '#33291f' }, hinten: { x: .16, h: [1.12, .55], k: [.56, .72], f: [0, .6], r: [.25, .13, .07, .052], c: HELL, m: 1, c2: '#8a7a70', m2: .7, fuss: [.072, .085, .088], huf: '#33291f' },
    ohr: { p: [.05, 1.99, -1.0], q: [.06, 2.12, -1.0], r: .034, c: HELL, m: 1, innen: '#8a6a5c' },
    extra: (B) => { auge(B, .09, 1.895, -1.14, .02); B.rohr([{ p: [0, 2.03, -1.0], r: [.03, .05], b: 3, c: M }, { p: [0, 1.96, -.86], r: [.035, .085], b: 2 }, { p: [0, 1.75, -.71], r: [.035, .1] }, { p: [0, 1.55, -.55], r: [.03, .08], b: 1 }, { p: [0, 1.5, -.42], r: .01 }], { seg: 7, sub: 3, beule: (x, y, z) => .85 + weich(x * 9, y * 14, z * 14) * .5 }); B.rohr([{ p: [0, 2.04, -1.03], r: [.04, .03], b: 3, c: M }, { p: [0, 1.96, -1.16], r: [.032, .02] }, { p: [0, 1.85, -1.24], r: [.008, .006] }], { seg: 6, sub: 2 }); B.paar((s) => B.kugel([s * .038, 1.65, -1.5], [.012, .016, .012], { b: 3, c: '#2a1e19', w: 5, h: 4 })); },
  }), mass: { g: 1, gang: 1.4, trab: 3.6, lauf: 11, schritt: 1.75, r: 1.5 }, toene: { ruf: 'tier_wiehern', froh: 'tier_schnauben', schreck: 'tier_wiehern' }, name: 'Pferd', geste: 'streicheln' };
}
function reh() {
  const F = '#a4673a', H = '#d8b58c';
  return { ...vier({ seg: 13,
    koerper: [{ p: [0, .7, .4], r: .03, c: '#f2ebdd' }, { p: [0, .7, .37], r: [.09, .1], c: '#f2ebdd' }, { p: [0, .695, .28], r: [.115, .115], c: F, u: H }, { p: [0, .67, .05], r: [.115, .105, .125], b: 0, c: F, u: H }, { p: [0, .67, -.2], r: [.11, .11, .135], b: 1, c: F, u: H }, { p: [0, .72, -.32], r: [.082, .095, .11], b: 1, c: F, u: H }, { p: [0, .8, -.385], r: [.06, .075], b: 2, c: F, u: H }, { p: [0, .885, -.43], r: [.053, .06], b: 2, c: F, u: H }, { p: [0, .945, -.475], r: [.06, .057], b: 3, c: F, u: H }, { p: [0, .935, -.54], r: [.051, .047], c: F, u: H }, { p: [0, .9, -.605], r: [.032, .029], c: '#7a4c2e', u: '#efe4d0' }, { p: [0, .885, -.645], r: [.023, .02], c: '#2a211c' }, { p: [0, .882, -.655], r: .01 }],
    schwanz: [{ p: [0, .74, .385], r: .022, b: 4, c: '#f2ebdd' }, { p: [0, .7, .425], r: .02, b: 5 }, { p: [0, .67, .425], r: .006 }], schwanzp: [[.74, .385], [.7, .42]],
    becken: [.68, .24], brust: [.67, -.08], hals: [.75, -.32], kopf: [.915, -.44], spitze: [.875, -.66],
    vorn: { x: .065, h: [.56, -.24], k: [.3, -.235], f: [0, -.245], r: [.07, .036, .022, .0155], c: F, c2: '#8a5a38', fuss: [.017, .024, .026], huf: '#221b17' }, hinten: { x: .07, h: [.6, .27], k: [.31, .37], f: [0, .3], r: [.105, .05, .023, .0165], c: F, c2: '#8a5a38', fuss: [.017, .024, .026], huf: '#221b17' },
    ohr: { p: [.045, .985, -.465], q: [.115, 1.075, -.455], r: .038, c: F, innen: '#e6d3b8' }, extra: (B) => auge(B, .046, .948, -.548, .0135),
  }), mass: { g: 1, gang: .8, trab: 2.4, lauf: 9.5, schritt: .8, r: .7, bogen: .35 }, toene: { ruf: 'tier_reh', schreck: 'tier_reh' }, name: 'Reh', geste: 'streicheln' };
}
function kuh() {
  return { ...vier({ seg: 16,
    koerper: [{ p: [0, 1.22, .95], r: .08, c: HELL, m: 1 }, { p: [0, 1.2, .86], r: [.27, .25] }, { p: [0, 1.13, .55], r: [.33, .28, .32] }, { p: [0, 1.05, .1], r: [.37, .33, .38], b: 0 }, { p: [0, 1.06, -.35], r: [.33, .31, .37], b: 1 }, { p: [0, 1.12, -.66], r: [.23, .25, .32], b: 1 }, { p: [0, 1.22, -.86], r: [.14, .18, .21], b: 2 }, { p: [0, 1.32, -1.03], r: [.13, .15], b: 3 }, { p: [0, 1.3, -1.16], r: [.13, .13] }, { p: [0, 1.17, -1.32], r: [.1, .1], m: .8 }, { p: [0, 1.06, -1.45], r: [.1, .085], c: '#d9a99a', m: 0 }, { p: [0, 1.03, -1.5], r: .05, c: '#d9a99a' }],
    schwanz: [{ p: [0, 1.38, .94], r: .035, b: 4, c: HELL, m: 1 }, { p: [0, 1.2, 1.04], r: .026 }, { p: [0, .85, 1.05], r: .02, b: 5 }, { p: [0, .62, 1.05], r: .045, c: '#2b2420', m: 0 }, { p: [0, .48, 1.05], r: .012 }], schwanzp: [[1.38, .94], [1.05, 1.05]],
    becken: [1.15, .55], brust: [1.08, -.15], hals: [1.18, -.72], kopf: [1.32, -.98], spitze: [1.01, -1.52],
    vorn: { x: .19, h: [.85, -.5], k: [.45, -.5], f: [0, -.52], r: [.16, .085, .068, .05], c: HELL, m: 1, m2: .4, fuss: [.075, .08, .09], huf: '#2c2520' }, hinten: { x: .2, h: [.95, .62], k: [.48, .76], f: [0, .66], r: [.24, .11, .066, .05], c: HELL, m: 1, m2: .4, fuss: [.075, .08, .09], huf: '#2c2520' },
    ohr: { p: [.12, 1.38, -1.05], q: [.28, 1.36, -1.03], r: .05, c: HELL, m: 1, innen: '#d9a99a' },
    extra: (B) => { auge(B, .118, 1.33, -1.2, .021); B.paar((s) => { B.rohr([{ p: [s * .08, 1.44, -1.04], r: .026, b: 3, c: '#d8cbb0' }, { p: [s * .17, 1.5, -1.06], r: .02 }, { p: [s * .19, 1.6, -1.1], r: .004, c: '#4a4036' }], { seg: 6, sub: 2, seite: [0, 0, 1] }); B.kugel([s * .045, 1.08, -1.52], [.014, .012, .01], { b: 3, c: '#4a2f2a', w: 5, h: 4 }); for (const z of [.46, .56]) B.kugel([s * .055, .66, z], [.017, .045, .017], { b: 0, c: '#dba698', w: 5, h: 4 }); }); B.kugel([0, .77, .52], [.15, .11, .17], { b: 0, c: '#e3b3a6', w: 10, h: 6 }); B.paar((s) => B.kugel([s * .29, 1.355, -1.04], [.022, .03, .005], { b: s < 0 ? 6 : 7, c: '#e8b92e', w: 5, h: 3 })); },
  }), mass: { g: 1, gang: .8, trab: 2, lauf: 5, schritt: 1.3, r: 1.4 }, toene: { ruf: 'moo', froh: 'moo', schreck: 'moo' }, name: 'Kuh', geste: 'streicheln' };
}
function biber() {
  return { ...vier({ seg: 12,
    koerper: [{ p: [0, .16, .33], r: .04, c: HELL, m: 1 }, { p: [0, .18, .26], r: [.12, .11, .1] }, { p: [0, .195, .1], r: [.155, .14, .125], b: 0 }, { p: [0, .19, -.08], r: [.14, .125, .12], b: 1 }, { p: [0, .205, -.2], r: [.105, .1, .1], b: 1 }, { p: [0, .235, -.27], r: [.088, .085], b: 3 }, { p: [0, .24, -.33], r: [.078, .068, .066] }, { p: [0, .222, -.385], r: [.05, .042] }, { p: [0, .215, -.41], r: .025, c: '#6a5a50', m: .5 }],
    schwanz: [{ p: [0, .14, .32], r: [.05, .035], b: 4, c: '#3a322d' }, { p: [0, .075, .42], r: [.075, .017] }, { p: [0, .045, .54], r: [.088, .012], b: 5 }, { p: [0, .035, .64], r: [.07, .01] }, { p: [0, .035, .69], r: [.02, .005] }], schwanzp: [[.13, .33], [.05, .5]],
    becken: [.17, .2], brust: [.18, -.02], hals: [.2, -.2], kopf: [.225, -.24], spitze: [.19, -.42],
    vorn: { x: .075, h: [.13, -.14], k: [.07, -.12], f: [0, -.15], r: [.05, .032, .024, .02], c: HELL, m: 1, c2: '#4a3f38', m2: 0, fuss: [.025, .02, .04] }, hinten: { x: .1, h: [.14, .2], k: [.07, .24], f: [0, .17], r: [.085, .05, .03, .024], c: HELL, m: 1, c2: '#4a3f38', m2: 0, fuss: [.042, .02, .075] },
    ohr: { p: [.06, .295, -.265], q: [.078, .325, -.26], r: .02, c: '#8a7a70', m: 1 }, extra: (B) => { auge(B, .057, .262, -.352, .0095); B.kugel([0, .232, -.415], [.022, .016, .013], { b: 3, c: SCHWARZ, w: 6, h: 4 }); B.paar((s) => B.kugel([s * .0085, .185, -.402], [.008, .019, .006], { b: 3, c: '#e08a2c', w: 5, h: 4 })); },
  }), mass: { g: 1.1, gang: .5, trab: 1.2, lauf: 2.2, schritt: .28, r: .5, tief: .15, schwimm: .8 }, toene: { ruf: 'tier_grunz', schreck: 'splash' }, name: 'Biber', geste: 'streicheln' };
}
function frosch() {
  const G = '#6d9a3a', H = '#dfe0b0';
  return { ...vier({ seg: 10, knickV: -1, farbe: (x, y, z, w, v, c) => Math.sin(w) > .1 && weich(x * 90, y * 60, z * 90) > .62 ? '#3f5e24' : Math.abs(x) < .003 && Math.sin(w) > .8 ? '#a9c45a' : null,
    koerper: [{ p: [0, .022, .04], r: .006, c: G, u: H }, { p: [0, .028, .03], r: [.018, .012], c: G, u: H }, { p: [0, .034, .005], r: [.028, .017, .018], b: 0, c: G, u: H }, { p: [0, .042, -.02], r: [.029, .017, .019], b: 1, c: G, u: H }, { p: [0, .046, -.04], r: [.026, .014, .016], b: 3, c: G, u: H }, { p: [0, .043, -.055], r: [.014, .008], c: G, u: H }, { p: [0, .042, -.06], r: .004 }],
    schwanzp: [[.02, .04], [.02, .04]], becken: [.026, .02], brust: [.03, .0], hals: [.036, -.025], kopf: [.04, -.03], spitze: [.042, -.06],
    vorn: { x: .025, h: [.03, -.018], k: [.017, -.01], f: [0, -.024], r: [.008, .006, .004, .0035], c: G, fuss: [.009, .003, .012] }, hinten: { x: .03, h: [.024, .026], k: [.03, .052], f: [0, .02], r: [.013, .01, .006, .005], c: G, fuss: [.011, .003, .022] },
    extra: (B) => B.paar((s) => { B.kugel([s * .015, .06, -.037], .0085, { b: 3, c: G, w: 6, h: 5 }); B.kugel([s * .02, .062, -.04], .0062, { b: 3, c: '#d9a92e', w: 6, h: 5 }); B.kugel([s * .0245, .0625, -.0415], [.003, .0026, .0035], { b: 3, c: SCHWARZ, w: 5, h: 4 }); }),
  }), typ: 'frosch', mass: { g: 1.7, gang: .4, trab: 1, lauf: 2, schritt: .1, r: .1, tief: .02, schwimm: .6 }, toene: { ruf: 'tier_quak', schreck: 'tier_quak' }, name: 'Frosch', geste: 'streicheln' };
}
function fisch() {
  const B = new Bau(), R = '#6b7a5c', H = '#e5e0cf';
  B.rohr([{ p: [0, 0, -.2], r: .006, b: 1, c: R, u: H }, { p: [0, 0, -.175], r: [.018, .024], c: R, u: H }, { p: [0, 0, -.1], r: [.036, .055, .055], c: R, u: H, b: 1 }, { p: [0, 0, 0], r: [.038, .066, .062], b: 0 }, { p: [0, 0, .1], r: [.022, .038, .036], b: 2 }, { p: [0, 0, .16], r: [.01, .018] }, { p: [0, 0, .175], r: .006 }], { seg: 10, sub: 3, bauch: [.25, -.35], farbe: (x, y, z, w) => Math.sin(w) > -.2 && rausch(Math.round(z * 90), Math.round(y * 90), 2) > .7 ? '#8d9a74' : null });
  const F = '#b5573a'; B.rohr([{ p: [0, 0, .16], r: [.003, .012], b: 2, c: F }, { p: [0, 0, .2], r: [.003, .05] }, { p: [0, 0, .24], r: [.002, .072] }, { p: [0, 0, .245], r: [.001, .06] }], { seg: 6, sub: 1 });
  B.rohr([{ p: [0, .055, -.02], r: [.003, .012], b: 0, c: F }, { p: [0, .085, .03], r: [.002, .022] }, { p: [0, .07, .07], r: .002 }], { seg: 4, sub: 1 }); B.paar((s) => { B.rohr([{ p: [s * .03, -.02, -.09], r: [.012, .003], b: 1, c: F }, { p: [s * .07, -.045, -.05], r: [.018, .002] }], { seg: 4, sub: 1, seite: [0, 0, 1] }); B.kugel([s * .023, .012, -.165], .009, { b: 1, c: '#e8c64a', w: 6, h: 4 }); B.kugel([s * .03, .012, -.167], .005, { b: 1, c: SCHWARZ, w: 5, h: 3 }); });
  const k = [[-1, 0, 0, 0], [0, 0, 0, -.05], [0, 0, 0, .06]]; while (k.length < 16) k.push([0, 0, 0, 0]);
  return { typ: 'fisch', geo: B.geometrie(), knochen: k, bein: [], mass: { g: 1.3, gang: .5, lauf: 2.5, r: .3, tief: .25, schwimm: .8 }, toene: { ruf: 'tier_platsch', schreck: 'tier_platsch' }, name: 'Fisch', geste: 'grüßen' };
}

const MACH = { taube, spatz, rotkehlchen, gans, storch, kranich, schwan, ente, entin, huhn, katze, hund, schaf, pferd, reh, kuh, biber, frosch, fisch }, fertig = {};
/** Art mit Form; beim ersten Mal gebaut, danach geteilt */
export function art(id) { if (!fertig[id]) { const a = fertig[id] = (MACH[id] ?? MACH.taube)(); a.id = id; } return fertig[id]; }
export const ARTEN = Object.keys(MACH);
/** Fell- und Gefiederfarben: [Farbe A, Farbe B, Muster 0 keins/1 Flecken/2 Streifen/3 Sprenkel, Maßstab] */
export const FELL = {
  taube: [['#ffffff', '#ffffff', 0, 1], ['#e8ecf2', '#c9ced6', 3, 60], ['#b98d74', '#8d6a58', 0, 1], ['#f6f6f6', '#5f646b', 1, 22], ['#8f959c', '#6e747c', 3, 60]],
  entin: [['#b39168', '#a07c55', 3, 60]], kueken: [['#f1cf5a', '#6b5230', 1, 16]], huhn: [['#a5562c', '#7c3c1e', 3, 40], ['#efe9dc', '#d9d0bd', 3, 40], ['#3b3532', '#59504a', 3, 40], ['#c78a4a', '#8d5a2c', 3, 40]],
  katze: [['#c9803e', '#9a5423', 2, 34], ['#8d8880', '#4f4a45', 2, 34], ['#2a2725', '#1f1d1c', 0, 1], ['#f1eee6', '#2c2927', 1, 9], ['#f3efe6', '#c4793a', 1, 10], ['#9fa3a6', '#8b9094', 3, 40]],
  hund: [['#b98046', '#a36c36', 3, 14], ['#3a302a', '#8f6238', 1, 3.6], ['#ece4d4', '#8a5a35', 1, 4.2], ['#d9b27c', '#c79a60', 3, 14], ['#4b4643', '#d8d2c8', 1, 3.2]], schaeferhund: [['#28231f', '#efe8da', 1, 2.7]],
  schaf: [['#efe8d6', '#e2d8c2', 3, 14], ['#f4eedf', '#e6ddc9', 3, 14], ['#e6dcc6', '#d5c8ac', 3, 14], ['#5a4a40', '#4a3c34', 3, 14]], pferd: [['#7a4527', '#6a3a20', 3, 5], ['#c08a4f', '#ad783f', 3, 5], ['#3d2b22', '#33241c', 3, 5], ['#d9d5cc', '#aeaaa3', 3, 6], ['#efe9dd', '#7a4a2c', 1, 1.5]],
  kuh: [['#f2eee4', '#26211e', 1, 1.5], ['#f2ece0', '#8a4a2a', 1, 1.5], ['#a8653a', '#955630', 3, 4]], biber: [['#7a5233', '#69452a', 3, 24], ['#6a4830', '#583b26', 3, 24]],
};
export function fell(id, i) { const l = FELL[id]; return l ? l[Math.floor(i) % l.length] : ['#ffffff', '#ffffff', 0, 1]; }
export { misch };

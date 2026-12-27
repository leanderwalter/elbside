// Riesenrad „Schöne Aussichten“ auf dem Weihnachtsmarkt: die Formen. gestell() steht fest und wandert in die Netze des Marktes, laufrad() und gondel() liefern je eine Geometrie, birnen() die Lichtpunkte.
// Maß: Ursprung am Boden in der Radmitte (gestell), sonst Achse des Rads bzw. Aufhängung der Gondel. Einstieg lokal -z, Radebene x-y. Freie Erfindung nach Art der Reiseräder: weißer Stahl, zwei A-Stützen, offene Gondeln mit Schirm.
import * as THREE from 'three';
import { Bau } from './weihnachtsmarkt-bau.js';
import { RAD } from './weihnachtsmarkt-plan.js';
const { sin, cos, PI } = Math, TAU = PI * 2, WEISS = '#eef0f1', ROT = '#a5262b', CREME = '#f4ead2', GOLD = '#e0b458', STAHL = '#b9bfc4', R = RAD.r, N = RAD.n, INNEN = R * .79;
/** Gondel: Boden, Sitzfläche und Augenhöhe unter bzw. über der Aufhängung, Sitzkreis */
export const GONDEL = { boden: RAD.deck - (RAD.nabe - R), sitz: .44, r: .8, kreis: .5 };
/** Podest, Treppe, Rampe, Zaun, lokal: Grenzen x0, x1, z0, z1. Danach baut auch weihnachtsmarkt.js die Körper */
export const PODEST = { x: 2.3, vorn: -3.4, hinten: -.95, treppe: -3.3, rampe: 4.5, gang: -2, zaun: 4.6, ende: 2.6, kasse: [-5.2, -2.6] };

/** Geländer von a nach e [x, y, z] mit Pfosten und zwei Holmen */
function gelaender(b, a, e, n = 0) {
  const l = Math.hypot(e[0] - a[0], e[2] - a[2]), m = n || Math.max(1, Math.round(l / 1.1)), P = (t, h) => [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t + h, a[2] + (e[2] - a[2]) * t];
  for (let i = 0; i <= m; i++) { const [x, y, z] = P(i / m, 0); b.cyl(.026, .026, 1.02, 5, { x, y, z, c: WEISS, r: .4 }); b.ball(.042, 5, 3, { x, y: y + 1.04, z, c: GOLD, r: .35 }); } b.tube([P(0, .98), P(1, .98)], .03, 5, { c: ROT, r: .4 }); b.tube([P(0, .52), P(1, .52)], .02, 4, { c: WEISS, r: .4 });
}
export function gestell(b) {
  const { x: X, vorn, hinten, treppe, rampe, gang, zaun, ende, kasse: [kx, kz] } = PODEST, D = RAD.deck, H = RAD.nabe;
  for (const x of [-1.6, 0, 1.6]) b.lampe(x, 3, -2.6, .8, 2.4); b.lampe(kx, 1.6, kz - 1.2, .8, 1.6).lampe(0, 5, 0, .5, 4); for (const s of [-1, 1]) for (const h of [3, 6.5, 10, 13]) b.lampe(s * 1.2, h, 0, .7, 3.4); b.lampe(0, H, -3.4, .9, 3).lampe(0, H, 3.4, .9, 3);
  b.in('grob', () => {
    // Grundrahmen und Stützen
    for (const s of [-1, 1]) { const z = s * 1.75, zo = s * 1.34; b.box(9.1, .24, .26, { y: .02, z, c: STAHL, r: .5 }); for (const k of [-1, 1]) { b.box(.7, .3, .7, { x: k * 4.2, y: 0, z, c: '#6f767c', r: .6 }); b.tube([[k * 4.2, .2, z], [k * .26, H, zo]], .15, 7, { c: WEISS, r: .42 }); }
      for (const t of [.26, .5, .74]) { const x = 4.2 - (4.2 - .26) * t, y = .2 + (H - .2) * t, zt = z + (zo - z) * t; b.tube([[-x, y, zt], [x, y, zt]], .065, 5, { c: WEISS, r: .42 }); } for (const [t, u] of [[.26, .5], [.5, .74]]) for (const k of [-1, 1]) { const p = (q, sk) => [sk * (4.2 - 3.94 * q), .2 + (H - .2) * q, z + (zo - z) * q]; b.tube([p(t, k), p(u, -k)], .035, 4, { c: STAHL, r: .5 }); }
      b.cyl(.4, .4, .3, 12, { y: H, z: zo + s * .04, rx: PI / 2, mid: 1, c: ROT, r: .4 }); b.at(0, H, zo + s * .22, s > 0 ? PI : 0, () => { b.cyl(.62, .62, .05, 16, { rx: PI / 2, mid: 1, c: WEISS, r: .4 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, e = a + TAU / 16, f = a - TAU / 16, p = (w, r) => [sin(w) * r, cos(w) * r, -.05]; b.tris([...p(a, .56), ...p(f, .24), 0, 0, -.07, ...p(a, .56), 0, 0, -.07, ...p(e, .24)], null, { c: i % 2 ? GOLD : ROT, r: .4, g: .12 }); } }); }
    b.tube([[-.7, .2, ende - .1], [0, H * .62, 1.55]], .07, 5, { c: WEISS }); b.tube([[.7, .2, ende - .1], [0, H * .62, 1.55]], .07, 5, { c: WEISS }); for (const x of [-4.2, -1.4, 1.4, 4.2]) b.box(.2, .2, 3.6, { x, y: 0, c: STAHL, r: .5 });
    // Antrieb hinten, Schnee auf dem Rahmen
    b.box(1.1, .8, .7, { x: 2.7, y: .1, z: 1.9, c: '#3f6a55', r: .55 }); b.cyl(.36, .36, .16, 12, { x: 2.0, y: .9, z: .98, rx: PI / 2, c: '#2a2c2e' }); b.box(1.14, .07, .74, { x: 2.7, y: .9, z: 1.9, c: '#eef3fa', tex: 'schnee', taper: .92 }); b.box(.9, 1.0, .5, { x: -3.2, y: .1, z: 2, c: '#7d8286', r: .5 }); b.box(.94, .07, .54, { x: -3.2, y: 1.1, z: 2, c: '#eef3fa', tex: 'schnee', taper: .92 });
    for (const [x, z, r] of [[-1.6, 1.4, .8], [.9, 1.9, .9], [3.6, .4, .6], [-3.6, .2, .55]]) b.lump(r, { x, y: 0, z, sy: .22, c: '#eef3fa', tex: 'schnee', noise: .16, r: .95 });
    // Podest mit Blende, Treppe und Rampe
    b.box(X * 2, .08, hinten - vorn, { y: D - .08, z: (vorn + hinten) / 2, c: '#a57d56', tex: 'quer' }); b.box(X * 2 - .06, D - .08, hinten - vorn - .06, { y: 0, z: (vorn + hinten) / 2, c: '#7a1a20', tex: 'bretter', ao: .85 }); b.box(X * 2 + .02, .05, .03, { y: D - .14, z: vorn, c: GOLD, r: .4 }); b.box(1.9, .012, .22, { y: D + .001, z: hinten - .13, c: '#e8c43c', tex: 'streif', r: .7 });
    const mz = (vorn + gang) / 2, tz = gang - vorn; for (let i = 0; i < 2; i++) b.box(.5, D / 3 * (i + 1), tz, { x: -X - .75 + i * .5, y: 0, z: mz, c: '#8f6a48', tex: 'quer' }); { const A = [X, D, vorn], B = [X, D, gang], C = [rampe, .03, gang], E = [rampe, .03, vorn]; b.platte(A, B, C, E, .06, { c: '#a57d56', tex: 'quer', rand: 'quer', randC: '#6b4a36' }); for (const z of [vorn + .03, gang - .03]) b.tris([X, 0, z, rampe, 0, z, X, D - .05, z, X, D - .05, z, rampe, 0, z, X, 0, z], null, { c: '#7a1a20' }); for (let i = 1; i < 6; i++) { const t = i / 6; b.box(.04, .015, tz - .2, { x: X + (rampe - X) * t, y: D * (1 - t) + .02 * t, z: mz, rz: -.21, c: '#6b4a36' }); } }
    // Geländer, Zaun, Tor
    gelaender(b, [-X, D, vorn + .04], [X, D, vorn + .04]); gelaender(b, [-X, D, vorn + .04], [treppe, .06, vorn + .04], 1); gelaender(b, [X, D, vorn + .04], [rampe, .03, vorn + .04], 2); gelaender(b, [X, D, gang + .02], [rampe, .03, gang + .02], 2); gelaender(b, [-X, D, gang + .02], [treppe, .06, gang + .02], 1); for (const s of [-1, 1]) { gelaender(b, [s * X, D, gang + .02], [s * X, D, hinten], 1); gelaender(b, [s * X, D, hinten], [s * 1.02, D, hinten], 1); gelaender(b, [s * zaun, 0, gang + .3], [s * zaun, 0, ende]); } gelaender(b, [-zaun, 0, ende], [zaun, 0, ende]); gelaender(b, [-zaun, 0, gang + .3], [treppe, 0, gang + .3], 1);
    // Schildbogen
    for (const s of [-1, 1]) { b.cyl(.06, .05, 3.2, 7, { x: s * 2.1, y: D, z: vorn + .06, c: WEISS, r: .4 }); b.ball(.1, 7, 5, { x: s * 2.1, y: D + 3.24, z: vorn + .06, c: GOLD, r: .3 }); } b.box(4.3, .66, .08, { y: D + 2.44, z: vorn + .02, c: '#7a1a20' }); b.quad(4.2, .5625, { y: D + 2.49, z: vorn - .03, uv: 'rad', r: .65 }); for (const x of [-1.3, 0, 1.3]) b.lampe(x, D + 2.5, vorn - .75, .75, 1.7); b.quad(4.2, .5625, { y: D + 2.49, z: vorn + .07, ry: PI, uv: 'rad', r: .65 }); b.box(4.4, .1, .2, { y: D + 3.1, z: vorn + .02, c: '#eef3fa', tex: 'schnee', taper: .95 });
    // Kassenhäuschen, Fenster nach vorn
    b.at(kx, 0, kz, 0, () => { b.box(1.1, .1, 1.1, { y: -.02, c: '#5b4838' }); b.box(1.06, 1, 1.06, { y: .06, c: CREME, tex: 'bretter', sm: 1.4 }); for (const x of [-.5, .5]) for (const z of [-.5, .5]) b.box(.08, 2.1, .08, { x, y: .06, z, c: ROT }); b.box(1.0, 1.1, .05, { y: 1.05, z: .5, c: CREME, tex: 'bretter' }); for (const s of [-1, 1]) b.box(.05, 1.1, 1, { x: s * .5, y: 1.05, c: CREME, tex: 'bretter' }); b.box(1.2, .05, .36, { y: 1.05, z: -.62, c: '#c9a06a', tex: 'quer' }); b.box(1.12, .2, 1.12, { y: 2.08, c: ROT }); b.cyl(.9, .06, .62, 4, { y: 2.26, ry: PI / 4, c: ROT, tex: 'schindel', r: .8 }); b.cyl(.72, .1, .5, 4, { y: 2.42, ry: PI / 4, c: '#eef3fa', tex: 'schnee' }); b.ball(.1, 7, 5, { y: 2.98, c: GOLD, r: .3 }); b.box(.34, .012, .24, { x: .22, y: 1.1, z: -.62, c: '#fbf6e8' }); b.cyl(.06, .06, .09, 8, { x: -.3, y: 1.1, z: -.6, c: '#2f5a48' }); });
  });
  b.girlande(Array.from({ length: 7 }, (_, i) => [2.1 * (1 - i / 3), D + 2.4 - (i % 2) * .1, vorn - .02]), { lichter: 18, schleifen: [0, 3, 6] }); b.girlande([[kx + .58, 2.12, kz - .6], [kx, 2.02, kz - .6], [kx - .58, 2.12, kz - .6]], { lichter: 7, schleifen: [1], w: .13 });
  b.in('fein', () => { for (const s of [-1, 1]) b.birne(s * .5, D + .02, hinten, { q: .03, schein: .4 }); }); b.kreis(0, -3.6, 3.6, 1); b.kreis(0, 0, 5.4, .7); b.kreis(kx, kz - 1.2, 2.2, .7);
}

/** eine Geometrie aus allem, was fn baut; schein = gemaltes Licht 0..1 zusätzlich */
function netz(F, fn, schein) {
  const b = new Bau(F, 23); b.THREE = THREE; b.gruppe(() => fn(b)); const T = b.T.grob0; for (let i = 2; i < T.m.length; i += 4) T.m[i] = Math.max(T.m[i], schein * 255); const it = b.netze({ fest: null, cut: null }, false); let r; do r = it.next(); while (!r.done); const g = r.value.netze[0].geometry; g.computeBoundingSphere(); return g;
}
/** Drehender Teil: Nabe, zwei Scheiben aus Speichen und Ringen, Querstreben */
export const laufrad = (F) => netz(F, (b) => {
  const P = (a, r, z) => [sin(a) * r, -cos(a) * r, z], A = (i) => i / N * TAU; b.cyl(.3, .3, 2.5, 14, { rx: PI / 2, mid: 1, c: STAHL, r: .35 });
  for (const z of [-1, 1]) { b.cyl(.74, .74, .1, 18, { z, rx: PI / 2, mid: 1, c: ROT, r: .4 }); for (const [r, n, d, c] of [[R, N * 2, .058, WEISS], [INNEN, N * 2, .042, WEISS], [R * .4, N, .034, CREME]]) for (let i = 0; i < n; i++) b.tube([P(i / n * TAU, r, z), P((i + 1) / n * TAU, r, z)], d, 4, { c, r: .4 });
    for (let i = 0; i < N; i++) { b.tube([P(A(i + .5), .7, z), P(A(i + .5), R, z)], .05, 4, { c: WEISS, r: .4 }); /* Speichen zwischen den Gondeln: so bleibt der Blick nach vorn frei */ for (const k of [-.5, .5]) b.tube([P(A(i + k), INNEN, z), P(A(i), R, z)], .03, 4, { c: ROT, r: .45 }); } }
  for (let i = 0; i < N; i++) { b.tube([P(A(i), R, -1.06), P(A(i), R, 1.06)], .055, 5, { c: GOLD, r: .35 }); const h = A(i + .5); b.tube([P(h, INNEN, -1), P(h, INNEN, 1)], .035, 4, { c: WEISS, r: .4 }); b.tube([P(h, R * .4, -1), P(h, R * .4, 1)], .03, 4, { c: WEISS, r: .4 }); if (i % 2) b.tube([P(h, INNEN, -1), P(h, R * .4, 1)], .022, 3, { c: STAHL }); else b.tube([P(h, INNEN, 1), P(h, R * .4, -1)], .022, 3, { c: STAHL }); }
}, .26);
/** Eine Gondel unter ihrer Aufhängung: runder Korb mit Bank, Drehteller, vier Stangen, Schirm in Rot und Creme */
export const gondel = (F) => netz(F, (b) => {
  const y = GONDEL.boden, r = GONDEL.r, dach = -.42, S = 14, P = (a, q, h) => [sin(a) * q, h, cos(a) * q]; b.lampe(0, dach - .12, 0, 1.1, 1.3);
  b.lathe([[0, y - .06], [.56, y - .05], [.68, y + .1], [r - .03, y + .5], [r, y + .92]], S, { c: ROT, r: .4 }); b.lathe([[r + .02, y + .9], [r + .02, y + .97], [r - .05, y + .97], [r - .06, y + .5], [.66, y + .46]], S, { c: CREME, r: .5 }); b.lathe([[.7, y + GONDEL.sitz], [.36, y + GONDEL.sitz], [.36, y + .02]], S, { c: '#8f5f3a', tex: 'quer', r: .6 }); b.cyl(.6, .6, .02, S, { y: y - .01, c: '#6b4a36', tex: 'quer' }); b.cyl(r + .004, r - .02, .05, S, { y: y + .68, c: GOLD, open: true, r: .35 });
  b.cyl(.03, .03, .72, 6, { y, c: STAHL, r: .35 }); b.cyl(.17, .17, .03, 12, { y: y + .72, c: STAHL, r: .3 }); for (const k of [1, 3, 5, 7]) { const a = k / 8 * TAU; b.tube([P(a, r - .02, y + .9), P(a, r - .06, dach)], .022, 5, { c: WEISS, r: .35 }); }
  const Q = .93, n = 12; for (let i = 0; i < n; i++) { const a = i / n * TAU, e = (i + 1) / n * TAU, c = i % 2 ? ROT : CREME; b.tris([...P(a, Q, dach), ...P(e, Q, dach), ...P(e, .42, dach + .24), ...P(a, Q, dach), ...P(e, .42, dach + .24), ...P(a, .42, dach + .24), ...P(a, .42, dach + .24), ...P(e, .42, dach + .24), 0, dach + .34, 0], null, { c, r: .8 }); b.tris([...P(e, Q - .01, dach + .01), ...P(a, Q - .01, dach + .01), 0, dach + .3, 0], null, { c: i % 2 ? '#8a2f30' : '#d8c8a8', r: .9, ao: .8 }); b.tris([...P(a, Q, dach), ...P((a + e) / 2, Q, dach - .13), ...P(e, Q, dach), ...P(e, Q - .005, dach), ...P((a + e) / 2, Q - .005, dach - .13), ...P(a, Q - .005, dach)], null, { c: i % 2 ? CREME : ROT, r: .8 }); }
  b.lathe([[.5, dach + .21], [.3, dach + .33], [0, dach + .38]], 10, { c: '#eef3fa', tex: 'schnee', r: .9 }); b.cyl(.05, .035, .1, 6, { y: -.09, c: GOLD, r: .3 }); b.tube([[0, 0, -.98], [0, 0, .98]], .04, 5, { c: STAHL, r: .35 }); for (const s of [-1, 1]) b.tube([[0, 0, s * .3], [0, dach + .3, s * .12]], .03, 4, { c: STAHL });
}, .22);

/** Lichtpunkte: { ort: xyz, dat: [Gondel + 1 oder 0, Abstand 0..1, Winkel, Größe] } */
export function birnen() {
  const o = [], d = [], setz = (a, r, z, g) => { o.push(sin(a) * r, -cos(a) * r, z); d.push(0, r / R, a, g); };
  for (const z of [-1.1, 1.1]) { for (let i = 0; i < N * 4; i++) setz(i / N / 4 * TAU, R, z, .8); for (let i = 0; i < N * 2; i++) setz(i / N / 2 * TAU, INNEN, z, .62); for (let i = 0; i < N; i++) for (let k = 0; k < 8; k++) setz((i + .5) / N * TAU, 1.3 + k * 1.02 + (i % 2) * .5, z, .66); for (let i = 0; i < 12; i++) setz(i / 12 * TAU, .78, z * 1.5, .8); }
  for (let i = 0; i < N; i++) for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; o.push(sin(a) * .95, -.44, cos(a) * .95); d.push(i + 1, .5, i / N * TAU, .55); } return { ort: new Float32Array(o), dat: new Float32Array(d) };
}

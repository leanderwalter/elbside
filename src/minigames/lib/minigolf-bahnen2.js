// Die Bahnen 6 bis 9, gleiche Spielregeln wie in minigolf-bahnen.js.
import { DT, R, glatt, smooth } from './minigolf-physik.js';
import { kreis } from './minigolf-bau.js';
import { BLAU, DACH, DUNKELHOLZ, GOLD, HOLZ, ROT, SAND, SCHIEFER, STEIN, WEISS, ZIEGEL, klotz, matte, mix, phase, riegel, spitzbogen, zinne } from './minigolf-bahnen.js';
const { sin, cos, PI, max, min, abs, hypot } = Math, TAU = PI * 2;
/** Glasrohr mit farbigen Ringen */
function glasrohr(k, P, r, f, o = {}) { if (k.kopflos) return; k.schlauch(P, r, '#dfeef2', { s: 'glas', seg: 12, roh: true }); const Q = glatt(P, o.ab ?? .42), n = Q.length; for (let i = 0; i < n; i++) { const a = Q[max(0, i - 1)], b = Q[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, d = [(b[0] - a[0]) / l * .035, (b[1] - a[1]) / l * .035, (b[2] - a[2]) / l * .035], q = Q[i]; k.stab([q[0] - d[0], q[1] - d[1], q[2] - d[2]], [q[0] + d[0], q[1] + d[1], q[2] + d[2]], r + .014, f, { seg: 14, s: 'glanz' }); } }

// ---------------------------------------------------------------- 6 Trabi-Rampe
export function trabirampe(k, B) {
  B.boden = -.16; const F = '#4f9470', Z0 = -5.75, L = 1.7, zR = -2.9, hr = (x, z) => .55 * Math.pow(min(1, max(0, (zR - z) / L)), 1.7), hh = (x, z) => .27 * smooth(-6.95, -8.05, z), wo = (T) => Z0 + .16 * sin(T * TAU / 6);
  k.filz([-.85, .8, .85, .8, 1, -1, 1.7, -1.9, 1.7, -9.3, 1.2, -9.8, -1.2, -9.8, -1.7, -9.3, -1.7, -1.9, -1, -1], { h: hh, farbe: F, res: .15 });
  k.filz([-.42, zR, .42, zR, .42, zR - L, -.42, zR - L], { h: hr, art: 'holz', offen: [0, 2], kante: false, s: 'matt', farbe: '#c79a5e', farbe2: '#b98a4e', muster: (x, z) => (Math.floor(z / .12) & 1), bande: { hoch: .07, dick: .05, farbe: ROT, unten: 0 }, res: .1 });
  B.wand({ x0: -.42, z0: zR - L, x1: .42, z1: zR - L, a0: -.3, b0: .52, t: .03, e: .4 });
  const auto = [[0, .24, 0, .35, .15, .68], [0, .43, .04, .3, .09, .3]].map(([x, y, dz, hx, hy, hz]) => B.kasten({ x, y, z: Z0, hx, hy, hz, e: .5, art: 'trabi', set(T) { this.z = wo(T) + dz; this.vz = (wo(T) - wo(T - DT)) / DT; } }));
  for (const x of [-1.08, 1.08]) for (const [z, s] of [[-4.2, 1], [-6.2, -1]]) { const X = x + s * Math.sign(x) * .22; B.pfost({ x: X, z, r: .1, y1: .3, e: .7, art: 'gummi' }); if (!k.kopflos) k.zyl(.1, .1, .07, X, 0, z, '#26282b', { seg: 16 }).zyl(.1, .1, .07, X, .08, z, '#e8e4da', { seg: 16 }).zyl(.1, .1, .07, X, .16, z, '#26282b', { seg: 16 }); }
  matte(k); k.loch(0, -8.6); B.loch.y = .27;
  if (!k.kopflos) {
    k.gitter((u, v) => [mix(-.42, .42, u), hr(0, zR - L) * v, zR - L], 1, 1, '#8a6238', { um: false, roh: true }); for (let i = 0; i < 4; i++) { const z = zR - L * (.4 + i * .18); k.kiste(.86, .02, .03, 0, hr(0, z) - .06, z, DUNKELHOLZ); }
    const A = k.teil(), T1 = '#8fb8cf', T2 = '#f0ece0'; // Trabant 601, himmelblau: vorn liegt bei -z
    A.kiste(.7, .15, 1.36, 0, .12, 0, T1, { oben: 1.02, obenZ: 1.0 }).kiste(.71, .11, 1.33, 0, .265, 0, T1, { oben: .95, obenZ: .985 }).kiste(.6, .16, .68, 0, .37, .05, T2, { oben: .86, obenZ: .76 }).kiste(.605, .115, .5, 0, .385, .05, '#26343c', { oben: .9, obenZ: .9, s: 'glanz', roh: true }).kiste(.53, .12, .652, 0, .383, .05, '#26343c', { oben: .9, obenZ: .8, s: 'glanz', roh: true }).kiste(.52, .02, .5, 0, .525, .05, T2);
    for (const x of [-.33, .33]) for (const z of [-.44, .42]) A.zyl(.105, .105, .08, x + .04, .105, z, '#1d1e20', { rz: PI / 2, seg: 18 }).zyl(.055, .055, .09, x + .045, .105, z, '#c9ccce', { rz: PI / 2, seg: 12, s: 'glanz' });
    for (const z of [-.7, .69]) A.kiste(.72, .05, .04, 0, .13, z, '#c9ccce', { s: 'glanz' }); for (const x of [-.25, .25]) A.zyl(.055, .055, .03, x, .27, -.665, '#fff4cf', { rx: -PI / 2, seg: 14, s: 'glanz', roh: true }).ring(.058, .009, x, .27, -.69, '#c9ccce', { s: 'glanz', seg: 14 }).kiste(.06, .11, .02, x * 1.16, .22, .685, ROT, { s: 'glanz', roh: true });
    A.kiste(.34, .07, .02, 0, .235, -.685, '#4d565c').kiste(.24, .055, .01, 0, .17, .695, WEISS, { roh: true }).kiste(.18, .02, .012, 0, .187, .697, '#222', { roh: true }).kiste(.5, .02, .34, 0, .55, .05, '#6a4a2c').kiste(.2, .1, .28, -.12, .57, .05, '#7a4f33').kiste(.18, .08, .24, .13, .57, .04, '#3f5f46').kiste(.1, .06, .2, .1, .65, .04, ROT).stab([.2, .13, .66], [.2, .13, .76], .014, '#555');
    const R1 = []; for (let i = 0; i < 6; i++) { const q = k.teil(); q.kugel(.05, 0, 0, 0, '#c9ced2', { seg: 8, seg2: 6, roh: true }); R1.push(q); }
    k.bild.push((T) => { const z = wo(T); A.g.position.set(0, .004 * sin(T * 41), z); A.g.rotation.z = .006 * sin(T * 37); R1.forEach((q, i) => { const a = phase(T * .9, 1, i / 6); q.g.position.set(.2 + .06 * sin(i * 4 + a * 3), .15 + a * .42, z + .8 + a * .3); q.g.scale.setScalar(.35 + 1.1 * a * (1 - a) * 2.2); q.g.visible = a < .92; }); });
    // Reifenstapel hinten, Zapfsäule, Wimpel
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) k.ring(.13, .055, -1.15 + i * .33, -.05 + j * .11, -10.12, j ? '#2b2d30' : i & 1 ? '#e8e4da' : '#c23b30', { rx: PI / 2, seg: 16, seg2: 7 });
    k.kiste(.34, .86, .26, 2.1, -.16, -5.6, '#d9d2be').kiste(.36, .16, .28, 2.1, .7, -5.6, ROT).kiste(.22, .13, .02, 2.1, .5, -5.46, '#f7f3e6', { roh: true }).kiste(.02, .13, .22, 1.92, .5, -5.6, '#f7f3e6', { roh: true }).schlauch([[1.93, .42, -5.5], [1.8, .1, -5.4], [1.85, 0, -5.55], [1.92, .3, -5.68]], .016, '#1d1e20');
    k.stab([-2.0, -.16, -9.4], [-2.0, 1.9, -9.4], .02, WEISS).stab([2.0, -.16, -9.4], [2.0, 1.9, -9.4], .02, WEISS); for (let i = 0; i < 13; i++) { const u = (i + .5) / 13, y = 1.87 - .28 * sin(PI * u); k.platte([-.08, 0, .08, 0, 0, -.17], .006, mix(-2, 2, u), y, -9.4, [ROT, WEISS, BLAU, GOLD][i % 4], { roh: true }); } k.schlauch(Array.from({ length: 9 }, (_, i) => [mix(-2, 2, i / 8), 1.88 - .28 * sin(PI * i / 8), -9.4]), .006, '#333', { seg: 5 });
  }
  k.hoch.push({ x: 0, z: Z0, hx: .37, hz: .85, h: .56 }, { x: 0, z: Z0 + .05, hx: .32, hz: .48, h: .9 }, { x: -2, z: -9.4, r: .05, h: 2.06 }, { x: 2, z: -9.4, r: .05, h: 2.06 }, { x: 0, z: -4.2, hx: .46, hz: .42, h: .75 }, { x: 0, z: -10.12, hx: 1.36, hz: .2, h: .6 }, { x: 2.1, z: -5.6, hx: .2, hz: .17, h: 1.05 });
  return { name: 'Trabi-Rampe', par: 3, tipp: 'Volle Pulle über den Trabi. Zu lahm? Dann hupt er.', blick: [0, .3, -5.6], ton: 'trabi' };
}

// ---------------------------------------------------------------- 7 Schwanenteich
export function schwanenteich(k, B) {
  B.boden = -.42; const F = '#5a9f55', cz = -6.2, ri = 1.22, wy = -.3, LX = .42, LZ = cz - .12, h0 = (x, z) => .05 + .1 * smooth(.2, 1.2, hypot(x, z - cz)), yl = h0(LX, LZ), hi = (x, z) => mix(yl, h0(x, z), smooth(.15, .32, hypot(x - LX, z - LZ))), hr = (x, z) => .36 * Math.pow(min(1, max(0, (-1.5 - z) / 1.4)), 1.7), hs = (x, z) => .16 * smooth(-2.9, -5.2, z), S = (T) => -PI / 2 + .68 * sin(T * TAU / 9), schwan = { x: 0, z: 0, w: 0 };
  k.filz([-.85, .8, .85, .8, 1.05, -.7, 1.3, -1.5, 1.3, -2.9, -2.4, -2.9, -2.4, -1.5, -1.6, -.9, -1.05, -.3], { offen: [4], farbe: F, stirn: STEIN });
  k.filz([-.32, -1.5, .32, -1.5, .32, -2.9, -.32, -2.9], { h: hr, offen: [0, 2], kante: false, art: 'holz', s: 'matt', farbe: '#c79a5e', farbe2: '#b98a4e', muster: (x, z) => (Math.floor(z / .1) & 1), res: .1, bande: { hoch: .06, dick: .05, farbe: WEISS, unten: 0 } });
  k.filz(kreis(0, cz, ri, 44), { h: hi, farbe: '#67ab58', rand: false, stirn: '#a58d5e', res: .1 });
  B.bogen({ cx: 0, cz, r: ri + .03, w0: .12, w1: PI - .28, a0: -.2, b0: .52, t: .06, e: .3, art: 'schilf' }); // federt: wer mit voller Wucht kommt, rollt vorn wieder ins Wasser
  k.filz([-1.62, -2.9, -1.62, -5.9, -1.0, -5.9, -1.0, -6.42, -1.72, -6.42, -2.14, -6.0, -2.14, -2.9], { offen: [0, 1, 2, 6], h: hs, art: 'holz', fr: .9, s: 'matt', farbe: '#a87c4d', farbe2: '#96693d', muster: (x, z) => (Math.floor(z / .09) & 1), kante: false, bande: { hoch: .09, dick: .06, farbe: '#8b6138', unten: -.2 } });
  B.wasser.push({ y: wy, in: (x, z) => z < -2.88 && abs(x) < 3.4 }); B.wand({ x0: -2.4, z0: -2.88, x1: 1.3, z1: -2.88, a0: -1, b0: -.01, t: .02, e: .3 });
  B.dyn.push({ set(T) { const w = S(T), r = 1.86; schwan.x = r * cos(w); schwan.z = cz - r * sin(w); schwan.w = w; schwan.v = (S(T) - S(T - DT)) / DT; } });
  for (const [vor, y, r] of [[0, -.14, .28], [.4, .24, .08], [.44, .52, .1]]) B.kuppel({ x: 0, y, z: 0, r, e: .7, schub: .2, art: 'schwan', set() { const s = Math.sign(schwan.v || 1), tx = -sin(schwan.w) * s, tz = -cos(schwan.w) * s; this.x = schwan.x + tx * vor; this.z = schwan.z + tz * vor; this.vx = tx * abs(schwan.v) * 1.86; this.vz = tz * abs(schwan.v) * 1.86; } });
  matte(k); k.loch(LX, LZ); B.loch.y = yl;
  if (!k.kopflos) {
    const oval = []; for (let i = 0; i <= 40; i++) { const a = mix(-.12, PI + .12, i / 40); oval.push(3.25 * cos(a), -2.9 - max(0, 3.4 * sin(a) + .35) * 1.9); } const N = oval.length / 2;
    k.gitter((u, v) => { const i = Math.round(u * (N - 1)); return [oval[i * 2] * v, wy, mix(-2.9, oval[i * 2 + 1], v)]; }, N - 1, 1, '#fff', { s: 'wasser', roh: true, um: false }).gitter((u, v) => { const i = Math.round(u * (N - 1)); return [oval[i * 2] * v, -.4, mix(-2.9, oval[i * 2 + 1], v)]; }, N - 1, 1, '#4f6250', { roh: true, um: false });
    for (let i = 0; i < N; i++) { const a = i * 1.7; k.kugel(.13 + .05 * sin(a), oval[i * 2] * 1.02, -.31 + .03 * cos(a), oval[i * 2 + 1] - .05, i % 3 ? '#a9a08f' : '#8f8778', { seg: 7, seg2: 5, sy: .7, ry: a }); }
    for (const x of [-3.0, -2.6, 1.7, 2.2, 2.7, 3.1]) k.kugel(.15, x, -.3, -2.95, '#a9a08f', { seg: 7, seg2: 5, sy: .8 });
    for (let i = 0; i < 74; i++) { const w = .1 + (PI - .36) * ((i * .618) % 1), r = ri + .02 + .09 * ((i * .37) % 1), x = r * cos(w), z = cz - r * sin(w), h = .34 + .2 * ((i * .73) % 1), n = .05 * sin(i * 3.3); k.stab([x, .0, z], [x + n, h, z - .02], .011, i % 3 ? '#6f9a45' : '#8aa850', { r1: .003, seg: 5 }); if (i % 4 === 0) k.zyl(.018, .018, .09, x + n, h - .02, z - .02, '#6a4526', { seg: 7 }); }
    for (const [x, z] of [[-1.55, -3.4], [-2.2, -3.4], [-1.55, -4.7], [-2.2, -4.7], [-1.55, -5.8], [-2.2, -5.85], [-1.7, -6.5], [-1.1, -6.5]]) k.zyl(.035, .04, .6, x, -.45, z, DUNKELHOLZ, { seg: 8 });
    for (const [x, z, s] of [[2.2, -5.2, 1], [1.9, -7.6, .8], [-2.4, -7.7, 1.1], [2.5, -6.4, .7], [-1.2, -8.3, .8]]) for (let j = 0; j < 3; j++) k.zyl(.17 * s, .17 * s, .008, x + .3 * s * cos(j * 2.2), wy + .004, z + .3 * s * sin(j * 2.2), '#4e8b47', { seg: 14 }).kugel(j ? .001 : .06 * s, x + .3 * s, wy + .04, z, '#f3c7d3', { seg: 8, seg2: 6, sy: .7 });
    k.stab([.95, .15, cz - .75], [.95, .55, cz - .75], .02, HOLZ).kiste(.32, .24, .26, .95, .5, cz - .75, WEISS).platte([-.22, 0, .22, 0, 0, .17], .34, .95, .73, cz - .75, ROT).kiste(.1, .12, .01, .95, .53, cz - .615, '#1d1e20', { roh: true });
    const M = k.teil(); M.dreh([[0, -.3], [.12, -.24], [.2, -.05], [.2, .1], [.12, .26], [.03, .4], [0, .42]], 0, .02, 0, '#fbfaf5', { rx: PI / 2 + .0, seg: 16 }); for (const s of [-1, 1]) M.kugel(.17, s * .1, .1, .08, '#ffffff', { sx: .5, sy: .75, sz: 1.5, rx: .18 }); // Martin
    M.schlauch([[0, .05, -.2], [0, .2, -.31], [0, .36, -.24], [0, .49, -.22], [0, .53, -.3]], .042, '#fbfaf5', { seg: 9 }).kugel(.062, 0, .53, -.32, '#fbfaf5', { sz: 1.25 }).kegel(.03, .12, 0, .515, -.37, '#e58a2b', { rx: -PI / 2, seg: 8 }).kugel(.02, 0, .555, -.375, '#1c1c1e', { seg: 7, seg2: 5 }).kugel(.011, .045, .545, -.345, '#111', { seg: 6, seg2: 5 }).kugel(.011, -.045, .545, -.345, '#111', { seg: 6, seg2: 5 }).kiste(.14, .1, .006, .02, .47, -.47, '#f5efdc', { ry: .5, rz: .2, roh: true });
    k.bild.push((T) => { const s = Math.sign(schwan.v || 1), tx = -sin(schwan.w) * s, tz = -cos(schwan.w) * s, ziel = Math.atan2(-tx, -tz); let d = ziel - M.g.rotation.y; while (d > PI) d -= TAU; while (d < -PI) d += TAU; M.g.rotation.y += d * .09; M.g.scale.setScalar(1.5); M.g.position.set(schwan.x, wy + .04 + .012 * sin(T * 2.4), schwan.z); M.g.rotation.x = .03 * sin(T * 1.7); });
  }
  return { name: 'Schwanenteich', par: 3, tipp: 'Von der Rampe auf die Insel, das Loch liegt rechts. Martin hat Vorfahrt.', blick: [0, .1, -5.4], ton: 'teich' };
}

// ---------------------------------------------------------------- 8 Chemiewerk
export function chemiewerk(k, B, rnd = Math.random) {
  B.boden = -.16; const F = '#7d9a4a', mx = [-1.65, -.55, .55, 1.65], FA = [ROT, GOLD, BLAU, '#4f9a5a'], Zw = -3.6, h1 = (x, z) => .17 * smooth(-2.0, -3.4, z); // wer die Öffnung verfehlt, rollt von selbst zurück und darf noch einmal frei zielen
  const P4 = [0, 1, 2, 3]; do for (let i = 3; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [P4[i], P4[j]] = [P4[j], P4[i]]; } while (P4.some((v, i) => v === i && v === 1)); // Öffnung i -> Ausgang P4[i]; 0 Becken, 1 Ass, 2 Umweg, 3 Rücklauf
  k.filz([-.85, .8, .85, .8, 1, -.7, 2.2, -1.3, 2.2, -3.6, -2.2, -3.6, -2.2, -1.3, -1, -.7], { h: h1, farbe: F, offen: [4], kante: false, res: .16 });
  k.filz([-2.2, -7.1, 2.2, -7.1, 2.2, -9.7, 1.7, -10.2, -1.7, -10.2, -2.2, -9.7], { farbe: F });
  B.flaeche({ pts: [-2.2, -7.1, -1.05, -7.1, -1.05, -8.5, -2.2, -8.5], h: .001, fr: 4.5, art: 'schlamm' }); riegel(k, B, -1.0, -7.1, -1.0, -8.1, '#d9b23c', { t: .04 });
  const LK = [-2.3, -1.83, -1.47, -.73, -.37, .37, .73, 1.47, 1.83, 2.3]; for (let i = 0; i < 10; i += 2) { const a = LK[i], b = LK[i + 1]; klotz(k, B, b - a, .52, .16, (a + b) / 2, .02, Zw - .08, '#aeb4b6', { e: .5, art: 'metall' }); }
  B.kasten({ x: 0, y: .75, z: Zw - .08, hx: 2.3, hy: .2, hz: .08, e: .5, art: 'metall' });
  const auf = (T, i) => { const p = phase(T, 5.2, i * 1.3); return smooth(0, .3, p) * (1 - smooth(2.9, 3.2, p)); }, TOR = mx.map((x, i) => B.kasten({ x, y: .3, z: Zw + .035, hx: .19, hy: .15, hz: .02, e: .5, art: 'metall', set(T) { const a = auf(T, i); this.y = .32 + .34 * a; this.vy = 0; this.offen = a > .5; } }));
  const ROHRE = mx.map((x, i) => { const z = P4[i], X = mx[z], zi = -4.15 - i * .42, yi = 1.75 - i * .36, y0 = .17 + R + .015, P = [[x, y0, Zw + .02], [x, y0, Zw - .2]];
    if (zi < Zw - .5) P.push([x, y0, zi + .22]); P.push([x, y0 + .22, zi], [x, yi - .2, zi]); const d = Math.sign(X - x); if (d) P.push([x + d * .18, yi, zi], [X - d * .18, yi, zi]); else P.push([x, yi, zi - .05]);
    if (z === 3) P.push([2.62, yi, zi + .02], [2.7, yi - .15, zi + .3], [2.7, .3, -2.6], [2.66, .12, -2.0], [2.35, .1, -1.72], [2.05, R + .02, -1.7]); else P.push([X, yi, zi - .2], [X, yi, -6.35], [X, yi - .22, -6.6], [X, .3, -6.6], [X, .1, -6.8], [X, R + .012, -7.05], [X, R + .008, -7.2]);
    B.rohr({ pts: P, w: .165, h: .3, v: (u, v) => u < .08 ? max(1.3, v) : u > .93 ? [1.5, 2.0, 3.6, 1.6][z] : 2.5 }); if (z === 3 && !k.kopflos) k.stab([2.7, -.16, -3.2], [2.7, .55, -3.2], .03, STEIN); glasrohr(k, P, .085, FA[i]); return P; });
  matte(k); k.loch(-.55, -9.2);
  if (!k.kopflos) {
    k.kiste(4.76, .06, .22, 0, .95, Zw - .08, '#d9b23c'); for (let i = 0; i < 24; i += 2) k.kiste(.1, .062, .222, -2.28 + i * .2, .9495, Zw - .08, '#26282b', { roh: true });
    mx.forEach((x, i) => { k.ring(.2, .024, x, .27, Zw + .0, FA[i], { s: 'glanz', seg: 24 }).kiste(.3, .16, .02, x, .74, Zw + .012, FA[i], { roh: true }).kiste(.24, .1, .022, x, .77, Zw + .014, WEISS, { roh: true }); for (let j = 0; j <= i; j++) k.zyl(.016, .016, .006, x + (j - i / 2) * .05, .82, Zw + .025, '#26282b', { rx: PI / 2, seg: 10, roh: true });
      const G = k.teil(); G.kiste(.38, .3, .03, 0, -.15, 0, '#c9ced0', { s: 'glanz' }); for (let j = 0; j < 4; j++) G.kiste(.05, .3, .032, -.135 + j * .09, -.15, .001, j & 1 ? '#26282b' : '#e6c13c', { roh: true, rz: .0 }); const an = k.teil(), zu = k.teil(); an.kugel(.035, x + .2, .84, Zw + .03, '#58e06a', { s: 'glut', seg: 10, seg2: 8 }); zu.kugel(.035, x + .2, .84, Zw + .03, '#e0402f', { s: 'glut', seg: 10, seg2: 8 }); k.bild.push(() => { G.g.position.set(x, TOR[i].y, Zw + .035); an.g.visible = TOR[i].offen; zu.g.visible = !TOR[i].offen; }); });
    // Gerüst und Anlage
    for (const x of [-2.05, 0, 2.15]) for (const z of [-4.0, -6.45]) k.kiste(.06, 2.05, .06, x, -.16, z, '#8b9498'); for (const y of [.62, 1.3, 1.9]) for (const z of [-4.0, -6.45]) k.kiste(4.3, .05, .05, .05, y, z, '#8b9498'); for (const x of [-2.05, 0, 2.15]) for (const y of [.62, 1.3, 1.9]) k.kiste(.05, .05, 2.5, x, y, -5.22, '#8b9498');
    k.zyl(.5, .5, 1.5, -2.9, -.16, -5.0, '#dfe3e2', { seg: 24 }).kugel(.5, -2.9, 1.34, -5.0, '#dfe3e2', { sy: .4 }).ring(.505, .02, -2.9, .9, -5, ROT, { rx: PI / 2 }).zyl(.42, .42, 1.1, -2.85, -.16, -6.2, '#c7cfd0', { seg: 24 }).kugel(.42, -2.85, .94, -6.2, '#c7cfd0', { sy: .4 }).kugel(.55, 3.25, .55, -5.6, '#e6e2d4', { seg: 22, seg2: 14 }); for (let i = 0; i < 5; i++) k.stab([3.25 + .45 * cos(i * 1.257), -.16, -5.6 + .45 * sin(i * 1.257)], [3.25 + .4 * cos(i * 1.257), .5, -5.6 + .4 * sin(i * 1.257)], .025, '#8b9498');
    k.zyl(.13, .2, 3.1, 3.1, -.16, -7.2, '#d8d2c4', { seg: 18 }); for (const y of [2.2, 2.6]) k.zyl(.152 - (y - 2.2) * .02, .158 - (y - 2.2) * .02, .16, 3.1, y, -7.2, ROT, { seg: 18 }); const D = []; for (let i = 0; i < 7; i++) { const q = k.teil(); q.kugel(.14, 0, 0, 0, '#f4f4f1', { seg: 10, seg2: 8, roh: true }); D.push(q); } k.bild.push((T) => D.forEach((q, i) => { const a = phase(T * .22, 1, i / 7); q.g.position.set(3.1 + a * .7 + .05 * sin(i * 5), 3.0 + a * 1.3, -7.2 + .1 * sin(i * 3 + a * 4)); q.g.scale.setScalar((.4 + 1.6 * a) * (1 - smooth(.7, 1, a)) + .001); }));
    k.kiste(1.16, .012, 1.4, -1.63, -.002, -7.8, '#7a6a46', { roh: true }); for (let i = 0; i < 9; i++) k.kugel(.05 + .03 * (i % 3), -2.05 + (i * .37 % 1) * .9, .0, -7.3 - (i * .61 % 1) * 1.1, '#8d7c54', { sy: .25, seg: 9, seg2: 6 });
  }
  k.hoch.push({ x: .05, z: -5.2, hx: 2.15, hz: 1.3, h: 2.1 }, { x: 0, z: Zw - .05, hx: 2.35, hz: .15, h: 1.15 });
  return { name: 'Chemiewerk', par: 3, tipp: 'Vier Rohre, ein richtiges. Folge dem Glas, bevor du schießt.', blick: [0, .8, -5], zuordnung: P4, tore: TOR, ass: P4.indexOf(1) };
}

// ---------------------------------------------------------------- 9 Stadtkirche
export function stadtkirche(k, B) {
  B.boden = -.16; const F = '#4a8f62', Z = -5.8, hc = (x, z) => .26 * smooth(-8.3, -9.4, z), A = (T) => .43 * sin(T * TAU / 2.9);
  k.filz([-.9, .8, .9, .8, 1.3, -.5, 1.3, -11.3, .8, -11.9, -.8, -11.9, -1.3, -11.3, -1.3, -.5], { h: hc, farbe: F, res: .15 });
  const tuer = (T) => { const p = phase(T, 5); return smooth(0, .25, p) * (1 - smooth(2.2, 2.45, p)); };
  for (const [a, b] of [[-1.42, -1.03], [-.69, -.47], [.47, 1.42]]) B.kasten({ x: (a + b) / 2, y: 1, z: Z, hx: (b - a) / 2, hy: 1, hz: .39, e: .55 }); B.kasten({ x: -.86, y: 1.2, z: Z, hx: .17, hy: .85, hz: .39 });
  const tor = B.kasten({ x: -.86, y: .17, z: Z + .36, hx: .17, hy: .17, hz: .025, e: .5, art: 'tuer', set(T) { const a = tuer(T); this.y = .17 - .36 * a; this.aus = a > .97; this.a = a; } });
  const yb = 1.86, P = [[-.86, R + .008, Z + .33], [-.86, R + .008, Z + .15], [-.86, .3, Z], [-.86, yb - .25, Z], [-.76, yb, Z], [.76, yb, Z], [.86, yb - .1, Z - .2], [.86, yb - .3, Z - .55], [1.0, 1.25, Z - .9], [.6, .95, Z - 1.25], [.15, .7, Z - .95], [.35, .45, Z - .62], [.85, .28, Z - .95], [.78, .12, Z - 1.6], [.62, R + .02, Z - 2.05], [.585, R + .01, Z - 2.25]];
  B.rohr({ pts: P, w: .155, h: .26, zu: () => tor.a < .5, v: (u, v) => u < .04 ? max(1, v) : u < .3 ? 1.1 : u < .5 ? 1.6 : u > .94 ? 3.35 : mix(1.8, 3.3, (u - .5) / .44) });
  const gl = B.kuppel({ x: 0, y: .2, z: Z, r: .2, e: .6, art: 'glocke', set(T) { const a = A(T), b = A(T - DT); this.x = 1.32 * sin(a); this.y = 1.5 - 1.32 * cos(a); this.vx = 1.32 * (sin(a) - sin(b)) / DT; this.a = a; } });
  for (const x of [-.82, .82]) klotz(k, B, .5, .13, .13, x, 0, -9.0 + .9, HOLZ, { art: 'holz' }); matte(k); k.loch(0, -10.55); B.loch.y = .26;
  if (!k.kopflos) {
    glasrohr(k, P.slice(5), .085, GOLD, { ab: .5 });
    for (const s of [-1, 1]) { const x = s * .87, w = .8; k.kiste(s < 0 ? .0001 : w, 2.1, w, x, -.16, Z, SAND); if (s < 0) for (const [a, b] of [[-1.27, -1.03], [-.69, -.47]]) k.kiste(b - a, .5, w, (a + b) / 2, -.16, Z, SAND); if (s < 0) k.kiste(.34, .5, w - .12, x + .01, -.16, Z - .06, '#17191c', { roh: true }).kiste(w, 1.6, w, x, .34, Z, SAND);
      for (const y of [.55, 1.12, 1.7]) k.kiste(w + .06, .045, w + .06, x, y, Z, STEIN); for (const y of [.7, 1.28]) for (const [dx, dz, ry] of [[0, .41, 0], [0, -.41, 0], [s * .41, 0, PI / 2]]) k.platte(spitzbogen(.075, .32), .02, x + dx, y, Z + dz, SCHIEFER, { ry }).platte(spitzbogen(.1, .37), .012, x + dx * .985, y - .02, Z + dz * .985, STEIN, { ry });
      for (const q of [-1, 1]) for (const r of [-1, 1]) k.kiste(.1, 1.95, .1, x + q * .39, -.16, Z + r * .39, STEIN); k.kiste(w + .1, .06, w + .1, x, 1.93, Z, STEIN).zyl(.4, .4, .5, x, 1.97, Z, SAND, { seg: 8, ry: PI / 8 }).zyl(.44, .44, .05, x, 2.45, Z, STEIN, { seg: 8, ry: PI / 8 }); for (let i = 0; i < 8; i++) { const a = i * PI / 4; k.platte(spitzbogen(.06, .3), .02, x + .372 * sin(a), 2.05, Z + .372 * cos(a), '#20262b', { ry: a }); }
      k.dreh([[.42, 0], [.4, .12], [.3, .27], [.2, .34], [.17, .36], [.17, .5], [.21, .52], [.18, .62], [.08, .72], [.03, .95], [0, .97]], x, 2.49, Z, SCHIEFER, { seg: 8, ry: PI / 8 }).kugel(.04, x, 3.5, Z, GOLD, { s: 'glanz' }).stab([x, 3.5, Z], [x, 3.72, Z], .009, GOLD, { s: 'glanz' }).kiste(.12, .05, .006, x + .05, 3.62, Z, GOLD, { s: 'glanz' }); }
    k.kiste(1.0, .05, .34, 0, 1.76, Z, STEIN).kiste(1.0, .1, .03, 0, 1.8, Z + .17, SAND).kiste(1.0, .1, .03, 0, 1.8, Z - .17, SAND); // Türmerbrücke
    k.platte([-.48, 0, -.48, .75, 0, 1.45, .48, .75, .48, 0], .14, 0, 0, Z - .3, SAND, { loecher: [spitzbogen(.42, 1.0, 0, .001)] }).ring(.13, .02, 0, 1.17, Z - .22, STEIN, { seg: 18 }).kugel(.11, 0, 1.17, Z - .24, BLAU, { sz: .2, s: 'glanz' }).platte([-.52, .72, 0, 1.49, .52, .72, 0, 1.4], .2, 0, .01, Z - .3, DACH);
    const G = k.teil(); G.stab([0, 0, 0], [0, -1.12, 0], .014, '#55595c').kiste(.3, .05, .05, 0, -1.12, 0, HOLZ).dreh([[0, .2], [.06, .19], [.1, .12], [.125, 0], [.16, -.1], [.2, -.17], [.19, -.18], [0, -.16]], 0, -1.3, 0, GOLD, { s: 'glanz', seg: 22 }).kugel(.035, 0, -1.48, 0, '#6d5836', { s: 'glanz' }); G.g.position.set(0, 1.5, Z); k.bild.push(() => { G.g.rotation.z = gl.a; }); k.stab([-.5, 1.5, Z], [.5, 1.5, Z], .025, HOLZ);
    const TG = k.teil(); TG.kiste(.33, .34, .04, 0, -.17, 0, '#6b4a2b').kiste(.03, .34, .05, 0, -.17, 0, '#4c331d').kiste(.3, .025, .05, 0, .06, 0, '#33363a').kiste(.3, .025, .05, 0, -.1, 0, '#33363a'); k.bild.push(() => { TG.g.position.set(-.86, tor.y, Z + .37); }); k.platte(spitzbogen(.22, .5), .03, -.86, 0, Z + .405, STEIN, { loecher: [[-.17, .001, .17, .001, .17, .34, -.17, .34]] });
    k.zyl(.13, .13, .02, -.86, 1.52, Z + .41, WEISS, { rx: PI / 2, seg: 24, roh: true }).ring(.135, .014, -.86, 1.52, Z + .43, GOLD, { s: 'glanz' }); const ZE = k.teil(); ZE.kiste(.012, .1, .006, 0, 0, 0, '#222', { roh: true }); ZE.g.position.set(-.86, 1.52, Z + .436); k.bild.push((T) => { ZE.g.rotation.z = -phase(T, 5) / 5 * TAU; });
    // Chor hinter dem Loch
    for (const um of [false, true]) k.gitter((u, v) => [1.42 * cos(PI * u), -.16 + .75 * v, -11.97 - 1.0 * sin(PI * u) * .9], 12, 1, SAND, { um }).gitter((u, v) => [1.42 * cos(PI * u) * (1 - v), .59 + .55 * v, -11.97 - .9 * sin(PI * u) * (1 - v)], 12, 1, ZIEGEL, { um }); for (let i = 1; i < 6; i++) { const u = i / 6; zinne(k, 1.45 * cos(PI * u), .4, -11.97 - .93 * sin(PI * u), .3); }
  }
  for (const x of [-.87, .87]) k.hoch.push({ x, z: Z, hx: .46, hz: .46, h: 3 }); k.hoch.push({ x: 0, z: Z - .15, hx: .5, hz: .35, h: 2.1 }, { x: 0, z: -12.42, hx: 1.45, hz: .45, h: 1.32 });
  return { name: 'Stadtkirche', par: 3, tipp: 'Unter der Glocke durch oder zur vollen Stunde in den Turm.', blick: [0, 1, -5.8], ton: 'kirche' };
}

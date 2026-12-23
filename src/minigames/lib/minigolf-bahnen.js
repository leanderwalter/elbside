// Die Bahnen 1 bis 5. Jede Funktion baut Physik und Bild in einem Zug: k = Bau (Bild), B = Bahn (Physik). Maße in m, Abschlag (0,0), gespielt wird nach -z, x nach rechts.
// Rückgabe: {name, par, tipp, blick:[x,y,z] (worauf die Vorstellung schaut)}; bewegte Bilder stehen in k.bild als (T, dt) => {}.
import * as THREE from 'three';
import { DT, R, innen, smooth } from './minigolf-physik.js';
import { farbe, gehrung, kreis, weich } from './minigolf-bau.js';
const { sin, cos, PI, max, min, abs, hypot, exp, atan2, sqrt } = Math, TAU = PI * 2, mix = (a, b, t) => a + (b - a) * t, phase = (T, p, o = 0) => (((T + o) % p) + p) % p;
export const SAND = '#dcc7a0', STEIN = '#b9ab92', ZIEGEL = '#a9573c', DACH = '#8d4632', SCHIEFER = '#3b434b', KUPFER = '#6fa390', GOLD = '#e3b045', HOLZ = '#8b6138', DUNKELHOLZ = '#573c26', WEISS = '#f1ede0', ROT = '#c23b30', BLAU = '#3d6fa3', FILZ = '#4d9150';
/** Geschwindigkeit eines bewegten Wertes */
const tempo = (f, T) => (f(T) - f(T - DT)) / DT;
/** Abschlagmatte */
export function matte(k, f = '#2d3134') { k.kiste(.62, .006, .44, 0, .001, 0, f, { roh: true }); for (const x of [-.2, 0, .2]) k.zyl(.018, .018, .003, x, .006, 0, WEISS, { roh: true, seg: 12 }); k.kiste(.04, .3, .04, -.42, 0, .0, WEISS).kiste(.04, .3, .04, .42, 0, 0, WEISS).kugel(.035, -.42, .32, 0, ROT, { s: 'glanz' }).kugel(.035, .42, .32, 0, ROT, { s: 'glanz' }); }
/** Bande frei auf der Bahn, von beiden Seiten bespielbar */
export function riegel(k, B, x0, z0, x1, z1, f = '#e9e3d3', o = {}) { const h = o.h ?? .16, t = o.t ?? .05, y = o.y ?? 0; B.wand({ x0, z0, x1, z1, a0: y - .3, b0: y + h, t, e: o.e, art: o.art }); const l = hypot(x1 - x0, z1 - z0), a = atan2(-(z1 - z0), x1 - x0); k.kiste(l, h, t * 2, (x0 + x1) / 2, y, (z0 + z1) / 2, f, { ry: a }); if (!o.eckig) for (const [x, z] of [[x0, z0], [x1, z1]]) k.zyl(t, t, h, x, y, z, f, { seg: 12 }); }
const klotz = (k, B, w, h, d, x, y, z, f, o = {}) => { B.kasten({ x, y: y + h / 2, z, hx: w / 2, hy: h / 2, hz: d / 2, yaw: o.ry ?? 0, e: o.e, art: o.art }); k.kiste(w, h, d, x, y, z, f, o); };
export { klotz, mix, phase, tempo };
const zinne = (k, x, y, z, h, f = SAND, g = SCHIEFER) => k.kiste(.075, h, .075, x, y, z, f).kegel(.06, h * .9, x, y + h, z, g, { seg: 4, ry: PI / 4 }).kugel(.014, x, y + h * 1.9, z, GOLD, { s: 'glanz', seg: 8, seg2: 6 });
const spitzbogen = (w, h, x = 0, y = 0, n = 7) => { const p = [x - w, y], s = h - w * 1.5; for (let i = 0; i <= n; i++) { const a = PI - i / n * PI / 3; p.push(x + w * (1 + 2 * cos(a)), y + s + 2 * w * sin(a) * .866); } for (let i = n - 1; i >= 0; i--) { const a = PI - i / n * PI / 3; p.push(x - w * (1 + 2 * cos(a)), y + s + 2 * w * sin(a) * .866); } p.push(x + w, y); return p; };

const oberhalb = (p, y) => { const o = []; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, a = p[i + 1] >= y, b = p[j + 1] >= y; if (a) o.push(p[i], p[i + 1]); if (a !== b) { const t = (y - p[i + 1]) / (p[j + 1] - p[i + 1]); o.push(p[i] + (p[j] - p[i]) * t, y); } } return o; };

// ---------------------------------------------------------------- 1 Thesentür
export function thesentuer(k, B) {
  B.boden = -.16; k.filz([-.9, .8, .9, .8, .9, -6.7, 1.45, -7.3, 1.45, -9, .9, -9.6, -.9, -9.6, -1.45, -9, -1.45, -7.3, -.9, -6.7], { farbe: '#4f9450' }); matte(k); k.loch(0, -8.35);
  const Z = -5.2, W = .31, H = .62, tuer = [-1, 1].map((s) => B.kasten({ x: 0, y: .3, z: Z, hx: .15, hy: .3, hz: .025, dx: s * W, dz: Z, e: .5, art: 'tuer', set(T) { const f = (t) => { const p = phase(t, 4.6, 1.2); return 1.62 * smooth(0, .5, p) * (1 - smooth(2.3, 2.62, p)); }, a = f(T); this.a = a; this.yaw = -s * a; this.x = s * (W - .15 * cos(a)); this.z = Z - .15 * sin(a); this.w = -s * (a - f(T - DT)) / DT; } }));
  // Mauern neben der Tür, rechts die Katzenklappe
  for (const [a, b] of [[-1, -W], [W, .59], [.81, 1]]) B.kasten({ x: (a + b) / 2, y: .5, z: Z, hx: (b - a) / 2, hy: .5, hz: .13, e: .6 });
  B.kasten({ x: .7, y: .6, z: Z, hx: .12, hy: .38, hz: .13 });
  if (!k.kopflos) {
    k.platte([-1.02, 0, 1.02, 0, 1.02, 1.02, .5, 1.02, 0, 1.62, -.5, 1.02, -1.02, 1.02], .26, 0, 0, Z, SAND, { loecher: [spitzbogen(W, .86), [.59, 0, .59, .16, .64, .21, .76, .21, .81, .16, .81, 0]] });
    k.platte(spitzbogen(W + .07, .97), .06, 0, 0, Z + .14, STEIN, { loecher: [spitzbogen(W, .86, 0, .001)] }).platte(spitzbogen(W + .13, 1.06), .04, 0, 0, Z + .13, SAND, { loecher: [spitzbogen(W + .07, .97, 0, .001)] });
    k.platte(oberhalb(spitzbogen(W, .86), H), .05, 0, 0, Z, BLAU); // Bogenfeld
    k.kugel(.055, 0, .72, Z + .03, GOLD, { s: 'glanz', sz: .3 }).ring(.085, .008, 0, .72, Z + .03, GOLD, { s: 'glanz' }).kiste(.68, .035, .1, 0, H - .01, Z + .02, STEIN);
    for (const s of [-1, 1]) { zinne(k, s * .97, 0, Z + .13, 1.12); zinne(k, s * .5, .3, Z + .15, .88); k.platte(spitzbogen(.1, .42), .02, s * .74, .45, Z + .135, SCHIEFER); k.ring(.05, .012, s * .36, 1.18, Z + .13, STEIN, { seg: 14 }); }
    k.kugel(.05, 0, 1.36, Z + .13, BLAU, { sz: .3 }).ring(.09, .016, 0, 1.36, Z + .13, STEIN, { seg: 20 }).stab([0, 1.62, Z], [0, 1.84, Z], .01, GOLD, { s: 'glanz' }).stab([-.05, 1.77, Z], [.05, 1.77, Z], .01, GOLD, { s: 'glanz' });
    k.kiste(1.9, .05, .5, 0, 1.0, Z - .2, DACH, { rx: .0 }).platte([-1.02, 0, 1.02, 0, 0, .6], .5, 0, 1.02, Z - .26, DACH); // Dachstück dahinter
    k.kiste(.3, .11, .02, -.72, .24, Z + .14, WEISS, { roh: true }); for (let i = 0; i < 3; i++) k.kiste(.22 - i * .03, .008, .004, -.72, .27 + i * .025, Z + .152, '#333', { roh: true }); // „Bitte nicht nageln“
    const F = [k.teil(), k.teil()]; F.forEach((g, i) => { const s = i ? 1 : -1; g.kiste(.3, H - .02, .045, -s * .15, .005, 0, '#5d5238', { s: 'glanz' }); for (const y of [.06, .32]) g.kiste(.24, .22, .055, -s * .15, y, 0, '#79693f', { s: 'glanz' }); for (let q = 0; q < 7; q++) g.kiste(.19, .008, .062, -s * .15, .08 + q * .066, 0, '#b89d5c', { s: 'glanz', roh: true }); g.kugel(.016, -s * .27, .3, .035, GOLD, { s: 'glanz', seg: 8 }).kiste(.11, .14, .004, -s * .13, .36, .034, WEISS, { roh: true, rz: s * .07 }); g.g.position.set(s * W, 0, Z); });
    k.bild.push(() => F.forEach((g, i) => { g.g.rotation.y = tuer[i].yaw; }));
  }
  k.hoch.push({ x: 0, z: Z, hx: 1.04, hz: .15, h: 1.4 }, { x: 0, z: Z - .24, hx: 1.04, hz: .28, u: 1.12, h: 1.75 });
  return { name: 'Thesentür', par: 2, tipp: 'Die Tür geht auf und wieder zu. Rechts gibt es eine Katzenklappe.', blick: [0, .5, -5], ton: 'tuer' };
}

// ---------------------------------------------------------------- 2 Turm der Schlosskirche
export function schlossturm(k, B) {
  B.boden = -.16; const cx = -.85, cz = -3.7, ri = .55, ro = 1, rm = .85, st = .6, WE = TAU - .32, hw = (w) => st / TAU * (w - .3 * (1 - exp(-w / .3))), wink = (x, z) => { const a = atan2(-(z - cz), x - cx); return a < -1e-9 ? a + TAU : max(0, a); }, hg = (x, z) => -.05 * (x + .85) * smooth(-1.6, -5, z), F = '#3f8a78', zG = -5.25;
  k.filz([.75, .8, .75, -1, .15, -1.9, .15, cz, -.15, cz, -.15, -1.9, -.6, -1.45, -2.15, -1.45, -2.8, -1.45, -2.8, .8], { offen: [3, 7], farbe: F, kante: false });
  k.filz([-2.15, -1.45, -2.15, zG, -2.8, zG, -2.8, -1.45], { offen: [1, 3], h: hg, farbe: F, kante: false, res: .2 });
  k.filz([-2.15, zG, 1.05, zG, 1.05, -8.2, .55, -8.7, -2.25, -8.7, -2.8, -8.1, -2.8, zG], { offen: [6], h: hg, farbe: F, kante: false, res: .16 });
  B.flaeche({ art: 'holz', fr: .6, in: (x, z) => { const r = hypot(x - cx, z - cz); return r > ri - .07 && r < ro + .06 && wink(x, z) <= WE + .1; }, h: (x, z) => hw(wink(x, z)), bb: [cx - 1.1, cz - 1.1, cx + 1.1, cz + 1.1] });
  B.bogen({ cx, cz, r: ro + .05, w0: 0, w1: WE + .1, a0: -.06, a1: hw(WE) - .06, b0: .2, b1: hw(WE) + .22, t: .05, e: .3 }); B.pfost({ x: cx, z: cz, r: ri, y0: -1, y1: 3, e: .3 });
  riegel(k, B, -2.8, -2.6, -2.47, -2.6, undefined, { y: .02 }); riegel(k, B, -2.15, -3.9, -2.48, -3.9, undefined, { y: .05 });
  const yE = hw(WE), gx = cx + rm * cos(WE), gz = cz - rm * sin(WE), tx = -sin(WE), tz = -cos(WE); B.rohr({ pts: [[gx, yE + R, gz], [gx + tx * .16, yE + R, gz + tz * .16], [cx + .35, yE - .02, cz - .1], [cx, yE - .2, cz], [cx, .1, cz], [cx, -.16, cz - .3], [cx, -.16, zG + .4], [cx, -.04, zG - .1], [cx, R + .01, zG - .35], [cx, R + .01, zG - .47]], w: .24, v: (u, v) => u < .15 ? max(1, v) : u > .8 ? mix(2.2, min(2.85, .88 + .67 * v), (u - .8) / .2) : 2.2 }); // zu viel Schwung schießt unten am Loch vorbei, richtig sind gut 90 % Kraft
  matte(k); k.loch(-.6, -7.75); B.loch.y = hg(-.6, -7.75);
  if (!k.kopflos) {
    const n = 52, P = (u, r, dy) => { const w = u * (WE + .1); return [cx + r * cos(w), hw(w) + dy, cz - r * sin(w)]; };
    k.gitter((u, v) => P(u, ri + (ro - ri) * v, .001), n, 3, (x, y, z) => { const s = Math.floor(wink(x, z) * 12) & 1, r = hypot(x - cx, z - cz); return farbe(s ? '#b98a55' : '#a67846', .72 + .28 * smooth(0, .16, min(r - ri, ro - r))); }, { roh: true, um: false }).gitter((u, v) => P(u, ri + (ro - ri) * v, -.05), n, 1, '#5f4a33', { um: true });
    k.gitter((u, v) => P(u, ro, .17 * v - .02), n, 1, SAND, { um: true, roh: true }).gitter((u, v) => P(u, ro + .1 * v, .15), n, 1, WEISS, { roh: true, um: false }).gitter((u, v) => P(u, ro + .1, .15 - .22 * v), n, 1, SAND, { um: true, roh: true });
    for (let i = 0; i < 6; i++) { const w = .8 + i * .72, h = hw(w) - .05; k.kiste(.09, h + .16, .09, cx + (ro + .03) * cos(w), -.16, cz - (ro + .03) * sin(w), STEIN, { ry: w }); }
    // Turm: glatter Schaft, Schriftband, Kronenhaube
    k.zyl(ri, ri + .01, 2.25, cx, 0, cz, SAND, { seg: 28 }).zyl(ri + .03, ri + .03, .06, cx, 2.25, cz, STEIN, { seg: 28 }).zyl(ri + .012, ri + .012, .2, cx, 1.98, cz, '#2f4f73', { seg: 28 });
    for (let i = 0; i < 40; i++) { const w = i / 40 * TAU, b = [.07, .1, .05, .085][i % 4]; k.kiste(.05, b, .01, cx + (ri + .014) * cos(w), 2.03, cz - (ri + .014) * sin(w), GOLD, { ry: w + PI / 2, s: 'glanz', roh: true }); }
    for (let i = 0; i < 8; i++) { const w = i / 8 * TAU; k.platte(spitzbogen(.06, .34), .02, cx + (ri + .005) * sin(w), 1.5, cz + (ri + .005) * cos(w), SCHIEFER, { ry: w }); k.platte(spitzbogen(.05, .24), .02, cx + (ri - .05) * sin(w), 2.36, cz + (ri - .05) * cos(w), '#20262b', { ry: w }); zinne(k, cx + ri * .98 * sin(w + .39), 2.31, cz + ri * .98 * cos(w + .39), .28, SAND, KUPFER); }
    k.zyl(ri - .06, ri - .06, .36, cx, 2.3, cz, SAND, { seg: 16 }).dreh([[ri - .02, 0], [ri + .02, .1], [ri - .02, .26], [.36, .45], [.2, .6], [.13, .72], [.12, .8], [.17, .84], [.16, .92], [.07, 1.05], [.02, 1.3], [0, 1.32]], cx, 2.64, cz, KUPFER, { seg: 16 }).kugel(.035, cx, 3.98, cz, GOLD, { s: 'glanz' }).stab([cx, 4, cz], [cx, 4.2, cz], .009, GOLD, { s: 'glanz' });
    // Törchen am Ende der Rampe (zeigt zum Abschlag) und Ausgang unten
    const ry = atan2(-tx, -tz); k.platte([-.27, 0, .27, 0, .27, .36, 0, .6, -.27, .36], .1, gx, yE - .03, gz, SAND, { ry, loecher: [spitzbogen(.19, .34, 0, .001)] }).kiste(.5, .38, .26, gx + tx * .19, yE - .03, gz + tz * .19, SAND, { ry }).platte([-.32, .33, .32, .33, 0, .63], .4, gx + tx * .13, yE - .01, gz + tz * .13, DACH, { ry }).kiste(.4, .32, .02, gx + tx * .055, yE - .02, gz + tz * .055, '#15181b', { ry, roh: true });
    k.platte([-.24, 0, .24, 0, .24, .3, 0, .5, -.24, .3], .22, cx, 0, zG - .27, SAND, { loecher: [spitzbogen(.13, .27, 0, .001)] }).platte([-.29, .27, .29, .27, 0, .53], .28, cx, .015, zG - .27, DACH).kiste(.24, .2, .02, cx, 0, zG - .2, '#15181b', { roh: true });
  }
  for (const s of [-1, 1]) B.wand({ x0: cx + s * .2, z0: zG - .2, x1: cx + s * .2, z1: zG - .34, a0: -.2, b0: .4, t: .05 });
  k.hoch.push({ x: cx, z: cz, r: .62, h: 3.6 }, { x: cx, z: cz, r: 1.12, h: .95 }, { x: cx + .52, z: cz + .66, hx: .53, hz: .39, u: .4, h: .95 }, { x: gx + tx * .13, z: gz + tz * .13, hx: .32, hz: .25, u: yE + .1, h: yE + .8 });
  return { name: 'Turmaufstieg', par: 3, tipp: 'Mit Schwung die Rampe hoch, aber nicht mit Gewalt. Links geht es gemütlich außen herum.', blick: [-.8, 1.1, -3.7] };
}

// ---------------------------------------------------------------- 3 Elbbrücke
export function elbbruecke(k, B) {
  B.boden = -.4; const F = '#5a9a4c', X = (T) => -1.4 + 1.5 * sin(PI / 2 * sin(T * TAU / 8.4)), kahn = { x: 0, vx: 0 };
  k.filz([-.85, .8, .85, .8, 1, -1.2, 2.3, -2.2, 2.3, -4.4, -2.9, -4.4, -2.9, -2.6, -1, -1.2], { offen: [4], farbe: F, stirn: STEIN });
  k.filz([-2.9, -5.6, 2.3, -5.6, 2.3, -8.6, 1.5, -9.4, -2.3, -9.4, -2.9, -8.8], { offen: [0], h: -.15, farbe: F, stirn: STEIN });
  // Brücke: Buckel mit Bogenträgern links und rechts
  const bx = 1.62, bw = .3, hb = (x, z) => { const u = min(1, max(0, (-3.5 - z) / 3)); return .21 * (1 - cos(TAU * u)) - .15 * smooth(.3, 1, u); };
  k.filz([bx - bw, -3.5, bx + bw, -3.5, bx + bw, -6.5, bx - bw, -6.5], { offen: [0, 2], h: hb, art: 'asphalt', farbe: '#6b6f73', farbe2: '#6b6f73', kante: false, s: 'matt', muster: (x, z) => abs(x - bx) < .025 && (Math.floor(z / .25) & 1) ? farbe('#eeeae0') : 0, res: .05, bande: { hoch: .13, dick: .07, farbe: '#9fb0ba', unten: -.42 } });
  B.dyn.push({ set(T) { kahn.x = X(T); kahn.vx = tempo(X, T); } });
  B.flaeche({ art: 'metall', in: (x, z) => abs(x - kahn.x) < .92 && z < -4.415 && z > -5.585, h: (x, z) => -.012 - .1 * (-4.415 - z), v: () => [kahn.vx, 0], bb: [-4, -5.6, 1.3, -4.4] });
  for (const [dx, hx, hy, hz] of [[.9, .04, .09, .5], [-.62, .15, .2, .17], [-.9, .04, .09, .5]]) B.kasten({ x: 0, y: hy - .06, z: -5, hx, hy, hz, e: .5, art: 'metall', set() { this.x = kahn.x + dx; this.vx = kahn.vx; } });
  B.wand({ x0: -2.9, z0: -5.62, x1: 2.3, z1: -5.62, a0: -1, b0: -.155, t: .02, e: .3 }); B.wand({ x0: -2.9, z0: -4.38, x1: 2.3, z1: -4.38, a0: -1, b0: -.005, t: .02, e: .3 });
  B.wasser.push({ y: -.27, in: (x, z) => z < -4.3 && z > -5.7 });
  riegel(k, B, .55, -5.72, .55, -8.1, WEISS, { y: -.15 }); matte(k); k.loch(-2.05, -7.75);
  if (!k.kopflos) {
    k.kiste(7.4, .02, 1.3, -.6, -.36, -5, '#4d5a48', { roh: true }).kiste(7.4, .006, 1.2, -.6, -.262, -5, '#fff', { s: 'wasser', roh: true }); for (const x of [-4.36, 3.16]) k.kiste(.16, .46, 1.5, x, -.44, -5, STEIN); for (const z of [-4.32, -5.68]) k.kiste(1.4, .42, .12, -3.7, -.44, z, STEIN).kiste(.86, .42, .12, 2.8, -.44, z, STEIN);
    for (const s of [-1, 1]) { const x = bx + s * (bw + .035), A = []; for (let i = 0; i <= 14; i++) { const u = i / 14, z = -3.62 - 2.76 * u; A.push([x, hb(x, z) + .1 + .78 * sin(PI * u), z]); if (i > 1 && i < 13 && i % 2 === 0) k.stab([x, hb(x, z) + .12, z], [x, A.at(-1)[1], z], .008, '#dfe5e8', { seg: 5 }); } k.schlauch(A, .032, '#c4d2da', { seg: 8, s: 'glanz' }); }
    for (const u of [.35, .5, .65]) { const z = -3.62 - 2.76 * u, y = hb(bx, z) + .1 + .78 * sin(PI * u); k.stab([bx - bw - .03, y, z], [bx + bw + .03, y, z], .016, '#c4d2da', { s: 'glanz' }); }
    for (const z of [-4.3, -5.7]) k.kiste(.72, .4, .14, bx, -.42, z, STEIN);
    const K = k.teil(); K.gitter((u, v) => [mix(-.98, .98, u), -.3 + .26 * (v < .5 ? v * 2 : 1) - (v > .5 ? 0 : 0), -5 + (v > .5 ? .52 : .56)], 1, 2, '#3a3f45', { um: true });
    K.kiste(1.9, .17, 1.14, 0, -.32, -5, '#30363c').kiste(.12, .2, .9, 1.0, -.27, -5, '#30363c').gitter((u, v) => [mix(-.92, .92, u), -.01 - .1 * 1.17 * (1 - v), mix(-5.585, -4.415, v)], 8, 6, (x, y, z) => farbe(Math.floor((x + 9) / .23) & 1 ? '#9b5a3d' : '#a86548'), { roh: true, um: false });
    for (const s of [-1, 1]) K.kiste(.08, .15, 1.0, s * .9, -.02, -5, ROT); K.kiste(.3, .3, .34, -.62, .0, -5, WEISS).kiste(.34, .03, .38, -.62, .3, -5, ROT).kiste(.31, .1, .28, -.62, .15, -5, '#26343c', { s: 'glanz', roh: true }).stab([-.72, .32, -5.1], [-.72, .5, -5.1], .02, '#222').stab([-.52, .33, -4.95], [-.52, .62, -4.95], .006, WEISS).kiste(.005, .08, .13, -.52, .53, -5.02, ROT, { roh: true });
    k.bild.push((T) => { K.g.position.set(kahn.x, .008 * sin(T * 2.1), 0); K.g.rotation.x = 0; });
    for (const [x, z] of [[-3.4, -3.8], [-3.6, -6.4], [2.75, -3.5]]) { k.zyl(.05, .07, .5, x, -.4, z, HOLZ, { seg: 7 }).kugel(.3, x, .32, z, '#6d9a45', { seg: 9, seg2: 7, sy: 1.2 }); }
  }
  for (const [x, z] of [[-3.4, -3.8], [-3.6, -6.4], [2.75, -3.5]]) k.hoch.push({ x, z, r: .3, h: .86 });
  return { name: 'Elbbrücke', par: 3, tipp: 'Über die Brücke ist es sicher. Oder du nimmst den Schleppkahn, wenn er gerade da ist.', blick: [-.4, 0, -5], ton: 'fluss' };
}

// ---------------------------------------------------------------- 4 Hundertwasserschule
/** aufgemalte Höhenlinie als Band (Marching Squares): feld(x,z) = wert, liegt auf hoehe(x,z) */
function hoehenlinie(k, U, feld, hoehe, wert, breit, f, n = .045) {
  if (k.kopflos) return; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < U.length; i += 2) { x0 = min(x0, U[i]); x1 = max(x1, U[i]); z0 = min(z0, U[i + 1]); z1 = max(z1, U[i + 1]); }
  const p = [], nx = Math.ceil((x1 - x0) / n), nz = Math.ceil((z1 - z0) / n); let oben = new Float64Array(nx + 1), unten; for (let i = 0; i <= nx; i++) oben[i] = feld(x0 + i * n, z0) - wert;
  for (let j = 0; j < nz; j++) { const z = z0 + j * n; unten = new Float64Array(nx + 1); for (let i = 0; i <= nx; i++) unten[i] = feld(x0 + i * n, z + n) - wert;
    for (let i = 0; i < nx; i++) { const x = x0 + i * n, a = oben[i], b = oben[i + 1], c = unten[i + 1], d = unten[i], q = []; if (a > 0 !== b > 0) q.push([x + n * a / (a - b), z]); if (b > 0 !== c > 0) q.push([x + n, z + n * b / (b - c)]); if (c > 0 !== d > 0) q.push([x + n * d / (d - c), z + n]); if (d > 0 !== a > 0) q.push([x, z + n * a / (a - d)]); if (q.length < 2) continue;
      for (let m = 0; m + 1 < q.length; m += 2) { const [A, C] = [q[m], q[m + 1]]; if (!innen(U, (A[0] + C[0]) / 2, (A[1] + C[1]) / 2)) continue; const g = (P) => { const e = .01, u = feld(P[0] + e, P[1]) - feld(P[0] - e, P[1]), v = feld(P[0], P[1] + e) - feld(P[0], P[1] - e), l = hypot(u, v) || 1; return [-1, 1].map((s) => { const X = P[0] + s * breit * u / l, Z = P[1] + s * breit * v / l; return [X, hoehe(X, Z) + .004, Z]; }); }, [a0, a1] = g(A), [c0, c1] = g(C), hoch = (a1[2] - a0[2]) * (c0[0] - a0[0]) - (a1[0] - a0[0]) * (c0[2] - a0[2]) > 0; hoch ? p.push(...a0, ...a1, ...c0, ...a1, ...c1, ...c0) : p.push(...a0, ...c0, ...a1, ...a1, ...c0, ...c1); } }
    oben = unten; }
  if (!p.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(p.length > 0 ? Array.from({ length: p.length / 3 }, (_, i) => i) : []); k.geo(g, 0, 0, 0, f, { roh: true });
}
export function hundertwasser(k, B) {
  B.boden = -.16; const huegel = [[.05, -3.1, .36, .62], [-1.15, -5.3, .3, .6], [1.15, -5.7, .28, .6], [0, -6.7, .13, .5], [-1.5, -2.6, .16, .5], [1.5, -3.6, .2, .45]], LX = .1, LZ = -8.35;
  const h = (x, z) => { let y = 0; for (const [a, b, H, s] of huegel) y += H * exp(-((x - a) ** 2 + (z - b) ** 2) / (2 * s * s)); y -= .06 * exp(-((x - LX) ** 2 + (z - LZ) ** 2) / .5); return y * smooth(.35, 1.4, hypot(x, z)) + 0; }, yl = h(LX, LZ), hf = (x, z) => mix(yl, h(x, z), smooth(.16, .34, hypot(x - LX, z - LZ)));
  const U = weich([[-.75, .8], [.75, .8], [.95, -.9], [1.95, -2.3], [2.15, -4.3], [1.75, -6], [2.05, -7.8], [1.1, -9.4], [-1.1, -9.5], [-2.1, -8], [-1.75, -6.1], [-2.15, -4.2], [-1.8, -2.2], [-.95, -.9]], 72), BUNT = ['#c8443a', '#e0a83a', '#3f78a8', '#6a9a4a', '#8a5a9a', '#e8dfc6'].map((c) => farbe(c)), G1 = farbe('#569a4d'), G2 = farbe('#4a8a43');
  k.filz(U, { h: hf, res: .075, muster: (x, z) => { return Math.floor((z + .18 * sin(x * 3)) / .5) & 1 ? G1 : G2; }, bande: { hoch: .15, farbe: '#efe6cf' } });
  for (let i = 0; i < 9; i++) hoehenlinie(k, U, (x, z) => hf(x, z) + .011 * sin(x * 3 + z * 2), hf, .035 + .038 * i, .021, () => BUNT[i % 6]);
  const KU = [[-.72, -1.95, .16], [.98, -4.7, .19], [-.2, -4.75, .17], [-.62, -7.35, .16], [.92, -7.45, .18], [-1.45, -7.0, .15]].map(([x, z, r], i) => { const y = hf(x, z) + .1; B.pfost({ x, z, r: r * .72, y0: -.3, y1: y, e: .8 }); return Object.assign(B.kuppel({ x, y: y + r * .35, z, r, e: .9, schub: .75, art: 'glocke' }), { i, zack: 0 }); });
  matte(k); k.loch(LX, LZ); B.loch.y = yl;
  if (!k.kopflos) {
    const F = [GOLD, '#3e72a6', GOLD, '#c8473b', GOLD, '#5e9a6b'];
    for (const q of KU) { const g = k.teil(), r = q.r; for (let j = 0; j < 4; j++) g.zyl(r * (.66 + .1 * sin(j * 2 + q.i)), r * (.7 + .08 * cos(j * 3)), .06, 0, -.1 - r * .35 + j * .055 - .03, 0, ['#c8443a', '#efe6cf', '#3f78a8', '#e0a83a'][(j + q.i) % 4], { seg: 14, s: 'glanz', roh: true }); g.dreh([[r * .8, -r * .3], [r, 0], [r * .98, r * .25], [r * .78, r * .62], [r * .42, r * .9], [r * .16, r * 1.15], [r * .06, r * 1.45], [0, r * 1.6]], 0, 0, 0, F[q.i], { s: 'glanz', seg: 20 }).kugel(r * .13, 0, r * 1.62, 0, GOLD, { s: 'glanz', seg: 10, seg2: 8 }); g.g.position.set(q.x, q.y, q.z); k.bild.push((T, dt) => { q.zack = max(0, q.zack - dt * 3); g.g.scale.setScalar(1 + .22 * q.zack * abs(sin(q.zack * 14))); }); }
    // Schulhaus im Hintergrund: krumme Fassade, tanzende Fenster, Bäume auf dem Dach
    const zz = -10.5, w = 4.6, N = 30, dachh = (u) => 1.25 + .3 * sin(u * 7) + .18 * sin(u * 13 + 1); const welle = (x) => .5 * sin(x * 2.4) + .3 * sin(x * 5.1), F5 = ['#e9d9b4', '#d98b5f', '#e8e2d2', '#c9a24f', '#b8c6b0'];
    // jedes Farbband ein eigener Streifen mit dunkler Fuge darunter: scharfe Kanten statt verlaufener Eckpunktfarben
    for (let i = -2; i < 9; i++) for (const [a, b, f] of [[i, i + .12, '#2d2f38'], [i + .12, i + 1, F5[(i % 5 + 5) % 5]]]) k.gitter((u, v) => { const x = mix(-w / 2, w / 2, u), y = (mix(a, b, v) - welle(x)) / 4.4; return [x, min(dachh(u), max(-.16, y)), zz + .1 * sin(u * 11)]; }, N * 2, 1, f, { um: true, roh: true });
    k.gitter((u, v) => [mix(-w / 2, w / 2, u), dachh(u), zz + .1 * sin(u * 11) - 1.1 * v], N, 2, '#5f8f45', { um: true }).kiste(w, 1.1, .9, 0, -.16, zz - .6, '#d9c7a0').kiste(.03, 1.3, 1, -w / 2, -.16, zz - .5, '#d9c7a0').kiste(.03, 1.3, 1, w / 2, -.16, zz - .5, '#d9c7a0');
    for (let i = 0; i < 15; i++) { const u = .06 + (i % 5) * .215 + .02 * sin(i * 5), v = Math.floor(i / 5), x = mix(-w / 2, w / 2, u), y = .1 + v * .4 + .07 * sin(i * 3.7), ww = .1 + .035 * sin(i * 2.1), hh = .15 + .03 * cos(i * 1.7), z = zz + .1 * sin(u * 11) + .03; k.kiste(ww * 2 + .06, hh + .1, .03, x, y - .03, z, ['#c8443a', '#3f78a8', '#e0a83a', '#6a9a4a', '#efe6cf'][i * 3 % 5], { rz: .06 * sin(i * 9), roh: true }).kiste(ww * 2, hh + .03, .045, x, y, z, '#26343c', { rz: .06 * sin(i * 9), s: 'glanz', roh: true }); if (i % 4 === 1) k.stab([x, y, z], [x + .02, y + .12, z + .13], .012, HOLZ).kugel(.1, x + .03, y + .18, z + .16, '#5f9a48', { seg: 8, seg2: 6 }); }
    for (const [x, s] of [[-1.8, 1], [.35, 1.35], [1.9, .9]]) { const y = 1.35; k.zyl(.13 * s, .15 * s, .34 * s, x, y, zz - .45, '#e8e2d2', { seg: 12 }).dreh([[.16, 0], [.21, .09], [.19, .2], [.1, .3], [.03, .4], [0, .5]].map(([a, b]) => [a * s, b * s]), x, y + .34 * s, zz - .45, s > 1 ? GOLD : '#3e72a6', { s: 'glanz' }).kugel(.03 * s, x, y + .86 * s, zz - .45, GOLD, { s: 'glanz', seg: 8 }); }
    for (const [x, s] of [[-1.1, 1], [-.35, .8], [1.1, 1.1], [1.5, .7]]) k.zyl(.02, .03, .3, x, 1.3, zz - .5, HOLZ, { seg: 6 }).kugel(.17 * s, x, 1.68, zz - .5, '#4f8a3e', { seg: 9, seg2: 7, sy: 1.25 });
  }
  k.hoch.push({ x: 0, z: -11.05, hx: 2.3, hz: .6, h: 1.75 });
  return { name: 'Hundertwasser-Hügel', par: 3, tipp: 'Eine gerade Linie hielt der Meister für gottlos. Die Kuppeln federn.', blick: [0, .1, -5.4], kuppeln: KU };
}

// ---------------------------------------------------------------- 5 Druckerpresse
export function druckpresse(k, B) {
  B.boden = -.16; const F = '#7a5a8c', zP = -4.7, xP = .62, H = (T) => { const p = phase(T, 3.4); return p < 1.8 ? .5 : p < 1.92 ? mix(.5, .02, ((p - 1.8) / .12) ** 2) : p < 2.5 ? .02 : mix(.02, .5, smooth(2.5, 3.3, p)); };
  k.filz([-.8, .8, .8, .8, .95, -.6, 1.5, -1.6, 1.5, -8.9, 1, -9.4, -1, -9.4, -1.5, -8.9, -1.5, -1.6, -.95, -.6], { farbe: '#5b8f5a' });
  const band = B.flaeche({ pts: [-.25, -3, 1.5, -3, 1.5, -6.3, -.25, -6.3], h: .012, art: 'papier', v: () => [0, .6] });
  klotz(k, B, .1, .2, 4, -.3, 0, -4.6, DUNKELHOLZ, {}); const tiegel = B.kasten({ x: xP, y: .5, z: zP, hx: .74, hy: .05, hz: .56, art: 'holz', e: .4, set(T) { const h = H(T); this.unten = h; this.y = h + .05; this.vy = (h - H(T - DT)) / DT; } });
  B.zonen.push((b, T, dt, melde) => { if (!b.halt && tiegel.vy < -.5 && abs(b.z - zP) < .56 + R * .5 && b.x > xP - .8 && b.y + R > tiegel.unten - .02 && b.y < .3) { b.halt = 1.05; b.platt = true; b.bedruckt = (b.bedruckt ?? 0) + 1; b.vx = b.vy = b.vz = 0; b.y = R + .012; b.los = { x: b.x, y: R + .013, z: -2.75, vx: 0, vz: 1.5 }; melde('stempel', 3); } });
  // Lettern links: je Reihe wechseln sich linke und rechte Letter ab
  const LET = []; [-3.2, -4.6, -6].forEach((z, i) => [0, 1].forEach((s) => { const f = (T) => { const p = phase(T, 3.6, i * .9 + s * 1.8); return -.2 + .22 * smooth(0, .22, p) * (1 - smooth(1.75, 1.97, p)); }; LET.push(Object.assign(B.kasten({ x: s ? -.64 : -1.2, y: 0, z, hx: .272, hy: .1, hz: .12, e: .5, art: 'metall', set(T) { const h = f(T); this.y = h + .1; this.vy = (h - f(T - DT)) / DT; this.aus = h < -.19; } }), { c: 'LUTHER'[i * 2 + s] })); }));
  matte(k); k.loch(.62, -8.15);
  if (!k.kopflos) {
    k.gitter((u, v) => [mix(-.25, 1.5, u), .012, mix(-6.3, -3, v)], 12, 20, (x, y, z) => farbe('#f3ecd8', .68 + .32 * smooth(0, .2, min(x + .25, 1.5 - x))), { roh: true, um: false }).zyl(.045, .045, 1.74, -.245, -.02, -3, '#8c8f92', { rz: -PI / 2, s: 'glanz' }).zyl(.045, .045, 1.74, -.245, -.02, -6.3, '#8c8f92', { rz: -PI / 2, s: 'glanz' });
    const Z = k.teil(); for (let i = 0; i < 6; i++) { Z.kiste(.5, .002, .34, .62, .0135, -i * .55, '#fffaf0', { roh: true }); for (let q = 0; q < 6; q++) Z.kiste(q % 3 === 0 ? .2 : .38 - (q * 7 % 3) * .05, .001, .018, .62, .0155, -i * .55 - .12 + q * .045, '#3a3a40', { roh: true }); } k.bild.push((T) => { const o = (T * .6) % .55; Z.g.position.z = -3.42 + o; });
    // Presse: Balkengestell, Spindel, Bengel, Tiegel
    for (const x of [-.42, 1.68]) k.kiste(.16, 1.75, .3, x, -.16, zP, HOLZ).kiste(.2, .1, .8, x, -.16, zP, DUNKELHOLZ); k.kiste(2.34, .2, .34, xP + .01, 1.5, zP, HOLZ).kiste(2.2, .14, .26, xP + .01, 1.02, zP, DUNKELHOLZ).kiste(2.44, .07, .42, xP + .01, 1.7, zP, DUNKELHOLZ);
    const P = k.teil(); P.kiste(1.48, .1, 1.12, 0, 0, 0, '#6a4a2c').kiste(1.3, .02, .96, 0, -.005, 0, '#2a2622', { roh: true }).kiste(.5, .08, .5, 0, .1, 0, DUNKELHOLZ).zyl(.075, .075, 1.1, 0, .16, 0, '#a4a7a8', { s: 'glanz' }); for (let i = 0; i < 9; i++) P.ring(.078, .012, 0, .42 + i * .07, 0, '#85888a', { rx: PI / 2 + .12, seg: 16, s: 'glanz' });
    const S = k.teil(); S.stab([0, .78, 0], [.95, .84, .28], .026, HOLZ).kugel(.05, .97, .84, .285, DUNKELHOLZ); k.bild.push(() => { P.g.position.set(xP, tiegel.unten, zP); S.g.position.copy(P.g.position); S.g.rotation.y = (tiegel.unten - .02) * 3.4 - .6; });
    for (const q of LET) { const g = k.teil(); g.kiste(.54, .2, .24, 0, -.1, 0, '#9da2a6', { s: 'glanz', roh: true }).kiste(.4, .012, .17, 0, .095, 0, '#3c4046', { roh: true }); g.g.position.set(q.x, 0, q.z); buchstabe(g, q.c, .1085); k.bild.push(() => { g.g.position.y = q.y; g.g.visible = !q.aus; }); }
    k.kiste(1.3, .04, .5, .1, .15, -9.75, HOLZ); for (let i = 0; i < 6; i++) k.kiste(.36, .02, .28, .1 + .02 * sin(i * 5), .19 + i * .02, -9.75, i & 1 ? '#f3ecd8' : '#e6dcc2', { ry: .08 * sin(i * 3) });
    for (const x of [-.5, .72]) k.zyl(.09, .1, .16, x, .19, -9.75, '#24262a', { s: 'glanz' }).zyl(.02, .02, .22, x, .3, -9.75, HOLZ, { rz: .3 }); k.kiste(.1, .6, .1, -.5, -.4, -9.75, HOLZ).kiste(.1, .6, .1, .7, -.4, -9.75, HOLZ);
  }
  k.hoch.push({ x: .1, z: -9.75, hx: .68, hz: .26, h: .6 }, { x: xP, z: zP, hx: 1.18, hz: .36, h: 1.93 }, { x: xP, z: zP, hx: .76, hz: .58, h: .8 });
  return { name: 'Druckerpresse', par: 3, tipp: 'Rechts durch die Presse, solange sie oben ist. Links hüpfen die Lettern.', blick: [.2, .4, -4.6] };
}
/** Buchstabe aus Klötzchen auf einer Letter (5x5) */
const ALPHA = { L: '10000100001000010000 11111', U: '10001100011000110001 01110', T: '11111001000010000100 00100', H: '10001100011111110001 10001', E: '11111100001111010000 11111', R: '11110100011111010010 10001' };
function buchstabe(g, c, y) { const p = (ALPHA[c] ?? '').replace(' ', ''); for (let i = 0; i < 25; i++) if (p[i] === '1') g.kiste(.05, .012, .024, (i % 5 - 2) * .052, y, (Math.floor(i / 5) - 2) * .0255, GOLD, { roh: true, s: 'glanz' }); }
export { gehrung, kreis, zinne, spitzbogen };

// Treppen der Hundertwasserschule: U-Läufe mit 10 + 10 Steigungen, dunkler Terrazzo, schwarzes Flachstahlgeländer, Edelstahl-Handlauf an der Wand. Maße aus TREPPE (plan.js).
//   treppenmass(t)      zA Kante zum Flur, zE Rückwand, s Richtung (+1 nach Süden), tn Tiefe des Geschosspodests, run Lauflänge, U = Seite des ersten Laufs aufwärts (x1), V = Ankunft (x0)
//   *treppenhaus(H, T)  Läufe, Podeste, Wände mit wogendem Sockel, Kollision. H = Haus
//   wendel(H, W)        Wendeltreppe in die Sternwarte
// Kollision: je Lauf zwei dünne Rampen (Unterkante höchstens .25 unter der tiefsten Stufe), damit unter und zwischen den Läufen niemand mit dem Kopf hängenbleibt.
import { ton } from '../lib-hundert.js';
import { Y, ETAGE, LICHT } from './plan.js';

const STUFE = '#5a5d62', KANTE = '#3d3f44', SCHWARZ = '#1b1a1a', WAND = '#efece3', HALB = 1.65, D = .22, R4 = (x0, z0, x1, z1) => [[Math.min(x0, x1), Math.min(z0, z1)], [Math.max(x0, x1), Math.min(z0, z1)], [Math.max(x0, x1), Math.max(z0, z1)], [Math.min(x0, x1), Math.max(z0, z1)]], klemm = (v, a, b) => Math.max(a, Math.min(b, v));
export function treppenmass(t) {
  const M = t.trakt === 'M', s = t.an === 'z0' ? 1 : -1, zA = M ? (s > 0 ? t.z0 : t.z1) : s > 0 ? 26.25 : -26.38, zE = s > 0 ? t.z1 : t.z0, tn = M ? 2.3 : .83, run = M ? 2.7 : 2.43, xm = (t.x0 + t.x1) / 2, stube = t.id === 'ST2' || t.id === 'NT2';
  return { ...t, s, zA, zE, tn, run, tE: Math.abs(zE - zA), xm, U: [xm + .08, t.x1], V: [t.x0, xm - .08], stube, weiter: t.id === 'ST1', oben: t.id === 'ST1' ? 36.1 : t.id === 'NT1' ? 30.15 : stube ? Y[t.bis] - .3 : Y[t.bis] + LICHT };
}
/** Höhe der Treppe an der Tiefe d (ab Flurkante) auf Seite U (vom Geschoss e aufwärts) oder V (vom Geschoss e abwärts) */
export const lauf = (T, seite, e, d) => Y0(T, e) + (seite === 'U' ? 1 : -1) * HALB * klemm((d - T.tn) / T.run, 0, 1);
const Y0 = (T, e) => Y[0] + 3.3 * e;

export function* treppenhaus(H, T) {
  const B = H.B(T.id), { s, zA, zE, tn, run, tE, x0, x1, xm } = T, Z = (d) => zA + s * d, n0 = Y0(T, T.von), top = T.weiter ? T.bis + 1 : T.bis, K = B.K = { box: [x0, Math.min(zA, zE), x1, Math.max(zA, zE)], y: n0, h: 60, fenster: [], lampen: [], grund: [.24, .24] }; (H.licht ??= {})[T.id] = K;
  // Fenster der Rückwand je Halbgeschoss
  const p0 = s > 0 ? [x1, zE] : [x0, zE], p1 = s > 0 ? [x0, zE] : [x1, zE], nE = [0, -s], wand = []; for (let e = T.von; e < top; e++) { const y = Y0(T, e) + HALB, y1 = e === top - 1 ? (T.stube ? Y0(T, T.bis) : T.oben) : y + 3.3, W = { y, y1, ...H.loecher(p0, p1, nE, y, y1) }; if (T.gitter !== false && (T.id === 'ST3' || T.id === 'NT1') && y < 24.5) { const b = 2.1, m = W.L / 2; W.H = W.H.filter((q) => q.rect); W.H.push({ p: [[m - b / 2, y + .95], [m + b / 2, y + .95], [m + b / 2, y + 2.55], [m - b / 2, y + 2.55]], k: [m - b / 2, y + .95, m + b / 2, y + 2.55], art: 'fenster', tief: .16, ab: .34, f: { gitter: '#c98d86', m: [5, 4], tief: .22 } }); } wand.push(W); for (const q of W.H) if (q.art === 'fenster') K.fenster.push({ p: [p0[0] + W.r[0] * (q.k[0] + q.k[2]) / 2, (q.k[1] + q.k[3]) / 2, zE], n: nE, A: (q.k[2] - q.k[0]) * (q.k[3] - q.k[1]) }); }
  for (let e = T.von; e <= T.bis; e++) { const y = Math.min(Y0(T, e) + LICHT, T.weiter && e === T.bis ? 34 : 99); if (!(e === T.bis && T.stube)) K.lampen.push({ p: [xm, y - .14, Z(tn * .5)], s: .9 }); if (e < top) K.lampen.push({ p: [xm, Y0(T, e) + HALB + (e === top - 1 ? Math.min(3.05, T.oben - Y0(T, e) - HALB) : 3.05), Z((tn + run + tE) / 2)], s: .9 }); }
  // Rückwand
  for (const [i, W] of wand.entries()) { const e = T.von + i; B.sock = { z: Math.min(e, 5) + 1.45, y: W.y }; const P = H.wandflaeche(B, p0, W.r, nE, W.L, W.y, W.y1, W.H, {}); B.sock = null; H.laibungen(B, P, nE, W.r, W.H, W.y); H.kante(p0, p1, nE, W.y, W.y1, W.H.filter((q) => q.rect).map((q) => { const a = p0[0] + W.r[0] * q.k[0], c = p0[0] + W.r[0] * q.k[2]; return [Math.min(a, c), Math.max(a, c)]; })); } H.kante(p0, p1, nE, n0, n0 + HALB); yield;
  // Seitenwände: Streifen zwischen zwei Lauflinien, damit der Sockel die Treppe mitläuft
  for (const seite of ['U', 'V']) {
    const x = seite === 'U' ? x1 : x0, n = seite === 'U' ? [-1, 0] : [1, 0], N = [n[0], 0, 0], a = s > 0 === (seite === 'U') ? [x, zA] : [x, zE], c = a[1] === zA ? [x, zE] : [x, zA], dn = (v) => a[1] === zA ? v : tE - v; // d (Tiefe) <-> s entlang der Kante
    for (let e = T.von; e <= T.bis + (seite === 'V' ? 1 : 0); e++) {
      if (e > T.bis && !T.weiter && seite === 'V') break; const decke = (d) => T.weiter ? d < 2.2 ? (seite === 'V' && d > .15 && d < 2 ? 34.63 : 34) : 36.1 : T.stube ? Y0(T, T.bis) : T.oben, base = Y0(T, e), L = (d) => Math.max(n0, lauf(T, seite, e, d)), hoch = seite === 'V' && e === T.bis && !T.weiter ? 5 : 3.3 /* über dem letzten Rücklauf geht die Wand bis unter die Decke */, O = (d) => Math.min(decke(d), lauf(T, seite, e, d) + hoch), G = H.loecher(a, c, n, base + (seite === 'U' ? 0 : -HALB), base + 3.3, { fenster: false }).H.filter((h) => h.rect).map((h) => ({ ...h, d0: Math.min(dn(h.k[0]), dn(h.k[2])), d1: Math.max(dn(h.k[0]), dn(h.k[2])) })).filter((h) => { const m = (h.d0 + h.d1) / 2; return h.k[1] > L(m) - .3 && h.k[1] < L(m) + 2.8; });
      const ds = [...new Set([0, tn, ...(tn > 1 ? [tn - .4] : []), tn + run / 3, tn + run * 2 / 3, tn + run, tn + run + .02, tE - .28, tE, ...(tn > 1 ? [tn / 2] : []), ...(T.weiter ? [.15, 2, 2.2] : []), ...G.flatMap((h) => [h.d0, h.d1])].map((v) => +v.toFixed(3)))].filter((v) => v >= 0 && v <= tE).sort((p, q) => p - q);
      const fort = seite === 'U' && e === T.bis && !T.weiter;
      B.sock = { z: Math.min(e, 5) + 1, w: (p) => .45 * klemm((p[2] - zA) * s / Math.min(tn, .83), 0, 1), f: (p) => { const d = (p[2] - zA) * s; return fort ? base - 1.9 * klemm((d - tn + .4) / .4, 0, 1) : L(d); } }; // am Flur so ruhig wie dort, nach innen wilder; geht es nicht weiter hinauf, läuft der Sockel am Podest aus
      for (let i = 1; i < ds.length; i++) { const d0 = ds[i - 1], d1 = ds[i], m = (d0 + d1) / 2, g = G.filter((h) => m > h.d0 && m < h.d1), e0 = 1e-4, unten = fort ? 0 : -.175 /* bis unter die Trittkante, sonst schaut zwischen den Stufen die Wand von unten durch */, rel = [unten, 0, .25, 1.1, 1.75, 2.6, 3.3, hoch, ...g.flatMap((h) => [h.k[1] - L(m), h.k[3] - L(m)])].filter((v) => v >= unten && v <= hoch).sort((p, q) => p - q); for (let j = 1; j < rel.length; j++) { const r0 = rel[j - 1], r1 = rel[j]; if (r1 - r0 < .004 || g.some((h) => (r0 + r1) / 2 > h.k[1] - L(m) && (r0 + r1) / 2 < h.k[3] - L(m))) continue; const y = (d, r) => klemm(lauf(T, seite, e, klemm(d, d0 + e0, d1 - e0)) + r, n0, O(klemm(d, d0 + e0, d1 - e0))); const X = r1 <= 0 ? x + n[0] * .004 : x, R1 = r1 <= 0 ? .03 : r1; H.q(B, 'wand', [X, y(d0, r0), Z(d0)], [X, y(d1, r0), Z(d1)], [X, y(d1, R1), Z(d1)], [X, y(d0, R1), Z(d0)], N, WAND); } }
      B.sock = null; const P = (q, y, o = 0) => [a[0] + n[0] * o, y, a[1] + (c[1] - a[1]) / tE * q]; H.laibungen(B, P, n, [0, (c[1] - a[1]) / tE], G.filter((h) => h.tief > .01), base);
      if (e <= T.bis && !(e === T.bis && T.stube)) for (const [u, v] of e === T.bis ? [[base, T.weiter ? 34.4 : T.oben + .3]] : [[base, base + HALB], [base + HALB, base + 3.3]]) H.kante(a, c, n, u, v, H.loecher(a, c, n, u, v, { fenster: false }).H.filter((h) => h.rect).map((h) => { const i = a[1] + (c[1] - a[1]) / tE * h.k[0], j = a[1] + (c[1] - a[1]) / tE * h.k[2]; return [Math.min(i, j), Math.max(i, j)]; })); // je Halbgeschoss, sonst fehlte über dem Durchgang zum Foyer die Wand
    } yield;
  }
  // Läufe und Podeste
  const st = HALB / 10, td = run / 9, stufen = (X, d0, y0, vz, innen) => { // vz +1: steigt von der Flurkante weg
    for (let j = 0; j < 10; j++) { const a = d0 + vz * j * td, c = a + vz * td, y = y0 + st * (j + 1); H.q(B, 'platten', [X[0], y - st, Z(a)], [X[1], y - st, Z(a)], [X[1], y, Z(a)], [X[0], y, Z(a)], [0, 0, -vz * s], KANTE); if (j < 9) { H.q(B, 'platten', [X[0], y, Z(a)], [X[1], y, Z(a)], [X[1], y, Z(c)], [X[0], y, Z(c)], [0, 1, 0], STUFE); H.q(B, 'metall', [X[0], y + .002, Z(a)], [X[1], y + .002, Z(a)], [X[1], y + .002, Z(a + vz * .035)], [X[0], y + .002, Z(a + vz * .035)], [0, 1, 0], '#6f7378'); H.q(B, 'glatt', [innen, y0 + HALB * j / 9 - D, Z(a)], [innen, y0 + HALB * (j + 1) / 9 - D, Z(c)], [innen, y, Z(c)], [innen, y, Z(a)], [xm - innen, 0, 0], '#4a4c50'); } }
    const b0 = [Z(d0), y0 - .05], b1 = [Z(d0 + vz * run), y0 + HALB - D]; H.q(B, 'wand', [X[0], b0[1] - D + .05, b0[0]], [X[1], b0[1] - D + .05, b0[0]], [X[1], b1[1], b1[0]], [X[0], b1[1], b1[0]], [0, -1, 0], '#ece9e1');
    // Geländer auf der Innenseite, Handlauf an der Wand
    const gx = innen + (innen < xm ? -.05 : .05), wx = X[0] === innen ? X[1] - .07 : X[0] + .07; H.gelaender(B, [gx, y0 + st * .6, Z(d0)], [gx, y0 + HALB + st * .1, Z(d0 + vz * run)], { h: .95 }); B.stab('metall', [wx, y0 + .98, Z(d0)], [wx, y0 + HALB + .9, Z(d0 + vz * run)], .023, '#a4abb0', 6); for (const t of [.1, .5, .9]) B.stab('metall', [wx, y0 + .95 + (HALB - .06) * t, Z(d0 + vz * run * t)], [wx + (wx > xm ? .08 : -.08), y0 + .9 + (HALB - .06) * t, Z(d0 + vz * run * t)], .012, '#9aa0a5', 4);
    for (const [t0, t1] of [[0, .5], [.5, 1]]) { const da = d0 + vz * run * t0, dc = d0 + vz * run * t1, u = y0 + HALB * t0; H.koerper(R4(X[0], Z(da), X[1], Z(dc)), u - (t0 ? .28 : .25), u + HALB / 2, { walkable: true, kind: 'treppe', top: (WX, WZ) => { const [, z] = H.b.l(WX, WZ); return u + HALB / 2 * klemm(((z - zA) * s - da) / (dc - da), 0, 1); } }); }
  };
  for (let e = T.von; e < top; e++) {
    const y = Y0(T, e), ym = y + HALB, df = tn + run; stufen(T.U, tn, y, 1, T.U[0]); stufen(T.V, df, ym, -1, T.V[1]);
    H.flaeche(B, 'platten', R4(x0, Z(df), x1, zE), ym, STUFE); H.flaeche(B, 'wand', R4(x0, Z(df), x1, zE), ym - D, '#ece9e1', { unten: true }); H.q(B, 'glatt', [x0, ym - D, Z(df)], [x1, ym - D, Z(df)], [x1, ym, Z(df)], [x0, ym, Z(df)], [0, 0, -s], '#4a4c50'); H.koerper(R4(x0 - .1, Z(df - .02), x1 + .1, zE + s * .3), ym - .25, ym, { walkable: true, kind: 'solid' });
    H.gelaender(B, [T.V[1] - .05, ym, Z(df + .06)], [T.U[0] + .05, ym, Z(df + .06)], { h: .95, lauf: false }); yield;
  }
  for (let e = T.von; e <= T.bis; e++) { if (e === T.bis && T.stube) continue; const y = Y0(T, e); H.flaeche(B, 'platten', R4(x0, zA, x1, Z(tn)), y, T.trakt === 'M' && e > 1 ? ton(ETAGE[e].boden, .9) : '#55575b'); if (e > T.von) { H.flaeche(B, 'wand', R4(x0, zA, x1, Z(tn)), y - .32, '#ece9e1', { unten: true }); H.q(B, 'glatt', [x0, y - .32, Z(tn)], [x1, y - .32, Z(tn)], [x1, y, Z(tn)], [x0, y, Z(tn)], [0, 0, s], '#4a4c50'); if (T.trakt !== 'M') H.q(B, 'glatt', [x0, y - .32, zA], [x1, y - .32, zA], [x1, y, zA], [x0, y, zA], [0, 0, -s], WAND); } }
  if (!T.stube && !T.weiter) H.flaeche(B, 'wand', R4(x0, zA, x1, zE), T.oben, '#f4f2ec', { unten: true });
  if (T.trakt === 'M') { const y1 = Y0(T, T.bis) + LICHT, p = [x0, zA], r = s > 0 ? [1, 0] : [-1, 0], q0 = s > 0 ? p : [x1, zA], L = x1 - x0; for (let e = T.von; e <= T.bis; e++) { B.sock = { z: e + 1, y: Y0(T, e) }; H.wandflaeche(B, q0, r, [0, s], L, Y0(T, e), Math.min(y1, Y0(T, e) + 3.3), []); H.kante(q0, [q0[0] + r[0] * L, zA], [0, s], Y0(T, e), Y0(T, e) + 3.3); } B.sock = null; }
  // unter dem untersten Rücklauf ist zu: Verschlag statt Kopfnuss
  { const y = n0, h = LICHT - .02, z = Z(tn + .03); B.sock = { z: T.von + 1.45, y }; H.q(B, 'wand', [x0, y, z], [T.U[0], y, z], [T.U[0], y + h, z], [x0, y + h, z], [0, 0, -s], WAND); B.sock = null; H.q(B, 'glatt', [T.U[0], y, z], [T.U[0], y, Z(tn + run)], [T.U[0], y + h, Z(tn + run)], [T.U[0], y + h, z], [1, 0, 0], WAND); H.koerper(R4(x0, z, T.V[1], z + s * .12), y, y + h, { kind: 'wand' }); }
  // Mitte zwischen den Läufen, Abschluss oben
  const yo = Y0(T, top), ende = T.stube ? yo + 1 : T.weiter ? yo : T.oben; H.koerper(R4(xm - .07, Z(tn), xm + .07, Z(tn + run)), n0, ende, { kind: 'gelaender', thin: true });
  if (!T.weiter) { const z = Z(tn + .02), y = Y0(T, T.bis); H.gelaender(B, [T.V[1] - .02, y, z], [x1 - .02, y, z]); H.koerper(R4(xm - .08, z - s * .04, x1, z + s * .04), y, y + 1.02, { kind: 'gelaender', thin: true });
    if (T.stube) for (const x of [x0 - .05, x1 + .05]) { H.gelaender(B, [x, y, z], [x, y, zE - s * .02]); H.koerper(R4(x - .04, z, x + .04, zE), y, y + 1.02, { kind: 'gelaender', thin: true }); } }
  for (const l of K.lampen) H.leuchte(B, l.p[0], l.p[1] + .14, l.p[2], 'rund');
}

/** Wendel: Keilstufen um eine Spindel; je Stufe ein Körper, dessen Oberkante mitläuft */
export function wendel(H, W) {
  const B = H.B('N5'), n = 14, h = (W.y1 - W.y0) / n, da = W.dreh / n, P = (a, r, y) => [W.x + Math.cos(a) * r, y, W.z + Math.sin(a) * r]; B.K = H.spaces.find((q) => q.id === 'NT2o').K; B.stab('metall', [W.x, W.y0, W.z], [W.x, W.y1 + 1, W.z], .06, SCHWARZ, 8);
  for (let i = 0; i < n; i++) { const a = W.a0 + i * da, c = a + da * 1.06, y = W.y0 + h * (i + 1), m = (a + c) / 2, A = [P(a, .06, y), P(a, W.r, y), P(c, W.r, y), P(c, .06, y)], U = A.map((p) => [p[0], y - .05, p[2]]); if (i < n - 1) { H.q(B, 'holz', ...A, [0, 1, 0], '#a37b4b'); H.q(B, 'holz', ...U, [0, -1, 0], '#8a6840'); H.q(B, 'holz', A[0], A[1], U[1], U[0], [Math.sin(m), 0, -Math.cos(m)], '#7d5d38'); H.q(B, 'holz', A[2], A[3], U[3], U[2], [-Math.sin(m), 0, Math.cos(m)], '#7d5d38'); H.q(B, 'holz', A[1], A[2], U[2], U[1], [Math.cos(m), 0, Math.sin(m)], '#7d5d38'); }
    const p = P(a + da * .5, W.r - .03, y), q = P(a + da * 1.5, W.r - .03, y + h); B.stab('metall', p, [p[0], p[1] + .95, p[2]], .012, SCHWARZ, 4); if (i < n - 1) B.stab('metall', [p[0], p[1] + .95, p[2]], [q[0], q[1] + .95, q[2]], .02, '#a4abb0', 5);
    H.koerper([P(a, .03, 0), P(a, W.r + .02, 0), P(a + da, W.r + .02, 0), P(a + da, .03, 0)].map((v) => [v[0], v[2]]), Math.max(W.y0, y - h - .15), y, { walkable: true, kind: 'treppe', top: (X, Z) => { const [x, z] = H.b.l(X, Z); let t = Math.atan2(z - W.z, x - W.x) - a; t = Math.atan2(Math.sin(t), Math.cos(t)); return y - h + h * klemm(t / da, 0, 1); } }); }
  H.b.kreis(W.x, W.z, .1, W.y0, W.y1 + 1, { thin: true });
}

// Wände der Fachräume, Werkstätten und Keller: matter Sockel in der Etagenfarbe mit gerader Kante, Sichtbeton und die Kleinteile, die in jedem Schulraum an der Wand sitzen. Kein Raummodul (keine typen).
//   wandkleid(b, R, { h, c, c2, kanal })   Sockel um den ganzen Raum, dazu Lichtschalter, Steckdosen, Rauchmelder; kanal: ['z0', …] = Kabelkanal mit Dosen an diesen Seiten
//   sichtbeton(b, R, { c })                Schaltafeln mit Fugen und Ankerlöchern vom Boden bis zur Decke, dazu dieselben Kleinteile
import { ton } from './moebel-form.js';
/** Farben für Hefte, Dosen, Kisten: gedeckt, wie benutzt */
export const BUNT = ['#7b534d', '#5a6a7a', '#a3936f', '#647565', '#66636b', '#8b7263', '#5d7070', '#7c696e', '#555d65', '#cdc7ba'];

/** Wände eines Raums mit allem, was darin sitzt: { p, r, n, L, s, fen: [[t0, t1, y0, y1]], tuer: [[t0, t1]], at(t, y, ab) }, t läuft von links nach rechts (von innen gesehen) */
function waende(R) {
  const P = R.umriss ?? [[R.x0, R.z0], [R.x1, R.z0], [R.x1, R.z1], [R.x0, R.z1]], mx = (R.x0 + R.x1) / 2, mz = (R.z0 + R.z1) / 2;
  return P.map((p, i) => {
    let q = P[(i + 1) % P.length]; const L = Math.hypot(q[0] - p[0], q[1] - p[1]); let r = [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; if (-r[1] * (mx - p[0]) + r[0] * (mz - p[1]) < 0) { [p, q] = [q, p]; r = [-r[0], -r[1]]; }
    const n = [-r[1], r[0]], u = Math.abs(r[0]) > .98 ? 0 : Math.abs(r[1]) > .98 ? 1 : -1, s = u < 0 ? 'x1' : u ? (p[0] < mx ? 'x0' : 'x1') : p[1] < mz ? 'z0' : 'z1', T = (x, z) => (x - p[0]) * r[0] + (z - p[1]) * r[1], fern = (x, z) => Math.abs((x - p[0]) * n[0] + (z - p[1]) * n[1]);
    const fen = (R.fenster ?? []).filter((f) => f.seite === s && (u >= 0 || (R.K?.fenster ?? []).some((g) => fern(g.p[0], g.p[2]) < .5 && Math.abs(g.p[1] - (f.y0 + f.y1) / 2) < .06))).map((f) => { if (u < 0) return [0, L, f.y0 - R.y, f.y1 - R.y]; const a = (f.a0 - p[u]) * r[u], c = (f.a1 - p[u]) * r[u]; return [Math.min(a, c) - .1, Math.max(a, c) + .1, f.y0 - R.y, f.y1 - R.y]; });
    const tuer = (R.tueren ?? []).filter((t) => fern(t.x, t.z) < .4).map((t) => { const m = T(t.x, t.z); return [m - t.b / 2 - .1, m + t.b / 2 + .1]; });
    return { p, r, n, L, s, fen, tuer, at: (t, y, ab) => [p[0] + r[0] * t + n[0] * ab, R.y + y, p[1] + r[1] * t + n[1] * ab] };
  });
}
/** Teilstrecken [t0, t1] einer Wand, höchstens weit lang, getrennt an Fenstern und Türen */
function strecken(w, weit) { const K = [0, w.L]; for (const [a, c] of [...w.fen, ...w.tuer]) for (const t of [a, c]) if (t > .01 && t < w.L - .01) K.push(t); K.sort((a, b) => a - b); const aus = []; for (let i = 1; i < K.length; i++) { const l = K[i] - K[i - 1]; if (l < .004) continue; const m = Math.max(1, Math.round(l / weit)); for (let j = 0; j < m; j++) aus.push([K[i - 1] + l * j / m, K[i - 1] + l * (j + 1) / m]); } return aus; }
const drin = (L, t) => L.find(([a, c]) => t > a && t < c), feld = (b, w, k, t0, t1, y0, y1, ab, c) => b.quad(k, w.at(t0, y0, ab), w.at(t1, y0, ab), w.at(t1, y1, ab), w.at(t0, y1, ab), c);
/** flacher Kasten auf der Wand (Dose, Schalter, Kanal): Vorderseite, oben, unten, Enden */
function dose(b, w, t, y, br, h, tief, c, ab = .007) {
  const a = t - br / 2, e = t + br / 2, d = ab + tief, q = (A, B, C, D, f) => b.quad('lack', A, B, C, D, f); feld(b, w, 'lack', a, e, y, y + h, d, c);
  q(w.at(a, y + h, d), w.at(e, y + h, d), w.at(e, y + h, ab), w.at(a, y + h, ab), ton(c, 1.05)); q(w.at(a, y, ab), w.at(e, y, ab), w.at(e, y, d), w.at(a, y, d), ton(c, .55)); q(w.at(a, y, ab), w.at(a, y, d), w.at(a, y + h, d), w.at(a, y + h, ab), ton(c, .8)); q(w.at(e, y, d), w.at(e, y, ab), w.at(e, y + h, ab), w.at(e, y + h, d), ton(c, .8));
}
const WEISS = '#e4e2da';
function steckdose(b, w, t, y, ab) { dose(b, w, t, y, .15, .08, .011, WEISS, ab); for (const s of [-1, 1]) { const X = t + s * .036, d = (ab ?? .007) + .0125; feld(b, w, 'lack', X - .021, X + .021, y + .019, y + .061, d, '#c4c1b7'); for (const e of [-1, 1]) feld(b, w, 'lack', X + e * .009 - .003, X + e * .009 + .003, y + .037, y + .043, d + .001, '#2a2b2c'); } }
/** Schalter neben jede Tür, Steckdosen unten an der Wand, Rauchmelder an die Decke, Schleifspuren von Stühlen und Taschen */
function alltag(b, R, W, kanal) {
  for (const w of W) {
    const frei = (t, l) => t - l > .1 && t + l < w.L - .1 && !w.tuer.some(([a, c]) => t + l > a && t - l < c);
    for (const [a, c] of w.tuer) { const t = frei(c + .14, .05) ? c + .14 : a - .14; if (!frei(t, .05)) continue; dose(b, w, t, 1.06, .082, .15, .009, WEISS); for (const y of [1.07, 1.143]) feld(b, w, 'lack', t - .031, t + .031, y, y + .058, .0175, y > 1.1 ? '#f3f1ea' : '#eceae2'); }
    if (kanal?.includes(w.s)) { for (const [a, c] of strecken({ ...w, fen: w.fen.filter((f) => f[2] < .98) }, 9)) { if (drin(w.tuer, (a + c) / 2) || drin(w.fen.filter((f) => f[2] < .98), (a + c) / 2)) continue; dose(b, w, (a + c) / 2, .84, c - a - .02, .11, .05, '#d9d7cf'); for (let t = a + .45; t < c - .2; t += 1.1) steckdose(b, w, t, .855, .058); } continue; }
    const n = Math.max(1, Math.round(w.L / 3.4)); for (let i = 0; i < n; i++) { const t = w.L * (i + .5) / n + .23; if (frei(t, .12)) steckdose(b, w, t, .28); }
    for (let i = 0; i < w.L / 1.3; i++) { const t = b.r() * w.L, l = .05 + b.r() * .2, y = b.r() < .5 ? .13 + b.r() * .14 : .7 + b.r() * .12; if (!frei(t, l) || w.fen.some((f) => f[2] < y + .1 && t + l > f[0] && t - l < f[1])) continue; feld(b, w, 'wand', t - l, t + l, y, y + .004 + b.r() * .009, .0085, ton(w.c, .8)); }
  }
  const K = R.K; if (!K) return; const [x0, z0, x1, z1] = K.box, w = x1 - x0, d = z1 - z0, schraeg = K.h > 4, nx = Math.max(1, Math.round(w / 3)), nz = Math.max(1, Math.round(d / 2.6)), x = schraeg ? (x1 > 0 ? x1 - 2.1 : x0 + 2.1) : x0 + w * .5 / nx, z = nz > 1 ? z0 + d / nz : z0 + d * .16, y = R.y + (schraeg ? 2.98 : K.h);
  b.dreh('lack', x, z, [[.03, y - .045], [.05, y - .036], [.055, y - .012], [.055, y]], 10, '#efeee8'); b.quad('lack', [x - .02, y - .0455, z - .02], [x + .02, y - .0455, z - .02], [x + .02, y - .0455, z + .02], [x - .02, y - .0455, z + .02], '#d9d7d0');
}
export function wandkleid(b, R, { h = 1.3, c = R.E.sockel, c2 = R.E.streifen, kanal } = {}) {
  const W = waende(R); for (const w of W) { w.c = c; for (const [a, e] of strecken(w, 1.1)) { const m = (a + e) / 2; if (drin(w.tuer, m)) continue; const f = drin(w.fen, m), g = f ? Math.min(h, f[2] - .06) : h; if (g < .3) continue; feld(b, w, 'wand', a, e, .09, .24, .006, ton(c, .84)); feld(b, w, 'wand', a, e, .24, g, .006, c); if (g === h) feld(b, w, 'wand', a, e, h, h + .045, .007, c2); } } alltag(b, R, W, kanal);
}
export function sichtbeton(b, R, { c = '#a7a8a3', kanal } = {}) {
  const W = waende(R), hoch = R.K?.h > 4 ? 2.98 : R.K?.h ?? 3; for (const w of W) { w.c = c; for (const [a, e] of strecken(w, 1.25)) {
    const m = (a + e) / 2, f = drin(w.fen, m), t = drin(w.tuer, m), teile = t ? [[2.3, hoch]] : f ? [[0, f[2] - .06], [f[3] + .08, hoch]] : [[0, hoch / 2], [hoch / 2, hoch]];
    for (const [y0, y1] of teile) { if (y1 - y0 < .12) continue; const s = .93 + b.r() * .12, u = y0 < .01; feld(b, w, 'wand', a, e, y0, y1, .004, ton(c, .66)); if (u) feld(b, w, 'wand', a + .005, e - .005, 0, .16, .0065, ton(c, s * .82)); feld(b, w, 'wand', a + .005, e - .005, u ? .16 : y0 + .005, y1 - .005, .0065, ton(c, s)); if (e - a < .7) continue; for (const x of [a + .22, e - .22]) for (const y of y1 - y0 > .9 ? [u ? y1 - .3 : y0 + .3] : [(y0 + y1) / 2]) feld(b, w, 'wand', x - .014, x + .014, y - .014, y + .014, .0075, ton(c, .45)); }
  } } alltag(b, R, W, kanal);
}

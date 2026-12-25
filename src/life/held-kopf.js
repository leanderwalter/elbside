// Kopf der Spielfigur: Gesicht, Augen, Ohren, Haar, Brille.
import { B } from './people-rig.js';
import { YE, ZE, kx, ky, kz, sat, ss, mix, gl, hash, rausch2, treffer, kopf, lid, AUGE, imHaar, haarkante, haarF, lippeO, lippeU, spalt } from './held-feld.js';
import { farbe, mal3, mix3, normale, kopfM, licht } from './held-netz.js';

const { sin, cos, abs, max, min, sqrt, PI, hypot, floor, exp } = Math, TAU = PI * 2, D2R = PI / 180;

// Kopfgitter: Zeilen [Höhe bei r = 100, Steigung der Strahlen], Spalten in Grad. Zeilen LU/LO folgen den Lidrändern, zwischen MU und MO liegt der Mund
const KZ = [[-292, 0], [-268, 0], [-248, 0], [-231, 0], [-215, 0], [-198, 0], [-174, 0], [-150, -.02], ...[-1, -.78, -.58, -.42, -.3, -.22].map((t) => [-100 + 100 * t, t]), [-115, -.15], [-110, -.12], [-104.5, -.08], [-98, -.05], [-92, -.03], [-87, 0], [-81.3, .01, (x) => lippeU(x) - 1.2], [-80, .02, lippeU], [-75, .06, (x) => mix(lippeU(x), spalt(x), .5)], [-70.4, .08, (x) => spalt(x) - .04], [-70.3, .08, (x) => spalt(x) - .05], [-70.2, .08, (x) => spalt(x) + .05], [-70.1, .08, (x) => spalt(x) + .04], [-66.8, .1, (x) => mix(lippeO(x), spalt(x), .5)], [-63, .12, lippeO], [-61.8, .14, (x) => lippeO(x) + 1.2], [-55, .2], [-51, .3], [-47.5, .36], [-44, .36], [-40, .33], [-36, .28], [-31, .22], [-25, .16], [-19, .1], [-13, .05], [-8, .02], [-4, 0], [3.5, 0], [8, 0], [13, 0], [18, 0], [23, 0], [29, 0], [37, 0], [47, 0], [58, 0], ...[.12, .3, .52, .8, 1.2, 1.9, 3.4, 12].map((t) => [66 + 100 * t, t])];
const LU = KZ.findIndex((z) => z[0] === -4), LO = LU + 1, MU = KZ.findIndex((z) => z[0] === -70.4), E0 = 11.6, E1 = 35.6;
const KS = [0, 2.6, 5.2, 7.8, 9.8, E0, 14.6, 18, 21, 24.2, 27.4, 31, E1, 39.5, 44, 50, 58, 68, 80, 94, 110, 128, 150, 180];
const strahlen = (f, O, i, j, S, Z) => { const [y, t] = Z[i], a = S[j] * D2R, oy = y - 100 * t, r = treffer(f, 0, oy, O, sin(a), t, cos(a), t > 5 ? 11 : 155 / sqrt(1 + t * t)); return [r * sin(a), oy + r * t, O + r * cos(a)]; };
const hautton = (L) => mix3(farbe(L.skin), [.67, .46, .34], .45);
const HK = (q) => [kx(q[0]), ky(q[1]), kz(q[2])], kN = normale(kopfM), KOPF = () => [B.head, 1];

export function* kopfNetz(b, L, Sch) {
  const l = b.lod, S0 = [...KS.slice(1).reverse().map((v) => -v), ...KS], I = KZ.map((_, i) => i).filter((i) => !l || i >= LU - 1 && i <= LO + 1 || i >= MU && i <= MU + 3 && l < 2 || i % (l > 1 ? 4 : 2) === 0 || i === KZ.length - 1), J0 = S0.map((_, j) => j).filter((j) => !l || (j + 1) % (l > 1 ? 4 : 2) === 0 || j === 0 || j === S0.length - 1 || l < 2 && (abs(S0[j]) === E0 || abs(S0[j]) === E1)), S = J0.map((j) => S0[j]), ns = S.length, nz = I.length, haut = hautton(L), haar = mal3(farbe(L.hair.c), 2.1), rot = [.6, .2, .16], O = 4;
  const ort = (ii, j) => {
    const i = I[ii]; let q = strahlen(kopf, O, i, j, S, KZ); const a = abs(S[j]), e = (a - (E0 + E1) / 2) / ((E1 - E0) / 2);
    if ((i === LU || i === LO) && abs(e) < 1.5) { const y = mix(lid(max(-1, min(1, e)), i === LO ? 1 : -1), KZ[i][0], ss(1, 1.5, abs(e))), w = S[j] * D2R, r = treffer(kopf, 0, y, O, sin(w), 0, cos(w), 150); q = [r * sin(w), y, O + r * cos(w)]; }
    if (KZ[i][2] && abs(q[0]) < 40) { const w = S[j] * D2R, y0 = q[1]; for (let k = 0; k < 2; k++) { const x = abs(q[0]), y = mix(KZ[i][2](min(x, 27)), y0, ss(27, 40, x)), r = treffer(kopf, 0, y, O, sin(w), 0, cos(w), 150); q = [r * sin(w), y, O + r * cos(w)]; } }
    if ((i === MU + 1 || i === MU + 2) && q[2] > 60) { const k = 1 - ss(16, 25, abs(q[0])); q[2] -= 15 * k; q[1] += (i === MU + 1 ? -2.5 : 2.5) * k; }
    return HK(q);
  };
  const gew = (p, ii) => {
    const i = I[ii], X = p[0] * 1e3, Y = (p[1] - YE) * 1e3, F = (ZE - p[2]) * 1e3; if (Y < -112) { const k = ss(-185, -118, Y - (F > 30 ? 0 : 20)), c = ss(-160, -225, Y); return [B.head, k, B.neck, (1 - k) * (1 - c), B.chest, (1 - k) * c]; }
    if (Y > 6 && Y < 36 && F > 40) { const a = abs(X), u = .9 * gl(Y - 16.5, 9) * ss(3, 12, a) * ss(56, 46, a); return [B.head, 1 - u, X > 0 ? B.brR : B.brL, u]; } if (F < 60 || Y > -45) return [B.head, 1]; const u = abs(X), o = i <= MU + 1 ? 0 : 1, nah = o ? ss(-52, -68, Y) : ss(-100, -78, Y), m = nah * (1 - ss(18, 30, u)), c = .9 * gl(u - 25, 9) * gl(Y + 71, 11); return [B.head, max(0, 1 - m - c), o ? B.mUp : B.mLo, m * (1 - c), B.mCo, c];
  };
  const col = (p, ii, j, n) => {
    const i = I[ii], X = abs(p[0] * 1e3), Y = (p[1] - YE) * 1e3, F = (ZE - p[2]) * 1e3; let c = haut; if ((i === MU + 1 || i === MU + 2) && X < 24 && F > 60) return [.05, .012, .01, 1];
    const g = (cx, cy, cf, w) => { const e = ((X - cx) ** 2 + (Y - cy) ** 2 + (F - cf) ** 2) / (w * w); return e < 8 ? exp(-e) : 0; };
    let r = .2 * g(44, -28, 76, 19) + .24 * g(0, -40, 114, 15) + .12 * g(12, -44, 104, 9) + .1 * g(0, -98, 98, 14); c = mix3(c, [c[0] * 1.04, c[1] * .62, c[2] * .52], r * 1.6); c = mal3(c, 1 + .05 * g(0, 40, 97, 40)); c = mix3(c, [c[0] * .66, c[1] * .54, c[2] * .56], .5 * g(24, -9, 82, 9) + .35 * g(20, 3, 82, 8)); // Augenringe
    const lip = F > 70 && X < 28 ? ss(.9, -.2, max(Y - lippeO(X), lippeU(X) - Y)) * ss(27.5, 24, X) : 0; c = mix3(c, mix3(haut, rot, .34), lip * .9); if (i >= MU && i <= MU + 3 && X < 24 && F > 60) c = mal3(c, .6);
    const bart = F > 0 ? ss(6, -10, Y - (X < 34 ? -50 : mix(-50, -14, (X - 34) / 30))) * ss(-160, -130, Y) * (1 - lip) : 0; { const q = bart * (L.bart ?? 1); c = [c[0] * (1 - .16 * q), c[1] * (1 - .13 * q), c[2] * (1 - .06 * q)]; } const h = ss(-3, 6, imHaar(p[0] * 1e3, Y, F)) * (Y > -70 ? 1 : 0); c = mix3(c, mal3(haar, .55), h * ss(-30, 24, Y) * .92); const l = licht(kopfM, p, n); return [c[0] * mix(.62, 1.04, l), c[1] * mix(.55, 1.05, l), c[2] * mix(.53, 1.05, l), 1 - .3 * lip];
  };
  b.gitter({ nz, ns, ort, feld: kN, rund: true, raum: 'kopf', farbe: col, gew, stoff: [1, 0], mal: 'kopf', s: J0.map((j) => j / (S0.length - 1)), t: I.map((i) => i / (KZ.length - 1)), weg: (i, j, Q) => { const k = i * ns + j; const E = [k, k + 1, k + ns, k + ns + 1]; if (!Sch && E.some((e) => { const q = Q[e]; return q[1] < YE - .11 && hypot(q[0], q[2] - .02) > .064; })) return true; return E.every((e) => { const q = Q[e], Y = (q[1] - YE) * 1e3; return Sch && Y < -247 && abs(q[0]) > .06 || Y < (Sch ? -246 : -215) && !Sch?.leder && Sch?.kragen !== 'rund' && Sch?.kragen !== 'jacke' || Y < -195 && abs(S[j] + S[j + 1]) > 116 || Y > 46 && imHaar(q[0] * 1e3, Y, (ZE - q[2]) * 1e3) > 9; }) || l < 2 && I[i] === LU && abs(S[j] + S[j + 1]) / 2 > E0 && abs(S[j] + S[j + 1]) / 2 < E1; } });
  yield; if (l < 2) augen(b, L, S, (i, j) => ort(I.indexOf(i), j), haut); yield; ohren(b, haut); yield; if (!L.hat || ['hoerer', 'band', 'krone', 'schleier'].includes(L.hat.k)) yield* haare(b, L, haar); if (L.glasses) brille(b, L);
}

function augen(b, L, S, ort, haut) {
  const [ex, ey, ef, er] = AUGE, K = [B.head, 1], kw = () => K; if (!b.lod) b.gitter({ nz: 3, ns: 21, ort: (i, j) => { const x = (j / 10 - 1) * 21; return HK([x, [-71.4 + .5 * (j % 2), -67, -61][i], 87.5 - (x / 18) ** 2 * 9 - (i ? 0 : .8)]); }, farbe: (p, i, j) => mal3([.5, .46, .39], [.8, 1, .4][i] * (j % 2 ? 1 : .72) * mix(1, .35, (j / 10 - 1) ** 2)), matt: .35, gew: kw }); // Zähne
  for (const s of [1, -1]) {
    // Augapfel mit Iris (eigener Knochen)
    const kugel = (r, w, a) => HK([s * (ex + r * sin(w) * cos(a)), ey + r * sin(w) * sin(a), ef + r * cos(w)]), n = b.lod ? 8 : 12;
    b.gitter({ nz: 5, ns: n + 1, rund: true, ort: (i, j) => kugel(er, .02 + i * .33, j / n * TAU), farbe: (p, i) => { const y = (p[1] - YE) * 1e3, k = mix(1, .62, ss(1, 5, y)) * mix(1, .3, ss(9.5, 13.5, abs(abs(p[0]) * 1e3 - ex))); return [.5 * k, .47 * k, .445 * k, .14]; }, gew: kw, um: s > 0 });
    b.gitter({ nz: 2, ns: 2, um: s < 0, ort: (i, j) => HK([s * (ex + (j ? 17 : -17)), i ? 5 : -5, j ? 57 : 73]), farbe: () => [.2, .085, .07, .5], gew: kw }); // Augenwinkel
    const R = [0, .135, .16, .37, .47], iris = farbe(L.eye ?? '#5a6b4a'); b.gitter({ nz: 5, ns: n + 1, rund: true, um: s > 0, ort: (i, j) => kugel(er + .35 - i * .05, R[i] + 1e-3, j / n * TAU), farbe: (p, i, j) => i < 2 ? [.005, .005, .005, .02] : [...mal3(iris, [0, 0, .5, .62 + .22 * (j % 2), .07][i] * mix(1, .4, ss(.5, 4.5, (p[1] - YE) * 1e3))), .03], gew: () => [B.iris, 1] });
    if (!b.lod) b.gitter({ nz: 2, ns: 7, rund: true, um: true, ort: (i, j) => { const w = j / 6 * TAU, x = 1.7 + cos(w) * .75 * i, y = 1.9 + sin(w) * .75 * i; return HK([s * ex + x, ey + y, ef + sqrt((er + .55) ** 2 - x * x - y * y)]); }, farbe: () => [.95, .95, .92, .3], gew: () => [B.iris, 1] }); // Glanzpunkt
    // Lidkanten, Wimpern, Lid zum Schließen
    const J = []; for (let j = 0; j < S.length; j++) if (S[j] * s >= E0 - .01 && S[j] * s <= E1 + .01) J.push(j);
    for (const o of [1, -1]) b.gitter({ nz: 2, ns: J.length, um: o > 0, ort: (i, k) => { const p = ort(o > 0 ? LO : LU, J[k]); if (!i || !p) return p; const X = p[0] * 1e3 * s - ex, Y = (p[1] - YE) * 1e3 - ey - o * .5; return HK([s * (ex + X), ey + Y, ef + sqrt(max(0, (er - .2) ** 2 - X * X - Y * Y))]); }, farbe: () => o > 0 ? [.02, .012, .01, .7] : [.3, .13, .1, .3], gew: kw });
    if (!b.lod) b.gitter({ nz: 5, ns: 7, um: s > 0, ort: (i, j) => { const u = j / 3 - 1, v = i / 4, X = u * 14, Y = 7.4 - v * 13.4 * sqrt(max(.1, 1 - u * u * .8)); return HK([s * (ex + X), ey + Y, ef + min(12.7, sqrt(max(1, 169 - X * X - Y * Y))) - 3.5 * (1 - v) ** 3]); }, farbe: (p, i) => i === 4 ? [.03, .015, .012, .8] : [...mal3(haut, .72), .9], gew: () => [B.lids, 1], stoff: [1, 0] });
  }
}

function ohren(b, haut) {
  if (b.lod > 1) return; const n = b.lod ? 10 : 24, R = b.lod ? [0, .4, .72, .92, 1, .94, .6] : [0, .16, .3, .42, .52, .62, .72, .8, .87, .93, .98, 1, .97, .85, .6], K = [B.head, 1], nr = R.length, v0 = R.indexOf(1);
  // Relief in mm über der Ohrplatte, r Abstand von der Mitte, w Winkel (0 hinten, 90° oben)
  const relief = (r, w) => { const sn = sin(w), c = cos(w), lp = ss(-.45, -.8, sn), hx = ss(-.75, -.2, sn + .5 * max(0, c)) * (1 - .5 * ss(.5, 1, -c) * ss(.4, -.2, sn)); let h = 3.4 * gl(r - .9, .1) * hx; h += 2.9 * gl(r - .56 + .05 * sn, .1) * ss(-.7, -.1, c + .35 * sn) * (1 - lp); h -= 3.2 * gl(r - .73, .07) * hx * ss(-.6, .2, c + .6 * max(0, sn)); h -= 7.5 * gl(r, .36) * (1 - .4 * ss(.2, .9, sn)); h += 4.2 * gl(r - .42, .13) * gl(sn + .22, .3) * ss(.2, .8, -c); return h + 1.6 * lp * gl(r - .6, .3); };
  for (const s of [1, -1]) b.gitter({ nz: nr, ns: n + 1, rund: true, um: s > 0, ort: (i, j) => { const w = j / n * TAU, r = R[i], sn = sin(w), c = cos(w), A = c * 15.4 * (1 + .2 * sn) * (sn < -.4 ? 1 + (sn + .4) * .5 : 1) * r, Bh = sn * 29.5 * r, F = -10 - A - Bh * .2, Y = -2 + Bh, k = sat((A + 16) / 32), h = i > v0 ? -3 - (i - v0) * 2 : relief(r, w); return HK([s * (68.5 - (Y < -10 ? (-10 - Y) * .16 : 0) + k * 10.5 + h * mix(.4, 1, ss(0, .4, k)) + (i === v0 ? -1 : 0) + (k < .1 ? -2 : 0)), Y, F]); },
    farbe: (p, i, j) => { const h = i > v0 ? 0 : relief(R[i], j / n * TAU), k = mix(.42, 1.05, ss(-6.5, 2.6, h)) * (i > v0 ? .7 : 1); return [haut[0] * k * 1.02, haut[1] * k * mix(.62, .9, k), haut[2] * k * mix(.56, .88, k), .95]; }, gew: () => K, stoff: [1, 0] });
}

/** Strähne: gewölbtes Band entlang der Punkte P mit Flächennormalen N (mm); br halbe Breite, di Wölbung */
function straehne(b, P, N, br, di, c, W, u, matt = .95) {
  const n = P.length; b.gitter({ nz: n, ns: 3, ort: (i, j) => { const t = i / (n - 1), p = P[i], q = P[min(n - 1, i + 1)], o = P[max(0, i - 1)], T = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], M = N[i], S = [T[1] * M[2] - T[2] * M[1], T[2] * M[0] - T[0] * M[2], T[0] * M[1] - T[1] * M[0]], m = hypot(...S) || 1, g = (t < .4 ? mix(.6, 1, t / .4) : Math.pow(1 - (t - .4) / .6, .8)) + .06, w = br * g * (j - 1), h = j === 1 ? di * g : 0; return HK([0, 1, 2].map((k) => p[k] + S[k] / m * w + M[k] * h)); }, s: [u, u + .11, u + .22], raum: 'haar', farbe: (p, i) => { const k = mix(.78, 1.1, i / (n - 1)); return [c[0] * k, c[1] * k, c[2] * k, matt]; }, gew: () => W, stoff: [0, 0, 1] });
}
const aufKopf = (X, Y, f = kopf) => { let F = 130; for (let i = 0; i < 24; i++) { const d = f(X, Y, F); F -= d * .9; if (abs(d) < .02) break; } return [X, Y, F]; };
const kNm = (p) => { const n = kN(HK(p)); return [n[0], n[1], -n[2]]; };
/** Deckhaar: Masse als Fläche aus dem Feld haarF, darauf Strähnen, die dem Strich folgen */
function* haare(b, L, c) {
  const kurz = L.hair.kurz ?? 0, feld = kurz ? (x, y, z) => min(haarF(x, y, z) + kurz, kopf(x, y, z) - 3) : haarF; // kurz: so viele mm sind ab
  const W0 = b.lod ? 24 : 12, S = Array.from({ length: 360 / W0 + 1 }, (_, i) => -180 + i * W0), nz = b.lod > 1 ? 5 : b.lod ? 7 : 12, f = (x, y, z) => feld(x * 1e3, (y - YE) * 1e3, (ZE - z) * 1e3) * 1e-3, O = 4, oy = 34, E = S.map((w) => { const y = haarkante(w), a = w * D2R, r = treffer(kopf, 0, y, O, sin(a), 0, cos(a), 130); return Math.atan2(y - 2.5 - oy, r); });
  const ort = (i, j) => { const a = S[j] * D2R, q = i / (nz - 1), el = min(1.5705, mix(E[j], PI / 2, i === 0 ? 0 : i === 1 ? .045 : Math.pow(q, 1.15))), t = Math.tan(el), sx = sin(a), cz = cos(a); if (i === nz - 1) return [0, oy + treffer(feld, 0, oy, O, 0, 1, 0, 140), O]; const r = treffer(i ? feld : kopf, 0, oy, O, sx * cos(el), sin(el), cz * cos(el), 150) - (i ? 0 : 1.6); return [r * sx * cos(el), oy + r * sin(el), O + r * cz * cos(el)]; };
  b.gitter({ nz, ns: S.length, rund: true, ort: (i, j) => HK(ort(i, j)), feld: normale(f, 2e-3), raum: 'haar', mal: 'haar', uv: (p) => { const Y = (p[1] - YE) * 1e3 - 12; return [sat(Math.atan2(p[0] * 1e3, max(-20, Y)) / 4.2 + .5), sat(((ZE - p[2]) * 1e3 + 105) / 225)]; }, s: S.map((_, i) => i / (S.length - 1)), farbe: (p, i) => [...mal3(c, i < 2 ? .3 : .42), .95], gew: KOPF, stoff: [0, 0, 1] });
  yield; if (b.lod) return;
  const hn = normale(f, 1.5e-3), HN = (p) => { const n = hn(HK(p)); return [n[0], n[1], -n[2]]; }, auf = (p) => { for (let i = 0; i < 2; i++) { const d = feld(...p) / .8, n = HN(p); p = p.map((q, e) => q - n[e] * d); } return p; };
  /** Strich: vorn hoch und zurück, oben nach hinten und leicht zur Seite, hinten nach unten */
  const strich = (p, n) => { const v = ss(8, 84, p[2]), o = ss(40, 78, p[1]), h = ss(-20, -85, p[2]), m = rausch2(p[0] * .04 + 7, p[2] * .04 + 3) - .5, t = [(.42 * o + m * .5) * (1 - h) + p[0] * .004, mix(-.28, 0, o) - 1.3 * h + 1.7 * v * max(0, n[2]) * ss(20, 60, 90 - abs(p[0])), -1 + .5 * h], d = t[0] * n[0] + t[1] * n[1] + t[2] * n[2], q = t.map((e, i) => e - d * n[i]), l = hypot(...q) || 1; return q.map((e) => e / l); };
  const R = []; for (let k = 0; k < 5200 && R.length < 375; k++) {
    const vorn = k < 1500, a = (hash(k, 1) * 2 - 1) * (vorn ? 66 : 180), y0 = haarkante(a), w = a * D2R, q = vorn ? hash(k, 2) ** 1.7 * .62 : hash(k, 2) ** 1.1 * .97, r0 = treffer(kopf, 0, y0, O, sin(w), 0, cos(w), 130), el = mix(Math.atan2(y0 + 1 - oy, r0), PI / 2, q), C = cos(el), r = treffer(feld, 0, oy, O, sin(w) * C, sin(el), cos(w) * C, 150), p = [r * sin(w) * C, oy + r * sin(el), O + r * cos(w) * C];
    const n = HN(p), t = strich(p, n), eng = mix(4.6, 5.8, ss(80, -20, p[2])) * mix(.8, 1, ss(30, 60, p[1])); let ok = true; for (const o of R) { const dx = o.p[0] - p[0], dy = o.p[1] - p[1], dz = o.p[2] - p[2], u = dx * t[0] + dy * t[1] + dz * t[2], q2 = dx * dx + dy * dy + dz * dz - u * u; if (q2 + u * u * .16 < eng * eng) { ok = false; break; } } if (ok) R.push({ p, n, t, k });
    if (k % 400 === 399) yield;
  }
  for (let i = 0; i < R.length; i++) {
    if (i % 16 === 15) yield; const { p, n, k } = R[i], o = ss(40, 78, p[1]), v = ss(20, 86, p[2]), len = mix(26, 48, o) * (1 - kurz * .035) * (.75 + .5 * hash(k, 5)), frech = hash(k, 11) > .92 ? 1.6 : 0, P = [p.map((e, m) => e - n[m] * 1.4)], N = [n]; let q = p; for (let m = 1; m < 4; m++) { const nn = N[m - 1], t = strich(q, nn), z = (hash(k, 30 + m) - .5) * .22; q = auf(q.map((e, g) => e + (t[g] + (t[(g + 1) % 3] * nn[(g + 2) % 3] - t[(g + 2) % 3] * nn[(g + 1) % 3]) * z) * len / 3)); const nq = HN(q), h = [0, 1 + 1.4 * o * hash(k, 12), .9 + 1.6 * o * hash(k, 13), .2 + (1 + 2 * v) * o * hash(k, 14) + frech][m]; N.push(nq); P.push(q.map((e, g) => e + nq[g] * h)); }
    straehne(b, P, N, mix(2, 3.3, o) * (.75 + hash(k, 6) * .5), mix(.7, 1.3, o), mal3(c, .62 + .62 * hash(k, 8)), [B.head, 1], hash(k, 9) * .76);
  }
}

/** Pilotenbrille: Tropfengläser mit Verlauf, dünner Metallrand, zwei Stege */
function pilot(b, L) {
  const rahmen = [...farbe(L.glassC ?? '#8d8f94').map((v) => v * .9), .22], K = () => [B.head, 1], bog = (x) => 99.5 - (x / 60) ** 2 * 21, n = b.lod ? 14 : 34;
  // Tropfen: oben flach und breit, unten zur Nase hin eingezogen, außen am tiefsten
  const form = (w) => { const c = cos(w), s = sin(w), r = Math.pow(abs(c) ** 2.5 + abs(s) ** 2.5, -1 / 2.5), x = c * r, y = s * r, u = ss(.1, -1, y); return [x * (27.5 - 6.5 * u) + 3.6 * u, y > 0 ? y * 14.5 + 1.2 * x : y * (26.5 + 2.5 * x)]; };
  for (const s of [1, -1]) {
    const P = (w, k, h = 0) => { const [x, y] = form(w), X = 33.5 + x * k; return HK([s * X, .5 + y * k, bog(X) + h + 1.6 * (1 - k * k)]); };
    b.gitter({ nz: 5, ns: n + 1, rund: true, um: s > 0, ort: (i, j) => P(j / n * TAU, [.01, .35, .65, .86, .99][i]), farbe: (p) => { const t = ss(-24, 15, (p[1] - YE) * 1e3); return [...mix3([.2, .17, .13], [.035, .04, .05], t), .05]; }, gew: K, stoff: [0, .85] });
    b.gitter({ nz: 6, ns: n + 1, rund: true, um: s < 0, ort: (i, j) => { const q = i / 5 * TAU, w = j / n * TAU; return P(w, 1.015 + cos(q) * .032, sin(q) * 1.05); }, farbe: () => rahmen, gew: K, stoff: [0, 1] });
    if (b.lod < 2) b.gitter({ nz: 5, ns: 5, rund: true, um: s > 0, ort: (i, j) => { const w = j / 4 * TAU + .785, t = i / 4, X = [59.5, 65.5, 71, 72.5, 69][i], F = [bog(59.5) - .5, 73, 35, -4, -24][i], Y = [9, 9.5, 8, 5.5, -10][i]; return HK([s * (X + cos(w) * .9), Y + sin(w) * mix(1.3, 1.6, t), F]); }, farbe: () => rahmen, gew: K, stoff: [0, 1] });
  }
  for (const [y0, h, x0] of [[13.2, .4, 15], [4.4, 2.2, 8.5]]) b.gitter({ nz: 7, ns: 5, rund: true, um: true, ort: (i, j) => { const w = j / 4 * TAU + .785, x = (i / 6 * 2 - 1) * x0; return HK([x, y0 + sin(w) * 1.05 + h * (1 - (x / x0) ** 2), bog(x) + cos(w) * 1 + .4]); }, farbe: () => rahmen, gew: K, stoff: [0, 1] });
}
function brille(b, L) {
  if (L.glasses === 'pilot') return pilot(b, L);
  // Form wie eine Hornbrille: oben breit und gerade, außen angehoben, unten rund; der Rahmen ist oben kräftiger
  const sun = L.glasses === 'sun', rahmen = [.012, .012, .014, .3], K = () => [B.head, 1], bog = (x) => 98.5 - (x / 60) ** 2 * 18, n = b.lod ? 12 : 28, form = (w) => { const c = cos(w), s = sin(w), r = Math.pow(abs(c) ** 2.9 + abs(s) ** 2.9, -1 / 2.9); return [c * r * 25.5 * (1 + .1 * s), s * r * (s > 0 ? 17 : 20) + (s > 0 ? 2.6 * s * c : 0)]; };
  for (const s of [1, -1]) {
    const P = (w, k, h = 0) => { const [x, y] = form(w), X = 33 + x * k; return HK([s * X, -2 + y * k, bog(X) + h + 1.8 * (1 - k * k)]); };
    if (sun) b.gitter({ nz: 4, ns: n + 1, rund: true, um: s > 0, ort: (i, j) => P(j / n * TAU, [.01, .4, .75, .98][i]), farbe: (p) => { const y = (p[1] - YE) * 1e3 + 2, t = sat(y / 40 + .5); return sun ? [...mix3([.42, .36, .3], [.12, .15, .2], t), .05] : [.6, .65, .68, .05]; }, gew: K, stoff: sun ? [0, 1] : [0, .3] });
    b.gitter({ nz: 6, ns: n + 1, rund: true, um: s < 0, ort: (i, j) => { const q = i / 5 * TAU, w = j / n * TAU, o = .062 + .05 * ss(-.1, .7, sin(w)); return P(w, 1.02 + o * .4 + cos(q) * o, sin(q) * 2.1); }, farbe: () => rahmen, gew: K });
    if (b.lod < 2) b.gitter({ nz: 5, ns: 5, rund: true, um: s > 0, ort: (i, j) => { const w = j / 4 * TAU + .785, t = i / 4, X = [56, 64.5, 71, 72.5, 69][i], F = [bog(56) - 1, 72, 35, -4, -24][i], Y = [11.5, 11, 8.5, 5.5, -10][i]; return HK([s * (X + cos(w) * 1.5), Y + sin(w) * mix(3.6, 2.2, t), F]); }, farbe: () => rahmen, gew: K });
  }
  b.gitter({ nz: 5, ns: 5, rund: true, ort: (i, j) => { const w = j / 4 * TAU + .785, x = (i / 4 - .5) * 17; return HK([x, 7 + sin(w) * 2.4 + 2 * (1 - (x / 8.5) ** 2), bog(x) + cos(w) * 1.8 + .5]); }, um: true, farbe: () => rahmen, gew: K });
}

export { hautton };

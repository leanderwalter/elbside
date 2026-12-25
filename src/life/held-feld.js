// Felder und Maler der Spielfigur (held.js). Ohne three.js, damit die Textur in einem Worker entsteht (diese Datei ist auch der Worker) und die Form ohne Browser prüfbar bleibt.
// Kopf in mm: X zur Seite, Y über der Augenhöhe, F nach vorn ab der Ohrachse. Rumpf, Arme, Beine in m: y hoch, z nach hinten, in der A-Haltung.
const { sin, cos, abs, max, min, sqrt, PI, atan2, hypot, floor, exp } = Math, TAU = PI * 2, D2R = PI / 180;
const sat = (v) => v < 0 ? 0 : v > 1 ? 1 : v, ss = (a, b, v) => { v = sat((v - a) / (b - a)); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a + (b - a) * t, gl = (v, w) => exp(-v * v / (w * w));
const hash = (i, j = 0, k = 0) => { let h = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(k | 0, 2147483647 ^ 0x5bd1e995) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const rausch2 = (x, y) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const rausch3 = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h), q = (K) => { const a = hash(i, j, K), b = hash(i + 1, j, K), c = hash(i, j + 1, K), d = hash(i + 1, j + 1, K); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }; const A = q(k); return A + (q(k + 1) - A) * w; };
/** weiche Kurve durch Stützwerte [[x, y0, y1, …], …] */
const kurve = (T, x, m, o = 0) => { const n = T.length; if (x <= T[0][0]) return T[0][m] + o; if (x >= T[n - 1][0]) return T[n - 1][m] + o; let i = 1; while (x > T[i][0]) i++; const a = T[i - 1], b = T[i], h = b[0] - a[0], t = (x - a[0]) / h, s = (k) => k <= 0 || k >= n - 1 ? 0 : (T[k + 1][m] - T[k - 1][m]) / (T[k + 1][0] - T[k - 1][0]), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[m] + (t3 - 2 * t2 + t) * h * s(i - 1) + (3 * t2 - 2 * t3) * b[m] + (t3 - t2) * h * s(i) + o; };

// --- Felder: Abstand, innen negativ ---
const smin = (a, b, k) => { const h = k - abs(a - b); return (a < b ? a : b) - (h > 0 ? h * h * .25 / k : 0); }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { x = (x - cx) / rx; y = (y - cy) / ry; z = (z - cz) / rz; const a = sqrt(x * x + y * y + z * z); if (a < 1e-5) return -min(rx, ry, rz); x /= rx; y /= ry; z /= rz; return a * (a - 1) / sqrt(x * x + y * y + z * z); };
const kap = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => { const ux = bx - ax, uy = by - ay, uz = bz - az; x -= ax; y -= ay; z -= az; const t = sat((x * ux + y * uy + z * uz) / (ux * ux + uy * uy + uz * uz)); x -= ux * t; y -= uy * t; z -= uz * t; return sqrt(x * x + y * y + z * z) - ra - (rb - ra) * t; };
/** Strahl von außen nach innen bis zur Oberfläche: Abstand r vom Ursprung */
const treffer = (f, ox, oy, oz, dx, dy, dz, r) => { const l = sqrt(dx * dx + dy * dy + dz * dz), e = r * 1.5e-4; for (let i = 0; i < 26; i++) { const d = f(ox + dx * r, oy + dy * r, oz + dz * r); r -= d * .88 / l; if (abs(d) < e) break; if (r < 0) return 0; } return r; };
/** A-Haltung: Abspreizung von Arm und Bein (rad) */
const ARM = .62, BEIN = .06, CA = cos(ARM), SA = sin(ARM), CB = cos(BEIN), SB = sin(BEIN), SY = 1.348, HX = .086, HY = .88, AZ = .005;
// --- Maße --- Kopf in mm: X zur Seite, Y über der Augenhöhe, F nach vorn ab der Ohrachse
const YE = 1.628, ZE = .012, SH = .182, HU = .09;
const kx = (X) => X * 1e-3, ky = (Y) => YE + Y * 1e-3, kz = (F) => ZE - F * 1e-3;
// --- Rumpf, Arme, Beine in m; z nach hinten. Tabellen: Höhe, halbe Breite, Tiefe vorn, Tiefe hinten
const tafel = (T) => { const a = T[0][0], n = 240, h = (T[T.length - 1][0] - a) / (n - 1), m = T[0].length - 1, A = new Float32Array(n * m); for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) A[i * m + k] = kurve(T, a + i * h, k + 1); return { a, h, n, m, A }; };
const lies = (t, x, k) => { let q = (x - t.a) / t.h; q = q < 0 ? 0 : q > t.n - 1.001 ? t.n - 1.001 : q; const i = q | 0, o = i * t.m + k; return t.A[o] + (t.A[o + t.m] - t.A[o]) * (q - i); };
/** Querschnitt: Superellipse, Abstand entlang des Strahls */
const ring = (t, x, y, z, e = 2.3) => { const a = lies(t, y, 0), b = lies(t, y, z < 0 ? 1 : 2), q = Math.pow(Math.pow(abs(x) / a, e) + Math.pow(abs(z) / b, e), 1 / e), r = sqrt(x * x + z * z); return q < 1e-4 ? -min(a, b) : r - r / q; };
const T_HAUT = tafel([[1.2, .162, .113, .102], [1.28, .171, .115, .108], [1.34, .171, .108, .108], [1.385, .154, .092, .1], [1.42, .116, .072, .084], [1.45, .078, .058, .07], [1.49, .05, .04, .05]]);
const T_SHIRT = tafel([[.82, .17, .107, .124], [.87, .171, .107, .124], [.93, .161, .106, .11], [1, .149, .103, .095], [1.07, .145, .105, .09], [1.14, .153, .111, .098], [1.21, .168, .121, .11], [1.28, .178, .123, .116], [1.34, .177, .115, .115], [1.385, .16, .099, .107], [1.42, .122, .079, .091], [1.45, .084, .065, .077], [1.49, .056, .046, .058]]);
const T_JACKE = tafel([[.875, .172, .116, .13], [.925, .172, .116, .126], [.95, .181, .127, .133], [.985, .18, .13, .129], [1.04, .17, .127, .116], [1.09, .166, .127, .11], [1.16, .172, .134, .119], [1.23, .185, .14, .13], [1.3, .193, .139, .134], [1.345, .189, .129, .13], [1.385, .171, .111, .121], [1.42, .128, .087, .101], [1.45, .087, .072, .085], [1.49, .062, .056, .068]]);
const T_BECKEN = tafel([[.78, .15, .085, .1], [.82, .16, .094, .112], [.87, .165, .098, .116], [.93, .156, .098, .104], [.99, .148, .097, .092]]);
const T_AERMEL = tafel([[-.05, .06, .064], [.04, .065, .069], [.11, .062, .066], [.18, .057, .061], [.23, .057, .061], [.275, .06, .062], [.305, .056, .058], [.325, .0535, .0555], [.34, .053, .055]].map(([s, a, c]) => [s, a, c, c]));
const T_ARM = tafel([[0, .054, .056], [.1, .052, .054], [.2, .044, .046], [.255, .043, .045], [.305, .045, .0475], [.35, .041, .044], [.41, .032, .0365], [.455, .0245, .031], [.48, .023, .0295], [.52, .0225, .031]].map(([s, a, c]) => [s, a, c, c]));
const T_BEIN = tafel([[-.06, .09, .085, .094], [0, .088, .087, .092], [.08, .084, .087, .089], [.16, .077, .082, .08], [.24, .069, .074, .072], [.32, .061, .066, .063], [.38, .057, .063, .057], [.42, .0555, .061, .057], [.48, .056, .057, .063], [.55, .0545, .055, .064], [.63, .051, .052, .058], [.7, .049, .051, .054], [.76, .0505, .055, .056], [.8, .054, .06, .058]]);
const BZ = tafel([[-.06, 0], [.2, -.005], [.4, -.005], [.55, .005], [.7, .003], [.8, -.003]]);
/** Schulter und Nacken, gemeinsam für Haut, Shirt und Jacke; o Zuschlag */
const schulter = (d, x, y, z, o) => { d = smin(d, kap(x, y, z, .055, 1.42, .012, .168, 1.392, .008, .036 + o, .048 + o), .04); return smin(d, kap(x, y, z, 0, 1.512, .032, .14, 1.43, .016, .054 + o, .029 + o), .045); };
const brust = (d, x, y, z, o) => smin(d, ell(x, y, z, .079, 1.283, -.083, .083, .06, .046 + o), .03);
/** Hals als Säule in m, damit kein Kragen darin verschwindet */
const halsM = (x, y, z) => kap(x, y, z, 0, YE - .07, ZE + .013, 0, YE - .24, ZE + .018, .048, .061);
const haut0 = (X, Y, F) => { const x = X * 1e-3, y = YE + Y * 1e-3, z = ZE - F * 1e-3; return schulter(ring(T_HAUT, x, y, z), x, y, z, -.012) * 1e3; };
const shirt = (X, y, z) => { const x = abs(X); let d = brust(schulter(ring(T_SHIRT, x, y, z, 2.35), x, y, z, -.004), x, y, z, .002); if (y > 1.38) d = smin(d, halsM(X, y, z) - .005, .008); if (y < .97) d = smin(d, hose(X, y, z) - .008 - (z > 0 ? .015 * gl(X, .05) : 0), .02); return d - .0034 * ss(1.26, 1, y) * sin(atan2(X, -z) * 7 + 5 * rausch2(X * 9 + 3, y * 5)); };
/** Schnitte der übrigen Kleidung: Rumpf und Ärmel aus denselben Körpermaßen, k = {d Zuschlag, weit, rock, falten, stepp, bis Ärmellänge} */
const T_LANG = tafel([[-.05, .052, .056], [.04, .056, .06], [.11, .054, .057], [.18, .05, .053], [.25, .05, .053], [.305, .05, .0525], [.36, .0465, .0495], [.42, .041, .0445], [.455, .0375, .0415], [.48, .037, .041]].map(([s, a, c]) => [s, a, c, c]));
const rumpfFeld = (k) => (X, y, z) => { const x = abs(X), T = k.weit ? T_JACKE : T_SHIRT, e = k.d - (k.weit ? .012 : 0); let d = brust(schulter(ring(T, x, max(y, .86), z, 2.35) - e, x, y, z, k.d - .006), x, y, z, k.d); if (y > 1.38) d = smin(d, halsM(X, y, z) - .005 - k.d * .4, .008); if (y < .97 && !k.rein) d = smin(d, hose(X, y, z) - .007 - k.d * .8 - (z > 0 ? .012 * gl(X, .05) : 0), .02); if (k.rock && y < .95) d -= k.rock * (.95 - y); const w = atan2(X, -z), n = rausch2(X * 8 + z * 5 + 3, y * 7 + 2); d -= k.falten * (ss(1.24, .97, y) * .6 * sin(w * 7 + 5 * n) + .8 * ss(1.02, 1.18, y) * ss(1.42, 1.3, y) * sin(y * 44 - w * 4 + 7 * n) + .7 * gl(y - .97, .06) * sin(y * 90 + w * 3 + 6 * n)); return k.stepp ? d - .007 * sqrt(abs(sin((y - .86) / k.stepp * PI))) : d; };
const aermelFeld = (k) => (X, y, z) => { const x = abs(X), s = armS(x, y), l = armL(x, y), v = z - AZ, w = atan2(l, v), n = rausch2(s * 20 + (X < 0 ? 40 : 7), w * 1.4), d = ring(T_LANG, l, max(s, -.02), v, 2.1) - k.d * .8 - (k.bis < .25 ? .006 * ss(.06, .17, s) : 0), f = k.falten * (1.1 * gl(s - .25, .07) + .5 * gl(s - .1, .06) + .8 * gl(s - .42, .05)) * sin(s * 118 + 1.7 * sin(w + (X < 0 ? 1 : 0)) + 6 * n); return (s < -.02 ? sqrt(max(0, d + .06) ** 2 + (s + .02) ** 2) - .06 : d) - f - (k.stepp ? .006 * sqrt(abs(sin(s / k.stepp * PI))) * ss(.0, .06, s) : 0); };
/** Bein ohne Hose */
const T_WADE = tafel([[.2, .062, .066, .064], [.3, .056, .059, .057], [.37, .0525, .058, .051], [.42, .05, .054, .053], [.5, .051, .046, .064], [.57, .05, .044, .065], [.64, .043, .041, .055], [.72, .034, .037, .043], [.78, .032, .038, .041], [.82, .034, .042, .043]]);
const beinhaut = (X, y, z) => { const x = abs(X), s = beinS(x, y), l = beinL(x, y); return ring(T_WADE, l, s, z - lies(BZ, s, 0), 2); };
/** weiche, große Falten der Jacke in m, nach außen positiv */
const wurf = (X, y, z) => { const w = atan2(X, -z), n = rausch2(X * 8 + z * 5, y * 7 + 9), q = ss(.92, .955, y); return q * (.0068 * ss(1.24, .97, y) * sin(w * 7 + 5 * n) + .0045 * gl(y - .975, .05) * sin(y * 95 + w * 3 + 6 * n) + .0035 * ss(1, 1.2, y) * ss(1.42, 1.3, y) * sin(y * 46 - abs(w) * 5 + 7 * n)); };
const jackeT = (X, y, z) => { const x = abs(X); let d = brust(schulter(ring(T_JACKE, x, y, z, 2.35), x, y, z, .011), x, y, z, .012); if (y < .97) d = smin(d, hose(X, y, z) - .017, .02); return d - wurf(X, y, z); };
/** Armraum: s vom Schultergelenk abwärts, l nach außen */
const armS = (x, y) => (x - SH) * SA - (y - SY) * CA, armL = (x, y) => (x - SH) * CA + (y - SY) * SA;
const aermel = (X, y, z) => { const x = abs(X), s = armS(x, y), l = armL(x, y), v = z - AZ, w = atan2(l, v), n = rausch2(s * 22 + (X < 0 ? 40 : 0), w * 1.4), d = ring(T_AERMEL, l, max(s, -.02), v, 2.1), f = (.0052 * gl(s - .235, .075) + .0032 * gl(s - .1, .06)) * sin(s * 128 + 1.7 * sin(w + (X < 0 ? 1 : 0)) + 6 * n) * ss(.32, .295, s); return (s < -.02 ? sqrt(max(0, d + .068) ** 2 + (s + .02) ** 2) - .068 : d) - f; };
const jacke = (X, y, z) => { const x = abs(X), a = jackeT(X, y, z); return x < .08 || y < 1.0 ? a : smin(a, aermel(X, y, z), .034); };
const beinS = (x, y) => (x - HX) * SB - (y - HY) * CB, beinL = (x, y) => (x - HX) * CB + (y - HY) * SB;
const beinF = (X, y, z) => { const x = abs(X), s = beinS(x, y), l = beinL(x, y), v = z - lies(BZ, s, 0), w = atan2(l, -v), n = rausch2(s * 13 + (X < 0 ? 31 : 0), w * 1.2 + 5); return ring(T_BEIN, l, s, v, 2.1) - (.004 * gl(s - .4, .07) * sin(s * 105 + 2 * abs(w) + 5 * n) + .0055 * ss(.62, .76, s) * sin(s * 150 + 1.4 * sin(w * 2 + 1) + 6 * n) + .0035 * gl(s - .1, .09) * sin(s * 60 - 3 * abs(w) + 5 * n)); };
const hose = (X, y, z) => { const x = abs(X), b = beinF(X, y, z); if (y < .74) return b; const p = smin(ring(T_BECKEN, x, y, z, 2.4) + max(0, .8 - y) * 1.2, ell(x, y, z, .07, .892, .06, .08, .085, .064), .04); return smin(p, b, .04); };

/** Kopf und Hals. Das Gesicht ist in cm am Kopf beschrieben (x zur Seite, y über der Augenhöhe, z nach vorn), KM rechnet in mm um */
const KM = 9.8;
function gesicht(x, y, z) {
  let d = ell(x, y, z, 0, 3.1, -.9, 7.4, 8, 9.1); d = smin(d, ell(x, y, z, 0, 3.6, 1.7, 6.45, 6.2, 7.75), 2); // Schädel, Stirn
  d = smin(d, ell(x, y, z, 0, -3.2, 2.4, 5.75, 6.9, 6.7), 2.2); // Gesicht
  d = smin(d, kap(x, y, z, 1, -10.3, 8.2, 4.55, -7.9, 1.6, 1.1, .95), 1.6); d = smin(d, kap(x, y, z, 4.55, -7.9, 1.6, 5.45, -1.5, .5, .95, 1.2), 1.5); // Unterkiefer
  d = smin(d, kap(x, y, z, 4.45, -2.35, 6.3, 5.95, -1.5, 2.6, 1, .8), 2.6); // Jochbein
  d = smin(d, ell(x, y, z, 0, -6.9, 4.6, 3.8, 3.2, 5), 2.4); d = smin(d, ell(x, y, z, 0, -10.4, 8.75, 1.8, 1.35, 1.75), 1.1); // Mundpartie, Kinn
  d = smax(d, -ell(x, y, z, 7.5, -5.2, 7, 2, 2.4, 2.8), 3); d = smax(d, -ell(x, y, z, 8.7, 1.9, 5, 1.8, 2.6, 2.6), 2); // Wangenhöhle, Schläfe
  if (y > -12 && y < 4.6 && z > 3) {
    d = smin(d, kap(x, y, z, .7, 1.7, 8.8, 4.2, 2.1, 7.6, .75, .7), 1.1); d = smin(d, kap(x, y, z, 4.2, 2.1, 7.6, 5.5, 1.2, 5.6, .7, .55), 1.3); // Brauenwulst
    d = smax(d, -ell(x, y, z, 3.15, -.1, 10.1, 2.35, 1.5, 2), .9); d = smax(d, -ell(x, y, z, 1.5, .2, 10.3, .8, 1.3, 1.6), .8); // Augenhöhle
    d = smin(d, sqrt((x - 3.2) ** 2 + (y - .02) ** 2 * 1.02 + (z - 7.2) ** 2) - 1.38, .5); // Lider über dem Augapfel
    d = smin(d, kap(x, y, z, 0, .7, 8.7, 0, -3, 10.35, .66, .78), 1.1); d = smin(d, ell(x, y, z, 0, -4.02, 10.62, .92, .86, 1), .7); d = smin(d, ell(x, y, z, 1.15, -4.2, 9.65, .62, .7, 1), .7); d = smin(d, kap(x, y, z, 0, -4.62, 10.62, 0, -5.05, 9.5, .4, .5), .5); // Nase
    d = smax(d, -ell(x, y, z, .64, -5.12, 9.98, .27, .4, .5), .22); d = smax(d, -kap(x, y, z, 1.98, -3.9, 9.8, 1.95, -5, 9.2, .02, .05), .5); // Nasenloch, Flügelfurche
    d = smax(d, -kap(x, y, z, 2.4, -4.8, 9.95, 4.1, -7.9, 9, .03, .01), 1.4); d = smax(d, -kap(x, y, z, 0, -5.5, 10.62, 0, -6.2, 10.62, .2, .22), .7); // Nasolabialfalte, Filtrum
    d = smin(d, kap(x, y, z, .4, -6.78, 9.86, 2.45, -7.12, 8.55, .42, .15), .42); d = smin(d, kap(x, y, z, 0, -7.66, 9.74, 2.25, -7.32, 8.6, .52, .18), .45); d = smax(d, -kap(x, y, z, 0, -7.2, 10.45, 2.75, -7.25, 8.95, .07, .04), .22); // Lippen, Mundspalte
    d = smax(d, -kap(x, y, z, 0, -9.05, 10, 1.5, -8.9, 9.6, .3, .2), .9); // Kinnfurche
  }
  return d;
}
function kopf(X, Y, F) {
  const x = abs(X); let d = gesicht(x / KM, Y / KM, F / KM) * KM;
  // Hals: Säule, Kopfwender, Kehlkopf
  if (Y < 28) { let h = kap(x, Y, F, 0, -70, -13, 0, -240, -18, 48, 61); h = smin(h, kap(x, Y, F, 42, -52, -20, 14, -226, 38, 8, 8.5), 13); h = smin(h, ell(x, Y, F, 0, -148, 34, 9, 14, 10), 9); d = smin(d, h, mix(7, 26, ss(-20, -66, F))); }
  if (Y < -90) { d = smin(d, haut0(x, Y, F) + max(0, Y + 168) * 1.2, 22); d = smin(d, kap(x, Y, F, 14, -221, 55, 150, -204, 16, 6.5, 7), 11); }
  return d;
}
// Lidränder, Braue und Lippen als Kurven über x (mm)
const kurven = (P, k = KM) => { const T = tafel(P.map(([a, b]) => [a * k, b * k])); return (x) => lies(T, x, 0); };
const braue = kurven([[0, 1.3], [1.2, 1.35], [2.5, 1.62], [4.2, 1.98], [5.2, 1.72], [6.2, 1]]), lippeO = kurven([[0, -6.62], [.45, -6.5], [1.2, -6.66], [2, -6.92], [2.7, -7.18]]), lippeU = kurven([[0, -8.12], [.8, -8.06], [1.6, -7.86], [2.2, -7.56], [2.7, -7.28]]), spalt = (x) => (-7.2 + .04 * cos(x / KM * 2.2) - .05 * ss(1.6, 2.7, x / KM)) * KM;

/** Seite der Textur; Bereiche [x, y, Breite, Höhe] */
const TX = 1024, RAUM = { kopf: [0, 0, 512, 448], jacke: [512, 0, 512, 448], bein: [0, 448, 256, 512], shirt: [256, 448, 256, 256], haar: [256, 704, 256, 160], becken: [512, 864, 256, 64], aermel: [512, 448, 288, 224], schuh: [512, 672, 288, 192], zipp: [800, 448, 32, 416], armR: [832, 448, 192, 144], armL: [832, 592, 192, 144], schaft: [832, 736, 128, 128], finger: [960, 736, 64, 128], kragen: [768, 864, 256, 48], rippe: [768, 912, 256, 32], sohle: [768, 944, 256, 40], uhr: [256, 864, 96, 96] };
/** Lidrand: q -1 innen … 1 außen, o +1 oben, -1 unten */
const lid = (q, o) => { const a = max(0, 1 - Math.pow(abs(o > 0 ? q + .1 * (1 - q * q) : q), 2.3)); return -.3 + 1.3 * q + (o > 0 ? 3.5 * Math.pow(a, .66) : -3.6 * Math.pow(a, .85)); }, AUGE = [31.4, .2, 70.6, 12.3];
/** Haaransatz: Höhe je Winkel (Grad, 0 vorn). OBEN: Kante, ab der das lange Deckhaar liegt; darunter kurz geschoren */
const ANSATZ = [[0, 57], [12, 58], [24, 63], [34, 66], [42, 60], [50, 46], [57, 28], [63, 8], [67, -18], [84, -22], [90, 0], [103, 4], [110, -34], [122, -58], [180, -62]], OBEN = [[0, 57], [12, 58], [24, 63], [34, 66], [42, 61], [52, 52], [64, 43], [80, 38], [100, 34], [130, 22], [155, 12], [180, 10]];
const stufen = (T) => (w) => { w = abs(w); let i = 1; while (i < T.length - 1 && w > T[i][0]) i++; const a = T[i - 1], b = T[i]; return mix(a[1], b[1], sat((w - a[0]) / (b[0] - a[0]))); }, ansatz = stufen(ANSATZ), haarkante = stufen(OBEN), winkel = (X, F) => atan2(X, F - 4) / D2R;
/** mm innerhalb des Haaransatzes */
const imHaar = (X, Y, F) => { const w = winkel(X, F), d = Y - ansatz(w), g = (ansatz(abs(w) + 4) - ansatz(max(0, abs(w) - 4))) / 14; return d / sqrt(1 + g * g); };
/** Dicke des Deckhaars in mm: vorn eine Tolle, nach hinten flacher, an den Seiten anliegend; weiche Büschel längs zum Strich */
const dicke = (X, Y, F) => { const h = Y - haarkante(winkel(X, F)), o = ss(38, 84, Y), v = ss(10, 92, F), b = rausch2((X * .9 + F * .35) * .085 + 4, (F - X * .4) * .022 + Y * .01) - .5; return min(h * mix(.42, 1.25, v) - .9, 1.6 + 3 * ss(20, 50, Y) + o * (6 + 15 * v * (1 - .3 * ss(24, 62, abs(X))) + 4 * v * sin(X * .035)) + 5 * b * o); };
const haarF = (X, Y, F) => (kopf(X, Y, F) - dicke(X, Y, F)) * .8;
/** halbe Öffnung der Jacke vorn (x) */
const T_AUF = tafel([[.87, .086], [.95, .08], [1.05, .068], [1.2, .061], [1.32, .058], [1.4, .064], [1.47, .07]]);
const FI = [[-.0285, [.041, .026, .021], .0099, 'ix'], [-.009, [.046, .03, .022], .0103, 'fi'], [.0105, [.043, .028, .021], .0098, 'fi'], [.0285, [.034, .021, .019], .0087, 'fi']], KNO = .784;

// --- Textur --- Maler je Bereich: (p, u, v, x, y, o) schreibt o.h Höhe in mm, o.d Helligkeit (0,5 neutral), o.r Rauheit, o.a Nahtfarbe
const furche = (n) => { const q = 1 - abs(2 * n - 1); return q * q * q; }, stich = (t, a = .62) => (t - floor(t)) < a ? 1 : 0;
/** Naht: Rinne mit Steppstichen in den Abständen g; e = Abstand in mm, t = Lauf in mm */
const naht = (o, e, t, g = 3.2, a = .8, tief = .7) => { const q = abs(e); if (q > g + 3) return; o.h -= tief * exp(-q * q / 1.6); o.h += .35 * exp(-((q - g * .5) ** 2) / 4); const st = exp(-((q - g) ** 2) / .5) * stich(t / 3.6); o.a = max(o.a, st * a); o.h += st * .25; o.d -= .05 * exp(-q * q / 2.5); };
const zug = (P, n = 5) => { const Q = []; for (let i = 0; i < P.length - 1; i++) { const a = P[max(0, i - 1)], b = P[i], c = P[i + 1], d = P[min(P.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; Q.push([0, 1].map((e) => .5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t3))); } } Q.push(P[P.length - 1]); return Q; };
const strich = (L, x, y) => { let m = 9; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], ux = b[0] - a[0], uy = b[1] - a[1], t = sat(((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1)), dx = x - a[0] - ux * t, dy = y - a[1] - uy * t, d = dx * dx + dy * dy; if (d < m) m = d; } return sqrt(m); };
/** eigenes Zeichen: Schwan auf Wellen, Einheitsquadrat */
const SCHWAN = [zug([[.5, .8], [.43, .84], [.35, .92], [.26, .9], [.22, .8], [.27, .68], [.34, .58], [.3, .46], [.24, .36], [.34, .25], [.52, .22], [.7, .26], [.84, .38], [.95, .58]]), zug([[.95, .58], [.82, .54], [.72, .6], [.6, .68], [.5, .62], [.42, .5]]), zug([[.88, .48], [.74, .46], [.6, .52], [.5, .5]]), zug([[.8, .38], [.66, .37], [.54, .4]]), [[.35, .92], [.37, .86]]], WELLE = [.13, .05].map((y, k) => zug(Array.from({ length: 11 }, (_, i) => [i / 10, y + (i % 2 ? .022 : -.022) * (k ? -1 : 1)]), 3));
const schwan = (x, y, w) => { let d = 9; for (const l of SCHWAN) d = min(d, strich(l, x, y)); for (const l of WELLE) d = min(d, strich(l, x, y)); return ss(w, w * .45, d); };

function malKopf(p, u, v, x, y, o) {
  const X = p[0] * 1e3, a = abs(X), Y = (p[1] - YE) * 1e3, F = (ZE - p[2]) * 1e3, z = .45 * hash(x, y) + .55 * rausch2(X * 1.9 + F * 1.5, Y * 2.1 + F * .5), im = Y > -75 ? imHaar(X, Y, F) : -99; o.r = .5 - .07 * gl(a, 26) * ss(-20, 40, F); o.h = .04 * (z - .5) + .07 * (rausch2(X * .6 + F * .3, Y * .6) - .5); o.d = .5 + .02 * (rausch2(X * .11 + F * .06, Y * .11) - .5);
  if (F > 20 && Y > -12) { for (const [q, t] of [[36, .3], [49, .34], [61, .2]]) o.h -= t * gl(Y - q - 2 * sin(a / 13) - 1.6 * rausch2(X * .05, q), 1.3) * ss(42, 24, a); if (a > 46 && a < 62) o.h -= .3 * furche(rausch2(a * .12, (Y - 2) * .42 + (a - 46) * .1 * Math.sign(Y - 2))) * gl(Y - 1, 9); { const l = gl(Y - 7 + ((a - 31) / 14) ** 2 * 4, 1.5) * ss(17, 11, abs(a - 31.5)); o.h -= .35 * l; o.d -= .1 * l; } for (const e of [1, -1]) { const q = (a - 31.2) / 15; if (abs(q) < 1.08) o.d -= (e > 0 ? .34 : .12) * gl(Y - lid(max(-1, min(1, q)), e) - e * .5, e > 0 ? 1.3 : .8); } }
  if (F > 55) { o.h -= .3 * gl(kap(a, Y, F, 22, -46, 94, 36, -72, 86, 0, 0), 2.2); const e = ((a - 6.2) / 2.8) ** 2 + ((Y + 50) / 1.7) ** 2; if (F > 88) o.d *= 1 - .6 * ss(1.5, .4, e);
    // Brauen: Härchen, innen steil, außen flach
    const b = Y - braue(a), dk = 4 * ss(5, 13, a) * ss(66, 36, a) + .6; if (a > 6 && a < 60 && abs(b) < 7) { const n = rausch2((a * .8 - b * (a < 20 ? .5 : 1.2)) * .95 + 40, b * .35 + a * .08), k = ss(dk + 1, dk - 2, abs(b)) * ss(6, 11, a) * ss(60, 52, a) * sat(.45 + 1.1 * (n - .22)); o.d *= 1 - k * .74; o.h += k * .45 * n; o.r = mix(o.r, .75, k); } }
  const lip = F > 70 && a < 29 ? max(Y - lippeO(a), lippeU(a) - Y, a - 26.5) : 9; if (lip < 1.5) { const k = ss(1.5, -.4, lip); const n = rausch2(X * .9, Y * .1); o.h += k * .3 * (n - .5); o.r = mix(o.r, .5, k); o.d -= k * (.03 + .04 * n) + .1 * gl(Y - spalt(a), 1); }
  // Dreitagebart mit klarer Kante
  const kante = a < 22 ? -50 : a < 34 ? mix(-50, -53, (a - 22) / 12) : a < 52 ? mix(-53, -36, (a - 34) / 18) : mix(-36, -12, (a - 52) / 14), m = ss(3, -3.5, Y - kante + 3 * (rausch2(X * .14, Y * .14) - .5)) * ss(-158, -128, Y) * ss(-6, 14, F) * ss(.8, 2.6, lip) * (a < 7 && Y > -66 ? .55 : 1) * (Y > -92 && Y < -83 && a > 6 && a < 17 ? .6 : 1); if (m > .01) { const q = ss(.48, .7, z); o.d -= m * (.035 + .085 * q) * mix(.65, 1, ss(-40, -60, Y)); o.h += m * .09 * q; o.r = mix(o.r, .66, m); }
  // kurz geschorene Seiten
  if (im > -5) { const k = ss(-4, 4, im) * mix(.4, 1, ss(-26, 22, Y)), n = rausch2(x * .95, y * .4); o.d *= 1 - k * (.2 + .4 * n); o.h += k * .25 * n; o.r = mix(o.r, .7, k); }
}
function malHaar(p, u, v, x, y, o) { const n = rausch2(x * .8, y * .03) * .6 + rausch2(x * .31 + 9, y * .045) * .4, f = ((x * .127) % 1 + 1) % 1; o.h = 1.1 * n + .5 * sin(f * TAU); o.d = .3 + .36 * n; o.r = .5 + .22 * (1 - n); }
/** Knitterfalten: Netz aus schmalen Rinnen */
const knitter = (x, y, z, f, a) => a * (furche(rausch3(x * f, y * f * .8, z * f)) * .65 + furche(rausch3(x * f * 2.1 + 5, y * f * 1.7, z * f * 2.1)) * .35);
/** Naht am Armloch: unten dort, wo Ärmel und Rumpf gleich weit weg sind, oben quer über die Schulter */
const armloch = (o, x, y, z, t) => { const oben = ss(1.285, 1.335, y), q = 1e-3; let e = 99; if (oben < 1) { const f = (a, b, c) => aermel(a, b, c) - jackeT(a, b, c), d = f(x, y, z); if (abs(d) < .012) e = -d / max(.35, hypot(f(x + q, y, z) - d, f(x, y + q, z) - d, f(x, y, z + q) - d) / q) * 1e3; } const u = (abs(x) - mix(z < 0 ? .187 : .177, .157, ss(1.3, 1.41, y))) * 1e3; e = oben >= 1 ? u : e > 90 ? (oben > .3 ? u : e) : mix(e, u, oben); if (abs(e) < 12) naht(o, e - 1.5, t, 3, .3, 1.1); };
// --- Zeichen auf dem Rücken: Schwan mit offenen Flügeln über Wellen, darüber der Name; Maß 1 = halbe Breite ---
const kap2 = (x, y, ax, ay, bx, by, ra, rb) => { const ux = bx - ax, uy = by - ay, t = sat(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy)); return hypot(x - ax - ux * t, y - ay - uy * t) - ra - (rb - ra) * t; };
const FEDER = Array.from({ length: 7 }, (_, k) => { const t = k / 6, a = mix(1.12, -.62, t), l = mix(.56, .42, t * t) + .1 * sin(t * PI), x = .26 + .03 * sin(t * PI), y = .1 - k * .045; return [x, y, x + cos(a) * l, y + sin(a) * l]; }), HALS = zug([[0, -.2], [-.07, 0], [.07, .2], [.12, .38], [.03, .52], [-.1, .47]], 6);
const BUCHSTABE = { E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, .52], [.8, .52]]], L: [[[0, 1], [0, 0], [1, 0]]], B: [[[0, 0], [0, 1], [.75, 1], [.95, .78], [.75, .53], [0, .53]], [[.75, .53], [1, .28], [.75, 0], [0, 0]]], S: [[[1, .84], [.8, 1], [.2, 1], [0, .78], [.2, .56], [.8, .46], [1, .23], [.8, 0], [.2, 0], [0, .16]]], I: [[[.5, 0], [.5, 1]]], D: [[[0, 0], [0, 1], [.62, 1], [1, .7], [1, .3], [.62, 0], [0, 0]]] };
const NAME = 'ELBSIDE'.split('').map((c, i) => ({ l: BUCHSTABE[c].map((L) => L.map(([x, y]) => [x * .15, y * .2])), w: (i - 3) * .148 }));
/** Abstand zum Zeichen, innen negativ */
const emblem = (x, y) => {
  const a = abs(x); let d = 9; if (y < .9 && y > -.66) { for (const f of FEDER) d = min(d, kap2(a, y, f[0], f[1], f[2], f[3], .06, .046)); const decke = kap2(a, y, .17, -.16, .3, .1, .13, .11); d = min(max(d, .034 - decke), decke); const leib = min(hypot(x / .8, y + .3) - .2, strich(HALS, x, y) - .056, kap2(x, y, -.1, .47, -.25, .39, .045, .012), kap2(x, y, 0, -.42, 0, -.6, .1, .02)); d = min(max(d, .036 - leib), leib); }
  for (const [y0, k] of [[-.76, 0], [-.88, 1]]) if (abs(y - y0) < .09 && a < .66 - k * .2) d = min(d, max(abs(y - y0 - .03 * sin(x * 16 + k * PI)) - .024, a - .64 + k * .2));
  if (y > .72) { const r = hypot(x, y + .62), w = atan2(x, y + .62), h = r - 1.56; if (h > -.05 && h < .26) for (const b of NAME) { const u = (w - b.w) * 1.62 + .075; if (u > -.05 && u < .2) for (const l of b.l) d = min(d, strich(l, u, h) - .027); } }
  return d;
};
/** Leder: Narbung, feine Brüche (m stärker), Kämme heller und glatter gerieben */
const leder = (o, x, y, a, b, c, m) => { const g = rausch2(x * .05, y * .05), k = furche(rausch3(a * 42, b * 42, c * 42)) * .6 + furche(rausch3(a * 78 + 3, b * 78, c * 78)) * .4, q = k * m; o.h = .3 * rausch2(x * .62, y * .62) + .06 * hash(x, y) - .75 * q; o.d = .5 + .08 * (g - .5) - .085 * q + .02 * m * (1 - k); o.r = .5 + .1 * rausch2(x * .2, y * .2) + .12 * q - .05 * g; };
function malJacke(p, u, v, x, y, o, A) {
  const X = p[0], Y = p[1], a = abs(X), w = atan2(X, -p[2]), aw = abs(w), hinten = p[2] > 0; leder(o, x, y, X * 1.2, Y * .8, p[2], .35 + .9 * ss(1.12, .96, Y) + .7 * ss(.12, .17, a) * ss(1.1, 1.25, Y));
  if (Y < .922) { const q = sin(w * 118); o.h = .55 * q; o.d = .5 + .07 * q - .1 * ss(.905, .922, Y); o.r = .85; return; } o.d -= .1 * ss(.935, .922, Y);
  o.h -= knitter(X * 1.3, Y, p[2], 9, 2.1) * mix(.55, 1.25, ss(1.14, .97, Y)); o.h += .7 * gl(Y - .945, .022) * sin(w * 44 + 4 * rausch2(w * 6, 1));
  if (a > .1 && Y > 1.12) armloch(o, X, Y, p[2], p[2] * 1e3 + Y * 1e3); naht(o, (aw - 1.62) * 175, Y * 1e3, 2.6, .0, .7); if (hinten) { naht(o, (Y - 1.366 + .012 * cos(w)) * 1e3, w * 180, 3.4, .28, .9); if (a < .155 && Y > 1.05 && !A?.glatt) { const d = emblem(X / .135, (Y - 1.19) / .135) * 135; if (d < 1.2) { const k = ss(1.2, -.5, d); o.a = max(o.a, k * (.66 + .34 * hash(x, y))); o.h += k * (.6 + .25 * sin((x + y) * 1.6)); o.r = mix(o.r, .8, k); } } } else {
    const q = kap(a, Y, 0, .098, 1.09, 0, .138, .985, 0, 0, 0) * 1e3; o.h += .9 * ss(9, 7, q) - 1.6 * gl(q, 1.6); o.d -= .16 * gl(q, 1.5); if (q > 5 && q < 9) o.a = max(o.a, .22 * gl(q - 7, .7) * stich(Y * 280)); naht(o, (a - lies(T_AUF, Y, 0) - .022) * 1e3, Y * 1e3, 3, .0, .55); }
}
function malAermel(p, u, v, x, y, o) { const a = abs(p[0]), s = armS(a, p[1]), l = armL(a, p[1]), w = atan2(l, p[2] - AZ); leder(o, x, y, l, s * 1.5, p[2], .5 + 1.1 * gl(s - .235, .06) + .6 * gl(s - .05, .06)); if (s > .304) { const q = sin(w * 46); o.h = .5 * q; o.d = .5 + .07 * q - .1 * ss(.312, .304, s); o.r = .85; return; } o.h -= knitter(l, s * 1.9, p[2], 15, 2.6) * mix(.5, 1.3, ss(.1, .22, s)); o.h += 1.1 * gl(s - .285, .02) * sin(w * 13 + 5 * rausch2(w * 3, 2)); naht(o, (w + 1.5) * 62, s * 1e3, 2.6, .0, .7); if (s < .17) armloch(o, p[0], p[1], p[2], w * 65); }
function malKragen(p, u, v, x, y, o) { o.r = .5; o.h = .1 * hash(x, y) - 1.2 * furche(rausch2(u * 22, v * 3)); o.d = .5; naht(o, (v - .92) * 40, u * 380, 3.4, .22, .3); }
function malRippe(p, u, v, x, y, o) { const q = sin(x * 1.25); o.h = .35 * q; o.d = .5 + .03 * q; o.r = .9; }
function malZipp(p, u, v, x, y, o) { o.r = .55; if (u < .46) { o.h = .9 * (y % 4 < 2 ? 1 : 0); o.d = y % 4 < 2 ? .82 : .3; o.r = .3; } else { o.h = .1 * hash(x, y); o.d = .5; } }
/** Stoff nach Angabe A = {r Rauheit, web Gewebe, falt Falten, f Maß der Falten, bund, hem, stepp, leiste, bis} für Rumpf und Ärmel */
function gewebe(p, x, y, o, A, a, b, k) { o.r = A.r; o.d = .5 + .03 * (rausch2(x * .05, y * .05) - .5); const f = knitter(a, b, p[2], A.f ?? 8, A.falt) * k; o.h = A.web * ((x + y) % 3 === 0 ? 1 : 0) + .08 * hash(x, y) + (A.strick ? .5 * abs(sin(x * 1.57 + (y & 1))) : 0) - f; o.d -= .014 * f; }
function steppen(o, t, w) { const q = abs(t - Math.round(t)); o.h -= 4 * gl(q, .055); o.d -= .08 * gl(q, .05); o.h += 1.5 * gl(q - .16, .13) * sin(w * 34 + 7 * rausch2(w * 5, Math.round(t) * 3.1)); }
function malRumpf(p, u, v, x, y, o, A) {
  const X = p[0], Y = p[1], a = abs(X), w = atan2(X, -p[2]), aw = abs(w); gewebe(p, x, y, o, A, X * 1.2, Y, mix(.6, 1.25, ss(1.16, .97, Y))); const h = A.hem;
  if (A.bund && Y < h + .05) { const q = sin(w * 100); o.h = .5 * q; o.d = .5 + .05 * q - .1 * ss(h + .035, h + .05, Y); o.r = .9; return; } if (A.stepp) steppen(o, (Y - .86) / A.stepp, w); else naht(o, (Y - h - .02) * 1e3, w * 170, 2.4, 0, .5);
  if (a > .1 && Y > 1.12) armloch(o, X, Y, p[2], p[2] * 1e3 + Y * 1e3); if (!A.strick) naht(o, (aw - 1.62) * 175, Y * 1e3, 2.4, 0, .5); if (A.sattel && p[2] > 0) naht(o, (Y - 1.35 + .012 * cos(w)) * 1e3, w * 180, 2.6, 0, .6);
  if (p[2] < 0 && A.leiste) { const g = A.leiste * 1e3; naht(o, a * 1e3 - g, Y * 1e3, 2, 0, .5); if (A.knopf) o.h += .5 * ss(g + 1, g - 1, a * 1e3); } if (A.tasche && p[2] < 0) { const q = kap(a, Y, 0, .085, 1.045, 0, .135, .96, 0, 0, 0) * 1e3; o.h -= 1.5 * gl(q, 1.8); o.d -= .14 * gl(q, 1.7); }
  if (A.brust && p[2] < 0 && Y > 1.1) { const q = max(abs(a - .085) - .045, abs(Y - 1.235 - .012 * gl(a - .085, .03)) - .05) * 1e3; o.h += .6 * ss(1, -1, q); naht(o, q, Y * 1e3 + a * 1e3, 2, 0, .4); }
}
function malArmel(p, u, v, x, y, o, A) { const a = abs(p[0]), s = armS(a, p[1]), l = armL(a, p[1]), w = atan2(l, p[2] - AZ); gewebe(p, x, y, o, A, l, s * 1.8, .7 + .6 * gl(s - .26, .08)); if (A.bund && s > A.bis - .05) { const q = sin(w * 40); o.h = .5 * q; o.d = .5 + .05 * q - .1 * ss(A.bis - .035, A.bis - .05, s); o.r = .9; return; } if (A.stepp) steppen(o, s / A.stepp, w); else naht(o, (s - A.bis + (A.knopf && A.bis > .3 ? .055 : .018)) * 1e3, w * 45, 2.2, 0, .6); if (!A.strick) naht(o, (w + 1.5) * 50, s * 1e3, 2.2, 0, .5); if (s < .17) armloch(o, p[0], p[1], p[2], w * 65); }
/** Tuchhose, Bügelfalte, Karo der Köche */
function malTuch(p, u, v, x, y, o, A) { const a = abs(p[0]), Y = p[1], s = beinS(a, Y), l = beinL(a, Y), w = atan2(l, -(p[2] - lies(BZ, s, 0))); gewebe(p, x, y, o, A, l, s * 1.7, .5 + gl(s - .4, .09) + .8 * ss(.64, .76, s)); if (A.karo) { const q = ((Math.floor((w + 9) * 9) + Math.floor(s * 150)) % 2 + 2) % 2, r = (Math.floor((w + 9) * 9) & 1) + (Math.floor(s * 150) & 1); o.d *= r === 2 ? .45 : q ? .72 : 1; } if (Y < .84) { naht(o, (w - 1.5) * 58, s * 1e3, 2.2, 0, .5); if (A.falte) o.h += 1.1 * gl((abs(w) - 0) * 58, 1.4) * ss(.05, .2, s); if (A.knie && Math.abs(w) < .95 && s > .3 && s < .52) { const q = max(abs(w) - .85, abs(s - .41) / .1 - .95) * 50; o.d *= q < 0 ? .7 : 1; o.h += q < 0 ? .5 : 0; } } const e = (s - (A.saum ?? .787)) * 1e3; o.h -= .5 * gl(e, 1.2); o.d -= .05 * gl(e, 1.5); }
/** Haut am Bein, Socken */
function malWade(p, u, v, x, y, o, A) { if (p[1] < A.sock) { const q = sin(x * 1.3); o.h = .3 * q; o.d = .5 + .04 * q; o.r = .92; return; } o.r = .52; o.h = .1 * hash(x, y); const n = rausch2(x * .9 + y * .2, y * .3); o.d = .5 - .05 * furche(n) * ss(.0, .5, v) - .02 * rausch2(x * .1, y * .1); }
/** Leder glatt: Halbschuh, Stiefel */
function malLeder(p, u, v, x, y, o, A) { const X = p[0] - HX - .004, Y = p[1], Z = p[2]; o.r = A.r; o.h = .15 * rausch2(x * .5, y * .5) - .9 * furche(rausch2(Z * 60, X * 34 + Y * 20)) * gl(Z + .085, .025) - .7 * knitter(X, Y, Z, 16, 1) * ss(.06, .14, Y); o.d = .5 + .06 * (rausch2(x * .06, y * .06) - .5); if (!A.gummi) { const g = (Y - .054 - (Z + .2) * .12) * 1e3; if (Z < -.11) naht(o, max(g, (Z + .12) * 1e3), X * 1e3, 2, 0, .7); const b = abs(X) - .022 - (Z + .11) * .12; if (Z > -.11 && Z < .0 && Y > .045) naht(o, b * 1e3, Z * 1e3, 2, 0, .8); if (Z > .03) naht(o, (Z - .034) * 1e3, Y * 1e3, 2, 0, .6); } }
function malShirt(p, u, v, x, y, o) { o.r = .88; const f = knitter(p[0], p[1] * .9, p[2], 7.5, 2.8) + 1.7 * ss(1.18, .98, p[1]) * furche(rausch2(p[0] * 26 + 4, p[1] * 4)) + 1.6 * gl(p[1] - 1.24, .07) * furche(rausch2(p[0] * 9 + p[1] * 7, p[1] * 19 - p[0] * 13)); o.h = .1 * hash(x, y) + .06 * (x % 2) - f; o.d = .5 - .016 * f; const e = (p[1] - .851) * 1e3; o.h -= .3 * gl(e, 1); o.d -= .04 * gl(e, 1.2) * stich(p[0] * 330 + p[2] * 330); }
function malHose(p, u, v, x, y, o) {
  const a = abs(p[0]), Y = p[1], s = beinS(a, Y), l = beinL(a, Y), w = atan2(l, -(p[2] - lies(BZ, s, 0))), hinten = p[2] > 0; o.r = .84; const garn = rausch2(x * .9, y * .11), quer = rausch2(x * .13, y * .8); o.h = .12 * ((x + y) % 4 < 2 ? 1 : 0) + .16 * garn; o.d = .5 + .1 * (garn - .5) + .04 * (quer - .5) + .05 * (rausch2(x * .03, y * .03) - .5);
  o.h -= knitter(l, s * 1.7, p[2], 11, 1.7) * (.45 + gl(s - .4, .09) + .9 * ss(.62, .74, s)); if (!hinten) { const k = furche(rausch2(s * 34 - abs(w) * 3.4, w * .9 + 7)) * gl(s - .06, .07) + .8 * furche(rausch2(s * 40 + abs(w) * 1.2, 3 + w)) * gl(s - .4, .05); o.d += .1 * k; } else o.d += .1 * furche(rausch2(s * 44, w * 1.1 + 2)) * gl(s - .42, .05);
  if (Y < .84) { naht(o, (w - 1.5) * 58, s * 1e3, 3.4, .75, .8); naht(o, (w + 1.62) * 58, s * 1e3, 2.4, .6, .9); o.d += .06 * gl((w - 1.5) * 58, 5); }
  const e = (s - .787) * 1e3; if (e > -8) { o.h += .5 * ss(-2, 1, e); o.a = max(o.a, .85 * gl(e, .9) * stich(w * 16)); o.d += .09 * ss(8, 14, e) - .06 * gl(e + 2, 2); }
  if (hinten) { const q = max(abs(a - .08) - .06, abs(Y - .895) - .1 + abs(a - .08) * .3) * 1e3; o.h += .9 * ss(1, -1, q); for (const g of [-3, -8]) o.a = max(o.a, .8 * gl(q - g, .8) * stich((a + Y) * 280)); o.d += .05 * gl(q, 2); naht(o, a * 1e3 * 1.2, Y * 1e3, 3, .7, .8); } else { if (Y > .82) o.h -= .7 * gl((a - .004) * 1e3, 1.6); const q = (hypot(a - .165, (Y - .955) * .8) - .078) * 1e3; o.h += .6 * ss(1, -1, q); for (const g of [2.5, 7]) o.a = max(o.a, .75 * gl(q - g, .8) * stich(Y * 280)); }
}
function malArm(p, x, y, o, bild) {
  const s = SY - p[1], w = atan2(p[2] - AZ, abs(p[0]) - SH), z = hash(x, y); o.r = .5; o.h = .09 * (z - .5) + .1 * (rausch2(x * .3, y * .3) - .5); o.d = .5 + .025 * (rausch2(x * .07, y * .07) - .5);
  for (const [w0, b, f] of [[.35, .5, 9], [-.5, .4, 13], [2.6, .3, 8]]) o.h += .75 * gl((w - w0 - b * sin(s * f * 2.2 + w0)) * 34, 1.7) * ss(.34, .4, s) * ss(.58, .5, s); // Adern
  if (s > .5 && abs(w) < 1.3) { for (const f of FI) o.h += .5 * gl((p[2] - AZ - f[0] * mix(.5, 1, ss(.5, .56, s))) * 1e3, 1.6) * ss(.5, .52, s); o.h -= .5 * furche(rausch2(p[2] * 300, s * 900)) * ss(.552, .562, s); }
  if (s > .3 && s < .47) { const n = rausch2(x * .9 + y * .3, y * .35); o.d -= .035 * furche(n) * ss(1.9, .8, abs(w)); } const t = bild(s, w); if (t > 0) { o.d -= t * (.25 + .05 * z); o.r = mix(o.r, .56, t); }
}
/** Tätowierung rechts: Schwan auf Wellen, darunter Bänder; links: Kompassrose */
const malArmR = (p, u, v, x, y, o, A) => malArm(p, x, y, o, A?.glatt ? () => 0 : (s, w) => { const q = w - .25, a = (q * .042 + .036) / .072, b = (.408 - s) / .07; let k = a > -.03 && a < 1.03 && b > -.02 && b < 1.02 ? schwan(a, b, .036) : 0; const zack = abs(((w * 14 / TAU) % 1 + 1) % 1 - .5) * 2; for (const [e, d] of [[.424, .0016], [.4275, .0008], [.4425, .0008]]) k = max(k, ss(d + .0006, d, abs(s - e))); k = max(k, ss(.0012, .0004, abs(s - .435 - .0032 * sin(w * 13))), s > .326 && s < .345 ? ss(0, .0012, .328 + .012 * zack - s) : 0); if (abs(q) > .95) for (const [a0, s0] of [[2.2, .362], [2.9, .384], [-2.5, .4], [-1.9, .366]]) { const r = hypot((((w - a0) % TAU + TAU + PI) % TAU - PI) * .042, s - s0), f = atan2(s - s0, (w - a0) * .042); k = max(k, ss(.0005, -.0004, r - .0035 - .006 * max(0, cos(f * 4)) ** 5)); } return k; });
const malArmL = (p, u, v, x, y, o, A) => malArm(p, x, y, o, A?.glatt ? () => 0 : (s, w) => { const a = (w - .2) * .042, b = s - .366, r = hypot(a, b), f = atan2(b, a), n = abs(((f / (PI / 4)) % 1 + 1) % 1 - .5) * 2, g = Math.round(f / (PI / 4)) & 1; let k = ss(.0012, .0005, abs(r - .017)) + ss(.0012, .0005, abs(r - .0195)) * stich(f * 5, .6); const zack = (g ? .014 : .027) * (1 - n) ** 1.0; k = max(k, r < .004 ? 1 : 0, ss(.0008, 0, r - .004 - zack * (n > .55 ? 1 : .0) * ((n - .55) / .45))); return min(1, k) * .92; });
function malFinger(p, u, v, x, y, o) { o.r = .5; o.h = .08 * hash(x, y); o.d = .5; const q = abs(u - .5) > .3; for (const t of [.33, .6]) { o.h -= .5 * furche(rausch2(u * 5, v * 90)) * gl(v - t, .05); o.d -= .035 * gl(v - t, .035); } const n = max(abs((u > .5 ? u - 1 : u)) / .17, abs(v - .84) / .1); if (q && n < 1.15) { const k = ss(1.12, .95, n); o.d += .05 * k - .09 * gl(n - 1.02, .07); o.h += .35 * k; o.r = mix(o.r, .28, k); } }
function malUhr(p, u, v, x, y, o) { o.r = .26; o.d = .5; const t = v > .4 ? (v - .4) / .6 : -1; if (t < 0) { o.r = v > .28 && v < .37 ? .4 + .1 * stich(u * 60, .5) : .24; o.d = v > .28 && v < .37 ? .3 + .22 * stich(u * 60, .5) : .5; return; } const f = u * 12, e = abs(f - Math.round(f)); if (t > .08 && t < .3 && e < .1) o.d = .98; const z = (w, l) => { let d = abs(u - w); d = min(d, 1 - d) * (1 - t); return d < .022 && 1 - t < l; }; if (z(.13, .5) || z(.79, .78)) o.d = .98; }
function malSchuh(p, u, v, x, y, o) {
  const X = p[0] - HX - .004, Y = p[1], Z = p[2]; o.r = .52; o.h = .12 * (rausch2(x * .4, y * .4) - .5) - .7 * furche(rausch2(Z * 60, X * 34 + Y * 20)) * gl(Z + .085, .025); o.d = .5 + .02 * (rausch2(x * .1, y * .1) - .5);
  const g = (Y - .052 - (Z + .2) * .1) * 1e3; if (Z < -.125) naht(o, max(g, (Z + .135) * 1e3), X * 1e3, 2, .0, .8); if (Z < -.14 && Y > .05 && (x % 7 < 2) && (y % 7 < 2)) { o.d -= .2; o.h -= .6; } naht(o, max(.05 - Y, .045 - Z) * 1e3, (Y + Z) * 1e3, 2, .0, .7);
  if (Z > .046 && Y > .046) { const k = ss(.046, .0475, Z) * ss(.046, .0475, Y); o.d *= 1 - .52 * k; o.r = mix(o.r, .85, k); }
  const b = abs(X) - .024 - (Z + .11) * .1; if (Z > -.115 && Z < -.02 && Y > .045) { naht(o, b * 1e3, Z * 1e3, 2.2, .0, .8); if (b > .003 && b < .008 && abs(((Z + .042) / .0145) % 1 + .5) < .16) o.d = .2; }
  if (abs(X) > .025) { const q = (Y - .044 - .008 * sin((Z + .02) * 62)) * 1e3; if (Z > -.1 && Z < .042) { const k = ss(5, 4.2, abs(q)) * ss(-.1, -.07, Z) * ss(.042, .036, Z); o.a = max(o.a, k); o.h += .5 * k; } }
}
function malSohle(p, u, v, x, y, o) { o.r = .78; o.d = .5; o.h = 0; if (v > .25 && v < .62) o.h = .6 * sin(u * 420); if (abs(v - .72) < .045) o.a = 1; o.d -= .08 * (1 - v) * rausch2(x * .4, y * .4); }

/** malt die Textur aus den Gittern der nahen Fassung (Häppchen: ein Schritt je Bereich) */
const MALER = { kopf: malKopf, haar: malHaar, jacke: malJacke, aermel: malAermel, kragen: malKragen, rippe: malRippe, zipp: malZipp, shirt: malShirt, hose: malHose, armR: malArmR, armL: malArmL, finger: malFinger, uhr: malUhr, schuh: malSchuh, sohle: malSohle, rumpf: malRumpf, armel: malArmel, tuch: malTuch, wade: malWade, leder: malLeder };
function* textur(bilder) {
  const N = TX * TX, D = new Uint8Array(N * 4), H = new Float32Array(N), o = { h: 0, d: .5, r: .8, a: 0 }, p = [0, 0, 0]; for (let i = 0; i < N; i++) { D[i * 4] = D[i * 4 + 1] = 128; D[i * 4 + 2] = 128; D[i * 4 + 3] = 128; }
  for (const { P: Q, nz, ns, R, s, t, mal: name, art } of bilder) {
    const mal = MALER[name], P = Array.from({ length: nz * ns }, (_, i) => Q.subarray(i * 3, i * 3 + 3));
    const [x0, y0, b, h] = R, ax = (k) => 2 + k * (b - 4), ay = (k) => 2 + k * (h - 4); let i = 0; for (let y = 0; y < h; y++) { const v = sat((y + .5 - 2) / (h - 4)); while (i < nz - 2 && v > t[i + 1]) i++; const fy = sat((v - t[i]) / (t[i + 1] - t[i] || 1)); let j = 0; for (let x = 0; x < b; x++) { const u = sat((x + .5 - 2) / (b - 4)); while (j < ns - 2 && u > s[j + 1]) j++; const fx = sat((u - s[j]) / (s[j + 1] - s[j] || 1)), A = P[i * ns + j], C = P[i * ns + j + 1], E = P[i * ns + ns + j], F = P[i * ns + ns + j + 1]; for (let k = 0; k < 3; k++) p[k] = (A[k] * (1 - fx) + C[k] * fx) * (1 - fy) + (E[k] * (1 - fx) + F[k] * fx) * fy; o.h = 0; o.d = .5; o.r = .8; o.a = 0; mal(p, u, v, x, y, o, art); const q = (y0 + y) * TX + x0 + x; H[q] = o.h; D[q * 4 + 2] = 255 * (o.a > .08 ? .84 + .14 * min(1, o.a) : min(.82, max(.02, o.d))); D[q * 4 + 3] = 255 * sat(o.r * .5 / .5 * .5 + .0); } if (y % 8 === 7) yield; }
    // Normalen: Steigung in mm je mm, Maßstab je Feld aus dem Netz
    const mx = new Float32Array(b), my = new Float32Array(h), dist = (a, c) => hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]) * 1e3; let iq = nz >> 1, jq = ns >> 1; for (let x = 0, j = 0; x < b; x++) { const u = sat((x - 1.5) / (b - 4)); while (j < ns - 2 && u > s[j + 1]) j++; mx[x] = max(.25, dist(P[iq * ns + j], P[iq * ns + j + 1]) / max(1e-3, (s[j + 1] - s[j]) * (b - 4))); } for (let y = 0, i2 = 0; y < h; y++) { const v = sat((y - 1.5) / (h - 4)); while (i2 < nz - 2 && v > t[i2 + 1]) i2++; my[y] = max(.25, dist(P[i2 * ns + jq], P[i2 * ns + ns + jq]) / max(1e-3, (t[i2 + 1] - t[i2]) * (h - 4))); }
    for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) { const q = (y0 + y) * TX + x0 + x, l = x ? H[q - 1] : H[q], r = x < b - 1 ? H[q + 1] : H[q], a = y ? H[q - TX] : H[q], c = y < h - 1 ? H[q + TX] : H[q]; let nx = -(r - l) / (2 * mx[x]), ny = -(c - a) / (2 * my[y]); const e = 1 / sqrt(1 + nx * nx + ny * ny); D[q * 4] = 127.5 + 127 * nx * e; D[q * 4 + 1] = 127.5 + 127 * ny * e; }
    yield;
  }
  return D;
}
/** als Worker: Gitter hinein, fertige Textur hinaus */
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = ({ data: { id, bilder } }) => { const it = textur(bilder); let r; do r = it.next(); while (!r.done); self.postMessage({ id, D: r.value }, [r.value.buffer]); };

export { YE, ZE, SH, ARM, BEIN, CA, SA, CB, SB, SY, HX, HY, AZ, kx, ky, kz, sat, ss, mix, gl, hash, rausch2, ell, kap, smin, treffer, kopf, shirt, jacke, jackeT, aermel, hose, ring, lies, tafel, T_AUF, T_JACKE, T_ARM, rumpfFeld, aermelFeld, beinhaut, BZ, FI, KNO, lid, AUGE, imHaar, haarkante, haarF, armS, armL, TX, RAUM, textur, braue, lippeO, lippeU, spalt, KM };

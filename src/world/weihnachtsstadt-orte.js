// Was wo hängt und steht: Schmuck der Weihnachtsedition außerhalb des Marktplatzes. Jeder Ort ist ein Generator (gibt zwischendurch Zeit ab) und füllt eine Werkbank (weihnachtsstadt-bau.js).
// Eintrag: { id, x, z, r (Umkreis), nah (ab hier bauen), weit (Körper sichtbar bis), fern (Lichtpunkte sichtbar bis), schatten?, *bau(w, H) }
//   weitlauf(w, H)?: grobe Fassung für die Ferne, von weit bis fern sichtbar (Bäume als Kegel)
//   H = { ctx, weg(fn) (beim Abräumen aufrufen), boden(x, z), koerper(c) (wird mit dem Schmuck abgeräumt), frei(x, z, r) -> [x, z] freie Stelle daneben, spanne(x, z, heading, H) -> [a, b] Wände links und rechts | null, lebt({ update(dt), dispose() }) (Leute am Ort), tun({x, z, r, label, action}) }
// Vorbilder: „Markt der schönen Dinge“ im Cranach-Hof und der Herrnhuter Sternenhimmel im Lutherhof ab dem 2. Advent (Seite der Stadt, Dezember 2026). Formen frei gestaltet.
import { WARM, GOLD, WEISS, ROT, TAU, misch, zufall } from './weihnachtsstadt-bau.js';
import { Hofleute } from './weihnachtsstadt-hofleute.js';
import { BAUM } from '../landmarks/schule/plan.js';
import { geripp, krone, stammpunkt } from '../landmarks/schule/baum-form.js';
const { sin, cos, abs, min, max, hypot, PI } = Math;

// ---------------------------------------------------------------- Rahmen fremder Bauwerke (dort nachgeschlagen, hier nur gerechnet)
const drehen = (X, Z, w) => { const c = cos(w), s = sin(w); return (x, z) => [X + x * c + z * s, Z - x * s + z * c]; };
const SCHULE = drehen(949.76, -1117.43, 5.14 * PI / 180), HBF_W = 57.21 / 180 * PI, HBF = drehen(1177.37, -104, HBF_W);
const TW = Math.atan2(10.57, 45.67), TURM = (u, v) => [-407.89 + u * cos(TW) - v * sin(TW), -10.78 + u * sin(TW) + v * cos(TW)];
/** Turm der Schlosskirche: Der Stern hängt vor dem Nordostfenster der Türmerstube, das Schriftband darunter bleibt frei, der Blick nach Osten auch */
const HOF = -.262; // Querrichtung des Cranach-Hofs
export const STERN = (() => { const [x, z] = TURM(9.75 * cos(-PI / 4), 9.75 * sin(-PI / 4)); return { x, z, y: 60.7, R: 2.15 }; })();

/** Wie viele Kerzen am Adventskranz brennen (4. Advent = letzter Sonntag vor dem 25.12.) */
export function advent(d = new Date()) { const j = d.getMonth() < 6 ? d.getFullYear() - 1 : d.getFullYear(), h = new Date(j, 11, 24), vier = new Date(j, 11, 24 - h.getDay()), w = Math.floor((d - vier) / 6048e5); return max(0, min(4, 4 + w)); }

// ---------------------------------------------------------------- Lichtfiguren über den Straßen (flach, Mitte bei 0/0, von beiden Seiten gleich)
const bogen = (x, y, r, a, b, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const w = misch(a, b, i / n); return [x + cos(w) * r, y + sin(w) * r, 0]; });
const FIGUR = {
  stern(w) { w.herrnhuter(0, 0, 0, .62, { farben: [['#fff0c8', '#ffcf7c'], ['#ffdf9a', '#ff9d4a']], glut: 1.45 }); },
  /** Lutherrose: Ring, fünf Blätter, rotes Herz, dunkles Kreuz */
  rose(w) {
    w.linie(bogen(0, 0, .86, 0, TAU, 28).slice(0, -1), GOLD, .024, { zu: true, d: .22 });
    for (let i = 0; i < 5; i++) { const a = PI / 2 + i / 5 * TAU, c = [cos(a) * .47, sin(a) * .47]; w.linie(bogen(c[0], c[1], .29, a - 2.05, a + 2.05, 12), WEISS, .02, { d: .2, k: .4 }); }
    const H = Array.from({ length: 22 }, (_, i) => { const t = i / 22 * TAU, s = sin(t); return [s * s * s * .27, (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) * .0165 + .02, 0]; }); w.farbe('#ff2f22', .4, 0, 2.2); for (const q of [1, -1]) for (let i = 0; i < 22; i++) { const a = H[i], b = H[(i + 1) % 22], m = [0, 0, q * .045]; q > 0 ? w.tri(m, b, a) : w.tri(m, a, b); } w.licht(0, 0, 0, ROT, 1.5, -1, .5);
    w.farbe('#120a0a', .8).kasten(0, -.16, 0, .055, .34, .13).kasten(0, .035, 0, .2, .055, .13);
  },
  /** ein Schwan mit Zettel im Schnabel. Er heißt nicht offiziell Martin. */
  schwan(w) {
    w.linie([[-.95, .12, 0], [-.7, .02, 0], [-.42, .1, 0], [-.05, .12, 0], [.2, .0, 0], [.32, .22, 0], [.3, .5, 0], [.38, .72, 0], [.55, .76, 0], [.66, .66, 0]], WEISS, .024); w.linie([[-.95, .12, 0], [-.82, -.16, 0], [-.5, -.34, 0], [-.05, -.36, 0], [.28, -.24, 0], [.42, .02, 0], [.46, .34, 0], [.5, .56, 0], [.66, .6, 0]], WEISS, .024); w.linie([[-.6, -.04, 0], [-.25, -.16, 0], [.1, -.08, 0]], WEISS, .018); w.linie([[.66, .64, 0], [.88, .57, 0]], '#ff9a3c', .03);
    w.farbe('#fff3cf', .6, 0, 1.5).kasten(.98, .4, 0, .26, .32, .03); w.farbe('#6d5f4c', .8).kasten(.98, .6, 0, .17, .02, .04).kasten(.98, .53, 0, .17, .02, .04).kasten(.96, .46, 0, .12, .02, .04);
  },
  glocke(w) { w.linie([[-.52, -.42, 0], [-.4, -.2, 0], [-.34, .14, 0], [-.2, .42, 0], [0, .52, 0], [.2, .42, 0], [.34, .14, 0], [.4, -.2, 0], [.52, -.42, 0]], GOLD, .026, { zu: true }); w.farbe(GOLD, .3, 0, 3).kugel(0, -.56, 0, .09); w.licht(0, -.56, 0, GOLD, .8); w.schleife(0, .62, 0, .34); },
  /** drei Sterne in einer Reihe */
  sterne(w) { for (const [x, y, R] of [[0, 0, .5], [-.98, .16, .3], [.98, .16, .3]]) w.linie(Array.from({ length: 10 }, (_, i) => { const a = PI / 2 + i * PI / 5, e = i % 2 ? R * .42 : R; return [x + cos(a) * e, y + sin(a) * e, 0]; }), GOLD, .02, { zu: true, d: .17 }); },
};

/** Ein Straßenstück: alle schritt Meter eine Girlande von Haus zu Haus, in der Mitte eine Figur, am Rand kleine Tannen */
function strasse(id, name, x0, x1, o) {
  const m = (x0 + x1) / 2; return { id, x: m, z: o.z, r: abs(x1 - x0) / 2 + 12, nah: 520, weit: 235, fern: 1100, *bau(w, H) {
    const R = H.ctx.world.roads, r = zufall(Math.round(m) + 900), K = R.edges.filter((e) => e.c === 5 && R.name(e) === name).sort((a, b) => min(a.p[0], a.p.at(-2)) - min(b.p[0], b.p.at(-2))); let rest = o.ab ?? 5, k = 0, seite = 1;
    for (const e of K) for (let l = e.len, um = e.p[0] > e.p.at(-2); ; ) {
      if (rest > l) { rest -= l; break; } const s = um ? l - rest : rest, q = R.at(e, s); rest += o.schritt; k++; if (q.x < min(x0, x1) || q.x >= max(x0, x1)) continue; const y = H.boden(q.x, q.z), A = H.spanne(q.x, q.z, q.heading, y);
      if (A) {
        const [a, b] = A, sag = min(1, hypot(b[0] - a[0], b[2] - a[2]) * .055), P = w.girlande(a, b, sag, { d: .27 }), mi = P[P.length >> 1], f = o.figuren[(k + (o.anfang ?? 0)) % o.figuren.length], ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
        if (f) { const tief = f === 'stern' ? .78 : f === 'rose' ? 1 : f === 'glocke' ? .85 : .72, X = misch(a[0], b[0], .5), Z = misch(a[2], b[2], .5); w.farbe('#1c2126', .7).rohr([[X, mi[1], Z], [X, mi[1] - tief + .3, Z]], .012, 3); w.an(X, mi[1] - tief - .1, Z, ry, () => FIGUR[f](w), o.gross ?? 1); w.fleck(X, Z, 5.2, .5); }
        w.fleck(misch(a[0], b[0], .2), misch(a[2], b[2], .2), 3.6, .34); w.fleck(misch(a[0], b[0], .8), misch(a[2], b[2], .8), 3.6, .34);
        // Tännchen vor der Hauswand
        if (o.tannen !== 0 && k % 2 === 0) { const p = seite > 0 ? b : a, g = seite > 0 ? a : b, t = .95 / hypot(b[0] - a[0], b[2] - a[2]), h = 1.7 + r() * .7, ax = misch(p[0], g[0], t) - sin(q.heading) * 3.4, az = misch(p[2], g[2], t) - cos(q.heading) * 3.4; seite *= -1; if (H.leer(ax, az, .5)) { const yy = H.boden(ax, az); w.farbe('#7a2a22', .8).dreh(ax, yy - .05, az, [[.17, 0], [.22, .34], [.2, .34], [.001, .3]], 8); w.tanne(ax, yy + .16, az, h, { fein: .25, r: h * .3, kugeln: 7, licht: 26, stern: .1 }); w.fleck(ax, az, 1.9, .5); H.koerper({ type: 'circle', x: ax, z: az, r: .28, y0: yy - .3, y1: yy + h * .8, kind: 'tree' }); } }
      } yield;
    }
  } };
}

export const ORTE = [
  strasse('schlossstrasse-o', 'Schlossstraße', -62, -195, { z: 6, schritt: 17, figuren: ['stern', 'rose', 'stern', 'glocke'] }),
  strasse('schlossstrasse-w', 'Schlossstraße', -195, -330, { z: -1, schritt: 17, figuren: ['stern', 'rose', 'stern', 'glocke'] }),
  strasse('coswiger-o', 'Coswiger Straße', 24, -150, { z: -50, schritt: 18, figuren: ['sterne', 'glocke', 'sterne', 'schwan'], anfang: 1 }),
  strasse('coswiger-w', 'Coswiger Straße', -150, -330, { z: -32, schritt: 18, figuren: ['sterne', 'glocke', 'sterne', 'schwan'], anfang: 1 }),
  strasse('collegien-w', 'Collegienstraße', 54, 240, { z: 58, schritt: 26, ab: 12.5, figuren: ['stern', 'schwan', 'stern', 'rose'], gross: 1.1 }),
  strasse('collegien-m', 'Collegienstraße', 240, 430, { z: 112, schritt: 26, ab: 12.5, figuren: ['stern', 'schwan', 'stern', 'rose'], gross: 1.1 }),
  strasse('collegien-o', 'Collegienstraße', 430, 612, { z: 168, schritt: 26, ab: 12.5, figuren: ['stern', 'schwan', 'stern', 'rose'], gross: 1.1 }),

  { id: 'turmstern', x: STERN.x, z: STERN.z, r: 6, nah: 1e5, weit: 5000, fern: 9000, *bau(w) {
    const { x, y, z, R } = STERN, a = -PI / 4, [ix, iz] = TURM(7.9 * cos(a), 7.9 * sin(a)); w.farbe('#2a2622', .6, .4).rohr([[ix, 63.75, iz], [x, 63.75, z]], .06, 6).rohr([[ix, 62.6, iz], [misch(ix, x, .62), 63.72, misch(iz, z, .62)]], .045, 5).rohr([[x, 63.8, z], [x, y + R * .5, z]], .03, 5);
    w.herrnhuter(x, y, z, R, { farben: [['#fff0c0', '#ffd57e'], ['#ffd894', '#ff8b3a']], glut: 3.1, gross: 6.5, k: .95 }); yield;
  } },

  { id: 'schlossplatz', x: -346, z: -15.5, r: 14, nah: 620, weit: 150, fern: 1500, schatten: true, weitlauf(w, H) { w.kegelbaum(-346, H.boden(-346, -15.5) + 1.6, -15.5, 8, 2.75); }, *bau(w, H) {
    const x = -346, z = -15.5, y = H.boden(x, z); yield* w.wachse(x, y, z, 9.6, { r: 2.8, fuss: 1.75, stern: .5, licht: 330, kugeln: 84 }); yield; H.koerper({ type: 'circle', x, z, r: .62, y0: y - 1, y1: y + 9, kind: 'tree' });
    // Päckchen. Sie sind leer, das weiß jedes Kind, und trotzdem schüttelt jedes Kind daran.
    const r = zufall(31), F = [['#b8232a', '#ead9a8'], ['#2c5b41', '#d9ae4a'], ['#e7dcc4', '#b8232a'], ['#27486e', '#e7dcc4'], ['#d9ae4a', '#8c1f24']]; for (let i = 0; i < 11; i++) { const a = i * 2.4, d = 1.15 + r() * .85, s = .3 + r() * .34, h = s * (.6 + r() * .7), X = x + cos(a) * d, Z = z + sin(a) * d, Y = H.boden(X, Z), [c, b] = F[i % 5]; w.an(X, Y, Z, a * 1.7, () => { w.farbe(c, .55).kasten(0, 0, 0, s, h, s * .8); w.farbe(b, .4, .1).kasten(0, -.005, 0, s * .14, h + .012, s * .8 + .012).kasten(0, -.005, 0, s + .012, h + .012, s * .11); w.schleife(0, h + s * .1, 0, s * .34, b); }); } yield;
    w.fleck(x, z, 8.5, 1.15); w.fleck(x, z, 3.6, .7, '#ff9448');
  } },

  { id: 'bahnhof', x: HBF(22, -8)[0], z: HBF(22, -8)[1], r: 40, nah: 560, weit: 150, fern: 1300, schatten: true, weitlauf(w, H) { const [x, z] = H.frei(...HBF(23, -13), 2.2); w.kegelbaum(x, H.boden(x, z) + .9, z, 7.3, 2.45); }, *bau(w, H) {
    const [x, z] = H.frei(...HBF(23, -13), 2.2), y = H.boden(x, z); yield* w.wachse(x, y, z, 8.2, { r: 2.5, fuss: 1, stern: .42, licht: 230, kugeln: 60, farben: ['#b01c22', '#d9dee2', '#c9252b', '#d9dee2', '#8f151c'] }); H.koerper({ type: 'circle', x, z, r: .55, y0: y - 1, y1: y + 8, kind: 'tree' }); w.fleck(x, z, 7.6, 1.1); yield;
    // Eiszapfenlicht an der Dachkante zur Stadt
    const r = w.r, N = [1, .55, .8, .35, .9, .6]; for (let s = -2.4, k = 0; s < 44.6; s += .36, k++) { const [X, Z] = HBF(s, -3.97), l = N[k % 6] * 1.15; for (let h = .12; h < l; h += .23) w.licht(X, 12.98 - h, Z, h > l - .24 ? '#dfeaff' : WEISS, .24, r(), .5); if (k % 40 === 0) yield; }
    { const [X, Z] = HBF(35.3, -4.7); w.farbe('#33363a', .5, .5).rohr([[X, 13.3, Z], [X, 12.4, Z]], .015, 4); w.herrnhuter(X, 11.75, Z, .85, { farben: [['#fff0c8', '#ffcf7c'], ['#ff6a4a', '#d82a20']] }); w.fleck(...HBF(35.3, -5.5), 5, .9); }
  } },

  { id: 'schule', x: 949.8, z: -1112, r: 50, nah: 560, weit: 190, fern: 1500, schatten: true, weitlauf(w, H) { const [x, z] = H.frei(...SCHULE(-8.5, 43), 2), [X, Z] = SCHULE(.99, 28.49); w.kegelbaum(x, H.boden(x, z) + .6, z, 5.8, 1.95); w.farbe('#b3202a', .95).dreh(X, 0, Z, [[2.72, 33.45], [2.3, 34.7], [1.25, 36.1], [.5, 37.2]], 10).farbe('#f3f1ec', .98).dreh(X, 0, Z, [[2.7, 33.15], [3.1, 33.45], [2.7, 33.8]], 10); }, *bau(w, H) {
    // Baummieter in den Fenstern: Kugeln so groß wie Köpfe an den wirklichen Zweigspitzen, dazu Lichter. Die Gestalt der Bäume rechnet baum-form.js, hier wird nur gefragt
    const BUNT = ['#c4202a', '#e0a92e', '#2f6fb8', '#2f8f63', '#c4202a', '#b24a9a'], r = zufall(77); for (const B of BAUM) {
      const G = geripp(B), K = krone(B), haupt = !!B.haupt, spitzen = G.blatt.map((q) => q.p).filter((p) => p[1] > B.y + B.h * .8 && (p[2] - B.z) * B.n > .35), nimm = [spitzen[0]]; // gleichmäßig verteilt: immer die Spitze, die von allen bisherigen am weitesten weg ist
      for (const m = haupt ? 13 : K.r > 1.2 ? 9 : 7; nimm.length < m;) { let w1 = -1, best = null; for (const p of spitzen) { let d = 9; for (const q of nimm) d = min(d, hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); if (d > w1) { w1 = d; best = p; } } nimm.push(best); }
      nimm.forEach(([lx, y, lz], i) => { const [x, z] = SCHULE(lx, lz), g = .15 + r() * .06; w.farbe('#c9a24a', .3, .7).kugel(x, y - .05, z, .035, 0); w.farbe(BUNT[i % 6], .12, .6).kugel(x, y - .07 - g, z, g, 2); }); yield;
      const zahl = haupt ? 14 : 18; for (let i = 0; i < zahl; i++) { const [lx, y, lz] = spitzen[(i * 7919 + 3) % spitzen.length], [x, z] = SCHULE(lx, lz); w.farbe(WARM, .3, 0, 3, r()).birne(x, y + .03, z, .03).licht(x, y + .03, z, [WARM, GOLD][i % 2], .3, r(), .7); }
      if (haupt) { // die große Linde am gelben Bogen trägt eine richtige Lichterkette: aus dem Fenster am Stamm hoch, dann in Schlingen um die Krone
        const P = []; for (let i = 0; i <= 12; i++) { const t = .22 + i / 12 * .26, [x, y, z] = stammpunkt(B, t), a = i * 1.5; P.push([x + cos(a) * .11, y, z + sin(a) * .11]); }
        for (let i = 0; i <= 64; i++) { const v = -.82 + i / 64 * 1.74, a = i * .47, q = Math.sqrt(1 - v * v); P.push([K.x + cos(a) * q * K.r * .93, K.y + v * K.h * .95 + sin(i * 1.9) * .04, max(B.z + .2, K.z + sin(a) * q * K.q * .93)]); }
        const W = P.map(([x, y, z]) => { const [X, Z] = SCHULE(x, z); return [X, y, Z]; }); w.farbe('#1f3a26', .8).rohr(W, .011, 3); W.forEach((p, i) => { if (i % 2) return; const c = [WARM, GOLD, WARM, '#ff7a5a', '#8fd0ff'][(i >> 1) % 5]; w.farbe(c, .3, 0, 3.4, r()).birne(p[0], p[1] - .03, p[2], .034).licht(p[0], p[1] - .03, p[2], c, .42, r(), .9); }); } yield; }
    // Bäume auf den Dachterrassen: Lichter in die Kronen
    for (const [lx, ly, lz, h] of [[-8, 28.05, 25, 2.6], [15.5, 28.05, 25.2, 2.2], [28.6, 24.85, 29.9, 2.4], [25.2, 24.85, 30.1, 1.8], [-16.6, 24.95, 30.2, 2.2], [-12.4, 24.95, 30.4, 1.9]]) { const [X, Z] = SCHULE(lx, lz); for (let i = 0; i < 16; i++) { const a = i * 2.4, v = r(); w.licht(X + cos(a) * h * .34 * (1 - v * .5), ly + h * (.45 + v * .6), Z + sin(a) * h * .34 * (1 - v * .5), [WARM, GOLD][i % 2], .34, r(), .8); } } yield;
    // Die blaue Zwiebel friert auch
    { const [X, Z] = SCHULE(.99, 28.49), P = [[2.72, 33.45], [2.6, 34], [2.3, 34.7], [1.82, 35.4], [1.25, 36.1], [.7, 36.7]]; w.farbe('#b3202a', .95).dreh(X, 0, Z, P.map(([a, b]) => [a, b]), 20); const S = [[X, 36.55, Z], [X + .25, 37.3, Z + .1], [X + .85, 37.75, Z + .3], [X + 1.5, 37.55, Z + .55], [X + 1.85, 36.95, Z + .7]]; w.rohr(S, (i) => [.78, .56, .4, .27, .16][i], 12); w.farbe('#f3f1ec', .98).rohr(Array.from({ length: 22 }, (_, i) => { const a = i / 22 * TAU; return [X + cos(a) * 2.76, 33.5 + sin(a * 5) * .03, Z + sin(a) * 2.76]; }), (i, k) => .34 * ((i + k) % 2 ? 1.12 : .92), 7, true); w.kugel(X + 1.95, 36.6, Z + .74, .44, 2); } yield;
    const [tx, tz] = H.frei(...SCHULE(-8.5, 43), 2), y = H.boden(tx, tz); yield* w.wachse(tx, y, tz, 6.4, { r: 2, stern: .34, licht: 150, kugeln: 52, farben: BUNT, ketten: [WARM, GOLD, WARM, '#ff7a5a', '#8fd0ff'] }); H.koerper({ type: 'circle', x: tx, z: tz, r: .45, y0: y - 1, y1: y + 6, kind: 'tree' }); w.fleck(tx, tz, 6, 1);
  } },

  { id: 'cranachhof', x: -88, z: 58, r: 32, nah: 380, weit: 46, fern: 60, schatten: true, *bau(w, H) {
    const { ctx } = H, G = (x, z) => H.boden(x, z);
    // Lichterdach quer über den Hof, darunter Papiersterne
    const farben = [[['#fff2d0', '#ffd890']], [['#ffe2a8', '#ff6a3c'], ['#fff0cc', '#ffcf84']], [['#fff6e4', '#fff0d2']], [['#ffd8a0', '#e8402c'], ['#ffeec8', '#ffd48c']]]; let n = 0;
    for (const [x, z, h] of [[-80.6, 41, 5.6], [-82.6, 48.5, 5.4], [-84.6, 56, 5.2], [-87.2, 63.5, 5], [-90.6, 70.5, 4.8]]) { const y = G(x, z), A = H.spanne(x, z, HOF, y, [h, h - 1, h - 2]); if (!A) continue; const P = w.girlande(A[0], A[1], .7, { gruen: 0, d: .36 }), L = P.length - 1; for (const t of [.27, .52, .76]) { const p = P[Math.round(L * t)], l = .35 + (n * .37) % .5, R = .24 + (n * .53 % 1) * .12; w.farbe('#2a2622', .7).rohr([[p[0], p[1], p[2]], [p[0], p[1] - l, p[2]]], .006, 3); w.herrnhuter(p[0], p[1] - l - R * .8, p[2], R, { farben: farben[n % 4], glut: 1.25, gross: 4.4, k: .6, ry: n }); n++; } w.fleck(x, z, 6, .75); yield; }
    // Großer Adventskranz auf Stammscheiben
    { const x = -92.4, z = 68.4, y = G(x, z), an = advent(); w.farbe('#7a5a3c', .95); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; w.dreh(x + cos(a) * 1.05, y - .1, z + sin(a) * 1.05, [[.22, 0], [.21, .42], [.001, .42]], 9); } w.an(x, y + .5, z, 0, () => w.an(0, 0, 0, 0, () => w.kranz(0, 0, 0, 1.15, { dick: .24, n: 40, seg: 8, beeren: 16, licht: true, schleife: 0 }), 1, -PI / 2)); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .5, X = x + cos(a) * 1.15, Z = z + sin(a) * 1.15; w.kerze(X, y + .62, Z, .13, .72 - (i < an ? (an - i) * .09 : 0), i < an); w.schleife(X + cos(a) * .3, y + .62, Z + sin(a) * .3, .2); } w.fleck(x, z, 4.4, 1.3, '#ff9a48'); H.koerper({ type: 'circle', x, z, r: 1.45, y0: y - .5, y1: y + .75, kind: 'solid' });
      const Z = ['Noch brennt keine. Vorfreude ist auch eine Kerze.', 'Eine brennt. Der Rest wird noch bewacht.', 'Zwei brennen. Der Hausmeister zählt mit.', 'Drei brennen. Es riecht nach Wachs und ein bisschen nach Druckerschwärze.', 'Alle vier brennen. Jemand passt auf. Du jetzt auch, kurz.']; H.tun({ x, z, r: 2.6, label: { de: 'Den Adventskranz ansehen' }, action: () => ctx.ui.toast({ de: Z[an] }, { ms: 4800 }) }); } yield;
    // Schwibbogen mit den beiden Kirchen: der Hofabschluss
    { const x = -93.2, z = 77, y = G(x, z); w.an(x, y, z, HOF, () => { w.farbe('#8a6440', .9).kasten(0, 0, 0, 4.7, .34, .34); w.farbe('#a77a4c', .85); w.rohr(bogen(0, .3, 2.15, 0, PI, 22), .085, 6); w.rohr(bogen(0, .3, 1.55, 0, PI, 18), .06, 6); for (let i = 0; i < 7; i++) { const a = PI * (.06 + .88 * i / 6), X = cos(a) * 2.15, Y = .3 + sin(a) * 2.15; w.kerze(X, Y + .04, 0, .06, .3, true, '#f0e6d0'); }
        const S = (P, c) => { w.farbe(c, .9); const q = P.length; for (const s of [1, -1]) for (let i = 1; i < q - 1; i++) s > 0 ? w.tri([...P[0], .03], [...P[i], .03], [...P[i + 1], .03]) : w.tri([...P[0], -.03], [...P[i + 1], -.03], [...P[i], -.03]); }; // Scherenschnitt: links Schlosskirche, rechts Stadtkirche mit zwei Türmen
        S([[-1.02, .34], [-.62, .34], [-.62, .98], [-.56, 1.0], [-.82, 1.62], [-1.08, 1.0], [-1.02, .98]], '#5b3f28'); S([[-.62, .34], [-.06, .34], [-.06, .66], [-.2, .86], [-.62, .86]], '#6b4a30'); for (const X of [.34, .72]) { S([[X - .13, .34], [X + .13, .34], [X + .13, 1.05], [X, 1.28], [X - .13, 1.05]], '#5b3f28'); } S([[.46, .34], [1.14, .34], [1.14, .6], [.98, .8], [.46, .8]], '#6b4a30'); w.farbe('#5b3f28', .9).kasten(.53, .92, 0, .2, .04, .06);
        w.farbe('#ffe0a0', .6, 0, 1.4); for (const [X, Y] of [[-.82, .72], [-.42, .56], [-.24, .56], [.34, .8], [.72, .8], [.88, .52], [1.02, .52]]) w.kasten(X, Y, 0, .07, .13, .075); }); w.fleck(x, z - 1, 4.2, 1); H.koerper({ type: 'box', x, z, w: 4.7, d: .4, rot: HOF, y0: y - .5, y1: y + 2.4, kind: 'wall' }); } yield;
    // „Markt der schönen Dinge“: fünf Stände mit Dach, drei vor dem Fachwerkflügel, einer an der Ecke zum Cranach-Denkmal, einer vor der Malschule. Vorn ist +z
    const STAND = [[0, -86.1, 43.7, HOF + PI / 2, '#8c2f2a'], [1, -88.5, 51.3, HOF + PI / 2, '#2f5a4a'], [2, -91.5, 60.8, HOF + PI / 2, '#8c2f2a'], [3, -80.8, 68.8, HOF - PI / 2, '#2f5a4a'], [4, -97.3, 66.6, -.349, '#8c2f2a']], leute = [], vor = (X, Z, ry, u, v) => [X + u * cos(ry) + v * sin(ry), Z - u * sin(ry) + v * cos(ry)];
    const WARE = [['Christbaumkugeln ansehen', 'Mundgeblasen. Der Verkäufer hält beim Zuschauen die Luft an. Du auch.'], ['Drucke ansehen', '„Cranach, ganz frisch“, steht auf dem Schild. Die Farbe ist wirklich noch nass.'], ['Räuchermännchen ansehen', 'Zwölf Räuchermännchen, alle mit demselben Gesicht. Der Drechsler sagt: Zufall. Er hat auch das Gesicht.'], ['An den Kerzen riechen', 'Bienenwachs. Riecht nach Honig, Kirche und Stromausfall.'], ['Quittensaft probieren', 'Ein Probierschluck, heiß. Du merkst ihn bis in die Socken.']];
    for (const [k, x, z, ry, c] of STAND) { const [X, Z] = H.frei(x, z, 1.1), y = G(X, Z); w.an(X, y, Z, ry, () => {
      w.dach = true; w.farbe('#6f4e33', .9); for (const [a, b] of [[-1.15, -.6], [1.15, -.6], [-1.15, .6], [1.15, .6]]) w.kasten(a, -.1, b, .08, b < 0 ? 2.45 : 2.2, .08); w.farbe('#9a7048', .85).kasten(0, .78, .1, 2.4, .06, 1).kasten(0, .1, .58, 2.4, .68, .04); w.farbe('#b98a58', .85); for (const a of [-.98, .98]) w.kasten(a, 1.42, -.45, .3, .04, .3); w.dach = false;
      w.farbe(c, .9).quad([-1.4, 2.15, .95], [1.4, 2.15, .95], [1.4, 2.62, -.8], [-1.4, 2.62, -.8]).hell(.6).quad([-1.4, 2.6, -.8], [1.4, 2.6, -.8], [1.4, 2.13, .95], [-1.4, 2.13, .95]); for (let i = 0; i < 9; i++) { const q = -1.4 + i * .311; w.farbe(i % 2 ? '#e9dfc8' : c, .9).quad([q, 1.95, .96], [q + .311, 1.95, .96], [q + .311, 2.16, .95], [q, 2.16, .95]).quad([q, 2.16, .94], [q + .311, 2.16, .94], [q + .311, 1.95, .95], [q, 1.95, .95]); }
      w.dach = true; const r = zufall(50 + k); if (k < 3) for (let i = 0; i < 15; i++) { const a = -1.05 + (i % 8) * .3, b = i < 8 ? .38 : .05, f = ['#b8232a', '#d9ae4a', '#e8e0cd', '#3a6b52', '#3b5d86'][r() * 5 | 0]; k === 0 ? w.farbe(f, .4, .1).kugel(a, .9, b, .075 + r() * .03) : k === 1 ? w.farbe(['#e8e0cd', '#dccfb0'][i % 2], .9).kasten(a, .84, b, .2, .02 + r() * .1, .26) : w.farbe(['#8a5a34', '#b98a58', '#d8c09a'][i % 3], .8).dreh(a, .84, b, [[.07, 0], [.085, .1], [.05, .2], [.03, .26], [.001, .27]], 8); }
      if (k === 3) for (let i = 0; i < 15; i++) w.kerze(-1.02 + (i % 8) * .29, .81, i < 8 ? .4 : .08, .04 + r() * .025, .1 + r() * .2, i % 4 === 1, ['#d9a441', '#e6c06a', '#c98f35'][i % 3]); // Bienenwachs, jede vierte brennt
      if (k === 4) { w.farbe('#a8603a', .35, .7).dreh(-.5, .81, .12, [[.2, 0], [.24, .06], [.24, .34], [.21, .36]], 14); w.farbe('#e0a23c', .3, 0, .25).dreh(-.5, 1.12, .12, [[.21, 0], [.001, .01]], 12); for (let i = 0; i < 9; i++) w.farbe(['#8c2f2a', '#2f5a4a', '#e9dfc8'][i % 3], .5).dreh(.05 + (i % 5) * .22, .81, i < 5 ? .42 : .16, [[.036, 0], [.042, .1], [.034, .1], [.03, .02]], 8); for (let i = 0; i < 6; i++) w.farbe('#d8a93a', .6).kugel(-1 + (i % 3) * .11, .86 + (i > 2 ? .09 : 0), .42 + (i % 2) * .05, .06); } // Kessel, Becher, Quitten
      w.girlande([-1.22, .78, .64], [1.22, .78, .64], .16, { d: .3, r: .06 }); for (const a of [-1.22, 1.22]) w.schleife(a, .8, .68, .16);
      for (const a of [-.7, 0, .7]) w.farbe(GOLD, .3, 0, 3, .3).kugel(a, 2.0, .3, .05).licht(a, 2, .3, WARM, 1, -1, .6); if (k % 3 === 1) w.herrnhuter(.95, 1.95, .8, .2, { glut: 1.8, gross: 4 }); w.dach = false; }); w.fleck(...vor(X, Z, ry, 0, .8), 3.6, 1.35); H.koerper({ type: 'box', x: X, z: Z, w: 2.4, d: 1.3, rot: ry, y0: y - .5, y1: y + 2.3, kind: 'stand' });
      H.tun({ x: vor(X, Z, ry, 0, 1)[0], z: vor(X, Z, ry, 0, 1)[1], r: 2.1, label: { de: WARE[k][0] }, enabled: () => !!H.system.orte.get('cranachhof')?.leben?.an, action: () => ctx.ui.toast({ de: WARE[k][1] }, { ms: 4800 }) });
      { const auf = (u, v, zu, anim, o = {}) => { const [a, b] = vor(X, Z, ry, u, v); leute.push({ x: a, z: b, zu: vor(X, Z, ry, ...zu), anim, ...o }); }; auf(k % 2 ? .3 : -.25, -.7, [0, 2], ['talk', 'idle', 'arms', 'wave', 'talk'][k], { fest: true }); auf(-.45, 1.55, [-.2, 0], ['point', 'idle', 'talk', 'idle', 'drink'][k]); auf(.4, 1.62, [.1, 0], ['idle', 'talk', 'laugh', 'point', 'talk'][k]); if (k === 0 || k === 3) auf(1.0, 1.5, [.4, 0], 'cheer', { kind: true }); } yield; }
    // Feuerkorb am Fachwerk, zwei Stehtische: hier bleibt man stehen
    { const [x, z] = H.frei(-89.6, 56.1, .6), y = G(x, z); w.farbe('#23211f', .7, .3).dreh(x, y, z, [[.3, .42], [.4, .84], [.38, .84], [.28, .44], [.001, .44]], 9); for (let i = 0; i < 3; i++) w.kasten(x + sin(i * 2.09) * .28, y, z + cos(i * 2.09) * .28, .04, .46, .04); for (let i = 0; i < 6; i++) { const a = i * 1.05; w.farbe(i % 2 ? '#3a2418' : '#6b4a33', .9, 0, .1).rohr([[x + sin(a) * .26, y + .5, z + cos(a) * .26], [x - sin(a) * .05, y + 1.02, z - cos(a) * .05]], .05, 5); } w.farbe('#ff6a1e', .8, 0, 1.6).dreh(x, y + .7, z, [[.34, 0], [.2, .1], [.001, .14]], 9); for (let i = 0; i < 5; i++) { const a = i * 1.26, q = .13; w.farbe(i % 2 ? '#ffb347' : '#ff7a24', .8, 0, 2.6, .2 + i * .15).dreh(x + sin(a) * q, y + .74, z + cos(a) * q, [[.07, 0], [.085, .1], [.03, .3], [.001, .42 + (i % 3) * .08]], 6).licht(x + sin(a) * q, y + 1, z + cos(a) * q, '#ff8a3a', 1.5, .2 + i * .15, .5); } w.fleck(x, z, 4.2, 1.7, '#ff9a48'); H.koerper({ type: 'circle', x, z, r: .45, y0: y - .5, y1: y + .9, kind: 'solid' }); for (let i = 0; i < 4; i++) { const a = .2 + i * .85; leute.push({ x: x + sin(a) * 1.15, z: z + cos(a) * 1.15, zu: [x, z], anim: ['arms', 'talk', 'idle', 'laugh'][i], kind: i === 2 }); } yield; }
    for (const [i, x, z] of [[0, -86.5, 65.5], [1, -95.2, 70.6]]) { const [X, Z] = H.frei(x, z, .5), y = G(X, Z); w.farbe('#3c3a38', .6, .4).dreh(X, y, Z, [[.24, 0], [.03, .05], [.03, 1.04]], 9); w.farbe('#8a2a28', .9).dreh(X, y + 1.04, Z, [[.36, -.1], [.36, .03], [.001, .035]], 14); w.farbe('#fff0d0', .5, 0, .5).dreh(X, y + 1.08, Z, [[.06, 0], [.06, .12], [.05, .12]], 8); w.licht(X, y + 1.16, Z, '#ffc070', 1.6, .5, .7); for (let k = 0; k < 3; k++) { const a = k * 2.1 + i; w.farbe('#e9dfc8', .5).dreh(X + sin(a) * .22, y + 1.075, Z + cos(a) * .22, [[.034, 0], [.04, .09], [.03, .09]], 7); leute.push({ x: X + sin(a) * .8, z: Z + cos(a) * .8, zu: [X, Z], anim: ['talk', 'drink', 'laugh'][(k + i) % 3] }); } w.fleck(X, Z, 3, 1); H.koerper({ type: 'circle', x: X, z: Z, r: .38, y0: y - .5, y1: y + 1.1, kind: 'solid' }); yield; }
    for (const [x, z, zx, zz, anim, kind] of [[-90.2, 66.8, -92.4, 68.4, 'point', true], [-90.4, 69.6, -92.4, 68.4, 'idle'], [-87.6, 72, -85.4, 73.4, 'photo'], [-92.2, 73.6, -93.2, 77, 'photo'], [-93.3, 73.4, -93.2, 77, 'idle']]) leute.push({ x, z, zu: [zx, zz], anim, kind }); // Kranz, Baum, Schwibbogen
    { const [x, z] = H.frei(-85.4, 73.4, 1.3), y = G(x, z); yield* w.wachse(x, y, z, 4.6, { r: 1.45, stern: .26, licht: 90, kugeln: 34, farben: ['#e9dcc0', '#d8c39a', '#b8232a', '#e9dcc0'] }); H.koerper({ type: 'circle', x, z, r: .4, y0: y - 1, y1: y + 4, kind: 'tree' }); w.fleck(x, z, 4.4, .9); } yield;
    const volk = new Hofleute(H, { mitte: [-88, 58], weit: 62, gaeste: leute, bummler: 8, runde: [[-82.4, 40.5], [-83.7, 47], [-85, 53], [-87.7, 58], [-88, 62], [-88.7, 67], [-88.7, 72], [-88, 76.4], [-84.8, 77], [-82.9, 74.4], [-83.7, 69], [-83.9, 62.5], [-83, 57], [-82, 51], [-80.8, 46], [-80.4, 40.8]] }); H.lebt(volk); yield* volk.baue();
  } },

  { id: 'lutherhof', x: 612, z: 237, r: 34, nah: 380, weit: 62, fern: 90, *bau(w, H) {
    // Sternenhimmel aus Herrnhuter Sternen an Drahtseilen zwischen Augusteum und Lutherhaus
    const F = [[['#fff6e2', '#ffe9b8']], [['#fff2d2', '#ffd27a'], ['#ffe8b4', '#ffb84e']], [['#fff0cc', '#ffcf84'], ['#ff9a6a', '#d8301f']], [['#fff6e2', '#fff0d0'], ['#ffe2a0', '#ffc25c']]]; let n = 0;
    for (let x = 599; x <= 631; x += 6.4) { const y = H.boden(x, 238), A = H.spanne(x, 238, PI / 2, y, [8.6, 7.4, 6], 26); if (!A) { yield; continue; } const [a, b] = A, L = hypot(b[0] - a[0], b[2] - a[2]), m = 26, P = Array.from({ length: m + 1 }, (_, i) => { const t = i / m; return [misch(a[0], b[0], t), misch(a[1], b[1], t) - 5.2 * t * (1 - t), misch(a[2], b[2], t)]; }); w.farbe('#25282b', .6, .4).rohr(P, .011, 3);
      for (let s = 3; s < L - 2; s += 4.1) { const t = s / L, i = t * m | 0, f = t * m - i, p = P[i], q = P[i + 1], px = misch(p[0], q[0], f), py = misch(p[1], q[1], f), pz = misch(p[2], q[2], f), l = .3 + (n * .618 % 1) * 1.5, R = .26 + (n * .37 % 1) * .2; w.farbe('#25282b', .6).rohr([[px, py, pz], [px, py - l, pz]], .006, 3); w.herrnhuter(px, py - l - R * .8, pz, R, { farben: F[n % 4], glut: 1.4, gross: 4.6, k: .62, ry: n * 1.3 }); n++; } w.fleck(x, 230, 6.5, .4); w.fleck(x, 244, 6.5, .4); yield; }
    // Hofcafé im Winterschlaf: die Schirme zugebunden, auf jedem Tisch steht nur noch der Schnee
    for (const [x, z] of [[596, 219.6], [601, 220.6], [597, 223.6], [593.2, 232.8]]) { const y = H.boden(x, z); w.farbe('#e6dcc6', .95).dreh(x, y, z, [[.04, 1.02], [.2, .96], [.23, 1.0], [.17, 1.3], [.1, 1.58], [.13, 1.78], [.115, 2.4], [.07, 2.8], [.035, 2.95]], 8); w.farbe('#8c2f2a', .8).dreh(x, y, z, [[.115, 1.53], [.125, 1.58], [.115, 1.63]], 8); }
    H.tun({ x: 611, z: 239, r: 5, label: { de: 'In die Sterne gucken' }, action: () => H.ctx.ui.toast({ de: `${n} Herrnhuter Sterne über Luthers Hof. Gezählt hast du sie jetzt nicht, aber du nickst.` }, { ms: 5000 }) });
  } },
];
export { bogen };

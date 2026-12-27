// Wände der Säle, Ämter, Bibliothek, Türme und WCs: matter Sockel mit gerader Kante oder weiße Fliesen, dazu Lichtschalter, Steckdosen, Rauchmelder. Kein Raummodul (keine typen).
//   wandkleid(b, R, { h, c, c2, k, sockel, kanal, haus })   Sockel rundum bis h; k: 'fliese' = gefliest statt gestrichen; sockel: false = Wand bleibt weiß, nur Kleinteile; kanal: ['z1', …] = Kabelkanal mit Dosen an diesen Seiten; haus: bei Räumen mit schrägen Ecken (R.umriss) nötig
//   pfeiler(b, R, x, z, { b, t, h, sockel })          eckiger, verputzter Pfeiler bis zum Unterzug, fest
import { ton } from './moebel-form.js';

const WEISS = '#e6e4dc', drin = (L, t) => L.find(([a, c]) => t > a && t < c);
/** vier Wände mit ihren Löchern: t läuft von links nach rechts, von innen gesehen; at(t, y, ab) = Punkt ab vor der Wand */
const waende = (R, haus) => R.umriss && haus ? R.umriss.map((p, i) => { const q = R.umriss[(i + 1) % R.umriss.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L], { r, H } = haus.loecher(p, q, n, R.y, R.y + R.h); return { s: 'u' + i, L, at: (t, y, ab) => [p[0] + r[0] * t + n[0] * ab, R.y + y, p[1] + r[1] * t + n[1] * ab], fen: H.filter((h) => h.art === 'fenster').map((h) => [h.k[0] - .1, h.k[2] + .1, h.k[1] - R.y, h.k[3] - R.y]), tuer: H.filter((h) => h.art !== 'fenster').map((h) => [h.k[0] - .1, h.k[2] + .1]) }; }) : [['z0', [R.x0, R.z0], [1, 0], R.x1 - R.x0], ['x1', [R.x1, R.z0], [0, 1], R.z1 - R.z0], ['z1', [R.x1, R.z1], [-1, 0], R.x1 - R.x0], ['x0', [R.x0, R.z1], [0, -1], R.z1 - R.z0]].map(([s, p, r, L]) => {
  const n = [-r[1], r[0]], u = r[0] ? 0 : 1, T = (v) => (v - p[u]) * r[u], paar = (a, c) => a < c ? [a, c] : [c, a];
  return { s, L, at: (t, y, ab) => [p[0] + r[0] * t + n[0] * ab, R.y + y, p[1] + r[1] * t + n[1] * ab], fen: (R.fenster ?? []).filter((f) => f.seite === s).map((f) => { const [a, c] = paar(T(f.a0), T(f.a1)); return [a - .1, c + .1, f.y0 - R.y, f.y1 - R.y]; }), tuer: (R.tueren ?? []).filter((t) => Math.abs((u ? t.x : t.z) - p[1 - u]) < .4).map((t) => { const m = T(u ? t.z : t.x); return [m - t.b / 2 - .1, m + t.b / 2 + .1]; }) };
});
/** Teilstrecken einer Wand, höchstens weit lang, getrennt an Fenstern und Türen */
function strecken(w, weit, fen = w.fen) { const K = [0, w.L, ...[...fen, ...w.tuer].flatMap(([a, c]) => [a, c]).filter((t) => t > .01 && t < w.L - .01)].sort((a, c) => a - c), aus = []; for (let i = 1; i < K.length; i++) { const l = K[i] - K[i - 1], m = Math.max(1, Math.round(l / weit)); if (l > .004) for (let j = 0; j < m; j++) aus.push([K[i - 1] + l * j / m, K[i - 1] + l * (j + 1) / m]); } return aus; }
const feld = (b, w, k, a, e, y0, y1, ab, c) => b.quad(k, w.at(a, y0, ab), w.at(e, y0, ab), w.at(e, y1, ab), w.at(a, y1, ab), c);
/** flacher Kasten auf der Wand: Vorderseite, oben, unten, Enden */
function dose(b, w, t, y, br, h, tief, c, ab = .007) { const a = t - br / 2, e = t + br / 2, d = ab + tief, q = (A, B, C, D, f) => b.quad('lack', w.at(...A), w.at(...B), w.at(...C), w.at(...D), f); feld(b, w, 'lack', a, e, y, y + h, d, c); q([a, y + h, d], [e, y + h, d], [e, y + h, ab], [a, y + h, ab], ton(c, 1.05)); q([a, y, ab], [e, y, ab], [e, y, d], [a, y, d], ton(c, .55)); q([a, y, ab], [a, y, d], [a, y + h, d], [a, y + h, ab], ton(c, .8)); q([e, y, d], [e, y, ab], [e, y + h, ab], [e, y + h, d], ton(c, .8)); }
function steckdose(b, w, t, y, ab = .007) { dose(b, w, t, y, .15, .08, .011, WEISS, ab); for (const s of [-1, 1]) { const X = t + s * .036; feld(b, w, 'lack', X - .021, X + .021, y + .019, y + .061, ab + .0125, '#c1beb4'); feld(b, w, 'lack', X - .012, X + .012, y + .037, y + .042, ab + .0135, '#3a3b3c'); } }

export function wandkleid(b, R, { h = 1.3, c = R.E.sockel, c2 = R.E.streifen, k = 'wand', sockel = true, kanal, haus } = {}) {
  const alt = b.sock; for (const w of waende(R, haus)) {
    if (sockel) { b.sock = { z: -1, y: R.y }; for (const [a, e] of strecken(w, 1.5)) { const m = (a + e) / 2, f = drin(w.fen, m), g = f ? Math.min(h, f[2] - .06) : h; if (drin(w.tuer, m) || g < .3) continue; feld(b, w, k, a, e, 0, .45, .006, c); feld(b, w, k, a, e, .45, g, .006, c); if (g === h) feld(b, w, k, a, e, h, h + (k === 'fliese' ? .025 : .04), .0075, c2); } b.sock = alt; }
    const frei = (t, l) => t - l > .1 && t + l < w.L - .1 && !w.tuer.some(([a, e]) => t + l > a && t - l < e), hoch = w.fen.filter((f) => f[2] < .98);
    for (const [a, e] of w.tuer) { const t = frei(e + .14, .05) ? e + .14 : a - .14; if (!frei(t, .05)) continue; dose(b, w, t, 1.06, .082, .15, .009, WEISS); for (const y of [1.07, 1.143]) feld(b, w, 'lack', t - .031, t + .031, y, y + .058, .0175, '#f3f1ea'); }
    if (kanal?.includes(w.s)) for (const [a, e] of strecken(w, 9, hoch)) { const m = (a + e) / 2; if (drin(w.tuer, m) || drin(hoch, m)) continue; dose(b, w, m, .84, e - a - .02, .11, .05, '#d9d7cf'); for (let t = a + .5; t < e - .2; t += 1.3) steckdose(b, w, t, .855, .058); }
    else { const n = Math.max(1, Math.round(w.L / 4)); for (let i = 0; i < n; i++) { const t = w.L * (i + .5) / n + .23, y = k === 'fliese' && sockel ? 1.12 : .28; if (frei(t, .12) && !w.fen.some((f) => t + .1 > f[0] && t - .1 < f[1] && y + .1 > f[2])) steckdose(b, w, t, y); } }
  }
  const x = R.x0 + (R.x1 - R.x0) * .32, z = R.z0 + (R.z1 - R.z0) * .4, y = R.y + R.h; b.dreh('lack', x, z, [[.03, y - .05], [.05, y - .04], [.055, y - .012], [.055, y]], 10, '#efeee8');
}
/** eckiger Pfeiler, verputzt wie die Wand, unten gestrichen wie der Sockel ringsum */
export function pfeiler(b, R, x, z, { b: w = .34, t = w, h = R.h - .17, sockel = R.E.sockel, hoch = 1.3 } = {}) {
  const alt = b.sock; b.sock = { z: -1, y: R.y }; b.box('wand', x, R.y, z, w, h, t, '#efebe0', { offen: true }); if (sockel) { b.box('wand', x, R.y, z, w + .012, hoch, t + .012, sockel, { offen: true }); b.box('wand', x, R.y + hoch, z, w + .015, .04, t + .015, R.E.streifen); } b.sock = alt; b.kasten(x, z, w, t, R.y - .05, R.y + h, { walkable: false });
}

// Weihnachtsmarkt: wo die Leute stehen und wo sie bummeln. Reine Zahlen, ohne three.js (läuft auch in Node: .shots/weihnacht/v-gaeste.mjs prüft Abstände und Verteilung).
//   gaeste() -> [{ x, z, h, anim, kind }] nach Wichtigkeit gemischt, die ersten n nehmen
//   wege()   -> [{ P: [x, z, …] Punkte alle 0,5 m, n, l }] geschlossene Runden über den Platz, an allem Festen vorbeigeschoben
import { BAUM, BUEHNE, HUETTEN, KAETHE, KARUSSELL, KOERBE, KRIPPE, LUTHER, MASTEN, MELANCHTHON, PYRAMIDE, RAD, TANNEN, TISCHE, TOR } from './weihnachtsmarkt-plan.js';
const PI = Math.PI, { sin, cos, hypot, abs } = Math, lokal = (o, x, z) => { const c = cos(o.rot ?? 0), s = sin(o.rot ?? 0); return [o.x + x * c + z * s, o.z - x * s + z * c]; }, innen = (o, x, z) => { const c = cos(o.rot ?? 0), s = sin(o.rot ?? 0), a = x - o.x, b = z - o.z; return [a * c - b * s, a * s + b * c]; };
export const hash = (a, b = 0) => { const s = sin(a * 91.7 + b * 47.3 + 3.1) * 43758.5; return s - Math.floor(s); };
export const ESSEN = new Set(['mandeln', 'kreppel', 'wurst', 'puffer', 'suppe', 'crepes', 'fisch', 'stollen', 'langos', 'flammkuchen', 'pilze', 'handbrot', 'schmalz']); const WARM = new Set(['gluehwein', 'kakao', 'feuerzange']);
/** hier fährt und startet man: niemand stellt sich dauerhaft hin [x, z, r] */
const FREI = [[-2, 14, 2.6], [-2, 10, 2], [-2, 6, 1.6], [18.3, 14, 2], [-41, 5, 1.6], [20, 9.5, 2], [21, 4.4, 1.8]], GASSE = [-47, 5, -38, 4, -27.1, 5.5, -20, 6.1, -9.5, 7.4, 0, 7.7, 7.4, 10.2, 14.6, 11.7, 22.6, 13.9, 26.5, 10.4];
const imWeg = (x, z) => { for (const [a, b, r] of FREI) if (hypot(a - x, b - z) < r) return true; for (let i = 0; i + 3 < GASSE.length; i += 2) { const ax = GASSE[i], az = GASSE[i + 1], ex = GASSE[i + 2] - ax, ez = GASSE[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); if (hypot(x - ax - ex * t, z - az - ez * t) < 1.25) return true; } return false; };
/** Kästen [o, halbe Breite, halbe Tiefe, Mitte z] und Kreise [x, z, r] von allem, was fest steht */
const KASTEN = [...HUETTEN.map((h) => [h, 1.6, 1.35, -.16]), [BUEHNE, 3.1, 1.95, 0], [KRIPPE, 1.9, 1.3, 0], [{ ...KAETHE }, 1.9, 1.2, 0], [RAD, 4.6, 1.8, .85], [RAD, 4, 1.25, -2.2], [{ ...RAD, x: RAD.x - 2.6, z: RAD.z + 5.2 }, .65, .65, 0]], KREIS = [[BAUM.x, BAUM.z, 2.6], [PYRAMIDE.x, PYRAMIDE.z, 2.4], [KARUSSELL.x, KARUSSELL.z, KARUSSELL.r + .35], [...LUTHER, 2.5], [...MELANCHTHON, 2.5], ...TISCHE.map(([x, z]) => [x, z, .42]), ...KOERBE.map(([x, z]) => [x, z, .5]), ...MASTEN.map(([x, z]) => [x, z, .25]), ...TANNEN.map(([x, z]) => [x, z, .5]), ...[-3.4, 3.4].map((u) => [...lokal(TOR, u, 0), .4])];
/** Abstand (m) zum nächsten festen Ding, negativ = mittendrin */
export function luft(x, z) { let m = 99; for (const [o, b, t, zm] of KASTEN) { const [u, v] = innen(o, x, z), dx = abs(u) - b, dz = abs(v - zm) - t; m = Math.min(m, dx > 0 || dz > 0 ? hypot(Math.max(dx, 0), Math.max(dz, 0)) : Math.max(dx, dz)); } for (const [a, b, r] of KREIS) m = Math.min(m, hypot(a - x, b - z) - r); return m; }

/** Grüppchen mitten auf dem Platz [x, z, Köpfe, Kind dabei]: Der Raum zwischen den Buden soll leben, nicht nur der Rand */
const GRUPPEN = [[.6, -1.4, 3], [-4.8, -1.8, 4, 1], [-.8, 3.2, 2], [13.7, -4.4, 2], [15.9, 2.6, 3, 1], [.4, -7.9, 3], [11, -11.4, 3, 1], [-7, 2.6, 3], [-6.4, -12.2, 2], [-24.4, -2.2, 3, 1], [-34.4, -6.2, 3], [-15.4, -4.2, 2], [4.6, -5.2, 4], [-35.8, -8.8, 3, 1], [18.5, -11.9, 2], [-31.6, -11.6, 2], [6.6, -8.2, 3, 1], [-7.8, -3.4, 3], [17, -.2, 2], [8.2, 8.2, 2], [-4.6, 2, 3, 1], [-28.4, -2.4, 3], [14.6, .6, 2]];

/** Plätze der Gäste: { x, z, h, anim, kind? } nach Wichtigkeit gemischt */
export function gaeste() {
  const L = [], setz = (x, z, zx, zz, anim, kind, w = 1) => { if (!imWeg(x, z)) L.push({ x, z, h: Math.atan2(-(zx - x), -(zz - z)), anim, kind: !!kind, w }); };
  for (const h of HUETTEN) { const n = [2, 1, 3, 2, 1][h.nr % 5] + (WARM.has(h.ware) ? 2 : ESSEN.has(h.ware) ? 1 : 0) - (h.ware === 'santa' ? 1 : 0); for (let i = 0; i < n; i++) { const u = (hash(h.nr, i) - .5) * 1.7 + (i % 2 ? .5 : -.5), v = -1.95 - (i > 2 ? 1 : 0) - hash(h.nr, i + 5) * .35, [x, z] = lokal(h, u, v), [a, b] = lokal(h, u * .5, 0); setz(x, z, a, b, ['idle', 'talk', 'point', 'idle', 'laugh'][(h.nr + i * 2) % 5], h.ware === 'santa' || h.nr % 6 === 2 && i === 1, i ? 1 : .6); }
    if (/^(gluehwein|wurst|mandeln|kreppel|langos|schmalz|feuerzange)$/.test(h.ware)) for (let i = 0; i < 3; i++) { const [x, z] = lokal(h, .15 + (hash(h.nr, i + 30) - .5) * .3, -2.75 - i * .74), [a, b] = lokal(h, .2, 0); setz(x, z, a, b, ['idle', 'talk', 'idle'][i], false, .8); } } // hier steht man an
  TISCHE.forEach(([x, z], i) => { const n = 2 + i % 3; for (let k = 0; k < n; k++) { const a = i * 1.3 + k / n * PI * 2, r = .82; setz(x + sin(a) * r, z + cos(a) * r, x, z, k === 0 ? 'talk' : k === 1 ? 'drink' : 'laugh'); } });
  KOERBE.forEach(([x, z], i) => { for (let k = 0; k < 2 + i % 2; k++) { const a = i * 2.2 + k * 1.5, r = 1.15; setz(x + sin(a) * r, z + cos(a) * r, x, z, k ? 'idle' : 'arms'); } });
  GRUPPEN.forEach(([x, z, n, kd], i) => { for (let k = 0; k < n + (kd ? 1 : 0); k++) { const a = i * 1.9 + k / (n + (kd ? 1 : 0)) * PI * 2, r = .56 + n * .055, kind = kd && k === n; setz(x + sin(a) * r, z + cos(a) * r, x, z, kind ? 'cheer' : ['talk', 'laugh', 'drink', 'idle'][(i + k) % 4], kind, i < 9 || i > 15 ? .42 : .7); } });
  for (let i = 0; i < 13; i++) { const r = i < 6 ? 5 : 6.3, a = (i < 6 ? (i - 2.5) * .27 : (i - 9) * .23), [x, z] = lokal(BUEHNE, sin(a) * r, -cos(a) * r + .4); setz(x, z, BUEHNE.x, BUEHNE.z, 'publikum', i % 5 === 3, .5); }
  for (let i = 0; i < 8; i++) { const a = [2.2, 2.6, 3.5, 4.1, 5.3, .4, 3.05, 4.7][i], r = KARUSSELL.r + 1.35; setz(KARUSSELL.x + sin(a) * r, KARUSSELL.z + cos(a) * r, KARUSSELL.x, KARUSSELL.z, ['wave', 'photo', 'idle', 'wave', 'photo', 'cheer', 'wave', 'idle'][i], i > 5, .7); }
  for (let i = 0; i < 4; i++) { const [x, z] = lokal(RAD, -3.75 - (i % 2) * .15 - i * .1, -2.7 - i * .74), [a, b] = lokal(RAD, -2.6, -2.2); setz(x, z, a, b, ['idle', 'talk', 'idle', 'point'][i], i === 3, .5); } for (let i = 0; i < 4; i++) { const [x, z] = lokal(RAD, [2.4, .8, -.8, 4.9][i], [-4.5, -4.3, -4.6, -4.4][i]); setz(x, z, RAD.x, RAD.z, ['photo', 'point', 'wave', 'photo'][i], i === 2, .6); } // Schlange und Zuschauer am Riesenrad
  for (let i = 0; i < 9; i++) { const a = [2.7, 3.3, .5, 5.5, 4.2, 2.25, 2.95, 3.75, 1.2][i], r = i > 4 ? 3.9 : 4.6; setz(BAUM.x + sin(a) * r, BAUM.z + cos(a) * r, BAUM.x, BAUM.z, ['photo', 'point', 'idle', 'photo', 'idle', 'cheer', 'wave', 'cheer', 'idle'][i], i === 2 || i > 4, .7); }
  for (let i = 0; i < 3; i++) { const [x, z] = lokal(KRIPPE, (i - 1) * 1, -3.3 - (i % 2) * .4); setz(x, z, KRIPPE.x, KRIPPE.z, 'idle', i === 1); } for (let i = 0; i < 4; i++) { const a = [1.2, 5.9, 4.6, 3.1][i]; setz(PYRAMIDE.x + sin(a) * 3.1, PYRAMIDE.z + cos(a) * 3.1, PYRAMIDE.x, PYRAMIDE.z, ['point', 'photo', 'idle', 'cheer'][i], i > 1); }
  const W = wege(), aus = []; for (const p of L.sort((a, b) => a.w - b.w)) if (luft(p.x, p.z) > .3 && !aus.some((q) => hypot(p.x - q.x, p.z - q.z) < .56) && !W.some((w) => { for (let i = 0; i < w.n; i++) if (hypot(w.P[i * 2] - p.x, w.P[i * 2 + 1] - p.z) < .72) return true; return false; })) aus.push(p);
  return aus.map((p, i) => ({ ...p, w: hash(i, 21) * p.w })).sort((a, b) => a.w - b.w);
}

/** Runden der Bummler: grobe Punkte, wege() macht daraus glatte Linien mit Abstand zu allem Festen */
const RUNDEN = [
  [[-1.8, 9.2], [-10, 8.8], [-19, 7.6], [-28, 6.8], [-37, 5], [-39, -1], [-39, -8], [-35, -13], [-28, -13], [-19.4, -11.9], [-11, -12], [-10.4, -4], [-10.4, 1.4], [-8.6, 6]], // große Westrunde
  [[-1.6, 9.8], [4, 9.4], [10, 9.2], [15.4, 7.4], [18.8, 4.6], [17.8, .2], [12.6, -.6], [11.4, -5], [9.4, -9.4], [2.4, -9.9], [1.9, -4], [2.2, 1], [1.2, 6]], // um das Karussell zur Bühne
  [[-1.6, 6], [-2, 0], [-2, -6], [-1.6, -11.6], [-5, -13.8], [-10, -11.6], [-10.6, -4], [-10.4, 1.6], [-6.6, 5.4]], // um Luther
  [[-22.4, -10.6], [-14, -11.8], [-12.4, -6.4], [-13.4, -2.4], [-20, -2.6], [-23.4, -5]], // um den großen Baum
];
let fertig = null;
export function wege() {
  if (fertig) return fertig; const D = .5, zu = (Q, n) => { const m = Q.length / 2, aus = new Float32Array(n * 2), S = [0]; for (let i = 0; i < m; i++) { const j = (i + 1) % m; S.push(S[i] + hypot(Q[j * 2] - Q[i * 2], Q[j * 2 + 1] - Q[i * 2 + 1])); } const L = S[m]; for (let k = 0, i = 0; k < n; k++) { const s = k / n * L; while (S[i + 1] < s) i++; const t = (s - S[i]) / (S[i + 1] - S[i] || 1), j = (i + 1) % m; aus[k * 2] = Q[i * 2] + (Q[j * 2] - Q[i * 2]) * t; aus[k * 2 + 1] = Q[i * 2 + 1] + (Q[j * 2 + 1] - Q[i * 2 + 1]) * t; } return [aus, L]; };
  return fertig = RUNDEN.map((R) => {
    let Q = R.flat(), L; [, L] = zu(Q, 2); let n = Math.round(L / D); [Q, L] = zu(Q, n); const ABST = 1.05; // Platz für zwei nebeneinander
    for (let r = 0; r < 90; r++) { const N = Q.slice(); for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; let x = Q[i * 2] * .5 + (Q[a * 2] + Q[b * 2]) * .25, z = Q[i * 2 + 1] * .5 + (Q[a * 2 + 1] + Q[b * 2 + 1]) * .25; const d = luft(x, z); if (d < ABST) { const e = .05, gx = luft(x + e, z) - luft(x - e, z), gz = luft(x, z + e) - luft(x, z - e), l = hypot(gx, gz) || 1; x += gx / l * Math.min(.3, ABST - d); z += gz / l * Math.min(.3, ABST - d); } N[i * 2] = x; N[i * 2 + 1] = z; } Q = N; if (r % 15 === 14) [Q, L] = zu(Q, n); }
    [, L] = zu(Q, n); n = Math.round(L / D); [Q, L] = zu(Q, n); return { P: Q, n, l: L };
  });
}

// Der Fuß der blauen Tulpe auf dem Nordostturm, von innen: Die Decke des Big-Band-Probenraums (N5F) hat ein Achteck, darüber geht es durch den Scherbenkranz (mit seinen vier Fenstern) und die Blechschräge hinauf in die Zwiebel.
//   anlegen(s)            Angaben am Ort: Leuchten, Boden, keine Unterzüge · vor(H, s) Fenster des Kranzes suchen, bevor das Licht gerechnet wird · bauen(H, B, s) Decke, Schacht, Schräge, Rippen, dazu die Wand der Nische zum Treppenhaus NT3
// Alles bleibt innerhalb der Außenhaut aus hundertwasserschule.js: Kranz innen 3,65 (Seitenmitte), Schräge 3,50 auf 32,82 bis 1,85 auf 33,35, Zwiebel höchstens 2,68 auf 35,4.
import { ton } from '../lib-hundert.js';
import { torlinie } from './plan.js';

/** Wandmitten der Eingangsnische: zum Vorplatz FN5 (x) und zum Treppenhaus (z) */
export const NISCHE = { x: 21.85, z: -26.29 };
const X = 26.24, Z = -27.61, R0 = 3.36, OBEN = 32.42, WEISS = '#f1eee6', HOLZ = '#c79f6b', LATTE = '#d7cfc0';
const ecke = (i, r) => { const a = Math.PI / 8 + i * Math.PI / 4; return [X + Math.cos(a) * r, Z + Math.sin(a) * r]; };
/** [Halbmesser der Ecke, Höhe] von der Oberkante des Kranzes bis in die Spitze */
const FORM = [[R0, OBEN], [1.72, 32.97], [1.66, 33.2], [2, 33.8], [2.32, 34.6], [2.36, 35.3], [2.12, 36.1], [1.2, 36.6], [.12, 36.75]], BLAU = ['#5f86b8', '#54799f', '#4a7099', '#3f658f', '#365a84', '#2e4f78'];

export function anlegen(s) {
  const y = s.y + 2.8; s.fuss8 = true; s.glatt = true; s.fuss = ['boden', '#b9a888']; s.loch = [[s.R.innen, -26.2, s.R.innen, -26.2]]; // leeres Loch: teilt den Boden genau an der Ecke der Nische
  s.leuchten = [[X - 1.25, y, Z - 1.5, 'lang', 1], [X - 1.25, y, Z + 1.5, 'lang', 1], [X + 1.25, y, Z - 1.5, 'lang', 1], [X + 1.25, y, Z + 1.5, 'lang', 1], [22.4, s.y + s.h, -25.1, 'rund']];
}
export function vor(H, s) {
  const K = s.K, y = s.y + s.h; s.kranz = []; const A = []; for (let i = 0; i < 8; i++) { const p = ecke(i, R0), q = ecke(i + 1, R0), L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L], k = { p, q, n, L, ...H.loecher(p, q, n, y, OBEN) }; s.kranz.push(k); for (const h of k.H) if (h.art === 'fenster') { const m = (h.k[0] + h.k[2]) / 2; A.push({ p: [p[0] + k.r[0] * m - n[0] * .1, (h.k[1] + h.k[3]) / 2, p[1] + k.r[1] * m - n[1] * .1], n, A: (h.k[2] - h.k[0]) * (h.k[3] - h.k[1]) }); s.tor.push(torlinie(p, k.r, h.k)); } }
  K.fenster.push(...A.map((f) => ({ ...f, A: f.A * 1.6 }))); s.kranzfenster = A;
}
export function bauen(H, B, s, DECKE) {
  const K = B.K, y = s.y + s.h, a = R0 * Math.cos(Math.PI / 8), k = [X - a, Z - a, X + a, Z + a]; H.flaeche(B, 'wand', s.pts, y, DECKE, { unten: true, loch: [k, ...s.loch] });
  for (let i = 0; i < 8; i += 2) { const p = ecke(i, R0), q = ecke(i + 1, R0), e = [(p[0] + q[0]) / 2 > X ? k[2] : k[0], (p[1] + q[1]) / 2 > Z ? k[3] : k[1]]; H.q(B, 'wand', [p[0], y, p[1]], [q[0], y, q[1]], [e[0], y, e[1]], [e[0], y, e[1]], [0, -1, 0], DECKE); }
  // Oberhalb der Decke eigenes Licht: der Kranz ist hell, die Zwiebel dämmert
  B.K = { box: [X - 9, Z - 9, X + 9, Z + 9], y: y - 3, h: 20, fenster: s.kranzfenster.map((f) => ({ ...f, A: f.A * 2.2 })), lampen: [...K.lampen.slice(0, 4).map((l) => ({ p: [l.p[0], l.p[1] + .4, l.p[2]], s: l.s })), { p: [X, 33.4, Z], s: .9 }], grund: [.34, .3] };
  for (const w of s.kranz) { const P = H.wandflaeche(B, w.p, w.r, w.n, w.L, y, OBEN, w.H, { col: WEISS }); H.laibungen(B, P, w.n, w.r, w.H, OBEN - 1.1); }
  for (let i = 0; i < 8; i++) for (let j = 1; j < FORM.length; j++) { // je Feld zwei Hälften, damit das Licht weich läuft
    const [r0, y0] = FORM[j - 1], [r1, y1] = FORM[j], p = ecke(i, r0), q = ecke(i + 1, r0), u = ecke(i, r1), v = ecke(i + 1, r1), n = [X - (p[0] + q[0]) / 2, j < 2 ? -3 : (r1 - r0) * 3, Z - (p[1] + q[1]) / 2], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], o = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], c = j === 1 ? LATTE : j === 2 ? HOLZ : BLAU[Math.min(5, j - 3)], k = j === 1 ? 'stoff' : j === 2 ? 'holz' : 'glatt';
    H.q(B, k, [p[0], y0, p[1]], [m[0], y0, m[1]], [o[0], y1, o[1]], [u[0], y1, u[1]], n, c); H.q(B, k, [m[0], y0, m[1]], [q[0], y0, q[1]], [v[0], y1, v[1]], [o[0], y1, o[1]], n, c);
  }
  // Rippen aus Leimholz: an den Ecken hinauf, über die Schräge und an der Zwiebel entlang
  for (let i = 0; i < 8; i++) { const w = Math.PI / 8 + i * Math.PI / 4, t = [-Math.sin(w) * .045, Math.cos(w) * .045], G = [[R0, y - .02], ...FORM.slice(0, 7)], P = (g, d, e) => { const [x, z] = ecke(i, g[0] - d); return [x + t[0] * e, g[1] - (g[0] > 2.9 && g[1] > 32 || g[1] > 32.9 && g[1] < 33 ? d * .8 : 0), z + t[1] * e]; }; for (let j = 1; j < G.length; j++) { const A = G[j - 1], C = G[j]; H.q(B, 'holz', P(A, .15, -1), P(A, .15, 1), P(C, .15, 1), P(C, .15, -1), [-Math.cos(w), -.4, -Math.sin(w)], HOLZ); for (const e of [-1, 1]) H.q(B, 'holz', P(A, -.02, e), P(A, .15, e), P(C, .15, e), P(C, -.02, e), [t[0] * e, 0, t[1] * e], ton(HOLZ, .82)); } }
  { const r = 1.5; for (let i = 0; i < 8; i++) { const p = ecke(i, r), q = ecke(i + 1, r), P = ecke(i, 1.68), Q = ecke(i + 1, 1.68), n = [X - p[0], 0, Z - p[1]]; H.q(B, 'holz', [p[0], 32.98, p[1]], [q[0], 32.98, q[1]], [q[0], 33.12, q[1]], [p[0], 33.12, p[1]], n, ton(HOLZ, .95)); H.q(B, 'holz', [p[0], 32.98, p[1]], [q[0], 32.98, q[1]], [Q[0], 32.98, Q[1]], [P[0], 32.98, P[1]], [0, -1, 0], ton(HOLZ, .85)); H.q(B, 'lampe', [p[0], 33.12, p[1]], [q[0], 33.12, q[1]], [Q[0], 33.13, Q[1]], [P[0], 33.13, P[1]], [0, 1, 0], '#ffe9c0'); } } // Kranz mit Licht nach oben
  B.K = K;
  // Leisten um die Öffnung und Abhängung der Leuchten
  for (let i = 0; i < 8; i++) { const p = ecke(i, R0 - .03), q = ecke(i + 1, R0 - .03), P = ecke(i, R0 + .09), Q = ecke(i + 1, R0 + .09), n = [X - p[0], 0, Z - p[1]], u = y - .035; H.q(B, 'holz', [p[0], u, p[1]], [q[0], u, q[1]], [q[0], y + .05, q[1]], [p[0], y + .05, p[1]], n, HOLZ); H.q(B, 'holz', [p[0], u, p[1]], [q[0], u, q[1]], [Q[0], u, Q[1]], [P[0], u, P[1]], [0, -1, 0], ton(HOLZ, .9)); H.q(B, 'holz', [P[0], u, P[1]], [Q[0], u, Q[1]], [Q[0], y, Q[1]], [P[0], y, P[1]], n.map((v) => -v), ton(HOLZ, .9)); }
  for (const l of s.leuchten.slice(0, 4)) for (const e of [-.55, .55]) { const r = Math.hypot(l[0] - X, l[2] + e - Z), h = r > R0 * .9 ? y : r < 1.7 ? 33 : OBEN + (R0 - r) / (R0 - 1.72) * .55 - .02; B.stab('metall', [l[0], l[1], l[2] + e], [l[0], h, l[2] + e], .006, '#3a3c40', 4); }
  // Nische von der Treppe aus: die Wand zwischen Treppenpodest und Probenraum
  B.K = { box: [19.85, -31.15, 22.65, -24.03], y: s.y, h: s.h, fenster: [], lampen: [{ p: [20.8, y - .16, -25.2], s: 1 }, { p: [21.25, y - .14, -26.8], s: .9 }], grund: [.24, .24] }; B.sock = { z: 6, y: s.y }; H.wandflaeche(B, [22.65, -26.38], [-1, 0], [0, -1], .9, s.y, y, [], {}); B.sock = null; B.K = K;
}

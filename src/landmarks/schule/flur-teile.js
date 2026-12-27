// Kleinteile an Wand und Decke der Flure: was in jeder Schule hängt und niemand anschaut. w = Wand aus raum-flur.js waende() { P(s, y, ab), r, n, L, H }, s = Stelle entlang der Wand, y = Welthöhe.
const WEISS = '#eceae2', SCHWARZ = '#1b1a1a';
/** Kasten flach an der Wand: Mitte s, Unterkante y, Länge l, Höhe h, Tiefe t, ab Abstand */
export function brett(b, k, w, s, y, l, h, t, col, ab = 0) { const p = w.P(s, y, ab + t / 2); b.box(k, p[0], p[1], p[2], l, h, t, col, { rot: Math.atan2(-w.r[1], w.r[0]), unten: true }); }
export function schalter(b, w, s, y) { brett(b, 'lack', w, s, y, .08, .08, .01, WEISS); brett(b, 'lack', w, s, y + .012, .054, .056, .006, '#f8f7f2', .01); }
export function steckdose(b, w, s, y) { brett(b, 'lack', w, s, y, .08, .08, .012, WEISS); brett(b, 'lack', w, s, y + .02, .04, .04, .002, '#b9b6ac', .012); }
export function rauchmelder(b, x, y, z) { b.dreh('lack', x, z, [[0, y - .05], [.03, y - .05], [.05, y - .03], [.055, y]], 10, WEISS); }
/** Kabelkanal unter der Decke, überall wo nichts im Weg ist */
export function kanal(b, w, y) { let s = .02; for (const [a, c] of [...w.H.filter((h) => h.k[3] > y - .04).map((h) => [h.k[0], h.k[2]]), [w.L - .02, w.L]]) { if (a - s > .4) brett(b, 'lack', w, (a + s) / 2, y, a - s, .05, .03, '#e6e3da', .012); s = Math.max(s, c); } }
/** Bilderleiste von a bis c in Höhe y */
export function leiste(b, w, a, c, y) { brett(b, 'lack', w, (a + c) / 2, y, c - a, .022, .014, '#c9c8c2'); }
/** zwei Drähte von der Leiste zum Rahmen: br = Bildbreite, y0 Oberkante, y1 Leiste */
export function draehte(b, w, s, br, y0, y1) { for (const v of [-.3, .3]) b.stab('lack', w.P(s + v * br, y0, .012), w.P(s + v * br, y1, .012), .003, '#a9aaa6', 3); }
/** Deckenstrahler für die Galerie */
export function strahler(b, w, s, y) { const p = w.P(s, y - .1, .75), q = w.P(s, y - .25, .66); b.stab('lack', [p[0], y, p[2]], p, .012, SCHWARZ, 4); b.stab('lack', p, q, .045, SCHWARZ, 8, .06); }

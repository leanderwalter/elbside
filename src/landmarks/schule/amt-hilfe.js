// Handwerkszeug für Verwaltung, Bibliothek und Türme (raum-amt.js, raum-buch.js, raum-turm.js): Stoffe sparen, Möbel stellen und Plätze melden, kleine Abläufe, hinsetzen. Selbst kein Raummodul.
import { schattenStoff, stueck, eck, ton, V, R as HINTEN, F_ as C, BUNT } from './moebel-form.js';

/** Blickrichtungen (heading im Haussystem) */
export const NORD = 0, WEST = Math.PI / 2, SUED = Math.PI, OST = -Math.PI / 2;
const GRUND = { papier: 'lack', keramik: 'lack', fliese: 'lack', metall: 'lack', gold: 'lack', glatt: 'lack', holz: 'lack', glas: 'weg' };
/** Stoffe zusammenlegen, damit ein Raum mit sechs auskommt (wand, lack, stoff, tafel, lampe, schatten); Buche ist hier beschichtete Platte. 'weg' = gar nicht bauen */
export function sparen(b, dazu) { const E = { ...GRUND, ...dazu }, alt = b.t.bind(b); b.def('schatten', schattenStoff(), { noShadow: true }); b.t = (k) => { const q = E[k] ?? k; return q === 'weg' ? { m: null, p: [], n: [], c: [], u: [], i: [], a: [] } : alt(q); }; }
/** stell(moebel, x, z, rot, o, y) stellt auf und meldet alle Plätze des Möbels */
export const stellen = (b, H, R) => (f, x, z, rot = 0, o = {}, y = R.y) => { const r = f(b, x, y, z, rot, o); for (const p of r.plaetze) H.platz({ raum: R.id, ...p }); return r; };
/** Bild an die Wand, das in Richtung rot schaut; y = Mitte über dem Boden */
export const haengen = (b, R) => (name, x, y, z, rot, w, o = {}) => b.bild(name, x, R.y + y, z, rot + Math.PI, w, o);
/** kleine Bewegungen: los(dauer, fn(k 0..1), ende) und update(dt) */
export function ablauf() { const L = []; return { los(dauer, fn, ende) { L.push({ t: 0, dauer, fn, ende }); }, update(dt) { for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; const k = Math.min(1, q.t / q.dauer); q.fn(k); if (k >= 1) { L.splice(i, 1); q.ende?.(); } } }, get ruht() { return !L.length; } }; }
export const sanft = (k) => k * k * (3 - 2 * k);
/** der Reihe nach aus einer gemischten Liste, ohne Wiederholung hintereinander */
export function reihum(r, L) { const A = L.slice(); for (let i = A.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [A[i], A[j]] = [A[j], A[i]]; } let i = -1; return () => A[i = (i + 1) % A.length]; }
/** Weltort für Klänge */
export const ort = (b, x, y, z) => { const [X, Z] = b.w(x, z); return { x: X, y, z: Z }; };
/** Figur auf einen Platz (aus plaetze) setzen; gibt den Sitz der Figur zurück */
export function sitzen(ctx, b, p) { const [X, Z] = b.w(p.x, p.z), P = ctx.player; P.sit({ x: X, y: p.y + (p.seat ?? .45) - .45, z: Z, heading: b.a(p.h) }); return P.seat; }
/** Hinsetzen als Angebot am Platz. Sitzt dort schon jemand, kommt es nicht; ist der Platz ein gemeldeter, läuft es über leben-dinge.js (belegt den Platz, stellt beim Aufstehen daneben). prio: geht dem gewöhnlichen „Hinsetzen“ an derselben Stelle vor */
export const sitzAngebot = (ctx, b, p, text, danach, o) => { let q; const platz = () => q ??= ctx.schule?.plaetze.find((v) => v.seat != null && Math.abs(v.y - p.y) < .3 && Math.hypot(v.x - p.x, v.z - p.z) < .05); return b.tu(p.x, p.z, p.y, text, () => { const v = platz(), L = ctx.schule?.leben?.stuhl; if (v && L) { L.p = v; L.ab.x = v.X; L.ab.z = v.Z; L.ab.y = v.y; L.setzen(); } else sitzen(ctx, b, p); ctx.audio?.play?.('wood', { vol: .2 }); danach?.(ctx.player.seat); }, { r: 1.1, prio: .02, enabled: () => !ctx.player.seat && platz()?.frei !== false, ...o }); };

// ---------------------------------------------------------------- Möbel, die im Baukasten fehlen
/** großer Tisch: helle Platte mit Umleimer auf grauem Vierkantgestell */
export const grosstisch = stueck('grosstisch', { w: 2.4, d: 1.1, h: .74, farbe: '#e0ddd3', bein: '#7f8588' }, (F, o) => { const { w, d, h, bein: g } = o; F.prisma('lack', eck(w, d, .03), 'y', h - .03, h, o.farbe, { kante: ton(o.farbe, .6), unten: ton(o.farbe, .55) }); for (const a of [-1, 1]) { for (const e of [-1, 1]) F.box('lack', a * (w / 2 - .09), 0, e * (d / 2 - .09), .05, h - .03, .05, g, { offen: true }); F.box('lack', a * (w / 2 - .09), h - .09, 0, .03, .06, d - .2, g, { unten: true }); } for (const e of [-1, 1]) F.box('lack', 0, h - .09, e * (d / 2 - .09), w - .2, .06, .03, g, { unten: true }); F.klotz(w, d, h); F.schatten(w, d, 0, 0, .4); });
export const rundtisch = stueck('rundtisch', { r: .65, h: .74, farbe: '#c4a077', bein: '#3b3e42' }, (F, o) => { const { r, h } = o; F.dreh('holz', 0, 0, [[r * .96, h - .035], [r, h - .02], [r, h], [0, h]], 20, o.farbe); F.dreh('lack', 0, 0, [[r * .5, 0], [r * .5, .02], [.05, .06], [.04, h - .06], [r * .4, h - .036]], 12, o.bein); F.kreis(0, 0, r, -.05, h); F.schatten(r * 1.8, r * 1.8, 0, 0, .4); });
/** Stehlampe mit Stoffschirm, brennt immer ein wenig */
export const stehlampe = stueck('stehlampe', { h: 1.6, farbe: '#d8cdb4' }, (F, o) => { const { h } = o; F.dreh('lack', 0, 0, [[.15, 0], [.15, .02], [.02, .05], [.013, .08], [.013, h - .2]], 12, '#2a2b2d'); F.dreh('stoff', 0, 0, [[.2, h - .3], [.13, h]], 14, (j, i) => i % 2 ? o.farbe : ton(o.farbe, .94)); F.dreh('lampe', 0, 0, [[0, h - .29], [.19, h - .29]], 14, '#ffd890'); F.kugel('lampe', 0, h - .2, 0, .06, '#ffe9c0', 8); F.kreis(0, 0, .12, -.05, h, { walkable: false }); F.schatten(.34, .34, 0, 0, .4); });
/** Holzhocker */
export const hocker = stueck('hocker', { h: .46, farbe: '#c4a077' }, (F, o) => { const { h } = o; F.dreh('lack', 0, 0, [[.16, h - .035], [.17, h - .02], [.165, h], [0, h]], 12, o.farbe); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .78; F.stab('holz', [Math.cos(a) * .17, 0, Math.sin(a) * .17], [Math.cos(a) * .11, h - .03, Math.sin(a) * .11], .014, C.buche, 5, .018); } F.platz(0, 0, V, 'sitz', h); F.kreis(0, 0, .17, -.05, h); F.schatten(.36, .36, 0, 0, .35); });
/** Papierstapel, Stifte und Tassen für Tische: y = Tischhöhe */
export const papierkram = stueck('papierkram', { w: .9, d: .5, tasse: true, stapel: 2, zufall: 6 }, (F, o) => {
  const r = F.r; for (let s = 0; s < o.stapel; s++) { const x = -o.w / 2 + .14 + s * .32, z = (r() - .5) * (o.d - .3), n = 3 + (r() * 5 | 0); for (let i = 0; i < n; i++) F.box('papier', x + (r() - .5) * .02, i * .013, z, .21, .012, .297, i === (n >> 1) ? BUNT[r() * 9 | 0] : C.papier, { rot: (r() - .5) * .2 }); }
  for (let i = 0; i < 3; i++) { const x = o.w / 2 - .3 + r() * .2, z = (r() - .5) * o.d * .7, a = r() * 3; F.stab('lack', [x, .006, z], [x + Math.cos(a) * .14, .006, z + Math.sin(a) * .14], .005, ['#6a3b3a', '#3a506f', '#1a1b1d'][i], 4); }
  if (o.tasse) { const x = o.w / 2 - .08, z = (r() - .5) * .2, c = BUNT[r() * 9 | 0]; F.dreh('keramik', x, z, [[.03, 0], [.04, .09], [.035, .09], [.032, .07], [0, .07]], 9, (j) => j > 2 ? '#3a2314' : c); }
});
export { stueck, eck, ton, V, HINTEN, C, BUNT };

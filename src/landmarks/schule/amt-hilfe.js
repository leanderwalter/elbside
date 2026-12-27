// Handwerkszeug für Verwaltung, Bibliothek und Türme (raum-amt.js, raum-buch.js, raum-turm.js): Stoffe sparen, Möbel stellen und Plätze melden, gemalter Wandsockel, kleine Abläufe, hinsetzen. Selbst kein Raummodul.
import { schattenStoff, stueck, eck, ton, V, R as HINTEN, F_ as C, BUNT } from './moebel-form.js';

/** Blickrichtungen (heading im Haussystem) */
export const NORD = 0, WEST = Math.PI / 2, SUED = Math.PI, OST = -Math.PI / 2;
const GRUND = { papier: 'lack', keramik: 'lack', fliese: 'lack', metall: 'lack', gold: 'lack', glatt: 'lack', glas: 'weg' };
/** Stoffe zusammenlegen, damit ein Raum mit sechs auskommt (lack, holz, stoff, tafel, lampe, schatten). 'weg' = gar nicht bauen */
export function sparen(b, dazu) { const E = { ...GRUND, ...dazu }, alt = b.t.bind(b); b.def('schatten', schattenStoff(), { noShadow: true }); b.t = (k) => { const q = E[k] ?? k; return q === 'weg' ? { m: null, p: [], n: [], c: [], u: [], i: [], a: [] } : alt(q); }; }
/** stell(moebel, x, z, rot, o, y) stellt auf und meldet alle Plätze des Möbels */
export const stellen = (b, H, R) => (f, x, z, rot = 0, o = {}, y = R.y) => { const r = f(b, x, y, z, rot, o); for (const p of r.plaetze) H.platz({ raum: R.id, ...p }); return r; };
/** Bild an die Wand, das in Richtung rot schaut; y = Mitte über dem Boden */
export const haengen = (b, R) => (name, x, y, z, rot, w, o = {}) => b.bild(name, x, R.y + y, z, rot + Math.PI, w, o);
/** gemalter Sockel mit Wellenkante. L = Wandstücke [[x, z], [x, z]] innen auf der Wand, wird 1 cm davor geklebt */
export function* welle(b, R, L, farbe, streifen, { hoch = 1.22, a = .09, breit = .09, phase = 0 } = {}) {
  const mx = (R.x0 + R.x1) / 2, mz = (R.z0 + R.z1) / 2;
  for (let [p, q] of L) {
    let l = Math.hypot(q[0] - p[0], q[1] - p[1]), rx = (q[0] - p[0]) / l, rz = (q[1] - p[1]) / l; if (-rz * (mx - p[0]) + rx * (mz - p[1]) < 0) { [p, q] = [q, p]; rx = -rx; rz = -rz; }
    const n = Math.max(2, Math.round(l / .42)), P = (s, y) => [p[0] + rx * s - rz * .01, R.y + y, p[1] + rz * s + rx * .01], h = (s) => { const u = (Math.abs(rx) > .5 ? p[0] + rx * s : p[1] + rz * s) + phase; return hoch + a * (Math.sin(u * 1.9) + .5 * Math.sin(u * 4.1 + 1.3)); };
    for (let i = 0; i < n; i++) { const s0 = l * i / n, s1 = l * (i + 1) / n, h0 = h(s0), h1 = h(s1); b.quad('lack', P(s0, .092), P(s1, .092), P(s1, .6), P(s0, .6), farbe); b.quad('lack', P(s0, .6), P(s1, .6), P(s1, h1), P(s0, h0), farbe); b.quad('lack', P(s0, h0), P(s1, h1), P(s1, h1 + breit), P(s0, h0 + breit), streifen); } yield;
  }
}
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
/** großer Tisch mit leicht krummer Kante */
export const grosstisch = stueck('grosstisch', { w: 2.4, d: 1.1, h: .74, farbe: '#c99a5e', bein: '#3b3e42', welle: .035 }, (F, o) => {
  const { w, d, h } = o, n = Math.max(4, Math.round(w / .3)), p = []; for (let i = 0; i <= n; i++) p.push([-w / 2 + i * w / n, d / 2 - .02 + Math.sin(i * 1.7) * o.welle]); for (let i = n; i >= 0; i--) p.push([-w / 2 + i * w / n, -d / 2 + .02 + Math.sin(i * 1.3 + 1) * o.welle]);
  F.prisma('holz', p, 'y', h - .035, h, o.farbe, { kante: ton(o.farbe, .65), unten: ton(o.farbe, .5) }); for (const a of [-1, 1]) for (const e of [-1, 1]) F.stab('lack', [a * (w / 2 - .2), 0, e * (d / 2 - .16)], [a * (w / 2 - .25), h - .035, e * (d / 2 - .2)], .025, o.bein, 6, .035); F.klotz(w, d, h); F.schatten(w, d, 0, 0, .4);
});
export const rundtisch = stueck('rundtisch', { r: .65, h: .74, farbe: '#c99a5e', bein: '#3b3e42' }, (F, o) => { const { r, h } = o; F.dreh('holz', 0, 0, [[r * .96, h - .035], [r, h - .02], [r, h], [0, h]], 20, o.farbe); F.dreh('lack', 0, 0, [[r * .5, 0], [r * .5, .02], [.05, .06], [.04, h - .06], [r * .4, h - .036]], 12, o.bein); F.kreis(0, 0, r, -.05, h); F.schatten(r * 1.8, r * 1.8, 0, 0, .4); });
/** Stehlampe mit Stoffschirm, brennt immer ein wenig */
export const stehlampe = stueck('stehlampe', { h: 1.6, farbe: '#e8b04a' }, (F, o) => { const { h } = o; F.dreh('lack', 0, 0, [[.15, 0], [.15, .02], [.02, .05], [.013, .08], [.013, h - .2]], 12, '#2a2b2d'); F.dreh('stoff', 0, 0, [[.2, h - .3], [.13, h]], 14, (j, i) => i % 2 ? o.farbe : ton(o.farbe, .85)); F.dreh('lampe', 0, 0, [[0, h - .29], [.19, h - .29]], 14, '#ffd890'); F.kugel('lampe', 0, h - .2, 0, .06, '#ffe9c0', 8); F.kreis(0, 0, .12, -.05, h, { walkable: false }); F.schatten(.34, .34, 0, 0, .4); });
/** Holzhocker mit bunter Sitzfläche */
export const hocker = stueck('hocker', { h: .46, farbe: '#b5342c' }, (F, o) => { const { h } = o; F.dreh('lack', 0, 0, [[.16, h - .035], [.17, h - .02], [.165, h], [0, h]], 12, o.farbe); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .78; F.stab('holz', [Math.cos(a) * .17, 0, Math.sin(a) * .17], [Math.cos(a) * .11, h - .03, Math.sin(a) * .11], .014, C.buche, 5, .018); } F.platz(0, 0, V, 'sitz', h); F.kreis(0, 0, .17, -.05, h); F.schatten(.36, .36, 0, 0, .35); });
/** Papierstapel, Stifte und Tassen für Tische: y = Tischhöhe */
export const papierkram = stueck('papierkram', { w: .9, d: .5, tasse: true, stapel: 2, zufall: 6 }, (F, o) => {
  const r = F.r; for (let s = 0; s < o.stapel; s++) { const x = -o.w / 2 + .14 + s * .32, z = (r() - .5) * (o.d - .3), n = 3 + (r() * 5 | 0); for (let i = 0; i < n; i++) F.box('papier', x + (r() - .5) * .02, i * .013, z, .21, .012, .297, i === (n >> 1) ? BUNT[r() * 9 | 0] : C.papier, { rot: (r() - .5) * .2 }); }
  for (let i = 0; i < 3; i++) { const x = o.w / 2 - .3 + r() * .2, z = (r() - .5) * o.d * .7, a = r() * 3; F.stab('lack', [x, .006, z], [x + Math.cos(a) * .14, .006, z + Math.sin(a) * .14], .005, ['#b5342c', '#2f6db0', '#1a1b1d'][i], 4); }
  if (o.tasse) { const x = o.w / 2 - .08, z = (r() - .5) * .2, c = BUNT[r() * 9 | 0]; F.dreh('keramik', x, z, [[.03, 0], [.04, .09], [.035, .09], [.032, .07], [0, .07]], 9, (j) => j > 2 ? '#3a2314' : c); }
});
export { stueck, eck, ton, V, HINTEN, C, BUNT };

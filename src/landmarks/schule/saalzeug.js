// Gemeinsames Werkzeug für Aula, Fundus, Mensa, Küche, Foyers und Hundertwasser-Raum: bewegliche Gruppen mit Raumlicht, leichte Säule und Masken, Töne, kleine Dinge.
//   beweg(b, x, y, z, rot, fn, o)   fn(F) zeichnet in eine Form (Vorderseite +z), Rückgabe THREE.Group an ihrem Drehpunkt; o.achse für drehe()
//   klaenge(ctx)                    meldet 'schule-klavier', 'schule-orgel', 'schule-mikro', 'schule-blech' an (rate = Tonhöhe, c' = 1)
//   Takt                            Töne nacheinander, je Bild gefragt: kein Zeitgeber, hört auf, sobald der Raum schläft
import * as THREE from 'three';
import { stueck, setze, Form, eck, ellipse, lage, ton, schattenStoff, BUNT } from './moebel-form.js';
export { stueck, setze, Form, eck, ellipse, lage, ton, BUNT };

export const NORD = 0, WEST = Math.PI / 2, SUED = Math.PI, OST = -Math.PI / 2; // Blickrichtungen (heading) für Möbel
export const BN = Math.PI, BO = Math.PI / 2, BS = 0, BW = -Math.PI / 2;         // dasselbe für Bilder (ry)
export const HOLZ = ['#8a5a30', '#a9793f', '#cfa56d', '#6b4424'], TINTE = '#17181a';

/** Raum vorbereiten: weiche Bodenschatten, Stoffe zusammenlegen */
export function anfang(b, ersatz) { b.def('schatten', schattenStoff(), { noShadow: true }); b.ersatz = { papier: 'lack', metall: 'lack', gold: 'keramik', ...ersatz }; }
/** Rundes gröber bauen: führt fn aus und nimmt dabei allen Rundformen Ecken weg (q = Anteil). Für große Säle, in denen hundert Möbel zugleich im Bild stehen */
const RUND = { dreh: [4, 5], kugel: [6, 5], stab: [5, 3], schlauch: [4, 3], walze: [5, 5], rund: [4, 5] };
export function mager(q, fn) {
  const P = Form.prototype, alt = {}; let tief = 0; for (const k in RUND) { alt[k] = Object.getOwnPropertyDescriptor(P, k); const f = P[k], [i, min] = RUND[k]; P[k] = function (...a) { if (!tief && a[i] > min) a[i] = Math.max(min, Math.round(a[i] * q)); tief++; try { return f.apply(this, a); } finally { tief--; } }; }
  try { return fn(); } finally { for (const k in RUND) if (alt[k]) Object.defineProperty(P, k, alt[k]); else delete P[k]; }
}
/** dieselben Möbel, nur mager: schlank(M, .6).regal(b, …) */
export const schlank = (M, q) => new Proxy(M, { get: (t, k) => (...a) => mager(q, () => t[k](...a)) });
/** Möbel stellen und seine Plätze melden; q < 1 baut es mager */
export const setzer = (b, R, H, q = 1) => (m, x, y, z, rot, o) => { const r = q < 1 ? mager(q, () => m(b, x, y, z, rot, o)) : m(b, x, y, z, rot, o); for (const p of r.plaetze) H.platz({ raum: R.id, ...p }); return r; };

/** bewegliche Gruppe: gebaut um den Drehpunkt (x, y, z), bekommt das Licht ihrer Ausgangslage */
export function beweg(b, x, y, z, rot, fn, o = {}) {
  const F = new Form(); F.teil('g', [0, 0, 0], o.achse ?? [0, 1, 0], fn); const g = setze(b, F, x, y, z, rot, { beweglich: true }).teile.g, a = rot + Math.PI, C = Math.cos(a), S = Math.sin(a);
  for (const m of g.children) { const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, L = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i), U = n.getX(i), W = n.getZ(i), l = b.licht([x + X * C + Z * S, y + p.getY(i), z - X * S + Z * C], [U * C + W * S, n.getY(i), -U * S + W * C]); L[i * 4] = l[0]; L[i * 4 + 1] = l[1]; } m.geometry.setAttribute('aL', new THREE.BufferAttribute(L, 4)); }
  g.name = o.name ?? 'beweglich'; return g;
}
/** Stoffbahn mit fester Normale: P(i, j) -> [x, y, z]; zu sehen von der Seite, nach der `n` zeigt, beleuchtet nach `hell` */
export function tuch(b, k, P, nu, nv, col, n, hell = n) { const t = b.t(k), C = typeof col === 'function' ? col : () => col, i0 = t.p.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) b._v(t, P(i, j), hell, ton(C(i, j), 1)); const a = P(0, 0), u = P(nu, 0), v = P(0, nv), e = [u[0] - a[0], u[1] - a[1], u[2] - a[2]], f = [v[0] - a[0], v[1] - a[1], v[2] - a[2]], s = (e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2] > 0; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const p = i0 + i * (nv + 1) + j, q = p + nv + 1; if (s) t.i.push(p, q, q + 1, p, q + 1, p + 1); else t.i.push(p, q + 1, q, p, p + 1, q + 1); } }
/** Rechteck mit Blick nach n */
export const flach = (b, k, A, B, C, D, n, col) => Form.prototype.fl.call(b, k, n, A, B, C, D, col);

/** Keramiksäule wie in der Aula, sparsam: türkiser Fuß und Hals, Goldringe, roter Bauch in drei Trommeln mit schwarzen Fugen, weiches weißes Kapitell. h bis zum Unterzug */
export const saeule = stueck('saeule', { h: 2.8, r: .37, art: 'rot', n: 14, kopf: true }, (F, o) => {
  const { h, r, n } = o, H = h - (o.kopf ? .16 : 0), c = o.art === 'rot' ? ['#2f8f7a', '#c23022', '#a8241c', '#b8281e', '#7a5526', '#2f8f7a'] : ['#28508f', '#5b3a7a', '#3f7f3c', '#c9692a', '#b98a35', '#24458f'], S = '#140e0c', G = '#c79a3e';
  const L = [[.82, 0, c[0]], [.79, .075, G], [.92, .092, S], [.86, .106, c[1]], [1, .22, c[1]], [.985, .29, S], [.98, .298, c[2]], [.83, .44, S], [.82, .448, c[3]], [.655, .61, c[4]], [.76, .63, c[4]], [.645, .65, c[5]], [.635, .79, S], [.635, .797, c[5]], [.63, .945, c[4]], [.73, .96, c[4]], [.6, .985, S], [.6, 1, S]];
  F.dreh('keramik', 0, 0, L.map(([q, t]) => [q * r, t * H]), n, (j, i) => ton(L[j][2], .93 + (i * 7 + j * 3) % 5 * .035)); if (o.kopf) F.dreh('lack', 0, 0, [[.6 * r, H], [.68 * r, H + .05], [.95 * r, H + .11], [1.45 * r, h]], n, '#efece4'); else F.dreh('keramik', 0, 0, [[.6 * r, H], [.95 * r, H + .05], [.95 * r, H + .09], [.3 * r, H + .14], [.75 * r, H + .3], [.8 * r, H + .42], [.55 * r, H + .56], [0, H + .62]], n, (j) => j < 3 ? c[4] : c[0]);
  F.kreis(0, 0, r * .95, -.05, h, { walkable: false }); F.schatten(r * 1.9, r * 1.9, 0, 0, .5);
});
/** schwarze Rundstützen nebeneinander mit grauem Kabelkanal */
export const stuetzen = stueck('stuetzen', { n: 2, h: 2.8, a: .25 }, (F, o) => { for (let i = 0; i < o.n; i++) { const x = (i - (o.n - 1) / 2) * o.a; F.dreh('lack', x, 0, [[.085, 0], [.075, .02], [.075, o.h]], 10, '#1c1e20'); if (i) F.box('lack', x - o.a / 2, 0, 0, .06, o.h, .05, '#8d9296', { offen: true }); } const W = (o.n - 1) * o.a + .16; F.kasten(0, 0, W, .16, -.05, o.h, { walkable: false }); F.schatten(W, .16, 0, 0, .5); });

const AUG = ellipse(.026, .03, 5), PUP = ellipse(.012, .015, 4), MUND = ellipse(.045, .02, 6);
const GES = [['#2f62b0', '#f0f0ea', '#b5342c'], ['#3c9a4e', '#b5342c', '#f0c23a'], ['#c0392b', '#f0c23a', '#17181a'], ['#d9a93a', '#8a6420', '#6b2a12'], ['#f0eee4', '#b5342c', '#2f62b0'], ['#2f8f7a', '#e8872a', '#b5342c'], ['#7a4a94', '#e0b81e', '#f0eee4'], ['#c9ced2', '#8d9296', '#3b3e42'], ['#e8872a', '#24458f', '#f0eee4']];
/** Pappmaché-Maske, etwa 90 Dreiecke, schaut nach +z. art 0..8: Hörner, Federkrone, Teufel, Gold, Clown, Vogel, Lila, Silber, Fuchs */
export function maske(F, x, y, z, art = 0, s = 1, kipp = 0) {
  const [c, d, e] = GES[art % 9], k = art === 3 || art === 7 ? 'keramik' : 'lack'; F.in(lage(x, y, z, 0, 0, kipp, s), (g) => {
    g.netz(k, (i, j) => { const u = i / 4 * 2 - 1, v = j / 4 * 2 - 1, q = .135 * Math.sqrt(Math.max(.04, 1 - v * v * .9)) * (v < 0 ? 1 - .22 * v * v : 1); return [u * q, v * .18, .1 * Math.sqrt(Math.max(0, 1 - u * u * .92)) * (1 - .3 * v * v)]; }, 4, 4, (i) => ton(c, i === 2 ? 1.12 : 1));
    for (const q of [-1, 1]) { const n = [q * .3, 0, .95]; g.poly('lack', AUG, null, (a, h) => [q * .05 + a, .035 + h, .103 - Math.abs(q * .05 + a) * .22], n, '#fbf8ee'); g.poly('lack', PUP, null, (a, h) => [q * .047 + a, .03 + h, .108 - Math.abs(q * .05 + a) * .22], n, TINTE); g.fl('lack', [0, .2, 1], [q * .015, .075, .108], [q * .09, .09, .088], [q * .088, .104, .085], [q * .012, .092, .106], d); }
    if (art === 5) { g.tri('lack', [-.035, .02, .098], [0, -.03, .24], [0, .035, .1], '#e8a22a'); g.tri('lack', [0, .035, .1], [0, -.03, .24], [.035, .02, .098], '#f0b43a'); g.tri('lack', [.035, .02, .098], [0, -.03, .24], [-.035, .02, .098], '#b5741a'); } else { g.tri(k, [-.024, -.03, .1], [0, -.026, .145], [0, .05, .1], ton(d, 1.1)); g.tri(k, [0, .05, .1], [0, -.026, .145], [.024, -.03, .1], ton(d, .85)); g.poly('lack', MUND, null, (a, h) => [a, -.085 + h + (art % 2 ? 1 : -1) * a * a * 6, .1], [0, -.1, 1], e); }
    if (art === 0 || art === 2) for (const q of [-1, 1]) g.schlauch('lack', [[q * .07, .13, .03], [q * .13, .19, .04], [q * .11, .27, .05]], [.024, .016, .002], d, 4);
    if (art === 1 || art === 5 || art === 8) for (let i = 0; i < 7; i++) { const a = .5 + i / 6 * 2.14, C = Math.cos(a), S = Math.sin(a), l = .25 + .05 * (i % 2), A = [C * .11 - S * .02, .03 + S * .14 + C * .02, .02], B = [C * .11 + S * .02, .03 + S * .14 - C * .02, .02]; g.fl('lack', [0, 0, 1], A, B, [C * l + S * .018, .03 + S * l - C * .018, .03], [C * l - S * .018, .03 + S * l + C * .018, .03], BUNT[(i * 2 + art) % 9]); }
    if (art === 3 || art === 7) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; g.tri(k, [Math.cos(a - .18) * .12, Math.sin(a - .18) * .165, .005], [Math.cos(a + .18) * .12, Math.sin(a + .18) * .165, .005], [Math.cos(a) * .185, Math.sin(a) * .24, .01], ton(c, i % 2 ? .8 : 1.05)); }
    if (art === 4 || art === 6) for (const q of [-1, 0, 1]) g.kugel('lack', q * .1, .15 + (q ? 0 : .06), .02, .045, art === 4 ? '#c0392b' : d, 6);
  });
}

let an = null;
/** eigene Töne der Schule, einmal je Spiel */
export function klaenge(ctx) {
  const A = ctx.audio; if (!A?.register || an === A) return; an = A; const TAU = Math.PI * 2;
  A.register('schule-klavier', { poly: 12, db: -15, ref: 6, max: 60, render: (k) => { const f = 261.63, x = k.modes(2.6, [1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) => { const g = f * n * Math.sqrt(1 + .0004 * n * n), a = .9 / n ** 1.25; return [[g * .9993, a * .55, 2.6 / n ** .55], [g * 1.0009, a * .45, 2.1 / n ** .55]]; })); k.add(x, k.hit(.05, 'lp', 900, .7, .001, .03), 0, .5); return k.fade(x, .002, .3); } }, {});
  A.register('schule-orgel', { poly: 8, db: -17, ref: 7, max: 70, render: (k) => { const x = k.buf(1.7); for (const [n, a] of [[1, .7], [2, .4], [3, .16], [4, .12]]) k.add(x, k.osc(1.7, (t) => 261.63 * n * (1 + .0012 * Math.sin(t * TAU * 5.2))), 0, a); k.add(x, k.bp(k.noise(1.7), 1400, 1.2), 0, .05); return k.fade(x, .07, .5); } }, {});
  A.register('schule-mikro', { db: -20, ref: 7, max: 60, render: (k) => { const x = k.buf(1.5); for (let i = 0; i < 3; i++) k.add(x, k.modes(.18, [[92, 1, .12], [180, .5, .07]]), .05 + i * .2, 1); const p = k.osc(.7, (t) => 1850 + 130 * Math.min(1, t * 5)); k.env(p, (t) => Math.min(1, t * 3) * Math.max(0, 1 - t / .7) * .45); k.add(x, p, .72, 1); return k.fade(x, .002, .05); } }, {});
  A.register('schule-blech', { db: -11, ref: 8, max: 90, render: (k) => { const x = k.buf(3), n = k.lp(k.noise(3, 'b'), 420, .8); k.env(n, (t) => Math.min(1, t * 14) * Math.exp(-t * 1.3) * (.6 + .4 * Math.sin(t * TAU * 5.5) * Math.sin(t * 9))); k.add(x, n, 0, 2.2); k.add(x, k.modes(2.4, [[61, .8, 1.8], [97, .6, 1.5], [143, .5, 1.1], [211, .3, .9], [337, .2, .6]]), .02, .5); return k.fade(x, .01, .3); } }, {});
}
/** Lieder als [Halbton über c', Länge in Schlägen]; null = Pause. Alles gemeinfrei */
export const LIEDER = [
  { name: 'Ode an die Freude', s: .34, n: [[4, 1], [4, 1], [5, 1], [7, 1], [7, 1], [5, 1], [4, 1], [2, 1], [0, 1], [0, 1], [2, 1], [4, 1], [4, 1.5], [2, .5], [2, 2], [4, 1], [4, 1], [5, 1], [7, 1], [7, 1], [5, 1], [4, 1], [2, 1], [0, 1], [0, 1], [2, 1], [4, 1], [2, 1.5], [0, .5], [0, 2]] },
  { name: 'Für Elise', s: .2, n: [[16, 1], [15, 1], [16, 1], [15, 1], [16, 1], [11, 1], [14, 1], [12, 1], [9, 2, -15], [0, 1], [4, 1], [9, 1], [11, 2, -8], [4, 1], [8, 1], [11, 1], [12, 2, -15], [4, 1], [16, 1], [15, 1], [16, 1], [15, 1], [16, 1], [11, 1], [14, 1], [12, 1], [9, 2, -15], [0, 1], [4, 1], [9, 1], [11, 2, -8], [4, 1], [12, 1], [11, 1], [9, 4, -15]] },
  { name: 'Alle meine Entchen', s: .3, n: [[0, 1], [2, 1], [4, 1], [5, 1], [7, 2], [7, 2], [9, 1], [9, 1], [9, 1], [9, 1], [7, 4], [9, 1], [9, 1], [9, 1], [9, 1], [7, 4], [5, 1], [5, 1], [5, 1], [5, 1], [4, 2], [4, 2], [2, 1], [2, 1], [2, 1], [2, 1], [0, 4]] },
];
/** spielt eine Tonfolge im Takt der Bilder; schlag(i) bei jedem Ton */
export class Takt {
  constructor(ctx, pos, klang = 'schule-klavier') { this.ctx = ctx; this.pos = pos; this.klang = klang; this.lied = null; this.i = 0; this.t = 0; }
  los(l) { this.lied = l; this.i = 0; this.t = .25; } halt() { this.lied = null; }
  update(dt, schlag) { const l = this.lied; if (!l) return; this.t -= Math.min(dt, .1); if (this.t > 0) return; const q = l.n[this.i++]; if (!q) { this.lied = null; l.ende?.(); return; } const [h, d, bass] = q; if (h != null) { const A = this.ctx.audio; A?.play?.(this.klang, { rate: 2 ** (h / 12), pos: this.pos, vol: .8 }); A?.play?.(this.klang, { rate: 2 ** ((bass ?? h - 12) / 12), pos: this.pos, vol: bass == null ? .22 : .45, delay: .001 }); schlag?.(this.i); } this.t += d * l.s; }
}
export const ziel = (v, z, dt, tempo) => v < z ? Math.min(z, v + dt * tempo) : Math.max(z, v - dt * tempo);
export const weich = (t) => t * t * (3 - 2 * t);
/** auf dem Platz p Platz nehmen */
export const hinsetzen = (ctx, b, p) => { const [x, z] = b.w(p.x, p.z); ctx.player.sit?.({ x, y: p.y + (p.seat ?? .45) - .45, z, heading: b.a(p.h) }); };
/** Schalenstuhl auf roten Kufen in sparsam (48 statt 100 Dreiecke), für Räume mit vielen Stühlen; x, z = Sitzmitte wie bei stuhlreihe */
const sessel = (F, x, y, z, c, g) => { const S = [[.45, .2], [.435, -.12], [.5, -.2], [.84, -.27]]; F.netz('lack', (i, j) => { const u = i - 1, [h, t] = S[j]; return [x + u * (j > 1 ? .2 : .21), y + h + Math.abs(u) * (j < 2 ? .012 : 0), z + t + (j > 1 ? Math.abs(u) * .03 : 0)]; }, 2, 3, (i, j) => ton(c, j === 2 ? .86 : 1), { beide: true, um: true }); for (const s of [-1, 1]) F.schlauch('lack', [[x + s * .2, y + .44, z + .16], [x + s * .2, y + .015, z + .22], [x + s * .2, y + .015, z - .24]], .014, g, 3); };
export const stuehle = stueck('stuehle', { n: 5, abstand: .56, farbe: '#cfcfca', gestell: '#a3202f' }, (F, o) => { for (let i = 0; i < o.n; i++) { const x = (i - (o.n - 1) / 2) * o.abstand; sessel(F, x, 0, 0, o.farbe, o.gestell); F.platz(x, 0, Math.PI, 'sitz', .45); } const L = o.n * o.abstand; F.kasten(0, -.03, L - .1, .4, -.05, .82); F.schatten(L, .5, 0, 0, .34); });
export const stapel = stueck('stapel', { n: 5 }, (F, o) => { for (let i = 0; i < o.n; i++) sessel(F, 0, i * .085, i * .03, '#cfcfca', '#a3202f'); F.kasten(0, .06, .42, .6, -.05, .85 + o.n * .08); F.schatten(.44, .6, 0, .05, .4); });
/** Papierkorb, offen */
export const korb = stueck('korb', { farbe: '#33373b' }, (F, o) => { F.dreh('lack', 0, 0, [[.1, 0], [.14, .32], [.13, .32], [.09, .03], [0, .03]], 9, (j) => j > 1 ? '#17181a' : o.farbe); F.kugel('lack', .03, .28, .02, .05, '#f4f1e8', 5); F.kreis(0, 0, .13, -.05, .32); F.schatten(.3, .3, 0, 0, .4); });
/** Kleidungsstück über einer Lehne oder am Boden: weicher Lappen, etwa 40 Dreiecke */
export const jacke = stueck('jackeLehne', { farbe: '#28508f' }, (F, o) => { F.netz('stoff', (i, j) => { const u = i / 5 - .5, v = j / 4; return [u * (.46 - .1 * Math.abs(v - .5)), v < .5 ? .52 + v * .66 + .015 * Math.sin(i * 2) : .85 - (v - .5) * .5, -.2 - (.86 - (v < .5 ? .52 + v * .66 : .85 - (v - .5) * .5)) * -.12 + (v < .5 ? -.035 : .03) + .012 * Math.sin(i * 2.4)]; }, 5, 4, (i, j) => ton(o.farbe, i % 2 ? 1.1 : .85), { beide: true }); });

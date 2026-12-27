// Gemeinsames Werkzeug für Aula, Fundus, Mensa, Küche und Foyers: bewegliche Gruppen mit Raumlicht, eckiger Pfeiler, Stühle, Töne, kleine Dinge.
//   beweg(b, x, y, z, rot, fn, o)   fn(F) zeichnet in eine Form (Vorderseite +z), Rückgabe THREE.Group an ihrem Drehpunkt; o.achse für drehe()
//   klaenge(ctx)                    meldet 'schule-klavier', 'schule-mikro', 'schule-blech' an (rate = Tonhöhe, c' = 1)
//   Takt                            Töne nacheinander, je Bild gefragt: kein Zeitgeber, hört auf, sobald der Raum schläft
import * as THREE from 'three';
import { stueck, setze, Form, eck, ellipse, lage, ton, schattenStoff, BUNT } from './moebel-form.js';
export { stueck, setze, Form, eck, ellipse, lage, ton, BUNT };

export const NORD = 0, WEST = Math.PI / 2, SUED = Math.PI, OST = -Math.PI / 2; // Blickrichtungen (heading) für Möbel
export const BN = Math.PI, BO = Math.PI / 2, BS = 0, BW = -Math.PI / 2;         // dasselbe für Bilder (ry)
export const TINTE = '#17181a';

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

/** eckiger, weiß verputzter Pfeiler mit schwarzer Leiste, b × b, h bis zum Unterzug */
export const saeule = stueck('saeule', { h: 2.8, b: .4 }, (F, o) => { const { h, b } = o; F.box('lack', 0, 0, 0, b + .02, .09, b + .02, '#1b1a1a'); F.box('wand', 0, .09, 0, b, h - .09, b, '#efebe0', { offen: true }); F.kasten(0, 0, b, b, -.05, h, { walkable: false }); F.schatten(b * 1.5, b * 1.5, 0, 0, .5); });

let an = null;
/** eigene Töne der Schule, einmal je Spiel */
export function klaenge(ctx) {
  const A = ctx.audio; if (!A?.register || an === A) return; an = A; const TAU = Math.PI * 2;
  A.register('schule-klavier', { poly: 12, db: -15, ref: 6, max: 60, render: (k) => { const f = 261.63, x = k.modes(2.6, [1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) => { const g = f * n * Math.sqrt(1 + .0004 * n * n), a = .9 / n ** 1.25; return [[g * .9993, a * .55, 2.6 / n ** .55], [g * 1.0009, a * .45, 2.1 / n ** .55]]; })); k.add(x, k.hit(.05, 'lp', 900, .7, .001, .03), 0, .5); return k.fade(x, .002, .3); } }, {});
  A.register('schule-mikro', { db: -20, ref: 7, max: 60, render: (k) => { const x = k.buf(1.5); for (let i = 0; i < 3; i++) k.add(x, k.modes(.18, [[92, 1, .12], [180, .5, .07]]), .05 + i * .2, 1); const p = k.osc(.7, (t) => 1850 + 130 * Math.min(1, t * 5)); k.env(p, (t) => Math.min(1, t * 3) * Math.max(0, 1 - t / .7) * .45); k.add(x, p, .72, 1); return k.fade(x, .002, .05); } }, {});
  A.register('schule-blech', { db: -11, ref: 8, max: 90, render: (k) => { const x = k.buf(3), n = k.lp(k.noise(3, 'b'), 420, .8); k.env(n, (t) => Math.min(1, t * 14) * Math.exp(-t * 1.3) * (.6 + .4 * Math.sin(t * TAU * 5.5) * Math.sin(t * 9))); k.add(x, n, 0, 2.2); k.add(x, k.modes(2.4, [[61, .8, 1.8], [97, .6, 1.5], [143, .5, 1.1], [211, .3, .9], [337, .2, .6]]), .02, .5); return k.fade(x, .01, .3); } }, {});
}
/** Lieder als [Halbton über c', Länge in Schlägen]; null = Pause. Alles gemeinfrei */
export const LIEDER = [
  { name: 'Ode an die Freude', s: .34, n: [[4, 1], [4, 1], [5, 1], [7, 1], [7, 1], [5, 1], [4, 1], [2, 1], [0, 1], [0, 1], [2, 1], [4, 1], [4, 1.5], [2, .5], [2, 2], [4, 1], [4, 1], [5, 1], [7, 1], [7, 1], [5, 1], [4, 1], [2, 1], [0, 1], [0, 1], [2, 1], [4, 1], [2, 1.5], [0, .5], [0, 2]] },
  { name: 'Für Elise', s: .2, n: [[16, 1], [15, 1], [16, 1], [15, 1], [16, 1], [11, 1], [14, 1], [12, 1], [9, 2, -15], [0, 1], [4, 1], [9, 1], [11, 2, -8], [4, 1], [8, 1], [11, 1], [12, 2, -15], [4, 1], [16, 1], [15, 1], [16, 1], [15, 1], [16, 1], [11, 1], [14, 1], [12, 1], [9, 2, -15], [0, 1], [4, 1], [9, 1], [11, 2, -8], [4, 1], [12, 1], [11, 1], [9, 4, -15]] },
  { name: 'Alle meine Entchen', s: .3, n: [[0, 1], [2, 1], [4, 1], [5, 1], [7, 2], [7, 2], [9, 1], [9, 1], [9, 1], [9, 1], [7, 4], [9, 1], [9, 1], [9, 1], [9, 1], [7, 4], [5, 1], [5, 1], [5, 1], [5, 1], [4, 2], [4, 2], [2, 1], [2, 1], [2, 1], [2, 1], [0, 4]] },
];
/** spielt eine Tonfolge auf dem Klavier, im Takt der Bilder */
export class Takt {
  constructor(ctx, pos) { this.ctx = ctx; this.pos = pos; this.lied = null; this.i = 0; this.t = 0; }
  los(l) { this.lied = l; this.i = 0; this.t = .25; } halt() { this.lied = null; }
  update(dt) { const l = this.lied; if (!l) return; this.t -= Math.min(dt, .1); if (this.t > 0) return; const q = l.n[this.i++]; if (!q) { this.lied = null; l.ende?.(); return; } const [h, d, bass] = q; if (h != null) { const A = this.ctx.audio; A?.play?.('schule-klavier', { rate: 2 ** (h / 12), pos: this.pos, vol: .8 }); A?.play?.('schule-klavier', { rate: 2 ** ((bass ?? h - 12) / 12), pos: this.pos, vol: bass == null ? .22 : .45, delay: .001 }); } this.t += d * l.s; }
}
export const ziel = (v, z, dt, tempo) => v < z ? Math.min(z, v + dt * tempo) : Math.max(z, v - dt * tempo);
export const weich = (t) => t * t * (3 - 2 * t);
/** auf dem Platz p Platz nehmen */
export const hinsetzen = (ctx, b, p) => { const [x, z] = b.w(p.x, p.z); ctx.player.sit?.({ x, y: p.y + (p.seat ?? .45) - .45, z, heading: b.a(p.h) }); };
/** Schalenstuhl auf dunkelroten Kufen in sparsam (48 statt 100 Dreiecke), für Räume mit vielen Stühlen; x, z = Sitzmitte wie bei stuhlreihe */
export const sessel = (F, x, y, z, c, g) => { const S = [[.45, .2], [.435, -.12], [.5, -.2], [.84, -.27]]; F.netz('lack', (i, j) => { const u = i - 1, [h, t] = S[j]; return [x + u * (j > 1 ? .2 : .21), y + h + Math.abs(u) * (j < 2 ? .012 : 0), z + t + (j > 1 ? Math.abs(u) * .03 : 0)]; }, 2, 3, (i, j) => ton(c, j === 2 ? .86 : 1), { beide: true, um: true }); for (const s of [-1, 1]) F.schlauch('lack', [[x + s * .2, y + .44, z + .16], [x + s * .2, y + .015, z + .22], [x + s * .2, y + .015, z - .24]], .014, g, 3); };
export const stuehle = stueck('stuehle', { n: 5, abstand: .56, farbe: '#c6c4bc', gestell: '#7a2630' }, (F, o) => { for (let i = 0; i < o.n; i++) { const x = (i - (o.n - 1) / 2) * o.abstand; sessel(F, x, 0, 0, o.farbe, o.gestell); F.platz(x, 0, Math.PI, 'sitz', .45); } const L = o.n * o.abstand; F.kasten(0, -.03, L - .1, .4, -.05, .82); F.schatten(L, .5, 0, 0, .34); });
export const stapel = stueck('stapel', { n: 5 }, (F, o) => { for (let i = 0; i < o.n; i++) sessel(F, 0, i * .085, i * .03, '#c6c4bc', '#7a2630'); F.kasten(0, .06, .42, .6, -.05, .85 + o.n * .08); F.schatten(.44, .6, 0, .05, .4); });
/** Papierkorb, offen */
export const korb = stueck('korb', { farbe: '#33373b' }, (F, o) => { F.dreh('lack', 0, 0, [[.1, 0], [.14, .32], [.13, .32], [.09, .03], [0, .03]], 9, (j) => j > 1 ? '#17181a' : o.farbe); F.kugel('lack', .03, .28, .02, .05, '#f4f1e8', 5); F.kreis(0, 0, .13, -.05, .32); F.schatten(.3, .3, 0, 0, .4); });
/** Kleidungsstück über einer Lehne oder am Boden: weicher Lappen, etwa 40 Dreiecke */
export const jacke = stueck('jackeLehne', { farbe: '#3a4252' }, (F, o) => { F.netz('stoff', (i, j) => { const u = i / 5 - .5, v = j / 4; return [u * (.46 - .1 * Math.abs(v - .5)), v < .5 ? .52 + v * .66 + .015 * Math.sin(i * 2) : .85 - (v - .5) * .5, -.2 - (.86 - (v < .5 ? .52 + v * .66 : .85 - (v - .5) * .5)) * -.12 + (v < .5 ? -.035 : .03) + .012 * Math.sin(i * 2.4)]; }, 5, 4, (i, j) => ton(o.farbe, i % 2 ? 1.1 : .85), { beide: true }); });

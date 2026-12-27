// Hilfen für raum-werk.js, raum-kunst.js und raum-keller.js: Möbel an die Wand stellen, eigene Stücke bauen, bewegliche Teile, Farbsockel, Dampf. Kein Raummodul (keine typen).
//   const Z = new Raum(b, R, H, { ersatz })     Stoffe zusammenlegen, Bodenschatten an
//   Z.an('regal', 'x0', a, o)   Wandmöbel an die Seite, a = z (x0/x1) oder x (z0/z1), o.ab = Abstand · Z.st('sofa', x, z, rot, o, y)   frei · Plätze gehen von selbst an H.platz
//   Z.form(fn, x, z, { rot = π, y })     eigenes Stück aus einer Form; rot π = örtliche Achsen liegen wie im Haus, fn(F) zeichnet um 0,0
//   Z.teil(fn, x, y, z, { rot, achse })  dasselbe als bewegliche Gruppe (y über dem Fußboden) · Z.wand(seite, a, ab) → [x, z, rot]
//   Z.bild(seite, name, a, y, w, h, o) · Z.wechsler(namen, …) → zeige(i) · Z.sockel(farbe, streifen) gemalter Sockel mit Wellenkante um den ganzen Raum
//   Z.tu(x, z, text, fn, r) · Z.ton(name, x, y, z, o) · Z.sag(text, icon) · Z.jedes(fn(dt)) · Z.dampf(x, y, z) → puffe(n) · Z.fertig() = Rückgabe des Moduls
import * as THREE from 'three';
import * as M from './moebel.js';
import { Form, lage, eck, ellipse, ton, BUNT, F_ } from './moebel-form.js';
import { schattenStoff } from './moebel.js';
import { bild, liegend } from './bilder.js';
export { Form, lage, eck, ellipse, ton, BUNT, F_, M, bild, liegend };
export const PI = Math.PI, N = 0, S = PI, W = PI / 2, O = -PI / 2; // Blickrichtungen im Haus: Norden, Süden, Westen, Osten
const DREH = { x0: O, x1: W, z0: S, z1: N }, RY = { x0: PI / 2, x1: -PI / 2, z0: 0, z1: PI };
export const HOLZ = '#c08a52', TON = '#a8674a';

export class Raum {
  constructor(b, R, H, { ersatz = {} } = {}) { this.b = b; this.R = R; this.H = H; this.y = R.y; this.r = b.r; this.lauf = []; this.los = []; b.def('schatten', schattenStoff(), { noShadow: true }); b.ersatz = { papier: 'lack', fliese: 'lack', gold: 'metall', keramik: 'lack', glas: 'lack', ...ersatz }; }
  wahl(L) { return L[this.r() * L.length | 0]; }
  wand(s, a, ab = 0) { const { R } = this; return s === 'x0' ? [R.x0 + ab, a, O] : s === 'x1' ? [R.x1 - ab, a, W] : s === 'z0' ? [a, R.z0 + ab, S] : [a, R.z1 - ab, N]; }
  melde(P) { for (const p of P) this.H.platz({ raum: this.R.id, ...p }); }
  /** Platz ohne Möbel */
  steh(x, z, h, o = {}) { this.H.platz({ raum: this.R.id, art: 'steh', x, y: this.y, z, h, ...o }); }
  st(name, x, z, rot = 0, o = {}, y = 0) { const q = M[name](this.b, x, this.y + y, z, rot, o); this.melde(q.plaetze); return q; }
  an(name, s, a, { ab = 0, y = 0, ...o } = {}) { const [x, z, rot] = this.wand(s, a, ab); return this.st(name, x, z, rot, o, y); }
  form(fn, x = 0, z = 0, { rot = PI, y = 0, koll } = {}) { const F = new Form({ seed: 1 + (this.r() * 9e5 | 0) }); fn(F); const q = M.setze(this.b, F, x, this.y + y, z, rot, { koll }); this.melde(q.plaetze); return q; }
  /** eigenes Wandstück */
  anform(fn, s, a, { ab = 0, y = 0, koll } = {}) { const [x, z, rot] = this.wand(s, a, ab); return this.form(fn, x, z, { rot, y, koll }); }
  /** Form -> bewegliche Gruppe */
  gruppe(F, x, y, z, rot = PI, achse = [0, 1, 0]) {
    const { b } = this, g = new THREE.Group(), T = new Map(); for (const [k, q] of F.T) { const e = b.ersatz[k] ?? k; let t = T.get(e); if (!t) T.set(e, t = { p: [], n: [], c: [], u: [], i: [] }); const n0 = t.p.length / 3; for (const f of 'pncu') for (const v of q[f]) t[f].push(v); for (const v of q.i) t.i.push(v + n0); }
    for (const [k, q] of T) { const B = new THREE.BufferGeometry(); for (const [n, v, s] of [['position', q.p, 3], ['normal', q.n, 3], ['color', q.c, 3], ['uv', q.u, 2]]) B.setAttribute(n, new THREE.Float32BufferAttribute(v, s)); B.setIndex(q.i); const m = new THREE.Mesh(B, b.t(k).m); m.userData.noShadow = true; g.add(m); }
    g.position.set(x, this.y + y, z); g.rotation.y = rot + PI; g.userData.achse = achse; b.extra.push(g); return g;
  }
  teil(fn, x, y, z, { rot = PI, achse } = {}) { const F = new Form({ seed: 3 }); fn(F); return this.gruppe(F, x, y, z, rot, achse); }
  bild(s, name, a, y, w, h, o) { const [x, z] = this.wand(s, a); this.b.bild(name, x, this.y + y, z, RY[s], w, h, o); }
  /** Bild an die Eckschräge des Nordostturms: seite -1 Nordecke, 1 Hofecke */
  schraeg(seite, name, y, w, h, o) { const U = this.R.umriss, [p, q] = seite < 0 ? [U[1], U[2]] : [U[3], U[4]], x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; this.b.bild(name, x, this.y + y, z, seite < 0 ? -PI / 4 : -PI * .75, w, h, o); }
  /** mehrere Bilder an derselben Stelle, eins davon ist zu sehen: zeige(i), i < 0 = keins */
  wechsler(namen, x, y, z, ry, w, h, o = {}) { const L = namen.map((n, i) => { const g = this.teil((F) => bild(F, n, 0, 0, 0, 0, w, h, { ab: .004, ...o }), x, y, z, { rot: ry + PI }); g.visible = i === 0; return g; }); return (i) => { for (let k = 0; k < L.length; k++) L[k].visible = k === i; }; }
  jedes(fn) { this.lauf.push(fn); }
  ton(name, x, y, z, o = {}) { const [X, Z] = this.b.w(x, z), pos = { x: X, y: this.y + y, z: Z }, A = this.H.ctx.audio; return () => A?.play?.(name, { vol: .7, ...o, pos }); }
  sag(text, icon = 'info') { this.H.ctx.ui?.toast?.({ de: text }, { icon }); }
  tu(x, z, text, fn, r = 1.2) { return this.b.tu(x, z, this.y, text, fn, { r }); }
  /** wo steht die Figur (örtlich) */
  figur() { const p = this.H.ctx.player?.pos; return p ? this.b.l(p.x, p.z) : [this.R.x0, this.R.z0]; }
  /** gemalter Wandsockel mit Wellenkante; Fenster und Türen bleiben frei */
  sockel(c, c2, { h = 1.28, k = 'lack', welle = .07 } = {}) {
    const { b, R } = this, P = R.umriss ?? [[R.x0, R.z0], [R.x1, R.z0], [R.x1, R.z1], [R.x0, R.z1]], mx = (R.x0 + R.x1) / 2, mz = (R.z0 + R.z1) / 2, ph = this.r() * 6, d = .006, e = .002;
    for (let i = 0; i < P.length; i++) {
      let p = P[i], q = P[(i + 1) % P.length]; const L = Math.hypot(q[0] - p[0], q[1] - p[1]); let r = [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; if (-r[1] * (mx - p[0]) + r[0] * (mz - p[1]) < 0) { [p, q] = [q, p]; r = [-r[0], -r[1]]; }
      const n = [-r[1], r[0]], u = Math.abs(r[0]) > .98 ? 0 : Math.abs(r[1]) > .98 ? 1 : -1, s = u < 0 ? 'x1' : u ? (Math.abs(p[0] - mx) > 0 && p[0] < mx ? 'x0' : 'x1') : p[1] < mz ? 'z0' : 'z1', at = (t, y, o) => [p[0] + r[0] * t + n[0] * o, this.y + y, p[1] + r[1] * t + n[1] * o];
      const fen = (R.fenster ?? []).filter((f) => f.seite === s && (u >= 0 || !R.K?.fenster || R.K.fenster.some((g) => Math.abs((g.p[0] - p[0]) * n[0] + (g.p[2] - p[1]) * n[1]) < .5 && Math.abs(g.p[1] - (f.y0 + f.y1) / 2) < .06))), tu = (R.tueren ?? []).filter((t) => Math.abs((t.x - p[0]) * n[0] + (t.z - p[1]) * n[1]) < .4), m = Math.ceil(L / .32), H = (t) => h + welle * (Math.sin(t * 1.9 + ph + i) + .5 * Math.sin(t * 4.1 + 2 * ph));
      const deckel = (t0, t1) => { let y = 9; for (const f of fen) for (const w of u < 0 ? [0, 1] : [u]) { const a = [0, 1].map((k) => p[w] + r[w] * (k ? t1 : t0)); if (Math.max(...a) > f.a0 - .1 && Math.min(...a) < f.a1 + .1) y = Math.min(y, f.y0 - this.y - .07); } return y; };
      const kn = new Set(Array.from({ length: m + 1 }, (_, j) => j / m * L)); for (const t of tu) { const w = (t.x - p[0]) * r[0] + (t.z - p[1]) * r[1]; for (const g of [-1, 1]) { const v = w + g * (t.b / 2 + .11); if (v > 0 && v < L) kn.add(v); } } if (u >= 0) for (const f of fen) for (const a of [f.a0 - .1, f.a1 + .1]) { const v = (a - p[u]) * r[u]; if (v > .01 && v < L - .01) kn.add(v); } const K = [...kn].sort((x, y) => x - y);
      for (let j = 1; j < K.length; j++) { const a = K[j - 1], z = K[j], t = (a + z) / 2; if (z - a < .004 || tu.some((o) => Math.abs((o.x - p[0]) * r[0] + (o.z - p[1]) * r[1] - t) < o.b / 2 + .1)) continue; const g = deckel(a + .002, z - .002), y0 = Math.min(g, H(a)), y1 = Math.min(g, H(z)); if (g < .2) continue; b.quad(k, at(a, .1, d), at(z, .1, d), at(z, y1, d), at(a, y0, d), c); const v0 = Math.min(g, H(a) + .09), v1 = Math.min(g, H(z) + .09); if (v0 - y0 > .01 || v1 - y1 > .01) b.quad(k, at(a, y0, d - e), at(z, y1, d - e), at(z, v1, d - e), at(a, v0, d - e), c2); }
    }
  }
  /** Dampf: ein paar Wölkchen, die aufsteigen und dabei wachsen. puffe(n) schickt n los */
  dampf(x, y, z, { n = 5, s = 1, hoch = 1.1, k = 'glas', c = '#ffffff', schub = [0, 0] } = {}) {
    const alt = this.b.ersatz.glas; this.b.ersatz.glas = 'glas'; const F = new Form({ roh: true }); for (const [a, h, e, r] of [[0, 0, 0, .1], [.07, .05, .02, .075], [-.06, .06, .03, .07], [.01, .1, -.05, .065]]) F.kugel(k, a, h, e, r, c, 8); const L = Array.from({ length: n }, () => { const g = this.gruppe(F, x, y, z); g.visible = false; g.userData.t = 9; return g; }); this.b.ersatz.glas = alt; let warte = 0, takt = 0; const y0 = this.y + y;
    this.jedes((dt) => { takt -= dt; if (warte > 0 && takt <= 0) for (const g of L) if (g.userData.t > 1) { g.userData.t = 0; g.visible = true; g.rotation.y = takt * 90 + warte; warte--; takt = .16; break; } for (const g of L) { const t = g.userData.t; if (t > 1) continue; g.userData.t = t + dt * .7; if (t + dt * .7 > 1) { g.visible = false; continue; } const q = s * (.5 + 2.1 * t) * Math.min(1, (1 - t) * 3); g.scale.setScalar(q); g.position.set(x + schub[0] * (1 - (1 - t) ** 2) + Math.sin(t * 5 + g.rotation.y) * .05, y0 + hoch * t, z + schub[1] * (1 - (1 - t) ** 2)); } }); return (m = n) => { warte = Math.min(12, warte + m); };
  }
  fertig() { const L = this.lauf, w = this.los; return { update(dt) { for (let i = 0; i < L.length; i++) L[i](dt); }, weg() { for (const f of w) f(); } }; }
}

// ---------------------------------------------------------------- kleine Dinge für Formen (örtlich, y = Unterkante)
export const hocker = (F, x, z, c = HOLZ, h = .46, g = '#33373b') => { F.dreh('holz', x, z, [[.15, h - .035], [.16, h - .015], [.15, h], [0, h]], 9, c); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .78; F.stab('lack', [x + Math.cos(a) * .17, 0, z + Math.sin(a) * .17], [x + Math.cos(a) * .11, h - .03, z + Math.sin(a) * .11], .014, g, 3); } F.kreis(x, z, .16, -.05, h); F.schatten(.32, .32, x, z, .3); };
export const eimer = (F, x, y, z, c, inhalt, s = 1) => { F.dreh('lack', x, z, [[.1 * s, y], [.135 * s, y + .24 * s], [.125 * s, y + .24 * s], [.118 * s, y + .19 * s], [0, y + .19 * s]], 9, (j) => j > 2 ? inhalt ?? '#2a2c2e' : c); };
export const dose = (F, x, y, z, r, h, c, d = '#c8ccd0', n = 8) => F.dreh('lack', x, z, [[r, y], [r, y + h * .8], [r, y + h], [0, y + h]], n, (j) => j === 0 ? c : d);
export const kiste = (F, x, y, z, w, h, d, c = '#b98d5a', rot = 0) => { F.box('lack', x, y, z, w, h, d, c, { rot }); F.box('lack', x, y + h * .42, z, w + .004, h * .12, d + .004, ton(c, 1.25), { rot, offen: true }); };
/** Tisch mit vier Beinen, Mitte 0,0 */
export const tischplatte = (F, w, d, h, c = HOLZ, g = '#33373b', k = 'holz', x = 0, z = 0) => { F.box(k, x, h - .05, z, w, .05, d, c, { unten: true }); for (const a of [-1, 1]) for (const e of [-1, 1]) F.box('lack', x + a * (w / 2 - .07), 0, z + e * (d / 2 - .07), .055, h - .05, .055, g, { offen: true }); F.klotz(w, d, h, x, z); F.schatten(w, d, x, z, .42); };
/** Glas oder Becher mit Pinseln */
export const pinsel = (F, x, y, z, n = 4, c = '#e8e6de') => { F.dreh('lack', x, z, [[.032, y], [.037, y + .09], [.03, y + .09], [.028, y + .03]], 7, c); for (let i = 0; i < n; i++) { const a = i * 2.4, u = Math.cos(a) * .035, v = Math.sin(a) * .035, h = .2 + F.r() * .06; F.stab('lack', [x, y + .03, z], [x + u, y + h, z + v], .0045, BUNT[i % 9], 3); F.stab('lack', [x + u, y + h, z + v], [x + u * 1.15, y + h + .035, z + v * 1.15], .007, '#3a2a20', 3, .002); } };

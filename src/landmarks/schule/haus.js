// Rohbau der Hundertwasserschule: aus dem massiven Klotz wird ein begehbares Haus. Maße aus plan.js, Fenster aus der Fassade selbst.
//   lauschen(b)          vor der ersten Wand aufrufen: b.wand() schreibt ab jetzt jede Fassade mit, öffnet die Türen aus plan.js und die Stellen, an denen Flure durch eine Fassade laufen (Verbinder, Nordostturm)
//   new Haus(ctx, b, F)  F = Rückgabe von lauschen(). *bauen() legt Räume, Treppen, Kollision und ctx.innen an; .gruppen, .raeume, .oeffnungen, .aussentueren für tueren.js und raeume.js, .stellen (Pfeiler und offene Brandschutztüren an Fluren, [x0, z0, x1, z1, Etage]) für raum-flur.js
// Ein Raum ist hier ein Vieleck mit Boden und Decke. Jede Kante sucht sich ihre Löcher: Türen und Durchgänge aus der Liste, Fenster aus der Fassade dahinter (auf den Raum beschnitten, läuft eines über eine Trennwand, bekommt jeder Raum sein Stück).
import * as THREE from 'three';
import { form, versatz, ton, rgb } from '../lib-hundert.js';
import { Y, ETAGE, LICHT, EINGANG, AX, SUED, NORD, MX, MZ, VERB, TREPPE, AUSSENTUER, DACHTUER, BAUM, RAUM, FLUR, raum, etage, torlinie } from './plan.js';
import { InnenBau } from './stoffe.js';
import { treppenhaus, wendel, treppenmass } from './haus-treppen.js';
import { Tueren } from './tueren.js';
import * as tulpe from './haus-tulpe.js';

const NISCHEN = Object.values(import.meta.glob('./baum.js', { eager: true }))[0]?.nische; // Baumnische von innen (Außenbau)

const R4 = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], klemm = (v, a, b) => Math.max(a, Math.min(b, v)), WAND = '#efebe0', DECKE = '#f5f3ee', SCHWARZ = '#1b1a1a';
const teile = (a, b, d, fest = []) => { const l = [a, b, ...fest.filter((v) => v > a + .02 && v < b - .02)].sort((p, q) => p - q), o = [a]; for (let i = 1; i < l.length; i++) { const g = l[i] - l[i - 1]; if (g < .015) continue; const n = Math.max(1, Math.round(g / d)); for (let k = 1; k <= n; k++) o.push(l[i - 1] + g * k / n); } return o; };
/** Vieleck auf ein Rechteck beschneiden */
function schneide(p, x0, y0, x1, y1) { for (const [ax, v, s] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) { const o = [], in_ = (q) => (q[ax] - v) * s >= -1e-7; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], A = in_(a), B = in_(b); if (A) o.push(a); if (A !== B) { const t = (v - a[ax]) / (b[ax] - a[ax]); o.push(ax ? [a[0] + (b[0] - a[0]) * t, v] : [v, a[1] + (b[1] - a[1]) * t]); } } p = o.filter((q, i) => Math.hypot(q[0] - o[(i + o.length - 1) % o.length][0], q[1] - o[(i + o.length - 1) % o.length][1]) > 1e-4); if (p.length < 3) return []; } return p; }
const kasten = (p) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; };
const inhalt = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(a / 2); };
const achteck = (x, z, r) => Array.from({ length: 8 }, (_, i) => [x + Math.cos((i + .5) * Math.PI / 4) * r, z + Math.sin((i + .5) * Math.PI / 4) * r]);

// ---------------------------------------------------------------- besondere Stellen
export const KUPPEL = [[3.98, 29.83], [3.96, 27.35], [2.19, 25.62], [-.28, 25.64], [-2.01, 27.4], [-2, 29.88], [-.5, 31.35], [2.48, 31.35]]; // Außenkante Achteck
const innen8 = versatz(KUPPEL, -.34).map(([x, z]) => [x, Math.min(z, 31.01)]), K8 = inhaltAussen(innen8) ? innen8 : versatz(KUPPEL, .34).map(([x, z]) => [x, Math.min(z, 31.01)]);
function inhaltAussen(p) { const k = kasten(p); return k[0] > -2.01 && k[2] < 3.98; }
/** Wendeltreppe von der Turmstube in die Sternwarte: Mitte, Halbmesser, Beginn (Winkel) und Drehung */
export const WENDEL = { x: 1.42, z: -26.62, r: .95, a0: Math.PI * .95, dreh: -Math.PI * 1.72, y0: Y[5], y1: 30.33 };
export const WESTAUS = { x0: -20.96, x1: -19.66, z0: 26.4, z1: 28.2, y: 34.4, dach: 34.63 }; // hier kommt ST1 aus dem Dach des Westturms
const NT1Z = -25.7; // Südkante des Nordwest-Treppenturms (verlängert, damit seine Dachtür eine echte ist)

// ================================================================ Fassade mitschreiben
const SONDER = [...AUSSENTUER.map((t) => ({ ...t, art: 'aussen' })), ...DACHTUER.map((t) => ({ ...t, y: t.ziel, art: 'dach' }))];
const GANG = [{ x: -.65, z: 23.54, n: [0, -1], b: 5.52, y: 10, y1: 24.55 }, { x: -2.8755, z: -23.69, n: [0, 1], b: 1.07, y: 10, y1: 24.55, t: .001 }, { x: -.1145, z: -23.69, n: [0, 1], b: 4.45, y: 10, y1: 24.55, t: .001 } /* im Norden stoßen hier bei x = −2,34 zwei Fassadenstücke aneinander: jedes bekommt seinen Teil */, { x: 19.5, z: -25.2, n: [-1, 0], b: 2.36, y: 24.90001, y1: 27.45, t: .0005 }];
export function lauschen(b) {
  const F = { waende: [], tueren: [] }, wand = b.wand, streu = b.streu, boden = b.boden, umriss = (f) => f.pfad ?? form(f.k ?? 'rect', f.w, f.h, f.sg).map(([x, y]) => [x + f.s, y + f.y]);
  b.wand = function (o) {
    const { a, b: e, fenster = [] } = o, L = Math.hypot(e[0] - a[0], e[1] - a[1]), r = [(e[0] - a[0]) / L, (e[1] - a[1]) / L], n = [-r[1], r[0]], alt = fenster.map(umriss), weg = new Set(), liste = [...fenster], neu = [], T = typeof o.top === 'number' ? [[0, o.top], [L, o.top]] : o.top;
    const hoch = (s) => { let i = 1; while (i < T.length - 1 && T[i][0] < s) i++; const [p, q] = [T[i - 1], T[i]]; return p[1] + (q[1] - p[1]) * klemm((s - p[0]) / Math.max(.01, q[0] - p[0]), 0, 1); }, stelle = (D) => { if (n[0] * D.n[0] + n[1] * D.n[1] < .99) return null; const dx = D.x - a[0], dz = D.z - a[1], s = dx * r[0] + dz * r[1]; return Math.abs(dx * n[0] + dz * n[1]) < .45 && s > .3 && s < L - .3 && D.y >= o.y0 - .1 && D.y < hoch(s) - .6 ? s : null; };
    const trifft = (f, s, w, y0, y1) => { const [p, q, u, v] = kasten(umriss(f)); return u > s - w / 2 - .12 && p < s + w / 2 + .12 && v > y0 - .1 && q < y1 + .1; };
    for (const f of liste) if (f.loggia && !f.blind && f.y > 30.5 && a[0] < -17 && e[0] < -17) { delete f.loggia; f.leer = 1; f.tief = .34; } // „Fliegendes Klassenzimmer“: wirklich offen
    const d0 = n[1] < -.99 && Math.abs(a[1] + 26.5) < .02 ? .1 : n[0] > .99 && Math.abs(a[0] - 22.76) < .02 ? .09 : 9; if (d0 < 9) for (const f of liste) f.tief = Math.min(f.tief ?? .24, d0); // dünne Wände: Laibung nicht bis in den Flur
    for (const D of SONDER) {
      const s = stelle(D); if (s == null) continue;
      let f = liste.find((q) => q.tuer === D.id) ?? (D.art === 'dach' ? liste.filter((q) => q.voll && !q.tuer && Math.abs(q.s - s) < 3.4 && Math.abs(q.y - D.y) < 1).sort((p, q) => Math.abs(p.s - s) - Math.abs(q.s - s))[0] : null) ?? liste.find((q) => !q.pfad && trifft(q, s, D.b, D.y, D.y + D.h));
      if (!f) { f = { s, y: D.y, w: D.b, h: D.h, k: 'rect' }; liste.push(f); neu.push(f); } if (!D.haupt) Object.assign(f, { s, y: D.y, w: D.b, h: D.h }); delete f.voll; delete f.blende; delete f.loggia; f.leer = 1; f.tuer = D.id; f.tief ??= Math.min(.24, d0); f.D = D;
    }
    for (const f of liste) if (f.tuer && !f.D) delete f.tuer; // als Tür markiert, aber laut plan.js woanders: bleibt eine gemalte
    for (const G of GANG) { const s = stelle({ ...G, y: Math.max(G.y, o.y0) }); if (s == null) continue; const f = { s, y: G.y, w: G.b, h: G.y1 - G.y, k: 'rect', leer: 1, tief: G.t ?? .012, gang: 1 }; liste.push(f); neu.push(f); }
    for (const f of [...liste]) if (f.tuer || f.gang) for (const q of [...liste]) if (q !== f && !q.tuer && !q.gang && trifft(q, f.s, f.w, f.y, f.y + f.h)) { liste.splice(liste.indexOf(q), 1); weg.add(q); }
    const W = wand.call(this, { ...o, fenster: liste }); if (weg.size) { const T0 = this.T; this.T = new Map(); for (const f of weg) { f.p = umriss(f); this.fenster(f, W.P, W.N, '#fff'); } this.T = T0; } // weggefallene Fenster ins Leere zeichnen: Die Zufallsfolge bleibt, sonst sähe der Rest der Schule anders aus
    const w = { ...W, a, b: e, y0: o.y0, vor: o.vor ?? 0, fenster: liste, loch: alt, durch: liste.filter((f) => f.tuer).map((f) => kasten(f.p)) }; F.waende.push(w); for (const f of liste) if (f.tuer) F.tueren.push({ D: f.D, f, W: w }); return w;
  };
  b.streu = function (W, ...rest) { if (!W.durch?.length) return streu.call(this, W, ...rest); const q = this.quad, L0 = W.P(0, 0); this.quad = function (k, A, B, C, D, ...x) { const s = ((A[0] + C[0]) / 2 - L0[0]) * W.r[0] + ((A[2] + C[2]) / 2 - L0[2]) * W.r[1], y = (A[1] + C[1]) / 2; if (!W.durch.some((d) => s > d[0] - .3 && s < d[2] + .3 && y > d[1] - .3 && y < d[3] + .3)) q.call(this, k, A, B, C, D, ...x); }; streu.call(this, W, ...rest); delete this.quad; };
  // Dachflächen, durch die jetzt ein Raum oder eine Treppe ragt
  const L = [[28.09, K8], [28.09, R4(-20.96, -31.15, -18.16, NT1Z - .34)], [30.33, achteck(.85, -27.44, 2.05)], [34.63, [[WESTAUS.x0, WESTAUS.z0], [WESTAUS.x1, WESTAUS.z0], [WESTAUS.x1, 28.2], [-18.16, 28.2], [-18.16, 31], [WESTAUS.x0, 31]]]];
  b.boden = function (k, pts, y, col, holes, unten) { if (typeof y === 'number' && !unten) { const [x0, z0, x1, z1] = kasten(pts), l = L.filter(([h, p]) => Math.abs(h - y) < .01 && p.every((q) => q[0] > x0 && q[0] < x1 && q[1] > z0 && q[1] < z1)).map((q) => q[1]); if (l.length) holes = [...(holes ?? []), ...l]; } return boden.call(this, k, pts, y, col, holes, unten); };
  F.fertig = () => { delete b.wand; delete b.streu; delete b.boden; }; return F;
}

// ================================================================ Haus
export class Haus {
  constructor(ctx, b, F) { this.ctx = ctx; this.b = b; this.F = F; this.gruppe = new THREE.Group(); this.gruppe.name = 'schule-innen'; this.bau = new Map(); this.gruppen = new Map(); this.raeume = []; this.byId = new Map(); this.kanten = new Map(); this.kol = []; this.stellen = []; this.aussentueren = F.tueren; this.tueren = []; this.treppen = TREPPE.map(treppenmass); this.oeffnungen = this._oeffnungen(); }

  /** Baukasten je Gruppe: 'S1' Trakt + Etage, 'ST1' Treppenhaus */
  B(k) { let B = this.bau.get(k); if (!B) this.bau.set(k, B = new InnenBau(this.ctx, this.b)); return B; }
  q(B, k, A, C, D, E, n, col) { const u = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], v = [E[0] - C[0], E[1] - C[1], E[2] - C[2]], s = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2]; if (Math.abs(s) < 1e-7) return; if (s > 0) B.quad(k, A, C, D, E, col); else B.quad(k, E, D, C, A, col); }
  koerper(pts, y0, y1, o = {}) { const c = this.b.poly3(pts, y0, y1, o); this.kol.push(c); return c; }

  // ---------------------------------------------------------------- Öffnungen in Innenwänden: { ax: 'x'|'z' (Wand steht bei x = c oder z = c), c, d (Dicke), a0, a1, y0, y1, art, tuer }
  _oeffnungen() {
    const O = [], z = (c, d, a0, a1, y0, y1, art, o) => O.push({ ax: 'z', c, d, a0, a1, y0, y1, art, ...o }), x = (c, d, a0, a1, y0, y1, art, o) => O.push({ ax: 'x', c, d, a0, a1, y0, y1, art, ...o });
    for (const R of RAUM) for (const T of R.tueren) { const y0 = R.y, y1 = R.y + T.h, o = { tuer: { ...T, R } }; if (T.n[1]) z(T.z, .24, T.x - T.b / 2, T.x + T.b / 2, y0, y1, 'tuer', o); else x(T.x, .2, T.z - T.b / 2, T.z + T.b / 2, y0, y1, 'tuer', o); }
    for (let e = 0; e < 4; e++) { const y = Y[e], h = y + 2.62; z(23.88, 0, VERB.x0, VERB.x1, y, h, 'gang'); z(-24.03, 0, VERB.x0, VERB.x1, y, h, 'gang'); z(14.5, 0, -.54, 1.99, y, h, 'gang'); z(-14.67, 0, -.54, 1.99, y, h, 'gang'); x(-.64, .2, 7.35, 9.4, y, h, 'gang'); x(-.64, .2, -9.6, -7.55, y, h, 'gang'); if (e > 1) x(-.64, .2, -1.2, 1, y, h, 'gang'); }
    for (const [F, S] of [[SUED, 1], [NORD, -1]]) {
      const c = F.flur - S * 0, g = c, foy = [[-3.56, -.76], [2.45, 5.25]]; for (const [a0, a1] of foy) { z(g, .24, a0, a1, Y[4], Y[4] + LICHT, 'gang'); z(g, .24, a0 + .2, a1 - .2, Y[1], Y[1] + 2.5, 'galerie'); }
      const e = F.aussen, u = (t) => S > 0 ? [t, e - .05] : [e + .05, -t]; for (const [cx, d] of [[-.66, .2], [2.35, .2]]) x(cx, d, ...u(29.56), EINGANG, EINGANG + 2.5, 'gang');
    }
    for (const D of [...AUSSENTUER, ...DACHTUER]) { const y0 = D.ziel ?? D.y, d = D.haupt ? .1 : .04, y1 = y0 + D.h + (D.haupt ? .12 : .03), o = { D, weit: .75 }; if (D.n[1]) z(D.z, 0, D.x - D.b / 2 - d, D.x + D.b / 2 + d, y0, y1, 'aussen', o); else x(D.x, 0, D.z - D.b / 2 - d, D.z + D.b / 2 + d, y0, y1, 'aussen', o); }
    for (const t of this.treppen) if (t.trakt !== 'M') for (let e = t.von; e <= Math.min(t.bis, 6); e++) if (!(e === 5 && t.stube)) z(t.zA, 0, t.x0, t.x1, Y[e], Y[e] + LICHT, 'treppe'); // Treppenhäuser sind zum Flur ganz offen
    return O;
  }
  /** Löcher einer Raumkante p0 -> p1 (von innen gesehen links nach rechts), n zeigt in den Raum: [{ p: [[s,y],…], rect, tief, art, f?, o? }] */
  loecher(p0, p1, n, y0, y1, o = {}) {
    const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), r = [(p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L], H = [], S = (x, z) => (x - p0[0]) * r[0] + (z - p0[1]) * r[1], gerade = Math.abs(r[0]) < .01 ? 'x' : Math.abs(r[1]) < .01 ? 'z' : null;
    for (const O of this.oeffnungen) {
      if (O.art === 'aussen') { O.t ??= this.F.tueren.find((q) => q.D.id === O.D.id); if (!O.t) continue; }
      if (O.art === 'aussen' && Math.abs(n[0] * O.D.n[0] + n[1] * O.D.n[1] + 1) > .02) continue; if (O.ax !== gerade && !(O.art === 'aussen')) continue; if (O.ax !== gerade) continue;
      const v = O.ax === 'x' ? p0[0] : p0[1], ab = O.art === 'aussen' ? (O.c - v) * -(O.ax === 'x' ? n[0] : n[1]) : Math.abs(v - O.c); if (ab < -.02 || ab > (O.weit ?? O.d / 2 + .03)) continue;
      let a = O.ax === 'x' ? S(p0[0], O.a0) : S(O.a0, p0[1]), c = O.ax === 'x' ? S(p0[0], O.a1) : S(O.a1, p0[1]); if (a > c) [a, c] = [c, a]; a = Math.max(0, a); c = Math.min(L, c); const u = Math.max(y0, O.y0), w = Math.min(y1, O.y1); if (c - a < .06 || w - u < .3) continue;
      const T = O.t, W = T?.W, P = W?.P(0, 0), at = T ? -((P[0] - p0[0]) * n[0] + (P[2] - p0[1]) * n[1]) : 0; H.push({ p: [[a, u], [c, u], [c, w], [a, w]], k: [a, u, c, w], rect: true, art: O.art, o: O, tor: T ? T.f.p.map(([s, y]) => [S(P[0], P[2]) - s, y]) : null, tief: T ? Math.max(.004, at - T.f.tief) : O.d / 2, ganz: a < .01 && c > L - .01 && w > y1 - .02 });
    }
    if (o.fenster !== false) for (const W of this.F.waende) {
      if (W.n[0] * n[0] + W.n[1] * n[1] > -.985) continue; const P = W.P(0, 0), ab = -((P[0] - p0[0]) * n[0] + (P[2] - p0[1]) * n[1]); if (ab < .02 || ab > (o.weit ?? .8)) continue; const s0 = S(P[0], P[2]), sL = s0 - W.L; if (s0 < .2 || sL > L - .2 || W.y0 > y1) continue;
      for (const f of W.fenster) {
        if (f.tuer || f.gang || f.voll || f.loggia) continue; const p = schneide(f.p.map(([s, y]) => [s0 - s, y]).reverse(), .05, y0 + .04, L - .05, y1 - .04); if (p.length < 3) continue; const k = kasten(p); if (k[2] - k[0] < .24 || k[3] - k[1] < .24) continue;
        if (H.some((q) => q.rect && q.k[0] < k[2] + .06 && q.k[2] > k[0] - .06 && q.k[1] < k[3] + .06 && q.k[3] > k[1] - .06)) continue; H.push({ p, k, art: 'fenster', f, W, tief: Math.max(.03, ab - (f.leer ? f.tief ?? .24 : (f.tief ?? .24) - .02)), ab });
      }
    }
    return { H, L, r };
  }

  // ---------------------------------------------------------------- Flächen
  /** Wand von innen: Raster (für das Eckenlicht) mit Löchern. oben(s) = schräge Oberkante über y1 */
  wandflaeche(B, p0, r, n, L, y0, y1, H, { k = 'wand', col = WAND, oben, knick = [] } = {}) {
    const P = (s, y, o = 0) => [p0[0] + r[0] * s + n[0] * o, y, p0[1] + r[1] * s + n[1] * o], N = [n[0], 0, n[1]]; if (H.some((h) => h.ganz)) return P;
    const re = H.filter((h) => h.rect), fo = H.filter((h) => !h.rect), sl = teile(0, L, 1.5, [.28, L - .28, ...knick, ...re.flatMap((h) => [h.k[0], h.k[2]]), ...fo.flatMap((h) => [h.k[0] - .02, h.k[2] + .02])]), yl = teile(y0, y1, 1.1, [y0 + .24, y1 - .24, ...re.flatMap((h) => [h.k[1], h.k[3]]), ...fo.flatMap((h) => [h.k[1] - .02, h.k[3] + .02])]), nah = (l, v) => l.reduce((a, q, i) => Math.abs(q - v) < Math.abs(l[a] - v) ? i : a, 0);
    const G = fo.map((h) => ({ i0: nah(sl, h.k[0] - .02), i1: nah(sl, h.k[2] + .02), j0: nah(yl, h.k[1] - .02), j1: nah(yl, h.k[3] + .02), h: [h] })); for (const g of G) { if (sl[g.i0] > g.h[0].k[0] - .004) g.i0 = Math.max(0, g.i0 - 1); if (sl[g.i1] < g.h[0].k[2] + .004) g.i1 = Math.min(sl.length - 1, g.i1 + 1); if (yl[g.j0] > g.h[0].k[1] - .004) g.j0 = Math.max(0, g.j0 - 1); if (yl[g.j1] < g.h[0].k[3] + .004) g.j1 = Math.min(yl.length - 1, g.j1 + 1); }
    for (let neu = true; neu;) { neu = false; for (let i = 0; i < G.length && !neu; i++) for (let j = i + 1; j < G.length; j++) { const a = G[i], b = G[j]; if (a.i0 < b.i1 && b.i0 < a.i1 && a.j0 < b.j1 && b.j0 < a.j1) { G[i] = { i0: Math.min(a.i0, b.i0), i1: Math.max(a.i1, b.i1), j0: Math.min(a.j0, b.j0), j1: Math.max(a.j1, b.j1), h: [...a.h, ...b.h] }; G.splice(j, 1); neu = true; break; } } }
    for (let i = 1; i < sl.length; i++) for (let j = 1; j < yl.length; j++) { const s = (sl[i] + sl[i - 1]) / 2, y = (yl[j] + yl[j - 1]) / 2; if (re.some((h) => s > h.k[0] && s < h.k[2] && y > h.k[1] && y < h.k[3]) || G.some((g) => i > g.i0 && i <= g.i1 && j > g.j0 && j <= g.j1)) continue; B.quad(k, P(sl[i - 1], yl[j - 1]), P(sl[i], yl[j - 1]), P(sl[i], yl[j]), P(sl[i - 1], yl[j]), col); }
    for (const g of G) { const u = []; for (let i = g.i0; i < g.i1; i++) u.push([sl[i], yl[g.j0]]); for (let j = g.j0; j < g.j1; j++) u.push([sl[g.i1], yl[j]]); for (let i = g.i1; i > g.i0; i--) u.push([sl[i], yl[g.j1]]); for (let j = g.j1; j > g.j0; j--) u.push([sl[g.i0], yl[j]]); B.poly(k, u, g.h.map((h) => h.p), (s, y) => P(s, y), N, col); }
    if (oben) for (let i = 1; i < sl.length; i++) { const a = oben(sl[i - 1] + 1e-4), b = oben(sl[i] - 1e-4); if (a > y1 + .01 || b > y1 + .01) B.quad(k, P(sl[i - 1], y1), P(sl[i], y1), P(sl[i], Math.max(b, y1 + .001)), P(sl[i - 1], Math.max(a, y1 + .001)), col); }
    return P;
  }
  /** Laibung, Rahmen, Sprossen, Fensterbank, Heizkörper bzw. Türlaibung */
  laibungen(B, P, n, r, H, y0, km = (k) => k) {
    const N = [n[0], 0, n[1]], R = [r[0], 0, r[1]], neg = (v) => v.map((q) => -q), mal = (k, ...x) => { if (km(k)) this.q(B, km(k), ...x); };
    for (const h of H) {
      const [a, u, c, w] = h.k, t = h.tief; if (h.ganz && t < .01) continue;
      if (h.tor && km('lack')) { const k = kasten(h.tor), o = -t + .008; if (k[2] - k[0] > .3) B.poly(km('lack'), [[a, u - .04], [c, u - .04], [c, w], [a, w]], [h.tor.map(([s, y]) => [klemm(s, a + .006, c - .006), klemm(y, u - .03, w - .006)])], (s, y) => P(s, y, o), N, SCHWARZ); }
      if (h.rect) { if (t < .01) continue; const wl = '#e9e6de'; mal('wand', P(a, u), P(a, w), P(a, w, -t), P(a, u, -t), R, wl); mal('wand', P(c, u), P(c, w), P(c, w, -t), P(c, u, -t), neg(R), wl); mal('wand', P(a, w), P(c, w), P(c, w, -t), P(a, w, -t), [0, -1, 0], wl); mal('platten', P(a, u + .004, .012), P(c, u + .004, .012), P(c, u + .004, -t - .012), P(a, u + .004, -t - .012), [0, 1, 0], '#6b6d70'); continue; }
      const p = h.p, m = p.length; let mx = 0, my = 0; for (const q of p) { mx += q[0] / m; my += q[1] / m; } const f = h.f, g = f.leer ? t : t + .01;
      for (let i = 0; i < m; i++) { const q = p[i], s = p[(i + 1) % m], d = [s[0] - q[0], s[1] - q[1]], l = Math.hypot(...d); if (l < 1e-3) continue; const nn = [-d[1] / l, d[0] / l], vz = (mx - q[0]) * nn[0] + (my - q[1]) * nn[1] > 0 ? 1 : -1; mal('wand', P(...q), P(...s), P(...s, -g), P(...q, -g), [R[0] * nn[0] * vz, nn[1] * vz, R[2] * nn[0] * vz], '#f3f1ea'); }
      if (!f.leer) { // Rahmen von innen: schwarz, obere Ecken rund
        const o = -t + .035, bw = c - a, bh = w - u, eckig = m === 4 && p.every(([x, y]) => Math.min(x - a, c - x) < .01 && Math.min(y - u, w - y) < .01) /* schräge Fenster (tilt, band) bekommen ihren eigenen Umriss */, runde = form(f.k === 'round' ? 'round' : bw > .5 && bh > .5 && eckig ? 'rr' : 'rect', 1, 1), q = eckig && f.k !== 'round' ? runde.map(([x, y]) => [(a + c) / 2 + x * (bw - .13), u + .065 + y * (bh - .13)]) : versatz(p, -.065), rc = f.gitter ?? SCHWARZ; if (km('lack')) B.poly(km('lack'), p, [q], (s, y) => P(s, y, o), N, rc); const e = .028, [nx, ny] = f.m ?? [Math.max(1, Math.round(bw / .75)), bh > 1.1 ? 2 : 1];
        const spann = (v, ax) => { let lo = 1e9, hi = -1e9; for (let i = 0; i < q.length; i++) { const A = q[i], C = q[(i + 1) % q.length], x = A[ax] - v, y = C[ax] - v; if (x * y <= 0 && x !== y) { const k = A[1 - ax] + (C[1 - ax] - A[1 - ax]) * x / (x - y); lo = Math.min(lo, k); hi = Math.max(hi, k); } } return hi > lo ? [lo, hi] : null; };
        const nX = f.gitter ? nx : Math.min(nx, Math.max(1, Math.round(bw / .8))); for (let i = 1; i < nX; i++) { const v = a + bw * i / nX, k = spann(v, 0); if (k) mal('lack', P(v - e, k[0], o - .005), P(v + e, k[0], o - .005), P(v + e, k[1], o - .005), P(v - e, k[1], o - .005), N, rc); } for (let i = 1; i < ny; i++) { const v = u + bh * (ny === 2 ? .68 : i / ny), k = spann(v, 1); if (k) mal('lack', P(k[0], v - e, o - .008), P(k[1], v - e, o - .008), P(k[1], v + e, o - .008), P(k[0], v + e, o - .008), N, rc); }
        if (f.blende) { const k = spann(w - bh * (f.bh ?? .6) * .5, 1) ?? [a, c]; mal('stoff', P(k[0], w - bh * (f.bh ?? .6), o - .02), P(k[1], w - bh * (f.bh ?? .6), o - .02), P(k[1], w - .05, o - .02), P(k[0], w - .05, o - .02), N, ton(f.blende, .9)); }
      }
      const flach = Math.abs(p.reduce((s, q) => s + (Math.abs(q[1] - u) < .02 ? 1 : 0), 0)) > 1; if (h.kahl) continue;
      if (flach && u - y0 > .35 && km('lack')) { const l = c - a + .1, s = (a + c) / 2, C = P(s, u, .07 - g / 2); B.box(km('glatt'), C[0], u - .035, C[2], l, .04, g + .14, '#dcdad3', { rot: Math.atan2(-r[1], r[0]), unten: true }); }
      if (flach && u - y0 > .62 && c - a > .95 && km('lack') && !f.leer) this.heizung(B, P, r, (a + c) / 2, y0 + .13, Math.min(c - a - .1, 2.2), Math.min(.56, u - y0 - .24));
    }
  }
  /** weißer Rippenheizkörper */
  heizung(B, P, r, s, y, b, h) { const n = Math.max(5, Math.round(b / .115)), t = b / n, rot = Math.atan2(-r[1], r[0]), w = '#eceae4'; for (let i = 0; i < n; i++) { const c = P(s - b / 2 + (i + .5) * t, y, .1); B.box('lack', c[0], y, c[2], t * .58, h, .11, w, { rot }); } for (const q of [.05, h - .09]) { const c = P(s, y, .1); B.box('lack', c[0], y + q, c[2], b, .035, .05, ton(w, .9), { rot, unten: true }); } const c = P(s + b / 2 + .03, y, .1); B.box('lack', c[0], y + .03, c[2], .05, .05, .05, '#b9b6ae', { rot }); }
  /** Boden oder Decke als Raster, auf das Vieleck beschnitten, mit rechteckigen Löchern */
  flaeche(B, k, pts, y, col, { unten = false, loch = [], d = 1.7 } = {}) {
    const [x0, z0, x1, z1] = kasten(pts), xs = teile(x0, x1, d, [x0 + .3, x1 - .3, ...loch.flatMap((q) => [q[0], q[2]])]), zs = teile(z0, z1, d, [z0 + .3, z1 - .3, ...loch.flatMap((q) => [q[1], q[3]])]), f = typeof y === 'function' ? y : () => y, N = [0, unten ? -1 : 1, 0], ganz = pts.length === 4 && Math.abs(inhalt(pts) - (x1 - x0) * (z1 - z0)) < .01;
    for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) { const mx = (xs[i] + xs[i - 1]) / 2, mz = (zs[j] + zs[j - 1]) / 2; if (loch.some((q) => mx > q[0] && mx < q[2] && mz > q[1] && mz < q[3])) continue; const p = ganz ? R4(xs[i - 1], zs[j - 1], xs[i], zs[j]) : schneide(pts, xs[i - 1], zs[j - 1], xs[i], zs[j]); if (p.length < 3) continue; const V = p.map(([a, c]) => [a, f(a, c), c]); if (p.length === 4) this.q(B, k, ...V, N, col); else for (let t = 1; t < p.length - 1; t++) this.q(B, k, V[0], V[t], V[t + 1], V[t + 1], N, col); }
  }
  /** Leuchte: 'lang' Rasterleuchte (Klasse, Flur), 'rund' flache Opalleuchte (Treppe, Verbinder, Foyer). dreh = liegt in z-Richtung */
  leuchte(B, x, y, z, art = 'rund', dreh = 0) {
    if (art === 'rund') { B.dreh('glatt', x, z, [[.21, y - .07], [.225, y]], 12, '#dcdbd6'); this.scheibe(B, 'lampe', x, y - .07, z, .205, '#fff7ea'); return; }
    B.box('glatt', x, y - .07, z, dreh ? .3 : 1.24, .07, dreh ? 1.24 : .3, '#dcdbd6'); const a = dreh ? .125 : .595, c = dreh ? .595 : .125, sock = B.sock; B.sock = { z: -3, y }; this.q(B, 'lampe', [x - a, y - .073, z - c], [x + a, y - .073, z - c], [x + a, y - .073, z + c], [x - a, y - .073, z + c], [0, -1, 0], '#fff9ef'); B.sock = sock;
  }
  scheibe(B, k, x, y, z, r, col, unten = true, n = 12) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, c = (i + 1) / n * 6.2832; this.q(B, k, [x, y, z], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(c) * r, y, z + Math.sin(c) * r], [x + Math.cos(c) * r, y, z + Math.sin(c) * r], [0, unten ? -1 : 1, 0], col); } }

  // ---------------------------------------------------------------- Kollision
  /** Wandstück merken: gleiche Wand von zwei Räumen oder über mehrere Etagen wird ein Körper. frei: Lücken [[a0,a1],…] entlang der Achse */
  kante(p0, p1, n, y0, y1, frei = [], o = {}) {
    const r0 = Math.abs(p1[0] - p0[0]), r1 = Math.abs(p1[1] - p0[1]), ax = r0 < .05 ? 'x' : r1 < .05 ? 'z' : null, vz = ax === 'x' ? -n[0] : -n[1];
    if (!ax) { const k = [p0, p1].flat().map((v) => v.toFixed(2)).join(), l = this.kanten.get(k) ?? { schief: [p0, p1, n], st: [] }; l.st.push([0, 1, y0, y1]); this.kanten.set(k, l); return; }
    const v = ax === 'x' ? p0[0] : p0[1], mitten = ax === 'x' ? [...AX, MX[1], MX[2], MX[3], tulpe.NISCHE.x] : [SUED.flur, NORD.flur, MZ[1], MZ[2], MZ[3], 1.2, -1.4, tulpe.NISCHE.z], c = o.aussen ? null : mitten.find((m) => (m - v) * vz > .02 && (m - v) * vz < .135), a = c == null ? Math.min(v, v + vz * .34) : c - Math.abs(c - v), b = c == null ? Math.max(v, v + vz * .34) : c + Math.abs(c - v);
    let s = ax === 'x' ? [p0[1], p1[1]] : [p0[0], p1[0]]; if (s[0] > s[1]) s = [s[1], s[0]]; let st = [[s[0] - .1, s[1] + .1]]; for (const [f0, f1] of frei.map(([u, w]) => [u < s[0] + .02 ? u - .2 : u, w > s[1] - .02 ? w + .2 : w])) st = st.flatMap(([u, w]) => f1 <= u || f0 >= w ? [[u, w]] : [[u, f0], [f1, w]].filter((q) => q[1] - q[0] > .03));
    const k = `${ax}|${a.toFixed(2)}|${b.toFixed(2)}`, l = this.kanten.get(k) ?? { ax, a, b, aussen: c == null, st: [] }; for (const q of st) l.st.push([q[0], q[1], y0, y1]); this.kanten.set(k, l);
  }
  _kantenBauen() {
    for (const l of this.kanten.values()) {
      if (l.schief) { const [p, q, n] = l.schief, y0 = Math.min(...l.st.map((s) => s[2])), y1 = Math.max(...l.st.map((s) => s[3])); this.koerper([p, q, [q[0] - n[0] * .34, q[1] - n[1] * .34], [p[0] - n[0] * .34, p[1] - n[1] * .34]], y0 < 13.1 ? 7 : y0, y1, { kind: 'wand' }); continue; }
      // je Höhenband die Strecken vereinen, dann gleiche Strecken übereinander
      const ys = new Map(); for (const [a, b, y0, y1] of l.st) { const k = y0.toFixed(2) + y1.toFixed(2); if (!ys.has(k)) ys.set(k, { y0, y1, s: [] }); ys.get(k).s.push([a, b]); }
      const teil = []; for (const t of ys.values()) { t.s.sort((a, b) => a[0] - b[0]); const u = []; for (const s of t.s) if (u.length && s[0] < u.at(-1)[1] + .02) u.at(-1)[1] = Math.max(u.at(-1)[1], s[1]); else u.push([...s]); for (const s of u) teil.push({ a: s[0], b: s[1], y0: t.y0, y1: t.y1 }); }
      teil.sort((a, b) => a.y0 - b.y0); for (let i = 0; i < teil.length; i++) for (let j = teil.length - 1; j > i; j--) { const p = teil[i], q = teil[j]; if (Math.abs(p.a - q.a) < .03 && Math.abs(p.b - q.b) < .03 && q.y0 < p.y1 + .03 && q.y1 > p.y0 - .03) { p.y0 = Math.min(p.y0, q.y0); p.y1 = Math.max(p.y1, q.y1); teil.splice(j, 1); j = teil.length; } }
      for (const t of teil) { const y0 = l.aussen && t.y0 < 13.1 ? 7 : t.y0; this.koerper(l.ax === 'x' ? R4(l.a, t.a, l.b, t.b) : R4(t.a, l.a, t.b, l.b), y0, t.y1, { kind: 'wand' }); }
    }
  }
  /** Decke aus Rechtecken um Löcher [[x0,z0,x1,z1],…] */
  platte(x0, z0, x1, z1, y0, y1, loch = [], o = {}) {
    const xs = [...new Set([x0, x1, ...loch.flatMap((q) => [q[0], q[2]])])].filter((v) => v >= x0 && v <= x1).sort((a, b) => a - b), S = []; for (let i = 1; i < xs.length; i++) { const m = (xs[i] + xs[i - 1]) / 2; let st = [[z0, z1]]; for (const q of loch) if (m > q[0] && m < q[2]) st = st.flatMap(([a, b]) => q[3] <= a || q[1] >= b ? [[a, b]] : [[a, q[1]], [q[3], b]].filter((t) => t[1] - t[0] > .01)); const k = st.flat().map((v) => v.toFixed(2)).join(); if (S.length && S.at(-1).k === k) S.at(-1).x1 = xs[i]; else S.push({ k, x0: xs[i - 1], x1: xs[i], st }); }
    for (const s of S) for (const [a, b] of s.st) this.koerper(R4(s.x0, a, s.x1, b), y0, y1, { walkable: true, kind: 'solid', ...o });
  }

  // ---------------------------------------------------------------- Räume
  _liste() {
    const S = [], KLASSE = { wc: 1, kueche: 1 }, fuss = (e, typ, i) => { const E = ETAGE[Math.min(e, 5)]; return KLASSE[typ] ? ['fliese', '#d9d6cc'] : typ === 'aula' ? ['boden', '#7f97a4'] /* belegt: glänzend graublau */ : e < 2 ? ['platten', ton(E.boden, 1.35 + (i % 3 - 1) * .12)] : ['boden', ton(E.boden, [1, .82, 1.12, .93, 1.05][i % 5])]; };
    RAUM.forEach((R, i) => {
      if (R.typ === 'loggia' || R.typ === 'sternwarte') return; const o = { id: R.id, R, pts: R.umriss ?? R4(R.x0, R.z0, R.x1, R.z1), y: R.y, h: R.h, etage: R.etage, trakt: R.trakt, art: R.typ === 'foyer' ? 'foyer' : R.typ === 'galerie' ? 'flur' : 'raum', fuss: fuss(R.etage, R.typ, i) };
      if (R.sheddach) { const q = R.sheddach, w = R.id[2] === 'W', y = 24.18; o.decke = w ? [[R.x0, y], [q.x0, y], [q.x0 + .2, q.y0], [R.x1, q.y0 + (q.y1 - q.y0) * (R.x1 - q.x0) / (q.x1 - q.x0)]] : [[R.x0, q.y0 + (q.y1 - q.y0) * (R.x0 - q.x0) / (q.x1 - q.x0)], [q.x1 - .2, q.y1], [q.x1, y], [R.x1, y]]; o.shed = w ? [q.x0 + .2, 1] : [q.x1 - .2, -1]; }
      if (R.typ === 'bigband') tulpe.anlegen(o); S.push(o);
    });
    for (const f of FLUR) { const E = ETAGE[Math.min(f.etage, 5)], z = f.trakt === 'M' ? [-14.67, 14.5] : [f.z0, f.z1]; S.push({ id: f.id, F: f, pts: R4(f.x0, z[0], f.x1, z[1]), y: f.y, h: f.h, etage: f.etage, trakt: f.trakt === 'V' ? f.id[1] : f.trakt, art: 'flur', fuss: f.etage < 2 ? ['platten', ton(E.boden, 1.3)] : ['boden', E.boden] }); }
    for (const e of [2, 3]) S.push({ id: 'LM' + e, pts: R4(-3.54, -1.3, -.74, 1.1), y: Y[e], h: LICHT, etage: e, trakt: 'M', art: 'flur', fuss: ['boden', ETAGE[e].boden] });
    // Türme: Turmstube unter der Sternwarte (NT2 kommt hier heraus), Kuppelraum (ST2), Auslauf des Nordwestturms (NT1)
    const loch = (id) => { const t = this.treppen.find((q) => q.id === id), a = t.zA + t.s * t.tn, c = t.zE; return [t.x0, Math.min(a, c), t.x1, Math.max(a, c)]; };
    S.push({ id: 'NT2o', pts: R4(-2, -31.12, 3.68, -24.03) /* 3 cm vor der Brüstungsrückseite der Fassade */, y: Y[5], h: 2.2, etage: 5, trakt: 'N', art: 'flur', fuss: ['holz', '#a9814f'], loch: [loch('NT2')], deckenloch: achteck(WENDEL.x, WENDEL.z, WENDEL.r + .06), glatt: true });
    S.push({ id: 'ST2o', pts: [...K8].reverse(), y: Y[5], h: 2.85, etage: 5, trakt: 'S', art: 'flur', fuss: ['holz', '#a9814f'], loch: [loch('ST2')], kuppel: true });
    S.push({ id: 'NT1o', pts: R4(-20.96, -27.21, -18.16, NT1Z - .34), y: Y[5], h: 2.35, etage: 5, trakt: 'N', art: 'flur', fuss: ['platten', '#55575b'], ohne: 'z0' });
    return S;
  }
  *bauen() {
    const S = this.spaces = this._liste(), umlauf = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a > 0; }; for (const s of S) if (!umlauf(s.pts)) s.pts = s.pts.slice().reverse();
    for (const s of S) { this._raum(s); yield; if (s.R?.baum && NISCHEN) { const B = this.B(s.trakt + s.etage); B.K = s.K; yield* NISCHEN(B, s.R.baum); for (const c of B.kol.splice(0)) this.kol.push(this.ctx.world.addCollider(c)); } }
    for (const t of this.treppen) { yield* treppenhaus(this, t); yield; }
    wendel(this, WENDEL); yield; this._sternwarte(); this._loggia(); yield; this._westausgang(); this._simse(); yield; yield* this._durchgaenge();
    this._kantenBauen(); yield; this._decken(); yield; this._klima(); this.tore = new Tueren(this.ctx, this.b, this); this.tore.rahmen(); yield;
    for (const [k, B] of this.bau) { const g = yield* B.fertigS('schule-' + k); g.visible = false; this.gruppen.set(k, g); this.gruppe.add(g); yield; } this.bau.clear();
  }
  _raum(s) {
    const { pts, y, h, etage: e } = s, B = this.B(s.trakt + e), K = { box: kasten(pts), y, h: s.decke ? 5.4 : h, fenster: [], lampen: [], grund: [s.art === 'flur' ? .2 : .24, .22] }, [x0, z0, x1, z1] = K.box, w = x1 - x0, d = z1 - z0, R = s.R, flur = s.art !== 'raum', gang = s.F && s.F.trakt !== 'V' && e < 5; s.K = K; if (R) { R.K = K; R.fenster = []; R.E = ETAGE[Math.min(e, 5)]; this.raeume.push(R); this.byId.set(R.id, s); }
    const kan = pts.map((p, i) => { const q = pts[(i + 1) % pts.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L]; return { p, q, n, ohne: s.ohne === 'z0' && n[1] > .9, ...this.loecher(p, q, n, y, y + h) }; });
    if (s.shed) { const [x, v] = s.shed, p = v > 0 ? [x, z1] : [x, z0], q = v > 0 ? [x, z0] : [x, z1]; kan.push({ p, q, n: [v, 0], hoch: [24.18, 26.6], ...this.loecher(p, q, [v, 0], 24.18, 26.58) }); }
    s.tor = kan.flatMap((k) => k.H.filter((q) => q.art === 'fenster' || q.art === 'aussen').map((q) => torlinie(k.p, k.r, q.k)));
    const seite = (n) => Math.abs(n[1]) > .8 ? n[1] > 0 ? 'z0' : 'z1' : n[0] > 0 ? 'x0' : 'x1';
    for (const k of kan) for (const q of k.H) if (q.art === 'fenster' || q.art === 'aussen') { const mitte = (q.k[0] + q.k[2]) / 2, my = (q.k[1] + q.k[3]) / 2, A = (q.k[2] - q.k[0]) * (q.k[3] - q.k[1]); if (q.art === 'fenster') { const g = this._gelaende(k, q); K.fenster.push({ p: [k.p[0] + k.r[0] * mitte - k.n[0] * .1, my, k.p[1] + k.r[1] * mitte - k.n[1] * .1], n: k.n, A: Math.max(.2, A * (1 - .7 * g)) }); if (R && !k.hoch) { const u = Math.abs(k.r[0]) > .7 ? 0 : 1, a = k.p[u] + k.r[u] * q.k[0], c = k.p[u] + k.r[u] * q.k[2]; R.fenster.push({ seite: seite(k.n), a0: +Math.min(a, c).toFixed(3), a1: +Math.max(a, c).toFixed(3), y0: +q.k[1].toFixed(3), y1: +q.k[3].toFixed(3) }); } } }
    // Leuchten
    if (s.fuss8) tulpe.vor(this, s); const L = [], yd = s.decke ? (x) => { const D = s.decke; let i = 1; while (i < D.length - 1 && D[i][0] < x) i++; const [a, b] = [D[i - 1], D[i]]; return a[1] + (b[1] - a[1]) * klemm((x - a[0]) / (b[0] - a[0]), 0, 1); } : () => y + h;
    if (s.kuppel) L.push(); else if (s.leuchten) L.push(...s.leuchten); else if (s.art === 'foyer') for (const t of [.3, .75]) L.push([(x0 + x1) / 2, y + h, z0 + d * t, 'rund']); else if (flur) { const lang = Math.max(w, d), n = Math.max(1, Math.round(lang / 3.6)); for (let i = 0; i < n; i++) { const t = (i + .5) / n; L.push(w > d ? [x0 + w * t, y + h, (z0 + z1) / 2, gang ? 'lang' : 'rund', 0] : [(x0 + x1) / 2, y + h, z0 + d * t, gang ? 'lang' : 'rund', 1]); } if (s.id === 'NT2o') { L.length = 0; L.push([-1.3, y + h, -25.2, 'rund'], [3, y + h, -29.4, 'rund']); } }
    else { const nx = Math.max(1, Math.round(w / 3)), nz = Math.max(1, Math.round(d / 2.6)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + w * (i + .5) / nx; L.push([x, yd(x), z0 + d * (j + .5) / nz, 'lang', d > w ? 1 : 0]); } }
    const schmal = Math.max(1, L.length / 5); K.lampen = L.map((l) => ({ p: [l[0], l[1] - .16, l[2]], s: 1.15 / Math.sqrt(schmal) })); B.K = K;
    if (s.kuppel) { K.lampen.push({ p: [.99, y + 3.2, 28.49], s: 1.3 }); this._kuppel(B, y + h); }
    // Wände
    const sockel = flur ? { z: Math.min(e, 5) + 1, y } : { z: -1, y };
    for (const k of kan) { if (k.ohne) continue; const hoch = k.hoch, oben = !hoch && s.decke ? (t) => yd(k.p[0] + k.r[0] * t) : null, y1 = hoch ? hoch[1] : Math.min(y + h, oben ? 24.18 : 99); B.sock = hoch ? null : sockel; const P = this.wandflaeche(B, k.p, k.r, k.n, k.L, hoch ? hoch[0] : y, y1, k.H, { oben, knick: oben ? s.decke.map((q) => (q[0] - k.p[0]) * k.r[0]) : [], col: WAND }); B.sock = null; for (const q of k.H) if (R?.baum && q.f?.leer && q.f?.baum) q.kahl = true; this.laibungen(B, P, k.n, k.r, k.H, hoch ? 0 : y); if (!hoch) { this._schacht(B, k, P); this.kante(k.p, k.q, k.n, y, this._naechste(s), k.H.filter((q) => q.rect).map((q) => { const u = Math.abs(k.r[0]) > .5 ? 0 : 1, a = k.p[u] + k.r[u] * q.k[0], c = k.p[u] + k.r[u] * q.k[2], v = q.art === 'tuer' ? .06 : 0; return [Math.min(a, c) - v, Math.max(a, c) + v]; })); } } // an Türen reicht die Lücke 6 cm hinter den Rahmen, damit niemand an der Zarge hängenbleibt
    // Boden, Decke, Unterzüge
    const loch = s.loch ?? []; this.flaeche(B, s.fuss[0], pts, y, s.fuss[1], { loch }); if (s.fuss8) tulpe.bauen(this, B, s, DECKE); else if (!s.kuppel) { if (s.decke) for (let i = 1; i < s.decke.length; i++) { const a = s.decke[i - 1], b = s.decke[i]; if (b[0] - a[0] < .3) { this.flaeche(B, 'wand', R4(a[0], z0, b[0], z1), 24.18, DECKE, { unten: true }); continue; } this.flaeche(B, 'wand', R4(a[0], z0, b[0], z1), yd, DECKE, { unten: true }); } else if (s.deckenloch) { const p = s.deckenloch, k = kasten(p); B.poly('wand', pts, [p], (a, c) => [a, y + h, c], [0, -1, 0], DECKE); for (let i = 0; i < 8; i++) { const a = p[i], c = p[(i + 1) % 8]; this.q(B, 'glatt', [a[0], y + h, a[1]], [c[0], y + h, c[1]], [c[0], 30.33, c[1]], [a[0], 30.33, a[1]], [(k[0] + k[2]) / 2 - (a[0] + c[0]) / 2, 0, (k[1] + k[3]) / 2 - (a[1] + c[1]) / 2], '#e7e4dc'); } } else this.flaeche(B, 'wand', pts, y + h, DECKE, { unten: true }); }
    if (!s.decke && !s.glatt && !s.kuppel && s.art !== 'foyer') { const quer = w > d, lang = quer ? w : d, n = Math.floor(lang / (flur ? 3.6 : 3)); for (let i = 1; i < n + 0; i++) { const t = i / n, u = quer ? x0 + w * t : z0 + d * t; if (flur ? true : lang > 5) B.box('wand', quer ? u : (x0 + x1) / 2, y + h - .17, quer ? (z0 + z1) / 2 : u, quer ? .22 : w - .03, .17, quer ? d - .03 : .22, '#efede6', { unten: true, offen: true }); } }
    if (s.decke) for (const t of [.2, .4, .6, .8]) { const a = s.shed[0], c = s.shed[1] > 0 ? x1 : x0; this._balken(B, [a, yd(a) - .09, z0 + d * t], [c, yd(c) - .09, z0 + d * t], .14, .18); }
    for (const l of L) this.leuchte(B, l[0], l[1], l[2], l[3], l[4]); s.lampen = L;
  }
  _balken(B, A, C, b, h) { const f = (x, z, y) => [x, y, z], m = b / 2; for (const v of [-m, m]) this.q(B, 'holz', f(A[0], A[2] + v, A[1] - h), f(C[0], C[2] + v, C[1] - h), f(C[0], C[2] + v, C[1] + .1), f(A[0], A[2] + v, A[1] + .1), [0, 0, v], '#8a6a45'); this.q(B, 'holz', f(A[0], A[2] - m, A[1] - h), f(C[0], C[2] - m, C[1] - h), f(C[0], C[2] + m, C[1] - h), f(A[0], A[2] + m, A[1] - h), [0, -1, 0], '#7d5f3d'); }
  /** wie viel des Fensters liegt unter dem Außengelände (0..1); merkt sich die Höhe */
  _gelaende(k, q) { const m = (q.k[0] + q.k[2]) / 2, x = k.p[0] + k.r[0] * m - k.n[0] * (q.ab + .45), z = k.p[1] + k.r[1] * m - k.n[1] * (q.ab + .45); q.gel = (this.b.hoehe ?? this.b.h).call(this.b, x, z); return klemm((q.gel - q.k[1]) / (q.k[3] - q.k[1]), 0, 1); }
  /** Fenster unter dem Gelände: gemauerter Lichtschacht davor, nur von innen zu sehen */
  _schacht(B, k, P) { for (const q of k.H) { if (q.art !== 'fenster' || !(q.gel > q.k[1] + .04)) continue; const [a, u, c, w] = q.k, t0 = -q.ab + .03, t1 = -q.ab - .85, g = Math.min(q.gel + .03, w + .4), y0 = u - .12, l = '#c9c5ba', R = [k.r[0], 0, k.r[1]], K = B.K; B.K = { ...K, grund: [.75, .05], fenster: [], lampen: [], box: [-1e3, -1e3, 1e3, 1e3], y: y0, h: 50 }; const e = .12; this.q(B, 'wand', P(a - e, y0, t1), P(c + e, y0, t1), P(c + e, g, t1), P(a - e, g, t1), [k.n[0], 0, k.n[1]], l); this.q(B, 'wand', P(a - e, y0, t0), P(a - e, y0, t1), P(a - e, g, t1), P(a - e, g, t0), R, l); this.q(B, 'wand', P(c + e, y0, t0), P(c + e, y0, t1), P(c + e, g, t1), P(c + e, g, t0), R.map((v) => -v), l); this.q(B, 'platten', P(a - e, y0, t0), P(c + e, y0, t0), P(c + e, y0, t1), P(a - e, y0, t1), [0, 1, 0], '#8b8a85'); B.K = K; } }
  /** Oberkante der Wandkörper eines Raums: bis zum nächsten Fußboden */
  _naechste(s) { return s.art === 'foyer' ? Y[2] : s.kuppel ? 31 : s.id === 'NT2o' ? 30.3 : s.id === 'NT1o' ? 30.4 : s.decke ? 24.5 : s.etage >= 6 ? 34.4 : s.y + 3.3; }
  /** Kuppel von innen: Achteck läuft in eine verputzte Halbkugel mit grauen Rippen aus */
  _kuppel(B, y0) { const n = 24, m = 7, cx = .99, cz = 28.49, ecke = (a) => { const e = K8.map(([x, z]) => [Math.atan2(z - cz, x - cx), x, z]).sort((p, q) => p[0] - q[0]); let i = e.findIndex((q) => q[0] > a); if (i < 0) i = 0; const p = e[(i + 7) % 8], q = e[i], dx = Math.cos(a), dz = Math.sin(a), ex = q[1] - p[1], ez = q[2] - p[2], t = ((p[1] - cx) * ez - (p[2] - cz) * ex) / (dx * ez - dz * ex); return t; }, P = (i, j) => { const a = -Math.PI + i / n * 2 * Math.PI + .001, t = j / m, r8 = ecke(a), r = j < 1 ? r8 : (r8 * (1 - t) ** 2 + 2.62 * (1 - (1 - t) ** 2)) * Math.cos(t * Math.PI / 2), y = y0 + 3 * Math.sin(t * Math.PI / 2); return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const A = P(i, j), C = P(i + 1, j), D = P(i + 1, j + 1), E = P(i, j + 1); this.q(B, 'glatt', A, C, D, E, [cx - (A[0] + C[0]) / 2, -1.2, cz - (A[2] + C[2]) / 2], i % 3 === 0 ? '#b9bcbb' : ton('#e6e2d8', .82 + .03 * j)); } B.stab('metall', [cx, y0 + 2.95, cz], [cx, y0 + 1.2, cz], .012, '#22211f', 4); B.kugel('lampe', cx, y0 + 1.05, cz, .17, '#fff3da', 10); }
  // ---------------------------------------------------------------- Sternwarte, Loggia, Westturm
  _sternwarte() {
    const R = raum('N5T2'), { x, z, r } = R.rund, B = this.B('N5'), y = R.y, n = 24, K = { box: [x - r, z - r, x + r, z + r], y, h: 2.4, fenster: [], lampen: [{ p: [x, y + 2, z], s: .8 }], grund: [.4, .3] }; R.K = K; R.fenster = []; R.E = ETAGE[5]; this.raeume.push(R); this.byId.set(R.id, { id: R.id, R, y, h: 2.4, etage: 5, trakt: 'N', K, pts: Array.from({ length: 16 }, (_, i) => [x + Math.cos(i * Math.PI / 8) * r, z + Math.sin(i * Math.PI / 8) * r]) }); B.K = K;
    const W = achteck(WENDEL.x, WENDEL.z, WENDEL.r + .06), rund = Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.2832) * (r + .02), z + Math.sin(i / n * 6.2832) * (r + .02)]), wl = W.map(([a, c]) => { const l = Math.hypot(a - x, c - z), f = Math.min(1, (r - .03) / l); return [x + (a - x) * f, z + (c - z) * f]; }); B.poly('holz', rund, [wl], (a, c) => [a, y, c], [0, 1, 0], '#8d6a42');
    B.sock = { z: 6, y }; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, c = (i + 1) / n * 6.2832, A = [x + Math.cos(a) * r, z + Math.sin(a) * r], C = [x + Math.cos(c) * r, z + Math.sin(c) * r], N = [-Math.cos((a + c) / 2), 0, -Math.sin((a + c) / 2)]; for (const [u, w] of [[0, .3], [.3, 1.1]]) this.q(B, 'wand', [A[0], y + u, A[1]], [C[0], y + u, C[1]], [C[0], y + w, C[1]], [A[0], y + w, A[1]], N, WAND); }
    B.sock = null; const p = [[r, 1.1], [r * .97, 1.35], [r * .86, 1.75], [r * .66, 2.12], [r * .38, 2.36], [0, 2.44]]; for (let j = 1; j < p.length; j++) for (let i = 0; i < n; i++) { const Q = (q, k) => { const a = k / n * 6.2832; return [x + Math.cos(a) * q[0], y + q[1], z + Math.sin(a) * q[0]]; }; const spalt = i === 5 || i === 6; this.q(B, spalt && j > 1 ? 'lampe' : 'glatt', Q(p[j - 1], i), Q(p[j - 1], i + 1), Q(p[j], i + 1), Q(p[j], i), [-Math.cos((i + .5) / n * 6.2832), -.9, -Math.sin((i + .5) / n * 6.2832)], spalt && j > 1 ? '#5f7fae' : ton('#dfe3e8', .9)); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, c = (i + 1) / 14 * 6.2832, q = (t, o) => [x + Math.cos(t) * o, z + Math.sin(t) * o]; this.koerper([q(a, 2), q(c, 2), q(c, 2.3), q(a, 2.3)], y - .4, 32.7, { kind: 'wand' }); } this.b.kreis(x, z, 2.2, 32.6, 33);
    // Geländer um das Treppenloch, offen am Austritt
    const E = WENDEL, aus = E.a0 + E.dreh; for (let i = 0; i < 10; i++) { const a = aus + .35 + i * .47, c = a + .47; if (c > aus + 6.2832 - .8) break; const q = (t) => { const X = E.x + Math.cos(t) * (E.r + .06), Z = E.z + Math.sin(t) * (E.r + .06), l = Math.hypot(X - x, Z - z), f = Math.min(1, (r - .06) / l); return [x + (X - x) * f, z + (Z - z) * f]; }, A = q(a), C = q(c), l = Math.hypot(A[0] - C[0], A[1] - C[1]); if (l < .1) continue; B.stab('metall', [A[0], y, A[1]], [A[0], y + .95, A[1]], .018, SCHWARZ, 4); for (const h of [.95, .5]) B.stab('metall', [A[0], y + h, A[1]], [C[0], y + h, C[1]], h > .9 ? .024 : .012, SCHWARZ, 4); this.b.mauer(A[0], A[1], C[0], C[1], .06, y, y + .95, { thin: true }); }
  }
  /** „Fliegendes Klassenzimmer“: offen, darum gehört die Schale zum Außenbau (von unten sieht man hinein), mit dessen Stoffen und echtem Licht */
  _loggia() {
    const R = raum('S6A'), b = this.b, pts = R4(R.x0, R.z0, R.x1, R.z1), km = (k) => ({ wand: 'putz', platten: 'platten' })[k] ?? null; R.fenster = []; R.E = ETAGE[5]; R.K = { box: [R.x0, R.z0, R.x1, R.z1], y: R.y, h: R.h, fenster: [], lampen: [], grund: [.95, .1] }; this.raeume.push(R); this.byId.set(R.id, { id: R.id, R, pts, y: R.y, h: R.h, etage: 6, trakt: 'S', K: R.K });
    pts.forEach((p, i) => { const q = pts[(i + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L], k = this.loecher(p, q, n, R.y, R.y + R.h), P = this.wandflaeche(b, p, k.r, n, L, R.y, R.y + R.h, k.H, { k: 'putz', col: '#e6e2d8' }); this.laibungen(b, P, n, k.r, k.H, R.y, km); this.kante(p, q, n, R.y, 34.4, k.H.filter((h) => h.rect).map((h) => { const u = Math.abs(k.r[0]) > .5 ? 0 : 1, a = p[u] + k.r[u] * h.k[0], c = p[u] + k.r[u] * h.k[2]; return [Math.min(a, c), Math.max(a, c)]; })); for (const h of k.H) if (h.art === 'fenster') { const u = Math.abs(k.r[0]) > .7 ? 0 : 1, a = p[u] + k.r[u] * h.k[0], c = p[u] + k.r[u] * h.k[2]; R.fenster.push({ seite: n[1] > .5 ? 'z0' : n[1] < -.5 ? 'z1' : n[0] > 0 ? 'x0' : 'x1', a0: Math.min(a, c), a1: Math.max(a, c), y0: h.k[1], y1: h.k[3], offen: true }); } });
    this.flaeche(b, 'holz', pts, R.y, '#9a7a52', { d: 9 }); this.flaeche(b, 'putz', pts, R.y + R.h, '#e9e6dd', { unten: true, d: 9 });
  }
  /** ST1 läuft im Ziegelturm weiter und kommt durch eine Luke aufs Dach des Westturms */
  _westausgang() {
    const B = this.B('ST1'), E = WESTAUS, W = '#e6e3da'; const f = (A, C, y0, y1, n, k = 'wand', col = W) => this.q(B, k, [A[0], y0, A[1]], [C[0], y0, C[1]], [C[0], y1, C[1]], [A[0], y1, A[1]], n, col);
    f([E.x0, E.z0], [E.x1, E.z0], 34, E.dach, [0, 0, 1]); f([E.x1, E.z0], [E.x1, 28.2], 34, E.dach, [-1, 0, 0]); f([E.x0, 27.1], [E.x0, E.z0], 34, E.dach, [1, 0, 0]); // Rand der Luke
    const zi = 28.47; f([E.x1, zi], [-18.16, zi], 34, 36.1, [0, 0, 1]); f([E.x0, zi], [E.x1, zi], 36, 36.1, [0, 0, 1]); this.flaeche(B, 'wand', R4(E.x0, zi, -18.16, 31.01), 36.1, DECKE, { unten: true });
    this.flaeche(B, 'wand', R4(E.x1, 27.08, -18.16, zi), 34, DECKE, { unten: true }); this.flaeche(B, 'platten', R4(E.x0, E.z0, E.x1, 27.08), E.y, '#5a5c60'); this.flaeche(B, 'wand', R4(E.x0, 26.25, -18.16, 27.08), 34, DECKE, { unten: true, loch: [[E.x0, E.z0, E.x1, 28]] }); this.flaeche(B, 'wand', R4(E.x0, E.z0, E.x1, 27.08), E.y - .25, DECKE, { unten: true }); f([E.x0, 27.08], [E.x1, 27.08], E.y - .25, E.y, [0, 0, 1]);
    const g = '#2d2b2a', b = this.b; b.gelaender([[E.x1 + .06, 28.0], [E.x1 + .06, E.z0 - .1]], E.dach, { stab: true, col: g }); // außen am Lukenrand
    this.koerper(R4(E.x0, E.z0, E.x1, 27.08), E.y - .25, E.y, { walkable: true, kind: 'solid' });
    // Mauern des Turmaufsatzes, im Norden mit Durchlass über der Treppe
    for (const q of [R4(-21.39, 28.13, -21.0, 31.35), R4(-18.16, 28.13, -17.87, 31.35), R4(-21.39, 31.01, -17.87, 31.35), R4(E.x1, 28.13, -17.87, 28.47)]) this.koerper(q, q[1][0] - q[0][0] < 2 && q[0][0] > -20 ? 34.2 : 34, 36.6, { kind: 'wand' }); // über der Treppe etwas höher, sonst stößt man abwärts mit dem Kopf an
  }
  /** Stufe vor höher gelegenen Dachtüren, Schwellen, Geländer an den Galerien */
  _simse() {
    for (const [x, d] of [[8.7, 1], [-9.87, -1]]) this.b.treppe('holz', x + d * 3.4, 13.55, 24.89, x, 13.55, 26.9, 1.1, '#b08a5c', { wange: '#5a5652', gelaender: 1 }); // von den Pultdächern der Halle auf die Terrassen davor
    for (const D of DACHTUER) { const y = Y[D.etage], h = D.ziel - y, n = D.n, k = D.id === 'kuppel' ? 'S5' : D.id.startsWith('hallendach_n') || D.id === 'terr_no' || D.id === 'nt3_dach' || D.id === 'nt1_dach' ? 'N' + D.etage : D.id === 'terr_nw' ? 'N4' : 'S' + D.etage, B = this.B(k), s = this.spaces.filter((q) => q.etage === D.etage && q.trakt === k[0]).sort((p, q) => { const f = (o) => { const c = o.K.box; return Math.hypot(Math.max(c[0] - D.x, 0, D.x - c[2]), Math.max(c[1] - D.z, 0, D.z - c[3])); }; return f(p) - f(q); })[0]; if (s) B.K = s.K; // Schwelle in der Wand
      const wd = D.id === 'terr_no' || D.id === 'terr_so' ? .12 : .36, quer = n[0] ? [.5, D.b + .1] : [D.b + .1, .5], m = wd / 2 - .03; this.b.kasten(D.x - n[0] * m, D.z - n[1] * m, n[0] ? wd + .06 : D.b + .1, n[0] ? D.b + .1 : wd + .06, y - .1, D.ziel, { walkable: true, kind: 'solid' });
      if (h > .32) { const x = D.x - n[0] * (wd + .27), z = D.z - n[1] * (wd + .27); B.box('holz', x, y, z, ...[quer[0], h / 2, quer[1]], '#8a6844'); this.b.kasten(x, z, quer[0], quer[1], y - .1, y + h / 2, { walkable: true, kind: 'solid' }); } }
    for (const [k, F] of [['S1', SUED], ['N1', NORD]]) { const B = this.B(k); B.K = this.spaces.find((q) => q.id === 'F' + k).K; for (const [a, c] of [[-3.36, -.96], [2.65, 5.05]]) { this.gelaender(B, [a, Y[1], F.flur], [c, Y[1], F.flur]); this.koerper(R4(a, F.flur - .04, c, F.flur + .04), Y[1], Y[1] + 1.02, { kind: 'gelaender', thin: true }); } }
  }
  /** schwarzgraues Flachstahlgeländer zwischen zwei Punkten: Pfosten an den Enden, senkrechte Stäbe, flacher Handlauf */
  gelaender(B, A, C, { h = 1 } = {}) {
    const dx = C[0] - A[0], dz = C[2] - A[2], L = Math.hypot(dx, dz), G = '#34383b', rot = Math.atan2(-dz, dx), at = (t, y) => [A[0] + dx * t, A[1] + (C[1] - A[1]) * t + y, A[2] + dz * t], m = Math.max(1, Math.round(L / 1.35)), n = Math.max(2, Math.round(L / .125)), u = [dx / L * .011, dz / L * .011], q = [-u[1] * .9, u[0] * .9];
    for (let i = 0; i <= m; i++) { const p = at(i / m, 0); B.box('metall', p[0], p[1] - .03, p[2], .045, h + .02, .016, G, { rot, offen: true }); }
    for (let i = 1; i < n; i++) { const p = at(i / n, 0), y0 = p[1] + .1, y1 = p[1] + h - .02, e = [[p[0] - u[0], p[2] - u[1]], [p[0] + u[0] - q[0], p[2] + u[1] - q[1]], [p[0] + u[0] + q[0], p[2] + u[1] + q[1]]]; for (let j = 0; j < 3; j++) { const a = e[j], c = e[(j + 1) % 3]; this.q(B, 'metall', [a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], [(a[0] + c[0]) / 2 - p[0], 0, (a[1] + c[1]) / 2 - p[2]], G); } } // Dreikantstäbe: von jeder Seite zu sehen, sechs Dreiecke
    B.stab('metall', at(0, .1), at(1, .1), .014, G, 4); const f = (t, s, y) => { const p = at(t, y); return [p[0] - dz / L * s, p[1], p[2] + dx / L * s]; }, b = .027; // Handlauf 54 × 12 mm
    for (const [y, vz] of [[h + .012, 1], [h - .004, -1]]) this.q(B, 'metall', f(0, -b, y), f(1, -b, y), f(1, b, y), f(0, b, y), [0, vz, 0], '#3b4146'); for (const s of [-b, b]) this.q(B, 'metall', f(0, s, h - .004), f(1, s, h - .004), f(1, s, h + .012), f(0, s, h + .012), [-dz * s, 0, dx * s], '#3b4146');
  }

  // ---------------------------------------------------------------- Durchgänge der Flure: eckige Pfeilervorlagen mit Unterzug, Stürze über den Treppen, offen stehende Brandschutztüren
  *_durchgaenge() {
    for (const s of this.spaces) {
      const F = s.F; if (!F || F.etage > 4) continue; const e = F.etage, y = s.y, B = this.B(s.trakt + e), [x0, z0, x1, z1] = s.K.box; B.K = s.K;
      if (F.trakt === 'S' || F.trakt === 'N') {
        for (const t of this.treppen) if (t.trakt === F.trakt && t.bis >= e) B.box('wand', t.xm, y + LICHT - .3, t.zA + t.s * .12, t.x1 - t.x0, .3, .24, '#efece4', { unten: true, offen: true }); // Sturz vor dem Treppenhaus
        const frei = (z, n, a, c) => !this.loecher([n > 0 ? x0 : x1, z], [n > 0 ? x1 : x0, z], [0, n], y, y + LICHT).H.some((h) => { const u = n > 0 ? x0 + h.k[0] : x1 - h.k[2], v = n > 0 ? x0 + h.k[2] : x1 - h.k[0]; return u < c && v > a; }), liste = [];
        for (const zielX of [-15.5, 6.6, 17]) { let best = null; for (let x = x0 + 4; x < x1 - 4; x += .1) for (const vz of [1, -1]) { const w = Math.abs(x - zielX); if (w > 5 || best && best.w <= w || liste.some((q) => Math.abs(q - x) < 6)) continue; const a = Math.min(x - vz * .1, x + vz * 1.12), c = Math.max(x - vz * .1, x + vz * 1.12); if (frei(z0, 1, x - .1, x + .1) && frei(z1, -1, x - .1, x + .1) && (frei(z0, 1, a, c) || frei(z1, -1, a, c))) best = { x, vz, w, o: frei(z0, 1, a, c), u: frei(z1, -1, a, c) }; } if (!best) continue; liste.push(best.x); this._pforte(B, s, best); }
      } else if (F.trakt === 'M') for (const [z, n] of [[14.5, -1], [-14.67, 1]]) { // Übergang zum Verbinder: Flügel an der Wand entlang in den Flur geschlagen
        this._rahmen(B, -.54, 1.99, z + n * .03, y, y + 2.62, 'z'); this._fluegel(B, -.5, z + n * .06, 0, n, 1.2, 2.5, y, 1); this._fluegel(B, 1.95, z + n * .06, 0, n, 1.2, 2.5, y, -1); this.stellen.push([-.6, Math.min(z, z + n * 1.35), -.4, Math.max(z, z + n * 1.35), e], [2, Math.min(z, z + n * 1.35), 2.3, Math.max(z, z + n * 1.35), e]);
      }
      yield;
    }
  }
  /** Pfeilerpaar mit Unterzug quer im Flügelflur, dazu ein oder zwei Türflügel an der Wand */
  _pforte(B, s, { x, vz, o, u }) {
    const [, z0, , z1] = s.K.box, y = s.y, e = s.etage, t = .15, b = .1, oben = y + 2.5, W = '#efece4'; B.box('wand', x, oben, (z0 + z1) / 2, b * 2, y + LICHT - oben, z1 - z0 - .02, W, { unten: true, offen: true }); B.sock = { z: e + 1, y };
    for (const [z, n] of [[z0, 1], [z1, -1]]) { const zi = z + n * t; for (const [y0, y1] of [[y, y + .3], [y + .3, y + 1.4], [y + 1.4, oben]]) { this.q(B, 'wand', [x - b, y0, zi], [x + b, y0, zi], [x + b, y1, zi], [x - b, y1, zi], [0, 0, n], W); for (const q of [-b, b]) this.q(B, 'wand', [x + q, y0, z], [x + q, y0, zi], [x + q, y1, zi], [x + q, y1, z], [q, 0, 0], W); } this.koerper(R4(x - b, Math.min(z, zi), x + b, Math.max(z, zi)), y, y + LICHT, { kind: 'wand' }); this.stellen.push([x - b - .02, Math.min(z, zi), x + b + .02, Math.max(z, zi), e]); }
    B.sock = null; this._rahmen(B, z0 + t, z1 - t, x + vz * (b - .03), y, oben, 'x'); for (const [z, n, da] of [[z0, 1, o], [z1, -1, u]]) if (da) { this._fluegel(B, x + vz * b, z + n * .1, vz, 0, .98, 2.38, y, n); this.stellen.push([Math.min(x, x + vz * 1.12), Math.min(z, z + n * .14), Math.max(x, x + vz * 1.12), Math.max(z, z + n * .14), e]); }
  }
  /** schwarze Zarge in einem Durchgang: von a bis c, quer zur Laufrichtung; ax = Achse, die fest steht */
  _rahmen(B, a, c, v, y0, y1, ax) { const f = (m, y, w, h) => ax === 'x' ? B.box('lack', v, y, m, .06, h, w, SCHWARZ, { unten: true }) : B.box('lack', m, y, v, w, h, .06, SCHWARZ, { unten: true }); f(a + .025, y0, .05, y1 - y0); f(c - .025, y0, .05, y1 - y0); f((a + c) / 2, y1 - .05, c - a - .1, .05); }
  /** offener Flügel einer Brandschutztür: Angel bei (x, z), Richtung (u, v), Breite w; n = Seite des Drückers */
  _fluegel(B, x, z, u, v, w, h, y, n) {
    const rot = Math.atan2(-v, u), P = (s) => [x + u * s, z + v * s], f = (s, y0, b, hh, c = SCHWARZ, d = .05) => { const p = P(s); B.box('lack', p[0], y + y0, p[1], b, hh, d, c, { rot, unten: true }); }; f(.045, .01, .09, h); f(w - .045, .01, .09, h); f(w / 2, h - .08, w - .18, .09); f(w / 2, .01, w - .18, .2); f(w / 2, 1.0, w - .18, .07);
    for (const s of [1, -1]) { const o = .004 * s, a = P(.09), c = P(w - .09), N = [-v * s, 0, u * s]; for (const [y0, y1] of [[.21, 1], [1.07, h - .08]]) this.q(B, 'glas', [a[0] + N[0] * o, y + y0, a[1] + N[2] * o], [c[0] + N[0] * o, y + y0, c[1] + N[2] * o], [c[0] + N[0] * o, y + y1, c[1] + N[2] * o], [a[0] + N[0] * o, y + y1, a[1] + N[2] * o], N, '#c4d4d2'); }
    const q = (s) => P(s).map((k, i) => k + [-v, u][i] * n * .06); const p = q(w - .1); B.box('lack', p[0], y + 1.02, p[1], .14, .02, .02, '#b4b9bc', { rot, unten: true });
  }

  // ---------------------------------------------------------------- Decken als Körper, Klima
  _decken() {
    const D = .3, tl = (tr, e) => this.treppen.filter((t) => t.trakt === tr && e > t.von && e <= t.bis).map((t) => { const e = t.trakt === 'M' ? t.zE : t.s * 31.5; return [t.x0, Math.min(t.zA + t.s * t.tn, e), t.x1, Math.max(t.zA + t.s * t.tn, e)]; }), ost = (y0, y1) => this.koerper([[22.75, -31.49], [27.88, -31.49], [30.14, -29.2], [30.13, -26], [27.8, -23.7], [22.75, -23.7]], y0, y1, { walkable: true, kind: 'solid' });
    for (let e = 0; e < 5; e++) { const y = Y[e], fs = e === 1 ? [[-3.56, 26.49, -.56, 31.01], [2.25, 26.49, 5.25, 31.01]] : [], fn = fs.map(([a, , c]) => [a, -31.15, c, -26.62]); this.platte(-28.42, 23.54, 30.1, 31.35, y - D, y, [...tl('S', e), ...fs]); this.platte(-28.42, -31.49, 22.75, -23.7, y - D, y, [...tl('N', e), ...fn]); ost(y - D, y); if (e < 4) { this.platte(-14.76, -14.68, 13.42, 14.52, y - D, y, tl('M', e)); this.platte(-3.63, 14.52, 2.33, 23.54, y - D, y); this.platte(-3.63, -23.7, 2.33, -14.68, y - D, y); } }
    for (const [z0, z1] of [[26.25, 31.35], [-31.49, -26.38]]) for (const [a, c] of [[-3.66, -.66], [2.35, 5.35]]) this.koerper(R4(a, z0, c, z1), EINGANG - D, EINGANG, { walkable: true, kind: 'solid' }); this.koerper(R4(-.66, 31, 2.35, 31.52), EINGANG - D, EINGANG, { walkable: true, kind: 'solid' }); this.koerper(R4(-.66, -31.68, 2.35, -31.1), EINGANG - D, EINGANG, { walkable: true, kind: 'solid' });
    for (const e of [5, 6]) this.platte(-28.42, 23.54, -17.85, 31.35, Y[e] - D, Y[e], tl('S', e).filter((q) => q[0] < -18)); this.platte(-21.25, -27.21, -17.83, -25.7, Y[5] - D, Y[5]); this.platte(-2.34, -31.49, 4.02, -23.7, Y[5] - D, Y[5], tl('N', 5).filter((q) => q[0] > -1 && q[0] < 3)); this.platte(19.5, -31.49, 22.75, -23.7, Y[5] - D, Y[5], tl('N', 5).filter((q) => q[0] > 19)); ost(Y[5] - D, Y[5]);
    { const [a, c, d] = tl('S', 5).find((q) => q[0] > -1 && q[0] < 3), f = 31.01; for (const q of [[[-2.01, 25.62], [3.98, 25.62], [3.98, c], [-2.01, c]], R4(-2.01, c, a, f), R4(d, c, 3.98, f), R4(-2.01, f, 3.98, 31.35)]) this.koerper(q, Y[5] - D, Y[5], { walkable: true, kind: 'solid' }); }
  }
  _klima() {
    const I = this.ctx.innen, b = this.b; if (!I?.add) return; const f = (x0, z0, x1, z1, y0, y1, o) => { const [x, z] = b.w((x0 + x1) / 2, (z0 + z1) / 2); return I.add({ x, z, w: x1 - x0, d: z1 - z0, rot: b.rot, y0, y1, ...o }); }, ort = (e) => 'Hundertwasserschule, ' + ETAGE[Math.min(e, 5)].name;
    const SG = this.klima = []; for (const t of this.treppen) SG.push(f(t.x0 - .1, Math.min(t.zA, t.zE) - .02, t.x1 + .1, Math.max(t.zA, t.zE) + .1, Y[t.von] - .3, t.oben, { hall: .55, dumpf: .85, hell: 1.3, ort: 'Hundertwasserschule, Treppenhaus' }));
    for (const [z0, z1] of [[26.38, 31.1], [-31.25, -26.5]]) for (const [a, c] of [[-3.66, -.66], [2.35, 5.35]]) SG.push(f(a, z0, c, z1, EINGANG - .3, 17.6, { hall: .4, dumpf: .8, hell: 1.25, ort: 'Hundertwasserschule, Foyer' }));
    SG.push(f(-14.6, -14.5, -3.64, 14.3, 24.3, 26.7, { hall: .3, dumpf: .9, hell: 1.2, etage: 3, ort: ort(3) }), f(2.36, -14.5, 13.25, 14.3, 24.3, 26.7, { hall: .3, dumpf: .9, hell: 1.2, etage: 3, ort: ort(3) }));
    const g = (x0, z0, x1, z1, e, y1, o) => SG.push(f(x0, z0, x1, z1, Y[e] - .3, y1 ?? Y[e] + 3, { hall: .22, dumpf: .9, hell: 1.28, etage: e, ort: ort(e), ...o }));
    for (let e = 0; e < 5; e++) { if (e === 4) { g(-28.25, 23.7, -18.1, 31.2, 4); g(-18.1, 23.7, 22.7, 26.4, 4); g(-10.9, 26.4, 19.7, 31.2, 4); g(-21.1, -26.5, 19.7, -23.86, 4); g(-21.1, -31.3, 13, -26.5, 4); g(19.7, -31.3, 29.9, -23.86, 4); } else { g(-28.25, 23.7, 29.9, 31.2, e); g(-28.25, -31.3, 29.9, -23.86, e); g(-14.6, -14.5, 13.25, 14.35, e); g(-3.45, 14.35, 2.16, 23.7, e); g(-3.45, -23.86, 2.16, -14.5, e); } }
    g(-28.25, 23.7, -18, 31.2, 5); g(-20.96, 23.7, -18, 31.2, 6, 34.1); g(19.7, -31.3, 29.9, -23.86, 5, 30.9); g(-21.1, -31.3, -18, -25.9, 5, 30.2); g(-2.2, -31.3, 3.85, -23.86, 5, 30.1); g(-1.8, 25.8, 3.8, 31.2, 5, 33.4); SG.push(f(-1.05, -29.34, 2.75, -25.54, 30.1, 32.7, { hall: .3, dumpf: .8, hell: 1.2, ort: 'Hundertwasserschule, Sternwarte' }));
  }
}

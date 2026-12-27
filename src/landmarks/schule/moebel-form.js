// Werkzeug für die Möbel der Schule: ein Möbel wird einmal als Form gerechnet (örtlich, Vorderseite nach +z, Boden y = 0) und danach nur noch in den Bau des Raums hineinkopiert.
// Form erbt alles vom Bau (box, stab, dreh, kugel, quad …), sammelt aber Kollider, Plätze, Bilder und Bodenschatten mit und kennt dazu:
//   platte/prisma (Vieleck mit Dicke), rund (Drehkörper um eine schräge Achse), netz (gewölbte Fläche), ringe (Schlauch aus beliebigen Ringen), polster (weicher Kasten), teil (bewegliches Teil mit Drehpunkt).
import * as THREE from 'three';
import { Bau, rgb, ton, zufall } from '../lib-hundert.js';
export { rgb, ton, zufall };

/** heading in einer Form: V schaut nach vorn (+z), R nach hinten (−z) */
export const V = Math.PI, R = 0;
export const F_ = { rot: '#6b2128', gruen: '#355a49', schale: '#b9b5a9', platte: '#e3e1d9', buche: '#c4a077', eiche: '#98764b', dunkel: '#523a28', anthrazit: '#3b3e42', schwarz: '#1a1b1d', weiss: '#ebeae5', grau: '#9da1a4', hellgrau: '#c9ccce', chrom: '#c8ccd0', messing: '#ad9360', blau: '#3a506f', orange: '#b18d65', gelb: '#b3a070', tafel: '#1f4036', papier: '#f1efe7' };
/** Farben für Hefte, Ordner, Taschen: gedeckt, wie benutzt. Kein Möbel im Haus leuchtet */
export const BUNT = ['#7b534d', '#5a6a7a', '#a3936f', '#647565', '#66636b', '#8b7263', '#5d7070', '#7c696e', '#555d65', '#cdc7ba'];
/** gestrichene Gestelle nach Namen */
export const GESTELL = { rot: F_.rot, gruen: F_.gruen, grau: '#83888b', schwarz: '#222427', blau: '#41566f' };

/** Rechteck mit runden Ecken [[a,b],…] gegen den Uhrzeigersinn, n Teile je Ecke */
export function eck(w, d, r, n = 1) { const p = [], a = w / 2 - r, b = d / 2 - r; for (const [x, y, t] of [[a, b, 0], [-a, b, 1], [-a, -b, 2], [a, -b, 3]]) for (let i = 0; i <= n; i++) { const q = (t + i / n) * Math.PI / 2; p.push([x + Math.cos(q) * r, y + Math.sin(q) * r]); } return p; }
export const ellipse = (rx, ry, n, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * rx, y + Math.sin(i / n * Math.PI * 2) * ry]);
const M4 = new THREE.Matrix4(), N3 = new THREE.Matrix3(), v3 = new THREE.Vector3();
/** Lage aus Ort, Drehung (Euler x, y, z in dieser Reihenfolge YXZ) und Maßstab */
export const lage = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
const OHNE = new Set(['lampe', 'laub', 'tafel', 'glas']);

export class Form extends Bau {
  /** roh: ohne eingerechneten Schatten, für Teile, die noch gekippt werden */
  constructor({ seed = 1, roh = false } = {}) { super({}, { seed }); this.roh = roh; this.koll = []; this.plaetze = []; this.bilder = []; this.matten = []; this.teile = []; }
  t(k) { let b = this.T.get(k); if (!b) this.T.set(k, b = { k, p: [], n: [], c: [], u: [], i: [] }); return b; }
  /** Unterseiten und Bodennähe dunkler: drinnen fallen keine echten Schatten */
  _v(b, p, n, c, u, v) { if (!this.roh && !OHNE.has(b.k)) { const f = (n[1] < -.35 ? .56 : n[1] < .35 ? .88 : 1) * (.78 + .22 * Math.min(1, Math.max(0, p[1]) / .4)); c = [c[0] * f, c[1] * f, c[2] * f]; } return super._v(b, p, n, c, u, v); }
  kasten(x, z, w, d, y0, y1, o = {}) { this.koll.push({ art: 'kasten', x, z, w, d, y0, y1, o }); }
  kreis(x, z, r, y0, y1, o = {}) { this.koll.push({ art: 'kreis', x, z, r, y0, y1, o }); }
  /** Kollider für den üblichen Fall: steht auf dem Boden, man kann darauf stehen */
  klotz(w, d, h, x = 0, z = 0, o) { this.kasten(x, z, w, d, -.05, h, { walkable: true, ...o }); }
  /** Sitz- oder Standplatz: x, z örtlich, h heading (V nach vorn, R nach hinten), seat Sitzhöhe */
  platz(x, z, h, art = 'sitz', seat = art === 'steh' || art === 'lehrer' ? undefined : .45, y = 0) { this.plaetze.push({ x, y, z, h, art, seat }); }
  /** Bild aus dem Atlas, ry 0 = schaut nach vorn */
  bild(k, x, y, z, ry, w, h, o) { if (k) this.bilder.push({ k, x, y, z, ry, w, h, o }); }
  /** weicher dunkler Fleck auf dem Boden */
  schatten(w, d, x = 0, z = 0, st = .5) { this.matten.push({ x, z, w, d, st, a: 0 }); }
  /** bewegliches Teil: G wird um den Drehpunkt [x,y,z] herum gebaut; achse: Drehachse örtlich */
  teil(name, p, achse, bau) { const G = new Form(); bau(G); this.teile.push({ name, p, achse, G }); }
  /** andere Form mit beliebiger Lage aufnehmen (kippen, stauchen) */
  kopie(G, M) { N3.getNormalMatrix(M); const um = M.determinant() < 0; for (const [k, q] of G.T) { const t = this.t(k), n0 = t.p.length / 3; for (let i = 0; i < q.p.length; i += 3) { v3.set(q.p[i], q.p[i + 1], q.p[i + 2]).applyMatrix4(M); const P = [v3.x, v3.y, v3.z]; v3.set(q.n[i], q.n[i + 1], q.n[i + 2]).applyMatrix3(N3).normalize(); const j = i / 3 * 2; this._v(t, P, [v3.x, v3.y, v3.z], [q.c[i], q.c[i + 1], q.c[i + 2]], q.u[j], q.u[j + 1]); } for (let i = 0; i < q.i.length; i += 3) t.i.push(q.i[i] + n0, q.i[um ? i + 2 : i + 1] + n0, q.i[um ? i + 1 : i + 2] + n0); } return this; }
  /** etwas gekippt oder gestaucht bauen: fn zeichnet in eine rohe Form */
  in(M, fn) { const G = new Form({ roh: true }); G.r = this.r; fn(G); return this.kopie(G, M); }
  /** Drehkörper um die Achse von A Richtung B; prof [[r, Weg ab A],…] */
  rund(k, A, B, prof, n, col, o) { const d = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]).normalize(); M4.compose(v3.set(...A).clone(), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), new THREE.Vector3(1, 1, 1)); const M = M4.clone(); return this.in(M, (G) => G.dreh(k, 0, 0, prof, n, col, o)); }
  /** geschlossene Walze zwischen A und B */
  walze(k, A, B, r, col, n = 8, r2 = r) { const l = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]); return this.rund(k, A, B, [[0, 0], [r, 0], [r2, l], [0, l]], n, col); }
  /** Vieleck mit Dicke. ax 'y': pts [x,z], t = Höhe; 'z': pts [x,y], t = z; 'x': pts [z,y], t = x. o: vorn/hinten false, kante Farbe, k2 */
  prisma(k, pts, ax, t0, t1, col, o = {}) {
    const at = ax === 'y' ? (a, b, t) => [a, t, b] : ax === 'z' ? (a, b, t) => [a, b, t] : (a, b, t) => [t, b, a], N = ax === 'y' ? [0, 1, 0] : ax === 'z' ? [0, 0, 1] : [1, 0, 0]; let f = 0; for (let i = 0, n = pts.length; i < n; i++) { const q = pts[(i + 1) % n]; f += pts[i][0] * q[1] - q[0] * pts[i][1]; } const s = Math.sign(f);
    if (o.vorn !== false) this.poly(k, pts, o.loch, (a, b) => at(a, b, t1), N, col); if (o.hinten !== false) this.poly(k, pts, o.loch, (a, b) => at(a, b, t0), N.map((v) => -v), o.unten ?? col);
    for (const [L, sg] of [[pts, s], ...(o.loch ?? []).map((l) => [l, -Math.sign(l.reduce((v, p, i) => { const q = l[(i + 1) % l.length]; return v + p[0] * q[1] - q[0] * p[1]; }, 0))])]) for (let i = 0; i < L.length; i++) { const p = L[i], q = L[(i + 1) % L.length], n = at((q[1] - p[1]) * sg, -(q[0] - p[0]) * sg, 0); this.fl(o.kk ?? k, n, at(...p, t0), at(...q, t0), at(...q, t1), at(...p, t1), o.kante ?? col); }
    return this;
  }
  /** Viereck, das nach n schaut, egal wie herum die Ecken kommen */
  fl(k, n, A, B, C, D, col) { const e = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], f = [D[0] - B[0], D[1] - B[1], D[2] - B[2]]; if ((e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2] > 0) this.quad(k, A, B, C, D, col); else this.quad(k, D, C, B, A, col); }
  /** Rechteck nach vorn (+z) */
  vorn(k, x, y, z, w, h, col) { this.quad(k, [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], col); }
  /** Rechteck nach oben */
  oben(k, x, y, z, w, d, col, rot = 0) { const c = Math.cos(rot), s = Math.sin(rot), P = (a, b) => [x + a * c + b * s, y, z - a * s + b * c]; this.quad(k, P(-w / 2, d / 2), P(w / 2, d / 2), P(w / 2, -d / 2), P(-w / 2, -d / 2), col); }
  /** gewölbte Fläche: P(i, j) -> [x,y,z], nu × nv Felder, weiche Normalen (Richtung du × dv); beide = von beiden Seiten; durch = Rückseite so hell wie die Vorderseite (dünner Stoff im Gegenlicht); zu = in u geschlossen */
  netz(k, P, nu, nv, col, { beide = false, zu = false, um = false, durch = false } = {}) {
    const G = [], C = typeof col === 'function' ? col : () => col; for (let i = 0; i <= nu; i++) { G.push([]); for (let j = 0; j <= nv; j++) G[i].push(P(zu ? i % nu : i, j)); }
    const n = (i, j) => { const a = G[i > 0 ? i - 1 : zu ? nu - 1 : 0][j], b = G[i < nu ? i + 1 : zu ? 1 : nu][j], c = G[i][Math.max(0, j - 1)], d = G[i][Math.min(nv, j + 1)], e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], q = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = (Math.hypot(...q) || 1) * (um ? -1 : 1); return [q[0] / l, q[1] / l, q[2] / l]; };
    const t = this.t(k); for (const s of beide ? [1, -1] : [1]) { const i0 = t.p.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const m = n(i, j); this._v(t, G[i][j], s > 0 || durch ? m : [-m[0], -m[1], -m[2]], rgb(C(i, j))); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i0 + i * (nv + 1) + j, b = a + nv + 1; if (s > 0 !== um) t.i.push(a, b, b + 1, a, b + 1, a + 1); else t.i.push(a, b + 1, b, a, a + 1, b + 1); } }
    return this;
  }
  /** Schlauch aus Ringen gleicher Punktzahl (von unten nach oben, je Ring wie eck/ellipse mit x = cos, z = sin); deckel/boden schließen */
  ringe(k, L, col, o = {}) { const n = L[0].length; this.netz(k, (i, j) => L[j][i], n, L.length - 1, col, { zu: true, um: !o.um, beide: o.beide }); const c = typeof col === 'function' ? col(0, L.length - 1) : col; if (o.deckel) this._zu(k, L.at(-1), 1, o.deckel === true ? c : o.deckel); if (o.boden) this._zu(k, L[0], -1, typeof col === 'function' ? col(0, 0) : col); return this; }
  _zu(k, r, s, col) { const m = [0, 1, 2].map((i) => r.reduce((v, p) => v + p[i], 0) / r.length); for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; if (s > 0) this.tri(k, m, b, a, col); else this.tri(k, m, a, b, col); } }
  /** weicher Kasten: Mitte x,z, Unterkante y, Rundung r */
  polster(k, x, y, z, w, h, d, col, r = .06, n = 1) { const ring = (q, Y) => eck(w - q * 2, d - q * 2, Math.max(.01, r - q * .6), n).map(([a, b]) => [x + a, Y, z + b]); return this.ringe(k, [ring(r * .35, y), ring(0, y + r * .5), ring(0, y + h - r * .8), ring(r * .35, y + h - r * .2), ring(r, y + h)], col, { deckel: true }); }
  /** Schlauch durch Punkte mit wechselndem Halbmesser, weich, ohne Lücken an den Knicken */
  schlauch(k, pts, r, col, n = 5) { const m = pts.length, q = (i) => typeof r === 'function' ? r(i / (m - 1)) : Array.isArray(r) ? r[i] : r; let U = null; const L = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m - 1, i + 1)], D = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); U = U ? U.clone().addScaledVector(D, -U.dot(D)).normalize() : new THREE.Vector3(Math.abs(D.y) > .9 ? 1 : 0, Math.abs(D.y) > .9 ? 0 : 1, 0).cross(D).normalize(); const W = D.clone().cross(U); return Array.from({ length: n }, (_, j) => { const t = j / n * Math.PI * 2, c = Math.cos(t) * q(i), s = Math.sin(t) * q(i); return [p[0] + U.x * c + W.x * s, p[1] + U.y * c + W.y * s, p[2] + U.z * c + W.z * s]; }); }); return this.netz(k, (i, j) => L[j][i], n, m - 1, col, { zu: true }); }
}

/** Fleck aus Mitte und weichem Rand: Farben sind Faktoren (1 = unverändert) */
function matte(t, x, y, z, w, d, st, c, s) { const e = .16, i0 = t.p.length / 3, d0 = 1 - st; for (const [q, f] of [[0, d0], [e, 1]]) for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { const u = a * (w / 2 - .06 + q), v = b * (d / 2 - .06 + q); t.p.push(x + u * c + v * s, y, z - u * s + v * c); t.n.push(0, 1, 0); t.c.push(f, f, f); t.u.push(0, 0); } t.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); for (let i = 0; i < 4; i++) { const a = i0 + i, b = i0 + (i + 1) % 4; t.i.push(a, a + 4, b + 4, a, b + 4, b); } }
/** Stoff für die Bodenschatten: dunkelt nur ab, was darunter liegt. b.def('schatten', schattenStoff(), { noShadow: true }) schaltet sie für einen Bau ein, ohne ihn fehlen sie einfach */
let sch = null; export const schattenStoff = () => sch ??= new THREE.MeshBasicMaterial({ name: 'bodenschatten', vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

/** b.ersatz = { papier: 'lack', … } legt Stoffe zusammen, wenn ein Raum Zeichenaufrufe sparen muss */
function hinein(b, G, x, y, z, C, S) { for (const [k, q] of G.T) { const t = b.t(b.ersatz?.[k] ?? k), n0 = t.p.length / 3, p = q.p, n = q.n; for (let i = 0; i < p.length; i += 3) { t.p.push(x + p[i] * C + p[i + 2] * S, y + p[i + 1], z - p[i] * S + p[i + 2] * C); t.n.push(n[i] * C + n[i + 2] * S, n[i + 1], -n[i] * S + n[i + 2] * C); } for (const v of q.c) t.c.push(v); for (const v of q.u) t.u.push(v); for (const v of q.i) t.i.push(v + n0); } }
/** Form in einen Bau setzen: rot = heading, in das die Vorderseite schaut. Gibt { plaetze, teile } im System des Baus zurück */
export function setze(b, F, x, y, z, rot = 0, o = {}) {
  const a = rot + Math.PI, C = Math.cos(a), S = Math.sin(a), P = (u, v) => [x + u * C + v * S, z - u * S + v * C], form = b instanceof Form, aus = { plaetze: [], teile: {} }; hinein(b, F, x, y, z, C, S);
  if (o.koll !== false) for (const c of F.koll) { const [X, Z] = P(c.x, c.z); if (c.art === 'kreis') b.kreis(X, Z, c.r, y + c.y0, y + c.y1, { walkable: true, ...c.o }); else b.kasten(X, Z, c.w, c.d, y + c.y0, y + c.y1, { walkable: true, ...c.o, rot: a + (c.o.rot ?? 0) }); }
  for (const q of F.bilder) { const [X, Z] = P(q.x, q.z); b.bild?.(q.k, X, y + q.y, Z, q.ry + a, q.w, q.h, q.o); }
  if (form) for (const m of F.matten) { const [X, Z] = P(m.x, m.z); b.matten.push({ ...m, x: X, z: Z, a: m.a + a, y: (m.y ?? 0) + y }); } else if (b.T.has('schatten')) for (const m of F.matten) { const [X, Z] = P(m.x, m.z); matte(b.t('schatten'), X, y + (m.y ?? 0) + .006, Z, m.w, m.d, m.st, Math.cos(a + m.a), Math.sin(a + m.a)); }
  for (const p of F.plaetze) { const [X, Z] = P(p.x, p.z), q = { ...p, x: X, y: y + p.y, z: Z, h: p.h + a }; q.h = Math.atan2(Math.sin(q.h), Math.cos(q.h)); aus.plaetze.push(q); if (form) b.plaetze.push(q); }
  for (const t of F.teile) { const [X, Z] = P(t.p[0], t.p[2]); if (!o.beweglich || form) { hinein(b, t.G, X, y + t.p[1], Z, C, S); continue; }
    const g = new THREE.Group(); g.name = t.name; for (const [k, q] of t.G.T) { const B = new THREE.BufferGeometry(); for (const [n, v, s] of [['position', q.p, 3], ['normal', q.n, 3], ['color', q.c, 3], ['uv', q.u, 2]]) B.setAttribute(n, new THREE.Float32BufferAttribute(v, s)); B.setIndex(q.i); const m = new THREE.Mesh(B, b.t(b.ersatz?.[k] ?? k).m); m.name = t.name + ':' + k; m.userData.noShadow = true; g.add(m); }
    g.position.set(X, y + t.p[1], Z); g.rotation.y = a; g.userData.achse = t.achse; b.extra?.push(g); aus.teile[t.name] = g; }
  return aus;
}
const dq = new THREE.Quaternion(), dv = new THREE.Vector3();
/** bewegliches Teil auf einen Winkel stellen (0 = wie gebaut), gemessen um seine eigene Achse */
export function drehe(g, w) { const u = g.userData; u.q0 ??= g.quaternion.clone(); g.quaternion.copy(u.q0).multiply(dq.setFromAxisAngle(dv.set(...u.achse).normalize(), w)); }
/** Verzeichnis aller Möbel nach Namen */
export const MOEBEL = {};
/** Möbel anmelden (jedes merkt sich seine Fassungen selbst: mehrere Räume haben ein eigenes 'mikro' oder 'podest'): bau(F, o) zeichnet die Form, o0 sind die Vorgaben. zufall: so viele Spielarten, nach Ort verteilt (oder o.seed). Rückgabe: (b, x, y, z, rot, o) => { plaetze, teile } */
export function stueck(name, o0, bau) {
  const lager = new Map();
  const form = (o = {}) => { const { koll, beweglich, ...r } = o, k = JSON.stringify(r); let F = lager.get(k); if (!F) { const q = { ...o0, ...r }; F = new Form({ seed: 7 + (q.seed ?? 0) * 101 + name.length * 13 }); bau(F, q); lager.set(k, F); } return F; };
  const f = (b, x, y, z, rot = 0, o = {}) => { if (o0.zufall && o.seed == null) o = { ...o, seed: Math.abs(Math.round(x * 7.3 + z * 13.7)) % o0.zufall }; return setze(b, form(o), x, y, z, rot, o); }; f.form = form; f.vorgabe = o0; MOEBEL[name] = f; return f;
}

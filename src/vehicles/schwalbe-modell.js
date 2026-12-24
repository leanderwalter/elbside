// Die Schwalbe, Modell: DDR-Kleinroller der Sechziger, nach Fotos vermessen (Radstand 1,23 m, Räder 16 Zoll). Kein Herstellerlogo, eigenes Schwalbenabzeichen.
//
// const m = baueSchwalbe(lod = 0, farbe = 'olivgruen' | '#hex' | ['#lack', '#sitzbank'], { zubehoer: { korb: true } });  scene.add(m.object3d)
//   lod 0: alle Stufen (nah mit Knochen, still ohne, fern grob), lod 1: nur die ferne Fassung
//   Ursprung am Boden zwischen den Rädern, Blick nach -z, +x = rechts. Zeichenaufrufe: 2 (Lack und Schilder), 3 mit Windschild, fern 1.
//
// In ein Zweirad einbauen (statt Zweirad._modell):
//   _neuesModell() { this.mo = baueSchwalbe(0, this.farbe, { zubehoer: this.zubehoer }); this.mo.anbauen(this); }   // setzt haut, still_, fern, bn, lack, licht
//   bild(r, dt)  -> this.mo.bild(this, r, dt, zit)   // r: len (+ links), rF, rR, cF, cR; liest v.speed, v.kickT, v.gangT, v.schalt, v.bremst, v.schl, v.km
//   def aus MASSE übernehmen: wb, rR, rF, lenk, griff, raste, sitz, sz, sozius, sozRaste, traeger, auspuff, lampe, auge
//
// Einzeln stellen: lenke(w, + links) rollen(vorn, hinten) federn(vorn, hinten in m, + eingefedert) tacho(kmh) setKm(km) kick(0..1) staender(0..1, 1 = hochgeklappt)
//   schalten(-1..1) hebel(bremse, kupplung 0..1) fussbremse(0..1) traegerAuf(0..1) schwingen(dt, wind) lichter({vorn, hinten, links, rechts})
//   setColor(lack, sitzbank?) setZubehoer(name | {name: an, …}, an): korb, windschild, fuchsschwanz, fahne, kennzeichen (von Haus aus dran), im Winter lichterkette, geweih, geschenke (KETTE.value = Helligkeit, Zeit der Lämpchen)
//   stufe(0 nah | 1 still | 2 fern | 3 nichts)   dispose()
//   m.teile.<name>: Knochen (siehe NAMEN)   m.haken.<name>: Punkte zum Anhängen (THREE.Object3D): traeger, korb, lenker, sozius, fahrer, auspuff
import * as THREE from 'three';
import { Bau, lack, klemm, misch, glatt, oval, PI } from './bikes.js';

const { sin, cos, abs, min, max, sign, hypot } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- Maße und Farben
const R = .273, HB = .615, KOPF = [0, .8, -.278], RAKE = .48, HOCH = .62; // Rad, halber Radstand, Punkt der Lenkachse, Neigung, Klappwinkel des Trägers
/** Zahlen für die Fahrphysik und den Fahrer (Meter, Bogenmaß; [x, y, z] im Modellraum) */
export const MASSE = {
  wb: HB * 2, rR: R, rF: R, dims: { l: 1.8, w: .72, h: 1.16 }, lenk: [KOPF, RAKE], griff: [.262, 1.045, -.14], raste: [.19, .255, .02], sitz: .868, sz: .3, sozius: [0, .874, .57], sozRaste: [.19, .29, .47],
  traeger: [0, .735, .93], traegerZu: [0, .65, .93], korb: [0, .775, .945], paeckchen: [0, 1.02, .93], auspuff: [.166, .232, .92], lampe: [.843, -.475, .52, 1.0], fuss: [0, .19, .115], auge: [0, 1.48, .54], kick: [-.19, .385, .285], federweg: [.07, .075],
};
/** Die acht Farben: Lack, Sitzbank, matt */
export const FARBEN = [
  { id: 'olivgruen', name: { de: 'Olivgrün' }, lack: '#5f6638', sitz: '#2a2520' }, { id: 'billardgruen', name: { de: 'Billardgrün' }, lack: '#17694a', sitz: '#d8cdb4' },
  { id: 'tundragrau', name: { de: 'Tundragrau' }, lack: '#9da08f', sitz: '#6b3a2c' }, { id: 'himmelblau', name: { de: 'Himmelblau' }, lack: '#2c86cc', sitz: '#e2dfd6' },
  { id: 'saharabraun', name: { de: 'Saharabraun' }, lack: '#a67d43', sitz: '#33261d' }, { id: 'safrangelb', name: { de: 'Safrangelb' }, lack: '#e3a01c', sitz: '#222120' },
  { id: 'bordeaux', name: { de: 'Bordeaux' }, lack: '#6d1524', sitz: '#d3c3a4' }, { id: 'mattschwarz', name: { de: 'Mattschwarz' }, lack: '#232427', sitz: '#7b4a2b', matt: true },
];
export const farbeVon = (f) => { if (Array.isArray(f)) return { lack: f[0], sitz: f[1] ?? '#2a2520', matt: FARBEN.some((q) => q.matt && q.lack === f[0]) || f[0] === '#26272a' }; return FARBEN.find((q) => q.id === f || q.name.de === f || q.lack === String(f).toLowerCase()) ?? { lack: f, sitz: '#2a2520' }; };
/** Knochen in dieser Reihenfolge; 0 bis 3 und 7 wie bei allen Zweirädern in bikes.js */
export const NAMEN = ['wurzel', 'lenkung', 'vorderrad', 'hinterrad', 'nadel', 'kickstarter', 'schalthebel', 'staender', 'schwingeVorn', 'schwingeHinten', 'traeger', 'fuchs1', 'fuchs2', 'fuchs3', 'rute', 'fahne1', 'fahne2', 'handbremse', 'kupplung', 'fussbremse', 'peitsche'];
const K = Object.fromEntries(NAMEN.map((n, i) => [n, i]));

// ---------------------------------------------------------------- Werkzeug für gewölbtes Blech
/** weiche Kurve durch Stützzeilen [u, a, b, …], u steigend */
function spur(Z) {
  const n = Z.length, m = Z[0].length - 1;
  return (u) => {
    let i = 0; while (i < n - 2 && u > Z[i + 1][0]) i++; const a = Z[i], b = Z[i + 1], p = Z[i - 1], q = Z[i + 2], h = b[0] - a[0] || 1e-6, t = klemm((u - a[0]) / h, 0, 1), t2 = t * t, t3 = t2 * t, o = [];
    for (let j = 1; j <= m; j++) { const s = (b[j] - a[j]) / h, m0 = p ? (b[j] - p[j]) / (b[0] - p[0]) : s, m1 = q ? (q[j] - a[j]) / (q[0] - a[0]) : s; o.push((2 * t3 - 3 * t2 + 1) * a[j] + (t3 - 2 * t2 + t) * h * m0 + (3 * t2 - 2 * t3) * b[j] + (t3 - t2) * h * m1); } return o;
  };
}
/** dasselbe, u = Weglänge der ersten d Werte (0..1) */
function weg(P, d = P[0].length) { let s = 0; const Z = P.map((p, i) => { if (i) { let q = 0; for (let k = 0; k < d; k++) q += (p[k] - P[i - 1][k]) ** 2; s += Math.sqrt(q); } return [s, ...p]; }); for (const z of Z) z[0] /= s; return spur(Z); }
/** Punktgitter G[i][j] = [x, y, z] als glatte Haut. o.zu: j geschlossen, o.hin: Richtung der Außenseite (sonst weg vom Schwerpunkt), o.innen: Farbe der Rückseite (matt, mit o.glanz wie vorn), o.t: Blechstärke, o.ab: nur Versatz entlang der Normalen */
function haut(b, G, o = {}) {
  const m = G.length, n = G[0].length, v = [], ix = [], c = V(0, 0, 0), N = V(0, 0, 0), P = V(0, 0, 0); for (const r of G) for (const p of r) { v.push(...p); c.x += p[0]; c.y += p[1]; c.z += p[2]; } c.divideScalar(m * n); const spitz = []; for (let i = 0; i < m; i++) { const q = [0, 1, 2].map((k) => { let w = 0; for (let j = 0; j < n; j++) w += v[(i * n + j) * 3 + k]; return w / n; }); let weit = 0; for (let j = 0; j < n; j++) weit = max(weit, hypot(v[(i * n + j) * 3] - q[0], v[(i * n + j) * 3 + 1] - q[1], v[(i * n + j) * 3 + 2] - q[2])); if (n > 3 && weit < .0012) { spitz.push(i); for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++) v[(i * n + j) * 3 + k] = q[k]; } }
  const eng = (a, b) => abs(v[a * 3] - v[b * 3]) + abs(v[a * 3 + 1] - v[b * 3 + 1]) + abs(v[a * 3 + 2] - v[b * 3 + 2]) < .0011;
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < (o.zu ? n : n - 1); j++) { const a = i * n + j, d = i * n + (j + 1) % n, e = a + n, f = d + n; if (!eng(a, d)) ix.push(a, d, e); if (!eng(e, f)) ix.push(d, f, e); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); const p = g.attributes.position, q = g.attributes.normal; let s = 0; for (const i of spitz) { N.set(0, 0, 0); for (let j = 0; j < n; j++) N.add(P.fromBufferAttribute(q, i * n + j)); N.normalize(); for (let j = 0; j < n; j++) q.setXYZ(i * n + j, N.x, N.y, N.z); }
  for (let i = 0; i < p.count; i++) { N.fromBufferAttribute(q, i); s += o.hin ? N.x * o.hin[0] + N.y * o.hin[1] + N.z * o.hin[2] : N.dot(P.fromBufferAttribute(p, i).sub(c)); }
  if (s < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.setIndex(ix); for (let i = 0; i < q.count; i++) q.setXYZ(i, -q.getX(i), -q.getY(i), -q.getZ(i)); }
  if (o.ab) for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + q.getX(i) * o.ab, p.getY(i) + q.getY(i) * o.ab, p.getZ(i) + q.getZ(i) * o.ab);
  if (o.innen) { const r = g.clone(), a = r.attributes.position, d = r.attributes.normal, t = o.t ?? .005, w = [...ix]; for (let i = 0; i < a.count; i++) { a.setXYZ(i, a.getX(i) - d.getX(i) * t, a.getY(i) - d.getY(i) * t, a.getZ(i) - d.getZ(i) * t); d.setXYZ(i, -d.getX(i), -d.getY(i), -d.getZ(i)); } for (let i = 0; i < w.length; i += 3) { const k = w[i + 1]; w[i + 1] = w[i + 2]; w[i + 2] = k; } r.setIndex(w); const fc = b.c.clone(), fm = b.m; b.c.set(o.innen); b.m = o.glanz ? fm : [.7, 0, 0, fm[3]]; b.add(r); b.c.copy(fc); b.m = fm; }
  b.add(g); return b;
}
/** gebogenes Rohr durch Punkte, k Teile je Abschnitt (sparsam: gerade Stücke bleiben ein Teil), zu = Ring */
function zug(b, P, r, k = 2, seg = 5, zu = false) {
  if (b.lod) { k = 1; seg = 3; } const n = P.length, L = [0], Q0 = zu ? [P[n - 1], ...P, P[0], P[1]] : P, o = zu ? 1 : 0; for (let i = 1; i < Q0.length; i++) L.push(L[i - 1] + (hypot(Q0[i][0] - Q0[i - 1][0], Q0[i][1] - Q0[i - 1][1], Q0[i][2] - Q0[i - 1][2]) || 1e-5)); const f = spur(Q0.map((p, i) => [L[i], ...p])), X = [];
  for (let i = o; i < o + (zu ? n : n - 1); i++) for (let j = 0; j < k; j++) X.push(V(...f(misch(L[i], L[i + 1], j / k)))); if (!zu) X.push(V(...P[n - 1])); const m = X.length, T = V(0, 0, 0), T1 = V(0, 0, 0), N = V(0, 0, 0), B = V(0, 0, 0), q = new THREE.Quaternion(), v = [], w = [], ix = [];
  for (let i = 0; i < m; i++) { T.subVectors(X[zu ? (i + 1) % m : min(m - 1, i + 1)], X[zu ? (i + m - 1) % m : max(0, i - 1)]).normalize(); if (!i) N.set(abs(T.y) > .9 ? 1 : 0, abs(T.y) > .9 ? 0 : 1, 0); else N.applyQuaternion(q.setFromUnitVectors(T1, T)); N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N); T1.copy(T); for (let j = 0; j < seg; j++) { const a = j / seg * 2 * PI, c = cos(a), s = sin(a), x = N.x * c + B.x * s, y = N.y * c + B.y * s, z = N.z * c + B.z * s; v.push(X[i].x + x * r, X[i].y + y * r, X[i].z + z * r); w.push(x, y, z); } }
  for (let i = 0; i < (zu ? m : m - 1); i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, c = i * seg + (j + 1) % seg, d = ((i + 1) % m) * seg + j, e = ((i + 1) % m) * seg + (j + 1) % seg; ix.push(a, c, d, c, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(w, 3)); g.setIndex(ix); b.add(g); return b;
}
/** Ringe zu einem geschlossenen Körper; Enden als Fächer */
function koerper(b, G, o = {}) { haut(b, G, { ...o, zu: true }); if (o.offen) return b; for (const k of [0, G.length - 1]) { const r = G[k], n = r.length, m = [0, 1, 2].map((a) => r.reduce((s, p) => s + p[a], 0) / n), w = G[k ? k - 1 : 1], u = [0, 1, 2].map((a) => m[a] - w.reduce((s, p) => s + p[a], 0) / n); haut(b, [r, r.map(() => m)], { zu: true, hin: u }); } return b; }
/** Drehkörper um die x-Achse: Profil [[x, r], …] */
const dreh = (b, prof, y, z, n, o = {}) => haut(b, Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI; return prof.map(([x, r]) => [x, y + sin(a) * r, z + cos(a) * r]); }).concat([prof.map(([x, r]) => [x, y, z + r])]), o);
/** Drehkörper um eine beliebige Achse durch p (Richtung d): Profil [[h, r], …] */
function topf(b, p, d, prof, n = 16, o = {}) { const D = V(...d).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), D), t = V(0, 0, 0), c = b.lod ? 6 : n; return haut(b, prof.map(([h, r]) => Array.from({ length: c }, (_, i) => { const a = i / c * 2 * PI; t.set(cos(a) * r, h, sin(a) * r).applyQuaternion(q); return [p[0] + t.x, p[1] + t.y, p[2] + t.z]; })), { zu: true, ...o }); }
/** Querschnitt einer spiegelgleichen Schale: r = [Sy, Sz, Ey, Ez, w, e]: Mittellinie S, Rand E, halbe Breite w, Eckigkeit e; v -1..1 */
const schnitt = (r, v) => { const a = abs(v) * PI / 2, k = 2 / r[5], g = sin(a) ** k, h = 1 - max(0, cos(a)) ** k; return [sign(v) * r[4] * g, r[0] + (r[2] - r[0]) * h, r[1] + (r[3] - r[1]) * h]; };
const schale = (T, nu, nv, u0 = 0, u1 = 1) => Array.from({ length: nu + 1 }, (_, i) => { const r = T(u0 + (u1 - u0) * i / nu); return Array.from({ length: 2 * nv + 1 }, (_, j) => schnitt(r, (j - nv) / nv)); });
/** Punkt auf der rechten Flanke einer Schale bei (y, z): [x, Normale] */
function flanke(T) {
  const n = 160, L = Array.from({ length: n + 1 }, (_, i) => T(i / n)), x = (y, z) => { let best = 1e9, X = 0; for (const r of L) { const ay = r[2] - r[0], az = r[3] - r[1], l = ay * ay + az * az || 1e-9, h = klemm(((y - r[0]) * ay + (z - r[1]) * az) / l, 0, 1), d = (r[0] + ay * h - y) ** 2 + (r[1] + az * h - z) ** 2; if (d < best) { best = d; const c = (1 - h) ** (r[5] / 2); X = r[4] * sin(Math.acos(min(1, c))) ** (2 / r[5]); } } return X; };
  return (y, z) => { const e = .012, X = x(y, z), N = V(1, -(x(y + e, z) - x(y - e, z)) / e / 2, -(x(y, z + e) - x(y, z - e)) / e / 2).normalize(); return [X, N]; };
}

// ---------------------------------------------------------------- Formen (aus Fotos abgegriffen)
// Heckhaube: Mittellinie [y, z] vom Hals über die Sitzbank bis zur Heckkante, dazu der Punkt auf der Unterkante mit Radausschnitt, halbe Breite, Eckigkeit
const HAUBE = weg([
  [.55, .168, .275, .176, .119, 2.3], [.615, .179, .275, .205, .1215, 2.4], [.69, .19, .275, .25, .126, 2.6], [.735, .212, .275, .31, .133, 2.9], [.743, .285, .276, .39, .145, 3.1], [.743, .41, .285, .45, .154, 3.2], [.74, .54, .33, .49, .158, 3.1], [.729, .65, .362, .56, .158, 3], [.704, .745, .366, .65, .154, 2.8],
  [.66, .82, .35, .73, .145, 2.6], [.60, .868, .332, .79, .13, 2.5], [.53, .902, .316, .84, .11, 2.4], [.45, .922, .305, .88, .083, 2.3], [.375, .931, .302, .91, .052, 2.2], [.315, .934, .303, .927, .02, 2.1]], 4);
const TUNNEL = weg([[.556, .205, .28, .205, .117, 2.25], [.545, .14, .28, .14, .117, 2.2], [.54, .07, .28, .075, .116, 2.2], [.542, 0, .28, .01, .1145, 2.2], [.557, -.06, .28, -.045, .1125, 2.2], [.589, -.115, .28, -.09, .11, 2.2], [.636, -.16, .28, -.13, .106, 2.2], [.69, -.188, .28, -.17, .1, 2.2], [.745, -.202, .28, -.215, .092, 2.2]], 4);
const FENDER = weg([[.592, -.806, .579, -.796, .044, 2.3], [.616, -.793, .577, -.783, .056, 2.3], [.645, -.754, .574, -.748, .069, 2.3], [.668, -.695, .573, -.70, .078, 2.3], [.684, -.62, .57, -.635, .085, 2.3], [.687, -.54, .556, -.565, .088, 2.4], [.672, -.46, .522, -.503, .092, 2.5], [.63, -.395, .462, -.457, .094, 2.6], [.56, -.35, .39, -.428, .095, 2.7], [.475, -.318, .32, -.402, .094, 2.7], [.385, -.294, .262, -.372, .092, 2.7], [.295, -.274, .222, -.335, .088, 2.6], [.22, -.256, .205, -.275, .082, 2.4]], 4);
// Beinschild: Zeilen nach Höhe: y, halbe Breite, z am Außenrand, z am Keder (|x| ≈ ,155), z der Mittelsäule hinten
const SCHILD = spur([[.205, .226, -.205, -.27, -.195], [.3, .24, -.222, -.298, -.2], [.42, .25, -.243, -.32, -.205], [.54, .255, -.256, -.336, -.205], [.64, .256, -.258, -.335, -.2], [.735, .252, -.246, -.315, -.192], [.81, .24, -.226, -.282, -.182], [.856, .218, -.208, -.254, -.173], [.885, .188, -.197, -.233, -.167], [.9, .15, -.19, -.217, -.164], [.906, .118, -.186, -.209, -.163]]);
/** Zeile des Beinschilds bei Höhe y: t 0 = Außenrand, 1 = Mitte -> [x, z] (rechte Hälfte) */
function schildZeile(y) { const [w, zo, zi, zb] = SCHILD(y), k = min(1, w / .235), q = min(1, w / .2); return weg([[w, zo + .014], [w - .007, zo + .001], [misch(.155 * k, w, .55), misch(zi, zo, .42)], [.155 * k, zi + .004], [.13 * q, zi + .008], [.108 * q, misch(zi, zb, .42)], [.09 * q, misch(zi, zb, .84)], [.055 * q, zb - .004], [0, zb]]); }
const schildPunkt = (y, t, s = 1) => { const [x, z] = schildZeile(y)(t); return [s * x, y, z]; };
// Lampenmaske: Außenrand (rechte Hälfte, t 0 = oben Mitte, 1 = unten Mitte)
const MASKE = spur([[0, 0, .925, -.243], [.1, .07, .921, -.243], [.19, .122, .908, -.245], [.27, .148, .875, -.262], [.37, .157, .815, -.292], [.49, .159, .735, -.327], [.6, .159, .655, -.347], [.69, .158, .6, -.35], [.76, .15, .568, -.352], [.83, .122, .592, -.378], [.91, .068, .645, -.418], [1, 0, .678, -.44]]);
const LY = .841, LZ = -.456; // Mitte und Vorderkante des Scheinwerfers
const lampe = (t, k = 1) => { const a = PI / 2 - PI * t, c = cos(a), s = sin(a), e = 2 / 4.2, y = sign(s) * abs(s) ** e; return [.09 * k * abs(c) ** e, LY + .088 * k * y, LZ + .01 * (1 - y)]; };
/** Lampenmaske zwischen Scheinwerferrahmen (r = 0) und Außenrand (r = 1) */
const maske = (t, r) => { const a = lampe(t), b = MASKE(t), o = glatt(.12, .3, t) * (1 - glatt(.8, 1, t)); return [a[0] + (b[0] - a[0]) * r ** misch(1.1, 1.9, o), a[1] + (b[1] - a[1]) * r ** misch(1.9, 1.25, o), a[2] + (b[2] - a[2]) * r ** misch(.95, .82, o)]; };
/** Deckfläche der Maske oben: Höhe bei z */
const deck = (z) => { const r = klemm((z - LZ) / (-.243 - LZ), 0, 1) ** (1 / .95); return LY + .088 + (.925 - LY - .088) * r ** 1.9; };
const TACHO = { p: [.043, deck(-.388) + .036, -.384], a: .74, r: .043 }, ZUEND = { p: [-.052, deck(-.37) + .002, -.37], r: .025 };

const CHROM = '#e2e5e8', ALU = '#aeb3b6', GUMMI = '#1a1b1d', SCHWARZ = '#26282b', GUSS = '#8b8f92', CREME = '#ece5d2', ORANGE = '#f26a04', KEDER = '#e4dfcf', INNEN = '#5a5a58';
const chrom = (b, r = .1) => b.mat(CHROM, r, .92), alu = (b) => b.mat(ALU, .38, .6), gummi = (b) => b.mat(GUMMI, .88), dunkel = (b) => b.mat(SCHWARZ, .42, .25), lackiert = (b, c = '#ffffff', r = .24) => b.mat(c, r, .04, 0, 1);
const spiegeln = (P) => [...P, ...P.slice(0, -1).reverse().map(([x, ...r]) => [-x, ...r])], rund = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * 2 * PI, i)), reihe = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n, i));

function rad(b, z, hinten) {
  const f = !b.lod, y = R, h = hinten ? .072 : .067;
  gummi(b); dreh(b, spiegeln(f ? [[-.022, .212], [-.0355, .234], [-.029, .2615], [0, .2735]] : [[-.034, .214], [-.03, .264]]), y, z, f ? 28 : 12);
  chrom(b, .16); dreh(b, spiegeln(f ? [[-.023, .216], [-.0265, .204], [0, .192]] : [[-.026, .216], [0, .186]]), y, z, f ? 22 : 8);
  alu(b); if (!f) return dreh(b, [[-.05, .0004], [0, h], [.05, .0004]], y, z, 6);
  dreh(b, spiegeln([[-.05, .012], [-.051, h * .9], [-.043, h], [0, h - .002]]), y, z, 12); b.mat('#777b7e', .5, .5).welle(.014, .15, 0, y, z, 6);
  b.mat('#d4d8db', .28, .75); for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI, q = i % 2 ? .034 : -.034, d = (i >> 1) % 2 ? .32 : -.32, c = cos(a + d), s = sin(a + d); b.stab([q, y + s * h * .95, z + c * h * .95], [q * .25, y + sin(a) * .194, z + cos(a) * .194], .0021, .0019, 3); }
}

/** Aufbau, Räder, Lenkung: alles, was Lack-Material trägt */
function baueLack(lod, zu) {
  const b = new Bau(lod), f = !lod, W = (x, y) => f ? x : y; b.bone(0);
  // ---- Heckhaube, innen dunkel, Rollkante unten, Sicke und zwei Rippen je Seite
  lackiert(b); haut(b, schale(HAUBE, W(21, 7), W(6, 3)));
  if (f) {
    b.mat('#2c2e2a', .95); haut(b, schale((u) => { const r = HAUBE(u); return [r[0] - .012, r[1] - .012, r[2] + .004, r[3], r[4] - .007, r[5]]; }, 8, 2, .24), { hin: [0, -1, -.4] });
    const F = flanke(HAUBE), an = (y, z, d) => { const [x, n] = F(y, z); return [x + n.x * d, y + n.y * d, z + n.z * d]; };
    const O = weg([[.288, .315], [.40, .318], [.50, .328], [.565, .352], [.597, .402], [.604, .47], [.602, .63], [.59, .72], [.55, .795], [.475, .85], [.39, .878], [.318, .892]]), U = weg([[.287, .327], [.287, .35], [.287, .375], [.288, .40], [.297, .448], [.345, .489], [.376, .55], [.379, .63], [.368, .71], [.347, .78], [.327, .845], [.315, .878]]);
    b.beide(() => {
      lackiert(b, '#e8e8e8'); zug(b, reihe(12, (u) => { const r = HAUBE(u); return [r[4], r[2], r[3]]; }), .0056, 1, 3); lackiert(b);
      haut(b, [0, .07, .5, 1].map((s, k) => reihe(18, (u) => { const p = O(u), q = U(u); return an(misch(p[0], q[0], s), misch(p[1], q[1], s), k ? .0065 : -.0015); })), { hin: [1, 0, 0] });
      for (const [y, z0, z1] of [[.524, .365, .77], [.457, .372, .805]]) haut(b, [0, .05, .2, .5, .8, 1].map((t) => { const h = [.0008, .006, .0088, .0078, .0045, .0006][[0, .05, .2, .5, .8, 1].indexOf(t)], z = misch(z0, z1, t), yy = y - (t - .3) * .012; return [-1, 0, 1].map((q) => an(yy + q * h, z, q ? .0055 : .006 + h)); }), { hin: [1, 0, 0] });
      chrom(b); const [x, n] = F(.69, .5); topf(b, [x, .69, .5], [n.x, n.y, n.z], [[0, .013], [.004, .012], [.005, .001]], 8);
    });
    b.mat('#1d1e1c', .9); { const r = HAUBE(.004); zug(b, reihe(10, (t) => { const p = schnitt(r, t * 2 - 1); return [p[0], p[1] - .001, p[2] - .003]; }), .0026, 1, 3); } // Fuge zum Tunnel
  }
  // ---- Tunnel, Beinschild (von vorn und hinten sichtbar), Lampenmaske
  lackiert(b); haut(b, schale(TUNNEL, W(10, 4), W(6, 3)));
  { const Y = f ? [.205, .33, .48, .62, .735, .815, .865, .893, .906] : [.205, .4, .62, .81, .906], q = f ? [0, .05, .17, .33, .45, .56, .68, .84, 1] : [0, .3, .62, 1], G = Y.map((y) => { const z = schildZeile(y); return spiegeln(q.map((t) => { const [x, zz] = z(t); return [x, y, zz]; })); });
    haut(b, G, { hin: [0, 0, 1], innen: '#ffffff', glanz: true, t: .005 }); if (f) zug(b, [...Y.map((y) => schildPunkt(y, 0)), [0, .908, -.167], ...Y.map((y) => schildPunkt(y, 0, -1)).reverse()], .005, 1, 4); }
  { const n = W(13, 5), m = W(5, 2), kranz = (g) => { const q = reihe(n, g); return [...q, ...q.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])]; }, G = reihe(m, (r) => kranz((t) => maske(t, r ** 1.15))), L = (k, z) => kranz((t) => { const p = lampe(t, k); return [p[0], p[1], p[2] + z]; });
    lackiert(b); haut(b, G, { zu: true }); if (f) { b.mat('#33342f', .95); haut(b, G.slice(3).map((r) => r.map(([x, y, z]) => [x * .985, y - .004, z + .005])), { zu: true, hin: [0, -.3, 1] }); }
    b.mat('#d6d5cd', .2, .45); haut(b, f ? [L(1.02, .006), L(1.045, -.008), L(1.0, -.016), L(.88, .002)] : [L(1.03, .004), L(.88, -.012)], { zu: true, hin: [0, 0, -1] }); if (f) { b.mat('#8d9091', .25, .8); haut(b, [L(.885, .0015), L(.6, .004)], { zu: true, hin: [0, 0, -1] }); }
    // gewölbtes Streuglas: dunkler Rand, helle Mitte wie ein Spiegel dahinter
    const g = (P, c, r, k = 0) => { b.mat(c, r, k, 1); topf(b, [0, LY, LZ], [0, -.03, -1], P, 18, { hin: [0, 0, -1] }); }; if (f) { chrom(b); topf(b, [0, LY, LZ], [0, -.03, -1], [[-.004, .0835], [.006, .0825], [.007, .076]], 20, { hin: [0, 0, -1] }); g([[.004, .0775], [.0125, .064], [.0185, .04], [.0215, .018], [.0222, .0004]].map(([h, r]) => [.004 + (h - .004) * .62, r]), '#dfe4e2', .2, .06); b.mat('#cfd6d5', .26, .05, 1); for (let i = -5; i <= 5; i++) { const x = i * .0125, h = Math.sqrt(max(0, .0715 ** 2 - x * x)); b.kasten(.0022, h * 1.5, .003, x, LY, LZ - .0085 - .0072 * (1 - (x / .0775) ** 2), { f: 0 }); } } /* Glas statt Chromkugel: flacher, matter, mit senkrechten Streurippen */ else g([[-.012, .08], [.014, .001]], '#e8e4d6', .1); }
  if (f) {
    b.mat(KEDER, .5); b.beide(() => zug(b, [.14, .2, .27, .37, .49, .6, .7, .755].map((t) => { const p = MASKE(t); return [p[0] + .002, p[1], p[2] - .001]; }), .0048, 2, 3));
    chrom(b); b.beide(() => { for (const t of [.29, .74]) { const p = maske(t, .96); topf(b, p, [.75, .1, -.65], [[0, .0085], [.0045, .006], [.005, .001]], 7); } });
    { const p = [0, .714, -.434], d = [0, -.16, -1]; topf(b, p, d, [[-.004, .031], [.007, .031], [.008, .024]], 14); b.mat('#5c6063', .4, .6); topf(b, p, d, [[.006, .025], [.007, .001]], 12); chrom(b, .2); for (let i = -2; i <= 2; i++) b.kasten(.004, .042 - abs(i) * .007, .004, i * .0088, .7135, -.4425, { rx: .16, f: 0 }); } // Hupe
    b.mat('#b8bab8', .4, .3); koerper(b, [.905, .913].map((y) => rund(12, (a) => [cos(a) * .078, y - sin(a) * .008, -.2 + sin(a) * .05]))); // Platte über dem Lenkkopf
    chrom(b); topf(b, ZUEND.p, [0, 1, .1], [[-.004, .027], [.003, .027], [.006, .022], [.007, .001]], 14); dunkel(b).kasten(.011, .018, .034, ZUEND.p[0], ZUEND.p[1] + .013, ZUEND.p[2], { ry: .5, rx: .1, f: 0 });
    const [tx, ty, tz] = TACHO.p, ta = [0, cos(TACHO.a), sin(TACHO.a)], r = TACHO.r; dunkel(b); topf(b, [tx, ty, tz], ta, [[-.044, r + .001], [-.004, r + .003]], 16); chrom(b); topf(b, [tx, ty, tz], ta, [[-.006, r + .003], [.003, r + .006], [.0055, r + .002], [.0005, r - .002]], 24);
    b.bone(K.nadel); { const alt = b.mx; b.mx = new THREE.Matrix4().makeTranslation(tx, ty, tz).multiply(new THREE.Matrix4().makeRotationX(TACHO.a)).multiply(new THREE.Matrix4().makeRotationY(NULL)); b.mat('#d8261a', .4).kasten(.0034, .0014, .044, 0, .0042, -.0125, { f: 0 }).kasten(.006, .0014, .012, 0, .0042, .009, { f: 0 }); dunkel(b); topf(b, [0, .003, 0], [0, 1, 0], [[0, .006], [.0034, .001]], 8); b.mx = alt; } b.bone(0);
  }
  // ---- Trittbretter mit Gummi und Alukante, Zierleiste am Tunnel
  b.beide(() => {
    const T = (k, y) => rund(W(12, 6), (a) => { const e = 2 / 5, c = cos(a), s = sin(a); return [.183 + sign(c) * abs(c) ** e * (.069 + k), y, -.05 + sign(s) * abs(s) ** e * (.18 + k)]; });
    b.mat('#c9cdd0', .25, .7); koerper(b, f ? [T(0, .221), T(.003, .238)] : [T(0, .22), T(0, .242)]); if (f) { gummi(b); koerper(b, [T(-.007, .24), T(-.008, .2445)]); b.mat('#2f3033', .85); for (let i = 0; i < 5; i++) b.kasten(.005, .003, .31, .138 + i * .0225, .2455, -.05, { f: 0 }); b.mat('#cfd2d4', .24, .75).kasten(.004, .032, .31, .1165, .305, -.04, { f: 0 }); b.mat('#4a4c4e', .6).kasten(.0045, .008, .2, .1175, .305, -.01, { f: 0 }); }
  });
  // ---- Sitzbank: Keder, Alukante unten, Riemen, Griffbügel
  { const S = weg([[.122, .801, .058, .024, 2.4], [.134, .802, .09, .043, 2.6], [.163, .802, .11, .059, 2.9], [.225, .802, .125, .069, 3.1], [.32, .801, .133, .071, 3.3], [.42, .801, .137, .07, 3.3], [.53, .804, .139, .071, 3.3], [.63, .807, .137, .072, 3.3], [.69, .806, .13, .0665, 3.1], [.72, .802, .114, .054, 2.8], [.734, .798, .088, .037, 2.5]], 1);
    b.mat('#ffffff', .52, 0, 0, 2); koerper(b, (f ? [0, .03, .075, .16, .32, .5, .68, .84, .93, .975, 1] : [0, .08, .5, .93, 1]).map((u) => { const [z, y, a, h, e] = S(u); return oval(z, y, a, h, e, W(16, 8)); }));
    if (f) {
      const ring = (w, k) => { const P = [.012, .05, .12, .3, .5, .7, .88, .955, .99].map((u) => { const [z, y, a, h, e] = S(u); return [a * k * cos(w) ** (2 / e), y + h * sign(w) * sin(abs(w)) ** (2 / e), z]; }); return [...P, ...P.map(([x, y, z]) => [-x, y, z]).reverse()]; };
      b.mat('#c8c4ba', .6); zug(b, ring(.62, 1.004), .0034, 1, 3, true); b.mat('#cdd1d4', .22, .75); zug(b, ring(-.9, 1), .0074, 1, 3, true);
      b.mat('#ffffff', .6, 0, 0, 2); { const [z, y, a, h, e] = S(.52); haut(b, [-.014, -.012, .012, .014].map((d, i) => oval(z + d, y, a + (i % 3 ? .0045 : 0), h + (i % 3 ? .0045 : 0), e, 16)), { zu: true }); }
      chrom(b); zug(b, spiegeln([[.072, .69, .735], [.075, .76, .752], [.072, .80, .77], [.055, .82, .785], [0, .824, .789]]), .0066, 2, 5); dunkel(b); topf(b, [.0, .5385, .05], [0, 1, .05], [[-.004, .009], [.006, .009], [.007, .014], [.014, .0125], [.0145, .001]], 8); // Benzinhahn
    } else chrom(b).stab([-.07, .8, .785], [.07, .8, .785], .009); }
  // ---- Triebwerk: Block, Zylinder mit Rippen, Krümmer, Auspuff rechts
  b.mat(GUSS, .5, .45).kasten(.17, .14, .26, 0, .245, .14, { f: .035 }); if (f) { b.mat('#7d8184', .55, .4); b.welle(.066, .2, 0, .25, .175, 12); for (let i = 0; i < 4; i++) b.kasten(.115, .1, .009, 0, .325 + i * .006, -.06 - i * .025, { rx: .2, f: 0 }); b.kasten(.055, .07, .13, 0, .315, -.09, { rx: .2, f: 0 }); b.mat('#8d6b4c', .4, .6); zug(b, [[.03, .31, -.15], [.075, .255, -.19], [.12, .206, -.165], [.148, .19, -.09], [.152, .189, -.01]], .0145, 1, 6); }
  chrom(b, .12); { const p = [.152, .189, -.02], q = [.166, .232, .905], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = hypot(...d), an = (s) => [p[0] + d[0] / l * s, p[1] + d[1] / l * s, p[2] + d[2] / l * s]; topf(b, p, d, f ? [[0, .0165], [.13, .0215], [.28, .033], [.32, .0348], [l - .03, .0355], [l - .004, .029], [l + .001, .0004]] : [[0, .017], [.3, .034], [l, .034], [l, .001]], 14); if (f) { for (const s of [.33, .68]) topf(b, an(s), d, [[-.008, .034], [-.005, .0384], [.005, .0384], [.008, .034]], 12); b.mat('#111', .9); topf(b, q, d, [[0, .0115], [.013, .0115], [.0132, .001]], 8); } }
  // ---- Hinten: Federbeine, Halter, Soziusrasten, Rücklicht, Kennzeichenhalter
  if (f) b.beide((s) => {
    dunkel(b).stab([.088, .43, .575], [.086, .56, .55], .021, .021, 7); b.mat('#50555a', .4, .5).kasten(.012, .05, .13, .112, .262, .48, { rx: -.12, f: 0 }); if (s > 0) chrom(b).kasten(.02, .045, .02, .15, .235, .495, { f: 0 }); alu(b).stab([.118, .262, .5], [.168, .262, .5], .009, .009, 5);
    gummi(b); topf(b, [.168, .245, .515], [.12, .55, -.3], [[0, .013], [.024, .0162], [.027, .0138], [.05, .0162], [.053, .0138], [.076, .016], [.079, .019], [.089, .018], [.091, .0004]], 7);
  });
  if (f) { dunkel(b).kasten(.05, .06, .04, 0, .515, .918, { f: 0 }); topf(b, [0, .52, .93], [0, 0, 1], [[0, .036], [.005, .05], [.03, .055]], 14); chrom(b); topf(b, [0, .52, .96], [0, 0, 1], [[-.002, .0555], [.002, .059], [.007, .058], [.008, .053]], 18); }
  b.mat('#b80d08', .14, 0, 2); topf(b, [0, .52, .963], [0, 0, 1], f ? [[.003, .054], [.016, .051], [.025, .041], [.03, .023], [.031, .001]] : [[-.03, .053], [.024, .045], [.028, .001]], 18, { hin: [0, 0, 1] });
  if (zu.kennzeichen) { dunkel(b).kasten(.112, .138, .006, 0, .385, .955, { rx: -.1, f: 0 }); if (f) b.kasten(.03, .05, .02, 0, .43, .938, { f: 0 }); else b.mat('#f3f1ea', .6).kasten(.1, .125, .004, 0, .385, .961, { rx: -.1 }); }
  // ---- Hauptständer (Knochen 7, in Ruhe unten), Kickstarter, Schaltwippe links, Fußbremse rechts
  b.bone(K.staender).mat('#6d7174', .45, .5); b.beide(() => zug(b, [[.045, .19, .115], [.062, .13, .108], [.085, .05, .078], [.1, .013, .066], [.118, .009, .06]], .0095, 1, 5)); if (f) b.stab([-.06, .13, .108], [.06, .13, .108], .007, .007, 5).stab([-.1, .19, .115], [.1, .19, .115], .009, .009, 5);
  if (f) {
    b.bone(K.kickstarter); chrom(b); zug(b, [[-.112, .3, .13], [-.135, .3, .13], [-.142, .33, .135], [-.143, .375, .165], [-.143, .386, .21], [-.143, .386, .275], [-.15, .386, .287], [-.165, .386, .289]], .0078, 1, 5); topf(b, [-.108, .3, .13], [-1, 0, 0], [[0, .017], [.03, .017], [.034, .001]], 10); gummi(b); topf(b, [-.158, .386, .289], [-1, 0, 0], [[0, .013], [.016, .0162], [.02, .014], [.036, .0162], [.04, .014], [.053, .0155], [.056, .0004]], 7);
    b.bone(K.schalthebel); chrom(b); zug(b, [[-.13, .272, .1], [-.15, .285, .04], [-.155, .315, -.03], [-.158, .335, -.07], [-.175, .338, -.078]], .0062, 1, 4); zug(b, [[-.13, .272, .1], [-.15, .268, .13], [-.165, .272, .155], [-.185, .274, .158]], .0062, 1, 4); gummi(b).stab([-.165, .338, -.078], [-.2, .338, -.078], .0118, .0118, 6).stab([-.175, .274, .158], [-.205, .274, .158], .0118, .0118, 6);
    b.bone(K.fussbremse); chrom(b); zug(b, [[.128, .262, .04], [.15, .27, -.02], [.158, .298, -.1], [.17, .306, -.135]], .0068, 1, 4); b.kasten(.045, .008, .03, .182, .308, -.142, { rx: .3, f: 0 }); b.bone(0);
  }
  // ---- Hinterradschwinge und Räder
  b.bone(K.schwingeHinten); if (f) { b.beide(() => { dunkel(b).stab([.066, .25, .25], [.068, R, HB], .0145, .013, 6); chrom(b).stab([.086, .315, .592], [.088, .45, .572], .0125, .0125, 7); dunkel(b).kasten(.02, .05, .035, .082, .29, HB - .015, { f: 0 }); }); b.mat('#6a6f73', .45, .6).welle(.0115, .19, 0, R, HB, 6); b.mat('#2f3134', .55).kasten(.022, .062, .34, -.062, .268, .43, { rx: -.03, f: .009 }).welle(.062, .02, -.062, R, HB, 14); }
  rad(b.bone(K.hinterrad), HB, true);
  // ---- Gepäckträger: zusammengeklappt schräg am Heck, mit Korb waagerecht
  if (f) { chrom(b.bone(0)); b.beide(() => { b.stab([.062, .729, .802], [.058, .672, .762], .0055, .0055, 5).stab([.0605, .7, .86], [.052, .6, .815], .005, .005, 5).kasten(.017, .03, .006, .058, .672, .757, { rx: -.5, f: 0 }); }); } // Halter: Scharnier und Stütze am Heck
  { const alt = b.mx; b.bone(K.traeger); if (!zu.korb && !zu.geschenke) b.mx = klapp(HOCH); chrom(b);
    if (f) { zug(b, spiegeln([[.062, .728, .8], [.063, .728, .92], [.063, .728, 1.03], [.056, .735, 1.062], [.036, .742, 1.075], [0, .743, 1.078]]), .0062, 1, 5); for (const [y, z] of [[.729, .812], [.728, .93], [.728, 1.02]]) b.stab([-.062, y, z], [.062, y, z], .0055, .0055, 4); gummi(b); for (const x of [-.03, 0, .03]) b.kasten(.012, .009, .2, x, .733, .915, { f: 0 }); chrom(b).beide(() => b.kasten(.02, .02, .018, .062, .726, .812, { f: 0 })); }
    else b.beide(() => b.stab([.062, .728, .8], [.062, .728, 1.07], .009)).stab([-.062, .728, 1.07], [.062, .728, 1.07], .009);
    if (zu.korb) korb(b); if (zu.geschenke) geschenke(b); b.mx = alt; b.bone(0); }
  // ---- Lenkung (Knochen 1): Kotflügel, Gabel, Schwinge vorn
  b.bone(K.lenkung); lackiert(b); haut(b, schale(FENDER, W(17, 6), W(5, 2))); if (f) {
    lackiert(b, INNEN, .7); haut(b, schale((u) => { const r = FENDER(u); return [r[0] - .006, r[1] + (r[1] > -.5 ? -.005 : .001), r[2] + .002, r[3], r[4] - .005, r[5]]; }, 9, 2), { hin: [0, -1, -.8] });
    lackiert(b, '#f4f4f4'); b.beide(() => zug(b, reihe(11, (u) => { const r = FENDER(u); return [r[4], r[2], r[3]]; }), .0052, 1, 3)); { const r = FENDER(1); zug(b, reihe(6, (t) => schnitt(r, t * 2 - 1)), .0048, 1, 4); }
    chrom(b); b.beide(() => { for (const [y, z, x] of [[.573, -.43, .0945], [.272, -.335, .0905]]) topf(b, [x, y, z], [1, .1, 0], [[-.002, .0118], [.004, .0105], [.0085, .0004]], 8); });
    dunkel(b).stab([0, .93, -.21], [0, .55, -.408], .021, .021, 8); b.beide(() => { dunkel(b); zug(b, [[.02, .58, -.4], [.062, .56, -.412], [.072, .45, -.4], [.072, .262, -.36]], .0145, 1, 6); b.stab([.066, .535, -.461], [.066, .39, -.512], .0175, .0175, 8); });
    b.bone(K.schwingeVorn); b.beide(() => { dunkel(b).stab([.07, .262, -.36], [.073, R, -HB], .0125, .0115, 6).kasten(.02, .035, .04, .069, .288, -.55, { f: 0 }); chrom(b).stab([.066, .3, -.545], [.066, .42, -.501], .0115, .0115, 6); b.mat('#caced1', .3, .7).welle(.013, .012, .083, R, -HB, 6); }); b.mat('#6a6f73', .45, .6).welle(.009, .175, 0, R, -HB, 6); b.bone(K.lenkung);
    b.mat('#54585b', .45, .5).stab([0, .9, -.226], [0, 1.0, -.186], .0165, .0165, 10); topf(b, [0, .918, -.2165], [0, cos(RAKE), sin(RAKE)], [[0, .023], [.016, .023], [.018, .018]], 10);
  }
  else dunkel(b).stab([0, .86, -.24], [0, 1.01, -.18], .018, .018, 4);
  // ---- Lenker: Rohr, Verkleidung in Wagenfarbe, Griffe, Blinker, Spiegel, Hebel
  b.mx = new THREE.Matrix4().makeTranslation(...LENKER);
  chrom(b, .16); b.beide(() => zug(b, f ? [[.12, 1.052, -.114], [.16, 1.0605, -.1], [.2, 1.067, -.083], [.33, 1.072, -.018]] : [[.14, 1.055, -.11], [.33, 1.072, -.018]], .0112, 1, 7));
  { const T = spur([[0, 1.026, -.123, .031, .034, 2.9], [.28, 1.032, -.121, .026, .032, 2.8], [.55, 1.0445, -.115, .021, .0265, 2.6], [.8, 1.056, -.107, .017, .02, 2.3], [1, 1.0605, -.1, .0135, .0135, 2]]); lackiert(b); koerper(b, (f ? [-1, -.8, -.55, -.28, 0, .28, .55, .8, 1] : [-1, -.4, 0, .4, 1]).map((u) => { const [y, z, h, t, e] = T(abs(u)); return rund(W(12, 5), (a) => { const k = 2 / e, c = cos(a), s = sin(a); return [u * .158, y + sign(s) * abs(s) ** k * h, z + sign(c) * abs(c) ** k * t]; }); })); }
  for (const s of [1, -1]) {
    const G = (t) => [s * misch(.2, .33, t), misch(1.0665, 1.072, min(1, t * 2)), misch(-.083, -.018, t)], g0 = G(.06), g1 = G(.86), d = [g1[0] - g0[0], g1[1] - g0[1], g1[2] - g0[2]], l = hypot(...d);
    gummi(b); topf(b, g0, d, f ? [[0, .013], [.001, .024], [.006, .024], [.008, .0168], [.026, .0188], [.031, .0166], [.054, .0188], [.059, .0166], [.084, .0188], [l, .0165]] : [[0, .019], [l, .018]], 9);
    const bx = s * .343, by = 1.072, bz = -.012; b.mat(CREME, .35); topf(b, [bx, by, bz], [0, 0, 1], f ? [[-.021, .0285], [-.012, .0325], [.012, .0325], [.021, .0285]] : [[-.021, .03], [.021, .03]], 12); b.mat(ORANGE, .14, 0, s > 0 ? 4 : 3); for (const q of [1, -1]) topf(b, [bx, by, bz], [0, 0, q], f ? [[.019, .0288], [.0275, .0235], [.033, .0004]] : [[.019, .03], [.03, .0004]], 12, { hin: [0, 0, q] });
    const mz = -.018, mp = [s * .295, 1.262, mz]; if (f) { chrom(b); zug(b, [[s * .197, 1.075, -.086], [s * .203, 1.12, -.094], [s * .235, 1.2, -.07], [s * .278, 1.25, mz - .012]], .0048, 2, 4); b.kasten(.022, .026, .026, s * .194, 1.066, -.086, { ry: s * .46, f: 0 }); } else dunkel(b).stab([s * .2, 1.07, -.09], [s * .28, 1.24, mz], .006);
    { const di = V(-s * .3, .2, 1).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), di), M = (h, k) => rund(W(18, 6), (a) => { const p = V(cos(a) * .056 * k, sin(a) * .047 * k, h).applyQuaternion(q); return [mp[0] + p.x, mp[1] + p.y, mp[2] + p.z]; }), dv = [di.x, di.y, di.z], hi = [-di.x, -di.y, -di.z]; chrom(b, .14); haut(b, f ? [M(-.02, .01), M(-.0165, .62), M(-.004, 1), M(.0035, .97)] : [M(-.012, .01), M(.002, 1)], { zu: true, hin: hi }); b.mat('#cfe0ea', .03, .98); haut(b, f ? [M(.002, .965), M(.0045, .5), M(.0053, .005)] : [M(.002, .965), M(.003, .005)], { zu: true, hin: dv }); }
    if (f) { b.bone(s > 0 ? K.handbremse : K.kupplung); b.mat('#c5c9cc', .24, .8); zug(b, [[s * .19, 1.052, -.104], [s * .21, 1.05, -.128], [s * .255, 1.05, -.112], [s * .3, 1.052, -.082], [s * .318, 1.054, -.079]], .0054, 1, 5); topf(b, [s * .312, 1.0535, -.0805], [s, .1, .15], [[0, .0054], [.006, .0088], [.013, .0066], [.0155, .0004]], 6); b.bone(K.lenkung); gummi(b); zug(b, [[s * .178, 1.05, -.112], [s * .13, 1.02, -.165], [s * .075, .975, -.16], [s * .04, .935, -.125]], .0036, 2, 3); }
  }
  if (f) { b.mat('#8e1410', .16); topf(b, [0, 1.0555, -.121], [0, 1, 0], [[0, .0125], [.009, .0118], [.0145, .0075], [.016, .0004]], 10); if (zu.windschild) { b.mx = null; b.mat('#dfe7e8', .25); { const H = reihe(11, (j) => scheibe(1 - (1 - j) ** 1.7, 1)); zug(b, [...H.slice(0, -1), scheibe(1, 0), ...H.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])], .0036, 1, 4, true); } b.mx = new THREE.Matrix4().makeTranslation(...LENKER); chrom(b); b.beide(() => b.stab([.075, 1.035, -.15], [.1, 1.2, -.222], .0055, .0055, 5).kasten(.02, .024, .012, .1, 1.2, -.224, { f: 0 })); } }
  b.mx = null; rad(b.bone(K.vorderrad), -HB, false); b.bone(0);
  if (zu.lichterkette) lichterkette(b); if (zu.geweih) geweih(b);
  // ---- Zubehör am Heck
  if (zu.fuchsschwanz) fuchs(b); if (zu.fahne) { chrom(b); topf(b, [-.095, .69, .79], [0, 1, .06], [[0, .012], [.02, .011], [.05, .005], [.052, .001]], 8); b.bone(K.rute); b.mat('#d9dcda', .5).stab([-.095, .72, .792], [-.095, 1.5, .84], .0036, .0022, 4); b.mat('#e03a26', .4).kugel(.0085, -.095, 1.503, .84, 1, 1, 1, 7); b.bone(0); }
  return b.geo();
}
const NULL = .75 * PI, LENKER = [0, -.027, -.088], // Nullstellung des Zeigers; Lage der Lenkergruppe
  klapp = (w) => new THREE.Matrix4().makeTranslation(0, .728, .8).multiply(new THREE.Matrix4().makeRotationX(w)).multiply(new THREE.Matrix4().makeTranslation(0, -.728, -.8));

/** Weidenkorb auf dem Träger */
function korb(b) {
  const f = !b.lod, n = f ? 28 : 8, z = .945, P = (k, y, d = 0, w = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, e = 2 / 4, c = cos(a), s = sin(a), r = 1 + (w ? (i % 2 ? w : -w) : 0); return [sign(c) * abs(c) ** e * (.125 + .035 * k + d) * r, y, z + sign(s) * abs(s) ** e * (.105 + .03 * k + d) * r]; });
  b.mat('#b58a50', .92); const Y = f ? [0, .2, .4, .6, .8, 1] : [0, 1]; if (f) for (let i = 0; i < 5; i++) { b.mat(i % 2 ? '#a57840' : '#bf955a', .92); haut(b, [P(Y[i], .742 + Y[i] * .17, .001, i % 2 ? .014 : -.014), P(Y[i + 1], .742 + Y[i + 1] * .17, -.001, i % 2 ? .014 : -.014)], { zu: true }); } else koerper(b, Y.map((k) => P(k, .742 + k * .17)), { offen: true }); b.mat('#7d5a32', .95); haut(b, Y.map((k) => P(k, .744 + k * .168, -.006)), { zu: true, hin: [0, 1, 0] }); koerper(b, [P(-.1, .74), P(-.1, .746)]);
  if (f) { b.mat('#9b7340', .9); for (const k of [.02, .5, 1.02]) b.rohr(P(k, .742 + min(1, k) * .17, .003).filter((_, i) => i % 2 === 0), k > 1 ? .0085 : .006, 48, 5, true); b.beide(() => b.rohr([[.158, .905, .985], [.162, .945, .965], [.162, .952, .945], [.162, .945, .925], [.158, .905, .905]], .006, 12, 5)); }
}
// ---- Weihnachtsschmuck. Lichtkanal 5,00 bis 5,99: Lämpchen, die Nachkommastellen sind ihre Phase
/** bunte Lichterkette um das Beinschild und unter der Sitzbank entlang bis ans Heck */
function lichterkette(b) {
  const f = !b.lod, F = ['#ffb040', '#ff2a14', '#ffb040', '#25c04a', '#ffb040', '#2a7cff'], birne = (p, i) => b.mat(F[i % 6], .25, 0, 5 + (i * .37) % .98).kugel(f ? .0125 : .022, ...p, 1, 1.25, 1, 6), draht = (P) => { if (f) b.mat('#1f3a28', .8), zug(b, P, .0028, 1, 3); }; b.bone(0);
  const S = f ? [.24, .33, .42, .51, .6, .69, .775, .845, .893] : [.3, .6, .86]; b.beide((s) => { const P = S.map((y) => { const [x, , z] = schildPunkt(y, 0); return [x + .004, y, z - .015]; }); draht([...P, [.06, .917, -.19]]); P.forEach((p, i) => birne(p, i * 2 + (s > 0 ? 0 : 3))); });
  const K = flanke(HAUBE), Z = f ? [.27, .35, .43, .51, .59, .67, .745, .81] : [.35, .6, .8]; b.beide((s) => { const P = Z.map((z, i) => { const y = (z > .7 ? .66 - (z - .7) * .5 : .7) - (i % 2) * .018, [x, n] = K(y, z); return [x + n.x * .012, y, z + n.z * .012]; }); draht(P); P.forEach((p, i) => birne(p, i * 2 + (s > 0 ? 1 : 4))); });
}
/** Filzgeweih am Lenker, rote Nase auf der Hupe */
function geweih(b) {
  const T = (P, r) => { b.mat('#8b5a32', .95); if (b.lod) for (let i = 1; i < P.length; i += 2) b.stab(P[i - 1], P[min(P.length - 1, i + 1)], r, r * .7); else for (let i = 1; i < P.length; i++) b.stab(P[i - 1], P[i], r * (1.1 - i * .16), r * (.94 - i * .16), 7).kugel(r * (.94 - i * .16), ...P[i], 1, 1, 1, 7); }; b.bone(K.lenkung);
  b.beide(() => { T([[.062, 1.02, -.212], [.085, 1.1, -.222], [.135, 1.18, -.225], [.165, 1.27, -.205], [.158, 1.345, -.185]], .0155); T([[.092, 1.115, -.223], [.055, 1.175, -.238], [.05, 1.245, -.236]], .0115); T([[.142, 1.195, -.224], [.205, 1.235, -.232], [.222, 1.3, -.226]], .0115); b.mat('#c3202a', .6).kugel(.02, .064, 1.035, -.228, 1.3, .8, 1, 7); });
  b.mat('#e8261c', .35, 0, 5).kugel(.043, 0, .714, -.462, 1, 1, .9, b.lod ? 6 : 14); b.bone(0);
}
/** drei Päckchen auf dem Träger (oder im Korb), mit Schleifen */
function geschenke(b) {
  const paket = (x, y, z, w, h, d, ry, c, k) => { const alt = b.mx; b.mx = (alt ?? new THREE.Matrix4()).clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeRotationY(ry)); b.mat(c, .55).kasten(w, h, d, 0, h / 2, 0, { f: .006 }); b.mat(k, .35, .15).kasten(w * .13, h + .004, d + .004, 0, h / 2, 0, { f: 0 }).kasten(w + .004, h + .004, d * .15, 0, h / 2, 0, { f: 0 }); if (!b.lod) for (const s of [1, -1]) b.kugel(w * .13, s * w * .12, h + w * .06, 0, 1.25, .55, .6, 8); b.mx = alt; };
  paket(0, .748, .93, .235, .145, .2, .06, '#b3202a', '#dcb451'); paket(-.035, .893, .925, .155, .122, .15, .42, '#2c5e48', '#efe6d2'); paket(.077, .893, .95, .088, .088, .09, -.3, '#ece2ca', '#b3202a');
}
/** Fuchsschwanz an einer kurzen Federrute, drei Knochen */
const FUCHS = { p: [.215, 1.04, .9], l: .12 };
function fuchs(b) {
  const [x, y, z] = FUCHS.p, f = !b.lod; chrom(b); topf(b, [.092, .69, .79], [0, 1, .06], [[0, .012], [.02, .011], [.05, .005], [.052, .001]], 10); b.bone(K.peitsche); b.mat('#4a4d50', .4, .5).rohr([[.092, .72, .792], [.103, .87, .803], [.138, 1.005, .835], [.186, 1.058, .875], [x, y, z]], .0036, 14, 4);
  const L = FUCHS.l * 3 + .02, S = [[0, .007], [.05, .017], [.12, .029], [.22, .040], [.36, .049], [.5, .052], [.64, .050], [.76, .043], [.86, .031], [.94, .017], [1, .003]], n = f ? 10 : 4;
  b.gew = (px, py) => { const t = klemm((y - py) / FUCHS.l, 0, 2.999), i = t | 0, r = t - i; return i < 2 && r > .5 ? [K.fuchs1 + i, K.fuchs1 + i + 1, (r - .5)] : i > 0 && r < .5 ? [K.fuchs1 + i, K.fuchs1 + i - 1, .5 - r] : [K.fuchs1 + i, K.fuchs1 + i, 0]; };
  const Zs = f ? S : S.filter((_, i) => i % 3 === 0 || i === 10), G = Zs.map(([t, r], i) => Array.from({ length: n }, (_, j) => { const a = (j + (i % 2) * .5) / n * 2 * PI, q = r * (f ? (j % 2 ? 1.16 : .84) : 1); return [x + cos(a) * q, y - t * L - (f && j % 2 ? .012 * sin(PI * t) : 0), z + sin(a) * q]; }));
  const teil = (a, e, c) => { b.mat(c, .95); haut(b, G.slice(a, e), { zu: true }); }; if (f) { teil(0, 7, '#b4561e'); teil(6, 8, '#d08a4a'); teil(7, 11, '#f4ecdc'); } else teil(0, G.length, '#b4561e'); b.gew = null; b.bone(0);
}

// ---------------------------------------------------------------- Schilder: Tacho, Kennzeichen, Schriftzug, Fahne (ein Zeichenaufruf, eine Leinwand)
const BLATT = { w: 1024, h: 512, tacho: [0, 0, 400, 400], schild: [404, 4, 292, 362], schrift: [404, 372, 420, 104], fahne: [702, 4, 318, 206], vogel: [702, 214, 150, 150], karo: [858, 214, 64, 64] };
let TEX = null, ZKM = '';
function schwalbeZeichnen(g, x, y, s) { // eigenes Abzeichen: fliegende Schwalbe
  g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.moveTo(-46, -20); g.bezierCurveTo(-20, -26, -2, -18, 8, -4); g.bezierCurveTo(14, -20, 28, -38, 50, -44); g.bezierCurveTo(38, -28, 32, -10, 26, 6); g.bezierCurveTo(32, 8, 38, 10, 46, 10); g.bezierCurveTo(36, 18, 24, 20, 14, 18); g.bezierCurveTo(4, 26, -14, 34, -44, 40); g.bezierCurveTo(-30, 30, -22, 24, -16, 16); g.bezierCurveTo(-26, 18, -38, 18, -52, 12); g.bezierCurveTo(-32, 10, -14, 6, -4, 2); g.bezierCurveTo(-14, -10, -28, -18, -46, -20); g.fill(); g.restore();
}
function blatt() {
  if (TEX) return TEX; const c = document.createElement('canvas'); c.width = BLATT.w; c.height = BLATT.h; const g = c.getContext('2d'); let [x, y, w, h] = BLATT.tacho;
  // Zifferblatt 0 bis 120, Zeiger dreht über 270 Grad
  const m = w / 2; g.fillStyle = '#efe8d3'; g.beginPath(); g.arc(m, m, m - 1, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#2a2a28'; g.beginPath(); g.arc(m, m, m - 14, .75 * PI, 2.25 * PI); g.stroke(); g.strokeStyle = '#c8372a'; g.lineWidth = 10; g.beginPath(); g.arc(m, m, m - 24, (.75 + 1.5 * 80 / 120) * PI, 2.25 * PI); g.stroke(); g.fillStyle = '#1e1e1c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 48px "Helvetica Neue", Arial, sans-serif';
  for (let k = 0; k <= 120; k += 5) { const a = (.75 + 1.5 * k / 120) * PI, gr = k % 20 === 0, l = gr ? 36 : k % 10 === 0 ? 26 : 14; g.lineWidth = gr ? 8 : 5; g.strokeStyle = '#1e1e1c'; g.beginPath(); g.moveTo(m + cos(a) * (m - 14), m + sin(a) * (m - 14)); g.lineTo(m + cos(a) * (m - 14 - l), m + sin(a) * (m - 14 - l)); g.stroke(); if (gr) g.fillText(k, m + cos(a) * (m - 82), m + sin(a) * (m - 78)); }
  g.font = '600 26px "Helvetica Neue", Arial, sans-serif'; g.fillText('km/h', m, m - 52); schwalbeZeichnen(g, m, m + 112, .6);
  // Versicherungskennzeichen: schwarz auf weiß
  [x, y, w, h] = BLATT.schild; g.fillStyle = '#f4f2ea'; g.fillRect(x, y, w, h); g.strokeStyle = '#17181a'; g.lineWidth = 9; g.beginPath(); g.roundRect(x + 10, y + 10, w - 20, h - 20, 22); g.stroke(); g.fillStyle = '#17181a'; const schrift = (t, yy, px, br) => { g.save(); g.font = `700 ${px}px "DIN Alternate", "Arial Narrow", "Helvetica Neue", Arial, sans-serif`; const b0 = g.measureText(t).width; g.translate(x + w / 2, yy); g.scale(min(1.15, br / b0), 1); g.fillText(t, 0, 0); g.restore(); }; schrift('517', y + 112, 150, 210); schrift('WB', y + 240, 150, 180); schrift('Lutherstadt Wittenberg', y + 326, 24, 214);
  // Schriftzug
  [x, y, w, h] = BLATT.schrift; g.save(); g.translate(x + w / 2, y + h / 2 + 2); g.transform(1, 0, -.12, 1, 0, 0); g.font = 'italic 700 82px "Snell Roundhand", "Brush Script MT", "Segoe Script", Georgia, serif'; g.lineJoin = 'round'; const br = g.measureText('Schwalbe').width; g.scale(min(1.25, (w - 40) / br), 1); g.strokeStyle = '#8b8f92'; g.lineWidth = 13; g.strokeText('Schwalbe', 0, 0); g.fillStyle = '#f7f8f8'; g.lineWidth = 6; g.strokeStyle = '#f7f8f8'; g.strokeText('Schwalbe', 0, 0); g.fillText('Schwalbe', 0, 0); g.restore();
  // Wimpel: rot-weiß mit Schwalbe
  [x, y, w, h] = BLATT.fahne; g.save(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + h / 2); g.lineTo(x, y + h); g.closePath(); g.clip(); g.fillStyle = '#c62f25'; g.fillRect(x, y, w, h); g.fillStyle = '#f5efe0'; g.beginPath(); g.moveTo(x, y + h * .2); g.lineTo(x + w, y + h * .47); g.lineTo(x + w, y + h * .53); g.lineTo(x, y + h * .8); g.closePath(); g.fill(); g.fillStyle = '#20304a'; schwalbeZeichnen(g, x + 84, y + h / 2, 1.05); g.restore();
  // Abzeichen: Schwalbe auf Chromscheibe
  [x, y, w, h] = BLATT.vogel; g.fillStyle = '#d9dcde'; g.beginPath(); g.arc(x + w / 2, y + h / 2, w / 2 - 2, 0, 7); g.fill(); g.fillStyle = '#1f3350'; g.beginPath(); g.arc(x + w / 2, y + h / 2, w / 2 - 12, 0, 7); g.fill(); g.fillStyle = '#f2efe6'; schwalbeZeichnen(g, x + w / 2, y + h / 2, 1.02);
  TEX = new THREE.CanvasTexture(c); TEX.colorSpace = THREE.SRGBColorSpace; TEX.anisotropy = 8; TEX.userData.g = g; zaehler(0); return TEX;
}
/** Kilometerzähler im Zifferblatt */
function zaehler(km) { const t = Math.floor(max(0, km) * 10), s = String(t % 1e6).padStart(6, '0'); if (s === ZKM || !TEX) return; ZKM = s; const g = TEX.userData.g, m = 200, b = 21, x0 = m - 3 * b, y0 = m + 34; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 25px "Helvetica Neue", Arial, sans-serif'; for (let i = 0; i < 6; i++) { g.fillStyle = i === 5 ? '#c8372a' : '#1d1e20'; g.fillRect(x0 + i * b, y0, b - 2, 29); g.fillStyle = '#f4f0e4'; g.fillText(s[i], x0 + i * b + b / 2 - 1, y0 + 15.5); } TEX.needsUpdate = true; }

/** Schilder als eigene kleine Haut mit denselben Knochen; aL = leuchtet nachts mit */
function baueSchilder(zu) {
  const P = [], N = [], T = [], S = [], G = [], L = [], I = [], uv = (k, a, b) => { const [x, y, w, h] = BLATT[k]; return [(x + a * w) / BLATT.w, 1 - (y + b * h) / BLATT.h]; };
  const gitter = (k, n, m, f, gew, licht = 0) => { const o = P.length / 3, g = new THREE.BufferGeometry(), v = [], ix = []; for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const p = f(j / n, i / m); v.push(...p); P.push(...p); T.push(...uv(k, j / n, i / m)); const [a, b, w] = typeof gew === 'number' ? [gew, 0, 0] : gew(j / n); S.push(a, b, 0, 0); G.push(1 - w, w, 0, 0); L.push(licht); } for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); N.push(...g.attributes.normal.array); I.push(...ix.map((q) => q + o)); };
  { const [x, y, z] = TACHO.p, c = cos(TACHO.a), s = sin(TACHO.a), q = TACHO.r - .001; gitter('tacho', 1, 1, (a, b) => { const u = (a * 2 - 1) * q, w = (b * 2 - 1) * q, h = .0012; return [x + u, y + h * c - w * s, z + h * s + w * c]; }, 0, 1); }
  if (zu.kennzeichen) gitter('schild', 1, 1, (a, b) => { const u = (a - .5) * .105, w = (.5 - b) * .13, t = .1; return [u, .385 + w * cos(t) + .0036 * sin(t), .955 + .0036 * cos(t) - w * sin(t)]; }, 0, .55);
  // Schriftzug auf dem linken Beinschild vorn, leicht steigend
  gitter('schrift', 6, 1, (a, b) => { const x = -(.1655 + a * .0745), y = .69 + (.5 - b) * .03 + a * .018, Z = schildZeile(y); let t = 0; for (let i = 0; i <= 40; i++) if (Z(i / 40)[0] >= -x) t = i / 40; return [x, y, Z(t)[1] - .0085]; }, 0);
  gitter('vogel', 1, 1, (a, b) => [(.5 - a) * .034, .998 + (.5 - b) * .034, -.2465], K.lenkung);
  if (zu.fahne) gitter('fahne', 6, 2, (a, b) => [-.095, 1.488 + (.5 - b) * .15 - .075, .842 + a * .235], (a) => a < .45 ? [K.fahne1, K.fahne2, klemm((a - .2) / .5, 0, 1)] : [K.fahne2, K.fahne1, klemm((.7 - a) / .5, 0, 1)]);
  const g = new THREE.BufferGeometry(), A = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', A(P, 3)); g.setAttribute('normal', A(N, 3)); g.setAttribute('uv', A(T, 2)); g.setAttribute('aL', A(L, 1)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(S, 4)); g.setAttribute('skinWeight', A(G, 4)); g.setIndex(I); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.2; return g;
}
/** Punkt auf dem Windschild: t 0 unten .. 1 oben, u -1..1 quer */
function scheibe(t, u) { const w = t < .3 ? misch(.13, .205, sin(t / .3 * PI / 2)) : .205 * Math.sqrt(max(0, 1 - ((t - .3) / .7) ** 2.8)) + .001; return [u * w, 1.005 + t * .42, -.32 + t * .12 + .075 * (u * w / .205) ** 2]; }
/** Windschild: gewölbtes Klarglas am Lenker */
function baueGlas() {
  const n = 14, m = 10, v = [], ix = [], si = [], sw = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { v.push(...scheibe(1 - (1 - j / m) ** 1.7, i / n * 2 - 1)); si.push(K.lenkung, 0, 0, 0); sw.push(1, 0, 0, 0); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}

// ---------------------------------------------------------------- Material
/** Umgebung im Lack und im Chrom. In den Rückspiegeln zwischen Häusern: Straßenflucht nach hinten, links und rechts Fassaden (uStrasse) */
const SPIEGEL = `float um = atan(rW.x, rW.z), zeile = .055 + .03 * sin(um * 9.) * sin(um * 23. + 1.3), chrom = smoothstep(.3, .7, vM.y); vec3 himmel = mix(uHor * 1.1, uSky, smoothstep(0., .62, rW.y)), boden = mix(uHor * .5, uGnd * .85, min(1., -rW.y * 3.)), env = mix(boden, himmel, smoothstep(-.3 * (1. - chrom) - .012, .22 * (1. - chrom) + .012, rW.y)); env = mix(env, uGnd * .34, chrom * smoothstep(-.03, .0, rW.y) * (1. - smoothstep(zeile, zeile + .035, rW.y)));
  if (vM.x < .04 && chrom > .99 && uStrasse.x + uStrasse.y > .01) { float th = um - uStrasse.z; th -= 6.28319 * floor(th / 6.28319 + .5); float sd = th > 0. ? uStrasse.y : uStrasse.x, d = 5.5 / max(abs(sin(th)), .03), lang = d * cos(th), hN = fract(sin(floor(lang / 9.) * 12.99 + (th > 0. ? 17. : 3.)) * 43758.5), hoch = 7. + 4.5 * hN, yH = 1.3 + d * rW.y / max(length(rW.xz), .01), weich = .02 * d;
    vec3 putz = uHor * mix(vec3(.72, .64, .5), vec3(.6, .47, .38), fract(hN * 7.3)) * (.75 + .4 * fract(hN * 3.7)); float fx = fract(lang / 2.6), fy = fract((yH - .6) / 2.9); putz *= 1. - .5 * step(.3, fx) * step(fx, .72) * step(.3, fy) * step(fy, .75) * smoothstep(60., 12., lang); putz = mix(putz, uHor * vec3(.42, .2, .14), smoothstep(hoch - 2.2, hoch - 2.2 + weich, yH));
    env = mix(env, uGnd * .8, max(sd, smoothstep(30., 6., lang)) * smoothstep(weich, 0., yH)); env = mix(env, putz, sd * smoothstep(-weich, 0., yH) * smoothstep(hoch + weich, hoch, yH)); }
  env *= uEnv * mix(.3 + .7 * smoothstep(.04, .5, rW.y), 1., chrom);`;
/** Rückspiegel: uStrasse = (Häuser links 0..1, rechts 0..1, Fahrtrichtung); ohne Häuser offenes Land. Setzt schwalbe.js in der Ich-Ansicht */
/** Lichterkette aller Schwalben: Helligkeit, Zeit (setzt weihnachtsstadt-schwalbe.js) */
export const KETTE = { value: new THREE.Vector2(1.6, 0) };
/** Lack aus bikes.js, dazu matte Farben und ein Horizont, der sich im Chrom spiegelt; im Lack stehen auf Augenhöhe Häuser statt Himmel */
function schwalbenlack(f) {
  const m = lack(f.lack, f.sitz), alt = m.onBeforeCompile; m.userData.u.uMatt = { value: f.matt ? .58 : 0 }; m.userData.u.uKette = KETTE; m.userData.u.uStrasse = { value: new THREE.Vector3() };
  m.onBeforeCompile = function (sh, r) { alt.call(this, sh, r); sh.fragmentShader = sh.fragmentShader.replace('uniform float uEnv;', 'uniform float uEnv, uMatt;').replace('float roughnessFactor = vM.x;', 'float rauh = abs(vM.w - 1.) < .5 ? max(vM.x, uMatt) : vM.x; float roughnessFactor = rauh;').replace('smoothstep(.62, .2, vM.x)', 'smoothstep(.62, .2, rauh)').replace(/vec3 env = \(rW\.y > 0\.[^;]*;/, SPIEGEL)
    .replace('uniform float uEnv, uMatt;', 'uniform float uEnv, uMatt; uniform vec2 uKette; uniform vec3 uStrasse;').replace('vM.z < 3.5 ? uLicht.z : uLicht.w', 'vM.z < 3.5 ? uLicht.z : vM.z < 4.5 ? uLicht.w : uKette.x * (.68 + .32 * sin(uKette.y * 2.6 + fract(vM.z) * 50.))'); };
  m.customProgramCacheKey = () => 'schwalbe3'; return m;
}
function schildmaterial(licht) {
  const m = new THREE.MeshStandardMaterial({ map: blatt(), alphaTest: .45, roughness: .55, side: THREE.DoubleSide }); m.defines = { ...m.defines, BEWEGT: '' }; m.userData.u = { uLicht: { value: licht } };
  m.onBeforeCompile = function (sh) { Object.assign(sh.uniforms, this.userData.u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aL; varying float vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = aL;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vL; uniform vec4 uLicht;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .86, .6) * vL * uLicht.x * .3;'); };
  m.customProgramCacheKey = () => 'schwalbe-schild'; return m;
}
let GLASMAT = null; const glasmat = () => GLASMAT ??= Object.assign(new THREE.MeshStandardMaterial({ color: '#cfe0e4', roughness: .06, metalness: 0, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false }), { defines: { STANDARD: '', BEWEGT: '' } });

// ---------------------------------------------------------------- Zwischenspeicher: gleiche Ausstattung = gleiche Geometrie
const GEO = new Map(), ZUB = ['korb', 'windschild', 'fuchsschwanz', 'fahne', 'kennzeichen', 'lichterkette', 'geweih', 'geschenke'], hol = (art, zu, fn) => { const k = art + ZUB.map((z) => zu[z] ? 1 : 0).join(''); if (!GEO.has(k)) GEO.set(k, fn()); return GEO.get(k); };
/** nur die Geometrie (Lack), z. B. für Vorschaubilder; passt zu lack() aus bikes.js */
export const schwalbeGeo = (lod = 0, zubehoer = {}) => { const z = { kennzeichen: true, ...zubehoer }; return hol(lod ? 'fern' : 'nah', z, () => baueLack(lod ? 1 : 0, z)); };

// ---------------------------------------------------------------- Das Modell
const A = V(0, 0, 0), B = V(0, 0, 0), C = V(0, 0, 0), D = V(0, 0, 0), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), UNTEN = V(0, -1, 0), OBEN = V(0, 1, 0), A2 = V(0, 0, 0), MI = new THREE.Matrix4();
export class SchwalbeModell {
  constructor(lod, farbe, o) {
    this.lod = lod; const f = this.farbe = farbeVon(farbe); this.zubehoer = { korb: false, windschild: false, fuchsschwanz: false, fahne: false, kennzeichen: true, ...o.zubehoer }; this.object3d = new THREE.Group(); this.object3d.name = 'schwalbe'; this.material = this.lack = schwalbenlack(f); this.licht = this.lack.userData.u.uLicht.value; this.t = Math.random() * 100; this.auf = 0; this.fern = new THREE.Mesh(schwalbeGeo(1, this.zubehoer), this.lack); this.object3d.add(this.fern);
    if (lod) return; this._knochen(); const nah = schwalbeGeo(0, this.zubehoer), sch = hol('schild', this.zubehoer, () => baueSchilder(this.zubehoer)); this.schildMat = schildmaterial(this.licht);
    const m = this.haut = new THREE.SkinnedMesh(nah, this.lack); m.add(this.knochen[0]); m.updateMatrixWorld(true); const sk = this.skelett = new THREE.Skeleton(this.knochen); m.bind(sk); m.castShadow = m.receiveShadow = true; m.boundingSphere = nah.boundingSphere.clone();
    const s = this.schilder = new THREE.SkinnedMesh(sch, this.schildMat); s.bind(sk, new THREE.Matrix4()); s.boundingSphere = m.boundingSphere; m.add(s); this.still = new THREE.Mesh(nah, this.lack); this.still.castShadow = this.still.receiveShadow = true; this.still.add(this.stillSchilder = new THREE.Mesh(sch, this.schildMat)); this.object3d.add(m, this.still); this._glas(); this._haken(); this.stufe(0); this.staender(0); this.tacho(0);
  }
  _knochen() {
    const Bn = [], neu = (i, par, x, y, z, rx = 0) => { const b = new THREE.Bone(); b.name = NAMEN[i]; b.rotation.order = 'XYZ'; if (par) { par.updateWorldMatrix(true, false); par.add(b); par.worldToLocal(b.position.set(x, y, z)); b.rotation.x = rx - (par.wx ?? 0); } b.wx = rx; b.r0 = b.rotation.x; b.p0 = b.position.clone(); Bn[i] = b; return b; }, w = neu(0, null, 0, 0, 0), l = neu(K.lenkung, w, ...KOPF, RAKE);
    neu(K.vorderrad, l, 0, R, -HB); neu(K.hinterrad, w, 0, R, HB); neu(K.nadel, w, ...TACHO.p, TACHO.a).rotation.y = NULL; neu(K.kickstarter, w, -.12, .3, .13); neu(K.schalthebel, w, -.13, .272, .1); neu(K.staender, w, ...MASSE.fuss); neu(K.schwingeVorn, l, 0, .262, -.36); neu(K.schwingeHinten, w, 0, .25, .25); neu(K.traeger, w, 0, .728, .8);
    const p = neu(K.peitsche, w, .092, .72, .792), f1 = neu(K.fuchs1, p, ...FUCHS.p), f2 = neu(K.fuchs2, f1, FUCHS.p[0], FUCHS.p[1] - FUCHS.l, FUCHS.p[2]); neu(K.fuchs3, f2, FUCHS.p[0], FUCHS.p[1] - FUCHS.l * 2, FUCHS.p[2]); const r = neu(K.rute, w, -.095, .72, .792), a = neu(K.fahne1, r, -.095, 1.488, .842); neu(K.fahne2, a, -.095, 1.413, .94);
    neu(K.handbremse, l, .19, 1.025, -.192); neu(K.kupplung, l, -.19, 1.025, -.192); neu(K.fussbremse, w, .128, .262, .04); this.knochen = Bn; this.teile = Object.fromEntries(NAMEN.map((n, i) => [n, Bn[i]]));
  }
  _glas() { if (this.zubehoer.windschild && !this.glas) { const g = hol('glas', {}, baueGlas), m = this.glas = new THREE.SkinnedMesh(g, glasmat()); m.bind(this.skelett, new THREE.Matrix4()); m.boundingSphere = this.haut.boundingSphere; m.renderOrder = 3; this.haut.add(m); this.still.add(this.stillGlas = new THREE.Mesh(g, glasmat())); } else if (!this.zubehoer.windschild && this.glas) { this.glas.removeFromParent(); this.stillGlas.removeFromParent(); this.glas = this.stillGlas = null; } }
  _haken() { this.haken = {}; const T = this.teile, h = (n, par, p) => { const o = this.haken[n] ??= new THREE.Object3D(); o.name = 'haken:' + n; this.object3d.updateWorldMatrix(true, true); par.add(o); o.position.copy(par.worldToLocal(this.object3d.localToWorld(A.set(...p)))); }; h('traeger', T.traeger, this.zubehoer.geschenke ? MASSE.paeckchen : this.zubehoer.korb ? MASSE.traeger : MASSE.traegerZu); h('korb', T.traeger, MASSE.korb); h('lenker', T.lenkung, [0, 1.02, -.21]); h('fahrer', T.wurzel, [0, MASSE.sitz, MASSE.sz]); h('sozius', T.wurzel, MASSE.sozius); h('auspuff', T.wurzel, MASSE.auspuff); }
  /** an ein Zweirad aus bikes.js hängen: dessen stufen(), bild() und Licht laufen dann über dieses Modell */
  anbauen(v) { v.lack?.dispose?.(); v.mo = this; v.haut = this.haut; v.still_ = this.still; v.fern = this.fern; v.bn = this.knochen; v.lack = this.lack; v.licht = this.licht; v.object3d.add(this.object3d); v.lampe = MASSE.lampe; v.stufe = -1; this.haut.visible = this.still.visible = this.fern.visible = false; return this; }
  stufe(n) { this.fern.visible = n === 2 || !!this.lod && n < 3; if (this.lod) return this; this.haut.visible = n === 0; this.still.visible = n === 1; return this; }

  // --- Farbe und Zubehör
  setColor(a, b) { const f = this.farbe = farbeVon(b ? [a, b] : a), u = this.lack.userData.u; u.uLack.value.set(f.lack); u.uLack2.value.set(f.sitz); u.uMatt.value = f.matt ? .58 : 0; return this; }
  setZubehoer(name, an = true) { const z = this.zubehoer, N = typeof name === 'string' ? { [name]: an } : name ?? {}; let neu = false; for (const k in N) if (!!z[k] !== !!N[k]) { z[k] = !!N[k]; neu = true; } if (!neu) return this; this.fern.geometry = schwalbeGeo(1, z); if (this.lod) return this; const s = hol('schild', z, () => baueSchilder(z)); this.haut.geometry = this.still.geometry = schwalbeGeo(0, z); this.schilder.geometry = this.stillSchilder.geometry = s; this._glas(); this.traegerAuf(z.korb || z.geschenke ? 0 : this.auf); this._haken(); this.kette = null; return this; }

  // --- Bewegliches
  lenke(w) { const b = this.teile.lenkung; b.rotation.set(b.r0, 0, 0); b.rotateY(w); return this; }
  rollen(vorn, hinten) { const { vorderrad: a, hinterrad: b } = this.teile; a.rotation.x = a.r0 + vorn; b.rotation.x = hinten; return this; }
  federn(vorn, hinten) { const { vorderrad: a, hinterrad: b, schwingeVorn: c, schwingeHinten: d } = this.teile; a.position.y = a.p0.y + vorn * cos(RAKE); a.position.z = a.p0.z - vorn * sin(RAKE); c.rotation.x = c.r0 + Math.asin(klemm(vorn / .255, -.7, .7)); b.position.y = b.p0.y + hinten; d.rotation.x = -Math.asin(klemm(hinten / .365, -.7, .7)); return this; }
  tacho(kmh) { this.teile.nadel.rotation.y = NULL - klemm(kmh, 0, 128) / 120 * 1.5 * PI; return this; }
  setKm(km) { zaehler(km); return this; }
  /** Kickstarter: 0 oben, 1 durchgetreten */
  kick(k) { this.teile.kickstarter.rotation.x = k * 1.25; return this; }
  staender(k) { this.teile.staender.rotation.x = -1.5 * glatt(0, 1, k); return this; }
  schalten(k) { this.teile.schalthebel.rotation.x = k * .22; return this; }
  hebel(bremse, kupplung) { this.teile.handbremse.rotation.y = -bremse * .2; this.teile.kupplung.rotation.y = kupplung * .2; return this; }
  fussbremse(k) { this.teile.fussbremse.rotation.x = k * .16; return this; }
  /** Gepäckträger hochklappen (Schwan, Paket); mit Korb ist er immer oben */
  traegerAuf(k) { this.auf = k; this.teile.traeger.rotation.x = this.zubehoer.korb || this.zubehoer.geschenke ? 0 : -HOCH * k; return this; }
  lichter({ vorn, hinten, links, rechts }) { const L = this.licht; if (vorn != null) L.x = vorn; if (hinten != null) L.y = hinten; if (links != null) L.z = links; if (rechts != null) L.w = rechts; return this; }

  /** ein Bild für das Fahrzeug v mit den geglätteten Werten r (Schwalbe aus schwalbe.js) */
  bild(v, r, dt, zit = 0) {
    if (v.stufe !== 0) return; const T = this.teile, kopf = v.surface === 'cobble' && v.wheelsOnGround ? klemm(abs(v.speed) / 8, 0, 1) * .003 : 0, e = (n, z, t) => this[n] = (this[n] ?? 0) + (z - (this[n] ?? 0)) * (1 - Math.exp(-dt / t)); this.t += dt;
    this.lenke((r.len ?? 0) + zit * 2.5); this.rollen(r.rF ?? 0, r.rR ?? 0); this.federn((r.cF ?? 0) + kopf * sin(this.t * 121), (r.cR ?? 0) + kopf * sin(this.t * 113 + 2)); T.wurzel.position.y = zit; T.wurzel.rotation.z = zit * .8;
    this.staender(v.schl ?? (v.driver ? 1 : 0)); const k = v.kickT >= 0 ? v.kickT / .6 : -1; this.kick(k < 0 ? e('_ki', 0, .06) : this._ki = k < .3 ? 0 : k < .7 ? glatt(.3, .7, k) : 1 - glatt(.72, 1, k)); this.schalten(v.gangT > 0 ? sin(min(1, v.gangT / .22) * PI) : 0); this.hebel(e('_br', v.bremst && abs(v.speed) > .3 ? 1 : 0, .05), e('_ku', v.schalt > .03 ? 1 : 0, .035)); this.fussbremse(e('_fb', v.controls?.handbrake || v.bremst && abs(v.speed) > .3 ? 1 : 0, .05));
    this.tacho(e('_ta', abs(v.speed) * 3.6, .12) + (abs(v.speed) > .5 ? sin(this.t * 31) * .5 : 0)); if (v.driver === 'player') this.setKm(v.km ?? 0); this.schwingen(dt, v.ctx?.sky?.wind);
  }
  /** Fuchsschwanz und Fahne: hängen, wehen, schlagen aus. wind {x, z} in m/s */
  schwingen(dt, wind) {
    const z = this.zubehoer; if (!(dt > 0) || !z.fuchsschwanz && !z.fahne) return this; const T = this.teile, o = this.object3d, wx = wind?.x ?? 0, wz = wind?.z ?? 0; o.updateWorldMatrix(true, false); A.set(0, 1, .9).applyMatrix4(o.matrixWorld); const vor = this._vor ??= { p: A.clone(), v: V(0, 0, 0), q: 0, qv: 0, s: 0, sv: 0 }; C.subVectors(A, vor.p).divideScalar(dt); if (C.lengthSq() > 3600) { C.set(0, 0, 0); this.kette = null; } vor.p.copy(A); D.subVectors(C, vor.v).divideScalar(dt).clampLength(0, 40); vor.v.lerp(C, min(1, dt * 14)); this.tw = (this.tw ?? 0) + dt;
    MI.copy(o.matrixWorld).invert(); B.set(wx - vor.v.x, -vor.v.y, wz - vor.v.z).transformDirection(MI).multiplyScalar(hypot(wx - vor.v.x, vor.v.y, wz - vor.v.z)); const wehen = B.length(), t = this.tw; D.transformDirection(MI).multiplyScalar(min(30, D.length())); // B: Fahrtwind im Modellraum
    { const h = min(dt, .05), ziel = klemm(B.z * .011, -.2, .26), zs = klemm(-B.x * .012, -.2, .2); for (let i = 0; i < 3; i++) { vor.qv += ((ziel - vor.q) * 260 - vor.qv * 5 + D.y * .5) * h / 3; vor.q = klemm(vor.q + vor.qv * h / 3, -.4, .5); vor.sv += ((zs - vor.s) * 260 - vor.sv * 5) * h / 3; vor.s = klemm(vor.s + vor.sv * h / 3, -.4, .4); } T.rute.rotation.set(vor.q, 0, vor.s + sin(t * 23) * min(.012, wehen * .001)); T.peitsche.rotation.set(vor.q * .7, 0, vor.s * .7); }
    if (z.fahne) { const l = klemm(wehen / 7, 0, 1), a = Math.atan2(B.x, max(.001, B.z)), g = klemm(wehen * .035, 0, .4), w = 9 + min(16, wehen * 1.1); this._fw = (this._fw ?? 0) + Math.atan2(sin(a - (this._fw ?? 0)), cos(a - (this._fw ?? 0))) * min(1, dt * 7); this._ph = (this._ph ?? 0) + dt * w; T.fahne1.rotation.set(1.42 * (1 - glatt(0, 1, l)) + sin(this._ph * .6) * .05, l * this._fw + sin(this._ph) * g * .55, 0, 'YXZ'); T.fahne2.rotation.set(0, sin(this._ph - 1.5) * g * 1.5 + (1 - l) * .25, 0); }
    if (z.fuchsschwanz) this._fuchs(dt, wx, wz); return this;
  }
  _fuchs(dt, wx, wz) {
    const T = this.teile, L = FUCHS.l, o = this.object3d; T.peitsche.updateWorldMatrix(true, false); T.fuchs1.getWorldPosition(A); let k = this.kette; if (!k || k[0].distanceTo(A) > 3) k = this.kette = [0, 1, 2, 3].map((i) => A.clone().add(V(0, -L * i, 0))), this.ketteV = [0, 1, 2, 3].map(() => V(0, 0, 0));
    const n = min(4, Math.ceil(dt / .012)), h = min(dt, .06) / n, U = this.ketteV, a0 = this._ka ??= A.clone(); if (a0.distanceTo(A) > 3) a0.copy(A); for (let s = 1; s <= n; s++) { k[0].lerpVectors(a0, A, s / n); for (let i = 1; i < 4; i++) { const p = k[i], u = U[i]; B.set(wx - u.x, -u.y, wz - u.z); const w = B.length(); u.addScaledVector(B, min(.6, h * (1.1 + .13 * w))); u.y -= 9.81 * h; const b = min(1, w / 9) * 16 * h; u.x += sin(this.tw * 13 + i * 1.9) * b; u.z += cos(this.tw * 11.3 + i * 1.7) * b; u.y += sin(this.tw * 17 + i * 2.3) * b * .7; C.copy(p); p.addScaledVector(u, h); D.subVectors(k[i - 1], i > 1 ? k[i - 2] : A2.copy(k[0]).addScaledVector(OBEN, L)).setLength(L).add(k[i - 1]); p.lerp(D, i > 1 ? .1 : .012); /* Biegesteife */ for (let q = 0; q < 2; q++) { D.subVectors(p, k[i - 1]); const l = D.length() || 1; p.addScaledVector(D, (L - l) / l); } u.subVectors(p, C).divideScalar(h).clampLength(0, 60); } } a0.copy(A);
    o.getWorldQuaternion(Q2).invert(); let par = null; T.peitsche.getWorldQuaternion(Q); Q.premultiply(Q2); for (let i = 0; i < 3; i++) { const b = T['fuchs' + (i + 1)]; D.subVectors(k[i + 1], k[i]).applyQuaternion(Q2).normalize(); const q = this['_q' + i] ??= new THREE.Quaternion(); q.setFromUnitVectors(UNTEN, D); b.quaternion.copy(par ?? Q).invert().multiply(q); par = q; }
  }
  /** Kennzahlen für Proben */
  get zahlen() { const n = (g) => g ? g.index.count / 3 : 0; return { nah: n(this.haut?.geometry), schilder: n(this.schilder?.geometry), glas: n(this.glas?.geometry), fern: n(this.fern.geometry), aufrufe: 2 + (this.glas ? 1 : 0) }; }
  dispose() { this.object3d.removeFromParent(); this.lack.dispose(); this.schildMat?.dispose(); this.skelett?.dispose(); }
}
/** @param {0|1} lod @param {string|string[]} farbe id, Name, Hex oder [Lack, Sitzbank] @param {{zubehoer?: object}} o */
export function baueSchwalbe(lod = 0, farbe = 'olivgruen', o = {}) { return new SchwalbeModell(lod, farbe, o); }
export default baueSchwalbe;

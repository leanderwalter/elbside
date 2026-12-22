// Leute aus Instanzen für die Regatta: 36 Ruderer und Publikum in 9 Zeichenaufrufen, Haltung je Bild aus dem Ruderwinkel gerechnet (Hände bleiben am Griff).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { haltung, winkel } from './rudern-regatta.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Glied von y=0 bis y=1 mit runden Enden; r0, r1 in Metern bei echter Länge L */
function glied(r0, r1, L, bauch = 1.06) { const p = [], n = 5; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; p.push(new THREE.Vector2(Math.sin(a) * r0 + 1e-4, (r0 - Math.cos(a) * r0 - r0 * .6) / L)); } p.push(new THREE.Vector2((r0 + r1) / 2 * bauch, .42)); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; p.push(new THREE.Vector2(Math.cos(a) * r1 + 1e-4, 1 + (Math.sin(a) * r1 * .6) / L)); } return new THREE.LatheGeometry(p, 10); }
function farbe(g, f) { const n = g.attributes.position.count, c = new Float32Array(n * 3), p = V(), o = new THREE.Color(); for (let i = 0; i < n; i++) { p.fromBufferAttribute(g.attributes.position, i); o.set(typeof f === 'function' ? f(p) : f); c.set([o.r, o.g, o.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
const nackt = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g.index ? g.toNonIndexed() : g; };
function rumpf() { const pr = [[.02, -.06], [.12, -.05], [.152, .02], [.14, .16], [.15, .3], [.178, .42], [.185, .5], [.15, .565], [.075, .6], [.05, .66], [.02, .67]].map(([a, b]) => new THREE.Vector2(a, b)), g = new THREE.LatheGeometry(pr, 14); g.scale(1.06, 1, .68); g.computeVertexNormals(); return farbe(nackt(g), (p) => p.y > .575 ? '#fff' : p.y < .03 ? '#8c8c8c' : '#fff'); }
function kopf() {
  const k = farbe(nackt(new THREE.SphereGeometry(.1, 16, 12).scale(.92, 1.2, 1.02)), '#fff'), t = [k], w = (g, x, y, z, c) => t.push(farbe(nackt(g.translate(x, y, z)), c));
  w(new THREE.SphereGeometry(.018, 8, 6).scale(.9, 1, 1.2), 0, -.012, .104, '#f4e4dc'); for (const s of [-1, 1]) { w(new THREE.SphereGeometry(.0165, 8, 6).scale(1, 1.15, .5), s * .036, .02, .09, '#fbfbfb'); w(new THREE.SphereGeometry(.0092, 8, 6).scale(1, 1.2, .6), s * .035, .02, .0975, '#141414'); w(new THREE.BoxGeometry(.034, .007, .008), s * .036, .046, .093, '#4a3a30'); w(new THREE.SphereGeometry(.02, 8, 6).scale(.45, 1, .8), s * .093, .008, 0, '#f0d4c6'); }
  w(new THREE.SphereGeometry(.024, 10, 6).scale(1.1, .62, .4), 0, -.056, .086, '#6b2b26'); return mergeGeometries(t);
}
function haar() { const g = new THREE.SphereGeometry(.108, 16, 10, 0, Math.PI * 2, 0, Math.PI * .56).scale(.95, 1.17, 1.05); g.rotateX(-.42); return farbe(nackt(g), '#fff'); }
function muetze() { const a = new THREE.SphereGeometry(.112, 16, 8, 0, Math.PI * 2, 0, Math.PI * .46).scale(.96, 1.05, 1.06).rotateX(-.12), b = new THREE.CylinderGeometry(.085, .085, .012, 16, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.25).translate(0, .04, .075); return mergeGeometries([farbe(nackt(a), '#fff'), farbe(nackt(b), '#d8d8d8')]); }
function zopf() { const g = glied(.034, .012, .2, 1.3); return farbe(nackt(g), '#fff'); }
function schuh() { return farbe(nackt(new THREE.BoxGeometry(.085, .075, .25, 2, 2, 3).translate(0, .0, .055)), '#fff'); }

const HAUT = ['#e8b892', '#dba47c', '#f0c8a8', '#c98d64', '#8d5b3c', '#e2ab84'], HAAR = ['#3a2a1e', '#6b4a2c', '#c79a56', '#201a18', '#8a4a26', '#d8c08a'];
const Y = V(0, 1, 0);
export class Figuren {
  constructor(root, n) {
    this.n = n; const std = (o = {}) => new THREE.MeshStandardMaterial({ roughness: .82, ...o }), vc = std({ vertexColors: true });
    const m = (g, k, mat = vc) => { const i = new THREE.InstancedMesh(g, mat, n * k); i.frustumCulled = false; i.castShadow = true; i.receiveShadow = true; i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const w = new THREE.Color('#fff'); for (let q = 0; q < n * k; q++) { i.setColorAt(q, w); i.setMatrixAt(q, NULL); } root.add(i); return i; };
    const f = (g) => farbe(nackt(g), '#fff');
    this.p = { rumpf: m(rumpf(), 1), kopf: m(kopf(), 1), haar: m(haar(), 1), hut: m(muetze(), 1), zopf: m(zopf(), 1), oarm: m(f(glied(.05, .042, .3)), 2), uarm: m(f(mergeGeometries([glied(.041, .03, .28), new THREE.SphereGeometry(.046, 8, 6).scale(1, 1 / .28 * 1.15, .75).translate(0, 1.06, 0)].map(nackt))), 2), ober: m(f(glied(.086, .06, .46)), 2), unter: m(f(glied(.06, .042, .46, 1.18)), 2), schuh: m(schuh(), 2) };
    this.mats = [vc]; this.B = new THREE.Matrix4(); this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.a = V(); this.b = V(); this.c = V(); this.d = V(); this.hip = V(); this.sch = V(); this.s = V(1, 1, 1); this.data = Array.from({ length: n }, () => ({ haar: true })); this.h = {};
  }
  /** Aussehen: {trikot, hose, haut, haar, hut (Farbe|null), zopf, glatze, schuh, dick} */
  look(i, o, r = Math.random) { const c = this._c ??= new THREE.Color(), P = this.p, h = o.haut ?? HAUT[r() * HAUT.length | 0], set = (m, k, f) => m.setColorAt(k, c.set(f)); this.data[i] = { haar: !o.glatze, hut: o.hut != null, zopf: o.zopf, dick: o.dick ?? 1 }; set(P.rumpf, i, o.trikot); set(P.kopf, i, h); const hf = o.haar ?? HAAR[r() * HAAR.length | 0]; set(P.haar, i, hf); set(P.zopf, i, hf); set(P.hut, i, o.hut ?? '#fff'); for (let k = 0; k < 2; k++) { set(P.oarm, i * 2 + k, o.aermel ? o.trikot : h); set(P.uarm, i * 2 + k, h); set(P.ober, i * 2 + k, o.hose ?? '#22262c'); set(P.unter, i * 2 + k, o.lang ? o.hose : h); set(P.schuh, i * 2 + k, o.schuh ?? '#e8e8e4'); } for (const m of Object.values(P)) if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  #put(m, k, M) { M.premultiply(this.B); m.setMatrixAt(k, M); }
  /** Glied zwischen zwei Punkten (örtlich) */
  #seg(m, k, p, q, r = 1) { const d = this.d.subVectors(q, p), l = d.length() || 1e-4; this.q.setFromUnitVectors(Y, d.multiplyScalar(1 / l)); this.#put(m, k, this.M.compose(p, this.q, this.s.set(r, l, r))); }
  /** Zweigelenk: Knie/Ellbogen zwischen p und q, Beugerichtung pol */
  #knie(p, q, l1, l2, pol, out) { const d = this.d.subVectors(q, p); let l = d.length(); const m = (l1 + l2) * .999; if (l > m) { q.copy(p).addScaledVector(d, m / l); l = m; } d.normalize(); const a = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); out.copy(pol).addScaledVector(d, -pol.dot(d)).normalize().multiplyScalar(h).addScaledVector(d, a).add(p); return out; }
  /** Haltung setzen, alles örtlich (Blick +z): hip Vector3, lehne, seite, haende [V,V] (x-, x+), fuesse [V,V], dreh, nick, pol */
  set(i, base, o) {
    this.B.copy(base); const P = this.p, D = this.data[i], hip = this.hip.copy(o.hip), sl = Math.sin(o.lehne), cl = Math.cos(o.lehne), sx = o.seite ?? 0, dir = this.a.set(sx, cl, sl).normalize();
    const X = this.b.set(1, 0, 0).addScaledVector(dir, -dir.x).normalize(), Z = this.c.crossVectors(X, dir); this.M.makeBasis(X, dir, Z); if (D.dick !== 1) this.M.scale(this.s.set(1 + (D.dick - 1) * .7, 1, D.dick)); this.M.setPosition(hip); this.#put(P.rumpf, i, this.M);
    const sch = this.sch.copy(hip).addScaledVector(dir, .5), sX = X.x * .19, sY = X.y * .19, sZ = X.z * .19;
    // Kopf: bleibt aufrechter als der Rücken
    const kx = hip.x + dir.x * .745, ky = hip.y + dir.y * .745, kz = hip.z + dir.z * .745 + .02; E.set((o.nick ?? 0) + o.lehne * .35, o.dreh ?? 0, 0); this.q.setFromEuler(E); const K = new4.compose(t1.set(kx, ky, kz), this.q, this.s.set(1, 1, 1)); this.#put(P.kopf, i, this.M.copy(K)); if (D.haar) this.#put(P.haar, i, this.M.copy(K)); if (D.hut) this.#put(P.hut, i, this.M.copy(K)); if (D.zopf) { this.M.copy(ZOPF).premultiply(K); this.#put(P.zopf, i, this.M); }
    for (let k = 0; k < 2; k++) { const s = k ? 1 : -1, S = t1.set(sch.x + s * sX, sch.y + s * sY, sch.z + s * sZ), H = t2.copy(o.haende[k]), E1 = this.#knie(S, H, .3, .3, t3.set(s * .75, -.7, o.ellbogen ?? -.45), t4); this.#seg(P.oarm, i * 2 + k, S, E1); this.#seg(P.uarm, i * 2 + k, E1, H);
      const h = t1.set(hip.x + s * .085, hip.y - .01, hip.z), F = t2.copy(o.fuesse[k]), N = this.#knie(h, F, .46, .46, t3.set(s * (o.knieAus ?? .12), o.stand ? .05 : 1, o.stand ? 1 : .15), t4); this.#seg(P.ober, i * 2 + k, h, N); this.#seg(P.unter, i * 2 + k, N, F); E.set(o.stand ? 0 : -.85, 0, 0); this.q.setFromEuler(E); this.#put(P.schuh, i * 2 + k, this.M.compose(F, this.q, this.s.set(1, 1, 1))); }
  }
  weg(i) { const P = this.p; for (const [k, m] of Object.entries(P)) { const n = m.count / this.n; for (let q = 0; q < n; q++) m.setMatrixAt(i * n + q, NULL); } }
  fertig() { for (const m of Object.values(this.p)) m.instanceMatrix.needsUpdate = true; }
  /** Ruderer auf Platz bei z (Bootskoordinaten), seite -1|1, a Ruderlage; nick/dreh Kopf */
  rudern(i, base, z, seite, a, wasser, o = {}) {
    const h = haltung(a, this.h), J = this.J ??= { hip: V(), haende: [V(), V()], fuesse: [V(), V()] }, th = winkel(a), hoch = wasser ? .205 : .125, ch = Math.cos(hoch), px = seite * PIN.x, pz = z + PIN.z;
    J.hip.set(seite * -.02, .33, z - .29 + .5 * h.rutsche); J.lehne = h.lehne + (o.lehne ?? 0); J.seite = seite * .13 * (1 - a); for (let k = 0; k < 2; k++) J.fuesse[k].set((k ? 1 : -1) * .1, .13, z + .6);
    const griff = (r, v) => v.set(px - seite * Math.cos(th) * ch * r, PIN.y + Math.sin(hoch) * r, pz - Math.sin(th) * ch * r); griff(.68, J.haende[seite > 0 ? 1 : 0]); griff(1.05, J.haende[seite > 0 ? 0 : 1]);
    J.dreh = (o.dreh ?? 0); J.nick = (o.nick ?? 0) - h.lehne * .2; J.ellbogen = -.5; J.knieAus = .22; J.stand = false; this.set(i, base, J);
  }
  /** Steht (Ursprung an den Füßen, Blick +z): t Zeit, jubel 0..1 */
  steht(i, base, t, jubel = 0, winkt = 0) { const J = this.K ??= { hip: V(), haende: [V(), V()], fuesse: [V(), V()], stand: true }, p = i * 1.7, w = Math.sin(t * 7 + p), sp = jubel > .3 ? Math.max(0, Math.sin(t * 6.4 + p)) * .22 * jubel : 0; J.hip.set(Math.sin(t * 1.3 + p) * .02, .9 + sp + Math.sin(t * 1.7 + p) * .006, 0); J.lehne = .03 + jubel * .05 * w; J.seite = Math.sin(t * 1.1 + p) * .03; J.dreh = Math.sin(t * .6 + p) * .25; J.nick = -.05; for (let k = 0; k < 2; k++) { const s = k ? 1 : -1, hoch = Math.max(jubel, k ? winkt : 0); J.fuesse[k].set(s * .1, sp * .8 + .04, k * .06 - .03); J.haende[k].set(s * (.26 + hoch * .1 + hoch * .12 * Math.sin(t * 8 + p + k)), .86 + sp + hoch * (.98 + .12 * Math.sin(t * 9 + p * 2 + k)), .1 + hoch * .08); } J.ellbogen = -.3; this.set(i, base, J); }
  /** Sitzt aufrecht; arme: 0 im Schoß .. 1 Trichter vor dem Mund / Faust hoch */
  sitzt(i, base, t, ruf = 0, o = {}) { const J = this.L ??= { hip: V(), haende: [V(), V()], fuesse: [V(), V()] }; J.hip.set(0, .3, 0); J.lehne = .06 + ruf * .16 * Math.abs(Math.sin(t * 9)) + (o.lehne ?? 0); J.seite = o.seite ?? 0; J.dreh = o.dreh ?? 0; J.nick = -.1 * ruf; for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; J.fuesse[k].set(s * .13, .1, .55); const m = k ? ruf : ruf * (o.beide ? 1 : 0); J.haende[k].set(s * (.24 - m * .12), .42 + m * (.56 + .1 * Math.sin(t * 13)), .28 - m * .02); } J.ellbogen = -.2; J.knieAus = .3; J.stand = false; this.set(i, base, J); }
  weg_() { for (const m of this.mats) m.dispose(); for (const m of Object.values(this.p)) m.dispose(); }
}
/** Dolle, Bootskoordinaten relativ zum Rollsitz */
export const PIN = { x: .82, y: .44, z: .14 };
const NULL = new THREE.Matrix4().makeScale(0, 0, 0), E = new THREE.Euler(0, 0, 0, 'YXZ'), t1 = V(), t2 = V(), t3 = V(), t4 = V(), new4 = new THREE.Matrix4(), ZOPF = new THREE.Matrix4().compose(V(0, .02, -.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI - .35, 0, 0)), V(1, .24, 1));

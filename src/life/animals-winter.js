// Tiere in der Winteredition (core/edition.js): Martins roter Schal, Gänse auf den Elbwiesen, Rotkehlchen in Gärten und Parks. Störche, Frösche, Küken und Weidekühe gibt es dann nicht.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { edition } from '../core/edition.js';

/** Gruppen, die es nur im Sommer gibt */
const SOMMER = new Set(['stoerche', 'froesche', 'kuehe']);
export const passt = (o) => edition.winter ? !SOMMER.has(o.typ) && !o.kueken : !o.winter;
/** feste Winterplätze */
export const WINTERORTE = [
  { id: 'w-gaense-elbe', typ: 'gaense', x: -120, z: 700, n: 13, r: 13, winter: true }, { id: 'w-gaense-bruecke', typ: 'gaense', x: 520, z: 760, n: 11, r: 12, winter: true }, { id: 'w-gaense-pratau', typ: 'gaense', x: 330, z: 1500, n: 13, r: 14, winter: true }, { id: 'w-gaense-west', typ: 'gaense', x: -900, z: 760, n: 12, r: 12, winter: true },
  { id: 'w-rot-teich', typ: 'rotkehlchen', x: 204, z: -238, n: 2, r: 4, winter: true }, { id: 'w-rot-luther', typ: 'rotkehlchen', x: 634, z: 256, n: 1, r: 4, winter: true }, { id: 'w-rot-schloss', typ: 'rotkehlchen', x: -424, z: -52, n: 2, r: 4, winter: true }, { id: 'w-rot-garten', typ: 'rotkehlchen', x: 312, z: 330, n: 2, r: 5, winter: true },
];

let geo = null, stoff = null;
/** Strickschal mit weißen Streifen: Ring um den Hals (Halbmesser .086, Achse y, Blick -z) und zwei Enden mit Fransen */
export function strick() {
  if (geo) return geo; const L = [], C = new THREE.Color(), rot = '#b41f26', weiss = '#f1ece0', neu = (g, f) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i += 3) { C.set(f((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3)); for (let k = 0; k < 3; k++) c.set([C.r, C.g, C.b], (i + k) * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); L.push(g); };
  for (const [y, r] of [[-.022, .088], [.026, .083]]) neu(new THREE.TorusGeometry(r, .03, 8, 22).rotateX(Math.PI / 2).scale(1, 1.05, 1).translate(0, y, 0), (x, Y, z) => Math.floor((Math.atan2(x, z) + 9) * 3.2) % 4 === 0 ? weiss : rot);
  neu(new THREE.SphereGeometry(.036, 10, 7).scale(1, .9, .8).translate(.03, -.004, -.108), () => rot);
  for (const [x, l, w, v] of [[.055, .25, -.2, -.125], [.0, .19, .14, -.12]]) { const g = new THREE.BoxGeometry(.075, l, .02, 1, 9, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = .5 - p.getY(i) / l; p.setZ(i, p.getZ(i) + Math.sin(u * 3) * .016 + u * .03); } g.translate(0, -l / 2, 0).rotateZ(w).translate(x, -.01, v); neu(g, (X, Y) => { const u = Math.floor((-Y / l) * 9); return u === 2 || u === 6 ? weiss : rot; }); for (let i = -2; i <= 2; i++) neu(new THREE.BoxGeometry(.008, .03, .008).translate(i * .016, -l - .012, .03).rotateZ(w).translate(x, -.01, v), () => weiss); }
  geo = mergeGeometries(L); geo.computeVertexNormals(); return geo;
}
/** Netz des Schals; Ursprung = Halsmitte. Nur im Winter sichtbar, folgt der Edition von selbst */
export function schal(bus) { stoff ??= (() => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }); m.defines = { ...m.defines, BEWEGT: '' }; return m; })(); const m = new THREE.Mesh(strick(), stoff); m.castShadow = m.receiveShadow = true; m.name = 'martins-schal'; m.visible = edition.winter; const f = () => { m.visible = edition.winter; }; const ab = bus?.on?.('edition', f); m.userData.shared = true; m.userData.ab = () => { if (typeof ab === 'function') ab(); m.removeFromParent(); }; return m; }
const HALS = new THREE.Matrix4().makeTranslation(0, .62, -.458), K = new THREE.Matrix4();
/** Schal auf den Halsknochen (1) eines Schwans aus animals-rig.js legen */
export function schalFolgt(m, out) { if (!m.visible) return; const o = 12, e = K.elements; e[0] = out[o]; e[4] = out[o + 1]; e[8] = out[o + 2]; e[12] = out[o + 3]; e[1] = out[o + 4]; e[5] = out[o + 5]; e[9] = out[o + 6]; e[13] = out[o + 7]; e[2] = out[o + 8]; e[6] = out[o + 9]; e[10] = out[o + 10]; e[14] = out[o + 11]; e[3] = e[7] = e[11] = 0; e[15] = 1; m.matrix.multiplyMatrices(K, HALS); m.matrixWorldNeedsUpdate = true; }

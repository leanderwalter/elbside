// Formen für Kehrwoche und Blitzableiter, die es im Baukasten der Pistole (waffe-bild.js) nicht gibt: gedrehte Teile, Schläuche, Ringe, Kugeln. Gleiches Achsensystem (mm, v nach vorn, h nach oben, x zur Seite), gleiche Eckpunkte (Farbe, Rauheit im Alpha).
//   Farbe: [hex, Rauheit] oder Funktion (v, h, x) -> [hex, Rauheit], gefragt je Fläche (Drehteile je Viereck)
import * as THREE from 'three';
const { PI, cos, sin } = Math, V = THREE.Vector3, _f = new THREE.Color();
const faerbe = (g, f, m = 3) => {
  if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const P = g.attributes.position, n = P.count, c = new Float32Array(n * 4);
  for (let i = 0; i < n; i += m) { let q = f; if (typeof f === 'function') { let x = 0, y = 0, z = 0; for (let k = 0; k < m; k++) { x += P.getX(i + k); y += P.getY(i + k); z += P.getZ(i + k); } q = f(-z / m, y / m, x / m); } const [h, r] = q; _f.set(h); for (let k = 0; k < m; k++) c.set([_f.r, _f.g, _f.b, r], (i + k) * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g;
};
/** Drehteil um die Laufachse: l = [[v, Halbmesser], …] von hinten nach vorn = Außenhaut, zurück = Innenhaut */
export const dreh = (l, f, { h = 0, x = 0, n = 26 } = {}) => faerbe(new THREE.LatheGeometry(l.map(([v, r]) => new THREE.Vector2(r, v)), n).rotateX(-PI / 2).translate(x, h, 0), f, 6);
/** Ring quer zur Laufachse (achse 'v'), liegend ('h') oder seitlich ('x') */
export const ring = (v, h, x, R, r, f, n = 24, achse = 'v', m = 7) => { const g = new THREE.TorusGeometry(R, r, m, n); if (achse === 'h') g.rotateX(PI / 2); else if (achse === 'x') g.rotateY(PI / 2); return faerbe(g.translate(x, h, -v), f); };
export const kugel = (v, h, x, r, f, n = 14) => faerbe(new THREE.SphereGeometry(r, n, n >> 1).translate(x, h, -v), f);
const bahn = (p) => new THREE.CatmullRomCurve3(p.map(([v, h, x = 0]) => new V(x, h, -v)));
/** Kabel durch die Punkte [v, h, x] */
export const kabel = (p, r, f, n = 24, k = 7) => faerbe(new THREE.TubeGeometry(bahn(p), n, r, k), f);
/** Wellschlauch: glatter Kern, darauf Ring an Ring */
export const wellschlauch = (p, r, f, fk, n = 26) => { const b = bahn(p), l = [faerbe(new THREE.TubeGeometry(b, n * 2, r * .86, 9), fk)], z = new V(0, 0, 1), q = new THREE.Quaternion(); for (let i = 0; i < n; i++) { const u = (i + .5) / n, o = b.getPointAt(u); q.setFromUnitVectors(z, b.getTangentAt(u)); l.push(faerbe(new THREE.TorusGeometry(r * .9, r * .2, 5, 13).applyQuaternion(q).translate(o.x, o.y, o.z), f)); } return l; };
/** gleiche Teile rund um die Laufachse: f(winkel, i) -> Form, gebaut bei h = 0 oben, wird mitgedreht */
export const kranz = (n, h, f) => Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2; return f(a, i).rotateZ(a).translate(0, h, 0); });
export { cos, sin, PI };

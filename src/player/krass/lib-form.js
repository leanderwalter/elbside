// Zusätzliche Bausteine für Waffenmodelle neben profil, klotz und rolle (waffe-bild.js). Maße in mm, v nach vorn, h nach oben, x zur Seite, Farbe [Ton, Rauheit].
//   dreh([[v, r], …], h, x, f, n, achse)  Drehkörper um eine Achse längs ('v') oder senkrecht ('h', dann ist das erste Maß die Höhe und h die Lage längs)
//   rohr([[v, h, x], …], r, f)            gebogenes Rohr, Schlauch
//   ring(v, h, x, R, r, f)                Reif quer zur Laufrichtung
import * as THREE from 'three';
const _f = new THREE.Color(), { PI } = Math;
export const faerbe = (g, [f, r]) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const n = g.attributes.position.count, c = new Float32Array(n * 4); _f.set(f); for (let i = 0; i < n; i++) c.set([_f.r, _f.g, _f.b, r], i * 4); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g; };
export const dreh = (p, h, x, f, n = 20, achse = 'v') => { const g = new THREE.LatheGeometry(p.map(([v, r]) => new THREE.Vector2(Math.max(.01, r), v)), n); if (achse === 'v') g.rotateX(-PI / 2).translate(x, h, 0); else g.translate(x, 0, -h); return faerbe(g, f); };
export const rohr = (p, r, f, n = 18, k = 8) => faerbe(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(([v, h, x]) => new THREE.Vector3(x, h, -v))), n, r, k), f);
export const ring = (v, h, x, R, r, f, n = 28, k = 8) => faerbe(new THREE.TorusGeometry(R, r, k, n).translate(x, h, -v), f);

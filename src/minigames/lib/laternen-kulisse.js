// Kulisse für "laternen": Gaslaternen, gemaltes Laternenlicht auf Pflaster und Fassaden (ein Aufruf), wandernde echte Lichter, Requisiten des Nachtwächters.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const farbig = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
const cyl = (a, b, h, y, c, n = 8) => farbig(new THREE.CylinderGeometry(a, b, h, n).translate(0, y + h / 2, 0), c);
const EISEN = '#22332c', GOLD = '#c39a45', DUNKEL = '#141d19';
export const KOPF = 3.5; // Höhe der Flamme
/** Geometrie einer Gaslaterne: Gestell und Glas */
export function laterneGeo() {
  const t = [cyl(.2, .24, .16, 0, DUNKEL), cyl(.13, .19, .5, .16, EISEN), cyl(.165, .165, .06, .66, GOLD, 12), cyl(.05, .085, 2.2, .72, EISEN), cyl(.09, .09, .06, 1.5, GOLD, 12), cyl(.08, .05, .16, 2.9, EISEN), cyl(.12, .12, .05, 3.06, GOLD, 12)];
  t.push(farbig(new THREE.CylinderGeometry(.018, .018, .78, 6).rotateZ(Math.PI / 2).translate(0, 2.8, 0), EISEN)); for (const s of [-1, 1]) t.push(farbig(new THREE.SphereGeometry(.035, 8, 6).translate(.39 * s, 2.8, 0), GOLD));
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; const g = new THREE.CylinderGeometry(.013, .013, .66, 4); g.rotateZ(-.18).translate(.215, 3.44, 0).rotateY(a); t.push(farbig(g, EISEN)); }
  t.push(cyl(.17, .15, .05, 3.1, EISEN, 6), cyl(.3, .3, .04, 3.75, EISEN, 6), cyl(.1, .31, .22, 3.79, DUNKEL, 6), cyl(.085, .085, .1, 4.0, EISEN, 8), cyl(.03, .12, .08, 4.1, EISEN, 8), farbig(new THREE.SphereGeometry(.045, 8, 6).translate(0, 4.22, 0), GOLD));
  const gestell = mergeGeometries(t.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; }));
  const glas = new THREE.CylinderGeometry(.262, .15, .6, 6, 1, true).translate(0, 3.45, 0); return { gestell, glas };
}
const VERT = `attribute vec3 aL; attribute vec4 aC; varying vec3 vP, vN, vL, vC; varying float vA; uniform float uAn[N];
void main() { vP = position; vN = normal; vL = aL; vC = aC.rgb; vA = uAn[int(aC.w + .5)]; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); if (vA < .004) gl_Position = vec4(2., 2., 2., 1.); }`;
const FRAG = `varying vec3 vP, vN, vL, vC; varying float vA; uniform vec3 uF; uniform float uR, uK;
void main() { vec3 l = vL - vP; float d = length(l), n = max(0., dot(vN, l / d)), f = 1. - smoothstep(uR * .35, uR, d); float i = vA * uK * (n * .85 + .15) * f / (1. + d * d * .075);
  gl_FragColor = vec4(uF * vC * i, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
/** Gemaltes Licht: Boden und Hauswände um jede Laterne. setze(i, 0..1) */
export function lichtteppich(world, lampen, R = 13) {
  const P = [], N = [], L = [], C = [], I = []; const wand = new THREE.Color(), stein = new THREE.Color('#9a9184');
  const punkt = (x, y, z, n, l, c, i) => { P.push(x, y, z); N.push(...n); L.push(l.x, l.y + KOPF, l.z); C.push(c.r, c.g, c.b, i); return P.length / 3 - 1; };
  lampen.forEach((l, i) => {
    const ringe = [0, .8, 1.7, 2.8, 4.2, 6, 8, 10.4, R], S = 22; let alt = null;
    for (const r of ringe) { const neu = []; for (let k = 0; k < S; k++) { const a = k / S * Math.PI * 2, x = l.x + Math.cos(a) * r, z = l.z + Math.sin(a) * r; neu.push(punkt(x, world.height(x, z) + .1, z, [0, 1, 0], l, stein, i)); } if (alt) for (let k = 0; k < S; k++) { const q = (k + 1) % S; I.push(alt[k], alt[q], neu[k], neu[k], alt[q], neu[q]); } alt = neu; }
    for (const c of world.near(l.x, l.z, R - 1)) { if (c.kind !== 'building' || !c.pts) continue; const p = c.pts, b = c.data; wand.set('#' + String(b?.wall ?? 'd9cfb8').replace('#', '')); if (Number.isNaN(wand.r)) wand.set('#d9cfb8'); let fl = 0; for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) fl += p[j] * p[k + 1] - p[k] * p[j + 1];
      for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) { let ax = p[j], az = p[j + 1], bx = p[k], bz = p[k + 1]; const len = Math.hypot(bx - ax, bz - az); if (len < .4) continue; const ux = (bx - ax) / len, uz = (bz - az) / len, s = fl > 0 ? 1 : -1, nx = uz * s, nz = -ux * s; const h = (l.x - ax) * nx + (l.z - az) * nz; if (h < .2 || h > R - 1) continue; const m = (l.x - ax) * ux + (l.z - az) * uz, w = Math.sqrt(R * R - h * h), s0 = Math.max(0, m - w), s1 = Math.min(len, m + w); if (s1 - s0 < .3) continue;
        const y0 = l.y - .5, y1 = Math.min(b?.h ?? l.y + 8, l.y + KOPF + w), nn = Math.max(1, Math.ceil((s1 - s0) / 2.4)), mm = 5; let vor = null;
        for (let u = 0; u <= nn; u++) { const q = s0 + (s1 - s0) * u / nn, sp = []; for (let v = 0; v <= mm; v++) sp.push(punkt(ax + ux * q + nx * .14, y0 + (y1 - y0) * v / mm, az + uz * q + nz * .14, [nx, 0, nz], l, wand, i)); if (vor) for (let v = 0; v < mm; v++) I.push(vor[v], sp[v], vor[v + 1], vor[v + 1], sp[v], sp[v + 1]); vor = sp; } } }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(L, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(30, 8, -25), 300);
  const an = new Float32Array(lampen.length), m = new THREE.ShaderMaterial({ defines: { N: lampen.length }, uniforms: { uAn: { value: an }, uF: { value: new THREE.Color('#ff9a3c') }, uR: { value: R }, uK: { value: 1.5 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 4; return { mesh, setze: (i, v) => { an[i] = v; }, mat: m };
}
/** n echte Punktlichter, die sich die jeweils wichtigsten brennenden Laternen teilen */
/** Geliehenes Licht der Welt: gleiche Lichtzahl, also muss sich beim Start kein Material der Altstadt neu übersetzen. halte() setzt den Wert nach allen anderen Systemen noch einmal. */
export class Leihlicht {
  constructor(l, o) { this.l = l; this.position = l.position; this.soll = 0; this.alt = { color: l.color.clone(), position: l.position.clone(), distance: l.distance, decay: l.decay, angle: l.angle, penumbra: l.penumbra, ziel: l.target?.position.clone() }; l.color.set(o.farbe); for (const k of ['distance', 'decay', 'angle', 'penumbra']) if (o[k] != null) l[k] = o[k]; this.target = l.target; }
  get intensity() { return this.soll; } set intensity(v) { this.soll = v; this.l.intensity = v; }
  halte() { this.l.intensity = this.soll; }
  zurueck() { const { l, alt } = this; l.color.copy(alt.color); l.position.copy(alt.position); l.distance = alt.distance; l.decay = alt.decay; l.intensity = 0; if (alt.angle != null) { l.angle = alt.angle; l.penumbra = alt.penumbra; l.target.position.copy(alt.ziel); } }
}
export class Lichtstaffel {
  constructor(lichter, o = {}) { this.l = lichter.map((p) => { p.position.set(0, -50, 0); return { p, ziel: -1, a: 0 }; }); this.kraft = o.kraft ?? 60; this.t = 0; }
  update(dt, lampen, cam) {
    if ((this.t -= dt) <= 0) { this.t = .15; const r = lampen.map((q, i) => ({ i, q, d: Math.hypot(q.x - cam.x, q.z - cam.z) })).filter((e) => e.q.hell > .02 && e.d < 70).sort((a, b) => a.d - b.d).slice(0, this.l.length); this.soll = new Set(r.map((e) => e.i)); }
    const s = this.soll ?? new Set(); for (const l of this.l) if (l.ziel >= 0) s.has(l.ziel) ? 0 : l.weg = true;
    const da = new Set(this.l.filter((l) => l.ziel >= 0 && !l.weg).map((l) => l.ziel)), frei = [...s].filter((i) => !da.has(i));
    for (const q of lampen) q.echt = 0;
    for (const l of this.l) { if (l.weg || l.ziel < 0) { l.a = Math.max(0, l.a - dt * 4); if (l.a <= 0) { l.ziel = frei.shift() ?? -1; l.weg = false; } } else l.a = Math.min(1, l.a + dt * 4); const q = lampen[l.ziel]; if (q) { l.p.position.set(q.x, q.y + KOPF, q.z); q.echt = Math.max(q.echt, l.a); l.p.intensity = this.kraft * l.a * q.hell; } else l.p.intensity = 0; }
  }
}
/** Zündstange mit Haken und Docht (Ursprung = Griff), Spitze bei y = 1.75 */
export function zuendstange() { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .25 }); g.add(new THREE.Mesh(mergeGeometries([cyl(.017, .02, 2.5, -.8, '#6b4a2c', 7), cyl(.024, .024, .12, 1.56, GOLD, 8), cyl(.03, .018, .06, 1.68, GOLD, 8), farbig(new THREE.TorusGeometry(.06, .01, 5, 10, 4).translate(.06, 1.62, 0), GOLD)].map(putz)), m)); g.children[0].castShadow = true; const s = g.userData.spitze = new THREE.Object3D(); s.position.y = 1.78; g.add(s); return g; }
const putz = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; };
/** Handlaterne, hängt am Griff */
export function handlaterne() { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .4 }); g.add(new THREE.Mesh(mergeGeometries([farbig(new THREE.TorusGeometry(.06, .008, 5, 12).translate(0, -.02, 0), GOLD), cyl(.03, .1, .07, -.15, EISEN, 6), cyl(.1, .1, .02, -.17, GOLD, 6), cyl(.1, .1, .03, -.38, EISEN, 6), ...[0, 1, 2, 3, 4, 5].map((i) => farbig(new THREE.CylinderGeometry(.006, .006, .2, 4).translate(.09, -.27, 0).rotateY(i * Math.PI / 3), EISEN))].map(putz)), m)); const q = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .18, 6), new THREE.MeshBasicMaterial({ color: '#ffd389', toneMapped: false })); q.position.y = -.27; g.add(q); return g; }
/** Umhang, Krempenhut und Horn für den Nachtwächter (falls die Figur sie nicht hat) */
export function waechterKleid() {
  const g = new THREE.Group(), stoff = new THREE.MeshStandardMaterial({ color: '#2a3247', roughness: .95, side: THREE.DoubleSide }), leder = new THREE.MeshStandardMaterial({ color: '#2b211b', roughness: .8 });
  const cape = new THREE.CylinderGeometry(.2, .44, 1.0, 18, 6, true, Math.PI * .62 - Math.PI, Math.PI * 1.76), p = cape.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = (.5 - y); p.setXYZ(i, x * (1 + Math.cos(a * 7) * .07 * k), y, z * (1 + Math.cos(a * 7) * .07 * k) + .02); } cape.computeVertexNormals();
  const c = new THREE.Mesh(cape, stoff); c.position.y = .98; c.castShadow = true; g.add(c); g.userData.umhang = c;
  const h = new THREE.Group(), kr = new THREE.Mesh(new THREE.CylinderGeometry(.27, .29, .025, 20), leder), ko = new THREE.Mesh(new THREE.CylinderGeometry(.115, .145, .15, 16), leder), bd = new THREE.Mesh(new THREE.CylinderGeometry(.147, .149, .035, 16), new THREE.MeshStandardMaterial({ color: GOLD, metalness: .6, roughness: .4 })); ko.position.y = .08; bd.position.y = .03; h.add(kr, ko, bd); kr.castShadow = true; g.userData.hut = h; return g;
}
/** Lichtkegel der Handlaterne, nur gemalt */
export function kegel(len = 9, r = 3.2) { const g = new THREE.ConeGeometry(r, len, 28, 1, true).translate(0, -len / 2, 0).rotateX(Math.PI / 2 ), m = new THREE.ShaderMaterial({ uniforms: { uA: { value: .1 }, uL: { value: len } }, vertexShader: 'varying float d; varying vec3 vN, vV; uniform float uL; void main(){ d = -position.z / uL; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying float d; varying vec3 vN, vV; uniform float uA; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float a = uA * (1. - d) * (1. - d) * f * smoothstep(0., .06, d); gl_FragColor = vec4(vec3(1., .72, .38) * a, a);\n#include <colorspace_fragment>\n gl_FragColor.a = 0.; }', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }); const q = new THREE.Mesh(g, m); q.renderOrder = 6; return q; }
/** Korb voll Brötchen */
export function broetchenkorb() { const g = new THREE.Group(), k = new THREE.Mesh(new THREE.CylinderGeometry(.24, .18, .2, 12), new THREE.MeshStandardMaterial({ color: '#8a6237', roughness: .95 })), b = new THREE.MeshStandardMaterial({ color: '#d79a4e', roughness: .8 }), s = new THREE.SphereGeometry(.075, 8, 6); g.add(k); for (let i = 0; i < 8; i++) { const q = new THREE.Mesh(s, b); q.scale.set(1.25, .75, .9); q.position.set(Math.cos(i * 2.4) * .13 * (i ? 1 : 0), .12 + (i > 5 ? .06 : 0), Math.sin(i * 2.4) * .13 * (i ? 1 : 0)); q.rotation.y = i; g.add(q); } return g; }
/** Eiserner Feuerkorb am Startplatz */
export function feuerkorb() { const m = new THREE.MeshStandardMaterial({ color: '#20211f', roughness: .7, metalness: .5 }), t = [new THREE.TorusGeometry(.36, .02, 6, 18).rotateX(Math.PI / 2).translate(0, .95, 0), new THREE.TorusGeometry(.3, .02, 6, 18).rotateX(Math.PI / 2).translate(0, .62, 0), new THREE.CylinderGeometry(.22, .2, .04, 12).translate(0, .45, 0)]; for (let i = 0; i < 10; i++) t.push(new THREE.BoxGeometry(.025, .55, .025).rotateZ(-.28).translate(.29, .7, 0).rotateY(i * .628)); for (let i = 0; i < 3; i++) t.push(new THREE.CylinderGeometry(.02, .02, .58, 5).rotateZ(.35).translate(.26, .24, 0).rotateY(i * 2.094)); const g = new THREE.Group(), q = new THREE.Mesh(mergeGeometries(t.map((x) => x.index ? x.toNonIndexed() : x)), m); q.castShadow = true; g.add(q); const h = new THREE.Mesh(new THREE.CylinderGeometry(.045, .05, .55, 6), new THREE.MeshStandardMaterial({ color: '#4a2f1c', roughness: 1, emissive: '#ff5a14', emissiveIntensity: .7 })); for (let i = 0; i < 5; i++) { const c = h.clone(); c.position.set(Math.cos(i * 1.3) * .1, .66, Math.sin(i * 1.3) * .1); c.rotation.set(.5 * Math.sin(i * 2), i, .5 * Math.cos(i * 2)); g.add(c); } return g; }
export function pantoffel() { const g = new THREE.Group(), r = new THREE.MeshStandardMaterial({ color: '#a8344a', roughness: .95 }), s = new THREE.Mesh(new THREE.CapsuleGeometry(.055, .16, 4, 10).rotateX(Math.PI / 2), r), k = new THREE.Mesh(new THREE.SphereGeometry(.075, 10, 8), r), b = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), new THREE.MeshStandardMaterial({ color: '#f4ead6', roughness: 1 })); s.scale.y = .5; k.position.set(0, .03, -.08); b.position.set(0, .1, -.1); g.add(s, k, b); return g; }

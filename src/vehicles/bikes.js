// Zweiräder: Fahrrad, Lastenrad, Moped „Spatzl", Motorrad, E-Scooter. Modelle, Fahrgefühl, Fahrer, Stürze, Verleih und Abstellplätze.
// Exportiert auch die Bausteine, die rideables.js (Pferd, Draisine) mitbenutzt: Bau, lack, Gefaehrt, Dienst, wolke.
import * as THREE from 'three';
import { mat } from '../gfx/materials.js';
import { Vehicle, WheelVehicle, GRIP, ROLL, BUMP, LOOSE, wetGrip, G, H } from './physics.js';
import { ANIM } from '../life/people-anim.js';
import { rand, ragt, tuerNah, stammNah } from '../world/furniture-frei.js';
import { B as KN } from '../life/people-rig.js';

export const PI = Math.PI;
export const klemm = (v, a, b) => v < a ? a : v > b ? b : v, misch = (a, b, t) => a + (b - a) * t, glatt = (a, b, v) => { const t = klemm((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const dreh = (a) => a - 2 * PI * Math.round(a / (2 * PI)), zuf = (a, b) => a + Math.random() * (b - a), aus = (l) => l[Math.random() * l.length | 0];
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const A = V(0, 0, 0), B = V(0, 0, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(0, 0, 0, 'YXZ');

// ---------------------------------------------------------------- Lack: ein Programm für alles
// aM = (Rauheit, Metall, Lichtkanal 1 vorn 2 hinten 3 links 4 rechts, Lackfarbe 1|2). So reicht ein Zeichenaufruf je Fahrzeug, Farbe und Licht bleiben je Fahrzeug einstellbar.
/** Himmelsfarben für die Spiegelung im Lack; der Dienst gleicht sie mit denen der Autos ab */
export const UMG = { uSky: { value: new THREE.Color('#8fb4d4') }, uHor: { value: new THREE.Color('#dfe6e6') }, uGnd: { value: new THREE.Color('#6b6a5c') }, uEnv: { value: 1 } };
function lackShader(sh) {
  Object.assign(sh.uniforms, this.userData.u, UMG);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aM; varying vec4 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = aM;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vM; uniform vec3 uLack, uLack2, uSky, uHor, uGnd; uniform vec4 uLicht; uniform float uEnv;')
    .replace('#include <color_fragment>', '#include <color_fragment>\nif (vM.w > 1.5) diffuseColor.rgb *= uLack2; else if (vM.w > .5) diffuseColor.rgb *= uLack;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.y;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vM.z > .5) totalEmissiveRadiance += diffuseColor.rgb * (vM.z < 1.5 ? uLicht.x : vM.z < 2.5 ? uLicht.y : vM.z < 3.5 ? uLicht.z : uLicht.w);')
    .replace('#include <opaque_fragment>', `float gl = smoothstep(.62, .2, vM.x); if (gl > .01) { vec3 rV = normalize(vViewPosition), rW = inverseTransformDirection(reflect(-rV, normal), viewMatrix); float fr = .05 + .95 * pow(1. - clamp(dot(normal, rV), 0., 1.), 4.);
      vec3 env = (rW.y > 0. ? mix(uHor, uSky, pow(rW.y, .6)) : mix(uHor * .55, uGnd, min(1., -rW.y * 4.))) * uEnv; outgoingLight = mix(outgoingLight, env * mix(vec3(1.), diffuseColor.rgb, vM.y), gl * mix(fr * .7 + .015, .6, min(1., vM.y * 1.4))); }\n#include <opaque_fragment>`);
}
export function lack(farbe = '#888888', zweit = '#e8e2d4') {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }); m.defines = { ...m.defines, BEWEGT: '' };
  m.userData.u = { uLack: { value: new THREE.Color(farbe) }, uLack2: { value: new THREE.Color(zweit) }, uLicht: { value: new THREE.Vector4() } };
  m.onBeforeCompile = lackShader; m.customProgramCacheKey = () => 'lack1'; return m;
}

// ---------------------------------------------------------------- Bau: sammelt Teile zu einer Geometrie mit Knochen
/** Geometrie-Sammler. lod 0 = fein, 1 = fern (grob). Knochen: starr je Teil (bone) oder über eine Gewichtsfunktion. */
export class Bau {
  constructor(lod = 0) { this.lod = lod; this.P = []; this.N = []; this.C = []; this.M = []; this.S = []; this.W = []; this.I = []; this.b = 0; this.c = new THREE.Color('#888'); this.m = [.5, 0, 0, 0]; this.gew = null; this.mx = null; }
  /** Farbe, Rauheit, Metall, Lichtkanal, Lackfarbe */
  mat(c, r = .5, m = 0, ch = 0, l = 0) { this.c.set(c); this.m = [r, m, ch, l]; return this; }
  lackiert(n = 1, r = .32, m = .1, c = '#ffffff') { return this.mat(c, r, m, 0, n); }
  bone(b) { this.b = b; return this; }
  add(g, mx) {
    if (this.mx) mx = mx ? M.multiplyMatrices(this.mx, mx).clone() : this.mx;
    if (mx) g.applyMatrix4(mx); if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, o = this.P.length / 3, flip = mx && mx.determinant() < 0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i); this.P.push(x, y, z); this.N.push(n.getX(i), n.getY(i), n.getZ(i)); this.C.push(this.c.r, this.c.g, this.c.b); this.M.push(...this.m);
      if (this.gew) { const [a, b, w] = this.gew(x, y, z); this.S.push(a, b, 0, 0); this.W.push(1 - w, w, 0, 0); } else { this.S.push(this.b, 0, 0, 0); this.W.push(1, 0, 0, 0); }
    }
    const ix = g.index ? g.index.array : Array.from({ length: p.count }, (_, i) => i);
    for (let i = 0; i < ix.length; i += 3) flip ? this.I.push(o + ix[i], o + ix[i + 2], o + ix[i + 1]) : this.I.push(o + ix[i], o + ix[i + 1], o + ix[i + 2]);
    g.dispose(); return this;
  }
  /** zweimal: normal und an x = 0 gespiegelt (fn bekommt die Seite +1 | -1) */
  beide(fn) { fn(1); const alt = this.mx; this.mx = (alt ?? new THREE.Matrix4()).clone().multiply(new THREE.Matrix4().makeScale(-1, 1, 1)); fn(-1); this.mx = alt; return this; }
  stab(a, b, r, r2 = r, seg = 8) { A.set(...a); B.set(...b); const l = A.distanceTo(B), g = new THREE.CylinderGeometry(r2, r, l, this.lod ? 3 : seg, 1, this.lod > 0 || r < .012); Q.setFromUnitVectors(UP, B.clone().sub(A).normalize()); return this.add(g, new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), Q, V(1, 1, 1))); }
  /** gebogenes Rohr durch Punkte */
  rohr(pts, r, n = 14, seg = 7, zu = false) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), zu, 'centripetal'), this.lod ? Math.max(3, n >> 2) : n, r, this.lod ? 3 : seg, zu)); }
  /** Kasten mit Fase f; o: rx, ry, rz, tx (Verjüngung oben in x), tz */
  kasten(w, h, d, x, y, z, o = {}) {
    const f = Math.min(o.f ?? .012, w / 2.05, h / 2.05, d / 2.05); let g;
    if (this.lod || f <= 0) g = new THREE.BoxGeometry(w, h, d); else { // gefaster Kasten: Kanten als eigene Flächen
      const a = w / 2, b = h / 2, c = d / 2, v = [], q = (...p) => { const n = B.copy(p[1]).sub(p[0]).cross(A.copy(p[p.length - 1]).sub(p[0])); const m = p.reduce((s, k) => s.add(k), V(0, 0, 0)); if (n.dot(m) < 0) p.reverse(); for (let i = 1; i < p.length - 1; i++) v.push(p[0], p[i], p[i + 1]); };
      for (const s of [1, -1]) { q(V(s * a, b - f, c - f), V(s * a, b - f, -c + f), V(s * a, -b + f, -c + f), V(s * a, -b + f, c - f)); q(V(a - f, s * b, c - f), V(-a + f, s * b, c - f), V(-a + f, s * b, -c + f), V(a - f, s * b, -c + f)); q(V(a - f, b - f, s * c), V(-a + f, b - f, s * c), V(-a + f, -b + f, s * c), V(a - f, -b + f, s * c)); }
      for (const s of [1, -1]) for (const t of [1, -1]) { q(V(s * a, t * (b - f), c - f), V(s * a, t * (b - f), -c + f), V(s * (a - f), t * b, -c + f), V(s * (a - f), t * b, c - f)); q(V(s * a, b - f, t * (c - f)), V(s * a, -b + f, t * (c - f)), V(s * (a - f), -b + f, t * c), V(s * (a - f), b - f, t * c)); q(V(a - f, s * b, t * (c - f)), V(-a + f, s * b, t * (c - f)), V(-a + f, s * (b - f), t * c), V(a - f, s * (b - f), t * c)); for (const r of [1, -1]) q(V(s * a, t * (b - f), r * (c - f)), V(s * (a - f), t * b, r * (c - f)), V(s * (a - f), t * (b - f), r * c)); }
      g = new THREE.BufferGeometry().setFromPoints(v);
    }
    if (o.tx != null || o.tz != null) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getY(i) / h + .5; p.setX(i, p.getX(i) * misch(1, o.tx ?? 1, k)); p.setZ(i, p.getZ(i) * misch(1, o.tz ?? 1, k)); } g.deleteAttribute('normal'); }
    if (!g.attributes.normal) g.computeVertexNormals();
    return this.add(g, new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), V(1, 1, 1)));
  }
  kugel(r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 12, rx = 0) { return this.add(new THREE.SphereGeometry(r, this.lod ? 6 : seg, this.lod ? 4 : Math.ceil(seg * .7)), new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), rx), V(sx, sy, sz))); }
  /** Ring um die x-Achse; Bogen von a0 (0 = vorn, 90° = oben) über arc; bx = Breitenfaktor */
  ring(R, r, x, y, z, o = {}) { const g = new THREE.TorusGeometry(R, r, this.lod ? 4 : o.t ?? 8, this.lod ? 10 : o.n ?? 30, (o.arc ?? 360) * PI / 180); if (o.a0) g.rotateZ(o.a0 * PI / 180); g.rotateY(PI / 2); if (o.bx) g.scale(o.bx, 1, 1); return this.add(g, new THREE.Matrix4().makeTranslation(x, y, z)); }
  /** Zylinder längs x */
  welle(r, w, x, y, z, seg = 14, r2 = r) { const g = new THREE.CylinderGeometry(r2, r, w, this.lod ? 6 : seg); g.rotateZ(-PI / 2); return this.add(g, new THREE.Matrix4().makeTranslation(x, y, z)); }
  /** Zylinder längs z (Scheinwerfer); rx neigt */
  topf(r, r2, l, x, y, z, seg = 16, rx = 0) { const g = new THREE.CylinderGeometry(r2, r, l, this.lod ? 6 : seg); g.rotateX(PI / 2 + rx); return this.add(g, new THREE.Matrix4().makeTranslation(x, y, z)); }
  /** Haut über geschlossene Ringe [[x,y,z],...] gleicher Länge; Enden werden geschlossen */
  haut(ringe, o = {}) {
    const n = ringe[0].length, v = [], ix = [];
    for (const r of ringe) for (const p of r) v.push(...p);
    for (let i = 0; i < ringe.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n; ix.push(a, b, c, b, d, c); }
    if (o.offen !== true) for (const [i, w] of [[0, 1], [ringe.length - 1, 0]]) { const r = ringe[i], m = r.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0]), c = v.length / 3; v.push(...m); for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; w ? ix.push(c, b, a) : ix.push(c, a, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return this.add(g);
  }
  /** Fertige Geometrie */
  geo() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.P, 3)); g.setAttribute('normal', f(this.N, 3)); g.setAttribute('color', f(this.C, 3)); g.setAttribute('aM', f(this.M, 4));
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.S, 4)); g.setAttribute('skinWeight', f(this.W, 4)); g.setIndex(this.I); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.15; return g;
  }
}
/** Superellipse in der xy-Ebene bei z: Mitte (cx, cy), Halbmaße a, b, Eckigkeit e (2 = Ellipse, 4 = kastig). Reihenfolge so, dass Ringe mit wachsendem z nach außen zeigen. */
export const oval = (z, cy, a, b, e = 2.6, n = 14, cx = 0) => Array.from({ length: n }, (_, i) => { const t = i / n * 2 * PI, c = Math.cos(t), s = Math.sin(t), k = 2 / e; return [cx + a * Math.sign(c) * Math.abs(c) ** k, cy + b * Math.sign(s) * Math.abs(s) ** k, z]; });

// ---------------------------------------------------------------- Teilchen: über die Effekte des Fuhrparks (ctx.vehicles.fx), ohne sie still
export const wolke = (ctx, x, y, z, vx, vy, vz, color, r = .15, life = .7, a = .5, g = 0) => ctx.vehicles.fx?.puff?.(g ? { x, y, z, vx, vy, vz, color, s0: r, s1: r * .7, life, a, g, drag: .5 } : { x, y, z, vx, vy, vz, color, s0: r, s1: r * 5, life, a: a * .75, drag: 1.8 });

// ---------------------------------------------------------------- Modelle
const STAHL = '#c9ced2', GUMMI = '#1b1c1e', DUNKEL = '#2c2f33', LEDER = '#5b3a26', ALU = '#a9afb4';
/** Laufrad um die x-Achse: Reifenradius R, Reifendicke r */
function rad(b, y, z, R, r, o = {}) {
  b.mat(GUMMI, .92).ring(R - r, r, 0, y, z, { bx: o.bx, n: o.n ?? 32, t: 7 });
  if (o.weiss && !b.lod) b.beide(() => b.mat('#e9e4d6', .8).ring(R - r * 1.1, r * .42, r * .72 * (o.bx ?? 1), y, z, { n: 30, t: 5 }));
  b.mat(o.felge ?? STAHL, .3, .5, 0, o.felgeLack ?? 0).ring(R - r * 2.1, r * .55, 0, y, z, { bx: (o.bx ?? 1) * 1.15, n: o.n ?? 30, t: 5 });
  if (o.guss) { // Gussrad: breite Speichen, Bremsscheiben
    for (let i = 0; i < o.guss; i++) { const a = i / o.guss * 2 * PI, c = Math.cos(a), s = Math.sin(a), k = R - r * 2.2; b.mat(o.felge ?? DUNKEL, .4, .4).stab([0, y, z], [0, y + s * k, z + c * k], .021, .015, 5); }
    b.mat(DUNKEL, .5, .4).welle(.045, .15, 0, y, z, 12); if (!b.lod) (o.scheiben ?? [1, -1]).forEach((q) => b.mat('#b9bec2', .25, .6).welle(R * .5, .008, q * .068, y, z, 22));
  } else { b.mat(STAHL, .3, .5).welle(o.nabe ?? .022, .1, 0, y, z, 10); if (!b.lod) for (let i = 0, n = o.speichen ?? 16; i < n; i++) { const a = i / n * 2 * PI, c = Math.cos(a), s = Math.sin(a), k = R - r * 2.1, q = i % 2 ? .035 : -.035; b.mat('#d6dade', .35, .4).stab([q, y - c * .02, z + s * .02], [0, y + s * k, z + c * k], .0028, .0028, 3); } }
  if (!b.lod) b.mat(GUMMI, .9).stab([0, y + R - r * 2.6, z], [0, y + R - r * 4, z], .004, .004, 4);
}
const schein = (b, x, y, z, r, chrom = true) => { if (!b.lod && chrom) b.mat('#dfe3e6', .2, .5).topf(r * 1.12, r * 1.12, .02, x, y, z + .004); b.mat('#fff3d6', .15, 0, 1).topf(r, r, .02, x, y, z - .006); };
const griffe = (b, pts, r = .0125) => { b.mat(STAHL, .28, .5).rohr(pts, r, 20, 7); b.beide(() => { const e = pts[pts.length - 1], f = pts[pts.length - 2], k = .62; b.mat(GUMMI, .85).stab([Math.abs(e[0]), e[1], e[2]], [misch(Math.abs(e[0]), Math.abs(f[0]), k), misch(e[1], f[1], k), misch(e[2], f[2], k)], .019, .019, 8); }); };

/** gemeinsamer Fahrradrahmen; dz verschiebt nach hinten, o.tief = Tiefeinsteiger, o.korb, o.vorn = ohne Vorderrad (Lastenrad) */
function radrahmen(b, o) {
  const d = o.dz ?? 0, R = .35, Z = (z) => z + d, L = (r = .34) => b.lackiert(1, r, .1); b.bone(0);
  const tl = [0, .29, Z(.1)], sl = [0, .76, Z(.27)], k1 = [0, .9, Z(-.335)], k2 = [0, .75, Z(-.378)], hx = Z(.54);
  L().stab(k2, k1, .027, .027, 10).stab(tl, sl, .019).stab(k2, tl, .022, .022, 9);
  if (o.tief) L().rohr([[0, .84, Z(-.345)], [0, .62, Z(-.2)], [0, .5, Z(0)], [0, .5, Z(.18)]], .017, 14, 8); else L().stab([0, .86, Z(-.34)], [0, .74, Z(.262)], .018);
  b.beide(() => { L().stab([.03, .29, Z(.12)], [.06, R, hx], .011, .009, 6).stab([.022, .73, Z(.265)], [.06, R, hx], .009, .009, 6); });
  b.mat(STAHL, .3, .5).stab(sl, [0, .93, Z(.325)], .0135, .0135, 8).welle(.03, .09, 0, .29, Z(.1), 10); L().stab(sl, [0, .775, Z(.276)], .023, .023, 8);
  // Sattel
  b.mat(o.sattel ?? LEDER, .7).haut([oval(Z(.165), .957, .012, .012), oval(Z(.19), .962, .026, .02), oval(Z(.27), .965, .036, .024), oval(Z(.34), .972, .07, .026), oval(Z(.42), .98, .098, .028), oval(Z(.455), .982, .09, .024), oval(Z(.468), .982, .05, .012)]);
  // Schutzbleche, Kettenschutz, Gepäckträger, Lichter
  L(.4).ring(R + .03, .02, 0, R, hx, { a0: 68, arc: 150, n: 22, t: 6, bx: 1.5 }); if (!b.lod) { b.mat(DUNKEL, .6).kasten(.014, .05, .4, .052, .335, Z(.31), { rx: -.1, f: .006 }); b.mat(STAHL, .3, .5).welle(.035, .012, .05, R, hx, 12); }
  b.mat(DUNKEL, .45, .3); b.beide(() => b.stab([.055, .8, Z(.33)], [.055, .8, Z(.84)], .007, .007, 5).stab([.055, .8, Z(.72)], [.062, R + .02, hx], .006, .006, 5)); if (!b.lod) for (const z of [.4, .55, .7, .84]) b.stab([-.055, .8, Z(z)], [.055, .8, Z(z)], .006, .006, 5);
  b.mat('#ff3a22', .3, 0, 2).kasten(.07, .035, .03, 0, .765, Z(.855), { f: .008 }); if (!b.lod) b.mat('#a01f14', .4).kasten(.05, .05, .012, 0, .6, Z(.83), { f: .005 });
  // Ständer (Knochen 7, in Ruhe ausgeklappt)
  b.bone(7).mat(STAHL, .35, .4).stab([-.03, .27, Z(.2)], [-.16, .012, Z(.26)], .009, .009, 6);
  rad(b.bone(3), R, hx, R, .021, { nabe: .026 });
  // Kurbel und Pedale (Knochen 4, 5 rechts, 6 links)
  b.bone(4); if (!b.lod) { b.mat(ALU, .35, .4).ring(.088, .006, .055, .29, Z(.1), { n: 24, t: 4 }); for (let i = 0; i < 5; i++) b.stab([.055, .29, Z(.1)], [.055, .29 + .088 * Math.sin(i * 1.257), Z(.1) + .088 * Math.cos(i * 1.257)], .006, .006, 4); }
  b.mat(ALU, .35, .4).stab([.075, .29, Z(.1)], [.085, .12, Z(.1)], .011, .009, 5).stab([-.075, .29, Z(.1)], [-.085, .46, Z(.1)], .011, .009, 5);
  b.bone(5).mat(DUNKEL, .8).kasten(.095, .022, .075, .137, .12, Z(.1), { f: .006 }); b.bone(6).mat(DUNKEL, .8).kasten(.095, .022, .075, -.137, .46, Z(.1), { f: .006 });
}
function lenker(b, z0, o = {}) { // geschwungener Stadtlenker
  b.mat(STAHL, .28, .5).stab([0, .88, z0 - .333], [0, 1.03, z0 - .29], .014, .014, 8); if (!b.lod) b.stab([0, 1.03, z0 - .29], [0, 1.045, z0 - .345], .013, .013, 8);
  griffe(b, [[-.29, 1.05, z0 - .13], [-.24, 1.075, z0 - .24], [-.1, 1.05, z0 - .345], [0, 1.045, z0 - .35], [.1, 1.05, z0 - .345], [.24, 1.075, z0 - .24], [.29, 1.05, z0 - .13]]);
  if (b.lod) return; b.mat('#e3e6e8', .18, .6).kugel(.024, -.15, 1.088, z0 - .318, 1, .75, 1, 10); b.mat(DUNKEL, .6).stab([.2, 1.06, z0 - .3], [.28, 1.055, z0 - .22], .005, .005, 5).stab([-.2, 1.06, z0 - .3], [-.28, 1.055, z0 - .22], .005, .005, 5);
}
function baueFahrrad(lod, o) {
  const b = new Bau(lod), R = .35; radrahmen(b, o);
  b.bone(1); b.beide(() => b.lackiert(1, .34, .1).rohr([[.02, .75, -.38], [.055, .7, -.4], [.056, .52, -.475], [.056, R, -.54]], .013, 10, 7)); lenker(b, 0);
  b.lackiert(1, .4, .1).ring(R + .03, .02, 0, R, -.54, { a0: 45, arc: 150, n: 22, t: 6, bx: 1.5 });
  b.mat(DUNKEL, .5).topf(.03, .034, .06, 0, .83, -.445, 12); schein(b, 0, .83, -.478, .03);
  if (o.korb) { b.mat('#b08a55', .95); const n = b.lod ? 6 : 14; b.haut([[.64, .115, .085], [.87, .155, .115], [.86, .17, .13], [.62, .13, .1]].map(([y, a, c]) => Array.from({ length: n }, (_, i) => { const t = i / n * 2 * PI; return [Math.cos(t) * a, y + .2, -.56 + Math.sin(t) * c]; }))); if (!b.lod) { b.mat('#8a6a3e', .95); for (const y of [.88, .94, 1]) b.rohr(Array.from({ length: 10 }, (_, i) => { const t = i / 10 * 2 * PI, k = (y - .82) / .24; return [Math.cos(t) * misch(.133, .173, k), y, -.56 + Math.sin(t) * misch(.103, .133, k)]; }), .006, 20, 4, true); } }
  rad(b.bone(2), R, -.54, R, .021);
  return b.geo();
}
function baueLastenrad(lod, o) {
  const b = new Bau(lod), d = .41, r = .26; radrahmen(b, { ...o, dz: d });
  // Vorbau: Unterzug, Kiste, Steuerkopf vorn
  b.bone(0).lackiert(1, .34, .1).rohr([[0, .74, d - .38], [0, .45, .0], [0, .25, -.1], [0, .24, -.5], [0, .34, -.66], [0, .6, -.8]], .024, 24, 9).stab([0, .5, -.735], [0, .68, -.79], .03, .03, 10);
  b.mat('#b98d57', .85).kasten(.54, .03, .66, 0, .3, -.34, { f: .006 }); for (const s of [1, -1]) b.kasten(.022, .42, .7, s * .285, .52, -.35, { rz: -s * .06, f: .006 }); b.kasten(.56, .42, .022, 0, .52, -.7, { rx: -.12, f: .006 }).kasten(.56, .3, .022, 0, .46, 0, { rx: .06, f: .006 });
  b.lackiert(1, .5); b.kasten(.6, .03, .035, 0, .74, -.725, { f: .008 }).kasten(.6, .03, .03, 0, .62, .008, { f: .008 }); for (const s of [1, -1]) b.kasten(.03, .03, .74, s * .3, .735, -.355, { f: .008 });
  if (!lod) { b.mat('#f4efe0', .8); for (const s of [1, -1]) b.kasten(.004, .16, .3, s * .301, .53, -.35, { rz: -s * .06, f: 0 }); b.lackiert(1, .5); for (const s of [1, -1]) b.kasten(.006, .05, .2, s * .303, .53, -.35, { rz: -s * .06, f: 0 }); b.mat(DUNKEL, .5, .3).stab([.03, .3, -.86], [.04, .3, .02], .008, .008, 5); }
  b.mat('#ffffff', .4).kasten(.05, .03, .012, 0, .66, -.755, { f: .004 });
  // Lenksäule (Knochen 8), Gabel vorn (Knochen 1)
  b.bone(8); lenker(b, d); b.lackiert().stab([0, .72, d - .385], [0, .4, d - .33], .014, .014, 7);
  b.bone(1); b.beide(() => b.lackiert(1, .34, .1).rohr([[.02, .56, -.76], [.05, .5, -.79], [.05, .36, -.88], [.05, r, -.95]], .013, 8, 7)); b.ring(r + .028, .02, 0, r, -.95, { a0: 30, arc: 160, n: 18, t: 6, bx: 1.5 }); b.mat(DUNKEL, .5).topf(.03, .034, .06, 0, .62, -.865, 12); schein(b, 0, .62, -.9, .03);
  rad(b.bone(2), r, -.95, r, .024, { speichen: 14, n: 26 });
  return b.geo();
}
function baueScooter(lod) {
  const b = new Bau(lod), r = .115; b.bone(0);
  b.mat(DUNKEL, .6, .1).kasten(.17, .05, .7, 0, .135, .04, { f: .015 }); b.mat('#17181a', .95).kasten(.15, .012, .6, 0, .166, .05, { f: .004 }); b.lackiert(1, .4).kasten(.178, .018, .66, 0, .122, .04, { f: .006 });
  b.lackiert(1, .4).stab([0, .14, -.28], [0, .3, -.4], .032, .03, 9); b.beide(() => b.mat(DUNKEL, .5).stab([.05, .13, .36], [.05, r, .46], .013, .011, 6));
  b.lackiert(1, .45).ring(r + .022, .016, 0, r, .46, { a0: 60, arc: 130, n: 14, t: 6, bx: 2 }); b.mat('#ff3a22', .3, 0, 2).kasten(.05, .03, .02, 0, .2, .57, { rx: .5, f: .006 });
  b.bone(7).mat(STAHL, .4, .4).stab([-.06, .12, .12], [-.17, .012, .17], .008, .008, 6);
  rad(b.bone(3), r, .46, r, .026, { felge: DUNKEL, speichen: 8, nabe: .045, n: 20 });
  b.bone(1).lackiert(1, .4).stab([0, .24, -.415], [0, 1.0, -.345], .026, .022, 10); b.mat(DUNKEL, .5).stab([0, 1.0, -.345], [0, 1.1, -.336], .022, .02, 10);
  griffe(b, [[-.24, 1.115, -.315], [-.12, 1.12, -.335], [0, 1.12, -.34], [.12, 1.12, -.335], [.24, 1.115, -.315]], .013);
  b.mat(DUNKEL, .5).kasten(.11, .035, .07, 0, 1.14, -.345, { f: .01 }); b.mat('#9fe8ff', .2, 0, 1).kasten(.07, .004, .04, 0, 1.159, -.345, { f: 0 });
  b.mat(DUNKEL, .5).topf(.026, .03, .05, 0, .94, -.385, 12); schein(b, 0, .94, -.412, .027);
  if (!lod) { b.mat('#ffffff', .6).kasten(.06, .11, .004, 0, .62, -.411, { rx: -.09, f: 0 }); b.mat('#1b1c1e', .6); for (const [x, y] of [[-.015, .64], [.015, .64], [-.015, .61], [.004, .605], [.017, .618], [0, .628]]) b.kasten(.013, .013, .003, x, y, -.4145 - (y - .62) * -.09, { f: 0 }); b.mat('#e3e6e8', .2, .6).kugel(.02, .09, 1.14, -.34, 1, .8, 1, 8); }
  b.lackiert(1, .45).ring(r + .022, .016, 0, r, -.46, { a0: 40, arc: 110, n: 12, t: 6, bx: 2 }); b.beide(() => b.mat(DUNKEL, .5).stab([.045, .27, -.42], [.045, r, -.46], .013, .011, 6));
  rad(b.bone(2), r, -.46, r, .026, { felge: DUNKEL, speichen: 8, n: 20 });
  return b.geo();
}
/** „Spatzl": Zweitakt-Klassiker mit Beinschild. Eigener Entwurf. */
function baueMoped(lod) {
  const b = new Bau(lod), R = .275, zv = -.62, zh = .6, L = (n = 1, r = .3) => b.lackiert(n, r, .08); b.bone(0);
  // Rahmen-Tunnel und Trittbretter
  L().rohr([[0, .86, -.4], [0, .66, -.34], [0, .43, -.22], [0, .36, -.02], [0, .42, .18]], .062, 20, 10);
  b.beide(() => { L().kasten(.15, .022, .42, .19, .255, .05, { f: .008 }); if (!lod) { b.mat('#232427', .95); for (const x of [.14, .175, .21, .245]) b.kasten(.018, .01, .36, x, .27, .06, { f: .003 }); } });
  // Beinschild: gewölbte Schale, oben schmal, unten breit, läuft in die Trittbretter
  { const n = lod ? 5 : 12, ring = (y, z, w, k, t) => [...Array.from({ length: n + 1 }, (_, i) => { const u = i / n * 2 - 1; return [-u * w, y, z + k * u * u]; }), ...Array.from({ length: n + 1 }, (_, i) => { const u = 1 - i / n * 2; return [-u * w * .96, y + .003, z + k * u * u + t]; })];
    const R1 = [[.95, -.42, .07, .03], [.93, -.43, .15, .05], [.86, -.44, .205, .07], [.74, -.435, .245, .09], [.6, -.41, .275, .1], [.46, -.36, .285, .1], [.34, -.275, .28, .08], [.27, -.17, .268, .03], [.262, -.1, .264, 0]]; L().haut(R1.map(([y, z, w, k]) => ring(y, z, w, k, .022)).reverse()); if (!lod) b.mat('#e9ecee', .22, .5).rohr([...R1.slice(1, -1).map(([y, z, w, k]) => [w, y, z + k + .01]).reverse(), [0, .955, -.41], ...R1.slice(1, -1).map(([y, z, w, k]) => [-w, y, z + k + .01])], .009, 50, 5);
    b.mat('#1c1d1f', .7).kasten(.13, .1, .01, 0, .6, -.425, { rx: .12, f: .02 }); if (!lod) { b.mat(ALU, .3, .4); for (let i = 0; i < 4; i++) b.kasten(.115, .008, .012, 0, .57 + i * .022, -.431, { rx: .12, f: .002 }); } }
  // Heckschale: tropfenförmig, umschließt das Hinterrad, zweite Farbe als Seitenteil
  L().haut([oval(.02, .56, .06, .1, 2.4, 16), oval(.06, .555, .11, .15, 2.6, 16), oval(.16, .56, .145, .185, 2.9, 16), oval(.3, .575, .158, .195, 3, 16), oval(.46, .595, .16, .178, 3, 16), oval(.62, .625, .155, .15, 2.9, 16), oval(.78, .65, .135, .115, 2.6, 16), oval(.9, .655, .1, .078, 2.3, 16), oval(.965, .65, .05, .04, 2, 16)]);
  b.beide(() => { b.lackiert(2, .32, .08).haut([oval(.12, .56, .02, .04, 2.2, 10, .137), oval(.2, .555, .026, .095, 2.4, 10, .142), oval(.34, .57, .028, .115, 2.5, 10, .146), oval(.5, .595, .026, .095, 2.4, 10, .146), oval(.66, .63, .02, .055, 2.2, 10, .142), oval(.74, .645, .008, .02, 2, 10, .138)]); if (!lod) { b.mat('#e9ecee', .22, .5).rohr([[.176, .56, .13], [.178, .566, .34], [.176, .605, .58], [.162, .64, .73]], .006, 14, 5); b.mat('#3a3d41', .7); for (let i = 0; i < 4; i++) b.kasten(.006, .012, .09, .171, .53 + i * .024, .34, { rx: -.06, f: .002 }); } });
  L().ring(R + .055, .06, 0, R, zh, { a0: 150, arc: 60, n: 10, t: 8, bx: 1.15 });
  // Sitzbank mit weißer Paspel, Gepäckträger
  b.mat('#3b2a22', .75).haut([oval(-.01, .775, .05, .02, 2.6), oval(.03, .785, .105, .036, 3), oval(.2, .795, .128, .044, 3.2), oval(.42, .81, .132, .046, 3.2), oval(.62, .835, .125, .042, 3.2), oval(.71, .845, .105, .034, 3), oval(.735, .845, .05, .016, 2.4)]); if (!lod) b.mat('#efe9dc', .7).rohr([[0, .775, -.012], [.108, .775, .05], [.133, .785, .25], [.136, .8, .45], [.125, .825, .64], [0, .832, .735], [-.125, .825, .64], [-.136, .8, .45], [-.133, .785, .25], [-.108, .775, .05]], .0065, 40, 5, true);
  b.mat('#dfe3e6', .22, .5); b.beide(() => b.rohr([[.08, .76, .7], [.1, .82, .8], [.1, .825, .98], [.05, .825, 1.02], [0, .825, 1.02]], .009, 14, 6)); if (!lod) for (const z of [.82, .9]) b.stab([-.1, .825, z], [.1, .825, z], .007, .007, 5);
  // Motor, Zylinder mit Rippen, Auspuff rechts, Federbeine, Schwinge
  b.mat('#9a9fa3', .45, .35).kasten(.18, .15, .24, 0, .29, .14, { f: .03 }); if (!lod) { b.mat('#7f8488', .5, .3); for (let i = 0; i < 5; i++) b.welle(.055, .012, 0, .33, -.02, 12), b.kasten(.12, .11, .008, 0, .34, -.01 - i * .018, { f: .003 }); b.welle(.062, .2, 0, .27, .18, 16); b.mat(STAHL, .3, .5).stab([.12, .27, .18], [.13, .21, .02], .008, .008, 5).stab([-.12, .27, .16], [-.13, .3, .3], .009, .009, 5); b.mat(GUMMI, .9).stab([-.13, .3, .3], [-.18, .3, .3], .012, .012, 6); }
  b.mat('#d9dde0', .24, .55).rohr([[.03, .33, -.08], [.12, .24, -.06], [.155, .2, .1], [.165, .205, .3]], .017, 14, 7).stab([.165, .205, .28], [.18, .235, .86], .034, .04, 12); b.mat('#222', .8).stab([.18, .235, .86], [.181, .2365, .885], .014, .014, 8);
  b.beide(() => { b.mat(DUNKEL, .5, .2).stab([.07, .3, .22], [.075, R, zh], .016, .014, 6); b.mat(STAHL, .3, .5).stab([.085, .56, .56], [.085, R + .02, zh], .017, .017, 8); });
  // Rücklicht, Kennzeichen, Blinker hinten sitzen im Lenker (Ochsenaugen)
  b.mat('#ff3020', .25, 0, 2).kasten(.07, .05, .04, 0, .59, .955, { f: .012 }); b.mat('#f2ead0', .6).kasten(.12, .11, .006, 0, .47, .955, { rx: -.25, f: 0 }); if (!lod) { b.mat('#22242a', .6); for (const [x, y] of [[-.03, .49], [0, .49], [.03, .49], [-.025, .45], [.02, .45]]) b.kasten(.017, .024, .004, x, y, .9585 + (.47 - y) * .25, { f: 0 }); }
  b.bone(7).mat(DUNKEL, .5, .3).stab([-.06, .24, .16], [-.1, .012, .24], .011, .011, 6).stab([.06, .24, .16], [.1, .012, .24], .011, .011, 6);
  rad(b.bone(3), R, zh, R, .047, { felge: '#dfe3e6', weiss: true, nabe: .055, speichen: 18, n: 30 });
  // Lenkung: Lampengehäuse, Lenker, Ochsenaugen, Spiegel, Kotflügel
  b.bone(1); L().kugel(.108, 0, 1.0, -.44, 1, .92, 1.15, 16); L().kasten(.4, .045, .075, 0, 1.03, -.4, { f: .018, tx: .92 }); schein(b, 0, .995, -.556, .083); b.mat('#24262a', .5).kasten(.1, .012, .08, 0, 1.092, -.42, { rx: .25, f: .005 }); if (!lod) b.mat('#f3f0e2', .4, 0, 1).welle(.001, .001, 0, 1.1, -.42), b.mat('#f3f0e2', .5).kasten(.05, .004, .04, 0, 1.1, -.418, { rx: .25, f: 0 });
  griffe(b, [[-.35, 1.04, -.3], [-.2, 1.04, -.385], [0, 1.035, -.4], [.2, 1.04, -.385], [.35, 1.04, -.3]], .015); for (const s of [1, -1]) b.mat('#ff9a1f', .3, 0, s > 0 ? 4 : 3).kugel(.026, s * .372, 1.04, -.287, .8, 1, 1, 8);
  b.mat('#dfe3e6', .22, .5); b.beide(() => { b.stab([.17, 1.05, -.385], [.27, 1.24, -.41], .0055, .0055, 5); b.mat(DUNKEL, .4).kugel(.055, .28, 1.25, -.41, 1.15, .85, .28, 10); b.mat('#b9cdd6', .06, .5).kugel(.047, .28, 1.25, -.401, 1.15, .85, .22, 10); });
  L().stab([0, .98, -.42], [0, .62, -.52], .04, .034, 9); b.beide(() => { L().stab([.075, .6, -.53], [.08, R + .03, zv + .02], .024, .02, 8); b.mat(STAHL, .3, .5).welle(.02, .02, .092, R, zv, 8); });
  { const n = lod ? 5 : 16, S = []; for (let i = 0; i <= n; i++) { const t = (18 + i / n * 172) * PI / 180, k = Math.sin(i / n * PI) ** .5, w = .045 + .05 * k, q = R + .035 + .02 * k, c = Math.cos(t), s = Math.sin(t), P = (x, r) => [x, R + s * r, zv - c * r]; S.push([P(-w, q - .06), P(-w * .92, q - .015), P(-w * .5, q + .018), P(0, q + .026), P(w * .5, q + .018), P(w * .92, q - .015), P(w, q - .06), P(w * .8, q - .03), P(0, q + .008), P(-w * .8, q - .03)]); } L().haut(S.reverse()); if (!lod) b.mat('#e9ecee', .2, .5).stab([0, R + .325, zv + .04], [0, R + .305, zv - .1], .008, .004, 6); }
  rad(b.bone(2), R, zv, R, .045, { felge: '#dfe3e6', weiss: true, nabe: .055, speichen: 18, n: 30 });
  return b.geo();
}
function baueMotorrad(lod) {
  const b = new Bau(lod), R = .325, zv = -.73, zh = .71, L = (n = 1, r = .22) => b.lackiert(n, r, .15); b.bone(0);
  // Gitterrahmen, Motorblock, Kühler
  b.beide(() => { b.lackiert(2, .35, .2); const p = [[.1, .88, -.42], [.14, .72, -.2], [.15, .8, .02], [.14, .58, .1], [.13, .42, .2]]; for (let i = 0; i < 4; i++) b.stab(p[i], p[i + 1], .015, .015, 6); b.stab([.09, .72, -.46], p[1], .015, .015, 6).stab(p[1], p[3], .013, .013, 6).stab([.1, .88, -.42], p[2], .015, .015, 6).stab(p[2], [.1, .82, .55], .013, .013, 6).stab(p[3], [.1, .8, .5], .012, .012, 6); });
  b.mat('#54585c', .5, .35).kasten(.3, .2, .34, 0, .37, .06, { f: .045 }).kasten(.27, .26, .17, 0, .56, -.11, { rx: .3, f: .03 }); if (!lod) { b.mat('#6d7276', .45, .4); for (let i = 0; i < 6; i++) b.kasten(.285, .012, .185, 0, .47 + i * .034, -.085 - i * .0105, { rx: .3, f: .004 }); b.welle(.09, .31, 0, .37, .1, 18).welle(.06, .32, 0, .36, -.05, 16); b.mat('#26282b', .8).kasten(.24, .2, .035, 0, .56, -.32, { rx: .22, f: .01 }); }
  // Auspuff: vier Krümmer, Topf rechts
  for (const x of lod ? [0] : [-.09, -.03, .03, .09]) b.mat('#b69a78', .3, .55).rohr([[x, .56, -.2], [x, .48, -.34], [x * .9, .3, -.32], [x * .5 + .02, .19, -.12], [.08, .2, .14]], .019, 16, 7);
  b.mat('#8d9296', .3, .5).stab([.08, .2, .12], [.17, .3, .42], .03, .034, 9).stab([.17, .3, .4], [.21, .42, .8], .052, .06, 14); b.mat('#1b1c1e', .8).stab([.21, .42, .8], [.2115, .4245, .815], .035, .035, 10);
  // Tank, Sitz, Heck
  L().haut([oval(-.4, .9, .05, .04, 2.4, 16), oval(-.36, .91, .115, .085, 2.7, 16), oval(-.26, .925, .165, .115, 2.8, 16), oval(-.12, .925, .17, .12, 2.8, 16), oval(.02, .9, .14, .105, 2.7, 16), oval(.12, .865, .1, .075, 2.5, 16), oval(.16, .85, .06, .04, 2.3, 16)]); if (!lod) { b.lackiert(2, .3).haut([oval(-.375, 1.0, .02, .003, 2.2, 8), oval(-.26, 1.041, .035, .004, 2.2, 8), oval(-.12, 1.046, .035, .004, 2.2, 8), oval(.02, 1.006, .028, .004, 2.2, 8), oval(.1, .955, .015, .003, 2, 8)]); b.mat('#c9ced2', .2, .6).topf(.035, .035, .01, 0, 1.046, -.17, 14, PI / 2); }
  b.mat('#202124', .8).haut([oval(.1, .845, .06, .03, 2.6), oval(.16, .845, .115, .04, 3), oval(.34, .845, .145, .045, 3.2), oval(.48, .87, .13, .045, 3), oval(.52, .9, .115, .045, 3), oval(.7, .935, .1, .035, 3), oval(.76, .94, .06, .015, 2.4)]);
  L().haut([oval(.3, .79, .08, .04, 2.6), oval(.42, .8, .115, .05, 2.8), oval(.62, .855, .105, .05, 2.8), oval(.82, .91, .075, .035, 2.6), oval(.9, .925, .04, .015, 2.2)]); b.mat('#ff2a1c', .25, 0, 2).kasten(.11, .028, .03, 0, .9, .885, { rx: -.2, f: .008 });
  b.beide((s) => { L().haut([oval(-.36, .78, .012, .05, 2.4, 10, .165), oval(-.24, .75, .02, .1, 2.6, 10, .185), oval(-.1, .76, .016, .085, 2.5, 10, .18), oval(.02, .8, .006, .03, 2.2, 10, .165)]); });
  b.mat(DUNKEL, .5).stab([0, .84, .78], [0, .62, .98], .014, .012, 6); b.mat('#f4f3ec', .6).kasten(.19, .15, .006, 0, .57, .99, { rx: -.3, f: 0 }); if (!lod) { b.mat('#22242a', .6); for (const [x, y] of [[-.06, .6], [-.02, .6], [.03, .6], [-.05, .545], [-.015, .545], [.02, .545], [.055, .545]]) b.kasten(.022, .032, .004, x, y, .9935 + (.57 - y) * .3, { f: 0 }); b.mat('#2a52a0', .6).kasten(.004, .14, .007, -.093, .57, .991, { rx: -.3, f: 0 }); }
  for (const s of [1, -1]) { b.mat(DUNKEL, .6).stab([s * .02, .72, .88], [s * .12, .72, .88], .006, .006, 5); b.mat('#ff9a1f', .3, 0, s > 0 ? 4 : 3).kugel(.024, s * .135, .72, .885, 1.3, .9, .9, 8); }
  // Schwinge, Federbein, Rasten, Kette
  b.beide(() => { b.mat(ALU, .35, .45).stab([.1, .4, .2], [.115, R, zh], .032, .026, 8); b.mat(DUNKEL, .6).stab([.13, .37, .26], [.21, .37, .27], .012, .012, 6); }); if (!lod) { b.mat('#c23b2c', .4, .2).stab([0, .44, .34], [0, .74, .26], .035, .035, 10); b.mat(DUNKEL, .6).kasten(.014, .03, .52, -.125, .38, .45, { rx: .03, f: .004 }); }
  b.mat(DUNKEL, .6).ring(R + .03, .022, 0, R, zh, { a0: 70, arc: 70, n: 12, t: 6, bx: 3 });
  b.bone(7).mat(DUNKEL, .5, .3).stab([-.12, .3, .08], [-.27, .012, .13], .014, .014, 6);
  rad(b.bone(3), R, zh, R, .07, { felge: '#2c2f33', guss: 5, bx: 1.25, scheiben: [1], n: 34 });
  // Gabel, Lampe, Lenker, Spiegel, Blinker vorn
  b.bone(1); b.beide(() => { b.mat('#c79a4a', .3, .5).stab([.105, .98, -.42], [.105, .52, -.62], .024, .024, 10); b.mat('#3a3d41', .4, .3).stab([.105, .56, -.6], [.105, R, zv], .031, .029, 10); b.mat('#9aa0a4', .35, .5).kasten(.03, .1, .06, .085, R + .12, zv + .09, { f: .01 }); });
  b.mat(DUNKEL, .5, .3).kasten(.26, .035, .09, 0, .95, -.43, { rx: -.4, f: .01 }).kasten(.26, .035, .09, 0, .76, -.51, { rx: -.4, f: .01 }); b.mat('#26282b', .4).topf(.085, .1, .1, 0, .86, -.6, 18); schein(b, 0, .86, -.658, .088);
  griffe(b, [[-.38, 1.05, -.3], [-.26, 1.07, -.37], [-.12, 1.05, -.42], [0, 1.03, -.43], [.12, 1.05, -.42], [.26, 1.07, -.37], [.38, 1.05, -.3]], .015); b.mat('#26282b', .5).kasten(.15, .06, .05, 0, 1.03, -.5, { rx: -.7, f: .015 }); b.mat('#bfe6ff', .2, 0, 1).kasten(.11, .035, .004, 0, 1.045, -.478, { rx: -.7, f: 0 });
  b.beide(() => { b.mat(DUNKEL, .5).stab([.22, 1.07, -.39], [.31, 1.24, -.42], .006, .006, 5).kasten(.14, .075, .02, .34, 1.265, -.42, { f: .009 }); b.mat('#b9cdd6', .06, .5).kasten(.12, .058, .004, .34, 1.265, -.408, { f: 0 }); });
  for (const s of [1, -1]) { b.mat(DUNKEL, .6).stab([s * .1, .79, -.52], [s * .2, .79, -.53], .006, .006, 5); b.mat('#ff9a1f', .3, 0, s > 0 ? 4 : 3).kugel(.024, s * .215, .79, -.535, 1.3, .9, .9, 8); }
  L().ring(R + .035, .022, 0, R, zv, { a0: 45, arc: 120, n: 16, t: 7, bx: 2.8 });
  rad(b.bone(2), R, zv, R, .058, { felge: '#2c2f33', guss: 5, bx: 1.05, n: 34 });
  return b.geo();
}

// ---------------------------------------------------------------- Werte
// a0 Anzug m/s², pm Leistung je kg, cd Luft, cr Rollen, vmax Regler; R kleinster Kreis, neig größte Schräglage (°), bv Bremse, wob Wackeln; umf Sturzschwelle (m/s), fall weichste Landung zu hart (m/s)
const FAHR = '#2f6b5e,#b5402f,#2d4f7c,#d8a33a,#3a3d42,#7b8f5a,#c97a8b,#e4ddcc'.split(','), SPATZ = [['#8fbda0', '#efe7d2'], ['#c2513b', '#efe7d2'], ['#5f8ea8', '#ece6d6'], ['#d9c08a', '#6d4a33'], ['#8d9296', '#d8d5cc'], ['#3f6b4a', '#e7dfc6']];
export const TYPEN = {
  fahrrad: { name: { de: 'Fahrrad' }, kind: 'bike', dims: { l: 1.8, w: .6, h: 1.1 }, mass: 95, com: [.5, 0], wb: 1.08, a0: 2.7, a1: 3.7, pm: 5.6, pm1: 13.5, cd: .0075, cr: .02, R: 1.7, neig: 36, bv: 5.6, mu: 1.02, wob: 1, tau: .1, lw: 13, umf: 5.6, fall: 10.5, rR: .35, rF: .35, muskel: true, gang: 5.4, huepf: 3.2, fed: .3, ff: 4.4, stand: .17, farben: FAHR, sitz: .98, sz: .34, griff: [.275, 1.058, -.164], kurbel: [.29, .1, .17], lenk: [[0, .75, -.378], .285], fuss: [-.03, .27, .2], bau: baueFahrrad, lampe: [.83, -.48, .765, .87], price: 240, pose: 'bike' },
  lastenrad: { name: { de: 'Lastenrad' }, kind: 'bike', dims: { l: 2.5, w: .66, h: 1.1 }, mass: 135, com: [.45, 0], wb: 1.9, a0: 2.1, a1: 2.6, pm: 4.6, pm1: 7.8, cd: .0085, cr: .04, R: 2.7, neig: 25, bv: 5, mu: 1, wob: 1.25, tau: .16, lw: 9, umf: 6.2, fall: 8.5, rR: .35, rF: .26, muskel: true, gang: 4.6, fed: .3, ff: 4, stand: .03, farben: ['#e0662f', '#2f7d7a', '#3a5f96', '#c9b037'], sitz: .98, sz: .75, griff: [.275, 1.058, .246], kurbel: [.29, .51, .17], lenk: [[0, .59, -.763], .29], saeule: [[0, .75, .032], .285], fuss: [-.03, .27, .61], last: [0, .32, -.34, .5, .62], bau: baueLastenrad, lampe: [.62, -.9, .765, 1.28], price: 890, pose: 'bike' },
  moped: { name: { de: 'Moped „Spatzl“' }, kind: 'moto', dims: { l: 1.85, w: .75, h: 1.25 }, mass: 150, com: [.45, 0], wb: 1.22, a0: 3.1, a1: 3.1, pm: 21, cd: .0029, cr: .05, R: 2.2, neig: 42, bv: 6.4, mu: 1.08, wob: .45, tau: .11, lw: 11, umf: 7, fall: 11, rR: .275, rF: .275, gaenge: [5, 9.5, 14, 19.5], fed: .8, ff: 2.3, stand: .1, farben: SPATZ, sitz: .84, sz: .24, griff: [.303, 1.04, -.326], raste: [.17, .27, -.04], lenk: [[0, .8, -.47], .27], fuss: [0, .24, .16], motor: 'moped', bau: baueMoped, lampe: [.995, -.56, .59, .97], price: 1450, pose: 'moped' },
  motorrad: { name: { de: 'Motorrad „Kolk 750“' }, kind: 'moto', dims: { l: 2.15, w: .8, h: 1.3 }, mass: 280, com: [.5, 0], wb: 1.44, a0: 7.8, a1: 7.8, pm: 150, cd: .00115, cr: .05, R: 3, neig: 48, bv: 9.6, mu: 1.25, wob: .22, tau: .12, lw: 10, umf: 8, fall: 14, rR: .325, rF: .325, gaenge: [12, 19, 27, 35, 43, 54], fed: 1, ff: 2.6, stand: .2, farben: [['#b52a25', '#1e2023'], ['#24517f', '#c7ccd1'], ['#23262a', '#c2873a'], ['#e3ded2', '#b52a25'], ['#3d5a45', '#c9b27a']], sitz: .9, sz: .33, griff: [.343, 1.056, -.322], raste: [.17, .37, .26], lenk: [[0, .8, -.5], .41], fuss: [-.12, .3, .08], motor: 'moto', bau: baueMotorrad, glas: true, lampe: [.86, -.66, .9, .9], price: 6900, pose: 'moped' },
  escooter: { name: { de: 'E-Scooter' }, kind: 'bike', dims: { l: 1.15, w: .5, h: 1.15 }, mass: 92, com: [.45, 0], wb: .92, a0: 1.5, a1: 1.5, pm: 6.4, cd: .006, cr: .03, vmax: 5.6, R: 1.5, neig: 20, bv: 3.4, mu: .95, wob: .8, tau: .1, lw: 13, umf: 4.4, fall: 7, rR: .115, rF: .115, huepf: 1.7, fed: .3, ff: 5, stand: .14, farben: ['#c6e03a', '#ff5ca8', '#36c5d8'], sz: .03, deck: .172, griff: [.203, 1.117, -.321], lenk: [[0, .24, -.415], .092], fuss: [-.06, .12, .12], motor: 'electric', bau: baueScooter, lampe: [.94, -.41, .2, .58], price: 380, pose: 'scooter' },
};
const FARBE = { asphalt: '#b9b9b5', bridge: '#b9b9b5', cobble: '#b0aaa0', paving: '#b8b2a6', gravel: '#b5a88e', field: '#8f7656', sand: '#d8c698', ballast: '#a39a8c', grass: '#8f9a68', forest: '#7e6f52', garden: '#8f9a68', meadow: '#8f9a68', park: '#9a9672', pitch: '#8f9a68', water: '#cfe2e6' };
const LACHER = [{ de: 'Nichts passiert! Nur der Stolz.' }, { de: 'Ha! Das war Absicht.' }, { de: 'Hat das jemand gesehen? Nein? Gut.' }, { de: 'Luther hätte jetzt was Deftiges gesagt.' }, { de: 'Der Bordstein hatte Vorfahrt.' }, { de: 'Autsch. Noch mal!' }, { de: 'Zehn von zehn für die Landung.' }, { de: 'Alles noch dran. Glaub ich.' }], NASS = [{ de: 'Fahrräder schwimmen nicht. Notiert.' }, { de: 'Die Elbe war schon vorher da.' }];

// ---------------------------------------------------------------- Dienst: Fernstufen schlafender Räder, Abstellplätze, Verzögertes, abgeworfene Mitspieler
const NEBEN_WEG = rand(0, .1); // abgestellte Räder stehen neben Rad- und Fußwegen, nicht darauf
/** ein kleines System für alles, was kein einzelnes Fahrzeug ist; hängt sich selbst in ctx.systems ein */
export class Dienst {
  static von(ctx) { return ctx._reitdienst ??= new Dienst(ctx); }
  constructor(ctx) { this.id = 'zweirad-dienst'; this.ctx = ctx; this.alle = new Set(); this.warten = []; this.plaetze = []; this.reihen = []; this.flieger = []; this.tick = 0; ctx.systems?.push?.(this); import('./car-models.js').then((m) => { this.env = m.ENV; }).catch(() => {}); }
  spaeter(sek, fn) { this.warten.push({ t: sek, fn }); }
  update(dt) {
    const f = this.tick++, k = this.ctx.camera.position; for (const v of this.alle) if ((f + v.nr) % 9 === 0 || v.driver === 'player') { v.camD = Math.hypot(k.x - v.pos.x, k.y - v.pos.y, k.z - v.pos.z); v.stufen?.(); }
    for (let i = this.warten.length - 1; i >= 0; i--) if ((this.warten[i].t -= dt) <= 0) { const { fn } = this.warten[i]; this.warten.splice(i, 1); try { fn(); } catch (e) { console.error('[zweirad]', e); } }
    for (let i = this.flieger.length - 1; i >= 0; i--) if (this.flieg(this.flieger[i], dt)) this.flieger.splice(i, 1);
    if (!this.fx && this.ctx.vehicles.fx?.flush) { const fx = this.fx = this.ctx.vehicles.fx, alt = fx.flush; fx.flush = (...a) => { this.lampen(fx); alt.apply(fx, a); }; } // Schein und Lichtfleck gehören in dieselben Zeichenaufrufe wie die der Autos
    if (this.sucht) { const t = performance.now(); while (this.sucht && performance.now() - t < 1.2) if (this.sucht.next().done) this.sucht = null; }
    if (f % 10 === 0) this.streuen(); if (f % 30 === 0) { if (this.env) for (const k in UMG) k === 'uEnv' ? (UMG[k].value = this.env[k].value) : UMG[k].value.copy(this.env[k].value); }
  }
  lampen(fx) {
    const { sky, player, vehicles } = this.ctx, n = sky?.night ?? 0, pv = player?.vehicle; if (n < .15) return; for (const v of this.alle) { if (!v.driver || !v.lampe || v.camD > 220) continue; const [y, z, y2, z2] = v.lampe, an = v.licht?.x > .3; if (!an) continue; v.local(0, y, z, A); B.copy(this.ctx.camera.position).sub(A).normalize(); const f = -(B.x * v.B.x + B.y * v.B.y + B.z * v.B.z); if (f > .05) fx.glow(A.x, A.y, A.z, .7 + f * .6, n * f * .8, n * f * .74, n * f * .6); v.local(0, y2, z2, A); if (f < .2) fx.glow(A.x, A.y, A.z, .5, n * .35, n * .05, n * .03); if (v !== pv) fx.beam(v, .2 * n);
      else if (vehicles.spot) { const S = vehicles.spot; v.local(0, y, z - .05, S.position); v.local(0, y - 2.2, z - 15, S.target.position); S.target.updateMatrixWorld(); S.intensity = (v.def.kind === 'moto' ? 46 : 20) * n; } }
  }
  /** Abstellplatz: {type, x, z, heading, opt?, init?(v), such?: m}. Steht erst da, wenn man in der Nähe ist, und verschwindet, wenn man weit weg ist und es nicht bewegt hat. such: freie Stelle im Umkreis suchen, sobald die Häuser geladen sind. */
  platz(p) { this.plaetze.push(p); return p; }
  /** Reihe von Rädern: {x, z, typen: [...], r?} sucht sich neben der Straße eine freie Reihe und stellt sie quer zur Fahrtrichtung ab */
  reihe(g) { this.reihen.push(g); return g; }
  /** steht hier nichts im Weg? R = Freiraum, strasse = auch auf der Fahrbahn erlaubt */
  _frei(x, z, R, strasse) {
    const w = this.ctx.world, y = w.height(x, z); if (w.waterLevel(x, z) != null || w.buildingAt?.(x, z) || w.collideCircle(x, z, R, y, 1.6).hit || abs4(w, x, z) > .5) return false; if (!strasse) { const e = w.roads?.nearest?.(x, z, 12, (q) => q.c <= 6 && !q.br && !q.tu); if (e && e.dist < e.edge.w / 2 + .5) return false; const g = this.gleise; if (g?.has(Math.floor(x / 4) * 65536 + Math.floor(z / 4))) return false; } if (ragt(w, x, z, 0, 1.5, 1.5, NEBEN_WEG) || tuerNah(x, z, 1.4) || stammNah(this.ctx.vegetation, x, z, 0, 1.2, 1.2) || this.ctx.furniture?.steht?.(x, z, 0, 1.4, 1.4)) return false; return !this.ctx.vehicles.list.some((v) => Math.abs(v.pos.x - x) < 6 && Math.abs(v.pos.z - z) < 6 && Math.hypot(v.pos.x - x, v.pos.z - z) < R + Math.min(1.6, (v.dims?.l ?? 2) / 2));
  }
  /** freie Stelle im Umkreis p.such, eine Probe je Schritt */
  *_platz(p) { for (let i = 0; i < 90; i++) { const a = i * 2.4, d = p.such * Math.sqrt(i / 90), X = p.x + Math.sin(a) * d, Z = p.z + Math.cos(a) * d; if (this._frei(X, Z, 1.2)) { p.x = X; p.z = Z; p.fest = true; return; } yield; } p.pause = this.ctx.time.now + 30; }
  /** wie _platz in Häppchen (Generator), damit nichts ruckelt */
  *_reihe(g) {
    const w = this.ctx.world, e = w.roads?.nearest?.(g.x, g.z, 60, (q) => q.c <= 9), h0 = e?.heading ?? 0, teil = .78; g.fertig = true;
    for (const [r, n] of [[g.r ?? 22, g.typen.length], [(g.r ?? 22) * 2, Math.min(3, g.typen.length)]]) for (let i = 0; i < 90; i++) { const a = i * 2.4, d = r * Math.sqrt(i / 90), X = g.x + Math.sin(a) * d, Z = g.z + Math.cos(a) * d; yield; if (!this._frei(X, Z, 1.05)) continue; for (const q of [0, PI / 2]) { const h = h0 + q, dx = -Math.sin(h), dz = -Math.cos(h); let ok = true; for (let k = 0; k < n && ok; k++) ok = this._frei(X + dx * (k - (n - 1) / 2) * teil, Z + dz * (k - (n - 1) / 2) * teil, 1.05); if (!ok) continue; const quer = h + PI / 2 + (g.dreh ?? 0); g.typen.slice(0, n).forEach((t, k) => this.platz({ type: t, x: X + dx * (k - (n - 1) / 2) * teil, z: Z + dz * (k - (n - 1) / 2) * teil, heading: quer + (k * 37 % 10 - 5) * .022, opt: g.opt })); return; } }
  }
  streuen() {
    const { player, vehicles } = this.ctx, c = player?.pos; if (!c || !vehicles?.spawn || this.ctx.minigames?.active) return; let neu = 0; /* höchstens ein Fahrzeug je Aufruf, sonst ruckelt es */ for (const g of this.reihen) if (!g.fertig && Math.hypot(g.x - c.x, g.z - c.z) < 170) { this.sucht ??= this._reihe(g); break; }
    for (const p of this.plaetze) {
      const d = Math.hypot(p.x - c.x, p.z - c.z), v = p.v;
      if (v) { if (v.removed || !vehicles.list.includes(v)) { p.v = null; p.pause = this.ctx.time.now + 40; continue; } const weg = Math.hypot(v.pos.x - p.x, v.pos.z - p.z) > 3 || v.driver; const dv = weg ? Math.hypot(v.pos.x - c.x, v.pos.z - c.z) : d; if (dv > 330 && !v.driver && v !== player.vehicle) { vehicles.remove(v); p.v = null; } }
      else if (d < (p.such ? 170 : 260) && neu < 1 && !(p.pause > this.ctx.time.now)) { neu++; if (p.such && !p.fest) { this.sucht ??= this._platz(p); continue; } p.v = vehicles.spawn(p.type, p.x, p.z, p.heading ?? 0, { ...p.opt, y: p.y }); if (p.v) { p.v.platz = p; p.init?.(p.v); } else p.pause = this.ctx.time.now + 20; }
    }
  }
  /** abgeworfener Mitspieler: fliegt, rollt, lacht, steigt wieder auf */
  wirf(v, person, vx, vy, vz) { const o = person.object3d; person.play('fall'); this.flieger.push({ v, p: person, o, vx, vy, vz, w: zuf(4, 8), a: 0, t: 0, h: Math.atan2(-vx, -vz), x: o.position.x, y: o.position.y + .3, z: o.position.z, z0: 0 }); }
  flieg(f, dt) {
    f.t += dt; const w = this.ctx.world, g = w.ground(f.x, f.z, f.y + .3).y; person: { if (f.z0 === 0) { f.vy -= G * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.a += f.w * dt; if (f.y < g + .1) { f.y = g; if (Math.abs(f.vy) > 2) this.ctx.audio.play('thud', { pos: f.o.position, vol: .5 }); f.vy = Math.abs(f.vy) > 3 ? -f.vy * .25 : 0; f.vx *= .6; f.vz *= .6; f.w *= .5; if (Math.hypot(f.vx, f.vz) < .8) { f.z0 = 1; f.t = 0; } } const c = w.collideCircle(f.x, f.z, .3, f.y, 1); f.x = c.x; f.z = c.z; }
      else { f.a += (0 - dreh(f.a)) * Math.min(1, dt * 5); if (f.z0 === 1 && f.t > .7) { f.z0 = 2; f.p.play('laugh'); f.p.say?.(aus(LACHER), 2.5); this.ctx.audio.play('laugh', { pos: f.o.position, vol: .5 }); } } }
    EU.set(f.a, f.h, 0); f.o.quaternion.setFromEuler(EU); A.set(0, .9, 0).applyQuaternion(f.o.quaternion); const lieg = Math.abs(Math.sin(f.a)); f.o.position.set(f.x - A.x, f.y + misch(.9, .25, lieg) - A.y, f.z - A.z); f.p.update?.(dt);
    if (f.z0 === 2 && f.t > 3.2) { const v = f.v; if (!v.removed && !v.driver && Math.hypot(v.pos.x - f.x, v.pos.z - f.z) < 25) { v.setFahrer(f.p, true); v.driver = 'npc'; v.bus?.emit?.('x'); this.ctx.bus.emit('vehicle:remount', { v }); } else { f.p.dispose?.(); f.o.removeFromParent(); } return true; } return false;
  }
}

// ---------------------------------------------------------------- Grundklasse für alles, worauf man sitzt
let nr = 0; const BEGINN = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
/** Reittier oder Gefährt mit eigenem, einfachem Zustand s (alle Zahlen darin werden für Zwischenbilder geglättet) auf der Fahrzeugbasis aus physics.js.
 *  Unterklasse: neuer Zustand in anfang(), teil(h, v, u, fx, fz) je Teilschritt, bild(r, dt) je Bild mit den geglätteten Werten r. */
export class Gefaehrt extends Vehicle {
  constructor(ctx, type, def, o = {}) {
    super(ctx, type, def, o); this.nr = ++nr; this.dienst = Dienst.von(ctx); this.dienst.alle.add(this); this.pose = def.pose; this.wb = def.wb ?? this.dims.l * .6; this.P = { steer: .62 }; this.vm = def.vmax ?? 14; this.steerAngle = 0; this.camD = 0; this.stufe = -1; this.last = V(0, 0, 0); this.tt = Math.random() * 100; this.rider = null; this.eigen = false; this.alt = null; this.auto = false; this.motor = true; this.haft = 1; this.lose = 0; this.rau = 0;
    this.s = { x: 0, z: 0, y: 0, h: 0, neig: 0, nick: 0 }; this.o = { ...this.s }; this.r = { ...this.s }; this.rueck = def.wb ? def.wb / 2 : 0;
  }
  // --- Anbindung an die Fahrzeugbasis ---
  settle() { const o = this.pos0(), s = this.s; s.x = o.x; s.z = o.z; s.h = this.heading0(); s.y = this.groundY(o.x, o.z, o.y, .8); this.anfang?.(); Object.assign(this.o, s); this._schreib(); this.p0.copy(this.p); this.q0.copy(this.q); this._publish(1); }
  _sync() { const u = this._pub, dh = dreh(this.heading - u.h), dx = this.pos.x - u.x, dy = this.pos.y - u.y, dz = this.pos.z - u.z, d = Math.abs(dx) + Math.abs(dy) + Math.abs(dz); if (d < 1e-3 && Math.abs(dh) < 1e-4) return; this.wake(); for (const q of [this.s, this.o]) { q.h += dh; q.x += dx; q.z += dz; q.y += dy; } if (d > .6) { this._broad(); this.s.y = this.groundY(this.s.x, this.s.z, this.s.y, .8); this.versetzt?.(); Object.assign(this.o, this.s); } this._schreib(); this.p0.copy(this.p); this.q0.copy(this.q); }
  /** Zustand -> Schwerpunkt und Lage. s.y = Bodenpunkt hinten (Zweirad) bzw. Mitte; nick hebt die Nase */
  _schreib() { const s = this.s, b = this.rueck, f = -Math.sin(s.h), g = -Math.cos(s.h), n = this.nickBild?.() ?? s.nick, c = Math.cos(n) * b - b, y = s.y + this.hub(); this._set(s.x + f * c, y + Math.sin(n) * b, s.z + g * c, s.h, n, s.neig); this.last.copy(this.p); }
  hub() { return 0; }
  heading0() { return Math.atan2(this.B.x, this.B.z); }
  step(h) {
    const s = this.s, vel = this.vel; if (this.neu) { this.neu = false; const v0 = V(vel.x, vel.y, vel.z); this.settle(); vel.copy(v0); }
    s.x += this.p.x - this.last.x; s.z += this.p.z - this.last.z; s.y += this.p.y - this.last.y; Object.assign(this.o, s); const P0 = BEGINN.p.copy(this.p), Q0 = BEGINN.q.copy(this.q); this.tt += h;
    this.teil(h); if (!Number.isFinite(s.x + s.y + s.z + s.h + vel.x + vel.y + vel.z + this.w.y)) { vel.set(0, 0, 0); this.w.set(0, 0, 0); const g = this.good ?? this._pub; Object.assign(s, { x: g.x || 0, z: g.z || 0, h: g.h || 0, neig: 0, nick: 0 }); s.y = this.world.height(s.x, s.z); this.anfang?.(); }
    this.w.x = this.w.z = 0; this._axes(); this._schreib(); if (this.near.length && !this.geist) { this._axes(); this._walls(h); }
    if (P0.distanceToSquared(this.p) < 1) { this.p0.copy(P0); this.q0.copy(Q0); } // _schreib setzt auch die Anfangslage; fürs Zwischenbild gilt die Lage vom Beginn des Teilschritts, sonst ruckelt die Fahrt bei jeder Bildrate. Weiter als 1 m = versetzt: ohne Zwischenbild
  }
  begin(dt) {
    super.begin(dt); if (this.driver !== this.alt) { const a = this.alt; this.alt = this.driver; this.wechsel(this.driver, a); }
    if (this.driver === 'player' && this._ein !== this.ctx.time.frame && !this.auto) this.input(this.ctx.input, dt); else if (!this.driver && !this.path) { const c = this.controls; c.throttle = c.steer = c.brake = c.handbrake = c.pitch = c.boost = 0; c.horn = false; }
    if ((this._bt = (this._bt ?? 0) - dt) <= 0) { this._bt = this.driver === 'player' ? .1 : .3; const auf = this.s.y - this.world.height(this.s.x, this.s.z) > 1.2; this.surface = auf ? 'asphalt' : this.world.surface(this.s.x, this.s.z); this.haft = (GRIP[this.surface] ?? .7) * (this.surface === 'asphalt' ? 1 : 1.06) * wetGrip(this.ctx.sky?.weather); this.roll_ = ROLL[this.surface] ?? .5; this.rau = BUMP[this.surface] ?? 0; this.lose = LOOSE[this.surface] ?? 0; }
  }
  end(dt, a) { const { s, o, r } = this; for (const k in s) r[k] = o[k] === undefined ? s[k] : o[k] + (s[k] - o[k]) * a; super.end(dt, a); }
  visual(dt) { if (this.kinematic) { const s = this.s; s.h = this.heading; s.x = this.pos.x; s.y = this.pos.y; s.z = this.pos.z; s.neig = this.roll; s.nick = this.pitch; Object.assign(this.r, s); this.neu = true; } this.bild(this.r, dt); this.fahrerBild(dt); if (this.wurf) { const w = this.wurf; this.wurf = null; this.abwurf(w); } }
  /** geführt (Verkehr): legt sich trotzdem in die Kurve */
  kin(dt) { if (dt > 0) { const w = dreh(this.heading - (this._kh ?? this.heading)) / dt; this._kh = this.heading; const L = klemm(Math.atan(this.speed * w / G), -.6, .6); this._kl = misch(this._kl ?? 0, Number.isFinite(L) ? L : 0, Math.min(1, dt * 6)); this.roll = this._kl; } if (this.driver !== this.alt) { const a = this.alt; this.alt = this.driver; this.wechsel(this.driver, a); } super.kin(dt); }
  driveTo(p, o) { return WheelVehicle.prototype.driveTo.call(this, p, o); }
  follow(dt, a, b) { this.steerAngle = this.controls.steer * this.P.steer; return WheelVehicle.prototype.follow.call(this, dt, a, b); }
  /** Tasten: Gas/Bremse, Lenken, Leertaste, Shift, Q = Vorderrad hoch, H = Klingel/Hupe */
  input(i, dt, frei = !this.ctx.player?.locked && !this.ctx.ui.isOpen?.()) {
    const c = this.controls; this._ein = this.ctx.time.frame; if (this.auto) return; if (!frei) { c.throttle = c.steer = c.handbrake = c.pitch = c.boost = 0; c.brake = .7; c.horn = false; return; }
    c.throttle = klemm(i.axis('throttle') || i.axis('y'), -1, 1); c.steer = i.axis('x'); c.brake = 0; c.handbrake = i.down('handbrake') ? 1 : 0; c.boost = i.down('sprint') ? 1 : 0; c.pitch = i.down('yawL') ? 1 : 0; c.yaw = (i.down('yawR') ? 1 : 0) - (i.down('yawL') ? 1 : 0); c.horn = i.down('horn');
  }
  stufen() {}
  _stuck(dt) { if (this.wheelsOnGround && this.water < .1 && Math.abs(this.s.nick) < .5 && !this.liegt && (this.goodT -= dt) <= 0) { this.goodT = .8; if (this.vel.lengthSq() > 2 || !this.good) { this.good2 = this.good; this.good = { x: this.s.x, y: this.s.y, z: this.s.z, h: this.s.h }; } } }
  ton(n, o = {}) { return this.camD > 90 ? null : this.ctx.audio.play(n, { pos: this.pos, ...o }); }
  // --- Fahrer ---
  wechsel(neu, alt) { if (neu === 'npc' && !this.rider) this.setFahrer(this.ctx.people.make({ seed: this.nr * 7 + 3, outfit: this.def.outfit ?? 'alltag' }), true); else if (alt === 'npc' && neu !== 'npc') this.setFahrer(null); this.gesetzt = null; }
  /** eigene Figur auf einem Mitspielerfahrzeug; eigen = verschwindet mit dem Fahrzeug. null = absteigen lassen (nicht entsorgen, wenn sie dir gehört) */
  setFahrer(p, eigen = false) { const a = this.rider; if (a && a !== p) { if (this.eigen) a.dispose?.(); if (this.eigen || !p) a.object3d.removeFromParent(); } this.rider = p; this.eigen = eigen; this.gesetzt = null; if (p && !p.object3d.parent) this.ctx.scene.add(p.object3d); return p; }
  setRider(p) { return this.setFahrer(p); }
  figur() { return this.driver === 'player' ? this.ctx.player?.person ?? null : this.driver ? this.rider : null; }
  /** Haltung und (bei Mitspielern) Lage der Figur; den Spieler setzt player.js selbst auf v.seat */
  fahrerBild(dt) {
    const p = this.figur(); if (!p) return; const h = this.haltung?.(this.r); if (h && this.gesetzt !== p) { p.play(h.anim, h.o); this.gesetzt = p; if (this.driver === 'player' && this.ctx.player.animName != null) this.ctx.player.animName = h.anim; } if (h?.ctl) Object.assign(p.ctl ??= {}, h.ctl);
    if (this.driver === 'player') return; const o = p.object3d, m = this.object3d; o.visible = this.camD < 260; if (!o.visible) return; o.position.copy(this.seat).applyQuaternion(m.quaternion).add(m.position); o.quaternion.copy(m.quaternion); p.update?.(dt);
  }
  /** Fahrer fliegt: w = {vx, vy, vz, t} */
  abwurf(w) {
    const { ctx, dienst } = this; if (this.driver === 'player') { const pl = ctx.player; pl.exit?.(true); if (pl.vehicle === this) return; pl.launch?.(w.vx, w.vy, w.vz); pl.ragdoll?.(w.t); ctx.cam?.shake?.(klemm(w.k * .06, .2, .8)); dienst.spaeter(w.t + .35, () => { if (ctx.player.vehicle || ctx.player.mode !== 'foot') return; ctx.audio.play('laugh', { pos: ctx.player.pos, vol: .6 }); ctx.player.person?.play?.('laugh', { once: true }); ctx.player.person?.say?.(aus(w.nass ? NASS : this.lacher ?? LACHER), 2.6); }); }
    else if (this.driver) { const p = this.rider; this.rider = null; this.eigen = false; this.driver = null; this.alt = null; if (p) dienst.wirf(this, p, w.vx, w.vy, w.vz); }
  }
  dispose() { if (this.removed) return; this.setFahrer(null); this.dienst.alle.delete(this); this.motorTon?.stop?.(); this.motorTon = null; this.haut?.skeleton?.dispose(); /* sonst bleibt mit jedem Rad eine kleine Knochentextur auf der Grafikkarte liegen */ super.dispose(); } // der Lack bleibt der Speicherbereinigung überlassen: dispose() gäbe mit dem letzten Rad auch das Grafikprogramm frei, das nächste ruckelte dann
}

// ---------------------------------------------------------------- Zweirad
const GEO = new Map(), geo = (t, lod, o = {}) => { const k = t + lod + JSON.stringify(o); if (!GEO.has(k)) GEO.set(k, TYPEN[t].bau(lod, o)); return GEO.get(k); };
let GLAS;
/** gewölbte Windschutzscheibe des Motorrads (Modellraum) */
function scheibe() { if (GLAS) return GLAS; const n = 8, m = 4, v = [], ix = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i / n - .5) * 1.9, t = j / m, w = misch(.17, .115, t ** 1.6); v.push(Math.sin(a) * w, .95 + t * .33, -.6 - Math.cos(a) * .09 + t * .17 + .09); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } GLAS = new THREE.BufferGeometry(); GLAS.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); GLAS.setIndex(ix); GLAS.computeVertexNormals(); return GLAS; }

// --- Fahrerhaltung: eine Bewegung für alle Zweiräder. Die Hände liegen wirklich am Griff, der Oberkörper beugt sich so weit wie nötig ---
const hX = new THREE.Vector3(), hY = new THREE.Vector3(), hZ = new THREE.Vector3(), hA = new THREE.Vector3(), hQ = new THREE.Quaternion(), hU = new THREE.Quaternion(), hM = new THREE.Matrix4();
/** Hand s um den Griff mit der Mitte (x, y, z) legen; len = Lenkeinschlag um die um ra geneigte Achse, gas dreht das Handgelenk */
function fassen(R, s, x, y, z, len, ra, gas) {
  hY.set(0, .48 - gas * .4, .88).normalize(); hZ.set(s, 0, 0); hX.crossVectors(hY, hZ); hQ.setFromAxisAngle(hA.set(0, Math.cos(ra), Math.sin(ra)), len); for (const a of [hX, hY, hZ]) a.applyQuaternion(hQ);
  hA.copy(hX).multiplyScalar(-s * .024).addScaledVector(hY, -.066).addScaledVector(hZ, -.004); R.arm(s, s * (x - hA.x), y - hA.y, z - hA.z, .9, -.7, .4, .7, -1); // Handgelenk = Griffmitte minus Handteller
  const u = s > 0 ? KN.laR : KN.laL, h = (s > 0 ? KN.haR : KN.haL) * 4, q = R.P.q; R._fk(u); hU.fromArray(R.mq, u * 4).invert().multiply(hQ.setFromRotationMatrix(hM.makeBasis(hX, hY, hZ))); q[h] = hU.x; q[h + 1] = hU.y; q[h + 2] = hU.z; q[h + 3] = hU.w; R.hand(s, .85);
}
/** kleinste Vorbeuge, bei der beide Hände den Lenker erreichen */
function beuge(R, o) { let le = .08; for (; le < .95; le += .03) { R.hips(0, (o.seat ?? .92) + (o.seat ? o.crank ? .06 : .095 : -.05) - .92, 0, -le); R.rot(KN.spine, -le * .4); R.rot(KN.chest, -le * .15); R._chain(); R._fk(KN.uaR); const i = KN.uaR * 3, m = R.mp; if (Math.hypot(m[i] - o.barX, m[i + 1] - o.barY - .04, m[i + 2] - o.barZ - .06) < .445) break; } return le; }
ANIM.zweirad ??= { loop: 6, seat: .9, f(R, t, c) {
  const o = c.o, k = c.ctl, { sin, cos, max } = Math, len = k.len ?? 0, ng = k.neig ?? 0, d = k.duck ?? 0, w = k.wiege ?? 0, fu = k.fuss ?? 0, heb = k.heb ?? 0, a = k.phase ?? 0, rad = o.crank != null, le = (o.le ??= beuge(R, o)) + d * .3 - (k.nick ?? 0) * .6 + fu * (rad ? -.1 : -.03), at = sin(t * 1.7) * .006, auf = fu * (rad ? 1 : .25);
  if (o.deck != null) R.hips(-ng * .06 - (k.schub ?? 0) * .02, -.05 + heb * .8 - (k.schub ?? 0) * .05, .02, -le, -.3, -ng * .1); else R.hips(-ng * .05 - fu * .05 + w * sin(a) * .035, o.seat + (rad ? .06 : .095) - .92 + (rad ? Math.min(heb, .02) : heb) * .9 - w * (.012 - .05 * (1 - Math.abs(sin(a)))) - auf * .13, -w * .2 - auf * .17, -le * (1 - w * .15), 0, -ng * .1 - fu * .05);
  R.rot(KN.spine, -le * .4, o.deck != null ? .15 : 0, -ng * .12 + w * sin(a) * -.05); R.rot(KN.chest, -le * .15 + at, (o.deck != null ? .15 : 0) + len * .4, -ng * .1); R.rot(KN.neck, le * .6, len * .15, -ng * .15); R.rot(KN.head, le * .85 + .03, len * .3, -ng * .3);
  for (const s of [1, -1]) {
    const links = s < 0 ? fu : 0; let x, y, z, p = 0, g = .1, out = .12;
    if (o.deck != null) { x = .055; y = o.deck; z = s > 0 ? .17 : -.15; g = s > 0 ? .5 : .06; if (s < 0 && k.schub > .02) { const u = k.sp, h = k.schub, st = u < .45 ? u / .45 : (u - .45) / .55, q = u < .45 ? -.16 + .62 * st : .46 - .62 * st * st * (3 - 2 * st); x += .09 * h; y += ((u < .45 ? .01 : .01 + sin(st * PI) * .16) - o.deck) * h; z += (q + .15) * h; p = u < .45 ? -.5 * st * h : -.35 * (1 - st) * h; } }
    else if (rad) { const q = a + (s > 0 ? 0 : PI); x = .1; y = o.crankY + sin(q) * o.crank + .015; z = o.crankZ - cos(q) * o.crank + .06; p = -.18 + cos(q) * .16; g = .03; } else { x = o.pegX; y = o.pegY; z = o.pegZ; p = -.04; out = .32 - d * .2; }
    if (links > .01 || s < 0 && fu > .01) { const h = fu * fu * (3 - 2 * fu), zx = o.deck != null ? .2 : rad ? .27 : .32; x += (zx - x) * h; y += (zx * Math.tan(max(0, ng)) + .005 - y) * h + sin(h * PI) * .05; z += ((o.deck != null ? .02 : rad ? -.12 : -.06) - z) * h; p += (-.22 - p) * h; out += (.2 - out) * h; }
    R.foot(s, x, y, z, p, g, out);
    const cl = cos(len), sl = sin(len), ra = o.rake, bx = o.barX, dz = o.barZ - o.lenkZ; fassen(R, s, s * bx * cl + dz * cos(ra) * sl, o.barY + s * bx * sl * sin(ra), o.lenkZ - s * bx * sl * cos(ra) + dz * cl, len, ra, s > 0 && !rad ? (k.gas ?? 0) * .5 : 0);
  }
  R.face(.45 + w * .2, max(0, -heb) * 3 + w * .25, w * .3 + d * .2, 0, d * .3);
} };

export class Zweirad extends Gefaehrt {
  constructor(ctx, type, def, o = {}) {
    super(ctx, type, def, o); this.variante = type === 'fahrrad' ? { tief: o.tief ?? this.nr % 3 === 0, korb: o.korb ?? this.nr % 4 === 1 } : {};
    const f = o.color ?? def.farben[(this.nr * 5 + (type.length)) % def.farben.length]; this.farbe = Array.isArray(f) ? f : [f, Array.isArray(def.farben[0]) ? def.farben[0][1] : '#efe7d2']; this.color = this.farbe[0]; this.lack = lack(...this.farbe); this.licht = this.lack.userData.u.uLicht.value;
    this.seat.set(0, 0, def.sz ?? 0); this.lampe = def.lampe; if (type === 'escooter') { this.mietbar = o.mietbar ?? true; }
    if (def.last) this._ladung(def.last);
    this._modell(); this.anfang(); this.kd = Math.random() * 6; this.an = 0; this.gang = 1; this.dreh = 0; this.trick = { rad: 0, luft: 0, hoch: 0 }; this.schl = 0; this.klingelT = 0; this.good = null;
  }
  anfang() { Object.assign(this.s, { m: 0, nick: 0, pv: 0, nv: 0, st: 0, cF: 0, cR: 0, cFv: 0, cRv: 0, vbF: 0, vbR: 0, rF: this.s.rF ?? 0, rR: this.s.rR ?? 0, ku: this.s.ku ?? .6, len: 0 }); this._boden0(); }
  versetzt() { this.s.m = 0; this.liegt = 0; this._boden0(); }
  _boden0() { const s = this.s, b = this.wb / 2, f = -Math.sin(s.h), g = -Math.cos(s.h); s.y = this.groundY(s.x - f * b, s.z - g * b, s.y, .8); s.nick = Math.asin(klemm((this.groundY(s.x + f * b, s.z + g * b, s.y, .8) - s.y) / this.wb, -.7, .7)); if (!this.driver && !this.liegt) s.neig = this.def.stand; }
  // --- Modell ---
  _modell() {
    const D = this.def, t = this.type, B = [], add = (i, par, x, y, z, rx = 0) => { const b = new THREE.Bone(); b.position.set(x, y, z); b.rotation.order = 'XYZ'; b.rotation.x = rx; (par ?? this).add?.(b); B[i] = b; b.r0 = rx; b.p0 = b.position.clone(); return b; };
    const wurzel = new THREE.Bone(); B[0] = wurzel; const [lp, lt] = D.lenk, hb = D.wb / 2, unter = (x, y, z, p, a) => { const dy = y - p[1], dz = z - p[2], c = Math.cos(a), s = Math.sin(a); return [x - p[0], dy * c + dz * s, -dy * s + dz * c]; };
    add(1, wurzel, ...lp, lt); add(2, B[1], ...unter(0, D.rF, -hb, lp, lt), -lt); add(3, wurzel, 0, D.rR, hb); const k = D.kurbel; if (k) { add(4, wurzel, 0, k[0], k[1]); add(5, B[4], .137, -k[2], 0); add(6, B[4], -.137, k[2], 0); } else for (const i of [4, 5, 6]) add(i, wurzel, 0, 0, 0); add(7, wurzel, ...D.fuss); if (D.saeule) add(8, wurzel, ...D.saeule[0], D.saeule[1]); else add(8, wurzel, 0, 0, 0);
    this.B = this.B; this.bn = B; const nah = geo(t, 0, this.variante), m = this.haut = new THREE.SkinnedMesh(nah, this.lack); m.add(wurzel); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(B)); m.boundingSphere = nah.boundingSphere.clone(); m.castShadow = m.receiveShadow = true;
    const st = this.still_ = new THREE.Mesh(nah, this.lack); st.castShadow = st.receiveShadow = true; const fern = this.fern = new THREE.Mesh(geo(t, 1, this.variante), this.lack); fern.castShadow = false; this.object3d.add(m, st, fern); m.visible = fern.visible = false;
    if (D.glas) { const g = this.glas = new THREE.Mesh(scheibe(), mat('glass', { side: THREE.DoubleSide, color: '#8fa9b3' })); B[1].updateMatrix(); const inv = B[1].matrix.clone().invert(); g.matrixAutoUpdate = false; g.matrix.copy(inv); B[1].add(g); const g2 = this.glas2 = new THREE.Mesh(scheibe(), g.material); st.add(g2); }
  }
  stufen() { const d = this.camD, aktiv = this.driver || !this.asleep, n = d > 460 ? 3 : d > (aktiv ? 80 : this.stufe === 2 ? 38 : 42) ? 2 : aktiv ? 0 : 1; if (n === 2) this.fern.castShadow = d < 80; /* abgestellt: ab 42 m das grobe Netz (ein Zehntel bis ein Viertel der Dreiecke), Schatten wie bisher bis 80 m */ if (n === this.stufe) return; this.stufe = n; this.haut.visible = n === 0; this.still_.visible = n === 1; this.fern.visible = n === 2; if (this.last_) this.last_.visible = n < 2; }
  sleep() { super.sleep(); this.camD ||= 1; this.stufen(); }
  wake() { const a = this.asleep; super.wake(); if (a) this.stufen(); }
  // --- Ladung (Lastenrad) ---
  _ladung([x, y, z, b, l]) {
    const g = this.last_ = new THREE.Group(); g.position.set(x, y, z); this.object3d.add(g); const v = this, plaetze = 6;
    /** v.cargo: add(mesh?, {label, h}) -> Stück|null, remove(stück?), clear(), items, max, full, weight. Ohne Netz kommt ein Karton hinein. */
    this.cargo = { object3d: g, items: [], max: plaetze, get full() { return this.items.length >= this.max; }, weight: 0,
      add(mesh, o = {}) { if (this.full) return null; const i = this.items.length, sp = i % 2 ? 1 : -1, re = (i % 6) >> 1, n = mesh?.isObject3D ? mesh : new THREE.Mesh(KARTON.g ??= new Bau(0).mat('#b98a54', .9).kasten(.21, .19, .18, 0, .095, 0, { f: .01 }).mat('#d8c7a4', .7).kasten(.215, .195, .035, 0, .095, 0, { f: 0 }).geo(), KARTON.m ??= lack()); n.position.set(sp * b * .23, 0, (re - 1) * l * .3); n.rotation.y = ((i * 37) % 10 - 5) * .02; n.castShadow = true; g.add(n); const it = { mesh: n, label: o.label, kg: o.kg ?? 4, eigen: !mesh }; this.items.push(it); this.weight += it.kg; v.ton('wood', { vol: .3 }); v.s.cFv += .4; v.wake(); return it; },
      remove(it = this.items[this.items.length - 1]) { const i = this.items.indexOf(it); if (i < 0) return null; this.items.splice(i, 1); this.weight -= it.kg; it.mesh.removeFromParent(); return it; }, clear() { while (this.items.length) this.remove(); } };
  }
  // --- Fahren ---
  hub() { const s = this.s; return -s.cR; }
  nickBild() { const s = this.s; return s.nick + klemm((s.cR - s.cF) / this.wb, -.3, .3); }
  _geh(v, u, fx, fz, rx, rz) { this.vel.x = fx * v + rx * u; this.vel.z = fz * v + rz * u; }
  teil(h) {
    const { s, def: D, controls: c, vel, w } = this; if (this.liegt) return this._liegen(h);
    let fx = -Math.sin(s.h), fz = -Math.cos(s.h), rx = -fz, rz = fx; let v = vel.x * fx + vel.z * fz, u = vel.x * rx + vel.z * rz; const av = Math.abs(v), boden = s.m !== 2, wer = this.driver, last = this.cargo ? 1 + this.cargo.weight / 160 : 1;
    this.vorher = this.vorher ?? V(0, 0, 0); this.vorher.copy(vel);
    // Lenkung
    const soll = klemm(c.steer, -1, 1), rate = (Math.abs(soll) < Math.abs(s.st) || soll * s.st < 0 ? 10 : 6.5) / (1 + av * .018); s.st += klemm(soll - s.st, -rate * h, rate * h);
    const hb = c.handbrake && !D.huepf ? 1 : 0, mu = D.mu * this.haft * (wer || this.path ? 1 : .8), aL = G * Math.tan(D.neig * PI / 180); let wT = -s.st * v / Math.sqrt(D.R * D.R + (v * v / aL) ** 2);
    const strich = D.muskel && av > 2.6 && Math.abs(s.st) > .55 && (c.throttle < 0 && v > 0 || c.brake > .5); // Fahrrad: voll lenken und bremsen legt einen Bremsstrich hin
    if (hb && av > 2) wT *= 1.5; else if (strich) wT *= 1.45; if (s.m === 1) wT *= .45; this.wandZ = Math.max(0, (this.wandZ ?? 0) - h); if (this.wand > 0) { this.wand -= h; if (c.throttle > .1) wT += this.wandS * 2.2; }
    if (boden) w.y += (wT - w.y) * (1 - Math.exp(-h / (D.tau * last * (hb ? 1.5 : 1)))); else { w.y += (-s.st * 1.3 - w.y) * h * 1.5; }
    s.h += w.y * h; fx = -Math.sin(s.h); fz = -Math.cos(s.h); rx = -fz; rz = fx; v = vel.x * fx + vel.z * fz; u = vel.x * rx + vel.z * rz;
    let a = 0; const b = this.wb / 2, gR = this.groundY(s.x - fx * b, s.z - fz * b, s.y, .42), yF = s.y + this.wb * Math.sin(s.nick), gF = this.groundY(s.x + fx * b, s.z + fz * b, yF, .42), hang = s.m === 1 || gF - yF < -.35 && s.m === 0 ? klemm(Math.atan2(this.groundY(s.x - fx * (b - .3), s.z - fz * (b - .3), s.y, .42) - gR, .3), -.6, .9) : klemm(Math.atan2(gF - gR, this.wb), -1.1, 1.1); this.hang = hang; // Vorderrad in der Luft oder über einer Kante: nur die Neigung unter dem Hinterrad zählt
    if (boden) {
      // Seitenhalt: was der Reifen nicht hält, rutscht sichtbar weiter
      const halt = mu * G * (hb ? .38 : strich ? .42 : .96) * h, vorU = u; u -= klemm(u, -halt, halt); this.rutsch = misch(this.rutsch ?? 0, Math.abs(vorU) > halt * 1.05 ? 1 : 0, Math.min(1, h * 14));
      // Antrieb, Bremse, Widerstand, Hangabtrieb
      let gas = klemm(c.throttle, -1, 1); if (this.water > .5) gas = 0; const boost = c.boost && gas > 0, kraft = (this.schwach ?? 1) * (this.health < 20 ? .7 : 1) / last;
      if (gas > 0) { if (v < -.3) a += D.bv; else { let f = Math.min(boost ? D.a1 : D.a0, (boost ? D.pm1 ?? D.pm : D.pm) / Math.max(1, v)) * gas * kraft; const vm = this.tempo ?? D.vmax; if (vm) f *= klemm((vm - v) * 1.6, 0, 1); if (s.m === 1 && D.kind === 'moto') f *= .75; a += Math.min(f, mu * G * .95); } }
      else if (gas < 0) { if (v > .35) a -= Math.min(D.bv, mu * G * .92) * -gas; else a -= 2.4 * klemm((1.25 + v) * 3, 0, 1) * -gas; }
      if (c.brake > 0) a -= klemm(v / h, -1, 1) * Math.min(Math.abs(v) / h, Math.min(D.bv, mu * G * .92) * c.brake); if (hb) a -= Math.sign(v) * Math.min(Math.abs(v) / h, mu * G * .5);
      const roll = D.cr + (this.roll_ ?? .12) * (D.muskel ? .55 : .8) + (gas || !wer ? 0 : .12) + (wer ? 0 : 1.6) + this.water * 5; a -= klemm(v / h, -roll, roll); a -= D.cd * (boost && !D.muskel ? .82 : 1) * v * Math.abs(v); if (v * a < 0 || !gas) { /* rollt aus */ }
      const zug = -G * Math.sin(hang); a += zug * (gas > 0 && zug < 0 && !D.vmax ? .8 : 1); v += a * h; if (!gas && Math.abs(v) < .25 && Math.abs(hang) < .55) { v *= 1 - Math.min(1, h * 12); u *= 1 - Math.min(1, h * 12); }
      this._geh(v, u, fx, fz, rx, rz);
    } else { const k = Math.exp(-D.cd * .5 * av * h); vel.x *= k; vel.z *= k; }
    this.a_ = misch(this.a_ ?? 0, a, Math.min(1, h * 18)); s.x += vel.x * h; s.z += vel.z * h;
    this._senkrecht(h, v, gR, gF, hang); this._springen(h);
    // Federn
    const om = 2 * PI * D.ff, k = om * om, d = 2 * .32 * om, n = klemm(this.a_ * .0045 * D.fed, -.035, .035), S = (x, y) => this.rau * .55 * (Math.sin(x * 2.9 + y * 1.7) + Math.sin(y * 3.7 - x * 2.3)) * klemm(av / 3, 0, 1); s.cFv += ((-n + (s.m === 1 || s.m === 2 ? -.03 * D.fed : 0) - S(s.x + fx * b, s.z + fz * b) - s.cF) * k - s.cFv * d) * h; s.cRv += ((n + (s.m === 2 ? -.03 * D.fed : 0) - S(s.x - fx * b, s.z - fz * b) - s.cR) * k - s.cRv * d) * h; const mx = .03 + .09 * D.fed; s.cF += s.cFv * h; s.cR += s.cRv * h; if (Math.abs(s.cF) > mx) { s.cF = klemm(s.cF, -mx, mx); s.cFv *= -.1; } if (Math.abs(s.cR) > mx) { s.cR = klemm(s.cR, -mx, mx); s.cRv *= -.1; }
    // Schräglage mit leichtem Nachfedern, Wackeln beim Kriechen
    const wob = wer ? D.wob * .055 * klemm(av / .4, 0, 1) * klemm(1 - av / 2.6, 0, 1) : 0; let L = boden ? Math.atan(v * w.y / G) * 1.05 : s.neig * .6 - s.st * .12; if (!wer) L = D.stand * klemm(1 - av * .4, 0, 1); else if (av < .3 && Math.abs(c.throttle) < .1) L = .075; if (this.wiege > .02) L += .075 * this.wiege * Math.sin(s.ku + .6); L += wob * (Math.sin(this.tt * 7.3) + .5 * Math.sin(this.tt * 11.9)); if (hb && av > 3) L *= 1.15;
    const lw = wer ? D.lw : 7; s.nv += ((klemm(L, -1.05, 1.05) - s.neig) * lw * lw - s.nv * 2 * .74 * lw) * h; s.neig += s.nv * h;
    // Lenkeinschlag zum Zeigen, Räder, Kurbel
    const zeig = klemm(Math.atan(this.wb * -w.y / Math.max(1.2, av)) * 1.1 * Math.sign(v || 1) + s.st * .5 * klemm(1 - av / 2, 0, 1) - wob * 5 * Math.sin(this.tt * 7.3 + .9), -.62, .62); s.len += (zeig - s.len) * Math.min(1, h * 20); this.steerAngle = s.len;
    const vR = hb && av > 1 ? 0 : v; s.rR -= vR / D.rR * h; s.rF -= (s.m === 1 || s.m === 2 ? this.vF ??= v : (this.vF = v)) / D.rF * h; if (s.m === 1 || s.m === 2) this.vF *= 1 - h * .4;
    if (D.muskel && wer) { const tr = c.throttle > .05 && v > -.2, f = Math.max(tr ? .55 : 0, Math.min(1.75, av / (D.gang * (c.boost ? 1.22 : 1)))); this.tritt = misch(this.tritt ?? 0, tr ? f : 0, Math.min(1, h * 9)); s.ku -= this.tritt * 2 * PI * h; if (!tr && av > .3) { const z = Math.round(s.ku / PI) * PI + .0; s.ku += (z - PI / 2 * 0 - s.ku) * Math.min(1, h * 1.5); } }
    this.wheelsOnGround = s.m === 0 ? 2 : s.m === 2 ? 0 : 1; if (s.m !== 2) vel.y = s.vbR;
  }
  /** Hinterrad (s.y) und Nickwinkel gegen den Boden: 0 beide Räder unten, 1 nur hinten, 2 in der Luft, 3 nur vorn */
  _senkrecht(h, v, gR, gF, hang) {
    const { s, def: D, controls: c, vel } = this, W = this.wb, b = W / 2, av = Math.abs(v), kante = .025 + av * h * 1.3, wer = this.driver; const yF = s.y + W * Math.sin(s.nick), bl = 1 - Math.exp(-h / .06);
    if (s.m === 2) {
      vel.y -= G * h; this.luft = (this.luft ?? 0) + h; const yc = s.y + b * Math.sin(s.nick) + vel.y * h; const dreh_ = wer && this.luft > .16 ? (c.pitch ? 1 : 0) - (c.yaw > 0 ? 1 : 0) : 0; // Q: Rückwärtssalto, E: vorwärts. Gas und Bremse kippen nur ein wenig, sonst richtet es sich zur Flugbahn aus
      if (dreh_) s.pv += (dreh_ * 6.2 - s.pv) * h * 7; else { const ziel = klemm(Math.atan2(vel.y, Math.max(3, av)) * .55 - klemm(c.throttle, -1, .3) * (wer ? .3 : 0), -.5, .6); s.pv += ((ziel - dreh(s.nick)) * 30 - s.pv * 8) * h; } this.trick.salto = (this.trick.salto ?? 0) + s.pv * h;
      s.nick += s.pv * h; s.y = yc - b * Math.sin(s.nick); const y1 = yc + b * Math.sin(s.nick); this.trick.hoch = Math.max(this.trick.hoch, s.y - gR); const cR = s.y <= gR, cF = y1 <= gF; if (!cR && !cF) return;
      const steig = v * Math.tan(hang), wucht = Math.max(0, steig - vel.y), schief = Math.abs(dreh(s.nick - hang)), quer = Math.abs(vel.x * -Math.cos(s.h) + vel.z * Math.sin(s.h)); this._landung(wucht, this.luft); this.luft = 0; if (wucht > D.fall || schief > 1.05 || quer > 9) { s.y = Math.max(s.y, gR); this.sturz(Math.max(wucht, 5), 'landung'); return; }
      if (schief > PI * .5) s.nick = hang; s.nick = dreh(s.nick); vel.y = 0; s.vbR = s.vbF = steig; if (schief < .14) { s.m = 0; s.y = gR; s.nick = Math.asin(klemm((gF - gR) / W, -.95, .95)); s.pv = 0; s.cRv += wucht * .62; s.cFv += wucht * .55; } else if (cR) { s.m = 1; s.y = gR; s.pv = Math.min(0, s.pv) - klemm(wucht * .7, .4, 4); s.cRv += wucht * .6; } else { s.m = 3; s.pv = Math.max(0, s.pv) + klemm(wucht * .7, .4, 4); s.y = gF - W * Math.sin(s.nick); s.cFv += wucht * .6; } return;
    }
    if (s.m === 3) { s.pv += 12 * h; s.nick += s.pv * h; s.y = gF - W * Math.sin(s.nick); if (s.y <= gR) { s.y = gR; s.m = 0; s.cRv += klemm(s.pv * W * .5, 0, 2); s.pv = 0; s.vbR = s.vbF = 0; } else { s.vbR = s.vbF = v * Math.tan(hang); return; } }
    // hinten folgt dem Boden, solange er nicht zu schnell wegfällt
    let d = gR - s.y; if (Math.abs(d) > kante) { if (d > 0) { this._kante(d, 1); s.vbR *= .5; } else if (-d > .16 && av > 1.5) return this._ab(Math.max(0, s.vbR), 0); else { s.cRv += d * 9; s.vbR = 0; } } else { const r = d / h; if (s.vbR - r > 1.05 && av > 3) return this._ab(s.vbR * 1.04, s.pv); s.vbR += (r - s.vbR) * bl; } s.y = gR;
    const a = s.nick - hang;
    if (s.m === 1) { // Hinterradfahren: Gleichgewicht bei ab, darüber kippt es nach hinten
      const ab = D.kind === 'moto' ? .92 : .8, g0 = 10, ab_ = c.throttle < 0 || c.brake || c.handbrake && !D.huepf; if (c.pitch && wer && av > .8 && !ab_) { this.zieh = c.boost ? (this.zieh ?? 0) + h * .16 : 0; const ziel = ab * (.62 + .2 * klemm(av / 5, 0, 1)) + this.zieh; s.pv += klemm((ziel - a) * 46 - s.pv * 9, -30, 24) * h; } // Shift dazu: immer steiler, bis es kippt
      else { this.zieh = 0; s.pv += (-g0 * Math.sin(ab - a) / Math.sin(ab) - (ab_ ? 16 : 0)) * h; s.pv *= 1 - h; } s.nick += s.pv * h; this.trick.rad += av * h;
      if (a > 1.3) return this.sturz(4, 'ueberschlag'); const y1 = s.y + W * Math.sin(s.nick); if (y1 <= gF) { s.cFv += klemm(-s.pv * W * .6, 0, 2.2); if (s.pv < -1.5) this.ton('thud', { vol: .25, rate: 1.5 }); s.m = 0; s.pv = 0; s.vbF = s.vbR; } else return;
    }
    if (c.pitch && wer && v > .9 && !this.radSperre) { s.m = 1; s.pv = 1.1; this.zieh = 0; this.trick.rad = 0; this.radSperre = true; this.ton('whoosh', { vol: .15, rate: 1.4 }); return; } if (!c.pitch) this.radSperre = false;
    d = gF - yF; if (Math.abs(d) > kante) { if (d > 0) { this._kante(d, 0); s.vbF *= .5; } else if (-d > .12) { s.m = 1; s.pv = klemm((s.vbF - s.vbR) / W, -1, 1.5); return; } else { s.cFv += d * 9; s.vbF = 0; } } else { const r = d / h; if (s.vbF - r > 1.05 && av > 3) { s.m = 1; s.pv = klemm((s.vbF - s.vbR) / W, 0, 1.6); return; } s.vbF += (r - s.vbF) * bl; } s.nick = Math.asin(klemm((gF - s.y) / W, -.95, .95));
  }
  _kante(d, hinten) { const s = this.s, av = Math.hypot(this.vel.x, this.vel.z), k = klemm(1 - d * (this.def.kind === 'moto' ? .3 : .5) - (this.def.rF < .2 ? d * 1.6 : 0), .3, 1); this.vel.x *= k; this.vel.z *= k; if (hinten) { s.cR = Math.min(s.cR + d * .8, .3); } else { s.cF = Math.min(s.cF + d * .8, .3); } if (d > .05 && av > 1.5) { this.ton('thud', { vol: klemm(d * 1.6 + av * .02, .1, .5), rate: 1.3 }); if (this.def.rF < .2 && d > .135 && av > 4.4 && !hinten) this.stolper = 1; } }
  _ab(vy, pv) { const s = this.s; s.m = 2; this.luft = 0; this.vel.y = vy; s.pv = klemm(pv, -1.2, 1.2); this.trick.hoch = this.trick.salto = 0; }
  _springen(h) {
    const { s, def: D, controls: c } = this; if (this.stolper) { this.stolper = 0; return this.sturz(3, 'kante'); } if (!D.huepf || !this.driver) return; if (c.handbrake && s.m !== 2) { this.lade = Math.min(.3, (this.lade ?? 0) + h); const z = .05 * this.lade / .3; s.cF += (z - s.cF) * h * 20; s.cR += (z - s.cR) * h * 20; }
    else if (this.lade > 0) { if (!c.handbrake && s.m !== 2) { const vy = D.huepf * (.78 + this.lade * 1.5); this._ab(vy + Math.max(0, s.vbR), .5); s.y += .01; this.ton('jump', { vol: .35, rate: 1.2 }); this._staub(4, .12); } this.lade = 0; }
  }
  _landung(w, t) { const T = this.trick; if (w > 1.2) { this.ton(w > 5 ? 'thud' : 'land', { vol: klemm(w * .09, .1, .8), rate: this.def.kind === 'moto' ? .8 : 1.2 }); this._staub(Math.min(10, w * 1.6 | 0), .16); } if (this.driver === 'player') { if (w > 4) this.ctx.cam?.shake?.(klemm(w * .035, 0, .35)); const n = Math.round(Math.abs(T.salto ?? 0) / (2 * PI)); if (n && Math.abs(dreh(this.s.nick - (this.hang ?? 0))) < 1.05) this._kunst({ art: 'salto', n, vor: T.salto < 0 }); else if (t > .95) this._kunst({ art: 'sprung', zeit: t, hoehe: T.hoch }); } }
  _kunst(k) { this.ctx.bus.emit('bike:trick', { v: this, ...k }); if (this.ctx.minigames?.active || k.art === 'sprung' && this.ctx.schanzen?.flug /* misst selbst */) return; const n = (x) => x.toFixed(1).replace('.', ','); if (k.art === 'sprung') this.ctx.ui.toast({ de: `Sprung: ${n(k.zeit)} s in der Luft${k.hoehe > 1.5 ? `, ${n(k.hoehe)} m hoch` : ''}` }, { icon: 'bike' }); else if (k.art === 'salto') this.ctx.ui.toast({ de: `${k.n > 1 ? k.n + '-facher ' : ''}${k.vor ? 'Salto vorwärts' : 'Salto rückwärts'}. ${aus(['Nicht nachmachen.', 'Käthe hat das gesehen.', 'Die Versicherung auch.'])}` }, { icon: 'bike' }); else if (k.art === 'hinterrad') this.ctx.ui.toast({ de: `Hinterrad: ${Math.round(k.weite)} m${k.weite > 80 ? '. Der TÜV weint.' : ''}` }, { icon: 'bike' }); }
  // --- Stürze ---
  _hit(c, x, z, nx, nz, pen) {
    const { vel, s } = this, soft = c.onHit ?? c.data?.onHit, vn = vel.x * nx + vel.z * nz; if (vn < -1.2 && typeof soft === 'function') { try { if (soft.call(c.data ?? c, this, -vn, { x, z, nx, nz }) === true) { c.gone = true; const i = this.near.indexOf(c); if (i >= 0) this.near.splice(i, 1); vel.x *= .82; vel.z *= .82; this._crash(-vn * .3, x, this.p.y, z, c, null, true); return; } } catch (e) { console.error('[zweirad] onHit', e); } }
    if (c.gone) return; if (c.bruch && !this.liegt && vn < -2.5) { const r = c.bruch(this, -vn, x, z); if (r != null) { this._umgefahren(c); const d = -vn - r; vel.x += nx * d; vel.z += nz * d; s.nv += (Math.random() < .5 ? -1 : 1) * Math.min(1.6, d * .2); this._crash(d, x, this.p.y, z, c, null); return; } }
    this.p.x += nx * Math.min(pen, .4); this.p.z += nz * Math.min(pen, .4); if (vn >= 0) return; const fx = -Math.sin(s.h), fz = -Math.cos(s.h), vorn = (x - this.p.x) * fx + (z - this.p.z) * fz > this.dims.l * .25, frontal = -(fx * nx + fz * nz), hart = -vn; vel.x -= vn * nx * 1.12; vel.z -= vn * nz * 1.12;
    const kreuz = nx * fz - nz * fx; if (!(this.wandZ > 0 && vorn && frontal > .5)) this.wandS = Math.sign(kreuz || (this.nr % 2 ? 1 : -1)) * (vorn ? 1 : -1); if (vorn) this.wandZ = 1.5; this.wand = .22; /* in einer Ecke bei der einmal gewählten Seite bleiben, sonst pendelt es zwischen beiden Wänden */ if (vorn) { this.w.y += this.wandS * Math.min(3.5, hart * .8); s.nv += -this.wandS * Math.min(2, hart * .2); } if (hart > 1) { const t = Math.hypot(vel.x, vel.z); if (t > 2) this._funken(x, this.p.y, z); }
    this._crash(hart * (vorn ? klemm(frontal * 1.25, .35, 1) : .4), x, this.p.y, z, c, null);
  }
  onCrash(k) { this.s.cFv += klemm(k * .25, 0, 2); if (k > this.def.umf) this.sturz(k, 'aufprall'); }
  _funken(x, y, z) { for (let i = 0; i < 3; i++) this.ctx.vehicles.fx?.puff?.({ x, y: y - .1, z, vx: zuf(-2, 2), vy: zuf(.5, 2.5), vz: zuf(-2, 2), color: '#ffd27a', s0: .05, s1: .02, life: .35, a: 1, g: 9.8, drag: .8, add: true, glow: 5 }); }
  /** Sturz: Fahrer fliegt, Rad rutscht auf der Seite weiter */
  sturz(k, art) {
    if (this.liegt || this.fest) return; const s = this.s, v0 = this.vorher ?? this.vel, v = Math.hypot(v0.x, v0.z), nass = art === 'wasser'; this.liegt = .01; this.liegS = Math.sign(s.neig + s.nv * .1) || (this.nr % 2 ? 1 : -1); s.m = s.m === 2 ? 2 : 0; this.w.y += zuf(-1, 1) * Math.min(4, k * .5); if (this.driver) this.wurf = { vx: v0.x * .62, vy: nass ? 1.5 : 2.2 + Math.min(4.5, k * .28), vz: v0.z * .62, t: klemm(.9 + v * .06, 1, 2.4), k, nass }; if (art !== 'aufprall') this.ton('crash', { vol: .4, rate: 1.3 }); this._staub(8, .2); this.ctx.bus.emit('bike:sturz', { v: this, k, art });
    if (this.cargo?.items.length && k > 5) this.ctx.bus.emit('bike:ladung', { v: this, k });
  }
  _liegen(h) {
    const { s, vel, w } = this; this.liegt += h; const g = this.groundY(s.x, s.z, s.y + .1, .5), av = Math.hypot(vel.x, vel.z); if (s.y > g + .02) { vel.y -= G * h; s.y += vel.y * h; if (s.y < g) { s.y = g; vel.y = vel.y < -3 ? -vel.y * .2 : 0; } } else { s.y = g; vel.y = 0; const r = Math.min(av, 5.2 * h) / (av || 1); vel.x -= vel.x * r; vel.z -= vel.z * r; w.y *= Math.exp(-2.4 * h); if (av > 3 && Math.random() < h * 30) this._funken(s.x, s.y + .1, s.z); }
    s.x += vel.x * h; s.z += vel.z * h; s.h += w.y * h; s.nick += (this.hangHier() - s.nick) * h * 8; s.cF *= .95; s.cR *= .95; const z = 1.3 * this.liegS; s.nv += ((z - s.neig) * 60 - s.nv * 8) * h; s.neig += s.nv * h; if (Math.abs(s.neig) > 1.36) { s.neig = 1.36 * Math.sign(s.neig); s.nv *= -.25; } this.wheelsOnGround = 0;
    if (this.driver && this.liegt > .5) this.aufrichten(); // steigt wieder jemand auf, steht es sofort
  }
  hangHier() { const s = this.s, b = this.wb / 2, f = -Math.sin(s.h), g = -Math.cos(s.h); return Math.atan2(this.groundY(s.x + f * b, s.z + g * b, s.y, .5) - this.groundY(s.x - f * b, s.z - g * b, s.y, .5), this.wb); }
  aufrichten() { if (!this.liegt) return; this.liegt = 0; this.s.m = 0; this.s.nv = 0; this.wurf = null; this.vel.set(0, 0, 0); this._boden0(); this.ton('metal', { vol: .3 }); }
  onWater(dt) { if (this.water > .85 && this.driver && !this.liegt) this.sturz(4, 'wasser'); if (this.water > .7) { this.nass = (this.nass ?? 0) + dt; if (this.nass > 5) { this.nass = 0; const g = this.good2 ?? this.good; if (g) this.place(g.x, g.z, g.h); } } else this.nass = 0; if (this.water > .06 && Math.hypot(this.vel.x, this.vel.z) > 1.5 && Math.random() < .5) wolke(this.ctx, this.pos.x, this.pos.y + .1, this.pos.z, zuf(-1.5, 1.5), zuf(1, 2.6), zuf(-1.5, 1.5), '#dcebee', .06, .5, .8, 9); }
  // --- Einstieg, Verleih ---
  wechsel(neu, alt) {
    super.wechsel(neu, alt); this.stufe = -1; this.stufen(); if (neu) { this.aufrichten(); this.s.nv = 0; }
    if (this.mietbar && neu === 'player') this._mieten(); else if (this.miete && alt === 'player') this._abrechnen(); if (neu === 'player' && !this.ctx.minigames?.active && !ERKLAERT.has(this.type)) { ERKLAERT.add(this.type); this.dienst.spaeter(this.mietbar ? 4 : 1.2, () => { if (this.driver === 'player') this.ctx.ui.toast(HILFE[this.type]); }); }
    if (!neu) { this.motorTon?.stop?.(); this.motorTon = null; }
  }
  _mieten() { const { save, ui } = this.ctx; if (this.ctx.minigames?.active || this.ctx.story?.active && this.gratis) return; this.miete = { t: 0, x: this.pos.x, z: this.pos.z, m: 0 }; if (save.money < 1) { this.tempo = 2.2; ui.toast({ de: 'Guthaben alle. Der Roller fährt trotzdem, aber beleidigt.' }); } else { this.tempo = undefined; save.addMoney(-1, 'E-Scooter'); ui.toast({ de: 'Entsperrt: 1,00 €. Ab jetzt 15 Cent die Minute. Helm? Haha.' }); } this.ton('chime', { vol: .4 }); }
  _abrechnen() { const M = this.miete; this.miete = null; if (!M || this.tempo) { this.tempo = undefined; return; } const p = Math.round(Math.min(this.ctx.save.money, M.t / 60 * .15) * 100) / 100, km = M.m; if (p > 0) this.ctx.save.addMoney(-p, 'E-Scooter'); if (M.t > 4 && !this.liegt) this.ctx.ui.toast({ de: `Fahrt beendet: ${(1 + p).toFixed(2).replace('.', ',')} € für ${km < 950 ? Math.round(km / 10) * 10 + ' m' : (km / 1000).toFixed(1).replace('.', ',') + ' km'}. ${km < 300 ? 'Laufen wäre billiger gewesen.' : 'Bitte ordentlich abstellen. Macht ja sonst keiner.'}` }); }
  // --- Bild ---
  haltung(r) {
    const D = this.def, sz = D.sz ?? 0, K = D.kurbel, [bx, by, bz] = D.griff, gr = this.figur()?.scale || 1, dt = Math.min(.1, this.ctx.time?.dt || 1 / 60), { s, controls: c } = this, [[, ly, lz], lt] = D.saeule ?? D.lenk, v = this.speed, av = Math.abs(v), fest = !this.liegt && !this.kinematic;
    if (gr !== this._gr) { // Figuren sind nach Körpergröße skaliert: Maße des Rads zurückrechnen
      this._gr = gr; const o = this._ho = { barX: bx, barY: by, barZ: bz - sz, lenkZ: lz + (by - ly) * Math.tan(lt) - sz }; if (D.deck) o.deck = D.deck; else o.seat = D.sitz - (K ? Math.max(0, 1 - gr) * .7 : 0); if (K) Object.assign(o, { crankY: K[0], crankZ: K[1] - sz, crank: K[2] }); else if (D.raste) Object.assign(o, { pegX: D.raste[0], pegY: D.raste[1], pegZ: D.raste[2] - sz }); for (const n in o) o[n] /= gr; o.rake = lt;
    }
    const k = this._hc ??= { duck: 0, wiege: 0, fuss: 0, gas: 0, schub: 0, heb: 0, hv: 0, nick: 0, sp: 0 }, e = (n, z, t) => { k[n] += (z - k[n]) * (1 - Math.exp(-dt / t)); }, zug = c.throttle > .1;
    k.len = r.len ?? 0; k.neig = r.neig ?? 0; k.phase = (r.ku ?? 0) - PI / 2; e('duck', fest && D.kind === 'moto' && c.boost && zug && av > 6 ? 1 : 0, .14); e('wiege', fest && D.muskel && D.kurbel && c.boost && zug && av > 1 ? 1 : 0, .16); e('fuss', fest && av < .7 && !zug && s.m === 0 ? 1 : 0, .09); e('gas', Math.max(0, c.throttle || 0), .06);
    e('schub', fest && D.deck && zug && av < 2.6 && s.m === 0 ? 1 : 0, .1); k.sp = k.schub > .05 ? (k.sp + dt * 1.15) % 1 : 0; e('nick', s.m === 2 ? -.04 : klemm(-(this.a_ ?? 0) * .02, -.12, .16) - (s.m === 1 ? .22 : 0), .1);
    const vy = this.vel.y, ay = klemm((vy - (this._vy ?? vy)) / dt, -50, 50); this._vy = vy; for (let i = 0; i < 3; i++) { const q = dt / 3; k.hv += (((s.m === 2 ? .06 : 0) - k.heb) * 170 - k.hv * 13 - ay * .4) * q; k.heb = klemm(k.heb + k.hv * q, -.1, .1); } this.wiege = k.wiege; // Oberkörper federt Landungen ab
    return { anim: 'zweirad', o: this._ho, ctl: k };
  }
  bild(r, dt) {
    const { def: D, bn: B, controls: c } = this, v = this.speed, av = Math.abs(v), sp = this.driver === 'player'; if (this.stufe < 0) this.stufen(); if (this.kinematic) { r.rR = this.s.rR -= v / D.rR * dt; r.rF = this.s.rF -= v / D.rF * dt; const t = Math.min(1.6, av / (D.gang ?? 5)); r.ku = this.s.ku -= t * 2 * PI * dt; this.s.len = r.len = klemm(-(this._kl ?? 0) * 2.2 / Math.max(1, av * .35), -.5, .5); r.cF = r.cR = 0; }
    this.schl += ((this.driver ? 1 : 0) - this.schl) * Math.min(1, dt * 7);
    if (this.stufe === 0) {
      B[1].rotation.set(B[1].r0, 0, 0); B[1].rotateY(-r.len); if (D.saeule) { B[8].rotation.set(B[8].r0, 0, 0); B[8].rotateY(-r.len); } B[2].rotation.x = B[2].r0 + r.rF; B[2].position.y = B[2].p0.y + (r.cF ?? 0); B[3].rotation.x = r.rR; B[3].position.y = B[3].p0.y + (r.cR ?? 0);
      if (D.kurbel) { B[4].rotation.x = r.ku; B[5].rotation.x = B[6].rotation.x = -r.ku; } B[7].rotation.x = 1.5 * this.schl;
    }
    // Licht: vorn, hinten/Bremse, Blinker nach Lenkeinschlag
    const L = this.licht, nacht = this.ctx.sky?.night ?? 0, an = this.driver && (D.kind === 'moto' || nacht > .25 || D.motor) ? 1 : 0, br = this.driver && (c.throttle < 0 && v > .3 || c.brake > .1 || c.handbrake && !D.huepf) ? 1 : 0; L.x = an * (D.muskel ? klemm(av / 2, .3, 1) : 1) * (1.6 + nacht * 1.6); L.y = an * (.8 + nacht * .5) + br * 2.2;
    if (D.kind === 'moto') { if (Math.abs(c.steer) > .5 && av < 13) { this.bl = Math.sign(c.steer); this.blT = 1.6; } this.blT = (this.blT ?? 0) - dt; const t = this.blT > 0 && this.tt * 1.5 % 1 < .5 ? 2.4 : 0; L.z = this.bl < 0 ? t : 0; L.w = this.bl > 0 ? t : 0; }
    if (!this.driver) { this.motorTon && (this.motorTon.stop?.(), this.motorTon = null); return; }
    if (this.miete) { this.miete.t += dt; this.miete.m += av * dt; }
    this._klang(dt, v, av, sp); this._partikel(dt, av);
    // Klingel, Hupe
    if (c.horn && !this.hupt) { this.hupt = true; this.ton(D.kind === 'moto' ? 'horn' : 'bell', { vol: D.kind === 'moto' ? .6 : .5, rate: D.kind === 'moto' ? (this.type === 'moped' ? 1.55 : 1.15) : this.type === 'escooter' ? 1.5 : 1 }); this.ctx.bus.emit('vehicle:horn', { v: this, x: this.pos.x, z: this.pos.z, art: D.kind === 'moto' ? 'hupe' : 'klingel' }); } else if (!c.horn) this.hupt = false;
    // Kunststücke melden, wenn sie zu Ende sind
    if (this.s.m !== 1 && this.trick.rad) { if (this.trick.rad > 18 && sp && !this.liegt) this._kunst({ art: 'hinterrad', weite: this.trick.rad }); this.trick.rad = 0; }
  }
  _klang(dt, v, av, sp) {
    const D = this.def, c = this.controls, au = this.ctx.audio;
    if (D.motor && (sp || this.camD < 60)) {
      if (!this.motorTon) { this.motorTon = au.engine(D.motor); this.motorTon?.setVolume?.(D.motor === 'electric' ? .35 : .7); } const gas = Math.max(0, c.throttle);
      if (D.gaenge) { const g = D.gaenge, n = g.length; let i = this.gang - 1; if (v > g[i] * .97 && i < n - 1 && gas > .1) { this.gang++; this.schalt = .16; if (sp) this.s.cRv -= .12 * D.fed; } else if (i > 0 && v < g[i - 1] * .62) { this.gang--; } i = this.gang - 1; this.schalt = Math.max(0, (this.schalt ?? 0) - dt); const z = this.s.m === 2 && gas ? .95 : klemm(av / g[i], 0, 1.02), ziel = Math.max(.08 + gas * .22, .1 + z * .88) * (this.schalt > 0 ? .8 : 1); this.dreh += (ziel - this.dreh) * Math.min(1, dt * 11); } else this.dreh += (klemm(av / (D.vmax ?? 10), 0, 1) - this.dreh) * Math.min(1, dt * 8);
      this.motorTon?.setRpm?.(klemm(this.dreh, 0, 1)); this.motorTon?.setLoad?.(this.schalt > 0 ? 0 : gas); this.motorTon?.setPos?.(this.pos); this.gear = this.gang; this.rpm = this.dreh;
    } else if (this.motorTon) { this.motorTon.stop?.(); this.motorTon = null; }
    if (D.muskel && sp && av > 1.2 && !(c.throttle > .05) && this.s.m !== 2) { this.frei = (this.frei ?? 0) + av * dt; if (this.frei > .42) { this.frei = 0; au.play('zweirad:klick', { pos: this.pos, vol: .16, rate: zuf(.95, 1.05) }); } }
    if ((this.rutsch > .45 && this.s.m !== 2 || c.handbrake && !D.huepf && av > 3 && this.s.m !== 2) && sp) { this.qT = (this.qT ?? 0) - dt; if (this.qT <= 0) { this.qT = .22; au.play(this.lose > .3 ? 'zweirad:schotter' : 'zweirad:quietsch', { pos: this.pos, vol: klemm(av * .03, .08, .35), rate: zuf(.92, 1.08) }); } }
    if (this.type === 'escooter' && sp && this.hang > .07 && c.throttle > .5 && av < 3) { this.jamT = (this.jamT ?? 0) - dt; if (this.jamT <= 0) { this.jamT = 14; this.ctx.player.person?.say?.(aus([{ de: 'Komm schon. Es ist ein Hügel, kein Berg.' }, { de: 'Der Roller will getragen werden.' }]), 2.4); } }
  }
  _staub(n, r = .14) { if (this.camD > 70) return; const s = this.s, f = -Math.sin(s.h), g = -Math.cos(s.h), b = this.wb / 2, col = FARBE[this.surface] ?? '#b0a890'; for (let i = 0; i < n; i++) wolke(this.ctx, s.x - f * b + zuf(-.1, .1), s.y + .05, s.z - g * b + zuf(-.1, .1), this.vel.x * .25 + zuf(-.8, .8), zuf(.3, 1.1), this.vel.z * .25 + zuf(-.8, .8), col, r * zuf(.7, 1.3), zuf(.4, .9), .5); }
  _partikel(dt, av) {
    if (this.camD > 60) return; const D = this.def, s = this.s, c = this.controls; this.pT = (this.pT ?? 0) - dt; if (this.pT > 0) return; this.pT = .035;
    { const fx = this.ctx.vehicles.fx, f = -Math.sin(s.h), g = -Math.cos(s.h), b = this.wb / 2, a = s.m === 2 || this.liegt ? 0 : c.handbrake && !D.huepf && av > 2 ? .8 : this.rutsch * klemm(av / 6, 0, 1) * .7; fx?.skid?.(this, s.x - f * b, s.y, s.z - g * b, a, D.kind === 'moto' ? .13 : .05, this.lose > .2); if (a > .5 && this.lose < .2 && av > 5 && D.kind === 'moto') fx?.smoke?.(s.x - f * b, s.y + .1, s.z - g * b, this.vel.x, this.vel.z, .5); }
    if (s.m !== 2) { const q = (this.lose > .2 ? klemm(av / 16, 0, .6) * this.lose : 0) + this.rutsch * klemm(av / 8, 0, 1) + (c.handbrake && !D.huepf && av > 3 ? .8 : 0); if (Math.random() < q) this._staub(1, .1 + av * .004); }
    if (D.motor === 'moped' && Math.random() < .14 + c.throttle * .4) { this.local(.18, .24, .9, A); wolke(this.ctx, A.x, A.y, A.z, this.vel.x * .5 + Math.sin(s.h) * .7, .25, this.vel.z * .5 + Math.cos(s.h) * .7, '#9fb0c4', .07, 1.1, .3); }
  }
}
const KARTON = {}, ERKLAERT = new Set(), HILFE = {
  fahrrad: { de: 'W treten, Shift sprinten, Leertaste hüpfen (halten = höher), Q aufs Hinterrad, in der Luft Salto, H klingeln' }, lastenrad: { de: 'Lastenrad: breite Kurven, viel Platz. Leertaste bremst hinten, H klingelt' }, moped: { de: 'Der Spatzl: W Gas, S Bremse, Leertaste Hinterrad blockieren, Q Vorderrad hoch, Shift klein machen' }, motorrad: { de: 'Kolk 750: Q hebt das Vorderrad (in der Luft: Salto), Leertaste lässt es hinten rutschen, Shift macht dich windschlüpfig' }, escooter: { de: 'W fährt. Mehr oder weniger. Leertaste hüpft ein bisschen, H klingelt vornehm' },
};

// ---------------------------------------------------------------- Klänge
function klaenge(audio) {
  const rausch = (ac, d) => { const b = ac.createBuffer(1, ac.sampleRate * d | 0, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; return s; };
  const huell = (ac, out, v, t, a = .004) => { const g = ac.createGain(), n = ac.currentTime; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(.0008, n + t); g.connect(out); return g; };
  audio.register('zweirad:klick', (ac, out, o = {}) => { const s = rausch(ac, .012), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 4200 * (o.rate ?? 1); f.Q.value = 5; s.connect(f).connect(huell(ac, out, .9, .012, .001)); s.start(); return { stop() { try { s.stop(); } catch { /* aus */ } } }; });
  audio.register('zweirad:quietsch', (ac, out, o = {}) => { const s = rausch(ac, .34), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1150 * (o.rate ?? 1); f.Q.value = 7; const w = ac.createOscillator(), wg = huell(ac, out, .12, .32, .03); w.type = 'sawtooth'; w.frequency.value = 780 * (o.rate ?? 1); w.connect(wg); s.connect(f).connect(huell(ac, out, .9, .34, .03)); s.start(); w.start(); w.stop(ac.currentTime + .34); return { stop() { try { s.stop(); } catch { /* aus */ } } }; });
  audio.register('zweirad:schotter', (ac, out, o = {}) => { const s = rausch(ac, .3), f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 900 * (o.rate ?? 1); s.connect(f).connect(huell(ac, out, .55, .3, .02)); s.start(); return { stop() { try { s.stop(); } catch { /* aus */ } } }; });
}

// ---------------------------------------------------------------- Anmeldung und Abstellplätze
export default function register(ctx, vehicles) {
  for (const [t, def] of Object.entries(TYPEN)) {
    def.seat = [0, 0, def.sz ?? 0]; def.create = (c, o = {}) => new Zweirad(c ?? ctx, t, def, o); def.model = (c, o = {}) => { const f = o.color ?? def.farben[0], m = new THREE.Mesh(geo(t, o.far ? 1 : 0), Array.isArray(f) ? lack(...f) : lack(f)); m.castShadow = m.receiveShadow = true; m.rotation.z = def.stand; return m; }; vehicles.register(t, def);
    if (t === 'moped') vehicles.register('spatzl', { ...def }); // 'moped' gehört im Spiel der Schwalbe
  }
  // Netze aller Sorten schon beim Laden: sonst kostet das erste Rad einer Sorte mitten in der Fahrt 7 bis 20 ms
  for (const t in TYPEN) for (const l of [0, 1]) for (const v of t === 'fahrrad' ? [0, 1, 2, 3].map((i) => ({ tief: i > 1, korb: i % 2 === 1 })) : [{}]) geo(t, l, v);
  klaenge(ctx.audio); const D = Dienst.von(ctx); ctx.zweiraeder = { dienst: D, platz: (p) => D.platz(p), Zweirad, Gefaehrt, TYPEN }; ctx.bus.once('ready', () => plaetze(ctx, D).catch((e) => console.warn('[zweirad] Plätze', e)));
}
/** größter Höhenunterschied im Umkreis von 0,8 m */
const abs4 = (w, x, z) => { const y = w.height(x, z); let m = 0; for (const [a, b] of [[.8, 0], [-.8, 0], [0, .8], [0, -.8]]) m = Math.max(m, Math.abs(w.height(x + a, z + b) - y)); return m; };
/** 4-m-Raster aller Gleise: dort wird nichts abgestellt */
async function gleisraster(rail) { const m = new Set(); let k_ = 0; for (const l of rail?.lines ?? []) { if (++k_ % 20 === 0) await new Promise((f) => setTimeout(f, 0)); const p = l.p; for (let i = 3; i < p.length; i += 3) { const n = Math.ceil(Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]) / 2); for (let k = 0; k <= n; k++) { const x = misch(p[i - 3], p[i], k / n), z = misch(p[i - 1], p[i + 2], k / n); for (const [a, b] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) m.add(Math.floor((x + a) / 4) * 65536 + Math.floor((z + b) / 4)); } } } return m; }
/** Was in der Stadt herumsteht: Räder an Bahnhöfen, Schulen, Läden, E-Scooter rund um Altstadt und Hauptbahnhof, dazu ein paar Lastenräder, Mopeds und Motorräder */
async function plaetze(ctx, D) {
  const F = 'fahrrad', E = 'escooter', L = 'lastenrad', M_ = 'spatzl', K = 'motorrad', r = (x, z, ...typen) => D.reihe({ x, z, typen }); D.gleise = await gleisraster(ctx.world.rail);
  r(1238, -146, F, F, F, F, F); r(1255, -228, F, F, E, E); r(1212, -96, E, E, E); r(1396, -126, K, M_); // Hauptbahnhof, Busbahnhof, P+R
  r(-190, 268, F, F, F, E); r(-575, 2606, F, F, F); r(-3222, -596, F, F, F); r(3462, -556, F, F); // Haltepunkte
  r(28, -26, F, F, L); r(-14, 24, E, E); r(-352, 22, E, E, F); r(-385, -36, F, F, E); r(212, 88, F, F, F); r(318, 104, F, F, F, F); r(478, 122, F, F, E); r(232, -84, F, L); r(-76, 178, F, E); r(36, -206, F, F, L, E, E); // Altstadt
  r(69, -470, F, F, E); r(471, -138, F, F, F, F); r(237, -350, F, F, F); r(1012, -1052, F, F, F, F); r(1151, -660, F, F, F); r(-3252, -260, F, F, F); r(860, -404, F, F, E); // Rathaus, Schulen, Krankenhaus
  r(1490, -1488, F, F, L); r(452, -1620, F, F, K); r(-3107, -618, F, F, L); r(-1129, 30, F, F); r(-748, -762, F, F); r(121, 246, F, F, M_); r(1077, 470, K, F); // Läden, Stadion, Boote
  r(-247, 1056, F, F, L); r(46, 1190, F, F, M_); r(-2023, 356, F, F); r(-1744, 292, F, L); r(-1806, -1940, F, F); r(-2030, -3760, F, F, M_); r(-190, -300, F, F); r(614, -1450, K); r(-3634, -1176, F, F, F, K); r(590, 640, F, E); r(-20, 2610, F, F);
}

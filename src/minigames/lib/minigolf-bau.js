// Baukasten für Minigolfbahnen: legt Rollflächen, Banden und Kulissen an und trägt dieselben Maße in die Physik (Bahn) ein, damit Bild und Stoß übereinstimmen.
// kopflos = nur Physik (Bot, Node). Alle Farben stecken in den Eckpunkten, je Bahn bleiben so nur eine Handvoll Zeichenaufrufe.
import * as THREE from 'three';
import { CUP, innen, smooth } from './minigolf-physik.js';
const D = new THREE.Object3D(), C = new THREE.Color(), V = new THREE.Vector3(), { hypot, min, max, abs, PI } = Math;
/** Dachfarben aus minigolf-bahnen.js: darauf darf im Winter Schnee liegen */
const DAECHER = new Set(['#8d4632', '#3b434b', '#6fa390', '#a9573c']);
export const farbe = (f, k = 1) => { C.set(f); return [C.r * k, C.g * k, C.b * k]; };

// ---------------------------------------------------------------- Stoffe
export function stoffe() {
  const zeit = { value: 0 }, loecher = { value: Array.from({ length: 9 }, () => new THREE.Vector3(1e6, 0, 1e6)) };
  const korn = (m, k, loch) => { m.onBeforeCompile = (s) => { s.uniforms.uL = loecher; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMg;').replace('#include <project_vertex>', '#include <project_vertex>\nvMg = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMg; uniform vec3 uL[9];
float mgH(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float mgN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(mgH(i), mgH(i+vec3(1,0,0)), f.x), mix(mgH(i+vec3(0,1,0)), mgH(i+vec3(1,1,0)), f.x), f.y), mix(mix(mgH(i+vec3(0,0,1)), mgH(i+vec3(1,0,1)), f.x), mix(mgH(i+vec3(0,1,1)), mgH(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${loch ? `for (int i = 0; i < 9; i++) if (distance(vMg.xz, uL[i].xz) < ${CUP.toFixed(3)}) discard;` : ''}
{ vec3 q = vec3(mod(vMg.x, 512.), vMg.y, mod(vMg.z, 512.)); float n = mgN(q * ${loch ? '110.' : '34.'}) * .6 + mgN(q * 5.) * .4; diffuseColor.rgb *= 1. + (n - .5) * ${k.toFixed(2)}; }`); }; m.customProgramCacheKey = () => 'mg' + k + (loch ? 'L' : ''); return m; };
  const gefegt = (m) => { m.defines = { ...m.defines, BEWEGT: '' }; return m; }, std = (o) => gefegt(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, ...o })); // Winter: Horst hat gefegt, auf den Bahnen liegt kein Schnee (gfx/welt.js). Nur Dächer und Umgebung behalten ihn (Stoff dach)
  const S = {
    filz: korn(std({ roughness: .97 }), .34, true), matt: korn(std({}), .16), dach: korn(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 }), .16), glanz: std({ roughness: .3, metalness: .35 }), glut: new THREE.MeshBasicMaterial({ vertexColors: true }),
    glas: std({ roughness: .06, transparent: true, opacity: .26, depthWrite: false }), dunkel: std({ roughness: 1, side: THREE.DoubleSide }),
    wasser: gefegt(new THREE.MeshStandardMaterial({ color: '#3f7f86', roughness: .12, metalness: .05, transparent: true, opacity: .84 })),
  };
  S.wasser.onBeforeCompile = (s) => { s.uniforms.uZ = zeit; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMg;').replace('#include <project_vertex>', '#include <project_vertex>\nvMg = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMg; uniform float uZ;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec2 p = mod(vMg.xz, 512.) * 5.; vec2 g = vec2(cos(p.x * 1.3 + uZ * 1.7) + cos(p.x * .7 - p.y * 1.1 + uZ * 1.2), cos(p.y * 1.5 - uZ * 1.4) + cos(p.y * .8 + p.x * .9 - uZ)) * .09; normal = normalize((viewMatrix * vec4(normalize(vec3(g.x, 1., g.y)), 0.)).xyz); }`); };
  return Object.assign(S, { zeit, loecher, dispose() { for (const m of Object.values(S)) if (m?.isMaterial) { m.map?.dispose(); m.dispose(); } } });
}

// ---------------------------------------------------------------- Satz: sammelt Teile, fügt sie am Ende je Stoff zusammen
export class Satz {
  constructor(kopflos) { this.kopflos = kopflos; this.t = {}; this.g = new THREE.Group(); this.ao = null; }
  /** beliebige Geometrie; o: {ry, rx, rz, sx, sy, sz, s: Stoff, roh: Farben nicht abdunkeln} ; f: Farbe oder (x,y,z,nx,ny,nz)->[r,g,b] */
  geo(g, x, y, z, f, o = {}) {
    if (this.kopflos) return this; D.position.set(x, y, z); D.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ'); D.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1); D.updateMatrix(); g.applyMatrix4(D.matrix);
    const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), fn = typeof f === 'function' ? f : null, q = fn ? null : farbe(f); g.computeBoundingBox(); const y0 = g.boundingBox.min.y, h = Math.max(.02, Math.min(.5, g.boundingBox.max.y - y0)), fuss = o.roh || o.s === 'glut' || y0 > .5 ? 1 : .74;
    for (let i = 0; i < p.count; i++) { const e = fn ? fn(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)) : q, k = fuss + (1 - fuss) * smooth(0, h, p.getY(i) - y0); c[i * 3] = e[0] * k; c[i * 3 + 1] = e[1] * k; c[i * 3 + 2] = e[2] * k; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); (this.t[o.s ?? (DAECHER.has(f) ? 'dach' : 'matt')] ??= []).push(g); return this;
  }
  /** Kiste, y = Unterkante; o.fase bricht die oberen Kanten */
  kiste(w, h, d, x, y, z, f, o = {}) { if (this.kopflos) return this; const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); if (o.oben != null) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > h / 2) { p.setX(i, p.getX(i) * o.oben); p.setZ(i, p.getZ(i) * (o.obenZ ?? o.oben)); } g.computeVertexNormals(); } return this.geo(g, x, y, z, f, o); }
  zyl(r1, r0, h, x, y, z, f, o = {}) { if (this.kopflos) return this; return this.geo(new THREE.CylinderGeometry(r1, r0, h, o.seg ?? 16, 1, !!o.offen).translate(0, h / 2, 0), x, y, z, f, o); }
  kegel(r, h, x, y, z, f, o = {}) { return this.zyl(.001, r, h, x, y, z, f, { seg: 12, ...o }); }
  kugel(r, x, y, z, f, o = {}) { if (this.kopflos) return this; return this.geo(new THREE.SphereGeometry(r, o.seg ?? 16, o.seg2 ?? 12), x, y, z, f, o); }
  ring(r, t, x, y, z, f, o = {}) { if (this.kopflos) return this; return this.geo(new THREE.TorusGeometry(r, t, o.seg2 ?? 6, o.seg ?? 24, o.bogen ?? PI * 2), x, y, z, f, o); }
  /** Drehkörper aus [[r,y],…] */
  dreh(p, x, y, z, f, o = {}) { if (this.kopflos) return this; return this.geo(new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(Math.max(r, .0005), h)), o.seg ?? 20), x, y, z, f, o); }
  /** Platte aus einem Umriss [x,y,…] in der xy-Ebene, Dicke d (mittig um z), löcher = weitere Umrisse */
  platte(p, d, x, y, z, f, o = {}) { if (this.kopflos) return this; const v = (a) => { const r = []; for (let i = 0; i < a.length; i += 2) r.push(new THREE.Vector2(a[i], a[i + 1])); return r; }, s = new THREE.Shape(v(p)); for (const l of o.loecher ?? []) s.holes.push(new THREE.Path(v(l))); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -d / 2); return this.geo(g, x, y, z, f, o); }
  /** Schlauch durch Punkte */
  schlauch(p, r, f, o = {}) { if (this.kopflos) return this; const k = p.length > 60 ? p.filter((_, i) => i % 4 === 0 || i === p.length - 1) : p, c = new THREE.CatmullRomCurve3(k.map((q) => new THREE.Vector3(...q)), !!o.zu, 'centripetal'); return this.geo(new THREE.TubeGeometry(c, o.teile ?? k.length * 2, r, o.seg ?? 10, !!o.zu), 0, 0, 0, f, o); }
  stab(a, b, r, f, o = {}) { if (this.kopflos) return this; const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CylinderGeometry(o.r1 ?? r, r, l, o.seg ?? 8).translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), V.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize())); return this.geo(g, a[0], a[1], a[2], f, o); }
  /** Netz über (u,v) in 0..1: fn -> [x,y,z] */
  gitter(fn, nu, nv, f, o = {}) { if (this.kopflos) return this; const p = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...fn(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; o.um ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return this.geo(g, 0, 0, 0, f, o); }
  fertig(S, schatten = true) { for (const [s, l] of Object.entries(this.t)) { const m = new THREE.Mesh(fuege(l), S[s]); m.castShadow = schatten && s !== 'glas' && s !== 'filz' && s !== 'glut' && s !== 'wasser'; m.receiveShadow = s !== 'glut'; if (s === 'glas') m.renderOrder = 3; if (s === 'wasser') m.renderOrder = 1; m.name = s; this.g.add(m); } this.t = {}; return this.g; }
}
/** zusammenfügen: Lage, Normale, Farbe */
function fuege(l) { let n = 0, k = 0; for (const g of l) { n += g.attributes.position.count; k += g.index ? g.index.count : g.attributes.position.count; } const P = new Float32Array(n * 3), N = new Float32Array(n * 3), F = new Float32Array(n * 3), I = n > 65535 ? new Uint32Array(k) : new Uint16Array(k); let a = 0, b = 0; for (const g of l) { const c = g.attributes.position.count; P.set(g.attributes.position.array, a * 3); N.set(g.attributes.normal.array, a * 3); F.set(g.attributes.color.array, a * 3); if (g.index) for (let i = 0; i < g.index.count; i++) I[b++] = g.index.array[i] + a; else for (let i = 0; i < c; i++) I[b++] = a + i; a += c; g.dispose(); } const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('color', new THREE.BufferAttribute(F, 3)); r.setIndex(new THREE.BufferAttribute(I, 1)); return r; }

// ---------------------------------------------------------------- Bahnbau
const flaeche2 = (p) => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return a / 2; };
export class Bau extends Satz {
  constructor(B, kopflos) { super(kopflos); this.B = B; this.filze = []; this.gruppen = []; this.hoch = []; this.bild = []; }
  /** bewegliche Untergruppe */
  teil() { const s = new Satz(this.kopflos); this.gruppen.push(s); return s; }
  /** Rollfläche mit Umriss [x,z,…]; Bande an allen Kanten außer offen:[Kantennummern]. h Zahl oder h(x,z) */
  filz(pts, o = {}) {
    if (flaeche2(pts) < 0) { const q = []; for (let i = pts.length - 2; i >= 0; i -= 2) q.push(pts[i], pts[i + 1]); const n = pts.length / 2; if (o.offen) o.offen = o.offen.map((k) => (n - 2 - k + n) % n); pts = q; } // Umlauf vereinheitlichen
    const f = this.B.flaeche({ pts, h: o.h, fr: o.fr, art: o.art, v: o.v, e: o.e }); this.filze.push({ f, pts, o }); const n = pts.length / 2, offen = new Set(o.offen ?? []); if (o.rand === false) for (let i = 0; i < n; i++) offen.add(i);
    let start = 0; if (offen.size) while (!offen.has((start + n - 1) % n)) start++;
    for (let i = 0; i < n;) { const k = (start + i) % n; if (offen.has(k)) { const a = [pts[k * 2], pts[k * 2 + 1], pts[(k * 2 + 2) % pts.length], pts[(k * 2 + 3) % pts.length]]; if (o.kante !== false) this.schuerze(a, f.h, o); i++; continue; } const l = [pts[k * 2], pts[k * 2 + 1]]; while (i < n && !offen.has((start + i) % n)) { const j = (start + i + 1) % n; l.push(pts[j * 2], pts[j * 2 + 1]); i++; } this.bande(l, { h: f.h, zu: !offen.size, ...o.bande }); }
    return f;
  }
  /** Bande außen an einer Linie [x,z,…] (Innenseite in Laufrichtung links gesehen von oben = bei filz-Umlauf). o: {h, hoch, dick, farbe, zu, e, unten} */
  bande(l, o = {}) {
    const t = o.dick ?? .1, H = o.hoch ?? .15, h = typeof o.h === 'function' ? o.h : () => o.h ?? 0, fein = teile(l, o.zu, o.fein ?? .3, h), M = gehrung(fein, o.zu, t / 2), n = fein.length / 2, m = o.zu ? n : n - 1;
    // Physik: gerade Stücke zusammengefasst, solange die Höhe linear bleibt
    for (let i = 0; i < m; i++) { const j = (i + 1) % n, a = h(fein[i * 2], fein[i * 2 + 1]), b = h(fein[j * 2], fein[j * 2 + 1]); this.B.wand({ x0: M[i * 2], z0: M[i * 2 + 1], x1: M[j * 2], z1: M[j * 2 + 1], a0: a - .35, a1: b - .35, b0: a + H, b1: b + H, t: t / 2, e: o.e, art: o.art }); }
    if (!this.kopflos) this.leiste(fein, o.zu, [[0, -.02], [0, H - .018], [.018, H], [t - .018, H], [t, H - .018], [t, null]], h, o.unten ?? this.B.boden - .5, o.farbe ?? '#e9e3d3', o); return this;
  }
  /** Stirnseite an offenen Kanten */
  schuerze(l, h, o = {}) { if (!this.kopflos) this.leiste(teile(l, false, .3, h), false, [[0, 0], [.001, null]], h, o.unten ?? this.B.boden - .5, o.stirn ?? '#b9b1a0', o.bande ?? {}); }
  /** Profil [[außen, hoch|null = unten],…] entlang einer Linie ziehen */
  leiste(p, zu, prof, h, unten, f, o = {}) {
    const n = p.length / 2, off = prof.map(([d]) => d ? gehrung(p, zu, d) : p), pos = [], nor = [], ix = [], seg = zu ? n : n - 1, dir = (i) => { const a = i % n, b = (i + 1) % n, x = p[b * 2] - p[a * 2], z = p[b * 2 + 1] - p[a * 2 + 1], l = hypot(x, z) || 1; return [z / l, -x / l]; };
    for (let i = 0; i < seg; i++) { const j = (i + 1) % n, d = dir(i), pr = i || zu ? dir((i - 1 + seg) % seg) : d, nx = i < seg - 1 || zu ? dir((i + 1) % seg) : d, mit = (q) => q[0] * d[0] + q[1] * d[1] > .85 ? [(q[0] + d[0]) / 2, (q[1] + d[1]) / 2] : d, da = mit(pr), db = mit(nx), ya = h(p[i * 2], p[i * 2 + 1]), yb = h(p[j * 2], p[j * 2 + 1]);
      for (let k = 0; k < prof.length - 1; k++) { const A = prof[k], E = prof[k + 1], y = (q, b) => q[1] == null ? unten : b + q[1], a0 = y(A, ya), a1 = y(E, ya), b0 = y(A, yb), b1 = y(E, yb), dd = E[0] - A[0], dh = a1 - a0, l = hypot(dd, dh) || 1, up = dd / l, aus = -dh / l, v = pos.length / 3;
        pos.push(off[k][i * 2], a0, off[k][i * 2 + 1], off[k][j * 2], b0, off[k][j * 2 + 1], off[k + 1][i * 2], a1, off[k + 1][i * 2 + 1], off[k + 1][j * 2], b1, off[k + 1][j * 2 + 1]); for (const q of [da, db, da, db]) nor.push(q[0] * aus, up, q[1] * aus); ix.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } }
    if (!zu) for (const [i, s] of [[0, -1], [n - 1, 1]]) { const d = dir(Math.min(i, n - 2)), v = pos.length / 3, y = h(p[i * 2], p[i * 2 + 1]), w = [d[1] * -s, d[0] * s]; for (let k = 0; k < prof.length; k++) { pos.push(off[k][i * 2], prof[k][1] == null ? unten : y + prof[k][1], off[k][i * 2 + 1]); nor.push(w[0], 0, w[1]); } for (let k = 1; k < prof.length - 1; k++) s < 0 ? ix.push(v, v + k, v + k + 1) : ix.push(v, v + k + 1, v + k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); const c = farbe(f), u = farbe(o.sockel ?? '#8d8577'); this.geo(g, 0, 0, 0, (x, y, z, a, b) => { if (y <= unten + .01) return u.map((v) => v * .7); return b > .5 ? c.map((v) => v * 1.06) : c; }, { roh: true, s: o.stoff });
  }
  loch(x, z, o = {}) { const y = this.B.hoehe(x, z); this.B.loch = { x, z, y }; if (this.kopflos) return; this.zyl(CUP, CUP, .2, x, y - .2, z, (a, b) => farbe('#3a3d3f', .35 + .65 * smooth(-.2, 0, b - y)), { s: 'dunkel', offen: true, seg: 28, roh: true }).zyl(CUP, CUP, .004, x, y - .2, z, '#1c1d1f', { roh: true }).ring(CUP + .006, .008, x, y + .002, z, '#f4f1e8', { rx: PI / 2, seg: 32, seg2: 5, s: 'glanz' }); }
  /** Filzflächen am Schluss vernetzen: erst dann stehen alle Hindernisse für den Schatten in den Ecken fest */
  fertig(S) {
    if (this.kopflos) return this.g; const B = this.B; B.stelle(0);
    const nah = (x, y, z) => { let d = .5; for (const w of B.waende) { if (w.b0 < y + .04 && w.b1 < y + .04 || min(w.a0, w.a1) > y + .3) continue; const u = min(1, max(0, ((x - w.x0) * w.dx + (z - w.z0) * w.dz) / w.l2)); d = min(d, hypot(x - w.x0 - w.dx * u, z - w.z0 - w.dz * u) - w.t); } for (const p of B.pfosten) if (!p.set && p.y0 < y + .3 && p.y1 > y + .04) d = min(d, hypot(x - p.x, z - p.z) - p.r); for (const k of B.kuppeln) if (!k.set && k.y - k.r < y + .3) d = min(d, hypot(x - k.x, z - k.z) - k.r * .8); for (const k of B.kaesten) if (!k.set && k.y - k.hy < y + .3) { const c = Math.cos(k.yaw), s = Math.sin(k.yaw), a = x - k.x, b = z - k.z; d = min(d, hypot(max(0, abs(a * c - b * s) - k.hx), max(0, abs(a * s + b * c) - k.hz))); } return max(0, d); };
    this.nah = nah;
    for (const { f, pts, o } of this.filze) { if (o.unsichtbar) continue; const g = netz(pts, f.h, o.res ?? (f.eben ? .16 : .11), f.eben), a = farbe(o.farbe ?? '#4c8f4a'), b = o.farbe2 ? farbe(o.farbe2) : a.map((v) => v * .92), m = o.muster ?? ((x, z) => (Math.floor(z / .55) & 1 ? 1 : 0)); this.geo(g, 0, o.dy ?? 0, 0, (x, y, z) => { const t = m(x, z, y), k = .62 + .38 * smooth(-.03, .26, nah(x, y, z)); return [0, 1, 2].map((i) => (Array.isArray(t) ? t[i] : a[i] + (b[i] - a[i]) * t) * k); }, { s: o.s ?? 'filz', roh: true }); }
    super.fertig(S); for (const s of this.gruppen) { s.fertig(S); this.g.add(s.g); } return this.g;
  }
}
/** Linie in kurze Stücke teilen, wo die Höhe nicht gerade verläuft */
function teile(l, zu, s, h) { const n = l.length / 2, out = [], m = zu ? n : n - 1; for (let i = 0; i < m; i++) { const j = (i + 1) % n, x = l[i * 2], z = l[i * 2 + 1], X = l[j * 2], Z = l[j * 2 + 1], L = hypot(X - x, Z - z), a = h(x, z), b = h(X, Z); let krumm = false; for (let q = 1; q < 8; q++) if (abs(h(x + (X - x) * q / 8, z + (Z - z) * q / 8) - a - (b - a) * q / 8) > .003) krumm = true; const k = krumm ? Math.ceil(L / Math.min(s, .16)) : 1; for (let q = 0; q < k; q++) out.push(x + (X - x) * q / k, z + (Z - z) * q / k); } if (!zu) out.push(l[l.length - 2], l[l.length - 1]); return out; }
/** Linie um d nach außen versetzen (Gehrung) */
export function gehrung(p, zu, d) { const n = p.length / 2, out = []; for (let i = 0; i < n; i++) { const a = zu ? (i - 1 + n) % n : max(0, i - 1), b = zu ? (i + 1) % n : min(n - 1, i + 1); let ux = p[i * 2] - p[a * 2], uz = p[i * 2 + 1] - p[a * 2 + 1], vx = p[b * 2] - p[i * 2], vz = p[b * 2 + 1] - p[i * 2 + 1]; const l = hypot(ux, uz), m = hypot(vx, vz); if (l < 1e-6) { ux = vx / m; uz = vz / m; } else { ux /= l; uz /= l; } if (m < 1e-6) { vx = ux; vz = uz; } else { vx /= m; vz /= m; } let nx = uz + vz, nz = -ux - vx; const q = hypot(nx, nz); if (q < 1e-3) { nx = uz; nz = -ux; } else { nx /= q; nz /= q; } const k = max(.34, nx * uz - nz * ux); out.push(p[i * 2] + nx * d / k, p[i * 2 + 1] + nz * d / k); } return out; }
/** Fläche mit Rasterweite r vernetzen, Umriss genau */
export function netz(p, h, r, eben) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = min(x0, p[i]); x1 = max(x1, p[i]); z0 = min(z0, p[i + 1]); z1 = max(z1, p[i + 1]); } const nx = Math.ceil((x1 - x0) / r), nz = Math.ceil((z1 - z0) / r), sx = (x1 - x0) / nx, sz = (z1 - z0) / nz, pos = [], nor = [], ix = [], idx = new Map();
  const ecke = (x, z) => { const k = Math.round(x * 2e3) * 1e6 + Math.round(z * 2e3); if (idx.has(k)) return idx.get(k); const i = pos.length / 3; pos.push(x, h(x, z), z); if (eben) nor.push(0, 1, 0); else { const e = .02, a = (h(x + e, z) - h(x - e, z)) / (2 * e), b = (h(x, z + e) - h(x, z - e)) / (2 * e), l = 1 / Math.sqrt(1 + a * a + b * b); nor.push(-a * l, l, -b * l); } idx.set(k, i); return i; };
  const cut = (q, a, v, s) => { const o = []; for (let i = 0; i < q.length; i++) { const u = q[i], w = q[(i + 1) % q.length], A = (u[a] - v) * s >= -1e-9, E = (w[a] - v) * s >= -1e-9; if (A) o.push(u); if (A !== E) { const t = (v - u[a]) / (w[a] - u[a]); o.push([u[0] + (w[0] - u[0]) * t, u[1] + (w[1] - u[1]) * t]); } } return o; };
  const P = []; for (let i = 0; i < p.length; i += 2) P.push([p[i], p[i + 1]]);
  for (let i = 0; i < nx; i++) { const a = x0 + i * sx, b = a + sx, S = cut(cut(P, 0, a, 1), 0, b, -1); if (S.length < 3) continue; for (let j = 0; j < nz; j++) { const c = z0 + j * sz, d = c + sz; const Q = cut(cut(S, 1, c, 1), 1, d, -1).filter((v, k, l) => { const w = l[(k + 1) % l.length]; return hypot(v[0] - w[0], v[1] - w[1]) > 1e-4; }); if (Q.length < 3) continue;
    for (const [e, f, g] of THREE.ShapeUtils.triangulateShape(Q.map((v) => new THREE.Vector2(v[0], v[1])), [])) { const A = Q[e], E = Q[f], F = Q[g], w = (E[0] - A[0]) * (F[1] - A[1]) - (E[1] - A[1]) * (F[0] - A[0]); if (abs(w) < 1e-9) continue; const u = ecke(...A), v = ecke(...E), t = ecke(...F); w > 0 ? ix.push(u, t, v) : ix.push(u, v, t); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); return g;
}
/** Vieleck/Kreis als [x,z,…] */
export const kreis = (x, z, r, n = 40, r2 = r) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * PI * 2), z + r2 * Math.sin(i / n * PI * 2)]).flat();
/** geschlossene weiche Kurve durch Punkte [[x,z],…] */
export const weich = (p, n = 64) => new THREE.CatmullRomCurve3(p.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'catmullrom', .5).getPoints(n).slice(0, -1).flatMap((v) => [v.x, v.z]);
export { innen, smooth };

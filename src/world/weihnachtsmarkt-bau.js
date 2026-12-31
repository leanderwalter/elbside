// Werkbank für den Weihnachtsmarkt: eigener Texturatlas, zwei Materialien und die Klasse Bau, die alles in wenige Netze sammelt.
// Teile: 'grob' (Hütten, Bühne … wirft Schatten), 'fein' (Waren, Lämpchen, nur in der Nähe), 'cut' (Zweige mit Löchern), 'weit' (Lichterketten, von überall zu sehen), 'bewegt' (dreht sich oder klappt zu). grob, fein und cut gibt es je Feld (West, Mitte, Ost).
// Warmes Licht ist gemalt, es gibt keine neuen Lampen: b.gruppe(fn) rechnet für jede Ecke aus, was die mit b.lampe() gesetzten Lichter der Gruppe dort treffen. Der Shader malt es im Dunkeln auf.
// Ecken: aCol Farbe, aMat (Rauheit, Glühen, gemaltes Licht, Verdeckung), aBew (Achse 1..3, Tempo, Phase, Hub), aDel (Weg zwischen offen und zu).
import * as THREE from 'three';
import { Kit, rng } from './furniture-kit.js';
import { fest } from '../gfx/sicht.js';
import { klein } from '../core/sparen.js';

/** gemeinsame Uniforms: uAn Licht an 0..1, uBaum Lichter am großen Baum 0..1, uDunkel 0..1, uZu Läden zu 0..1, uDreh je Achse (x, z, Winkel, Zeit), uZeit */
export const UM = { uAn: { value: 1 }, uBaum: { value: 1 }, uDunkel: { value: 0 }, uZu: { value: 0 }, uZeit: { value: 0 }, uDreh: { value: Array.from({ length: 3 }, () => new THREE.Vector4()) } };
export const ATLAS = 2048;

const VK = /* glsl */`
attribute vec4 aBew; attribute vec3 aDel; uniform float uZu, uZeit, uAn, uBaum; uniform vec4 uDreh[ 3 ];
#ifndef NUR_TIEFE
attribute vec3 aCol; attribute vec4 aMat; varying vec3 vCol; varying vec4 vMatz;
#endif
vec3 marktLage( vec3 p ) { p += aDel * uZu; int k = int( aBew.x + .5 ); if ( k > 0 ) { vec4 d = uDreh[ k - 1 ]; float w = d.z * aBew.y, c = cos( w ), s = sin( w ); vec2 q = p.xz - d.xy; p = vec3( d.x + q.x * c + q.y * s, p.y + sin( d.w + aBew.z ) * aBew.w, d.y - q.x * s + q.y * c ); } return p; }
vec3 marktNormale( vec3 n ) { int k = int( aBew.x + .5 ); if ( k > 0 ) { float w = uDreh[ k - 1 ].z * aBew.y, c = cos( w ), s = sin( w ); n = vec3( n.x * c + n.z * s, n.y, - n.x * s + n.z * c ); } return n; }
`;
function patch(sh, tiefe) {
  Object.assign(sh.uniforms, UM); let v = sh.vertexShader.replace('#include <common>', '#include <common>' + VK).replace('#include <begin_vertex>', 'vec3 transformed = marktLage( position );');
  if (!tiefe) v = v.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = marktNormale( normal );').replace('#include <uv_vertex>', `#include <uv_vertex>
    vCol = aCol * ( aCol * ( aCol * .305306011 + .682171111 ) + .012522878 ); vMatz = aMat; if ( aMat.y > .02 ) vMatz.y *= ( .84 + .16 * sin( uZeit * 2.3 + dot( position, vec3( 7.1, 13.3, 11.7 ) ) ) ) * ( aMat.y > .995 ? 1. : aMat.y > .97 ? uBaum : uAn );`);
  sh.vertexShader = v; if (tiefe) return;
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol; varying vec4 vMatz; uniform float uAn, uDunkel;')
    .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vCol * mix( .34, 1., vMatz.w );')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMatz.x;')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3( 1., .6, .28 ) * vMatz.z * vMatz.z * uAn * mix( .55, 3., uDunkel ) + ( vCol * .75 + diffuseColor.rgb * .25 ) * vMatz.y * mix( .9, 3.6, uDunkel );');
}
let MT = null;
/** Materialien, einmal je Sitzung (die Programme bleiben übersetzt, der Atlas wird je Aufbau neu gemalt) */
export function stoffe() {
  if (MT) return MT; const neu = (o, k) => { const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o }); m.defines = { ...m.defines, TROCKEN: '' }; m.onBeforeCompile = (s) => patch(s, false); m.customProgramCacheKey = () => 'weihnachtsmarkt' + k; m.name = 'weihnachtsmarkt' + k; return m; };
  const tiefe = new THREE.MeshDepthMaterial(); tiefe.defines = { NUR_TIEFE: 1 }; tiefe.onBeforeCompile = (s) => patch(s, true); tiefe.customProgramCacheKey = () => 'weihnachtsmarktTiefe';
  return MT = { fest: neu({}, ''), cut: neu({ alphaTest: .42, side: THREE.DoubleSide }, 'Zweig'), tiefe };
}

const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), eu = new THREE.Euler(), a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), v = new THREE.Vector3(), nm = new THREE.Matrix3(), hexe = new Map();
const rgb = (h) => { let c = hexe.get(h); if (!c) { const n = parseInt(h.slice(1), 16); hexe.set(h, c = [n >> 16, n >> 8 & 255, n & 255]); } return c; };
const teil = () => ({ p: [], n: [], c: [], m: [], u: [], i: [], b: [], d: [] });
const K8 = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));

export class Bau extends Kit {
  /** felder: aus dem Atlas, Name -> [x, y, b, h] */
  constructor(felder, saat = 5) { super(saat); this.F = felder; this.T = {}; this.feld = this.feldF = 0; this.ziel = 'grob'; this.bew = null; this.del = null; this.boden = null; this.L = null; this.birnen = []; this.kreise = []; this.dampf = []; this.stuecke = []; this.r = rng(saat * 31 + 7); }
  get P() { const k = this.ziel === 'bewegt' || this.ziel === 'weit' ? this.ziel : this.ziel === 'fein' ? 'fein' + this.feldF : this.ziel + this.feld; return this.T[k] ??= teil(); }
  in(ziel, fn) { const z = this.ziel; this.ziel = ziel; fn(this); this.ziel = z; return this; }
  /** Weltpunkt eines lokalen Punkts */
  welt(x, y, z) { return v.set(x, y, z).applyMatrix4(this.stack.at(-1)).toArray(); }
  /** o wie im Baukasten der Stadtmöbel, dazu ao 0..1 (Verdeckung), g Glühen, tex Feld im Atlas (sonst Muster 'glatt'), uv: true = ganzes Bild */
  geo(g, o = {}) {
    const P = this.P, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, base = P.p.length / 3, c = rgb(o.c ?? '#ffffff');
    m4.compose(a1.set(o.x ?? 0, o.y ?? 0, o.z ?? 0), q4.setFromEuler(eu.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), a2.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1)).premultiply(this.stack.at(-1)); nm.getNormalMatrix(m4);
    const f = this.F[o.uv && o.uv !== true ? o.uv : o.tex ?? 'glatt'] ?? this.F.glatt, bild = !!o.uv, pad = bild ? 2 : 6, W = f[2] - pad * 2, H = f[3] - pad * 2, mpp = (o.sm ?? 2) / f[2], oa = this.rnd(), ob = this.rnd(), dim = o.dim; let su = 1, sv = 1, u0 = 0, v0 = 0;
    if (!bild && dim) { su = Math.min(1, dim[0] / mpp / W); sv = Math.min(1, dim[1] / mpp / H); u0 = oa * (1 - su); v0 = ob * (1 - sv); }
    const mr = K8(o.r ?? .85), mg = K8(o.g ?? 0), ao = o.ao ?? 1, B = this.bew, D = this.ziel === 'bewegt';
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k).applyMatrix4(m4); const y = v.y; P.p.push(v.x, v.y, v.z); v.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize(); P.n.push(v.x, v.y, v.z); P.c.push(c[0], c[1], c[2], 255);
      const h = this.boden == null ? 1 : .55 + .45 * Math.min(1, Math.max(0, (y - this.boden) / .7)); P.m.push(mr, mg, 0, K8(ao * h));
      const a = uv ? uv.getX(k) : 0, b = uv ? uv.getY(k) : 0, uw = o.uw; P.u.push((f[0] + pad + (u0 + (uw ? uw[0] + a * (uw[1] - uw[0]) : a) * su) * W) / ATLAS, 1 - (f[1] + pad + (1 - v0 - (uw?.[2] != null ? uw[2] + b * (uw[3] - uw[2]) : b) * sv) * H) / ATLAS);
      if (D) { if (B) P.b.push(B[0], B[1] ?? 1, B[2] ?? 0, B[3] ?? 0); else P.b.push(0, 0, 0, 0); P.d.push(0, 0, 0); }
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) P.i.push(base + g.index.getX(k)); else for (let k = 0; k < pos.count; k++) P.i.push(base + k);
    g.dispose?.(); return this;
  }
  /** gemaltes Licht: Ort in der Gruppe, Stärke, Reichweite in m */
  lampe(x, y, z, k = 1, r = 2.2) { this.L?.push([...this.welt(x, y, z), k, r]); return this; }
  /** Gruppe: danach sind die Lampen auf alle ihre Ecken gemalt. Gibt die Lage in den Netzen zurück (zum Ausblenden) */
  gruppe(fn, name = null) {
    const L0 = this.L, ab = new Map(Object.entries(this.T).map(([k, t]) => [k, t.p.length / 3])); this.L = []; fn(this); const L = this.L, teile = [];
    for (const [k, t] of Object.entries(this.T)) { const a = ab.get(k) ?? 0, e = t.p.length / 3; if (e === a) continue; teile.push([k, a, e]);
      if (L.length) for (let i = a; i < e; i++) { const x = t.p[i * 3], y = t.p[i * 3 + 1], z = t.p[i * 3 + 2], nx = t.n[i * 3], ny = t.n[i * 3 + 1], nz = t.n[i * 3 + 2]; let s = t.m[i * 4 + 2] / 255; s *= s; for (const l of L) { const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) || .01, q = k.startsWith('cut') ? .7 : (nx * dx + ny * dy + nz * dz) / d; if (q > 0) s += l[3] * q / (1 + d2 / (l[4] * l[4]) * 3); } t.m[i * 4 + 2] = K8(Math.sqrt(Math.min(1, s))); } }
    this.L = L0; if (name) this.stuecke.push({ ...name, teile }); return teile;
  }
  /** Lämpchen: kleiner Oktaeder, dazu ein Lichtpunkt für die Nacht. art 0 orange, 1 weiß, 2 gelb */
  birne(x, y, z, o = {}) {
    const q = o.q ?? .045, c = o.c ?? '#ffd9a0', k = [[q, 0, 0], [0, 0, -q], [-q, 0, 0], [0, 0, q]], P = []; for (let i = 0; i < 4; i++) { const a = k[i], b = k[(i + 1) % 4]; P.push(...a, ...b, 0, q * 1.3, 0, ...b, ...a, 0, -q * 1.5, 0); } const z0 = this.ziel; if (z0 !== 'bewegt') this.ziel = o.ziel ?? 'fein'; this.tris(P, null, { x, y, z, c, g: o.g ?? .93, r: .5 }); this.ziel = z0;
    if (o.schein !== 0) this.birnen.push([...this.welt(x, y, z), o.schein ?? .34, o.art ?? 0, this.bew?.[0] ?? 0]); return this;
  }
  /** Lichtfleck am Boden */
  kreis(x, z, r, k = 1, art = 0) { const [a, , c] = this.welt(x, 0, z); this.kreise.push([a, c, r, k, art]); return this; }
  /** Dampf und Feuer: art 0 Dampf, 1 Rauch, 2 Flamme, 3 Funken */
  dunst(x, y, z, art = 0, n = 4, gr = 1) { this.dampf.push([...this.welt(x, y, z), art, n, gr]); return this; }
  /** Platte aus vier Ecken der Oberseite (von oben gegen den Uhrzeigersinn) mit Dicke nach unten */
  platte(A, B, C, D, dick, o = {}) {
    if ((B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]) < 0) [A, B, C, D] = [D, C, B, A];
    const u = (p) => [p[0], p[1] - dick, p[2]], [a, b, c, d] = [A, B, C, D].map(u); this.face(A, B, C, D, o); const s = { ...o, uv: undefined, tex: o.rand ?? 'glatt', c: o.randC ?? o.c }; this.face(d, c, b, a, { ...s, ao: (o.ao ?? 1) * .55 }); for (const [p, q, r, t] of [[A, a, b, B], [B, b, c, C], [C, c, d, D], [D, d, a, A]]) this.face(p, q, r, t, s); return this;
  }
  /** Schneedecke auf einer Dachfläche: A, B First (links, rechts von außen gesehen), C, D Traufe (rechts, links) */
  schnee(A, B, C, D, n = 6, dick = .13) {
    const G = [], R = this.r, mix = (p, q, t) => [0, 1, 2].map((i) => p[i] + (q[i] - p[i]) * t), rr = Array.from({ length: n + 1 }, () => R()), N = [(B[1] - A[1]) * (D[2] - A[2]) - (B[2] - A[2]) * (D[1] - A[1]), (B[2] - A[2]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[2] - A[2]), (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0])], l = Math.hypot(...N) || 1, sg = N[1] < 0 ? -1 : 1, nn = N.map((q) => q / l * sg);
    const Z = [[0, .5], [.12, 1], [.55, 1], [.9, .95], [1.035, .55], [1.03, -.12]]; for (const [t, h] of Z) for (let i = 0; i <= n; i++) { const e = i === 0 || i === n ? .55 : 1, s = t > .8 ? t + (rr[i] - .5) * .09 : t, p = mix(mix(A, B, i / n), mix(D, C, i / n), s), k = dick * h * (h > 0 ? e * (.78 + .44 * rr[(i * 3 + (t * 7 | 0)) % (n + 1)]) : 1); G.push([p[0] + nn[0] * k, p[1] + nn[1] * k, p[2] + nn[2] * k]); }
    const p = [], ix = [], m = n + 1; for (const g of G) p.push(...g); for (let j = 0; j + 1 < Z.length; j++) for (let i = 0; i < n; i++) { const a = j * m + i, b = a + 1, c = a + m, d = c + 1; ix.push(a, c, b, b, c, d); } for (const [i, q] of [[0, 1], [n, -1]]) for (let j = 0; j + 1 < Z.length; j++) { const a = p.length / 3, k0 = G[j * m + i], k1 = G[(j + 1) * m + i], u = (g) => g.map((w, c) => w - nn[c] * dick * .8), e = [0, 1, 2].map((c) => k1[c] - k0[c]), aus = [e[1] * -nn[2] + e[2] * nn[1], e[2] * -nn[0] + e[0] * nn[2], e[0] * -nn[1] + e[1] * nn[0]].reduce((s, w, c) => s + w * (A[c] - B[c]) * q, 0) > 0; p.push(...k0, ...k1, ...u(k1), ...u(k0)); aus === sg < 0 ? ix.push(a, a + 1, a + 2, a, a + 2, a + 3) : ix.push(a, a + 2, a + 1, a, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const uv = new Float32Array(p.length / 3 * 2).fill(.5); for (let j = 0; j < Z.length; j++) for (let i = 0; i <= n; i++) { uv[(j * m + i) * 2] = i / n; uv[(j * m + i) * 2 + 1] = j / (Z.length - 1); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(sg < 0 ? ix : ix.map((_, i, a) => a[i - i % 3 + 2 - i % 3])); g.computeVertexNormals(); return this.geo(g, { c: '#eef3fa', r: .9, tex: 'schnee', dim: [1.6, 1.6] });
  }
  /** Tannengirlande durch Punkte, mit Schleifen und Lämpchen */
  girlande(P, o = {}) {
    const n = P.length - 1, w = o.w ?? .17; this.in('cut', () => { for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), q = Math.hypot(b[0] - a[0], b[2] - a[2]) || .01, sx = -(b[2] - a[2]) / q * w * .8, sz = (b[0] - a[0]) / q * w * .8, uw = [i * .37 % .5, i * .37 % .5 + Math.min(.5, l / 1.6)]; this.face([a[0], a[1] - w, a[2]], [b[0], b[1] - w, b[2]], [b[0], b[1] + w * .8, b[2]], [a[0], a[1] + w * .8, a[2]], { uv: 'girlande', uw, r: .9 }); this.face([a[0] - sx, a[1] - .03, a[2] - sz], [b[0] - sx, b[1] - .03, b[2] - sz], [b[0] + sx, b[1] + .05, b[2] + sz], [a[0] + sx, a[1] + .05, a[2] + sz], { uv: 'girlande', uw, r: .9 }); } });
    const m = o.lichter ?? n * 2; for (let i = 0; i <= m; i++) { const t = i / m * n, k = Math.min(n - 1, t | 0), f = t - k, a = P[k], b = P[k + 1], c = o.farben ? o.farben[i % o.farben.length] : undefined; if (m) this.birne(a[0] + (b[0] - a[0]) * f + (this.r() - .5) * .05, a[1] + (b[1] - a[1]) * f - .05 + (this.r() - .5) * .1, a[2] + (b[2] - a[2]) * f + (o.vor ?? -.09), { c, schein: o.schein ?? .3, q: .026, ziel: o.ziel }); }
    if (o.schleifen) this.in('fein', () => { for (const i of o.schleifen) { const p = P[i]; this.schleife(p[0], p[1] - .02, p[2] + (o.vor ?? -.09) * 1.5); } }); return this;
  }
  schleife(x, y, z, c = '#c1272d', s = 1) { for (const k of [-1, 1]) { this.ball(.07 * s, 5, 4, { x: x + k * .075 * s, y: y + .01, z, c, sy: .75, sz: .5, rz: k * .4, r: .5 }); this.box(.035 * s, .16 * s, .012, { x: x + k * .04 * s, y: y - .15 * s, z, c, rz: k * .28, r: .5 }); } this.ball(.03 * s, 5, 4, { x, y, z: z - .02, c, r: .5 }); return this; }
  /** Netze bauen (Generator, je Schritt ein Netz). Ergebnis: { netze: [Mesh …], ort: Teil -> Netz } */
  *netze(stoff, schatten) {
    const ort = {}, netze = []; for (const [k, t] of Object.entries(this.T)) {
      const N = t.p.length / 3; if (!N) continue; const g = new THREE.BufferGeometry(), n = new Int8Array(N * 4), u = new Uint16Array(N * 2), f = (name, a, w, norm) => g.setAttribute(name, new THREE.BufferAttribute(a, w, norm)); for (let i = 0; i < N; i++) { for (let c = 0; c < 3; c++) n[i * 4 + c] = Math.round(t.n[i * 3 + c] * 127); for (let c = 0; c < 2; c++) u[i * 2 + c] = Math.round(Math.max(0, Math.min(1, t.u[i * 2 + c])) * 65535); }
      f('position', new Float32Array(t.p), 3); f('normal', n, 4, true); f('uv', u, 2, true); f('aCol', new Uint8Array(t.c), 4, true); f('aMat', new Uint8Array(t.m), 4, true); if (k === 'bewegt') { f('aBew', new Float32Array(t.b), 4); f('aDel', new Float32Array(t.d), 3); }
      g.setIndex(new THREE.BufferAttribute(N > 65535 ? new Uint32Array(t.i) : new Uint16Array(t.i), 1)); g.computeBoundingBox(); g.computeBoundingSphere(); if (k === 'bewegt') g.boundingSphere.radius += 2;
      const m = new THREE.Mesh(g, k.startsWith('cut') ? stoff.cut : stoff.fest); m.name = 'weihnachtsmarkt:' + k; m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = schatten && !/^(fein|weit)/.test(k); if (k === 'bewegt') m.customDepthMaterial = stoff.tiefe; else if (m.castShadow) fest(m); m.userData.art = k.replace(/\d$/, ''); netze.push(m); ort[k] = m; yield;
    } this.T = {}; return { netze, ort };
  }
}
/** Stücke unsichtbar machen und wieder zeigen: fallen auf einen Punkt zusammen, das Original liegt daneben */
export function zeigen(stueck, ort, an) {
  if (stueck.weg === !an) return; stueck.weg = !an; for (const [k, a, e] of stueck.teile) { const p = ort[k]?.geometry.attributes.position; if (!p) continue; const s = stueck.alt ??= {}; if (!an) { s[k] = p.array.slice(a * 3, e * 3); for (let i = a; i < e; i++) { p.array[i * 3] = s[k][0]; p.array[i * 3 + 1] = -60; p.array[i * 3 + 2] = s[k][2]; } } else p.array.set(s[k], a * 3); p.addUpdateRange(a * 3, (e - a) * 3); p.needsUpdate = true; } if (an) stueck.alt = null;
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
/** Atlas malen. schilder: [{ n, name, zeile, grund, schrift, art }]. Gibt { tex, F } zurück. */
export function atlas(schilder) {
  const cv = document.createElement('canvas'); cv.width = cv.height = ATLAS; const g = cv.getContext('2d'), F = {}, TAU = Math.PI * 2, R = rng(77); let X = 0, Y = 0, Z = 0;
  const feld = (n, w, h, fn) => { if (X + w > ATLAS) { X = 0; Y += Z; Z = 0; } F[n] = [X, Y, w, h]; g.save(); g.beginPath(); g.rect(X, Y, w, h); g.clip(); g.translate(X, Y); fn(w, h); g.restore(); X += w; Z = Math.max(Z, h); };
  const bg = (c, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); }, grau = (q, a = 1) => `rgba(${q | 0},${q | 0},${q | 0},${a})`, oval = (x, y, a, b, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); g.fill(); };
  const SER = '"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif', SKR = '"Snell Roundhand","Apple Chancery","Segoe Script","Brush Script MT",cursive', KRE = '"Chalkboard SE","Marker Felt","Comic Sans MS",cursive', BLO = '"Avenir Next Condensed","Arial Narrow",Arial,sans-serif';
  const text = (s, x, y, px, c, f, o = {}) => { g.font = `${o.b ?? 700} ${px}px ${f}`; g.textAlign = o.a ?? 'center'; g.textBaseline = 'middle'; const w = g.measureText(s).width, k = o.max && w > o.max ? o.max / w : 1; g.save(); g.translate(x, y); g.scale(k, Math.max(k, .8)); if (o.schatten) { g.fillStyle = o.schatten; g.fillText(s, 2, 3); } g.fillStyle = c; g.fillText(s, 0, 0); g.restore(); };
  const stern = (x, y, r, n, c, k = .45, dreh = 0) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI + dreh - Math.PI / 2, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
  /** Tannenzweig mit Nadeln von (x0,y0) nach (x1,y1) */
  const zweig = (x0, y0, x1, y1, l, farben, d = 1.6) => { const n = Math.hypot(x1 - x0, y1 - y0) / d | 0, w = Math.atan2(y1 - y0, x1 - x0); g.lineCap = 'round'; for (let i = 0; i < n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; for (const s of [-1, 1]) { const a = w + s * (.75 + R() * .5), q = l * (.7 + R() * .5) * (1 - t * .45); g.strokeStyle = farben[R() * farben.length | 0]; g.lineWidth = 1.5 + R() * 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); g.stroke(); } } g.strokeStyle = '#4a3a26'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };

  // --- Muster (Grautöne, Farbe kommt aus den Ecken) ---
  const M = 256; feld('glatt', M, M, (w, h) => { bg(grau(244), w, h); for (let i = 0; i < 500; i++) oval(R() * w, R() * h, 1 + R() * 16, 1 + R() * 10, grau(215 + R() * 40, .1)); });
  const bretter = (quer) => (w, h) => { for (let i = 0; i < 16; i++) { g.save(); if (quer) { g.translate(0, i * 16); g.rotate(-Math.PI / 2); g.scale(-1, 1); } else g.translate(i * 16, 0); g.fillStyle = grau(196 + R() * 50); g.fillRect(0, 0, 16, 256); for (let k = 0; k < 16; k++) { g.fillStyle = grau(110 + R() * 130, .17); g.fillRect(R() * 15, 0, 1, 256); } g.fillStyle = grau(46, .8); g.fillRect(0, 0, 1.7, 256); g.fillStyle = grau(255, .25); g.fillRect(1.7, 0, 1, 256); if (R() < .6) { const y = R() * h; oval(4 + R() * 8, y, 1.8, 3.6, grau(100, .6)); } g.restore(); } };
  feld('bretter', M, M, bretter(false)); feld('quer', M, M, (w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = grau(196 + R() * 50); g.fillRect(0, i * 16, w, 16); for (let k = 0; k < 16; k++) { g.fillStyle = grau(110 + R() * 130, .17); g.fillRect(0, i * 16 + R() * 15, w, 1); } g.fillStyle = grau(255, .22); g.fillRect(0, i * 16 + 1.7, w, 1); g.fillStyle = grau(46, .8); g.fillRect(0, i * 16, w, 1.7); if (R() < .6) oval(R() * w, i * 16 + 8, 3.6, 1.8, grau(100, .6)); } });
  feld('schindel', M, M, (w, h) => { bg(grau(120), w, h); for (let r = 0; r < 12; r++) for (let i = -1; i < 14; i++) { const x = i * 20 + (r % 2) * 10, y = r * 22; g.fillStyle = grau(150 + R() * 90); g.fillRect(x + 1, y, 18, 21); g.fillStyle = grau(40, .45); g.fillRect(x + 1, y + 18, 18, 3); g.fillStyle = grau(90, .3); g.fillRect(x + 4 + R() * 10, y, 1, 18); } });
  feld('schnee', M, M, (w, h) => { bg('#f4f6fb', w, h); for (let i = 0; i < 260; i++) oval(R() * w, R() * h, 4 + R() * 26, 3 + R() * 14, R() < .5 ? 'rgba(206,218,236,.13)' : 'rgba(255,255,255,.3)'); for (let i = 0; i < 160; i++) oval(R() * w, R() * h, .8, .8, '#ffffff'); });
  feld('nadeln', M, M, (w, h) => { bg('#1d3a22', w, h); g.lineCap = 'round'; for (let i = 0; i < 4200; i++) { const q = i / 4200, x = R() * w, y = R() * h, a = R() * TAU; g.strokeStyle = `rgb(${20 + q * 40 + R() * 20 | 0},${46 + q * 62 + R() * 28 | 0},${26 + q * 26 + R() * 16 | 0})`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke(); } });
  feld('strick', M, M, (w, h) => { bg(grau(200), w, h); for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { oval(x + 2.2, y + 4, 1.9, 4.4, grau(226 + R() * 28), .45); oval(x + 6, y + 4, 1.9, 4.4, grau(206 + R() * 28), -.45); } });
  feld('streif', M, M, (w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f6efe2' : '#c1332d'; g.fillRect(i * 32, 0, 32, h); } g.globalAlpha = .1; for (let i = 0; i < 200; i++) oval(R() * w, R() * h, 2 + R() * 14, 6 + R() * 20, '#6b3a2a'); });

  // --- Durchsichtiges: Zweige, Strohsterne, Eiszapfen ---
  const GR = ['#2c5a30', '#376b39', '#23492a', '#457a42', '#2a5535'];
  feld('ast', 512, 256, (w, h) => { zweig(4, 128, 506, 128, 44, GR); for (let i = 0; i < 9; i++) { const x = 28 + i * 50, l = (1 - i / 10.5) * 150; for (const s of [-1, 1]) zweig(x, 128, x + l * .72, 128 + s * Math.min(118, l * .82), 25, GR, 1.9); } });
  feld('schneeast', 512, 256, (w, h) => { const f = (x0, y0, x1, y1, b) => { const n = 26; for (let i = 0; i < n; i++) { const t = i / n; if (R() < .8) oval(x0 + (x1 - x0) * t + R() * 8 - 4, y0 + (y1 - y0) * t + R() * 8 - 4, b * (.8 + R() * .6) * (1 - t * .4), b * (.45 + R() * .4) * (1 - t * .4), i % 3 ? '#f2f6fc' : '#dfe8f4', R()); } }; f(30, 128, 480, 128, 12); for (let i = 0; i < 9; i++) { const x = 40 + i * 50, l = (1 - i / 10.5) * 150; for (const s of [-1, 1]) if (R() < .7) { const a = R() * .3, e = a + .25 + R() * .4; f(x + l * .66 * a, 128 + s * l * .74 * a, x + l * .66 * e, 128 + s * Math.min(108, l * .74 * e), 8 + R() * 4); } } });
  feld('girlande', 512, 128, (w, h) => { for (let i = 0; i < 34; i++) { const x = i * 15.5 - 8, y = 58 + R() * 16; zweig(x, y, x + 34 + R() * 12, y + (R() - .5) * 74, 21, GR, 2); } for (let i = 0; i < 26; i++) oval(R() * w, 48 + R() * 38, 4, 4, '#a5231f'); for (let i = 0; i < 40; i++) oval(R() * w, 26 + R() * 28, 3 + R() * 6, 2 + R() * 2, 'rgba(240,246,252,.9)'); });
  feld('strohstern', 128, 128, () => { g.strokeStyle = '#e9cf86'; g.lineWidth = 5; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58); g.stroke(); for (const s of [-.22, .22]) { g.beginPath(); g.moveTo(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26); g.lineTo(64 + Math.cos(a + s) * 54, 64 + Math.sin(a + s) * 54); g.stroke(); } } oval(64, 64, 9, 9, '#b5312a'); });
  feld('zapfen', 128, 128, (w) => { for (let i = 0; i < 11; i++) { const x = 6 + i * 11 + R() * 5, l = 36 + R() * 84, b = 3 + R() * 3; g.fillStyle = 'rgba(214,232,246,1)'; g.beginPath(); g.moveTo(x - b, 0); g.lineTo(x + b, 0); g.lineTo(x, l); g.fill(); } g.fillStyle = '#eaf2fa'; g.fillRect(0, 0, w, 6); });
  feld('stroh', 128, 128, (w, h) => { bg('#b98f45', w, h); for (let i = 0; i < 700; i++) { const x = R() * w, y = R() * h, a = R() * TAU; g.strokeStyle = ['#d9b566', '#e8ca82', '#a87c36', '#c9a253'][R() * 4 | 0]; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16); g.stroke(); } });

  // --- Schilder der Hütten ---
  for (const s of schilder) feld('s' + s.n, 512, 96, (w, h) => { g.scale(1, 96 / 104); h = 104; /* 36 Schilder passen so genau in den Atlas */ bg(s.grund, w, h); g.globalAlpha = .16; for (let i = 0; i < 40; i++) { g.fillStyle = R() < .5 ? '#000' : '#fff'; g.fillRect(0, R() * h, w, 1 + R() * 1.5); } g.globalAlpha = 1; g.strokeStyle = s.schrift; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12); const f = s.art === 1 ? SKR : s.art === 2 ? KRE : s.art === 3 ? BLO : SER; text(s.name, w / 2, s.zeile ? 41 : 54, s.art === 1 ? 56 : 48, s.schrift, f, { max: w - 74, schatten: 'rgba(0,0,0,.35)' }); if (s.zeile) text(s.zeile, w / 2, 82, 21, s.klein ?? s.schrift, BLO, { max: w - 60, b: 600 }); for (const x of [26, w - 26]) stern(x, 52, 13, 6, s.klein ?? s.schrift); }); X = ATLAS; // danach beginnt eine neue Zeile, sonst reicht die Höhe nicht
  // --- Tafeln ---
  const tafel = (n, titel, Z2, fuss) => feld(n, 256, 256, (w, h) => { bg('#2a2f2b', w, h); g.globalAlpha = .12; for (let i = 0; i < 24; i++) oval(R() * w, R() * h, 30, 12, '#fff', R()); g.globalAlpha = 1; g.strokeStyle = '#8a5f36'; g.lineWidth = 12; g.strokeRect(5, 5, w - 10, h - 10); text(titel, 128, 38, 33, '#f6d98a', KRE, { max: 216 }); Z2.forEach(([a, b], i) => { text(a, 24, 80 + i * 32, 24, '#f2ede0', KRE, { a: 'left', max: 150 }); text(b, 232, 80 + i * 32, 24, '#f2ede0', KRE, { a: 'right' }); }); if (fuss) text(fuss, 128, 226, 19, '#e79a8f', KRE, { max: 220 }); });
  tafel('tafel0', 'Warmes', [['Glühwein', '4,00'], ['Kinderpunsch', '3,00'], ['Heißer Apfel', '3,00'], ['Tassenpfand', '3,00']], 'Wer singt, singt freiwillig.'); tafel('tafel1', 'Süßes', [['Mandeln', '4,00'], ['Kreppelchen', '3,50'], ['Lebkuchen', '5,00'], ['Zahnarzt', 'extra']], 'Nur noch eine Tüte. Sagt jeder.'); tafel('tafel2', 'Herzhaftes', [['Bratwurst', '3,50'], ['Puffer', '4,50'], ['Suppe', '5,00'], ['Senf', 'immer']], 'Handschuhe vorher ausziehen.');
  feld('tafel3', 256, 256, (w, h) => { bg('#f3ead6', w, h); g.strokeStyle = '#8c2f2a'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); text('Mitsingen', 128, 62, 48, '#8c2f2a', SKR); text('erwünscht.', 128, 106, 38, '#8c2f2a', SKR); text('Können ist keine', 128, 158, 25, '#3a2c22', SER, { b: 500 }); text('Voraussetzung.', 128, 188, 25, '#3a2c22', SER, { b: 500 }); stern(128, 224, 14, 6, '#c9983a'); });
  feld('uhr', 256, 256, (w, h) => { bg('#6e1f22', w, h); g.strokeStyle = '#e8c878'; g.lineWidth = 7; g.strokeRect(9, 9, w - 18, h - 18); text('Geöffnet', 128, 50, 40, '#f6e3b4', SER); text('11 bis 19 Uhr', 128, 100, 36, '#fff6e2', SER); text('Danach leuchten', 128, 152, 25, '#f6e3b4', SER, { b: 500 }); text('wir noch bis 22 Uhr.', 128, 182, 25, '#f6e3b4', SER, { b: 500 }); text('Der Baum schläft nie.', 128, 220, 20, '#e8c878', SER, { b: 500 }); });
  // --- große Bilder ---
  feld('tor', 1024, 160, (w, h) => { bg('#5e1c20', w, h); g.globalAlpha = .12; for (let i = 0; i < 40; i++) { g.fillStyle = R() < .5 ? '#000' : '#fff'; g.fillRect(0, R() * h, w, 2); } g.globalAlpha = 1; g.strokeStyle = '#e8c878'; g.lineWidth = 5; g.strokeRect(9, 9, w - 18, h - 18); text('Wittenberger Weihnachtsmarkt', w / 2, 84, 86, '#f8e6bd', SKR, { max: w - 190, schatten: 'rgba(0,0,0,.45)' }); for (const x of [58, w - 58]) stern(x, 80, 34, 8, '#f2c65a', .4); });
  feld('karussell', 1024, 160, (w, h) => { for (let i = 0; i < 6; i++) { const x = i * w / 6; g.save(); g.beginPath(); g.rect(x, 0, w / 6, h); g.clip(); g.translate(x, 0); const b = w / 6; bg(['#24425e', '#6e1f22', '#2f5a48'][i % 3], b, h); g.strokeStyle = '#e8c878'; g.lineWidth = 6; g.strokeRect(6, 6, b - 12, h - 12); g.fillStyle = '#f3ecdc'; g.beginPath(); g.ellipse(b / 2, h * .92, b * .42, h * .24, 0, 0, TAU); g.fill();
    if (i % 3 === 0) { oval(b / 2, 98, 32, 17, '#ffffff'); g.strokeStyle = '#ffffff'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(b / 2 + 22, 92); g.bezierCurveTo(b / 2 + 50, 80, b / 2 + 22, 62, b / 2 + 40, 48); g.stroke(); oval(b / 2 + 41, 46, 9, 7, '#ffffff'); g.fillStyle = '#e07a2e'; g.beginPath(); g.moveTo(b / 2 + 48, 43); g.lineTo(b / 2 + 64, 48); g.lineTo(b / 2 + 48, 51); g.fill(); g.fillStyle = '#f2c65a'; stern(36, 40, 12, 6, '#f2c65a'); } // der Schwan
    else if (i % 3 === 1) { for (const [q, z] of [[.3, 60], [.52, 82], [.74, 54]]) { g.fillStyle = '#2f6a42'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(b * q, 130 - z - 4 + k * 16); g.lineTo(b * q - 13 - k * 6, 148 - z + k * 22); g.lineTo(b * q + 13 + k * 6, 148 - z + k * 22); g.fill(); } } for (let k = 0; k < 26; k++) oval(R() * b, R() * h, 1.8, 1.8, '#fff'); }
    else { g.fillStyle = '#e9e2d2'; g.fillRect(b * .24, 56, b * .13, 76); g.fillRect(b * .62, 56, b * .13, 76); g.fillStyle = '#c9b48c'; g.fillRect(b * .24, 88, b * .5, 44); g.fillStyle = '#3a3532'; for (const q of [.305, .685]) { g.beginPath(); g.ellipse(b * q, 54, b * .075, 14, 0, Math.PI, TAU); g.fill(); g.fillRect(b * q - 2, 24, 4, 20); } for (const q of [.3, .68, .42, .5, .58]) { g.fillStyle = '#ffd36a'; g.fillRect(b * q - 4, 98, 8, 14); } }
    g.restore(); } });
  feld('nacht', 512, 256, (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#101b3a'); q.addColorStop(.7, '#28406b'); q.addColorStop(1, '#5a6a86'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 130; i++) oval(R() * w, R() * h * .7, .7 + R() * 1.4, .7 + R() * 1.4, `rgba(255,248,222,${.4 + R() * .6})`); g.fillStyle = '#eef2f8'; g.beginPath(); g.moveTo(0, 214); g.bezierCurveTo(120, 180, 210, 226, 300, 204); g.bezierCurveTo(390, 184, 450, 214, w, 196); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.fillStyle = '#1c2742'; for (const [x, b, z] of [[60, 34, 28], [98, 44, 36], [150, 30, 30], [330, 46, 34], [382, 32, 42], [420, 48, 28]]) { g.fillRect(x, 212 - z, b, z + 8); g.beginPath(); g.moveTo(x - 4, 212 - z); g.lineTo(x + b / 2, 196 - z - 10); g.lineTo(x + b + 4, 212 - z); g.fill(); } for (const x of [212, 254]) { g.fillRect(x, 120, 24, 92); g.beginPath(); g.ellipse(x + 12, 120, 13, 15, 0, Math.PI, TAU); g.fill(); g.fillRect(x + 10, 92, 4, 16); } g.fillRect(232, 142, 26, 8); g.fillStyle = '#ffcf6a'; for (let i = 0; i < 26; i++) { g.fillRect([66, 78, 106, 120, 132, 158, 338, 352, 366, 390, 428, 444][i % 12], 190 + (i / 12 | 0) * 11, 5, 6); } for (const x of [221, 263]) g.fillRect(x, 134, 6, 9);
    stern(300, 66, 30, 8, '#ffe9a8', .3); g.strokeStyle = 'rgba(255,233,168,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(300, 66); g.quadraticCurveTo(380, 30, 470, 34); g.stroke(); });
  feld('herz0', 128, 128, () => herz('#7a4322', 'Bin im', 'Stau')); feld('herz1', 128, 128, () => herz('#7a4322', 'Mein', 'Schwan')); feld('herz2', 128, 128, () => herz('#7a4322', 'Du', 'Lauch')); feld('herz3', 128, 128, () => herz('#7a4322', '96 mal', 'lieb')); feld('herz4', 128, 128, () => herz('#7a4322', 'Zug', 'verpasst'));
  function herz(c, a, b) { const H = (s, f, l) => { g.beginPath(); g.moveTo(64, 64 + 54 * s); g.bezierCurveTo(64 - 86 * s, 64, 64 - 42 * s, 64 - 78 * s, 64, 64 - 26 * s); g.bezierCurveTo(64 + 42 * s, 64 - 78 * s, 64 + 86 * s, 64, 64, 64 + 54 * s); if (f) { g.fillStyle = f; g.fill(); } if (l) { g.strokeStyle = l; g.lineWidth = 4; g.setLineDash([3, 5]); g.lineCap = 'round'; g.stroke(); g.setLineDash([]); } }; H(1.06, c); H(.92, null, '#fff3e4'); text(a, 64, 50, 23, '#ffffff', KRE, { max: 66 }); text(b, 64, 76, 23, '#ffd9e2', KRE, { max: 72 }); }
  feld('rost', 128, 128, (w, h) => { bg('#1b1715', w, h); for (let i = 0; i < 90; i++) oval(R() * w, R() * h, 5 + R() * 9, 4 + R() * 6, ['#ff7a2a', '#c93a12', '#40221a', '#2a1e1a', '#ffb04a'][R() * 5 | 0], R() * 3); for (let i = 0; i < 16; i++) { g.fillStyle = '#7d8286'; g.fillRect(i * 8, 0, 2, h); } });
  feld('geschenk', 128, 128, (w, h) => { bg(grau(236), w, h); for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) stern(14 + x * 26 + (y % 2) * 13, 14 + y * 26, 7, 6, grau(178)); });
  feld('karte', 256, 192, (w, h) => { bg('#d8cdb6', w, h); for (let i = 0; i < 12; i++) { const x = 6 + i % 4 * 62, y = 6 + (i / 4 | 0) * 62; bg('#0000', 0, 0); g.fillStyle = ['#f6f0e2', '#7f2a26', '#2f5a48', '#24425e'][(i * 5 + (i >> 2)) % 4]; g.fillRect(x, y, 56, 56); if (i % 3 === 0) { oval(x + 26, y + 38, 14, 8, i ? '#fff' : '#ddd'); g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 36, y + 36); g.quadraticCurveTo(x + 48, y + 24, x + 42, y + 14); g.stroke(); oval(x + 41, y + 13, 4, 3, '#e07a2e'); } else stern(x + 28, y + 28, 16, 5 + i % 4, ['#e0b04a', '#b5312a', '#f6f0e2'][i % 3]); } });
  tafel('tafel4', 'Vom Blech', [['Langos', '5,50'], ['Flammkuchen', '6,00'], ['Pilzpfanne', '5,50'], ['Knoblauch', 'ja']], 'Küssen auf eigene Gefahr.');
  // --- Riesenrad: Schild in die Lücke unter Herz, Rost und Geschenk ---
  { const x = 512, y = F.herz0[1] + 128, w = 896, h = 120; F.rad = [x, y, w, h]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); bg('#7a1a20', w, h); g.globalAlpha = .12; for (let i = 0; i < 40; i++) { g.fillStyle = R() < .5 ? '#000' : '#fff'; g.fillRect(0, R() * h, w, 2); } g.globalAlpha = 1; g.strokeStyle = '#f0cf86'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16); text('Schöne Aussichten', w / 2, 50, 68, '#fff0cf', SKR, { max: w - 200, schatten: 'rgba(0,0,0,.4)' }); text('Riesenrad · 25 Meter hoch, den Rest macht der Blick', w / 2, 97, 23, '#f0cf86', BLO, { max: w - 170, b: 600 }); for (const u of [62, w - 62]) { stern(u, 60, 32, 12, '#f0cf86', .62); oval(u, 60, 13, 13, '#7a1a20'); } g.restore(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 6; tex.name = 'weihnachtsmarkt'; return { tex: klein(tex), F };
}
